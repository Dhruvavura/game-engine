export class InputManager {
  constructor(domTarget) {
    this.keys = {};
    this.buf = { jump: 0, attack: 0, parry: 0, dash: 0, fervor: 0, heal: 0, interact: 0 };
    this.onAnyStart = null;
    this.onToggleTele = null;

    this.map = {
      KeyA: 'left', ArrowLeft: 'left',
      KeyD: 'right', ArrowRight: 'right',
      KeyW: 'up', ArrowUp: 'up', Space: 'up',
      KeyS: 'down', ArrowDown: 'down',
      KeyJ: 'attack', KeyZ: 'attack',
      KeyK: 'parry', KeyX: 'parry',
      KeyL: 'dash', KeyC: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
      KeyF: 'fervor', KeyR: 'heal', KeyH: 'heal', KeyE: 'interact'
    };

    addEventListener('keydown', e => {
      if (e.repeat) return;
      if (e.code === 'Tab') { e.preventDefault(); this.onToggleTele?.(); return; }
      if (this.onAnyStart?.()) { e.preventDefault(); return; }
      const action = this.map[e.code];
      if (action) { this.press(action); e.preventDefault(); }
    });

    addEventListener('keyup', e => {
      const action = this.map[e.code];
      if (action) this.keys[action] = 0;
    });

    domTarget.addEventListener('mousedown', e => {
      if (this.onAnyStart?.()) return;
      this.press(e.button === 2 ? 'parry' : 'attack');
    });
    domTarget.addEventListener('mouseup', e => {
      this.keys[e.button === 2 ? 'parry' : 'attack'] = 0;
    });
    domTarget.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('blur', () => this.clear());
  }

  press(action) {
    if (!this.keys[action]) {
      this.keys[action] = 1;
      if (action === 'up') this.buf.jump = 0.14;
      if (action === 'attack') this.buf.attack = 0.22;
      if (action === 'parry') this.buf.parry = 0.16;
      if (action === 'dash') this.buf.dash = 0.16;
      if (action === 'fervor') this.buf.fervor = 0.16;
      if (action === 'heal') this.buf.heal = 0.16;
      if (action === 'interact') this.buf.interact = 0.16;
    }
  }

  tick(dt) {
    for (const k in this.buf) this.buf[k] = Math.max(0, this.buf[k] - dt);
  }

  consume(k) {
    if (this.buf[k] > 0) { this.buf[k] = 0; return true; }
    return false;
  }

  dirX() { return (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0); }

  clear() {
    for (const k in this.keys) this.keys[k] = 0;
    for (const k in this.buf) this.buf[k] = 0;
  }
}
