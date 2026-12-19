import {
  DEFAULT_SETTINGS,
  RECORDS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
  type DifficultyLevel,
  type GameSettings,
  type MedalTier,
  type RidingMode,
} from '../config/gameConfig';

export type GamePhase =
  | 'MAIN_MENU'
  | 'COUNTDOWN'
  | 'RACING'
  | 'PAUSED'
  | 'CRASHED'
  | 'FINISHED'
  | 'RESULTS';

export type BodyDatasetState = 'title' | 'playing' | 'paused' | 'gameover';

export function phaseToBodyState(phase: GamePhase): BodyDatasetState {
  switch (phase) {
    case 'MAIN_MENU':
      return 'title';
    case 'PAUSED':
      return 'paused';
    case 'RESULTS':
      return 'gameover';
    case 'COUNTDOWN':
    case 'RACING':
    case 'CRASHED':
    case 'FINISHED':
    default:
      return 'playing';
  }
}

export function canTransition(from: GamePhase, to: GamePhase): boolean {
  if (from === to) return true;
  const allowed: Record<GamePhase, GamePhase[]> = {
    MAIN_MENU: ['COUNTDOWN', 'RACING'],
    COUNTDOWN: ['RACING', 'PAUSED', 'MAIN_MENU'],
    RACING: ['PAUSED', 'CRASHED', 'FINISHED', 'COUNTDOWN', 'MAIN_MENU'],
    PAUSED: ['RACING', 'COUNTDOWN', 'MAIN_MENU'],
    CRASHED: ['RACING', 'PAUSED', 'COUNTDOWN', 'MAIN_MENU'],
    FINISHED: ['RESULTS', 'COUNTDOWN', 'MAIN_MENU'],
    RESULTS: ['COUNTDOWN', 'RACING', 'MAIN_MENU'],
  };
  return allowed[from].includes(to);
}

export interface RunResult {
  courseId: string;
  courseName: string;
  rawTimeSec: number;
  penaltySec: number;
  finalTimeSec: number;
  splitTimesSec: number[];
  crashes: number;
  topSpeedKmh: number;
  medal: MedalTier;
  ridingMode: RidingMode;
  difficulty: DifficultyLevel;
  isNewBest: boolean;
  previousBestSec: number | null;
  recordedAt: string;
}

export interface CourseRecord {
  bestTimeSec: number | null;
  runs: Array<{
    timeSec: number;
    crashes: number;
    medal: MedalTier;
    ridingMode: RidingMode;
    difficulty: DifficultyLevel;
    recordedAt: string;
  }>;
}

export function calculateMedal(
  finalTimeSec: number,
  thresholds: { gold: number; silver: number; bronze: number },
): MedalTier {
  if (finalTimeSec <= thresholds.gold) return 'gold';
  if (finalTimeSec <= thresholds.silver) return 'silver';
  if (finalTimeSec <= thresholds.bronze) return 'bronze';
  return 'finish';
}

export function buildRunResult(params: {
  courseId: string;
  courseName: string;
  rawTimeSec: number;
  crashes: number;
  crashPenaltyPerCrashSec: number;
  splitTimesSec: number[];
  topSpeedKmh: number;
  medalThresholds: { gold: number; silver: number; bronze: number };
  ridingMode: RidingMode;
  difficulty: DifficultyLevel;
  previousBestSec: number | null;
  recordedAt?: string;
}): RunResult {
  const penaltySec = params.crashes * params.crashPenaltyPerCrashSec;
  const finalTimeSec = params.rawTimeSec + penaltySec;
  const medal = calculateMedal(finalTimeSec, params.medalThresholds);
  const isNewBest =
    params.previousBestSec === null || finalTimeSec < params.previousBestSec;

  return {
    courseId: params.courseId,
    courseName: params.courseName,
    rawTimeSec: params.rawTimeSec,
    penaltySec,
    finalTimeSec,
    splitTimesSec: [...params.splitTimesSec],
    crashes: params.crashes,
    topSpeedKmh: params.topSpeedKmh,
    medal,
    ridingMode: params.ridingMode,
    difficulty: params.difficulty,
    isNewBest,
    previousBestSec: params.previousBestSec,
    recordedAt: params.recordedAt ?? new Date().toISOString(),
  };
}

export function loadSettings(): GameSettings {
  if (typeof window === 'undefined' || !window.localStorage) {
    return { ...DEFAULT_SETTINGS };
  }
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export type RecordsMap = Record<string, CourseRecord>;

export function loadRecords(): RecordsMap {
  if (typeof window === 'undefined' || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as RecordsMap;
  } catch {
    return {};
  }
}

export function recordRunResult(records: RecordsMap, result: RunResult): RecordsMap {
  const existing: CourseRecord = records[result.courseId] ?? {
    bestTimeSec: null,
    runs: [],
  };
  const nextRuns = [
    ...existing.runs,
    {
      timeSec: result.finalTimeSec,
      crashes: result.crashes,
      medal: result.medal,
      ridingMode: result.ridingMode,
      difficulty: result.difficulty,
      recordedAt: result.recordedAt,
    },
  ]
    .sort((a, b) => a.timeSec - b.timeSec)
    .slice(0, 8);

  const nextBest =
    existing.bestTimeSec === null
      ? result.finalTimeSec
      : Math.min(existing.bestTimeSec, result.finalTimeSec);

  const next: RecordsMap = {
    ...records,
    [result.courseId]: {
      bestTimeSec: nextBest,
      runs: nextRuns,
    },
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  }

  return next;
}
