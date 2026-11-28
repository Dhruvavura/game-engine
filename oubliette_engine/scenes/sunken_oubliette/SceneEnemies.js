import { PHYSICALITY_PROFILES, WEIGHT_CATEGORIES } from '../../js/engine/Physicality.js';
import { moveActor } from '../../js/engine/Physics.js';
import { bladeSegment, resolveEnemyAttack } from '../../js/engine/Combat.js';

export const SCENE_PHYSICALITY = {
  skeleton_light: {
    ...PHYSICALITY_PROFILES.rover_light,
    mass: 0.9,
    maxSpeed: 122,
    acceleration: 1400,
    deceleration: 1600,
    knockbackResistance: 0.05,
    staggerResistance: 0.0,
    footstepIntensity: 0.5
  },
  hound_feral: {
    weightCategory: WEIGHT_CATEGORIES.MEDIUM,
    mass: 1.4,
    maxSpeed: 185,
    acceleration: 1900,
    deceleration: 1700,
    airControl: 0.55,
    turningResponsiveness: 0.9,
    jumpForce: 560,
    gravityScale: 1.1,
    knockbackResistance: 0.22,
    staggerResistance: 0.15,
    landingImpact: 0.7,
    footstepIntensity: 0.9
  },
  giant_soldier_heavy: {
    ...PHYSICALITY_PROFILES.executioner_heavy,
    mass: 2.5,
    maxSpeed: 76,
    acceleration: 620,
    deceleration: 800,
    knockbackResistance: 0.68,
    staggerResistance: 0.52,
    footstepIntensity: 1.45
  }
};

export const SCENE_ENEMY_TYPES = {
  skeleton_swordsman: {
    id: 'skeleton_swordsman',
    name: 'Oubliette Skeleton',
    k: 'skel',
    w: 26,
    h: 60,
    wl: 44,
    hp: 68,
    poise: 32,
    dmg: 14,
    prefDist: 62,
    minSep: 38,
    physicality: SCENE_PHYSICALITY.skeleton_light,
    atk: { sa0: -2.15, sa1: 0.7, d: [0.46, 0.14, 0.42] }
  },
  giant_hound: {
    id: 'giant_hound',
    name: 'Abyssal Crypt Hound',
    k: 'hound',
    w: 58,
    h: 46,
    wl: 44,
    hp: 135,
    poise: 54,
    dmg: 21,
    prefDist: 148,
    minSep: 52,
    pounceSpeed: 395,
    physicality: SCENE_PHYSICALITY.hound_feral,
    atk: { sa0: -0.55, sa1: 0.22, d: [0.44, 0.26, 0.44] }
  },
  giant_axeman: {
    id: 'giant_axeman',
    name: 'Giant Ash Executioner',
    k: 'axeman',
    w: 40,
    h: 80,
    wl: 68,
    hp: 210,
    poise: 92,
    dmg: 28,
    prefDist: 86,
    minSep: 52,
    armor: true,
    physicality: SCENE_PHYSICALITY.giant_soldier_heavy,
    atk: { sa0: -2.45, sa1: 0.85, d: [0.72, 0.16, 0.62] }
  }
};

export function createSceneEnemy(typeId, x, y, facing = -1) {
  const cfg = SCENE_ENEMY_TYPES[typeId] || SCENE_ENEMY_TYPES.skeleton_swordsman;
  return {
    archetype: cfg.id,
    k: cfg.k,
    name: cfg.name,
    x,
    y: y - cfg.h,
    w: cfg.w,
    h: cfg.h,
    wl: cfg.wl,
    vx: 0,
    vy: 0,
    f: facing,
    g: false,
    ph: 0,
    prevPh: 0,
    fl: 0,
    bt: 0,
    hp: cfg.hp,
    mhp: cfg.hp,
    lag: 1,
    poise: cfg.poise,
    mp: cfg.poise,
    dmg: cfg.dmg,
    prefDist: cfg.prefDist,
    minSep: cfg.minSep,
    pounceSpeed: cfg.pounceSpeed || 0,
    armor: !!cfg.armor,
    physicality: cfg.physicality,
    curAtk: cfg.atk,
    phase: 1,
    state: 'idle',
    animState: 'idle',
    t: 0,
    cd: 0.65,
    hit: 0,
    deathFXDone: false,
    seed: Math.random() * 10,
    statuses: { bleed: 0, sunderT: 0, burnT: 0 }
  };
}

export function updateSceneEnemyAI(e, player, solids, dt, engine) {
  e.t += dt;
  e.fl = Math.max(0, e.fl - dt);
  e.bt = Math.max(0, e.bt - dt);
  e.cd -= dt;
  e.lag = e.lag > e.hp / e.mhp ? Math.max(e.hp / e.mhp, e.lag - 0.6 * dt) : e.hp / e.mhp;
  e.vy = Math.min(780, e.vy + 1750 * (e.physicality?.gravityScale || 1) * dt);

  if (e.state === 'dead') {
    if (!e.deathFXDone) {
      e.deathFXDone = true;
      const cx = e.x + e.w * 0.5;
      const cy = e.y + e.h * 0.5;
      engine?.spawnBurst?.(cx, cy, e.k === 'skel' ? 18 : 24, e.k === 'skel' ? 'dust' : 'blood', 0);
      if (engine?.room?.dynamicDecals) {
        engine.room.dynamicDecals.push({ type: 'blood_pool', x: cx, y: e.y + e.h, rx: e.k === 'skel' ? 12 : 24 });
      }
      engine?.audio?.play?.('land');
    }
    e.vx *= Math.pow(0.02, dt);
    moveActor(e, solids, dt);
    return;
  }

  const dx = (player.x + player.w * 0.5) - (e.x + e.w * 0.5);
  const ad = Math.abs(dx);
  const near = player.alive && ad < 580 && Math.abs(player.y - e.y) < 220;
  const spd = e.physicality?.maxSpeed || 100;
  const A = e.curAtk;

  if (e.state === 'idle') {
    e.animState = Math.abs(e.vx) > 15 ? 'run' : 'idle';
    if (near) {
      e.f = dx > 0 ? 1 : -1;
      if (ad > e.prefDist + 10) {
        e.vx = e.f * spd;
      } else if (ad < e.minSep) {
        e.vx = -e.f * spd * 0.55;
        if (e.cd <= 0) { e.state = 'wind'; e.animState = 'wind'; e.t = 0; }
      } else {
        e.vx *= 0.8;
        if (e.cd <= 0) { e.state = 'wind'; e.animState = 'wind'; e.t = 0; }
      }
    } else {
      e.vx *= 0.8;
    }

    e.prevPh = e.ph;
    e.ph += Math.abs(e.vx) * dt * (e.k === 'hound' ? 0.075 : 0.048);
    if (e.g && Math.abs(e.vx) > 45 && Math.floor(e.prevPh / Math.PI) !== Math.floor(e.ph / Math.PI)) {
      if (e.k === 'axeman') {
        engine?.audio?.playPositional?.('land', e.x, player.x, 520);
        engine.trauma = Math.max(engine.trauma || 0, 1.8);
      } else if (e.k === 'hound' && e.x > 1000 && e.x < 1850) {
        engine?.audio?.playSurfaceStep?.('water', 0.85);
      }
    }
  } else if (e.state === 'wind') {
    e.vx *= Math.pow(0.01, dt);
    if (e.t < A.d[0] * 0.55) e.f = dx > 0 ? 1 : -1;
    if (e.t >= A.d[0]) {
      e.state = 'act';
      e.animState = 'act';
      e.t = 0;
      e.hit = 0;
      if (e.k === 'hound') {
        // Giant crypt hound explosive forward pounce!
        e.vx = e.f * (e.pounceSpeed || 390);
        e.vy = -170;
        engine?.spawnBurst?.(e.x + e.w * 0.5, e.y + e.h, 10, 'dust', -e.f);
      } else {
        e.vx = ad > e.minSep + 6 ? e.f * (e.armor ? 130 : 155) : 0;
      }
      engine?.audio?.playPositional?.('swing', e.x, player.x, 600);
    }
  } else if (e.state === 'act') {
    e.vx *= e.k === 'hound' ? Math.pow(0.18, dt) : Math.pow(0.04, dt);
    if (!e.hit && e.t < A.d[1] + 0.02 && engine?.animator) {
      const eSeg = bladeSegment(e, engine.animator.solvePose(e, engine.time));
      const pSeg = bladeSegment(player, engine.animator.solvePose(player, engine.time));
      resolveEnemyAttack(e, player, solids, eSeg, pSeg, engine);
    }
    if (e.t >= A.d[1]) {
      if (e.k === 'axeman') {
        // Heavy greataxe ground slam dust & micro-quake
        engine?.spawnBurst?.(e.x + e.w * 0.5 + e.f * 46, e.y + e.h, 12, 'dust', 0);
        engine.trauma = Math.max(engine.trauma || 0, 3.8);
      }
      e.state = 'rec';
      e.animState = 'rec';
      e.t = 0;
    }
  } else if (e.state === 'hurt') {
    e.vx *= Math.pow(0.02, dt);
    if (e.t >= 0.2) { e.state = 'idle'; e.cd = 0.35; }
  } else if (e.state === 'rec') {
    e.vx *= Math.pow(0.02, dt);
    if (e.t >= A.d[2]) { e.state = 'idle'; e.cd = e.k === 'hound' ? 0.45 : 0.68; }
  } else if (e.state === 'stagger') {
    e.animState = 'stagger';
    e.vx *= Math.pow(0.02, dt);
    if (e.t >= 1.75) { e.state = 'idle'; e.cd = 0.55; e.poise = e.mp; }
  }

  if (e.state !== 'stagger' && (e.statuses?.burnT || 0) <= 0) {
    const sunderMult = (e.statuses?.sunderT || 0) > 0 ? 0.45 : 1.0;
    e.poise = Math.min(e.mp, e.poise + 7 * sunderMult * dt);
  }

  moveActor(e, solids, dt);
}

// Escalating Encounter Director:
// Wave 1 (Weak): Oubliette Skeletons near Cellblock / Upper Grate
// Wave 2 (Beast): Abyssal Crypt Hound ambush upon entering Flooded Ossuary
// Wave 3 (Elite): Giant Ash Executioner guarding the Ossuary Seal Gate
export class EncounterDirector {
  constructor() {
    this.triggered = new Set();
  }

  reset() {
    this.triggered.clear();
  }

  spawnWave(id, engine, room) {
    this.triggered.add(id);
    const gy = room.gy;

    if (id === 'wave_skeletons') {
      const s1 = createSceneEnemy('skeleton_swordsman', 660, gy, -1);
      const s2 = createSceneEnemy('skeleton_swordsman', 910, gy, -1);
      engine.enemies.push(s1, s2);
      engine.spawnBurst(673, gy - 20, 14, 'dust', 0);
      engine.spawnBurst(923, gy - 20, 14, 'dust', 0);
      engine.spawnFloat(673, gy - 72, 'THE DEAD STIR', '#cbd5e1');
    } else if (id === 'wave_hound') {
      const h = createSceneEnemy('giant_hound', 1390, gy, -1);
      engine.enemies.push(h);
      engine.spawnBurst(1418, gy - 18, 18, 'dust', 0);
      engine.audio?.play?.('fervor');
      engine.spawnFloat(1418, gy - 64, 'CRYPT HOUND PROWLS', '#f87171');
    } else if (id === 'wave_axeman') {
      const a = createSceneEnemy('giant_axeman', 1730, gy, -1);
      engine.enemies.push(a);
      engine.spawnBurst(1750, gy - 20, 20, 'dust', 0);
      engine.trauma = Math.max(engine.trauma || 0, 5.5);
      engine.audio?.play?.('land');
      engine.spawnFloat(1750, gy - 96, 'GIANT EXECUTIONER', '#fbbf24');
    }
  }

  update(player, engine, room) {
    if (!player.hasWeapon) return;
    if (!this.triggered.has('wave_skeletons') && player.x >= 420) {
      this.spawnWave('wave_skeletons', engine, room);
    }
    if (!this.triggered.has('wave_hound') && player.x >= 1040) {
      this.spawnWave('wave_hound', engine, room);
    }
    if (!this.triggered.has('wave_axeman') && player.x >= 1450) {
      this.spawnWave('wave_axeman', engine, room);
    }
  }
}
