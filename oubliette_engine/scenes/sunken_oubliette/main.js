import { InputManager } from '../../js/engine/Input.js';
import { AudioEngine } from '../../js/engine/Audio.js';
import { Animator } from '../../js/engine/Animator.js';
import { PHYSICALITY_PROFILES, applyHorizontalPhysicality } from '../../js/engine/Physicality.js';
import { blockedByWall, segHitsRect, moveActor } from '../../js/engine/Physics.js';
import { findValidLadder, attachToLadder, updateLadderState } from '../../js/engine/Ladders.js';
import { NEEDLE_MOVES, bladeSegment, resolvePlayerHit, tickStatusEffects } from '../../js/engine/Combat.js';
import { PuzzleManager } from '../../js/engine/Puzzles.js';
import { CameraController } from '../../js/engine/Camera.js';
import { StorySystem } from '../../js/engine/StorySystem.js';
import { DevTools } from '../../js/engine/DevTools.js';

import { createOublietteRoom, GY } from './OublietteLevel.js';
import { GothicRenderer } from './GothicRenderer.js';
import { CutsceneManager } from './CutsceneManager.js';
import { drawHadesHero, drawSceneEnemy, updateClothCape } from './CharacterArt.js';
import { PuzzleAndDialogueUI } from './PuzzleUI.js';
import { EncounterDirector, updateSceneEnemyAI } from './SceneEnemies.js';
import {
  BOSS_PHASE_LABELS,
  createBossMalrik,
  applyBossPhaseStats,
  resolveBossPlayerHit,
  updateBossAI,
  updateBossProjectiles
} from './BossMalrik.js';
import { drawBossMalrik } from './CharacterArt.js';
import {
  playBossIntroCutscene,
  playPhase2PotionCutscene,
  playPhase3LightningCutscene,
  playBossAshDeathCutscene
} from './BossCutscenes.js';

const canvas = document.getElementById('scene-canvas');
const input = new InputManager(canvas);
const audio = new AudioEngine();
const animator = new Animator();
const renderer = new GothicRenderer(canvas, animator);
const puzzles = new PuzzleManager();
const camera = new CameraController({ viewW: 900, viewH: 500 });
const story = new StorySystem();
const devTools = new DevTools();
const cutscene = new CutsceneManager({ camera, lighting: renderer.lighting, audio, story });
const encounters = new EncounterDirector();

let room = createOublietteRoom();
renderer.buildRoom(room);

const P = {
  isPlayer: true,
  profileId: 'rover',
  physicality: PHYSICALITY_PROFILES.rover_light,
  x: 188,
  y: GY - 66,
  w: 24,
  h: 66,
  wl: 52,
  vx: 0,
  vy: 0,
  f: 1,
  g: false,
  ph: 0,
  prevPh: 0,
  state: 'free',
  animState: 'idle',
  t: 0,
  hp: 120,
  mhp: 120,
  lag: 120,
  st: 100,
  sd: 0,
  ferv: 0,
  flasks: 4,
  coy: 0,
  lock: 0,
  ifr: 0,
  dcd: 0,
  cr: 0,
  cb: 0,
  airCb: 0,
  rip: 0,
  airDash: 1,
  dropT: 0,
  ladderCooldown: 0,
  ladder: null,
  fl: 0,
  parryHit: 0,
  curAtk: null,
  hits: new Set(),
  tech: '—',
  alive: true,
  hasWeapon: false,
  afterimages: [],
  capeNodes: Array.from({ length: 7 }, () => ({ x: 188, y: GY - 48 }))
};

// Hook Hades-style articulated character & enemy rendering into GothicRenderer
renderer.customActorRenderer = (ctx, a, time, dt) => {
  if (a.isPlayer) {
    drawHadesHero(ctx, a, animator, time, dt, renderer.lighting);
  } else if (a.k === 'b') {
    drawBossMalrik(ctx, a, animator, time, dt, renderer.lighting);
  } else {
    drawSceneEnemy(ctx, a, animator, time, dt, renderer.lighting);
  }
};

const engine = {
  audio,
  animator,
  renderer,
  camera,
  story,
  puzzles,
  cutscene,
  room,
  mode: 'title',
  time: 0,
  hitstop: 0,
  trauma: 0,
  enemies: [],
  projectiles: [],
  particles: [],
  smears: [],
  floats: [],
  emit(ev, payload) { story.emit(ev, payload); },
  onBossPhaseTransition(boss, nextPhase) {
    if (nextPhase === 2) playPhase2PotionCutscene(boss, engine);
    else if (nextPhase === 3) playPhase3LightningCutscene(boss, engine);
  },
  onBossDefeated(boss) {
    playBossAshDeathCutscene(boss, engine);
  },
  spawnBurst(x, y, n, k, dx = 0) {
    const mult = renderer.quality === 'low' ? 0.5 : renderer.quality === 'med' ? 0.8 : 1;
    const cnt = Math.max(1, Math.round(n * mult));
    for (let i = 0; i < cnt; i++) {
      if (this.particles.length >= 260) break;
      const a = Math.random() * Math.PI * 2;
      const v = k === 'spark' ? 140 + Math.random() * 260 : k === 'blood' ? 70 + Math.random() * 210 : 40 + Math.random() * 110;
      this.particles.push({ x, y, vx: Math.cos(a) * v + dx * 70, vy: Math.sin(a) * v - 45, l: 0.35 + Math.random() * 0.4, k });
    }
  },
  spawnFloat(x, y, txt, col) {
    this.floats.push({ x, y, txt, col, l: 0.9 });
  }
};

const puzzleUI = new PuzzleAndDialogueUI({
  puzzles,
  story,
  audio,
  cutscene,
  room,
  player: P,
  onSluiceSolved: () => {
    P.flasks++;
    engine.spawnFloat(P.x + 12, P.y - 20, '+1 CRIMSON VIAL', '#f87171');
  },
  onOssuaryGateOpened: () => {
    cutscene.showBanner({
      kicker: 'PATH UNSEALED',
      title: 'THE OSSUARY GATE',
      sub: 'Beyond lies the Sanctum of the Blood-Sworn Warden',
      duration: 2.5
    });
  }
});

story.on('lore_fervor_gain', ({ amount }) => {
  P.ferv = Math.min(100, P.ferv + amount);
  engine.spawnFloat(P.x + 12, P.y - 16, `+${amount} FERVOR`, '#7dd3fc');
});

function updateWeaponHUD() {
  const nameEl = document.getElementById('ui-weapon-name');
  const tagEl = document.getElementById('ui-weapon-tag');
  if (P.hasWeapon) {
    nameEl.textContent = "Vespera's Needle";
    tagEl.textContent = 'PENITENT';
  } else {
    nameEl.textContent = 'Bare Hands';
    tagEl.textContent = 'UNARMED';
  }
}

function claimNeedleFromSkull() {
  const shrine = room.interactives.find(i => i.id === 'skeleton_sword');
  if (shrine) {
    shrine.hasSword = false;
    shrine.consumed = true;
  }
  P.hasWeapon = true;
  story.giveItem('vesperas_needle');
  story.setFlag('claimed_needle', true);
  renderer.lighting.setLightEnabled('skull_gleam', false);
  updateWeaponHUD();
}

function playOpeningDescentCutscene() {
  P.state = 'cutscene';
  P.animState = 'plummet';
  P.x = 188;
  P.y = 40;
  P.vx = 0;
  P.vy = 180;
  P.f = 1;
  P.hasWeapon = false;
  updateWeaponHUD();
  for (const n of P.capeNodes) { n.x = P.x; n.y = P.y + 18; }
  camera.x = 200;
  camera.y = 140;

  cutscene.play([
    {
      type: 'subtitle',
      speaker: 'CHRONICLE OF ASH',
      text: 'Cast down through the drowned sewer conduits into the forgotten Oubliette...',
      onStart: () => camera.focusOn(200, 220, 1.25, 2.2),
      wait: 0.45
    },
    {
      // Fall from sewer pipe down onto prison floor
      onTick: (_elapsed, dt) => {
        P.animState = 'plummet';
        P.vy = Math.min(760, P.vy + 1450 * dt);
        P.y += P.vy * dt;
        if (P.y >= GY - P.h) {
          P.y = GY - P.h;
          P.vy = 0;
          P.g = true;
        }
      },
      until: () => P.y >= GY - P.h
    },
    {
      type: 'shake',
      amount: 11,
      weight: 1.4,
      onStart: () => {
        P.animState = 'impact_kneel';
        audio.play('land');
        engine.spawnBurst(P.x + 12, GY, 16, 'dust', 0);
        camera.focusOn(260, GY - 70, 1.3, 3.8);
      },
      wait: 0.85
    },
    {
      type: 'subtitle',
      speaker: 'THE PENITENT',
      text: 'A fallen prisoner... and a needle blade still driven through his skull.',
      onStart: () => { P.animState = 'idle'; },
      wait: 0.9
    },
    {
      // Walk over to skeleton shrine at x: 356
      onTick: (_elapsed, dt) => {
        P.animState = 'run';
        P.f = 1;
        P.vx = 135;
        P.x = Math.min(316, P.x + P.vx * dt);
        P.ph += Math.abs(P.vx) * dt * 0.052;
      },
      until: () => P.x >= 316
    },
    {
      type: 'subtitle',
      speaker: 'THE PENITENT',
      text: 'Forgive this theft, brother. In ash, your steel shall serve once more.',
      onStart: () => {
        P.vx = 0;
        P.animState = 'sword_pull';
        camera.focusOn(342, GY - 68, 1.45, 2.2);
      },
      wait: 0.95
    },
    {
      type: 'flash',
      color: '#bae6fd',
      alpha: 0.72,
      onStart: () => {
        claimNeedleFromSkull();
        P.animState = 'up_slash';
        P.t = 0.08;
        audio.play('clang');
        camera.addTrauma(8, 1.1);
        engine.spawnBurst(356, GY - 42, 22, 'spark', 0);
        cutscene.showBanner({
          kicker: 'RELIC CLAIMED FROM BONE',
          title: "VESPERA'S NEEDLE",
          sub: 'J/LMB Strike · K/RMB Parry · Shift Dash · E Interact',
          duration: 3.0
        });
      },
      wait: 0.95
    },
    {
      type: 'camera_clear',
      onStart: () => {
        P.state = 'free';
        P.animState = 'idle';
        P.tech = 'NEEDLE CLAIMED';
      }
    }
  ]);
}

function resetScene(startPlay = true, runIntro = true) {
  room = createOublietteRoom();
  renderer.buildRoom(room);
  puzzleUI.setRoom(room);
  puzzleUI.closeModal();
  camera.setBounds({ minX: 0, maxX: room.width, minY: 0, maxY: GY + 160 });
  Object.assign(P, {
    x: 188, y: GY - 66, vx: 0, vy: 0, f: 1, g: true,
    state: 'free', animState: 'idle', t: 0, hp: 120, lag: 120, st: 100,
    ferv: 0, flasks: 4, hasWeapon: false, alive: true, tech: '—',
    coy: 0, lock: 0, ifr: 0.5, dcd: 0, cr: 0, cb: 0, airCb: 0, rip: 0, airDash: 1
  });
  P.hits.clear();
  P.afterimages.length = 0;
  for (const n of P.capeNodes) { n.x = P.x; n.y = P.y + 18; }
  updateWeaponHUD();

  camera.x = P.x;
  camera.y = P.y - 40;
  engine.room = room;
  engine.enemies.length = 0;
  engine.projectiles.length = 0;
  engine.particles.length = 0;
  engine.smears.length = 0;
  engine.floats.length = 0;
  encounters.reset();
  engine.hitstop = 0;
  engine.trauma = 0;
  engine.bossSpawned = false;
  engine.boss = null;
  document.getElementById('boss-hud').classList.add('hidden');
  engine.mode = startPlay ? 'play' : 'title';
  document.getElementById('ov-title').textContent = 'The Sunken Oubliette';
  document.getElementById('ov-sub').textContent = 'Click or Press Any Key to Begin the Descent — A/D Move · Space Jump · W/S Ladders · E Interact · J/LMB Strike · K/RMB Parry · Shift Dash · R Vial · F3 Debug';
  document.getElementById('overlay').classList.toggle('hidden', startPlay);
  input.clear();

  if (startPlay && runIntro) {
    playOpeningDescentCutscene();
  }
}

resetScene(false, false);

input.onAnyStart = () => {
  audio.init();
  if (engine.mode === 'title') {
    engine.mode = 'play';
    document.getElementById('overlay').classList.add('hidden');
    input.clear();
    playOpeningDescentCutscene();
    return true;
  }
  return false;
};

input.onToggleTele = () => {
  document.getElementById('tele').classList.toggle('hidden');
  document.getElementById('b-tele').classList.toggle('active');
};

document.getElementById('b-qual').addEventListener('click', e => {
  const next = renderer.quality === 'high' ? 'med' : renderer.quality === 'med' ? 'low' : 'high';
  renderer.setQuality(next);
  e.currentTarget.textContent = `Quality: ${next[0].toUpperCase() + next.slice(1)}`;
});
document.getElementById('b-debug').addEventListener('click', e => {
  e.currentTarget.classList.toggle('active', devTools.toggle());
});
document.getElementById('b-tele').addEventListener('click', input.onToggleTele);
document.getElementById('b-reset').addEventListener('click', () => { audio.init(); resetScene(true, true); });
document.getElementById('b-mute').addEventListener('click', e => {
  audio.init();
  e.currentTarget.textContent = audio.toggleMute() ? '🔇 Muted' : '🔊 Sound';
});
addEventListener('keydown', e => {
  if (e.code === 'F3') { e.preventDefault(); document.getElementById('b-debug').classList.toggle('active', devTools.toggle()); }
  if (e.code === 'KeyR' && engine.mode === 'dead') { audio.init(); resetScene(true, true); }
});

function getNearbyInteractive() {
  const px = P.x + P.w * 0.5;
  const py = P.y + P.h * 0.5;
  for (const it of room.interactives) {
    if (it.consumed || it.solved) continue;
    if (Math.hypot(px - it.x, py - it.y) <= it.radius) return it;
  }
  return null;
}

function handleInteract(it) {
  if (!it) return;
  if (it.type === 'sword_shrine' && it.hasSword) {
    claimNeedleFromSkull();
    audio.play('clang');
    engine.spawnBurst(it.x, GY - 40, 18, 'spark', 0);
  } else if (it.type === 'valve_puzzle') {
    puzzleUI.openValvePuzzle();
  } else if (it.type === 'ring_puzzle') {
    puzzleUI.openRingPuzzle();
  } else if (it.type === 'lore_tablet') {
    puzzleUI.openDialogue(it.dialogueId);
  }
}

function startPlayerAttack() {
  if (!P.hasWeapon) return;
  const dir = input.dirX();
  let atk;
  if (!P.g && input.keys.down) atk = NEEDLE_MOVES.pogo;
  else if (!P.g) {
    P.airCb = P.cr > 0 ? (P.airCb + 1) % NEEDLE_MOVES.airCombos.length : 0;
    atk = NEEDLE_MOVES.airCombos[P.airCb];
    P.vy = Math.min(P.vy, 40);
  } else if (P.state === 'dash') atk = NEEDLE_MOVES.dashAtk;
  else if (input.keys.up) atk = NEEDLE_MOVES.upSlash;
  else {
    P.cb = P.cr > 0 ? (P.cb + 1) % NEEDLE_MOVES.combos.length : 0;
    atk = NEEDLE_MOVES.combos[P.cb];
  }

  if (P.st < atk.stam) return;
  P.curAtk = atk; P.state = 'attack'; P.animState = atk.id;
  P.t = 0; P.hits.clear(); P.st -= atk.stam; P.sd = 0.6; P.cr = 0; P.smearDone = false;
  P.tech = P.rip > 0 ? `RIPOSTE ${atk.name}` : atk.name;
  if (dir) P.f = dir;
  audio.play(P.g ? 'swing' : 'airSwing');
}

function updatePlayer(dt) {
  if (!P.alive) return;
  P.t += dt;
  for (const k of ['ifr', 'coy', 'lock', 'dcd', 'cr', 'rip', 'fl', 'dropT', 'parryHit', 'ladderCooldown']) P[k] = Math.max(0, P[k] - dt);
  if (P.sd > 0) P.sd -= dt; else P.st = Math.min(100, P.st + 42 * dt);
  P.lag = P.lag > P.hp ? Math.max(P.hp, P.lag - 34 * dt) : P.hp;

  for (let i = P.afterimages.length - 1; i >= 0; i--) {
    P.afterimages[i].l -= dt;
    if (P.afterimages[i].l <= 0) P.afterimages.splice(i, 1);
  }

  const d = input.dirX();
  const dirY = (input.keys.down ? 1 : 0) - (input.keys.up ? 1 : 0);
  if (P.g) { P.coy = 0.11; P.airDash = 1; }
  const grav = (m = 1) => { P.vy = Math.min(780, P.vy + 1750 * m * dt); };

  if (P.state === 'ladder') {
    updateLadderState(P, dirY, input.consume('jump'), dt);
    return;
  }

  if (P.state === 'free') {
    if (input.consume('interact')) {
      const target = getNearbyInteractive();
      if (target) { handleInteract(target); return; }
    }

    if (dirY !== 0) {
      const ladMatch = findValidLadder(P, room.ladders, dirY);
      if (ladMatch) { attachToLadder(P, ladMatch); return; }
    }

    if (P.lock <= 0) applyHorizontalPhysicality(P, d, dt);
    if (P.g && input.keys.down && input.consume('jump')) { P.dropT = 0.22; P.g = false; }

    if (input.buf.jump > 0 && P.coy > 0) {
      P.vy = -P.physicality.jumpForce; P.coy = 0; input.consume('jump'); P.g = false;
      engine.spawnBurst(P.x + 12, P.y + 66, 5, 'dust');
    }

    grav(P.vy < 0 && !input.keys.up ? 2.5 : P.vy > 0 ? 1.18 : 1);
    P.prevPh = P.ph; P.ph += Math.abs(P.vx) * dt * 0.052;
    if (P.g && Math.abs(P.vx) > 60 && Math.floor(P.prevPh / Math.PI) !== Math.floor(P.ph / Math.PI)) {
      audio.playSurfaceStep(P.x > 1000 && P.x < 1850 ? 'water' : 'stone', P.physicality.footstepIntensity);
    }

    if (input.buf.dash > 0 && P.dcd <= 0 && P.st >= 18 && (P.g || P.airDash)) {
      input.consume('dash'); P.state = 'dash'; P.animState = 'dash'; P.t = 0; P.st -= 18; P.sd = 0.6;
      P.ifr = Math.max(P.ifr, 0.25); P.dcd = 0.38; if (!P.g) P.airDash = 0; if (d) P.f = d;
      P.tech = P.g ? 'SHADOW DODGE' : 'AIR DASH'; audio.play('dash');
    } else if (P.hasWeapon && input.buf.parry > 0 && P.st >= 10 && P.g) {
      input.consume('parry'); P.state = 'parry'; P.animState = 'parry_guard'; P.t = 0; P.st -= 10; P.sd = 0.5;
      P.vx *= 0.25; P.tech = 'PARRY / GUARD';
    } else if (input.consume('fervor') && P.ferv >= 35) {
      P.ferv -= 35; P.hp = Math.min(P.mhp, P.hp + 25); P.st = Math.min(100, P.st + 30);
      P.tech = 'FERVOR SURGE'; audio.play('fervor');
      engine.spawnBurst(P.x + 12, P.y + 32, 14, 'spark', 0);
      engine.spawnFloat(P.x + 12, P.y - 14, 'FERVOR +25 HP', '#7dd3fc');
    } else if (input.consume('heal') && P.flasks > 0 && P.hp < P.mhp && P.g) {
      P.flasks--; P.hp = Math.min(P.mhp, P.hp + 55); P.state = 'heal'; P.animState = 'vial_drink'; P.t = 0; P.vx = 0;
      P.tech = 'CRIMSON VIAL (+55)'; audio.play('heal');
    } else if (P.hasWeapon && input.consume('attack')) {
      startPlayerAttack();
    } else {
      P.animState = !P.g ? (P.vy < -60 ? 'jump_rise' : P.vy < 60 ? 'jump_apex' : 'fall') : (Math.abs(P.vx) > 25 ? 'run' : 'idle');
    }
  } else if (P.state === 'attack') {
    const A = P.curAtk, [d0, d1, d2] = A.d;
    if (P.t > d0 && P.t < d0 + d1 + 0.04 && P.g) P.vx = P.f * A.lu * (1 - (P.t - d0) / (d1 + 0.08));
    else P.vx *= Math.pow(0.002, dt);
    grav(P.g ? 1 : 0.45);

    if (P.t >= d0 && P.t <= d0 + d1) {
      if (!P.smearDone) {
        P.smearDone = true;
        engine.smears.push({ x: P.x + 12, y: P.y + 24, f: P.f, sa0: A.sa0, sa1: A.sa1, rad: A.reach, l: 0.16, m: 0.16 });
      }
      const sg = bladeSegment(P, animator.solvePose(P, engine.time, dt));
      for (const e of engine.enemies) {
        if (e.state !== 'dead' && !P.hits.has(e)) {
          const h = segHitsRect(sg, { x: e.x - 4, y: e.y, w: e.w + 8, h: e.h });
          if (h && !blockedByWall(room.solids, P.x + 12, P.y + 32, e.x + e.w / 2, e.y + e.h / 2)) {
            P.hits.add(e);
            if (e.k === 'b') resolveBossPlayerHit(P, e, A, h, engine);
            else resolvePlayerHit(P, e, A, h, engine);
            if (A.id === 'air_pogo') { P.vy = -480; P.airDash = 1; P.tech = 'POGO BOUNCE (DASH RESET)'; }
          }
        }
      }
    }

    if (P.t > d0 + d1 + d2 * 0.25) {
      if (input.consume('attack')) { P.cr = 0.5; startPlayerAttack(); }
      else if (input.consume('dash') && P.dcd <= 0 && P.st >= 18 && (P.g || P.airDash)) {
        P.state = 'dash'; P.animState = 'dash'; P.t = 0; P.st -= 18; P.dcd = 0.38; if (!P.g) P.airDash = 0; audio.play('dash');
      }
    }
    if (P.t >= d0 + d1 + d2) { P.state = 'free'; P.cr = 0.42; P.curAtk = null; }
  } else if (P.state === 'parry') {
    P.vx *= Math.pow(0.001, dt); grav();
    P.animState = P.parryHit > 0 ? 'parry_clash' : 'parry_guard';
    if (P.t >= 0.22 && !input.keys.parry) P.state = 'free';
    else if (P.t >= 1.2) P.state = 'free';
  } else if (P.state === 'dash') {
    const u = Math.min(1, P.t / 0.2);
    P.vx = P.f * 620 * Math.pow(Math.max(0, 1 - u), 1.5) + P.f * 60;
    if (Math.floor(P.t * 45) !== Math.floor((P.t - dt) * 45)) {
      P.afterimages.push({ x: P.x, y: P.y, f: P.f, l: 0.22 });
    }
    if (P.g) grav(); else P.vy = 0;
    if (P.g && input.consume('jump')) {
      P.state = 'free'; P.vy = -560; P.vx = P.f * 390; P.tech = 'DASH-JUMP';
    } else if (P.hasWeapon && input.consume('attack') && P.t > 0.04) startPlayerAttack();
    else if (P.t >= 0.2) { P.state = 'free'; P.vx = P.f * 130; }
  } else if (P.state === 'heal') {
    P.vx *= 0.8; grav();
    if (P.t >= 0.45) P.state = 'free';
  } else if (P.state === 'hurt') {
    P.vx *= Math.pow(0.01, dt); grav();
    if (P.t >= 0.28) P.state = 'free';
  }

  moveActor(P, room.solids, dt, () => {
    audio.play('land');
    engine.spawnBurst(P.x + 12, P.y + 66, 6, 'dust');
  });
}

let last = 0, acc = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts; acc += dt;
  const stepStart = performance.now();

  while (acc >= 1 / 120) {
    const fdt = (1 / 120) * cutscene.timeScale;
    engine.time += fdt;
    input.tick(1 / 120);
    cutscene.update(1 / 120);

    if (engine.hitstop > 0) engine.hitstop -= 1 / 120;
    else if (engine.mode === 'play') {
      engine.trauma *= Math.pow(0.002, fdt);
      if (engine.trauma > camera.trauma) camera.trauma = engine.trauma;
      if (!cutscene.active && !puzzleUI.isBlockingGameplay()) {
        updatePlayer(fdt);
        encounters.update(P, engine, room);

        // Trigger Boss Encounter upon crossing into Sanctum Arena
        if (!engine.bossSpawned && P.x >= 2140) {
          engine.bossSpawned = true;
          const boss = createBossMalrik(3080, GY);
          engine.boss = boss;
          engine.enemies.push(boss);
          playBossIntroCutscene(boss, P, engine);
        }
      }
      // Keep enemies/boss animating smoothly during cutscenes too (e.g. potion, lightning, ash dissolve)
      for (const e of engine.enemies) {
        tickStatusEffects(e, fdt, engine);
        if (e.k === 'b') updateBossAI(e, P, room.solids, fdt, engine);
        else if (!cutscene.active) updateSceneEnemyAI(e, P, room.solids, fdt, engine);
      }
      if (!cutscene.active) updateBossProjectiles(engine.projectiles, P, room.solids, fdt, engine);
      updateClothCape(P, fdt, engine.time);
      camera.update(P, 1 / 120);

      if (!P.alive && engine.mode === 'play') {
        engine.mode = 'dead';
        document.getElementById('ov-title').textContent = 'Ashes';
        document.getElementById('ov-sub').textContent = 'Press R or Click Restart Scene to Rise Again';
        document.getElementById('overlay').classList.remove('hidden');
      }

      for (let i = engine.particles.length - 1; i >= 0; i--) {
        const p = engine.particles[i];
        p.l -= fdt; p.x += p.vx * fdt; p.y += p.vy * fdt;
        if (p.k === 'blood' || p.k === 'spark') p.vy += 900 * fdt;
        else if (p.k === 'ash' || p.k === 'ember') {
          p.vx += Math.sin(engine.time * 4.5 + p.y * 0.04) * 42 * fdt;
          p.vy -= 52 * fdt;
        }
        if (p.l <= 0) engine.particles.splice(i, 1);
      }
      for (let i = engine.smears.length - 1; i >= 0; i--) {
        engine.smears[i].l -= fdt; if (engine.smears[i].l <= 0) engine.smears.splice(i, 1);
      }
      for (let i = engine.floats.length - 1; i >= 0; i--) {
        engine.floats[i].y -= 42 * fdt; engine.floats[i].l -= fdt;
        if (engine.floats[i].l <= 0) engine.floats.splice(i, 1);
      }
    }
    acc -= 1 / 120;
  }

  devTools.profiler.recordFrame(dt, performance.now() - stepStart);
  renderer.render({
    P,
    enemies: engine.enemies,
    projectiles: engine.projectiles,
    particles: engine.particles,
    smears: engine.smears,
    floats: engine.floats,
    time: engine.time,
    camera,
    cutscene
  }, dt);

  if (devTools.enabled) {
    const scale = (canvas.height / renderer.viewH) * camera.zoom;
    const shake = camera.getShakeOffset();
    renderer.ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - (camera.x + shake.x) * scale, canvas.height / 2 - (camera.y + shake.y) * scale);
    const activeBlades = P.state === 'attack' ? [bladeSegment(P, animator.solvePose(P, engine.time, dt))] : [];
    devTools.drawDebugOverlay(renderer.ctx, {
      solids: room.solids,
      actors: [P, ...engine.enemies],
      ladders: room.ladders,
      lights: renderer.lighting.lights,
      bladeSegments: activeBlades
    });
  }

  // HUD Updates
  document.getElementById('ui-hp').style.width = `${Math.max(0, (P.hp / P.mhp) * 100)}%`;
  document.getElementById('ui-hp-lag').style.width = `${Math.max(0, (P.lag / P.mhp) * 100)}%`;
  document.getElementById('ui-stam').style.width = `${Math.max(0, P.st)}%`;
  document.getElementById('ui-ferv').style.width = `${Math.max(0, P.ferv)}%`;
  document.getElementById('ui-flask').textContent = P.flasks;
  document.getElementById('ui-dash-dot').classList.toggle('cd', !(P.dcd <= 0 && (P.g || P.airDash)));

  const nearInt = !cutscene.active && !puzzleUI.isBlockingGameplay() && engine.mode === 'play' ? getNearbyInteractive() : null;
  const promptEl = document.getElementById('interact-prompt');
  if (nearInt) {
    document.getElementById('interact-text').textContent = nearInt.label;
    promptEl.classList.remove('hidden');
  } else {
    promptEl.classList.add('hidden');
  }

  // Boss HUD Bar & 3 Phase Pips
  const boss = engine.boss;
  const bh = document.getElementById('boss-hud');
  if (boss && boss.state !== 'dead' && engine.mode === 'play') {
    bh.classList.remove('hidden');
    document.getElementById('boss-name').textContent = boss.name;
    document.getElementById('boss-phase-tag').textContent = BOSS_PHASE_LABELS[boss.phase] || '';
    document.getElementById('boss-hp').style.width = `${Math.max(0, (boss.hp / boss.mhp) * 100)}%`;
    document.getElementById('boss-lag').style.width = `${Math.max(0, boss.lag * 100)}%`;
    document.getElementById('pip-1').classList.toggle('active', boss.phase <= 3);
    document.getElementById('pip-2').classList.toggle('active', boss.phase <= 2);
    document.getElementById('pip-3').classList.toggle('active', boss.phase <= 1);
  } else {
    bh.classList.add('hidden');
  }

  if (!document.getElementById('tele').classList.contains('hidden')) {
    const mem = devTools.profiler.getMemoryMB();
    document.getElementById('t-fps').textContent = `${devTools.profiler.fps} FPS (CANVAS2D)`;
    document.getElementById('t-st').textContent = P.animState;
    document.getElementById('t-mode').textContent = cutscene.active ? 'CUTSCENE' : P.x < 950 ? 'SEWER CELLBLOCK' : P.x < 1940 ? 'FLOODED OSSUARY' : 'BOSS SANCTUM';
    document.getElementById('t-tech').textContent = P.tech;
    document.getElementById('t-tr').textContent = `${devTools.profiler.stepMs.toFixed(2)}ms | ${mem ? mem + 'MB' : 'N/A'}`;
    const ast = renderer.assets.getStats();
    document.getElementById('t-as').textContent = `${ast.count} (${ast.estMB}MB) | ${renderer.queue.culledCount}`;
    const nr = engine.enemies.find(e => e.state !== 'dead');
    document.getElementById('t-po').textContent = nr ? `${nr.name}: ${Math.round(nr.poise)}/${nr.mp}` : 'CLEARED';
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
