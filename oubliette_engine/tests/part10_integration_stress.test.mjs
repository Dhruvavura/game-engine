import assert from 'node:assert/strict';
import { Animator } from '../js/engine/Animator.js';
import { LightingEngine } from '../js/engine/Lighting.js';
import { PHYSICALITY_PROFILES, applyHorizontalPhysicality } from '../js/engine/Physicality.js';
import { moveActor } from '../js/engine/Physics.js';
import { createLadder, findValidLadder, attachToLadder, updateLadderState } from '../js/engine/Ladders.js';
import { createEnemy, updateEnemyAI } from '../js/engine/Enemies.js';
import { tickStatusEffects } from '../js/engine/Combat.js';
import { PuzzleManager } from '../js/engine/Puzzles.js';
import { CameraController } from '../js/engine/Camera.js';
import { StorySystem } from '../js/engine/StorySystem.js';
import { DevTools } from '../js/engine/DevTools.js';

// 1. End-to-End Integration Check across all 10 engine modules
const animator = new Animator();
const lighting = new LightingEngine();
const camera = new CameraController({ viewW: 900, viewH: 500 });
const story = new StorySystem();
const puzzles = new PuzzleManager();
const devTools = new DevTools();

const solids = [{ x: 0, y: 500, w: 3000, h: 100, t: 'solid' }];
const ladders = [createLadder({ id: 'l1', x: 400, y: 300, w: 36, h: 200 })];

for (let i = 0; i < 12; i++) {
  lighting.addLight({ id: `t_${i}`, x: i * 240, y: 400, radius: 280, flicker: 0.08, castShadow: i % 2 === 0 });
}

const player = {
  isPlayer: true, x: 180, y: 436, w: 24, h: 64, wl: 48,
  vx: 0, vy: 0, f: 1, g: true, state: 'free', animState: 'idle', t: 0,
  hp: 120, mhp: 120, st: 100, ferv: 0, rip: 0, ifr: 0, alive: true,
  physicality: PHYSICALITY_PROFILES.rover_light
};

// 2. Stress Test: 1,000 fixed-timestep frames with 40 enemies + 12 flickering lights + camera + profiler
const stressEnemies = [];
for (let i = 0; i < 40; i++) {
  stressEnemies.push(createEnemy(i % 3 === 0 ? 'shieldbearer' : 'warden', 300 + i * 55, 500));
}

const mockEngine = {
  time: 0,
  animator,
  hitstop: 0,
  trauma: 0,
  audio: { play() {} },
  emit(ev, pl) { story.emit(ev, pl); },
  spawnBurst() {},
  spawnFloat() {}
};

const t0 = performance.now();
for (let frame = 0; frame < 1000; frame++) {
  const dt = 1 / 120;
  mockEngine.time += dt;
  player.vy = Math.min(780, player.vy + 1750 * dt);
  applyHorizontalPhysicality(player, frame % 120 < 60 ? 1 : -1, dt);
  moveActor(player, solids, dt);
  lighting.update(dt, mockEngine.time);
  camera.update(player, dt);
  for (const e of stressEnemies) {
    tickStatusEffects(e, dt, mockEngine);
    updateEnemyAI(e, player, solids, dt, mockEngine);
  }
  devTools.profiler.recordFrame(dt, 0.5);
}
const elapsedMs = performance.now() - t0;

assert.ok(Number.isFinite(player.x) && Number.isFinite(camera.x), 'Player and camera coordinates must remain finite under stress');
assert.ok(elapsedMs < 2500, `1000-frame 40-enemy stress test took ${elapsedMs.toFixed(1)}ms (expected < 2500ms)`);

// 3. Ladder + Puzzle + DevTools integration check
player.x = 406; player.y = 436; player.vy = 0; player.state = 'free'; player.ladderCooldown = 0;
const ladMatch = findValidLadder(player, ladders, -1);
assert.ok(ladMatch);
attachToLadder(player, ladMatch);
updateLadderState(player, -1, false, 0.05);
assert.equal(player.state, 'ladder');

assert.equal(devTools.toggle(), true);
puzzles.registerPuzzle({ id: 'exit', type: 'key_lock', solution: 'warden_seal' });
assert.equal(puzzles.submitAttempt('exit', 'warden_seal').solved, true);

console.log(`ALL PART 10 INTEGRATION & STRESS TESTS PASSED (${elapsedMs.toFixed(1)}ms for 1000 frames x 40 enemies)`);
