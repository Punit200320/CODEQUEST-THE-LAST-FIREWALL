/**
 * InputManager — centralizes keyboard/mouse input for the player controller.
 * Tracks held keys, edge-triggered presses (consumed once per frame), mouse
 * motion deltas, and mouse buttons. Also handles pause + pointer lock.
 */
export class InputManager {
  /** Currently-held keyboard codes (e.g. 'KeyW'). */
  readonly keys = new Set<string>();

  /** Edge-triggered presses awaiting consumption this frame. */
  private readonly pressed = new Set<string>();

  /** Currently-held mouse buttons (0 = left, 2 = right). */
  readonly mouseDown = new Set<number>();

  /** Edge-triggered mouse clicks awaiting consumption. */
  private readonly clicked = new Set<number>();

  /** Accumulated mouse motion since last update(). */
  private mouseDX = 0;
  private mouseDY = 0;

  paused = false;
  pointerLocked = false;

  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        this.paused = !this.paused;
        document.exitPointerLock?.();
        return;
      }
      if (this.paused) return;
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('mousemove', (e) => {
      if (this.paused) return;
      this.mouseDX += e.movementX || 0;
      this.mouseDY += e.movementY || 0;
    });

    window.addEventListener('mousedown', (e) => {
      this.mouseDown.add(e.button);
      this.clicked.add(e.button);
    });

    window.addEventListener('mouseup', (e) => {
      this.mouseDown.delete(e.button);
    });

    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    });
  }

  /** True while a key is held. */
  key(code: string): boolean {
    return this.keys.has(code);
  }

  /** True exactly once per press (consumes it). */
  pressedKey(code: string): boolean {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  isDown(button: number): boolean {
    return this.mouseDown.has(button);
  }

  /** True exactly once per click (consumes it). */
  clickedButton(button: number): boolean {
    if (this.clicked.has(button)) {
      this.clicked.delete(button);
      return true;
    }
    return false;
  }

  /** Mouse motion since last update (cleared by update()). */
  mouseDelta(): { x: number; y: number } {
    return { x: this.mouseDX, y: this.mouseDY };
  }

  requestPointerLock(): void {
    // Pointer lock can be rejected (no user gesture, iframe, automation). Swallow
    // the rejection so it doesn't surface as an unhandled console error.
    try {
      const p = this.canvas.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
      /* pointer lock unavailable — ignore */
    }
  }

  /** Call every frame; clears per-frame accumulators. */
  update(): void {
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.clicked.clear();
    if (this.paused) this.pressed.clear();
  }
}
