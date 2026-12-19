import * as THREE from 'three';
import type { GraphicsPreset } from '../config/graphicsPresets';
import { sampleNodeAtS, type TrackDefinition } from '../track/TrackDefinition';
import { createSeededRandom } from '../utils/math';
import type { ProceduralTextureSet } from '../utils/textures';

export interface BuiltEnvironment {
  group: THREE.Group;
  sunLight: THREE.DirectionalLight;
  updateSunFollow: (x: number, y: number, z: number) => void;
  updateAmbientMotes: (dt: number) => void;
  updateParticles: (
    dt: number,
    emit: boolean,
    x: number,
    y: number,
    z: number,
    speed: number,
    intensity: number,
    colorHex: number,
  ) => void;
  dispose: () => void;
}

interface DustParticle {
  active: boolean;
  life: number;
  maxLife: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  scale: number;
}

/**
 * Builds an organic ruffled conifer whorl geometry by merging perturbed drooping cones
 * into one BufferGeometry so each tree variant uses only 2 draw calls (trunk + foliage).
 */
function buildConiferFoliageGeometry(
  tiers: Array<{ radius: number; height: number; yCenter: number; radialSegs: number; droop: number }>,
  seed: number,
): THREE.BufferGeometry {
  const rand = createSeededRandom(seed);
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let vertexOffset = 0;

  for (let t = 0; t < tiers.length; t++) {
    const tier = tiers[t];
    const cone = new THREE.ConeGeometry(tier.radius, tier.height, tier.radialSegs, 2, false);
    const pos = cone.attributes.position as THREE.BufferAttribute;
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);
      if (dist > 0.08) {
        const ang = Math.atan2(z, x);
        // Ruffled irregular bough silhouette + natural gravity droop at branch tips
        const ruffle =
          0.84 +
          0.22 * Math.sin(ang * 5 + phase + t * 1.4) +
          0.11 * Math.cos(ang * 3 - phase * 0.7);
        x *= ruffle;
        z *= ruffle;
        y -= (dist / tier.radius) * tier.droop;
      }
      pos.setXYZ(i, x, y + tier.yCenter, z);
    }
    cone.computeVertexNormals();
    const nrm = cone.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normals.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
    }
    if (cone.index) {
      for (let i = 0; i < cone.index.count; i++) {
        indices.push(cone.index.getX(i) + vertexOffset);
      }
    }
    vertexOffset += pos.count;
    cone.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  merged.setIndex(indices);
  return merged;
}

/**
 * Builds a single-draw-call multi-frond alpine fern cluster.
 */
function buildFernGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  let vOff = 0;
  const fronds = 6;
  for (let f = 0; f < fronds; f++) {
    const ang = (f / fronds) * Math.PI * 2 + (f % 2) * 0.22;
    const len = 0.62 + (f % 2) * 0.14;
    const archH = 0.34 + (f % 3) * 0.06;
    const halfW = 0.11;
    const cx = Math.cos(ang);
    const cz = Math.sin(ang);
    const px = -cz;
    const pz = cx;

    // 4-point arched frond leaf
    positions.push(
      px * halfW * 0.4, 0.02, pz * halfW * 0.4,
      -px * halfW * 0.4, 0.02, -pz * halfW * 0.4,
      cx * len * 0.55 + px * halfW, archH, cz * len * 0.55 + pz * halfW,
      cx * len * 0.55 - px * halfW, archH, cz * len * 0.55 - pz * halfW,
      cx * len, archH * 0.48, cz * len,
    );
    indices.push(
      vOff, vOff + 1, vOff + 2,
      vOff + 1, vOff + 3, vOff + 2,
      vOff + 2, vOff + 3, vOff + 4,
    );
    vOff += 5;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a perturbed alpine boulder BufferGeometry for natural rock silhouettes.
 */
function buildBoulderGeometry(seed: number): THREE.BufferGeometry {
  const geo = new THREE.IcosahedronGeometry(0.9, 1);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const rand = createSeededRandom(seed);
  const ox = rand() * 8;
  const oy = rand() * 8;
  const oz = rand() * 8;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = 0.84 + 0.18 * Math.sin(x * 2.5 + ox) * Math.cos(z * 2.3 + oz) + 0.08 * Math.sin(y * 3.1 + oy);
    pos.setXYZ(i, x * n, y * n * 0.65, z * n);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a 360-degree distant mountain ridge silhouette ring surrounding the downhill course.
 */
function buildMountainRidgeRing(
  radius: number,
  baseY: number,
  minPeak: number,
  maxPeak: number,
  segs: number,
  seed: number,
  baseColorHex: number,
  peakColorHex: number,
): THREE.BufferGeometry {
  const rand = createSeededRandom(seed);
  const positions = new Float32Array((segs + 1) * 2 * 3);
  const colors = new Float32Array((segs + 1) * 2 * 3);
  const indices: number[] = [];
  const baseCol = new THREE.Color(baseColorHex);
  const peakCol = new THREE.Color(peakColorHex);

  for (let i = 0; i <= segs; i++) {
    const frac = i / segs;
    const ang = frac * Math.PI * 2;
    const ridgeWave =
      0.5 +
      0.28 * Math.sin(ang * 5 + seed * 0.13) +
      0.16 * Math.cos(ang * 11 - seed * 0.27) +
      0.12 * Math.sin(ang * 19 + rand() * 0.3);
    const peakY = baseY + minPeak + Math.max(0, ridgeWave) * (maxPeak - minPeak);
    const x = Math.cos(ang) * radius;
    const z = Math.sin(ang) * radius;

    const vi = i * 2;
    positions[vi * 3] = x;
    positions[vi * 3 + 1] = baseY - 50;
    positions[vi * 3 + 2] = z;
    colors[vi * 3] = baseCol.r;
    colors[vi * 3 + 1] = baseCol.g;
    colors[vi * 3 + 2] = baseCol.b;

    positions[(vi + 1) * 3] = x;
    positions[(vi + 1) * 3 + 1] = peakY;
    positions[(vi + 1) * 3 + 2] = z;
    colors[(vi + 1) * 3] = peakCol.r;
    colors[(vi + 1) * 3 + 1] = peakCol.g;
    colors[(vi + 1) * 3 + 2] = peakCol.b;

    if (i < segs) {
      indices.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSoftMoteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,244,214,1)');
  grad.addColorStop(0.4, 'rgba(255,232,184,0.45)');
  grad.addColorStop(1, 'rgba(255,232,184,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the golden-hour alpine mountain valley, atmospheric sky dome with sun disc/halo,
 * layered distant mountain ridge rings, 3 organic ruffled conifer variants, trailside
 * ferns/shrubs/fallen logs, boulders, drifting sunlit motes, and pooled dust particles.
 */
export function buildEnvironment(
  scene: THREE.Scene,
  track: TrackDefinition,
  textures: ProceduralTextureSet,
  preset: GraphicsPreset,
  isSoftwareGl: boolean,
): BuiltEnvironment {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const regGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const regMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- 1. Golden-hour sky dome with sun disc & atmospheric Mie glow halo ---
  const sunDir = new THREE.Vector3(0.56, 0.34, -0.75).normalize();
  const horizonFogColor = new THREE.Color(0xd8c2a5);
  scene.background = horizonFogColor;
  scene.fog = new THREE.FogExp2(horizonFogColor.getHex(), preset.fogDensity);

  const skyGeo = regGeo(new THREE.SphereGeometry(560, 28, 16));
  const skyMat = regMat(
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(0x3f6f9e) },
        midColor: { value: new THREE.Color(0x8bb0cc) },
        horizonColor: { value: new THREE.Color(0xe5caa4) },
        groundColor: { value: new THREE.Color(0x6e735c) },
        sunColor: { value: new THREE.Color(0xffe7ba) },
        sunDirection: { value: sunDir.clone() },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 groundColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec3 sky;
          if (h >= 0.0) {
            vec3 lower = mix(horizonColor, midColor, smoothstep(0.0, 0.34, h));
            sky = mix(lower, topColor, smoothstep(0.28, 0.92, h));
          } else {
            sky = mix(horizonColor, groundColor, clamp(-h * 2.8, 0.0, 1.0));
          }

          // Subtle soft cloud bands for alpine sky richness
          float cloudPlane = smoothstep(0.04, 0.25, h) * (1.0 - smoothstep(0.55, 0.88, h));
          float wisp = sin(dir.x * 8.5 + dir.z * 5.2) * cos(dir.z * 9.0 - dir.x * 3.5);
          sky = mix(sky, mix(horizonColor, vec3(0.98, 0.95, 0.90), 0.55), cloudPlane * smoothstep(0.22, 0.82, wisp) * 0.22);

          // Golden-hour sun halo & soft crisp disc
          float sunDot = max(0.0, dot(dir, normalize(sunDirection)));
          float halo = pow(sunDot, 12.0) * 0.42 + pow(sunDot, 64.0) * 0.55;
          float disc = smoothstep(0.9982, 0.9994, sunDot) * 1.4;
          vec3 col = sky + sunColor * (halo + disc);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    }),
  );
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyDome);

  // --- 2. Two layered 360° distant mountain ridge silhouettes (cool alpine depth gradient) ---
  const nearRidgeGeo = regGeo(
    buildMountainRidgeRing(305, -62, 34, 88, 80, track.seed + 17, 0x2f4338, 0x5c706a),
  );
  const nearRidgeMat = regMat(
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  );
  const nearRidge = new THREE.Mesh(nearRidgeGeo, nearRidgeMat);
  group.add(nearRidge);

  const farRidgeGeo = regGeo(
    buildMountainRidgeRing(455, -78, 62, 138, 92, track.seed + 53, 0x566970, 0x9aa4a6),
  );
  const farRidgeMat = regMat(
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }),
  );
  const farRidge = new THREE.Mesh(farRidgeGeo, farRidgeMat);
  group.add(farRidge);

  // --- 3. Golden-hour outdoor lighting rig ---
  const hemi = new THREE.HemisphereLight(0x9ec2e6, 0x4f4232, 0.94);
  hemi.position.set(0, 180, 0);
  group.add(hemi);

  const sunLight = new THREE.DirectionalLight(0xffdca8, 2.25);
  sunLight.position.copy(sunDir).multiplyScalar(140);
  const shadowsOn = preset.enableShadows && !isSoftwareGl;
  sunLight.castShadow = shadowsOn;
  if (shadowsOn) {
    sunLight.shadow.mapSize.width = preset.shadowMapSize;
    sunLight.shadow.mapSize.height = preset.shadowMapSize;
    const d = 38;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 240;
    sunLight.shadow.bias = -0.0006;
    sunLight.shadow.normalBias = 0.03;
  }
  group.add(sunLight);
  group.add(sunLight.target);

  // Shared smooth alpine hillside height function so trees/ferns/boulders sit flush
  const hillsideOffset = (s: number, lat: number, halfWidth: number): number => {
    const absLat = Math.abs(lat);
    const edge = Math.max(0, absLat - (halfWidth + 2.6));
    if (edge <= 0) return -0.9;
    const roll = Math.sin(s * 0.022 + lat * 0.045) * 1.45 + Math.cos(s * 0.011 - lat * 0.03) * 1.25;
    const bank = Math.min(20, Math.pow(edge / 28, 1.15) * 9.8);
    return -0.75 + bank + roll * Math.min(1, edge / 14);
  };

  // --- 4. Wide surrounding forest valley floor with PBR normal & roughness ---
  const tRows = 76;
  const tCols = 18;
  const tPos = new Float32Array(tRows * tCols * 3);
  const tUv = new Float32Array(tRows * tCols * 2);
  const tIdx: number[] = [];

  for (let i = 0; i < tRows; i++) {
    const s = (i / (tRows - 1)) * track.totalLengthM;
    const node = sampleNodeAtS(track, s);
    for (let j = 0; j < tCols; j++) {
      const frac = j / (tCols - 1);
      const lat = (frac - 0.5) * 250;
      const vi = i * tCols + j;
      tPos[vi * 3] = node.x + node.rx * lat;
      tPos[vi * 3 + 1] = node.y + hillsideOffset(s, lat, node.halfWidth);
      tPos[vi * 3 + 2] = node.z + node.rz * lat;
      tUv[vi * 2] = frac;
      tUv[vi * 2 + 1] = i / (tRows - 1);
    }
    if (i < tRows - 1) {
      for (let j = 0; j < tCols - 1; j++) {
        const a = i * tCols + j;
        const b = a + 1;
        const c = (i + 1) * tCols + j;
        const d = c + 1;
        tIdx.push(a, b, c, b, d, c);
      }
    }
  }
  const terrainGeo = regGeo(new THREE.BufferGeometry());
  terrainGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  terrainGeo.setAttribute('uv', new THREE.BufferAttribute(tUv, 2));
  terrainGeo.setIndex(tIdx);
  terrainGeo.computeVertexNormals();
  const terrainMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.terrainMap,
      normalMap: textures.terrainNormalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: textures.terrainRoughnessMap,
      roughness: 0.98,
      metalness: 0.0,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = shadowsOn;
  group.add(terrainMesh);

  // --- 5. Three Distinct Organic Ruffled Conifer Variants (InstancedMesh) ---
  const rand = createSeededRandom(track.seed);
  const totalTrees = Math.round(700 * preset.treeDensity);
  const variants: Array<Array<{ x: number; y: number; z: number; s: number; rot: number; leanX: number; leanZ: number; tint: number }>> = [
    [],
    [],
    [],
  ];

  for (let i = 0; i < totalTrees; i++) {
    const s = 4 + rand() * (track.totalLengthM - 6);
    const node = sampleNodeAtS(track, s);
    const side = rand() > 0.5 ? 1 : -1;
    const latDist = node.halfWidth + 4.9 + Math.pow(rand(), 0.78) * 42;
    const lat = side * latDist;
    const x = node.x + node.rx * lat;
    const z = node.z + node.rz * lat;
    const groundY = node.y + hillsideOffset(s, lat, node.halfWidth);
    const vIdx = i % 3;
    variants[vIdx].push({
      x,
      y: groundY - 0.35,
      z,
      s: 0.8 + rand() * 0.88,
      rot: rand() * Math.PI * 2,
      leanX: (rand() - 0.5) * 0.07,
      leanZ: (rand() - 0.5) * 0.07,
      tint: rand(),
    });
  }

  const trunkMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.barkMap,
      normalMap: textures.barkNormalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.94,
    }),
  );
  const needleMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      metalness: 0.0,
    }),
  );

  // Variant A: Tall narrow alpine spruce (5 tiers)
  const trunkA = regGeo(new THREE.CylinderGeometry(0.14, 0.3, 5.2, 7));
  const folA = regGeo(
    buildConiferFoliageGeometry(
      [
        { radius: 2.55, height: 3.4, yCenter: 4.5, radialSegs: 11, droop: 0.55 },
        { radius: 2.15, height: 3.2, yCenter: 6.4, radialSegs: 10, droop: 0.45 },
        { radius: 1.72, height: 3.0, yCenter: 8.2, radialSegs: 9, droop: 0.38 },
        { radius: 1.25, height: 2.8, yCenter: 9.8, radialSegs: 9, droop: 0.25 },
        { radius: 0.78, height: 2.5, yCenter: 11.4, radialSegs: 8, droop: 0.14 },
      ],
      track.seed + 101,
    ),
  );

  // Variant B: Broad Douglas fir (4 fuller tiers)
  const trunkB = regGeo(new THREE.CylinderGeometry(0.18, 0.35, 4.8, 7));
  const folB = regGeo(
    buildConiferFoliageGeometry(
      [
        { radius: 3.1, height: 3.8, yCenter: 4.3, radialSegs: 12, droop: 0.65 },
        { radius: 2.55, height: 3.5, yCenter: 6.5, radialSegs: 11, droop: 0.5 },
        { radius: 1.85, height: 3.2, yCenter: 8.6, radialSegs: 10, droop: 0.36 },
        { radius: 1.05, height: 2.9, yCenter: 10.6, radialSegs: 8, droop: 0.2 },
      ],
      track.seed + 202,
    ),
  );

  // Variant C: Exposed-trunk weathered ridge pine (4 high tiers)
  const trunkC = regGeo(new THREE.CylinderGeometry(0.15, 0.29, 6.2, 7));
  const folC = regGeo(
    buildConiferFoliageGeometry(
      [
        { radius: 2.25, height: 3.0, yCenter: 5.8, radialSegs: 10, droop: 0.4 },
        { radius: 1.9, height: 2.8, yCenter: 7.5, radialSegs: 10, droop: 0.32 },
        { radius: 1.38, height: 2.6, yCenter: 9.2, radialSegs: 9, droop: 0.22 },
        { radius: 0.8, height: 2.1, yCenter: 10.6, radialSegs: 8, droop: 0.12 },
      ],
      track.seed + 303,
    ),
  );

  const variantSpecs = [
    { trunkGeo: trunkA, folGeo: folA, trunkOffset: 2.5, data: variants[0] },
    { trunkGeo: trunkB, folGeo: folB, trunkOffset: 2.3, data: variants[1] },
    { trunkGeo: trunkC, folGeo: folC, trunkOffset: 3.0, data: variants[2] },
  ];

  const pinePalette = [
    new THREE.Color(0x27402c),
    new THREE.Color(0x314b33),
    new THREE.Color(0x3c5838),
    new THREE.Color(0x223626),
    new THREE.Color(0x465a37), // subtle sunlit olive conifer
  ];

  const dummy = new THREE.Object3D();
  variantSpecs.forEach(({ trunkGeo, folGeo, trunkOffset, data }) => {
    if (data.length === 0) return;
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, data.length);
    const canopies = new THREE.InstancedMesh(folGeo, needleMat, data.length);
    trunks.castShadow = shadowsOn;
    canopies.castShadow = shadowsOn;

    data.forEach((t, idx) => {
      const col = pinePalette[Math.floor(t.tint * pinePalette.length)];
      dummy.rotation.set(t.leanX, t.rot, t.leanZ);
      dummy.scale.set(t.s, t.s, t.s);
      dummy.position.set(t.x, t.y + trunkOffset * t.s, t.z);
      dummy.updateMatrix();
      trunks.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(t.x, t.y, t.z);
      dummy.updateMatrix();
      canopies.setMatrixAt(idx, dummy.matrix);
      canopies.setColorAt(idx, col);
    });

    [trunks, canopies].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
      group.add(m);
    });
  });

  // --- 6. Instanced Understory: Ferns & Mossy Fallen Logs ---
  const fernCount = Math.round(420 * preset.understoryDensity);
  if (fernCount > 0) {
    const fernGeo = regGeo(buildFernGeometry());
    const fernMat = regMat(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.86,
        side: THREE.DoubleSide,
      }),
    );
    const ferns = new THREE.InstancedMesh(fernGeo, fernMat, fernCount);
    const fernPalette = [
      new THREE.Color(0x476134),
      new THREE.Color(0x55713c),
      new THREE.Color(0x3b532c),
      new THREE.Color(0x66733b),
    ];
    for (let i = 0; i < fernCount; i++) {
      const s = 4 + rand() * (track.totalLengthM - 8);
      const node = sampleNodeAtS(track, s);
      const side = rand() > 0.5 ? 1 : -1;
      const lat = side * (node.halfWidth + 2.4 + rand() * 14);
      const x = node.x + node.rx * lat;
      const z = node.z + node.rz * lat;
      const gy = node.y + hillsideOffset(s, lat, node.halfWidth);
      const sc = 0.72 + rand() * 0.95;
      dummy.position.set(x, gy - 0.04, z);
      dummy.rotation.set(0, rand() * Math.PI * 2, 0);
      dummy.scale.set(sc, sc * (0.85 + rand() * 0.35), sc);
      dummy.updateMatrix();
      ferns.setMatrixAt(i, dummy.matrix);
      ferns.setColorAt(i, fernPalette[Math.floor(rand() * fernPalette.length)]);
    }
    ferns.instanceMatrix.needsUpdate = true;
    if (ferns.instanceColor) ferns.instanceColor.needsUpdate = true;
    ferns.computeBoundingSphere();
    group.add(ferns);
  }

  const logCount = Math.round(48 * preset.understoryDensity);
  if (logCount > 0) {
    const logGeo = regGeo(new THREE.CylinderGeometry(0.2, 0.28, 3.4, 8));
    const logs = new THREE.InstancedMesh(logGeo, trunkMat, logCount);
    for (let i = 0; i < logCount; i++) {
      const s = 14 + rand() * (track.totalLengthM - 24);
      const node = sampleNodeAtS(track, s);
      const side = rand() > 0.5 ? 1 : -1;
      const lat = side * (node.halfWidth + 4.4 + rand() * 12);
      const x = node.x + node.rx * lat;
      const z = node.z + node.rz * lat;
      const gy = node.y + hillsideOffset(s, lat, node.halfWidth);
      const sc = 0.78 + rand() * 0.52;
      dummy.position.set(x, gy + 0.14 * sc, z);
      dummy.rotation.set(Math.PI / 2, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
      dummy.scale.set(sc, sc, sc);
      dummy.updateMatrix();
      logs.setMatrixAt(i, dummy.matrix);
    }
    logs.instanceMatrix.needsUpdate = true;
    logs.computeBoundingSphere();
    group.add(logs);
  }

  // --- 7. Instanced Trailside Boulders (perturbed natural silhouettes + PBR maps) ---
  const boulderCount = Math.round(130 * preset.propDensity);
  const boulderGeo = regGeo(buildBoulderGeometry(track.seed + 888));
  const boulderMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.rockMap,
      normalMap: textures.rockNormalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: textures.rockRoughnessMap,
      roughness: 0.94,
    }),
  );
  const boulders = new THREE.InstancedMesh(boulderGeo, boulderMat, boulderCount);
  const rockTint = new THREE.Color();

  for (let i = 0; i < boulderCount; i++) {
    const s = 8 + rand() * (track.totalLengthM - 12);
    const node = sampleNodeAtS(track, s);
    const side = rand() > 0.5 ? 1 : -1;
    const lat = side * (node.halfWidth + 2.8 + rand() * 15);
    const x = node.x + node.rx * lat;
    const z = node.z + node.rz * lat;
    const groundY = node.y + hillsideOffset(s, lat, node.halfWidth);
    const sc = 0.5 + rand() * 1.15;
    dummy.position.set(x, groundY + 0.08 * sc, z);
    dummy.rotation.set(rand() * 2, rand() * Math.PI * 2, rand() * 2);
    dummy.scale.set(sc * (0.9 + rand() * 0.4), sc * (0.6 + rand() * 0.3), sc * (0.9 + rand() * 0.4));
    dummy.updateMatrix();
    boulders.setMatrixAt(i, dummy.matrix);
    const shade = 0.7 + rand() * 0.32;
    rockTint.setRGB(shade, shade * 0.98, shade * 0.94);
    boulders.setColorAt(i, rockTint);
  }
  boulders.instanceMatrix.needsUpdate = true;
  if (boulders.instanceColor) boulders.instanceColor.needsUpdate = true;
  boulders.computeBoundingSphere();
  group.add(boulders);

  // --- 8. Subtle Drifting Golden-Hour Pollen/Dust Motes ---
  const moteCount = Math.round(90 * preset.propDensity);
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3] = (rand() - 0.5) * 32;
    motePositions[i * 3 + 1] = 0.6 + rand() * 7.5;
    motePositions[i * 3 + 2] = (rand() - 0.5) * 32;
  }
  const moteGeo = regGeo(new THREE.BufferGeometry());
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteTex = createSoftMoteTexture();
  const moteMat = regMat(
    new THREE.PointsMaterial({
      color: 0xffe8ba,
      map: moteTex,
      size: 0.22,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    }),
  );
  const motes = new THREE.Points(moteGeo, moteMat);
  motes.frustumCulled = false;
  group.add(motes);
  let moteTime = 0;

  // --- 9. Zero-GC Pooled Dust & Gravel Particle Ring Buffer ---
  const maxParticles = preset.maxParticles;
  const partGeo = regGeo(new THREE.DodecahedronGeometry(0.11, 0));
  const partMat = regMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
    }),
  );
  const particleMesh = new THREE.InstancedMesh(partGeo, partMat, maxParticles);
  particleMesh.frustumCulled = false;
  const particles: DustParticle[] = Array.from({ length: maxParticles }, () => ({
    active: false,
    life: 0,
    maxLife: 0.5,
    x: 0,
    y: -999,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    scale: 0,
  }));
  let particleCursor = 0;
  let emitAccum = 0;
  const _pDummy = new THREE.Object3D();
  const _pColor = new THREE.Color();

  for (let i = 0; i < maxParticles; i++) {
    _pDummy.position.set(0, -999, 0);
    _pDummy.scale.set(0, 0, 0);
    _pDummy.updateMatrix();
    particleMesh.setMatrixAt(i, _pDummy.matrix);
    particleMesh.setColorAt(i, _pColor.setHex(0x9e7d5a));
  }
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
  group.add(particleMesh);

  scene.add(group);

  const updateSunFollow = (x: number, y: number, z: number) => {
    sunLight.position.set(x + sunDir.x * 130, y + sunDir.y * 130, z + sunDir.z * 130);
    sunLight.target.position.set(x, y, z - 12);
    skyDome.position.set(x, y, z);
    nearRidge.position.set(x, y, z);
    farRidge.position.set(x, y, z);
    motes.position.set(x, y, z);
  };

  const updateAmbientMotes = (dt: number) => {
    moteTime += dt;
    motes.rotation.y = moteTime * 0.015;
  };

  const updateParticles = (
    dt: number,
    emit: boolean,
    x: number,
    y: number,
    z: number,
    speed: number,
    intensity: number,
    colorHex: number,
  ) => {
    if (emit && speed > 4.5 && intensity > 0.05) {
      emitAccum += dt * (10 + speed * 1.45) * intensity;
      while (emitAccum >= 1) {
        emitAccum -= 1;
        const p = particles[particleCursor];
        particleCursor = (particleCursor + 1) % maxParticles;
        p.active = true;
        p.life = 0;
        p.maxLife = 0.36 + Math.random() * 0.38;
        p.x = x + (Math.random() - 0.5) * 0.85;
        p.y = y + 0.12 + Math.random() * 0.16;
        p.z = z + (Math.random() - 0.5) * 0.85;
        p.vx = (Math.random() - 0.5) * 1.6;
        p.vy = 0.8 + Math.random() * 1.55;
        p.vz = (Math.random() - 0.5) * 1.6;
        p.scale = 0.65 + Math.random() * 0.9;
        _pColor.setHex(colorHex);
        particleMesh.setColorAt(particleCursor === 0 ? maxParticles - 1 : particleCursor - 1, _pColor);
        if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
      }
    }

    let dirty = false;
    for (let i = 0; i < maxParticles; i++) {
      const p = particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _pDummy.position.set(0, -999, 0);
        _pDummy.scale.set(0, 0, 0);
      } else {
        p.vy -= 4.2 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const u = p.life / p.maxLife;
        const sc = p.scale * (1 - u * 0.72);
        _pDummy.position.set(p.x, p.y, p.z);
        _pDummy.scale.set(sc, sc, sc);
      }
      _pDummy.updateMatrix();
      particleMesh.setMatrixAt(i, _pDummy.matrix);
    }
    if (dirty) particleMesh.instanceMatrix.needsUpdate = true;
  };

  return {
    group,
    sunLight,
    updateSunFollow,
    updateAmbientMotes,
    updateParticles,
    dispose: () => {
      scene.remove(group);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      moteTex.dispose();
    },
  };
}
