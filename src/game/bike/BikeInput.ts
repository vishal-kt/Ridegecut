import { DEFAULT_KEY_BINDINGS, type KeyBindings } from '../config/gameConfig';
import { clamp } from '../utils/math';
import type { BikeInputState } from './bikeTypes';

export interface TouchInputState {
  steer: number; // -1..1
  pedal: number; // 0..1
  brake: number; // 0..1
  hopHeld: boolean;
}

/**
 * Normalizes keyboard, mouse analog steering, touch controls, and Gamepad API
 * into a unified BikeInputState with edge-triggered one-shot actions.
 */
export class BikeInput {
  private readonly keysHeld = new Set<string>();
  private readonly pendingPressed = new Set<string>();
  private touch: TouchInputState = { steer: 0, pedal: 0, brake: 0, hopHeld: false };
  private touchHopQueued = false;
  private mouseSteerNormalized = 0;
  private mouseSteerEnabled = false;
  private sensitivity = 1.0;
  private bindings: KeyBindings = DEFAULT_KEY_BINDINGS;
  private gamepadHopWasPressed = false;
  private gamepadPauseWasPressed = false;
  private gamepadRestartWasPressed = false;
  private usingGamepad = false;

  setSensitivity(sensitivity: number): void {
    this.sensitivity = clamp(sensitivity, 0.5, 1.8);
  }

  setMouseSteerEnabled(enabled: boolean): void {
    this.mouseSteerEnabled = enabled;
    if (!enabled) this.mouseSteerNormalized = 0;
  }

  setBindings(bindings: KeyBindings): void {
    this.bindings = bindings;
  }

  setTouchInput(next: Partial<TouchInputState>): void {
    if (next.hopHeld && !this.touch.hopHeld) {
      this.touchHopQueued = true;
    }
    this.touch = { ...this.touch, ...next };
  }

  setMousePositionNormalized(normX: number): void {
    // normX in [-1, 1] from viewport center
    const deadzone = 0.06;
    const abs = Math.abs(normX);
    if (abs < deadzone) {
      this.mouseSteerNormalized = 0;
      return;
    }
    const scaled = (abs - deadzone) / (1 - deadzone);
    this.mouseSteerNormalized = Math.sign(normX) * clamp(scaled * 1.15, 0, 1);
  }

  handleKeyDown(code: string, repeat = false): void {
    if (!repeat) {
      this.pendingPressed.add(code);
    }
    this.keysHeld.add(code);
  }

  handleKeyUp(code: string): void {
    this.keysHeld.delete(code);
  }

  clearHeldInputs(): void {
    this.keysHeld.clear();
    this.pendingPressed.clear();
    this.touch = { steer: 0, pedal: 0, brake: 0, hopHeld: false };
    this.touchHopQueued = false;
    this.mouseSteerNormalized = 0;
  }

  private isAnyHeld(codes: string[]): boolean {
    for (let i = 0; i < codes.length; i++) {
      if (this.keysHeld.has(codes[i])) return true;
    }
    return false;
  }

  private consumeAnyPressed(codes: string[]): boolean {
    let hit = false;
    for (let i = 0; i < codes.length; i++) {
      if (this.pendingPressed.delete(codes[i])) {
        hit = true;
      }
    }
    return hit;
  }

  poll(): BikeInputState {
    let pedal = this.isAnyHeld(this.bindings.pedal) ? 1 : 0;
    let brake = this.isAnyHeld(this.bindings.brake) ? 1 : 0;
    let steer = 0;
    if (this.isAnyHeld(this.bindings.left)) steer -= 1;
    if (this.isAnyHeld(this.bindings.right)) steer += 1;

    if (this.mouseSteerEnabled && Math.abs(steer) < 0.01) {
      steer = this.mouseSteerNormalized;
    }

    // Merge touch input
    pedal = Math.max(pedal, this.touch.pedal);
    brake = Math.max(brake, this.touch.brake);
    if (Math.abs(this.touch.steer) > Math.abs(steer)) {
      steer = this.touch.steer;
    }

    let hopPressed = this.consumeAnyPressed(this.bindings.hop) || this.touchHopQueued;
    this.touchHopQueued = false;
    const cameraTogglePressed = this.consumeAnyPressed(this.bindings.cameraToggle);
    let restartPressed = this.consumeAnyPressed(this.bindings.restart);
    let pausePressed = this.consumeAnyPressed(this.bindings.pause);
    const mutePressed = this.consumeAnyPressed(this.bindings.mute);
    const debugPressed = this.consumeAnyPressed(this.bindings.debug);

    // Safe Gamepad API polling (only in browser)
    let gpActive = false;
    if (typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function') {
      const pads = navigator.getGamepads();
      for (let i = 0; i < pads.length; i++) {
        const pad = pads[i];
        if (!pad || !pad.connected) continue;
        const rawAxis = pad.axes[0] ?? 0;
        const dz = 0.14;
        const gpSteer =
          Math.abs(rawAxis) < dz
            ? 0
            : Math.sign(rawAxis) * ((Math.abs(rawAxis) - dz) / (1 - dz));
        const gpPedal = pad.buttons[7]?.value ?? 0; // RT
        const gpBrake = pad.buttons[6]?.value ?? 0; // LT
        const gpHop = Boolean(pad.buttons[0]?.pressed); // A/Cross
        const gpRestart = Boolean(pad.buttons[3]?.pressed); // Y/Triangle
        const gpPause = Boolean(pad.buttons[9]?.pressed); // Start/Options

        if (
          Math.abs(gpSteer) > 0.01 ||
          gpPedal > 0.05 ||
          gpBrake > 0.05 ||
          gpHop ||
          gpPause ||
          gpRestart
        ) {
          gpActive = true;
          this.usingGamepad = true;
        }
        if (Math.abs(gpSteer) > Math.abs(steer)) steer = gpSteer;
        pedal = Math.max(pedal, gpPedal);
        brake = Math.max(brake, gpBrake);

        if (gpHop && !this.gamepadHopWasPressed) hopPressed = true;
        if (gpPause && !this.gamepadPauseWasPressed) pausePressed = true;
        if (gpRestart && !this.gamepadRestartWasPressed) restartPressed = true;

        this.gamepadHopWasPressed = gpHop;
        this.gamepadPauseWasPressed = gpPause;
        this.gamepadRestartWasPressed = gpRestart;
        break;
      }
    }

    if (!gpActive && (pedal > 0 || brake > 0 || Math.abs(steer) > 0)) {
      if (this.isAnyHeld(this.bindings.pedal) || this.isAnyHeld(this.bindings.brake) || this.isAnyHeld(this.bindings.left) || this.isAnyHeld(this.bindings.right)) {
        this.usingGamepad = false;
      }
    }

    return {
      pedal: clamp(pedal, 0, 1),
      brake: clamp(brake, 0, 1),
      steer: clamp(steer * this.sensitivity, -1, 1),
      hopPressed,
      cameraTogglePressed,
      restartPressed,
      pausePressed,
      mutePressed,
      debugPressed,
      usingGamepad: this.usingGamepad,
    };
  }
}
