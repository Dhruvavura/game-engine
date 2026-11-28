import { InputManager } from './engine/Input.js';
import { AudioEngine } from './engine/Audio.js';
import { Animator } from './engine/Animator.js';
import { Renderer3D } from './engine/Renderer3D.js';
import { PHYSICALITY_PROFILES, applyHorizontalPhysicality } from './engine/Physicality.js';
import { blockedByWall, segHitsRect, moveActor } from './engine/Physics.js';
import { createLadder, findValidLadder, attachToLadder, updateLadderState } from './engine/Ladders.js';
import { NEEDLE_MOVES, bladeSegment, resolvePlayerHit, tickStatusEffects } from './engine/Combat.js';
import { createEnemy, updateEnemyAI } from './engine/Enemies.js';
import { PuzzleManager } from './engine/Puzzles.js';
import { CameraController } from './engine/Camera.js';
import { StorySystem } from './engine/StorySystem.js';
import { DevTools } from './engine/DevTools.js';

const viewport = document.getElementById('viewport');
const input = new InputManager(viewport);
const audio = new AudioEngine();
const animator = new Animator();
const renderer = new Renderer3D(viewport, animator);
const puzzles = new PuzzleManager();
const camera = new CameraController({ viewW: 900, viewH: 500 });
const story = new StorySystem();
const devTools = new DevTools();

const GY = 560;
const TEST_ROOM = {
  id: 'engine_sandbox',
  width: 2600,
  solids: [
    { x: 0, y: GY, w: 2600, h: 200, t: 'solid' },
    { x: -40, y: 0, w: 40, h: 800, t: 'solid' },
    { x: 2600, y: 0, w: 40, h: 800, t: 'solid' },
    { x: 0, y: -40, w: 2600, h: 40, t: 'solid' },
    { x: 460, y: 450, w: 180, h: 18, t: 'grate' },
    { x: 720, y: 360, w: 180, h: 18, t: 'grate' },
    { x: 1050, y: 220, w: 44, h: 340, t: 'solid' }
  ],
  ladders: [createLadder({ id: 'grate_ladder', x: 470, y: 450, w: 36, h: GY - 450 })],
  torches: [[240, 420], [600, 340], [980, 420], [1420, 420], [1920, 420]],
  props: [
    { type: 'hanging_cage', x: 380, y: 48, seed: 0.4 },
    { type: 'hanging_cage', x: 900, y: 48, seed: 1.7 },
    { type: 'hanging_cage', x: 1620, y: 48, seed: 2.9 }
  ]
};

const engine = {
  audio,
  animator,
  mode: 'title',
  time: 0,
  hitstop: 0,
  trauma: 0,
  particles: [],
  smears: [],
  floats: [],
  emit(ev, payload) { story.emit(ev, payload); },
  spawnBurst(x, y, n, k, dx = 0) {
    const mult = renderer.quality === 'low' ? 0.45 : renderer.quality === 'med' ? 0.75 : 1;
    const cnt = Math.max(1, Math.round(n * mult));
    for (let i = 0; i < cnt; i++) {
      if (this.particles.length >= 180) break;
      const a = Math.random() * Math.PI * 2;
      const v = k === 'spark' ? 140 + Math.random() * 280 : k === 'blood' ? 60 + Math.random() * 220 : 40 + Math.random() * 100;
      this.particles.push({ x, y, vx: Math.cos(a) * v + dx * 70, vy: Math.sin(a) * v - 40, l: 0.3 + Math.random() * 0.35, k });
    }
  },
  spawnFloat(x, y, txt, col) {
    this.floats.push({ x, y, txt, col, l: 0.85 });
  }
};

const P = {
  isPlayer: true, profileId: 'rover', physicality: PHYSICALITY_PROFILES.rover_light,
  x: 180, y: GY - 64, w: 24, h: 64, wl: 48,
  vx: 0, vy: 0, f: 1, g: false, ph: 0, prevPh: 0,
  state: 'free', animState: 'idle', t: 0,
  hp: 120, mhp: 120, lag: 120, st: 100, sd: 0, ferv: 0, flasks: 4,
  coy: 0, lock: 0, ifr: 0, dcd: 0, cr: 0, cb: 0, airCb: 0, rip: 0, airDash: 1, dropT: 0,
  ladderCooldown: 0, ladder: null, fl: 0, parryHit: 0, curAtk: null, hits: new Set(), tech: '—', alive: true
};

let enemies = [];

function resetGame(startInPlay = true) {
  Object.assign(P, {
    x: 180, y: GY - 64, vx: 0, vy: 0, f: 1, g: false, state: 'free', animState: 'idle', t: 0,
    hp: 120, lag: 120, st: 100, sd: 0, ferv: 0, flasks: 4,
    coy: 0, lock: 0, ifr: 0.5, dcd: 0, cr: 0, cb: 0, airCb: 0, rip: 0, airDash: 1, dropT: 0,
    ladderCooldown: 0, ladder: null, fl: 0, parryHit: 0, curAtk: null, tech: '—', alive: true
  });
  P.hits.clear();
  enemies = [
    createEnemy('warden', 760, GY),
    createEnemy('shieldbearer', 1360, GY),
    createEnemy('executioner_boss', 2080, GY)
  ];
  camera.setBounds({ minX: 0, maxX: TEST_ROOM.width, minY: 0, maxY: GY + 160 });
  engine.particles.length = 0;
  engine.smears.length = 0;
  engine.floats.length = 0;
  engine.hitstop = 0;
  engine.trauma = 0;
  engine.mode = startInPlay ? 'play' : 'title';
  document.getElementById('overlay').classList.toggle('hidden', startInPlay);
  input.clear();
}

renderer.buildRoom(TEST_ROOM);
resetGame(false);

input.onAnyStart = () => {
  audio.init();
  if (engine.mode === 'title') {
    engine.mode = 'play';
    document.getElementById('overlay').classList.add('hidden');
    input.clear();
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
document.getElementById('b-reset').addEventListener('click', () => { audio.init(); resetGame(true); });
document.getElementById('b-mute').addEventListener('click', e => {
  audio.init();
  e.currentTarget.textContent = audio.toggleMute() ? '🔇 Muted' : '🔊 Sound';
});
addEventListener('keydown', e => {
  if (e.code === 'F3') { e.preventDefault(); document.getElementById('b-debug').classList.toggle('active', devTools.toggle()); }
  if (e.code === 'KeyR' && engine.mode === 'dead') { audio.init(); resetGame(true); }
});

function startPlayerAttack() {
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

  const d = input.dirX();
  const dirY = (input.keys.down ? 1 : 0) - (input.keys.up ? 1 : 0);
  if (P.g) { P.coy = 0.11; P.airDash = 1; }
  const grav = (m = 1) => { P.vy = Math.min(780, P.vy + 1750 * m * dt); };

  if (P.state === 'ladder') {
    updateLadderState(P, dirY, input.consume('jump'), dt);
    return;
  }

  if (P.state === 'free') {
    if (dirY !== 0) {
      const ladMatch = findValidLadder(P, TEST_ROOM.ladders, dirY);
      if (ladMatch) { attachToLadder(P, ladMatch); return; }
    }

    if (P.lock <= 0) applyHorizontalPhysicality(P, d, dt);
    if (P.g && input.keys.down && input.consume('jump')) { P.dropT = 0.22; P.g = false; }

    if (input.buf.jump > 0 && P.coy > 0) {
      P.vy = -P.physicality.jumpForce; P.coy = 0; input.consume('jump'); P.g = false;
      engine.spawnBurst(P.x + 12, P.y + 64, 5, 'dust');
    }

    grav(P.vy < 0 && !input.keys.up ? 2.5 : P.vy > 0 ? 1.18 : 1);
    P.prevPh = P.ph; P.ph += Math.abs(P.vx) * dt * 0.052;
    if (P.g && Math.abs(P.vx) > 60 && Math.floor(P.prevPh / Math.PI) !== Math.floor(P.ph / Math.PI)) {
      audio.playSurfaceStep('stone', P.physicality.footstepIntensity);
    }

    if (input.buf.dash > 0 && P.dcd <= 0 && P.st >= 18 && (P.g || P.airDash)) {
      input.consume('dash'); P.state = 'dash'; P.animState = 'dash'; P.t = 0; P.st -= 18; P.sd = 0.6;
      P.ifr = Math.max(P.ifr, 0.25); P.dcd = 0.38; if (!P.g) P.airDash = 0; if (d) P.f = d;
      P.tech = P.g ? 'SHADOW DODGE' : 'AIR DASH'; audio.play('dash');
    } else if (input.buf.parry > 0 && P.st >= 10 && P.g) {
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
    } else if (input.consume('attack')) {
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
        engine.smears.push({ x: P.x + 12, y: P.y + 24, f: P.f, sa0: A.sa0, sa1: A.sa1, rad: A.reach, l: 0.15, m: 0.15 });
      }
      const sg = bladeSegment(P, animator.solvePose(P, engine.time, dt));
      for (const e of enemies) {
        if (e.state !== 'dead' && !P.hits.has(e)) {
          const h = segHitsRect(sg, { x: e.x - 4, y: e.y, w: e.w + 8, h: e.h });
          if (h && !blockedByWall(TEST_ROOM.solids, P.x + 12, P.y + 32, e.x + e.w / 2, e.y + e.h / 2)) {
            P.hits.add(e);
            resolvePlayerHit(P, e, A, h, engine);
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
    if (P.g) grav(); else P.vy = 0;
    if (P.g && input.consume('jump')) {
      P.state = 'free'; P.vy = -560; P.vx = P.f * 390; P.tech = 'DASH-JUMP';
    } else if (input.consume('attack') && P.t > 0.04) startPlayerAttack();
    else if (P.t >= 0.2) { P.state = 'free'; P.vx = P.f * 130; }
  } else if (P.state === 'heal') {
    P.vx *= 0.8; grav();
    if (P.t >= 0.45) P.state = 'free';
  } else if (P.state === 'hurt') {
    P.vx *= Math.pow(0.01, dt); grav();
    if (P.t >= 0.28) P.state = 'free';
  }

  moveActor(P, TEST_ROOM.solids, dt, () => {
    audio.play('land');
    engine.spawnBurst(P.x + 12, P.y + 64, 6, 'dust');
  });
}

let last = 0, acc = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
  last = ts; acc += dt;
  const stepStart = performance.now();

  while (acc >= 1 / 120) {
    const fdt = 1 / 120;
    engine.time += fdt;
    input.tick(fdt);
    if (engine.hitstop > 0) engine.hitstop -= fdt;
    else {
      engine.trauma *= Math.pow(0.002, fdt);
      if (engine.mode === 'play') {
        updatePlayer(fdt);
        for (const e of enemies) {
          tickStatusEffects(e, fdt, engine);
          updateEnemyAI(e, P, TEST_ROOM.solids, fdt, engine);
        }
        camera.update(P, fdt);
        for (let i = engine.particles.length - 1; i >= 0; i--) {
          const p = engine.particles[i]; p.l -= fdt; p.x += p.vx * fdt; p.y += p.vy * fdt;
          if (p.k === 'blood' || p.k === 'spark') p.vy += 900 * fdt;
          if (p.l <= 0) engine.particles.splice(i, 1);
        }
        for (let i = engine.smears.length - 1; i >= 0; i--) {
          engine.smears[i].l -= fdt; if (engine.smears[i].l <= 0) engine.smears.splice(i, 1);
        }
        for (let i = engine.floats.length - 1; i >= 0; i--) {
          engine.floats[i].y -= 42 * fdt; engine.floats[i].l -= fdt;
          if (engine.floats[i].l <= 0) engine.floats.splice(i, 1);
        }
        if (!P.alive) {
          engine.mode = 'dead';
          document.getElementById('ov-title').textContent = 'Ashes';
          document.getElementById('ov-sub').textContent = 'Press R or Click Reset to Rise Again';
          document.getElementById('overlay').classList.remove('hidden');
        }
      }
    }
    acc -= fdt;
  }

  devTools.profiler.recordFrame(dt, performance.now() - stepStart);
  renderer.render({ P, enemies, particles: engine.particles, smears: engine.smears, floats: engine.floats, time: engine.time, trauma: Math.max(engine.trauma, camera.trauma) }, dt);

  if (devTools.enabled) {
    const scale = renderer.overlay.height / renderer.viewH;
    renderer.octx.setTransform(scale, 0, 0, scale, renderer.overlay.width / 2 - renderer.camPos.x * scale, renderer.overlay.height / 2 - renderer.camPos.y * scale);
    const activeBlades = P.state === 'attack' ? [bladeSegment(P, animator.solvePose(P, engine.time, dt))] : [];
    devTools.drawDebugOverlay(renderer.octx, {
      solids: TEST_ROOM.solids,
      actors: [P, ...enemies],
      ladders: TEST_ROOM.ladders,
      lights: renderer.lighting.lights,
      bladeSegments: activeBlades
    });
  }

  document.getElementById('ui-hp').style.width = `${Math.max(0, (P.hp / P.mhp) * 100)}%`;
  document.getElementById('ui-hp-lag').style.width = `${Math.max(0, (P.lag / P.mhp) * 100)}%`;
  document.getElementById('ui-stam').style.width = `${Math.max(0, P.st)}%`;
  document.getElementById('ui-ferv').style.width = `${Math.max(0, P.ferv)}%`;
  document.getElementById('ui-flask').textContent = P.flasks;
  document.getElementById('ui-dash-dot').classList.toggle('cd', !(P.dcd <= 0 && (P.g || P.airDash)));

  const boss = enemies.find(e => e.k === 'b' && e.state !== 'dead' && Math.abs(e.x - P.x) < 580);
  const bh = document.getElementById('boss-hud');
  if (boss && engine.mode === 'play') {
    bh.classList.remove('hidden');
    document.getElementById('boss-name').textContent = boss.name.toUpperCase();
    document.getElementById('boss-hp').style.width = `${Math.max(0, (boss.hp / boss.mhp) * 100)}%`;
    document.getElementById('boss-lag').style.width = `${Math.max(0, boss.lag * 100)}%`;
  } else {
    bh.classList.add('hidden');
  }

  if (!document.getElementById('tele').classList.contains('hidden')) {
    const mem = devTools.profiler.getMemoryMB();
    document.getElementById('t-fps').textContent = `${devTools.profiler.fps} FPS (${renderer.backend.toUpperCase()})`;
    document.getElementById('t-st').textContent = P.animState;
    document.getElementById('t-tech').textContent = P.tech;
    document.getElementById('t-tr').textContent = `${devTools.profiler.stepMs.toFixed(2)}ms | ${mem ? mem + 'MB' : 'N/A'}`;
    const ast = renderer.assets.getStats();
    document.getElementById('t-as').textContent = `${ast.count} (${ast.estMB}MB) | ${renderer.queue.culledCount}`;
    const nr = enemies.find(e => e.state !== 'dead');
    document.getElementById('t-po').textContent = nr ? `${nr.name}: ${Math.round(nr.poise)}/${nr.mp}` : 'CLEARED';
  }

  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
