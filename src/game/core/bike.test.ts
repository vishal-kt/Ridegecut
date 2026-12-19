import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyLandingImpactToSuspension,
  createSuspensionState,
  updateSuspension,
} from '../bike/BikeSuspension';
import { stepBikeDynamics } from '../bike/BikeDynamics';
import { createInitialBikeState, resetBikeToTrackS, stepBike } from '../bike/BikeController';
import { BikeInput } from '../bike/BikeInput';
import type { BikeInputState } from '../bike/bikeTypes';
import { getGraphicsPreset } from '../config/graphicsPresets';
import { GameClock } from './GameClock';
import {
  buildRunResult,
  calculateMedal,
  canTransition,
  phaseToBodyState,
} from './GameState';
import { COURSES } from '../track/TrackDefinition';

const NEUTRAL_INPUT: BikeInputState = {
  pedal: 0,
  brake: 0,
  steer: 0,
  hopPressed: false,
  restartPressed: false,
  pausePressed: false,
  mutePressed: false,
  debugPressed: false,
  usingGamepad: false,
};

test('acceleration, downhill gravity, and braking behave coherently', () => {
  const downhillCoast = stepBikeDynamics({
    speed: 4,
    heading: 0,
    yawRate: 0,
    steerAngle: 0,
    leanAngle: 0,
    pedal: 0,
    brake: 0,
    steerInput: 0,
    slopeSin: 0.22,
    trackTangentHeading: 0,
    lateral: 0,
    halfWidth: 3.5,
    bankRad: 0,
    surface: 'dirt',
    grounded: true,
    offTrack: false,
    ridingMode: 'manual',
    difficulty: 'normal',
    dt: 1 / 60,
  });
  assert.ok(downhillCoast.speed > 4, 'downhill gravity accelerates coasting bike');

  const uphillCoast = stepBikeDynamics({
    speed: 4,
    heading: 0,
    yawRate: 0,
    steerAngle: 0,
    leanAngle: 0,
    pedal: 0,
    brake: 0,
    steerInput: 0,
    slopeSin: -0.15,
    trackTangentHeading: 0,
    lateral: 0,
    halfWidth: 3.5,
    bankRad: 0,
    surface: 'dirt',
    grounded: true,
    offTrack: false,
    ridingMode: 'manual',
    difficulty: 'normal',
    dt: 1 / 60,
  });
  assert.ok(uphillCoast.speed < 4, 'uphill slope decelerates coasting bike');

  const braked = stepBikeDynamics({
    speed: 14,
    heading: 0,
    yawRate: 0,
    steerAngle: 0,
    leanAngle: 0,
    pedal: 0,
    brake: 1,
    steerInput: 0,
    slopeSin: 0.16,
    trackTangentHeading: 0,
    lateral: 0,
    halfWidth: 3.5,
    bankRad: 0,
    surface: 'dirt',
    grounded: true,
    offTrack: false,
    ridingMode: 'manual',
    difficulty: 'normal',
    dt: 1 / 60,
  });
  assert.ok(braked.speed < 14, 'braking reliably reduces speed');
});

test('surface grip differentiates dirt and mud rolling speed', () => {
  const dirt = stepBikeDynamics({
    speed: 10,
    heading: 0,
    yawRate: 0,
    steerAngle: 0,
    leanAngle: 0,
    pedal: 0,
    brake: 0,
    steerInput: 0,
    slopeSin: 0,
    trackTangentHeading: 0,
    lateral: 0,
    halfWidth: 3.5,
    bankRad: 0,
    surface: 'dirt',
    grounded: true,
    offTrack: false,
    ridingMode: 'manual',
    difficulty: 'normal',
    dt: 1 / 60,
  });
  const mud = stepBikeDynamics({
    speed: 10,
    heading: 0,
    yawRate: 0,
    steerAngle: 0,
    leanAngle: 0,
    pedal: 0,
    brake: 0,
    steerInput: 0,
    slopeSin: 0,
    trackTangentHeading: 0,
    lateral: 0,
    halfWidth: 3.5,
    bankRad: 0,
    surface: 'mud',
    grounded: true,
    offTrack: false,
    ridingMode: 'manual',
    difficulty: 'normal',
    dt: 1 / 60,
  });
  assert.ok(mud.speed < dirt.speed, 'mud has greater rolling drag than dirt');
});

test('analog steering produces progressive yaw and bike lean', () => {
  let steerAngle = 0;
  let yawRate = 0;
  let leanAngle = 0;
  let heading = 0;

  for (let i = 0; i < 20; i++) {
    const out = stepBikeDynamics({
      speed: 12,
      heading,
      yawRate,
      steerAngle,
      leanAngle,
      pedal: 0,
      brake: 0,
      steerInput: 1,
      slopeSin: 0.12,
      trackTangentHeading: 0,
      lateral: 0,
      halfWidth: 3.5,
      bankRad: 0,
      surface: 'dirt',
      grounded: true,
      offTrack: false,
      ridingMode: 'manual',
      difficulty: 'normal',
      dt: 1 / 60,
    });
    steerAngle = out.steerAngle;
    yawRate = out.yawRate;
    leanAngle = out.leanAngle;
    heading = out.heading;
  }

  assert.ok(yawRate > 0.3, 'right steering produces positive yaw rate');
  assert.ok(leanAngle > 0.1, 'right steering leans the bike right');
  assert.ok(heading > 0 && heading < Math.PI / 2, 'steering is progressive, not instant 90 deg');
});

test('suspension compresses on landing and rebounds within travel limits', () => {
  const susp = createSuspensionState();
  applyLandingImpactToSuspension(susp, 10, 0);
  const initialComp = susp.front.compression;
  for (let i = 0; i < 8; i++) {
    updateSuspension(susp, {
      grounded: true,
      braking: 0,
      pedaling: 0,
      bumpImpulseFront: 0,
      bumpImpulseRear: 0,
      dt: 1 / 60,
    });
  }
  assert.ok(susp.front.compression > initialComp, 'landing compresses front fork');
  assert.ok(susp.front.compression <= susp.front.maxTravel, 'compression respects travel limit');
  assert.ok(susp.rear.compression <= susp.rear.maxTravel, 'rear respects travel limit');
});

test('bunny hop launches bike airborne and lands cleanly', () => {
  const track = COURSES[0];
  const state = createInitialBikeState(track);
  state.speed = 10;

  const hopEvents = stepBike(
    state,
    track,
    { ...NEUTRAL_INPUT, hopPressed: true },
    { ridingMode: 'assisted', difficulty: 'normal', raceTimeSec: 1, dt: 1 / 60 },
  );
  assert.equal(hopEvents.jumped, true);
  assert.equal(state.ground.grounded, false);

  let landed = false;
  for (let i = 0; i < 120; i++) {
    const ev = stepBike(state, track, NEUTRAL_INPUT, {
      ridingMode: 'assisted',
      difficulty: 'normal',
      raceTimeSec: 1 + i / 60,
      dt: 1 / 60,
    });
    if (ev.landed) {
      landed = true;
      break;
    }
  }
  assert.equal(landed, true, 'airborne bike returns to trail cleanly');
  assert.equal(state.ground.grounded, true);
});

test('checkpoints update strictly in order and finish triggers at course end', () => {
  const track = COURSES[0];
  const state = createInitialBikeState(track);
  const cp1 = track.checkpoints[0];
  resetBikeToTrackS(state, track, cp1.s - 1);
  state.speed = 12;

  let passedCp1 = false;
  for (let i = 0; i < 40; i++) {
    const ev = stepBike(state, track, { ...NEUTRAL_INPUT, pedal: 1 }, {
      ridingMode: 'assisted',
      difficulty: 'normal',
      raceTimeSec: 12 + i / 60,
      dt: 1 / 60,
    });
    if (ev.checkpointPassed === 1) {
      passedCp1 = true;
      break;
    }
  }
  assert.equal(passedCp1, true);
  assert.equal(state.nextCheckpointIdx, 1);
  assert.equal(state.lastRespawnS, cp1.s);

  // Move right before finish gate
  state.nextCheckpointIdx = track.checkpoints.length;
  resetBikeToTrackS(state, track, track.totalLengthM - 6);
  state.speed = 14;
  let finished = false;
  for (let i = 0; i < 40; i++) {
    const ev = stepBike(state, track, { ...NEUTRAL_INPUT, pedal: 1 }, {
      ridingMode: 'assisted',
      difficulty: 'normal',
      raceTimeSec: 55 + i / 60,
      dt: 1 / 60,
    });
    if (ev.finished) {
      finished = true;
      break;
    }
  }
  assert.equal(finished, true);
});

test('BikeInput edge-triggers hop and clears held keys on blur', () => {
  const input = new BikeInput();
  input.handleKeyDown('KeyW', false);
  input.handleKeyDown('Space', false);
  const frame1 = input.poll();
  assert.equal(frame1.pedal, 1);
  assert.equal(frame1.hopPressed, true);

  // Held Space should not re-trigger hop on frame 2
  const frame2 = input.poll();
  assert.equal(frame2.pedal, 1);
  assert.equal(frame2.hopPressed, false);

  input.clearHeldInputs();
  const frame3 = input.poll();
  assert.equal(frame3.pedal, 0);
  assert.equal(frame3.steer, 0);
});

test('GameClock pauses cleanly and clamps oversized dt spikes', () => {
  const clock = new GameClock(1 / 60, 0.05);
  let steps = 0;
  clock.tick(10.0, () => { steps++; }, true);
  assert.ok(steps <= 5, 'huge dt spike clamped to safe step budget');
  const t1 = clock.getRaceTime();
  assert.ok(t1 > 0);

  clock.setPaused(true);
  clock.tick(1.0, () => { steps++; }, true);
  assert.equal(clock.getRaceTime(), t1, 'paused timer does not advance');
});

test('GameState transitions, medals, results, and graphics presets are valid', () => {
  assert.equal(canTransition('MAIN_MENU', 'COUNTDOWN'), true);
  assert.equal(canTransition('RACING', 'PAUSED'), true);
  assert.equal(canTransition('RESULTS', 'MAIN_MENU'), true);
  assert.equal(phaseToBodyState('MAIN_MENU'), 'title');
  assert.equal(phaseToBodyState('RACING'), 'playing');
  assert.equal(phaseToBodyState('PAUSED'), 'paused');
  assert.equal(phaseToBodyState('RESULTS'), 'gameover');

  const thresholds = { gold: 56, silver: 66, bronze: 80 };
  assert.equal(calculateMedal(54, thresholds), 'gold');
  assert.equal(calculateMedal(62, thresholds), 'silver');
  assert.equal(calculateMedal(75, thresholds), 'bronze');
  assert.equal(calculateMedal(95, thresholds), 'finish');

  const res = buildRunResult({
    courseId: 'pine-ridge',
    courseName: 'Pine Ridge Run',
    rawTimeSec: 55,
    crashes: 1,
    crashPenaltyPerCrashSec: 2,
    splitTimesSec: [16, 33, 45],
    topSpeedKmh: 71,
    medalThresholds: thresholds,
    ridingMode: 'assisted',
    difficulty: 'normal',
    previousBestSec: 60,
  });
  assert.equal(res.finalTimeSec, 57);
  assert.equal(res.medal, 'silver');
  assert.equal(res.isNewBest, true);

  assert.ok(getGraphicsPreset('low').treeDensity < getGraphicsPreset('high').treeDensity);
  assert.equal(getGraphicsPreset('low').enableShadows, false);
  assert.equal(getGraphicsPreset('low').enablePostProcessing, false);
  assert.equal(getGraphicsPreset('medium').enablePostProcessing, true);
  assert.equal(getGraphicsPreset('high').enablePostProcessing, true);
});

test('BikeInput edge-triggers camera toggle (C key)', () => {
  const input = new BikeInput();
  input.handleKeyDown('KeyC', false);
  const frame1 = input.poll();
  assert.equal(frame1.cameraTogglePressed, true);
  const frame2 = input.poll();
  assert.equal(frame2.cameraTogglePressed, false);
});

test('speed unit conversions return accurate km/h and mph values', async () => {
  const { convertSpeedFromKmh, speedUnitLabel } = await import('../utils/math');
  assert.equal(Math.round(convertSpeedFromKmh(50, 'kmh')), 50);
  assert.equal(Math.round(convertSpeedFromKmh(50, 'mph')), 31);
  assert.equal(speedUnitLabel('kmh'), 'KM/H');
  assert.equal(speedUnitLabel('mph'), 'MPH');
});
