import { PHYSICS_CONFIG } from '../config/gameConfig';
import { clamp } from '../utils/math';
import type { BikeSuspensionState, SuspensionWheelState } from './bikeTypes';

export function createSuspensionState(): BikeSuspensionState {
  return {
    front: {
      compression: 0.035,
      velocity: 0,
      normalized: 0.035 / PHYSICS_CONFIG.frontTravelM,
      maxTravel: PHYSICS_CONFIG.frontTravelM,
    },
    rear: {
      compression: 0.03,
      velocity: 0,
      normalized: 0.03 / PHYSICS_CONFIG.rearTravelM,
      maxTravel: PHYSICS_CONFIG.rearTravelM,
    },
    lastImpactMps: 0,
  };
}

function stepWheel(
  wheel: SuspensionWheelState,
  targetCompression: number,
  k: number,
  c: number,
  dt: number,
): void {
  const displacement = wheel.compression - targetCompression;
  const accel = -k * displacement - c * wheel.velocity;
  wheel.velocity += accel * dt;
  wheel.compression += wheel.velocity * dt;

  if (wheel.compression <= 0) {
    wheel.compression = 0;
    if (wheel.velocity < 0) wheel.velocity *= -0.1;
  } else if (wheel.compression >= wheel.maxTravel) {
    wheel.compression = wheel.maxTravel;
    if (wheel.velocity > 0) wheel.velocity = 0;
  }

  wheel.normalized = clamp(wheel.compression / wheel.maxTravel, 0, 1);
}

/**
 * Updates front and rear suspension spring-damper compression and rebound.
 */
export function updateSuspension(
  state: BikeSuspensionState,
  params: {
    grounded: boolean;
    braking: number;
    pedaling: number;
    bumpImpulseFront: number;
    bumpImpulseRear: number;
    dt: number;
  },
): void {
  const sagFront = params.grounded ? 0.032 + params.braking * 0.055 : 0.0;
  const sagRear = params.grounded ? 0.028 + params.pedaling * 0.018 - params.braking * 0.02 : 0.0;

  // Apply instantaneous wheel velocity kicks from terrain bumps/landings
  state.front.velocity += params.bumpImpulseFront;
  state.rear.velocity += params.bumpImpulseRear;

  stepWheel(
    state.front,
    clamp(sagFront, 0, state.front.maxTravel),
    PHYSICS_CONFIG.frontSpringK,
    PHYSICS_CONFIG.frontDampingC,
    params.dt,
  );
  stepWheel(
    state.rear,
    clamp(sagRear, 0, state.rear.maxTravel),
    PHYSICS_CONFIG.rearSpringK,
    PHYSICS_CONFIG.rearDampingC,
    params.dt,
  );
}

export function applyLandingImpactToSuspension(
  state: BikeSuspensionState,
  impactSpeedMps: number,
  pitchMismatchRad: number,
): void {
  const safeImpact = Math.max(0, impactSpeedMps);
  // Nose-heavy landing shifts load to the front fork; rear-heavy shifts to shock
  const frontBias = clamp(0.58 - pitchMismatchRad * 0.45, 0.25, 0.88);
  const rearBias = 1 - frontBias;

  state.front.velocity += safeImpact * frontBias * 0.36;
  state.rear.velocity += safeImpact * rearBias * 0.34;
  state.lastImpactMps = safeImpact;
}
