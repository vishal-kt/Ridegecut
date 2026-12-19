export type TrackSurfaceType = 'dirt' | 'gravel' | 'rock' | 'wood' | 'mud';

export interface SurfaceProfile {
  id: TrackSurfaceType;
  label: string;
  grip: number; // lateral & braking traction multiplier (1.0 = dirt baseline)
  rollingResistance: number; // m/s^2 base rolling drag
  bumpAmplitude: number; // vertical micro-bump roughness in meters
  bumpFrequency: number; // spatial frequency (rad/m)
  dustIntensity: number; // particle emission multiplier
  colorHex: number;
}

export const SURFACE_PROFILES: Record<TrackSurfaceType, SurfaceProfile> = {
  dirt: {
    id: 'dirt',
    label: 'Dirt',
    grip: 1.0,
    rollingResistance: 0.34,
    bumpAmplitude: 0.026,
    bumpFrequency: 1.15,
    dustIntensity: 1.0,
    colorHex: 0x7b5637,
  },
  gravel: {
    id: 'gravel',
    label: 'Gravel',
    grip: 0.8,
    rollingResistance: 0.44,
    bumpAmplitude: 0.042,
    bumpFrequency: 2.35,
    dustIntensity: 1.35,
    colorHex: 0x8a8175,
  },
  rock: {
    id: 'rock',
    label: 'Rock',
    grip: 0.9,
    rollingResistance: 0.28,
    bumpAmplitude: 0.068,
    bumpFrequency: 1.8,
    dustIntensity: 0.25,
    colorHex: 0x6f7276,
  },
  wood: {
    id: 'wood',
    label: 'Wood',
    grip: 0.86,
    rollingResistance: 0.24,
    bumpAmplitude: 0.012,
    bumpFrequency: 3.1,
    dustIntensity: 0.08,
    colorHex: 0x9b7048,
  },
  mud: {
    id: 'mud',
    label: 'Mud',
    grip: 0.62,
    rollingResistance: 0.72,
    bumpAmplitude: 0.032,
    bumpFrequency: 0.95,
    dustIntensity: 0.6,
    colorHex: 0x4b3828,
  },
};

export function getSurfaceProfile(surface: TrackSurfaceType): SurfaceProfile {
  return SURFACE_PROFILES[surface] ?? SURFACE_PROFILES.dirt;
}
