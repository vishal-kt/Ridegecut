import { PHYSICS_CONFIG } from '../config/gameConfig';
import {
  projectWorldToTrack,
  sampleTrackAt,
  type TrackDefinition,
  type TrackSample,
} from '../track/TrackDefinition';
import type { BikeGroundState } from './bikeTypes';

export interface GroundProbeResult {
  center: TrackSample;
  front: TrackSample;
  rear: TrackSample;
  wheelPitchRad: number;
  slopeSin: number;
}

/**
 * Probes track height, surface, and normal under front and rear wheel contact points.
 */
export function probeBikeGround(
  track: TrackDefinition,
  x: number,
  z: number,
  heading: number,
  hintS: number,
): GroundProbeResult {
  const proj = projectWorldToTrack(track, x, z, hintS);
  const center = sampleTrackAt(track, proj.s, proj.lateral, true);

  const halfWB = PHYSICS_CONFIG.wheelbaseM * 0.5;
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);

  const frontProj = projectWorldToTrack(track, x + fx * halfWB, z + fz * halfWB, proj.s);
  const rearProj = projectWorldToTrack(track, x - fx * halfWB, z - fz * halfWB, proj.s);

  const front = sampleTrackAt(track, frontProj.s, frontProj.lateral, true);
  const rear = sampleTrackAt(track, rearProj.s, rearProj.lateral, true);

  const dy = front.y - rear.y;
  const wheelPitchRad = Math.atan2(dy, PHYSICS_CONFIG.wheelbaseM);

  // Positive slopeSin means bike is pointing downhill (accelerating under gravity)
  const slopeSin = -Math.sin(wheelPitchRad);

  return {
    center,
    front,
    rear,
    wheelPitchRad,
    slopeSin,
  };
}

export function createInitialGroundState(): BikeGroundState {
  return {
    grounded: true,
    wasGrounded: true,
    airTimeSec: 0,
    coyoteTimerSec: PHYSICS_CONFIG.coyoteTimeSec,
    groundY: 120,
    frontY: 120,
    rearY: 120,
    slopeSin: 0.14,
    pitchRad: -0.14,
    bankRad: 0,
    surface: 'dirt',
    offTrack: false,
    onRamp: false,
    onBridge: false,
    roughnessPulse: 0,
  };
}
