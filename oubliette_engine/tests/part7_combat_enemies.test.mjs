import assert from 'node:assert/strict';
import { createEnemy, updateEnemyAI } from '../js/engine/Enemies.js';
import { NEEDLE_MOVES, resolvePlayerHit, applyStatusEffect, tickStatusEffects } from '../js/engine/Combat.js';

const events = [];
const mockEngine = {
  time: 0,
  hitstop: 0,
  trauma: 0,
  audio: { play() {} },
  emit(type, payload) { events.push({ type, payload }); },
  spawnBurst() {},
  spawnFloat() {},
  spawnProjectile(p) { events.push({ type: 'projectile', payload: p }); }
};

const P = { x: 100, y: 400, w: 24, h: 64, f: 1, ferv: 0, rip: 0, alive: true };

// 1. Shieldbearer blocks frontal basic slashes, but is hit by bypassShield (up_slash / dash_thrust)
const shield = createEnemy('shieldbearer', 150, 464);
shield.f = -1; // Facing player
const hpBefore = shield.hp;
resolvePlayerHit(P, shield, NEEDLE_MOVES.combos[0], [155, 430], mockEngine);
assert.equal(shield.hp, hpBefore, 'Frontal basic slash should be blocked by Shieldbearer');

resolvePlayerHit(P, shield, NEEDLE_MOVES.dashAtk, [155, 430], mockEngine);
assert.ok(shield.hp < hpBefore, 'Dash thrust should bypass Shieldbearer guard');

// 2. Bleed Status Proc (100 gauge -> 15% max HP burst)
const warden = createEnemy('warden', 300, 464);
const wHp = warden.hp;
applyStatusEffect(warden, 'bleed', 60, mockEngine);
assert.equal(warden.hp, wHp, 'Bleed below 100 should not burst yet');
applyStatusEffect(warden, 'bleed', 45, mockEngine);
assert.ok(warden.hp < wHp, 'Bleed reaching 100 must burst for 15% max HP');
assert.ok(events.some(e => e.type === 'status_proc' && e.payload.type === 'bleed'));

// 3. Burn Status DoT
const burnHp = warden.hp;
applyStatusEffect(warden, 'burn', 2.0, mockEngine);
tickStatusEffects(warden, 1.0, mockEngine);
assert.ok(warden.hp < burnHp, 'Burn status should deal DoT over time');

// 4. Executioner Boss Phase 2 Transition at <= 50% HP
const boss = createEnemy('executioner_boss', 500, 464);
boss.hp = boss.mhp * 0.45;
updateEnemyAI(boss, P, [{ x: 0, y: 464, w: 1000, h: 50, t: 'solid' }], 0.016, mockEngine);
assert.equal(boss.phase, 2, 'Boss must transition to Phase 2 at <= 50% HP');
assert.ok(events.some(e => e.type === 'boss_phase' && e.payload.phase === 2));

console.log('ALL PART 7 COMBAT & ENEMY TESTS PASSED');
