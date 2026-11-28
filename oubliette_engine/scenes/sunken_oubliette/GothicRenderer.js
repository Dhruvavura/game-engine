import { AssetManager } from '../../js/engine/AssetManager.js';
import { RENDER_LAYERS, RenderQueue, updateAnimatedProps } from '../../js/engine/SceneLayers.js';
import { LightingEngine } from '../../js/engine/Lighting.js';

// High-Detail Hades + Blasphemous + Mark of the Deep Gothic Canvas2D Renderer
// Fully utilizes AssetManager, SceneLayers (RenderQueue), LightingEngine (shadows, blooms, shafts),
// CameraController, and Animator.

export class GothicRenderer {
  constructor(canvas, animator, assetMgr = new AssetManager()) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.animator = animator;
    this.assets = assetMgr;
    this.queue = new RenderQueue();
    this.lighting = new LightingEngine();
    this.quality = 'high'; // 'high' | 'med' | 'low'
    this.viewH = 500;
    this.room = null;
    this.playerLight = null;
    this.drips = [];
    this.motes = [];
    this.lightningBolts = [];
    this.customActorRenderer = null; // Hooked in Parts 2-4 for Hades/Blasphemous rigs

    this.bakeSunkenOublietteAssets();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  getResolutionScale() {
    const base = devicePixelRatio || 1;
    if (this.quality === 'low') return Math.min(0.85, base);
    if (this.quality === 'med') return Math.min(1.15, base);
    return Math.min(1.75, base);
  }

  setQuality(preset) {
    if (preset === 'low' || preset === 'med' || preset === 'high') {
      this.quality = preset;
      this.resize();
    }
  }

  resize() {
    const dpr = this.getResolutionScale();
    this.canvas.width = Math.max(2, Math.floor(innerWidth * dpr));
    this.canvas.height = Math.max(2, Math.floor(innerHeight * dpr));
  }

  bakeSunkenOublietteAssets() {
    if (typeof document === 'undefined') return;
    const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

    // 1. Far sunken cathedral & flooded vault parallax
    const far = document.createElement('canvas');
    far.width = 720; far.height = 700;
    const fg = far.getContext('2d');
    const bgGrad = fg.createLinearGradient(0, 0, 0, 700);
    bgGrad.addColorStop(0, '#0f1320');
    bgGrad.addColorStop(0.55, '#0b0a14');
    bgGrad.addColorStop(1, '#050408');
    fg.fillStyle = bgGrad;
    fg.fillRect(0, 0, 720, 700);

    for (let x = 0; x < 720; x += 240) {
      // Gothic pointed lancet arches
      fg.fillStyle = '#080810';
      fg.beginPath();
      fg.moveTo(x + 14, 700);
      fg.lineTo(x + 14, 240);
      fg.quadraticCurveTo(x + 120, 95, x + 226, 240);
      fg.lineTo(x + 226, 700);
      fg.fill();

      // Faint stained-glass glow
      const sg = fg.createLinearGradient(0, 145, 0, 420);
      sg.addColorStop(0, 'rgba(94, 175, 195, 0.16)');
      sg.addColorStop(0.6, 'rgba(55, 85, 120, 0.06)');
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      fg.fillStyle = sg;
      fg.beginPath();
      fg.moveTo(x + 92, 420);
      fg.lineTo(x + 92, 240);
      fg.quadraticCurveTo(x + 120, 175, x + 148, 240);
      fg.lineTo(x + 148, 420);
      fg.fill();

      // Tracery ribs
      fg.strokeStyle = 'rgba(130, 160, 195, 0.12)';
      fg.lineWidth = 2;
      fg.beginPath();
      fg.moveTo(x + 120, 185); fg.lineTo(x + 120, 420);
      fg.stroke();
    }
    this.assets.registerCanvas('so_far_cathedral', far, 'sunken_oubliette');

    // 2. Mid-ground mossy prison alcoves, rusted bars & skull niches
    const mid = document.createElement('canvas');
    mid.width = 640; mid.height = 700;
    const mg = mid.getContext('2d');
    const r = rnd(31);
    mg.fillStyle = '#111019';
    mg.fillRect(0, 0, 640, 700);

    for (let y = 0, row = 0; y < 700; y += 28, row++) {
      let x = -(row % 2) * 32;
      while (x < 640) {
        const bw = 54 + (r() * 34 | 0);
        const shade = (r() - 0.5) * 14;
        mg.fillStyle = `rgb(${31 + shade | 0},${32 + shade | 0},${40 + shade | 0})`;
        mg.fillRect(x + 1, y + 1, bw - 2, 26);
        if (r() < 0.14) {
          // Damp sea-moss streak (Mark of the Deep flavor)
          mg.fillStyle = 'rgba(38, 92, 82, 0.24)';
          mg.fillRect(x + 2, y + 2, bw - 4, 8 + (r() * 14 | 0));
        }
        x += bw;
      }
    }

    for (const ax of [86, 396]) {
      mg.fillStyle = '#06050a';
      mg.beginPath();
      mg.moveTo(ax, 620);
      mg.lineTo(ax, 270);
      mg.arc(ax + 76, 270, 76, Math.PI, 0);
      mg.lineTo(ax + 152, 620);
      mg.fill();
      mg.strokeStyle = '#3b3744';
      mg.lineWidth = 7;
      mg.stroke();

      // Iron cell bars
      mg.strokeStyle = '#26232e';
      mg.lineWidth = 4;
      for (let b = ax + 20; b < ax + 144; b += 22) {
        mg.beginPath();
        mg.moveTo(b, 204 + Math.abs(b - ax - 76) * 0.25);
        mg.lineTo(b, 620);
        mg.stroke();
      }
    }
    this.assets.registerCanvas('so_mid_prison', mid, 'sunken_oubliette');

    // 3. Detailed Hanging Cage with skeletal silhouette
    const cage = document.createElement('canvas');
    cage.width = 84; cage.height = 200;
    const cg = cage.getContext('2d');
    cg.strokeStyle = '#3b3542'; cg.lineWidth = 3;
    cg.beginPath(); cg.moveTo(42, 0); cg.lineTo(42, 82); cg.stroke();
    for (let y = 10; y < 80; y += 11) {
      cg.beginPath(); cg.ellipse(42, y, 3.5, 5.5, 0, 0, Math.PI * 2); cg.stroke();
    }
    cg.fillStyle = 'rgba(8, 7, 12, 0.86)';
    cg.fillRect(16, 82, 52, 92);
    // Faint skull inside cage
    cg.fillStyle = '#8b8174';
    cg.beginPath(); cg.arc(42, 134, 8, 0, Math.PI * 2); cg.fill();
    cg.fillStyle = '#18141c';
    cg.fillRect(38, 133, 3, 3); cg.fillRect(43, 133, 3, 3);
    cg.strokeStyle = '#5c5264'; cg.lineWidth = 3;
    cg.strokeRect(16, 82, 52, 92);
    cg.lineWidth = 2;
    for (let x = 28; x <= 56; x += 14) {
      cg.beginPath(); cg.moveTo(x, 82); cg.lineTo(x, 174); cg.stroke();
    }
    this.assets.registerCanvas('so_cage', cage, 'sunken_oubliette');

    // 4. Foreground stone masonry tile pattern
    const tile = document.createElement('canvas');
    tile.width = 256; tile.height = 128;
    const tg = tile.getContext('2d');
    const tr = rnd(77);
    tg.fillStyle = '#0c0b10';
    tg.fillRect(0, 0, 256, 128);
    for (let y = 0, row = 0; y < 128; y += 24, row++) {
      let x = -(row % 2) * 28;
      while (x < 256) {
        const bw = 42 + (tr() * 28 | 0);
        const v = (tr() - 0.5) * 18;
        tg.fillStyle = `rgb(${54 + v | 0},${50 + v | 0},${55 + v | 0})`;
        tg.fillRect(x + 1, y + 1, bw - 2, 22);
        tg.fillStyle = 'rgba(220, 200, 175, 0.1)';
        tg.fillRect(x + 1, y + 1, bw - 2, 2);
        tg.fillStyle = 'rgba(0, 0, 0, 0.45)';
        tg.fillRect(x + 1, y + 19, bw - 2, 4);
        x += bw;
      }
    }
    this.assets.registerCanvas('so_stone_tile', tile, 'sunken_oubliette');
  }

  buildRoom(room) {
    this.room = room;
    this.lighting.clearRoom();
    this.lighting.ambient = { r: 7, g: 8, b: 14, alpha: 0.72 };
    this.lighting.targetAmbient = { ...this.lighting.ambient };

    for (let i = 0; i < room.torches.length; i++) {
      const [tx, ty] = room.torches[i];
      const isBossTorch = tx > 2050;
      this.lighting.addLight({
        id: `torch_${i}`,
        x: tx,
        y: ty - 6,
        radius: isBossTorch ? 360 : 300,
        color: isBossTorch ? '#ff6a33' : '#ff9a44',
        intensity: isBossTorch ? 1.05 : 0.95,
        flicker: 0.09,
        isStatic: true,
        castShadow: i % 2 === 0
      });
    }

    if (room.lights) {
      for (const l of room.lights) this.lighting.addLight(l);
    }

    for (const s of room.solids) {
      if (s.t === 'solid' && s.h >= 60 && s.w >= 20 && s.w < 1200 && s.x >= 0 && s.x < room.width) {
        this.lighting.addOccluderFromRect(s);
      }
    }

    if (room.lightShafts) {
      for (const sh of room.lightShafts) this.lighting.addLightShaft(sh);
    }

    this.playerLight = this.lighting.addLight({
      id: 'player_aura',
      x: 200,
      y: 480,
      radius: 235,
      color: '#93c5fd',
      intensity: 0.72,
      flicker: 0,
      isStatic: false,
      castShadow: false
    });

    // Seed ambient water drips from sewer pipe & ceiling + floating dust motes
    this.drips = [];
    for (let i = 0; i < 18; i++) {
      this.drips.push({
        x: 158 + Math.random() * 82,
        y: 175 + Math.random() * 380,
        vy: 140 + Math.random() * 140
      });
    }
    this.motes = [];
    for (let i = 0; i < 65; i++) {
      this.motes.push({
        x: Math.random() * room.width,
        y: 80 + Math.random() * (room.gy - 100),
        vx: (Math.random() - 0.5) * 14,
        vy: -6 - Math.random() * 12,
        r: 1 + Math.random() * 1.8,
        seed: Math.random() * 10
      });
    }
  }

  spawnLightningBolt(x, topY = 0, bottomY = 560, color = '#ef4444') {
    const pts = [];
    let cx = x;
    const steps = 12;
    for (let i = 0; i <= steps; i++) {
      const y = topY + ((bottomY - topY) * i) / steps;
      pts.push({ x: cx, y });
      cx += (Math.random() - 0.5) * 58;
    }
    this.lightningBolts.push({ pts, life: 0.36, maxLife: 0.36, color });
  }

  updateAmbientFX(dt) {
    if (!this.room) return;
    for (const d of this.drips) {
      d.y += d.vy * dt;
      d.vy += 380 * dt;
      if (d.y >= this.room.gy) {
        d.x = 158 + Math.random() * 82;
        d.y = 178;
        d.vy = 130 + Math.random() * 110;
      }
    }
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < 60) {
        m.y = this.room.gy - 12;
        m.x = Math.random() * this.room.width;
      }
    }
    for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
      this.lightningBolts[i].life -= dt;
      if (this.lightningBolts[i].life <= 0) this.lightningBolts.splice(i, 1);
    }
  }

  render(state, dt) {
    const { P, enemies = [], projectiles = [], particles = [], smears = [], floats = [], time, camera, cutscene } = state;
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const zoom = camera?.zoom || 1.0;
    const scale = (H / this.viewH) * zoom;

    if (this.room?.props) updateAnimatedProps(this.room.props, time);
    if (this.playerLight) {
      this.playerLight.x = P.x + P.w * 0.5;
      this.playerLight.y = P.y + P.h * 0.45;
    }
    this.lighting.update(dt, time);
    this.updateAmbientFX(dt);

    const shake = camera.getShakeOffset();
    const cx = camera.x + shake.x;
    const cy = camera.y + shake.y;
    const vw = W / scale;
    const vh = H / scale;
    const camBounds = { x: cx - vw * 0.5 - 90, y: cy - vh * 0.5 - 90, w: vw + 180, h: vh + 180 };

    // 1. Clear & Parallax Layers
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#040307';
    ctx.fillRect(0, 0, W, H);

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const [assetId, pFactor, yOff] of [['so_far_cathedral', 0.24, -60], ['so_mid_prison', 0.56, -80]]) {
      const entry = this.assets.get(assetId);
      if (!entry) continue;
      const w = entry.width;
      const o = -(((cx * pFactor) % w) + w) % w;
      for (let x = o - w; x < vw + w; x += w) {
        ctx.drawImage(entry.source, x | 0, yOff);
      }
    }

    // 2. World-space RenderQueue
    ctx.setTransform(scale, 0, 0, scale, W * 0.5 - cx * scale, H * 0.5 - cy * scale);
    this.queue.clear();

    if (this.room) {
      this.submitPropsAndStructures(ctx, camBounds, time);
      this.submitSolidsAndPuddles(ctx, camBounds, time);
      this.submitInteractives(ctx, camBounds, time);
    }

    // Actors
    for (const a of [P, ...enemies]) {
      if (a.isPlayer && !a.alive && a.state !== 'cutscene') continue;
      this.queue.submit({
        layer: RENDER_LAYERS.ACTORS,
        z: a.isPlayer ? 12 : a.k === 'b' ? 8 : 4,
        bounds: { x: a.x - 90, y: a.y - 60, w: a.w + 180, h: a.h + 90 },
        draw: () => this.drawActor(ctx, a, time, dt)
      }, camBounds);
    }

    for (const item of this.queue.getSorted()) item.draw();

    // 3. Projectiles, Smears, Particles, Drips, Motes & Lightning
    this.renderFX(ctx, { projectiles, particles, smears, time, camBounds });

    // 4. Contact Shadows & Light-Revealed Secrets
    this.renderContactShadowsAndSecrets(ctx, [P, ...enemies]);

    // 5. Dynamic Lighting, Shadow Occluders & Volumetric Shafts
    this.lighting.renderLightingPass(ctx, W, H, cx, cy, scale, this.quality, camBounds);

    // 6. Floating Damage / Status Callouts & Enemy Mini-Bars
    this.renderOverlayText(ctx, W, H, cx, cy, scale, floats, enemies);

    // 7. Cutscene Screen Flash / Red Lightning Overlay
    if (cutscene && cutscene.flashAlpha > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = cutscene.flashAlpha;
      ctx.fillStyle = cutscene.flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
  }

  submitPropsAndStructures(ctx, camBounds, time) {
    const room = this.room;

    // Ladders
    for (const lad of room.ladders) {
      this.queue.submit({
        layer: RENDER_LAYERS.PROPS_BG,
        z: 5,
        bounds: lad,
        draw: () => {
          ctx.save();
          ctx.strokeStyle = '#6b5e52';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(lad.x + 6, lad.topY); ctx.lineTo(lad.x + 6, lad.bottomY);
          ctx.moveTo(lad.x + lad.w - 6, lad.topY); ctx.lineTo(lad.x + lad.w - 6, lad.bottomY);
          ctx.stroke();
          ctx.strokeStyle = '#927f69';
          ctx.lineWidth = 2.5;
          for (let ry = lad.topY + 12; ry < lad.bottomY; ry += 20) {
            ctx.beginPath();
            ctx.moveTo(lad.x + 6, ry); ctx.lineTo(lad.x + lad.w - 6, ry);
            ctx.stroke();
          }
          ctx.restore();
        }
      }, camBounds);
    }

    // Props: sewer pipe, hanging cages, banners, gears
    for (const p of room.props) {
      this.queue.submit({
        layer: RENDER_LAYERS.PROPS_BG,
        z: 2,
        bounds: { x: p.x - 60, y: p.y - 10, w: 160, h: 240 },
        draw: () => {
          if (p.type === 'sewer_pipe') {
            const g = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
            g.addColorStop(0, '#1e2229'); g.addColorStop(0.5, '#3b424d'); g.addColorStop(1, '#161920');
            ctx.fillStyle = g;
            ctx.fillRect(p.x + 6, p.y, p.w - 12, p.h);
            // Flanged rusted rim
            ctx.fillStyle = '#474f5c';
            ctx.fillRect(p.x - 4, p.y + p.h - 22, p.w + 8, 22);
            ctx.strokeStyle = '#111318';
            ctx.lineWidth = 2;
            ctx.strokeRect(p.x - 4, p.y + p.h - 22, p.w + 8, 22);
            // Slime / moss streaks
            ctx.fillStyle = 'rgba(54, 118, 92, 0.55)';
            ctx.fillRect(p.x + 16, p.y + p.h - 6, 10, 14);
            ctx.fillRect(p.x + p.w - 30, p.y + p.h - 6, 8, 18);
          } else if (p.type === 'hanging_cage') {
            const cage = this.assets.get('so_cage');
            if (!cage) return;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle || 0);
            ctx.drawImage(cage.source, -42, 0);
            ctx.restore();
          } else if (p.type === 'banner') {
            ctx.save();
            ctx.translate(p.x, p.y);
            const wv = p.wave || 0;
            ctx.fillStyle = '#8b7349';
            ctx.fillRect(-18, -4, 36, 5);
            ctx.fillStyle = p.color || '#5c1824';
            ctx.beginPath();
            ctx.moveTo(-14, 0);
            ctx.lineTo(14, 0);
            ctx.quadraticCurveTo(14 + wv * 0.6, 55, 11 + wv, 108);
            ctx.lineTo(wv, 88);
            ctx.lineTo(-11 + wv, 108);
            ctx.quadraticCurveTo(-14 + wv * 0.6, 55, -14, 0);
            ctx.fill();
            ctx.strokeStyle = 'rgba(212, 175, 106, 0.55)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();
          } else if (p.type === 'gear') {
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.angle || 0);
            ctx.strokeStyle = '#6c6257';
            ctx.lineWidth = 4;
            ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.stroke();
            for (let i = 0; i < 8; i++) {
              const a = (i * Math.PI) / 4;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
              ctx.lineTo(Math.cos(a) * (p.radius + 6), Math.sin(a) * (p.radius + 6));
              ctx.stroke();
            }
            ctx.restore();
          }
        }
      }, camBounds);
    }

    // Torches with animated fire tongues
    for (const [tx, ty] of room.torches) {
      this.queue.submit({
        layer: RENDER_LAYERS.PROPS_BG,
        z: 6,
        bounds: { x: tx - 24, y: ty - 34, w: 48, h: 70 },
        draw: () => {
          ctx.fillStyle = '#3b3540';
          ctx.fillRect(tx - 3, ty, 6, 26);
          ctx.fillStyle = '#5c5045';
          ctx.fillRect(tx - 7, ty - 2, 14, 5);
          const fl = Math.sin(time * 13 + tx) * 3;
          ctx.fillStyle = tx > 2050 ? '#ef4444' : '#ff8c2b';
          ctx.beginPath();
          ctx.moveTo(tx - 6, ty - 2);
          ctx.quadraticCurveTo(tx + fl, ty - 24, tx + 6, ty - 2);
          ctx.fill();
          ctx.fillStyle = '#fde68a';
          ctx.beginPath();
          ctx.arc(tx + fl * 0.2, ty - 7, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }, camBounds);
    }
  }

  submitSolidsAndPuddles(ctx, camBounds, time) {
    const room = this.room;
    const tile = this.assets.get('so_stone_tile');

    for (const s of room.solids) {
      if (s.open) continue;
      this.queue.submit({
        layer: RENDER_LAYERS.WORLD,
        z: s.gate ? 5 : 0,
        bounds: s,
        draw: () => {
          if (s.t === 'grate') {
            ctx.fillStyle = '#3f3a4a';
            ctx.fillRect(s.x, s.y, s.w, s.h);
            ctx.fillStyle = '#736a80';
            ctx.fillRect(s.x, s.y, s.w, 3);
            ctx.strokeStyle = '#1b1822';
            ctx.lineWidth = 2;
            for (let gx = s.x + 8; gx < s.x + s.w; gx += 16) {
              ctx.beginPath(); ctx.moveTo(gx, s.y + 3); ctx.lineTo(gx, s.y + s.h); ctx.stroke();
            }
          } else if (s.gate) {
            // Heavy ornate iron portcullis
            ctx.fillStyle = '#1a1721';
            ctx.fillRect(s.x, s.y, s.w, s.h);
            ctx.strokeStyle = '#6f6556';
            ctx.lineWidth = 3;
            ctx.strokeRect(s.x + 2, s.y + 2, s.w - 4, s.h - 4);
            ctx.fillStyle = '#d4af6a';
            ctx.beginPath(); ctx.arc(s.x + s.w * 0.5, s.y + s.h * 0.5, 6, 0, Math.PI * 2); ctx.fill();
          } else {
            if (tile) {
              ctx.save();
              ctx.beginPath();
              ctx.rect(s.x, s.y, s.w, s.h);
              ctx.clip();
              for (let tx = Math.floor(s.x / 256) * 256; tx < s.x + s.w; tx += 256) {
                for (let ty = Math.floor(s.y / 128) * 128; ty < s.y + s.h; ty += 128) {
                  ctx.drawImage(tile.source, tx, ty);
                }
              }
              ctx.restore();
            } else {
              ctx.fillStyle = '#25212b';
              ctx.fillRect(s.x, s.y, s.w, s.h);
            }
            // Top rim highlight for Hades-style crisp ground contrast
            if (s.y === room.gy) {
              ctx.fillStyle = '#7b7168';
              ctx.fillRect(s.x, s.y, s.w, 3);
            }
          }
        }
      }, camBounds);
    }

    // Reflective puddles & dynamic decals (blood pools, discarded shield, embedded axe, ash)
    for (const pud of room.puddles) {
      this.queue.submit({
        layer: RENDER_LAYERS.WORLD,
        z: 8,
        bounds: { x: pud.x, y: pud.y - 4, w: pud.w, h: 14 },
        draw: () => {
          ctx.fillStyle = pud.tint;
          ctx.fillRect(pud.x, pud.y - 2, pud.w, 5);
          ctx.fillStyle = 'rgba(200, 235, 255, 0.22)';
          const rX = pud.x + ((time * 24) % Math.max(20, pud.w - 28));
          ctx.fillRect(rX, pud.y - 1, 18, 1.5);
        }
      }, camBounds);
    }

    for (const dec of room.dynamicDecals) {
      this.queue.submit({
        layer: RENDER_LAYERS.WORLD,
        z: 9,
        bounds: { x: dec.x - 40, y: dec.y - 40, w: 80, h: 50 },
        draw: () => this.drawDynamicDecal(ctx, dec)
      }, camBounds);
    }
  }

  drawDynamicDecal(ctx, dec) {
    if (dec.type === 'blood_pool') {
      ctx.fillStyle = `rgba(128, 12, 22, ${dec.alpha ?? 0.78})`;
      ctx.beginPath();
      ctx.ellipse(dec.x, dec.y, dec.rx || 16, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (dec.type === 'discarded_shield') {
      ctx.save();
      ctx.translate(dec.x, dec.y - 6);
      ctx.rotate(-0.35);
      ctx.fillStyle = '#3c3844';
      ctx.strokeStyle = '#a8884c';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-18, -8, 36, 14);
      ctx.strokeRect(-18, -8, 36, 14);
      ctx.restore();
    } else if (dec.type === 'ash_pile') {
      ctx.fillStyle = 'rgba(135, 130, 140, 0.72)';
      ctx.beginPath();
      ctx.ellipse(dec.x, dec.y - 2, 34, 8, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  submitInteractives(ctx, camBounds, time) {
    for (const it of this.room.interactives) {
      this.queue.submit({
        layer: RENDER_LAYERS.PROPS_BG,
        z: 10,
        bounds: { x: it.x - 40, y: it.y - 50, w: 80, h: 90 },
        draw: () => {
          if (it.type === 'sword_shrine') {
            // Dead prisoner skeleton seated against altar with Needle Sword in skull
            const sx = it.x, sy = this.room.gy;
            ctx.save();
            // Stone plinth
            ctx.fillStyle = '#2e2a36';
            ctx.fillRect(sx - 24, sy - 44, 48, 44);
            ctx.strokeStyle = '#5a5266'; ctx.lineWidth = 2; ctx.strokeRect(sx - 24, sy - 44, 48, 44);
            // Skeleton ribcage & tattered cloak
            ctx.fillStyle = '#331d25';
            ctx.beginPath(); ctx.moveTo(sx - 15, sy); ctx.lineTo(sx - 8, sy - 28); ctx.lineTo(sx + 10, sy - 28); ctx.lineTo(sx + 16, sy); ctx.fill();
            ctx.fillStyle = '#cfc5b4';
            ctx.fillRect(sx - 6, sy - 24, 12, 16);
            ctx.fillStyle = '#252029';
            for (let ry = sy - 21; ry <= sy - 11; ry += 4) ctx.fillRect(sx - 5, ry, 10, 1.5);
            // Skull
            ctx.fillStyle = '#ded4c3';
            ctx.beginPath(); ctx.arc(sx, sy - 33, 9, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#141118';
            ctx.fillRect(sx - 5, sy - 35, 3, 3);
            ctx.fillRect(sx + 2, sy - 35, 3, 3);
            // Needle sword impaled in skull until taken!
            if (it.hasSword) {
              ctx.save();
              ctx.translate(sx + 1, sy - 38);
              ctx.rotate(-0.22);
              const gleam = 0.65 + Math.sin(time * 5) * 0.25;
              ctx.strokeStyle = `rgba(186, 230, 253, ${gleam})`;
              ctx.lineWidth = 4;
              ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -44); ctx.stroke();
              ctx.fillStyle = '#e0f2fe';
              ctx.fillRect(-1.5, -44, 3, 48);
              ctx.fillStyle = '#d4af6a';
              ctx.fillRect(-9, -42, 18, 4);
              ctx.fillRect(-2.5, -52, 5, 10);
              ctx.restore();
            }
            ctx.restore();
          } else if (it.type === 'valve_puzzle') {
            ctx.save();
            ctx.fillStyle = '#2d333d';
            ctx.fillRect(it.x - 16, this.room.gy - 205 - 32, 32, 32);
            ctx.strokeStyle = it.solved ? '#5eead4' : '#d4af6a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(it.x, this.room.gy - 205 - 16, 11, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          } else if (it.type === 'ring_puzzle') {
            ctx.save();
            ctx.fillStyle = '#25212c';
            ctx.fillRect(it.x - 16, this.room.gy - 52, 32, 52);
            ctx.strokeStyle = it.solved ? '#5eead4' : '#d4af6a';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(it.x, this.room.gy - 30, 10, 0, Math.PI * 2); ctx.stroke();
            ctx.restore();
          } else if (it.type === 'lore_tablet') {
            ctx.save();
            ctx.fillStyle = '#332f3a';
            ctx.fillRect(it.x - 11, it.y + 8, 22, 32);
            ctx.strokeStyle = '#7a6c56';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(it.x - 11, it.y + 8, 22, 32);
            ctx.restore();
          }
        }
      }, camBounds);
    }
  }

  drawActor(ctx, a, time, dt) {
    if (this.customActorRenderer) {
      this.customActorRenderer(ctx, a, time, dt);
      return;
    }
    // Clean default inked silhouette for Part 1 testing before Part 2-4 detailed rigs
    const pose = this.animator.solvePose(a, time, dt);
    ctx.save();
    ctx.translate(a.x + a.w * 0.5, a.y + a.h);
    ctx.scale(a.f || 1, 1);
    ctx.rotate(a.state === 'dead' ? -1.45 : pose.lean);
    ctx.fillStyle = a.fl > 0 ? '#ffffff' : (a.isPlayer ? '#7a1927' : '#323745');
    ctx.strokeStyle = '#07060a';
    ctx.lineWidth = 2;
    ctx.fillRect(-a.w * 0.5, -a.h, a.w, a.h);
    ctx.strokeRect(-a.w * 0.5, -a.h, a.w, a.h);
    if (a.hasWeapon) {
      ctx.translate(4, -a.h * 0.56);
      ctx.rotate(pose.swordAng);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(0, -1.8, a.wl || 48, 3.6);
    }
    ctx.restore();
  }

  renderFX(ctx, { projectiles, particles, smears, time, camBounds }) {
    // Sewer drips
    ctx.strokeStyle = 'rgba(135, 215, 235, 0.55)';
    ctx.lineWidth = 1.5;
    for (const d of this.drips) {
      if (d.x < camBounds.x || d.x > camBounds.x + camBounds.w) continue;
      ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x, d.y + 9); ctx.stroke();
    }

    // Floating dust motes / embers
    for (const m of this.motes) {
      if (m.x < camBounds.x || m.x > camBounds.x + camBounds.w) continue;
      const a = 0.25 + Math.sin(time * 2.5 + m.seed) * 0.15;
      ctx.fillStyle = m.x > 2050 ? `rgba(251, 146, 60, ${a})` : `rgba(186, 230, 253, ${a})`;
      ctx.beginPath(); ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2); ctx.fill();
    }

    // Weapon smears
    for (const sm of smears) {
      ctx.save();
      ctx.translate(sm.x, sm.y);
      ctx.scale(sm.f, 1);
      ctx.strokeStyle = sm.color || `rgba(147, 217, 255, ${(sm.l / sm.m) * 0.85})`;
      ctx.lineWidth = sm.width || 7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, sm.rad * 0.86, Math.min(sm.sa0, sm.sa1), Math.max(sm.sa0, sm.sa1));
      ctx.stroke();
      ctx.restore();
    }

    // Projectiles (axe throws, shockwaves, etc.)
    for (const pr of projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      ctx.rotate(pr.rot || 0);
      if (pr.kind === 'boss_axe') {
        ctx.fillStyle = '#9ca3af';
        ctx.strokeStyle = '#111';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, 20, -0.7, 0.7); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#5c412c';
        ctx.fillRect(-3, -24, 6, 48);
      } else {
        ctx.fillStyle = pr.color || '#f97316';
        ctx.beginPath(); ctx.arc(0, 0, pr.r || 6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Particles (blood, sparks, dust, ash, embers)
    for (const p of particles) {
      ctx.globalAlpha = Math.min(1, p.l * 2.2);
      ctx.fillStyle =
        p.k === 'spark' ? '#fde047' :
        p.k === 'blood' ? '#b91c1c' :
        p.k === 'ash' ? '#9ca3af' :
        p.k === 'ember' ? '#fb923c' : '#94a3b8';
      const sz = p.sz || (p.k === 'blood' ? 3.5 : 3);
      ctx.fillRect(p.x - sz * 0.5, p.y - sz * 0.5, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Lightning bolts (Phase 3 boss cutscene)
    for (const b of this.lightningBolts) {
      const a = b.life / b.maxLife;
      ctx.save();
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 5;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.restore();
    }
  }

  renderContactShadowsAndSecrets(ctx, actors) {
    for (const a of actors) {
      if (a.isPlayer && !a.alive && a.state !== 'cutscene') continue;
      if (a.g) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.52)';
        ctx.beginPath();
        ctx.ellipse(a.x + a.w * 0.5, a.y + a.h, a.w * 0.68, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (this.room?.secrets) {
      ctx.textAlign = 'center';
      ctx.font = '700 12px Cinzel, serif';
      for (const sec of this.room.secrets) {
        const lum = this.lighting.computeIlluminationAt(sec.x, sec.y);
        if (lum > 0.14) {
          ctx.fillStyle = `rgba(212, 175, 106, ${Math.min(0.95, lum * 1.4)})`;
          ctx.fillText(sec.text, sec.x, sec.y);
        }
      }
    }
  }

  renderOverlayText(ctx, W, H, cx, cy, scale, floats, enemies) {
    ctx.setTransform(scale, 0, 0, scale, W * 0.5 - cx * scale, H * 0.5 - cy * scale);
    for (const e of enemies) {
      if (e.bt > 0 && e.state !== 'dead' && e.k !== 'b') {
        const bw = 38, ex = e.x + e.w * 0.5 - bw * 0.5, ey = e.y - 16;
        ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(ex - 1, ey - 1, bw + 2, 7);
        ctx.fillStyle = '#b91c1c'; ctx.fillRect(ex, ey, bw * Math.max(0, e.hp / e.mhp), 3);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(ex, ey + 4, bw * Math.max(0, e.poise / e.mp), 1.5);
      }
    }

    ctx.textAlign = 'center';
    ctx.font = '700 13px Cinzel, serif';
    for (const ft of floats) {
      ctx.globalAlpha = Math.min(1, ft.l * 1.4);
      ctx.fillStyle = '#000'; ctx.fillText(ft.txt, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.col; ctx.fillText(ft.txt, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }
}
