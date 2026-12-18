import './style.css';
import { Game } from './game/Game';
import { sharedAudio } from './game/ui/AudioManager';
import { UIManager } from './game/ui/UIManager';
import { api } from './api/client';
import { addGuestEnding, markGuestComplete, recordGuestScore } from './api/guestStore';

async function boot(): Promise<void> {
  const app = document.getElementById('app');
  if (!app) {
    throw new Error('#app container missing');
  }

  const canvas = document.createElement('canvas');
  app.appendChild(canvas);

  const loading = document.getElementById('loading');
  if (loading) {
    loading.remove();
  }

  const game = new Game(canvas);

  // --- Audio + UI manager ---
  const audio = sharedAudio;
  window.addEventListener('pointerdown', () => audio.resume(), { once: true });

  // --- Backend sync (auth + sessions). Never blocks gameplay. ---
  let currentUsername: string | null = null;
  const activeSession = new Map<number, string>();

  const friendlyError = (e: unknown): string =>
    e instanceof Error && e.message ? e.message : 'Unexpected error.';

  const tryLogin = async (u: string, p: string): Promise<string> => {
    if (!api.available) return 'Backend is not connected (set VITE_API_BASE_URL) — playing as guest.';
    try {
      const r = await api.login({ username: u, password: p });
      api.setToken(r.token);
      currentUsername = r.username;
      return '';
    } catch (e) {
      return friendlyError(e);
    }
  };

  const tryRegister = async (u: string, email: string, p: string): Promise<string> => {
    if (!api.available) return 'Backend is not connected (set VITE_API_BASE_URL).';
    if (!email) return 'Email is required to register.';
    try {
      const r = await api.register({ username: u, email, password: p });
      api.setToken(r.token);
      currentUsername = r.username;
      return '';
    } catch (e) {
      return friendlyError(e);
    }
  };

  const fetchLeaderboard = async (): Promise<import('./api/types').ScoreEntry[]> => {
    if (!api.available) return [];
    try {
      return await api.leaderboard();
    } catch {
      return [];
    }
  };

  const accountLabel = (): string =>
    api.authenticated && currentUsername ? `PLAYER: ${currentUsername} · ONLINE` : 'GUEST MODE · LOCAL SAVE';

  const isAuthenticated = (): boolean => api.authenticated;

  const ensureSession = async (chapter: number): Promise<string | null> => {
    if (!api.authenticated) return null;
    const existing = activeSession.get(chapter);
    if (existing) return existing;
    try {
      const s = await api.startSession(chapter + 1);
      activeSession.set(chapter, s.sessionId);
      return s.sessionId;
    } catch {
      return null;
    }
  };

  const reportCompletion = async (chapter: number, ending?: string): Promise<void> => {
    const s = game.combat.getScore();
    const idx = Math.max(0, chapter - 1);
    // Guest (local) progress always recorded.
    markGuestComplete(idx);
    recordGuestScore(String(chapter), s.score);
    if (ending) addGuestEnding(ending.toUpperCase().replace(/ /g, '_'));
    if (!api.authenticated) return;

    const decisionFor = (en?: string): string | undefined => {
      if (!en) return undefined;
      const d = en.toLowerCase();
      if (d.includes('restore')) return 'RESTORE';
      if (d.includes('destroy')) return 'DESTROY';
      if (d.includes('control')) return 'CONTROL';
      return undefined;
    };
    const sessionId = await ensureSession(chapter);
    if (!sessionId) return;
    const decision = chapter >= 5 ? decisionFor(ending) : undefined;
    try {
      await api.completeSession(sessionId, {
        score: s.score,
        kills: s.kills,
        durationSeconds: 0,
        difficultyLevel: 1,
        memoryFragments: [],
        decision,
      });
    } catch {
      /* offline / cold start — ignore, gameplay unaffected */
    }
  };

  const reportDecision = async (chapter: number, code: 'restore' | 'destroy' | 'control'): Promise<void> => {
    if (!api.authenticated) {
      addGuestEnding(code.toUpperCase());
      return;
    }
    const sessionId = await ensureSession(chapter);
    if (!sessionId) return;
    try {
      await api.decide(sessionId, { decision: code.toUpperCase() });
    } catch {
      /* ignore */
    }
  };

  const ui = new UIManager(app, audio, {
    newGame: () => {
      game.restartStory();
      ui.hideAll();
      game.setPaused(false);
      game.lockPointer();
    },
    continueGame: () => {
      ui.hideAll();
      game.setPaused(false);
      game.lockPointer();
    },
    selectLevel: (i) => {
      ui.hideAll();
      game.story.forceChapter(i);
      game.setPaused(false);
      game.lockPointer();
    },
    applyQuality: (level) => game.setQuality(level),
    setFullscreen: (on) => {
      if (on) document.documentElement.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.();
    },
    resumeFromPause: () => {
      ui.hideAll();
      game.setPaused(false);
      game.lockPointer();
    },
    restartGame: () => location.reload(),
    login: tryLogin,
    register: tryRegister,
    logout: () => {
      api.setToken(null);
      currentUsername = null;
    },
    fetchLeaderboard,
    accountLabel,
    isAuthenticated,
  });

  // Start on the main menu (world paused behind it).
  game.setPaused(true);
  ui.getHome();

  // --- HUD ---
  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.innerHTML =
    '<div class="hud-title">CODEQUEST — THE LAST FIREWALL</div>' +
    '<div class="hud-sub">WASD move · mouse look · LMB fire · Space jump · Shift sprint · Q dodge · C crouch · R reload · E interact · Esc pause</div>';
  app.appendChild(hud);

  const statsEl = document.createElement('div');
  statsEl.className = 'stats';
  statsEl.innerHTML =
    '<div class="stat"><span class="lbl">HP</span><div class="bar"><div class="fill hp"></div></div></div>' +
    '<div class="stat"><span class="lbl">EN</span><div class="bar"><div class="fill en"></div></div></div>' +
    '<div class="stat"><span class="lbl">ST</span><div class="bar"><div class="fill st"></div></div></div>' +
    '<div class="weapon">PULSE RIFLE — 70/70</div>' +
    '<div class="killscore">SCORE 0 · KILLS 0</div>' +
    '<div class="msg"></div>';
  app.appendChild(statsEl);

  const hpFill = statsEl.querySelector('.fill.hp') as HTMLElement;
  const enFill = statsEl.querySelector('.fill.en') as HTMLElement;
  const stFill = statsEl.querySelector('.fill.st') as HTMLElement;
  const weaponEl = statsEl.querySelector('.weapon') as HTMLElement;
  const killEl = statsEl.querySelector('.killscore') as HTMLElement;
  const msgEl = statsEl.querySelector('.msg') as HTMLElement;

  // --- control panel ---
  const bar = document.createElement('div');
  bar.className = 'panel';

  for (const level of ['low', 'medium', 'high'] as const) {
    const b = document.createElement('button');
    b.textContent = level.toUpperCase();
    b.dataset.level = level;
    if (level === 'high') b.classList.add('active');
    b.addEventListener('click', () => {
      game.setQuality(level);
      for (const btn of Array.from(bar.querySelectorAll('button[data-level]'))) btn.classList.remove('active');
      b.classList.add('active');
    });
    bar.appendChild(b);
  }

  const zoneBtn = document.createElement('button');
  zoneBtn.textContent = 'ZONE ▸ campus';
  zoneBtn.addEventListener('click', () => {
    zoneBtn.textContent = `ZONE ▸ ${game.cycleZone()}`;
  });
  bar.appendChild(zoneBtn);

  const camBtn = document.createElement('button');
  camBtn.textContent = 'CAM ▸ third-person';
  camBtn.addEventListener('click', () => {
    camBtn.textContent = `CAM ▸ ${game.cycleCamera()}`;
  });
  bar.appendChild(camBtn);

  app.appendChild(bar);

  // --- Story HUD ---
  const storyPanel = document.createElement('div');
  storyPanel.className = 'story-panel';
  storyPanel.innerHTML =
    '<div class="sp-title"></div>' +
    '<div class="sp-sub"></div>' +
    '<div class="sp-row"><span class="sp-timer"></span><span class="sp-frags"></span></div>' +
    '<div class="sp-objectives"></div>';
  app.appendChild(storyPanel);
  const stTitle = storyPanel.querySelector('.sp-title') as HTMLElement;
  const stSub = storyPanel.querySelector('.sp-sub') as HTMLElement;
  const stTimer = storyPanel.querySelector('.sp-timer') as HTMLElement;
  const stFrags = storyPanel.querySelector('.sp-frags') as HTMLElement;
  const stObj = storyPanel.querySelector('.sp-objectives') as HTMLElement;

  // Dialogue box
  const dlg = document.createElement('div');
  dlg.className = 'dialogue';
  dlg.style.display = 'none';
  dlg.innerHTML = '<div class="dg-speaker"></div><div class="dg-text"></div><button class="dg-next">NEXT ▸</button>';
  app.appendChild(dlg);
  const dgSpeaker = dlg.querySelector('.dg-speaker') as HTMLElement;
  const dgText = dlg.querySelector('.dg-text') as HTMLElement;
  const dgNext = dlg.querySelector('.dg-next') as HTMLElement;
  dgNext.addEventListener('click', () => game.story.advanceDialogue());

  // Overlay (mission complete / failed / ending)
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.style.display = 'none';
  app.appendChild(overlay);
  const overlayBody = document.createElement('div');
  overlayBody.className = 'overlay-body';
  overlay.appendChild(overlayBody);

  function showOverlay(title: string, bodyHtml: string): void {
    overlayBody.innerHTML =
      `<h2>${title}</h2>${bodyHtml}` +
      '<button class="dg-next ov-restart">RESTART</button>';
    overlay.style.display = 'flex';
    overlayBody.querySelector('.ov-restart')?.addEventListener('click', () => location.reload());
  }
  function hideOverlay(): void {
    overlay.style.display = 'none';
  }

  // Decision bar (final boss)
  const decisionBar = document.createElement('div');
  decisionBar.className = 'decision-bar';
  decisionBar.innerHTML =
    '<span>NEXUS core disabled. Choose its fate:</span>' +
    '<div class="decision-row">' +
    '<button data-c="restore">RESTORE</button>' +
    '<button data-c="destroy">DESTROY</button>' +
    '<button data-c="control">CONTROL</button>' +
    '</div>';
  decisionBar.style.display = 'none';
  app.appendChild(decisionBar);
  for (const b of Array.from(decisionBar.querySelectorAll('button[data-c]'))) {
    b.addEventListener('click', () => {
      const code = b.getAttribute('data-c') as 'restore' | 'destroy' | 'control';
      game.story.decideFinal(code);
      void reportDecision(game.story.currentChapter ?? 0, code);
    });
  }

  // Glitch interrupt (secret unlock): triggered by the story director.
  const glitch = document.createElement('div');
  glitch.className = 'glitch-overlay';
  glitch.innerHTML =
    '<div class="glitch-text">// SIGNAL CORRUPTED //</div>' +
    '<div class="glitch-text g2">TRUTH_0xDD…</div>' +
    '<div class="glitch-text g3">▚▞▚▞▚</div>';
  glitch.style.display = 'none';
  app.appendChild(glitch);
  window.addEventListener('codequest:glitch', () => {
    glitch.style.display = 'flex';
    window.setTimeout(() => {
      glitch.style.display = 'none';
    }, 2200);
  });

  // --- HUD refresh loop ---
  let lastPhase = '';
  let lastPaused = false;
  setInterval(() => {
    // Pause menu: follow Escape-driven pause state (only when not in a menu).
    if (!ui.isOpen()) {
      if (game.isPaused && !lastPaused) ui.showPause();
      else if (!game.isPaused && lastPaused) ui.hideAll();
    }
    lastPaused = game.isPaused;

    const s = game.player.stats;
    hpFill.style.width = `${(s.health / s.maxHealth) * 100}%`;
    enFill.style.width = `${(s.energy / s.maxEnergy) * 100}%`;
    stFill.style.width = `${(s.stamina / s.maxStamina) * 100}%`;

    const w = game.combat.getWeaponInfo();
    const sc = game.combat.getScore();
    weaponEl.textContent = `${w.name} — ${w.label}${w.reloading ? ' (reloading)' : ''}`;
    killEl.textContent = `SCORE ${sc.score} · KILLS ${sc.kills} · AI LVL ${sc.level}`;

    const last = game.player.messages[game.player.messages.length - 1];
    msgEl.textContent = last ?? '';

    // Story panel
    const story = game.story;
    stTitle.textContent = story.title;
    stSub.textContent = story.subtitle;
    stTimer.textContent = '⏱ ' + story.timerLabel;
    stFrags.textContent = 'MEMORY ' + story.fragments + '/5';
    stObj.innerHTML = story.objectives
      .list()
      .map((o) => `<div class="obj ${o.done ? 'done' : ''}">${o.done ? '✔' : '▸'} ${o.title}</div>`)
      .join('');

    // Dialogue
    if (story.dialogue.isActive && story.dialogue.current) {
      dlg.style.display = 'block';
      dgSpeaker.textContent = story.dialogue.current.speaker;
      dgText.textContent = story.dialogue.current.text;
    } else {
      dlg.style.display = 'none';
    }

    // Overlays (only rebuild on state change)
    const key = `${story.phase}|${story.ending}|${story.decisionAvailable}`;
    if (key !== lastPhase) {
      lastPhase = key;
      if (story.phase === 'complete' || story.phase === 'final') {
        void reportCompletion(
          game.story.currentChapter ?? 0,
          story.phase === 'final' ? story.ending : story.ending === 'false' ? undefined : story.ending,
        );
      }
      if (story.phase === 'failed') {
        showOverlay('MISSION FAILED', 'The 30-minute countdown ended. NEXUS sealed the campus behind the firewall.');
      } else if (story.phase === 'complete') {
        if (story.ending === 'false') {
          showOverlay('MISSION COMPLETE', 'You silenced NEXUS and the countdown halted. The campus is safe.<br><small class="dim">The firewalls hold — for now.</small>');
        } else {
          showOverlay('MISSION COMPLETE', 'All threats neutralized. Neo-DAVV breathes again.');
        }
      } else if (story.phase === 'final') {
        const map: Record<string, string> = {
          restore: 'NEXUS RESTORED — the guardian AI protects humanity once more.',
          destroy: 'NEXUS DESTROYED — a new era begins without the overseer.',
          control: 'NEXUS CONTROLLED — humanity holds the keys to its own protector.',
          true_hero: 'You restored NEXUS, rescued Aarav, and kept ECHO alive. Humanity has its guardian again.',
          cost_of_victory: 'Humanity survives — but a companion was lost along the way.',
          rise_of_kaal: 'The countdown hit zero. Dr. Kaal\'s takeover succeeded. Neo-DAVV falls to its new master.',
          fallen_hero: 'Aryan fell in the final mission. The campus is lost.',
          new_villain: 'Aryan now commands NEXUS. He has become what he swore to destroy.',
          false_victory: 'NEXUS is down — but memory fragments remain hidden. Some truths stay buried.',
        };
        showOverlay(
          'ENDING',
          `<p>${map[story.ending] ?? ''}</p>` +
            `<p class="dim">MEMORY ${story.fragments}/5 · decision: ${String(story.ending).replace(/_/g, ' ')}</p>` +
            `<p class="dim">FINAL SCORE ${game.combat.getScore().score} · KILLS ${game.combat.getScore().kills}</p>`,
        );
      } else {
        hideOverlay();
      }
    }

    decisionBar.style.display = story.decisionAvailable ? 'block' : 'none';
  }, 120);

  window.addEventListener('beforeunload', () => game.dispose());
}

boot().catch((err) => {
  console.error('Failed to start CodeQuest:', err);
  const app = document.getElementById('app');
  if (app) {
    app.textContent = 'Failed to start: ' + String(err);
  }
});
