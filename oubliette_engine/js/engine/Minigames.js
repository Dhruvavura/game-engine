// Part 8: Reusable Interactive Puzzle Minigames
// Temporarily takes input focus, validates deterministic state, and returns control cleanly.

export class RotatingRingMinigame {
  constructor({ ringCount = 3, symbolsPerRing = 3, solution = [1, 2, 0] }) {
    this.rings = new Array(ringCount).fill(0);
    this.symbolsPerRing = symbolsPerRing;
    this.solution = solution;
    this.completed = false;
  }

  rotate(index, delta = 1) {
    if (this.completed || index < 0 || index >= this.rings.length) return;
    this.rings[index] = (this.rings[index] + delta + this.symbolsPerRing) % this.symbolsPerRing;
  }

  check() {
    this.completed = this.rings.every((v, i) => v === this.solution[i]);
    return this.completed;
  }
}

export class ValveBalanceMinigame {
  constructor({ valveCount = 3, targetPressure = 7, maxSafe = 9 }) {
    this.valves = new Array(valveCount).fill(0); // each 0..5
    this.targetPressure = targetPressure;
    this.maxSafe = maxSafe;
    this.burst = false;
    this.completed = false;
  }

  adjust(index, delta) {
    if (this.completed || index < 0 || index >= this.valves.length) return;
    this.valves[index] = Math.max(0, Math.min(5, this.valves[index] + delta));
    const total = this.getTotal();
    if (total > this.maxSafe) {
      this.burst = true;
      this.valves.fill(0); // Safe reset prevents soft-lock
    } else {
      this.burst = false;
      this.completed = total === this.targetPressure;
    }
  }

  getTotal() {
    return this.valves.reduce((a, b) => a + b, 0);
  }
}

export class LightRouteMinigame {
  // Simple 1D/grid node rotation puzzle: every node in path must match targetOrientation
  constructor({ targetOrientations = [1, 2, 1] }) {
    this.nodes = new Array(targetOrientations.length).fill(0);
    this.target = targetOrientations;
    this.completed = false;
  }

  rotateNode(index) {
    if (this.completed || index < 0 || index >= this.nodes.length) return;
    this.nodes[index] = (this.nodes[index] + 1) % 4;
    this.completed = this.nodes.every((v, i) => v === this.target[i]);
  }
}
