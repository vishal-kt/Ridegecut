export type RidingMode = 'assisted' | 'manual';
export type DifficultyLevel = 'normal' | 'pro';
export type GraphicsPresetId = 'low' | 'medium' | 'high';
export type CameraMode = 'first-person' | 'third-person';
export type SpeedUnit = 'kmh' | 'mph';
export type LanguageCode = 'en' | 'es' | 'fr' | 'de';
export type MedalTier = 'gold' | 'silver' | 'bronze' | 'finish';

export interface KeyBindings {
  pedal: string[];
  brake: string[];
  left: string[];
  right: string[];
  hop: string[];
  cameraToggle: string[];
  restart: string[];
  pause: string[];
  mute: string[];
  debug: string[];
}

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  pedal: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  hop: ['Space'],
  cameraToggle: ['KeyC'],
  restart: ['KeyR'],
  pause: ['Escape', 'KeyP'],
  mute: ['KeyM'],
  debug: ['F3'],
};

export const PHYSICS_CONFIG = {
  fixedDt: 1 / 60,
  maxFrameDt: 0.05,
  gravity: 9.81,
  riderBikeMassKg: 90,
  wheelbaseM: 1.24,
  pedalAccelMps2: 5.4,
  pedalMaxSpeedMps: 14.5, // ~52 km/h pedaling power ceiling; gravity can push higher
  coastMinSpeedMps: 0,
  maxSpeedMps: 24.5, // ~88 km/h terminal downhill clamp
  brakeDecelFrontMps2: 10.5,
  brakeDecelRearMps2: 6.2,
  aeroDragCoeff: 0.0185, // F/m = c * v^2
  rollingResistanceBase: 0.34,
  steerMaxAngleRad: 0.44,
  steerResponseRate: 9.0,
  steerReturnRate: 11.5,
  maxYawRateRadPerSec: 1.65,
  maxLeanRad: 0.52,
  leanSmoothing: 8.2,
  // Suspension
  frontTravelM: 0.20,
  rearTravelM: 0.18,
  frontSpringK: 42,
  frontDampingC: 8.2,
  rearSpringK: 46,
  rearDampingC: 8.8,
  // Jumps & hops
  hopVelocityMps: 4.1,
  coyoteTimeSec: 0.11,
  hopBufferSec: 0.12,
  airPitchControlRate: 1.5,
  airYawControlRate: 0.28,
  // Crash thresholds
  hardLandingImpactMps: 8.8,
  crashLandingImpactMps: 12.6,
  crashPitchMismatchRad: 0.62,
  crashObstacleSpeedMps: 7.5,
  crashWallSpeedMps: 10.5,
  respawnInvulnSec: 1.8,
  crashFreezeSec: 1.15,
  offTrackSlowdown: 3.4,
  countdownSec: 3.0,
} as const;

export interface GameSettings {
  graphicsPreset: GraphicsPresetId;
  cameraMode: CameraMode;
  speedUnit: SpeedUnit;
  ridingMode: RidingMode;
  difficulty: DifficultyLevel;
  steeringSensitivity: number; // 0.5 - 1.8
  mouseSteer: boolean;
  cameraShake: number; // 0 - 1.5
  crashTimePenaltySec: number; // 0 or 2
  volume: number; // 0 - 1
  muted: boolean;
  language: LanguageCode;
  showMinimap: boolean;
  showTouchControls: boolean;
  reducedMotion: boolean;
  showTelemetry: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  graphicsPreset: 'medium',
  cameraMode: 'first-person',
  speedUnit: 'kmh',
  ridingMode: 'assisted',
  difficulty: 'normal',
  steeringSensitivity: 1.0,
  mouseSteer: false,
  cameraShake: 0.85,
  crashTimePenaltySec: 2,
  volume: 0.7,
  muted: false,
  language: 'en',
  showMinimap: true,
  showTouchControls: false,
  reducedMotion: false,
  showTelemetry: false,
};

export const SETTINGS_STORAGE_KEY = 'ridgecut_settings_v1';
export const RECORDS_STORAGE_KEY = 'ridgecut_records_v1';
