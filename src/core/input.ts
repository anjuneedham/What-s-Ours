/**
 * Unified touch and keyboard input.
 *
 * Touch is the primary target: the left half of the screen is a dynamic
 * joystick that appears wherever the thumb lands, and the HUD registers circular
 * action buttons each layout pass. Keyboard is kept in step so the game is
 * testable on a desktop.
 */

export type ActionId = 'attack' | 'dodge' | 'ability' | 'interact' | 'pause' | 'inventory';

interface ButtonZone {
  x: number;
  y: number;
  r: number;
}

export interface JoystickView {
  originX: number;
  originY: number;
  knobX: number;
  knobY: number;
}

const KEY_ACTIONS: Record<string, ActionId> = {
  Space: 'attack',
  KeyJ: 'attack',
  ShiftLeft: 'dodge',
  KeyK: 'dodge',
  KeyQ: 'ability',
  KeyL: 'ability',
  KeyE: 'interact',
  Enter: 'interact',
  Escape: 'pause',
  KeyP: 'pause',
  KeyI: 'inventory',
  Tab: 'inventory',
};

const MOVE_KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

/** Thumb travel, in CSS pixels, for full stick deflection. */
const STICK_RADIUS = 46;

/** A press that moves further than this is a drag, not a tap. */
const TAP_SLOP = 12;

export class Input {
  moveX = 0;
  moveY = 0;
  /** True while the player is actively steering (used to suppress drift). */
  moving = false;

  private buttons = new Map<ActionId, ButtonZone>();
  private held = new Set<ActionId>();
  private justPressed = new Set<ActionId>();
  private keysDown = new Set<string>();

  /** Pointer that owns the joystick, and the pointers owning each button. */
  private stickPointer: number | null = null;
  private stickOrigin = { x: 0, y: 0 };
  private stickPos = { x: 0, y: 0 };
  private pointerButtons = new Map<number, ActionId>();

  /** Taps anywhere that were not consumed by a button (advances dialogue etc). */
  private tapped = false;
  private tapPoint: { x: number; y: number } | null = null;

  /**
   * Menu mode turns the whole surface into a list: no joystick, drags scroll,
   * and a press only counts as a tap if it barely moved. Game mode keeps the
   * left-half joystick.
   */
  private menuMode = false;
  private pressPoint: { x: number; y: number } | null = null;
  private pressMoved = 0;
  private scrollAccum = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    canvas.addEventListener('pointerdown', this.onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', this.onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', this.onPointerUp, { passive: false });
    canvas.addEventListener('pointercancel', this.onPointerUp, { passive: false });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.releaseAll);
  }

  /** Switches between the in-game control scheme and list-style menu input. */
  setMenuMode(menu: boolean): void {
    if (this.menuMode === menu) return;
    this.menuMode = menu;
    this.stickPointer = null;
    this.pressPoint = null;
    this.scrollAccum = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.moving = false;
  }

  /** Vertical drag since the last call, in CSS pixels. Menu mode only. */
  consumeScroll(): number {
    const value = this.scrollAccum;
    this.scrollAccum = 0;
    return value;
  }

  /** Called by the HUD each layout pass with the current button positions. */
  setButtons(zones: ReadonlyArray<{ id: ActionId; x: number; y: number; r: number }>): void {
    this.buttons.clear();
    for (const zone of zones) this.buttons.set(zone.id, { x: zone.x, y: zone.y, r: zone.r });
  }

  isHeld(action: ActionId): boolean {
    return this.held.has(action);
  }

  /** True only on the frame the action began. */
  wasPressed(action: ActionId): boolean {
    return this.justPressed.has(action);
  }

  /** A tap that no action button claimed. */
  consumeTap(): { x: number; y: number } | null {
    if (!this.tapped) return null;
    this.tapped = false;
    const point = this.tapPoint;
    this.tapPoint = null;
    return point;
  }

  get joystick(): JoystickView | null {
    if (this.stickPointer === null) return null;
    return {
      originX: this.stickOrigin.x,
      originY: this.stickOrigin.y,
      knobX: this.stickPos.x,
      knobY: this.stickPos.y,
    };
  }

  /** Clears edge-triggered state. Call once at the end of each frame. */
  endFrame(): void {
    this.justPressed.clear();
    this.tapped = false;
    this.tapPoint = null;
  }

  private press(action: ActionId): void {
    if (!this.held.has(action)) this.justPressed.add(action);
    this.held.add(action);
  }

  private release(action: ActionId): void {
    this.held.delete(action);
  }

  private localPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private hitButton(x: number, y: number): ActionId | null {
    let best: ActionId | null = null;
    let bestDist = Infinity;
    for (const [id, zone] of this.buttons) {
      const d = Math.hypot(x - zone.x, y - zone.y);
      // A generous margin: thumbs are imprecise, and the nearest button wins.
      if (d <= zone.r * 1.25 && d < bestDist) {
        best = id;
        bestDist = d;
      }
    }
    return best;
  }

  private onPointerDown = (e: PointerEvent): void => {
    e.preventDefault();
    this.canvas.setPointerCapture?.(e.pointerId);
    const { x, y } = this.localPoint(e);

    const button = this.hitButton(x, y);
    if (button) {
      this.pointerButtons.set(e.pointerId, button);
      this.press(button);
      return;
    }

    if (this.menuMode) {
      // Defer the decision to pointerup: a press that travels is a scroll.
      this.pressPoint = { x, y };
      this.pressMoved = 0;
      return;
    }

    // Left half steers; the right half is reserved for buttons and taps.
    if (x < this.canvas.clientWidth * 0.5 && this.stickPointer === null) {
      this.stickPointer = e.pointerId;
      this.stickOrigin = { x, y };
      this.stickPos = { x, y };
      return;
    }

    this.tapped = true;
    this.tapPoint = { x, y };
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.menuMode) {
      if (!this.pressPoint) return;
      e.preventDefault();
      const { x, y } = this.localPoint(e);
      this.scrollAccum += y - this.pressPoint.y;
      this.pressMoved += Math.hypot(x - this.pressPoint.x, y - this.pressPoint.y);
      this.pressPoint = { x, y };
      return;
    }
    if (e.pointerId !== this.stickPointer) return;
    e.preventDefault();
    const { x, y } = this.localPoint(e);
    this.stickPos = { x, y };

    const dx = x - this.stickOrigin.x;
    const dy = y - this.stickOrigin.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 6) {
      this.moveX = 0;
      this.moveY = 0;
      this.moving = false;
      return;
    }
    const scale = Math.min(1, dist / STICK_RADIUS) / dist;
    this.moveX = dx * scale;
    this.moveY = dy * scale;
    this.moving = true;

    // Let the origin trail the thumb so long drags never hit the stick's edge.
    if (dist > STICK_RADIUS) {
      this.stickOrigin.x = x - (dx / dist) * STICK_RADIUS;
      this.stickOrigin.y = y - (dy / dist) * STICK_RADIUS;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const button = this.pointerButtons.get(e.pointerId);
    if (button) {
      this.release(button);
      this.pointerButtons.delete(e.pointerId);
    }
    if (this.menuMode && this.pressPoint) {
      if (this.pressMoved < TAP_SLOP) {
        this.tapped = true;
        this.tapPoint = this.localPoint(e);
      }
      this.pressPoint = null;
      this.pressMoved = 0;
    }
    if (e.pointerId === this.stickPointer) {
      this.stickPointer = null;
      this.moveX = 0;
      this.moveY = 0;
      this.moving = false;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.repeat) return;
    const action = KEY_ACTIONS[e.code];
    if (action) {
      e.preventDefault();
      this.press(action);
    }
    if (MOVE_KEYS[e.code]) {
      e.preventDefault();
      this.keysDown.add(e.code);
      this.applyKeyboardMove();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const action = KEY_ACTIONS[e.code];
    if (action) this.release(action);
    if (this.keysDown.delete(e.code)) this.applyKeyboardMove();
  };

  private releaseAll = (): void => {
    this.held.clear();
    this.keysDown.clear();
    this.pointerButtons.clear();
    this.stickPointer = null;
    this.pressPoint = null;
    this.scrollAccum = 0;
    this.moveX = 0;
    this.moveY = 0;
    this.moving = false;
  };

  private applyKeyboardMove(): void {
    // Only take over the stick when the touch joystick is idle, so a player
    // using both never gets contradictory input.
    if (this.stickPointer !== null) return;
    let x = 0;
    let y = 0;
    for (const code of this.keysDown) {
      const [dx, dy] = MOVE_KEYS[code];
      x += dx;
      y += dy;
    }
    const len = Math.hypot(x, y);
    this.moveX = len > 0 ? x / len : 0;
    this.moveY = len > 0 ? y / len : 0;
    this.moving = len > 0;
  }
}
