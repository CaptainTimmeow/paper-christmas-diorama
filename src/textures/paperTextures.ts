import * as THREE from 'three';

export interface PaperGrainSet {
  bumpCanvas: HTMLCanvasElement;
  roughnessCanvas: HTMLCanvasElement;
  getTiledGrain: (repeatX: number, repeatY: number) => {
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  };
}

export interface CutoutMaterialOptions {
  repeatX?: number;
  repeatY?: number;
  bumpScale?: number;
  roughness?: number;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
  alphaTest?: number;
  opaque?: boolean;
}

function createSeededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates seamless 512x512 paper-fiber bump and matte-roughness maps.
 * Each caller receives cloned CanvasTextures via getTiledGrain so per-mesh
 * UV repeats stay independent without mutating shared texture state.
 */
export function createPaperGrainSet(): PaperGrainSet {
  const size = 512;
  const rand = createSeededRandom(20261225);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bumpCtx = bumpCanvas.getContext('2d')!;

  const roughnessCanvas = document.createElement('canvas');
  roughnessCanvas.width = size;
  roughnessCanvas.height = size;
  const roughCtx = roughnessCanvas.getContext('2d')!;

  // Base organic paper pulp grain (seamless pixel noise)
  const bumpImg = bumpCtx.createImageData(size, size);
  const roughImg = roughCtx.createImageData(size, size);
  const bData = bumpImg.data;
  const rData = roughImg.data;

  for (let i = 0; i < size * size; i++) {
    const fine = (rand() - 0.5) * 34;
    const coarse = (rand() - 0.5) * 18;
    const bumpVal = Math.max(85, Math.min(185, Math.round(132 + fine + coarse)));
    // Keep roughness very high (232..252 -> ~0.91..0.99) for dead-matte cotton cardstock
    const roughVal = Math.max(230, Math.min(254, Math.round(242 + fine * 0.35)));

    const idx = i * 4;
    bData[idx] = bumpVal;
    bData[idx + 1] = bumpVal;
    bData[idx + 2] = bumpVal;
    bData[idx + 3] = 255;

    rData[idx] = roughVal;
    rData[idx + 1] = roughVal;
    rData[idx + 2] = roughVal;
    rData[idx + 3] = 255;
  }

  bumpCtx.putImageData(bumpImg, 0, 0);
  roughCtx.putImageData(roughImg, 0, 0);

  // Add subtle seamless cotton cellulose micro-fibers wrapped across edges
  const drawWrappedFibers = (
    ctx: CanvasRenderingContext2D,
    count: number,
    minVal: number,
    maxVal: number,
    alpha: number,
  ) => {
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 5 + rand() * 16;
      const angle = rand() * Math.PI * 2;
      const curve = (rand() - 0.5) * 5;
      const shade = Math.round(minVal + rand() * (maxVal - minVal));
      ctx.strokeStyle = `rgba(${shade}, ${shade}, ${shade}, ${alpha})`;
      ctx.lineWidth = 0.6 + rand() * 0.8;

      const dx = Math.cos(angle) * len;
      const dy = Math.sin(angle) * len;
      const cx = x + dx * 0.5 - Math.sin(angle) * curve;
      const cy = y + dy * 0.5 + Math.cos(angle) * curve;

      // Tile across 3x3 wrap offsets so borders stay seamless
      for (let ox = -size; ox <= size; ox += size) {
        for (let oy = -size; oy <= size; oy += size) {
          if (
            x + ox < -24 ||
            x + ox > size + 24 ||
            y + oy < -24 ||
            y + oy > size + 24
          ) {
            continue;
          }
          ctx.beginPath();
          ctx.moveTo(x + ox, y + oy);
          ctx.quadraticCurveTo(cx + ox, cy + oy, x + dx + ox, y + dy + oy);
          ctx.stroke();
        }
      }
    }
  };

  drawWrappedFibers(bumpCtx, 1150, 96, 176, 0.28);
  drawWrappedFibers(roughCtx, 700, 228, 252, 0.22);

  // Subtle soft cotton fiber mottling clusters
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 10 + rand() * 24;
    const shade = rand() > 0.5 ? 148 : 114;
    for (let ox = -size; ox <= size; ox += size) {
      for (let oy = -size; oy <= size; oy += size) {
        if (x + ox < -r || x + ox > size + r || y + oy < -r || y + oy > size + r) {
          continue;
        }
        const grad = bumpCtx.createRadialGradient(
          x + ox,
          y + oy,
          0,
          x + ox,
          y + oy,
          r,
        );
        grad.addColorStop(0, `rgba(${shade}, ${shade}, ${shade}, 0.08)`);
        grad.addColorStop(1, `rgba(${shade}, ${shade}, ${shade}, 0)`);
        bumpCtx.fillStyle = grad;
        bumpCtx.beginPath();
        bumpCtx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        bumpCtx.fill();
      }
    }
  }

  const cache = new Map<
    string,
    { bumpMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture }
  >();

  const makeTiledTexture = (
    sourceCanvas: HTMLCanvasElement,
    repeatX: number,
    repeatY: number,
  ): THREE.CanvasTexture => {
    const tex = new THREE.CanvasTexture(sourceCanvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    bumpCanvas,
    roughnessCanvas,
    getTiledGrain(repeatX: number, repeatY: number) {
      const key = `${repeatX.toFixed(2)}:${repeatY.toFixed(2)}`;
      const existing = cache.get(key);
      if (existing) {
        return existing;
      }
      const pair = {
        bumpMap: makeTiledTexture(bumpCanvas, repeatX, repeatY),
        roughnessMap: makeTiledTexture(roughnessCanvas, repeatX, repeatY),
      };
      cache.set(key, pair);
      return pair;
    },
  };
}

/**
 * Extracts a crisp grayscale alphaMap CanvasTexture from an RGBA artwork canvas.
 * Using an explicit alphaMap alongside alphaTest guarantees clean cutout shadows
 * and artifact-free depth sorting across both WebGPURenderer and WebGLRenderer.
 */
export function extractAlphaMap(source: HTMLCanvasElement): THREE.CanvasTexture {
  const { width, height } = source;
  const srcCtx = source.getContext('2d')!;
  const srcImg = srcCtx.getImageData(0, 0, width, height);

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = width;
  alphaCanvas.height = height;
  const alphaCtx = alphaCanvas.getContext('2d')!;
  const alphaImg = alphaCtx.createImageData(width, height);

  const s = srcImg.data;
  const d = alphaImg.data;
  for (let i = 0; i < s.length; i += 4) {
    const a = s[i + 3];
    d[i] = a;
    d[i + 1] = a;
    d[i + 2] = a;
    d[i + 3] = 255;
  }
  alphaCtx.putImageData(alphaImg, 0, 0);

  const tex = new THREE.CanvasTexture(alphaCanvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Paints subtle cardstock pigment mottling and micro-flecks over the current path
 * or full canvas so flat paper fills feel tactile like dyed craft cardstock.
 */
export function applyPaperMottling(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
  strength = 0.06,
): void {
  const rand = createSeededRandom(seed);
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';

  for (let i = 0; i < 65; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 18 + rand() * (Math.min(width, height) * 0.14);
    const isLight = rand() > 0.48;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    const rgb = isLight ? '255, 250, 240' : '16, 20, 34';
    grad.addColorStop(0, `rgba(${rgb}, ${strength})`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tiny paper pulp flecks
  const fleckCount = Math.min(400, Math.round((width * height) / 2200));
  for (let i = 0; i < fleckCount; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const w = 1 + rand() * 2.2;
    ctx.fillStyle =
      rand() > 0.5
        ? `rgba(255, 252, 244, ${strength * 1.15})`
        : `rgba(28, 22, 20, ${strength * 0.9})`;
    ctx.fillRect(x, y, w, 1);
  }

  ctx.restore();
}

/**
 * Strokes a crisp cream cut-paper edge highlight along a shape path so
 * flat planes read like thick 2mm die-cut cardstock catching the key light.
 */
export function drawCutPaperEdgeHighlight(
  ctx: CanvasRenderingContext2D,
  tracePath: () => void,
  lineWidth = 3.2,
  color = 'rgba(250, 247, 239, 0.85)',
): void {
  ctx.save();
  ctx.beginPath();
  tracePath();
  ctx.clip();

  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth * 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.translate(1.5, 1.8);
  ctx.beginPath();
  tracePath();
  ctx.stroke();
  ctx.restore();
}

export function createCutoutMaterial(
  canvas: HTMLCanvasElement,
  grainSet: PaperGrainSet,
  options: CutoutMaterialOptions = {},
): THREE.MeshStandardMaterial {
  const {
    repeatX = 2.0,
    repeatY = 2.0,
    bumpScale = 0.036,
    roughness = 0.95,
    emissive,
    emissiveIntensity = 0,
    alphaTest = 0.45,
    opaque = false,
  } = options;

  const colorTex = new THREE.CanvasTexture(canvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;
  colorTex.needsUpdate = true;

  const { bumpMap, roughnessMap } = grainSet.getTiledGrain(repeatX, repeatY);

  const params: THREE.MeshStandardMaterialParameters = {
    map: colorTex,
    side: THREE.DoubleSide,
    roughness,
    metalness: 0.0,
    bumpMap,
    bumpScale,
    roughnessMap,
    transparent: false,
  };

  if (!opaque) {
    params.alphaMap = extractAlphaMap(canvas);
    params.alphaTest = alphaTest;
  }

  if (emissive !== undefined) {
    params.emissive = new THREE.Color(emissive);
    params.emissiveIntensity = emissiveIntensity;
  }

  return new THREE.MeshStandardMaterial(params);
}
