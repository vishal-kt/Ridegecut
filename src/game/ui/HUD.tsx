import type { HudSnapshot } from '../bike/bikeTypes';
import type { CameraMode, SpeedUnit } from '../config/gameConfig';
import type { Translations } from '../config/i18n';
import type { TrackDefinition } from '../track/TrackDefinition';
import { convertSpeedFromKmh, formatTime, speedUnitLabel } from '../utils/math';
import { Minimap } from './Minimap';

interface HUDProps {
  hud: HudSnapshot;
  track: TrackDefinition;
  t: Translations;
  countdown: number | null;
  muted: boolean;
  cameraMode: CameraMode;
  speedUnit: SpeedUnit;
  showMinimap: boolean;
  showTelemetry: boolean;
  onToggleMute: () => void;
  onToggleCameraMode: () => void;
  onRestart: () => void;
  onPause: () => void;
}

export function HUD({
  hud,
  track,
  t,
  countdown,
  muted,
  cameraMode,
  speedUnit,
  showMinimap,
  showTelemetry,
  onToggleMute,
  onToggleCameraMode,
  onRestart,
  onPause,
}: HUDProps) {
  const displaySpeed = Math.round(convertSpeedFromKmh(hud.speedKmh, speedUnit));
  const displayTopSpeed = Math.round(convertSpeedFromKmh(hud.topSpeedKmh, speedUnit));
  const unitText = speedUnitLabel(speedUnit);
  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Top-Left: Timer & Checkpoint */}
      <div className="absolute top-4 left-4 sm:top-5 sm:left-5 flex flex-col gap-1">
        <div
          className="font-mono-num text-3xl sm:text-4xl font-bold leading-none text-[#f4f2ec] hud-stroke hud-text-shadow"
          data-testid="hud-timer"
        >
          {formatTime(hud.raceTimeSec)}
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#f4f2ec]/85 hud-text-shadow uppercase">
          <span>
            {t.checkpoint} {hud.checkpointCurrent}/{hud.checkpointTotal}
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{Math.round(hud.progressPct)}%</span>
        </div>
        {/* Slim progress hairline */}
        <div className="w-36 h-1 rounded-full bg-black/45 overflow-hidden mt-0.5">
          <div
            className="h-full bg-[#e86b2c]"
            style={{ width: `${hud.progressPct}%` }}
          />
        </div>
      </div>

      {/* Top-Right: Compact clickable square SVG utility controls */}
      <div className="absolute top-4 right-4 sm:top-5 sm:right-5 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label="Switch camera view (C)"
          title={cameraMode === 'first-person' ? 'Third-Person [C]' : 'First-Person [C]'}
          data-testid="hud-camera-toggle"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleCameraMode();
          }}
          className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#121613]/82 border border-[#f4f2ec]/20 text-[#f4f2ec] hover:bg-[#1e2620]/90 cursor-pointer"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Toggle mute (M)"
          title="Mute [M]"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#121613]/82 border border-[#f4f2ec]/20 text-[#f4f2ec] hover:bg-[#1e2620]/90 cursor-pointer"
        >
          {muted ? (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Restart run (R)"
          title="Restart [R]"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#121613]/82 border border-[#f4f2ec]/20 text-[#f4f2ec] hover:bg-[#1e2620]/90 cursor-pointer"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause game (Escape)"
          title="Pause [Esc]"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-10 h-10 rounded-lg flex items-center justify-center bg-[#121613]/82 border border-[#f4f2ec]/20 text-[#f4f2ec] hover:bg-[#1e2620]/90 cursor-pointer"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <rect x="6" y="5" width="4.5" height="14" rx="1" />
            <rect x="13.5" y="5" width="4.5" height="14" rx="1" />
          </svg>
        </button>
      </div>

      {/* Center Countdown / Checkpoint / Crash status cues */}
      {countdown !== null && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className="font-display text-8xl sm:text-9xl font-extrabold tracking-tight hud-stroke hud-text-shadow"
            style={{ color: countdown === 0 ? '#e86b2c' : '#f4f2ec' }}
          >
            {countdown === 0 ? t.go : countdown}
          </div>
        </div>
      )}

      {hud.lastCheckpointBanner && countdown === null && !hud.crashed && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 text-center">
          <div className="font-display text-2xl font-bold text-[#f4f2ec] hud-stroke hud-text-shadow tracking-wide uppercase">
            {hud.lastCheckpointBanner.label} · {formatTime(hud.lastCheckpointBanner.splitSec)}
          </div>
        </div>
      )}

      {hud.crashed && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/28">
          <div className="font-display text-6xl sm:text-7xl font-extrabold text-[#e86b2c] hud-stroke hud-text-shadow uppercase tracking-wider">
            {t.crashed}
          </div>
          <div className="text-sm font-semibold text-[#f4f2ec] hud-text-shadow mt-1">
            {t.respawning}
          </div>
        </div>
      )}

      {hud.offTrack && !hud.crashed && countdown === null && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 text-xs font-bold uppercase tracking-widest text-[#f0b429] hud-text-shadow">
          {t.offTrack}
        </div>
      )}

      {/* Bottom-Left: Circular trail minimap */}
      {showMinimap && (
        <div className="hidden sm:block absolute bottom-4 left-4 sm:bottom-5 sm:left-5">
          <Minimap
            track={track}
            bikeX={hud.bikeX}
            bikeZ={hud.bikeZ}
            bikeHeading={hud.bikeHeading}
          />
        </div>
      )}

      {/* Bottom-Right: Compact speed & distance cluster (keeps center cockpit 100% clear) */}
      <div className="absolute bottom-4 right-4 sm:bottom-5 sm:right-5 flex items-end gap-4 px-4 py-2.5 rounded-xl bg-[#121613]/84 border border-[#f4f2ec]/18">
        <div className="text-right min-w-[60px]">
          <div
            className="font-display text-4xl font-extrabold leading-none text-[#f4f2ec] tabular-nums"
            data-testid="hud-speed"
          >
            {displaySpeed}
          </div>
          <div className="text-[10px] font-bold tracking-widest text-[#e86b2c] mt-0.5 uppercase">
            {unitText}
          </div>
        </div>
        <div className="w-px h-8 bg-[#f4f2ec]/18 mb-0.5" />
        <div className="text-left min-w-[78px]">
          <div
            className="font-mono-num text-xl font-bold leading-none text-[#f4f2ec]"
            data-testid="hud-distance"
          >
            {hud.distanceM}
            <span className="text-xs text-[#f4f2ec]/60 font-normal">/{hud.totalDistanceM}m</span>
          </div>
          <div className="text-[10px] font-bold tracking-widest text-[#f4f2ec]/65 mt-1 uppercase">
            {t.distance} · {hud.surface}
          </div>
        </div>
      </div>

      {/* Optional Physics Telemetry (toggled via F3 or Settings) */}
      {showTelemetry && (
        <div className="absolute bottom-22 right-4 sm:right-5 rc-panel rounded-lg px-3.5 py-2.5 text-[11px] font-mono-num text-[#f4f2ec]/88 space-y-1">
          <div>Slope: {hud.slopePct}% · Lean: {hud.leanDeg}°</div>
          <div>Susp F/R: {hud.frontSuspPct}% / {hud.rearSuspPct}%</div>
          <div>State: {hud.airborne ? 'AIR' : 'GND'} · {hud.surface}</div>
          <div>Top: {displayTopSpeed} {unitText.toLowerCase()} · Cam: {cameraMode === 'first-person' ? '1P' : '3P'}</div>
        </div>
      )}
    </div>
  );
}
