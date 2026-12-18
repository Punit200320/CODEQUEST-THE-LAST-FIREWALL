const PHASE_LABELS = ['PHASE 1', 'PHASE 2', 'PHASE 3', 'FINAL PHASE'];
const PHASE_COLORS = ['#39ff88', '#ffc23a', '#ff7a2a', '#ff3a3a'];

/**
 * BossHealthUI — a DOM health bar for the NEXUS boss (name, HP bar, phase).
 */
export class BossHealthUI {
  private readonly el: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly phase: HTMLElement;

  constructor() {
    this.el = document.createElement('div');
    this.el.className = 'boss-hud';
    this.el.innerHTML =
      '<div class="boss-name">◈ NEXUS</div>' +
      '<div class="boss-bar"><div class="boss-fill"></div></div>' +
      '<div class="boss-phase"></div>';
    document.body.appendChild(this.el);
    this.fill = this.el.querySelector('.boss-fill') as HTMLElement;
    this.phase = this.el.querySelector('.boss-phase') as HTMLElement;
    this.hide();
  }

  update(hp: number, maxHp: number, phaseIndex: number): void {
    const frac = Math.max(0, Math.min(1, hp / maxHp));
    this.fill.style.width = `${frac * 100}%`;
    this.fill.style.background = PHASE_COLORS[Math.min(3, phaseIndex)];
    this.phase.textContent = PHASE_LABELS[Math.min(3, phaseIndex)];
  }

  show(): void {
    this.el.style.display = 'block';
  }

  hide(): void {
    this.el.style.display = 'none';
  }
}
