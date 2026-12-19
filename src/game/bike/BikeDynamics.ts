import { PHYSICS_CONFIG, type DifficultyLevel, type RidingMode } from '../config/gameConfig';
import { getSurfaceProfile, type TrackSurfaceType } from '../track/TrackSurface';
import { clamp, damp, wrapAngle } from '../utils/math';

export interface DynamicsInput {
  speed: number;
  heading: number;
  yawRate: number;
  steerAngle: number;
  leanAngle: number;
  pedal: number; // 0..1
  brake: number; // 0..1
  steerInput: number; // -1..1
  slopeSin: number; // + = descending downhill
  trackTangentHeading: number;
  lateral: number;
  halfWidth: number;
  bankRad: number;
  surface: TrackSurfaceType;
  grounded: boolean;
  offTrack: boolean;
  ridingMode: RidingMode;
  difficulty: DifficultyLevel;
  dt: number;
}

export interface DynamicsOutput {
  speed: number;
  heading: number;
  yawRate: number;
  steerAngle: number;
  leanAngle: number;
  lateralSlip: number;
}

/**
 * Pure bicycle longitudinal & lateral dynamics:
 * slope gravity, pedaling, braking, drag, rolling resistance, analog steering,
 * speed-sensitive yaw stability, banking lean, and terrain grip.
 */
export function stepBikeDynamics(inp: DynamicsInput): DynamicsOutput {
  const { dt } = inp;
  const surf = getSurfaceProfile(inp.surface);
  const diffGrip = inp.difficulty === 'pro' ? 0.88 : 1.0;
  const grip = surf.grip * diffGrip;

  // --- Longitudinal forces (m/s^2) ---
  let speed = inp.speed;
  if (inp.grounded) {
    // Component of gravity along local slope (positive downhill)
    const gravityAccel = PHYSICS_CONFIG.gravity * inp.slopeSin;

    // Pedaling force tapers naturally as rider approaches pedal cadence ceiling
    const pedalHeadroom = clamp(1 - speed / PHYSICS_CONFIG.pedalMaxSpeedMps, 0, 1);
    const pedalAccel = inp.pedal * PHYSICS_CONFIG.pedalAccelMps2 * (0.28 + 0.72 * pedalHeadroom);

    // Braking splits across front & rear scaled by surface traction
    const maxBrakeDecel =
      (PHYSICS_CONFIG.brakeDecelFrontMps2 + PHYSICS_CONFIG.brakeDecelRearMps2) *
      Math.min(1.05, grip * 0.96);
    const brakeDecel = inp.brake * maxBrakeDecel;

    // Rolling resistance + aerodynamic drag
    const rolling = surf.rollingResistance + (inp.offTrack ? PHYSICS_CONFIG.offTrackSlowdown : 0);
    const aeroDrag = PHYSICS_CONFIG.aeroDragCoeff * speed * Math.abs(speed);

    // Gentle speed bleed in deep turns when traction is low
    const cornerScrub = Math.abs(inp.leanAngle) * Math.abs(inp.yawRate) * (1.25 - Math.min(grip, 1.0));

    speed += (gravityAccel + pedalAccel - rolling - aeroDrag - cornerScrub) * dt;

    if (inp.brake > 0) {
      if (speed > 0) {
        speed = Math.max(0, speed - brakeDecel * dt);
      } else {
        speed = Math.min(0, speed + brakeDecel * dt);
      }
    }

    // Assisted mode keeps a tiny rolling momentum off the start ramp when not braking
    if (inp.ridingMode === 'assisted' && inp.brake < 0.05 && inp.slopeSin > 0.05 && speed < 3.0) {
      speed = Math.min(3.0, speed + 1.8 * dt);
    }
  } else {
    // Minimal aerodynamic drag in the air
    const airDrag = PHYSICS_CONFIG.aeroDragCoeff * 0.45 * speed * Math.abs(speed);
    speed = Math.max(0, speed - airDrag * dt);
  }

  speed = clamp(speed, PHYSICS_CONFIG.coastMinSpeedMps, PHYSICS_CONFIG.maxSpeedMps);

  // --- Analog steering & progressive lean ---
  let targetSteer = inp.steerInput * PHYSICS_CONFIG.steerMaxAngleRad;

  // High-speed steering stability curve (wider arcs at fast downhill speed)
  const highSpeedFactor = 1 / (1 + (speed / 15.5) * (speed / 15.5) * 0.48);
  targetSteer *= inp.grounded ? highSpeedFactor : PHYSICS_CONFIG.airYawControlRate;

  // Gentle lane-centering assistance in Assisted mode so beginners flow through berms cleanly
  if (inp.ridingMode === 'assisted' && inp.grounded && Math.abs(inp.steerInput) < 0.08) {
    const headingErr = wrapAngle(inp.trackTangentHeading - inp.heading);
    const latCorrection = clamp(-inp.lateral / Math.max(inp.halfWidth * 1.4, 2.5), -0.35, 0.35);
    const assistSteer = clamp(headingErr * 0.55 + latCorrection * 0.28, -0.22, 0.22);
    targetSteer += assistSteer;
  }

  const steerRate =
    Math.abs(targetSteer) > Math.abs(inp.steerAngle)
      ? PHYSICS_CONFIG.steerResponseRate
      : PHYSICS_CONFIG.steerReturnRate;
  const steerAngle = damp(inp.steerAngle, targetSteer, steerRate, dt);

  // Bicycle yaw rate proportional to speed & steer angle, capped by traction
  const turnSpeedScale = clamp(speed / 5.2, 0.12, 1.35);
  const rawYaw = steerAngle * 3.15 * turnSpeedScale * (0.65 + 0.35 * grip);
  // Subtle extra turn-in bite on banked berms
  const bankHelp = inp.grounded ? inp.bankRad * clamp(speed / 10, 0, 1) * 0.35 : 0;
  const targetYawRate = clamp(
    rawYaw + bankHelp,
    -PHYSICS_CONFIG.maxYawRateRadPerSec,
    PHYSICS_CONFIG.maxYawRateRadPerSec,
  );
  const yawRate = damp(inp.yawRate, targetYawRate, inp.grounded ? 10.5 : 3.2, dt);

  // Keep heading reasonably close to downhill course direction unless player really cranks around
  const heading = inp.heading + yawRate * dt;

  // Lean into turns (proportional to centripetal acceleration v * yawRate)
  const centripetalLean = clamp((speed * yawRate) / 21.0, -PHYSICS_CONFIG.maxLeanRad, PHYSICS_CONFIG.maxLeanRad);
  const targetLean = inp.grounded
    ? centripetalLean + inp.bankRad * 0.18
    : inp.leanAngle * 0.92;
  const leanAngle = damp(inp.leanAngle, targetLean, PHYSICS_CONFIG.leanSmoothing, dt);

  // Lateral slip estimate for dust & audio tire-scrub cues
  const lateralSlip = inp.grounded
    ? clamp((Math.abs(yawRate * speed) / 18) * (1.25 - Math.min(grip, 1.0)), 0, 1)
    : 0;

  return {
    speed,
    heading,
    yawRate,
    steerAngle,
    leanAngle,
    lateralSlip,
  };
}
