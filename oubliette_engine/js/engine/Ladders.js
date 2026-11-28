// Part 6: Dedicated Ladder Traversal System (No generic wall climbing)
export const LADDER_STATES = {
  NONE: 'none',
  APPROACHING: 'approaching',
  ATTACHING: 'attaching',
  CLIMBING: 'climbing',
  REACHING_TOP: 'reaching_top',
  REACHING_BOTTOM: 'reaching_bottom',
  EXITING: 'exiting',
  DETACHING: 'detaching'
};

export function createLadder({ id, x, y, w = 36, h, climbSpeed = 145, locked = false }) {
  return {
    id: id || `ladder_${x}_${y}`,
    x,
    y,
    w,
    h,
    centerX: x + w * 0.5,
    topY: y,
    bottomY: y + h,
    climbSpeed,
    locked
  };
}

export function findValidLadder(actor, ladders, dirY) {
  if ((actor.ladderCooldown || 0) > 0) return null;
  const ax = actor.x + actor.w * 0.5;
  const footY = actor.y + actor.h;

  for (const lad of ladders) {
    if (lad.locked) continue;
    // Must be horizontally within ladder interaction volume
    if (ax < lad.x || ax > lad.x + lad.w) continue;

    // Entering from above (standing at top exit and pressing down)
    if (dirY > 0 && Math.abs(footY - lad.topY) <= 14) {
      return { ladder: lad, entry: 'top' };
    }
    // Entering from inside/bottom of ladder volume
    if (footY >= lad.topY + 8 && actor.y <= lad.bottomY - 8) {
      if (dirY < 0 || (dirY > 0 && footY < lad.bottomY - 6)) {
        return { ladder: lad, entry: 'body' };
      }
    }
  }
  return null;
}

export function attachToLadder(actor, match) {
  const { ladder, entry } = match;
  actor.state = 'ladder';
  actor.animState = 'ladder_climb';
  actor.ladder = ladder;
  actor.ladderSubState = LADDER_STATES.ATTACHING;
  actor.vx = 0;
  actor.vy = 0;
  actor.g = false;
  actor.t = 0;
  // Align horizontally to ladder center line
  actor.x = ladder.centerX - actor.w * 0.5;
  if (entry === 'top') {
    actor.y = ladder.topY - actor.h + 18;
  }
}

export function updateLadderState(actor, dirY, jumpPressed, dt) {
  const lad = actor.ladder;
  if (!lad) {
    actor.state = 'free';
    actor.ladderSubState = LADDER_STATES.NONE;
    return;
  }

  // Allow jumping off ladder cleanly
  if (jumpPressed) {
    detachFromLadder(actor, -520);
    return;
  }

  // Smoothly settle from ATTACHING into CLIMBING
  if (actor.ladderSubState === LADDER_STATES.ATTACHING && actor.t >= 0.05) {
    actor.ladderSubState = LADDER_STATES.CLIMBING;
  }

  actor.vx = 0;
  actor.vy = 0;
  actor.x = lad.centerX - actor.w * 0.5;

  const speed = lad.climbSpeed * (actor.physicality?.mass ? Math.max(0.65, 1 / Math.sqrt(actor.physicality.mass)) : 1);
  if (dirY !== 0) {
    actor.y += dirY * speed * dt;
    actor.animState = 'ladder_climb';
  } else {
    actor.animState = 'ladder_climb';
  }

  const footY = actor.y + actor.h;

  // Top exit: place feet cleanly on top platform and detach
  if (dirY < 0 && footY <= lad.topY + 4) {
    actor.ladderSubState = LADDER_STATES.REACHING_TOP;
    actor.y = lad.topY - actor.h;
    actor.g = true;
    detachFromLadder(actor, 0);
    return;
  }

  // Bottom exit: reached bottom of ladder
  if (dirY > 0 && footY >= lad.bottomY) {
    actor.ladderSubState = LADDER_STATES.REACHING_BOTTOM;
    actor.y = lad.bottomY - actor.h;
    actor.g = true;
    detachFromLadder(actor, 0);
  }
}

export function detachFromLadder(actor, exitVy = 0) {
  actor.ladderSubState = LADDER_STATES.DETACHING;
  actor.ladder = null;
  actor.state = 'free';
  actor.vy = exitVy;
  actor.ladderCooldown = 0.2;
}

export function drawLadderDebug(ctx, ladders) {
  for (const lad of ladders) {
    ctx.save();
    ctx.strokeStyle = lad.locked ? '#ef4444' : '#22d3ee';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(lad.x, lad.y, lad.w, lad.h);
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(lad.centerX, lad.topY);
    ctx.lineTo(lad.centerX, lad.bottomY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(lad.centerX - 6, lad.topY - 2, 12, 4);
    ctx.fillRect(lad.centerX - 6, lad.bottomY - 2, 12, 4);
    ctx.restore();
  }
}
