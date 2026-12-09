import * as THREE from 'three';
import type { PaperGrainSet } from '../textures/paperTextures';

export const SNOW_FLOOR_Y = -2.35;
export const WORKSHOP_FLOOR_Y = -2.31;

export interface GroundAuditEntry {
  id: string;
  object: THREE.Object3D;
  expectedGroundY: number;
  indoor: boolean;
}

export interface PlaceOnGroundOptions {
  id: string;
  x: number;
  z: number;
  width: number;
  depth?: number;
  indoor?: boolean;
  tuck?: number;
  withSnowDrift?: boolean;
  withShadow?: boolean;
  shadowScale?: number;
  driftHeight?: number;
}

function fbm2D(x: number, z: number): number {
  return (
    Math.sin(x * 0.32 + z * 0.21) * 0.12 +
    Math.cos(x * 0.58 - z * 0.44) * 0.07 +
    Math.sin(x * 1.25 + z * 1.02) * 0.025
  );
}

/**
 * Single deterministic snow-surface height evaluator used BOTH to sculpt the 3D snow mesh
 * AND to anchor every outdoor building, tree, postbox, snowman, lamp, pond, and railway sleeper.
 */
export function getSnowSurfaceY(worldX: number, worldZ: number): number {
  // Flat zones:
  // 1) Village street corridor: x in [-11.6, +11.6], z in [-2.75, +1.8]
  // 2) Foreground village square, stadium train track & skating pond meadow:
  //    x in [-7.6, +7.6], z in [+1.8, +5.85]
  const inStreetCorridor = Math.abs(worldX) < 11.6 && worldZ > -2.75 && worldZ <= 1.8;
  const inVillageGreen = Math.abs(worldX) < 7.6 && worldZ > 1.8 && worldZ < 5.85;

  if (inStreetCorridor || inVillageGreen) {
    return SNOW_FLOOR_Y;
  }

  const distStreetX = Math.max(0, Math.abs(worldX) - 11.6);
  const distStreetZ = worldZ <= -2.75 ? -2.75 - worldZ : worldZ > 1.8 ? worldZ - 1.8 : 0;
  const dStreet = Math.hypot(distStreetX, distStreetZ);

  const distGreenX = Math.max(0, Math.abs(worldX) - 7.6);
  const distGreenZ = worldZ <= 1.8 ? 1.8 - worldZ : worldZ >= 5.85 ? worldZ - 5.85 : 0;
  const dGreen = Math.hypot(distGreenX, distGreenZ);

  const nearestFlatDist = Math.min(dStreet, dGreen);
  const blend = Math.min(1, nearestFlatDist / 1.5);
  const collar = Math.exp(-Math.pow(nearestFlatDist - 0.45, 2) / 0.55) * 0.09;
  const rawDisp = (fbm2D(worldX, worldZ) + collar) * blend;

  const clampedDisp = Math.max(-0.12, Math.min(0.22, rawDisp));
  return SNOW_FLOOR_Y + clampedDisp;
}

/**
 * Builds the 3D sculpted cotton-batting snow terrain mesh using getSnowSurfaceY().
 * Extended deep into +Z so narrow portrait phone viewports are 100% snow-covered to the bottom edge!
 */
export function buildSnowTerrainMesh(grain: PaperGrainSet): THREE.Mesh {
  const width = 92;
  const depth = 90;
  const segX = 170;
  const segZ = 150;
  const snowZCenter = 14.0;

  const snowGeo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  snowGeo.rotateX(-Math.PI / 2);

  const pos = snowGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const worldX = lx;
    const worldZ = lz + snowZCenter;
    const surfaceY = getSnowSurfaceY(worldX, worldZ);
    pos.setY(i, surfaceY - SNOW_FLOOR_Y);
  }
  snowGeo.computeVertexNormals();

  const { bumpMap, roughnessMap } = grain.getTiledGrain(18, 13);
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#eaedf4',
    roughness: 0.96,
    metalness: 0.0,
    bumpMap,
    bumpScale: 0.028,
    roughnessMap,
  });

  const mesh = new THREE.Mesh(snowGeo, snowMat);
  mesh.position.set(0, SNOW_FLOOR_Y, snowZCenter);
  mesh.receiveShadow = true;
  return mesh;
}

function createSoftShadowTexture(indoor: boolean): THREE.CanvasTexture {
  const s = 128;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(s / 2, s / 2, s * 0.06, s / 2, s / 2, s * 0.49);
  if (indoor) {
    grad.addColorStop(0, 'rgba(34, 18, 10, 0.44)');
    grad.addColorStop(0.55, 'rgba(42, 22, 13, 0.22)');
    grad.addColorStop(1, 'rgba(42, 22, 13, 0)');
  } else {
    grad.addColorStop(0, 'rgba(15, 25, 52, 0.42)');
    grad.addColorStop(0.55, 'rgba(22, 36, 72, 0.20)');
    grad.addColorStop(1, 'rgba(22, 36, 72, 0)');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Creates a reusable pillowy multi-lobed 3D snow-drift collar geometry (radius ~0.5, height ~1.0)
 * whose outer skirt tapers smoothly to y = -0.05 so it nests into undulating snow with zero gap.
 */
function createSharedSnowDriftGeometry(): THREE.BufferGeometry {
  const radialSegs = 28;
  const ringSegs = 8;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= ringSegs; r++) {
    const v = r / ringSegs; // 0 = center peak, 1 = outer skirt
    for (let a = 0; a <= radialSegs; a++) {
      const u = a / radialSegs;
      const theta = u * Math.PI * 2;
      const lobe =
        1.0 +
        0.11 * Math.sin(theta * 3 + 0.6) +
        0.07 * Math.cos(theta * 5 - 0.4);
      const rad = v * 0.5 * lobe;
      // Smooth cosine dome profile dipping slightly below 0 at outer rim so skirt never floats
      const dome = Math.cos(v * Math.PI * 0.5);
      const y = dome * dome * 1.0 - v * v * 0.14;
      positions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
      uvs.push(u, v);
    }
  }

  const stride = radialSegs + 1;
  for (let r = 0; r < ringSegs; r++) {
    for (let a = 0; a < radialSegs; a++) {
      const i0 = r * stride + a;
      const i1 = i0 + 1;
      const i2 = i0 + stride;
      const i3 = i2 + 1;
      indices.push(i0, i2, i1);
      indices.push(i1, i2, i3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export interface GroundContactSystem {
  registry: GroundAuditEntry[];
  placeOnGround: (
    obj: THREE.Object3D,
    parent: THREE.Object3D,
    opts: PlaceOnGroundOptions,
  ) => {
    groundY: number;
    shadowMesh: THREE.Mesh | null;
    driftMesh: THREE.Mesh | null;
  };
  createContactDressings: (opts: {
    width: number;
    depth: number;
    indoor: boolean;
    withSnowDrift?: boolean;
    withShadow?: boolean;
    shadowScale?: number;
    driftHeight?: number;
  }) => THREE.Group;
}

export function createGroundContactSystem(grain: PaperGrainSet): GroundContactSystem {
  const registry: GroundAuditEntry[] = [];

  const shadowGeo = new THREE.PlaneGeometry(1, 1);
  shadowGeo.rotateX(-Math.PI / 2);

  const indoorShadowMat = new THREE.MeshBasicMaterial({
    map: createSoftShadowTexture(true),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const outdoorShadowMat = new THREE.MeshBasicMaterial({
    map: createSoftShadowTexture(false),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const driftGeo = createSharedSnowDriftGeometry();
  const { bumpMap, roughnessMap } = grain.getTiledGrain(3, 3);
  const driftMat = new THREE.MeshStandardMaterial({
    color: '#eef1f7',
    roughness: 0.96,
    metalness: 0.0,
    bumpMap,
    bumpScale: 0.025,
    roughnessMap,
  });

  const createContactDressings: GroundContactSystem['createContactDressings'] = ({
    width,
    depth,
    indoor,
    withSnowDrift = !indoor,
    withShadow = true,
    shadowScale = 1.0,
    driftHeight = 0.075,
  }) => {
    const g = new THREE.Group();
    if (withShadow) {
      const sMesh = new THREE.Mesh(
        shadowGeo,
        indoor ? indoorShadowMat : outdoorShadowMat,
      );
      sMesh.scale.set(width * 1.28 * shadowScale, 1, Math.max(0.28, depth * 1.9 * shadowScale));
      sMesh.position.y = 0.003;
      sMesh.renderOrder = 1;
      g.add(sMesh);
    }
    if (withSnowDrift && !indoor) {
      const dMesh = new THREE.Mesh(driftGeo, driftMat);
      dMesh.scale.set(width * 1.18, driftHeight, Math.max(0.32, depth * 1.65));
      dMesh.position.y = 0.002;
      dMesh.receiveShadow = true;
      g.add(dMesh);
    }
    return g;
  };

  const placeOnGround: GroundContactSystem['placeOnGround'] = (obj, parent, opts) => {
    const {
      id,
      x,
      z,
      width,
      depth = 0.34,
      indoor = false,
      tuck = 0.006,
      withSnowDrift = !indoor,
      withShadow = true,
      shadowScale = 1.0,
      driftHeight = 0.078,
    } = opts;

    const groundY = indoor ? WORKSHOP_FLOOR_Y : getSnowSurfaceY(x, z);
    obj.position.set(x, groundY - tuck, z);
    parent.add(obj);

    let shadowMesh: THREE.Mesh | null = null;
    let driftMesh: THREE.Mesh | null = null;

    if (withShadow) {
      shadowMesh = new THREE.Mesh(
        shadowGeo,
        indoor ? indoorShadowMat : outdoorShadowMat,
      );
      shadowMesh.position.set(x, groundY + 0.003, z);
      shadowMesh.scale.set(
        width * 1.28 * shadowScale,
        1,
        Math.max(0.28, depth * 1.95 * shadowScale),
      );
      shadowMesh.rotation.y = obj.rotation.y;
      shadowMesh.renderOrder = 1;
      parent.add(shadowMesh);
    }

    if (withSnowDrift && !indoor) {
      driftMesh = new THREE.Mesh(driftGeo, driftMat);
      driftMesh.position.set(x, groundY + 0.002, z);
      driftMesh.scale.set(
        width * 1.16,
        driftHeight,
        Math.max(0.32, depth * 1.65),
      );
      driftMesh.rotation.y = obj.rotation.y;
      driftMesh.receiveShadow = true;
      parent.add(driftMesh);
    }

    registry.push({
      id,
      object: obj,
      expectedGroundY: groundY,
      indoor,
    });

    return { groundY, shadowMesh, driftMesh };
  };

  return {
    registry,
    placeOnGround,
    createContactDressings,
  };
}
