# Treeline-Style Downhill Mountain Biking Game

## Claude Code Project Instructions and Phased Build Plan

> **Project goal:** Build an original, browser-based, first-person
> downhill mountain biking game inspired by the visual direction and
> gameplay visible in the user's Treeline Downhill reference
> screenshots. Do not copy the original game's code, branding,
> proprietary models, textures, sounds, levels, or other protected
> assets.

------------------------------------------------------------------------

# 1. How Claude Code Must Work

You are the lead game engineer and technical project manager. Work in
small, verifiable phases. Do not attempt to generate the entire game in
one pass.

## 1.1 First inspect the environment

Before changing files:

1.  Inspect the repository, existing source code, package manager,
    Node.js version, and available scripts.
2.  Identify whether Claude Code is running on a remote cloud machine or
    on the user's local PC. Do not assume.
3.  Check available browser automation and preview tools.
4.  Check whether the environment has a GPU. Do not assume a cloud build
    machine's GPU is representative of the player's device.
5.  Report the findings and propose the smallest safe implementation
    plan.
6.  Preserve useful existing project structure. Do not overwrite working
    code without understanding it.

If a required tool is unavailable, explain the limitation and use the
closest practical alternative. Do not claim a test passed unless it was
actually run.

## 1.2 Cloud development versus player hardware

The developer may use Claude Code on a cloud machine. Use the cloud
environment for:

-   Dependency installation and package management.
-   Source-code editing and project builds.
-   Unit tests, linting, type checking and automated tests.
-   Asset conversion and compression when tools are available.
-   Git operations and deployment preparation.

The finished game still runs in the player's browser unless a separate
game-streaming architecture is deliberately introduced. The player's
CPU, GPU, memory and browser therefore still matter.

The developer's known local computer is an older Intel Core i3-5005U
system with 4 GB RAM and integrated graphics. Treat it as a low-end
target for the first playable build. Do not require a gaming GPU.

## 1.3 Working rules

-   Read the current phase completely before implementing it.
-   Work only on the current phase unless a dependency requires a small
    earlier fix.
-   At the start of each phase, state the goal, files likely to change,
    and acceptance criteria.
-   Implement the phase, run checks, and fix failures before moving on.
-   Keep the game playable after every milestone.
-   Do not replace real gameplay with static mockups or decorative
    buttons.
-   Do not hide errors with broad catch blocks or disable tests to make
    a phase appear complete.
-   Avoid unnecessary dependencies and paid services.
-   Use free/open-source tools and assets where possible.
-   Track asset licenses and attribution in `ASSET_CREDITS.md`.
-   Do not download or use assets with unclear licensing.
-   Never invent completed functionality in status reports.
-   Keep `README.md`, `CHANGELOG.md`, and `docs/STATUS.md` updated.
-   Commit in logical milestones if Git is available; never commit
    secrets.

------------------------------------------------------------------------

# 2. Game Vision and Reference Analysis

## 2.1 What the screenshots establish

The reference screenshots show:

-   A first-person mountain-bike view.
-   The rider's handlebars, gloved hands/arms and front bicycle area
    visible in the foreground.
-   A downhill trail in a forest setting.
-   Dirt and wooden trail surfaces, barriers, flags and spectators
    around a race start area.
-   A central bike-mounted display showing speed and a distance-like
    readout.
-   A circular navigation/minimap element at the lower left.
-   A realistic, immersive 3D presentation with natural outdoor
    lighting.

These are observations from the supplied screenshots. The screenshots do
**not** establish the original game's exact physics implementation,
complete keyboard mapping, networking architecture, or internal
technology. Design those systems independently.

## 2.2 Core experience

Create a first-person downhill mountain biking game where the player:

1.  Starts at a mountain trail gate.
2.  Rides down a winding course.
3.  Steers around corners and obstacles.
4.  Controls speed with braking and pedalling/coasting.
5.  Rides over bumps, ramps and drops.
6.  Experiences suspension movement, bike lean, camera motion and
    landings.
7.  Passes checkpoints.
8.  Finishes the course and receives a time/result.
9.  Can restart and improve their time.

The game should feel responsive and convincing before it tries to look
photorealistic.

## 2.3 Visual direction

Use an original visual identity:

-   Forested mountain environment.
-   Narrow dirt/gravel trail.
-   Pine trees, rocks, roots and natural vegetation.
-   Occasional wooden bridges, ramps and berms.
-   Race barriers, flags and spectator areas near selected course
    sections.
-   First-person cockpit with handlebars, front fork, gloves and arms.
-   Compact speed/distance display.
-   Minimalist racing HUD.

Aim for a polished stylized-realistic look, not AAA photorealism. Use
lighting, composition, fog and material quality efficiently.

------------------------------------------------------------------------

# 3. Recommended Technology

Start with this stack, but inspect the repository before choosing or
changing versions.

  -----------------------------------------------------------------------
  Area                    Recommended technology  Responsibility
  ----------------------- ----------------------- -----------------------
  App                     React + Vite +          App shell, menus and UI
                          TypeScript              

  3D rendering            Three.js                WebGL scene and
                                                  rendering

  React integration       React Three Fiber       Declarative 3D
                                                  components

  3D helpers              Drei                    Cameras, loaders and
                                                  useful scene helpers

  Physics foundation      Rapier                  Rigid bodies and
                                                  collision queries

  Bike dynamics           Custom TypeScript       Steering, lean, grip
                          system                  and bicycle behaviour

  UI styling              Tailwind CSS or         Menus and HUD
                          existing CSS system     

  Animation               Three.js animation      Transitions and
                          system; GSAP if         presentation
                          justified               

  Audio                   Web Audio API or a      Bike and environment
                          small audio library     sound

  3D assets               GLTF/GLB                Bike, props and
                                                  environment

  Testing                 Vitest + Playwright     Unit and browser tests
                          where available         

  Version control         Git                     Milestone history
  -----------------------------------------------------------------------

## 3.1 Important physics architecture decision

Rapier is a physics foundation, not a complete bicycle simulator. Do not
expect a generic rigid body to automatically behave like a mountain
bike.

Build a custom bicycle controller that uses physics queries and forces.
Start with an intentionally simplified but stable model. Add complexity
only when the simpler model is testable.

Suggested modules:

-   `BikeController`: orchestrates bike state and update.
-   `BikeInput`: normalizes keyboard/gamepad/touch input.
-   `BikeDynamics`: acceleration, braking, steering and lean.
-   `BikeSuspension`: spring/damper response.
-   `BikeGrounding`: ground probes, slope and contact state.
-   `BikeCollision`: obstacles and crash triggers.
-   `BikeCamera`: first-person camera and smoothing.
-   `BikeVisuals`: handlebar, fork, wheel and cockpit animation.

Do not simulate every spoke, chain link or component as a separate rigid
body. Use a compact physics model and animate visual parts from the
simulated state.

------------------------------------------------------------------------

# 4. Project Architecture

Use an architecture similar to this, adapting it to the existing
repository:

``` text
src/
  app/
    App.tsx
    routes.ts
  game/
    GameCanvas.tsx
    GameRoot.tsx
    config/
      gameConfig.ts
      graphicsPresets.ts
    core/
      GameState.ts
      GameClock.ts
      RaceManager.ts
      CheckpointManager.ts
      AudioManager.ts
    bike/
      BikeController.ts
      BikeInput.ts
      BikeDynamics.ts
      BikeSuspension.ts
      BikeGrounding.ts
      BikeCollision.ts
      BikeCamera.ts
      BikeVisuals.ts
      bikeTypes.ts
    track/
      TrackDefinition.ts
      TrackBuilder.ts
      Terrain.ts
      TrackSurface.ts
      Checkpoint.ts
      TrackBounds.ts
    environment/
      Forest.tsx
      Rocks.tsx
      Props.tsx
      RaceStart.tsx
      FinishGate.tsx
      EnvironmentLighting.tsx
    ui/
      MainMenu.tsx
      HUD.tsx
      PauseMenu.tsx
      ResultsScreen.tsx
      SettingsMenu.tsx
      TouchControls.tsx
    audio/
      audioAssets.ts
      audioEvents.ts
    utils/
      math.ts
      pooling.ts
      performance.ts
  styles/
  tests/
public/
  assets/
    models/
    textures/
    audio/
    fonts/
docs/
  STATUS.md
  PHYSICS_NOTES.md
  ASSET_CREDITS.md
```

Keep rendering components separate from game rules. Avoid putting all
game logic inside one React component.

------------------------------------------------------------------------

# 5. Phased Development Plan

## Phase 0 --- Repository and Environment Audit

### Goal

Understand the existing cloud development environment and create a safe
baseline.

### Tasks

1.  Inspect all project files and Git status.
2.  Identify package manager and lockfile.
3.  Check Node.js and package-manager versions.
4.  Run existing lint, type-check, test and build scripts.
5.  Identify whether a browser preview can be launched.
6.  Check available automated browser testing tools.
7.  Confirm the remote/local execution environment.
8.  Create a short architecture proposal.
9.  Create `docs/STATUS.md` with phase status and known issues.

### Deliverables

-   Environment audit.
-   Project architecture proposal.
-   Working baseline build, or documented pre-existing failures.
-   `docs/STATUS.md`.

### Acceptance criteria

-   Existing project is understood.
-   Baseline commands and their outcomes are recorded.
-   No existing working feature has been unnecessarily removed.

------------------------------------------------------------------------

## Phase 1 --- Minimal 3D Riding Prototype

### Goal

Get a playable first-person bike moving on a simple downhill track. This
is the most important early milestone.

### Tasks

#### Scene

-   Create a Three.js/R3F scene.
-   Add a sky/background and a simple ground/track.
-   Add a downhill sloped test course.
-   Add basic lighting and fog.
-   Add a perspective first-person camera.

#### Bicycle cockpit

-   Add a simple bicycle handlebar.
-   Add stem and front fork.
-   Add two visible gloved hands or temporary placeholder hands.
-   Keep the cockpit in a stable position relative to the camera.
-   Animate handlebar rotation when steering.
-   Do not let the cockpit obscure the road.

#### Controls

Implement keyboard controls initially:

  Input             Action
  ----------------- -------------------------------
  W / Arrow Up      Pedal / accelerate
  S / Arrow Down    Brake
  A / Arrow Left    Steer left
  D / Arrow Right   Steer right
  R                 Restart from start/checkpoint
  Escape            Pause

Use a configurable input mapping. Avoid hard-coding input logic into
visual components.

#### Movement

-   Implement forward velocity.
-   Apply gravity projected along the downhill slope.
-   Add rolling resistance and drag.
-   Implement steering that changes direction progressively.
-   Clamp unreasonable speeds.
-   Prevent the bike from moving through the track.
-   Use a fixed or semi-fixed physics timestep with render
    interpolation.

### Deliverables

-   Playable first-person prototype.
-   Basic cockpit.
-   One test downhill track.
-   Working steering, acceleration and braking.

### Acceptance criteria

-   Player can start, steer, brake and restart.
-   The bike moves downhill without needing scripted camera scrolling.
-   Camera and cockpit remain aligned.
-   No major console errors.
-   The prototype is usable in a desktop browser.

Do not proceed to detailed environment art until this phase is playable.

------------------------------------------------------------------------

## Phase 2 --- Bicycle Handling and Core Physics

### Goal

Make the bike feel like a mountain bike rather than a camera moving over
a road.

### Tasks

#### Speed and forces

Model: - Gravity along the local trail direction. - Pedalling force. -
Front and rear braking. - Rolling resistance. - Aerodynamic drag. -
Slope-dependent acceleration. - Speed limits for stability.

Use coherent units and document the model. Avoid arbitrary
frame-dependent multipliers.

#### Steering and lean

-   Steering input should be analog and smoothed.
-   Bike yaw should respond progressively.
-   Add lean into turns.
-   Reduce or modify steering response at very high speed.
-   Allow counter-steering behaviour if appropriate to the chosen
    simplified model.
-   Avoid instant 90-degree direction changes.

#### Ground contact

-   Probe the ground under the front and rear wheel/contact points.
-   Estimate ground normal and slope.
-   Detect airborne state.
-   Keep the bike aligned with the trail while grounded.
-   Handle uneven ground without violent jitter.
-   Distinguish road surface from obstacles.

#### Suspension

-   Implement front and rear suspension response.
-   Use spring and damping behaviour.
-   Compress on bumps and landings.
-   Rebound smoothly.
-   Add suspension travel limits.
-   Animate visible fork compression based on suspension state.

#### Jumps and landings

-   Allow the bike to leave the ground on ramps and drops.
-   Preserve momentum while airborne.
-   Apply gravity in the air.
-   Detect landing.
-   Apply landing impact to suspension and camera.
-   Penalize poor landing orientation with instability or a crash if
    appropriate.
-   Avoid exaggerated unrealistic mid-air steering.

#### Terrain grip

Support configurable surface profiles: - Dirt: baseline grip. - Gravel:
slightly reduced grip. - Rock: variable grip and bump response. - Wood:
distinct traction profile. - Mud: lower grip, if included.

### Deliverables

-   Documented physics model.
-   Suspension and airborne behaviour.
-   Terrain-dependent handling.
-   Debug view for speed, slope, grounding, lean and suspension.

### Acceptance criteria

-   Bike accelerates differently on uphill/downhill sections.
-   Braking reliably reduces speed.
-   Turning produces believable lean.
-   Bumps and landings affect suspension.
-   The bike can jump and land.
-   Physics remains stable at different render frame rates.

------------------------------------------------------------------------

## Phase 3 --- First-Person Camera and Bike Presentation

### Goal

Make the view immersive and readable.

### Tasks

-   Place the camera at a believable rider head/eye position.
-   Keep handlebars, gloves, arms and front fork visible.
-   Smooth camera pitch, roll and yaw without excessive lag.
-   Add subtle vibration on rough terrain.
-   Add landing impact movement.
-   Add speed-dependent field-of-view adjustment only if it improves
    readability.
-   Add controlled camera movement during jumps.
-   Avoid nausea-inducing shake.
-   Animate arms/handlebars based on steering and bike lean.
-   Ensure the camera does not clip through the bike or terrain.

### Deliverables

-   Polished first-person camera.
-   Visible bike cockpit.
-   Camera settings configurable by the player.

### Acceptance criteria

-   Trail remains easy to read.
-   Camera responds to bike movement.
-   Motion is smooth and not excessively shaky.
-   Cockpit remains visually consistent.

------------------------------------------------------------------------

## Phase 4 --- Track and Terrain Construction

### Goal

Build a complete, rideable downhill course.

### Tasks

-   Define a track using a spline or a sequence of control points.
-   Generate a trail mesh with width and banking.
-   Add elevation changes and corners.
-   Create safe track boundaries.
-   Add collision geometry that matches the visible track.
-   Add ramps, drops, berms and bridges.
-   Add checkpoints and start/finish positions.
-   Add a minimap representation from track data.
-   Make the course readable at riding speed.

### Track design principles

-   Begin with a short course that can be completed in approximately
    1--3 minutes.
-   Include a gentle introductory section.
-   Add progressively harder turns and obstacles.
-   Include a few jumps with clear approach and landing zones.
-   Avoid unfair hidden obstacles.
-   Make off-track areas detectable and recoverable.

### Deliverables

-   One complete short course.
-   Track collision and checkpoint data.
-   Track minimap data.

### Acceptance criteria

-   Course can be ridden from start to finish.
-   No invisible collision walls in normal riding areas.
-   Checkpoints work in the correct order.
-   The player can recover from a missed turn.

------------------------------------------------------------------------

## Phase 5 --- Forest Environment and Visual Quality

### Goal

Create a convincing mountain forest while keeping performance suitable
for integrated graphics.

### Tasks

#### Environment assets

-   Pine trees and smaller vegetation.
-   Rocks and boulders.
-   Roots and trail debris.
-   Wooden structures.
-   Race barriers.
-   Flags and banners.
-   Spectator silhouettes or low-cost crowd models.
-   Start and finish gates.

#### Lighting and atmosphere

-   Use a clear outdoor lighting direction.
-   Use baked lighting or lightmaps where practical.
-   Use fog for depth and to hide distant scenery.
-   Use restrained color grading.
-   Keep shadows selective and affordable.
-   Avoid expensive effects by default.

#### Asset pipeline

-   Prefer GLB/GLTF.
-   Use sensible polygon counts.
-   Compress textures where supported.
-   Use mipmaps and appropriate texture sizes.
-   Use instancing for repeated trees, rocks and props.
-   Use LODs or distance-based visibility.
-   Keep asset attribution in `docs/ASSET_CREDITS.md`.

### Performance rules

-   Do not create thousands of individual React components for trees.
-   Avoid a separate real-time shadow from every tree.
-   Avoid excessive transparent materials.
-   Avoid high-resolution textures on every prop.
-   Reuse materials and geometry.
-   Keep distant scenery simple.
-   Use object pooling for repeated effects.

### Deliverables

-   Forested course.
-   Race dressing and scenery.
-   Optimized asset pipeline.

### Acceptance criteria

-   Environment communicates a forested mountain trail.
-   The course remains readable.
-   Performance does not collapse when entering dense scenery.
-   No unlicensed or untracked assets are used.

------------------------------------------------------------------------

## Phase 6 --- Game UI, HUD and Race Flow

### Goal

Turn the riding prototype into a complete game experience.

### Main menu

Include: - Original game title and logo. - Start ride. - Course
selection (one course initially). - Riding mode selection. - Settings. -
Controls/help. - Credits.

### HUD

Include: - Speed. - Distance or progress. - Current checkpoint. - Race
timer. - Optional minimap. - Clear warning or crash indicator when
needed.

Keep HUD minimal and legible. The reference screenshot shows a small
central bike display and a circular navigation element; use these as
broad layout inspiration without copying the exact design.

### Race flow

Implement these states:

``` text
MAIN_MENU
  -> COUNTDOWN
  -> RACING
  -> PAUSED
  -> CRASHED / RESPAWNING
  -> FINISHED
  -> RESULTS
  -> MAIN_MENU or RACING
```

### Results

Show: - Completion time. - Checkpoint/split times. - Crash count. - Best
time. - Restart and return buttons.

### Deliverables

-   Functional menus.
-   HUD.
-   Pause and restart.
-   Finish and results screens.

### Acceptance criteria

-   All visible buttons work.
-   Race state transitions are correct.
-   Timer pauses when the game is paused.
-   Results reflect the actual run.

------------------------------------------------------------------------

## Phase 7 --- Crash, Recovery and Checkpoint Systems

### Goal

Make mistakes meaningful without making the game frustrating.

### Tasks

-   Detect significant collisions.
-   Distinguish minor impacts from crashes.
-   Trigger crash state for severe impacts or unstable landings.
-   Add a short, controlled crash presentation.
-   Respawn at the last valid checkpoint.
-   Reset bike position and velocity safely.
-   Apply a configurable time penalty if desired.
-   Prevent repeated crash triggers during respawn.
-   Provide manual restart.

### Acceptance criteria

-   Crashes trigger consistently.
-   Respawn is reliable.
-   The bike never respawns inside geometry.
-   Checkpoints update only when crossed correctly.

------------------------------------------------------------------------

## Phase 8 --- Audio and Feedback

### Goal

Give the player useful sensory feedback.

### Audio events

-   Freewheel / chain / drivetrain.
-   Tire rolling on dirt or gravel.
-   Wind that changes with speed.
-   Suspension impacts.
-   Jump and landing.
-   Collision and crash.
-   Checkpoint.
-   Finish.
-   Forest ambience and distant crowd.

### Rules

-   Use original or properly licensed audio.
-   Add volume controls.
-   Avoid autoplay restrictions: initialize audio after user
    interaction.
-   Avoid excessive looping layers.
-   Use spatial audio only where it adds value.

### Visual feedback

-   Small dust particles behind the bike.
-   Subtle gravel effects.
-   Landing feedback.
-   Checkpoint confirmation.
-   Clear finish feedback.

### Acceptance criteria

-   Audio responds to gameplay events.
-   Sound can be muted and volume adjusted.
-   Effects do not overwhelm the player.

------------------------------------------------------------------------

## Phase 9 --- Mobile and Gamepad Controls

### Goal

Support more than keyboard-only desktop play.

### Tasks

-   Add gamepad support using the browser Gamepad API.
-   Add mobile touch steering and brake/pedal controls.
-   Use large touch targets.
-   Avoid blocking the player's view.
-   Support portrait/landscape appropriately; landscape is recommended
    for gameplay.
-   Handle focus loss and browser tab switching.
-   Add a control remapping/settings structure if practical.

### Suggested controls

-   Left stick or A/D: steering.
-   Right trigger or W: pedal/accelerate.
-   Left trigger or S: brake.
-   Optional button: bunny hop.
-   Menu button: pause.

### Acceptance criteria

-   Keyboard remains fully functional.
-   Gamepad input is detected and disconnected safely.
-   Touch controls work on supported mobile browsers.
-   UI does not intercept gameplay input incorrectly.

------------------------------------------------------------------------

## Phase 10 --- Performance, Accessibility and Compatibility

### Goal

Make the game usable on modest hardware.

### Graphics presets

**Low** - Reduced render resolution / pixel ratio. - Low vegetation
density. - Minimal or disabled real-time shadows. - Reduced particles. -
Simpler post-processing. - Shorter view distance.

**Medium** - Moderate vegetation. - Selective shadows. - Moderate render
resolution. - More environmental details.

**High** - Higher render resolution. - More vegetation and particles. -
Better shadows and selected effects.

### Performance implementation

-   Cap device pixel ratio.
-   Use instanced meshes.
-   Use frustum culling.
-   Use LOD and distance-based detail.
-   Pool temporary objects.
-   Avoid allocations inside per-frame update loops.
-   Reuse vectors, quaternions and temporary objects.
-   Separate physics update rate from rendering rate.
-   Profile before optimizing.
-   Display an optional FPS/debug panel.

### Compatibility

Test current versions of Chrome and Edge where possible. Provide
graceful fallback messaging for unsupported WebGL environments.

### Accessibility and usability

-   Adjustable camera shake.
-   Adjustable mouse/steering sensitivity.
-   Remappable controls where feasible.
-   Clear text contrast.
-   Pause on focus loss.
-   Respect reduced-motion preferences for non-essential UI transitions.

### Acceptance criteria

-   Low preset is usable on integrated graphics.
-   No severe memory growth during a normal run.
-   The game recovers from tab focus changes.
-   Graphics settings visibly change quality/performance.

------------------------------------------------------------------------

## Phase 11 --- Testing and Final Polish

### Automated tests

Test pure logic for: - Acceleration and braking. - Steering input
normalization. - Speed clamping. - Checkpoint ordering. - Race timer. -
Pause/resume. - Results calculation. - Respawn state. - Graphics
settings.

### Browser tests

Where Playwright or equivalent is available: - Load the game. - Start a
race. - Verify the canvas appears. - Send steering and braking inputs. -
Verify the race timer advances. - Pause and resume. - Reach a test
finish trigger. - Verify results UI. - Check for uncaught browser
errors.

### Manual test checklist

-   [ ] Main menu loads.
-   [ ] Start button works.
-   [ ] Countdown works.
-   [ ] Bike accelerates.
-   [ ] Bike brakes.
-   [ ] Steering works in both directions.
-   [ ] Bike leans.
-   [ ] Suspension reacts.
-   [ ] Jumps work.
-   [ ] Landings work.
-   [ ] Crashes work.
-   [ ] Respawn works.
-   [ ] Checkpoints work.
-   [ ] Finish works.
-   [ ] Results are correct.
-   [ ] Restart works.
-   [ ] Pause works.
-   [ ] Audio controls work.
-   [ ] Low graphics preset works.
-   [ ] No critical console errors.

### Final acceptance criteria

-   A complete race can be played from menu to results.
-   Core controls and physics are reliable.
-   The game is recognizably a first-person downhill MTB experience.
-   No essential menu button is decorative or non-functional.
-   Known limitations are documented.
-   Build and test outcomes are recorded truthfully.

------------------------------------------------------------------------

# 6. Implementation Order and Phase Gates

Follow this order strictly:

    Order Phase                       Must be true before moving on
  ------- --------------------------- ----------------------------------------------
        0 Environment audit           Baseline and architecture understood
        1 Playable prototype          Move, steer, brake and restart
        2 Bike physics                Stable handling, grounding and suspension
        3 First-person presentation   Readable, smooth cockpit camera
        4 Track construction          Complete rideable course
        5 Environment                 Forest and props with acceptable performance
        6 UI and race flow            Complete start-to-results loop
        7 Crash and checkpoints       Reliable crash and recovery
        8 Audio                       Gameplay-linked sound and controls
        9 Input expansion             Gamepad and touch support
       10 Optimization                Graphics presets and performance checks
       11 QA and polish               Full acceptance checklist passes

Do not start Phase 5 while Phase 1's movement is broken. Do not spend
days polishing trees while the bike cannot steer properly.

------------------------------------------------------------------------

# 7. Required Agent Reporting Format

At the end of each phase, report:

``` text
PHASE:
STATUS: Complete / Partially complete / Blocked

IMPLEMENTED:
- ...

FILES CHANGED:
- ...

TESTS RUN:
- Command:
- Result:

MANUAL VERIFICATION:
- ...

KNOWN ISSUES:
- ...

PERFORMANCE NOTES:
- ...

NEXT PHASE:
- ...
```

If a phase is blocked, explain the exact blocker and propose the
smallest next action. Do not silently skip acceptance criteria.

------------------------------------------------------------------------

# 8. First Instruction to Claude Code

Start with **Phase 0 only**.

Do not begin implementing the full game yet.

1.  Inspect the repository and environment.
2.  Identify the available development and browser-testing tools.
3.  Check the current project state.
4.  Recommend whether the existing stack should be retained or adjusted.
5.  Propose the first prototype architecture.
6.  Create/update `docs/STATUS.md`.
7.  Report findings and wait for approval before making large
    architectural changes.

Once approved, implement Phase 1 as a small playable prototype. Keep the
scope tight: a first-person cockpit, one simple downhill slope, working
steering, acceleration, braking and restart.

The priority order is:

**Playable controls -\> believable physics -\> readable camera -\>
complete track -\> environment art -\> UI polish -\> optimization.**
