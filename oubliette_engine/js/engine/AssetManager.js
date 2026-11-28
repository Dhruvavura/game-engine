// Part 2: Asset & Sprite Atlas Manager
// Handles texture/canvas caching, sprite atlas UV slicing, and scene-scoped unloading.
export class AssetManager {
  constructor() {
    this.assets = new Map(); // id -> { source, width, height, tag, threeTex }
    this.atlases = new Map(); // id -> { assetId, frameW, frameH, cols, rows }
  }

  registerCanvas(id, canvas, tag = 'global') {
    this.assets.set(id, {
      source: canvas,
      width: canvas.width,
      height: canvas.height,
      tag,
      threeTex: null
    });
    return this.assets.get(id);
  }

  loadImage(id, url, tag = 'global') {
    if (this.assets.has(id)) return Promise.resolve(this.assets.get(id));
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const entry = { source: img, width: img.naturalWidth, height: img.naturalHeight, tag, threeTex: null };
        this.assets.set(id, entry);
        resolve(entry);
      };
      img.onerror = () => reject(new Error(`Failed to load asset: ${url}`));
      img.src = url;
    });
  }

  get(id) {
    return this.assets.get(id) || null;
  }

  defineAtlas(id, { assetId, frameW, frameH, cols, rows }) {
    this.atlases.set(id, { assetId, frameW, frameH, cols, rows });
  }

  getAtlasFrame(atlasId, frameIndex) {
    const a = this.atlases.get(atlasId);
    if (!a) return null;
    const idx = Math.max(0, frameIndex | 0);
    const col = idx % a.cols;
    const row = Math.floor(idx / a.cols) % a.rows;
    return {
      assetId: a.assetId,
      sx: col * a.frameW,
      sy: row * a.frameH,
      sw: a.frameW,
      sh: a.frameH,
      u0: col / a.cols,
      v0: 1 - (row + 1) / a.rows,
      u1: (col + 1) / a.cols,
      v1: 1 - row / a.rows
    };
  }

  unloadByTag(tag) {
    for (const [id, entry] of this.assets.entries()) {
      if (entry.tag === tag) {
        if (entry.threeTex && typeof entry.threeTex.dispose === 'function') {
          entry.threeTex.dispose();
        }
        this.assets.delete(id);
      }
    }
  }

  getStats() {
    let bytes = 0;
    for (const entry of this.assets.values()) {
      bytes += (entry.width || 0) * (entry.height || 0) * 4;
    }
    return { count: this.assets.size, atlases: this.atlases.size, estMB: +(bytes / (1024 * 1024)).toFixed(2) };
  }
}

// Reusable procedural gothic texture baker (works offline & in headless tests if document exists)
export function bakeGothicEnvironmentAssets(assetMgr) {
  if (typeof document === 'undefined') return;

  const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  const makeBrick = (w, h, base, seed, dk) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), r = rnd(seed);
    g.fillStyle = '#060509'; g.fillRect(0, 0, w, h);
    for (let y = 0, row = 0; y < h; y += 26, row++) {
      let x = -(row % 2) * 30;
      while (x < w) {
        let bw = 46 + (r() * 34 | 0), x0 = Math.max(0, x);
        if (x + bw > w) bw = w - x;
        const n = (r() - 0.5) * dk;
        g.fillStyle = `rgb(${base[0] + n | 0},${base[1] + n * 0.9 | 0},${base[2] + n * 0.8 | 0})`;
        g.fillRect(x0 + 1, y + 1, x + bw - x0 - 2, 24);
        g.fillStyle = 'rgba(255,235,210,.07)'; g.fillRect(x0 + 1, y + 1, x + bw - x0 - 2, 2);
        g.fillStyle = 'rgba(0,0,0,.30)'; g.fillRect(x0 + 1, y + 21, x + bw - x0 - 2, 4);
        x += bw;
      }
    }
    return c;
  };

  assetMgr.registerCanvas('tex_brick_floor', makeBrick(256, 256, [82, 74, 72], 11, 24), 'gothic_common');

  // Far parallax cathedral lancets
  const far = document.createElement('canvas'); far.width = 640; far.height = 700;
  const fg = far.getContext('2d');
  const grad = fg.createLinearGradient(0, 0, 0, 700);
  grad.addColorStop(0, '#161322'); grad.addColorStop(1, '#09080e');
  fg.fillStyle = grad; fg.fillRect(0, 0, 640, 700);
  for (let x = 0; x < 640; x += 320) {
    fg.fillStyle = '#0b0a12';
    fg.beginPath(); fg.moveTo(x, 700); fg.lineTo(x, 250); fg.arc(x + 160, 250, 160, Math.PI, 0); fg.lineTo(x + 320, 700); fg.fill();
    const wg = fg.createLinearGradient(0, 120, 0, 380);
    wg.addColorStop(0, 'rgba(135,165,225,0.16)'); wg.addColorStop(1, 'rgba(40,50,85,0.03)');
    fg.fillStyle = wg;
    fg.beginPath(); fg.moveTo(x + 132, 380); fg.lineTo(x + 132, 200); fg.arc(x + 160, 200, 28, Math.PI, 0); fg.lineTo(x + 188, 380); fg.fill();
  }
  assetMgr.registerCanvas('bg_cathedral_far', far, 'gothic_common');

  // Mid parallax prison alcoves
  const mid = makeBrick(576, 700, [44, 41, 49], 5, 16);
  const mg = mid.getContext('2d');
  mg.fillStyle = 'rgba(8,10,24,.30)'; mg.fillRect(0, 0, 576, 700);
  for (const ax of [90, 330]) {
    mg.fillStyle = '#060509';
    mg.beginPath(); mg.moveTo(ax, 640); mg.lineTo(ax, 290); mg.arc(ax + 70, 290, 70, Math.PI, 0); mg.lineTo(ax + 140, 640); mg.fill();
    mg.strokeStyle = '#48404d'; mg.lineWidth = 7; mg.stroke();
    mg.strokeStyle = '#25212a'; mg.lineWidth = 4;
    for (let b = ax + 16; b < ax + 140; b += 22) {
      mg.beginPath(); mg.moveTo(b, 230 + Math.abs(b - ax - 70) * 0.3); mg.lineTo(b, 640); mg.stroke();
    }
  }
  assetMgr.registerCanvas('bg_prison_mid', mid, 'gothic_common');

  // Hanging iron cage prop
  const cage = document.createElement('canvas'); cage.width = 72; cage.height = 180;
  const cg = cage.getContext('2d');
  cg.strokeStyle = '#332d3b'; cg.lineWidth = 3;
  cg.beginPath(); cg.moveTo(36, 0); cg.lineTo(36, 75); cg.stroke();
  for (let y = 10; y < 74; y += 11) { cg.beginPath(); cg.ellipse(36, y, 3, 5.5, 0, 0, Math.PI * 2); cg.stroke(); }
  cg.fillStyle = 'rgba(10,8,14,0.75)'; cg.fillRect(14, 75, 44, 78);
  cg.strokeStyle = '#52495a'; cg.lineWidth = 3; cg.strokeRect(14, 75, 44, 78);
  cg.lineWidth = 2;
  for (let x = 25; x <= 47; x += 11) { cg.beginPath(); cg.moveTo(x, 75); cg.lineTo(x, 153); cg.stroke(); }
  assetMgr.registerCanvas('prop_cage', cage, 'gothic_common');
}
