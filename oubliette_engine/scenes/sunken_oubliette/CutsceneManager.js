// Timeline-driven Cutscene Director integrating CameraController, LightingEngine,
// StorySystem, AudioEngine, and cinematic UI overlays.

export class CutsceneManager {
  constructor({ camera, lighting, audio, story }) {
    this.camera = camera;
    this.lighting = lighting;
    this.audio = audio;
    this.story = story;
    this.active = false;
    this.queue = [];
    this.current = null;
    this.stepElapsed = 0;
    this.timeScale = 1.0;
    this.flashAlpha = 0;
    this.flashColor = '#ffffff';
    this.onComplete = null;
    this.bannerTimer = 0;
  }

  setLetterbox(enabled) {
    if (typeof document !== 'undefined') {
      document.body.classList.toggle('cutscene', !!enabled);
    }
  }

  showBanner({ kicker = '', title = '', sub = '', duration = 2.8 } = {}) {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('cinematic-banner');
    document.getElementById('banner-kicker').textContent = kicker;
    document.getElementById('banner-title').textContent = title;
    document.getElementById('banner-sub').textContent = sub;
    el.classList.remove('hidden');
    this.bannerTimer = duration;
  }

  hideBanner() {
    if (typeof document !== 'undefined') {
      document.getElementById('cinematic-banner')?.classList.add('hidden');
    }
  }

  showSubtitle(speaker, text) {
    if (typeof document === 'undefined') return;
    const box = document.getElementById('dialogue-box');
    document.getElementById('dlg-speaker').textContent = speaker;
    document.getElementById('dlg-text').textContent = text;
    document.getElementById('dlg-choices').innerHTML = '';
    box.classList.remove('hidden');
  }

  hideSubtitle() {
    if (typeof document !== 'undefined') {
      document.getElementById('dialogue-box')?.classList.add('hidden');
    }
  }

  triggerFlash(color = '#ffffff', alpha = 0.85) {
    this.flashColor = color;
    this.flashAlpha = alpha;
  }

  play(steps, onComplete = null) {
    this.active = true;
    this.queue = [...steps];
    this.current = null;
    this.stepElapsed = 0;
    this.onComplete = onComplete;
    this.setLetterbox(true);
    this.advance();
  }

  advance() {
    while (this.queue.length > 0) {
      const next = this.queue.shift();
      this.current = next;
      this.stepElapsed = 0;
      if (next.onStart) next.onStart(this);

      if (next.type === 'camera_focus') {
        this.camera.focusOn(next.x, next.y, next.zoom ?? 1.2, next.duration ?? 2.0);
      } else if (next.type === 'camera_clear') {
        this.camera.clearFocus();
      } else if (next.type === 'shake') {
        this.camera.addTrauma(next.amount ?? 8, next.weight ?? 1.2);
      } else if (next.type === 'ambient') {
        this.lighting.setTargetAmbient(next.r, next.g, next.b, next.alpha);
      } else if (next.type === 'light') {
        this.lighting.setLightEnabled(next.id, next.enabled);
      } else if (next.type === 'audio') {
        this.audio?.play?.(next.sound, next.volume ?? 1.0);
      } else if (next.type === 'banner') {
        this.showBanner(next);
      } else if (next.type === 'subtitle') {
        this.showSubtitle(next.speaker || '', next.text || '');
      } else if (next.type === 'hide_subtitle') {
        this.hideSubtitle();
      } else if (next.type === 'flash') {
        this.triggerFlash(next.color, next.alpha);
      } else if (next.type === 'timescale') {
        this.timeScale = next.value ?? 1.0;
      }

      if (next.wait && next.wait > 0) return;
      if (next.until && typeof next.until === 'function') return;
    }

    this.finish();
  }

  finish() {
    this.active = false;
    this.current = null;
    this.timeScale = 1.0;
    this.setLetterbox(false);
    this.hideSubtitle();
    const cb = this.onComplete;
    this.onComplete = null;
    if (cb) cb();
  }

  update(dt) {
    if (this.flashAlpha > 0) {
      this.flashAlpha = Math.max(0, this.flashAlpha - dt * 1.8);
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.hideBanner();
    }

    if (!this.active || !this.current) return;
    this.stepElapsed += dt;

    if (this.current.onTick) {
      this.current.onTick(this.stepElapsed, dt, this);
    }

    const doneByTime = this.current.wait ? this.stepElapsed >= this.current.wait : true;
    const doneByCond = this.current.until ? !!this.current.until(this.stepElapsed) : true;
    if (doneByTime && doneByCond) {
      this.advance();
    }
  }
}
