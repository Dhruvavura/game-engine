import assert from 'node:assert/strict';
import { LADDER_STATES, createLadder, findValidLadder, attachToLadder, updateLadderState } from '../js/engine/Ladders.js';

const ladder = createLadder({ id: 'cell_ladder', x: 400, y: 200, w: 36, h: 300, climbSpeed: 150 });
assert.equal(ladder.centerX, 418);
assert.equal(ladder.topY, 200);
assert.equal(ladder.bottomY, 500);

// 1. Invalid attachment distances must be rejected
const farActor = { x: 200, y: 436, w: 24, h: 64, vx: 0, vy: 0, state: 'free', ladderCooldown: 0 };
assert.equal(findValidLadder(farActor, [ladder], -1), null, 'Distant actor must not attach to ladder');

// 2. Valid bottom/body attachment aligns actor to centerX
const nearActor = { x: 402, y: 436, w: 24, h: 64, vx: 120, vy: 50, state: 'free', ladderCooldown: 0 };
const match = findValidLadder(nearActor, [ladder], -1);
assert.ok(match, 'Actor inside ladder volume pressing Up should match');
attachToLadder(nearActor, match);
assert.equal(nearActor.state, 'ladder');
assert.equal(nearActor.x, ladder.centerX - nearActor.w * 0.5, 'Actor must align to ladder centerX');

// 3. Climbing to top exit places feet cleanly at topY and detaches
nearActor.y = 200 - nearActor.h + 10;
updateLadderState(nearActor, -1, false, 0.1);
assert.equal(nearActor.state, 'free', 'Actor should detach cleanly at top exit');
assert.equal(nearActor.y, ladder.topY - nearActor.h, 'Actor feet should rest cleanly at topY');
assert.ok(nearActor.ladderCooldown > 0, 'Cooldown prevents immediate re-attach');

// 4. Top entry (standing on top platform, pressing Down)
const topActor = { x: 406, y: 200 - 64, w: 24, h: 64, vx: 0, vy: 0, state: 'free', ladderCooldown: 0 };
const topMatch = findValidLadder(topActor, [ladder], 1);
assert.ok(topMatch && topMatch.entry === 'top', 'Actor at top exit pressing Down should enter from top');

// 5. Locked ladder rejects attachment
ladder.locked = true;
assert.equal(findValidLadder(topActor, [ladder], 1), null, 'Locked ladder must block attachment');

console.log('ALL PART 6 LADDER TRAVERSAL TESTS PASSED');
