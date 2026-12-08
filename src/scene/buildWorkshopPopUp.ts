import * as THREE from 'three';
import { createPaperGrainSet } from '../textures/paperTextures';
import {
  buildExtrudedCardstockMesh,
  loadImage,
  prepareKissCutCanvas,
} from '../geometry/cardstockBuilder';
import {
  drawArchGarlandCanvas,
  drawAtticSilhouetteCanvas,
  drawDeskHandsRibbonCanvas,
  drawEnvelopeBodyCanvas,
  drawLadderArmParcelCanvas,
  drawMiniParcelCanvas,
  drawNightSkyBackdropCanvas,
  drawOuterPineTreeCanvas,
  drawPressFlywheelCanvas,
  drawRightGiftCounterCanvas,
  drawSideBrickWallCanvas,
  drawSkyMoonCanvas,
  drawSkyPaperStarCanvas,
  drawSkySantaSleighCanvas,
  drawStorefrontFacadeCanvas,
  paintBunnyProofCanvas,
  paintEnvelopeFlapCanvas,
  paintGreetingCardCanvas,
  paintSantaPosterCanvas,
} from '../textures/workshopArt';
import { createLightingDirector, type LightingHandles } from './lightingDirector';
import { DEFAULT_CARD_CONFIG, type CardConfig } from '../state/cardCustomization';

export type HotspotId =
  | 'snowEnvelope'
  | 'christmasTree'
  | 'bunnyDesk'
  | 'bunnyLadder'
  | 'pressBear'
  | 'rightCounter'
  | 'santaPoster'
  | 'sideLamp'
  | 'leftDormer'
  | 'rightDormer'
  | 'postbox'
  | 'snowman'
  | 'skyMoon'
  | 'skyStar';

export interface HotspotEntry {
  id: HotspotId;
  object: THREE.Object3D;
  label: string;
  secretId?: string;
}

export interface FlyingEnvelopeItem {
  mesh: THREE.Object3D;
  phaseOffset: number;
  tiltSeed: number;
}

export interface SnowParticle {
  mesh: THREE.Mesh;
  baseX: number;
  startY: number;
  z: number;
  fallSpeed: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  spinSpeed: number;
}

export interface FairyBulb {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  phase: number;
  index: number;
}

export interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  age: number;
  life: number;
  spin: number;
  active: boolean;
}

export interface WorkshopSceneHandles {
  root: THREE.Group;
  lighting: LightingHandles;
  deskHandsGroup: THREE.Object3D;
  ladderArmPivot: THREE.Group;
  pressFlywheel: THREE.Object3D;
  flyingEnvelopes: FlyingEnvelopeItem[];
  envelopeCurve: THREE.CatmullRomCurve3;
  deliveryEnvelope: THREE.Object3D;
  deliveryCurve: THREE.CatmullRomCurve3;
  snowParticles: SnowParticle[];
  heroEnvelopeGroup: THREE.Group;
  envelopeFlapHinge: THREE.Group;
  greetingCard: THREE.Object3D;
  envelopeHitMesh: THREE.Mesh;
  leftOuterTree: THREE.Object3D;
  rightOuterTree: THREE.Object3D;
  christmasTree: THREE.Object3D;
  treeFairyBulbs: FairyBulb[];
  cheerGarlandBulbs: FairyBulb[];
  treeStarHaloMat: THREE.MeshStandardMaterial;
  atticOwl: THREE.Object3D;
  atticCat: THREE.Object3D;
  santaPosterMesh: THREE.Object3D;
  posterCanvas: HTMLCanvasElement;
  posterTexture: THREE.CanvasTexture;
  cardCanvas: HTMLCanvasElement;
  cardTexture: THREE.CanvasTexture;
  bunnyProofCard: THREE.Object3D;
  proofCanvas: HTMLCanvasElement;
  proofTexture: THREE.CanvasTexture;
  flapCanvas: HTMLCanvasElement;
  flapTexture: THREE.CanvasTexture;
  bunnyDeskGroup: THREE.Object3D;
  bunnyLadderGroup: THREE.Object3D;
  bearPressGroup: THREE.Object3D;
  rightCounterGroup: THREE.Object3D;
  miniParcels: THREE.Object3D[];
  postboxGroup: THREE.Object3D;
  postboxMailMesh: THREE.Object3D;
  snowmanGroup: THREE.Object3D;
  skyMoon: THREE.Object3D;
  skyStars: Array<{ mesh: THREE.Object3D; baseScale: number; phase: number }>;
  santaSleigh: THREE.Object3D;
  hotspots: HotspotEntry[];
  spawnBurst: (origin: THREE.Vector3, kind: 'star' | 'snow', count?: number) => void;
  updateBursts: (dt: number) => void;
  updateGreetingCardTexture: (config: CardConfig) => void;
  updatePosterEdition: (edition: 0 | 1 | 2) => void;
}

function fbm2D(x: number, z: number): number {
  return (
    Math.sin(x * 0.35 + z * 0.22) * 0.14 +
    Math.cos(x * 0.62 - z * 0.48) * 0.08 +
    Math.sin(x * 1.35 + z * 1.1) * 0.03
  );
}

/**
 * Finds the front-face MeshStandardMaterial texture on an extruded or fallback mesh
 * so we can update dynamic CanvasTextures in place.
 */
function findPrimaryCanvasTexture(obj: THREE.Object3D): THREE.CanvasTexture | null {
  let found: THREE.CanvasTexture | null = null;
  obj.traverse((child) => {
    if (found) return;
    if (child instanceof THREE.Mesh) {
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) {
        if (m instanceof THREE.MeshStandardMaterial && m.map instanceof THREE.CanvasTexture) {
          found = m.map;
          return;
        }
      }
    }
  });
  return found;
}

function createStorefrontGeometry(
  width: number,
  height: number,
  depth: number,
): THREE.ExtrudeGeometry {
  const hw = width * 0.5;
  const hh = height * 0.5;

  const outer = new THREE.Shape();
  outer.moveTo(-hw, -hh);
  outer.lineTo(hw, -hh);
  outer.lineTo(hw, 1.05);
  outer.lineTo(2.55, 1.76);
  outer.lineTo(1.25, 1.76);
  outer.quadraticCurveTo(0.85, 2.18, 0, hh);
  outer.quadraticCurveTo(-0.85, 2.18, -1.25, 1.76);
  outer.lineTo(-2.55, 1.76);
  outer.lineTo(-hw, 1.05);
  outer.closePath();

  const portal = new THREE.Path();
  const pw = 2.32;
  const springY = -0.55;
  const crownY = 0.48;
  portal.moveTo(-pw, -hh + 0.02);
  portal.lineTo(-pw, springY);
  const archSteps = 28;
  for (let i = 1; i <= archSteps; i++) {
    const a = Math.PI - (i / archSteps) * Math.PI;
    portal.lineTo(Math.cos(a) * pw, springY + Math.sin(a) * (crownY - springY));
  }
  portal.lineTo(pw, -hh + 0.02);
  portal.closePath();
  outer.holes.push(portal);

  const addDormerHole = (cx: number, cy: number) => {
    const hole = new THREE.Path();
    const rx = 0.34;
    const bot = cy - 0.28;
    const archBase = cy + 0.02;
    const archTop = cy + 0.36;
    hole.moveTo(cx - rx, bot);
    hole.lineTo(cx - rx, archBase);
    for (let i = 1; i <= 14; i++) {
      const a = Math.PI - (i / 14) * Math.PI;
      hole.lineTo(
        cx + Math.cos(a) * rx,
        archBase + Math.sin(a) * (archTop - archBase),
      );
    }
    hole.lineTo(cx + rx, bot);
    hole.closePath();
    outer.holes.push(hole);
  };

  addDormerHole(-1.72, 1.18);
  addDormerHole(1.72, 1.18);

  const geo = new THREE.ExtrudeGeometry(outer, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 1,
    curveSegments: 16,
  });
  geo.translate(0, 0, -depth * 0.5);

  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(
      i,
      Math.max(0, Math.min(1, px / width + 0.5)),
      Math.max(0, Math.min(1, py / height + 0.5)),
    );
  }
  uv.needsUpdate = true;
  return geo;
}

export async function buildWorkshopPopUp(
  scene: THREE.Scene,
  initialCardConfig: CardConfig = DEFAULT_CARD_CONFIG,
): Promise<WorkshopSceneHandles> {
  const grain = createPaperGrainSet();
  const root = new THREE.Group();
  scene.add(root);
  const hotspots: HotspotEntry[] = [];

  // Load all 7 hand-painted Beatrix Potter watercolor assets in parallel
  const [
    interiorImg,
    treeImg,
    rabbitDeskImg,
    rabbitLadderImg,
    bearPressImg,
    postboxImg,
    snowmanImg,
  ] = await Promise.all([
    loadImage('./assets/watercolor/workshop-interior.png'),
    loadImage('./assets/watercolor/christmas-tree.png'),
    loadImage('./assets/watercolor/rabbit-desk.png'),
    loadImage('./assets/watercolor/rabbit-ladder.png'),
    loadImage('./assets/watercolor/bear-press.png'),
    loadImage('./assets/watercolor/postbox-robin.png'),
    loadImage('./assets/watercolor/snowman-lantern.png'),
  ]);

  // =========================================================================
  // 1. DEEP MIDNIGHT STARRY SKY, INTERACTIVE MOON/STARS & SANTA SLEIGH CAMEO
  // =========================================================================
  const skyTex = new THREE.CanvasTexture(drawNightSkyBackdropCanvas());
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(52, 32),
    new THREE.MeshBasicMaterial({ map: skyTex }),
  );
  skyBackdrop.position.set(0, 2.4, -13.5);
  root.add(skyBackdrop);

  // Hanging watercolor crescent moon (clickable to summon Santa's sleigh!)
  const moonKiss = prepareKissCutCanvas(drawSkyMoonCanvas(), {
    maxSize: 360,
    marginPx: 9,
    isIsolatedOnWhite: false,
  });
  const skyMoon = buildExtrudedCardstockMesh(moonKiss, grain, {
    width: 1.55,
    height: 1.55,
    thickness: 0.035,
    gridRes: 56,
    emissive: '#ffdca0',
    emissiveIntensity: 0.16,
  });
  skyMoon.position.set(-4.35, 3.05, -8.8);
  root.add(skyMoon);
  hotspots.push({
    id: 'skyMoon',
    object: skyMoon,
    label: 'Paper Moon · Summon Sleigh',
    secretId: 'postbox',
  });

  // 5 hanging folk-art paper stars across the upper winter sky
  const starKiss = prepareKissCutCanvas(drawSkyPaperStarCanvas(), {
    maxSize: 192,
    marginPx: 7,
    isIsolatedOnWhite: false,
  });
  const starPlacements: Array<{ x: number; y: number; z: number; s: number; p: number }> = [
    { x: -6.35, y: 2.85, z: -8.6, s: 0.56, p: 0.2 },
    { x: -2.45, y: 3.45, z: -8.7, s: 0.48, p: 1.4 },
    { x: 2.35, y: 3.40, z: -8.7, s: 0.52, p: 2.3 },
    { x: 4.55, y: 2.85, z: -8.5, s: 0.62, p: 0.8 },
    { x: 6.25, y: 2.45, z: -8.6, s: 0.46, p: 3.1 },
  ];
  const skyStars: Array<{ mesh: THREE.Object3D; baseScale: number; phase: number }> = [];
  for (const sp of starPlacements) {
    const starMesh = buildExtrudedCardstockMesh(starKiss, grain, {
      width: 0.9,
      height: 0.9,
      thickness: 0.024,
      gridRes: 36,
      emissive: '#ffe39c',
      emissiveIntensity: 0.25,
    });
    starMesh.position.set(sp.x, sp.y, sp.z);
    starMesh.scale.setScalar(sp.s);
    root.add(starMesh);
    skyStars.push({ mesh: starMesh, baseScale: sp.s, phase: sp.p });
    hotspots.push({
      id: 'skyStar',
      object: starMesh,
      label: 'Paper Star · Kindles Spark',
    });
  }

  // Flying Santa Sleigh & Reindeer cutout (flies across sky on trigger)
  const sleighKiss = prepareKissCutCanvas(drawSkySantaSleighCanvas(), {
    maxSize: 640,
    marginPx: 11,
    isIsolatedOnWhite: false,
  });
  const santaSleigh = buildExtrudedCardstockMesh(sleighKiss, grain, {
    width: 3.15,
    height: 1.32,
    thickness: 0.032,
    gridRes: 64,
    emissive: '#ffd796',
    emissiveIntensity: 0.12,
  });
  santaSleigh.position.set(-14, 2.85, -7.2);
  santaSleigh.visible = false;
  root.add(santaSleigh);

  // =========================================================================
  // 2. 3D SCULPTED COTTON-BATTING SNOW TERRAIN
  // =========================================================================
  const snowFloorY = -2.35;
  const snowGeo = new THREE.PlaneGeometry(52, 40, 140, 115);
  snowGeo.rotateX(-Math.PI / 2);
  const sPos = snowGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const z = sPos.getZ(i);

    const inFootprint =
      (Math.abs(x) < 4.5 && z > -2.55 && z < 1.45) ||
      (x > -1.2 && x < 3.1 && z > 1.45 && z < 3.4);
    let disp = 0;
    if (!inFootprint) {
      const distOutX = Math.max(0, Math.abs(x) - 4.4);
      const distOutZ = Math.max(0, z - 1.35, -2.5 - z);
      const blend = Math.min(1, Math.hypot(distOutX, distOutZ) / 1.4);
      const collar =
        Math.exp(-Math.pow(Math.hypot(distOutX, distOutZ) - 0.35, 2) / 0.45) * 0.13;
      disp = (fbm2D(x, z) + collar) * blend;
    }
    sPos.setY(i, disp);
  }
  snowGeo.computeVertexNormals();

  const { bumpMap: snowBump, roughnessMap: snowRough } = grain.getTiledGrain(16, 12);
  const snowMat = new THREE.MeshStandardMaterial({
    color: '#eaedf4',
    roughness: 0.96,
    metalness: 0.0,
    bumpMap: snowBump,
    bumpScale: 0.03,
    roughnessMap: snowRough,
  });
  const snowGround = new THREE.Mesh(snowGeo, snowMat);
  snowGround.position.set(0, snowFloorY, -0.5);
  snowGround.receiveShadow = true;
  root.add(snowGround);

  // =========================================================================
  // 3. 3D FOLDED CARDBOARD WORKSHOP ARCHITECTURE
  // =========================================================================
  const workshopGroup = new THREE.Group();
  root.add(workshopGroup);

  const rawEdgeMat = new THREE.MeshStandardMaterial({
    color: '#efe7d8',
    roughness: 0.98,
    metalness: 0.0,
    bumpMap: grain.getTiledGrain(2, 2).bumpMap,
    bumpScale: 0.03,
  });

  const facadeTex = new THREE.CanvasTexture(drawStorefrontFacadeCanvas());
  facadeTex.colorSpace = THREE.SRGBColorSpace;
  facadeTex.anisotropy = 4;
  const facadeGrain = grain.getTiledGrain(4.5, 3.2);
  const facadeFrontMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.95,
    metalness: 0.0,
    bumpMap: facadeGrain.bumpMap,
    bumpScale: 0.048,
    roughnessMap: facadeGrain.roughnessMap,
  });

  const facadeMesh = new THREE.Mesh(
    createStorefrontGeometry(6.5, 4.65, 0.068),
    [facadeFrontMat, rawEdgeMat],
  );
  facadeMesh.position.set(0, -0.025, 0.55);
  facadeMesh.castShadow = true;
  facadeMesh.receiveShadow = true;
  workshopGroup.add(facadeMesh);

  // Independent Dormer Window Backings + Attic Owl & Cat Peek-a-Boo Silhouettes
  const dormerLeftBackingMat = new THREE.MeshStandardMaterial({
    color: '#2b2421',
    emissive: new THREE.Color('#ffaf45'),
    emissiveIntensity: 0,
    roughness: 0.9,
  });
  const dormerRightBackingMat = new THREE.MeshStandardMaterial({
    color: '#2b2421',
    emissive: new THREE.Color('#ffaf45'),
    emissiveIntensity: 0,
    roughness: 0.9,
  });
  const mullionMat = new THREE.MeshStandardMaterial({
    color: '#efe8d8',
    roughness: 0.95,
  });

  const leftDormerHit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.86),
    dormerLeftBackingMat,
  );
  leftDormerHit.position.set(-1.72, 1.15, 0.45);
  workshopGroup.add(leftDormerHit);

  const rightDormerHit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.86),
    dormerRightBackingMat,
  );
  rightDormerHit.position.set(1.72, 1.15, 0.45);
  workshopGroup.add(rightDormerHit);

  for (const dx of [-1.72, 1.72]) {
    const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.72, 0.025), mullionMat);
    vBar.position.set(dx, 1.16, 0.50);
    workshopGroup.add(vBar);

    const hBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.70, 0.035, 0.025), mullionMat);
    hBar1.position.set(dx, 1.10, 0.50);
    workshopGroup.add(hBar1);

    const hBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.032, 0.025), mullionMat);
    hBar2.position.set(dx, 1.28, 0.50);
    workshopGroup.add(hBar2);
  }

  // Attic Owl & Cat Paper Silhouettes (pop up behind dormer mullions on click!)
  const owlKiss = prepareKissCutCanvas(drawAtticSilhouetteCanvas('owl'), {
    maxSize: 220,
    marginPx: 5,
    isIsolatedOnWhite: false,
  });
  const atticOwl = buildExtrudedCardstockMesh(owlKiss, grain, {
    width: 0.46,
    height: 0.46,
    thickness: 0.016,
    gridRes: 40,
  });
  atticOwl.position.set(-1.72, 0.88, 0.47);
  atticOwl.scale.setScalar(0.01);
  workshopGroup.add(atticOwl);

  const catKiss = prepareKissCutCanvas(drawAtticSilhouetteCanvas('cat'), {
    maxSize: 220,
    marginPx: 5,
    isIsolatedOnWhite: false,
  });
  const atticCat = buildExtrudedCardstockMesh(catKiss, grain, {
    width: 0.46,
    height: 0.46,
    thickness: 0.016,
    gridRes: 40,
  });
  atticCat.position.set(1.72, 0.88, 0.47);
  atticCat.scale.setScalar(0.01);
  workshopGroup.add(atticCat);

  hotspots.push(
    {
      id: 'leftDormer',
      object: leftDormerHit,
      label: 'IV · The Attic Owl',
      secretId: 'leftDormer',
    },
    {
      id: 'rightDormer',
      object: rightDormerHit,
      label: 'X · The Dormer Cat',
      secretId: 'rightDormer',
    },
  );

  // Left & Right 90° Folded Watercolor Brick Side Walls
  const sideWallTex = new THREE.CanvasTexture(drawSideBrickWallCanvas());
  sideWallTex.colorSpace = THREE.SRGBColorSpace;
  sideWallTex.anisotropy = 4;
  const sideGrain = grain.getTiledGrain(2.5, 3.0);
  const sideWallMat = new THREE.MeshStandardMaterial({
    map: sideWallTex,
    roughness: 0.95,
    metalness: 0.0,
    bumpMap: sideGrain.bumpMap,
    bumpScale: 0.048,
    roughnessMap: sideGrain.roughnessMap,
  });

  const sideWallGeo = new THREE.BoxGeometry(2.90, 3.65, 0.06);
  const leftSideWall = new THREE.Mesh(sideWallGeo, sideWallMat);
  leftSideWall.position.set(-3.22, -0.525, -0.90);
  leftSideWall.rotation.y = Math.PI / 2;
  leftSideWall.castShadow = true;
  leftSideWall.receiveShadow = true;
  workshopGroup.add(leftSideWall);

  const rightSideWall = new THREE.Mesh(sideWallGeo, sideWallMat);
  rightSideWall.position.set(3.22, -0.525, -0.90);
  rightSideWall.rotation.y = -Math.PI / 2;
  rightSideWall.castShadow = true;
  rightSideWall.receiveShadow = true;
  workshopGroup.add(rightSideWall);

  // Interior Warm Oak Floor & Sloped Roof Enclosure
  const oakFloorMat = new THREE.MeshStandardMaterial({
    color: '#8f5e38',
    roughness: 0.94,
    metalness: 0.0,
    bumpMap: grain.getTiledGrain(4, 2).bumpMap,
    bumpScale: 0.035,
  });
  const workshopFloor = new THREE.Mesh(
    new THREE.BoxGeometry(6.42, 0.08, 2.90),
    oakFloorMat,
  );
  workshopFloor.position.set(0, -2.35, -0.90);
  workshopFloor.receiveShadow = true;
  workshopGroup.add(workshopFloor);

  const roofSlateMat = new THREE.MeshStandardMaterial({
    color: '#283549',
    roughness: 0.95,
    metalness: 0.0,
    bumpMap: grain.getTiledGrain(3, 2).bumpMap,
    bumpScale: 0.03,
  });
  const topRoofPanel = new THREE.Mesh(
    new THREE.BoxGeometry(6.46, 0.08, 2.95),
    roofSlateMat,
  );
  topRoofPanel.position.set(0, 1.32, -0.92);
  topRoofPanel.castShadow = true;
  workshopGroup.add(topRoofPanel);

  const interiorTex = new THREE.CanvasTexture(interiorImg);
  interiorTex.colorSpace = THREE.SRGBColorSpace;
  interiorTex.anisotropy = 4;
  const interiorGrain = grain.getTiledGrain(4.2, 2.8);
  const interiorBackMat = new THREE.MeshStandardMaterial({
    map: interiorTex,
    roughness: 0.95,
    metalness: 0.0,
    bumpMap: interiorGrain.bumpMap,
    bumpScale: 0.038,
    roughnessMap: interiorGrain.roughnessMap,
    emissive: new THREE.Color('#ffad45'),
    emissiveIntensity: 0,
  });
  const interiorBackWall = new THREE.Mesh(
    new THREE.PlaneGeometry(6.38, 3.74),
    interiorBackMat,
  );
  interiorBackWall.position.set(0, -0.46, -2.28);
  interiorBackWall.receiveShadow = true;
  workshopGroup.add(interiorBackWall);

  // =========================================================================
  // 4. LEFT WALL FLIPPABLE HOLIDAY GAZETTE POSTER + GOOSENECK SCONCE + LANTERNS
  // =========================================================================
  const posterSourceCanvas = document.createElement('canvas');
  posterSourceCanvas.width = 512;
  posterSourceCanvas.height = 680;
  paintSantaPosterCanvas(posterSourceCanvas, 0);

  const posterKiss = prepareKissCutCanvas(posterSourceCanvas, {
    maxSize: 560,
    marginPx: 10,
    isIsolatedOnWhite: false,
  });
  const santaPosterMesh = buildExtrudedCardstockMesh(posterKiss, grain, {
    width: 0.94,
    height: 1.24,
    thickness: 0.025,
    gridRes: 48,
  });
  santaPosterMesh.position.set(-3.27, -0.96, -0.78);
  santaPosterMesh.rotation.y = -Math.PI / 2;
  workshopGroup.add(santaPosterMesh);

  const posterCanvas = document.createElement('canvas');
  posterCanvas.width = posterKiss.width;
  posterCanvas.height = posterKiss.height;
  posterCanvas.getContext('2d')!.drawImage(posterKiss, 0, 0);
  const posterTexture = findPrimaryCanvasTexture(santaPosterMesh)!;
  if (posterTexture) {
    posterTexture.image = posterCanvas;
    posterTexture.needsUpdate = true;
  }

  hotspots.push({
    id: 'santaPoster',
    object: santaPosterMesh,
    label: 'III · The Holiday Gazette',
    secretId: 'santaPoster',
  });

  // 3D Black Gooseneck Sconce Lamp
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b1c20',
    roughness: 0.65,
    metalness: 0.25,
  });
  const sconceBulbMat = new THREE.MeshStandardMaterial({
    color: '#3a2b1f',
    emissive: new THREE.Color('#ffbe59'),
    emissiveIntensity: 0,
    roughness: 0.4,
  });

  const sconceGroup = new THREE.Group();
  sconceGroup.position.set(-3.26, 0.04, -0.78);
  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), ironMat);
  backplate.rotation.z = Math.PI / 2;
  sconceGroup.add(backplate);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.16, 0.05, 0),
    new THREE.Vector3(-0.27, -0.04, 0),
  ]);
  const armMesh = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.016, 8, false), ironMat);
  sconceGroup.add(armMesh);

  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 18, 1, true), ironMat);
  shade.position.set(-0.27, -0.07, 0);
  sconceGroup.add(shade);

  const sconceBulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), sconceBulbMat);
  sconceBulb.position.set(-0.27, -0.10, 0);
  sconceGroup.add(sconceBulb);

  const sconceHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.45, 0.45),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  sconceHit.position.set(-0.22, -0.04, 0);
  sconceGroup.add(sconceHit);
  workshopGroup.add(sconceGroup);

  hotspots.push({
    id: 'sideLamp',
    object: sconceHit,
    label: 'I · The Brass Sconce',
    secretId: 'sideLamp',
  });

  const lanternLeftBulbMat = new THREE.MeshStandardMaterial({
    color: '#3a2b1f',
    emissive: new THREE.Color('#ffb94f'),
    emissiveIntensity: 0,
    roughness: 0.4,
  });
  const lanternRightBulbMat = new THREE.MeshStandardMaterial({
    color: '#3a2b1f',
    emissive: new THREE.Color('#ffb94f'),
    emissiveIntensity: 0,
    roughness: 0.4,
  });

  for (const lx of [-2.55, 2.55]) {
    const lantern = new THREE.Group();
    lantern.position.set(lx, 0.36, 0.66);

    const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.18), ironMat);
    bracket.position.set(0, 0.07, 0.05);
    lantern.add(bracket);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.09, 8), ironMat);
    cap.position.set(0, 0.03, 0.13);
    lantern.add(cap);

    const glassBulb = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.045, 0.12, 10),
      lx < 0 ? lanternLeftBulbMat : lanternRightBulbMat,
    );
    glassBulb.position.set(0, -0.05, 0.13);
    lantern.add(glassBulb);

    if (lx < 0) {
      // Make front-left lantern also trigger Moment I (first glowing lamp cue!)
      const frontLampHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.76, 0.56),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
      );
      frontLampHit.position.set(0, -0.02, 0.14);
      lantern.add(frontLampHit);
      hotspots.push({
        id: 'sideLamp',
        object: frontLampHit,
        label: 'I · The Brass Lamp',
        secretId: 'sideLamp',
      });
    }

    workshopGroup.add(lantern);
  }

  // Diegetic 12-Bulb Cheer Garland draped along the brick arch trim (below signboard)
  const archGarlandTex = new THREE.CanvasTexture(drawArchGarlandCanvas());
  archGarlandTex.colorSpace = THREE.SRGBColorSpace;
  archGarlandTex.anisotropy = 4;
  const archGarland = new THREE.Mesh(
    new THREE.PlaneGeometry(4.95, 1.72),
    new THREE.MeshStandardMaterial({
      map: archGarlandTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  archGarland.position.set(0, -0.18, 0.60);
  workshopGroup.add(archGarland);

  const cheerGarlandBulbs: FairyBulb[] = [];
  const cheerBulbGeo = new THREE.SphereGeometry(0.042, 12, 12);
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const angle = Math.PI - t * Math.PI;
    const bx = Math.cos(angle) * 2.28;
    const by = -0.62 + Math.sin(angle) * 0.94;
    const mat = new THREE.MeshStandardMaterial({
      color: '#3f2e1d',
      emissive: new THREE.Color('#ffd36b'),
      emissiveIntensity: 0,
      roughness: 0.35,
    });
    const bulb = new THREE.Mesh(cheerBulbGeo, mat);
    bulb.position.set(bx, by, 0.63);
    workshopGroup.add(bulb);
    cheerGarlandBulbs.push({ mesh: bulb, mat, phase: i * 0.4, index: i });
  }

  // =========================================================================
  // 5. INTERIOR 4-LAYER KISS-CUT WATERCOLOR PUPPETS, FAIRY TREE & MINI PARCELS
  // =========================================================================
  const treeKiss = prepareKissCutCanvas(treeImg, {
    maxSize: 780,
    marginPx: 14,
    isIsolatedOnWhite: true,
    minComponentRatio: 0.08,
  });
  const christmasTree = buildExtrudedCardstockMesh(treeKiss, grain, {
    width: 2.25 * (treeKiss.width / treeKiss.height) * (3.0 / 2.25),
    height: 3.05,
    thickness: 0.045,
    anchorBottom: true,
  });
  christmasTree.position.set(-0.04, -2.31, -1.35);
  workshopGroup.add(christmasTree);

  // 18 Warm Glowing Miniature Fairy Lights + Star Halo on the Christmas Tree
  const treeFairyBulbs: FairyBulb[] = [];
  const bulbGeo = new THREE.SphereGeometry(0.035, 10, 10);
  const bulbCoords: Array<[number, number]> = [
    [-0.14, 2.38], [0.16, 2.24], [-0.26, 2.02], [0.04, 1.92], [0.30, 1.80],
    [-0.42, 1.62], [-0.08, 1.54], [0.36, 1.48], [-0.52, 1.24], [0.14, 1.22],
    [0.52, 1.12], [-0.62, 0.90], [-0.18, 0.88], [0.42, 0.84], [-0.68, 0.56],
    [-0.22, 0.54], [0.34, 0.52], [0.68, 0.48],
  ];
  bulbCoords.forEach(([bx, by], index) => {
    const mat = new THREE.MeshStandardMaterial({
      color: '#4f3a21',
      emissive: new THREE.Color('#ffd36b'),
      emissiveIntensity: 0,
      roughness: 0.35,
    });
    const bulb = new THREE.Mesh(bulbGeo, mat);
    bulb.position.set(bx, by, 0.042);
    christmasTree.add(bulb);
    treeFairyBulbs.push({ mesh: bulb, mat, phase: index * 0.65, index });
  });

  const treeStarHaloMat = new THREE.MeshStandardMaterial({
    color: '#ffe8a8',
    emissive: new THREE.Color('#ffda75'),
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const starHalo = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), treeStarHaloMat);
  starHalo.position.set(0.0, 2.86, 0.042);
  christmasTree.add(starHalo);

  hotspots.push({
    id: 'christmasTree',
    object: christmasTree,
    label: 'VIII · The Workshop Fir',
    secretId: 'christmasTree',
  });

  // Ladder Rabbit + Hinged Split-Pin Arm
  const ladderKiss = prepareKissCutCanvas(rabbitLadderImg, {
    maxSize: 700,
    marginPx: 13,
    isIsolatedOnWhite: true,
  });
  const ladderH = 2.18;
  const ladderW = ladderH * (ladderKiss.width / ladderKiss.height);
  const rabbitLadder = buildExtrudedCardstockMesh(ladderKiss, grain, {
    width: ladderW,
    height: ladderH,
    thickness: 0.042,
    anchorBottom: true,
  });
  rabbitLadder.position.set(-1.10, -2.31, -0.94);
  workshopGroup.add(rabbitLadder);

  const armKiss = prepareKissCutCanvas(drawLadderArmParcelCanvas(), {
    maxSize: 320,
    marginPx: 9,
    isIsolatedOnWhite: false,
  });
  const ladderArmPivot = new THREE.Group();
  ladderArmPivot.position.set(-0.98, -1.10, -0.86);
  const armMeshCard = buildExtrudedCardstockMesh(armKiss, grain, {
    width: 0.72,
    height: 0.72,
    thickness: 0.028,
    gridRes: 64,
  });
  armMeshCard.position.set(-0.14, 0.14, 0);
  ladderArmPivot.add(armMeshCard);
  workshopGroup.add(ladderArmPivot);

  hotspots.push({
    id: 'bunnyLadder',
    object: rabbitLadder,
    label: 'VI · The Mezzanine Ladder',
    secretId: 'bunnyLadder',
  });

  // Spectacles Rabbit at Craft Desk + Fluttering Ribbon + Spawned Gift Pile
  const deskKiss = prepareKissCutCanvas(rabbitDeskImg, {
    maxSize: 700,
    marginPx: 13,
    isIsolatedOnWhite: true,
  });
  const deskH = 1.72;
  const deskW = deskH * (deskKiss.width / deskKiss.height);
  const rabbitDesk = buildExtrudedCardstockMesh(deskKiss, grain, {
    width: deskW,
    height: deskH,
    thickness: 0.045,
    anchorBottom: true,
  });
  rabbitDesk.position.set(-1.42, -2.31, -0.24);
  workshopGroup.add(rabbitDesk);

  const handsKiss = prepareKissCutCanvas(drawDeskHandsRibbonCanvas(), {
    maxSize: 280,
    marginPx: 7,
    isIsolatedOnWhite: false,
  });
  const deskHandsGroup = buildExtrudedCardstockMesh(handsKiss, grain, {
    width: 0.44,
    height: 0.22,
    thickness: 0.020,
    gridRes: 48,
  });
  deskHandsGroup.position.set(-1.38, -1.58, -0.17);
  workshopGroup.add(deskHandsGroup);

  hotspots.push({
    id: 'bunnyDesk',
    object: rabbitDesk,
    label: "V · The Scribe's Proof",
    secretId: 'bunnyDesk',
  });

  // Diegetic 3D Proof Card held up by the Spectacles Bunny during Moment V
  const proofCanvas = document.createElement('canvas');
  proofCanvas.width = 512;
  proofCanvas.height = 340;
  paintBunnyProofCanvas(proofCanvas, initialCardConfig);

  const proofTexture = new THREE.CanvasTexture(proofCanvas);
  proofTexture.colorSpace = THREE.SRGBColorSpace;
  proofTexture.anisotropy = 4;
  const proofGrain = grain.getTiledGrain(1.4, 1.0);

  const bunnyProofCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.41, 0.014),
    [
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      new THREE.MeshStandardMaterial({
        map: proofTexture,
        roughness: 0.94,
        metalness: 0.0,
        bumpMap: proofGrain.bumpMap,
        bumpScale: 0.028,
        roughnessMap: proofGrain.roughnessMap,
      }),
      rawEdgeMat,
    ],
  );
  bunnyProofCard.position.set(-1.42, -1.56, -0.14);
  bunnyProofCard.rotation.x = -Math.PI * 0.42;
  bunnyProofCard.castShadow = true;
  bunnyProofCard.receiveShadow = true;
  workshopGroup.add(bunnyProofCard);

  // Pool of 6 mini wrapped gift parcels beside Bunny Desk (revealed 1 by 1 on click)
  const miniParcels: THREE.Object3D[] = [];
  const parcelPositions: Array<[number, number, number, number]> = [
    [-0.78, -2.31, -0.16, 0.08],
    [-0.64, -2.31, -0.06, -0.12],
    [-0.72, -2.02, -0.12, 0.05],
    [-2.04, -2.31, -0.18, -0.09],
    [-1.92, -2.03, -0.15, 0.11],
    [-0.56, -2.04, -0.08, -0.06],
  ];
  for (let i = 0; i < parcelPositions.length; i++) {
    const pKiss = prepareKissCutCanvas(drawMiniParcelCanvas((i % 3) as 0 | 1 | 2), {
      maxSize: 192,
      marginPx: 6,
      isIsolatedOnWhite: false,
    });
    const parcel = buildExtrudedCardstockMesh(pKiss, grain, {
      width: 0.32,
      height: 0.32,
      thickness: 0.025,
      gridRes: 32,
      anchorBottom: true,
    });
    const [px, py, pz, rot] = parcelPositions[i];
    parcel.position.set(px, py, pz);
    parcel.rotation.z = rot;
    parcel.visible = false;
    workshopGroup.add(parcel);
    miniParcels.push(parcel);
  }

  // Teddy Bear & Vintage Cast-Iron Printing Press + Rotating Flywheel
  const bearKiss = prepareKissCutCanvas(bearPressImg, {
    maxSize: 760,
    marginPx: 13,
    isIsolatedOnWhite: true,
    minComponentRatio: 0.08,
  });
  const bearH = 1.88;
  const bearW = bearH * (bearKiss.width / bearKiss.height);
  const bearPress = buildExtrudedCardstockMesh(bearKiss, grain, {
    width: bearW,
    height: bearH,
    thickness: 0.046,
    anchorBottom: true,
  });
  bearPress.position.set(0.22, -2.31, -0.14);
  workshopGroup.add(bearPress);

  const wheelKiss = prepareKissCutCanvas(drawPressFlywheelCanvas(), {
    maxSize: 320,
    marginPx: 8,
    isIsolatedOnWhite: false,
  });
  const pressFlywheel = buildExtrudedCardstockMesh(wheelKiss, grain, {
    width: 0.46,
    height: 0.46,
    thickness: 0.024,
    gridRes: 64,
  });
  pressFlywheel.position.set(0.49, -1.16, -0.07);
  workshopGroup.add(pressFlywheel);

  hotspots.push({
    id: 'pressBear',
    object: bearPress,
    label: 'VII · The Cast-Iron Press',
    secretId: 'pressBear',
  });

  // Right-side Gift-Wrapping Counter
  const counterKiss = prepareKissCutCanvas(drawRightGiftCounterCanvas(), {
    maxSize: 560,
    marginPx: 12,
    isIsolatedOnWhite: false,
  });
  const counterH = 1.24;
  const counterW = counterH * (counterKiss.width / counterKiss.height);
  const rightCounter = buildExtrudedCardstockMesh(counterKiss, grain, {
    width: counterW,
    height: counterH,
    thickness: 0.042,
    anchorBottom: true,
  });
  rightCounter.position.set(1.68, -2.31, -0.36);
  workshopGroup.add(rightCounter);

  hotspots.push({
    id: 'rightCounter',
    object: rightCounter,
    label: "IX · The Binder's Counter",
    secretId: 'rightCounter',
  });

  // Exterior Flanking Watercolor Pine Trees
  const outerTree0 = prepareKissCutCanvas(drawOuterPineTreeCanvas(0), {
    maxSize: 640,
    marginPx: 12,
    isIsolatedOnWhite: false,
  });
  const leftOuterTree = buildExtrudedCardstockMesh(outerTree0, grain, {
    width: 1.42,
    height: 2.24,
    thickness: 0.045,
    anchorBottom: true,
  });
  leftOuterTree.position.set(-2.76, -2.34, 0.78);
  workshopGroup.add(leftOuterTree);

  const outerTree1 = prepareKissCutCanvas(drawOuterPineTreeCanvas(1), {
    maxSize: 640,
    marginPx: 12,
    isIsolatedOnWhite: false,
  });
  const rightOuterTree = buildExtrudedCardstockMesh(outerTree1, grain, {
    width: 1.42,
    height: 2.24,
    thickness: 0.045,
    anchorBottom: true,
  });
  rightOuterTree.position.set(2.76, -2.34, 0.78);
  workshopGroup.add(rightOuterTree);

  // =========================================================================
  // 6. COURTYARD PROPS: ROYAL MAIL POSTBOX+ROBIN (LEFT) & SNOWMAN (RIGHT)
  // =========================================================================
  const postboxKiss = prepareKissCutCanvas(postboxImg, {
    maxSize: 640,
    marginPx: 12,
    isIsolatedOnWhite: true,
    minComponentRatio: 0.08,
  });
  const postboxH = 1.54;
  const postboxW = postboxH * (postboxKiss.width / postboxKiss.height);
  const postboxGroup = buildExtrudedCardstockMesh(postboxKiss, grain, {
    width: postboxW,
    height: postboxH,
    thickness: 0.045,
    anchorBottom: true,
  });
  postboxGroup.position.set(-4.08, -2.34, 1.18);
  postboxGroup.rotation.y = 0.22;
  root.add(postboxGroup);

  hotspots.push({
    id: 'postbox',
    object: postboxGroup,
    label: 'II · The Royal Mail Pillar',
    secretId: 'postbox',
  });

  const snowmanKiss = prepareKissCutCanvas(snowmanImg, {
    maxSize: 640,
    marginPx: 12,
    isIsolatedOnWhite: true,
    minComponentRatio: 0.08,
  });
  const snowmanH = 1.62;
  const snowmanW = snowmanH * (snowmanKiss.width / snowmanKiss.height);
  const snowmanGroup = buildExtrudedCardstockMesh(snowmanKiss, grain, {
    width: snowmanW,
    height: snowmanH,
    thickness: 0.045,
    anchorBottom: true,
  });
  snowmanGroup.position.set(4.06, -2.34, 1.08);
  snowmanGroup.rotation.y = -0.22;
  root.add(snowmanGroup);

  hotspots.push({
    id: 'snowman',
    object: snowmanGroup,
    label: 'XI · The London Snowman',
    secretId: 'snowman',
  });

  // =========================================================================
  // 7. FLYING PAPER ENVELOPES + PRINT-RUN DELIVERY ENVELOPE + POSTBOX AIRMAIL
  // =========================================================================
  const envelopeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.45, -1.24, -0.04),
    new THREE.Vector3(0.18, -0.62, -0.18),
    new THREE.Vector3(-0.72, -0.04, -0.58),
    new THREE.Vector3(0.05, 0.56, -0.86),
    new THREE.Vector3(0.86, 0.25, -0.68),
    new THREE.Vector3(0.28, -0.32, -0.34),
    new THREE.Vector3(-0.48, 0.36, -0.45),
    new THREE.Vector3(0.62, 0.85, -0.78),
  ]);

  const flyingEnvKiss = prepareKissCutCanvas(drawEnvelopeBodyCanvas(), {
    maxSize: 320,
    marginPx: 8,
    isIsolatedOnWhite: false,
  });

  const flyingEnvelopes: FlyingEnvelopeItem[] = [];
  const flyCount = 12;
  for (let i = 0; i < flyCount; i++) {
    const envMesh = buildExtrudedCardstockMesh(flyingEnvKiss, grain, {
      width: 0.34,
      height: 0.23,
      thickness: 0.016,
      gridRes: 36,
    });
    workshopGroup.add(envMesh);
    flyingEnvelopes.push({
      mesh: envMesh,
      phaseOffset: i / flyCount,
      tiltSeed: (i * 1.37) % (Math.PI * 2),
    });
  }

  // Dedicated Print-Run Delivery Envelope (flies from press out through arch onto snow)
  const deliveryEnvelope = buildExtrudedCardstockMesh(flyingEnvKiss, grain, {
    width: 0.72,
    height: 0.48,
    thickness: 0.022,
    gridRes: 36,
  });
  deliveryEnvelope.visible = false;
  root.add(deliveryEnvelope);

  const deliveryCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.42, -1.16, -0.02),
    new THREE.Vector3(0.55, -0.25, 0.95),
    new THREE.Vector3(1.15, -0.85, 2.05),
    new THREE.Vector3(1.72, -2.10, 2.65),
  ]);

  // Dedicated Postbox Airmail Envelope (shoots upward from postbox toward moon)
  const postboxMailMesh = buildExtrudedCardstockMesh(flyingEnvKiss, grain, {
    width: 0.46,
    height: 0.30,
    thickness: 0.018,
    gridRes: 32,
  });
  postboxMailMesh.visible = false;
  root.add(postboxMailMesh);

  // =========================================================================
  // 8. FOREGROUND SNOW-GROUND 3D HINGED GREETING ENVELOPE (DYNAMIC CARD + SEAL)
  // =========================================================================
  const envBodyKiss = prepareKissCutCanvas(drawEnvelopeBodyCanvas(), {
    maxSize: 512,
    marginPx: 8,
    isIsolatedOnWhite: false,
  });

  const flapSourceCanvas = document.createElement('canvas');
  flapSourceCanvas.width = 512;
  flapSourceCanvas.height = 210;
  paintEnvelopeFlapCanvas(flapSourceCanvas, initialCardConfig.sealColor);

  const envFlapKiss = prepareKissCutCanvas(flapSourceCanvas, {
    maxSize: 512,
    marginPx: 8,
    isIsolatedOnWhite: false,
  });

  const restingSpecs = [
    { x: 0.85, y: -2.31, z: 2.02, ry: 0.35, s: 0.72 },
    { x: 2.52, y: -2.31, z: 1.88, ry: -0.48, s: 0.68 },
    { x: -0.82, y: -2.31, z: 2.18, ry: 0.18, s: 0.66 },
  ];
  for (const r of restingSpecs) {
    const env = buildExtrudedCardstockMesh(envBodyKiss, grain, {
      width: 0.72 * r.s,
      height: 0.48 * r.s,
      thickness: 0.022,
      gridRes: 36,
    });
    env.position.set(r.x, r.y, r.z);
    env.rotation.set(-Math.PI / 2 + 0.05, 0, r.ry);
    root.add(env);
  }

  const heroEnvelopeGroup = new THREE.Group();
  heroEnvelopeGroup.position.set(1.72, -2.14, 2.65);
  heroEnvelopeGroup.rotation.set(-Math.PI / 2 + 0.34, 0, -0.22);
  root.add(heroEnvelopeGroup);

  const heroPocket = buildExtrudedCardstockMesh(envBodyKiss, grain, {
    width: 1.06,
    height: 0.70,
    thickness: 0.024,
    gridRes: 44,
  });
  heroEnvelopeGroup.add(heroPocket);

  // Persistent dynamic greeting card canvas & texture
  const cardCanvas = document.createElement('canvas');
  cardCanvas.width = 768;
  cardCanvas.height = 480;
  paintGreetingCardCanvas(cardCanvas, initialCardConfig);

  const cardTexture = new THREE.CanvasTexture(cardCanvas);
  cardTexture.colorSpace = THREE.SRGBColorSpace;
  cardTexture.anisotropy = 4;
  const cardGrain = grain.getTiledGrain(1.6, 1.1);
  const greetingCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.92, 0.58, 0.018),
    [
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      new THREE.MeshStandardMaterial({
        map: cardTexture,
        roughness: 0.94,
        metalness: 0.0,
        bumpMap: cardGrain.bumpMap,
        bumpScale: 0.03,
        roughnessMap: cardGrain.roughnessMap,
      }),
      rawEdgeMat,
    ],
  );
  greetingCard.position.set(0, 0.0, 0.016);
  greetingCard.castShadow = true;
  greetingCard.receiveShadow = true;
  heroEnvelopeGroup.add(greetingCard);

  const envelopeFlapHinge = new THREE.Group();
  envelopeFlapHinge.position.set(0, 0.34, 0.026);
  heroEnvelopeGroup.add(envelopeFlapHinge);

  const flapMesh = buildExtrudedCardstockMesh(envFlapKiss, grain, {
    width: 1.04,
    height: 0.43,
    thickness: 0.018,
    gridRes: 44,
  });
  flapMesh.position.set(0, -0.21, 0);
  envelopeFlapHinge.add(flapMesh);

  const flapCanvas = document.createElement('canvas');
  flapCanvas.width = envFlapKiss.width;
  flapCanvas.height = envFlapKiss.height;
  flapCanvas.getContext('2d')!.drawImage(envFlapKiss, 0, 0);
  const flapTexture = findPrimaryCanvasTexture(flapMesh)!;
  if (flapTexture) {
    flapTexture.image = flapCanvas;
    flapTexture.needsUpdate = true;
  }

  const envelopeHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 1.15, 0.55),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  envelopeHitMesh.position.set(0, 0.22, 0.12);
  heroEnvelopeGroup.add(envelopeHitMesh);

  hotspots.push({
    id: 'snowEnvelope',
    object: envelopeHitMesh,
    label: 'XII · The Printed Greeting',
    secretId: 'openCard',
  });

  // =========================================================================
  // 9. FALLING SNOW + REUSABLE 3D STAR/SNOW BURST PARTICLE POOL
  // =========================================================================
  const snowParticles: SnowParticle[] = [];
  const flakeDotCanvas = document.createElement('canvas');
  flakeDotCanvas.width = 64;
  flakeDotCanvas.height = 64;
  const fdCtx = flakeDotCanvas.getContext('2d')!;
  const fdGrad = fdCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  fdGrad.addColorStop(0, 'rgba(250, 248, 242, 0.96)');
  fdGrad.addColorStop(0.65, 'rgba(244, 246, 252, 0.78)');
  fdGrad.addColorStop(1, 'rgba(244, 246, 252, 0)');
  fdCtx.fillStyle = fdGrad;
  fdCtx.fillRect(0, 0, 64, 64);

  const flakeTex = new THREE.CanvasTexture(flakeDotCanvas);
  const flakeMat = new THREE.MeshBasicMaterial({
    map: flakeTex,
    transparent: true,
    depthWrite: false,
  });
  const flakeGeo = new THREE.PlaneGeometry(1, 1);

  let sSeed = 202612;
  const sRand = () => {
    sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
    return sSeed / 4294967296;
  };

  for (let i = 0; i < 130; i++) {
    const z = -7.5 + sRand() * 12.0;
    const baseX = (sRand() - 0.5) * 18.0;
    const startY = -2.2 + sRand() * 8.4;
    const size = 0.038 + sRand() * 0.068;

    const mesh = new THREE.Mesh(flakeGeo, flakeMat);
    mesh.position.set(baseX, startY, z);
    mesh.scale.setScalar(size);
    root.add(mesh);

    snowParticles.push({
      mesh,
      baseX,
      startY,
      z,
      fallSpeed: 0.45 + sRand() * 0.65,
      swayAmp: 0.14 + sRand() * 0.25,
      swayFreq: 0.8 + sRand() * 1.1,
      phase: sRand() * Math.PI * 2,
      spinSpeed: (sRand() - 0.5) * 1.4,
    });
  }

  // Reusable burst particles (golden paper stars & snow puffs)
  const goldStarTex = new THREE.CanvasTexture(drawSkyPaperStarCanvas());
  goldStarTex.colorSpace = THREE.SRGBColorSpace;
  const starBurstMat = new THREE.MeshBasicMaterial({
    map: goldStarTex,
    transparent: true,
    depthWrite: false,
  });
  const snowBurstMat = new THREE.MeshBasicMaterial({
    map: flakeTex,
    transparent: true,
    depthWrite: false,
  });

  const burstPool: BurstParticle[] = [];
  const burstGeo = new THREE.PlaneGeometry(0.14, 0.14);
  for (let i = 0; i < 48; i++) {
    const mesh = new THREE.Mesh(burstGeo, i % 2 === 0 ? starBurstMat : snowBurstMat);
    mesh.visible = false;
    root.add(mesh);
    burstPool.push({
      mesh,
      vel: new THREE.Vector3(),
      age: 0,
      life: 1,
      spin: 0,
      active: false,
    });
  }

  const spawnBurst = (origin: THREE.Vector3, kind: 'star' | 'snow', count = 12) => {
    let spawned = 0;
    for (const p of burstPool) {
      if (p.active) continue;
      p.active = true;
      p.age = 0;
      p.life = 0.8 + Math.random() * 0.6;
      p.spin = (Math.random() - 0.5) * 7.0;
      p.mesh.material = kind === 'star' ? starBurstMat : snowBurstMat;
      p.mesh.position.copy(origin);
      p.mesh.position.x += (Math.random() - 0.5) * 0.25;
      p.mesh.position.y += (Math.random() - 0.5) * 0.2;
      p.mesh.scale.setScalar(kind === 'star' ? 0.75 + Math.random() * 0.55 : 0.6 + Math.random() * 0.5);
      p.vel.set(
        (Math.random() - 0.5) * 2.4,
        1.1 + Math.random() * 2.0,
        (Math.random() - 0.5) * 1.6,
      );
      p.mesh.visible = true;
      spawned++;
      if (spawned >= count) break;
    }
  };

  const updateBursts = (dt: number) => {
    for (const p of burstPool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= 3.2 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.z += p.spin * dt;
      const fade = 1 - Math.pow(p.age / p.life, 2);
      p.mesh.scale.setScalar(Math.max(0.01, fade));
    }
  };

  // =========================================================================
  // 10. WIRE UP LIGHTING & DYNAMIC TEXTURE UPDATERS
  // =========================================================================
  const lighting = createLightingDirector(
    scene,
    dormerLeftBackingMat,
    dormerRightBackingMat,
    sconceBulbMat,
    lanternLeftBulbMat,
    lanternRightBulbMat,
    interiorBackMat,
  );

  const updateGreetingCardTexture = (config: CardConfig) => {
    paintGreetingCardCanvas(cardCanvas, config);
    cardTexture.needsUpdate = true;

    paintBunnyProofCanvas(proofCanvas, config);
    proofTexture.needsUpdate = true;

    if (flapTexture) {
      paintEnvelopeFlapCanvas(flapSourceCanvas, config.sealColor);
      const updatedKiss = prepareKissCutCanvas(flapSourceCanvas, {
        maxSize: 512,
        marginPx: 8,
        isIsolatedOnWhite: false,
      });
      flapCanvas.getContext('2d')!.clearRect(0, 0, flapCanvas.width, flapCanvas.height);
      flapCanvas.getContext('2d')!.drawImage(updatedKiss, 0, 0);
      flapTexture.needsUpdate = true;
    }
  };

  const updatePosterEdition = (edition: 0 | 1 | 2) => {
    if (!posterTexture) return;
    paintSantaPosterCanvas(posterSourceCanvas, edition);
    const updatedKiss = prepareKissCutCanvas(posterSourceCanvas, {
      maxSize: 560,
      marginPx: 10,
      isIsolatedOnWhite: false,
    });
    const ctx = posterCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, posterCanvas.width, posterCanvas.height);
    ctx.drawImage(updatedKiss, 0, 0);
    posterTexture.needsUpdate = true;
  };

  return {
    root,
    lighting,
    deskHandsGroup,
    ladderArmPivot,
    pressFlywheel,
    flyingEnvelopes,
    envelopeCurve,
    deliveryEnvelope,
    deliveryCurve,
    snowParticles,
    heroEnvelopeGroup,
    envelopeFlapHinge,
    greetingCard,
    envelopeHitMesh,
    leftOuterTree,
    rightOuterTree,
    christmasTree,
    treeFairyBulbs,
    cheerGarlandBulbs,
    treeStarHaloMat,
    atticOwl,
    atticCat,
    santaPosterMesh,
    posterCanvas,
    posterTexture,
    cardCanvas,
    cardTexture,
    bunnyProofCard,
    proofCanvas,
    proofTexture,
    flapCanvas,
    flapTexture,
    bunnyDeskGroup: rabbitDesk,
    bunnyLadderGroup: rabbitLadder,
    bearPressGroup: bearPress,
    rightCounterGroup: rightCounter,
    miniParcels,
    postboxGroup,
    postboxMailMesh,
    snowmanGroup,
    skyMoon,
    skyStars,
    santaSleigh,
    hotspots,
    spawnBurst,
    updateBursts,
    updateGreetingCardTexture,
    updatePosterEdition,
  };
}
