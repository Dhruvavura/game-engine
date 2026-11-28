// Part 9: Camera & Cinematic Framing System
// Supports dead zones, look-ahead, zoom, world boundaries, weight-scaled shake,
// and temporary cinematic focus targets (boss intros, puzzle reveals, dialogue).

export class CameraController {
  constructor({ viewW = 900, viewH = 500 } = {}) {
    this.x = 200;
    this.y = 380;
    this.viewW = viewW;
    this.viewH = viewH;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.deadZoneX = 28;
    this.deadZoneY = 24;
    this.lookAhead = 65;
    this.bounds = { minX: 0, maxX: 2400, minY: 0, maxY: 700 };
    this.trauma = 0;
    this.focus = null; // { x, y, zoom, timer }
  }

  setBounds(bounds) {
    this.bounds = { ...this.bounds, ...bounds };
  }

  addTrauma(amount, weightScale = 1.0) {
    this.trauma = Math.min(18, this.trauma + amount * Math.max(0.4, weightScale));
  }

  focusOn(x, y, zoom = 1.15, duration = 2.0) {
    this.focus = { x, y, zoom, timer: duration };
    this.targetZoom = zoom;
  }

  clearFocus() {
    this.focus = null;
    this.targetZoom = 1.0;
  }

  update(target, dt) {
    this.trauma *= Math.pow(0.002, dt);

    let tx, ty;
    if (this.focus) {
      tx = this.focus.x;
      ty = this.focus.y;
      if (this.focus.timer > 0) {
        this.focus.timer -= dt;
        if (this.focus.timer <= 0) this.clearFocus();
      }
    } else {
      const desiredX = target.x + target.w * 0.5 + (target.f || 1) * this.lookAhead;
      const desiredY = target.y + target.h * 0.5 - 20;
      tx = Math.abs(desiredX - this.x) > this.deadZoneX ? desiredX : this.x;
      ty = Math.abs(desiredY - this.y) > this.deadZoneY ? desiredY : this.y;
    }

    const followK = 1 - Math.pow(0.002, dt);
    this.x += (tx - this.x) * followK;
    this.y += (ty - this.y) * followK;
    this.zoom += (this.targetZoom - this.zoom) * (1 - Math.pow(0.01, dt));

    // Clamp to room boundaries
    const halfW = (this.viewW / this.zoom) * 0.5;
    const halfH = (this.viewH / this.zoom) * 0.5;
    const minCX = this.bounds.minX + halfW;
    const maxCX = Math.max(minCX, this.bounds.maxX - halfW);
    const minCY = this.bounds.minY + halfH;
    const maxCY = Math.max(minCY, this.bounds.maxY - halfH);

    this.x = Math.max(minCX, Math.min(maxCX, this.x));
    this.y = Math.max(minCY, Math.min(maxCY, this.y));
  }

  getShakeOffset() {
    if (this.trauma <= 0.2) return { x: 0, y: 0 };
    return {
      x: (Math.random() - 0.5) * this.trauma * 1.4,
      y: (Math.random() - 0.5) * this.trauma * 1.4
    };
  }
}
