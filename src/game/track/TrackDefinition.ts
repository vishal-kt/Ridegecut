import { clamp, lerp, smoothstep } from '../utils/math';
import type { TrackSurfaceType } from './TrackSurface';

export interface TrackNode {
  s: number; // arc distance along course in meters
  x: number;
  y: number;
  z: number;
  tx: number; // unit forward tangent
  ty: number;
  tz: number;
  rx: number; // unit right vector (horizontal)
  rz: number;
  halfWidth: number;
  bankRad: number; // positive leans ground right edge up (right turn berm)
  surface: TrackSurfaceType;
}

export interface TrackRamp {
  id: string;
  startS: number;
  endS: number;
  lateralOffset: number; // 0 = centered
  halfWidth: number;
  height: number;
  isBridge?: boolean;
}

export interface TrackObstacle {
  id: string;
  s: number;
  lateralOffset: number;
  radius: number;
  height: number;
  kind: 'rock' | 'root' | 'post';
}

export interface TrackCheckpoint {
  index: number; // 1..N
  s: number;
  label: string;
}

export interface TrackDefinition {
  id: string;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  totalLengthM: number;
  elevationDropM: number;
  medalThresholds: {
    gold: number;
    silver: number;
    bronze: number;
  };
  nodes: TrackNode[];
  ramps: TrackRamp[];
  obstacles: TrackObstacle[];
  checkpoints: TrackCheckpoint[];
  minimapPoints: Array<{ x: number; z: number }>;
  minimapBounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  seed: number;
}

export interface TrackSample {
  s: number;
  lateral: number;
  x: number;
  y: number; // trail surface elevation including ramps and bumps
  baseY: number; // centerline trail elevation without bumps
  z: number;
  tx: number;
  ty: number;
  tz: number;
  rx: number;
  rz: number;
  nx: number; // surface normal
  ny: number;
  nz: number;
  halfWidth: number;
  bankRad: number;
  surface: TrackSurfaceType;
  onRamp: boolean;
  onBridge: boolean;
  offTrack: boolean;
}

interface RawSegmentSpec {
  id: string;
  name: string;
  subtitle: string;
  difficultyLabel: string;
  seed: number;
  totalLengthM: number;
  sampleStepM: number;
  medalThresholds: { gold: number; silver: number; bronze: number };
  headingFn: (s: number) => number; // radians, 0 = -Z forward
  slopeFn: (s: number) => number; // downward slope tan (positive = descending)
  widthFn: (s: number) => number; // half-width in meters
  bankFn: (s: number, curvature: number) => number;
  surfaceFn: (s: number) => TrackSurfaceType;
  ramps: TrackRamp[];
  obstacles: TrackObstacle[];
  checkpoints: TrackCheckpoint[];
}

function buildTrackFromSpec(spec: RawSegmentSpec): TrackDefinition {
  const step = spec.sampleStepM;
  const count = Math.floor(spec.totalLengthM / step) + 1;
  const nodes: TrackNode[] = [];

  let x = 0;
  let y = 120;
  let z = 0;

  for (let i = 0; i < count; i++) {
    const s = Math.min(spec.totalLengthM, i * step);
    const heading = spec.headingFn(s);
    const headingNext = spec.headingFn(Math.min(spec.totalLengthM, s + step));
    const curvature = (headingNext - heading) / step;
    const slope = spec.slopeFn(s);

    // Forward direction: heading 0 points along -Z, positive heading turns right (+X)
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    const fy = -slope;
    const flen = Math.hypot(fx, fy, fz) || 1;
    const tx = fx / flen;
    const ty = fy / flen;
    const tz = fz / flen;

    // Horizontal right vector perpendicular to (fx, 0, fz)
    const rx = Math.cos(heading);
    const rz = Math.sin(heading);

    const halfWidth = spec.widthFn(s);
    const bankRad = clamp(spec.bankFn(s, curvature), -0.34, 0.34);
    const surface = spec.surfaceFn(s);

    nodes.push({ s, x, y, z, tx, ty, tz, rx, rz, halfWidth, bankRad, surface });

    if (i < count - 1) {
      x += fx * step;
      y -= slope * step;
      z += fz * step;
    }
  }

  const startY = nodes[0].y;
  const endY = nodes[nodes.length - 1].y;

  // Subsample minimap polyline
  const minimapPoints: Array<{ x: number; z: number }> = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < nodes.length; i += 4) {
    const n = nodes[i];
    minimapPoints.push({ x: n.x, z: n.z });
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.z < minZ) minZ = n.z;
    if (n.z > maxZ) maxZ = n.z;
  }
  const last = nodes[nodes.length - 1];
  minimapPoints.push({ x: last.x, z: last.z });
  if (last.x < minX) minX = last.x;
  if (last.x > maxX) maxX = last.x;
  if (last.z < minZ) minZ = last.z;
  if (last.z > maxZ) maxZ = last.z;

  return {
    id: spec.id,
    name: spec.name,
    subtitle: spec.subtitle,
    difficultyLabel: spec.difficultyLabel,
    totalLengthM: spec.totalLengthM,
    elevationDropM: Math.round(startY - endY),
    medalThresholds: spec.medalThresholds,
    nodes,
    ramps: spec.ramps,
    obstacles: spec.obstacles,
    checkpoints: spec.checkpoints,
    minimapPoints,
    minimapBounds: { minX, maxX, minZ, maxZ },
    seed: spec.seed,
  };
}

/** Smooth winding alpine flow trail (~960 m, ~52–75 s run) */
const PINE_RIDGE_SPEC: RawSegmentSpec = {
  id: 'pine-ridge',
  name: 'Pine Ridge Run',
  subtitle: 'Flowing forest singletrack, timber bridges & twin kickers',
  difficultyLabel: 'Intermediate',
  seed: 4207,
  totalLengthM: 960,
  sampleStepM: 2,
  medalThresholds: { gold: 56, silver: 66, bronze: 80 },
  headingFn: (s: number) => {
    const intro = smoothstep(25, 110, s);
    return (
      intro *
      (0.38 * Math.sin(s * 0.0115) +
        0.26 * Math.sin(s * 0.021 - 0.6) +
        0.16 * Math.cos(s * 0.0065))
    );
  },
  slopeFn: (s: number) => {
    if (s < 30) return 0.14;
    if (s > 925) return 0.06;
    const base = 0.165 + 0.045 * Math.sin(s * 0.017) + 0.025 * Math.cos(s * 0.036);
    // Gentle run-out toward the finish arch
    const finishEase = 1 - smoothstep(880, 955, s) * 0.55;
    return clamp(base * finishEase, 0.06, 0.28);
  },
  widthFn: (s: number) => {
    if (s < 65) return 4.2; // generous start gate corridor
    if (s > 890) return 4.8; // wide finish chute
    if (s >= 285 && s <= 360) return 3.35; // rock garden pinch
    if (s >= 565 && s <= 618) return 3.2; // wooden bridge
    return 3.7 + 0.35 * Math.sin(s * 0.019);
  },
  bankFn: (_s: number, curvature: number) => {
    return clamp(curvature * 7.8, -0.26, 0.26);
  },
  surfaceFn: (s: number) => {
    if (s >= 565 && s <= 618) return 'wood';
    if (s >= 285 && s <= 360) return 'rock';
    if (s >= 425 && s <= 495) return 'gravel';
    if (s >= 720 && s <= 770) return 'mud';
    return 'dirt';
  },
  ramps: [
    { id: 'r1', startS: 175, endS: 186, lateralOffset: 0, halfWidth: 1.9, height: 1.05 },
    { id: 'r2', startS: 382, endS: 394, lateralOffset: 0, halfWidth: 2.0, height: 1.25 },
    { id: 'b1', startS: 565, endS: 618, lateralOffset: 0, halfWidth: 2.35, height: 0.45, isBridge: true },
    { id: 'r3', startS: 668, endS: 681, lateralOffset: 0, halfWidth: 2.1, height: 1.45 },
    { id: 'r4', startS: 830, endS: 842, lateralOffset: 0, halfWidth: 2.0, height: 1.1 },
  ],
  obstacles: [
    { id: 'o1', s: 142, lateralOffset: -1.65, radius: 0.55, height: 0.42, kind: 'rock' },
    { id: 'o2', s: 238, lateralOffset: 1.7, radius: 0.52, height: 0.38, kind: 'rock' },
    { id: 'o3', s: 306, lateralOffset: -1.25, radius: 0.56, height: 0.46, kind: 'rock' },
    { id: 'o4', s: 334, lateralOffset: 1.35, radius: 0.58, height: 0.48, kind: 'rock' },
    { id: 'o5', s: 458, lateralOffset: -1.55, radius: 0.48, height: 0.25, kind: 'root' },
    { id: 'o6', s: 522, lateralOffset: 1.65, radius: 0.52, height: 0.4, kind: 'rock' },
    { id: 'o7', s: 745, lateralOffset: -1.5, radius: 0.55, height: 0.38, kind: 'rock' },
    { id: 'o8', s: 798, lateralOffset: 1.55, radius: 0.5, height: 0.35, kind: 'root' },
  ],
  checkpoints: [
    { index: 1, s: 245, label: 'CP 1' },
    { index: 2, s: 510, label: 'CP 2' },
    { index: 3, s: 760, label: 'CP 3' },
  ],
};

/** Steeper technical chute with tighter berms and bigger drops (~880 m) */
const GRANITE_CHUTE_SPEC: RawSegmentSpec = {
  id: 'granite-chute',
  name: 'Granite Chute',
  subtitle: 'Steep rocky switchbacks, loose gravel & big wooden drops',
  difficultyLabel: 'Technical',
  seed: 9137,
  totalLengthM: 880,
  sampleStepM: 2,
  medalThresholds: { gold: 50, silver: 60, bronze: 74 },
  headingFn: (s: number) => {
    const intro = smoothstep(20, 90, s);
    return (
      intro *
      (-0.42 * Math.sin(s * 0.0155) +
        0.31 * Math.cos(s * 0.025 + 0.3) -
        0.18 * Math.sin(s * 0.0085))
    );
  },
  slopeFn: (s: number) => {
    if (s < 25) return 0.16;
    if (s > 845) return 0.07;
    const base = 0.21 + 0.055 * Math.cos(s * 0.019) + 0.03 * Math.sin(s * 0.041);
    const finishEase = 1 - smoothstep(810, 875, s) * 0.5;
    return clamp(base * finishEase, 0.07, 0.32);
  },
  widthFn: (s: number) => {
    if (s < 55) return 4.0;
    if (s > 820) return 4.6;
    if (s >= 220 && s <= 310) return 3.15;
    if (s >= 490 && s <= 540) return 3.05;
    return 3.45 + 0.25 * Math.cos(s * 0.023);
  },
  bankFn: (_s: number, curvature: number) => {
    return clamp(curvature * 8.6, -0.32, 0.32);
  },
  surfaceFn: (s: number) => {
    if (s >= 490 && s <= 540) return 'wood';
    if (s >= 210 && s <= 320) return 'rock';
    if (s >= 370 && s <= 450) return 'gravel';
    if (s >= 605 && s <= 690) return 'rock';
    if (s >= 725 && s <= 775) return 'gravel';
    return 'dirt';
  },
  ramps: [
    { id: 'gr1', startS: 145, endS: 157, lateralOffset: 0, halfWidth: 1.85, height: 1.3 },
    { id: 'gr2', startS: 335, endS: 348, lateralOffset: 0, halfWidth: 1.9, height: 1.55 },
    { id: 'gb1', startS: 490, endS: 540, lateralOffset: 0, halfWidth: 2.25, height: 0.55, isBridge: true },
    { id: 'gr3', startS: 650, endS: 662, lateralOffset: 0, halfWidth: 1.9, height: 1.65 },
    { id: 'gr4', startS: 755, endS: 767, lateralOffset: 0, halfWidth: 1.95, height: 1.3 },
  ],
  obstacles: [
    { id: 'go1', s: 118, lateralOffset: 1.4, radius: 0.56, height: 0.48, kind: 'rock' },
    { id: 'go2', s: 235, lateralOffset: -1.15, radius: 0.58, height: 0.52, kind: 'rock' },
    { id: 'go3', s: 268, lateralOffset: 1.25, radius: 0.55, height: 0.48, kind: 'rock' },
    { id: 'go4', s: 294, lateralOffset: -1.05, radius: 0.5, height: 0.4, kind: 'rock' },
    { id: 'go5', s: 412, lateralOffset: 1.45, radius: 0.52, height: 0.36, kind: 'root' },
    { id: 'go6', s: 585, lateralOffset: -1.35, radius: 0.58, height: 0.5, kind: 'rock' },
    { id: 'go7', s: 626, lateralOffset: 1.2, radius: 0.56, height: 0.48, kind: 'rock' },
    { id: 'go8', s: 705, lateralOffset: -1.4, radius: 0.54, height: 0.42, kind: 'rock' },
  ],
  checkpoints: [
    { index: 1, s: 215, label: 'CP 1' },
    { index: 2, s: 470, label: 'CP 2' },
    { index: 3, s: 695, label: 'CP 3' },
  ],
};

export const COURSES: TrackDefinition[] = [
  buildTrackFromSpec(PINE_RIDGE_SPEC),
  buildTrackFromSpec(GRANITE_CHUTE_SPEC),
];

export function getCourseById(id: string): TrackDefinition {
  return COURSES.find((c) => c.id === id) ?? COURSES[0];
}

/** Smoothly interpolates track centerline node data at arbitrary arc distance s. */
export function sampleNodeAtS(track: TrackDefinition, rawS: number): TrackNode {
  const s = clamp(rawS, 0, track.totalLengthM);
  const nodes = track.nodes;
  const maxIdx = nodes.length - 1;
  const step = nodes[1].s - nodes[0].s;
  const f = s / step;
  const i0 = clamp(Math.floor(f), 0, maxIdx);
  const i1 = clamp(i0 + 1, 0, maxIdx);
  const t = clamp(f - i0, 0, 1);

  const a = nodes[i0];
  const b = nodes[i1];

  const tx = lerp(a.tx, b.tx, t);
  const ty = lerp(a.ty, b.ty, t);
  const tz = lerp(a.tz, b.tz, t);
  const tlen = Math.hypot(tx, ty, tz) || 1;

  const rx = lerp(a.rx, b.rx, t);
  const rz = lerp(a.rz, b.rz, t);
  const rlen = Math.hypot(rx, rz) || 1;

  return {
    s,
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    z: lerp(a.z, b.z, t),
    tx: tx / tlen,
    ty: ty / tlen,
    tz: tz / tlen,
    rx: rx / rlen,
    rz: rz / rlen,
    halfWidth: lerp(a.halfWidth, b.halfWidth, t),
    bankRad: lerp(a.bankRad, b.bankRad, t),
    surface: t < 0.5 ? a.surface : b.surface,
  };
}

/** Evaluates ramp/bridge deck elevation offset at (s, lateral). */
export function evaluateRampAt(
  track: TrackDefinition,
  s: number,
  lateral: number,
): { height: number; slopeDyDs: number; onRamp: boolean; onBridge: boolean } {
  let height = 0;
  let slopeDyDs = 0;
  let onRamp = false;
  let onBridge = false;

  for (let i = 0; i < track.ramps.length; i++) {
    const r = track.ramps[i];
    if (s < r.startS || s > r.endS) continue;
    if (Math.abs(lateral - r.lateralOffset) > r.halfWidth) continue;

    const len = r.endS - r.startS;
    const u = (s - r.startS) / len;
    if (r.isBridge) {
      // Flat elevated wooden deck with gentle entry/exit approaches
      const entry = smoothstep(0, 0.14, u);
      const exit = 1 - smoothstep(0.86, 1, u);
      const h = r.height * entry * exit;
      if (h >= height) {
        height = h;
        onBridge = true;
        onRamp = false;
        slopeDyDs = 0;
        if (u < 0.14) slopeDyDs = (r.height / (len * 0.14)) * 0.85;
        else if (u > 0.86) slopeDyDs = -(r.height / (len * 0.14)) * 0.85;
      }
    } else {
      // Smooth curved kicker ramp ending at a crisp lip (launches bike airborne!)
      const h = r.height * Math.pow(u, 1.35);
      const dh = (r.height * 1.35 * Math.pow(Math.max(u, 0.01), 0.35)) / len;
      if (h >= height) {
        height = h;
        slopeDyDs = dh;
        onRamp = true;
        onBridge = false;
      }
    }
  }

  return { height, slopeDyDs, onRamp, onBridge };
}

/** Deterministic subtle trail surface undulation so suspension actively breathes. */
export function evaluateMicroBump(s: number, lateral: number, surface: TrackSurfaceType): number {
  const amp =
    surface === 'rock'
      ? 0.06
      : surface === 'gravel'
        ? 0.032
        : surface === 'wood'
          ? 0.01
          : surface === 'mud'
            ? 0.024
            : 0.02;
  const wave =
    Math.sin(s * 0.92 + lateral * 0.8) * 0.55 +
    Math.sin(s * 2.1 - lateral * 1.4) * 0.3 +
    Math.cos(s * 0.41) * 0.15;
  return wave * amp;
}

/** Samples exact world position, elevation, normal, surface, and bounds at (s, lateral). */
export function sampleTrackAt(
  track: TrackDefinition,
  rawS: number,
  lateral: number,
  includeMicroBumps = true,
): TrackSample {
  const node = sampleNodeAtS(track, rawS);
  const ramp = evaluateRampAt(track, node.s, lateral);
  const bankHeight = Math.tan(node.bankRad) * lateral;
  const offDist = Math.max(0, Math.abs(lateral) - node.halfWidth);
  // Natural raised embankment shoulders outside the trail
  const shoulderLift = offDist > 0 ? Math.min(2.2, Math.pow(offDist, 1.2) * 0.24) : 0;

  const surface: TrackSurfaceType = ramp.onBridge || ramp.onRamp ? 'wood' : node.surface;
  const micro = includeMicroBumps ? evaluateMicroBump(node.s, lateral, surface) : 0;

  const baseY = node.y + bankHeight + shoulderLift + ramp.height;
  const y = baseY + micro;
  const x = node.x + node.rx * lateral;
  const z = node.z + node.rz * lateral;

  // Approximate surface normal from track tangent + bank angle + ramp slope
  const pitchSlope = node.ty + ramp.slopeDyDs;
  const tx = node.tx;
  const ty = clamp(pitchSlope, -0.7, 0.7);
  const tz = node.tz;

  // Up from tangent & right vector: right x tangent
  const cosB = Math.cos(node.bankRad);
  const sinB = Math.sin(node.bankRad);
  const rx = node.rx * cosB;
  const ry = sinB;
  const rz = node.rz * cosB;

  let nx = ry * tz - rz * ty;
  let ny = rz * tx - rx * tz;
  let nz = rx * ty - ry * tx;
  // Ensure normal points upward
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }
  const nlen = Math.hypot(nx, ny, nz) || 1;

  return {
    s: node.s,
    lateral,
    x,
    y,
    baseY,
    z,
    tx,
    ty: node.ty,
    tz,
    rx: node.rx,
    rz: node.rz,
    nx: nx / nlen,
    ny: ny / nlen,
    nz: nz / nlen,
    halfWidth: node.halfWidth,
    bankRad: node.bankRad,
    surface,
    onRamp: ramp.onRamp,
    onBridge: ramp.onBridge,
    offTrack: Math.abs(lateral) > node.halfWidth,
  };
}

/** Projects a world (x, z) point onto the nearest centerline node near `hintS`. */
export function projectWorldToTrack(
  track: TrackDefinition,
  x: number,
  z: number,
  hintS: number,
): { s: number; lateral: number; node: TrackNode } {
  const nodes = track.nodes;
  const step = nodes[1].s - nodes[0].s;
  const centerIdx = clamp(Math.round(hintS / step), 0, nodes.length - 1);
  const windowIdx = 16; // search +-32 m locally for speed & stability
  const lo = Math.max(0, centerIdx - windowIdx);
  const hi = Math.min(nodes.length - 1, centerIdx + windowIdx);

  let bestIdx = centerIdx;
  let bestDistSq = Infinity;
  for (let i = lo; i <= hi; i++) {
    const n = nodes[i];
    const dx = x - n.x;
    const dz = z - n.z;
    const d2 = dx * dx + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      bestIdx = i;
    }
  }

  const n = nodes[bestIdx];
  const dx = x - n.x;
  const dz = z - n.z;
  const fwdProj = dx * n.tx + dz * n.tz;
  const latProj = dx * n.rx + dz * n.rz;
  const refinedS = clamp(n.s + fwdProj, 0, track.totalLengthM);
  const refinedNode = sampleNodeAtS(track, refinedS);
  const rdx = x - refinedNode.x;
  const rdz = z - refinedNode.z;
  const lateral = rdx * refinedNode.rx + rdz * refinedNode.rz;

  return { s: refinedS, lateral, node: refinedNode };
}
