import assert from 'node:assert/strict';
import { PUZZLE_STATES, PuzzleManager } from '../js/engine/Puzzles.js';
import { RotatingRingMinigame, ValveBalanceMinigame, LightRouteMinigame } from '../js/engine/Minigames.js';

// 1. PuzzleManager: Item combination, requirements check, solve/fail/reset, save export/import
const pm = new PuzzleManager();
pm.registerRecipe('cracked_clapper', 'iron_rod', 'repaired_clapper');
const inv = ['cracked_clapper', 'iron_rod'];
const combo = pm.combineItems(inv, 'cracked_clapper', 'iron_rod');
assert.equal(combo.ok, true);
assert.deepEqual(inv, ['repaired_clapper'], 'Combining items should consume ingredients and yield result');

let solvedCallback = false;
pm.registerPuzzle({
  id: 'prison_gate_lock',
  type: 'rotating_rings',
  requirements: ['repaired_clapper'],
  clueRefs: ['pillar_glyph'],
  solution: [1, 2, 0],
  onSolve: () => { solvedCallback = true; }
});

// Missing requirement check
const blocked = pm.interact('prison_gate_lock', [], {});
assert.equal(blocked.locked, true, 'Puzzle should report missing requirement without soft-locking');

// Active & Failed -> Reset -> Solved
const active = pm.interact('prison_gate_lock', inv, {});
assert.equal(active.ok, true);
assert.equal(active.puzzle.state, PUZZLE_STATES.ACTIVE);

const fail = pm.submitAttempt('prison_gate_lock', [0, 0, 0]);
assert.equal(fail.solved, false);
assert.equal(fail.puzzle.state, PUZZLE_STATES.FAILED);

pm.resetPuzzle('prison_gate_lock');
assert.equal(pm.puzzles.get('prison_gate_lock').state, PUZZLE_STATES.AVAILABLE);

const pass = pm.submitAttempt('prison_gate_lock', [1, 2, 0]);
assert.equal(pass.solved, true);
assert.equal(solvedCallback, true);

// Save persistence round-trip
const saved = pm.exportState();
const pm2 = new PuzzleManager();
pm2.registerPuzzle({ id: 'prison_gate_lock', type: 'rotating_rings', solution: [1, 2, 0] });
pm2.importState(saved);
assert.equal(pm2.puzzles.get('prison_gate_lock').state, PUZZLE_STATES.SOLVED);

// 2. Minigames
const rings = new RotatingRingMinigame({ ringCount: 3, symbolsPerRing: 3, solution: [1, 2, 0] });
rings.rotate(0, 1); rings.rotate(1, 2);
assert.equal(rings.check(), true, 'RotatingRingMinigame should solve when aligned');

const valves = new ValveBalanceMinigame({ valveCount: 2, targetPressure: 6, maxSafe: 8 });
valves.adjust(0, 5); valves.adjust(1, 5); // 10 > maxSafe (8) -> safe burst reset
assert.equal(valves.burst, true);
assert.equal(valves.getTotal(), 0, 'Burst must reset valves safely without soft-lock');
valves.adjust(0, 4); valves.adjust(1, 2);
assert.equal(valves.completed, true);

const light = new LightRouteMinigame({ targetOrientations: [1, 2] });
light.rotateNode(0); light.rotateNode(1); light.rotateNode(1);
assert.equal(light.completed, true);

console.log('ALL PART 8 PUZZLE & MINIGAME TESTS PASSED');
