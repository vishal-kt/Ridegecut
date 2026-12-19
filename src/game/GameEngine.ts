import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { AudioManager } from './audio/AudioManager';
import { BikeCamera } from './bike/BikeCamera';
import {
  buildHudSnapshot,
  createInitialBikeState,
  resetBikeToTrackS,
  stepBike,
} from './bike/BikeController';
import { BikeInput } from './bike/BikeInput';
import type { BikeState, HudSnapshot } from './bike/bikeTypes';
import { BikeVisuals, ThirdPersonBikeVisuals } from './bike/BikeVisuals';
import { PHYSICS_CONFIG, type GameSettings } from './config/gameConfig';
import { getGraphicsPreset } from './config/graphicsPresets';
import { GameClock } from './core/GameClock';
import type { GamePhase } from './core/GameState';
import { buildEnvironment, type BuiltEnvironment } from './environment/EnvironmentBuilder';
import { buildTrackMesh, type BuiltTrack } from './track/TrackBuilder';
import {
  sampleNodeAtS,
  sampleTrackAt,
  type TrackDefinition,
} from './track/TrackDefinition';
import { getSurfaceProfile } from './track/TrackSurface';
import { createProceduralTextures, type ProceduralTextureSet } from './utils/textures';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onCountdownTick: (value: number | null) => void;
  onFinishRun: (params: {
    rawTimeSec: number;
    crashes: number;
    splitTimesSec: number[];
    topSpeedKmh: number;
  }) => void;
  onToggleMute: () => void;
  onToggleCameraMode: () => void;
  onToggleDebug: () => void;
  onWebglError: (message: string) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet | null = null;
  private builtTrack: BuiltTrack | null = null;
  private builtEnv: BuiltEnvironment | null = null;
  private cockpit: BikeVisuals | null = null;
  private thirdPerson: ThirdPersonBikeVisuals | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;

  private readonly input = new BikeInput();
  private readonly clock = new GameClock();
  private readonly bikeCam = new BikeCamera();
  public readonly audio = new AudioManager();

  private track: TrackDefinition;
  private bike: BikeState;
  private settings: GameSettings;
  private phase: GamePhase = 'MAIN_MENU';
  private countdownSec = 0;
  private lastCountdownInt = 4;

  private frameId = 0;
  private lastTimeMs = 0;
  private hudEmitAccum = 0;
  private titleTourTime = 0;
  private disposed = false;

  private lastCheckpointBanner: HudSnapshot['lastCheckpointBanner'] = null;
  private checkpointBannerTimer = 0;
  private lastCrashReason: string | null = null;
  private contextLost = false;
  private activePresetId: GameSettings['graphicsPreset'];

  private readonly onResizeBound: () => void;
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onBlurBound: () => void;
  private readonly onVisibilityBound: () => void;

  constructor(
    container: HTMLElement,
    initialTrack: TrackDefinition,
    initialSettings: GameSettings,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.track = initialTrack;
    this.settings = { ...initialSettings };
    this.activePresetId = initialSettings.graphicsPreset;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      68,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      900,
    );
    this.scene.add(this.camera);

    this.bike = createInitialBikeState(this.track);
    this.input.setSensitivity(this.settings.steeringSensitivity);
    this.input.setMouseSteerEnabled(this.settings.mouseSteer);
    this.audio.setVolume(this.settings.volume);
    this.audio.setMuted(this.settings.muted);

    this.onResizeBound = () => this.resize();
    this.onKeyDownBound = (e) => this.handleKeyDown(e);
    this.onKeyUpBound = (e) => this.input.handleKeyUp(e.code);
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onBlurBound = () => this.input.clearHeldInputs();
    this.onVisibilityBound = () => {
      if (document.hidden) this.input.clearHeldInputs();
    };
  }

  mount(): void {
    try {
      const preset = getGraphicsPreset(this.settings.graphicsPreset);
      const renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio),
      );
      renderer.shadowMap.enabled = preset.enableShadows && !this.isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setSize(
        Math.max(1, this.container.clientWidth),
        Math.max(1, this.container.clientHeight),
      );

      this.container.appendChild(renderer.domElement);
      this.renderer = renderer;

      // WebGL context loss/restore guards
      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.contextLost = true;
      });
      renderer.domElement.addEventListener('webglcontextrestored', () => {
        this.contextLost = false;
      });

      // Studio PBR environment reflections via RoomEnvironment (zero external assets)
      const pmrem = new THREE.PMREMGenerator(renderer);
      this.envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envTarget.texture;
      pmrem.dispose();

      // Procedural texture library
      this.textures = createProceduralTextures(renderer.capabilities.getMaxAnisotropy());

      // First-person cockpit attached to camera
      this.cockpit = new BikeVisuals(this.textures);
      this.camera.add(this.cockpit.root);

      // Build track + forest world + optional post-processing
      this.rebuildWorld();

      if (!this.isSoftwareGl) {
        renderer.compile(this.scene, this.camera);
      }

      window.addEventListener('resize', this.onResizeBound);
      window.addEventListener('keydown', this.onKeyDownBound, { passive: false });
      window.addEventListener('keyup', this.onKeyUpBound);
      window.addEventListener('mousemove', this.onMouseMoveBound);
      window.addEventListener('blur', this.onBlurBound);
      document.addEventListener('visibilitychange', this.onVisibilityBound);

      this.lastTimeMs = performance.now();
      this.emitHud(true);
      this.scheduleNextTick();
    } catch {
      this.callbacks.onWebglError('WebGL initialization failed.');
    }
  }

  private rebuildWorld(): void {
    if (!this.textures || !this.renderer) return;
    if (this.builtTrack) {
      this.scene.remove(this.builtTrack.group);
      this.builtTrack.dispose();
      this.builtTrack = null;
    }
    if (this.builtEnv) {
      this.builtEnv.dispose();
      this.builtEnv = null;
    }

    const preset = getGraphicsPreset(this.settings.graphicsPreset);
    this.activePresetId = preset.id;
    this.camera.far = 900;
    this.camera.updateProjectionMatrix();

    this.builtTrack = buildTrackMesh(
      this.track,
      this.textures,
      preset.enableShadows && !this.isSoftwareGl,
    );
    this.scene.add(this.builtTrack.group);

    this.builtEnv = buildEnvironment(
      this.scene,
      this.track,
      this.textures,
      preset,
      this.isSoftwareGl,
    );
    this.builtEnv.updateSunFollow(this.bike.x, this.bike.y, this.bike.z);

    if (this.thirdPerson) {
      this.scene.remove(this.thirdPerson.root);
      this.thirdPerson.dispose();
      this.thirdPerson = null;
    }
    this.thirdPerson = new ThirdPersonBikeVisuals(
      this.textures,
      preset.enableShadows && !this.isSoftwareGl,
    );
    this.thirdPerson.root.visible = false;
    this.scene.add(this.thirdPerson.root);

    this.rebuildPostProcessing(preset);
  }

  private rebuildPostProcessing(preset: ReturnType<typeof getGraphicsPreset>): void {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
    if (!this.renderer || this.isSoftwareGl || !preset.enablePostProcessing) {
      return;
    }
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));
    const bloom = new UnrealBloomPass(
      new THREE.Vector2(w, h),
      preset.bloomStrength,
      0.35,
      0.92,
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
    this.composer = composer;
    this.bloomPass = bloom;
  }

  setTrack(track: TrackDefinition): void {
    if (track.id === this.track.id) return;
    this.track = track;
    this.bike = createInitialBikeState(track);
    this.clock.reset();
    this.bikeCam.reset(this.bike.pitchAngle);
    this.lastCheckpointBanner = null;
    this.lastCrashReason = null;
    this.rebuildWorld();
    this.emitHud(true);
  }

  updateSettings(settings: GameSettings): void {
    const presetChanged = settings.graphicsPreset !== this.activePresetId;
    this.settings = { ...settings };
    this.input.setSensitivity(settings.steeringSensitivity);
    this.input.setMouseSteerEnabled(settings.mouseSteer);
    this.audio.setVolume(settings.volume);
    this.audio.setMuted(settings.muted);

    if (this.renderer && presetChanged) {
      const preset = getGraphicsPreset(settings.graphicsPreset);
      this.renderer.setPixelRatio(
        this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio),
      );
      this.renderer.shadowMap.enabled = preset.enableShadows && !this.isSoftwareGl;
      this.rebuildWorld();
    }
  }

  setTouchInput(next: { steer?: number; pedal?: number; brake?: number; hopHeld?: boolean }): void {
    this.input.setTouchInput(next);
  }

  startRun(skipCountdown = false): void {
    this.audio.unlock();
    this.input.clearHeldInputs();
    this.bike = createInitialBikeState(this.track);
    this.clock.reset();
    this.bikeCam.reset(this.bike.pitchAngle);
    this.lastCheckpointBanner = null;
    this.checkpointBannerTimer = 0;
    this.lastCrashReason = null;

    if (skipCountdown) {
      this.countdownSec = 0;
      this.setPhase('RACING');
      this.callbacks.onCountdownTick(null);
      this.audio.playCountdownBeep(true);
    } else {
      this.countdownSec = PHYSICS_CONFIG.countdownSec;
      this.lastCountdownInt = 4;
      this.setPhase('COUNTDOWN');
      this.callbacks.onCountdownTick(3);
      this.audio.playCountdownBeep(false);
    }
    this.emitHud(true);
  }

  restartRun(skipCountdown = false): void {
    this.startRun(skipCountdown);
  }

  pause(): void {
    if (this.phase === 'RACING' || this.phase === 'COUNTDOWN' || this.phase === 'CRASHED') {
      this.clock.setPaused(true);
      this.input.clearHeldInputs();
      this.audio.silenceLoops();
      this.setPhase('PAUSED');
      if (document.pointerLockElement) {
        document.exitPointerLock?.();
      }
    }
  }

  resume(): void {
    if (this.phase === 'PAUSED') {
      this.clock.setPaused(false);
      this.lastTimeMs = performance.now();
      this.setPhase(this.countdownSec > 0 ? 'COUNTDOWN' : 'RACING');
    }
  }

  returnToMenu(): void {
    this.clock.reset();
    this.audio.silenceLoops();
    this.input.clearHeldInputs();
    this.bike = createInitialBikeState(this.track);
    this.bikeCam.reset(this.bike.pitchAngle);
    this.lastCheckpointBanner = null;
    this.lastCrashReason = null;
    this.countdownSec = 0;
    this.callbacks.onCountdownTick(null);
    this.setPhase('MAIN_MENU');
    this.emitHud(true);
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.callbacks.onPhaseChange(phase);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }
    this.audio.unlock();
    this.input.handleKeyDown(e.code, e.repeat);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.settings.mouseSteer || this.phase !== 'RACING') return;
    const width = Math.max(1, window.innerWidth);
    const normX = (e.clientX / width) * 2 - 1;
    this.input.setMousePositionNormalized(normX);
  }

  private resize(): void {
    if (!this.renderer) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.resolution.set(w, h);
    }
  }

  private afterDraw(cb: () => void): void {
    if (!this.renderer) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 80);
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = Math.min((now - this.lastTimeMs) / 1000, PHYSICS_CONFIG.maxFrameDt);
    this.lastTimeMs = now;

    // Poll unified input edges
    const inp = this.input.poll();
    if (inp.mutePressed) this.callbacks.onToggleMute();
    if (inp.cameraTogglePressed) this.callbacks.onToggleCameraMode();
    if (inp.debugPressed) this.callbacks.onToggleDebug();

    if (inp.pausePressed && (this.phase === 'RACING' || this.phase === 'COUNTDOWN' || this.phase === 'PAUSED')) {
      if (this.phase === 'PAUSED') this.resume();
      else this.pause();
    }

    if (inp.restartPressed && this.phase !== 'MAIN_MENU') {
      this.restartRun(false);
    }

    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer -= rawDt;
      if (this.checkpointBannerTimer <= 0) {
        this.lastCheckpointBanner = null;
      }
    }

    if (this.phase === 'MAIN_MENU') {
      // Live trailhead scenic camera tour framed through the START arch
      this.titleTourTime += rawDt;
      const sway = Math.sin(this.titleTourTime * 0.28) * 1.1;
      const startNode = sampleNodeAtS(this.track, 0.5 + Math.sin(this.titleTourTime * 0.14) * 0.5);
      const lookNode = sampleNodeAtS(this.track, 42);
      const eye = sampleTrackAt(this.track, startNode.s, sway, false);
      this.camera.position.set(eye.x, eye.y + 2.55 + Math.sin(this.titleTourTime * 0.45) * 0.1, eye.z);
      this.camera.lookAt(lookNode.x, lookNode.y + 1.1, lookNode.z);
      if (this.cockpit) this.cockpit.root.visible = false;
      if (this.thirdPerson) this.thirdPerson.root.visible = false;
      this.builtEnv?.updateSunFollow(eye.x, eye.y, eye.z);
      this.builtEnv?.updateAmbientMotes(rawDt);
      this.audio.updateContinuous({
        active: false,
        speedMps: 0,
        grounded: true,
        pedaling: false,
        braking: 0,
        surface: 'dirt',
        dt: rawDt,
      });
    } else if (this.phase === 'COUNTDOWN') {
      const isTP = this.settings.cameraMode === 'third-person';
      if (this.cockpit) this.cockpit.root.visible = !isTP;
      if (this.thirdPerson) this.thirdPerson.root.visible = isTP;
      this.countdownSec = Math.max(0, this.countdownSec - rawDt);
      const ceilVal = Math.ceil(this.countdownSec);
      if (ceilVal !== this.lastCountdownInt && ceilVal >= 1) {
        this.lastCountdownInt = ceilVal;
        this.callbacks.onCountdownTick(ceilVal);
        this.audio.playCountdownBeep(false);
      }
      if (this.countdownSec <= 0) {
        this.setPhase('RACING');
        this.callbacks.onCountdownTick(0);
        this.audio.playCountdownBeep(true);
        window.setTimeout(() => {
          if (this.phase === 'RACING') this.callbacks.onCountdownTick(null);
        }, 650);
      }
      this.bikeCam.update(
        this.camera,
        this.bike,
        this.settings.cameraShake,
        rawDt,
        this.settings.cameraMode,
        this.track,
      );
      this.cockpit?.update(this.bike, 0, rawDt, this.settings.speedUnit);
      this.thirdPerson?.update(this.bike, rawDt);
      this.builtEnv?.updateSunFollow(this.bike.x, this.bike.y, this.bike.z);
      this.builtEnv?.updateAmbientMotes(rawDt);
    } else if (this.phase === 'RACING' || this.phase === 'CRASHED') {
      const isTP = this.settings.cameraMode === 'third-person';
      if (this.cockpit) this.cockpit.root.visible = !isTP;
      if (this.thirdPerson) this.thirdPerson.root.visible = isTP;

      this.clock.tick(
        rawDt,
        (stepDt) => {
          const ev = stepBike(this.bike, this.track, inp, {
            ridingMode: this.settings.ridingMode,
            difficulty: this.settings.difficulty,
            raceTimeSec: this.clock.getRaceTime(),
            dt: stepDt,
          });

          if (ev.jumped) this.audio.playJump();
          if (ev.landed) {
            this.bikeCam.addLandingDip(ev.landingImpactMps);
            this.audio.playLanding(ev.landingImpactMps);
          }
          if (ev.bumpIntensity > 0.25) {
            this.bikeCam.addTrauma(ev.bumpIntensity * 0.14);
          }
          if (ev.crashed) {
            this.lastCrashReason = ev.crashReason;
            this.bikeCam.addTrauma(0.85);
            this.audio.playCrash();
            this.setPhase('CRASHED');
          }
          if (ev.respawned) {
            this.lastCrashReason = null;
            this.bikeCam.reset(this.bike.pitchAngle);
            this.setPhase('RACING');
          }
          if (ev.checkpointPassed !== null && ev.checkpointSplitSec !== null) {
            this.audio.playCheckpoint();
            this.lastCheckpointBanner = {
              label: `CP ${ev.checkpointPassed}`,
              splitSec: ev.checkpointSplitSec,
              id: ev.checkpointPassed,
            };
            this.checkpointBannerTimer = 2.0;
          }
          if (ev.finished) {
            this.audio.playFinish();
            this.audio.silenceLoops();
            this.setPhase('RESULTS');
            this.callbacks.onFinishRun({
              rawTimeSec: this.clock.getRaceTime(),
              crashes: this.bike.crashCount,
              splitTimesSec: [...this.bike.splitTimesSec],
              topSpeedKmh: Math.round(this.bike.topSpeedMps * 3.6),
            });
          }
        },
        this.phase === 'RACING' || this.phase === 'CRASHED',
      );

      this.bikeCam.update(
        this.camera,
        this.bike,
        this.settings.cameraShake,
        rawDt,
        this.settings.cameraMode,
        this.track,
      );
      this.cockpit?.update(this.bike, this.clock.getRaceTime(), rawDt, this.settings.speedUnit);
      this.thirdPerson?.update(this.bike, rawDt);
      this.builtEnv?.updateSunFollow(this.bike.x, this.bike.y, this.bike.z);
      this.builtEnv?.updateAmbientMotes(rawDt);

      const surf = getSurfaceProfile(this.bike.ground.surface);
      const backX = this.bike.x - Math.sin(this.bike.heading) * 1.1;
      const backZ = this.bike.z + Math.cos(this.bike.heading) * 1.1;
      this.builtEnv?.updateParticles(
        rawDt,
        this.bike.ground.grounded && this.bike.speed > 5,
        backX,
        this.bike.y,
        backZ,
        this.bike.speed,
        surf.dustIntensity,
        surf.colorHex,
      );

      this.audio.updateContinuous({
        active: this.phase === 'RACING',
        speedMps: this.bike.speed,
        grounded: this.bike.ground.grounded,
        pedaling: inp.pedal > 0.1,
        braking: inp.brake,
        surface: this.bike.ground.surface,
        dt: rawDt,
      });
    } else if (this.phase === 'RESULTS') {
      // Gentle overview overlooking the finish chute with third-person bike visible
      const fin = sampleNodeAtS(this.track, this.track.totalLengthM - 16);
      this.camera.position.set(fin.x + 5, fin.y + 4.5, fin.z + 8);
      this.camera.lookAt(this.bike.x, this.bike.y + 1.1, this.bike.z);
      if (this.cockpit) this.cockpit.root.visible = false;
      if (this.thirdPerson) {
        this.thirdPerson.root.visible = true;
        this.thirdPerson.update(this.bike, rawDt);
      }
      this.builtEnv?.updateAmbientMotes(rawDt);
    }

    // Throttle React HUD updates (~12 Hz)
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud(false, inp.usingGamepad);
    }

    if (this.renderer && !this.contextLost) {
      if (this.composer) {
        this.composer.render();
      } else {
        this.renderer.render(this.scene, this.camera);
      }
    }

    this.scheduleNextTick();
  }

  private emitHud(force: boolean, usingGamepad = false): void {
    if (force) this.hudEmitAccum = 0;
    this.callbacks.onHudUpdate(
      buildHudSnapshot(
        this.bike,
        this.track,
        this.clock.getRaceTime(),
        this.lastCheckpointBanner,
        this.lastCrashReason,
        usingGamepad,
      ),
    );
  }

  resetToCheckpoint(): void {
    if (this.phase !== 'RACING' && this.phase !== 'CRASHED') return;
    resetBikeToTrackS(this.bike, this.track, this.bike.lastRespawnS);
    this.bikeCam.reset(this.bike.pitchAngle);
    this.lastCrashReason = null;
    this.setPhase('RACING');
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    window.removeEventListener('blur', this.onBlurBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);

    this.builtTrack?.dispose();
    this.builtEnv?.dispose();
    this.cockpit?.dispose();
    this.thirdPerson?.dispose();
    this.composer?.dispose();
    this.textures?.dispose();
    this.envTarget?.dispose();
    this.audio.dispose();

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }
}
