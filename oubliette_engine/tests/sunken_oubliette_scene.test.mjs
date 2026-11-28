import assert from 'node:assert/strict';
import { Animator } from '../js/engine/Animator.js';
import { CameraController } from '../js/engine/Camera.js';
import { LightingEngine } from '../js/engine/Lighting.js';
import { PuzzleManager } from '../js/engine/Puzzles.js';
import { StorySystem } from '../js/engine/StorySystem.js';
import { ValveBalanceMinigame, RotatingRingMinigame } from '../js/engine/Minigames.js';

import { createOublietteRoom, GY } from '../scenes/sunken_oubliette/OublietteLevel.js';
import { CutsceneManager } from '../scenes/sunken_oubliette/CutsceneManager.js';
import { EncounterDirector, updateSceneEnemyAI } from '../scenes/sunken_oubliette/SceneEnemies.js';
import {
  createBossMalrik,
  resolveBossPlayerHit,
  updateBossAI,
  updateBossProjectiles
} from '../scenes/sunken_oubliette/BossMalrik.js';
import {
  playBossIntroCutscene,
  playPhase2PotionCutscene,
  playPhase3LightningCutscene,
  playBossAshDeathCutscene
} from '../scenes/sunken_oubliette/BossCutscenes.js';

// 1. Level Structure, Lighting & Puzzle Setup
const room = createOublietteRoom();
assert.equal(room.id, 'sunken_oubliette');
assert.ok(room.ladders.length >= 2, 'Expected ladders in sunken prison');
assert.ok(room.ossuaryGate.t === 'solid' && !room.ossuaryGate.open, 'Ossuary gate starts closed');

const lighting = new LightingEngine();
for (const l of room.lights) lighting.addLight(l);
for (const s of room.secrets) assert.ok(lighting.computeIlluminationAt(s.x, s.y) > 0, `Secret ${s.text} should be lit`);

// 2. Puzzle Verification (Valve VII + Rotating Ring Seal II-I-III)
const puzzles = new PuzzleManager();
const valveGame = new ValveBalanceMinigame({ valveCount: 3, targetPressure: 7, maxSafe: 9 });
valveGame.adjust(0, 3);
valveGame.adjust(1, 4);
assert.equal(valveGame.completed, true, 'Valve puzzle solves at sum VII');

const ringGame = new RotatingRingMinigame({ ringCount: 3, symbolsPerRing: 3, solution: [1, 0, 2] });
ringGame.rotate(0, 1);
ringGame.rotate(2, 2);
assert.equal(ringGame.check(), true, 'Ring puzzle solves for ASH · MOON · CROWN');

// 3. Escalating Enemy Waves
const camera = new CameraController();
const story = new StorySystem();
const animator = new Animator();
const cutscene = new CutsceneManager({ camera, lighting, audio: { play() {} }, story });

const fakeEngine = {
  animator,
  camera,
  lighting,
  story,
  cutscene,
  room,
  time: 0,
  trauma: 0,
  hitstop: 0,
  enemies: [],
  projectiles: [],
  particles: [],
  smears: [],
  floats: [],
  renderer: {
    lighting,
    bolts: [],
    spawnLightningBolt(x, y0, y1, color) { this.bolts.push({ x, y0, y1, color }); }
  },
  audio: { play() {}, playPositional() {}, playSurfaceStep() {} },
  spawnBurst() {},
  spawnFloat() {},
  emit(ev, pl) { story.emit(ev, pl); }
};

const player = {
  isPlayer: true, x: 450, y: GY - 66, w: 24, h: 66, wl: 52, f: 1, vx: 0, vy: 0, g: true,
  hp: 120, mhp: 120, ferv: 0, rip: 0, ifr: 0, fl: 0, state: 'free', animState: 'idle', t: 0, alive: true, hasWeapon: true
};

const director = new EncounterDirector();
director.update(player, fakeEngine, room);
assert.equal(fakeEngine.enemies.length, 2, 'Wave 1 spawns 2 skeletons');
player.x = 1100;
director.update(player, fakeEngine, room);
assert.equal(fakeEngine.enemies[2].archetype, 'giant_hound', 'Wave 2 spawns Giant Crypt Hound');
player.x = 1500;
director.update(player, fakeEngine, room);
assert.equal(fakeEngine.enemies[3].archetype, 'giant_axeman', 'Wave 3 spawns Giant Axe Soldier');

for (let i = 0; i < 60; i++) {
  fakeEngine.time += 1 / 60;
  updateSceneEnemyAI(fakeEngine.enemies[2], player, room.solids, 1 / 60, fakeEngine);
}

// 4. 3-Phase Boss Combat & Cutscene Transitions
const boss = createBossMalrik(3080, GY);
fakeEngine.onBossPhaseTransition = (b, nextPhase) => {
  if (nextPhase === 2) playPhase2PotionCutscene(b, fakeEngine);
  else if (nextPhase === 3) playPhase3LightningCutscene(b, fakeEngine);
};
fakeEngine.onBossDefeated = (b) => playBossAshDeathCutscene(b, fakeEngine);

playBossIntroCutscene(boss, player, fakeEngine);
assert.equal(cutscene.active, true, 'Boss intro cutscene activates');
for (let i = 0; i < 240; i++) cutscene.update(1 / 60);
assert.equal(cutscene.active, false, 'Boss intro finishes cleanly');
assert.equal(boss.state, 'idle');

// Test Boss Axe Throw + Boomerang Recall
boss.attackType = 'axe_throw';
boss.state = 'wind';
boss.t = 0.6;
boss.curAtk = { sa0: -2.1, sa1: 0.25, d: [0.52, 1.5, 0.36] };
updateBossAI(boss, player, room.solids, 1 / 60, fakeEngine);
assert.equal(boss.hasAxeInHand, false, 'Boss hurls axe out of hand');
assert.equal(fakeEngine.projectiles.length, 1, 'Thrown axe projectile spawned');
for (let i = 0; i < 120; i++) updateBossProjectiles(fakeEngine.projectiles, player, room.solids, 1 / 60, fakeEngine);
assert.equal(boss.hasAxeInHand, true, 'Boss calls axe back to hand');

// Trigger Phase 1 -> Phase 2 (Potion + Discarded Shield + Dual Axes)
boss.hp = 10;
player.f = boss.f; // hit from behind to bypass shield
resolveBossPlayerHit(player, boss, { dmg: 30, poise: 10, hs: 0.05, tr: 3 }, [boss.x, boss.y + 40], fakeEngine);
assert.equal(cutscene.active, true, 'Phase 2 potion cutscene triggered');
for (let i = 0; i < 260; i++) cutscene.update(1 / 60);
assert.equal(boss.phase, 2, 'Boss entered Phase 2');
assert.equal(boss.frontShield, false, 'Boss discarded Tower Shield in Phase 2');
assert.ok(room.dynamicDecals.some(d => d.type === 'discarded_shield'), 'Discarded shield decal placed in arena');

// Trigger Phase 2 -> Phase 3 (Red Lightning + Cerberus Blood Beast + Blood Drips)
boss.hp = 10;
resolveBossPlayerHit(player, boss, { dmg: 30, poise: 10, hs: 0.05, tr: 3 }, [boss.x, boss.y + 40], fakeEngine);
assert.equal(cutscene.active, true, 'Phase 3 red lightning cutscene triggered');
for (let i = 0; i < 260; i++) cutscene.update(1 / 60);
assert.equal(boss.phase, 3, 'Boss mutated into Phase 3 Cerberus Blood Beast');
assert.ok(fakeEngine.renderer.bolts.length >= 3, 'Red lightning bolts struck the boss');
assert.equal(boss.w, 84, 'Boss shifted to wide quadrupedal Cerberus hitbox');

// Verify continuous blood dripping in Phase 3
const particlesBefore = fakeEngine.particles.length;
for (let i = 0; i < 30; i++) updateBossAI(boss, player, room.solids, 1 / 60, fakeEngine);
assert.ok(fakeEngine.particles.length > particlesBefore, 'Phase 3 Blood Beast drips blood particles');

// Trigger Final Defeat -> Ash Disintegration
boss.hp = 10;
resolveBossPlayerHit(player, boss, { dmg: 30, poise: 10, hs: 0.05, tr: 3 }, [boss.x, boss.y + 40], fakeEngine);
assert.equal(boss.state, 'dead', 'Boss killed in Phase 3');
for (let i = 0; i < 360; i++) cutscene.update(1 / 60);
assert.equal(cutscene.active, false, 'Ash disintegration cutscene completed');
assert.ok(room.dynamicDecals.some(d => d.type === 'ash_pile'), 'Boss left an ash pile decal');
assert.equal(room.arenaBarrierLeft.open, true, 'Sanctum gate re-opened on victory');

console.log('ALL SUNKEN OUBLIETTE SCENE TESTS PASSED');
