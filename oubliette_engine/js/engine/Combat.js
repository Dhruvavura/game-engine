import { bladesClash, blockedByWall, segHitsRect } from './Physics.js';
import { applyKnockback } from './Physicality.js';

// Part 7: Needle-only Combat, Status Effects (Bleed, Sunder, Burn) & Shield Checks
export const NEEDLE_MOVES = {
  combos: [
    { id: 'combo_1', name: 'NEEDLE SLASH', sa0: -2.1, sa1: 0.72, reach: 68, d: [0.07, 0.08, 0.16], dmg: 20, poise: 16, lu: 165, hs: 0.05, tr: 3.5, stam: 9, ferv: 8, bleed: 22 },
    { id: 'combo_2', name: 'RISING CROSS', sa0: 1.15, sa1: -1.45, reach: 70, d: [0.07, 0.08, 0.16], dmg: 22, poise: 18, lu: 185, hs: 0.055, tr: 4, stam: 10, ferv: 9, bleed: 25 },
    { id: 'combo_3', name: 'PENITENT FINISHER', sa0: -2.45, sa1: 0.42, reach: 80, d: [0.13, 0.10, 0.24], dmg: 36, poise: 32, lu: 280, hs: 0.085, tr: 6.5, stam: 15, ferv: 14, bleed: 38, sunder: 6 }
  ],
  airCombos: [
    { id: 'air_swing_1', name: 'AERIAL SLASH', sa0: -1.9, sa1: 0.85, reach: 68, d: [0.06, 0.08, 0.14], dmg: 19, poise: 15, lu: 80, hs: 0.045, tr: 3, stam: 8, ferv: 8, bleed: 20 },
    { id: 'air_swing_2', name: 'AERIAL CROSS', sa0: 1.1, sa1: -1.6, reach: 72, d: [0.06, 0.09, 0.15], dmg: 24, poise: 20, lu: 100, hs: 0.055, tr: 4, stam: 9, ferv: 10, bleed: 25 }
  ],
  upSlash: { id: 'up_slash', name: 'CRESCENT RISE', sa0: 1.25, sa1: -1.85, reach: 72, d: [0.07, 0.09, 0.18], dmg: 24, poise: 22, lu: 60, lift: -240, hs: 0.06, tr: 4, stam: 11, ferv: 10, bypassShield: true },
  dashAtk: { id: 'dash_thrust', name: 'PHANTOM LUNGE', sa0: -0.22, sa1: 0.12, reach: 86, d: [0.05, 0.10, 0.18], dmg: 28, poise: 24, lu: 390, hs: 0.07, tr: 5, stam: 13, ferv: 12, bypassShield: true },
  pogo: { id: 'air_pogo', name: 'NEEDLE POGO', sa0: 1.45, sa1: 1.58, reach: 68, d: [0.05, 0.26, 0.16], dmg: 32, poise: 34, lu: 0, hs: 0.08, tr: 5.5, stam: 10, ferv: 12, bypassShield: true }
};

export function bladeSegment(actor, pose) {
  const cx = actor.x + actor.w * 0.5;
  const cy = actor.y + actor.h * 0.36;
  const wl = actor.wl || 48;
  const bx = cx + actor.f * 10;
  const by = cy - 4;
  return [bx, by, bx + actor.f * Math.cos(pose.swordAng) * wl, by + Math.sin(pose.swordAng) * wl];
}

export function applyStatusEffect(target, type, value, engine) {
  if (!target.statuses) target.statuses = { bleed: 0, sunderT: 0, burnT: 0 };
  if (type === 'bleed') {
    target.statuses.bleed += value;
    if (target.statuses.bleed >= 100) {
      target.statuses.bleed = 0;
      const burstDmg = Math.max(10, Math.round(target.mhp * 0.15));
      target.hp -= burstDmg;
      engine?.emit?.('status_proc', { target, type: 'bleed', dmg: burstDmg });
      engine?.spawnFloat?.(target.x + target.w / 2, target.y - 26, `BLEED -${burstDmg}`, '#dc2626');
    }
  } else if (type === 'sunder') {
    target.statuses.sunderT = Math.max(target.statuses.sunderT, value);
  } else if (type === 'burn') {
    target.statuses.burnT = Math.max(target.statuses.burnT, value);
  }
}

export function tickStatusEffects(actor, dt, engine) {
  if (!actor.statuses || actor.state === 'dead') return;
  if (actor.statuses.sunderT > 0) actor.statuses.sunderT = Math.max(0, actor.statuses.sunderT - dt);
  if (actor.statuses.burnT > 0) {
    actor.statuses.burnT = Math.max(0, actor.statuses.burnT - dt);
    actor.hp -= 6 * dt;
    if (actor.hp <= 0 && actor.state !== 'dead') {
      actor.state = 'dead';
      engine?.emit?.('enemy_killed', { enemy: actor });
    }
  }
}

export function resolvePlayerHit(P, enemy, atk, pt, engine) {
  // Frontal shield check (unless staggered, hit from behind, or using shield-bypassing move)
  const hittingFront = P.f !== enemy.f;
  if (enemy.frontShield && enemy.state !== 'stagger' && hittingFront && !atk.bypassShield) {
    enemy.vx += P.f * 55;
    engine?.audio?.play?.('guard');
    engine?.spawnBurst?.(pt[0], pt[1], 8, 'spark', 0);
    engine?.spawnFloat?.(enemy.x + enemy.w / 2, enemy.y - 16, 'SHIELDED', '#94a3b8');
    return;
  }

  const crit = enemy.state === 'stagger' || P.rip > 0;
  const dmg = Math.round(atk.dmg * (crit ? 2.4 : 1));
  if (crit) P.rip = 0;

  enemy.hp -= dmg;
  enemy.fl = 0.09;
  enemy.bt = 3.0;
  P.ferv = Math.min(100, P.ferv + (atk.ferv || 8));

  if (atk.bleed) applyStatusEffect(enemy, 'bleed', atk.bleed, engine);
  if (atk.sunder) applyStatusEffect(enemy, 'sunder', atk.sunder, engine);

  engine?.emit?.('hit', { attacker: P, target: enemy, dmg, crit, pt });
  engine?.spawnBurst?.(pt[0], pt[1], crit ? 20 : 10, 'blood', P.f);
  engine?.spawnBurst?.(pt[0], pt[1], crit ? 10 : 4, 'spark', P.f);
  engine?.audio?.play?.(crit ? 'crit' : 'hit');
  if (engine) {
    engine.hitstop = crit ? 0.13 : atk.hs + (enemy.hp <= 0 ? 0.08 : 0);
    engine.trauma = Math.max(engine.trauma || 0, crit ? 9.5 : atk.tr);
  }
  engine?.spawnFloat?.(enemy.x + enemy.w / 2, enemy.y - 12, `${dmg}${crit ? '!' : ''}`, crit ? '#fbbf24' : '#f87171');

  if (enemy.hp <= 0) {
    enemy.state = 'dead'; enemy.t = 0;
    applyKnockback(enemy, P.f * (crit ? 320 : 180), -180);
    engine?.spawnFloat?.(enemy.x + enemy.w / 2, enemy.y - 34, 'VANQUISHED', '#d4af6a');
    return;
  }

  applyKnockback(enemy, P.f * (crit ? 240 : 140), atk.lift && !enemy.armor ? atk.lift : 0);

  if (enemy.state !== 'stagger') {
    const stagRes = enemy.physicality?.staggerResistance ?? 0;
    const sunderBonus = (enemy.statuses?.sunderT || 0) > 0 ? 1.35 : 1.0;
    const effPoise = atk.poise * (crit ? 1.4 : 1) * (1 - stagRes * 0.5) * sunderBonus;
    enemy.poise -= effPoise;
    if (enemy.poise <= 0) {
      enemy.state = 'stagger'; enemy.t = 0; enemy.poise = enemy.mp;
      engine?.emit?.('stagger', { enemy });
      engine?.spawnBurst?.(enemy.x + enemy.w / 2, enemy.y + 14, 10, 'spark', 0);
      engine?.spawnFloat?.(enemy.x + enemy.w / 2, enemy.y - 28, 'POISE BROKEN!', '#fbbf24');
    } else if (enemy.state === 'idle' || enemy.state === 'walk') {
      enemy.state = 'hurt'; enemy.t = 0;
    }
  }
}

export function resolveEnemyAttack(enemy, P, solids, eSeg, pSeg, engine) {
  const isParryWindow = P.state === 'parry' && P.t >= 0.02 && P.t <= 0.22 && P.f !== enemy.f;
  const clashPt = isParryWindow ? bladesClash(eSeg, pSeg) : null;

  if (clashPt) {
    enemy.hit = 1; enemy.state = 'stagger'; enemy.t = 0;
    applyKnockback(enemy, -enemy.f * 180, 0);
    P.vx = -P.f * 95; P.rip = 1.6; P.st = Math.min(100, P.st + 35);
    P.ferv = Math.min(100, P.ferv + 25);
    P.parryHit = 0.16; P.animState = 'parry_clash';
    P.tech = 'SWORD PARRY! (RIPOSTE OPEN)';
    engine?.emit?.('parry', { player: P, enemy, pt: clashPt });
    if (engine) { engine.hitstop = 0.14; engine.trauma = 7.5; }
    engine?.audio?.play?.('clang');
    engine?.spawnBurst?.(clashPt[0], clashPt[1], 18, 'spark', 0);
    engine?.spawnFloat?.(clashPt[0], clashPt[1] - 18, 'PARRY!', '#5eead4');
    return;
  }

  const h = segHitsRect(eSeg, { x: P.x + 2, y: P.y, w: P.w - 4, h: P.h });
  if (!h || P.ifr > 0 || blockedByWall(solids, enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, P.x + 12, P.y + 32)) return;

  enemy.hit = 1;
  if (P.state === 'parry' && P.f !== enemy.f && P.st >= 15) {
    const chip = Math.max(2, Math.round(enemy.dmg * 0.3));
    P.hp -= chip; P.st -= 22;
    applyKnockback(P, -P.f * 140, 0);
    P.tech = 'GUARD BLOCK (30% CHIP)';
    engine?.audio?.play?.('guard');
    if (engine) engine.trauma = 3.5;
    engine?.spawnBurst?.(h[0], h[1], 8, 'spark', 0);
    engine?.spawnFloat?.(P.x + 12, P.y - 12, `BLOCKED (-${chip})`, '#94a3b8');
    if (P.hp <= 0) { P.alive = false; P.state = 'dead'; }
    return;
  }

  if (P.state === 'parry') engine?.audio?.play?.('parryFail');
  P.hp -= enemy.dmg; P.state = 'hurt'; P.animState = 'hurt'; P.t = 0;
  applyKnockback(P, (P.x < enemy.x ? -1 : 1) * 230, -120);
  P.fl = 0.12; P.ifr = 0.7;
  if (engine) { engine.hitstop = 0.08; engine.trauma = 6.5; }
  engine?.audio?.play?.('hurt');
  engine?.spawnBurst?.(P.x + 12, P.y + 24, 15, 'blood', P.x < enemy.x ? -1 : 1);
  engine?.spawnFloat?.(P.x + 12, P.y - 12, `-${enemy.dmg}`, '#ef4444');
  if (P.hp <= 0) { P.alive = false; P.state = 'dead'; P.animState = 'dead'; }
}
