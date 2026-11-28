# ENGINE API

## `DevTools` & `PerformanceMonitor` (`js/engine/DevTools.js`)
- `DevTools.toggle()`: Toggles debug visualization (`F3` or `#b-debug`).
- `DevTools.drawDebugOverlay(ctx, { solids, actors, ladders, lights, bladeSegments })`: Draws solid/grate colliders, actor hurtboxes, active blade segments, ladder volumes, and light radii.
- `PerformanceMonitor.recordFrame(dt, stepMs)` / `getMemoryMB()`: Tracks rolling FPS, frame time, CPU step time, and JS heap usage.
