import { AudioManager } from './AudioManager';

/**
 * UIManager — builds and controls the non-gameplay screens: main menu, pause,
 * settings, controls, credits, level select, and the backend-pending screens
 * (leaderboard / achievements / login). Kept separate from the in-world HUD.
 */

export interface UIActions {
  newGame(): void;
  continueGame(): void;
  selectLevel(index: number): void;
  applyQuality(level: 'low' | 'medium' | 'high'): void;
  setFullscreen(on: boolean): void;
  resumeFromPause(): void;
  restartGame(): void;
}

const LEVELS = [
  'The Silent Campus',
  'Beneath the Campus',
  'The Machine Graveyard',
  'Inside the AI Mind',
  'The Last Firewall',
  'The Puppet Master',
  'The Final Protocol',
];

const CONTROLS: [string, string][] = [
  ['W A S D', 'Move'],
  ['Mouse', 'Look / aim'],
  ['LMB', 'Fire weapon'],
  ['RMB', 'Precision aim'],
  ['Space', 'Jump'],
  ['Shift', 'Sprint (stamina)'],
  ['Q', 'Dodge roll'],
  ['C', 'Crouch'],
  ['R', 'Reload'],
  ['E', 'Interact'],
  ['1-4', 'Switch weapons'],
  ['Esc', 'Pause'],
];

function el(tag: string, className: string, html = ''): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

export class UIManager {
  private root: HTMLElement;
  private screens = new Map<string, HTMLElement>();
  private current: string | null = null;
  private quality: 'low' | 'medium' | 'high' = 'high';
  private settingsFromPause = false;

  constructor(
    app: HTMLElement,
    private readonly audio: AudioManager,
    private readonly actions: UIActions,
  ) {
    this.root = el('div', 'ui-root');
    this.root.style.display = 'none';
    app.appendChild(this.root);
    this.buildAll();
    this.root.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('button')) this.audio.playClick();
    });
  }

  /** True when any full menu screen is currently visible. */
  isOpen(): boolean {
    return this.current !== null;
  }

  getHome(): void {
    this.show('home');
  }

  showPause(): void {
    this.show('pause');
  }

  hideAll(): void {
    this.root.style.display = 'none';
    for (const s of this.screens.values()) s.style.display = 'none';
    this.current = null;
  }

  private show(name: string): void {
    this.root.style.display = 'flex';
    for (const [k, s] of this.screens) s.style.display = k === name ? 'flex' : 'none';
    this.current = name;
  }

  private goBackTo(name: string): void {
    this.audio.playClick();
    this.show(name);
  }

  // ------------------------------------------------------------ build

  private buildAll(): void {
    this.screens.set('home', this.buildHome());
    this.screens.set('pause', this.buildPause());
    this.screens.set('settings', this.buildSettings());
    this.screens.set('controls', this.buildControls());
    this.screens.set('credits', this.buildCredits());
    this.screens.set('levels', this.buildLevels());
    this.screens.set('leaderboard', this.buildPending('LEADERBOARD', 'Scores sync to the server after backend deployment.'));
    this.screens.set('achievements', this.buildPending('ACHIEVEMENTS', 'Unlocked achievements will appear here once the server is live.'));
    this.screens.set('login', this.buildLogin());
    for (const s of this.screens.values()) this.root.appendChild(s);
  }

  private titleSmall(text: string): string {
    return `<h2 class="ui-title">${text}</h2>`;
  }

  private buildHome(): HTMLElement {
    const s = el('div', 'screen home');
    s.innerHTML =
      '<div class="home-logo">CODEQUEST</div>' +
      '<div class="home-logo-sub">— THE LAST FIREWALL —</div>' +
      '<div class="menu-col">' +
      '<button data-a="newGame">NEW GAME</button>' +
      '<button data-a="continueGame">CONTINUE</button>' +
      '<button data-a="levels">LEVEL SELECTION</button>' +
      '<button data-a="leaderboard">LEADERBOARD</button>' +
      '<button data-a="achievements">ACHIEVEMENTS</button>' +
      '<button data-a="settings">SETTINGS</button>' +
      '<button data-a="controls">CONTROLS</button>' +
      '<button data-a="credits">CREDITS</button>' +
      '<button data-a="login">LOGIN / REGISTER</button>' +
      '</div>';
    s.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
      b.addEventListener('click', () => {
        const a = b.dataset.a as string;
        if (a === 'newGame') this.actions.newGame();
        else if (a === 'continueGame') this.actions.continueGame();
        else if (a === 'settings') { this.settingsFromPause = false; this.goBackTo('settings'); }
        else if (a === 'controls') this.goBackTo('controls');
        else if (a === 'credits') this.goBackTo('credits');
        else if (a === 'levels') this.goBackTo('levels');
        else if (a === 'leaderboard') this.goBackTo('leaderboard');
        else if (a === 'achievements') this.goBackTo('achievements');
        else if (a === 'login') this.goBackTo('login');
      });
    });
    return s;
  }

  private buildPause(): HTMLElement {
    const s = el('div', 'screen pause');
    s.innerHTML =
      this.titleSmall('PAUSED') +
      '<div class="menu-col">' +
      '<button data-a="resume">RESUME</button>' +
      '<button data-a="settings">SETTINGS</button>' +
      '<button data-a="quit">QUIT TO MENU</button>' +
      '</div>';
    s.querySelectorAll<HTMLButtonElement>('button[data-a]').forEach((b) => {
      b.addEventListener('click', () => {
        const a = b.dataset.a as string;
        if (a === 'resume') this.actions.resumeFromPause();
        else if (a === 'settings') { this.settingsFromPause = true; this.goBackTo('settings'); }
        else if (a === 'quit') this.actions.restartGame();
      });
    });
    return s;
  }

  private buildSettings(): HTMLElement {
    const s = el('div', 'screen settings');
    const qualityRow =
      '<div class="set-row">' +
      '<span class="set-label">Graphics preset</span>' +
      '<div class="seg">' +
      '<button data-q="low">LOW</button>' +
      '<button data-q="medium">MED</button>' +
      '<button data-q="high">HIGH</button>' +
      '</div></div>';
    const fullRow =
      '<div class="set-row"><span class="set-label">Fullscreen</span>' +
      '<label class="toggle"><input type="checkbox" id="set-fs"><span></span></label></div>';
    const vol = (id: string, label: string, def: number) =>
      `<div class="set-row"><span class="set-label">${label}</span>` +
      `<input type="range" min="0" max="100" value="${Math.round(def * 100)}" id="${id}"></div>`;
    s.innerHTML =
      this.titleSmall('SETTINGS') +
      '<div class="set-stack">' +
      qualityRow +
      '<div class="set-row"><span class="set-label">Render resolution</span><span class="set-static" id="set-res">Native</span></div>' +
      '<div class="set-row"><span class="set-label">Shadows</span><span class="set-static" id="set-shadow"></span></div>' +
      '<div class="set-row"><span class="set-label">Glow</span><span class="set-static" id="set-glow"></span></div>' +
      '<div class="set-row"><span class="set-label">Particles</span><span class="set-static" id="set-part"></span></div>' +
      '<div class="set-row"><span class="set-label">Mouse sensitivity</span><span class="set-static">Fixed (cameral)</span></div>' +
      vol('set-vol-master', 'Master volume', 0.8) +
      vol('set-vol-music', 'Music volume', 0.6) +
      vol('set-vol-sfx', 'Sound effects volume', 0.8) +
      fullRow +
      '</div>' +
      '<div class="menu-col"><button data-a="back">BACK</button></div>';

    const markQuality = () => {
      s.querySelectorAll<HTMLButtonElement>('button[data-q]').forEach((qb) => {
        qb.classList.toggle('active', qb.dataset.q === this.quality);
      });
      const staticish: Record<string, string> = {
        low: 'Low',
        medium: 'Medium',
        high: 'High',
      };
      const g = staticish[this.quality];
      (s.querySelector('#set-shadow') as HTMLElement).textContent = g;
      (s.querySelector('#set-glow') as HTMLElement).textContent = g;
      (s.querySelector('#set-part') as HTMLElement).textContent = g;
    };
    markQuality();

    s.querySelectorAll<HTMLButtonElement>('button[data-q]').forEach((b) => {
      b.addEventListener('click', () => {
        this.quality = b.dataset.q as 'low' | 'medium' | 'high';
        this.actions.applyQuality(this.quality);
        markQuality();
      });
    });

    const fs = s.querySelector('#set-fs') as HTMLInputElement;
    fs.addEventListener('change', () => this.actions.setFullscreen(fs.checked));

    const bindVol = (id: string, fn: (v: number) => void) => {
      (s.querySelector(id) as HTMLInputElement).addEventListener('input', (e) => {
        fn(Number((e.target as HTMLInputElement).value) / 100);
      });
    };
    bindVol('#set-vol-master', (v) => this.audio.setMasterVolume(v));
    bindVol('#set-vol-music', (v) => this.audio.setMusicVolume(v));
    bindVol('#set-vol-sfx', (v) => this.audio.setSfxVolume(v));

    s.querySelector('button[data-a="back"]')?.addEventListener('click', () => {
      const backTo = this.settingsFromPause ? 'pause' : 'home';
      this.settingsFromPause = false;
      this.goBackTo(backTo);
    });
    return s;
  }

  private buildControls(): HTMLElement {
    const rows = CONTROLS.map(([k, v]) => `<div class="ctl-row"><span class="ctl-key">${k}</span><span>${v}</span></div>`).join('');
    const s = el('div', 'screen controls');
    s.innerHTML = this.titleSmall('CONTROLS') + `<div class="ctl-list">${rows}</div>` + '<div class="menu-col"><button data-back>BACK</button></div>';
    s.querySelector('button[data-back]')?.addEventListener('click', () => this.goBackTo('home'));
    return s;
  }

  private buildCredits(): HTMLElement {
    const s = el('div', 'screen credits');
    s.innerHTML =
      this.titleSmall('CREDITS') +
      '<div class="credit-body">' +
      '<p>CodeQuest — The Last Firewall</p>' +
      '<p>An original cyberpunk 3D action-adventure built for the AWS Student Builder Group hackathon.</p>' +
      '<p>Engine: Babylon.js · TypeScript · Vite</p>' +
      '<p>All geometry, materials, audio (Web Audio API) and story are original / procedural.</p>' +
      '</div>' +
      '<div class="menu-col"><button data-back>BACK</button></div>';
    s.querySelector('button[data-back]')?.addEventListener('click', () => this.goBackTo('home'));
    return s;
  }

  private buildLevels(): HTMLElement {
    const s = el('div', 'screen levels');
    const buttons = LEVELS.map((name, i) => `<button data-lvl="${i}"><span class="lvl-n">0${i + 1}</span>${name}</button>`).join('');
    s.innerHTML =
      this.titleSmall('LEVEL SELECTION') +
      `<div class="menu-col">${buttons}</div>` +
      '<div class="menu-col"><button data-back>BACK</button></div>';
    s.querySelectorAll<HTMLButtonElement>('button[data-lvl]').forEach((b) => {
      b.addEventListener('click', () => this.actions.selectLevel(Number(b.dataset.lvl)));
    });
    s.querySelector('button[data-back]')?.addEventListener('click', () => this.goBackTo('home'));
    return s;
  }

  private buildPending(title: string, note: string): HTMLElement {
    const s = el('div', 'screen pending');
    s.innerHTML =
      this.titleSmall(title) +
      `<div class="credit-body"><p>${note}</p><p class="dim">This section activates once the Spring Boot backend and API integration are deployed.</p></div>` +
      '<div class="menu-col"><button data-back>BACK</button></div>';
    s.querySelector('button[data-back]')?.addEventListener('click', () => this.goBackTo('home'));
    return s;
  }

  private buildLogin(): HTMLElement {
    const s = el('div', 'screen login');
    s.innerHTML =
      this.titleSmall('LOGIN / REGISTER') +
      '<div class="login-form">' +
      '<input type="text" placeholder="username (disabled)" disabled autocomplete="off">' +
      '<input type="password" placeholder="password (disabled)" disabled autocomplete="new-password">' +
      '<div class="menu-col">' +
      '<button disabled>SIGN IN — COMING SOON</button>' +
      '<button disabled>REGISTER — COMING SOON</button>' +
      '</div>' +
      '<p class="dim">Authentication is not available yet — it ships with the Spring Boot backend.</p>' +
      '<p class="dim warn">You are playing in GUEST MODE. Progress is stored only on this device and is never uploaded.</p>' +
      '</div>' +
      '<div class="menu-col"><button data-back>BACK</button></div>';
    s.querySelector('button[data-back]')?.addEventListener('click', () => this.goBackTo('home'));
    return s;
  }
}
