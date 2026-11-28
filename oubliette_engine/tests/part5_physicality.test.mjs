import assert from 'node:assert/strict';
import { PHYSICALITY_PROFILES, applyHorizontalPhysicality, applyKnockback } from '../js/engine/Physicality.js';
import { COLLISION_LAYERS, canCollide } from '../js/engine/Physics.js';

// 1. Light vs Heavy Acceleration & Turning Responsiveness
const light = { vx: 0, vy: 0, f: 1, g: true, physicality: PHYSICALITY_PROFILES.rover_light };
const heavy = { vx: 0, vy: 0, f: 1, g: true, physicality: PHYSICALITY_PROFILES.executioner_heavy };

for (let i = 0; i < 6; i++) {
  applyHorizontalPhysicality(light, 1, 1 / 60);
  applyHorizontalPhysicality(heavy, 1, 1 / 60);
}
assert.ok(light.vx > heavy.vx * 2, `Light (${light.vx.toFixed(1)}) must accelerate much faster than Heavy (${heavy.vx.toFixed(1)})`);

// Turning inertia: reverse direction from full speed over 0.10s
light.vx = light.physicality.maxSpeed;
heavy.vx = heavy.physicality.maxSpeed;
applyHorizontalPhysicality(light, -1, 0.10);
applyHorizontalPhysicality(heavy, -1, 0.10);
assert.ok(light.vx < 0, 'Lightweight character should reverse direction within 0.10s');
assert.ok(heavy.vx > 0, 'Heavy knight should retain forward momentum when turning');

// 2. Knockback Resistance & Mass Scaling
const lightTarget = { vx: 0, vy: 0, physicality: PHYSICALITY_PROFILES.rover_light };
const heavyTarget = { vx: 0, vy: 0, physicality: PHYSICALITY_PROFILES.executioner_heavy };
applyKnockback(lightTarget, 300, -100);
applyKnockback(heavyTarget, 300, -100);
assert.ok(lightTarget.vx > heavyTarget.vx * 5, 'Heavy armored character must resist knockback significantly more than light character');

// 3. Collision Layer & Mask Filtering
const playerBox = { layer: COLLISION_LAYERS.PLAYER, mask: COLLISION_LAYERS.WORLD | COLLISION_LAYERS.ENEMY };
const wallBox = { layer: COLLISION_LAYERS.WORLD, mask: COLLISION_LAYERS.PLAYER | COLLISION_LAYERS.ENEMY };
const ghostTrigger = { layer: COLLISION_LAYERS.INTERACT, mask: COLLISION_LAYERS.NONE };
assert.equal(canCollide(playerBox, wallBox), true);
assert.equal(canCollide(playerBox, ghostTrigger), false);

console.log('ALL PART 5 PHYSICALITY & PHYSICS TESTS PASSED');
