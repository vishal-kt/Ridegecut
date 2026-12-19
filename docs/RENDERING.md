# Ridgecut — Rendering Pipeline & Technical Notes

## 1. WebGLRenderer Configuration
Centralized exclusively inside `src/game/GameEngine.ts`:
- `antialias`: `!isSoftwareGl`
- `powerPreference`: `'high-performance'`
- `outputColorSpace`: `THREE.SRGBColorSpace`
- `toneMapping`: `THREE.ACESFilmicToneMapping`
- `toneMappingExposure`: `1.04` (tuned for golden-hour highlights without blowing out the trail or sky)
- `setPixelRatio`: capped by `preset.maxPixelRatio` (`1.0` Low / `1.25` Medium / `1.75` High; forced `1` on software WebGL)
- `shadowMap.enabled`: `preset.enableShadows && !isSoftwareGl`
- `shadowMap.type`: `THREE.PCFSoftShadowMap`
- `camera.near`: `0.08`, `camera.far`: `900` (strictly greater than sky dome radius `560`)

## 2. Golden-Hour Outdoor Lighting & Atmosphere
- **Sky Dome Shader** (`radius 560`, `BackSide`, `depthWrite: false`):
  - Cerulean alpine zenith (`#3f6f9e`) blending smoothly through mid-sky (`#8ab0cc`) to a warm golden-hour horizon haze (`#e2c6a2`).
  - Analytical sun disc & soft atmospheric Mie-like scattering halo aligned directly with the directional sunlight vector (`normalize(vec3(0.56, 0.34, -0.75))`).
- **Key Sun Light (`DirectionalLight`)**:
  - Color `#ffdca8`, intensity `2.25`, low-to-moderate late-afternoon elevation following the rider in world space.
  - Shadow frustum: `±38 m` around the rider, `near: 10`, `far: 220`, `bias: -0.0006`, `normalBias: 0.03`.
- **Ambient Fill (`HemisphereLight`)**:
  - Sky `#9ec2e6`, Ground `#4f4232`, intensity `0.94`.
- **Environment Reflections (IBL)**:
  - `RoomEnvironment` baked once via `PMREMGenerator` into `scene.environment` for realistic metallic response on Kashima fork stanchions, CNC stem, brake rotors, and handlebar sheen.
- **Fog (`THREE.FogExp2`)**:
  - Matched to the warm golden horizon tone (`#d8c2a5`), scaled by preset (`0.0072` Low / `0.0048` Medium / `0.0038` High) so near-field obstacles remain razor-sharp while distant ridges layer atmospherically.

## 3. PBR Textures & Color Spaces
- All **albedo/color** `CanvasTexture`s (and signage/bike computer canvases) use `THREE.SRGBColorSpace`.
- All **normal**, **bump**, and **roughness** maps use `THREE.NoColorSpace` (`Linear`).
- Trail, wood, terrain, rock, and bark normals are computed from procedural heightfields via a **Sobel 3×3 filter** (`createNormalMapFromHeightCanvas`), giving crisp micro-surface lighting under the low golden sun.
- Maximum anisotropy is capped at `Math.min(8, renderer.capabilities.getMaxAnisotropy())`.

## 4. Optional Post-Processing Pipeline
- Uses Three.js addons `EffectComposer`, `RenderPass`, `UnrealBloomPass`, and `OutputPass`.
- **Strictly gated**: enabled **only** when `!isSoftwareGl && preset.enablePostProcessing` (disabled on `Low` preset and on software WebGL renderers).
- `UnrealBloomPass` is intentionally restrained (`strength: 0.14` Medium / `0.18` High, `radius: 0.35`, `threshold: 0.92`) so only the golden sun halo and brightest specular glints softly bloom — zero glow washout or UI softening.
- On `Low` or `isSoftwareGl`, renders directly via `renderer.render(scene, camera)` with zero composer overhead.

## 5. Camera & Minimap Conventions
- **First-Person (default)**: rider eye position, cockpit attached to camera, smooth pitch/yaw/roll damping (`damp(a, b, lambda, dt)`), subtle terrain vibration & landing dip, modest speed FOV (`68° -> 79°`), controlled crash tumble.
- **Third-Person Chase (optional, `[C]` / HUD button / Settings)**: follows behind (`~3.4 m`) and slightly above (`~1.85 m`) the articulated MTB & rider with spring-damped lag, terrain-height collision pull-in via `sampleTrackAt`, speed FOV (`62° -> 72°`), and gentle crash pull-back.
- **Minimap**: bottom-left **softly rounded rectangular frame** (`rounded-xl`), **north-up orientation** matching world `+X / -Z` coordinates, displaying course polyline, green checkpoint dots, gold finish dot, and a rotating orange directional rider arrow.

## 6. Graphics Presets & Low-End Target
- Target baseline: **Intel Core i3-5005U, 4 GB RAM, integrated GPU**.
- `Low`: `DPR <= 1.0`, shadows off, post-processing off, `treeDensity: 0.42`, `understoryDensity: 0.35`, `propDensity: 0.5`, `maxParticles: 36`.
- `Medium`: `DPR <= 1.25`, `1024px` PCF soft shadows, subtle bloom, `treeDensity: 0.78`, `understoryDensity: 0.72`, `propDensity: 0.85`, `maxParticles: 72`.
- `High`: `DPR <= 1.75`, `1024px` PCF soft shadows, bloom + denser forest/understory (`1.0`), `maxParticles: 112`.
- React HUD updates are throttled (~12 Hz) and zero CSS `backdrop-filter` / `backdrop-blur` overlays are used over the active WebGL canvas.
