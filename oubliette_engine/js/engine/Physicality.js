// Part 5: Character Size, Weight & Physical Personality System
// Ensures lightweight rogues and heavy armored knights have distinct acceleration,
// turning inertia, momentum, knockback resistance, and landing/footstep weight.

export const WEIGHT_CATEGORIES = {
  LIGHT: 'light',
  MEDIUM: 'medium',
  HEAVY: 'heavy',
  COLOSSAL: 'colossal'
};

export const PHYSICALITY_PROFILES = {
  rover_light: {
    weightCategory: WEIGHT_CATEGORIES.LIGHT,
    mass: 1.0,
    maxSpeed: 232,
    acceleration: 2600,
    deceleration: 2800,
    airControl: 0.68,
    turningResponsiveness: 1.0,
    jumpForce: 650,
    gravityScale: 1.0,
    knockbackResistance: 0.0,
    staggerResistance: 0.0,
    landingImpact: 0.35,
    footstepIntensity: 0.65
  },
  warden_medium: {
    weightCategory: WEIGHT_CATEGORIES.MEDIUM,
    mass: 1.5,
    maxSpeed: 108,
    acceleration: 1100,
    deceleration: 1300,
    airControl: 0.35,
    turningResponsiveness: 0.72,
    jumpForce: 540,
    gravityScale: 1.08,
    knockbackResistance: 0.32,
    staggerResistance: 0.2,
    landingImpact: 0.65,
    footstepIntensity: 1.0
  },
  executioner_heavy: {
    weightCategory: WEIGHT_CATEGORIES.HEAVY,
    mass: 2.8,
    maxSpeed: 74,
    acceleration: 520,
    deceleration: 700,
    airControl: 0.2,
    turningResponsiveness: 0.35,
    jumpForce: 450,
    gravityScale: 1.25,
    knockbackResistance: 0.78,
    staggerResistance: 0.65,
    landingImpact: 1.0,
    footstepIntensity: 1.65
  }
};

// Deterministic horizontal movement respecting weight, turning inertia, and air control
export function applyHorizontalPhysicality(actor, dirX, dt) {
  const phys = actor.physicality || PHYSICALITY_PROFILES.rover_light;
  const targetVx = dirX * phys.maxSpeed;
  const airMult = actor.g ? 1.0 : phys.airControl;

  // Turning against current momentum uses turningResponsiveness
  const isTurning = dirX !== 0 && actor.vx !== 0 && Math.sign(dirX) !== Math.sign(actor.vx);
  const turnMult = isTurning ? phys.turningResponsiveness : 1.0;

  if (dirX !== 0) {
    const rate = phys.acceleration * airMult * turnMult * dt;
    actor.vx = actor.vx < targetVx
      ? Math.min(targetVx, actor.vx + rate)
      : Math.max(targetVx, actor.vx - rate);
    if (!isTurning || Math.abs(actor.vx) < phys.maxSpeed * 0.35) {
      actor.f = dirX;
    }
  } else if (actor.g) {
    const decel = phys.deceleration * dt;
    if (Math.abs(actor.vx) <= decel) actor.vx = 0;
    else actor.vx -= Math.sign(actor.vx) * decel;
  }
}

export function applyKnockback(actor, impulseX, impulseY = 0) {
  const phys = actor.physicality || PHYSICALITY_PROFILES.rover_light;
  const resist = Math.max(0, Math.min(0.95, phys.knockbackResistance));
  const scale = (1 - resist) / Math.max(0.5, phys.mass);
  actor.vx += impulseX * scale;
  if (impulseY !== 0) actor.vy += impulseY * scale;
}
