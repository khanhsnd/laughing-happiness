/** Raw device state. What a key means is decided by PlayerController. */
export class Input {
  constructor(surface) {
    this.keys = new Set(); this.pressed = new Set(); this.buttons = new Set();
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    this.stick = { x: 0, y: 0, active: false };
    this.touch = false;
    addEventListener('keydown', (e) => {
      if (['Space', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.reset());
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { this.mouse.x = e.clientX; this.mouse.y = e.clientY; } });
    surface.addEventListener('pointerdown', (e) => {
      window.focus();
      if (e.pointerType === 'touch') this.setTouch(); else this.buttons.add(e.button);
    });
    addEventListener('pointerup', (e) => this.buttons.delete(e.button));
  }
  setTouch() { this.touch = true; document.documentElement.classList.add('touch'); }
  hit(code) { return this.pressed.has(code); }
  virtual(code, down) { if (down) { this.pressed.add(code); this.keys.add(code); } else this.keys.delete(code); }
  endFrame() { this.pressed.clear(); }
  reset() { this.keys.clear(); this.buttons.clear(); this.stick.x = this.stick.y = 0; }

  bindStick(el, knob) {
    let id = null;
    const move = (e) => {
      if (e.pointerId !== id) return;
      const r = el.getBoundingClientRect(), R = r.width / 2;
      let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; }
      Object.assign(this.stick, { x, y, active: true });
      knob.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`;
    };
    const end = (e) => { if (e.pointerId !== id) return; id = null; Object.assign(this.stick, { x: 0, y: 0, active: false }); knob.style.transform = ''; };
    el.addEventListener('pointerdown', (e) => { this.setTouch(); id = e.pointerId; el.setPointerCapture(id); move(e); });
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
}
