# Ridgecut Physics Notes

All bicycle physics live in pure TypeScript modules under `src/game/bike/` with zero Three.js or DOM imports so they remain deterministic and unit-testable.

## Simulation Loop
- **Fixed timestep:** `1 / 60 s` (`PHYSICS_CONFIG.fixedDt`) managed by `GameClock`.
- **Oversized frame guard:** Frame deltas are clamped to `<= 0.05 s` and capped at 5 sub-steps per frame to prevent tunneling or spiral-of-death lag on low-end CPUs.
- **Pause hygiene:** Pausing clears the accumulator so the race timer freezes accurately.

## Longitudinal Dynamics (`BikeDynamics.ts`)
Units are meters (`m`), seconds (`s`), kilograms (`kg`), and radians (`rad`).

Along the local trail slope:
- **Gravity:** `a_g = g * sin(slope)` where `g = 9.81 m/s²` (positive downhill, negative uphill).
- **Pedaling:** Tapers smoothly from `5.4 m/s²` toward zero near the cadence ceiling (`14.5 m/s` / `52 km/h`). Gravity carries the rider faster up to the terminal stability clamp (`24.5 m/s` / `88 km/h`).
- **Braking:** Combined front (`10.5 m/s²`) and rear (`6.2 m/s²`) deceleration scaled by local surface grip.
- **Aerodynamic drag:** `0.0185 * v * |v|`.
- **Rolling resistance:** Surface-dependent base drag plus `3.4 m/s²` off-track slowdown.

## Steering & Lean
- Steering input is analog (`-1..1`), scaled by sensitivity, and exponentially smoothed (`steerResponseRate = 9.0`, `steerReturnRate = 11.5`).
- High-speed stability reduces maximum steering angle smoothly as speed increases.
- Yaw rate scales with speed, steering angle, grip, and subtle berm banking bite.
- Bike lean tracks centripetal demand (`v * yawRate / 21.0`) plus slight berm angle.
- **Assisted vs Manual:** Assisted mode adds gentle lane-centering and mid-air pitch leveling and softens landing crash thresholds. Manual mode gives full rider authority and stricter landing orientation penalties.

## Surface Profiles (`TrackSurface.ts`)
| Surface | Grip | Rolling Drag | Bump Amplitude | Dust |
| --- | --- | --- | --- | --- |
| Dirt | `1.00` | `0.34` | `0.026 m` | `1.00` |
| Gravel | `0.80` | `0.44` | `0.042 m` | `1.35` |
| Rock | `0.90` | `0.28` | `0.068 m` | `0.25` |
| Wood | `0.86` | `0.24` | `0.012 m` | `0.08` |
| Mud | `0.62` | `0.72` | `0.032 m` | `0.60` |

## Suspension & Airborne (`BikeSuspension.ts`, `BikeController.ts`)
- Front fork travel: `0.20 m` (`k = 42`, `c = 8.2`). Rear shock travel: `0.18 m` (`k = 46`, `c = 8.8`).
- Wheel contact probes sample front and rear points spaced by `1.24 m` wheelbase to compute slope pitch and individual bump impulses.
- Bunny hop (`Space`) supports `0.12 s` input buffering and `0.11 s` coyote time.
- Kicker ramps launch the bike cleanly at lip exit; landing impact compresses front/rear suspension proportionally to vertical impact speed and pitch mismatch.

## Collisions, Crashes & Respawn (`BikeCollision.ts`)
- Rocks/roots inflict lateral impulse and speed bleed; direct high-speed rock hits trigger crashes.
- Outer trail boundaries allow a `2.6 m` off-track shoulder before soft fence deflection / high-speed crash.
- Crashes play a controlled tumble (`1.15 s`), then reset cleanly onto the centerline of the last passed checkpoint with `1.8 s` invulnerability so repeated double-crashes cannot occur.
