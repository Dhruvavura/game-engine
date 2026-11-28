// Part 5: Deterministic Fixed-Timestep Physics & Collision Layer Engine
export const COLLISION_LAYERS = {
  NONE: 0,
  WORLD: 1 << 0,
  PLAYER: 1 << 1,
  ENEMY: 1 << 2,
  HITBOX: 1 << 3,
  INTERACT: 1 << 4
};

export const canCollide = (a, b) => {
  const la = a.layer ?? COLLISION_LAYERS.WORLD;
  const ma = a.mask ?? 0xffff;
  const lb = b.layer ?? COLLISION_LAYERS.WORLD;
  const mb = b.mask ?? 0xffff;
  return (la & mb) !== 0 && (lb & ma) !== 0;
};

export const overlap = (a, b) =>
  a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

export function blockedByWall(solids, x1, y1, x2, y2) {
  for (const s of solids) {
    if (s.t !== 'solid' || s.h < 50) continue;
    for (let i = 1; i < 6; i++) {
      const px = x1 + (x2 - x1) * (i / 6);
      const py = y1 + (y2 - y1) * (i / 6);
      if (px > s.x && px < s.x + s.w && py > s.y && py < s.y + s.h) return true;
    }
  }
  return false;
}

export function bladesClash(s1, s2) {
  const [x1, y1, x2, y2] = s1;
  const [x3, y3, x4, y4] = s2;
  const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(den) > 1e-4) {
    const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
    const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
      return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)];
    }
  }
  for (let i = 2; i <= 8; i += 2) {
    const ax = x1 + (x2 - x1) * (i / 8), ay = y1 + (y2 - y1) * (i / 8);
    for (let j = 2; j <= 8; j += 2) {
      const bx = x3 + (x4 - x3) * (j / 8), by = y3 + (y4 - y3) * (j / 8);
      if (Math.hypot(ax - bx, ay - by) < 18) return [(ax + bx) * 0.5, (ay + by) * 0.5];
    }
  }
  return null;
}

export function segHitsRect(s, r) {
  for (let i = 0; i <= 9; i++) {
    const x = s[0] + (s[2] - s[0]) * (i / 9);
    const y = s[1] + (s[3] - s[1]) * (i / 9);
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) return [x, y];
  }
  return null;
}

export function moveActor(a, solids, dt, onHardLand = null) {
  const prevB = a.y + a.h;
  a.x += a.vx * dt;

  for (const s of solids) {
    if (s.t !== 'solid') continue;
    if (overlap(a, s)) {
      if (a.vx > 0) a.x = s.x - a.w;
      else if (a.vx < 0) a.x = s.x + s.w;
      a.vx = 0;
    }
  }

  a.y += a.vy * dt;
  a.g = false;

  for (const s of solids) {
    if (a.x < s.x + s.w && a.x + a.w > s.x) {
      if (s.t === 'grate') {
        if (a.dropT > 0) continue;
        if (a.vy >= 0 && prevB <= s.y + 9 && a.y + a.h >= s.y) {
          const impactVy = a.vy;
          a.y = s.y - a.h;
          a.vy = 0; a.g = true;
          if (impactVy > 420 && onHardLand) onHardLand(a, impactVy);
        }
      } else if (a.y < s.y + s.h && a.y + a.h > s.y) {
        if (a.vy > 0) {
          const impactVy = a.vy;
          a.y = s.y - a.h;
          a.vy = 0; a.g = true;
          if (impactVy > 420 && onHardLand) onHardLand(a, impactVy);
        } else if (a.vy < 0) {
          const leftClip = (a.x + a.w) - s.x;
          const rightClip = (s.x + s.w) - a.x;
          if (leftClip > 0 && leftClip <= 7) a.x -= leftClip;
          else if (rightClip > 0 && rightClip <= 7) a.x += rightClip;
          else { a.y = s.y + s.h; a.vy = 0; }
        }
      }
    }
  }
}
