import * as THREE from 'three';
import { createSeededRandom } from './math';

export interface ProceduralTextureSet {
  trailMap: THREE.CanvasTexture;
  trailNormalMap: THREE.CanvasTexture;
  trailRoughnessMap: THREE.CanvasTexture;
  woodMap: THREE.CanvasTexture;
  woodNormalMap: THREE.CanvasTexture;
  woodRoughnessMap: THREE.CanvasTexture;
  terrainMap: THREE.CanvasTexture;
  terrainNormalMap: THREE.CanvasTexture;
  terrainRoughnessMap: THREE.CanvasTexture;
  barkMap: THREE.CanvasTexture;
  barkNormalMap: THREE.CanvasTexture;
  rockMap: THREE.CanvasTexture;
  rockNormalMap: THREE.CanvasTexture;
  rockRoughnessMap: THREE.CanvasTexture;
  tireNormalMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  computerCanvas: HTMLCanvasElement;
  computerCtx: CanvasRenderingContext2D;
  computerTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function configureTexture(
  tex: THREE.CanvasTexture,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable tangent-space normal map from a grayscale height canvas using a 3x3 Sobel filter.
 */
function createNormalMapFromHeightCanvas(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const dst = nCtx.createImageData(w, h);
  const out = dst.data;

  const sampleH = (x: number, y: number): number => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sampleH(x - 1, y - 1);
      const t = sampleH(x, y - 1);
      const tr = sampleH(x + 1, y - 1);
      const l = sampleH(x - 1, y);
      const r = sampleH(x + 1, y);
      const bl = sampleH(x - 1, y + 1);
      const b = sampleH(x, y + 1);
      const br = sampleH(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const invLen = 1 / Math.sqrt(dX * dX + dY * dY + 1);

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  nCtx.putImageData(dst, 0, 0);

  return configureTexture(
    new THREE.CanvasTexture(normalCanvas),
    false,
    repeatX,
    repeatY,
    maxAniso,
  );
}

function createTrailTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = createSeededRandom(1121);

  // Neutral-warm packed earth base (multiplied cleanly by vertex colors for dirt/gravel/rock/mud)
  cCtx.fillStyle = '#c8bfb0';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e0e0e0';
  rCtx.fillRect(0, 0, size, size);

  // Dual tire ruts, crowned center spine, and gravelly outer shoulder blend
  for (let x = 0; x < size; x++) {
    const u = x / size;
    const rut1 = Math.exp(-Math.pow((u - 0.36) / 0.1, 2));
    const rut2 = Math.exp(-Math.pow((u - 0.64) / 0.1, 2));
    const edge = Math.pow(Math.abs(u - 0.5) * 2, 2.3);
    const shade = 1 - (rut1 + rut2) * 0.13 - edge * 0.18;
    const r = Math.round(208 * shade);
    const g = Math.round(195 * shade);
    const b = Math.round(176 * shade);
    cCtx.fillStyle = `rgb(${r},${g},${b})`;
    cCtx.fillRect(x, 0, 1, size);

    const hv = Math.round(142 - (rut1 + rut2) * 44 + edge * 28);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, 0, 1, size);

    // Compacted ruts are slightly smoother than loose gravel shoulders
    const rv = Math.round(226 - (rut1 + rut2) * 32 + edge * 22);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, 1, size);
  }

  // Broad organic soil patches (loam vs dry dust)
  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 10 + rand() * 34;
    const dark = rand() > 0.5;
    cCtx.fillStyle = dark ? 'rgba(116,96,76,0.08)' : 'rgba(224,210,188,0.08)';
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Fine aggregate pebbles, grit & pine needles
  for (let i = 0; i < 3800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rad = 0.8 + rand() * 3.4;
    const u = x / size;
    const nearShoulder = Math.abs(u - 0.5) > 0.28;
    const pick = rand();
    if (pick < 0.14 && nearShoulder) {
      // Pine needle streaks near edges
      cCtx.strokeStyle = `rgba(118,86,52,${0.32 + rand() * 0.25})`;
      cCtx.lineWidth = 1.2;
      const a = rand() * Math.PI;
      cCtx.beginPath();
      cCtx.moveTo(x, y);
      cCtx.lineTo(x + Math.cos(a) * (4 + rand() * 7), y + Math.sin(a) * (4 + rand() * 7));
      cCtx.stroke();
      continue;
    }

    const bright = rand() > 0.52 ? 232 : 120;
    cCtx.fillStyle = `rgba(${bright},${bright - 10},${bright - 24},${0.16 + rand() * 0.24})`;
    cCtx.beginPath();
    cCtx.arc(x, y, rad, 0, Math.PI * 2);
    cCtx.fill();

    const hv = rand() > 0.45 ? 210 : 66;
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.42)`;
    hCtx.beginPath();
    hCtx.arc(x, y, rad, 0, Math.PI * 2);
    hCtx.fill();

    const rv = rand() > 0.5 ? 242 : 196;
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle tire tread chevron marks in the dual ruts
  cCtx.strokeStyle = 'rgba(72,58,46,0.14)';
  hCtx.strokeStyle = 'rgba(65,65,65,0.22)';
  cCtx.lineWidth = 2.4;
  hCtx.lineWidth = 2.6;
  for (let y = 0; y < size; y += 22) {
    if (rand() > 0.72) continue;
    cCtx.beginPath();
    cCtx.moveTo(size * 0.31, y);
    cCtx.lineTo(size * 0.36, y + 6);
    cCtx.lineTo(size * 0.41, y);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(size * 0.31, y);
    hCtx.lineTo(size * 0.36, y + 6);
    hCtx.lineTo(size * 0.41, y);
    hCtx.stroke();

    cCtx.beginPath();
    cCtx.moveTo(size * 0.59, y + 11);
    cCtx.lineTo(size * 0.64, y + 17);
    cCtx.lineTo(size * 0.69, y + 11);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(size * 0.59, y + 11);
    hCtx.lineTo(size * 0.64, y + 17);
    hCtx.lineTo(size * 0.69, y + 11);
    hCtx.stroke();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), true, 1, 145, maxAniso),
    normal: createNormalMapFromHeightCanvas(heightCanvas, 2.35, 1, 145, maxAniso),
    roughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false, 1, 145, maxAniso),
  };
}

function createWoodTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = createSeededRandom(3009);
  cCtx.fillStyle = '#9a714a';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#888888';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#cccccc';
  rCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const plankH = size / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const tone = 0.8 + rand() * 0.28;
    const weather = 0.9 + rand() * 0.14;
    cCtx.fillStyle = `rgb(${Math.round(158 * tone)},${Math.round(118 * tone * weather)},${Math.round(80 * tone * weather)})`;
    cCtx.fillRect(0, y0, size, plankH - 3);

    const rvBase = Math.round(188 + rand() * 44);
    rCtx.fillStyle = `rgb(${rvBase},${rvBase},${rvBase})`;
    rCtx.fillRect(0, y0, size, plankH - 3);

    // Subtle dirt wear down center tire path
    const wearGrad = cCtx.createLinearGradient(0, y0, size, y0);
    wearGrad.addColorStop(0, 'rgba(65,48,30,0.2)');
    wearGrad.addColorStop(0.5, 'rgba(182,162,138,0.18)');
    wearGrad.addColorStop(1, 'rgba(65,48,30,0.2)');
    cCtx.fillStyle = wearGrad;
    cCtx.fillRect(0, y0, size, plankH - 3);

    // Wood grain streaks
    for (let g = 0; g < 42; g++) {
      const gy = y0 + rand() * (plankH - 5);
      const thickness = 1 + rand() * 2.2;
      cCtx.fillStyle = rand() > 0.45 ? 'rgba(84,54,32,0.2)' : 'rgba(208,172,128,0.14)';
      cCtx.fillRect(0, gy, size, thickness);
      hCtx.fillStyle = rand() > 0.5 ? 'rgba(104,104,104,0.38)' : 'rgba(154,154,154,0.3)';
      hCtx.fillRect(0, gy, size, thickness);
    }

    // Occasional wood knot
    if (rand() > 0.35) {
      const kx = 60 + rand() * (size - 120);
      const ky = y0 + 12 + rand() * (plankH - 24);
      cCtx.fillStyle = 'rgba(72,46,26,0.42)';
      cCtx.beginPath();
      cCtx.ellipse(kx, ky, 14 + rand() * 8, 5 + rand() * 3, 0, 0, Math.PI * 2);
      cCtx.fill();
      hCtx.fillStyle = 'rgba(70,70,70,0.5)';
      hCtx.beginPath();
      hCtx.ellipse(kx, ky, 14, 5, 0, 0, Math.PI * 2);
      hCtx.fill();
    }

    // Gap seam between planks
    cCtx.fillStyle = '#2d1e12';
    cCtx.fillRect(0, y0 + plankH - 4, size, 4);
    hCtx.fillStyle = '#181818';
    hCtx.fillRect(0, y0 + plankH - 4, size, 4);
    rCtx.fillStyle = '#f5f5f5';
    rCtx.fillRect(0, y0 + plankH - 4, size, 4);

    // Steel coach bolts on edges
    [34, size - 34].forEach((bx) => {
      cCtx.fillStyle = '#4c4742';
      cCtx.beginPath();
      cCtx.arc(bx, y0 + plankH * 0.5, 4.5, 0, Math.PI * 2);
      cCtx.fill();
      hCtx.fillStyle = '#e8e8e8';
      hCtx.beginPath();
      hCtx.arc(bx, y0 + plankH * 0.5, 4.5, 0, Math.PI * 2);
      hCtx.fill();
      rCtx.fillStyle = '#686868';
      rCtx.beginPath();
      rCtx.arc(bx, y0 + plankH * 0.5, 4.5, 0, Math.PI * 2);
      rCtx.fill();
    });
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), true, 1, 2, maxAniso),
    normal: createNormalMapFromHeightCanvas(heightCanvas, 2.8, 1, 2, maxAniso),
    roughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false, 1, 2, maxAniso),
  };
}

function createTerrainTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = createSeededRandom(5513);

  cCtx.fillStyle = '#3f4f32';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#ededed';
  rCtx.fillRect(0, 0, size, size);

  // Macro organic patches of forest moss, pine duff, and alpine grass
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 14 + rand() * 38;
    const pick = rand();
    if (pick < 0.38) cCtx.fillStyle = 'rgba(46, 66, 34, 0.25)';
    else if (pick < 0.72) cCtx.fillStyle = 'rgba(92, 74, 48, 0.26)';
    else cCtx.fillStyle = 'rgba(96, 108, 60, 0.2)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const hv = pick < 0.5 ? 148 : 112;
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.16)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Fine pine needles, clover, twigs & small loam clumps
  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 4.5;
    const pick = rand();
    if (pick < 0.44) cCtx.fillStyle = 'rgba(44, 64, 34, 0.42)';
    else if (pick < 0.76) cCtx.fillStyle = 'rgba(98, 80, 52, 0.34)';
    else cCtx.fillStyle = 'rgba(116, 128, 72, 0.28)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const hv = rand() > 0.5 ? 190 : 88;
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.28)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), true, 22, 22, maxAniso),
    normal: createNormalMapFromHeightCanvas(heightCanvas, 1.85, 22, 22, maxAniso),
    roughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false, 22, 22, maxAniso),
  };
}

function createBarkTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const rand = createSeededRandom(7703);

  cCtx.fillStyle = '#533d2e';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1.5 + rand() * 5;
    const h = 16 + rand() * 44;
    const dark = rand() > 0.42;
    cCtx.fillStyle = dark ? 'rgba(42,29,20,0.52)' : 'rgba(116,88,64,0.34)';
    cCtx.fillRect(x, y, w, h);
    hCtx.fillStyle = dark ? 'rgba(54,54,54,0.55)' : 'rgba(198,198,198,0.45)';
    hCtx.fillRect(x, y, w, h);
  }
  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), true, 1, 2, maxAniso),
    normal: createNormalMapFromHeightCanvas(heightCanvas, 2.8, 1, 2, maxAniso),
  };
}

function createRockTextures(maxAniso: number): {
  map: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const rand = createSeededRandom(8849);

  cCtx.fillStyle = '#7b7e7f';
  cCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, size, size);

  // Granite mineral patches + lichen flecks
  for (let i = 0; i < 1200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 8;
    const pick = rand();
    if (pick > 0.94) {
      cCtx.fillStyle = 'rgba(108,118,86,0.22)'; // subtle alpine moss/lichen
    } else {
      const v = pick > 0.5 ? 166 : 78;
      cCtx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.28)`;
    }
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();

    const hv = pick > 0.5 ? 196 : 64;
    hCtx.fillStyle = `rgba(${hv},${hv},${hv},0.34)`;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();

    const rv = pick > 0.6 ? 242 : 178;
    rCtx.fillStyle = `rgba(${rv},${rv},${rv},0.25)`;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }

  return {
    map: configureTexture(new THREE.CanvasTexture(colorCanvas), true, 1, 1, maxAniso),
    normal: createNormalMapFromHeightCanvas(heightCanvas, 2.9, 1, 1, maxAniso),
    roughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false, 1, 1, maxAniso),
  };
}

function createTireNormalTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const ctx = heightCanvas.getContext('2d')!;

  ctx.fillStyle = '#383838';
  ctx.fillRect(0, 0, size, size);

  // Knobby downhill MTB tread lugs
  ctx.fillStyle = '#ebebeb';
  for (let y = 0; y < size; y += 24) {
    // Center braking knobs
    ctx.fillRect(size * 0.42, y + 3, size * 0.16, 10);
    // Alternating transition & aggressive side shoulder knobs
    ctx.fillRect(size * 0.22, y + 12, size * 0.14, 9);
    ctx.fillRect(size * 0.64, y + 12, size * 0.14, 9);
    ctx.fillRect(size * 0.06, y + 4, size * 0.12, 12);
    ctx.fillRect(size * 0.82, y + 4, size * 0.12, 12);
  }

  return createNormalMapFromHeightCanvas(heightCanvas, 3.6, 10, 1, maxAniso);
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.18)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWarningSignTexture(kind: 'jump' | 'left' | 'right'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f2b729';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#181a18';
  ctx.lineWidth = 18;
  ctx.strokeRect(14, 14, 228, 228);

  ctx.strokeStyle = '#181a18';
  ctx.lineWidth = 22;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'jump') {
    // Upward ramp launch icon
    ctx.beginPath();
    ctx.moveTo(46, 174);
    ctx.lineTo(192, 114);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(148, 74);
    ctx.lineTo(202, 74);
    ctx.lineTo(202, 128);
    ctx.stroke();
  } else {
    const dir = kind === 'right' ? 1 : -1;
    // Double chevron arrow
    [-26, 36].forEach((offset) => {
      const cx = 128 + offset * dir;
      ctx.beginPath();
      ctx.moveTo(cx - 28 * dir, 72);
      ctx.lineTo(cx + 26 * dir, 128);
      ctx.lineTo(cx - 28 * dir, 184);
      ctx.stroke();
    });
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProceduralTextures(maxAniso: number): ProceduralTextureSet {
  const trail = createTrailTextures(maxAniso);
  const wood = createWoodTextures(maxAniso);
  const terrain = createTerrainTextures(maxAniso);
  const bark = createBarkTextures(maxAniso);
  const rock = createRockTextures(maxAniso);
  const tireNormalMap = createTireNormalTexture(maxAniso);
  const contactShadowMap = createContactShadowTexture();

  const computerCanvas = document.createElement('canvas');
  computerCanvas.width = 256;
  computerCanvas.height = 160;
  const computerCtx = computerCanvas.getContext('2d')!;
  const computerTexture = new THREE.CanvasTexture(computerCanvas);
  computerTexture.colorSpace = THREE.SRGBColorSpace;
  computerTexture.anisotropy = Math.min(4, maxAniso);

  drawBikeComputer(computerCtx, computerTexture, 0, 0, 0, 'KM/H');

  return {
    trailMap: trail.map,
    trailNormalMap: trail.normal,
    trailRoughnessMap: trail.roughness,
    woodMap: wood.map,
    woodNormalMap: wood.normal,
    woodRoughnessMap: wood.roughness,
    terrainMap: terrain.map,
    terrainNormalMap: terrain.normal,
    terrainRoughnessMap: terrain.roughness,
    barkMap: bark.map,
    barkNormalMap: bark.normal,
    rockMap: rock.map,
    rockNormalMap: rock.normal,
    rockRoughnessMap: rock.roughness,
    tireNormalMap,
    contactShadowMap,
    computerCanvas,
    computerCtx,
    computerTexture,
    dispose: () => {
      trail.map.dispose();
      trail.normal.dispose();
      trail.roughness.dispose();
      wood.map.dispose();
      wood.normal.dispose();
      wood.roughness.dispose();
      terrain.map.dispose();
      terrain.normal.dispose();
      terrain.roughness.dispose();
      bark.map.dispose();
      bark.normal.dispose();
      rock.map.dispose();
      rock.normal.dispose();
      rock.roughness.dispose();
      tireNormalMap.dispose();
      contactShadowMap.dispose();
      computerTexture.dispose();
    },
  };
}

export function drawBikeComputer(
  ctx: CanvasRenderingContext2D,
  tex: THREE.CanvasTexture,
  displaySpeed: number,
  distanceM: number,
  elapsedSec: number,
  unitLabel: string = 'KM/H',
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#0d1310';
  ctx.fillRect(0, 0, w, h);

  // Subtle frame line
  ctx.strokeStyle = 'rgba(232,107,44,0.52)';
  ctx.lineWidth = 3;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // Speed hero readout
  ctx.fillStyle = '#f4f2ec';
  ctx.font = 'bold 74px "Arial Narrow", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(Math.round(displaySpeed).toString(), w * 0.5, h * 0.43);

  ctx.fillStyle = '#e86b2c';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText(unitLabel, w * 0.5, h * 0.72);

  // Bottom bar: distance & elapsed
  ctx.fillStyle = 'rgba(244,242,236,0.78)';
  ctx.font = '600 18px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`${Math.round(distanceM)}m`, 18, h - 20);
  const mins = Math.floor(elapsedSec / 60);
  const secs = Math.floor(elapsedSec % 60);
  ctx.textAlign = 'right';
  ctx.fillText(`${mins}:${secs.toString().padStart(2, '0')}`, w - 18, h - 20);

  tex.needsUpdate = true;
}
