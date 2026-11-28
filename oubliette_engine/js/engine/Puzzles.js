// Part 8: Reusable Environmental Puzzle & Inventory Combination Framework
export const PUZZLE_STATES = {
  UNDISCOVERED: 'undiscovered',
  AVAILABLE: 'available',
  ACTIVE: 'active',
  SOLVED: 'solved',
  FAILED: 'failed',
  RESET: 'reset'
};

export class PuzzleManager {
  constructor() {
    this.puzzles = new Map();
    this.recipes = []; // [{ a, b, result }]
    this.discoveredClues = new Set();
  }

  registerRecipe(itemA, itemB, resultItem) {
    this.recipes.push({ a: itemA, b: itemB, result: resultItem });
  }

  combineItems(inventory, itemA, itemB) {
    const match = this.recipes.find(
      r => (r.a === itemA && r.b === itemB) || (r.a === itemB && r.b === itemA)
    );
    if (!match) return { ok: false, reason: 'No combination exists.' };
    const idxA = inventory.indexOf(itemA);
    const idxB = inventory.indexOf(itemB);
    if (idxA === -1 || idxB === -1 || (itemA === itemB && inventory.filter(x => x === itemA).length < 2)) {
      return { ok: false, reason: 'Missing required items.' };
    }
    inventory.splice(inventory.indexOf(itemA), 1);
    inventory.splice(inventory.indexOf(itemB), 1);
    inventory.push(match.result);
    return { ok: true, result: match.result };
  }

  registerPuzzle(cfg) {
    const p = {
      id: cfg.id,
      type: cfg.type, // 'symbol_sequence' | 'rotating_rings' | 'valve_pressure' | 'light_route' | 'key_lock'
      state: cfg.state || PUZZLE_STATES.AVAILABLE,
      requirements: cfg.requirements || [], // item IDs or world flags
      clueRefs: cfg.clueRefs || [],
      hintText: cfg.hintText || '',
      solution: cfg.solution,
      onSolve: cfg.onSolve || null,
      onFail: cfg.onFail || null,
      onReset: cfg.onReset || null
    };
    this.puzzles.set(p.id, p);
    return p;
  }

  discoverClue(clueId) {
    this.discoveredClues.add(clueId);
  }

  interact(id, inventory = [], worldFlags = {}) {
    const p = this.puzzles.get(id);
    if (!p) return { ok: false, reason: 'Unknown puzzle.' };
    if (p.state === PUZZLE_STATES.SOLVED) return { ok: true, alreadySolved: true, puzzle: p };

    for (const req of p.requirements) {
      if (!inventory.includes(req) && !worldFlags[req]) {
        return {
          ok: false,
          locked: true,
          missing: req,
          hint: p.hintText,
          cluesKnown: p.clueRefs.filter(c => this.discoveredClues.has(c))
        };
      }
    }

    p.state = PUZZLE_STATES.ACTIVE;
    return { ok: true, puzzle: p };
  }

  submitAttempt(id, input) {
    const p = this.puzzles.get(id);
    if (!p || p.state === PUZZLE_STATES.SOLVED) return { solved: p?.state === PUZZLE_STATES.SOLVED };

    let matched = false;
    if (p.type === 'symbol_sequence' || p.type === 'rotating_rings') {
      matched = Array.isArray(input) && Array.isArray(p.solution) &&
        input.length === p.solution.length &&
        input.every((v, i) => v === p.solution[i]);
    } else if (p.type === 'valve_pressure') {
      const sum = Array.isArray(input) ? input.reduce((acc, v) => acc + v, 0) : input;
      matched = sum === p.solution;
    } else if (p.type === 'light_route' || p.type === 'key_lock') {
      matched = input === p.solution || (typeof p.solution === 'function' && p.solution(input));
    }

    if (matched) {
      p.state = PUZZLE_STATES.SOLVED;
      p.onSolve?.(p);
      return { solved: true, puzzle: p };
    }

    p.state = PUZZLE_STATES.FAILED;
    p.onFail?.(p);
    return { solved: false, puzzle: p };
  }

  resetPuzzle(id) {
    const p = this.puzzles.get(id);
    if (!p || p.state === PUZZLE_STATES.SOLVED) return;
    p.state = PUZZLE_STATES.RESET;
    p.onReset?.(p);
    p.state = PUZZLE_STATES.AVAILABLE;
  }

  exportState() {
    const states = {};
    for (const [id, p] of this.puzzles.entries()) states[id] = p.state;
    return { states, clues: [...this.discoveredClues] };
  }

  importState(saved) {
    if (!saved) return;
    if (saved.states) {
      for (const [id, st] of Object.entries(saved.states)) {
        const p = this.puzzles.get(id);
        if (p) p.state = st;
      }
    }
    if (Array.isArray(saved.clues)) {
      this.discoveredClues = new Set(saved.clues);
    }
  }
}
