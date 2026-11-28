import assert from 'node:assert/strict';
import { LightingEngine } from '../js/engine/Lighting.js';

const le = new LightingEngine();
le.addOccluderFromRect({ x: 200, y: 100, w: 40, h: 200 });
le.addLight({ id: 'torch', x: 100, y: 200, radius: 300, intensity: 1.0, flicker: 0.1, castShadow: true });

// 1. Flicker update
le.update(0.016, 1.2);
assert.ok(le.lights[0].intensity !== 1.0, 'Flickering light should modulate intensity');

// 2. Illumination & Occlusion (Storytelling / Hidden Glyphs)
const unoccluded = le.computeIlluminationAt(150, 200);
const occluded = le.computeIlluminationAt(280, 200); // Behind the 200..240 solid pillar!
assert.ok(unoccluded > 0.5, 'Point in front of pillar should be well lit');
assert.equal(occluded, 0, 'Point behind shadow-casting occluder should receive 0 direct light');

// 3. Shadow Quad Projection
const quads = le.computeShadowQuads(le.lights[0], 300);
assert.ok(quads.length > 0, 'Occluder within light radius should project shadow quads');

// 4. Toggle light & static cache invalidation
le.staticDirty = false;
le.setLightEnabled('torch', false);
assert.equal(le.staticDirty, true, 'Toggling static light should mark static cache dirty');
assert.equal(le.computeIlluminationAt(150, 200), 0, 'Disabled light should yield 0 illumination');

console.log('ALL PART 3 LIGHTING TESTS PASSED');
