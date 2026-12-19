import type { DifficultyLevel, RidingMode } from '../config/gameConfig';
import type { Translations } from '../config/i18n';
import type { CourseRecord } from '../core/GameState';
import type { TrackDefinition } from '../track/TrackDefinition';
import { formatTimePrecise } from '../utils/math';

interface MainMenuProps {
  t: Translations;
  courses: TrackDefinition[];
  selectedCourseId: string;
  ridingMode: RidingMode;
  difficulty: DifficultyLevel;
  bestRecord?: CourseRecord;
  onSelectCourse: (id: string) => void;
  onSelectMode: (mode: RidingMode) => void;
  onSelectDifficulty: (diff: DifficultyLevel) => void;
  onStart: () => void;
  onOpenSettings: () => void;
  onOpenControls: () => void;
  onOpenCredits: () => void;
}

export function MainMenu({
  t,
  courses,
  selectedCourseId,
  ridingMode,
  difficulty,
  bestRecord,
  onSelectCourse,
  onSelectMode,
  onSelectDifficulty,
  onStart,
  onOpenSettings,
  onOpenControls,
  onOpenCredits,
}: MainMenuProps) {
  const activeCourse = courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none">
      {/* Measured scrim on left for sharp typography without covering the trailhead vista */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(96deg, rgba(11,15,12,0.82) 0%, rgba(11,15,12,0.48) 38%, rgba(11,15,12,0.08) 72%, rgba(11,15,12,0.22) 100%)',
        }}
      />

      {/* Left-anchored title & concise launch controls */}
      <div className="relative z-10 flex flex-col justify-center flex-1 px-6 sm:px-12 lg:px-16 max-w-xl">
        {/* Custom inline SVG mountain-crest emblem + wordmark */}
        <div className="mb-5 pointer-events-none">
          <svg
            width="360"
            height="68"
            viewBox="0 0 360 68"
            aria-label="Ridgecut"
            className="w-72 sm:w-80 h-auto overflow-visible"
          >
            <g>
              <polygon points="4,52 28,12 52,52" fill="#e86b2c" />
              <polygon points="28,12 37,27 30,24 26,30 22,25" fill="#f4f2ec" />
              <polygon points="34,52 54,22 74,52" fill="#2c4a38" stroke="#f4f2ec" strokeWidth="1.5" />
              <line x1="2" y1="56" x2="76" y2="56" stroke="#f4f2ec" strokeWidth="2.5" />
              <text
                x="88"
                y="49"
                fill="#f4f2ec"
                fontFamily="Barlow Condensed, Arial Narrow, sans-serif"
                fontWeight="800"
                fontSize="48"
                letterSpacing="1.5"
              >
                RIDGECUT
              </text>
            </g>
          </svg>
          <p className="text-sm sm:text-base text-[#f4f2ec]/80 mt-1 max-w-md">
            {activeCourse.subtitle}
          </p>
        </div>

        {/* Course selector buttons */}
        <div className="pointer-events-auto space-y-4 max-w-md">
          <div>
            <div className="text-xs tracking-wider text-[#f4f2ec]/65 mb-2 uppercase font-semibold">
              {t.course}
            </div>
            <div className="flex gap-2">
              {courses.map((c) => {
                const active = c.id === selectedCourseId;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectCourse(c.id);
                    }}
                    className={`flex-1 text-left px-3.5 py-2.5 rounded-lg cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#f4f2ec] text-[#141715]'
                        : 'bg-[#121613]/80 text-[#f4f2ec] border border-[#f4f2ec]/20 hover:bg-[#1e2620]/90'
                    }`}
                  >
                    <div className="font-display text-lg font-bold leading-tight">{c.name}</div>
                    <div
                      className={`text-xs mt-0.5 tabular-nums ${
                        active ? 'text-[#141715]/75' : 'text-[#f4f2ec]/60'
                      }`}
                    >
                      {c.totalLengthM}m · -{c.elevationDropM}m · {c.difficultyLabel}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact Riding Mode & Difficulty segmented row */}
          <div className="flex gap-3">
            <div className="flex-1">
              <div className="text-xs tracking-wider text-[#f4f2ec]/65 mb-1.5 uppercase font-semibold">
                {t.mode}
              </div>
              <div className="flex p-1 rounded-lg bg-[#121613]/85 border border-[#f4f2ec]/18">
                {(['assisted', 'manual'] as RidingMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectMode(m);
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                      ridingMode === m
                        ? 'bg-[#e86b2c] text-[#141210]'
                        : 'text-[#f4f2ec]/80 hover:text-[#f4f2ec]'
                    }`}
                  >
                    {m === 'assisted' ? t.assisted : t.manual}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1">
              <div className="text-xs tracking-wider text-[#f4f2ec]/65 mb-1.5 uppercase font-semibold">
                {t.difficulty}
              </div>
              <div className="flex p-1 rounded-lg bg-[#121613]/85 border border-[#f4f2ec]/18">
                {(['normal', 'pro'] as DifficultyLevel[]).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSelectDifficulty(d);
                    }}
                    className={`flex-1 py-1.5 text-xs font-semibold rounded-md cursor-pointer transition-colors ${
                      difficulty === d
                        ? 'bg-[#f4f2ec] text-[#141715]'
                        : 'text-[#f4f2ec]/80 hover:text-[#f4f2ec]'
                    }`}
                  >
                    {d === 'normal' ? t.normal : t.pro}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Primary Start CTA + secondary text actions */}
          <div className="pt-1 flex items-center gap-3">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="rc-btn-primary px-8 py-3.5 rounded-lg text-base tracking-wide uppercase font-display font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.startRun}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenSettings();
              }}
              className="rc-btn-secondary px-4 py-3.5 rounded-lg text-sm font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              {t.settings}
            </button>
          </div>

          {/* Subtle inline personal best + utility links */}
          <div className="flex items-center flex-wrap gap-x-4 gap-y-1 text-xs text-[#f4f2ec]/75 pt-1">
            {bestRecord?.bestTimeSec != null && (
              <span className="font-mono-num">
                {t.bestTime}: {formatTimePrecise(bestRecord.bestTimeSec)}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenControls();
              }}
              className="underline underline-offset-4 hover:text-[#f4f2ec] cursor-pointer"
            >
              {t.controls}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenCredits();
              }}
              className="underline underline-offset-4 hover:text-[#f4f2ec] cursor-pointer"
            >
              {t.credits}
            </button>
          </div>
        </div>
      </div>

      {/* Flat single-line control hint in bottom safe margin */}
      <div className="relative z-10 px-6 sm:px-12 lg:px-16 pb-5 text-xs text-[#f4f2ec]/72 hud-text-shadow">
        {t.controlHint}
      </div>
    </div>
  );
}
