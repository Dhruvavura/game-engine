import { createLadder } from '../../js/engine/Ladders.js';

export const GY = 560;

export function createOublietteRoom() {
  const ossuaryGate = { id: 'ossuary_gate', x: 1910, y: 310, w: 34, h: GY - 310, t: 'solid', gate: true };
  const arenaBarrierLeft = { id: 'arena_seal_left', x: 2040, y: -400, w: 36, h: GY + 400, t: 'solid', open: true };

  const solids = [
    // Main prison floor + ceiling + outer walls
    { x: 0, y: GY, w: 3800, h: 240, t: 'solid' },
    { x: -60, y: -200, w: 60, h: 1000, t: 'solid' },
    { x: 3800, y: -200, w: 60, h: 1000, t: 'solid' },
    { x: 0, y: -220, w: 3800, h: 220, t: 'solid' },

    // Zone 1: Sewer Entry Ceiling Conduit & Prison Cell Platforms
    { x: 40, y: 0, w: 112, h: 185, t: 'solid' },   // Left sewer masonry
    { x: 248, y: 0, w: 122, h: 185, t: 'solid' },  // Right sewer masonry (152..248 = open shaft!)
    { x: 470, y: 448, w: 200, h: 16, t: 'grate' }, // Cellblock catwalk
    { x: 710, y: 355, w: 170, h: 16, t: 'grate' }, // Upper relic perch
    { x: 960, y: 120, w: 46, h: 190, t: 'solid' }, // Hanging buttress pillar (casts dramatic shadows)

    // Zone 2: Flooded Ossuary Platforms & Gate
    { x: 1180, y: 440, w: 180, h: 16, t: 'grate' },
    { x: 1460, y: 365, w: 190, h: 16, t: 'grate' },
    { x: 1880, y: 0, w: 90, h: 310, t: 'solid' },  // Gatehouse archway upper wall
    ossuaryGate,

    // Zone 3: Sanctum Boss Arena Pillars & Gallery
    { x: 2260, y: 430, w: 140, h: 16, t: 'grate' },
    { x: 3260, y: 430, w: 140, h: 16, t: 'grate' }
  ];

  const ladders = [
    createLadder({ id: 'cell_ladder', x: 492, y: 448, w: 36, h: GY - 448 }),
    createLadder({ id: 'ossuary_ladder', x: 1210, y: 440, w: 36, h: GY - 440 })
  ];

  // Atmospheric torches (warm prison amber & boss crimson braziers)
  const torches = [
    [100, 420],
    [430, 395],
    [790, 290],
    [1080, 420],
    [1420, 420],
    [1810, 390],
    [2210, 390],
    [2620, 360],
    [3040, 360],
    [3460, 390]
  ];

  // Extra story / atmospheric lights
  const lights = [
    { id: 'sewer_moon', x: 200, y: 120, radius: 330, color: '#7dd3fc', intensity: 0.95, flicker: 0.02, isStatic: false, castShadow: true },
    { id: 'skull_gleam', x: 356, y: GY - 34, radius: 135, color: '#fde68a', intensity: 0.85, flicker: 0.05, isStatic: false, castShadow: false, enabled: true },
    { id: 'sluice_lamp', x: 795, y: 318, radius: 170, color: '#5eead4', intensity: 0.75, flicker: 0.03, isStatic: true, castShadow: false },
    { id: 'gate_seal_light', x: 1865, y: 485, radius: 190, color: '#d4af6a', intensity: 0.65, flicker: 0.04, isStatic: false, castShadow: false },
    { id: 'boss_altar_glow', x: 3180, y: 465, radius: 310, color: '#dc2626', intensity: 0.9, flicker: 0.06, isStatic: false, castShadow: true }
  ];

  // Volumetric moonlight & stained-glass shafts
  const lightShafts = [
    { x: 156, y: 0, w: 88, h: GY, skew: 46, color: 'rgba(130, 195, 235, 0.13)' },
    { x: 730, y: 0, w: 72, h: GY, skew: 95, color: 'rgba(120, 175, 220, 0.07)' },
    { x: 1410, y: 0, w: 84, h: GY, skew: 105, color: 'rgba(100, 190, 180, 0.075)' },
    { x: 2540, y: 0, w: 120, h: GY, skew: 90, color: 'rgba(185, 55, 70, 0.08)' },
    { x: 3060, y: 0, w: 120, h: GY, skew: 90, color: 'rgba(185, 55, 70, 0.09)' }
  ];

  const props = [
    { type: 'sewer_pipe', x: 152, y: 0, w: 96, h: 185 },
    { type: 'hanging_cage', x: 390, y: 12, seed: 0.3, amp: 0.05 },
    { type: 'hanging_cage', x: 910, y: 12, seed: 1.8, amp: 0.04 },
    { type: 'hanging_cage', x: 1560, y: 12, seed: 2.7, amp: 0.055 },
    { type: 'hanging_cage', x: 2440, y: 12, seed: 0.9, amp: 0.035 },
    { type: 'hanging_cage', x: 3360, y: 12, seed: 2.1, amp: 0.04 },
    { type: 'banner', x: 1110, y: 160, seed: 0.6, color: '#5c1824' },
    { type: 'banner', x: 1750, y: 150, seed: 1.9, color: '#294842' },
    { type: 'banner', x: 2360, y: 120, seed: 0.4, color: '#6b1420' },
    { type: 'banner', x: 3200, y: 120, seed: 2.4, color: '#6b1420' },
    { type: 'gear', x: 795, y: 315, radius: 28, speed: 0.55 },
    { type: 'gear', x: 1860, y: 410, radius: 34, speed: -0.35 }
  ];

  // Flooded Mark-of-the-Deep style water & blood puddles on floor
  const puddles = [
    { x: 120, y: GY, w: 190, tint: 'rgba(65, 130, 145, 0.34)' },
    { x: 1020, y: GY, w: 460, tint: 'rgba(42, 118, 114, 0.38)' },
    { x: 1590, y: GY, w: 230, tint: 'rgba(42, 118, 114, 0.34)' },
    { x: 2740, y: GY, w: 320, tint: 'rgba(115, 18, 28, 0.36)' }
  ];

  // Story-illuminated carved secrets (LightingEngine.computeIlluminationAt reveals them)
  const secrets = [
    { x: 356, y: GY - 88, text: 'VESPERA\'S NEEDLE' },
    { x: 795, y: 272, text: 'SUM VII · DO NOT EXCEED IX' },
    { x: 1845, y: 410, text: 'CIPHER: ASH · MOON · CROWN' }
  ];

  // Interactive world stations (for Part 2 & Part 3)
  const interactives = [
    {
      id: 'skeleton_sword',
      x: 356,
      y: GY - 48,
      radius: 56,
      label: 'Pull Needle Sword from Skull',
      type: 'sword_shrine',
      hasSword: true,
      consumed: false
    },
    {
      id: 'sluice_valves',
      x: 795,
      y: 355 - 40,
      radius: 58,
      label: 'Sunken Sluice Valves (Puzzle)',
      type: 'valve_puzzle',
      solved: false
    },
    {
      id: 'ossuary_seal',
      x: 1865,
      y: GY - 50,
      radius: 62,
      label: 'Ancient Ossuary Ring Seal',
      type: 'ring_puzzle',
      solved: false
    },
    {
      id: 'prisoner_tablet',
      x: 565,
      y: 448 - 40,
      radius: 54,
      label: 'Read Carved Stone Tablet',
      type: 'lore_tablet',
      dialogueId: 'prisoner_lore'
    }
  ];

  return {
    id: 'sunken_oubliette',
    width: 3800,
    gy: GY,
    solids,
    ladders,
    torches,
    lights,
    lightShafts,
    props,
    puddles,
    secrets,
    interactives,
    ossuaryGate,
    arenaBarrierLeft,
    dynamicDecals: [] // Persistent blood splatters, discarded shield, embedded axe, ash piles
  };
}
