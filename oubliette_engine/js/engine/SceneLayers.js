// Part 2: Layer-Based Render Queue, Camera Culling & Animated Scenery Props
export const RENDER_LAYERS = {
  FAR_BG: 0,
  MID_BG: 10,
  PROPS_BG: 20,
  WORLD: 30,
  ACTORS: 40,
  FX: 50,
  FOREGROUND: 60
};

export function isVisibleInCamera(bounds, camBounds) {
  return (
    bounds.x + bounds.w >= camBounds.x &&
    bounds.x <= camBounds.x + camBounds.w &&
    bounds.y + bounds.h >= camBounds.y &&
    bounds.y <= camBounds.y + camBounds.h
  );
}

export class RenderQueue {
  constructor() {
    this.items = [];
    this.culledCount = 0;
  }

  clear() {
    this.items.length = 0;
    this.culledCount = 0;
  }

  submit(item, camBounds = null) {
    if (camBounds && item.bounds && !isVisibleInCamera(item.bounds, camBounds)) {
      this.culledCount++;
      return false;
    }
    this.items.push(item);
    return true;
  }

  getSorted() {
    return this.items.sort((a, b) => {
      const la = a.layer ?? RENDER_LAYERS.WORLD;
      const lb = b.layer ?? RENDER_LAYERS.WORLD;
      if (la !== lb) return la - lb;
      return (a.z ?? 0) - (b.z ?? 0);
    });
  }
}

// Independently animated environmental props (swaying cages, banners, machinery)
export function updateAnimatedProps(props, time) {
  for (const p of props) {
    if (p.type === 'hanging_cage') {
      p.angle = Math.sin(time * (p.speed || 1.1) + (p.seed || 0)) * (p.amp || 0.045);
    } else if (p.type === 'banner') {
      p.wave = Math.sin(time * (p.speed || 2.4) + (p.seed || 0)) * (p.amp || 4);
    } else if (p.type === 'gear') {
      p.angle = (time * (p.speed || 0.6)) % (Math.PI * 2);
    }
  }
}
