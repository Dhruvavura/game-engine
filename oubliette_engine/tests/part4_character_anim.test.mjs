import assert from 'node:assert/strict';
import { Animator } from '../js/engine/Animator.js';
import { CHARACTER_METHODS, CHARACTER_PROFILES, validateCharacterProfile } from '../js/engine/CharacterRig.js';

// 1. Character Profile Validation (including single flattened reference guard)
const roverCheck = validateCharacterProfile(CHARACTER_PROFILES.rover);
assert.equal(roverCheck.valid, true, 'Canonical Rover skeletal profile should be valid');

const wardenCheck = validateCharacterProfile(CHARACTER_PROFILES.warden);
assert.equal(wardenCheck.valid, true, 'Canonical Warden skeletal profile should be valid');

const flattenedInvalid = validateCharacterProfile({
  id: 'bad_npc',
  method: CHARACTER_METHODS.SPRITE_ATLAS,
  dimensions: { width: 24, height: 64 },
  palette: { body: '#333' },
  atlasId: 'raw_ref',
  singleFlattenedReference: true,
  anims: { idle: { row: 0, frames: 1 } }
});
assert.equal(flattenedInvalid.valid, false, 'Single flattened reference without separated frames must be flagged');
assert.ok(flattenedInvalid.missingAssets.some(m => m.includes('separated_animation_frames')));

// 2. Directional Sprite Frame Resolution
const anim = new Animator();
anim.registerSpriteSheet('rover_sheet', {
  totalRows: 4,
  totalCols: 6,
  anims: {
    run: { row: 0, leftRow: 1, frames: 6, fps: 12, loop: true },
    dead: { row: 2, frames: 4, fps: 8, loop: false }
  }
});

const rightFrame = anim.getFrame('rover_sheet', 'run', 0.25, 1);
assert.equal(rightFrame.row, 0, 'Facing right uses default row 0');
assert.equal(rightFrame.flipX, false);
assert.equal(rightFrame.frame, 3, 'At 0.25s * 12fps = frame 3');

const leftFrame = anim.getFrame('rover_sheet', 'run', 0.25, -1);
assert.equal(leftFrame.row, 1, 'Facing left uses directional leftRow 1');
assert.equal(leftFrame.flipX, false, 'No mirror flip needed when leftRow is provided');

const deadClamped = anim.getFrame('rover_sheet', 'dead', 5.0, 1);
assert.equal(deadClamped.frame, 3, 'Non-looping death animation clamps to last frame');

// 3. Smooth Pose Blending (No snapping on state transition)
const actor = { state: 'free', animState: 'idle', vx: 0, t: 0, seed: 0 };
const pIdle = anim.solvePose(actor, 0, 0.016, 0.1);
actor.animState = 'dash'; // Sudden transition to dash (raw lean = 0.48)
const pBlend = anim.solvePose(actor, 0, 0.02, 0.1); // 20% blend
assert.ok(pBlend.lean > pIdle.lean && pBlend.lean < 0.48, 'Pose should blend smoothly instead of snapping to 0.48');

// 4. Deterministic Animation Events (No duplicate triggers in same cycle)
const evActor = { animState: 'run', state: 'free', vx: 200, t: 0 };
const firstPoll = anim.pollEvents(evActor, 'run', 0.30);
assert.equal(firstPoll.length, 1);
assert.equal(firstPoll[0].type, 'footstep');

const repeatPoll = anim.pollEvents(evActor, 'run', 0.35);
assert.equal(repeatPoll.length, 0, 'Same footstep event must not re-fire in same cycle');

const secondStep = anim.pollEvents(evActor, 'run', 0.80);
assert.equal(secondStep.length, 1, 'Second footstep at 0.75 should fire once');

console.log('ALL PART 4 CHARACTER & ANIMATION TESTS PASSED');
