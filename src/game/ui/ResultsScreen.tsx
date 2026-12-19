import type { SpeedUnit } from '../config/gameConfig';
import type { Translations } from '../config/i18n';
import type { CourseRecord, RunResult } from '../core/GameState';
import { convertSpeedFromKmh, formatTimePrecise, speedUnitLabel } from '../utils/math';

interface ResultsScreenProps {
  t: Translations;
  result: RunResult;
  speedUnit: SpeedUnit;
  record?: CourseRecord;
  hasNextCourse: boolean;
  onRideAgain: () => void;
  onNextCourse: () => void;
  onMainMenu: () => void;
}

export function ResultsScreen({
  t,
  result,
  speedUnit,
  record,
  hasNextCourse,
  onRideAgain,
  onNextCourse,
  onMainMenu,
}: ResultsScreenProps) {
  const topSpeed = Math.round(convertSpeedFromKmh(result.topSpeedKmh, speedUnit));
  const unitLabel = speedUnitLabel(speedUnit).toLowerCase();
  const medalColors: Record<RunResult['medal'], string> = {
    gold: '#f0b429',
    silver: '#cbd5e1',
    bronze: '#c67d46',
    finish: '#e86b2c',
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/58 p-4 overflow-y-auto">
      <dialog
        open
        className="relative m-0 rc-panel-strong rounded-2xl w-full max-w-md p-6 text-[#f4f2ec]"
        aria-label={t.finished}
      >
        <div className="text-center mb-5">
          <div className="text-xs uppercase tracking-widest text-[#f4f2ec]/65 font-semibold">
            {result.courseName}
          </div>
          <h2 className="font-display text-4xl font-extrabold uppercase tracking-wide mt-0.5">
            {t.finished}
          </h2>
          <div className="mt-3 font-mono-num text-5xl font-bold text-[#f4f2ec]">
            {formatTimePrecise(result.finalTimeSec)}
          </div>
          <div className="mt-1 flex items-center justify-center gap-3 text-xs font-semibold uppercase tracking-wider">
            <span style={{ color: medalColors[result.medal] }}>
              {t.medal}: {result.medal}
            </span>
            {result.isNewBest && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#f0b429]">{t.newBest}</span>
              </>
            )}
          </div>
        </div>

        {/* Stat row */}
        <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#f4f2ec]/14 text-center mb-4">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#f4f2ec]/60">{t.crashes}</div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              {result.crashes}
              {result.penaltySec > 0 && (
                <span className="text-xs text-[#e86b2c] ml-1">+{result.penaltySec}s</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#f4f2ec]/60">Top Speed</div>
            <div className="font-mono-num text-lg font-bold mt-0.5">{topSpeed} {unitLabel}</div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#f4f2ec]/60">{t.bestTime}</div>
            <div className="font-mono-num text-lg font-bold mt-0.5">
              {record?.bestTimeSec != null ? formatTimePrecise(record.bestTimeSec) : '—'}
            </div>
          </div>
        </div>

        {/* Checkpoint splits */}
        {result.splitTimesSec.length > 0 && (
          <div className="mb-4">
            <div className="text-[11px] uppercase tracking-wider text-[#f4f2ec]/60 font-semibold mb-1.5">
              {t.splits}
            </div>
            <div className="flex gap-2">
              {result.splitTimesSec.map((s, i) => (
                <div key={i} className="flex-1 bg-[#f4f2ec]/6 rounded-md px-2 py-1.5 text-center font-mono-num text-xs">
                  <div className="text-[#f4f2ec]/55">CP {i + 1}</div>
                  <div className="font-semibold">{formatTimePrecise(s)}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Top local leaderboard */}
        {record && record.runs.length > 0 && (
          <div className="mb-5">
            <div className="text-[11px] uppercase tracking-wider text-[#f4f2ec]/60 font-semibold mb-1.5">
              {t.leaderboard}
            </div>
            <div className="max-h-28 overflow-y-auto divide-y divide-[#f4f2ec]/10 text-xs font-mono-num">
              {record.runs.slice(0, 5).map((r, i) => (
                <div key={i} className="flex items-center justify-between py-1">
                  <span className="text-[#f4f2ec]/70">#{i + 1} · {r.ridingMode}</span>
                  <span className="font-semibold">{formatTimePrecise(r.timeSec)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onRideAgain();
              }}
              className="rc-btn-primary flex-1 py-3 rounded-lg font-display text-lg uppercase tracking-wide cursor-pointer"
            >
              {t.rideAgain}
            </button>
            {hasNextCourse && (
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onNextCourse();
                }}
                className="rc-btn-secondary flex-1 py-3 rounded-lg text-sm font-semibold cursor-pointer"
              >
                {t.nextCourse}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onMainMenu();
            }}
            className="rc-btn-secondary w-full py-2.5 rounded-lg text-sm font-semibold cursor-pointer"
          >
            {t.mainMenu}
          </button>
        </div>
      </dialog>
    </div>
  );
}
