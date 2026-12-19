import { PHYSICS_CONFIG } from '../config/gameConfig';

/**
 * Fixed-timestep physics accumulator plus pause-safe race timer.
 */
export class GameClock {
  private accumulator = 0;
  private raceElapsedSec = 0;
  private paused = false;
  private readonly fixedDt: number;
  private readonly maxFrameDt: number;

  constructor(
    fixedDt: number = PHYSICS_CONFIG.fixedDt,
    maxFrameDt: number = PHYSICS_CONFIG.maxFrameDt,
  ) {
    this.fixedDt = fixedDt;
    this.maxFrameDt = maxFrameDt;
  }

  reset(): void {
    this.accumulator = 0;
    this.raceElapsedSec = 0;
    this.paused = false;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.accumulator = 0;
    }
  }

  isPaused(): boolean {
    return this.paused;
  }

  getRaceTime(): number {
    return this.raceElapsedSec;
  }

  /**
   * Advances the accumulator with clamped frame dt and invokes `step` for each fixed step.
   * Returns interpolation alpha [0, 1].
   */
  tick(
    rawDtSec: number,
    step: (dt: number) => void,
    countRaceTime: boolean,
  ): number {
    if (this.paused) return 0;
    const clamped = Math.max(0, Math.min(rawDtSec, this.maxFrameDt));
    this.accumulator += clamped;

    let steps = 0;
    const maxSteps = 5;
    while (this.accumulator >= this.fixedDt && steps < maxSteps) {
      step(this.fixedDt);
      if (countRaceTime) {
        this.raceElapsedSec += this.fixedDt;
      }
      this.accumulator -= this.fixedDt;
      steps++;
    }

    if (steps >= maxSteps) {
      this.accumulator = 0;
    }

    return this.accumulator / this.fixedDt;
  }

  getFixedDt(): number {
    return this.fixedDt;
  }
}
