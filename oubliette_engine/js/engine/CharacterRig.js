// Part 4: Character Asset & Configuration Pipeline
// Supports Method A ('sprite_atlas'), Method B ('skeletal_2d'), and Method C ('rendered_sequence').
// Enforces consistent proportions, palette, equipment, and reference validation across all scenes.

export const CHARACTER_METHODS = {
  SPRITE_ATLAS: 'sprite_atlas',
  SKELETAL_2D: 'skeletal_2d',
  RENDERED_SEQ: 'rendered_sequence'
};

export function validateCharacterProfile(profile) {
  const missing = [];
  if (!profile || !profile.id) missing.push('profile.id');
  if (!profile?.dimensions?.width || !profile?.dimensions?.height) missing.push('dimensions');
  if (!profile?.palette) missing.push('palette');

  if (profile?.method === CHARACTER_METHODS.SPRITE_ATLAS || profile?.method === CHARACTER_METHODS.RENDERED_SEQ) {
    if (!profile.atlasId) missing.push('atlasId');
    if (!profile.anims || Object.keys(profile.anims).length === 0) missing.push('anims');
    if (profile.singleFlattenedReference && (!profile.anims || Object.keys(profile.anims).length < 2)) {
      missing.push('separated_animation_frames (single flattened reference cannot be treated as a full rig)');
    }
  } else if (profile?.method === CHARACTER_METHODS.SKELETAL_2D) {
    if (!profile.skeleton?.limbUpper || !profile.skeleton?.limbLower) missing.push('skeleton.limbs');
  } else {
    missing.push('valid method (sprite_atlas | skeletal_2d | rendered_sequence)');
  }

  return { valid: missing.length === 0, missingAssets: missing };
}

// Canonical Character Profiles (Preserves design consistency across every scene)
export const CHARACTER_PROFILES = {
  rover: {
    id: 'rover',
    name: 'The Rover',
    method: CHARACTER_METHODS.SKELETAL_2D,
    dimensions: { width: 24, height: 66, scale: 1.02 },
    skeleton: { torsoLen: 26, limbUpper: 17, limbLower: 17, armLen: 13, weaponLen: 52 },
    palette: {
      skin: '#cfa686',
      hair: '#1b181c',
      headband: '#6d6b47',
      feather: '#607a49',
      plate: '#69707d',
      straps: '#5a3927',
      pauldron: '#684532',
      tunic: '#334a32',
      chainmail: '#656c78',
      cloak: '#4f4835',
      boots: '#5e3b29',
      blade: '#cbd3de',
      hilt: '#8b8373'
    },
    equipment: ['gunmetal_breastplate', 'leather_x_straps', 'feathered_circlet', 'tattered_cloak', 'parry_dagger', 'rover_longsword']
  },
  warden: {
    id: 'warden',
    name: 'Hollowed Warden',
    method: CHARACTER_METHODS.SKELETAL_2D,
    dimensions: { width: 28, height: 62, scale: 1.0 },
    skeleton: { torsoLen: 25, limbUpper: 16, limbLower: 16, armLen: 13, weaponLen: 44 },
    palette: {
      plate: '#4d5361',
      cloth: '#2b2e38',
      pants: '#23232b',
      eye: '#ff4a3a',
      blade: '#9ca3af',
      trim: '#7a1f2a'
    },
    equipment: ['iron_helm', 'warden_halberd']
  }
};
