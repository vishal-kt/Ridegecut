# Ridgecut

Original browser-based, first-person downhill mountain biking game built with **React**, **TypeScript**, **Tailwind CSS**, and **Three.js**.

## Features
- **Custom Downhill MTB Physics:** Fixed `1/60 s` timestep with slope gravity, pedaling, front/rear braking, aerodynamic drag, rolling resistance, speed-sensitive analog steering, bike lean, front/rear spring-damper suspension, bunny hops, ramps, landings, and crash recovery.
- **Two Forested Courses:** **Pine Ridge Run** (960 m flow singletrack) and **Granite Chute** (880 m steep technical chute) with dirt, gravel, rock, wood, and mud surfaces, banked berms, timber bridges, kicker ramps, checkpoints, and finish arches.
- **First-Person Cockpit & HUD:** Animated hydroformed handlebars, lock-on grips, brake levers, compressing fork sliders, gloved hands/forearms, live stem-mounted bike computer, circular trail minimap, and corner-anchored racing HUD.
- **Procedural World & Audio:** Zero external asset 404s — instanced multi-tier pine forest, boulders, flags, crowd silhouettes, procedural `CanvasTexture` PBR materials, and Web Audio API sound synthesis (freewheel ticks, tire/gravel roll, wind, impacts, crashes, checkpoints, finish fanfare).
- **Controls & Accessibility:** Keyboard (`WASD` / Arrows, `Space` hop, `R` restart, `Esc`/`P` pause, `M` mute, `F3` telemetry), Gamepad API, optional mouse analog steering, mobile touch controls, EN/ES/FR/DE languages, and Low/Medium/High graphics presets tuned for integrated GPUs.
- **Local Persistence:** Settings, personal best times, and top runs stored in `localStorage`.

## Development & Verification
```bash
npm run dev          # Start dev server on port 3000
npm run lint         # Type-check with tsc --noEmit
npm run build        # Production build to dist/
npx tsx --test src/game/core/bike.test.ts   # Run pure physics & state unit tests
```

Append `?autostart=1` to skip the title menu and drop straight onto the trail.

## Documentation
- `docs/STATUS.md` — Phase gate completion status & verification summary
- `docs/PHYSICS_NOTES.md` — Bike dynamics, surface grip, suspension & collision model
- `docs/ASSET_CREDITS.md` — Procedural asset inventory & library licenses
- `CHANGELOG.md` — Milestone history
