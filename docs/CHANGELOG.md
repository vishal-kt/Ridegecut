# Changelog

## Visual Upgrade Release — Golden-Hour Semi-Realistic Pass
- **Golden-Hour Lighting & Sky**: Added custom GLSL alpine sky dome shader with cerulean zenith, warm sunlit horizon haze, wispy cloud bands, and analytical sun disc + Mie scattering halo aligned with directional key light (`ACESFilmicToneMapping`, exposure `1.04`).
- **Distant Depth & Organic Forest**: Added 2 layered 360° vertex-colored mountain ridge rings, replaced uniform stacked cones with 3 organic ruffled multi-whorl conifer variants (`InstancedMesh`), added instanced alpine ferns, mossy fallen logs, perturbed boulders, and soft circular sunlit pollen motes.
- **PBR Texture Pipeline**: Upgraded trail, wood, and forest floor textures to 512px (256px for bark/rock/tire tread) with Sobel-generated `normalMap`s and calibrated `roughnessMap`s (`NoColorSpace`).
- **Trail & Race Dressing**: Added wooden bridge kick-plate curbs and diagonal cross-bracing, continuous orange race tape along chutes and outer berms, crisp 1024×128 gate banners, jump/turn chevron warning signs, and multi-part cheering spectators with arms and headwear.
- **Hero Cockpit & Third-Person Bike/Rider**: Upgraded first-person cockpit with braided hydraulic hoses, shifter pod, CNC stem bolts, headtube/top-tube peek, disc brake rotor & caliper, and rounded gloved hands. Added optional articulated third-person MTB + rider (`ThirdPersonBikeVisuals`).
- **Chase Camera, Units & Post-Processing**: Added optional spring-damped third-person chase camera (`C` key / HUD icon / Settings) with terrain-clearance pull-in; added `KM/H` / `MPH` unit toggle synced across HUD, stem GPS bike computer, and results screen; added softly rounded rectangular north-up minimap; added optional restrained `UnrealBloomPass` + `OutputPass` composer gated off on `Low` preset and software WebGL.
- **Documentation**: Added `docs/VISUAL_AUDIT.md`, `docs/ASSET_MANIFEST.md`, `docs/RENDERING.md`, and updated `docs/STATUS.md` and `docs/ASSET_CREDITS.md`.

## Initial Playable Baseline
- Complete first-person downhill MTB game with `Pine Ridge Run` and `Granite Chute`, deterministic physics & suspension, bunny hop, checkpoints, split timers, crash/respawn, medals, procedural Web Audio SFX, Gamepad/mouse/touch controls, and `localStorage` persistence.
