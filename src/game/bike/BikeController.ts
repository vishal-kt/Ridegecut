import {
  PHYSICS_CONFIG,
  type DifficultyLevel,
  type RidingMode,
} from '../config/gameConfig';
import {
  projectWorldToTrack,
  sampleNodeAtS,
  sampleTrackAt,
  type TrackDefinition,
} from '../track/TrackDefinition';
import { clamp, damp, mpsToKmh, wrapAngle } from '../utils/math';
import { checkObstacleCollisions, enforceTrackBoundary } from './BikeCollision';
import { stepBikeDynamics } from './BikeDynamics';
import { createInitialGroundState, probeBikeGround } from './BikeGrounding';
import {
  applyLandingImpactToSuspension,
  createSuspensionState,
  updateSuspension,
} from './BikeSuspension';
import type { BikeEvents, BikeInputState, BikeState, HudSnapshot } from './bikeTypes';

export function createInitialBikeState(track: TrackDefinition): BikeState {
  const startNode = sampleNodeAtS(track, 2);
  const startSample = sampleTrackAt(track, 2, 0, false);
  const heading = Math.atan2(startNode.tx, -startNode.tz);

  return {
    x: startSample.x,
    y: startSample.y,
    z: startSample.z,
    vx: 0,
    vy: 0,
    vz: 0,
    speed: 0,
    heading,
    yawRate: 0,
    steerAngle: 0,
    leanAngle: 0,
    pitchAngle: Math.asin(clamp(startNode.ty, -0.6, 0.6)),
    pitchVel: 0,
    trackS: 2,
    lateral: 0,
    halfWidth: startNode.halfWidth,
    topSpeedMps: 0,
    distanceTraveled: 0,
    wheelSpinRad: 0,
    suspension: createSuspensionState(),
    ground: {
      ...createInitialGroundState(),
      groundY: startSample.y,
      frontY: startSample.y,
      rearY: startSample.y,
      slopeSin: -startNode.ty,
      pitchRad: Math.asin(clamp(startNode.ty, -0.6, 0.6)),
      bankRad: startNode.bankRad,
      surface: startSample.surface,
    },
    crashTimerSec: 0,
    invulnTimerSec: 0,
    crashCount: 0,
    crashTumbleProgress: 0,
    nextCheckpointIdx: 0,
    splitTimesSec: [],
    lastRespawnS: 2,
    finished: false,
    hopBufferSec: 0,
    counterSteerFlash: 0,
  };
}

export function resetBikeToTrackS(state: BikeState, track: TrackDefinition, s: number): void {
  const clampedS = clamp(s, 2, Math.max(2, track.totalLengthM - 10));
  const node = sampleNodeAtS(track, clampedS);
  const sample = sampleTrackAt(track, clampedS, 0, false);
  const heading = Math.atan2(node.tx, -node.tz);

  state.x = sample.x;
  state.y = sample.y;
  state.z = sample.z;
  state.vx = 0;
  state.vy = 0;
  state.vz = 0;
  state.speed = 0;
  state.heading = heading;
  state.yawRate = 0;
  state.steerAngle = 0;
  state.leanAngle = 0;
  state.pitchAngle = Math.asin(clamp(node.ty, -0.6, 0.6));
  state.pitchVel = 0;
  state.trackS = clampedS;
  state.lateral = 0;
  state.halfWidth = node.halfWidth;
  state.ground.grounded = true;
  state.ground.wasGrounded = true;
  state.ground.airTimeSec = 0;
  state.ground.coyoteTimerSec = PHYSICS_CONFIG.coyoteTimeSec;
  state.ground.groundY = sample.y;
  state.ground.frontY = sample.y;
  state.ground.rearY = sample.y;
  state.ground.slopeSin = -node.ty;
  state.ground.pitchRad = state.pitchAngle;
  state.ground.bankRad = node.bankRad;
  state.ground.surface = sample.surface;
  state.ground.offTrack = false;
  state.crashTimerSec = 0;
  state.crashTumbleProgress = 0;
  state.invulnTimerSec = PHYSICS_CONFIG.respawnInvulnSec;
  state.hopBufferSec = 0;
  state.suspension = createSuspensionState();
}

export interface StepBikeOptions {
  ridingMode: RidingMode;
  difficulty: DifficultyLevel;
  raceTimeSec: number;
  dt: number;
}

/**
 * Pure orchestrator stepping the entire bicycle simulation by one fixed dt.
 * Zero Three.js / DOM dependencies so it runs directly inside unit tests.
 */
export function stepBike(
  state: BikeState,
  track: TrackDefinition,
  input: BikeInputState,
  opts: StepBikeOptions,
): BikeEvents {
  const { dt } = opts;
  const events: BikeEvents = {
    jumped: false,
    landed: false,
    landingImpactMps: 0,
    crashed: false,
    crashReason: null,
    bumpIntensity: 0,
    checkpointPassed: null,
    checkpointSplitSec: null,
    finished: false,
    respawned: false,
  };

  if (state.invulnTimerSec > 0) {
    state.invulnTimerSec = Math.max(0, state.invulnTimerSec - dt);
  }

  // Handle active crash tumble / respawn timer
  if (state.crashTimerSec > 0) {
    state.crashTimerSec = Math.max(0, state.crashTimerSec - dt);
    state.crashTumbleProgress = 1 - state.crashTimerSec / PHYSICS_CONFIG.crashFreezeSec;
    state.speed = Math.max(0, state.speed - 9.0 * dt);
    if (state.crashTimerSec === 0) {
      resetBikeToTrackS(state, track, state.lastRespawnS);
      events.respawned = true;
    }
    return events;
  }

  // Track input buffering for bunny hop
  if (input.hopPressed) {
    state.hopBufferSec = PHYSICS_CONFIG.hopBufferSec;
  } else if (state.hopBufferSec > 0) {
    state.hopBufferSec = Math.max(0, state.hopBufferSec - dt);
  }

  // Probe terrain under front/rear wheels
  const prevGroundY = state.ground.groundY;
  const prevFrontY = state.ground.frontY;
  const prevRearY = state.ground.rearY;
  const wasGrounded = state.ground.grounded;
  const probe = probeBikeGround(track, state.x, state.z, state.heading, state.trackS);
  const trackTangentHeading = Math.atan2(probe.center.tx, -probe.center.tz);

  // Dynamics step (gravity, pedal, brake, drag, steer, lean, grip)
  const dyn = stepBikeDynamics({
    speed: state.speed,
    heading: state.heading,
    yawRate: state.yawRate,
    steerAngle: state.steerAngle,
    leanAngle: state.leanAngle,
    pedal: input.pedal,
    brake: input.brake,
    steerInput: input.steer,
    slopeSin: probe.slopeSin,
    trackTangentHeading,
    lateral: probe.center.lateral,
    halfWidth: probe.center.halfWidth,
    bankRad: probe.center.bankRad,
    surface: probe.center.surface,
    grounded: state.ground.grounded,
    offTrack: probe.center.offTrack,
    ridingMode: opts.ridingMode,
    difficulty: opts.difficulty,
    dt,
  });

  state.speed = dyn.speed;
  state.yawRate = dyn.yawRate;
  state.steerAngle = dyn.steerAngle;
  state.leanAngle = dyn.leanAngle;

  // Prevent riding completely backwards off the course
  const headingDelta = wrapAngle(dyn.heading - trackTangentHeading);
  state.heading = trackTangentHeading + clamp(headingDelta, -1.05, 1.05);

  const fx = Math.sin(state.heading);
  const fz = -Math.cos(state.heading);
  state.vx = fx * state.speed;
  state.vz = fz * state.speed;

  // Move horizontally
  state.x += state.vx * dt;
  state.z += state.vz * dt;
  state.distanceTraveled += state.speed * dt;
  state.wheelSpinRad += (state.speed / 0.365) * dt; // 29" MTB wheel radius ~0.365m
  if (state.speed > state.topSpeedMps) {
    state.topSpeedMps = state.speed;
  }

  // Re-project onto track at new position
  const nextProj = projectWorldToTrack(track, state.x, state.z, state.trackS);
  state.trackS = nextProj.s;
  state.lateral = nextProj.lateral;
  state.halfWidth = nextProj.node.halfWidth;

  // Boundary enforcement
  const bound = enforceTrackBoundary(
    track,
    state.trackS,
    state.lateral,
    state.speed,
    state.invulnTimerSec > 0,
  );
  if (bound.hitBarrier) {
    state.lateral = bound.clampedLateral;
    state.x = nextProj.node.x + nextProj.node.rx * state.lateral;
    state.z = nextProj.node.z + nextProj.node.rz * state.lateral;
    // Gently steer back along trail after brushing fence
    state.heading = damp(state.heading, trackTangentHeading, 6.0, dt);
    state.speed *= 0.86;
    events.bumpIntensity = Math.max(events.bumpIntensity, bound.barrierImpact);
    if (bound.isCrash && !state.finished) {
      triggerCrash(state, events, 'boundary');
      return events;
    }
  }

  // Probe new height under wheels
  const newProbe = probeBikeGround(track, state.x, state.z, state.heading, state.trackS);
  const newGroundY = newProbe.center.y;

  // Update coyote time
  if (wasGrounded) {
    state.ground.coyoteTimerSec = PHYSICS_CONFIG.coyoteTimeSec;
  } else {
    state.ground.coyoteTimerSec = Math.max(0, state.ground.coyoteTimerSec - dt);
  }

  // Bunny hop trigger
  let hoppedThisStep = false;
  if (state.hopBufferSec > 0 && state.ground.coyoteTimerSec > 0) {
    const hopBoost = Math.max(PHYSICS_CONFIG.hopVelocityMps, state.speed * 0.14);
    state.vy = Math.max(state.vy, hopBoost);
    state.ground.grounded = false;
    state.ground.coyoteTimerSec = 0;
    state.hopBufferSec = 0;
    hoppedThisStep = true;
    events.jumped = true;
  }

  // Vertical & airborne physics
  let bumpImpulseFront = 0;
  let bumpImpulseRear = 0;

  if (wasGrounded && !hoppedThisStep) {
    // Expected vertical velocity following the terrain slope
    const slopeVy = (newGroundY - prevGroundY) / dt;
    // Detect launch off a kicker ramp lip or sharp drop
    const launchGap = state.y - newGroundY;
    const isDropOff = prevGroundY - newGroundY > 0.35 && state.speed > 5.0;
    const rampExit =
      state.ground.onRamp && !newProbe.center.onRamp && state.speed > 5.5;

    if (rampExit || isDropOff || launchGap > 0.28) {
      state.ground.grounded = false;
      const launchVy = rampExit
        ? Math.max(state.speed * 0.34, clamp(state.vy, 1.5, 6.2))
        : Math.max(0, Math.min(state.vy, 2.2));
      state.vy = launchVy;
      events.jumped = rampExit;
    } else {
      state.y = newGroundY;
      state.vy = clamp(slopeVy, -6, 6);
      state.ground.grounded = true;
      state.ground.airTimeSec = 0;

      // High-frequency suspension kicks from front/rear wheel deltas
      const dFront = newProbe.front.y - prevFrontY;
      const dRear = newProbe.rear.y - prevRearY;
      bumpImpulseFront = clamp(dFront * 12.0, -0.45, 0.85);
      bumpImpulseRear = clamp(dRear * 12.0, -0.45, 0.85);
      events.bumpIntensity = Math.max(
        events.bumpIntensity,
        clamp(Math.abs(dFront) * 5.0 * (state.speed / 12), 0, 0.7),
      );
    }
  } else {
    // Airborne kinematics
    state.ground.airTimeSec += dt;
    state.vy -= PHYSICS_CONFIG.gravity * dt;
    state.y += state.vy * dt;

    // Gentle mid-air pitch leveling (assisted keeps bike nicely matched to slope)
    const targetAirPitch =
      opts.ridingMode === 'assisted'
        ? newProbe.wheelPitchRad * 0.65
        : clamp(state.pitchAngle + (input.pedal - input.brake) * 0.6 * dt, -0.55, 0.55);
    state.pitchAngle = damp(state.pitchAngle, targetAirPitch, opts.ridingMode === 'assisted' ? 3.2 : 1.0, dt);

    // Detect landing
    if (state.y <= newGroundY) {
      const impactSpeed = Math.max(0, -state.vy + (newGroundY - prevGroundY) / dt);
      state.y = newGroundY;
      state.vy = 0;
      state.ground.grounded = true;

      if (state.ground.airTimeSec > 0.14) {
        events.landed = true;
        events.landingImpactMps = impactSpeed;
        const pitchMismatch = Math.abs(wrapAngle(state.pitchAngle - newProbe.wheelPitchRad));
        applyLandingImpactToSuspension(state.suspension, impactSpeed, pitchMismatch);

        const crashLanding =
          state.invulnTimerSec <= 0 &&
          opts.ridingMode === 'manual' &&
          (impactSpeed > PHYSICS_CONFIG.crashLandingImpactMps ||
            (impactSpeed > PHYSICS_CONFIG.hardLandingImpactMps &&
              pitchMismatch > PHYSICS_CONFIG.crashPitchMismatchRad));
        const extremeCrash =
          state.invulnTimerSec <= 0 &&
          impactSpeed > PHYSICS_CONFIG.crashLandingImpactMps * 1.25;

        if ((crashLanding || extremeCrash) && !state.finished) {
          triggerCrash(state, events, 'landing');
          return events;
        }
      }
      state.ground.airTimeSec = 0;
    }
  }

  // Smooth pitch toward terrain slope when grounded
  if (state.ground.grounded) {
    state.pitchAngle = damp(state.pitchAngle, newProbe.wheelPitchRad, 9.5, dt);
  }

  // Update ground state snapshot
  state.ground.wasGrounded = wasGrounded;
  state.ground.groundY = newGroundY;
  state.ground.frontY = newProbe.front.y;
  state.ground.rearY = newProbe.rear.y;
  state.ground.slopeSin = newProbe.slopeSin;
  state.ground.pitchRad = newProbe.wheelPitchRad;
  state.ground.bankRad = newProbe.center.bankRad;
  state.ground.surface = newProbe.center.surface;
  state.ground.offTrack = newProbe.center.offTrack;
  state.ground.onRamp = newProbe.center.onRamp;
  state.ground.onBridge = newProbe.center.onBridge;
  state.ground.roughnessPulse = events.bumpIntensity;

  // Update front & rear suspension spring-dampers
  updateSuspension(state.suspension, {
    grounded: state.ground.grounded,
    braking: input.brake,
    pedaling: input.pedal,
    bumpImpulseFront,
    bumpImpulseRear,
    dt,
  });

  // Obstacle collision check
  const obsHit = checkObstacleCollisions(
    track,
    state.trackS,
    state.lateral,
    state.y,
    newGroundY,
    state.speed,
    state.invulnTimerSec > 0,
  );
  if (obsHit.hit) {
    state.lateral += obsHit.pushLateral;
    state.x = nextProj.node.x + nextProj.node.rx * state.lateral;
    state.z = nextProj.node.z + nextProj.node.rz * state.lateral;
    state.speed *= obsHit.speedRetention;
    state.suspension.front.velocity += 0.65 * obsHit.impactIntensity;
    events.bumpIntensity = Math.max(events.bumpIntensity, obsHit.impactIntensity);
    if (obsHit.isCrash && !state.finished) {
      triggerCrash(state, events, 'obstacle');
      return events;
    }
  }

  // Checkpoints (strictly in order)
  if (state.nextCheckpointIdx < track.checkpoints.length) {
    const cp = track.checkpoints[state.nextCheckpointIdx];
    if (state.trackS >= cp.s) {
      state.nextCheckpointIdx += 1;
      state.lastRespawnS = cp.s;
      state.splitTimesSec.push(opts.raceTimeSec);
      events.checkpointPassed = cp.index;
      events.checkpointSplitSec = opts.raceTimeSec;
    }
  }

  // Finish gate check
  if (!state.finished && state.trackS >= track.totalLengthM - 4) {
    state.finished = true;
    events.finished = true;
  }

  return events;
}

function triggerCrash(
  state: BikeState,
  events: BikeEvents,
  reason: 'landing' | 'obstacle' | 'boundary',
): void {
  state.crashCount += 1;
  state.crashTimerSec = PHYSICS_CONFIG.crashFreezeSec;
  state.crashTumbleProgress = 0;
  state.speed *= 0.35;
  events.crashed = true;
  events.crashReason = reason;
}

export function buildHudSnapshot(
  state: BikeState,
  track: TrackDefinition,
  raceTimeSec: number,
  lastCheckpointBanner: HudSnapshot['lastCheckpointBanner'],
  lastCrashReason: string | null,
  usingGamepad: boolean,
): HudSnapshot {
  return {
    speedKmh: Math.round(mpsToKmh(state.speed)),
    distanceM: Math.round(state.trackS),
    totalDistanceM: Math.round(track.totalLengthM),
    progressPct: clamp((state.trackS / track.totalLengthM) * 100, 0, 100),
    checkpointCurrent: state.nextCheckpointIdx,
    checkpointTotal: track.checkpoints.length,
    raceTimeSec,
    surface: state.ground.surface,
    offTrack: state.ground.offTrack,
    airborne: !state.ground.grounded,
    crashed: state.crashTimerSec > 0,
    invulnerable: state.invulnTimerSec > 0,
    crashes: state.crashCount,
    topSpeedKmh: Math.round(mpsToKmh(state.topSpeedMps)),
    leanDeg: Math.round((state.leanAngle * 180) / Math.PI),
    slopePct: Math.round(state.ground.slopeSin * 100),
    frontSuspPct: Math.round(state.suspension.front.normalized * 100),
    rearSuspPct: Math.round(state.suspension.rear.normalized * 100),
    bikeX: state.x,
    bikeZ: state.z,
    bikeHeading: state.heading,
    lastCheckpointBanner,
    lastCrashReason,
    usingGamepad,
  };
}
