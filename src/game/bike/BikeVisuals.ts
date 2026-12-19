import * as THREE from 'three';
import type { SpeedUnit } from '../config/gameConfig';
import { clamp, convertSpeedFromKmh, damp, speedUnitLabel } from '../utils/math';
import { drawBikeComputer, type ProceduralTextureSet } from '../utils/textures';
import type { BikeState } from './bikeTypes';

/**
 * Hero first-person DH MTB cockpit mounted relative to the camera:
 * hydroformed 35mm riser handlebar, ribbed rubber lock-on grips + bar plugs,
 * hydraulic brake levers/reservoirs, right-hand shifter pod, curved braided brake hoses,
 * CNC stem + faceplate bolts + top cap + headtube/top-tube peek, live stem GPS computer,
 * dual-crown DH fork with Kashima stanchions, machined crowns, lower sliders, arch bridge,
 * axle, knobby front tire + disc brake rotor & caliper, and rounded gloved hands & forearms.
 */
export class BikeVisuals {
  public readonly root = new THREE.Group();
  private readonly bikeFrame = new THREE.Group();
  private readonly steerPivot = new THREE.Group();
  private readonly forkLowers = new THREE.Group();
  private readonly wheelGroup = new THREE.Group();
  private readonly computerCtx: CanvasRenderingContext2D;
  private readonly computerTex: THREE.CanvasTexture;
  private lastComputerDraw = -1;
  private lastDisplaySpeed = -1;
  private lastDisplayDist = -1;
  private lastUnit: SpeedUnit = 'kmh';

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private smoothSteer = 0;
  private smoothLean = 0;
  private smoothComp = 0;

  constructor(textures: ProceduralTextureSet) {
    this.computerCtx = textures.computerCtx;
    this.computerTex = textures.computerTexture;

    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const barMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x1e2224, roughness: 0.32, metalness: 0.78 }),
    );
    const stemMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x454a50, roughness: 0.24, metalness: 0.88 }),
    );
    const boltMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.2, metalness: 0.95 }),
    );
    const accentMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xe86b2c, roughness: 0.3, metalness: 0.65 }),
    );
    const framePaintMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x2c4738, roughness: 0.32, metalness: 0.42 }),
    );
    const rubberMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.9, metalness: 0.04 }),
    );
    const hoseMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.52, metalness: 0.2 }),
    );
    const stanchionMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xc5a059, roughness: 0.14, metalness: 0.94 }),
    );
    const gloveMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.84, metalness: 0.04 }),
    );
    const gloveLeatherMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: 0.68, metalness: 0.08 }),
    );
    const gloveAccentMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xdc5d26, roughness: 0.58, metalness: 0.06 }),
    );
    const sleeveMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x35503f, roughness: 0.86, metalness: 0.02 }),
    );
    const screenMat = regMat(
      new THREE.MeshBasicMaterial({ map: this.computerTex }),
    );
    const tireMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1d1e1f,
        normalMap: textures.tireNormalMap,
        normalScale: new THREE.Vector2(1.4, 1.4),
        roughness: 0.92,
        metalness: 0.02,
      }),
    );

    // Lower foreground cockpit framing leaving the trail completely clear
    this.root.position.set(0, -0.315, -0.55);
    this.bikeFrame.rotation.x = 0.22;
    this.root.add(this.bikeFrame);
    this.bikeFrame.add(this.steerPivot);

    // Subtle painted top-tube & headtube peek beneath stem
    const headTube = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.028, 0.031, 0.14, 14)),
      framePaintMat,
    );
    headTube.position.set(0, -0.09, 0.036);
    this.bikeFrame.add(headTube);

    const topTube = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.021, 0.024, 0.34, 12)),
      framePaintMat,
    );
    topTube.rotation.x = Math.PI / 2 - 0.36;
    topTube.position.set(0, -0.145, 0.21);
    this.bikeFrame.add(topTube);

    // --- 1. Sculpted 35mm Riser Handlebar ---
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.425, 0.048, 0.042),
      new THREE.Vector3(-0.26, 0.033, 0.008),
      new THREE.Vector3(-0.1, 0.004, -0.008),
      new THREE.Vector3(0.0, 0.0, -0.01),
      new THREE.Vector3(0.1, 0.004, -0.008),
      new THREE.Vector3(0.26, 0.033, 0.008),
      new THREE.Vector3(0.425, 0.048, 0.042),
    ]);
    const barMesh = new THREE.Mesh(
      regGeo(new THREE.TubeGeometry(barCurve, 30, 0.0165, 12, false)),
      barMat,
    );
    this.steerPivot.add(barMesh);

    // --- 2. CNC Direct-Mount Stem, Faceplate Bolts & Top Cap ---
    const stemBody = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.056, 0.042, 0.072)),
      stemMat,
    );
    stemBody.position.set(0, -0.012, 0.026);
    this.steerPivot.add(stemBody);

    // 4 machined faceplate bolts
    const boltGeo = regGeo(new THREE.CylinderGeometry(0.0042, 0.0042, 0.008, 8));
    [-0.019, 0.019].forEach((bx) => {
      [-0.011, 0.011].forEach((by) => {
        const bolt = new THREE.Mesh(boltGeo, boltMat);
        bolt.rotation.x = Math.PI / 2;
        bolt.position.set(bx, -0.01 + by, -0.011);
        this.steerPivot.add(bolt);
      });
    });

    const topCap = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.023, 0.023, 0.01, 16)),
      accentMat,
    );
    topCap.position.set(0, 0.013, 0.043);
    this.steerPivot.add(topCap);

    const steererBolt = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 6)),
      boltMat,
    );
    steererBolt.position.set(0, 0.016, 0.043);
    this.steerPivot.add(steererBolt);

    // --- 3. Diegetic Stem-Mounted GPS Bike Computer ---
    const compMount = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.022, 0.014, 0.05)),
      barMat,
    );
    compMount.position.set(0, 0.016, -0.01);
    this.steerPivot.add(compMount);

    const compCase = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.098, 0.019, 0.068)),
      rubberMat,
    );
    compCase.position.set(0, 0.032, -0.016);
    compCase.rotation.x = 0.54;
    this.steerPivot.add(compCase);

    const compScreen = new THREE.Mesh(
      regGeo(new THREE.PlaneGeometry(0.084, 0.054)),
      screenMat,
    );
    compScreen.position.set(0, 0.042, -0.0105);
    compScreen.rotation.x = 0.54 - Math.PI / 2;
    this.steerPivot.add(compScreen);

    // Upper machined dual-crown fork plate
    const upperCrown = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.246, 0.024, 0.058)),
      stemMat,
    );
    upperCrown.position.set(0, -0.038, 0.02);
    this.steerPivot.add(upperCrown);

    const lowerCrown = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.24, 0.026, 0.054)),
      barMat,
    );
    lowerCrown.position.set(0, -0.155, 0.016);
    this.steerPivot.add(lowerCrown);

    // --- 4. Grips, Shifter Pod, Brake Levers, Braided Hoses, Fork & Rounded Gloves ---
    const sides = [-1, 1] as const;
    const knuckleGeo = regGeo(new THREE.CapsuleGeometry(0.012, 0.052, 4, 8));
    const fingerGeo = regGeo(new THREE.CapsuleGeometry(0.0082, 0.034, 4, 8));

    sides.forEach((side) => {
      // Ribbed lock-on grip
      const grip = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.0215, 0.0215, 0.138, 16)),
        rubberMat,
      );
      grip.rotation.z = Math.PI / 2;
      grip.rotation.y = side * -0.18;
      grip.position.set(side * 0.34, 0.04, 0.026);
      this.steerPivot.add(grip);

      // Inner lock-on collar & outer anodized bar-end plug
      const collar = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.0245, 0.0245, 0.012, 14)),
        accentMat,
      );
      collar.rotation.z = Math.PI / 2;
      collar.rotation.y = side * -0.18;
      collar.position.set(side * 0.275, 0.033, 0.013);
      this.steerPivot.add(collar);

      const barPlug = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.008, 14)),
        accentMat,
      );
      barPlug.rotation.z = Math.PI / 2;
      barPlug.rotation.y = side * -0.18;
      barPlug.position.set(side * 0.412, 0.047, 0.039);
      this.steerPivot.add(barPlug);

      // Hydraulic brake master cylinder & blade lever
      const brakeClamp = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.04, 0.028, 0.046)),
        barMat,
      );
      brakeClamp.position.set(side * 0.222, 0.024, -0.016);
      this.steerPivot.add(brakeClamp);

      const lever = new THREE.Mesh(
        regGeo(new THREE.BoxGeometry(0.072, 0.009, 0.014)),
        stemMat,
      );
      lever.position.set(side * 0.258, 0.016, -0.044);
      lever.rotation.y = side * 0.22;
      this.steerPivot.add(lever);

      // Right-hand thumb shifter pod
      if (side === 1) {
        const shifter = new THREE.Mesh(
          regGeo(new THREE.BoxGeometry(0.032, 0.024, 0.036)),
          barMat,
        );
        shifter.position.set(0.205, 0.002, 0.016);
        const paddle = new THREE.Mesh(
          regGeo(new THREE.BoxGeometry(0.024, 0.008, 0.03)),
          accentMat,
        );
        paddle.position.set(0.21, -0.012, 0.034);
        this.steerPivot.add(shifter, paddle);
      }

      // Curved braided hydraulic brake hose draping cleanly past headtube
      const hoseCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.21, 0.022, -0.036),
        new THREE.Vector3(side * 0.145, -0.018, -0.095),
        new THREE.Vector3(side * 0.055, -0.09, -0.07),
        new THREE.Vector3(side * 0.018, -0.17, 0.01),
      ]);
      const hose = new THREE.Mesh(
        regGeo(new THREE.TubeGeometry(hoseCurve, 18, 0.0042, 6, false)),
        hoseMat,
      );
      this.steerPivot.add(hose);

      // Kashima-coated upper stanchion tube + crown pinch bolt
      const stanchion = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.0195, 0.0195, 0.34, 14)),
        stanchionMat,
      );
      stanchion.position.set(side * 0.095, -0.195, 0.015);
      this.steerPivot.add(stanchion);

      // Black wiper seal & lower fork slider leg
      const seal = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.027, 0.027, 0.016, 14)),
        rubberMat,
      );
      seal.position.set(side * 0.095, -0.19, 0.015);
      this.forkLowers.add(seal);

      const lowerLeg = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.0265, 0.023, 0.33, 14)),
        rubberMat,
      );
      lowerLeg.position.set(side * 0.095, -0.35, 0.015);
      this.forkLowers.add(lowerLeg);

      // Rounded gloved hand (sculpted palm capsule + curled knuckles + fingers + cuff + jersey forearm)
      const palm = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.029, 0.055, 5, 10)),
        gloveMat,
      );
      palm.rotation.z = Math.PI / 2 - side * 0.16;
      palm.rotation.y = side * -0.2;
      palm.position.set(side * 0.338, 0.049, 0.042);
      this.steerPivot.add(palm);

      const knuckle = new THREE.Mesh(knuckleGeo, gloveAccentMat);
      knuckle.rotation.z = Math.PI / 2 - side * 0.16;
      knuckle.rotation.y = side * -0.2;
      knuckle.position.set(side * 0.336, 0.064, 0.017);
      this.steerPivot.add(knuckle);

      // Index finger poised over brake lever blade
      const idxFinger = new THREE.Mesh(fingerGeo, gloveLeatherMat);
      idxFinger.rotation.x = Math.PI / 2 - 0.14;
      idxFinger.rotation.z = side * 0.24;
      idxFinger.position.set(side * 0.282, 0.031, -0.022);
      this.steerPivot.add(idxFinger);

      // Outer curled grip fingers
      [0.315, 0.34, 0.365].forEach((fx) => {
        const f = new THREE.Mesh(
          regGeo(new THREE.CapsuleGeometry(0.0085, 0.025, 3, 6)),
          gloveLeatherMat,
        );
        f.position.set(side * fx, 0.046, 0.003);
        f.rotation.x = 0.65;
        this.steerPivot.add(f);
      });

      // Wrist cuff strap
      const cuff = new THREE.Mesh(
        regGeo(new THREE.CylinderGeometry(0.035, 0.038, 0.036, 12)),
        gloveAccentMat,
      );
      cuff.rotation.x = Math.PI / 2 + 0.16;
      cuff.rotation.z = side * 0.32;
      cuff.position.set(side * 0.352, 0.024, 0.088);
      this.steerPivot.add(cuff);

      // Rounded riding jersey forearm
      const forearm = new THREE.Mesh(
        regGeo(new THREE.CapsuleGeometry(0.037, 0.28, 5, 10)),
        sleeveMat,
      );
      forearm.rotation.x = Math.PI / 2 + 0.18;
      forearm.rotation.z = side * 0.34;
      forearm.position.set(side * 0.392, -0.024, 0.215);
      this.steerPivot.add(forearm);
    });

    // Fork arch bridge & front thru-axle
    const arch = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.095, 0.014, 8, 18, Math.PI)),
      barMat,
    );
    arch.position.set(0, -0.215, -0.012);
    this.forkLowers.add(arch);

    const axle = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.014, 0.014, 0.21, 10)),
      boltMat,
    );
    axle.rotation.z = Math.PI / 2;
    axle.position.set(0, -0.52, -0.01);
    this.forkLowers.add(axle);

    // Subtle front wheel + knobby tire + disc brake rotor peeking beneath arch
    const frontTire = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.325, 0.036, 12, 28)),
      tireMat,
    );
    frontTire.rotation.y = Math.PI / 2;
    const frontRim = new THREE.Mesh(
      regGeo(new THREE.TorusGeometry(0.29, 0.014, 8, 24)),
      barMat,
    );
    frontRim.rotation.y = Math.PI / 2;
    const rotor = new THREE.Mesh(
      regGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.004, 18)),
      boltMat,
    );
    rotor.rotation.z = Math.PI / 2;
    rotor.position.set(-0.048, 0, 0);

    const caliper = new THREE.Mesh(
      regGeo(new THREE.BoxGeometry(0.028, 0.052, 0.048)),
      stemMat,
    );
    caliper.position.set(-0.052, -0.455, 0.072);
    this.forkLowers.add(caliper);

    this.wheelGroup.position.set(0, -0.52, -0.01);
    this.wheelGroup.add(frontTire, frontRim, rotor);
    this.forkLowers.add(this.wheelGroup);

    this.steerPivot.add(this.forkLowers);
  }

  update(bike: BikeState, elapsedSec: number, dt: number, speedUnit: SpeedUnit = 'kmh'): void {
    this.smoothSteer = damp(this.smoothSteer, bike.steerAngle, 14, dt);
    this.smoothLean = damp(this.smoothLean, bike.leanAngle, 11, dt);
    this.smoothComp = damp(this.smoothComp, bike.suspension.front.compression, 18, dt);

    this.steerPivot.rotation.y = -this.smoothSteer * 0.72;
    this.bikeFrame.rotation.z = -this.smoothLean * 0.32;
    this.root.position.y = -0.315 + this.smoothComp * 0.26;
    this.root.position.x = -this.smoothSteer * 0.04;

    this.forkLowers.position.y = this.smoothComp * 0.65;
    this.wheelGroup.rotation.x = -bike.wheelSpinRad;

    // Throttle canvas computer redraw (~10 Hz)
    const dispSpeed = Math.round(convertSpeedFromKmh(bike.speed * 3.6, speedUnit));
    const dispDist = Math.round(bike.trackS);
    const timeChanged = Math.floor(elapsedSec) !== Math.floor(this.lastComputerDraw);
    if (
      elapsedSec - this.lastComputerDraw > 0.1 ||
      timeChanged ||
      dispSpeed !== this.lastDisplaySpeed ||
      dispDist !== this.lastDisplayDist ||
      speedUnit !== this.lastUnit
    ) {
      drawBikeComputer(
        this.computerCtx,
        this.computerTex,
        dispSpeed,
        dispDist,
        elapsedSec,
        speedUnitLabel(speedUnit),
      );
      this.lastComputerDraw = elapsedSec;
      this.lastDisplaySpeed = dispSpeed;
      this.lastDisplayDist = dispDist;
      this.lastUnit = speedUnit;
    }

    this.bikeFrame.rotation.x = clamp(0.22 + bike.suspension.front.normalized * 0.06, 0.16, 0.34);
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}

/**
 * Complete articulated downhill MTB + Rider rig for optional third-person chase camera.
 * Local forward axis is -Z, Y-up, origin on ground directly between front/rear tire contact patches.
 */
export class ThirdPersonBikeVisuals {
  public readonly root = new THREE.Group();
  private readonly leanGroup = new THREE.Group();
  private readonly steerGroup = new THREE.Group();
  private readonly frontWheel = new THREE.Group();
  private readonly rearWheel = new THREE.Group();
  private readonly forkLowers = new THREE.Group();
  private readonly riderGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private smoothSteer = 0;
  private smoothLean = 0;
  private smoothCompF = 0;

  constructor(textures: ProceduralTextureSet, enableShadows: boolean) {
    const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const regMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const frameMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x2c4738, roughness: 0.34, metalness: 0.45 }),
    );
    const alloyMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x222629, roughness: 0.32, metalness: 0.8 }),
    );
    const stanchionMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xc5a059, roughness: 0.15, metalness: 0.92 }),
    );
    const accentMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xe86b2c, roughness: 0.35, metalness: 0.5 }),
    );
    const rotorMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xc8ccd0, roughness: 0.22, metalness: 0.94 }),
    );
    const tireMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x1b1c1d,
        normalMap: textures.tireNormalMap,
        normalScale: new THREE.Vector2(1.3, 1.3),
        roughness: 0.92,
      }),
    );
    const jerseyMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x35503f, roughness: 0.85 }),
    );
    const pantsMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.88 }),
    );
    const packMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.82 }),
    );
    const helmetMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0xe86b2c, roughness: 0.32, metalness: 0.25 }),
    );
    const visorMat = regMat(
      new THREE.MeshStandardMaterial({ color: 0x111518, roughness: 0.12, metalness: 0.85 }),
    );

    const addTube = (p1: THREE.Vector3, p2: THREE.Vector3, r: number, mat: THREE.Material, parent: THREE.Object3D) => {
      const dir = new THREE.Vector3().subVectors(p2, p1);
      const len = dir.length();
      const mesh = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(r, r, len, 10)), mat);
      mesh.position.copy(p1).add(p2).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      mesh.castShadow = enableShadows;
      parent.add(mesh);
      return mesh;
    };

    const makeWheel = (target: THREE.Group) => {
      const tire = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.33, 0.038, 12, 26)), tireMat);
      tire.rotation.y = Math.PI / 2;
      tire.castShadow = enableShadows;
      const rim = new THREE.Mesh(regGeo(new THREE.TorusGeometry(0.295, 0.015, 8, 22)), alloyMat);
      rim.rotation.y = Math.PI / 2;
      const hub = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.1, 10)), accentMat);
      hub.rotation.z = Math.PI / 2;
      const rotor = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.004, 16)), rotorMat);
      rotor.rotation.z = Math.PI / 2;
      rotor.position.x = -0.05;
      target.add(tire, rim, hub, rotor);

      // 8 clean spoke struts
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const spk = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.004, 0.56, 0.004)), rotorMat);
        spk.rotation.x = a;
        target.add(spk);
      }
    };

    this.root.add(this.leanGroup);

    // Wheels
    makeWheel(this.rearWheel);
    this.rearWheel.position.set(0, 0.365, 0.62);
    this.leanGroup.add(this.rearWheel);

    // Sloping downhill MTB frame triangle
    const bb = new THREE.Vector3(0, 0.34, 0.12);
    const rearAxle = new THREE.Vector3(0, 0.365, 0.62);
    const seatTop = new THREE.Vector3(0, 0.78, 0.28);
    const headTop = new THREE.Vector3(0, 0.92, -0.34);
    const headBot = new THREE.Vector3(0, 0.76, -0.4);

    addTube(bb, seatTop, 0.022, frameMat, this.leanGroup); // seat tube
    addTube(bb, headBot, 0.028, frameMat, this.leanGroup); // down tube
    addTube(seatTop, headTop, 0.022, frameMat, this.leanGroup); // top tube
    addTube(headBot, headTop, 0.028, frameMat, this.leanGroup); // head tube
    // Chainstays & seatstays
    [-0.06, 0.06].forEach((ox) => {
      addTube(new THREE.Vector3(ox, bb.y, bb.z), new THREE.Vector3(ox, rearAxle.y, rearAxle.z), 0.014, frameMat, this.leanGroup);
      addTube(new THREE.Vector3(ox * 0.7, seatTop.y - 0.12, seatTop.z), new THREE.Vector3(ox, rearAxle.y, rearAxle.z), 0.013, frameMat, this.leanGroup);
    });
    // Rear coil shock accent
    addTube(new THREE.Vector3(0, 0.56, 0.18), new THREE.Vector3(0, 0.68, -0.02), 0.018, accentMat, this.leanGroup);

    // Seat & dropper post
    addTube(seatTop, new THREE.Vector3(0, 0.88, 0.33), 0.015, alloyMat, this.leanGroup);
    const saddle = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.14, 0.045, 0.26)), alloyMat);
    saddle.position.set(0, 0.9, 0.35);
    saddle.rotation.x = 0.08;
    saddle.castShadow = enableShadows;
    this.leanGroup.add(saddle);

    // Steering pivot: dual-crown fork + handlebars + front wheel
    this.steerGroup.position.set(0, 0.92, -0.34);
    this.leanGroup.add(this.steerGroup);

    const hbar = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.8, 12)), alloyMat);
    hbar.rotation.z = Math.PI / 2;
    hbar.position.set(0, 0.07, -0.02);
    hbar.castShadow = enableShadows;
    this.steerGroup.add(hbar);

    [-0.36, 0.36].forEach((gx) => {
      const grip = new THREE.Mesh(regGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.13, 10)), accentMat);
      grip.rotation.z = Math.PI / 2;
      grip.position.set(gx, 0.07, -0.01);
      this.steerGroup.add(grip);
    });

    [-0.08, 0.08].forEach((sx) => {
      addTube(new THREE.Vector3(sx, 0.02, 0), new THREE.Vector3(sx, -0.34, -0.18), 0.018, stanchionMat, this.steerGroup);
      addTube(new THREE.Vector3(sx, -0.26, -0.13), new THREE.Vector3(sx, -0.56, -0.28), 0.024, alloyMat, this.forkLowers);
    });
    makeWheel(this.frontWheel);
    this.frontWheel.position.set(0, -0.56, -0.28);
    this.forkLowers.add(this.frontWheel);
    this.steerGroup.add(this.forkLowers);

    // Articulated Attack-Position Downhill Rider
    this.leanGroup.add(this.riderGroup);
    // Hips & torso
    const torso = new THREE.Mesh(regGeo(new THREE.CapsuleGeometry(0.17, 0.38, 5, 10)), jerseyMat);
    torso.position.set(0, 1.24, 0.24);
    torso.rotation.x = 0.62;
    torso.castShadow = enableShadows;
    this.riderGroup.add(torso);

    // Hydration backpack
    const pack = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.24, 0.32, 0.13)), packMat);
    pack.position.set(0, 1.32, 0.42);
    pack.rotation.x = 0.62;
    pack.castShadow = enableShadows;
    this.riderGroup.add(pack);

    // Full-face DH helmet + visor + goggles
    const helmet = new THREE.Mesh(regGeo(new THREE.SphereGeometry(0.15, 12, 12)), helmetMat);
    helmet.position.set(0, 1.54, 0.04);
    helmet.scale.set(0.95, 1.0, 1.15);
    helmet.castShadow = enableShadows;
    const goggle = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.19, 0.065, 0.08)), visorMat);
    goggle.position.set(0, 1.535, -0.09);
    const visor = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.2, 0.02, 0.14)), alloyMat);
    visor.position.set(0, 1.62, -0.09);
    visor.rotation.x = -0.18;
    this.riderGroup.add(helmet, goggle, visor);

    // Hips / pelvis bridging thighs and torso cleanly
    const hips = new THREE.Mesh(regGeo(new THREE.CapsuleGeometry(0.095, 0.14, 4, 10)), pantsMat);
    hips.rotation.z = Math.PI / 2;
    hips.position.set(0, 1.0, 0.34);
    hips.castShadow = enableShadows;
    this.riderGroup.add(hips);

    // Shoulder cap bar bridging torso and upper arms
    const shoulders = new THREE.Mesh(regGeo(new THREE.CapsuleGeometry(0.11, 0.28, 4, 10)), jerseyMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.position.set(0, 1.38, 0.14);
    shoulders.castShadow = enableShadows;
    this.riderGroup.add(shoulders);

    // Rider arms reaching grips & bent legs braced over pedals
    [-1, 1].forEach((side) => {
      addTube(
        new THREE.Vector3(side * 0.21, 1.38, 0.16),
        new THREE.Vector3(side * 0.33, 1.0, -0.34),
        0.048,
        jerseyMat,
        this.riderGroup,
      );
      // Thigh + shin standing in attack stance
      const knee = new THREE.Vector3(side * 0.17, 0.72, 0.08 + side * 0.06);
      const foot = new THREE.Vector3(side * 0.16, 0.36, 0.12 + side * 0.12);
      addTube(new THREE.Vector3(side * 0.13, 1.02, 0.36), knee, 0.064, pantsMat, this.riderGroup);
      addTube(knee, foot, 0.052, pantsMat, this.riderGroup);
      const shoe = new THREE.Mesh(regGeo(new THREE.BoxGeometry(0.08, 0.06, 0.18)), accentMat);
      shoe.position.copy(foot);
      this.riderGroup.add(shoe);
    });
  }

  update(bike: BikeState, dt: number): void {
    this.smoothSteer = damp(this.smoothSteer, bike.steerAngle, 14, dt);
    this.smoothLean = damp(this.smoothLean, bike.leanAngle, 11, dt);
    this.smoothCompF = damp(this.smoothCompF, bike.suspension.front.compression, 18, dt);

    this.root.position.set(bike.x, bike.y, bike.z);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y = -bike.heading;
    this.root.rotation.x = bike.pitchAngle;

    this.leanGroup.rotation.z = -this.smoothLean * 0.85;
    this.steerGroup.rotation.y = -this.smoothSteer * 0.72;
    this.forkLowers.position.y = this.smoothCompF * 0.55;
    this.riderGroup.position.y = -this.smoothCompF * 0.28;
    this.riderGroup.position.x = -this.smoothLean * 0.18;

    this.frontWheel.rotation.x = -bike.wheelSpinRad;
    this.rearWheel.rotation.x = -bike.wheelSpinRad;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
