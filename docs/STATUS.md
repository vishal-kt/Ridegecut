# Ridgecut — Project Status & Verification

## Current Phase
**Visual Upgrade Specification — Implemented & Verified (Round 4)**

## Completed Milestones
- **Baseline Playable Game (Phases 0–11)**: Complete first-person downhill MTB simulator with 2 courses (`Pine Ridge Run`, `Granite Chute`), pure fixed-timestep physics, spring-damper suspension, bunny hop, checkpoints, split timers, crash/respawn, medals, Web Audio SFX, Gamepad/touch/mouse steer, and `localStorage` persistence.
- **Visual Upgrade Pass**:
  - **Phase 0**: Baseline visual & technical audit (`docs/VISUAL_AUDIT.md`, `docs/ASSET_MANIFEST.md`, `docs/RENDERING.md`).
  - **Phase 1 & 6**: Golden-hour alpine sky dome shader with sun disc/halo, cool-vs-warm `HemisphereLight` + `DirectionalLight`, `RoomEnvironment` PMREM reflections, `ACESFilmicToneMapping` (`1.04` exposure), fog matched to horizon, and optional `EffectComposer` + restrained `UnrealBloomPass` + `OutputPass` (gated **off** on `Low` preset and software WebGL).
  - **Phase 2**: Upgraded 512px procedural PBR texture sets (trail, wood planks, forest floor) and 256px bark/rock/tire sets with Sobel-generated `normalMap`s and calibrated `roughnessMap`s (`NoColorSpace`). Blended gravel/pine shoulders and cupped trail cross-section.
  - **Phase 3**: Hero sculpted first-person DH cockpit (35mm riser bar, CNC stem + faceplate bolts + top cap, headtube/top-tube peek, braided hydraulic brake hoses, right-hand shifter pod, Kashima dual-crown fork + lower seals/arch/thru-axle, disc rotor & caliper, live stem GPS synced to `speedUnit`, rounded gloved hands with knuckles/fingers/cuffs/forearms).
  - **Phase 4**: 2 layered 360° distant mountain ridge rings with atmospheric vertex-color gradients, 3 organic ruffled multi-whorl conifer variants (`InstancedMesh`), instanced alpine ferns & mossy fallen logs, perturbed rock/boulder geometry, wooden bridge curbs & diagonal cross-braces, continuous orange race tape, crisp 1024×128 gate banners, warning chevron/jump signs, multi-part cheering spectators, and soft circular golden-hour pollen motes.
  - **Phase 5**: Optional **third-person chase camera (`C` key / HUD icon / Settings)** with spring-damped lag, terrain-height collision pull-in, and complete articulated MTB + Rider rig (`ThirdPersonBikeVisuals`). First-person remains the default.
  - **Phase 7**: Crisp softly rounded **rectangular north-up minimap** (`rounded-xl`, rotating orange directional rider arrow), **`KM/H` / `MPH` speed unit toggle** synced across HUD, stem GPS bike computer, and results screen, plus top-right camera mode icon button.

## Verification Results
- **Unit Tests (`npx --yes tsx --test src/game/core/bike.test.ts`)**: **11/11 PASS** (includes camera toggle edge trigger, speed unit conversion, and preset gating).
- **Production Build (`compile_applet` / `vite build`)**: **PASS**
- **Type Check (`lint_applet` / `tsc --noEmit`)**: **PASS**
- **Headless Browser QA (`playwright-cli`, Chromium `1280×720`)**:
  - Screenshots verified: `.playwright-cli/r4-title.png`, `.playwright-cli/r4-fp.png`, `.playwright-cli/r4-tp.png` (and earlier `r3-pause.png`).
  - Console errors: **0**, warnings: **0**.
  - Verified live: golden-hour sky/sun halo, layered mountain ridges, crisp `START` banner, upgraded first-person cockpit + live stem computer, third-person bike+rider chase camera (`C`), rectangular north-up minimap, and camera toggle icon.

## Known Limitations & Hardware Caveat
- **Target Low-End Hardware**: Cloud browser QA runs under headless Chromium with software WebGL (SwiftShader). **Real-hardware FPS on the target Intel Core i3-5005U (4 GB RAM, integrated graphics) has not been benchmarked**; the `Low` preset disables shadows, antialiasing, and post-processing bloom and reduces instanced tree/understory density specifically for integrated GPUs.
- **Asset Sourcing**: All 3D models, PBR maps, and SFX are 100% original procedural assets rather than imported external GLB/HDRI files. This guarantees zero 404 errors, clear IP ownership, and lightweight bundles while achieving a crisp semi-realistic stylized-alpine look. Further photorealism would require licensed external PBR GLB packs audited for file size and draw-call impact.
