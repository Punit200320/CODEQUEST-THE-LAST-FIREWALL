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

  const hud = document.createElement('div');
  hud.className = 'hud';
  hud.textContent = 'CODEQUEST — THE LAST FIREWALL · PHASE 0 SCAFFOLD';
  app.appendChild(hud);

  const game = new Game(canvas);

  // Basic window-unload hygiene.
  window.addEventListener('beforeunload', () => game.dispose());
}

boot().catch((err) => {
  console.error('Failed to start CodeQuest:', err);
  const app = document.getElementById('app');
  if (app) {
    app.textContent = 'Failed to start: ' + String(err);
  }
});
