import { applyBossPhaseStats } from './BossMalrik.js';

// Blasphemous-inspired Cinematic Boss Cutscenes:
// 1. Boss Intro Reveal
// 2. Phase 1 -> 2: Crimson Potion Draught, Discarded Shield & 2nd Greataxe
// 3. Phase 2 -> 3: Red Lightning Strike & Cerberus Blood-Beast Mutation
// 4. Final Defeat: Slow-Mo Disintegration into Swirling Ash & Embers

export function playBossIntroCutscene(boss, player, engine) {
  const { cutscene, camera, audio, renderer, room } = engine;
  const gy = room.gy;
  boss.state = 'cutscene';
  boss.animState = 'idle';
  boss.f = -1;
  player.vx = 0;

  cutscene.play([
    {
      type: 'ambient',
      r: 12,
      g: 4,
      b: 9,
      alpha: 0.82,
      onStart: () => {
        room.arenaBarrierLeft.open = false;
        audio.play('unlock');
        camera.addTrauma(7, 1.1);
        camera.focusOn(boss.x + boss.w * 0.5, gy - 88, 1.32, 3.6);
      },
      wait: 0.55
    },
    {
      type: 'subtitle',
      speaker: 'MALRIK, WARDEN OF ASH',
      text: '"None descend into the Sanctum unjudged, Penitent. Kneel before Iron and Oath."',
      onStart: () => {
        boss.animState = 'wind_cleave';
        boss.t = 0.25;
      },
      wait: 1.35
    },
    {
      type: 'flash',
      color: '#dc2626',
      alpha: 0.45,
      onStart: () => {
        boss.animState = 'act_cleave';
        audio.play('clang');
        camera.addTrauma(9, 1.3);
        engine.spawnBurst(boss.x + boss.w * 0.5 - 38, gy, 18, 'spark', 0);
        cutscene.showBanner({
          kicker: 'WARDEN OF THE SUNKEN OUBLIETTE',
          title: 'MALRIK, WARDEN OF ASH',
          sub: 'Phase I · Iron & Oath',
          duration: 2.8
        });
      },
      wait: 1.25
    },
    {
      type: 'camera_clear',
      onStart: () => {
        boss.state = 'idle';
        boss.animState = 'idle';
        boss.cd = 0.65;
        renderer.lighting.setTargetAmbient(8, 6, 12, 0.72);
      }
    }
  ]);
}

export function playPhase2PotionCutscene(boss, engine) {
  const { cutscene, camera, audio, room } = engine;
  const gy = room.gy;
  const bx = boss.x + boss.w * 0.5;
  boss.state = 'phase_transition';
  boss.animState = 'stagger';
  boss.vx = 0;

  cutscene.play([
    {
      type: 'timescale',
      value: 0.35,
      onStart: () => {
        camera.focusOn(bx, gy - 78, 1.44, 4.4);
        camera.addTrauma(8, 1.2);
        audio.play('crit');
      },
      wait: 0.45
    },
    {
      type: 'timescale',
      value: 1.0,
      onStart: () => {
        boss.animState = 'drink_potion';
      },
      type2: 'subtitle',
      wait: 0.1
    },
    {
      type: 'subtitle',
      speaker: 'MALRIK, WARDEN OF ASH',
      text: '"Steel cracks... yet the crimson alchemical draught burns eternal!"',
      onStart: () => {
        boss.animState = 'drink_potion';
        audio.play('heal');
      },
      onTick: (_el, dt) => {
        if (Math.random() < 0.45) {
          engine.particles.push({
            x: bx + (Math.random() - 0.5) * 32,
            y: gy - 35 - Math.random() * 40,
            vx: (Math.random() - 0.5) * 35,
            vy: -55 - Math.random() * 45,
            l: 0.45,
            k: 'blood',
            sz: 4
          });
        }
        void dt;
      },
      wait: 1.55
    },
    {
      type: 'flash',
      color: '#ef4444',
      alpha: 0.65,
      onStart: () => {
        // Throws away Tower Shield and draws 2nd Greataxe from his back!
        room.dynamicDecals.push({ type: 'discarded_shield', x: bx - boss.f * 46, y: gy });
        applyBossPhaseStats(boss, 2, gy);
        boss.state = 'phase_transition';
        boss.animState = 'act_whirlwind_spin';
        audio.play('clang');
        audio.play('fervor');
        camera.addTrauma(12, 1.4);
        engine.spawnBurst(bx, gy - 50, 26, 'spark', 0);
        engine.spawnBurst(bx, gy - 40, 18, 'blood', 0);
        cutscene.showBanner({
          kicker: 'SHIELD CAST ASIDE · TWIN AXES DRAWN',
          title: 'MALRIK, THE UNSHIELDED',
          sub: 'Phase II · Twin-Axe Frenzy',
          duration: 2.8
        });
      },
      wait: 1.25
    },
    {
      type: 'camera_clear',
      onStart: () => {
        boss.state = 'idle';
        boss.animState = 'idle';
        boss.cd = 0.5;
      }
    }
  ]);
}

export function playPhase3LightningCutscene(boss, engine) {
  const { cutscene, camera, audio, renderer, room } = engine;
  const gy = room.gy;
  const bx = boss.x + boss.w * 0.5;
  boss.state = 'phase_transition';
  boss.animState = 'stagger';
  boss.vx = 0;

  cutscene.play([
    {
      type: 'timescale',
      value: 0.28,
      onStart: () => {
        camera.focusOn(bx, gy - 75, 1.42, 4.8);
        renderer.lighting.setTargetAmbient(24, 3, 7, 0.88);
        camera.addTrauma(9, 1.2);
      },
      wait: 0.45
    },
    {
      type: 'timescale',
      value: 1.0,
      onStart: () => {},
      wait: 0.05
    },
    {
      type: 'subtitle',
      speaker: 'MALRIK, THE UNSHIELDED',
      text: '"NO...! THE CURSE BREAKS MY FLESH—LET THE RED STORM CONSUME US BOTH!"',
      wait: 1.35
    },
    {
      // RED LIGHTNING STRIKE & CERBERUS MUTATION!
      type: 'flash',
      color: '#ef4444',
      alpha: 0.92,
      onStart: () => {
        renderer.spawnLightningBolt(bx, 0, gy - 20, '#ef4444');
        renderer.spawnLightningBolt(bx - 22, 0, gy - 15, '#fca5a5');
        renderer.spawnLightningBolt(bx + 20, 0, gy - 15, '#dc2626');
        audio.play('crit');
        audio.play('fervor');
        camera.addTrauma(16, 1.5);

        applyBossPhaseStats(boss, 3, gy);
        boss.state = 'phase_transition';
        boss.animState = 'act_claw_combo';

        engine.spawnBurst(bx, gy - 36, 42, 'blood', 0);
        engine.spawnBurst(bx, gy - 44, 24, 'spark', 0);
        for (let ox = -35; ox <= 35; ox += 17) {
          room.dynamicDecals.push({ type: 'blood_pool', x: bx + ox, y: gy, rx: 16 });
        }

        cutscene.showBanner({
          kicker: 'STRUCK BY CRIMSON LIGHTNING',
          title: 'MALRIK, BLOOD-CURSED CERBERUS',
          sub: 'Phase III · The Blood Beast Awakens',
          duration: 3.1
        });
      },
      wait: 1.45
    },
    {
      type: 'camera_clear',
      onStart: () => {
        boss.state = 'idle';
        boss.animState = 'idle';
        boss.cd = 0.45;
        renderer.lighting.setTargetAmbient(14, 4, 9, 0.74);
      }
    }
  ]);
}

export function playBossAshDeathCutscene(boss, engine) {
  const { cutscene, camera, audio, renderer, room } = engine;
  const gy = room.gy;
  const bx = boss.x + boss.w * 0.5;
  boss.state = 'dead';
  boss.animState = 'dead';
  boss.vx = 0;
  boss.t = 0;

  // Clear lingering boss projectiles
  engine.projectiles.length = 0;

  cutscene.play([
    {
      type: 'timescale',
      value: 0.24,
      onStart: () => {
        cutscene.triggerFlash('#fde68a', 0.85);
        audio.play('crit');
        camera.focusOn(bx, gy - 55, 1.5, 5.2);
        camera.addTrauma(15, 1.4);
      },
      wait: 0.55
    },
    {
      type: 'timescale',
      value: 1.0,
      onStart: () => {
        audio.play('unlock');
      },
      wait: 0.1
    },
    {
      type: 'subtitle',
      speaker: 'CHRONICLE OF ASH',
      text: 'The curse dissolves into drifting embers. Silence reclaims the Sunken Oubliette.',
      onTick: () => {
        // Continuous swirling ash & glowing ember disintegration!
        for (let i = 0; i < 4; i++) {
          engine.particles.push({
            x: boss.x + 8 + Math.random() * (boss.w - 16),
            y: boss.y + 8 + Math.random() * (boss.h - 12),
            vx: (Math.random() - 0.35) * 55,
            vy: -45 - Math.random() * 85,
            l: 0.85 + Math.random() * 0.65,
            k: i === 0 ? 'ember' : 'ash',
            sz: i === 0 ? 3.5 : 4.2
          });
        }
      },
      wait: 2.65
    },
    {
      onStart: () => {
        room.dynamicDecals.push({ type: 'ash_pile', x: bx, y: gy });
        room.arenaBarrierLeft.open = true;
        renderer.lighting.setTargetAmbient(12, 16, 28, 0.52);
        cutscene.showBanner({
          kicker: 'PENITENCE FULFILLED',
          title: 'ABSOLUTION',
          sub: 'Malrik, Warden of Ash has crumbled to dust — Click Restart Scene to replay',
          duration: 4.2
        });
      },
      wait: 1.6
    },
    {
      type: 'camera_clear',
      onStart: () => {
        engine.bossDefeated = true;
      }
    }
  ]);
}
