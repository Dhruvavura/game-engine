import { drawLadderDebug } from './Ladders.js';

// Part 10: Developer Tools, Collision/Hitbox/Ladder/Light Visualizer & Performance Profiler
export class PerformanceMonitor {
  constructor() {
    this.frames = 0;
    this.accum = 0;
    this.fps = 60;
    this.avgFrameMs = 16.6;
    this.maxFrameMs = 16.6;
    this.stepMs = 0;
  }

  recordFrame(dt, stepDurationMs = 0) {
    this.frames++;
    this.accum += dt;
    const ms = dt * 1000;
    if (ms > this.maxFrameMs) this.maxFrameMs = ms;
    this.stepMs = stepDurationMs;
    if (this.accum >= 0.4) {
      this.fps = Math.round(this.frames / this.accum);
      this.avgFrameMs = +(this.accum * 1000 / this.frames).toFixed(2);
      this.frames = 0;
      this.accum = 0;
      this.maxFrameMs = ms;
    }
  }

  getMemoryMB() {
    if (typeof performance !== 'undefined' && performance.memory) {
      return +(performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(1);
    }
    return null;
  }
}

export class DevTools {
  constructor() {
    this.enabled = false;
    this.layers = {
      colliders: true,
      hitboxes: true,
      ladders: true,
      lights: true
    };
    this.profiler = new PerformanceMonitor();
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  drawDebugOverlay(ctx, { solids = [], actors = [], ladders = [], lights = [], bladeSegments = [] }) {
    if (!this.enabled) return;

    if (this.layers.colliders) {
      ctx.save();
      ctx.lineWidth = 1;
      for (const s of solids) {
        ctx.strokeStyle = s.t === 'grate' ? '#a855f7' : '#64748b';
        ctx.strokeRect(s.x, s.y, s.w, s.h);
      }
      ctx.restore();
    }

    if (this.layers.ladders && ladders.length) {
      drawLadderDebug(ctx, ladders);
    }

    if (this.layers.hitboxes) {
      ctx.save();
      for (const a of actors) {
        ctx.strokeStyle = a.isPlayer ? '#22c55e' : '#f97316';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(a.x, a.y, a.w, a.h);
      }
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.5;
      for (const seg of bladeSegments) {
        ctx.beginPath();
        ctx.moveTo(seg[0], seg[1]);
        ctx.lineTo(seg[2], seg[3]);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.layers.lights) {
      ctx.save();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
      ctx.setLineDash([5, 5]);
      for (const l of lights) {
        if (!l.enabled) continue;
        ctx.beginPath();
        ctx.arc(l.x, l.y, l.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
