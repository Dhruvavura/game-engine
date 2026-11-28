import assert from 'node:assert/strict';
import { CameraController } from '../js/engine/Camera.js';
import { StorySystem } from '../js/engine/StorySystem.js';
import { LightingEngine } from '../js/engine/Lighting.js';

// 1. CameraController: bounds clamping, zoom, focus, and weight-scaled trauma
const cam = new CameraController({ viewW: 800, viewH: 500 });
cam.setBounds({ minX: 0, maxX: 2000, minY: 0, maxY: 700 });
cam.focusOn(1800, 400, 1.25, 1.5);
for (let i = 0; i < 20; i++) cam.update({ x: 100, y: 400, w: 24, h: 64, f: 1 }, 0.05);
assert.ok(cam.x > 1000, 'Camera should pan toward cinematic focus target');
assert.ok(cam.zoom > 1.05, 'Camera should zoom toward cinematic focus zoom');
cam.update({ x: 100, y: 400, w: 24, h: 64, f: 1 }, 1.0); // focus timer expires -> resets zoom
assert.equal(cam.targetZoom, 1.0, 'Camera should return to 1.0 zoom after focus expires');

// 2. StorySystem: branching dialogue, flags, items, and event-driven lighting sequence
const story = new StorySystem();
story.registerDialogue('marrow', {
  start: {
    speaker: 'Marrow the Caged',
    text: 'Do you hold the rusty cell key?',
    choices: [
      { label: 'Unlock his cage', condition: (f, inv) => inv.includes('rusty_key'), setsFlag: { marrow_spared: true }, givesItem: 'cinder_prayer', next: 'freed' },
      { label: 'Leave him', setsFlag: { marrow_spared: false }, next: 'END' }
    ]
  },
  freed: { speaker: 'Marrow the Caged', text: 'Blessings upon your blade.', choices: [] }
});

// Without key, only 1 choice is visible
let node = story.startDialogue('marrow');
assert.equal(node.choices.length, 1, 'Conditional choice should be hidden without rusty_key');

// With key, both choices appear and choosing 0 sets flag + gives item
story.giveItem('rusty_key');
node = story.startDialogue('marrow');
assert.equal(node.choices.length, 2);
const nextNode = story.choose(0);
assert.equal(story.flags.marrow_spared, true);
assert.ok(story.inventory.includes('cinder_prayer'));
assert.equal(nextNode.speaker, 'Marrow the Caged');

// 3. Cinematic Sequence triggering Lighting + Camera
const lighting = new LightingEngine();
lighting.addLight({ id: 'boss_brazier', x: 900, y: 400, radius: 300, enabled: false });
story.triggerSequence([
  { type: 'lighting_ambient', r: 12, g: 4, b: 8, alpha: 0.78 },
  { type: 'enable_light', lightId: 'boss_brazier', enabled: true },
  { type: 'camera_shake', amount: 8 }
], { lighting, camera: cam });

assert.equal(lighting.lights[0].enabled, true, 'Cinematic sequence should enable boss brazier');
assert.equal(lighting.targetAmbient.alpha, 0.78, 'Cinematic sequence should shift ambient darkness');
assert.ok(cam.trauma > 0, 'Cinematic sequence should add camera trauma');

console.log('ALL PART 9 CINEMATICS, CAMERA & STORY TESTS PASSED');
