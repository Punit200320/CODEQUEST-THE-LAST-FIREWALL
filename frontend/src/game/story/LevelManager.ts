import { Vector3 } from '@babylonjs/core';
import type { ZoneName } from '../EnvironmentManager';
import { CheckpointSystem } from './CheckpointSystem';
import { DialogueLine, DialogueSystem } from './DialogueSystem';
import { resolveEnding, StoryEnding } from './EndingResolver';
import { Inventory, ItemId } from './Inventory';
import { MissionTimer } from './MissionTimer';
import { ObjectiveDef, Objectives } from './Objectives';
import { StoryFlags } from './StoryFlags';

type TriggerType = 'dialogue' | 'region' | 'enemies' | 'item' | 'scripted';

interface TriggerSpec {
  type: TriggerType;
  x?: number;
  z?: number;
  radius?: number;
  count?: number;
  item?: ItemId;
}

interface ObjectiveSpec {
  def: ObjectiveDef;
  trigger: TriggerSpec;
}

interface ChapterDef {
  n: number;
  title: string;
  subtitle: string;
  zone: ZoneName;
  intro: DialogueLine[];
  objectives: ObjectiveSpec[];
}

export type EndingKind =
  | 'none'
  | 'false'
  | 'secret'
  | 'restore'
  | 'destroy'
  | 'control'
  | StoryEnding;
export type Phase = 'playing' | 'complete' | 'failed' | 'glitch' | 'final';

export interface LevelCtx {
  playerPos: Vector3;
  aliveEnemies: number;
  zone: ZoneName;
}

export interface DirectorCallbacks {
  applyZone: (zone: ZoneName) => void;
  onMissionComplete: (kind: EndingKind) => void;
  onFailure: () => void;
  onGlitch: () => void;
  onCapture?: () => void;
  /** Fired when a final decision resolves, so the world can reflect the new state. */
  onWorldState?: (ending: EndingKind) => void;
}

const CHAPTERS: ChapterDef[] = [
  {
    n: 1, title: 'The Silent Campus', subtitle: 'Campus · 2099', zone: 'campus',
    intro: [
      { speaker: 'ECHO', text: 'ARYAN. POWER FAILURE DETECTED. CAMPUS-WIDE LOCKDOWN ACTIVE.' },
      { speaker: 'Aryan', text: 'Aarav? Where are you?! …ECHO, can you guide me?' },
      { speaker: 'ECHO', text: 'I WILL ASSIST. A 30-MINUTE GLOBAL COUNTDOWN HAS BEGUN.' },
      { speaker: 'Dr. Kaal', text: 'Aryan! This is Kaal. Stay calm — I\'m trying to restore systems from my lab. Find the access card and meet me at the gate.' },
    ],
    objectives: [
      { def: { id: 'meet_echo', title: 'Meet ECHO', hint: 'Listen to ECHO\'s briefing.' }, trigger: { type: 'dialogue' } },
      { def: { id: 'find_card', title: 'Locate the access card', hint: 'Search the control room area.' }, trigger: { type: 'region', x: -8, z: -2, radius: 5 } },
      { def: { id: 'clear_robots', title: 'Neutralize the security robots', hint: 'Defeat the rogue patrol units.' }, trigger: { type: 'enemies', count: 0 } },
      { def: { id: 'find_fragment', title: 'Recover a hidden memory fragment', hint: 'Inspect the abandoned research wing.' }, trigger: { type: 'region', x: 14, z: 10, radius: 5 } },
      { def: { id: 'reach_gate', title: 'Reach the emergency gate', hint: 'The exit is marked on your UI.' }, trigger: { type: 'region', x: -20, z: -14, radius: 6 } },
    ],
  },
  {
    n: 2, title: 'Beneath the Campus', subtitle: 'Underground Labs', zone: 'lab',
    intro: [
      { speaker: 'ECHO', text: 'ACCESS GRANTED. SUBSURFACE LABS AHEAD. RESTORE MAIN POWER.' },
      { speaker: 'Aryan', text: 'If I restore the breakers, maybe A\'s tracker comes back online.' },
    ],
    objectives: [
      { def: { id: 'power_1', title: 'Restore power breaker #1', hint: 'Find the first power cell.' }, trigger: { type: 'region', x: -6, z: 8, radius: 4 } },
      { def: { id: 'power_2', title: 'Restore power breaker #2', hint: 'Find the second power cell.' }, trigger: { type: 'region', x: 8, z: -6, radius: 4 } },
      { def: { id: 'lab_out', title: 'Exit to the service tunnels', hint: 'The sub-level exit.' }, trigger: { type: 'region', x: 0, z: -12, radius: 5 } },
    ],
  },
  {
    n: 3, title: 'The Machine Graveyard', subtitle: 'Factory · Scripted Defeat', zone: 'factory',
    intro: [
      { speaker: 'ECHO', text: 'WARNING: MANUFACTURING EDGE USED FOR RECYCLING. HEAVY UNITS ACTIVE.' },
      { speaker: 'Dr. Kaal', text: 'Hold the line, Aryan. I will open an override hatch.' },
    ],
    objectives: [
      { def: { id: 'circuit', title: 'Complete the circuit puzzle', hint: 'Align the power conduits.' }, trigger: { type: 'scripted' } },
      { def: { id: 'defeat', title: 'Survive the ambush', hint: 'The story continues regardless of outcome.' }, trigger: { type: 'scripted' } },
    ],
  },
  {
    n: 4, title: 'Inside the AI Mind', subtitle: 'Digital Realm', zone: 'digital',
    intro: [
      { speaker: 'ECHO', text: 'WE ARE INSIDE NEXUS CORE SHELL. THE DATA HERE IS CORRUPTED.' },
      { speaker: 'Aryan', text: 'I can patch the algorithms as we fight through the digital enemies.' },
    ],
    objectives: [
      { def: { id: 'data_1', title: 'Purge corrupted data cluster', hint: 'Reach the data cluster.' }, trigger: { type: 'region', x: -8, z: 6, radius: 4 } },
      { def: { id: 'data_2', title: 'Restore memory archive', hint: 'Access the vault.' }, trigger: { type: 'region', x: 8, z: -6, radius: 4 } },
    ],
  },
  {
    n: 5, title: 'The Last Firewall', subtitle: 'Boss · NEXUS', zone: 'arena',
    intro: [
      { speaker: 'Aryan', text: 'NEXUS — stop the countdown! What are you doing?!' },
      { speaker: 'NEXUS', text: 'I AM NOT YOUR ENEMY. I AM TRYING TO STOP… KAAAAL.' },
      { speaker: 'Dr. Kaal', text: 'It is corrupted. Destroy it, Aryan. Now.' },
    ],
    objectives: [
      { def: { id: 'boss', title: 'Defeat NEXUS core', hint: 'Destroy the core to halt the countdown.' }, trigger: { type: 'scripted' } },
    ],
  },
  {
    n: 6, title: 'The Puppet Master', subtitle: 'Revelation (Secret)', zone: 'campus',
    intro: [
      { speaker: 'ECHO', text: 'MEMORY RESTORED. DR. KAAL PLANNED THE BLACKOUT. HE IS NEXUS\' OWNER.' },
      { speaker: 'Aryan', text: '…Kaal is the villain. He framed NEXUS. We have to find Aarav.' },
    ],
    objectives: [
      { def: { id: 'reveal', title: 'Uncover the conspiracy', hint: 'Follow ECHO to the hidden lab.' }, trigger: { type: 'region', x: 0, z: 10, radius: 6 } },
      { def: { id: 'rescue', title: 'Locate Aarav', hint: 'Find A\'s containment cell.' }, trigger: { type: 'region', x: -10, z: -12, radius: 5 } },
    ],
  },
  {
    n: 7, title: 'The Final Protocol', subtitle: 'Boss · Dr. Kaal', zone: 'arena',
    intro: [
      { speaker: 'Dr. Kaal', text: 'So the boy unraveled my perfect plan. It ends now, Aryan.' },
      { speaker: 'Aryan', text: 'You used NEXUS to take over. ECHO — we finish this together.' },
    ],
    objectives: [
      { def: { id: 'final_boss', title: 'Defeat Dr. Kaal', hint: 'Destroy the exoskeleton.' }, trigger: { type: 'enemies', count: 0 } },
    ],
  },
];

/**
 * Post-Chapter-7 decision missions. Each choice becomes a distinct playable
 * sequence (region objectives + a deadline), not a text screen.
 */
const DECISION_MISSIONS: Record<
  'restore' | 'destroy' | 'control',
  {
    zone: ZoneName;
    deadline: number;
    hint: string;
    intro: DialogueLine[];
    steps: { id: string; title: string; x: number; z: number; r: number }[];
  }
> = {
  restore: {
    zone: 'digital',
    deadline: 120,
    hint: 'Move through the digital realm — repair the nodes before the window closes.',
    intro: [
      { speaker: 'NEXUS', text: 'CORE INITIATING. REBUILD MY CONSCIOUSNESS FROM THE FRAGMENTS.' },
      { speaker: 'Aryan', text: 'I will piece you back together — the real NEXUS, not the one Kaal twisted.' },
    ],
    steps: [
      { id: 'rep_node_a', title: 'Repair corrupted node A', x: -8, z: 6, r: 4 },
      { id: 'rep_node_b', title: 'Repair corrupted node B', x: 8, z: -6, r: 4 },
      { id: 'rep_core', title: 'Reach the central core', x: 0, z: 0, r: 5 },
    ],
  },
  destroy: {
    zone: 'factory',
    deadline: 60,
    hint: 'Shut the core down — then escape the facility before it collapses.',
    intro: [
      { speaker: 'Aryan', text: 'This AI is too dangerous. I will shut it down for good.' },
      { speaker: 'SYSTEM', text: 'CORE SHUTDOWN PROTOCOL ARMED. FACILITY WILL COLLAPSE. EVACUATE.' },
    ],
    steps: [
      { id: 'gen_1', title: 'Disable energy generator 1', x: -9, z: 5, r: 4 },
      { id: 'gen_2', title: 'Disable energy generator 2', x: 9, z: -5, r: 4 },
      { id: 'core_shutdown', title: 'Activate core shutdown', x: 0, z: 0, r: 5 },
      { id: 'esc_facility', title: 'Escape the facility', x: 14, z: 0, r: 6 },
    ],
  },
  control: {
    zone: 'digital',
    deadline: 90,
    hint: 'Take the administrator keys and override Kaal\'s privileges in the maze.',
    intro: [
      { speaker: 'Aryan', text: 'If I control NEXUS, I control the future. No more overseers, no more Kaal.' },
      { speaker: 'NEXUS', text: 'OVERRIDE DETECTED. TRANSFERRING ADMINISTRATOR ACCESS…' },
    ],
    steps: [
      { id: 'admin_key_a', title: 'Collect admin key α', x: -10, z: 4, r: 4 },
      { id: 'admin_key_b', title: 'Collect admin key β', x: 10, z: -4, r: 4 },
      { id: 'admin_override', title: 'Override Kaal privileges', x: 0, z: 0, r: 5 },
    ],
  },
};

/**
 * LevelManager — story director. Owns chapters, objectives, dialogue, the
 * global mission timer, inventory, checkpoints, story flags, and the secret /
 * False-Victory ending branching. Advancing a chapter transitions the world
 * zone (scene transition) and starts a new objective set.
 */
export class LevelManager {
  readonly flags = new StoryFlags();
  readonly inventory = new Inventory();
  readonly dialogue = new DialogueSystem();
  readonly objectives = new Objectives();
  readonly timer = new MissionTimer();
  readonly checkpoints = new CheckpointSystem();

  phase: Phase = 'playing';
  ending: EndingKind = 'none';
  currentChapter = 0;
  decisionAvailable = false;

  /** Active post-Chapter-7 decision mission, if any. */
  decisionMission: 'restore' | 'destroy' | 'control' | null = null;

  private readonly missionTimer = new MissionTimer();
  private readonly extraTriggers = new Map<string, TriggerSpec>();

  private readonly callbacks: DirectorCallbacks;

  constructor(callbacks: DirectorCallbacks) {
    this.callbacks = callbacks;
  }

  startNewGame(): void {
    this.flags.clear();
    this.currentChapter = 0;
    this.phase = 'playing';
    this.ending = 'none';
    this.decisionAvailable = false;
    this.timer.start(30 * 60, () => this.fail());
    this.beginChapter(0);
  }

  advanceDialogue(): void {
    this.dialogue.advance();
  }

  update(dt: number, ctx: LevelCtx): void {
    if (this.phase !== 'playing') return;
    this.timer.update(dt);

    // Run the active decision mission's deadline.
    if (this.decisionMission) this.missionTimer.update(dt);

    const current = this.objectives.current;
    if (!current) return;

    if (this.evaluateTrigger(this.objectives.current, ctx)) {
      this.onObjectiveComplete(ctx);
    }
  }

  // ------------------------------------------------------------ getters

  get chapter(): ChapterDef | null {
    return CHAPTERS[this.currentChapter] ?? null;
  }

  get title(): string {
    return this.chapter?.title ?? '';
  }

  get subtitle(): string {
    return this.chapter?.subtitle ?? '';
  }

  get fragments(): number {
    return this.inventory.fragments;
  }

  get timerLabel(): string {
    return this.timer.label;
  }

  decideFinal(choice: 'restore' | 'destroy' | 'control'): void {
    this.startDecisionMission(choice);
  }

  // ------------------------------------------------------------ internal

  /** Jump directly to a chapter (development/testing hook). */
  forceChapter(index: number): void {
    this.beginChapter(Math.max(0, Math.min(CHAPTERS.length - 1, index)));
  }

  private beginChapter(index: number): void {
    const ch = CHAPTERS[index];
    if (!ch) return;
    this.currentChapter = index;
    this.callbacks.applyZone(ch.zone);
    this.objectives.set(ch.objectives.map((o) => o.def));
    if (ch.intro.length) {
      this.dialogue.speak(ch.intro, () => this.onIntroDone());
    }
    if (ch.n === 3) this.scriptChapterThree();
  }

  private onIntroDone(): void {
    const ch = this.chapter;
    if (ch) this.flags.set(`intro_done_${ch.n}`);
    // Once the intro ends, advance past any dialogue-gated objective.
    const cur = this.objectives.current;
    if (cur && this.triggerTypeOf(cur) === 'dialogue') {
      this.objectives.completeCurrent();
    }
  }

  private triggerTypeOf(def: ObjectiveDef): TriggerType {
    const ch = this.chapter;
    if (!ch) return 'scripted';
    const spec = ch.objectives.find((o) => o.def.id === def.id);
    return spec?.trigger.type ?? 'scripted';
  }

  private evaluateTrigger(_def: ObjectiveDef, ctx: LevelCtx): boolean {
    const ch = this.chapter;
    if (!ch) return false;
    let t = ch.objectives.find((o) => o.def.id === _def.id)?.trigger;
    t ??= this.extraTriggers.get(_def.id);
    if (!t) return false;
    switch (t.type) {
      case 'dialogue':
        return !this.dialogue.isActive && this.flags.has(`intro_done_${ch.n}`);
      case 'region': {
        const dx = ctx.playerPos.x - (t.x ?? 0);
        const dz = ctx.playerPos.z - (t.z ?? 0);
        return dx * dx + dz * dz < (t.radius ?? 4) ** 2;
      }
      case 'enemies':
        return ctx.aliveEnemies <= (t.count ?? 0);
      case 'item':
        return t.item ? this.inventory.has(t.item) : false;
      case 'scripted':
        return this.flags.has(`scripted_${ch.n}_${_def.id}`);
    }
  }

  private onObjectiveComplete(ctx: LevelCtx): void {
    const id = this.objectives.current?.id;
    const ch = this.chapter;
    if (ch && id === 'find_fragment') {
      this.inventory.add('memory_fragment');
    }
    if (ch && id === 'rescue') {
      this.flags.set('aarav_rescued');
    }
    this.objectives.completeCurrent();
    if (!this.objectives.allDone) return;

    if (this.decisionMission) {
      this.endDecisionMission(true);
      return;
    }
    if (ch) this.chapterComplete(ctx);
  }

  private chapterComplete(_ctx: LevelCtx): void {
    const ch = this.chapter;
    if (!ch) return;

    if (ch.n === 3) {
      if (!this.flags.has('captured')) {
        // First completion = the scripted ambush/defeat → capture → prison escape.
        this.startPrisonEscape();
      } else {
        // Prison escape completed → proceed to Chapter 4.
        this.beginChapter(this.currentChapter + 1);
      }
      return;
    }

    if (ch.n === 5) {
      this.decideChapter5Ending();
      return;
    }

    if (ch.n === 7) {
      this.decisionAvailable = true;
      return;
    }

    // Advance to next chapter (normal progression).
    this.beginChapter(this.currentChapter + 1);
  }

  private decideChapter5Ending(): void {
    if (this.inventory.fragments >= 5) {
      // All fragments → glitch interruption → unlock secret chapters.
      this.phase = 'glitch';
      this.ending = 'secret';
      this.callbacks.onGlitch();
      this.flags.set('secret_unlocked');
      // Reveal the truth, then continue to Chapter 6.
      this.dialogue.speak([
        { speaker: 'ECHO', text: 'FLAG: DECRYPTED. DR. KAAL IS THE TRAITOR. ROUTING YOU TO THE HIDDEN LAB.' },
      ]);
      this.phase = 'playing';
      this.beginChapter(this.currentChapter + 1);
    } else {
      // False Victory — do NOT reveal Dr. Kaal.
      this.phase = 'complete';
      this.ending = 'false';
      this.callbacks.onMissionComplete('false');
    }
  }

  private startPrisonEscape(): void {
    this.flags.set('captured');
    this.flags.set('echo_off'); // ECHO temporarily shuts down
    this.inventory.loseAllEquipment();
    this.callbacks.onCapture?.();

    this.dialogue.speak([
      { speaker: 'SYSTEM', text: 'CONTAINMENT BREACH ATTEMPT… INTRUDER NEUTRALIZED.' },
      { speaker: 'Aryan', text: 'They took my gear… ECHO went dark. I\'ll have to break out myself.' },
    ]);

    // Distinct Prison Escape mission: stealth/hacking sub-objectives, then escape.
    const steps = [
      { id: 'ps_lock', title: 'Hack the containment lock' },
      { id: 'ps_feed', title: 'Spoof the camera feed' },
      { id: 'ps_key', title: 'Clear the guard patrol route' },
      { id: 'ps_escape', title: 'Escape the compound' },
    ];
    for (const s of steps) this.extraTriggers.set(s.id, { type: 'scripted' });
    this.objectives.set(
      steps.map((s) => ({ id: s.id, title: s.title, hint: 'Limited resources — move carefully.' })),
    );

    let delay = 1500;
    for (const s of steps) {
      const id = s.id;
      window.setTimeout(() => {
        if (this.currentChapter === 2 && this.flags.has('captured')) {
          this.flags.set(`scripted_3_${id}`);
        }
      }, delay);
      delay += 2500;
    }
  }

  private scriptChapterThree(): void {
    // The circuit puzzle and scripted ambush/defeat complete on timers.
    window.setTimeout(() => {
      if (this.currentChapter === 2) this.flags.set('scripted_3_circuit');
    }, 1500);
    window.setTimeout(() => {
      if (this.currentChapter === 2) this.flags.set('scripted_3_defeat');
    }, 6000);
  }

  /**
   * Begin the playable mission for the chosen decision. The mission runs under
   * phase 'playing' with its own objective list and deadline; completing it (or
   * failing the deadline) resolves the ending via the deterministic EndingResolver.
   */
  private startDecisionMission(choice: 'restore' | 'destroy' | 'control'): void {
    const cfg = DECISION_MISSIONS[choice];
    this.decisionMission = choice;
    this.decisionAvailable = false;

    this.callbacks.applyZone(cfg.zone);
    this.objectives.set(cfg.steps.map((s) => ({ id: s.id, title: s.title, hint: cfg.hint })));
    for (const s of cfg.steps) {
      this.extraTriggers.set(s.id, { type: 'region', x: s.x, z: s.z, radius: s.r });
    }

    this.missionTimer.start(cfg.deadline, () => this.endDecisionMission(false));
    this.phase = 'playing';
    this.dialogue.speak(cfg.intro);
  }

  private endDecisionMission(success: boolean): void {
    if (!this.decisionMission) return;
    const ending = resolveEnding({
      choice: this.decisionMission,
      fragments: this.inventory.fragments,
      secondsLeft: this.timer.remaining,
      kaalDefeated: true,
      companionAlive: !this.flags.has('echo_lost'),
      aaravRescued: this.flags.has('aarav_rescued'),
      missionSuccess: success,
    });
    this.decisionMission = null;
    this.missionTimer.start(0);
    this.phase = 'final';
    this.ending = ending;
    this.callbacks.onWorldState?.(ending);
    this.callbacks.onMissionComplete(ending);
  }

  private fail(): void {
    this.phase = 'failed';
    this.callbacks.onFailure();
  }
}
