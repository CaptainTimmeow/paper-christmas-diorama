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
  // Forward pass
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

  // Backward pass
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
 * into a crisp die-cut cardstock sheet with a tactile warm cream kiss-cut paper margin.
 */
export function prepareKissCutCanvas(
  source: HTMLImageElement | HTMLCanvasElement,
  options: KissCutOptions = {},
): HTMLCanvasElement {
  const {
    maxSize = 720,
    marginPx = 13,
    isIsolatedOnWhite = true,
    minComponentRatio = 0.06,
    paperColor = '#f4efe2',
  } = options;

  const srcW = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const srcH = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  const scale = Math.min(1, maxSize / Math.max(srcW, srcH));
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

  if (isIsolatedOnWhite) {
    // 4-corner BFS flood fill over near-white exterior background so white fur/paper
    // enclosed inside sepia ink lines stays intact.
    const isNearWhite = (i4: number) => {
      const r = px[i4];
      const g = px[i4 + 1];
      const b = px[i4 + 2];
      const a = px[i4 + 3];
      if (a < 32) return true;
      const minC = Math.min(r, g, b);
      const maxC = Math.max(r, g, b);
      return minC > 224 && maxC - minC < 26;
    };

    const exterior = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const tryPush = (idx: number) => {
      if (!exterior[idx] && isNearWhite(idx * 4)) {
        exterior[idx] = 1;
        queue[qTail++] = idx;
      }
    };

    tryPush(0);
    tryPush(w - 1);
    tryPush((h - 1) * w);
    tryPush(h * w - 1);

    while (qHead < qTail) {
      const idx = queue[qHead++];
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

    // Remove stray specks & detached thin sticker-outline rings
    const labels = new Int32Array(total);
    const areas: number[] = [0];
    let currentLabel = 0;
    const compQueue = new Int32Array(total);

    for (let i = 0; i < total; i++) {
      if (!fgMask[i] || labels[i] !== 0) continue;
      currentLabel++;
      let area = 0;
      let cHead = 0;
      let cTail = 0;
      labels[i] = currentLabel;
      compQueue[cTail++] = i;

      while (cHead < cTail) {
        const idx = compQueue[cHead++];
        area++;
        const x = idx % w;
        const y = (idx - x) / w;
        const neighbors = [
          x > 0 ? idx - 1 : -1,
          x < w - 1 ? idx + 1 : -1,
          y > 0 ? idx - w : -1,
          y < h - 1 ? idx + w : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && fgMask[n] && labels[n] === 0) {
            labels[n] = currentLabel;
            compQueue[cTail++] = n;
          }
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
  } else {
    for (let i = 0; i < total; i++) {
      fgMask[i] = px[i * 4 + 3] > 42 ? 1 : 0;
    }
  }

  // Distance field for smooth rounded kiss-cut cardstock margin
  const dist = computeDistanceField(fgMask, w, h);

  // Parse paper base RGB
  const paperCol = new THREE.Color(paperColor);
  const pr = Math.round(paperCol.r * 255);
  const pg = Math.round(paperCol.g * 255);
  const pb = Math.round(paperCol.b * 255);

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
      // Keep RGB warm cream so ExtrudeGeometry UVs near contour edges never sample black
      oData[i4] = pr;
      oData[i4 + 1] = pg;
      oData[i4 + 2] = pb;
      oData[i4 + 3] = 0;
      continue;
    }

    const edgeAlpha = Math.max(0, Math.min(1, (marginPx + 0.8 - d) / 1.4));
    if (fgMask[i]) {
      const srcA = isIsolatedOnWhite ? 1 : px[i4 + 3] / 255;
      // Blend painted artwork cleanly over cream watercolor paper stock
      oData[i4] = Math.round(px[i4] * srcA + pr * (1 - srcA));
      oData[i4 + 1] = Math.round(px[i4 + 1] * srcA + pg * (1 - srcA));
      oData[i4 + 2] = Math.round(px[i4 + 2] * srcA + pb * (1 - srcA));
      oData[i4 + 3] = Math.round(edgeAlpha * 255);
    } else {
      // Subtle soft bevel shadow right along outer cut rim
      const rimShade = d > marginPx - 1.4 ? 0.94 : 1.0;
      oData[i4] = Math.round(pr * rimShade);
      oData[i4 + 1] = Math.round(pg * rimShade);
      oData[i4 + 2] = Math.round(pb * rimShade);
      oData[i4 + 3] = Math.round(edgeAlpha * 255);
    }
  }

  oCtx.putImageData(outImg, 0, 0);
  // Subtle unified cold-press cotton paper mottling across both margin and painting
  applyPaperMottling(oCtx, w, h, 31415, 0.045);

  return out;
}

/**
 * Moore-Neighbor contour tracer on a padded binary grid (guaranteeing a single
 * closed perimeter loop).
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

  // 8-neighbors clockwise starting from West
  const dx = [-1, -1, 0, 1, 1, 1, 0, -1];
  const dy = [0, -1, -1, -1, 0, 1, 1, 1];

  const points: Array<[number, number]> = [[startX, startY]];
  let cx = startX;
  let cy = startY;
  let backDir = 0; // came from West (since scan is left->right, top->bottom)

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
        // Backtrack direction from the cell we stepped from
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
 * Extracts a 3D extruded cardstock mesh from a kiss-cut RGBA canvas, remapping
 * front/back UVs 0..1 cleanly and giving the perimeter cut edges raw cream
 * cardboard material. Automatically falls back to a 2-layer alpha-tested sandwich
 * if contour extraction encounters a degenerate shape.
 */
export function buildExtrudedCardstockMesh(
  cutoutCanvas: HTMLCanvasElement,
  grainSet: PaperGrainSet,
  options: ExtrudedCardstockOptions,
): THREE.Object3D {
  const {
    width,
    height,
    thickness = 0.045,
    gridRes = 104,
    anchorBottom = false,
    bumpScale = 0.044,
    repeatX = 1.6,
    repeatY = 1.6,
    edgeColor = '#efe8da',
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
    bumpScale: 0.03,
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
    for (let y = 0; y < gridRes; y++) {
      for (let x = 0; x < gridRes; x++) {
        if (sData[(y * gridRes + x) * 4 + 3] >= 110) {
          grid[(y + 1) * gw + (x + 1)] = 1;
        }
      }
    }

    // Morphological 1-cell dilation on grid so contour slightly encompasses the anti-aliased edge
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

    const rawContour = traceMooreContour(dilated, gw, gh);
    if (rawContour.length >= 8) {
      // Close loop for RDP then open again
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

        // Ensure CCW winding for Three.js Shape
        if (THREE.ShapeUtils.isClockWise(vecs)) {
          vecs.reverse();
        }

        const shape = new THREE.Shape(vecs);
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: thickness,
          bevelEnabled: true,
          bevelThickness: 0.004,
          bevelSize: 0.003,
          bevelSegments: 1,
          curveSegments: 1,
        });
        geo.translate(0, 0, -thickness * 0.5);

        // Remap front/back UVs 0..1 cleanly from local XY positions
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

        const mesh = new THREE.Mesh(geo, [frontMat, edgeMat]);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        return mesh;
      }
    }
  } catch (err) {
    console.warn('ExtrudeGeometry fallback triggered for cardstock cutout:', err);
  }

  // Fallback: 2-layer alpha-tested sandwich (front watercolor + cream cardstock backer)
  const alphaMap = extractAlphaMap(cutoutCanvas);
  const group = new THREE.Group();
  const planeGeo = new THREE.PlaneGeometry(width, height);
  if (anchorBottom) {
    planeGeo.translate(0, height * 0.5, 0);
  }

  const fallbackFrontMat = new THREE.MeshStandardMaterial({
    ...frontMatParams,
    alphaMap,
    alphaTest: 0.45,
    transparent: false,
  });
  const frontPlane = new THREE.Mesh(planeGeo, fallbackFrontMat);
  frontPlane.position.z = thickness * 0.25;
  frontPlane.castShadow = true;
  frontPlane.receiveShadow = true;
  group.add(frontPlane);

  const backPlane = new THREE.Mesh(
    planeGeo,
    new THREE.MeshStandardMaterial({
      color: edgeColor,
      alphaMap,
      alphaTest: 0.45,
      roughness: 0.98,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );
  backPlane.position.z = -thickness * 0.25;
  backPlane.castShadow = true;
  backPlane.receiveShadow = true;
  group.add(backPlane);

  return group;
}
