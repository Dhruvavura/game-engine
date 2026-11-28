// Part 3: Modular 2D/2.5D Lighting, Polygon Occlusion & Story-Interactive Illumination
export class LightingEngine {
  constructor() {
    this.lights = [];
    this.occluders = [];
    this.shafts = [];
    this.ambient = { r: 6, g: 5, b: 12, alpha: 0.62 };
    this.targetAmbient = { ...this.ambient };
    this.staticDirty = true;
    this.staticBuffer = null;
    this.dynBuffer = null;
    this.radCache = new Map();
  }

  clearRoom() {
    this.lights.length = 0;
    this.occluders.length = 0;
    this.shafts.length = 0;
    this.staticDirty = true;
  }

  addLight(cfg) {
    const l = {
      id: cfg.id || `l_${this.lights.length}`,
      x: cfg.x,
      y: cfg.y,
      radius: cfg.radius ?? 280,
      color: cfg.color || '#ff9844',
      intensity: cfg.intensity ?? 1.0,
      baseIntensity: cfg.intensity ?? 1.0,
      flicker: cfg.flicker ?? 0,
      isStatic: cfg.isStatic ?? true,
      castShadow: cfg.castShadow ?? false,
      enabled: cfg.enabled ?? true,
      seed: cfg.seed ?? (cfg.x * 0.13 + cfg.y * 0.07)
    };
    this.lights.push(l);
    if (l.isStatic) this.staticDirty = true;
    return l;
  }

  setLightEnabled(id, enabled) {
    const l = this.lights.find(it => it.id === id);
    if (l && l.enabled !== enabled) {
      l.enabled = enabled;
      if (l.isStatic) this.staticDirty = true;
    }
  }

  addOccluderFromRect(r) {
    this.occluders.push([
      { x: r.x, y: r.y },
      { x: r.x + r.w, y: r.y },
      { x: r.x + r.w, y: r.y + r.h },
      { x: r.x, y: r.y + r.h }
    ]);
    this.staticDirty = true;
  }

  addLightShaft(shaft) {
    this.shafts.push({
      x: shaft.x,
      y: shaft.y ?? 0,
      w: shaft.w ?? 90,
      h: shaft.h ?? 560,
      skew: shaft.skew ?? 120,
      color: shaft.color || 'rgba(135, 165, 235, 0.09)'
    });
  }

  setTargetAmbient(r, g, b, alpha) {
    this.targetAmbient = { r, g, b, alpha };
    this.staticDirty = true;
  }

  update(dt, time) {
    // Smooth darkness transitions
    const k = 1 - Math.pow(0.05, dt);
    if (Math.abs(this.ambient.alpha - this.targetAmbient.alpha) > 0.002) {
      this.ambient.r += (this.targetAmbient.r - this.ambient.r) * k;
      this.ambient.g += (this.targetAmbient.g - this.ambient.g) * k;
      this.ambient.b += (this.targetAmbient.b - this.ambient.b) * k;
      this.ambient.alpha += (this.targetAmbient.alpha - this.ambient.alpha) * k;
      this.staticDirty = true;
    }

    for (const l of this.lights) {
      if (!l.enabled) continue;
      if (l.flicker > 0) {
        l.intensity = l.baseIntensity * (1 + Math.sin(time * 9.5 + l.seed) * l.flicker + Math.sin(time * 17.3 + l.seed) * l.flicker * 0.4);
      } else {
        l.intensity = l.baseIntensity;
      }
    }
  }

  // Lighting as Storytelling / Gameplay: returns [0..1+] illumination at a world point
  computeIlluminationAt(px, py) {
    let total = 0;
    for (const l of this.lights) {
      if (!l.enabled || l.intensity <= 0) continue;
      const d = Math.hypot(px - l.x, py - l.y);
      if (d >= l.radius) continue;
      if (l.castShadow && this.isOccluded(l.x, l.y, px, py)) continue;
      const falloff = 1 - d / l.radius;
      total += falloff * falloff * l.intensity;
    }
    return total;
  }

  isOccluded(x1, y1, x2, y2) {
    for (const poly of this.occluders) {
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        if (segmentsIntersect(x1, y1, x2, y2, a.x, a.y, b.x, b.y)) return true;
      }
    }
    return false;
  }

  // Project shadow quads away from a point light for each occluder edge
  computeShadowQuads(light, maxDist = 520) {
    const quads = [];
    for (const poly of this.occluders) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      for (const p of poly) {
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
      }
      if (light.x + light.radius < minX || light.x - light.radius > maxX || light.y + light.radius < minY || light.y - light.radius > maxY) {
        continue;
      }
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        const da = Math.hypot(a.x - light.x, a.y - light.y) || 1;
        const db = Math.hypot(b.x - light.x, b.y - light.y) || 1;
        if (da > light.radius && db > light.radius) continue;
        const ax = a.x + ((a.x - light.x) / da) * maxDist;
        const ay = a.y + ((a.y - light.y) / da) * maxDist;
        const bx = b.x + ((b.x - light.x) / db) * maxDist;
        const by = b.y + ((b.y - light.y) / db) * maxDist;
        quads.push([a, b, { x: bx, y: by }, { x: ax, y: ay }]);
      }
    }
    return quads;
  }

  getRadialCutoutSprite() {
    if (this.radCache.has('cut') || typeof document === 'undefined') return this.radCache.get('cut');
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,1)');
    gr.addColorStop(0.4, 'rgba(0,0,0,0.75)');
    gr.addColorStop(0.75, 'rgba(0,0,0,0.28)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    this.radCache.set('cut', c);
    return c;
  }

  getGlowSprite(color) {
    if (this.radCache.has(color) || typeof document === 'undefined') return this.radCache.get(color);
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, hexToRgba(color, 0.28));
    gr.addColorStop(0.45, hexToRgba(color, 0.1));
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    this.radCache.set(color, c);
    return c;
  }

  // Render darkness mask + cutouts + polygon shadows + volumetric shafts
  renderLightingPass(targetCtx, width, height, cx, cy, viewScale, quality, camBounds) {
    if (typeof document === 'undefined') return;
    const scaleFactor = quality === 'low' ? 0.25 : quality === 'med' ? 0.4 : 0.5;
    const lw = Math.max(2, Math.floor(width * scaleFactor));
    const lh = Math.max(2, Math.floor(height * scaleFactor));

    if (!this.dynBuffer) {
      this.dynBuffer = document.createElement('canvas');
      this.dynCtx = this.dynBuffer.getContext('2d');
    }
    if (this.dynBuffer.width !== lw || this.dynBuffer.height !== lh) {
      this.dynBuffer.width = lw;
      this.dynBuffer.height = lh;
    }

    const lx = this.dynCtx;
    lx.setTransform(1, 0, 0, 1, 0, 0);
    lx.globalCompositeOperation = 'source-over';
    lx.clearRect(0, 0, lw, lh);
    lx.fillStyle = `rgba(${this.ambient.r | 0},${this.ambient.g | 0},${this.ambient.b | 0},${this.ambient.alpha.toFixed(2)})`;
    lx.fillRect(0, 0, lw, lh);

    const worldToBuf = viewScale * scaleFactor;
    lx.setTransform(worldToBuf, 0, 0, worldToBuf, lw / 2 - cx * worldToBuf, lh / 2 - cy * worldToBuf);

    const cutSpr = this.getRadialCutoutSprite();
    for (const l of this.lights) {
      if (!l.enabled) continue;
      if (l.x + l.radius < camBounds.x || l.x - l.radius > camBounds.x + camBounds.w) continue;

      const r = l.radius * (0.94 + l.intensity * 0.06);
      lx.globalCompositeOperation = 'destination-out';
      if (cutSpr) lx.drawImage(cutSpr, l.x - r, l.y - r, r * 2, r * 2);

      // Polygon shadow occlusion on Medium & High presets
      if (quality !== 'low' && l.castShadow) {
        lx.globalCompositeOperation = 'source-over';
        lx.fillStyle = `rgba(${this.ambient.r | 0},${this.ambient.g | 0},${this.ambient.b | 0},${(this.ambient.alpha * 0.85).toFixed(2)})`;
        const quads = this.computeShadowQuads(l, r);
        for (const q of quads) {
          lx.beginPath();
          lx.moveTo(q[0].x, q[0].y); lx.lineTo(q[1].x, q[1].y);
          lx.lineTo(q[2].x, q[2].y); lx.lineTo(q[3].x, q[3].y);
          lx.closePath(); lx.fill();
        }
      }
    }

    // Composite darkness buffer over scene
    targetCtx.setTransform(1, 0, 0, 1, 0, 0);
    targetCtx.globalCompositeOperation = 'source-over';
    targetCtx.drawImage(this.dynBuffer, 0, 0, width, height);

    // Additive localized color blooms & volumetric-looking light shafts
    targetCtx.setTransform(viewScale, 0, 0, viewScale, width / 2 - cx * viewScale, height / 2 - cy * viewScale);
    targetCtx.globalCompositeOperation = 'lighter';
    for (const l of this.lights) {
      if (!l.enabled) continue;
      if (l.x + l.radius < camBounds.x || l.x - l.radius > camBounds.x + camBounds.w) continue;
      const glow = this.getGlowSprite(l.color);
      const r = l.radius * 0.72 * l.intensity;
      if (glow) targetCtx.drawImage(glow, l.x - r, l.y - r, r * 2, r * 2);
    }

    if (quality !== 'low') {
      for (const sh of this.shafts) {
        if (sh.x + sh.w + sh.skew < camBounds.x || sh.x > camBounds.x + camBounds.w) continue;
        targetCtx.fillStyle = sh.color;
        targetCtx.beginPath();
        targetCtx.moveTo(sh.x, sh.y);
        targetCtx.lineTo(sh.x + sh.w, sh.y);
        targetCtx.lineTo(sh.x + sh.w + sh.skew, sh.y + sh.h);
        targetCtx.lineTo(sh.x + sh.skew, sh.y + sh.h);
        targetCtx.closePath();
        targetCtx.fill();
      }
    }
    targetCtx.globalCompositeOperation = 'source-over';
  }
}

function segmentsIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
  const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(den) < 1e-6) return false;
  const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
  const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
  return t > 0.01 && t < 0.99 && u > 0.01 && u < 0.99;
}

function hexToRgba(hex, a) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return `rgba(${r},${g},${b},${a})`;
}
