import type { TrackSurfaceType } from '../track/TrackSurface';

export interface BikeInputState {
  pedal: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  hopPressed: boolean; // edge-triggered
  cameraTogglePressed?: boolean; // edge-triggered
  restartPressed: boolean; // edge-triggered
  pausePressed: boolean; // edge-triggered
  mutePressed: boolean; // edge-triggered
  debugPressed: boolean; // edge-triggered
  usingGamepad: boolean;
}

export interface SuspensionWheelState {
  compression: number; // 0 = full extension, maxTravel = bottomed out (meters)
  velocity: number; // m/s (+ = compressing)
  normalized: number; // 0..1
  maxTravel: number;
}

export interface BikeSuspensionState {
  front: SuspensionWheelState;
  rear: SuspensionWheelState;
  lastImpactMps: number;
}

export interface BikeGroundState {
  grounded: boolean;
  wasGrounded: boolean;
  airTimeSec: number;
  coyoteTimerSec: number;
  groundY: number;
  frontY: number;
  rearY: number;
  slopeSin: number; // positive when descending downhill along bike heading
  pitchRad: number; // positive = nose up, negative = nose down
  bankRad: number;
  surface: TrackSurfaceType;
  offTrack: boolean;
  onRamp: boolean;
  onBridge: boolean;
  roughnessPulse: number;
}

export interface BikeEvents {
  jumped: boolean;
  landed: boolean;
  landingImpactMps: number;
  crashed: boolean;
  crashReason: 'landing' | 'obstacle' | 'boundary' | null;
  bumpIntensity: number; // 0..1
  checkpointPassed: number | null; // 1-based index
  checkpointSplitSec: number | null;
  finished: boolean;
  respawned: boolean;
}

export interface BikeState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  speed: number; // forward scalar speed m/s
  heading: number; // radians, 0 = -Z, + = turning right (+X)
  yawRate: number;
  steerAngle: number; // smoothed analog steering angle (rad)
  leanAngle: number; // bike roll lean into turns (rad, + = leaning right)
  pitchAngle: number; // pitch rad (+ = nose up)
  pitchVel: number;
  trackS: number; // arc progress meters
  lateral: number; // offset from centerline meters (+ = right)
  halfWidth: number;
  topSpeedMps: number;
  distanceTraveled: number;
  wheelSpinRad: number;
  suspension: BikeSuspensionState;
  ground: BikeGroundState;
  crashTimerSec: number;
  invulnTimerSec: number;
  crashCount: number;
  crashTumbleProgress: number; // 0..1
  nextCheckpointIdx: number; // 0-based index into track.checkpoints
  splitTimesSec: number[];
  lastRespawnS: number;
  finished: boolean;
  hopBufferSec: number;
  counterSteerFlash: number;
}

export interface HudSnapshot {
  speedKmh: number;
  distanceM: number;
  totalDistanceM: number;
  progressPct: number;
  checkpointCurrent: number;
  checkpointTotal: number;
  raceTimeSec: number;
  surface: TrackSurfaceType;
  offTrack: boolean;
  airborne: boolean;
  crashed: boolean;
  invulnerable: boolean;
  crashes: number;
  topSpeedKmh: number;
  leanDeg: number;
  slopePct: number;
  frontSuspPct: number;
  rearSuspPct: number;
  bikeX: number;
  bikeZ: number;
  bikeHeading: number;
  lastCheckpointBanner: { label: string; splitSec: number; id: number } | null;
  lastCrashReason: string | null;
  usingGamepad: boolean;
}
