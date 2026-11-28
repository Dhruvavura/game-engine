import { CHARACTER_PROFILES } from '../../js/engine/CharacterRig.js';

// Hades + Blasphemous inspired articulated inked character renderer.
// Renders multi-joint anatomy, physics cloth cape, cel-shaded rim lighting,
// and weapon gleams for the Penitent Rover (and will host enemies/boss in Parts 3-4).

export function updateClothCape(actor, dt, time) {
  if (!actor.capeNodes) return;
  const anchorX = actor.x + actor.w * 0.5 - (actor.f || 1) * 5;
  const anchorY = actor.y + 18;
  actor.capeNodes[0].x = anchorX;
  actor.capeNodes[0].y = anchorY;

  const segLen = 7.2;
  const windX = -(actor.f || 1) * (18 + Math.min(85, Math.abs(actor.vx) * 0.42)) + Math.sin(time * 4.5 + actor.x * 0.02) * 10;
  const gravY = actor.vy < -40 ? 45 : 32;

  for (let i = 1; i < actor.capeNodes.length; i++) {
    const prev = actor.capeNodes[i - 1];
    const cur = actor.capeNodes[i];
    cur.x += windX * dt * (0.7 + i * 0.14);
    cur.y += gravY * dt;

    const dx = cur.x - prev.x;
    const dy = cur.y - prev.y;
    const dist = Math.hypot(dx, dy) || 0.001;
    if (dist > segLen) {
      cur.x = prev.x + (dx / dist) * segLen;
      cur.y = prev.y + (dy / dist) * segLen;
    }
  }
}

export function drawHadesHero(ctx, P, animator, time, dt, lighting = null) {
  const pal = CHARACTER_PROFILES.rover.palette;
  const pose = animator.solvePose(P, time, dt);
  const st = P.animState || P.state;
  const flash = P.fl > 0;

  // Dynamic rim light intensity from LightingEngine
  const lum = lighting ? Math.min(1, lighting.computeIlluminationAt(P.x + P.w * 0.5, P.y + P.h * 0.5)) : 0.6;
  const rimCol = flash ? '#ffffff' : (lum > 0.55 ? '#93c5fd' : '#64748b');

  // 1. Dash afterimage ghosts
  if (P.afterimages && P.afterimages.length) {
    for (const g of P.afterimages) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (g.l / 0.22) * 0.36);
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.ellipse(g.x + P.w * 0.5, g.y + P.h * 0.52, 11, 26, g.f * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 2. Flowing Multi-Node Tattered Cloak (drawn in world space behind actor)
  if (P.capeNodes && P.capeNodes.length > 1) {
    ctx.save();
    ctx.fillStyle = flash ? '#ffffff' : '#691724';
    ctx.strokeStyle = '#07060a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(P.capeNodes[0].x, P.capeNodes[0].y);
    for (let i = 1; i < P.capeNodes.length; i++) {
      ctx.lineTo(P.capeNodes[i].x - (P.f || 1) * (i * 1.1), P.capeNodes[i].y);
    }
    for (let i = P.capeNodes.length - 1; i >= 0; i--) {
      ctx.lineTo(P.capeNodes[i].x + (P.f || 1) * (4 - i * 0.35), P.capeNodes[i].y + 8 + i * 2.2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner gold-trimmed cape hem
    ctx.strokeStyle = flash ? '#ffffff' : 'rgba(212, 175, 106, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(P.capeNodes[1].x, P.capeNodes[1].y);
    for (let i = 2; i < P.capeNodes.length; i++) {
      ctx.lineTo(P.capeNodes[i].x - (P.f || 1) * (i * 1.1), P.capeNodes[i].y);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 3. Articulated Body Transform
  ctx.save();
  const cx = P.x + P.w * 0.5;
  const footY = P.y + P.h;
  ctx.translate(cx, footY + (pose.bodyY || 0) * 18);
  ctx.scale(P.f || 1, 1);

  let extraLean = pose.lean || 0;
  let kneelDrop = 0;
  if (st === 'plummet') {
    extraLean = -0.25 + Math.sin(time * 18) * 0.12;
  } else if (st === 'impact_kneel') {
    kneelDrop = 16;
    extraLean = 0.28;
  } else if (st === 'sword_pull') {
    kneelDrop = 8;
    extraLean = 0.22;
  }
  ctx.translate(0, kneelDrop);
  ctx.rotate(extraLean);

  const ink = '#07060a';
  const stride = st === 'run' ? Math.sin(P.ph || 0) : 0;
  const drawLimb = (x0, y0, x1, y1, w, fill) => {
    ctx.lineCap = 'round';
    ctx.strokeStyle = ink;
    ctx.lineWidth = w + 3.2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = flash ? '#ffffff' : fill;
    ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  };

  // Back leg
  const backFootX = st === 'impact_kneel' ? -10 : -stride * 12 - 3;
  const backFootY = st === 'impact_kneel' ? -2 : -Math.max(0, -stride) * 7;
  drawLimb(-2, -24, backFootX * 0.5 + 2, -13, 5.5, '#2b242c');
  drawLimb(backFootX * 0.5 + 2, -13, backFootX, backFootY, 5.2, pal.boots);

  // Front leg
  const frontFootX = st === 'impact_kneel' ? 9 : stride * 12 + 3;
  const frontFootY = st === 'impact_kneel' ? -1 : -Math.max(0, stride) * 7;
  drawLimb(2, -24, frontFootX * 0.55 + 3, -13, 6, '#332b34');
  drawLimb(frontFootX * 0.55 + 3, -13, frontFootX, frontFootY, 5.6, pal.boots);

  // Chainmail / Tunic Skirt
  ctx.fillStyle = flash ? '#ffffff' : pal.tunic;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -29);
  ctx.lineTo(9, -29);
  ctx.lineTo(11, -17);
  ctx.lineTo(-10, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Torso & Gunmetal Breastplate
  ctx.fillStyle = flash ? '#ffffff' : pal.plate;
  ctx.beginPath();
  ctx.moveTo(-9, -49);
  ctx.lineTo(9, -49);
  ctx.lineTo(7, -27);
  ctx.lineTo(-7, -27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hades-style Gold Trim & Leather X-Straps
  if (!flash) {
    ctx.strokeStyle = pal.straps;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-7, -47); ctx.lineTo(7, -30);
    ctx.moveTo(7, -47); ctx.lineTo(-7, -30);
    ctx.stroke();

    // Rim highlight on front chest edge
    ctx.strokeStyle = rimCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, -48); ctx.lineTo(6.5, -28);
    ctx.stroke();

    // Belt + Crimson Vial & Parry Dagger at hip
    ctx.fillStyle = '#d4af6a';
    ctx.fillRect(-7.5, -29, 15, 3);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-9, -28, 3.5, 6);
  }

  // Head, Feathered Circlet & Glowing Hades Eyes
  const headY = -57;
  ctx.fillStyle = flash ? '#ffffff' : pal.skin;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(1, headY, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Windswept hair & Penitent Hooded Circlet
  ctx.fillStyle = flash ? '#ffffff' : pal.hair;
  ctx.beginPath();
  ctx.arc(0, headY - 1, 7.6, Math.PI * 0.78, Math.PI * 2.02);
  ctx.lineTo(-8, headY + 4);
  ctx.closePath();
  ctx.fill();

  // Headband & Sweeping Feather
  ctx.fillStyle = flash ? '#ffffff' : pal.headband;
  ctx.fillRect(-6.5, headY - 5, 14, 3.2);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(-6.5, headY - 5, 14, 3.2);

  ctx.fillStyle = flash ? '#ffffff' : pal.feather;
  ctx.beginPath();
  ctx.moveTo(-4, headY - 4);
  ctx.quadraticCurveTo(-15, headY - 13, -18, headY - 2 + Math.sin(time * 5) * 1.8);
  ctx.quadraticCurveTo(-10, headY - 4, -4, headY - 2);
  ctx.fill();

  // Sharp glowing eye
  if (!flash) {
    ctx.fillStyle = '#bae6fd';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 6;
    ctx.fillRect(3.2, headY - 1.5, 3.4, 2);
    ctx.shadowBlur = 0;
  }

  // Front Pauldron
  ctx.fillStyle = flash ? '#ffffff' : pal.pauldron;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -45, 5.5, Math.PI * 0.8, Math.PI * 2.1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Weapon Arm + Vespera's Needle (only when armed or pulling sword!)
  ctx.save();
  ctx.translate(3, -43);
  let armAng = pose.swordAng;
  if (!P.hasWeapon) {
    armAng = st === 'plummet' ? -2.2 : st === 'sword_pull' ? -0.45 : st === 'run' ? -stride * 0.4 + 1.1 : 1.3;
  }
  ctx.rotate(armAng);
  drawLimb(0, 0, 12, 0, 4.4, pal.skin);

  if (P.hasWeapon) {
    // Hilt & Golden Crossguard
    ctx.fillStyle = flash ? '#ffffff' : '#d4af6a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.5;
    ctx.fillRect(9, -7, 3.5, 14);
    ctx.strokeRect(9, -7, 3.5, 14);
    ctx.fillRect(5, -2, 5, 4);

    // Tapered Needle Blade with Cyan Rim Gleam
    const bl = P.wl || 52;
    ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(12.5, -2.6);
    ctx.lineTo(12.5 + bl, 0);
    ctx.lineTo(12.5, 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(13, -1);
      ctx.lineTo(12 + bl * 0.92, 0);
      ctx.stroke();
    }
  }
  ctx.restore();

  ctx.restore();
}

function drawLimbHelper(ctx, x0, y0, x1, y1, w, fill, flash, ink = '#07060a') {
  ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.lineWidth = w + 3.2;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = flash ? '#ffffff' : fill;
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
}

export function drawSceneEnemy(ctx, e, animator, time, dt, lighting = null) {
  const pose = animator.solvePose(e, time, dt);
  const flash = e.fl > 0;
  const dead = e.state === 'dead';
  const wind = e.state === 'wind';
  const ink = '#07060a';
  const lum = lighting ? Math.min(1, lighting.computeIlluminationAt(e.x + e.w * 0.5, e.y + e.h * 0.5)) : 0.65;

  if (e.k === 'skel') {
    // Skeleton with Rusted Sword
    ctx.save();
    ctx.translate(e.x + e.w * 0.5, e.y + e.h + (pose.bodyY || 0) * 10);
    ctx.scale(e.f || 1, 1);
    ctx.rotate(dead ? -1.48 : (pose.lean || 0));

    const bone = '#d9cfbe';
    const shade = '#9e9381';
    const stride = e.animState === 'run' ? Math.sin(e.ph || 0) : 0;

    // Skeletal Legs
    drawLimbHelper(ctx, -2, -22, -stride * 10 - 2, -2, 3.6, shade, flash);
    drawLimbHelper(ctx, 2, -22, stride * 10 + 2, -2, 3.8, bone, flash);

    // Tattered Prison Loincloth
    ctx.fillStyle = flash ? '#fff' : '#4a1d26';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(-7, -26); ctx.lineTo(7, -26); ctx.lineTo(9, -12); ctx.lineTo(-9, -14); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Ribcage & Spine
    drawLimbHelper(ctx, 0, -25, 0, -45, 4, shade, flash);
    ctx.strokeStyle = flash ? '#fff' : bone;
    ctx.lineWidth = 2.4;
    for (let ry = -42; ry <= -30; ry += 4) {
      ctx.beginPath(); ctx.moveTo(-6, ry); ctx.lineTo(6, ry + 1); ctx.stroke();
    }

    // Skull & Glowing Eye Socket
    ctx.fillStyle = flash ? '#fff' : bone;
    ctx.strokeStyle = ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(1, -52, 7.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillRect(-3, -47, 7, 4);
    if (!flash) {
      ctx.fillStyle = '#120f17';
      ctx.fillRect(1.5, -54, 4, 3);
      ctx.fillStyle = wind ? '#fde047' : '#38bdf8';
      ctx.fillRect(3, -53.5, 2.4, 2);
    }

    // Sword Arm + Rusted Notched Blade
    ctx.save();
    ctx.translate(3, -42);
    ctx.rotate(pose.swordAng);
    drawLimbHelper(ctx, 0, 0, 12, 0, 3.4, bone, flash);
    ctx.fillStyle = flash ? '#fff' : '#78716c';
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6;
    ctx.fillRect(10, -5, 3, 10);
    ctx.beginPath();
    ctx.moveTo(13, -2.5); ctx.lineTo(13 + e.wl, -1); ctx.lineTo(13 + e.wl - 5, 2.5); ctx.lineTo(13, 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (wind && !flash) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(18, 0, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.k === 'hound') {
    // Giant Abyssal Crypt Hound (Dog-like creature)
    ctx.save();
    ctx.translate(e.x + e.w * 0.5, e.y + e.h);
    ctx.scale(e.f || 1, 1);
    if (dead) ctx.rotate(-0.18);
    else if (e.animState === 'act') ctx.rotate(-0.15);
    else if (wind) ctx.translate(-4, 6);

    const hide = '#28222d';
    const fur = '#3d2834';
    const bone = '#cfc2b0';
    const stride = e.animState === 'run' ? Math.sin(e.ph || 0) : 0;

    // 4 Articulated Legs
    drawLimbHelper(ctx, -18, -18, -22 - stride * 12, -2, 6, hide, flash);
    drawLimbHelper(ctx, -14, -18, -14 + stride * 12, -2, 6.5, fur, flash);
    drawLimbHelper(ctx, 14, -20, 14 - stride * 12, -2, 6, hide, flash);
    drawLimbHelper(ctx, 18, -20, 22 + stride * 12, -2, 6.8, fur, flash);

    // Whip-like Bone Tail
    ctx.strokeStyle = flash ? '#fff' : bone;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-24, -24);
    ctx.quadraticCurveTo(-38, -32 + Math.sin(time * 8) * 5, -42, -18);
    ctx.stroke();

    // Muscular Hunched Torso with Exposed Ribs
    ctx.fillStyle = flash ? '#fff' : hide;
    ctx.strokeStyle = ink; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -24, 26, 13, -0.1, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();

    // Dorsal Spine Spikes
    ctx.fillStyle = flash ? '#fff' : bone;
    for (let sx = -18; sx <= 14; sx += 8) {
      ctx.beginPath(); ctx.moveTo(sx - 3, -34); ctx.lineTo(sx, -43); ctx.lineTo(sx + 4, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Exposed Rib Marks & Rim Highlight
    if (!flash) {
      ctx.strokeStyle = 'rgba(207, 194, 176, 0.45)';
      ctx.lineWidth = 2;
      for (let rx = -10; rx <= 6; rx += 6) {
        ctx.beginPath(); ctx.moveTo(rx, -30); ctx.lineTo(rx - 2, -18); ctx.stroke();
      }
      ctx.strokeStyle = lum > 0.4 ? '#f87171' : '#64748b';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(2, -24, 24, -Math.PI * 0.75, -Math.PI * 0.1); ctx.stroke();
    }

    // Skull-Snouted Hound Head & Jagged Jaw
    ctx.save();
    ctx.translate(22, -31);
    ctx.rotate(wind ? -0.3 : e.animState === 'act' ? 0.2 : 0);
    ctx.fillStyle = flash ? '#fff' : bone;
    ctx.strokeStyle = ink; ctx.lineWidth = 2;
    // Upper snout
    ctx.beginPath();
    ctx.moveTo(-6, -8); ctx.lineTo(18, -4); ctx.lineTo(16, 3); ctx.lineTo(-5, 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Hinged lower jaw (opens wide on wind/act!)
    const jawOpen = wind || e.animState === 'act' ? 0.42 : 0.08;
    ctx.save();
    ctx.rotate(jawOpen);
    ctx.beginPath(); ctx.moveTo(-3, 2); ctx.lineTo(15, 3); ctx.lineTo(12, 8); ctx.lineTo(-4, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Glowing Eye
    if (!flash) {
      ctx.fillStyle = wind ? '#fde047' : '#ef4444';
      ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 7;
      ctx.fillRect(4, -5, 4.5, 2.8);
      ctx.shadowBlur = 0;
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  if (e.k === 'axeman') {
    // Giant Soldier with Greataxe
    ctx.save();
    ctx.translate(e.x + e.w * 0.5, e.y + e.h + (pose.bodyY || 0) * 14);
    ctx.scale(e.f || 1, 1);
    ctx.rotate(dead ? -1.48 : (pose.lean || 0));

    const plate = '#3c404f';
    const darkIron = '#21232d';
    const trim = '#9a7a42';
    const stride = e.animState === 'run' ? Math.sin(e.ph || 0) : 0;

    // Heavy Greaves
    drawLimbHelper(ctx, -6, -28, -stride * 11 - 5, -2, 8.5, darkIron, flash);
    drawLimbHelper(ctx, 6, -28, stride * 11 + 5, -2, 9, plate, flash);

    // Tattered Executioner Tabard
    ctx.fillStyle = flash ? '#fff' : '#581721';
    ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-14, -36); ctx.lineTo(14, -36); ctx.lineTo(16, -15); ctx.lineTo(-16, -16); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Broad Armored Torso + Rim Light
    ctx.fillStyle = flash ? '#fff' : plate;
    ctx.beginPath(); ctx.moveTo(-16, -64); ctx.lineTo(16, -64); ctx.lineTo(12, -34); ctx.lineTo(-12, -34); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!flash) {
      ctx.strokeStyle = trim; ctx.lineWidth = 2.2;
      ctx.strokeRect(-12, -37, 24, 4);
      ctx.strokeStyle = lum > 0.45 ? '#fde68a' : '#64748b'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(14, -62); ctx.lineTo(11, -36); ctx.stroke();
    }

    // Horned Executioner Helm
    ctx.fillStyle = flash ? '#fff' : darkIron;
    ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, -72, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Curved Iron Horns
    ctx.fillStyle = flash ? '#fff' : '#78716c';
    ctx.beginPath(); ctx.moveTo(-7, -77); ctx.quadraticCurveTo(-17, -89, -11, -93); ctx.quadraticCurveTo(-8, -84, -3, -79); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(6, -77); ctx.quadraticCurveTo(16, -89, 12, -92); ctx.quadraticCurveTo(8, -84, 3, -79); ctx.fill(); ctx.stroke();
    if (!flash) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(2, -73, 6, 2.6);
    }

    // Spiked Pauldron
    ctx.fillStyle = flash ? '#fff' : plate;
    ctx.beginPath(); ctx.arc(2, -59, 8.5, Math.PI * 0.85, Math.PI * 2.15); ctx.closePath(); ctx.fill(); ctx.stroke();

    // Arm + Massive Double-Bearded Greataxe
    ctx.save();
    ctx.translate(4, -56);
    ctx.rotate(pose.swordAng);
    drawLimbHelper(ctx, 0, 0, 18, 0, 7, darkIron, flash);
    // Long shaft
    ctx.fillStyle = flash ? '#fff' : '#4a3525';
    ctx.strokeStyle = ink; ctx.lineWidth = 2;
    ctx.fillRect(10, -3, e.wl - 6, 6);
    ctx.strokeRect(10, -3, e.wl - 6, 6);
    // Massive Axe Head
    ctx.fillStyle = flash ? '#fff' : '#9ca3af';
    ctx.beginPath();
    ctx.moveTo(e.wl - 18, -2);
    ctx.quadraticCurveTo(e.wl - 4, -22, e.wl + 4, -18);
    ctx.quadraticCurveTo(e.wl + 9, 0, e.wl + 4, 18);
    ctx.quadraticCurveTo(e.wl - 4, 22, e.wl - 18, 2);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (wind && !flash) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(e.wl, 0, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  }
}

function drawBossAxe(ctx, x, y, angle, scale, flash, bloodied = false) {
  const ink = '#07060a';
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Shaft
  ctx.fillStyle = flash ? '#fff' : '#432d1f';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.fillRect(0, -3.5, 62, 7);
  ctx.strokeRect(0, -3.5, 62, 7);

  // Heavy Bearded Crescent Blade
  ctx.fillStyle = flash ? '#fff' : (bloodied ? '#7f1d1d' : '#9ca3af');
  ctx.beginPath();
  ctx.moveTo(42, -3);
  ctx.quadraticCurveTo(56, -24, 65, -20);
  ctx.quadraticCurveTo(72, 0, 65, 20);
  ctx.quadraticCurveTo(56, 24, 42, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.strokeStyle = bloodied ? '#ef4444' : '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(64, -17);
    ctx.quadraticCurveTo(70, 0, 64, 17);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBossMalrik(ctx, b, animator, time, dt, lighting = null) {
  const pose = animator.solvePose(b, time, dt);
  const flash = b.fl > 0;
  const ink = '#07060a';
  const dead = b.state === 'dead';
  const lum = lighting ? Math.min(1, lighting.computeIlluminationAt(b.x + b.w * 0.5, b.y + b.h * 0.5)) : 0.7;

  // Phase 3 Afterimages during Beast Rush
  if (b.afterimages && b.afterimages.length) {
    for (const g of b.afterimages) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, (g.l / 0.25) * 0.42);
      ctx.fillStyle = '#b91c1c';
      ctx.beginPath();
      ctx.ellipse(g.x + b.w * 0.5, g.y + b.h * 0.55, 38, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // PHASE 3: Single-Headed Cerberus Blood Beast + Axe Impaled in Back!
  if (b.phase === 3) {
    ctx.save();
    ctx.translate(b.x + b.w * 0.5, b.y + b.h);
    ctx.scale(b.f || 1, 1);

    if (dead) {
      ctx.globalAlpha = Math.max(0, 1 - Math.min(1, b.t / 2.6));
      ctx.scale(1, 0.65);
    } else if (b.animState.startsWith('wind_')) {
      ctx.translate(-5, 6);
    }

    const hide = '#330b12';
    const blood = '#991b1b';
    const brightBlood = '#ef4444';
    const bone = '#d6c8b6';
    const stride = b.animState === 'run' || b.animState === 'act_beast_rush' ? Math.sin(b.ph || 0) : 0;

    // 4 Powerful Beast Limbs
    drawLimbHelper(ctx, -26, -24, -30 - stride * 15, -2, 10, hide, flash);
    drawLimbHelper(ctx, -20, -24, -18 + stride * 15, -2, 11, blood, flash);
    drawLimbHelper(ctx, 22, -26, 20 - stride * 15, -2, 10, hide, flash);
    drawLimbHelper(ctx, 28, -26, 30 + stride * 15, -2, 11.5, blood, flash);

    // Massive Muscular Blood-Drenched Torso
    ctx.fillStyle = flash ? '#fff' : hide;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, -34, 38, 20, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Glistening Blood Sheen & Rim Light
    if (!flash) {
      ctx.fillStyle = blood;
      ctx.beginPath();
      ctx.ellipse(4, -37, 29, 13, -0.08, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = brightBlood;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -34, 35, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }

    // IMPALED GREATAXE LODGED DEEP INSIDE BACK (visible at all times in Phase 3!)
    ctx.save();
    ctx.translate(-6, -45);
    ctx.rotate(-2.15);
    // Bloodied wound glow where blade enters spine
    if (!flash) {
      ctx.fillStyle = 'rgba(220, 38, 38, 0.75)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 6, 0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    drawBossAxe(ctx, -24, 0, 0, 0.85, flash, true);
    ctx.restore();

    // Cerberus Mane & Jagged Back Ridge
    ctx.fillStyle = flash ? '#fff' : '#450a0a';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    for (let sx = -24; sx <= 22; sx += 11) {
      ctx.beginPath();
      ctx.moveTo(sx - 5, -48); ctx.lineTo(sx - 2, -60); ctx.lineTo(sx + 6, -48);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Single-Headed Cerberus Skull-Beast Head
    ctx.save();
    ctx.translate(32, -42);
    ctx.rotate(b.animState.startsWith('wind_') ? -0.25 : b.animState === 'act_claw_combo' ? -0.15 : 0.08);
    ctx.fillStyle = flash ? '#fff' : bone;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2.4;
    // Upper armored skull snout
    ctx.beginPath();
    ctx.moveTo(-10, -14); ctx.lineTo(24, -7); ctx.lineTo(22, 4); ctx.lineTo(-8, 5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Swept Blood Horns
    ctx.fillStyle = flash ? '#fff' : '#1f161b';
    ctx.beginPath(); ctx.moveTo(-6, -12); ctx.quadraticCurveTo(-20, -28, -10, -32); ctx.quadraticCurveTo(-8, -20, 0, -12); ctx.fill(); ctx.stroke();
    // Roaring Lower Fang Jaw
    const roar = b.animState.startsWith('act_') || b.animState.startsWith('wind_') ? 0.5 : 0.14;
    ctx.save();
    ctx.rotate(roar);
    ctx.fillStyle = flash ? '#fff' : bone;
    ctx.beginPath(); ctx.moveTo(-6, 3); ctx.lineTo(20, 5); ctx.lineTo(15, 12); ctx.lineTo(-7, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Blazing Crimson Eye
    if (!flash) {
      ctx.fillStyle = '#fca5a5';
      ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 12;
      ctx.fillRect(4, -8, 7, 3.5);
      ctx.shadowBlur = 0;
    }
    ctx.restore();

    // Claw slash sweep indicator during claw combo
    if (b.animState === 'act_claw_combo' && !flash) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(28, -32, 34, -0.9, 0.7);
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  // PHASE 1 & PHASE 2: Towering Blasphemous Armored Giant Warden
  ctx.save();
  ctx.translate(b.x + b.w * 0.5, b.y + b.h + (pose.bodyY || 0) * 14);
  ctx.scale(b.f || 1, 1);

  const isP2 = b.phase === 2;
  const isWhirl = b.animState === 'act_whirlwind_spin';
  const isDrink = b.animState === 'drink_potion';
  const stride = b.animState === 'run' ? Math.sin(b.ph || 0) : 0;

  if (b.state === 'phase_transition' || b.state === 'stagger') {
    ctx.translate(0, 14);
  }
  ctx.rotate(isWhirl ? Math.sin(time * 24) * 0.25 : (pose.lean || 0));

  const plate = isP2 ? '#3f1c24' : '#353947';
  const darkPlate = '#1a1b24';
  const gold = '#c89e4c';

  // Flowing Tattered Warden Cloak
  ctx.fillStyle = flash ? '#fff' : (isP2 ? '#7f1d1d' : '#4a141f');
  ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-14, -74);
  ctx.lineTo(-26 - Math.sin(time * 4) * 4, -8);
  ctx.lineTo(-8, -12);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Heavy Armored Legs
  drawLimbHelper(ctx, -8, -34, -stride * 13 - 7, -2, 10, darkPlate, flash);
  drawLimbHelper(ctx, 8, -34, stride * 13 + 7, -2, 10.5, plate, flash);

  // Crimson Executioner Skirt
  ctx.fillStyle = flash ? '#fff' : '#581520';
  ctx.beginPath(); ctx.moveTo(-16, -42); ctx.lineTo(16, -42); ctx.lineTo(19, -18); ctx.lineTo(-19, -18); ctx.closePath(); ctx.fill(); ctx.stroke();

  // Massive Breastplate
  ctx.fillStyle = flash ? '#fff' : plate;
  ctx.beginPath(); ctx.moveTo(-19, -76); ctx.lineTo(19, -76); ctx.lineTo(15, -40); ctx.lineTo(-15, -40); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!flash) {
    ctx.strokeStyle = gold; ctx.lineWidth = 2.4;
    ctx.strokeRect(-15, -43, 30, 5);
    ctx.strokeStyle = isP2 ? '#f87171' : (lum > 0.4 ? '#fde68a' : '#64748b');
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(17, -74); ctx.lineTo(13, -42); ctx.stroke();
  }

  // Second Axe holstered on back in Phase 1 (until drawn in Phase 2!)
  if (!isP2) {
    drawBossAxe(ctx, -8, -58, -2.35, 0.8, flash, false);
  }

  // Spiked Iron Penitence Cage-Helm
  ctx.fillStyle = flash ? '#fff' : darkPlate;
  ctx.strokeStyle = ink; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, -84, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Tall Crown Spires (Blasphemous vibe)
  ctx.fillStyle = flash ? '#fff' : gold;
  for (const sx of [-7, 0, 7]) {
    ctx.beginPath(); ctx.moveTo(sx - 3, -94); ctx.lineTo(sx, -108); ctx.lineTo(sx + 3, -94); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  if (!flash) {
    ctx.fillStyle = isP2 ? '#fca5a5' : '#ef4444';
    ctx.shadowColor = '#ef4444'; ctx.shadowBlur = isP2 ? 10 : 4;
    ctx.fillRect(3, -86, 6.5, 3);
    ctx.shadowBlur = 0;
  }

  // Front/Main Arm + Weapon
  ctx.save();
  ctx.translate(6, -66);
  let mainAng = pose.swordAng;
  if (b.animState === 'axe_recall') mainAng = -0.1;
  else if (isWhirl) mainAng = time * 18;
  else if (isDrink) mainAng = -1.65;
  ctx.rotate(mainAng);
  drawLimbHelper(ctx, 0, 0, 20, 0, 8, darkPlate, flash);

  if (isDrink && !flash) {
    // Glowing Crimson Alchemy Potion Vial!
    ctx.fillStyle = '#ef4444';
    ctx.strokeStyle = gold;
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(23, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (b.hasAxeInHand) {
    drawBossAxe(ctx, 14, 0, 0, 1.0, flash, isP2);
  }
  ctx.restore();

  // Off-hand: Tower Shield in Phase 1 OR 2nd Greataxe in Phase 2!
  if (!isP2) {
    const shX = b.animState === 'act_shield_rush' || b.animState === 'wind_shield_rush' ? 22 : 17;
    ctx.fillStyle = flash ? '#fff' : '#2a2b36';
    ctx.strokeStyle = ink; ctx.lineWidth = 2.6;
    ctx.fillRect(shX - 7, -74, 14, 52);
    ctx.strokeRect(shX - 7, -74, 14, 52);
    if (!flash) {
      ctx.strokeStyle = gold; ctx.lineWidth = 2;
      ctx.strokeRect(shX - 4, -70, 8, 44);
    }
  } else {
    ctx.save();
    ctx.translate(-6, -64);
    ctx.rotate(isWhirl ? time * 18 + Math.PI : -pose.swordAng * 0.75 + 0.4);
    drawLimbHelper(ctx, 0, 0, 18, 0, 7.5, darkPlate, flash);
    drawBossAxe(ctx, 12, 0, 0, 0.95, flash, true);
    ctx.restore();
  }

  ctx.restore();
}


