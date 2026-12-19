import { useEffect, useRef } from 'react';
import { GameEngine, type EngineCallbacks } from './GameEngine';
import type { GameSettings } from './config/gameConfig';
import type { TrackDefinition } from './track/TrackDefinition';

export interface GameCanvasProps {
  initialTrack: TrackDefinition;
  initialSettings: GameSettings;
  callbacks: EngineCallbacks;
  engineRef: React.MutableRefObject<GameEngine | null>;
}

/**
 * Isolated WebGL mount container. Initializes GameEngine strictly once so
 * React HUD state updates never recreate or reset the 3D scene.
 */
export function GameCanvas({
  initialTrack,
  initialSettings,
  callbacks,
  engineRef,
}: GameCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef(callbacks);
  const trackRef = useRef(initialTrack);
  const settingsRef = useRef(initialSettings);

  callbacksRef.current = callbacks;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new GameEngine(container, trackRef.current, settingsRef.current, {
      onHudUpdate: (s) => callbacksRef.current.onHudUpdate(s),
      onPhaseChange: (p) => callbacksRef.current.onPhaseChange(p),
      onCountdownTick: (v) => callbacksRef.current.onCountdownTick(v),
      onFinishRun: (r) => callbacksRef.current.onFinishRun(r),
      onToggleMute: () => callbacksRef.current.onToggleMute(),
      onToggleCameraMode: () => callbacksRef.current.onToggleCameraMode(),
      onToggleDebug: () => callbacksRef.current.onToggleDebug(),
      onWebglError: (msg) => callbacksRef.current.onWebglError(msg),
    });

    engineRef.current = engine;
    engine.mount();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [engineRef]);

  return (
    <div
      ref={mountRef}
      data-testid="game-canvas"
      className="fixed inset-0 w-full h-full overflow-hidden"
      aria-label="Ridgecut 3D downhill mountain biking viewport"
    />
  );
}
