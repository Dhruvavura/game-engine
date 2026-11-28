// Part 4: Adaptive Animation State Machine
// Supports:
// 1. Sprite-sheet / 3D-to-2D sequence frames (with optional directional left/right rows)
// 2. Smooth pose blending (prevents sudden snapping between animation states)
// 3. Deterministic Animation Events (footstep, hitbox_start, weapon_trail, sfx, vfx)

export class Animator {
  constructor() {
    this.sheets = new Map();
    this.eventTracks = new Map();
    this.poseCache = new WeakMap(); // actor -> { state, blendT, prevPose, firedEvents: Set }
    this.registerDefaultEvents();
  }

  registerDefaultEvents() {
    this.defineEvents('run', [
      { at: 0.25, type: 'footstep', intensity: 1.0 },
      { at: 0.75, type: 'footstep', intensity: 1.0 }
    ]);
    this.defineEvents('walk', [
      { at: 0.25, type: 'footstep', intensity: 0.6 },
      { at: 0.75, type: 'footstep', intensity: 0.6 }
    ]);
    this.defineEvents('combo_1', [
      { at: 0.25, type: 'sfx', sound: 'swing' },
      { at: 0.28, type: 'hitbox_start' },
      { at: 0.28, type: 'weapon_trail' },
      { at: 0.55, type: 'hitbox_end' }
    ]);
    this.defineEvents('combo_2', [
      { at: 0.25, type: 'sfx', sound: 'swing' },
      { at: 0.28, type: 'hitbox_start' },
      { at: 0.28, type: 'weapon_trail' },
      { at: 0.55, type: 'hitbox_end' }
    ]);
    this.defineEvents('combo_3', [
      { at: 0.28, type: 'sfx', sound: 'swing' },
      { at: 0.30, type: 'hitbox_start' },
      { at: 0.30, type: 'weapon_trail' },
      { at: 0.52, type: 'hitbox_end' }
    ]);
    this.defineEvents('vial_drink', [{ at: 0.35, type: 'sfx', sound: 'heal' }]);
  }

  defineEvents(stateName, events) {
    this.eventTracks.set(stateName, events);
  }

  // Register custom sprite sheet or 3D-to-2D rendered sequence:
  // anims: { idle: { row: 0, leftRow?: 1, frames: 4, fps: 6, loop: true } }
  registerSpriteSheet(id, config) {
    this.sheets.set(id, config);
  }

  getSheet(id) {
    return this.sheets.get(id) || null;
  }

  // Resolve current sprite UV frame (supports directional leftRow/rightRow overrides)
  getFrame(id, state, t, facing = 1) {
    const sheet = this.sheets.get(id);
    if (!sheet || !sheet.anims[state]) return null;
    const anim = sheet.anims[state];
    const raw = Math.floor(t * (anim.fps || 10));
    const frame = anim.loop === false ? Math.min(anim.frames - 1, raw) : raw % anim.frames;
    const row = facing < 0 && anim.leftRow !== undefined ? anim.leftRow : anim.row;
    const flipX = facing < 0 && anim.leftRow === undefined;
    return {
      row,
      frame,
      flipX,
      frames: anim.frames,
      totalRows: sheet.totalRows || 1,
      totalCols: sheet.totalCols || anim.frames
    };
  }

  // Evaluate animation events deterministically without duplicate firing in the same state cycle
  pollEvents(actor, stateName, normTime) {
    let meta = this.poseCache.get(actor);
    if (!meta) {
      meta = { state: stateName, blendT: 1, prevPose: null, fired: new Set(), lastCycle: -1 };
      this.poseCache.set(actor, meta);
    }
    const cycle = Math.floor(normTime);
    if (meta.state !== stateName || cycle !== meta.lastCycle) {
      meta.fired.clear();
      meta.lastCycle = cycle;
    }

    const u = normTime - cycle;
    const track = this.eventTracks.get(stateName);
    if (!track) return [];
    const triggered = [];
    for (let i = 0; i < track.length; i++) {
      if (!meta.fired.has(i) && u >= track[i].at) {
        meta.fired.add(i);
        triggered.push(track[i]);
      }
    }
    return triggered;
  }

  solveRawPose(actor, time) {
    const s = actor.animState || actor.state;
    const t = actor.t || 0;
    const m = Math.min(1, Math.abs(actor.vx) / 210);
    let lean = 0.08 * m;
    let crouch = 0;
    let swordAng = 0.45;
    let bodyY = 0;

    if (s === 'idle' || s === 'breathing') {
      crouch = Math.sin(time * 2.5 + (actor.seed || 0)) * 0.035;
    } else if (s === 'walk' || s === 'run') {
      lean = (s === 'run' ? 0.18 : 0.09) * m;
      bodyY = Math.abs(Math.sin(actor.ph || 0)) * (s === 'run' ? 0.06 : 0.03);
      swordAng = 0.55 - Math.sin(actor.ph || 0) * 0.18;
    } else if (s === 'turn') {
      lean = -0.08; swordAng = 0.6;
    } else if (s === 'jump_rise') {
      lean = 0.12; swordAng = 0.25;
    } else if (s === 'jump_apex' || s === 'fall') {
      lean = -0.06; swordAng = 0.35;
    } else if (s === 'land') {
      crouch = 0.14; lean = 0.12; swordAng = 0.65;
    } else if (s === 'ladder_climb') {
      lean = 0; bodyY = Math.sin(t * 8) * 0.04; swordAng = -1.4;
    } else if (s === 'dash') {
      lean = 0.48; crouch = 0.16; swordAng = 2.6;
    } else if (s === 'parry_guard') {
      lean = -0.1; swordAng = -0.92;
    } else if (s === 'parry_clash') {
      lean = -0.22; swordAng = -1.25;
    } else if (s === 'vial_drink' || s === 'interact' || s === 'dialogue') {
      lean = -0.06; swordAng = 0.95;
    } else if (s === 'hurt' || s === 'knockback') {
      lean = -0.32; swordAng = 1.65;
    } else if (s === 'stagger') {
      lean = 0.26; crouch = 0.2; swordAng = 1.45;
    } else if (actor.curAtk) {
      const A = actor.curAtk;
      const [d0, d1, d2] = A.d;
      const ez = x => 1 - (1 - x) * (1 - x);
      const ei = x => x * x;
      if (t < d0) swordAng = A.sa0 * ez(t / d0);
      else if (t < d0 + d1) swordAng = A.sa0 + (A.sa1 - A.sa0) * ei((t - d0) / d1);
      else swordAng = A.sa1 * (1 - ez(Math.min(1, (t - d0 - d1) / d2)));
      lean = t < d0 ? -0.18 : 0.28;
    }

    return { lean, crouch, swordAng, bodyY };
  }

  // Smoothly blend between previous state's pose and current state's pose (no snapping)
  solvePose(actor, time, dt = 0.016, blendDuration = 0.07) {
    const s = actor.animState || actor.state;
    const raw = this.solveRawPose(actor, time);

    let meta = this.poseCache.get(actor);
    if (!meta) {
      meta = { state: s, blendT: 1, prevPose: raw, currentPose: raw, fired: new Set(), lastCycle: -1 };
      this.poseCache.set(actor, meta);
      return raw;
    }

    if (meta.state !== s) {
      meta.prevPose = meta.currentPose || raw;
      meta.state = s;
      meta.blendT = 0;
    }

    if (meta.blendT < 1) {
      meta.blendT = Math.min(1, meta.blendT + dt / Math.max(0.01, blendDuration));
      const a = meta.blendT;
      const blended = {
        lean: meta.prevPose.lean + (raw.lean - meta.prevPose.lean) * a,
        crouch: meta.prevPose.crouch + (raw.crouch - meta.prevPose.crouch) * a,
        swordAng: meta.prevPose.swordAng + (raw.swordAng - meta.prevPose.swordAng) * a,
        bodyY: meta.prevPose.bodyY + (raw.bodyY - meta.prevPose.bodyY) * a
      };
      meta.currentPose = blended;
      return blended;
    }

    meta.currentPose = raw;
    return raw;
  }
}
