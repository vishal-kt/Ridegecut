import * as THREE from 'three';
import type { CameraMode } from '../config/gameConfig';
import { sampleTrackAt, type TrackDefinition } from '../track/TrackDefinition';
import { clamp, damp, wrapAngle } from '../utils/math';
import type { BikeState } from './bikeTypes';

/**
 * Dual-mode MTB camera rig:
 * - First-person (default): eye-level cockpit view with smooth damping, speed FOV,
 *   landing dip, terrain vibration, trauma shake, and crash tumble.
 * - Third-person chase (optional): spring-damped behind-and-above follow camera
 *   with terrain-height collision avoidance so it never clips under the slope.
 */
export class BikeCamera {
  private smoothPitch = -0.14;
  private smoothRoll = 0;
  private smoothHeadY = 1.54;
  private smoothFov = 68;
  private smoothChaseYaw = 0;
  private smoothChasePos = new THREE.Vector3();
  private chaseInitialized = false;
  private landingDip = 0;
  private trauma = 0;
  private vibTime = 0;

  private readonly _euler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _lookAt = new THREE.Vector3();

  reset(initialPitch: number, initialHeading = 0): void {
    this.smoothPitch = initialPitch;
    this.smoothRoll = 0;
    this.smoothHeadY = 1.54;
    this.smoothFov = 68;
    this.smoothChaseYaw = initialHeading;
    this.chaseInitialized = false;
    this.landingDip = 0;
    this.trauma = 0;
    this.vibTime = 0;
  }

  addTrauma(amount: number): void {
    this.trauma = clamp(this.trauma + amount, 0, 1);
  }

  addLandingDip(impactMps: number): void {
    this.landingDip = clamp(this.landingDip + impactMps * 0.018, 0, 0.22);
    this.addTrauma(clamp(impactMps * 0.055, 0.12, 0.65));
  }

  update(
    camera: THREE.PerspectiveCamera,
    bike: BikeState,
    shakeScale: number,
    dt: number,
    mode: CameraMode = 'first-person',
    track?: TrackDefinition,
  ): void {
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.landingDip = damp(this.landingDip, 0, 8.5, dt);
    this.vibTime += dt * (10 + bike.speed * 1.4);

    const surfRough =
      bike.ground.surface === 'rock'
        ? 1.0
        : bike.ground.surface === 'gravel'
          ? 0.68
          : bike.ground.surface === 'wood'
            ? 0.25
            : 0.38;
    const speedFactor = bike.ground.grounded ? clamp(bike.speed / 16, 0, 1) : 0.08;
    const shakePow = this.trauma * this.trauma * shakeScale;

    if (mode === 'third-person') {
      // Smooth heading follow with minimal lag so steering stays crisp
      const dYaw = wrapAngle(bike.heading - this.smoothChaseYaw);
      this.smoothChaseYaw += dYaw * (1 - Math.exp(-8.5 * dt));

      const distBack = 3.55 + clamp(bike.speed / 24, 0, 1) * 0.45 + (bike.crashTimerSec > 0 ? 1.1 : 0);
      const heightUp = 1.92 - this.landingDip * 0.45 + (bike.crashTimerSec > 0 ? 0.55 : 0);

      const targetX = bike.x - Math.sin(this.smoothChaseYaw) * distBack;
      const targetZ = bike.z + Math.cos(this.smoothChaseYaw) * distBack;
      let targetY = bike.y + heightUp;

      // Terrain collision pull-in: never clip below slope surface behind rider
      if (track) {
        const backSample = sampleTrackAt(track, Math.max(0, bike.trackS - distBack), bike.lateral, false);
        targetY = Math.max(targetY, backSample.baseY + 0.85);
      }

      if (!this.chaseInitialized) {
        this.smoothChasePos.set(targetX, targetY, targetZ);
        this.chaseInitialized = true;
      } else {
        this.smoothChasePos.x = damp(this.smoothChasePos.x, targetX, 11.5, dt);
        this.smoothChasePos.y = damp(this.smoothChasePos.y, targetY, 9.5, dt);
        this.smoothChasePos.z = damp(this.smoothChasePos.z, targetZ, 11.5, dt);
      }

      const vibAmp = 0.012 * surfRough * speedFactor * shakeScale;
      const jitterX = Math.cos(this.vibTime * 2.1) * vibAmp + Math.sin(this.vibTime * 4.5) * 0.08 * shakePow;
      const jitterY = Math.sin(this.vibTime * 1.6) * vibAmp + Math.cos(this.vibTime * 5.1) * 0.07 * shakePow;

      camera.position.set(
        this.smoothChasePos.x + jitterX,
        this.smoothChasePos.y + jitterY,
        this.smoothChasePos.z,
      );

      this._lookAt.set(
        bike.x + Math.sin(bike.heading) * 3.8,
        bike.y + 1.05,
        bike.z - Math.cos(bike.heading) * 3.8,
      );
      camera.lookAt(this._lookAt);

      const targetFov = 62 + clamp((bike.speed - 4) / 18, 0, 1) * 10;
      this.smoothFov = damp(this.smoothFov, targetFov, 4.5, dt);
      if (Math.abs(camera.fov - this.smoothFov) > 0.05) {
        camera.fov = this.smoothFov;
        camera.updateProjectionMatrix();
      }
      return;
    }

    // --- Default First-Person Camera ---
    this.chaseInitialized = false;
    const suspDrop = bike.suspension.front.compression * 0.38;
    const targetHeadY = 1.54 - suspDrop - this.landingDip;
    this.smoothHeadY = damp(this.smoothHeadY, targetHeadY, 13.0, dt);

    const targetPitch = bike.pitchAngle - 0.11;
    this.smoothPitch = damp(this.smoothPitch, targetPitch, 9.0, dt);

    const targetRoll = -bike.leanAngle * 0.56;
    this.smoothRoll = damp(this.smoothRoll, targetRoll, 9.2, dt);

    const targetFov = 68 + clamp((bike.speed - 4) / 18, 0, 1) * 11;
    this.smoothFov = damp(this.smoothFov, targetFov, 4.5, dt);
    if (Math.abs(camera.fov - this.smoothFov) > 0.05) {
      camera.fov = this.smoothFov;
      camera.updateProjectionMatrix();
    }

    const vibAmp = 0.0085 * surfRough * speedFactor * shakeScale;
    const vibY = Math.sin(this.vibTime * 1.7) * vibAmp;
    const vibX = Math.cos(this.vibTime * 2.3) * vibAmp * 0.5;
    const shakePitch = Math.sin(this.vibTime * 4.7) * 0.045 * shakePow;
    const shakeRoll = Math.cos(this.vibTime * 3.9) * 0.055 * shakePow;

    const camX = bike.x + vibX;
    let camY = bike.y + this.smoothHeadY + vibY;
    const camZ = bike.z;

    let finalPitch = this.smoothPitch + shakePitch;
    let finalRoll = this.smoothRoll + shakeRoll;
    let finalYaw = -bike.heading;

    if (bike.crashTimerSec > 0) {
      const p = bike.crashTumbleProgress;
      const drop = Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5);
      camY -= drop * 0.92;
      finalRoll += Math.sin(p * Math.PI * 1.2) * 0.95;
      finalPitch -= drop * 0.38;
      finalYaw += Math.sin(p * Math.PI) * 0.45;
    }

    camera.position.set(camX, camY, camZ);
    this._euler.set(finalPitch, finalYaw, finalRoll, 'YXZ');
    camera.quaternion.setFromEuler(this._euler);
  }
}
