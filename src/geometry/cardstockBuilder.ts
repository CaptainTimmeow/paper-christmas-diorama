import * as THREE from 'three';
import {
  applyPaperMottling,
  extractAlphaMap,
  type PaperGrainSet,
} from '../textures/paperTextures';

export interface KissCutOptions {
  maxSize?: number;
  marginPx?: number;
  isIsolatedOnWhite?: boolean;
  minComponentRatio?: number;
  paperColor?: string;
  trimToVisible?: boolean;
  whiteCutoff?: number;
}

export interface ExtrudedCardstockOptions {
  width: number;
  height: number;
  thickness?: number;
  gridRes?: number;
  anchorBottom?: boolean;
  bumpScale?: number;
  repeatX?: number;
  repeatY?: number;
  edgeColor?: string;
  emissive?: THREE.ColorRepresentation;
  emissiveIntensity?: number;
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(new Error(`Failed to load image ${url}: ${String(err)}`));
    img.src = url;
  });
}

/**
 * Computes a fast 2-pass Euclidean distance transform (in pixels) from a binary mask
 * using chamfer/8-neighborhood propagation in O(W*H) time.
 */
function computeDistanceField(mask: Uint8Array, w: number, h: number): Float32Array {
  const INF = 1e6;
  const dist = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    dist[i] = mask[i] ? 0 : INF;
  }

  const SQRT2 = 1.41421356;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      let d = dist[idx];
      if (d === 0) continue;
      if (x > 0) d = Math.min(d, dist[idx - 1] + 1);
      if (y > 0) {
        d = Math.min(d, dist[idx - w] + 1);
        if (x > 0) d = Math.min(d, dist[idx - w - 1] + SQRT2);
        if (x < w - 1) d = Math.min(d, dist[idx - w + 1] + SQRT2);
      }
      dist[idx] = d;
    }
  }

  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const idx = y * w + x;
      let d = dist[idx];
      if (x < w - 1) d = Math.min(d, dist[idx + 1] + 1);
      if (y < h - 1) {
        d = Math.min(d, dist[idx + w] + 1);
        if (x > 0) d = Math.min(d, dist[idx + w - 1] + SQRT2);
        if (x < w - 1) d = Math.min(d, dist[idx + w + 1] + SQRT2);
      }
      dist[idx] = d;
    }
  }

  return dist;
}

/**
 * Converts a watercolor illustration (either isolated on #FFFFFF or a transparent canvas)
 * into a crisp die-cut cardstock sheet with:
 *   1. Automatic removal of detached outer AI sticker-outline rings & white moats
 *   2. Warm cream edge de-fringing so zero #FFFFFF halo remains around sepia ink
 *   3. Subtle antique cream kiss-cut cardstock rim (#efe7d6)
 *   4. Tight crop to exact visible pixels (alpha >= 112) so bottom row = lowest visible pixel.
 */
export function prepareKissCutCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  options: KissCutOptions = {},
): HTMLCanvasElement {
  const {
    maxSize = 720,
    marginPx = 6,
    isIsolatedOnWhite = true,
    minComponentRatio = 0.02,
    paperColor = '#efe7d6',
    trimToVisible = true,
    whiteCutoff = 218,
  } = options;

  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxSize / Math.max(1, Math.max(srcW, srcH)));
  const scaledW = Math.max(8, Math.round(srcW * scale));
  const scaledH = Math.max(8, Math.round(srcH * scale));

  const pad = Math.ceil(marginPx + 14);
  const w = scaledW + pad * 2;
  const h = scaledH + pad * 2;

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const wCtx = work.getContext('2d')!;

  if (isIsolatedOnWhite) {
    wCtx.fillStyle = '#ffffff';
    wCtx.fillRect(0, 0, w, h);
  } else {
    wCtx.clearRect(0, 0, w, h);
  }
  wCtx.drawImage(source, pad, pad, scaledW, scaledH);

  const imgData = wCtx.getImageData(0, 0, w, h);
  const px = imgData.data;
  const total = w * h;
  const fgMask = new Uint8Array(total);

  const paperCol = new THREE.Color(paperColor);
  const pr = Math.round(paperCol.r * 255);
  const pg = Math.round(paperCol.g * 255);
  const pb = Math.round(paperCol.b * 255);

  if (isIsolatedOnWhite) {
    const isNearWhite = (i4: number) => {
      const r = px[i4];
      const g = px[i4 + 1];
      const b = px[i4 + 2];
      const a = px[i4 + 3];
      if (a < 36) return true;
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      return minC > whiteCutoff && maxC - minC < 30;
    };

    // Pass 1: 8-connected components on non-white ink/paint pixels to detect and strip
    // any detached outer thin sticker-border rings (like bear-press & christmas-tree)
    // BEFORE running exterior flood-fill, so white sticker moats flood away cleanly.
    const inkMask = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      inkMask[i] = isNearWhite(i * 4) ? 0 : 1;
    }

    const inkLabels = new Int32Array(total);
    const inkAreas: number[] = [0];
    const compMinX: number[] = [0];
    const compMaxX: number[] = [0];
    const compMinY: number[] = [0];
    const compMaxY: number[] = [0];
    let numInkLabels = 0;
    const bfsQ = new Int32Array(total);

    for (let i = 0; i < total; i++) {
      if (!inkMask[i] || inkLabels[i] !== 0) continue;
      numInkLabels++;
      let area = 0;
      let qH = 0;
      let qT = 0;
      let minX = w;
      let maxX = 0;
      let minY = h;
      let maxY = 0;

      inkLabels[i] = numInkLabels;
      bfsQ[qT++] = i;

      while (qH < qT) {
        const idx = bfsQ[qH++];
        area++;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;

        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = ny * w + nx;
            if (inkMask[nIdx] && inkLabels[nIdx] === 0) {
              inkLabels[nIdx] = numInkLabels;
              bfsQ[qT++] = nIdx;
            }
          }
        }
      }

      inkAreas[numInkLabels] = area;
      compMinX[numInkLabels] = minX;
      compMaxX[numInkLabels] = maxX;
      compMinY[numInkLabels] = minY;
      compMaxY[numInkLabels] = maxY;
    }

    let mainLabel = 0;
    let maxInkArea = 0;
    for (let l = 1; l <= numInkLabels; l++) {
      if (inkAreas[l] > maxInkArea) {
        maxInkArea = inkAreas[l];
        mainLabel = l;
      }
    }

    if (mainLabel > 0) {
      const mainW = Math.max(1, compMaxX[mainLabel] - compMinX[mainLabel] + 1);
      const mainH = Math.max(1, compMaxY[mainLabel] - compMinY[mainLabel] + 1);
      const stripLabel = new Uint8Array(numInkLabels + 1);

      for (let l = 1; l <= numInkLabels; l++) {
        if (l === mainLabel) continue;
        const bw = compMaxX[l] - compMinX[l] + 1;
        const bh = compMaxY[l] - compMinY[l] + 1;
        const bboxFill = inkAreas[l] / Math.max(1, bw * bh);
        const enclosesOrSpans = bw > mainW * 0.62 || bh > mainH * 0.62;
        const isHollowStickerRing = enclosesOrSpans && bboxFill < 0.095;
        const isTinyDust = inkAreas[l] < Math.max(32, maxInkArea * 0.0025);
        if (isHollowStickerRing || isTinyDust) {
          stripLabel[l] = 1;
        }
      }

      for (let i = 0; i < total; i++) {
        const l = inkLabels[i];
        if (l > 0 && stripLabel[l]) {
          const i4 = i * 4;
          px[i4] = 255;
          px[i4 + 1] = 255;
          px[i4 + 2] = 255;
          px[i4 + 3] = 255;
        }
      }
    }

    // Pass 2: 4-corner BFS flood fill over near-white exterior background so white fur/paper
    // enclosed inside sepia ink lines stays intact while exterior + former sticker moats flood out.
    const exterior = new Uint8Array(total);
    let qHead = 0;
    let qTail = 0;

    const tryPush = (idx: number) => {
      if (!exterior[idx] && isNearWhite(idx * 4)) {
        exterior[idx] = 1;
        bfsQ[qTail++] = idx;
      }
    };

    tryPush(0);
    tryPush(w - 1);
    tryPush((h - 1) * w);
    tryPush(h * w - 1);

    while (qHead < qTail) {
      const idx = bfsQ[qHead++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) tryPush(idx - 1);
      if (x < w - 1) tryPush(idx + 1);
      if (y > 0) tryPush(idx - w);
      if (y < h - 1) tryPush(idx + w);
    }

    for (let i = 0; i < total; i++) {
      fgMask[i] = exterior[i] ? 0 : 1;
    }

    // Pass 3: Clean up any tiny disconnected foreground crumbs
    const labels = new Int32Array(total);
    const areas: number[] = [0];
    let currentLabel = 0;

    for (let i = 0; i < total; i++) {
      if (!fgMask[i] || labels[i] !== 0) continue;
      currentLabel++;
      let area = 0;
      let cHead = 0;
      let cTail = 0;
      labels[i] = currentLabel;
      bfsQ[cTail++] = i;

      while (cHead < cTail) {
        const idx = bfsQ[cHead++];
        area++;
        const x = idx % w;
        const y = (idx - x) / w;
        if (x > 0 && fgMask[idx - 1] && labels[idx - 1] === 0) {
          labels[idx - 1] = currentLabel;
          bfsQ[cTail++] = idx - 1;
        }
        if (x < w - 1 && fgMask[idx + 1] && labels[idx + 1] === 0) {
          labels[idx + 1] = currentLabel;
          bfsQ[cTail++] = idx + 1;
        }
        if (y > 0 && fgMask[idx - w] && labels[idx - w] === 0) {
          labels[idx - w] = currentLabel;
          bfsQ[cTail++] = idx - w;
        }
        if (y < h - 1 && fgMask[idx + w] && labels[idx + w] === 0) {
          labels[idx + w] = currentLabel;
          bfsQ[cTail++] = idx + w;
        }
      }
      areas[currentLabel] = area;
    }

    let maxArea = 0;
    for (let l = 1; l <= currentLabel; l++) {
      if (areas[l] > maxArea) maxArea = areas[l];
    }

    const areaCutoff = Math.max(40, maxArea * minComponentRatio);
    for (let i = 0; i < total; i++) {
      if (fgMask[i] && areas[labels[i]] < areaCutoff) {
        fgMask[i] = 0;
      }
    }

    // Pass 4: Edge de-fringing — any pale near-white anti-aliased boundary pixel within 2px of
    // exterior is warm-tinted to match the cream paper stock so zero #FFFFFF fringe survives.
    const extDist = computeDistanceField(exterior, w, h);
    for (let i = 0; i < total; i++) {
      if (!fgMask[i] || extDist[i] > 2.4) continue;
      const i4 = i * 4;
      const r = px[i4];
      const g = px[i4 + 1];
      const b = px[i4 + 2];
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      if (minC > 185 && maxC - minC < 36) {
        const whiteness = Math.min(1, (minC - 185) / 55);
        px[i4] = Math.round(r * (1 - whiteness) + pr * whiteness);
        px[i4 + 1] = Math.round(g * (1 - whiteness) + pg * whiteness);
        px[i4 + 2] = Math.round(b * (1 - whiteness) + pb * whiteness);
      }
    }
  } else {
    for (let i = 0; i < total; i++) {
      fgMask[i] = px[i * 4 + 3] > 42 ? 1 : 0;
    }
  }

  // Distance field for smooth rounded kiss-cut cardstock margin
  const dist = computeDistanceField(fgMask, w, h);

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d')!;
  const outImg = oCtx.createImageData(w, h);
  const oData = outImg.data;

  for (let i = 0; i < total; i++) {
    const d = dist[i];
    const i4 = i * 4;
    if (d > marginPx + 1.0) {
      oData[i4] = pr;
      oData[i4 + 1] = pg;
      oData[i4 + 2] = pb;
      oData[i4 + 3] = 0;
      continue;
    }

    const edgeAlpha = Math.max(0, Math.min(1, (marginPx + 0.8 - d) / 1.3));
    if (fgMask[i]) {
      const srcA = isIsolatedOnWhite ? 1 : px[i4 + 3] / 255;
      oData[i4] = Math.round(px[i4] * srcA + pr * (1 - srcA));
      oData[i4 + 1] = Math.round(px[i4 + 1] * srcA + pg * (1 - srcA));
      oData[i4 + 2] = Math.round(px[i4 + 2] * srcA + pb * (1 - srcA));
      oData[i4 + 3] = Math.round(edgeAlpha * 255);
    } else {
      // Warm deckle bevel shade along outer cut cardstock rim (never bright white)
      const rimShade = d > marginPx - 1.5 ? 0.92 : 0.985;
      oData[i4] = Math.round(pr * rimShade);
      oData[i4 + 1] = Math.round(pg * rimShade);
      oData[i4 + 2] = Math.round(pb * rimShade);
      oData[i4 + 3] = Math.round(edgeAlpha * 255);
    }
  }

  oCtx.putImageData(outImg, 0, 0);
  applyPaperMottling(oCtx, w, h, 31415, 0.045);

  if (!trimToVisible) {
    return out;
  }

  // Tightly crop to exact visible pixels (alpha >= 112) so there is ZERO transparent
  // canvas padding below or around the cutout: row (trimmed.height - 1) IS the lowest visible pixel!
  const finalData = oCtx.getImageData(0, 0, w, h).data;
  let visMinX = w;
  let visMaxX = -1;
  let visMinY = h;
  let visMaxY = -1;

  for (let y = 0; y < h; y++) {
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      if (finalData[(rowOff + x) * 4 + 3] >= 112) {
        if (x < visMinX) visMinX = x;
        if (x > visMaxX) visMaxX = x;
        if (y < visMinY) visMinY = y;
        if (y > visMaxY) visMaxY = y;
      }
    }
  }

  if (visMaxX < visMinX || visMaxY < visMinY) {
    return out;
  }

  const trimW = Math.max(4, visMaxX - visMinX + 1);
  const trimH = Math.max(4, visMaxY - visMinY + 1);
  const trimmed = document.createElement('canvas');
  trimmed.width = trimW;
  trimmed.height = trimH;
  const tCtx = trimmed.getContext('2d')!;
  tCtx.drawImage(out, visMinX, visMinY, trimW, trimH, 0, 0, trimW, trimH);
  return trimmed;
}

/**
 * Moore-Neighbor contour tracer on a padded binary grid.
 */
function traceMooreContour(grid: Uint8Array, gw: number, gh: number): Array<[number, number]> {
  let startX = -1;
  let startY = -1;
  outer: for (let y = 1; y < gh - 1; y++) {
    for (let x = 1; x < gw - 1; x++) {
      if (grid[y * gw + x] === 1) {
        startX = x;
        startY = y;
        break outer;
      }
    }
  }
  if (startX < 0) return [];

  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const points: Array<[number, number]> = [[startX, startY]];
  let cx = startX;
  let cy = startY;
  let backDir = 0;

  const maxSteps = gw * gh * 4;
  for (let step = 0; step < maxSteps; step++) {
    let found = false;
    for (let i = 1; i <= 8; i++) {
      const dir = (backDir + i) % 8;
      const nx = cx + dx[dir];
      const ny = cy + dy[dir];
      if (nx >= 0 && nx < gw && ny >= 0 && ny < gh && grid[ny * gw + nx] === 1) {
        if (nx === startX && ny === startY && points.length > 4) {
          return points;
        }
        points.push([nx, ny]);
        cx = nx;
        cy = ny;
        backDir = (dir + 4) % 8;
        found = true;
        break;
      }
    }
    if (!found) break;
  }

  return points;
}

function rdpSimplify(
  pts: Array<[number, number]>,
  epsilon: number,
): Array<[number, number]> {
  if (pts.length <= 4) return pts;
  const first = pts[0];
  const last = pts[pts.length - 1];
  let maxDist = 0;
  let maxIdx = 0;

  const vx = last[0] - first[0];
  const vy = last[1] - first[1];
  const lenSq = vx * vx + vy * vy;

  for (let i = 1; i < pts.length - 1; i++) {
    const px = pts[i][0] - first[0];
    const py = pts[i][1] - first[1];
    let dist: number;
    if (lenSq < 1e-6) {
      dist = Math.hypot(px, py);
    } else {
      const t = Math.max(0, Math.min(1, (px * vx + py * vy) / lenSq));
      dist = Math.hypot(px - t * vx, py - t * vy);
    }
    if (dist > maxDist) {
      maxDist = dist;
      maxIdx = i;
    }
  }

  if (maxDist > epsilon) {
    const left = rdpSimplify(pts.slice(0, maxIdx + 1), epsilon);
    const right = rdpSimplify(pts.slice(maxIdx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [first, last];
}

function chaikinClosed(pts: Array<[number, number]>): Array<[number, number]> {
  const n = pts.length;
  if (n < 3) return pts;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < n; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % n];
    out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
    out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  return out;
}

/**
 * Extracts a 3D extruded cardstock mesh from a tightly cropped kiss-cut RGBA canvas.
 * When `anchorBottom: true`, normalizes the final geometry bounding box after UV projection
 * so the lowest visible vertex sits at exact local `y === 0.000`.
 */
export function buildExtrudedCardstockMesh(
  cutoutCanvas: HTMLCanvasElement,
  grainSet: PaperGrainSet,
  options: ExtrudedCardstockOptions,
): THREE.Object3D {
  const {
    width,
    height,
    thickness = 0.042,
    gridRes = 96,
    anchorBottom = false,
    bumpScale = 0.042,
    repeatX = 1.6,
    repeatY = 1.6,
    edgeColor = '#eae1d0',
    emissive,
    emissiveIntensity = 0,
  } = options;

  const colorTex = new THREE.CanvasTexture(cutoutCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = 4;
  colorTex.needsUpdate = true;

  const { bumpMap, roughnessMap } = grainSet.getTiledGrain(repeatX, repeatY);

  const frontMatParams: THREE.MeshStandardMaterialParameters = {
    map: colorTex,
    roughness: 0.96,
    metalness: 0.0,
    bumpMap,
    bumpScale,
    roughnessMap,
    side: THREE.DoubleSide,
  };
  if (emissive !== undefined) {
    frontMatParams.emissive = new THREE.Color(emissive);
    frontMatParams.emissiveIntensity = emissiveIntensity;
  }

  const frontMat = new THREE.MeshStandardMaterial(frontMatParams);
  const edgeMat = new THREE.MeshStandardMaterial({
    color: edgeColor,
    roughness: 0.98,
    metalness: 0.0,
    bumpMap,
    bumpScale: 0.028,
  });

  try {
    const gw = gridRes + 2;
    const gh = gridRes + 2;
    const small = document.createElement('canvas');
    small.width = gridRes;
    small.height = gridRes;
    const sCtx = small.getContext('2d')!;
    sCtx.drawImage(cutoutCanvas, 0, 0, gridRes, gridRes);
    const sData = sCtx.getImageData(0, 0, gridRes, gridRes).data;

    const grid = new Uint8Array(gw * gh);
    let componentCount = 0;
    const visited = new Uint8Array(gw * gh);
    const cQueue = new Int32Array(gw * gh);

    for (let y = 0; y < gridRes; y++) {
      for (let x = 0; x < gridRes; x++) {
        if (sData[(y * gridRes + x) * 4 + 3] >= 112) {
          grid[(y + 1) * gw + (x + 1)] = 1;
        }
      }
    }

    // Morphological 1-cell dilation
    const dilated = new Uint8Array(gw * gh);
    for (let y = 1; y < gh - 1; y++) {
      for (let x = 1; x < gw - 1; x++) {
        const idx = y * gw + x;
        if (
          grid[idx] ||
          grid[idx - 1] ||
          grid[idx + 1] ||
          grid[idx - gw] ||
          grid[idx + gw]
        ) {
          dilated[idx] = 1;
        }
      }
    }

    // Count connected components on dilated grid: if > 1 separate islands exist (e.g. a detached
    // stack of sheets beside a press), Moore contour only traces 1 island, so use the 2-layer
    // alpha-tested cardstock sandwich so zero sub-props ever get clipped!
    for (let i = 0; i < gw * gh; i++) {
      if (!dilated[i] || visited[i]) continue;
      componentCount++;
      let qH = 0;
      let qT = 0;
      visited[i] = 1;
      cQueue[qT++] = i;
      while (qH < qT) {
        const cur = cQueue[qH++];
        const cx = cur % gw;
        const cy = (cur - cx) / gw;
        const nbrs = [
          cx > 0 ? cur - 1 : -1,
          cx < gw - 1 ? cur + 1 : -1,
          cy > 0 ? cur - gw : -1,
          cy < gh - 1 ? cur + gw : -1,
        ];
        for (const n of nbrs) {
          if (n >= 0 && dilated[n] && !visited[n]) {
            visited[n] = 1;
            cQueue[qT++] = n;
          }
        }
      }
    }

    // Also detect interior transparent holes (e.g. open canopy window of market stall):
    // flood-fill 0-cells on `dilated` from corner (0,0); any unreached 0-cell is an interior window!
    const extZero = new Uint8Array(gw * gh);
    let ezH = 0;
    let ezT = 0;
    extZero[0] = 1;
    cQueue[ezT++] = 0;
    while (ezH < ezT) {
      const cur = cQueue[ezH++];
      const cx = cur % gw;
      const cy = (cur - cx) / gw;
      const nbrs = [
        cx > 0 ? cur - 1 : -1,
        cx < gw - 1 ? cur + 1 : -1,
        cy > 0 ? cur - gw : -1,
        cy < gh - 1 ? cur + gw : -1,
      ];
      for (const n of nbrs) {
        if (n >= 0 && !dilated[n] && !extZero[n]) {
          extZero[n] = 1;
          cQueue[ezT++] = n;
        }
      }
    }
    let hasInteriorHole = false;
    for (let i = 0; i < gw * gh; i++) {
      if (!dilated[i] && !extZero[i]) {
        hasInteriorHole = true;
        break;
      }
    }

    if (componentCount === 1 && !hasInteriorHole) {
      const rawContour = traceMooreContour(dilated, gw, gh);
      if (rawContour.length >= 8) {
        const simplified = rdpSimplify([...rawContour, rawContour[0]], 0.85);
        simplified.pop();
        const smoothed = chaikinClosed(simplified);

        if (smoothed.length >= 6) {
          const vecs = smoothed.map(([gx, gy]) => {
            const u = (gx - 1) / gridRes;
            const v = 1 - (gy - 1) / gridRes;
            const wx = (u - 0.5) * width;
            const wy = anchorBottom ? v * height : (v - 0.5) * height;
            return new THREE.Vector2(wx, wy);
          });

          if (THREE.ShapeUtils.isClockWise(vecs)) {
            vecs.reverse();
          }

          const shape = new THREE.Shape(vecs);
          const geo = new THREE.ExtrudeGeometry(shape, {
            depth: thickness,
            bevelEnabled: true,
            bevelThickness: 0.0035,
            bevelSize: 0.0025,
            bevelSegments: 1,
            curveSegments: 1,
          });
          geo.translate(0, 0, -thickness * 0.5);

          // Project UVs BEFORE shifting minY so texture pixels never slide relative to the contour
          const pos = geo.attributes.position;
          const uv = geo.attributes.uv;
          for (let i = 0; i < pos.count; i++) {
            const px = pos.getX(i);
            const py = pos.getY(i);
            const u = Math.max(0, Math.min(1, px / width + 0.5));
            const v = Math.max(
              0,
              Math.min(1, anchorBottom ? py / height : py / height + 0.5),
            );
            uv.setXY(i, u, v);
          }
          uv.needsUpdate = true;

          if (anchorBottom) {
            geo.computeBoundingBox();
            if (geo.boundingBox) {
              geo.translate(0, -geo.boundingBox.min.y, 0);
              geo.computeBoundingBox();
            }
          }

          const mesh = new THREE.Mesh(geo, [frontMat, edgeMat]);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.userData.cardstockWidth = width;
          mesh.userData.cardstockHeight = height;
          mesh.userData.anchorBottom = anchorBottom;
          return mesh;
        }
      }
    }
  } catch (err) {
    console.warn('ExtrudeGeometry fallback triggered for cardstock cutout:', err);
  }

  // Fallback (or multi-island cutout): 3-layer alpha-tested cardstock sandwich
  const alphaMap = extractAlphaMap(cutoutCanvas);
  const group = new THREE.Group();
  const planeGeo = new THREE.PlaneGeometry(width, height);
  if (anchorBottom) {
    planeGeo.translate(0, height * 0.5, 0);
  }

  const fallbackFrontMat = new THREE.MeshStandardMaterial({
    ...frontMatParams,
    alphaMap,
    alphaTest: 0.44,
    transparent: false,
  });
  const frontPlane = new THREE.Mesh(planeGeo, fallbackFrontMat);
  frontPlane.position.z = thickness * 0.32;
  frontPlane.castShadow = true;
  frontPlane.receiveShadow = true;
  group.add(frontPlane);

  const coreMat = new THREE.MeshStandardMaterial({
    color: edgeColor,
    alphaMap,
    alphaTest: 0.44,
    roughness: 0.98,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const midPlane = new THREE.Mesh(planeGeo, coreMat);
  midPlane.position.z = 0;
  group.add(midPlane);

  const backPlane = new THREE.Mesh(planeGeo, coreMat);
  backPlane.position.z = -thickness * 0.32;
  backPlane.castShadow = true;
  backPlane.receiveShadow = true;
  group.add(backPlane);

  group.userData.cardstockWidth = width;
  group.userData.cardstockHeight = height;
  group.userData.anchorBottom = anchorBottom;
  return group;
}
