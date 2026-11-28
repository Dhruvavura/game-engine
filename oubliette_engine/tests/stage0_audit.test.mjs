import assert from 'node:assert/strict';
import { overlap, bladesClash, segHitsRect, blockedByWall, moveActor } from '../js/engine/Physics.js';
import { NEEDLE_MOVES, bladeSegment, resolvePlayerHit, resolveEnemyAttack } from '../js/engine/Combat.js';
import { Animator } from '../js/engine/Animator.js';

// 1. Physics: AABB, Grate Drop-Through, Corner Correction, Blade Clash
const solids = [
  { x: 0, y: 500, w: 1000, h: 100, t: 'solid' },
  { x: 200, y: 400, w: 120, h: 16, t: 'grate' },
  { x: 400, y: 200, w: 40, h: 300, t: 'solid' }
];

const actor = { x: 240, y: 336, w: 24, h: 64, vx: 0, vy: 100, g: false, dropT: 0 };
moveActor(actor, solids, 0.05);
assert.equal(actor.g, true, 'Actor should land on grate');
assert.equal(actor.y, 400 - 64, 'Actor Y should snap to grate top');

actor.dropT = 0.2;
actor.vy = 100;
moveActor(actor, solids, 0.05);
assert.equal(actor.g, false, 'Actor should drop through grate when dropT > 0');

assert.ok(bladesClash([0, 0, 50, 0], [25, -20, 25, 20]), 'Crossing blades should clash');
assert.equal(bladesClash([0, 0, 10, 0], [100, 100, 120, 100]), null, 'Distant blades should not clash');
assert.equal(blockedByWall(solids, 350, 300, 460, 300), true, 'Solid wall should block line of sight');
assert.ok(segHitsRect([0, 10, 50, 10], { x: 20, y: 0, w: 20, h: 20 }), 'Segment should hit overlapping rect');

// 2. Combat: Poise Break, Riposte Crit, Tap-Parry vs Hold-Guard
const mockEngine = {
  audio: { play() {} },
  hitstop: 0,
  trauma: 0,
  spawnBurst() {},
  spawnFloat() {}
};

const P = { x: 100, y: 436, w: 24, h: 64, wl: 48, f: 1, hp: 120, mhp: 120, st: 100, ferv: 0, rip: 0, ifr: 0, state: 'free', t: 0, parryHit: 0, animState: 'idle', tech: '' };
const E = { x: 140, y: 438, w: 28, h: 62, wl: 44, f: -1, hp: 95, mhp: 95, poise: 30, mp: 48, state: 'idle', t: 0, dmg: 20, hit: 0, armor: false, fl: 0, bt: 0, vx: 0, vy: 0 };

resolvePlayerHit(P, E, NEEDLE_MOVES.combos[2], [150, 460], mockEngine); // 32 poise dmg -> breaks 30 poise
assert.equal(E.state, 'stagger', 'Enemy should stagger when poise reaches <= 0');
assert.ok(P.ferv > 0, 'Player should gain fervor on hit');

// Tap-to-Parry check
P.state = 'parry'; P.t = 0.08; P.f = 1; E.f = -1; E.state = 'act'; E.hit = 0; E.x = 135;
const anim = new Animator();
const eSeg = bladeSegment(E, { swordAng: 3.14 });
const pSeg = bladeSegment(P, { swordAng: -0.9 });
// Force intersecting segments for deterministic parry test
resolveEnemyAttack(E, P, solids, [120, 455, 160, 455], [138, 435, 138, 475], mockEngine);
assert.equal(E.state, 'stagger', 'Successful blade clash should stagger enemy');
assert.ok(P.rip > 0, 'Successful parry should open riposte window');

// Hold-to-Guard check (past 0.22s parry window, non-clashing)
P.state = 'parry'; P.t = 0.45; P.hp = 120; P.st = 100; E.hit = 0;
resolveEnemyAttack(E, P, solids, [105, 455, 120, 455], [200, 400, 220, 400], mockEngine);
assert.equal(P.hp, 114, 'Holding guard should take 30% chip damage (6 of 20)');

// 3. Animator: Sprite sheet UV + Procedural pose
anim.registerSpriteSheet('hero', { totalRows: 2, totalCols: 4, anims: { idle: { row: 0, frames: 4, fps: 8, loop: true } } });
const fr = anim.getFrame('hero', 'idle', 0.25);
assert.equal(fr.frame, 2, 'Animator should resolve frame 2 at t=0.25s, 8fps');
assert.ok(typeof anim.solvePose(P, 1.0).swordAng === 'number', 'solvePose should return numeric swordAng');

console.log('ALL STAGE 0 AUDIT TESTS PASSED');
