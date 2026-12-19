import * as THREE from 'three';
import { getSurfaceProfile } from './TrackSurface';
import { sampleNodeAtS, sampleTrackAt, type TrackDefinition } from './TrackDefinition';
import { createWarningSignTexture, type ProceduralTextureSet } from '../utils/textures';
import { createSeededRandom, wrapAngle } from '../utils/math';

export interface BuiltTrack {
  group: THREE.Group;
  dispose: () => void;
}

function createPerturbedRockGeometry(radius: number, seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rand = createSeededRandom(seed);
  const ox = rand() * 10;
  const oy = rand() * 10;
  const oz = rand() * 10;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n =
      0.86 +
      0.16 * Math.sin(x * 3.1 + ox) * Math.cos(z * 2.7 + oz) +
      0.08 * Math.sin(y * 4.2 + oy);
    pos.setXYZ(i, x * n * 1.08, y * n * 0.68, z * n * 0.96);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates visible 3D track ribbon (matched 1:1 with analytical TrackDefinition),
 * blended gravel/loam embankments, wooden bridges with curbs & cross-braces,
 * kicker ramps, race gates, continuous alpine race tape & safety barriers,
 * warning chevron signage, perturbed rock/root obstacles, and multi-part spectators.
 */
export function buildTrackMesh(
  track: TrackDefinition,
  textures: ProceduralTextureSet,
  enableShadows: boolean,
): BuiltTrack {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const ownedTextures: THREE.Texture[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const regTex = <T extends THREE.Texture>(t: T): T => {
    ownedTextures.push(t);
    return t;
  };

  // --- 1. Main trail surface ribbon with embankments & organic shoulder blending ---
  const segStep = 2;
  const rows = Math.floor(track.totalLengthM / segStep) + 1;
  const cols = 7;
  const positions = new Float32Array(rows * cols * 3);
  const uvs = new Float32Array(rows * cols * 2);
  const colors = new Float32Array(rows * cols * 3);
  const indices: number[] = [];
  const tmpColor = new THREE.Color();
  const shoulderColor = new THREE.Color(0x635740);
  const bankColor = new THREE.Color(0x3a4d2f);
  const noiseRand = createSeededRandom(track.seed + 71);

  for (let i = 0; i < rows; i++) {
    const s = Math.min(track.totalLengthM, i * segStep);
    const node = sampleNodeAtS(track, s);
    const surf = getSurfaceProfile(node.surface);
    const hw = node.halfWidth;
    const latOffsets = [
      -(hw + 9.4),
      -(hw + 2.7),
      -hw,
      0,
      hw,
      hw + 2.7,
      hw + 9.4,
    ];
    const rowJitter = 0.94 + Math.sin(s * 0.085) * 0.05 + (noiseRand() - 0.5) * 0.04;

    for (let j = 0; j < cols; j++) {
      const lat = latOffsets[j];
      const vIdx = i * cols + j;
      const sample = sampleTrackAt(track, s, lat, false);

      let yOffset = 0;
      if (j === 0 || j === cols - 1) {
        yOffset = -1.65;
      } else if (j === 1 || j === cols - 2) {
        yOffset = 0.09 + Math.sin(s * 0.24 + j) * 0.04;
      } else if (j === 3) {
        yOffset = -0.025; // subtle cupped riding trough down centerline
      }

      positions[vIdx * 3] = sample.x;
      positions[vIdx * 3 + 1] = sample.baseY + yOffset;
      positions[vIdx * 3 + 2] = sample.z;

      const u = j === 0 ? 0 : j === 1 ? 0.1 : j === 2 ? 0.2 : j === 3 ? 0.5 : j === 4 ? 0.8 : j === 5 ? 0.9 : 1.0;
      uvs[vIdx * 2] = u;
      uvs[vIdx * 2 + 1] = s / track.totalLengthM;

      if (j === 3) {
        tmpColor.setHex(surf.colorHex).multiplyScalar(rowJitter * 1.03);
      } else if (j === 2 || j === 4) {
        // Blend surface edge slightly toward dry gravel/pine shoulder
        tmpColor.setHex(surf.colorHex).lerp(shoulderColor, 0.28).multiplyScalar(rowJitter);
      } else if (j === 1 || j === 5) {
        tmpColor.copy(shoulderColor).lerp(bankColor, 0.38).multiplyScalar(rowJitter);
      } else {
        tmpColor.copy(bankColor).multiplyScalar(0.95 + (noiseRand() - 0.5) * 0.08);
      }
      colors[vIdx * 3] = tmpColor.r;
      colors[vIdx * 3 + 1] = tmpColor.g;
      colors[vIdx * 3 + 2] = tmpColor.b;
    }

    if (i < rows - 1) {
      for (let j = 0; j < cols - 1; j++) {
        const a = i * cols + j;
        const b = a + 1;
        const c = (i + 1) * cols + j;
        const d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const trailGeo = regGeo(new THREE.BufferGeometry());
  trailGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  trailGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  trailGeo.setIndex(indices);
  trailGeo.computeVertexNormals();

  const trailMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      map: textures.trailMap,
      normalMap: textures.trailNormalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: textures.trailRoughnessMap,
      roughness: 0.96,
      metalness: 0.02,
    }),
  );
  const trailMesh = new THREE.Mesh(trailGeo, trailMat);
  trailMesh.receiveShadow = enableShadows;
  group.add(trailMesh);

  // --- 2. Wooden bridges & kicker ramps (curbs, posts, diagonal cross-braces) ---
  const woodDeckMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.woodMap,
      normalMap: textures.woodNormalMap,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.woodRoughnessMap,
      roughness: 0.9,
      metalness: 0.03,
    }),
  );
  const postMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c422c,
      normalMap: textures.barkNormalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.92,
      metalness: 0.02,
    }),
  );
  const accentStripeMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xe86b2c, roughness: 0.5, metalness: 0.08 }),
  );

  track.ramps.forEach((ramp) => {
    const rLen = ramp.endS - ramp.startS;
    const slices = Math.max(6, Math.round(rLen / 2));
    const rPos = new Float32Array((slices + 1) * 2 * 3);
    const rUv = new Float32Array((slices + 1) * 2 * 2);
    const rIdx: number[] = [];

    for (let i = 0; i <= slices; i++) {
      const s = ramp.startS + (i / slices) * rLen;
      const leftSample = sampleTrackAt(track, s, ramp.lateralOffset - ramp.halfWidth, false);
      const rightSample = sampleTrackAt(track, s, ramp.lateralOffset + ramp.halfWidth, false);

      const vi = i * 2;
      rPos[vi * 3] = leftSample.x;
      rPos[vi * 3 + 1] = leftSample.baseY + 0.06;
      rPos[vi * 3 + 2] = leftSample.z;
      rPos[(vi + 1) * 3] = rightSample.x;
      rPos[(vi + 1) * 3 + 1] = rightSample.baseY + 0.06;
      rPos[(vi + 1) * 3 + 2] = rightSample.z;

      rUv[vi * 2] = 0;
      rUv[vi * 2 + 1] = i / slices;
      rUv[(vi + 1) * 2] = 1;
      rUv[(vi + 1) * 2 + 1] = i / slices;

      if (i < slices) {
        rIdx.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
      }
    }

    const rampGeo = regGeo(new THREE.BufferGeometry());
    rampGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
    rampGeo.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
    rampGeo.setIndex(rIdx);
    rampGeo.computeVertexNormals();
    const rampMesh = new THREE.Mesh(rampGeo, woodDeckMat);
    rampMesh.receiveShadow = enableShadows;
    rampMesh.castShadow = enableShadows;
    group.add(rampMesh);

    // Side structural kick-plate curbs along bridge/ramp edges
    [-1, 1].forEach((side) => {
      const lat = ramp.lateralOffset + side * (ramp.halfWidth - 0.06);
      const segs = Math.max(4, Math.round(rLen / 3));
      const curbGeo = regGeo(new THREE.BoxGeometry(0.14, 0.14, rLen / segs + 0.08));
      for (let k = 0; k < segs; k++) {
        const sA = ramp.startS + (k / segs) * rLen;
        const sB = ramp.startS + ((k + 1) / segs) * rLen;
        const pA = sampleTrackAt(track, sA, lat, false);
        const pB = sampleTrackAt(track, sB, lat, false);
        const curb = new THREE.Mesh(curbGeo, postMat);
        curb.position.set(
          (pA.x + pB.x) * 0.5,
          (pA.baseY + pB.baseY) * 0.5 + 0.12,
          (pA.z + pB.z) * 0.5,
        );
        curb.lookAt(pB.x, pB.baseY + 0.12, pB.z);
        curb.castShadow = enableShadows;
        group.add(curb);
      }
    });

    // Support posts + diagonal cross-braces for wooden bridges
    const numSupports = ramp.isBridge ? 6 : 3;
    const postGeo = regGeo(new THREE.BoxGeometry(0.2, 2.3, 0.2));
    const braceGeo = regGeo(new THREE.BoxGeometry(0.11, ramp.halfWidth * 1.65, 0.11));
    for (let k = 0; k <= numSupports; k++) {
      const s = ramp.startS + (k / numSupports) * rLen;
      const pL = sampleTrackAt(track, s, ramp.lateralOffset - (ramp.halfWidth + 0.06), false);
      const pR = sampleTrackAt(track, s, ramp.lateralOffset + (ramp.halfWidth + 0.06), false);
      [pL, pR].forEach((sp) => {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(sp.x, sp.baseY - 0.9, sp.z);
        post.castShadow = enableShadows;
        group.add(post);
      });

      if (ramp.isBridge) {
        const brace = new THREE.Mesh(braceGeo, postMat);
        brace.position.set(
          (pL.x + pR.x) * 0.5,
          (pL.baseY + pR.baseY) * 0.5 - 0.72,
          (pL.z + pR.z) * 0.5,
        );
        brace.rotation.y = Math.atan2(pL.tx, -pL.tz);
        brace.rotation.z = Math.PI * 0.34;
        group.add(brace);
      }
    }

    if (!ramp.isBridge) {
      // Bright painted launch lip for clear sightlines at downhill speed
      const lipLeft = sampleTrackAt(track, ramp.endS - 0.3, ramp.lateralOffset - ramp.halfWidth, false);
      const lipRight = sampleTrackAt(track, ramp.endS - 0.3, ramp.lateralOffset + ramp.halfWidth, false);
      const lipGeo = regGeo(new THREE.BoxGeometry(ramp.halfWidth * 2, 0.12, 0.26));
      const lipMesh = new THREE.Mesh(lipGeo, accentStripeMat);
      lipMesh.position.set(
        (lipLeft.x + lipRight.x) * 0.5,
        (lipLeft.baseY + lipRight.baseY) * 0.5 + 0.09,
        (lipLeft.z + lipRight.z) * 0.5,
      );
      lipMesh.rotation.y = Math.atan2(lipLeft.tx, -lipLeft.tz);
      group.add(lipMesh);
    }
  });

  // --- 3. Start gate, Checkpoint arches & Finish gate ---
  const createGate = (
    s: number,
    colorHex: number,
    title: string,
    widthScale = 1.0,
    heightM = 4.6,
  ) => {
    const node = sampleNodeAtS(track, s);
    const gate = new THREE.Group();
    gate.position.set(node.x, node.y, node.z);
    gate.rotation.y = Math.atan2(node.tx, -node.tz);

    const span = node.halfWidth * 2 * widthScale + 1.2;
    const pillarGeo = regGeo(new THREE.BoxGeometry(0.36, heightM, 0.36));
    const strutGeo = regGeo(new THREE.BoxGeometry(0.18, 1.35, 0.18));
    const pillarMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0x3f2e20,
        normalMap: textures.barkNormalMap,
        roughness: 0.9,
      }),
    );

    [-1, 1].forEach((side) => {
      const pillar = new THREE.Mesh(pillarGeo, pillarMat);
      pillar.position.set(side * (span / 2), heightM / 2 - 0.25, 0);
      pillar.castShadow = enableShadows;
      gate.add(pillar);

      // Angled timber gusset bracing overhead arch
      const strut = new THREE.Mesh(strutGeo, pillarMat);
      strut.position.set(side * (span / 2 - 0.42), heightM - 1.35, 0);
      strut.rotation.z = side * 0.72;
      gate.add(strut);
    });

    // Overhead timber beam + painted canvas banner (1024x128 matches ~8:1 span aspect)
    const bCanvas = document.createElement('canvas');
    bCanvas.width = 1024;
    bCanvas.height = 128;
    const ctx = bCanvas.getContext('2d')!;
    ctx.fillStyle = `#${colorHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 1024, 128);
    ctx.fillStyle = '#141715';
    ctx.fillRect(0, 0, 1024, 16);
    ctx.fillRect(0, 112, 1024, 16);
    ctx.fillStyle = '#f8f6f0';
    ctx.font = 'bold 68px "Arial Narrow", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 512, 66);

    const bTex = regTex(new THREE.CanvasTexture(bCanvas));
    bTex.colorSpace = THREE.SRGBColorSpace;
    const bannerMat = regMat(
      new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.52, side: THREE.DoubleSide }),
    );
    const banner = new THREE.Mesh(regGeo(new THREE.BoxGeometry(span + 0.45, 1.15, 0.22)), bannerMat);
    banner.position.set(0, heightM - 0.65, 0);
    banner.castShadow = enableShadows;
    gate.add(banner);
    group.add(gate);
  };

  createGate(6, 0xe86b2c, 'START', 1.0, 4.95);
  track.checkpoints.forEach((cp) => {
    createGate(cp.s, 0x2c6e49, cp.label, 1.0, 4.35);
  });
  createGate(track.totalLengthM - 4, 0xf0b429, 'FINISH', 1.08, 5.15);

  // --- 4. Instanced trailside stakes, flags & continuous alpine race tape ---
  const stakePositions: Array<{ x: number; y: number; z: number; yaw: number; side: number; s: number }> = [];
  for (let s = 10; s < track.totalLengthM - 8; s += 14) {
    const node = sampleNodeAtS(track, s);
    [-1, 1].forEach((side) => {
      const lat = side * (node.halfWidth + 0.72);
      const sp = sampleTrackAt(track, s, lat, false);
      stakePositions.push({
        x: sp.x,
        y: sp.baseY,
        z: sp.z,
        yaw: Math.atan2(node.tx, -node.tz),
        side,
        s,
      });
    });
  }

  const stakeGeo = regGeo(new THREE.CylinderGeometry(0.052, 0.064, 1.4, 7));
  const stakeMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0x6b4b30, roughness: 0.9 }),
  );
  const flagGeo = regGeo(new THREE.BoxGeometry(0.035, 0.44, 0.3));
  const flagMat = regMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62 }),
  );

  const stakes = new THREE.InstancedMesh(stakeGeo, stakeMat, stakePositions.length);
  const flags = new THREE.InstancedMesh(flagGeo, flagMat, stakePositions.length);
  const dummy = new THREE.Object3D();
  const cOrange = new THREE.Color(0xe86b2c);
  const cCream = new THREE.Color(0xf2efe6);

  stakePositions.forEach((p, idx) => {
    dummy.position.set(p.x, p.y + 0.62, p.z);
    dummy.rotation.set(0, p.yaw, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    stakes.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(p.x, p.y + 1.08, p.z);
    dummy.updateMatrix();
    flags.setMatrixAt(idx, dummy.matrix);
    flags.setColorAt(idx, idx % 2 === 0 ? cOrange : cCream);
  });
  stakes.instanceMatrix.needsUpdate = true;
  flags.instanceMatrix.needsUpdate = true;
  if (flags.instanceColor) flags.instanceColor.needsUpdate = true;
  stakes.computeBoundingSphere();
  flags.computeBoundingSphere();
  group.add(stakes, flags);

  // Continuous race tape ribbons along start chute, finish chute & sweeping outer turns
  const tapeMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xe86b2c,
      roughness: 0.58,
      side: THREE.DoubleSide,
    }),
  );
  const tapeGeo = regGeo(new THREE.BoxGeometry(0.03, 0.11, 1));
  const addTapeSegment = (sA: number, sB: number, side: number) => {
    const nA = sampleNodeAtS(track, sA);
    const nB = sampleNodeAtS(track, sB);
    const pA = sampleTrackAt(track, sA, side * (nA.halfWidth + 0.72), false);
    const pB = sampleTrackAt(track, sB, side * (nB.halfWidth + 0.72), false);
    const dx = pB.x - pA.x;
    const dy = pB.baseY - pA.baseY;
    const dz = pB.z - pA.z;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.5) return;
    const tape = new THREE.Mesh(tapeGeo, tapeMat);
    tape.scale.set(1, 1, dist);
    tape.position.set((pA.x + pB.x) * 0.5, (pA.baseY + pB.baseY) * 0.5 + 0.94, (pA.z + pB.z) * 0.5);
    tape.lookAt(pB.x, pB.baseY + 0.94, pB.z);
    group.add(tape);
  };

  for (let s = 10; s < track.totalLengthM - 22; s += 14) {
    const inStartOrFinish = s < 38 || s > track.totalLengthM - 68;
    const n0 = sampleNodeAtS(track, s);
    const n1 = sampleNodeAtS(track, Math.min(track.totalLengthM, s + 14));
    const h0 = Math.atan2(n0.tx, -n0.tz);
    const h1 = Math.atan2(n1.tx, -n1.tz);
    const dHeading = wrapAngle(h1 - h0);
    if (inStartOrFinish) {
      addTapeSegment(s, s + 14, -1);
      addTapeSegment(s, s + 14, 1);
    } else if (Math.abs(dHeading) > 0.085) {
      // High-visibility tape on the outside of sweeping berms
      const outerSide = dHeading > 0 ? -1 : 1;
      addTapeSegment(s, s + 14, outerSide);
    }
  }

  // --- 5. Trailside Warning Arrow & Jump Chevron Signs ---
  const jumpTex = regTex(createWarningSignTexture('jump'));
  const leftTex = regTex(createWarningSignTexture('left'));
  const rightTex = regTex(createWarningSignTexture('right'));
  const signPostGeo = regGeo(new THREE.CylinderGeometry(0.04, 0.048, 1.55, 6));
  const signBoardGeo = regGeo(new THREE.BoxGeometry(0.68, 0.68, 0.05));
  const jumpMat = regMat(new THREE.MeshStandardMaterial({ map: jumpTex, roughness: 0.45 }));
  const leftMat = regMat(new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.45 }));
  const rightMat = regMat(new THREE.MeshStandardMaterial({ map: rightTex, roughness: 0.45 }));

  const placeSign = (s: number, side: number, kind: 'jump' | 'left' | 'right') => {
    const node = sampleNodeAtS(track, s);
    const sp = sampleTrackAt(track, s, side * (node.halfWidth + 1.35), false);
    const signGroup = new THREE.Group();
    signGroup.position.set(sp.x, sp.baseY, sp.z);
    // Face approaching rider
    signGroup.rotation.y = Math.atan2(node.tx, -node.tz) + Math.PI;
    const post = new THREE.Mesh(signPostGeo, postMat);
    post.position.y = 0.72;
    const mat = kind === 'jump' ? jumpMat : kind === 'left' ? leftMat : rightMat;
    const board = new THREE.Mesh(signBoardGeo, mat);
    board.position.y = 1.48;
    board.castShadow = enableShadows;
    signGroup.add(post, board);
    group.add(signGroup);
  };

  track.ramps
    .filter((r) => !r.isBridge && r.startS > 24)
    .forEach((r) => placeSign(r.startS - 18, r.lateralOffset >= 0 ? 1 : -1, 'jump'));

  for (let s = 48; s < track.totalLengthM - 56; s += 56) {
    const n0 = sampleNodeAtS(track, s);
    const n1 = sampleNodeAtS(track, s + 22);
    const turn = wrapAngle(Math.atan2(n1.tx, -n1.tz) - Math.atan2(n0.tx, -n0.tz));
    if (turn > 0.22) placeSign(s - 6, -1, 'right');
    else if (turn < -0.22) placeSign(s - 6, 1, 'left');
  }

  // --- 6. Trackside rock & root obstacles (matched 1:1 with TrackDefinition.obstacles) ---
  const rockObsMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.rockMap,
      normalMap: textures.rockNormalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughnessMap: textures.rockRoughnessMap,
      roughness: 0.94,
      metalness: 0.04,
    }),
  );
  const rootObsMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.barkMap,
      normalMap: textures.barkNormalMap,
      normalScale: new THREE.Vector2(1.2, 1.2),
      roughness: 0.94,
    }),
  );

  track.obstacles.forEach((obs, i) => {
    const sp = sampleTrackAt(track, obs.s, obs.lateralOffset, false);
    if (obs.kind === 'root') {
      const geo = regGeo(new THREE.CylinderGeometry(0.11, 0.145, obs.radius * 2.25, 10));
      const mesh = new THREE.Mesh(geo, rootObsMat);
      mesh.rotation.z = Math.PI / 2;
      mesh.rotation.y = Math.atan2(sp.tx, -sp.tz) + 0.25;
      mesh.position.set(sp.x, sp.baseY + 0.06, sp.z);
      mesh.castShadow = enableShadows;
      group.add(mesh);
    } else {
      const geo = regGeo(createPerturbedRockGeometry(obs.radius, track.seed + 500 + i));
      const mesh = new THREE.Mesh(geo, rockObsMat);
      mesh.position.set(sp.x, sp.baseY + obs.radius * 0.34, sp.z);
      mesh.rotation.set(0.25, obs.s * 0.7, 0.18);
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;
      group.add(mesh);
    }
  });

  // --- 7. Multi-part outdoor spectator crowds near start, ramps & finish ---
  const rand = createSeededRandom(track.seed + 303);
  const specPositions: Array<{ x: number; y: number; z: number; yaw: number; color: number; hatColor: number }> = [];
  const jacketPalette = [0xc84b31, 0x2b5f82, 0xd4a42a, 0xe8e4db, 0x3e6244, 0x5c476e, 0x30363b];
  const hatPalette = [0x1f2326, 0x8d4a2b, 0x324f3c, 0xc65b28, 0xd6d1c6];

  const crowdZones = [
    { start: 2, end: 28, step: 3.4 },
    { start: track.totalLengthM - 45, end: track.totalLengthM - 4, step: 3.6 },
    ...track.ramps
      .filter((r) => !r.isBridge)
      .map((r) => ({ start: r.endS - 4, end: r.endS + 14, step: 4.4 })),
  ];

  crowdZones.forEach((zone) => {
    for (let s = zone.start; s <= zone.end; s += zone.step) {
      [-1, 1].forEach((side) => {
        if (rand() < 0.25) return;
        const node = sampleNodeAtS(track, s);
        const lat = side * (node.halfWidth + 2.1 + rand() * 1.8);
        const sp = sampleTrackAt(track, s, lat, false);
        const lookYaw = Math.atan2(node.x - sp.x, node.z - sp.z);
        specPositions.push({
          x: sp.x,
          y: sp.baseY,
          z: sp.z,
          yaw: lookYaw + (rand() - 0.5) * 0.65,
          color: jacketPalette[Math.floor(rand() * jacketPalette.length)],
          hatColor: hatPalette[Math.floor(rand() * hatPalette.length)],
        });
      });
    }
  });

  if (specPositions.length > 0) {
    const legGeo = regGeo(new THREE.CylinderGeometry(0.085, 0.075, 0.76, 8));
    const torsoGeo = regGeo(new THREE.CapsuleGeometry(0.17, 0.34, 4, 8));
    const armGeo = regGeo(new THREE.CapsuleGeometry(0.055, 0.38, 3, 6));
    const headGeo = regGeo(new THREE.SphereGeometry(0.125, 8, 8));
    const hatGeo = regGeo(new THREE.CylinderGeometry(0.13, 0.145, 0.09, 8));

    const legMat = regMat(new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.9 }));
    const torsoMat = regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84 }));
    const headMat = regMat(new THREE.MeshStandardMaterial({ color: 0xcfa98b, roughness: 0.78 }));
    const hatMat = regMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86 }));

    const legsL = new THREE.InstancedMesh(legGeo, legMat, specPositions.length);
    const legsR = new THREE.InstancedMesh(legGeo, legMat, specPositions.length);
    const bodies = new THREE.InstancedMesh(torsoGeo, torsoMat, specPositions.length);
    const armsL = new THREE.InstancedMesh(armGeo, torsoMat, specPositions.length);
    const armsR = new THREE.InstancedMesh(armGeo, torsoMat, specPositions.length);
    const heads = new THREE.InstancedMesh(headGeo, headMat, specPositions.length);
    const hats = new THREE.InstancedMesh(hatGeo, hatMat, specPositions.length);
    const cTmp = new THREE.Color();

    specPositions.forEach((p, idx) => {
      const s = 0.92 + rand() * 0.16;
      const cosY = Math.cos(p.yaw);
      const sinY = Math.sin(p.yaw);
      const offX = (lx: number, lz: number) => p.x + (lx * cosY + lz * sinY) * s;
      const offZ = (lx: number, lz: number) => p.z + (-lx * sinY + lz * cosY) * s;

      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(s, s, s);

      dummy.position.set(offX(-0.09, 0), p.y + 0.36 * s, offZ(-0.09, 0));
      dummy.updateMatrix();
      legsL.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(offX(0.09, 0), p.y + 0.36 * s, offZ(0.09, 0));
      dummy.updateMatrix();
      legsR.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, p.y + 1.0 * s, p.z);
      dummy.scale.set(s * 1.15, s, s * 0.85);
      dummy.updateMatrix();
      bodies.setMatrixAt(idx, dummy.matrix);
      cTmp.setHex(p.color);
      bodies.setColorAt(idx, cTmp);

      // Arms (some raised cheering near jump/finish)
      const cheering = rand() > 0.68;
      dummy.scale.set(s, s, s);
      dummy.rotation.set(cheering ? -2.35 : 0.12, p.yaw, cheering ? 0.25 : 0.22);
      dummy.position.set(offX(-0.22, cheering ? 0.08 : 0), p.y + (cheering ? 1.32 : 1.02) * s, offZ(-0.22, cheering ? 0.08 : 0));
      dummy.updateMatrix();
      armsL.setMatrixAt(idx, dummy.matrix);
      armsL.setColorAt(idx, cTmp);

      dummy.rotation.set(cheering ? -2.35 : 0.12, p.yaw, cheering ? -0.25 : -0.22);
      dummy.position.set(offX(0.22, cheering ? 0.08 : 0), p.y + (cheering ? 1.32 : 1.02) * s, offZ(0.22, cheering ? 0.08 : 0));
      dummy.updateMatrix();
      armsR.setMatrixAt(idx, dummy.matrix);
      armsR.setColorAt(idx, cTmp);

      dummy.rotation.set(0, p.yaw, 0);
      dummy.position.set(p.x, p.y + 1.46 * s, p.z);
      dummy.updateMatrix();
      heads.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, p.y + 1.56 * s, p.z);
      dummy.updateMatrix();
      hats.setMatrixAt(idx, dummy.matrix);
      hats.setColorAt(idx, cTmp.setHex(p.hatColor));
    });

    [legsL, legsR, bodies, armsL, armsR, heads, hats].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });
  }

  return {
    group,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      ownedTextures.forEach((t) => t.dispose());
    },
  };
}
