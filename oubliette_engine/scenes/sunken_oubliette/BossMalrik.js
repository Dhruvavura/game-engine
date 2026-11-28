import { PHYSICALITY_PROFILES, WEIGHT_CATEGORIES, applyKnockback } from '../../js/engine/Physicality.js';
import { moveActor, segHitsRect, blockedByWall } from '../../js/engine/Physics.js';
import { applyStatusEffect, bladeSegment, resolveEnemyAttack } from '../../js/engine/Combat.js';

export const BOSS_PHYSICALITY = {
  phase1_shield: {
    ...PHYSICALITY_PROFILES.executioner_heavy,
    mass: 3.2,
    maxSpeed: 82,
    acceleration: 560,
    deceleration: 760,
    knockbackResistance: 0.85,
    staggerResistance: 0.72,
    footstepIntensity: 1.75
  },
  phase2_dual: {
    ...PHYSICALITY_PROFILES.executioner_heavy,
    mass: 2.5,
    maxSpeed: 122,
    acceleration: 960,
    deceleration: 1050,
    turningResponsiveness: 0.65,
    knockbackResistance: 0.72,
    staggerResistance: 0.52,
    footstepIntensity: 1.45
  },
  phase3_beast: {
    weightCategory: WEIGHT_CATEGORIES.HEAVY,
    mass: 2.6,
    maxSpeed: 196,
    acceleration: 1850,
    deceleration: 1500,
    airControl: 0.6,
    turningResponsiveness: 0.9,
    jumpForce: 620,
    gravityScale: 1.15,
    knockbackResistance: 0.76,
    staggerResistance: 0.58,
    landingImpact: 1.0,
    footstepIntensity: 1.6
  }
};

export const BOSS_PHASE_LABELS = {
  1: 'PHASE I · IRON & OATH',
  2: 'PHASE II · TWIN-AXE FRENZY',
  3: 'PHASE III · BLOOD BEAST OF ASH'
};

export const BOSS_PHASE_NAMES = {
  1: 'MALRIK, WARDEN OF ASH',
  2: 'MALRIK, THE UNSHIELDED',
  3: 'MALRIK, BLOOD-CURSED CERBERUS'
};

export function createBossMalrik(x, gy) {
  return {
    archetype: 'malrik_boss',
    k: 'b',
    name: BOSS_PHASE_NAMES[1],
    x,
    y: gy - 92,
    w: 46,
    h: 92,
    wl: 74,
    vx: 0,
    vy: 0,
    f: -1,
    g: true,
    ph: 0,
    prevPh: 0,
    fl: 0,
    bt: 0,
    hp: 220,
    mhp: 220,
    lag: 1,
    poise: 115,
    mp: 115,
    dmg: 26,
    armor: true,
    frontShield: true,
    physicality: BOSS_PHYSICALITY.phase1_shield,
    curAtk: { sa0: -2.4, sa1: 0.85, d: [0.68, 0.16, 0.56] },
    phase: 1,
    state: 'idle',
    animState: 'idle',
    attackType: 'cleave',
    comboStep: 0,
    t: 0,
    cd: 0.85,
    hit: 0,
    spinHitTimer: 0,
    hasAxeInHand: true,
    thrownAxe: null,
    dripTimer: 0,
    afterimages: [],
    seed: 1.2,
    statuses: { bleed: 0, sunderT: 0, burnT: 0 }
  };
}

export function applyBossPhaseStats(boss, phase, gy) {
  boss.phase = phase;
  boss.name = BOSS_PHASE_NAMES[phase];
  boss.state = 'idle';
  boss.animState = 'idle';
  boss.t = 0;
  boss.cd = 0.6;
  boss.hit = 0;
  boss.hasAxeInHand = true;
  boss.thrownAxe = null;
  boss.statuses = { bleed: 0, sunderT: 0, burnT: 0 };

  if (phase === 2) {
    boss.mhp = 240;
    boss.hp = 240;
    boss.lag = 1;
    boss.mp = 125;
    boss.poise = 125;
    boss.dmg = 30;
    boss.frontShield = false;
    boss.physicality = BOSS_PHYSICALITY.phase2_dual;
    boss.curAtk = { sa0: -2.3, sa1: 0.9, d: [0.46, 0.15, 0.42] };
  } else if (phase === 3) {
    const cx = boss.x + boss.w * 0.5;
    boss.w = 84;
    boss.h = 66;
    boss.x = cx - boss.w * 0.5;
    boss.y = gy - boss.h;
    boss.wl = 62;
    boss.mhp = 280;
    boss.hp = 280;
    boss.lag = 1;
    boss.mp = 140;
    boss.poise = 140;
    boss.dmg = 34;
    boss.frontShield = false;
    boss.physicality = BOSS_PHYSICALITY.phase3_beast;
    boss.curAtk = { sa0: -1.1, sa1: 0.75, d: [0.38, 0.16, 0.34] };
  }
}

export function resolveBossPlayerHit(P, boss, atk, pt, engine) {
  if (boss.state === 'phase_transition' || boss.state === 'cutscene' || boss.state === 'dead') return;

  // Phase 1 Tower Shield blocks frontal non-bypassing strikes (unless staggered or axe is mid-flight)
  const hittingFront = P.f !== boss.f;
  if (boss.frontShield && boss.state !== 'stagger' && hittingFront && !atk.bypassShield) {
    boss.vx += P.f * 35;
    engine?.audio?.play?.('guard');
    engine?.spawnBurst?.(pt[0], pt[1], 10, 'spark', 0);
    engine?.spawnFloat?.(boss.x + boss.w * 0.5, boss.y - 18, 'TOWER SHIELD', '#94a3b8');
    return;
  }

  const crit = boss.state === 'stagger' || P.rip > 0;
  const dmg = Math.round(atk.dmg * (crit ? 2.15 : 1));
  if (crit) P.rip = 0;

  boss.hp = Math.max(0, boss.hp - dmg);
  boss.fl = 0.09;
  boss.bt = 4.0;
  P.ferv = Math.min(100, P.ferv + (atk.ferv || 8));

  if (atk.bleed) applyStatusEffect(boss, 'bleed', atk.bleed, engine);
  if (atk.sunder) applyStatusEffect(boss, 'sunder', atk.sunder, engine);

  engine?.emit?.('hit', { attacker: P, target: boss, dmg, crit, pt });
  engine?.spawnBurst?.(pt[0], pt[1], crit ? 22 : 12, 'blood', P.f);
  engine?.spawnBurst?.(pt[0], pt[1], crit ? 12 : 5, 'spark', P.f);
  engine?.audio?.play?.(crit ? 'crit' : 'hit');
  if (engine) {
    engine.hitstop = crit ? 0.12 : atk.hs;
    engine.trauma = Math.max(engine.trauma || 0, crit ? 9.5 : atk.tr);
  }
  engine?.spawnFloat?.(boss.x + boss.w * 0.5, boss.y - 16, `${dmg}${crit ? '!' : ''}`, crit ? '#fbbf24' : '#f87171');

  if (boss.hp <= 0) {
    handleBossPhaseThreshold(boss, engine);
    return;
  }

  applyKnockback(boss, P.f * (crit ? 190 : 100), 0);
  if (boss.state !== 'stagger' && boss.state !== 'wind' && boss.state !== 'act') {
    const stagRes = boss.physicality?.staggerResistance ?? 0.6;
    const sunderBonus = (boss.statuses?.sunderT || 0) > 0 ? 1.35 : 1.0;
    boss.poise -= atk.poise * (crit ? 1.4 : 1) * (1 - stagRes * 0.5) * sunderBonus;
    if (boss.poise <= 0) {
      boss.state = 'stagger';
      boss.animState = 'stagger';
      boss.t = 0;
      boss.poise = boss.mp;
      engine?.spawnBurst?.(boss.x + boss.w * 0.5, boss.y + 20, 14, 'spark', 0);
      engine?.spawnFloat?.(boss.x + boss.w * 0.5, boss.y - 34, 'STAGGERED!', '#fbbf24');
    }
  }
}

export function handleBossPhaseThreshold(boss, engine) {
  if (boss.phase < 3) {
    // Clear thrown boomerang axe on phase break
    if (boss.thrownAxe) {
      const idx = engine?.projectiles?.indexOf(boss.thrownAxe);
      if (idx >= 0) engine.projectiles.splice(idx, 1);
      boss.thrownAxe = null;
      boss.hasAxeInHand = true;
    }
    boss.state = 'phase_transition';
    boss.animState = 'stagger';
    boss.vx = 0;
    boss.t = 0;
    const nextPhase = boss.phase + 1;
    if (engine?.onBossPhaseTransition) {
      engine.onBossPhaseTransition(boss, nextPhase);
    } else {
      applyBossPhaseStats(boss, nextPhase, engine?.room?.gy || 560);
    }
  } else {
    boss.state = 'dead';
    boss.animState = 'dead';
    boss.vx = 0;
    boss.t = 0;
    if (engine?.onBossDefeated) {
      engine.onBossDefeated(boss);
    }
  }
}

function chooseBossAttack(boss, ad) {
  if (boss.phase === 1) {
    if (ad > 210) return Math.random() < 0.65 ? 'axe_throw' : 'shield_rush';
    if (ad > 125) return Math.random() < 0.55 ? 'shield_rush' : 'cleave';
    return Math.random() < 0.25 ? 'shield_rush' : 'cleave';
  }
  if (boss.phase === 2) {
    if (ad > 230) return Math.random() < 0.55 ? 'axe_throw' : 'whirlwind_spin';
    if (ad > 135) return Math.random() < 0.6 ? 'whirlwind_spin' : 'dual_cross';
    return Math.random() < 0.35 ? 'whirlwind_spin' : 'dual_cross';
  }
  // Phase 3: Blood Beast (Beast Rush, Claw Combo, Blood Slam)
  if (ad > 175) return Math.random() < 0.68 ? 'beast_rush' : 'blood_slam';
  return Math.random() < 0.68 ? 'claw_combo' : 'beast_rush';
}

function configureAttackTimings(boss, type) {
  boss.attackType = type;
  boss.comboStep = 0;
  boss.spinHitTimer = 0;

  if (type === 'cleave') {
    boss.curAtk = { sa0: -2.45, sa1: 0.9, d: [0.64, 0.16, 0.54] };
  } else if (type === 'shield_rush') {
    boss.curAtk = { sa0: -0.35, sa1: 0.15, d: [0.58, 0.52, 0.45] };
  } else if (type === 'axe_throw') {
    boss.curAtk = { sa0: -2.1, sa1: 0.25, d: [0.52, 1.5, 0.36] };
  } else if (type === 'dual_cross') {
    boss.curAtk = { sa0: -2.35, sa1: 0.95, d: [0.42, 0.15, 0.34] };
  } else if (type === 'whirlwind_spin') {
    boss.curAtk = { sa0: 0, sa1: 0, d: [0.55, 1.25, 0.48] };
  } else if (type === 'beast_rush') {
    boss.curAtk = { sa0: -0.45, sa1: 0.2, d: [0.48, 0.46, 0.38] };
  } else if (type === 'claw_combo') {
    boss.curAtk = { sa0: -1.45, sa1: 0.85, d: [0.34, 0.15, 0.32] };
  } else if (type === 'blood_slam') {
    boss.curAtk = { sa0: -1.1, sa1: 0.6, d: [0.44, 0.55, 0.42] };
  }
}

export function updateBossProjectiles(projectiles, player, solids, dt, engine) {
  for (let i = projectiles.length - 1; i >= 0; i--) {
    const pr = projectiles[i];
    if (pr.kind === 'boss_axe') {
      const boss = pr.ownerBoss;
      pr.life += dt;
      pr.rot += dt * 19 * pr.dir;

      if (!pr.returning) {
        pr.x += pr.vx * dt;
        // Reverse on arena wall, max distance, or time
        const hitWall = blockedByWall(solids, pr.x - 14, pr.y, pr.x + 14, pr.y);
        if (hitWall || Math.abs(pr.x - pr.startX) >= 430 || pr.life >= 0.72) {
          pr.returning = true;
          pr.hitPlayer = false; // Can catch player on the return recall!
          if (boss) {
            boss.animState = 'axe_recall';
            engine?.spawnFloat?.(boss.x + boss.w * 0.5, boss.y - 28, 'AXE RECALL!', '#f5d896');
            engine?.audio?.play?.('fervor');
          }
        }
      } else if (boss && boss.state !== 'dead') {
        const tx = boss.x + boss.w * 0.5;
        const ty = boss.y + boss.h * 0.48;
        const dx = tx - pr.x;
        const dy = ty - pr.y;
        const dist = Math.hypot(dx, dy) || 1;
        const spd = 620;
        pr.x += (dx / dist) * spd * dt;
        pr.y += (dy / dist) * spd * dt;
        if (dist < 28) {
          boss.hasAxeInHand = true;
          boss.thrownAxe = null;
          engine?.audio?.play?.('clang');
          engine?.spawnBurst?.(tx, ty, 10, 'spark', 0);
          projectiles.splice(i, 1);
          continue;
        }
      } else {
        projectiles.splice(i, 1);
        continue;
      }

      // Check axe collision vs player (can be dashed through with ifr or parried!)
      if (!pr.hitPlayer && player.alive) {
        const hit = segHitsRect([pr.x - 18, pr.y, pr.x + 18, pr.y], { x: player.x + 2, y: player.y, w: player.w - 4, h: player.h });
        if (hit) {
          if (player.state === 'parry' && player.t <= 0.22) {
            pr.hitPlayer = true;
            pr.returning = true;
            player.parryHit = 0.16;
            player.st = Math.min(100, player.st + 25);
            player.ferv = Math.min(100, player.ferv + 20);
            engine?.audio?.play?.('clang');
            engine?.spawnBurst?.(pr.x, pr.y, 16, 'spark', 0);
            engine?.spawnFloat?.(pr.x, pr.y - 20, 'AXE DEFLECTED!', '#5eead4');
          } else if (player.ifr <= 0) {
            pr.hitPlayer = true;
            applyBossDirectDamage(player, pr.dmg, pr.x, engine);
          }
        }
      }
    } else if (pr.kind === 'blood_glob') {
      pr.life -= dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.vy += 880 * dt;
      if (pr.y >= (engine?.room?.gy || 560)) {
        engine?.room?.dynamicDecals?.push({ type: 'blood_pool', x: pr.x, y: engine.room.gy, rx: 12 });
        if (engine?.room?.dynamicDecals?.length > 48) engine.room.dynamicDecals.shift();
        projectiles.splice(i, 1);
        continue;
      }
      if (player.alive && player.ifr <= 0) {
        const hit = Math.hypot(pr.x - (player.x + player.w * 0.5), pr.y - (player.y + player.h * 0.5)) < 18;
        if (hit) {
          applyBossDirectDamage(player, pr.dmg, pr.x, engine);
          projectiles.splice(i, 1);
          continue;
        }
      }
      if (pr.life <= 0) projectiles.splice(i, 1);
    }
  }
}

function applyBossDirectDamage(P, dmg, srcX, engine) {
  if (P.ifr > 0 || !P.alive) return;
  P.hp -= dmg;
  P.state = 'hurt';
  P.animState = 'hurt';
  P.t = 0;
  applyKnockback(P, (P.x + P.w * 0.5 < srcX ? -1 : 1) * 240, -135);
  P.fl = 0.12;
  P.ifr = 0.72;
  if (engine) {
    engine.hitstop = 0.08;
    engine.trauma = Math.max(engine.trauma || 0, 7.5);
  }
  engine?.audio?.play?.('hurt');
  engine?.spawnBurst?.(P.x + 12, P.y + 24, 16, 'blood', P.x < srcX ? -1 : 1);
  engine?.spawnFloat?.(P.x + 12, P.y - 16, `-${dmg}`, '#ef4444');
  if (P.hp <= 0) {
    P.alive = false;
    P.state = 'dead';
    P.animState = 'dead';
  }
}

export function updateBossAI(boss, player, solids, dt, engine) {
  boss.t += dt;
  boss.fl = Math.max(0, boss.fl - dt);
  boss.bt = Math.max(0, boss.bt - dt);
  boss.cd -= dt;
  boss.lag = boss.lag > boss.hp / boss.mhp ? Math.max(boss.hp / boss.mhp, boss.lag - 0.55 * dt) : boss.hp / boss.mhp;
  boss.vy = Math.min(780, boss.vy + 1750 * (boss.physicality?.gravityScale || 1.2) * dt);

  for (let i = boss.afterimages.length - 1; i >= 0; i--) {
    boss.afterimages[i].l -= dt;
    if (boss.afterimages[i].l <= 0) boss.afterimages.splice(i, 1);
  }

  // Phase 3 continuous professional blood dripping!
  if (boss.phase === 3 && boss.state !== 'dead') {
    boss.dripTimer += dt;
    if (boss.dripTimer >= 0.055) {
      boss.dripTimer = 0;
      const dx = boss.x + 14 + Math.random() * (boss.w - 28);
      const dy = boss.y + 18 + Math.random() * (boss.h - 24);
      engine?.particles?.push({
        x: dx,
        y: dy,
        vx: boss.vx * 0.15 + (Math.random() - 0.5) * 28,
        vy: 30 + Math.random() * 45,
        l: 0.45 + Math.random() * 0.25,
        k: 'blood',
        sz: 3.8
      });
      if (Math.random() < 0.24 && engine?.room?.dynamicDecals) {
        engine.room.dynamicDecals.push({ type: 'blood_pool', x: dx, y: engine.room.gy, rx: 8 + Math.random() * 10 });
        if (engine.room.dynamicDecals.length > 52) engine.room.dynamicDecals.shift();
      }
    }
  }

  if (boss.state === 'cutscene' || boss.state === 'phase_transition' || boss.state === 'dead') {
    boss.vx *= Math.pow(0.02, dt);
    moveActor(boss, solids, dt);
    return;
  }

  // Trigger Phase break if burn status brought HP down
  if (boss.hp <= 0) {
    handleBossPhaseThreshold(boss, engine);
    return;
  }

  const dx = (player.x + player.w * 0.5) - (boss.x + boss.w * 0.5);
  const ad = Math.abs(dx);
  const spd = boss.physicality?.maxSpeed || 90;
  const A = boss.curAtk;

  if (boss.state === 'idle') {
    boss.animState = Math.abs(boss.vx) > 18 ? 'run' : 'idle';
    if (player.alive) {
      boss.f = dx > 0 ? 1 : -1;
      const pref = boss.phase === 3 ? 95 : 88;
      if (ad > pref) {
        boss.vx = boss.f * spd;
      } else {
        boss.vx *= 0.8;
      }
      if (boss.cd <= 0 && boss.hasAxeInHand) {
        const choice = chooseBossAttack(boss, ad);
        configureAttackTimings(boss, choice);
        boss.state = 'wind';
        boss.animState = `wind_${choice}`;
        boss.t = 0;
      }
    } else {
      boss.vx *= 0.8;
    }

    boss.prevPh = boss.ph;
    boss.ph += Math.abs(boss.vx) * dt * (boss.phase === 3 ? 0.072 : 0.045);
    if (boss.g && Math.abs(boss.vx) > 45 && Math.floor(boss.prevPh / Math.PI) !== Math.floor(boss.ph / Math.PI)) {
      engine?.audio?.play?.('land');
      engine.trauma = Math.max(engine.trauma || 0, 1.9);
    }
  } else if (boss.state === 'wind') {
    boss.vx *= Math.pow(0.01, dt);
    if (boss.t < boss.curAtk.d[0] * 0.6) boss.f = dx > 0 ? 1 : -1;
    if (boss.t >= boss.curAtk.d[0]) {
      boss.state = 'act';
      boss.animState = `act_${boss.attackType}`;
      boss.t = 0;
      boss.hit = 0;

      if (boss.attackType === 'axe_throw') {
        boss.hasAxeInHand = false;
        const sx = boss.x + boss.w * 0.5 + boss.f * 26;
        const sy = boss.y + boss.h * 0.45;
        const pr = {
          kind: 'boss_axe',
          x: sx,
          y: sy,
          startX: sx,
          vx: boss.f * 520,
          dir: boss.f,
          rot: 0,
          life: 0,
          returning: false,
          hitPlayer: false,
          dmg: Math.round(boss.dmg * 0.9),
          ownerBoss: boss
        };
        boss.thrownAxe = pr;
        engine?.projectiles?.push(pr);
        engine?.audio?.play?.('swing');
      } else if (boss.attackType === 'shield_rush') {
        boss.vx = boss.f * 435;
        engine?.audio?.play?.('dash');
        engine?.spawnBurst?.(boss.x + boss.w * 0.5, boss.y + boss.h, 12, 'dust', -boss.f);
      } else if (boss.attackType === 'beast_rush') {
        boss.vx = boss.f * 535;
        engine?.audio?.play?.('fervor');
        engine?.spawnBurst?.(boss.x + boss.w * 0.5, boss.y + boss.h * 0.5, 14, 'blood', -boss.f);
      } else if (boss.attackType === 'blood_slam') {
        boss.vx = boss.f * 270;
        boss.vy = -440;
        engine?.audio?.play?.('dash');
      } else if (boss.attackType === 'whirlwind_spin') {
        boss.vx = boss.f * 255;
        engine?.audio?.play?.('swing');
      } else {
        boss.vx = boss.f * (boss.phase === 3 ? 210 : 145);
        engine?.audio?.play?.('swing');
      }
    }
  } else if (boss.state === 'act') {
    if (boss.attackType === 'axe_throw') {
      boss.vx *= Math.pow(0.05, dt);
      if (boss.hasAxeInHand && boss.t > 0.25) {
        boss.state = 'rec';
        boss.animState = 'rec';
        boss.t = 0;
      } else if (boss.t >= 2.3) {
        boss.hasAxeInHand = true;
        boss.thrownAxe = null;
        boss.state = 'rec';
        boss.t = 0;
      }
    } else if (boss.attackType === 'shield_rush') {
      boss.vx = boss.f * 410;
      if (Math.random() < 0.35) engine?.spawnBurst?.(boss.x + boss.w * 0.5, boss.y + boss.h, 2, 'spark', -boss.f);
      if (!boss.hit && player.alive && player.ifr <= 0) {
        const hit = segHitsRect([boss.x, boss.y + 10, boss.x + boss.w, boss.y + boss.h - 6], { x: player.x, y: player.y, w: player.w, h: player.h });
        if (hit) {
          boss.hit = 1;
          applyBossDirectDamage(player, boss.dmg, boss.x + boss.w * 0.5, engine);
        }
      }
      if (boss.t >= A.d[1]) { boss.state = 'rec'; boss.animState = 'rec'; boss.t = 0; }
    } else if (boss.attackType === 'whirlwind_spin') {
      boss.vx = (dx > 0 ? 1 : -1) * 230;
      boss.spinHitTimer -= dt;
      if (Math.floor(boss.t * 10) !== Math.floor((boss.t - dt) * 10)) {
        engine?.smears?.push({
          x: boss.x + boss.w * 0.5,
          y: boss.y + boss.h * 0.45,
          f: boss.f,
          sa0: -Math.PI,
          sa1: Math.PI * 0.85,
          rad: 68,
          l: 0.14,
          m: 0.14,
          color: 'rgba(239, 68, 68, 0.65)',
          width: 8
        });
        engine?.audio?.play?.('swing');
      }
      if (boss.spinHitTimer <= 0 && player.alive && player.ifr <= 0) {
        const hit = Math.hypot((player.x + player.w * 0.5) - (boss.x + boss.w * 0.5), (player.y + player.h * 0.5) - (boss.y + boss.h * 0.5)) < 76;
        if (hit) {
          boss.spinHitTimer = 0.28;
          applyBossDirectDamage(player, Math.round(boss.dmg * 0.65), boss.x + boss.w * 0.5, engine);
        }
      }
      if (boss.t >= A.d[1]) { boss.state = 'rec'; boss.animState = 'rec'; boss.t = 0; }
    } else if (boss.attackType === 'beast_rush') {
      boss.vx = boss.f * 505;
      if (Math.floor(boss.t * 40) !== Math.floor((boss.t - dt) * 40)) {
        boss.afterimages.push({ x: boss.x, y: boss.y, f: boss.f, l: 0.25 });
      }
      if (!boss.hit && player.alive && player.ifr <= 0) {
        const hit = segHitsRect([boss.x, boss.y + 8, boss.x + boss.w, boss.y + boss.h - 4], { x: player.x, y: player.y, w: player.w, h: player.h });
        if (hit) {
          boss.hit = 1;
          applyBossDirectDamage(player, boss.dmg, boss.x + boss.w * 0.5, engine);
        }
      }
      if (boss.t >= A.d[1]) { boss.state = 'rec'; boss.animState = 'rec'; boss.t = 0; }
    } else if (boss.attackType === 'blood_slam') {
      if (boss.g && boss.t > 0.12) {
        engine.trauma = Math.max(engine.trauma || 0, 9.5);
        engine?.audio?.play?.('crit');
        engine?.spawnBurst?.(boss.x + boss.w * 0.5, boss.y + boss.h, 24, 'blood', 0);
        for (const vx of [-210, -110, 110, 210]) {
          engine?.projectiles?.push({
            kind: 'blood_glob',
            x: boss.x + boss.w * 0.5,
            y: boss.y + boss.h - 16,
            vx,
            vy: -310,
            r: 6,
            color: '#dc2626',
            dmg: 16,
            life: 1.4
          });
        }
        if (player.alive && player.ifr <= 0 && Math.abs((player.x + 12) - (boss.x + boss.w * 0.5)) < 90 && player.y + player.h > boss.y) {
          applyBossDirectDamage(player, boss.dmg, boss.x + boss.w * 0.5, engine);
        }
        boss.state = 'rec';
        boss.animState = 'rec';
        boss.t = 0;
      } else if (boss.t >= 0.9) {
        boss.state = 'rec';
        boss.animState = 'rec';
        boss.t = 0;
      }
    } else {
      // Cleave / Dual Cross / Claw Combo
      boss.vx *= Math.pow(0.05, dt);
      if (!boss.hit && boss.t < A.d[1] + 0.02 && engine?.animator) {
        const eSeg = bladeSegment(boss, engine.animator.solvePose(boss, engine.time));
        const pSeg = bladeSegment(player, engine.animator.solvePose(player, engine.time));
        resolveEnemyAttack(boss, player, solids, eSeg, pSeg, engine);
      }
      if (boss.t >= A.d[1]) {
        if (boss.attackType === 'claw_combo' && boss.comboStep === 0) {
          // Second feral claw swipe!
          boss.comboStep = 1;
          boss.t = 0;
          boss.hit = 0;
          boss.f = dx > 0 ? 1 : -1;
          boss.vx = boss.f * 260;
          engine?.smears?.push({
            x: boss.x + boss.w * 0.5,
            y: boss.y + boss.h * 0.45,
            f: boss.f,
            sa0: -1.1,
            sa1: 0.7,
            rad: 68,
            l: 0.16,
            m: 0.16,
            color: 'rgba(220, 38, 38, 0.85)',
            width: 8
          });
          engine?.audio?.play?.('swing');
        } else {
          if (boss.attackType === 'cleave' || boss.attackType === 'dual_cross') {
            engine?.spawnBurst?.(boss.x + boss.w * 0.5 + boss.f * 50, boss.y + boss.h, 14, 'spark', 0);
            engine.trauma = Math.max(engine.trauma || 0, 5.0);
          }
          boss.state = 'rec';
          boss.animState = 'rec';
          boss.t = 0;
        }
      }
    }
  } else if (boss.state === 'rec') {
    boss.vx *= Math.pow(0.02, dt);
    if (boss.t >= A.d[2]) {
      boss.state = 'idle';
      boss.cd = boss.phase === 3 ? 0.36 : boss.phase === 2 ? 0.48 : 0.65;
    }
  } else if (boss.state === 'stagger') {
    boss.animState = 'stagger';
    boss.vx *= Math.pow(0.02, dt);
    if (boss.t >= 1.7) {
      boss.state = 'idle';
      boss.cd = 0.5;
      boss.poise = boss.mp;
    }
  }

  if (boss.state !== 'stagger' && (boss.statuses?.burnT || 0) <= 0) {
    boss.poise = Math.min(boss.mp, boss.poise + 6 * dt);
  }

  moveActor(boss, solids, dt);
}
