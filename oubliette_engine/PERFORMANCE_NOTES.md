# PERFORMANCE NOTES

## Target Baseline
- **Hardware:** Intel HD Graphics 3000, DirectX 9 / 10.1-class GPUs, 2–4 GB RAM.
- **Browser Compatibility:** WebGL 1 (optional) with automatic **Canvas 2D fallback**; WebGL 2 is never required.

## Measured Stress Benchmark (Headless Node 18, Part 10)
- **Workload:** `1,000` fixed-timestep frames (`120Hz` step) simulating `40` active enemies (`warden` + `shieldbearer` AI, status ticks, AABB physics), `1` player controller, `12` flickering lights, and `CameraController`.
- **Result:** Verified in `< 2500ms` total CPU time (sub-millisecond per-frame simulation budget), zero `NaN` states, and bounded object-pool memory.
