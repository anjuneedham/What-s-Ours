/** Keyboard, mouse and touch all reduce to one stick, one look delta and named actions. */
export type Action = 'attack' | 'aim' | 'dodge' | 'jump' | 'use' | 'call' | 'swap' | 'crouch' | 'point' | 'eat' | 'journal' | 'pause' | 'run' | 'skip';
const KEYS: Record<string, Action> = {
  Space: 'jump', KeyR: 'dodge', KeyE: 'use', KeyQ: 'call', Tab: 'swap', KeyC: 'crouch', KeyG: 'point', KeyF: 'eat',
  KeyJ: 'journal', Escape: 'pause', KeyP: 'pause', ShiftLeft: 'run', ShiftRight: 'run', Enter: 'skip',
};

export class Input {
  stick = { x: 0, y: 0 };
  look = { x: 0, y: 0 };
  touch = matchMedia('(pointer: coarse)').matches;
  private keys = new Set<string>();
  private held = new Set<Action>();
  private edge = new Set<Action>();
  private rel = new Set<Action>();
  private tStick = { x: 0, y: 0 };
  private stickId = -1; private lookId = -1;
  private o = { x: 0, y: 0 }; private last = { x: 0, y: 0 };
  private drag = false;
  /** Set false while menus are open so clicks don't grab the pointer. */
  active = false;
  onKind: (touch: boolean) => void = () => {};

  constructor(private el: HTMLElement, private knob: HTMLElement, private ring: HTMLElement) {
    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      const a = KEYS[e.code];
      if (a) this.press(a);
      if (e.code === 'Space') this.press('skip');
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a) this.release(a); });
    addEventListener('blur', () => this.clear());
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e));
    addEventListener('pointerup', (e) => this.up(e));
    addEventListener('pointercancel', (e) => this.up(e));
  }
  press(a: Action) { this.held.add(a); this.edge.add(a); }
  release(a: Action) { if (this.held.delete(a)) this.rel.add(a); }
  clear() { this.keys.clear(); this.held.clear(); this.tStick = { x: 0, y: 0 }; this.stickId = this.lookId = -1; this.ring.style.opacity = '0'; }
  is(a: Action) { return this.held.has(a); }
  hit(a: Action) { return this.edge.has(a); }
  let(a: Action) { return this.rel.has(a); }

  private setTouch(t: boolean) { if (this.touch !== t) { this.touch = t; this.onKind(t); } }
  private down(e: PointerEvent) {
    this.press('skip');
    if (!this.active) return;
    if (e.pointerType === 'mouse') {
      this.setTouch(false);
      const locked = document.pointerLockElement === this.el;
      if (!locked) {
        try { (this.el.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* sandboxed: dragging still turns the camera */ }
        this.drag = true;
      }
      if (e.button === 0) this.press('attack');
      if (e.button === 2) this.press('aim');
      return;
    }
    this.setTouch(true);
    if (e.clientX < innerWidth * 0.42 && this.stickId < 0) {
      this.stickId = e.pointerId; this.o = { x: e.clientX, y: e.clientY };
      this.ring.style.opacity = '1'; this.ring.style.left = e.clientX + 'px'; this.ring.style.top = e.clientY + 'px';
      this.knob.style.transform = '';
    } else if (this.lookId < 0) { this.lookId = e.pointerId; this.last = { x: e.clientX, y: e.clientY }; }
  }
  private move(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
      if (this.active && (document.pointerLockElement === this.el || this.drag)) { this.look.x += e.movementX; this.look.y += e.movementY; }
      return;
    }
    if (e.pointerId === this.stickId) {
      const dx = e.clientX - this.o.x, dy = e.clientY - this.o.y, l = Math.hypot(dx, dy) || 1, m = Math.min(l, 52);
      this.tStick = { x: (dx / l) * (m / 52), y: (dy / l) * (m / 52) };
      this.knob.style.transform = `translate(${(dx / l) * m}px,${(dy / l) * m}px)`;
    } else if (e.pointerId === this.lookId) this.lookBy(e);
  }
  private lookBy(e: { clientX: number; clientY: number }) {
    this.look.x += (e.clientX - this.last.x) * 1.9; this.look.y += (e.clientY - this.last.y) * 1.9;
    this.last = { x: e.clientX, y: e.clientY };
  }
  private up(e: PointerEvent) {
    if (e.pointerType === 'mouse') {
      this.drag = false;
      if (e.button === 0) this.release('attack');
      if (e.button === 2) this.release('aim');
      return;
    }
    if (e.pointerId === this.stickId) { this.stickId = -1; this.tStick = { x: 0, y: 0 }; this.ring.style.opacity = '0'; }
    if (e.pointerId === this.lookId) this.lookId = -1;
  }
  /** A touch button. The spear button doubles as a look pad, so one thumb aims and throws. */
  button(el: HTMLElement, a: Action, looks = false) {
    let id = -1;
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); id = e.pointerId; el.setPointerCapture(id); this.last = { x: e.clientX, y: e.clientY }; el.classList.add('on'); this.press(a); });
    el.addEventListener('pointermove', (e) => { if (looks && e.pointerId === id) this.lookBy(e); });
    const end = (e: PointerEvent) => { if (e.pointerId === id) { id = -1; el.classList.remove('on'); this.release(a); } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  poll() {
    const k = (a: string, b: string) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    let x = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + this.tStick.x;
    let y = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + this.tStick.y;
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
    this.stick = { x, y };
  }
  /** Call at the end of the frame. */
  flush() { this.edge.clear(); this.rel.clear(); this.look = { x: 0, y: 0 }; }
}
