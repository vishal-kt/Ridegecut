# Ridgecut — Visual & Technical Audit (Phase 0 Baseline)

## 1. Existing Architecture & Rendering Stack
- **Renderer**: Direct **Three.js** (`WebGLRenderer`) mounted inside a single React `GameCanvas` shell (`useEffect(..., [])` + refs), decoupled from React renders.
- **Physics & Core**: Pure TypeScript deterministic fixed-timestep (`1/60s`) physics in `src/game/bike/` and `src/game/core/`, verified by 9 `node:test` unit tests (`npx --yes tsx --test src/game/core/bike.test.ts`).
- **Environment Lighting**: `RoomEnvironment` PMREM + `HemisphereLight` + shadow-casting `DirectionalLight` following the rider (`PCFSoftShadowMap`, `ACESFilmicToneMapping`, exposure `1.08`).
- **Assets**: 100% procedural original geometry, `CanvasTexture` surfaces, and Web Audio synthesis. Zero external 404 GLB/texture fetches.
- **Software WebGL Guard**: `detectSoftwareGl()` disables shadows/antialias/post-processing on SwiftShader/llvmpipe and paces frames via `afterDraw()`.

## 2. Baseline Visual Evidence
Captured from the running baseline app prior to the visual upgrade:
- `.playwright-cli/r2-title.png` — Main menu overlooking `START` arch on `Pine Ridge Run`.
- `.playwright-cli/r2-riding.png` — First-person riding view down the start chute.
- `.playwright-cli/r2-pause.png` — Pause menu over frozen game frame.

## 3. Identified Primitive Placeholders & Visual Gaps (Prioritized)
1. **Sky, Atmosphere & Distant Depth (High)**
   - Flat bluish-grey gradient sky without sunlit golden-hour warmth, sun disc/halo, or soft horizon scattering.
   - Missing distant mountain ridge silhouettes; background ends abruptly at the terrain skirt and fog line.
2. **Forest Trees & Trailside Understory (High)**
   - Conifers built from plain stacked 7-sided `ConeGeometry` tiers — noticeably low-poly and uniform in silhouette.
   - No understory (ferns, alpine shrubs, mossy fallen logs), creating a bare valley floor between trunks.
3. **Terrain & Trail PBR Material Pipeline (High)**
   - 256px procedural `CanvasTexture`s use albedo + bump only; missing Sobel-derived `normalMap` and calibrated `roughnessMap` (`NoColorSpace`).
   - Limited shoulder blending and coarse rock/bark texture resolution.
4. **Hero First-Person Cockpit (High)**
   - Gloves use blocky `BoxGeometry` palms/knuckles.
   - Missing braided hydraulic brake hoses/cables (`TubeGeometry`), shifter pod, machined dual-crown fork bolts/faceplate, headtube/top-tube peek, front disc brake rotor & caliper, and rounded articulated fingers/wrists.
5. **Optional Third-Person Bike & Rider + Chase Camera (High)**
   - No third-person chase camera (`C` key) or articulated rider+bike model existed.
6. **Trailside Race Dressing & Signage (Medium)**
   - Wooden bridges lack side kick-plate curbs and diagonal cross-bracing.
   - Course stakes have single-sided flags without continuous alpine race tape/wooden safety rails around outer corners/start/finish chutes.
   - No chevron warning signs ahead of kicker ramps and tight berms.
   - Spectators use basic 3-part cylinders/spheres without shoulders/arms or headwear variation.
7. **Post-Processing & Color Grade (Medium)**
   - No optional subtle `UnrealBloomPass` + `OutputPass` composer (must stay gated off on `Low` preset and `isSoftwareGl`).
8. **HUD Polish (Medium)**
   - Minimap is circular instead of a crisp softly rounded rectangular frame.
   - Missing `km/h` / `mph` speed unit toggle synced across HUD, stem GPS bike computer, and results screen.
   - Missing compact camera-mode `[C]` toggle button in the top-right utility bar.

## 4. Preserved Gameplay & Functional Systems (Do Not Break)
- Keyboard (`WASD`/Arrows, `Space` hop, `R` restart, `Esc`/`P` pause, `M` mute, `F3` telemetry), mouse analog steering, Gamepad API, and touch controls.
- Fixed-timestep bike dynamics, slope gravity, surface grip (`dirt`, `gravel`, `rock`, `wood`, `mud`), banking, spring-damper front/rear suspension, coyote/buffer bunny hop, crash/respawn invulnerability.
- Sequential checkpoint gates, split timers, finish detection, medals, and `localStorage` settings/records persistence.
- `Pine Ridge Run` and `Granite Chute` course definitions.

## 5. Prioritized Upgrade Plan
1. Update config, settings (`cameraMode`, `speedUnit`), keybindings (`C`), presets (`enablePostProcessing`, `bloomStrength`, `understoryDensity`), and input edges.
2. Upgrade procedural textures to 512px PBR sets with Sobel `normalMap`, `roughnessMap`, tire tread, and warning sign generator; sync `drawBikeComputer` with `speedUnit`.
3. Upgrade `TrackBuilder`: PBR maps, bridge curbs/trusses, continuous race tape/wooden barrier rails, warning chevron signs, refined spectator silhouettes.
4. Upgrade `EnvironmentBuilder`: golden-hour sky shader + sun disc/halo, 2 layered 360° mountain ridge rings, 3 organic ruffled conifer variants, instanced ferns/shrubs/fallen logs, drifting sunlit pollen motes.
5. Upgrade `BikeVisuals`: hero sculpted first-person cockpit + new articulated `ThirdPersonBikeVisuals` (sloping frame, shock, rotating knobby wheels, turning fork, rider + backpack + DH helmet/goggles).
6. Upgrade `BikeCamera`: default first-person + optional spring-damped third-person chase camera with terrain clearance pull-in.
7. Wire `GameEngine` (camera mode switch, guarded `EffectComposer` bloom + `OutputPass`), rectangular `Minimap`, `HUD`, `SettingsMenu`, `ResultsScreen`, and `App`.
8. Unit tests (`bike.test.ts`), `compile_applet`, `lint_applet`, and live `playwright-cli` Round 3 visual QA captures.
