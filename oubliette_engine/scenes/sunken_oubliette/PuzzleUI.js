import { ValveBalanceMinigame, RotatingRingMinigame } from '../../js/engine/Minigames.js';

// Interactive Gothic UI Controller for Puzzles & Branching StorySystem Dialogues

export class PuzzleAndDialogueUI {
  constructor({ puzzles, story, audio, cutscene, room, player, onSluiceSolved, onOssuaryGateOpened }) {
    this.puzzles = puzzles;
    this.story = story;
    this.audio = audio;
    this.cutscene = cutscene;
    this.room = room;
    this.player = player;
    this.onSluiceSolved = onSluiceSolved;
    this.onOssuaryGateOpened = onOssuaryGateOpened;

    this.activeModal = null; // 'valve_puzzle' | 'ring_puzzle' | 'dialogue'
    this.valveGame = new ValveBalanceMinigame({ valveCount: 3, targetPressure: 7, maxSafe: 9 });
    this.ringGame = new RotatingRingMinigame({ ringCount: 3, symbolsPerRing: 3, solution: [1, 0, 2] }); // II · I · III (1-indexed 2,1,3)

    this.registerEngineData();
    this.bindDOM();
  }

  setRoom(room) {
    this.room = room;
    this.valveGame = new ValveBalanceMinigame({ valveCount: 3, targetPressure: 7, maxSafe: 9 });
    this.ringGame = new RotatingRingMinigame({ ringCount: 3, symbolsPerRing: 3, solution: [1, 0, 2] });
    this.registerEngineData();
  }

  registerEngineData() {
    this.puzzles.registerPuzzle({
      id: 'sluice_valves',
      type: 'valve_pressure',
      solution: 7,
      hintText: 'Carved hint above the valve: SUM VII · DO NOT EXCEED IX',
      onSolve: () => {
        const st = this.room.interactives.find(i => i.id === 'sluice_valves');
        if (st) st.solved = true;
        this.story.setFlag('sluice_drained', true);
        this.audio.play('unlock');
        this.cutscene.camera.addTrauma(6, 1.0);
        this.onSluiceSolved?.();
      }
    });

    this.puzzles.registerPuzzle({
      id: 'ossuary_seal',
      type: 'rotating_rings',
      solution: [1, 0, 2],
      hintText: 'Illuminated inscription near the gate: II · I · III',
      onSolve: () => {
        const st = this.room.interactives.find(i => i.id === 'ossuary_seal');
        if (st) st.solved = true;
        this.room.ossuaryGate.open = true;
        this.story.setFlag('ossuary_gate_open', true);
        this.audio.play('unlock');
        this.cutscene.camera.addTrauma(9, 1.3);
        this.onOssuaryGateOpened?.();
      }
    });

    this.story.registerDialogue('prisoner_lore', {
      start: {
        speaker: 'CARVED PENITENT TABLET',
        text: '"We drowned the sluice at pressure VII, lest the pipes burst at X. Below, the Warden Malrik guards the Ossuary behind the Threefold Seal: II · I · III."',
        choices: [
          {
            text: 'Trace the Sluice Glyph (Gain +20 Fervor)',
            setsFlag: { read_sluice_lore: true },
            triggersEvent: { name: 'lore_fervor_gain', payload: { amount: 20 } },
            next: 'relic_note'
          },
          { text: 'Step away in silence', next: 'END' }
        ]
      },
      relic_note: {
        speaker: 'CARVED PENITENT TABLET',
        text: '"And remember, Penitent: Vespera\'s Needle draws blood swiftly, yet only a timed Parry breaks the iron-clad dead."',
        choices: [{ text: 'Rise and press onward', next: 'END' }]
      }
    });
  }

  bindDOM() {
    document.getElementById('puz-close')?.addEventListener('click', () => this.closeModal());
    addEventListener('keydown', e => {
      if (e.code === 'Escape' && this.activeModal) {
        this.closeModal();
      }
    });
  }

  isBlockingGameplay() {
    return this.activeModal !== null;
  }

  closeModal() {
    this.activeModal = null;
    document.getElementById('puzzle-modal')?.classList.add('hidden');
    document.getElementById('dialogue-box')?.classList.add('hidden');
  }

  openDialogue(treeId) {
    const node = this.story.startDialogue(treeId, 'start');
    if (!node) return;
    this.activeModal = 'dialogue';
    this.renderDialogueNode(node);
  }

  renderDialogueNode(node) {
    const box = document.getElementById('dialogue-box');
    const choicesEl = document.getElementById('dlg-choices');
    if (!node) {
      box.classList.add('hidden');
      this.activeModal = null;
      return;
    }
    document.getElementById('dlg-speaker').textContent = node.speaker;
    document.getElementById('dlg-text').textContent = node.text;
    choicesEl.innerHTML = '';
    node.choices.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.className = 'btn-g';
      btn.textContent = ch.text;
      btn.addEventListener('click', () => {
        this.audio.play('step');
        const next = this.story.choose(idx);
        this.renderDialogueNode(next);
      });
      choicesEl.appendChild(btn);
    });
    box.classList.remove('hidden');
  }

  openValvePuzzle() {
    this.activeModal = 'valve_puzzle';
    this.puzzles.interact('sluice_valves', this.story.inventory, this.story.flags);
    document.getElementById('puz-title').textContent = 'SUNKEN SLUICE VALVES';
    document.getElementById('puz-desc').textContent =
      'Align the three rusted brass conduits to reach Pressure VII. Exceeding IX ruptures the seal and resets the mechanism.';
    this.renderValveBody();
    document.getElementById('puzzle-modal').classList.remove('hidden');
  }

  renderValveBody() {
    const body = document.getElementById('puz-body');
    const status = document.getElementById('puz-status');
    const vg = this.valveGame;
    const total = vg.getTotal();

    body.innerHTML = '';
    const meter = document.createElement('div');
    meter.style.cssText = 'display:flex;justify-content:space-between;font-family:JetBrains Mono,monospace;font-size:12px;color:#d4af6a;border-bottom:1px solid rgba(212,175,106,0.25);padding-bottom:8px;';
    meter.innerHTML = `<span>CURRENT PRESSURE: <b>${total}</b> / 7</span><span>BURST LIMIT: 9</span>`;
    body.appendChild(meter);

    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px;';
    vg.valves.forEach((val, idx) => {
      const card = document.createElement('div');
      card.style.cssText = 'background:rgba(18,16,24,0.9);border:1px solid rgba(212,175,106,0.35);padding:10px;text-align:center;border-radius:3px;';
      card.innerHTML = `
        <div style="font-family:Cinzel,serif;font-size:11px;color:#cbbba4;margin-bottom:6px;">VALVE ${idx + 1}</div>
        <div style="font-family:JetBrains Mono,monospace;font-size:20px;color:#5eead4;margin-bottom:8px;">${val}</div>
        <div style="display:flex;justify-content:center;gap:6px;">
          <button class="btn-g" data-v="${idx}" data-d="-1">−</button>
          <button class="btn-g" data-v="${idx}" data-d="1">+</button>
        </div>`;
      row.appendChild(card);
    });
    body.appendChild(row);

    row.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = +btn.dataset.v;
        const delta = +btn.dataset.d;
        vg.adjust(idx, delta);
        this.audio.play(vg.burst ? 'guard' : 'step');
        if (vg.completed) {
          this.puzzles.submitAttempt('sluice_valves', vg.valves);
          status.textContent = 'SLUICE DRAINED — Relic Cache Unlocked (+1 Crimson Vial)!';
          setTimeout(() => this.closeModal(), 950);
        } else {
          status.textContent = vg.burst ? 'OVERPRESSURE (>IX)! Conduits reset to 0.' : '';
          this.renderValveBody();
        }
      });
    });
  }

  openRingPuzzle() {
    this.activeModal = 'ring_puzzle';
    this.puzzles.interact('ossuary_seal', this.story.inventory, this.story.flags);
    document.getElementById('puz-title').textContent = 'ANCIENT OSSUARY SEAL';
    document.getElementById('puz-desc').textContent =
      'Rotate the three engraved iron rings to match the torchlit cipher near the gate (II · I · III).';
    this.renderRingBody();
    document.getElementById('puzzle-modal').classList.remove('hidden');
  }

  renderRingBody() {
    const body = document.getElementById('puz-body');
    const status = document.getElementById('puz-status');
    const rg = this.ringGame;
    const numerals = ['I · MOON', 'II · ASH', 'III · CROWN'];

    body.innerHTML = '';
    const row = document.createElement('div');
    row.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:10px;';
    rg.rings.forEach((val, idx) => {
      const card = document.createElement('div');
      card.style.cssText = 'background:rgba(18,16,24,0.9);border:1px solid rgba(212,175,106,0.35);padding:12px 8px;text-align:center;border-radius:3px;';
      card.innerHTML = `
        <div style="font-family:Cinzel,serif;font-size:11px;color:#cbbba4;margin-bottom:8px;">RING ${idx + 1}</div>
        <div style="font-family:Cinzel,serif;font-size:13px;color:#f5d896;margin-bottom:10px;">${numerals[val]}</div>
        <button class="btn-g" data-r="${idx}">Rotate ↻</button>`;
      row.appendChild(card);
    });
    body.appendChild(row);

    status.textContent = '';
    row.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = +btn.dataset.r;
        rg.rotate(idx, 1);
        this.audio.play('step');
        if (rg.check()) {
          this.puzzles.submitAttempt('ossuary_seal', rg.rings);
          status.textContent = 'SEAL BROKEN — The Iron Portcullis Rises!';
          this.renderRingBody();
          setTimeout(() => this.closeModal(), 900);
        } else {
          this.renderRingBody();
        }
      });
    });
  }
}
