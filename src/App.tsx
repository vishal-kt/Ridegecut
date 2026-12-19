import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GameCanvas } from './game/GameCanvas';
import type { GameEngine } from './game/GameEngine';
import type { HudSnapshot } from './game/bike/bikeTypes';
import { type GameSettings } from './game/config/gameConfig';
import { getTranslations } from './game/config/i18n';
import {
  buildRunResult,
  loadRecords,
  loadSettings,
  phaseToBodyState,
  recordRunResult,
  saveSettings,
  type GamePhase,
  type RecordsMap,
  type RunResult,
} from './game/core/GameState';
import { COURSES, getCourseById } from './game/track/TrackDefinition';
import { HUD } from './game/ui/HUD';
import { MainMenu } from './game/ui/MainMenu';
import { PauseMenu } from './game/ui/PauseMenu';
import { ResultsScreen } from './game/ui/ResultsScreen';
import { SettingsMenu } from './game/ui/SettingsMenu';
import { TouchControls } from './game/ui/TouchControls';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  distanceM: 0,
  totalDistanceM: COURSES[0].totalLengthM,
  progressPct: 0,
  checkpointCurrent: 0,
  checkpointTotal: COURSES[0].checkpoints.length,
  raceTimeSec: 0,
  surface: 'dirt',
  offTrack: false,
  airborne: false,
  crashed: false,
  invulnerable: false,
  crashes: 0,
  topSpeedKmh: 0,
  leanDeg: 0,
  slopePct: 14,
  frontSuspPct: 18,
  rearSuspPct: 16,
  bikeX: 0,
  bikeZ: 0,
  bikeHeading: 0,
  lastCheckpointBanner: null,
  lastCrashReason: null,
  usingGamepad: false,
};

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [records, setRecords] = useState<RecordsMap>(() => loadRecords());
  const [courseId, setCourseId] = useState<string>(COURSES[0].id);
  const [phase, setPhase] = useState<GamePhase>('MAIN_MENU');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [activeModal, setActiveModal] = useState<'none' | 'settings' | 'controls' | 'credits'>('none');
  const [webglError, setWebglError] = useState<string | null>(null);

  const track = useMemo(() => getCourseById(courseId), [courseId]);
  const t = useMemo(() => getTranslations(settings.language), [settings.language]);

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      saveSettings(next);
      engineRef.current?.updateSettings(next);
      return next;
    });
  }, []);

  // Mirror phase cleanly onto document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = phaseToBodyState(phase);
  }, [phase]);

  // Support ?autostart=1 for instant gameplay entry and Enter/Space on title
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const timer = window.setTimeout(() => {
        engineRef.current?.startRun(true);
      }, 60);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (phase === 'MAIN_MENU' && activeModal === 'none') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          engineRef.current?.startRun(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeModal]);

  const isTouchDevice = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  }, []);

  const handleSelectCourse = useCallback((id: string) => {
    setCourseId(id);
    const nextTrack = getCourseById(id);
    engineRef.current?.setTrack(nextTrack);
  }, []);

  const handleFinishRun = useCallback(
    (run: { rawTimeSec: number; crashes: number; splitTimesSec: number[]; topSpeedKmh: number }) => {
      const currentCourse = getCourseById(courseId);
      const prevBest = records[currentCourse.id]?.bestTimeSec ?? null;
      const runResult = buildRunResult({
        courseId: currentCourse.id,
        courseName: currentCourse.name,
        rawTimeSec: run.rawTimeSec,
        crashes: run.crashes,
        crashPenaltyPerCrashSec: settings.crashTimePenaltySec,
        splitTimesSec: run.splitTimesSec,
        topSpeedKmh: run.topSpeedKmh,
        medalThresholds: currentCourse.medalThresholds,
        ridingMode: settings.ridingMode,
        difficulty: settings.difficulty,
        previousBestSec: prevBest,
      });
      setResult(runResult);
      setRecords((prev) => recordRunResult(prev, runResult));
    },
    [courseId, records, settings.crashTimePenaltySec, settings.ridingMode, settings.difficulty],
  );

  const callbacks = useMemo(
    () => ({
      onHudUpdate: (s: HudSnapshot) => setHud(s),
      onPhaseChange: (p: GamePhase) => setPhase(p),
      onCountdownTick: (v: number | null) => setCountdown(v),
      onFinishRun: handleFinishRun,
      onToggleMute: () =>
        setSettings((prev) => {
          const next = { ...prev, muted: !prev.muted };
          saveSettings(next);
          engineRef.current?.updateSettings(next);
          return next;
        }),
      onToggleCameraMode: () =>
        setSettings((prev) => {
          const next = {
            ...prev,
            cameraMode:
              prev.cameraMode === 'first-person'
                ? ('third-person' as const)
                : ('first-person' as const),
          };
          saveSettings(next);
          engineRef.current?.updateSettings(next);
          return next;
        }),
      onToggleDebug: () =>
        setSettings((prev) => {
          const next = { ...prev, showTelemetry: !prev.showTelemetry };
          saveSettings(next);
          return next;
        }),
      onWebglError: (msg: string) => setWebglError(msg),
    }),
    [handleFinishRun],
  );

  const nextCourseIdx = (COURSES.findIndex((c) => c.id === courseId) + 1) % COURSES.length;
  const hasNextCourse = COURSES.length > 1 && COURSES[nextCourseIdx].id !== courseId;

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#162019]">
      {/* Isolated 3D WebGL viewport */}
      <GameCanvas
        initialTrack={track}
        initialSettings={settings}
        callbacks={callbacks}
        engineRef={engineRef}
      />

      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#162019] p-6 text-center">
          <div className="rc-panel-strong rounded-2xl max-w-md p-6">
            <h1 className="font-display text-3xl font-bold text-[#e86b2c]">{t.webglUnavailable}</h1>
            <p className="text-sm text-[#f4f2ec]/80 mt-2">{t.webglHint}</p>
          </div>
        </div>
      )}

      {!webglError && phase === 'MAIN_MENU' && activeModal === 'none' && (
        <MainMenu
          t={t}
          courses={COURSES}
          selectedCourseId={courseId}
          ridingMode={settings.ridingMode}
          difficulty={settings.difficulty}
          bestRecord={records[courseId]}
          onSelectCourse={handleSelectCourse}
          onSelectMode={(m) => updateSettings({ ridingMode: m })}
          onSelectDifficulty={(d) => updateSettings({ difficulty: d })}
          onStart={() => engineRef.current?.startRun(false)}
          onOpenSettings={() => setActiveModal('settings')}
          onOpenControls={() => setActiveModal('controls')}
          onOpenCredits={() => setActiveModal('credits')}
        />
      )}

      {!webglError && (phase === 'COUNTDOWN' || phase === 'RACING' || phase === 'CRASHED') && (
        <>
          <HUD
            hud={hud}
            track={track}
            t={t}
            countdown={countdown}
            muted={settings.muted}
            cameraMode={settings.cameraMode}
            speedUnit={settings.speedUnit}
            showMinimap={settings.showMinimap}
            showTelemetry={settings.showTelemetry}
            onToggleMute={() => updateSettings({ muted: !settings.muted })}
            onToggleCameraMode={() =>
              updateSettings({
                cameraMode:
                  settings.cameraMode === 'first-person' ? 'third-person' : 'first-person',
              })
            }
            onRestart={() => engineRef.current?.restartRun(false)}
            onPause={() => engineRef.current?.pause()}
          />
          {(settings.showTouchControls || isTouchDevice) && (
            <TouchControls onUpdate={(next) => engineRef.current?.setTouchInput(next)} />
          )}
        </>
      )}

      {!webglError && phase === 'PAUSED' && activeModal === 'none' && (
        <PauseMenu
          t={t}
          onResume={() => engineRef.current?.resume()}
          onRestart={() => engineRef.current?.restartRun(false)}
          onOpenSettings={() => setActiveModal('settings')}
          onMainMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {!webglError && phase === 'RESULTS' && result && (
        <ResultsScreen
          t={t}
          result={result}
          speedUnit={settings.speedUnit}
          record={records[result.courseId]}
          hasNextCourse={hasNextCourse}
          onRideAgain={() => engineRef.current?.restartRun(false)}
          onNextCourse={() => {
            const nextTrack = COURSES[nextCourseIdx];
            handleSelectCourse(nextTrack.id);
            engineRef.current?.startRun(false);
          }}
          onMainMenu={() => engineRef.current?.returnToMenu()}
        />
      )}

      {activeModal === 'settings' && (
        <SettingsMenu
          t={t}
          settings={settings}
          onChange={updateSettings}
          onClose={() => setActiveModal('none')}
        />
      )}

      {activeModal === 'controls' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-4">
          <dialog open className="relative m-0 rc-panel-strong rounded-2xl w-full max-w-sm p-6 text-[#f4f2ec]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-3xl font-extrabold uppercase">{t.controls}</h2>
              <button type="button" onClick={() => setActiveModal('none')} className="rc-btn-secondary px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer">
                {t.close}
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['W / Arrow Up / RT', 'Pedal / Accelerate'],
                ['S / Arrow Down / LT', 'Brake'],
                ['A / D / Arrows / Left Stick', 'Analog Steering & Lean'],
                ['Space / Gamepad A', 'Bunny Hop'],
                ['C', 'Switch Camera (1P / 3P)'],
                ['R / Gamepad Y', 'Restart Run'],
                ['Esc / P / Start', 'Pause'],
                ['M', 'Mute / Unmute Audio'],
                ['F3', 'Toggle Physics Telemetry'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-1 border-b border-[#f4f2ec]/10">
                  <span className="font-mono-num text-[#e86b2c]">{k}</span>
                  <span className="text-[#f4f2ec]/82 text-right">{v}</span>
                </div>
              ))}
            </div>
          </dialog>
        </div>
      )}

      {activeModal === 'credits' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/62 p-4">
          <dialog open className="relative m-0 rc-panel-strong rounded-2xl w-full max-w-sm p-6 text-[#f4f2ec]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-3xl font-extrabold uppercase">{t.credits}</h2>
              <button type="button" onClick={() => setActiveModal('none')} className="rc-btn-secondary px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer">
                {t.close}
              </button>
            </div>
            <div className="space-y-2.5 text-xs text-[#f4f2ec]/80 leading-relaxed">
              <p><strong className="text-[#f4f2ec]">Ridgecut</strong> is an original first-person downhill mountain biking game built with React, TypeScript, Tailwind CSS, and Three.js.</p>
              <p>All 3D cockpit geometry, spline terrain, pine forests, surface textures, and Web Audio sound effects are procedurally generated with zero external proprietary assets.</p>
              <p>See <span className="font-mono-num text-[#f4f2ec]">docs/ASSET_CREDITS.md</span> and <span className="font-mono-num text-[#f4f2ec]">docs/PHYSICS_NOTES.md</span> for full technical documentation.</p>
            </div>
          </dialog>
        </div>
      )}
    </main>
  );
}
