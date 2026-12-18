import './style.css';
import { Game } from './game/Game';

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

  // --- HUD refresh loop ---
  setInterval(() => {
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
