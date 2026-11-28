import { PHYSICALITY_PROFILES } from './Physicality.js';
import { moveActor } from './Physics.js';
import { bladeSegment, resolveEnemyAttack } from './Combat.js';

// Part 7: Enemy Archetypes, Shield/Ranged AI & Multi-Phase Boss Controller
export const ENEMY_ARCHETYPES = {
  warden: {
    id: 'warden', name: 'Hollowed Warden', k: 'w', w: 28, h: 62, wl: 44,
    hp: 95, poise: 48, dmg: 17, prefDist: 68, minSep: 44,
    physicality: PHYSICALITY_PROFILES.warden_medium,
    atk: { sa0: -2.2, sa1: 0.65, d: [0.48, 0.13, 0.45] }
  },
  shieldbearer: {
    id: 'shieldbearer', name: 'Iron Shieldbearer', k: 's', w: 32, h: 64, wl: 46,
    hp: 120, poise: 64, dmg: 20, prefDist: 64, minSep: 46, frontShield: true,
    physicality: PHYSICALITY_PROFILES.warden_medium,
    atk: { sa0: -2.0, sa1: 0.55, d: [0.55, 0.14, 0.50] }
  },
  acolyte_ranged: {
    id: 'acolyte_ranged', name: 'Cinder Acolyte', k: 'r', w: 24, h: 60, wl: 34,
    hp: 65, poise: 28, dmg: 14, prefDist: 260, minSep: 150, ranged: true,
    physicality: PHYSICALITY_PROFILES.rover_light,
    atk: { sa0: -0.4, sa1: 0.1, d: [0.55, 0.10, 0.55] }
  },
  executioner_boss: {
    id: 'executioner_boss', name: 'Warden-Confessor Malrik', k: 'b', w: 38, h: 81, wl: 68,
    hp: 260, poise: 120, dmg: 32, prefDist: 92, minSep: 58, armor: true,
    physicality: PHYSICALITY_PROFILES.executioner_heavy,
    atk: { sa0: -2.55, sa1: 0.95, d: [0.76, 0.15, 0.66] },
    atkPhase2: { sa0: 1.25, sa1: -2.05, d: [0.56, 0.14, 0.50] }
  }
};

export function createEnemy(archetypeId, x, y) {
  const cfg = ENEMY_ARCHETYPES[archetypeId] || ENEMY_ARCHETYPES.warden;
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
    f: -1,
    g: false,
    ph: 0,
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
    frontShield: !!cfg.frontShield,
    ranged: !!cfg.ranged,
    armor: !!cfg.armor,
    physicality: cfg.physicality,
    curAtk: cfg.atk,
    phase: 1,
    state: 'idle',
    animState: 'idle',
    t: 0,
    cd: 0.8,
    hit: 0,
    statuses: { bleed: 0, sunderT: 0, burnT: 0 }
  };
}

export function updateEnemyAI(e, player, solids, dt, engine) {
  e.t += dt;
  e.fl = Math.max(0, e.fl - dt);
  e.bt = Math.max(0, e.bt - dt);
  e.cd -= dt;
  e.lag = e.lag > e.hp / e.mhp ? Math.max(e.hp / e.mhp, e.lag - 0.6 * dt) : e.hp / e.mhp;
  e.vy = Math.min(780, e.vy + 1750 * (e.physicality?.gravityScale || 1) * dt);

  if (e.state === 'dead') {
    e.vx *= Math.pow(0.02, dt);
    moveActor(e, solids, dt);
    return;
  }

  // Boss Phase 2 transition at <= 50% HP
  if (e.k === 'b' && e.phase === 1 && e.hp <= e.mhp * 0.5) {
    e.phase = 2;
    e.curAtk = ENEMY_ARCHETYPES.executioner_boss.atkPhase2;
    e.cd = 0.25;
    engine?.emit?.('boss_phase', { enemy: e, phase: 2 });
    engine?.spawnFloat?.(e.x + e.w / 2, e.y - 36, 'PHASE II: UNMASKED', '#fbbf24');
  }

  const dx = (player.x + player.w / 2) - (e.x + e.w / 2);
  const ad = Math.abs(dx);
  const near = player.alive && ad < 560 && Math.abs(player.y - e.y) < 200;
  const spd = e.physicality?.maxSpeed || 100;
  const A = e.curAtk;

  if (e.state === 'idle') {
    e.animState = Math.abs(e.vx) > 15 ? 'run' : 'idle';
    if (near) {
      e.f = dx > 0 ? 1 : -1;
      if (ad > e.prefDist + 10) {
        e.vx = e.f * spd;
      } else if (ad < e.minSep) {
        e.vx = -e.f * spd * 0.65;
        if (e.cd <= 0) { e.state = 'wind'; e.animState = 'wind'; e.t = 0; }
      } else {
        e.vx *= 0.8;
        if (e.cd <= 0) { e.state = 'wind'; e.animState = 'wind'; e.t = 0; }
      }
    } else {
      e.vx *= 0.8;
    }
  } else if (e.state === 'wind') {
    e.vx = 0;
    if (e.t < A.d[0] * 0.5) e.f = dx > 0 ? 1 : -1;
    if (e.t >= A.d[0]) {
      e.state = 'act'; e.animState = 'act'; e.t = 0; e.hit = 0;
      if (e.ranged) {
        engine?.spawnProjectile?.({ x: e.x + e.w / 2 + e.f * 16, y: e.y + 24, vx: e.f * 340, vy: 0, dmg: e.dmg, owner: 'enemy' });
      } else {
        e.vx = ad > e.minSep + 8 ? e.f * (e.armor ? 115 : 145) : 0;
      }
      engine?.audio?.play?.('swing');
    }
  } else if (e.state === 'act') {
    e.vx *= Math.pow(0.05, dt);
    if (!e.ranged && !e.hit && e.t < A.d[1] + 0.02 && engine?.animator) {
      const eSeg = bladeSegment(e, engine.animator.solvePose(e, engine.time));
      const pSeg = bladeSegment(player, engine.animator.solvePose(player, engine.time));
      resolveEnemyAttack(e, player, solids, eSeg, pSeg, engine);
    }
    if (e.t >= A.d[1]) { e.state = 'rec'; e.animState = 'rec'; e.t = 0; }
  } else if (e.state === 'hurt') {
    e.vx *= Math.pow(0.02, dt);
    if (e.t >= 0.22) { e.state = 'idle'; e.cd = 0.35; }
  } else if (e.state === 'rec') {
    e.vx *= Math.pow(0.02, dt);
    if (e.t >= A.d[2]) { e.state = 'idle'; e.cd = (e.phase === 2 ? 0.35 : 0.65); }
  } else if (e.state === 'stagger') {
    e.animState = 'stagger';
    e.vx *= Math.pow(0.02, dt);
    if (e.t >= 1.8) { e.state = 'idle'; e.cd = 0.6; e.poise = e.mp; }
  }

  // Poise regen (halted while burning, slowed while sundered)
  if (e.state !== 'stagger' && (e.statuses?.burnT || 0) <= 0) {
    const sunderMult = (e.statuses?.sunderT || 0) > 0 ? 0.45 : 1.0;
    e.poise = Math.min(e.mp, e.poise + 8 * sunderMult * dt);
  }

  moveActor(e, solids, dt);
}
