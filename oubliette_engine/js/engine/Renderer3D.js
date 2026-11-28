import * as THREE from 'three';
import { AssetManager, bakeGothicEnvironmentAssets } from './AssetManager.js';
import { RENDER_LAYERS, RenderQueue, updateAnimatedProps } from './SceneLayers.js';
import { LightingEngine } from './Lighting.js';

// Part 2 + Part 3: Layer-Based Rendering Foundation + Modular Lighting & Shadows
export class Renderer3D {
  constructor(container, animator, assetMgr = new AssetManager()) {
    this.container = container;
    this.animator = animator;
    this.assets = assetMgr;
    this.queue = new RenderQueue();
    this.lighting = new LightingEngine();
    this.backend = 'canvas2d';
    this.quality = 'high'; // 'high' | 'med' | 'low'
    this.camPos = { x: 200, y: 380 };
    this.viewH = 500;
    this.room = null;
    this.playerLight = null;

    bakeGothicEnvironmentAssets(this.assets);

    this.overlay = document.createElement('canvas');
    this.overlay.style.position = 'absolute';
    this.overlay.style.inset = '0';
    this.overlay.style.pointerEvents = 'none';
    this.octx = this.overlay.getContext('2d');

    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl') || testCanvas.getContext('experimental-webgl');
      if (gl && typeof THREE !== 'undefined') {
        this.initWebGL();
        this.backend = 'webgl';
      }
    } catch {
      this.backend = 'canvas2d';
    }

    if (this.backend === 'canvas2d') {
      this.overlay.style.pointerEvents = 'auto';
    }
    container.appendChild(this.overlay);
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  getResolutionScale() {
    const base = devicePixelRatio || 1;
    if (this.quality === 'low') return Math.min(0.75, base);
    if (this.quality === 'med') return Math.min(1.0, base);
    return Math.min(1.5, base);
  }

  setQuality(preset) {
    if (preset === 'low' || preset === 'med' || preset === 'high') {
      this.quality = preset;
      this.resize();
    }
  }

  initWebGL() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050408);
    this.scene.fog = new THREE.FogExp2(0x07060b, 0.0014);

    const aspect = innerWidth / innerHeight;
    this.camera = new THREE.OrthographicCamera(
      (-this.viewH * aspect) / 2, (this.viewH * aspect) / 2,
      this.viewH / 2, -this.viewH / 2, 1, 2000
    );
    this.camera.position.set(0, 0, 600);

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(this.getResolutionScale());
    this.renderer.setSize(innerWidth, innerHeight);
    this.container.appendChild(this.renderer.domElement);

    this.worldGroup = new THREE.Group();
    this.propGroup = new THREE.Group();
    this.actorGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.worldGroup, this.propGroup, this.actorGroup, this.fxGroup);

    const amb = new THREE.AmbientLight(0x4c4866, 1.35);
    const moon = new THREE.DirectionalLight(0x8fa8ff, 0.65);
    moon.position.set(120, 400, 300);
    this.scene.add(amb, moon);

    this.actorMeshes = new Map();
    this.propMeshes = new Map();
    this.torchLights = [];
    this.parallaxPlanes = [];

    this.particlePool = [];
    this.sharedPartGeo = new THREE.PlaneGeometry(3.6, 3.6);
    for (let i = 0; i < 180; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
      const mesh = new THREE.Mesh(this.sharedPartGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.particlePool.push(mesh);
    }

    this.smearPool = [];
    this.sharedSmearGeo = new THREE.RingGeometry(0.55, 1.0, 14, 1, 0, Math.PI * 0.75);
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(this.sharedSmearGeo, mat);
      mesh.visible = false;
      this.fxGroup.add(mesh);
      this.smearPool.push(mesh);
    }
  }

  resize() {
    const dpr = this.getResolutionScale();
    this.overlay.width = Math.max(2, Math.floor(innerWidth * dpr));
    this.overlay.height = Math.max(2, Math.floor(innerHeight * dpr));
    this.overlay.style.width = `${innerWidth}px`;
    this.overlay.style.height = `${innerHeight}px`;

    if (this.backend === 'webgl' && this.renderer) {
      const aspect = innerWidth / innerHeight;
      const hw = (this.viewH * aspect) / 2;
      const hh = this.viewH / 2;
      this.camera.left = -hw; this.camera.right = hw;
      this.camera.top = hh; this.camera.bottom = -hh;
      this.camera.updateProjectionMatrix();
      this.renderer.setPixelRatio(dpr);
      this.renderer.setSize(innerWidth, innerHeight);
    }
  }

  toY(y) { return -y; }

  getThreeTexture(assetId) {
    const entry = this.assets.get(assetId);
    if (!entry) return null;
    if (!entry.threeTex) {
      const tex = new THREE.Texture(entry.source);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.needsUpdate = true;
      entry.threeTex = tex;
    }
    return entry.threeTex;
  }

  buildRoom(room) {
    this.room = room;
    this.lighting.clearRoom();

    // Populate Modular Lighting Engine
    for (let i = 0; i < room.torches.length; i++) {
      const [tx, ty] = room.torches[i];
      this.lighting.addLight({
        id: `torch_${i}`, x: tx, y: ty - 6, radius: 320, color: '#ff9440',
        intensity: 1.0, flicker: 0.08, isStatic: true, castShadow: i % 2 === 0
      });
    }
    if (room.lights) {
      for (const l of room.lights) this.lighting.addLight(l);
    }
    for (const s of room.solids) {
      if (s.t === 'solid' && s.h >= 60 && s.w >= 20 && s.w < 1000 && s.x >= 0 && s.x < room.width) {
        this.lighting.addOccluderFromRect(s);
      }
    }
    if (room.lightShafts) {
      for (const sh of room.lightShafts) this.lighting.addLightShaft(sh);
    }
    this.playerLight = this.lighting.addLight({
      id: 'player_aura', x: 180, y: 500, radius: 240, color: '#9cc2ff',
      intensity: 0.72, flicker: 0, isStatic: false, castShadow: false
    });

    if (this.backend !== 'webgl') return;

    this.worldGroup.clear();
    this.propGroup.clear();
    this.propMeshes.clear();
    this.torchLights.length = 0;
    this.parallaxPlanes.length = 0;

    const addParallaxPlane = (assetId, z, parallax, w, h) => {
      const tex = this.getThreeTexture(assetId);
      if (!tex) return;
      tex.repeat.set(Math.ceil((room.width + 600) / w), 1);
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, transparent: true });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(room.width + 600, h), mat);
      mesh.position.set(room.width / 2, -310, z);
      this.worldGroup.add(mesh);
      this.parallaxPlanes.push({ mesh, tex, parallax, baseW: w });
    };

    addParallaxPlane('bg_cathedral_far', -180, 0.22, 640, 700);
    addParallaxPlane('bg_prison_mid', -95, 0.55, 576, 700);

    const floorTex = this.getThreeTexture('tex_brick_floor');
    const stoneMat = new THREE.MeshStandardMaterial({ map: floorTex, color: 0xb8b0a8, roughness: 0.88, metalness: 0.08 });
    const grateMat = new THREE.MeshStandardMaterial({ color: 0x5c5368, roughness: 0.55, metalness: 0.55 });

    for (const s of room.solids) {
      if (s.w <= 0 || s.h <= 0) continue;
      const depth = s.t === 'grate' ? 28 : 64;
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s.w, s.h, depth), s.t === 'grate' ? grateMat : stoneMat);
      mesh.position.set(s.x + s.w / 2, this.toY(s.y + s.h / 2), 0);
      this.worldGroup.add(mesh);
    }

    if (room.props) {
      const cageTex = this.getThreeTexture('prop_cage');
      for (const p of room.props) {
        if (p.type === 'hanging_cage' && cageTex) {
          const mat = new THREE.MeshStandardMaterial({ map: cageTex, transparent: true, alphaTest: 0.1 });
          const pivot = new THREE.Group();
          pivot.position.set(p.x, this.toY(p.y), -28);
          const plane = new THREE.Mesh(new THREE.PlaneGeometry(72, 180), mat);
          plane.position.y = -90;
          pivot.add(plane);
          this.propGroup.add(pivot);
          this.propMeshes.set(p, pivot);
        }
      }
    }

    const maxLights = this.quality === 'low' ? 2 : this.quality === 'med' ? 4 : 6;
    for (const [tx, ty] of room.torches.slice(0, maxLights)) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(6, 22, 6), grateMat);
      post.position.set(tx, this.toY(ty + 10), -18);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(5, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffa347 }));
      flame.position.set(tx, this.toY(ty - 6), -18);
      const light = new THREE.PointLight(0xff8c3b, 3.0, 420, 1.4);
      light.position.set(tx, this.toY(ty - 10), 40);
      this.worldGroup.add(post, flame, light);
      this.torchLights.push({ light, flame, seed: tx * 0.1 });
    }
  }

  ensureActorRig(actor) {
    if (this.actorMeshes.has(actor)) return this.actorMeshes.get(actor);
    const group = new THREE.Group();
    const isPlayer = actor.isPlayer;
    const bodyColor = isPlayer ? 0x6e1522 : (actor.k === 'b' ? 0x3b1e23 : 0x323745);
    const trimColor = isPlayer ? 0xc9a35c : 0x7a1f2a;

    const torso = new THREE.Mesh(
      new THREE.BoxGeometry(actor.w * 0.85, actor.h * 0.52, 16),
      new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.7 })
    );
    torso.position.y = actor.h * 0.42;

    const head = new THREE.Mesh(
      new THREE.BoxGeometry(actor.w * 0.58, actor.w * 0.62, 14),
      new THREE.MeshStandardMaterial({ color: 0x564c58, roughness: 0.5, metalness: 0.4 })
    );
    head.position.y = actor.h * 0.78;

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(actor.w * 0.32, 3, 15),
      new THREE.MeshBasicMaterial({ color: isPlayer ? 0xbfe9ff : 0xff4a3a })
    );
    visor.position.set(actor.w * 0.14, actor.h * 0.78, 0);

    const legs = new THREE.Mesh(
      new THREE.BoxGeometry(actor.w * 0.6, actor.h * 0.34, 12),
      new THREE.MeshStandardMaterial({ color: 0x1a1620, roughness: 0.9 })
    );
    legs.position.y = actor.h * 0.17;

    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(4, actor.h * 0.56, 10);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(actor.wl || 48, isPlayer ? 3.2 : 5.5, 3),
      new THREE.MeshStandardMaterial({ color: isPlayer ? 0xdbeafe : 0x9ca3af, metalness: 0.75, roughness: 0.25 })
    );
    blade.position.x = (actor.wl || 48) / 2;
    const hilt = new THREE.Mesh(
      new THREE.BoxGeometry(4, 12, 5),
      new THREE.MeshStandardMaterial({ color: trimColor, metalness: 0.6 })
    );
    weaponPivot.add(blade, hilt);

    group.add(legs, torso, head, visor, weaponPivot);
    this.actorGroup.add(group);
    const rig = { group, torso, weaponPivot };
    this.actorMeshes.set(actor, rig);
    return rig;
  }

  render(state, dt) {
    const { P, enemies, floats, time, trauma } = state;

    if (this.room?.props) updateAnimatedProps(this.room.props, time);
    if (this.playerLight) {
      this.playerLight.x = P.x + P.w * 0.5;
      this.playerLight.y = P.y + P.h * 0.45;
    }
    this.lighting.update(dt, time);

    const targetX = P.x + P.w / 2 + P.f * 65;
    const targetY = P.y + P.h / 2 - 20;
    this.camPos.x += (targetX - this.camPos.x) * (1 - Math.pow(0.002, dt));
    this.camPos.y += (targetY - this.camPos.y) * (1 - Math.pow(0.003, dt));

    const sx = trauma > 0.2 ? (Math.random() - 0.5) * trauma * 1.4 : 0;
    const sy = trauma > 0.2 ? (Math.random() - 0.5) * trauma * 1.4 : 0;
    const cx = this.camPos.x + sx;
    const cy = this.camPos.y + sy;

    const aspect = innerWidth / innerHeight;
    const vw = this.viewH * aspect;
    const camBounds = { x: cx - vw / 2 - 80, y: cy - this.viewH / 2 - 80, w: vw + 160, h: this.viewH + 160 };

    if (this.backend === 'webgl') {
      this.renderWebGL(cx, cy, camBounds, state);
      this.octx.setTransform(1, 0, 0, 1, 0, 0);
      this.octx.clearRect(0, 0, this.overlay.width, this.overlay.height);
    } else {
      this.renderCanvas2D(cx, cy, camBounds, state);
    }

    const scale = this.overlay.height / this.viewH;
    this.renderContactShadowsAndSecrets(cx, cy, scale, [P, ...enemies]);
    this.lighting.renderLightingPass(this.octx, this.overlay.width, this.overlay.height, cx, cy, scale, this.quality, camBounds);
    this.renderOverlayText(cx, cy, floats, enemies);
  }

  renderContactShadowsAndSecrets(cx, cy, scale, actors) {
    const ctx = this.octx;
    ctx.setTransform(scale, 0, 0, scale, this.overlay.width / 2 - cx * scale, this.overlay.height / 2 - cy * scale);

    for (const a of actors) {
      if (a.isPlayer && !a.alive) continue;
      if (a.g) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
        ctx.beginPath();
        ctx.ellipse(a.x + a.w / 2, a.y + a.h, a.w * 0.65, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Story-interactive symbols revealed only when illuminated
    if (this.room?.secrets) {
      ctx.textAlign = 'center';
      ctx.font = '700 13px Cinzel, serif';
      for (const sec of this.room.secrets) {
        const lum = this.lighting.computeIlluminationAt(sec.x, sec.y);
        if (lum > 0.12) {
          ctx.fillStyle = `rgba(212, 175, 106, ${Math.min(0.95, lum * 1.4)})`;
          ctx.fillText(sec.text, sec.x, sec.y);
        }
      }
    }
  }

  renderWebGL(cx, cy, camBounds, { P, enemies, particles, smears, time }) {
    this.camera.position.set(cx, this.toY(cy), 600);

    for (const pl of this.parallaxPlanes) {
      pl.tex.offset.x = (cx * pl.parallax) / pl.baseW;
    }

    if (this.room?.props) {
      for (const p of this.room.props) {
        const mesh = this.propMeshes.get(p);
        if (!mesh) continue;
        mesh.visible = p.x > camBounds.x && p.x < camBounds.x + camBounds.w;
        if (mesh.visible && p.angle !== undefined) mesh.rotation.z = p.angle;
      }
    }

    for (const tl of this.torchLights) {
      const f = 1 + Math.sin(time * 11 + tl.seed) * 0.12;
      tl.light.intensity = 3.0 * f;
      tl.flame.scale.set(1, f, 1);
    }

    for (const a of [P, ...enemies]) {
      const rig = this.ensureActorRig(a);
      const vis = a.isPlayer ? a.alive : (a.x + a.w >= camBounds.x && a.x <= camBounds.x + camBounds.w);
      rig.group.visible = vis;
      if (!vis) continue;
      const pose = this.animator.solvePose(a, time);
      rig.group.position.set(a.x + a.w / 2, this.toY(a.y + a.h) + pose.bodyY * 24, a.isPlayer ? 4 : 0);
      rig.group.scale.set(a.f, 1, 1);
      rig.group.rotation.z = a.state === 'dead' ? -1.45 : -pose.lean;
      rig.weaponPivot.rotation.z = -pose.swordAng;
      rig.torso.material.emissive.setHex(a.fl > 0 ? 0xffffff : 0x000000);
      rig.torso.material.emissiveIntensity = a.fl > 0 ? 0.65 : 0;
    }

    for (let i = 0; i < this.smearPool.length; i++) {
      const mesh = this.smearPool[i];
      const sm = smears[i];
      if (!sm) { mesh.visible = false; continue; }
      mesh.visible = true;
      mesh.position.set(sm.x, this.toY(sm.y), 12);
      mesh.scale.set(sm.f * sm.rad, sm.rad, 1);
      mesh.rotation.z = -Math.min(sm.sa0, sm.sa1);
      mesh.material.opacity = (sm.l / sm.m) * 0.55;
    }

    for (let i = 0; i < this.particlePool.length; i++) {
      const mesh = this.particlePool[i];
      const p = particles[i];
      if (!p) { mesh.visible = false; continue; }
      mesh.visible = true;
      const col = p.k === 'spark' ? 0xfbbf24 : p.k === 'dash' ? 0x5eead4 : p.k === 'blood' ? 0xb91c1c : 0x9ca3af;
      mesh.position.set(p.x, this.toY(p.y), 14);
      mesh.material.color.setHex(col);
      mesh.material.opacity = Math.min(1, p.l * 2);
    }

    this.renderer.render(this.scene, this.camera);
  }

  renderCanvas2D(cx, cy, camBounds, { P, enemies, particles, smears, time }) {
    const ctx = this.octx;
    const W = this.overlay.width, H = this.overlay.height;
    const scale = H / this.viewH;
    const vw = W / scale;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#060509';
    ctx.fillRect(0, 0, W, H);

    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    for (const [assetId, pFactor, yOff] of [['bg_cathedral_far', 0.22, -40], ['bg_prison_mid', 0.55, -70]]) {
      const entry = this.assets.get(assetId);
      if (!entry) continue;
      const w = entry.width, o = -((cx * pFactor) % w);
      for (let x = o - w; x < vw + w; x += w) {
        ctx.drawImage(entry.source, x | 0, yOff);
      }
    }

    ctx.setTransform(scale, 0, 0, scale, W / 2 - cx * scale, H / 2 - cy * scale);
    this.queue.clear();

    if (this.room?.props) {
      for (const p of this.room.props) {
        this.queue.submit({
          layer: RENDER_LAYERS.PROPS_BG,
          z: 0,
          bounds: { x: p.x - 40, y: p.y, w: 80, h: 180 },
          draw: () => {
            const cage = this.assets.get('prop_cage');
            if (!cage) return;
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle || 0);
            ctx.drawImage(cage.source, -36, 0);
            ctx.restore();
          }
        }, camBounds);
      }
    }

    if (this.room) {
      for (const s of this.room.solids) {
        this.queue.submit({
          layer: RENDER_LAYERS.WORLD,
          z: 0,
          bounds: s,
          draw: () => {
            ctx.fillStyle = s.t === 'grate' ? '#4b4456' : '#2f2a33';
            ctx.fillRect(s.x, s.y, s.w, s.h);
          }
        }, camBounds);
      }
    }

    for (const a of [P, ...enemies]) {
      if (a.isPlayer && !a.alive) continue;
      this.queue.submit({
        layer: RENDER_LAYERS.ACTORS,
        z: a.isPlayer ? 10 : 0,
        bounds: { x: a.x - 40, y: a.y - 20, w: a.w + 80, h: a.h + 40 },
        draw: () => {
          const pose = this.animator.solvePose(a, time);
          ctx.save();
          ctx.translate(a.x + a.w / 2, a.y + a.h);
          ctx.scale(a.f, 1);
          ctx.fillStyle = a.fl > 0 ? '#fff' : (a.isPlayer ? '#6e1522' : '#323745');
          ctx.fillRect(-a.w / 2, -a.h, a.w, a.h);
          ctx.translate(4, -a.h * 0.56);
          ctx.rotate(pose.swordAng);
          ctx.fillStyle = a.isPlayer ? '#dbeafe' : '#9ca3af';
          ctx.fillRect(0, -2, a.wl || 48, 4);
          ctx.restore();
        }
      }, camBounds);
    }

    for (const item of this.queue.getSorted()) item.draw();

    for (const sm of smears) {
      ctx.save(); ctx.translate(sm.x, sm.y); ctx.scale(sm.f, 1);
      ctx.strokeStyle = `rgba(125, 211, 252, ${sm.l / sm.m})`; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, sm.rad * 0.85, Math.min(sm.sa0, sm.sa1), Math.max(sm.sa0, sm.sa1));
      ctx.stroke(); ctx.restore();
    }
    for (const p of particles) {
      ctx.fillStyle = p.k === 'spark' ? '#fbbf24' : p.k === 'blood' ? '#b91c1c' : '#9ca3af';
      ctx.fillRect(p.x, p.y, 3, 3);
    }
  }

  renderOverlayText(cx, cy, floats, enemies) {
    const ctx = this.octx;
    const W = this.overlay.width, H = this.overlay.height;
    const scale = H / this.viewH;

    ctx.setTransform(scale, 0, 0, scale, W / 2 - cx * scale, H / 2 - cy * scale);
    for (const e of enemies) {
      if (e.bt > 0 && e.state !== 'dead' && e.k !== 'b') {
        const bw = 36, ex = e.x + e.w / 2 - bw / 2, ey = e.y - 14;
        ctx.fillStyle = 'rgba(0,0,0,0.7)'; ctx.fillRect(ex - 1, ey - 1, bw + 2, 7);
        ctx.fillStyle = '#a8242f'; ctx.fillRect(ex, ey, bw * Math.max(0, e.hp / e.mhp), 3);
        ctx.fillStyle = '#fbbf24'; ctx.fillRect(ex, ey + 4, bw * Math.max(0, e.poise / e.mp), 1.5);
      }
    }

    ctx.textAlign = 'center';
    ctx.font = '700 13px Cinzel, serif';
    for (const ft of floats) {
      ctx.globalAlpha = Math.min(1, ft.l * 1.4);
      ctx.fillStyle = '#000'; ctx.fillText(ft.txt, ft.x + 1, ft.y + 1);
      ctx.fillStyle = ft.col; ctx.fillText(ft.txt, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;
  }
}
