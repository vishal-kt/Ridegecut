import { PHYSICS_CONFIG } from '../config/gameConfig';
import { sampleNodeAtS, type TrackDefinition } from '../track/TrackDefinition';

export interface ObstacleCheckResult {
  hit: boolean;
  isCrash: boolean;
  pushLateral: number;
  speedRetention: number;
  impactIntensity: number;
}

/**
 * Checks proximity against trackside rocks/roots and hard outer boundary barriers.
 */
export function checkObstacleCollisions(
  track: TrackDefinition,
  trackS: number,
  lateral: number,
  bikeY: number,
  groundY: number,
  speed: number,
  invulnerable: boolean,
): ObstacleCheckResult {
  const result: ObstacleCheckResult = {
    hit: false,
    isCrash: false,
    pushLateral: 0,
    speedRetention: 1,
    impactIntensity: 0,
  };

  if (bikeY - groundY > 0.65) {
    // Airborne cleanly over ground rocks/roots
    return result;
  }

  for (let i = 0; i < track.obstacles.length; i++) {
    const obs = track.obstacles[i];
    const ds = trackS - obs.s;
    if (Math.abs(ds) > obs.radius + 0.65) continue;
    const dl = lateral - obs.lateralOffset;
    const dist = Math.hypot(ds, dl);
    const minDist = obs.radius + 0.34;
    if (dist < minDist) {
      result.hit = true;
      result.impactIntensity = Math.min(1, speed / 14);
      const dir = dl >= 0 ? 1 : -1;
      result.pushLateral = dir * (minDist - dist + 0.16);
      const isDirectHit = Math.abs(dl) < obs.radius * 0.62;
      if (
        !invulnerable &&
        obs.kind !== 'root' &&
        isDirectHit &&
        speed > PHYSICS_CONFIG.crashObstacleSpeedMps
      ) {
        result.isCrash = true;
        result.speedRetention = 0.2;
      } else {
        result.speedRetention = obs.kind === 'root' ? 0.88 : 0.68;
      }
      break;
    }
  }

  return result;
}

export interface BoundaryCheckResult {
  clampedLateral: number;
  hitBarrier: boolean;
  isCrash: boolean;
  barrierImpact: number;
}

export function enforceTrackBoundary(
  track: TrackDefinition,
  trackS: number,
  lateral: number,
  speed: number,
  invulnerable: boolean,
): BoundaryCheckResult {
  const node = sampleNodeAtS(track, trackS);
  // Allow a forgiving off-track shoulder margin before hitting the soft forest fence
  const softShoulder = 2.6;
  const maxAbsLat = node.halfWidth + softShoulder;

  if (Math.abs(lateral) <= maxAbsLat) {
    return {
      clampedLateral: lateral,
      hitBarrier: false,
      isCrash: false,
      barrierImpact: 0,
    };
  }

  const sign = Math.sign(lateral);
  const hitSeverity = Math.min(1, (Math.abs(lateral) - maxAbsLat) * 2 + speed / 22);
  const isCrash =
    !invulnerable && speed > PHYSICS_CONFIG.crashWallSpeedMps && Math.abs(lateral) > maxAbsLat + 0.45;

  return {
    clampedLateral: sign * maxAbsLat,
    hitBarrier: true,
    isCrash,
    barrierImpact: hitSeverity,
  };
}
