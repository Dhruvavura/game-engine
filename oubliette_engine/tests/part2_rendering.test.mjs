import assert from 'node:assert/strict';
import { AssetManager } from '../js/engine/AssetManager.js';
import { RENDER_LAYERS, RenderQueue, isVisibleInCamera, updateAnimatedProps } from '../js/engine/SceneLayers.js';

// 1. AssetManager: caching, sprite atlas UV slicing, and tag-based unloading
const assets = new AssetManager();
assets.registerCanvas('hero_sheet', { width: 256, height: 128 }, 'level_1');
assets.registerCanvas('global_brick', { width: 256, height: 256 }, 'global');
assert.equal(assets.getStats().count, 2);

assets.defineAtlas('hero_atlas', { assetId: 'hero_sheet', frameW: 64, frameH: 64, cols: 4, rows: 2 });
const f5 = assets.getAtlasFrame('hero_atlas', 5);
assert.equal(f5.sx, 64, 'Frame 5 col=1 -> sx=64');
assert.equal(f5.sy, 64, 'Frame 5 row=1 -> sy=64');
assert.equal(f5.sw, 64);

assets.unloadByTag('level_1');
assert.equal(assets.get('hero_sheet'), null, 'Level-tagged asset should unload');
assert.ok(assets.get('global_brick'), 'Global asset should remain cached');

// 2. SceneLayers: camera culling & deterministic depth sorting
const cam = { x: 0, y: 0, w: 800, h: 600 };
assert.equal(isVisibleInCamera({ x: 100, y: 100, w: 50, h: 50 }, cam), true);
assert.equal(isVisibleInCamera({ x: 900, y: 100, w: 50, h: 50 }, cam), false);

const q = new RenderQueue();
q.submit({ id: 'fg', layer: RENDER_LAYERS.FOREGROUND, z: 0, bounds: { x: 50, y: 50, w: 20, h: 20 } }, cam);
q.submit({ id: 'bg', layer: RENDER_LAYERS.FAR_BG, z: 0, bounds: { x: 50, y: 50, w: 20, h: 20 } }, cam);
q.submit({ id: 'offscreen', layer: RENDER_LAYERS.ACTORS, z: 0, bounds: { x: 1200, y: 50, w: 20, h: 20 } }, cam);
q.submit({ id: 'actor_front', layer: RENDER_LAYERS.ACTORS, z: 5, bounds: { x: 50, y: 50, w: 20, h: 20 } }, cam);
q.submit({ id: 'actor_back', layer: RENDER_LAYERS.ACTORS, z: 1, bounds: { x: 50, y: 50, w: 20, h: 20 } }, cam);

assert.equal(q.culledCount, 1, 'Offscreen item should be culled');
const sorted = q.getSorted().map(i => i.id);
assert.deepEqual(sorted, ['bg', 'actor_back', 'actor_front', 'fg'], 'Items must sort by layer then z');

// 3. Animated Props
const props = [{ type: 'hanging_cage', seed: 0, amp: 0.05 }, { type: 'gear', speed: 1.0 }];
updateAnimatedProps(props, Math.PI / 2);
assert.ok(Math.abs(props[0].angle) > 0, 'Hanging cage should sway over time');
assert.ok(Math.abs(props[1].angle - Math.PI / 2) < 1e-5, 'Gear should rotate deterministically');

console.log('ALL PART 2 RENDERING TESTS PASSED');
