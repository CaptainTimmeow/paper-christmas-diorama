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
  paintGreetingCardCanvas,
  paintSantaPosterCanvas,
} from '../textures/workshopArt';
import {
  drawCuriosityVignetteCanvas,
  drawDryingPrintCanvas,
  drawInkPotTaboretCanvas,
  drawOpeningBookSpreadCanvas,
  drawPaperReamStackCanvas,
  drawPeekMouseCanvas,
  paintPersonalOrnamentCanvas,
  paintProgressivePostcardCanvas,
} from '../textures/villageArt';
import { createLightingDirector, type LightingHandles } from './lightingDirector';
import {
  buildSnowTerrainMesh,
  createGroundContactSystem,
  SNOW_FLOOR_Y,
  WORKSHOP_FLOOR_Y,
  type GroundAuditEntry,
} from './terrain';
import {
  buildVillageWorld,
  type CuriosityTarget,
  type VillageWorldHandles,
} from './buildVillageWorld';
import { buildAdventCalendar, type AdventCalendarHandles } from './buildAdventCalendar';
import { buildAdventAdditions, type AdventAdditionsHandles } from './buildAdventAdditions';
import { buildReplyWindows, type ReplyWindowsHandles } from './buildReplyWindows';
import { getAdventState } from '../state/advent';
import { DEFAULT_CARD_CONFIG, type CardConfig } from '../state/cardCustomization';
import type { CuriosityId } from '../state/curiosities';

export type HotspotId =
  | 'sideLamp'
  | 'postbox'
  | 'santaPoster'
  | 'leftDormer'
  | 'bunnyDesk'
  | 'bunnyLadder'
  | 'pressBear'
  | 'christmasTree'
  | 'rightCounter'
  | 'rightDormer'
  | 'snowman'
  | 'pressProofFinale';

export interface HotspotEntry {
  id: HotspotId;
  object: THREE.Object3D;
  label: string;
}

export interface FlyingEnvelopeItem {
  mesh: THREE.Object3D;
  phaseOffset: number;
  tiltSeed: number;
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
  village: VillageWorldHandles;
  adventCalendar: AdventCalendarHandles;
  adventAdditions: AdventAdditionsHandles;
  replyWindows: ReplyWindowsHandles;
  groundRegistry: GroundAuditEntry[];
  // Opening pop-up book elements
  openingBookGroup: THREE.Group;
  setOpeningVisuals: (opts: {
    pageOpacity: number;
    inkReveal: number;
    washReveal: number;
    waveWorkshop: number;
    waveForeground: number;
    snowOpacity: number;
    orderArrivalProgress: number;
  }) => void;
  // Workshop & animated props
  deskHandsGroup: THREE.Object3D;
  ladderArmPivot: THREE.Group;
  pressFlywheel: THREE.Object3D;
  pressPlatenPivot: THREE.Group;
  liveProofMesh: THREE.Mesh;
  cameraHeroCard: THREE.Mesh;
  personalOrnamentMesh: THREE.Object3D;
  postboxTagAnchor: THREE.Object3D;
  flyingEnvelopes: FlyingEnvelopeItem[];
  envelopeCurve: THREE.CatmullRomCurve3;
  leftOuterTree: THREE.Object3D;
  rightOuterTree: THREE.Object3D;
  christmasTree: THREE.Object3D;
  treeFairyBulbs: FairyBulb[];
  cheerGarlandBulbs: FairyBulb[];
  treeStarHaloMat: THREE.MeshStandardMaterial;
  atticOwl: THREE.Object3D;
  atticCat: THREE.Object3D;
  santaPosterMesh: THREE.Object3D;
  bunnyProofCard: THREE.Object3D;
  bunnyDeskGroup: THREE.Object3D;
  bunnyLadderGroup: THREE.Object3D;
  bearPressGroup: THREE.Object3D;
  rightCounterGroup: THREE.Object3D;
  miniParcels: THREE.Object3D[];
  postboxGroup: THREE.Object3D;
  postboxBaseY: number;
  postboxMailMesh: THREE.Object3D;
  snowmanGroup: THREE.Object3D;
  snowmanBaseY: number;
  skyMoon: THREE.Object3D;
  skyStars: Array<{ mesh: THREE.Object3D; baseScale: number; phase: number }>;
  santaSleigh: THREE.Object3D;
  hotspots: HotspotEntry[];
  curiosityTargets: CuriosityTarget[];
  updateSnowfall: (t: number) => void;
  updateWorkshopCuriosities: (
    t: number,
    curiosityTimers: Record<CuriosityId, number>,
  ) => void;
  spawnBurst: (origin: THREE.Vector3, kind: 'star' | 'snow', count?: number) => void;
  updateBursts: (dt: number) => void;
  updateGreetingCardTexture: (config: CardConfig) => void;
  updatePosterEdition: (edition: 0 | 1 | 2) => void;
  triggerChimneyParcelDrop: (fromPos: THREE.Vector3, chimneyTop: THREE.Vector3) => void;
}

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

function applyHingeFold(pivot: THREE.Object3D, factor: number): void {
  if (factor <= 0.004) {
    pivot.visible = false;
    return;
  }
  pivot.visible = true;
  const clamped = Math.min(1, Math.max(0.02, factor));
  const overshoot = factor > 1 ? (factor - 1) * 0.85 : 0;
  pivot.rotation.x = -(1 - clamped) * Math.PI * 0.47 + overshoot;
  pivot.scale.set(1, Math.max(0.05, Math.min(1.03, factor)), 1);
}

export async function buildWorkshopPopUp(
  scene: THREE.Scene,
  initialCardConfig: CardConfig = DEFAULT_CARD_CONFIG,
  isMobileTier = false,
): Promise<WorkshopSceneHandles> {
  const grain = createPaperGrainSet();
  const groundSys = createGroundContactSystem(grain);
  const root = new THREE.Group();
  scene.add(root);
  const hotspots: HotspotEntry[] = [];
  const curiosityTargets: CuriosityTarget[] = [];

  const [
    interiorImg,
    treeImg,
    rabbitDeskImg,
    rabbitLadderImg,
    bearPressImg,
    postboxImg,
    snowmanImg,
    typeCaseImg,
  ] = await Promise.all([
    loadImage('./assets/watercolor/workshop-interior.png'),
    loadImage('./assets/watercolor/christmas-tree.png'),
    loadImage('./assets/watercolor/rabbit-desk.png'),
    loadImage('./assets/watercolor/rabbit-ladder.png'),
    loadImage('./assets/watercolor/bear-press.png'),
    loadImage('./assets/watercolor/postbox-robin.png'),
    loadImage('./assets/watercolor/snowman-lantern.png'),
    loadImage('./assets/watercolor/type-case-cabinet.png'),
  ]);

  // =========================================================================
  // 1. DEEP MIDNIGHT STARRY SKY, MOON, STARS & SANTA SLEIGH
  // =========================================================================
  const skyTex = new THREE.CanvasTexture(drawNightSkyBackdropCanvas());
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyBackdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(96, 60),
    new THREE.MeshBasicMaterial({ map: skyTex }),
  );
  skyBackdrop.position.set(0, 4.0, -15.5);
  root.add(skyBackdrop);

  const moonKiss = prepareKissCutCanvas(drawSkyMoonCanvas(), {
    maxSize: 360,
    marginPx: 7,
    isIsolatedOnWhite: false,
  });
  const skyMoon = buildExtrudedCardstockMesh(moonKiss, grain, {
    width: 1.65,
    height: 1.65,
    thickness: 0.035,
    gridRes: 56,
    emissive: '#ffdca0',
    emissiveIntensity: 0.2,
  });
  skyMoon.position.set(-5.6, 4.35, -11.2);
  root.add(skyMoon);
  curiosityTargets.push({ id: 'moonSleigh', object: skyMoon });

  const starKiss = prepareKissCutCanvas(drawSkyPaperStarCanvas(), {
    maxSize: 192,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const starPlacements: Array<{ x: number; y: number; z: number; s: number; p: number }> = [
    { x: -7.8, y: 3.25, z: -10.6, s: 0.56, p: 0.2 },
    { x: -2.35, y: 3.85, z: -10.7, s: 0.48, p: 1.4 },
    { x: 2.35, y: 3.75, z: -10.7, s: 0.54, p: 2.3 },
    { x: 5.25, y: 3.35, z: -10.5, s: 0.62, p: 0.8 },
    { x: 8.15, y: 2.95, z: -10.6, s: 0.48, p: 3.1 },
  ];
  const skyStars: Array<{ mesh: THREE.Object3D; baseScale: number; phase: number }> = [];
  for (const sp of starPlacements) {
    const starMesh = buildExtrudedCardstockMesh(starKiss, grain, {
      width: 0.9,
      height: 0.9,
      thickness: 0.024,
      gridRes: 36,
      emissive: '#ffe39c',
      emissiveIntensity: 0.28,
    });
    starMesh.position.set(sp.x, sp.y, sp.z);
    starMesh.scale.setScalar(sp.s);
    root.add(starMesh);
    skyStars.push({ mesh: starMesh, baseScale: sp.s, phase: sp.p });
    curiosityTargets.push({ id: 'wishingStar', object: starMesh });
  }

  // Golden shooting-star comet mesh + tail (Curiosity #9: wishingStar)
  const cometMesh = new THREE.Group();
  const cometHead = buildExtrudedCardstockMesh(starKiss, grain, {
    width: 0.78,
    height: 0.78,
    thickness: 0.02,
    gridRes: 32,
    emissive: '#ffe9a6',
    emissiveIntensity: 1.4,
  });
  cometMesh.add(cometHead);
  const cometTail = new THREE.Mesh(
    new THREE.ConeGeometry(0.14, 1.35, 8),
    new THREE.MeshBasicMaterial({
      color: '#ffe28a',
      transparent: true,
      opacity: 0.75,
    }),
  );
  cometTail.rotation.z = -Math.PI * 0.5;
  cometTail.position.x = 0.72;
  cometMesh.add(cometTail);
  cometMesh.visible = false;
  root.add(cometMesh);

  const sleighKiss = prepareKissCutCanvas(drawSkySantaSleighCanvas(), {
    maxSize: 640,
    marginPx: 8,
    isIsolatedOnWhite: false,
  });
  const santaSleigh = buildExtrudedCardstockMesh(sleighKiss, grain, {
    width: 3.25,
    height: 1.36,
    thickness: 0.032,
    gridRes: 64,
    emissive: '#ffd796',
    emissiveIntensity: 0.16,
  });
  santaSleigh.position.set(-14, 3.35, -9.2);
  santaSleigh.visible = false;
  root.add(santaSleigh);

  // =========================================================================
  // 2. 3D SCULPTED COTTON-BATTING SNOW TERRAIN + POP-UP BOOK OPENING PAGE
  // =========================================================================
  const snowGround = buildSnowTerrainMesh(grain);
  root.add(snowGround);

  // Open cream cotton Pop-Up Book Folio Page (for the 18s opening sequence:
  // Blank Cream Page -> Sepia Ink Sketch -> Watercolour Wash -> Fades out as 3D layers fold up!)
  const openingBookGroup = new THREE.Group();
  openingBookGroup.position.set(0, SNOW_FLOOR_Y + 0.016, 0.65);
  root.add(openingBookGroup);

  const pageGeo = new THREE.PlaneGeometry(17.4, 11.6);
  pageGeo.rotateX(-Math.PI * 0.5);
  const pageGrain = grain.getTiledGrain(6, 4);

  const blankPageMat = new THREE.MeshStandardMaterial({
    color: '#f4efe2',
    roughness: 0.97,
    metalness: 0.0,
    bumpMap: pageGrain.bumpMap,
    bumpScale: 0.032,
    transparent: true,
    opacity: 1,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });
  const blankPageMesh = new THREE.Mesh(pageGeo, blankPageMat);
  openingBookGroup.add(blankPageMesh);

  const inkTex = new THREE.CanvasTexture(drawOpeningBookSpreadCanvas('ink'));
  inkTex.colorSpace = THREE.SRGBColorSpace;
  const inkPageMat = new THREE.MeshBasicMaterial({
    map: inkTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const inkPageMesh = new THREE.Mesh(pageGeo, inkPageMat);
  inkPageMesh.position.y = 0.004;
  openingBookGroup.add(inkPageMesh);

  const washTex = new THREE.CanvasTexture(drawOpeningBookSpreadCanvas('wash'));
  washTex.colorSpace = THREE.SRGBColorSpace;
  const washPageMat = new THREE.MeshBasicMaterial({
    map: washTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });
  const washPageMesh = new THREE.Mesh(pageGeo, washPageMat);
  washPageMesh.position.y = 0.008;
  openingBookGroup.add(washPageMesh);
  openingBookGroup.visible = false;

  // =========================================================================
  // 3. HINGE-FOLDABLE CENTRAL WORKSHOP ARCHITECTURE (pivots around y = SNOW_FLOOR_Y!)
  // =========================================================================
  const workshopHingeAnchor = new THREE.Group();
  workshopHingeAnchor.position.set(0, SNOW_FLOOR_Y, 0);
  root.add(workshopHingeAnchor);

  const workshopHingePivot = new THREE.Group();
  workshopHingeAnchor.add(workshopHingePivot);

  // Offset child workshopGroup by -SNOW_FLOOR_Y (+2.35) so all existing Y coordinates map identically!
  const workshopGroup = new THREE.Group();
  workshopGroup.position.set(0, -SNOW_FLOOR_Y, 0);
  workshopHingePivot.add(workshopGroup);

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

  // Soft snow drifts banked against the front-left & front-right brick storefront piers
  for (const pierX of [-2.82, 2.82]) {
    const pierDrift = groundSys.createContactDressings({
      width: 0.95,
      depth: 0.34,
      indoor: false,
      driftHeight: 0.085,
    });
    pierDrift.position.set(pierX, SNOW_FLOOR_Y, 0.62);
    workshopGroup.add(pierDrift);
  }

  // Curiosity #1: Pediment Holly Wreath Wren (high on gable at x = 0, y = 1.62, z = 0.61)
  const wrenKiss = prepareKissCutCanvas(drawCuriosityVignetteCanvas('wren'), {
    maxSize: 180,
    marginPx: 4,
    isIsolatedOnWhite: false,
  });
  const wreathWrenMesh = buildExtrudedCardstockMesh(wrenKiss, grain, {
    width: 0.38,
    height: 0.38,
    thickness: 0.018,
    gridRes: 32,
  });
  wreathWrenMesh.position.set(0, 1.63, 0.61);
  wreathWrenMesh.scale.setScalar(0.01);
  workshopGroup.add(wreathWrenMesh);

  const wreathHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.68, 0.25),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  wreathHit.position.set(0, 1.64, 0.61);
  workshopGroup.add(wreathHit);
  curiosityTargets.push({ id: 'wreathWren', object: wreathHit });

  // Curiosity #7: Snow-rimmed Watercolour Brick Chimney Stack on west roof ridge + 5 smoke puffs
  const chimneyBrickTex = new THREE.CanvasTexture(drawSideBrickWallCanvas());
  chimneyBrickTex.colorSpace = THREE.SRGBColorSpace;
  const chimneyGroup = new THREE.Group();
  chimneyGroup.position.set(-2.38, 1.72, -0.45);
  const chimneyBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.62, 0.38),
    new THREE.MeshStandardMaterial({ map: chimneyBrickTex, roughness: 0.95 }),
  );
  chimneyBody.castShadow = true;
  chimneyGroup.add(chimneyBody);
  const chimneyCap = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.08, 0.44),
    new THREE.MeshStandardMaterial({ color: '#eef1f7', roughness: 0.96 }),
  );
  chimneyCap.position.y = 0.33;
  chimneyGroup.add(chimneyCap);
  workshopGroup.add(chimneyGroup);
  curiosityTargets.push({ id: 'chimneySmokeRings', object: chimneyBody });

  const chimneyPuffs: THREE.Mesh[] = [];
  const puffGeo = new THREE.SphereGeometry(0.11, 10, 8);
  const puffMat = new THREE.MeshStandardMaterial({ color: '#f6f2e8', roughness: 0.96 });
  for (let i = 0; i < 5; i++) {
    const pm = new THREE.Mesh(puffGeo, puffMat);
    pm.visible = false;
    workshopGroup.add(pm);
    chimneyPuffs.push(pm);
  }

  // Dormer Window Backings + Attic Owl & Cat Silhouettes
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
  leftDormerHit.position.set(-1.72, 1.15, 0.43);
  workshopGroup.add(leftDormerHit);

  const rightDormerHit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.84, 0.86),
    dormerRightBackingMat,
  );
  rightDormerHit.position.set(1.72, 1.15, 0.43);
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

  const owlKiss = prepareKissCutCanvas(drawAtticSilhouetteCanvas('owl'), {
    maxSize: 220,
    marginPx: 5,
    isIsolatedOnWhite: false,
  });
  const atticOwl = buildExtrudedCardstockMesh(owlKiss, grain, {
    width: 0.44,
    height: 0.44,
    thickness: 0.016,
    gridRes: 40,
  });
  atticOwl.position.set(-1.72, 0.92, 0.465);
  atticOwl.scale.setScalar(0.01);
  workshopGroup.add(atticOwl);

  const catKiss = prepareKissCutCanvas(drawAtticSilhouetteCanvas('cat'), {
    maxSize: 220,
    marginPx: 5,
    isIsolatedOnWhite: false,
  });
  const atticCat = buildExtrudedCardstockMesh(catKiss, grain, {
    width: 0.44,
    height: 0.44,
    thickness: 0.016,
    gridRes: 40,
  });
  atticCat.position.set(1.72, 0.92, 0.465);
  atticCat.scale.setScalar(0.01);
  workshopGroup.add(atticCat);

  hotspots.push(
    { id: 'leftDormer', object: leftDormerHit, label: 'IV · The Attic Owl' },
    { id: 'rightDormer', object: rightDormerHit, label: 'X · The Dormer Cat' },
  );

  // Side Brick Walls, Warm Oak Floor, Slate Roof & Painted Interior Back Wall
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
    new THREE.BoxGeometry(6.46, 0.08, 2.62),
    roofSlateMat,
  );
  topRoofPanel.position.set(0, 1.32, -0.99);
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
  // 4. HOLIDAY GAZETTE POSTER, GOOSENECK SCONCE, LANTERNS & PERSONAL ORNAMENT
  // =========================================================================
  const posterSourceCanvas = document.createElement('canvas');
  posterSourceCanvas.width = 512;
  posterSourceCanvas.height = 680;
  paintSantaPosterCanvas(posterSourceCanvas, 0);

  const posterKiss = prepareKissCutCanvas(posterSourceCanvas, {
    maxSize: 560,
    marginPx: 8,
    isIsolatedOnWhite: false,
    trimToVisible: false,
  });
  const santaPosterMesh = buildExtrudedCardstockMesh(posterKiss, grain, {
    width: 0.92,
    height: 1.22,
    thickness: 0.024,
    gridRes: 48,
  });
  // Placed cleanly outside west wall face (-3.25) at -3.275 so zero z-fighting!
  santaPosterMesh.position.set(-3.275, -0.96, -0.78);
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
  });

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b1c20',
    roughness: 0.65,
    metalness: 0.25,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#cfa048',
    roughness: 0.42,
    metalness: 0.48,
  });
  const sconceBulbMat = new THREE.MeshStandardMaterial({
    color: '#3a2b1f',
    emissive: new THREE.Color('#ffbe59'),
    emissiveIntensity: 0,
    roughness: 0.4,
  });

  const sconceGroup = new THREE.Group();
  sconceGroup.position.set(-3.265, 0.04, -0.78);
  const backplate = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.03, 16), ironMat);
  backplate.rotation.z = Math.PI / 2;
  sconceGroup.add(backplate);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-0.16, 0.05, 0),
    new THREE.Vector3(-0.27, -0.04, 0),
  ]);
  sconceGroup.add(new THREE.Mesh(new THREE.TubeGeometry(armCurve, 12, 0.016, 8, false), ironMat));

  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.09, 18, 1, true), ironMat);
  shade.position.set(-0.27, -0.07, 0);
  sconceGroup.add(shade);

  const sconceBulb = new THREE.Mesh(new THREE.SphereGeometry(0.038, 12, 12), sconceBulbMat);
  sconceBulb.position.set(-0.27, -0.10, 0);
  sconceGroup.add(sconceBulb);

  const sconceHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.55, 0.55),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  sconceHit.position.set(-0.22, -0.04, 0);
  sconceGroup.add(sconceHit);
  workshopGroup.add(sconceGroup);

  hotspots.push({
    id: 'sideLamp',
    object: sconceHit,
    label: 'I · The Brass Sconce',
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
      const frontLampHit = new THREE.Mesh(
        new THREE.BoxGeometry(0.76, 0.76, 0.56),
        new THREE.MeshBasicMaterial({ visible: false }),
      );
      frontLampHit.position.set(0, -0.02, 0.14);
      lantern.add(frontLampHit);
      hotspots.push({
        id: 'sideLamp',
        object: frontLampHit,
        label: 'I · The Brass Lamp',
      });
    }

    workshopGroup.add(lantern);
  }

  // Diegetic 12-Bulb Cheer Garland draped along the brick arch trim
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
    bulb.position.set(bx, by, 0.635);
    workshopGroup.add(bulb);
    cheerGarlandBulbs.push({ mesh: bulb, mat, phase: i * 0.4, index: i });
  }

  // ONE Personalised Object in the World for the Recipient:
  // Snow-dusted crimson & gold shopfront window ornament bearing their monogram initial!
  const ornamentSourceCanvas = document.createElement('canvas');
  ornamentSourceCanvas.width = 256;
  ornamentSourceCanvas.height = 320;
  paintPersonalOrnamentCanvas(ornamentSourceCanvas, initialCardConfig.recipient);

  const ornamentKiss = prepareKissCutCanvas(ornamentSourceCanvas, {
    maxSize: 280,
    marginPx: 6,
    isIsolatedOnWhite: false,
    trimToVisible: false,
  });
  const personalOrnamentMesh = buildExtrudedCardstockMesh(ornamentKiss, grain, {
    width: 0.42,
    height: 0.52,
    thickness: 0.022,
    gridRes: 48,
    emissive: '#ffcf7c',
    emissiveIntensity: 0.14,
  });
  personalOrnamentMesh.position.set(1.68, -0.02, 0.66);
  workshopGroup.add(personalOrnamentMesh);

  const ornamentCanvas = document.createElement('canvas');
  ornamentCanvas.width = ornamentKiss.width;
  ornamentCanvas.height = ornamentKiss.height;
  ornamentCanvas.getContext('2d')!.drawImage(ornamentKiss, 0, 0);
  const ornamentTexture = findPrimaryCanvasTexture(personalOrnamentMesh);
  if (ornamentTexture) {
    ornamentTexture.image = ornamentCanvas;
    ornamentTexture.needsUpdate = true;
  }

  // Wire Lighting Director now so interior pendant lamps & village streetlamps can register!
  const lighting = createLightingDirector(
    scene,
    dormerLeftBackingMat,
    dormerRightBackingMat,
    sconceBulbMat,
    lanternLeftBulbMat,
    lanternRightBulbMat,
    interiorBackMat,
    isMobileTier,
  );

  // =========================================================================
  // 5. ENRICHED WORKSHOP INTERIOR (WITH CLEAR EMPTY SPACE BETWEEN GROUPS!)
  // =========================================================================

  // --- Group A: Central Back Workshop Fir (x = -0.04, z = -1.42) ---
  const treeKiss = prepareKissCutCanvas(treeImg, {
    maxSize: 780,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const treeH = 2.96;
  const treeW = treeH * (treeKiss.width / treeKiss.height);
  const christmasTree = buildExtrudedCardstockMesh(treeKiss, grain, {
    width: treeW,
    height: treeH,
    thickness: 0.045,
    anchorBottom: true,
  });
  groundSys.placeOnGround(christmasTree, workshopGroup, {
    id: 'workshopFirTree',
    x: -0.04,
    z: -1.42,
    width: treeW * 0.55,
    depth: 0.45,
    indoor: true,
    tuck: 0.005,
  });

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
  starHalo.position.set(0.0, 2.82, 0.042);
  christmasTree.add(starHalo);

  hotspots.push({
    id: 'christmasTree',
    object: christmasTree,
    label: 'VIII · The Workshop Fir',
  });

  // --- Group B: Far-West Wall California Job Type-Case Cabinet (x = -2.52, z = -1.24) ---
  const typeCaseKiss = prepareKissCutCanvas(typeCaseImg, {
    maxSize: 640,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const typeH = 1.42;
  const typeW = typeH * (typeCaseKiss.width / typeCaseKiss.height);
  const typeCaseCabinet = buildExtrudedCardstockMesh(typeCaseKiss, grain, {
    width: typeW,
    height: typeH,
    thickness: 0.044,
    anchorBottom: true,
  });
  typeCaseCabinet.rotation.y = 0.36;
  groundSys.placeOnGround(typeCaseCabinet, workshopGroup, {
    id: 'typeCaseCabinet',
    x: -2.52,
    z: -1.24,
    width: typeW,
    depth: 0.42,
    indoor: true,
    tuck: 0.005,
  });

  // Curiosity #2: Sliding Type-Case Drawer + Compositor Mouse (hidden until triggered!)
  const slidingTypeDrawer = new THREE.Group();
  slidingTypeDrawer.position.set(0, 0.92, 0.03);
  slidingTypeDrawer.visible = false;
  const drawerBox = new THREE.Mesh(
    new THREE.BoxGeometry(typeW * 0.72, 0.11, 0.28),
    new THREE.MeshStandardMaterial({ color: '#9c683d', roughness: 0.92 }),
  );
  slidingTypeDrawer.add(drawerBox);
  const typeMouseKiss = prepareKissCutCanvas(drawPeekMouseCanvas('#28593a'), {
    maxSize: 180,
    marginPx: 4,
    isIsolatedOnWhite: false,
  });
  const typeMouseMesh = buildExtrudedCardstockMesh(typeMouseKiss, grain, {
    width: 0.28,
    height: 0.28,
    thickness: 0.016,
    gridRes: 32,
  });
  typeMouseMesh.position.set(0.06, 0.14, 0.08);
  typeMouseMesh.scale.setScalar(0.01);
  slidingTypeDrawer.add(typeMouseMesh);
  typeCaseCabinet.add(slidingTypeDrawer);
  curiosityTargets.push({ id: 'typeDrawerMouse', object: typeCaseCabinet });

  // --- Group C: Mezzanine Ladder Rabbit (x = -1.06, z = -1.02) & Scribe Desk Rabbit (x = -1.36, z = -0.22) ---
  const ladderKiss = prepareKissCutCanvas(rabbitLadderImg, {
    maxSize: 700,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const ladderH = 2.12;
  const ladderW = ladderH * (ladderKiss.width / ladderKiss.height);
  const rabbitLadder = buildExtrudedCardstockMesh(ladderKiss, grain, {
    width: ladderW,
    height: ladderH,
    thickness: 0.042,
    anchorBottom: true,
  });
  groundSys.placeOnGround(rabbitLadder, workshopGroup, {
    id: 'rabbitLadder',
    x: -1.06,
    z: -1.02,
    width: ladderW,
    depth: 0.36,
    indoor: true,
    tuck: 0.005,
  });

  const armKiss = prepareKissCutCanvas(drawLadderArmParcelCanvas(), {
    maxSize: 320,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const ladderArmPivot = new THREE.Group();
  ladderArmPivot.position.set(-0.94, -1.12, -0.94);
  const armMeshCard = buildExtrudedCardstockMesh(armKiss, grain, {
    width: 0.68,
    height: 0.68,
    thickness: 0.026,
    gridRes: 56,
  });
  armMeshCard.position.set(-0.14, 0.14, 0);
  ladderArmPivot.add(armMeshCard);
  workshopGroup.add(ladderArmPivot);

  hotspots.push({
    id: 'bunnyLadder',
    object: rabbitLadder,
    label: 'VI · The Type Cases & Ladder',
  });

  const deskKiss = prepareKissCutCanvas(rabbitDeskImg, {
    maxSize: 700,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const deskH = 1.68;
  const deskW = deskH * (deskKiss.width / deskKiss.height);
  const rabbitDesk = buildExtrudedCardstockMesh(deskKiss, grain, {
    width: deskW,
    height: deskH,
    thickness: 0.045,
    anchorBottom: true,
  });
  groundSys.placeOnGround(rabbitDesk, workshopGroup, {
    id: 'rabbitDesk',
    x: -1.36,
    z: -0.22,
    width: deskW,
    depth: 0.42,
    indoor: true,
    tuck: 0.005,
  });

  const handsKiss = prepareKissCutCanvas(drawDeskHandsRibbonCanvas(), {
    maxSize: 280,
    marginPx: 5,
    isIsolatedOnWhite: false,
  });
  const deskHandsGroup = buildExtrudedCardstockMesh(handsKiss, grain, {
    width: 0.42,
    height: 0.21,
    thickness: 0.020,
    gridRes: 48,
  });
  deskHandsGroup.position.set(-1.32, -1.58, -0.15);
  workshopGroup.add(deskHandsGroup);

  hotspots.push({
    id: 'bunnyDesk',
    object: rabbitDesk,
    label: "V · The Scribe's Proof",
  });

  const proofCanvas = document.createElement('canvas');
  proofCanvas.width = 512;
  proofCanvas.height = 340;
  paintBunnyProofCanvas(proofCanvas, initialCardConfig);

  const proofTexture = new THREE.CanvasTexture(proofCanvas);
  proofTexture.colorSpace = THREE.SRGBColorSpace;
  proofTexture.anisotropy = 4;
  const proofGrain = grain.getTiledGrain(1.4, 1.0);

  const bunnyProofCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.60, 0.40, 0.014),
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
  bunnyProofCard.position.set(-1.36, -1.56, -0.12);
  bunnyProofCard.rotation.x = -Math.PI * 0.42;
  bunnyProofCard.castShadow = true;
  workshopGroup.add(bunnyProofCard);

  const miniParcels: THREE.Object3D[] = [];
  const parcelPositions: Array<[number, number, number]> = [
    [-0.78, -0.16, 0.08],
    [-0.64, -0.06, -0.12],
    [-1.96, -0.18, -0.09],
  ];
  for (let i = 0; i < parcelPositions.length; i++) {
    const pKiss = prepareKissCutCanvas(drawMiniParcelCanvas((i % 3) as 0 | 1 | 2), {
      maxSize: 192,
      marginPx: 5,
      isIsolatedOnWhite: false,
    });
    const parcel = buildExtrudedCardstockMesh(pKiss, grain, {
      width: 0.28,
      height: 0.28,
      thickness: 0.024,
      gridRes: 32,
      anchorBottom: true,
    });
    const [px, pz, rot] = parcelPositions[i];
    parcel.position.set(px, WORKSHOP_FLOOR_Y - 0.004, pz);
    parcel.rotation.z = rot;
    parcel.visible = false;
    workshopGroup.add(parcel);
    miniParcels.push(parcel);
  }

  // --- Group D: Cast-Iron Printing Press + Live Proof Bed + Slamming Platen (x = +0.28, z = -0.16) ---
  const bearKiss = prepareKissCutCanvas(bearPressImg, {
    maxSize: 760,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const bearH = 1.84;
  const bearW = bearH * (bearKiss.width / bearKiss.height);
  const bearPress = buildExtrudedCardstockMesh(bearKiss, grain, {
    width: bearW,
    height: bearH,
    thickness: 0.046,
    anchorBottom: true,
  });
  groundSys.placeOnGround(bearPress, workshopGroup, {
    id: 'bearPress',
    x: 0.28,
    z: -0.16,
    width: bearW,
    depth: 0.46,
    indoor: true,
    tuck: 0.005,
  });

  const wheelKiss = prepareKissCutCanvas(drawPressFlywheelCanvas(), {
    maxSize: 320,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const pressFlywheel = buildExtrudedCardstockMesh(wheelKiss, grain, {
    width: 0.45,
    height: 0.45,
    thickness: 0.024,
    gridRes: 56,
  });
  pressFlywheel.position.set(0.54, -1.16, -0.09);
  workshopGroup.add(pressFlywheel);

  hotspots.push({
    id: 'pressBear',
    object: bearPress,
    label: 'VII · The Cast-Iron Press',
  });

  // 3D Press-Bed Proof Table & Hinged Slamming Iron Platen right on the press front!
  const pressBedGroup = new THREE.Group();
  pressBedGroup.position.set(0.66, -1.34, 0.14);
  pressBedGroup.rotation.set(0.62, -0.1, 0);
  workshopGroup.add(pressBedGroup);

  const bedSlab = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.032, 0.46),
    new THREE.MeshStandardMaterial({
      color: '#5a6a4a',
      roughness: 0.72,
      metalness: 0.22,
    }),
  );
  bedSlab.castShadow = true;
  bedSlab.receiveShadow = true;
  pressBedGroup.add(bedSlab);

  // Brass registration pins holding the live proof sheet on the press bed
  for (const px of [-0.25, 0.25]) {
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.022, 0.022), brassMat);
    pin.position.set(px, 0.024, 0.19);
    pressBedGroup.add(pin);
  }

  const liveProofCanvas = document.createElement('canvas');
  liveProofCanvas.width = 768;
  liveProofCanvas.height = 480;
  paintProgressivePostcardCanvas(liveProofCanvas, initialCardConfig, true);

  const liveProofTexture = new THREE.CanvasTexture(liveProofCanvas);
  liveProofTexture.colorSpace = THREE.SRGBColorSpace;
  liveProofTexture.anisotropy = 4;
  const cardGrain = grain.getTiledGrain(1.6, 1.1);

  const liveProofGeo = new THREE.BoxGeometry(0.62, 0.40, 0.014);
  liveProofGeo.rotateX(-Math.PI * 0.5);
  const liveProofMesh = new THREE.Mesh(liveProofGeo, [
    rawEdgeMat,
    rawEdgeMat,
    rawEdgeMat,
    rawEdgeMat,
    new THREE.MeshStandardMaterial({
      color: '#ded7c8',
      map: liveProofTexture,
      roughness: 0.96,
      metalness: 0.0,
      bumpMap: cardGrain.bumpMap,
      bumpScale: 0.026,
      roughnessMap: cardGrain.roughnessMap,
    }),
    rawEdgeMat,
  ]);
  liveProofMesh.position.set(0, 0.024, 0);
  liveProofMesh.castShadow = true;
  liveProofMesh.receiveShadow = true;
  pressBedGroup.add(liveProofMesh);

  // Hinged Cast-Iron Slamming Platen / Tympan Arm above the live proof bed!
  const pressPlatenPivot = new THREE.Group();
  pressPlatenPivot.position.set(0, 0.03, -0.22);
  // Open rest angle: folded well back (-1.38 rad) so the live proof sheet sits bright & unobstructed!
  pressPlatenPivot.rotation.x = -1.38;
  pressBedGroup.add(pressPlatenPivot);

  const platenPlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.024, 0.42),
    new THREE.MeshStandardMaterial({
      color: '#526243',
      roughness: 0.68,
      metalness: 0.25,
    }),
  );
  platenPlate.position.set(0, 0.015, 0.20);
  platenPlate.castShadow = true;
  pressPlatenPivot.add(platenPlate);

  const platenBrassHandle = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.028, 0.028),
    brassMat,
  );
  platenBrassHandle.position.set(0, 0.035, 0.38);
  pressPlatenPivot.add(platenBrassHandle);

  const proofHitMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.45, 0.62),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  proofHitMesh.position.set(0, 0.14, 0.04);
  pressBedGroup.add(proofHitMesh);

  hotspots.push({
    id: 'pressProofFinale',
    object: proofHitMesh,
    label: 'XII · Pull Final Postcard',
  });

  // Hero Finished Postcard (flies smoothly from the press bed right up to the camera at Finale!)
  const heroCardCanvas = document.createElement('canvas');
  heroCardCanvas.width = 960;
  heroCardCanvas.height = 600;
  paintGreetingCardCanvas(heroCardCanvas, initialCardConfig);

  const heroCardTexture = new THREE.CanvasTexture(heroCardCanvas);
  heroCardTexture.colorSpace = THREE.SRGBColorSpace;
  heroCardTexture.anisotropy = 4;

  const cameraHeroCard = new THREE.Mesh(
    new THREE.BoxGeometry(0.96, 0.61, 0.018),
    [
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      new THREE.MeshStandardMaterial({
        map: heroCardTexture,
        roughness: 0.92,
        metalness: 0.0,
        bumpMap: cardGrain.bumpMap,
        bumpScale: 0.022,
        roughnessMap: cardGrain.roughnessMap,
        emissiveMap: heroCardTexture,
        emissive: new THREE.Color('#fff9ee'),
        emissiveIntensity: 0.48,
      }),
      rawEdgeMat,
    ],
  );
  cameraHeroCard.visible = false;
  cameraHeroCard.castShadow = true;
  root.add(cameraHeroCard);

  // --- Group E: Printer's Ink-Pot Taboret (x = +1.18, z = -1.04 — clear gap behind press!) ---
  const inkPotKiss = prepareKissCutCanvas(drawInkPotTaboretCanvas(), {
    maxSize: 440,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const inkH = 1.04;
  const inkW = inkH * (inkPotKiss.width / inkPotKiss.height);
  const inkPotTaboret = buildExtrudedCardstockMesh(inkPotKiss, grain, {
    width: inkW,
    height: inkH,
    thickness: 0.038,
    anchorBottom: true,
  });
  groundSys.placeOnGround(inkPotTaboret, workshopGroup, {
    id: 'inkPotTaboret',
    x: 1.18,
    z: -1.04,
    width: inkW,
    depth: 0.34,
    indoor: true,
    tuck: 0.005,
  });

  // Curiosity #4: Popping Crimson Ink Cork & Berry Ink Droplets
  const poppingCorkMesh = new THREE.Group();
  const corkBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.042, 0.034, 0.075, 10),
    new THREE.MeshStandardMaterial({ color: '#c4905c', roughness: 0.88 }),
  );
  poppingCorkMesh.add(corkBody);
  const inkDropMat = new THREE.MeshStandardMaterial({
    color: '#9c2c24',
    emissive: new THREE.Color('#6b1812'),
    emissiveIntensity: 0.35,
    roughness: 0.5,
  });
  for (const [dx, dy] of [
    [-0.045, -0.06],
    [0.04, -0.045],
    [0.0, -0.095],
  ]) {
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), inkDropMat);
    drop.position.set(dx, dy, 0.01);
    poppingCorkMesh.add(drop);
  }
  poppingCorkMesh.position.set(-0.14, inkH + 0.03, 0.04);
  poppingCorkMesh.visible = false;
  inkPotTaboret.add(poppingCorkMesh);
  curiosityTargets.push({ id: 'inkPotCork', object: inkPotTaboret });

  // --- Group F: Binder's Counter (x = +1.76, z = -0.32) & East Wall Paper Ream Stacks (x = +2.54, z = -1.24) ---
  const counterKiss = prepareKissCutCanvas(drawRightGiftCounterCanvas(), {
    maxSize: 560,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const counterH = 1.20;
  const counterW = counterH * (counterKiss.width / counterKiss.height);
  const rightCounter = buildExtrudedCardstockMesh(counterKiss, grain, {
    width: counterW,
    height: counterH,
    thickness: 0.042,
    anchorBottom: true,
  });
  groundSys.placeOnGround(rightCounter, workshopGroup, {
    id: 'rightGiftCounter',
    x: 1.76,
    z: -0.32,
    width: counterW,
    depth: 0.38,
    indoor: true,
    tuck: 0.005,
  });

  hotspots.push({
    id: 'rightCounter',
    object: rightCounter,
    label: "IX · The Binder's Counter",
  });

  const reamKiss = prepareKissCutCanvas(drawPaperReamStackCanvas(), {
    maxSize: 420,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const reamH = 0.96;
  const reamW = reamH * (reamKiss.width / reamKiss.height);
  const paperReamStack = buildExtrudedCardstockMesh(reamKiss, grain, {
    width: reamW,
    height: reamH,
    thickness: 0.042,
    anchorBottom: true,
  });
  paperReamStack.rotation.y = -0.34;
  groundSys.placeOnGround(paperReamStack, workshopGroup, {
    id: 'paperReamStack',
    x: 2.54,
    z: -1.24,
    width: reamW,
    depth: 0.40,
    indoor: true,
    tuck: 0.005,
  });

  // Curiosity #5: Dormouse peeking from top of cotton paper reams
  const dormouseKiss = prepareKissCutCanvas(drawPeekMouseCanvas('#8c2a23'), {
    maxSize: 180,
    marginPx: 4,
    isIsolatedOnWhite: false,
  });
  const dormouseMesh = buildExtrudedCardstockMesh(dormouseKiss, grain, {
    width: 0.30,
    height: 0.30,
    thickness: 0.018,
    gridRes: 32,
  });
  dormouseMesh.position.set(0, reamH - 0.04, 0.03);
  dormouseMesh.scale.setScalar(0.01);
  paperReamStack.add(dormouseMesh);
  curiosityTargets.push({ id: 'paperReamDormouse', object: paperReamStack });

  // --- Group G: Overhead Drying Line of Prints (y ≈ +0.34, z = -0.68 — high & airy!) ---
  const twineCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.35, 0.42, -0.68),
    new THREE.Vector3(-1.15, 0.31, -0.68),
    new THREE.Vector3(0.0, 0.27, -0.68),
    new THREE.Vector3(1.15, 0.31, -0.68),
    new THREE.Vector3(2.35, 0.42, -0.68),
  ]);
  const twineMesh = new THREE.Mesh(
    new THREE.TubeGeometry(twineCurve, 24, 0.008, 6, false),
    new THREE.MeshStandardMaterial({ color: '#c4ad8a', roughness: 0.95 }),
  );
  workshopGroup.add(twineMesh);

  const dryingPrints: THREE.Group[] = [];
  for (let i = 0; i < 5; i++) {
    const u = (i + 1) / 6;
    const pt = twineCurve.getPointAt(u);
    const pivot = new THREE.Group();
    pivot.position.copy(pt);

    const pKiss = prepareKissCutCanvas(drawDryingPrintCanvas(i), {
      maxSize: 220,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const sheet = buildExtrudedCardstockMesh(pKiss, grain, {
      width: 0.28,
      height: 0.37,
      thickness: 0.012,
      gridRes: 32,
    });
    sheet.position.y = -0.17;
    pivot.add(sheet);
    workshopGroup.add(pivot);
    dryingPrints.push(pivot);
    curiosityTargets.push({ id: 'dryingPrintsDraft', object: sheet });
  }

  // --- Group H: 3 Hanging Brass & Enamel Workshop Pendant Lamps (y = 1.28 -> 0.40, z = -0.32) ---
  const pendantLamps: THREE.Group[] = [];
  const enamelShadeMat = new THREE.MeshStandardMaterial({
    color: '#254a34',
    roughness: 0.55,
    metalness: 0.2,
    side: THREE.DoubleSide,
  });
  for (const lx of [-1.14, 0.06, 1.22]) {
    const lampPivot = new THREE.Group();
    lampPivot.position.set(lx, 1.28, -0.32);

    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.78, 6),
      ironMat,
    );
    cord.position.y = -0.39;
    lampPivot.add(cord);

    const brassNeck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.032, 0.06, 10),
      brassMat,
    );
    brassNeck.position.y = -0.77;
    lampPivot.add(brassNeck);

    const coneShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.12, 16, 1, true),
      enamelShadeMat,
    );
    coneShade.position.y = -0.84;
    lampPivot.add(coneShade);

    const pBulbMat = new THREE.MeshStandardMaterial({
      color: '#4a351e',
      emissive: new THREE.Color('#ffcb6b'),
      emissiveIntensity: 0,
      roughness: 0.3,
    });
    lighting.registerPendantBulb(pBulbMat);

    const pBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), pBulbMat);
    pBulb.position.y = -0.88;
    lampPivot.add(pBulb);

    const lampHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.75, 0.45),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    lampHit.position.y = -0.58;
    lampPivot.add(lampHit);
    curiosityTargets.push({ id: 'pendantLampSwing', object: lampHit });

    workshopGroup.add(lampPivot);
    pendantLamps.push(lampPivot);
  }

  // =========================================================================
  // 6. FOREGROUND COURTYARD PROPS (WAVE 4 HINGE + EXACT GROUND CONTACT!)
  // =========================================================================
  const foregroundHingePivots: THREE.Group[] = [];
  const makeForegroundHingedSlot = (fx: number, fz: number) => {
    const anchor = new THREE.Group();
    anchor.position.set(fx, SNOW_FLOOR_Y, fz);
    const pivot = new THREE.Group();
    anchor.add(pivot);
    const localOffset = new THREE.Group();
    localOffset.position.set(-fx, -SNOW_FLOOR_Y, -fz);
    pivot.add(localOffset);
    root.add(anchor);
    foregroundHingePivots.push(pivot);
    return localOffset;
  };

  // Flanking Outer Watercolor Pine Trees (x = ±2.86, z = 0.88)
  const outerTree0 = prepareKissCutCanvas(drawOuterPineTreeCanvas(0), {
    maxSize: 640,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const leftOuterTree = buildExtrudedCardstockMesh(outerTree0, grain, {
    width: 1.38,
    height: 2.16,
    thickness: 0.045,
    anchorBottom: true,
  });
  const leftTreeSlot = makeForegroundHingedSlot(-2.86, 0.88);
  groundSys.placeOnGround(leftOuterTree, leftTreeSlot, {
    id: 'leftOuterPineTree',
    x: -2.86,
    z: 0.88,
    width: 0.95,
    depth: 0.48,
    indoor: false,
    tuck: 0.008,
    driftHeight: 0.09,
  });

  // Curiosity #11: Red Squirrel darting out from left outer pine bough!
  const squirrelKiss = prepareKissCutCanvas(drawCuriosityVignetteCanvas('squirrel'), {
    maxSize: 200,
    marginPx: 4,
    isIsolatedOnWhite: false,
  });
  const pineSquirrelMesh = buildExtrudedCardstockMesh(squirrelKiss, grain, {
    width: 0.42,
    height: 0.42,
    thickness: 0.02,
    gridRes: 36,
  });
  pineSquirrelMesh.position.set(0.32, 0.95, 0.06);
  pineSquirrelMesh.scale.setScalar(0.01);
  leftOuterTree.add(pineSquirrelMesh);
  curiosityTargets.push({ id: 'pineSquirrel', object: leftOuterTree });

  const outerTree1 = prepareKissCutCanvas(drawOuterPineTreeCanvas(1), {
    maxSize: 640,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const rightOuterTree = buildExtrudedCardstockMesh(outerTree1, grain, {
    width: 1.38,
    height: 2.16,
    thickness: 0.045,
    anchorBottom: true,
  });
  const rightTreeSlot = makeForegroundHingedSlot(2.86, 0.88);
  groundSys.placeOnGround(rightOuterTree, rightTreeSlot, {
    id: 'rightOuterPineTree',
    x: 2.86,
    z: 0.88,
    width: 0.95,
    depth: 0.48,
    indoor: false,
    tuck: 0.008,
    driftHeight: 0.09,
  });

  // Royal Mail Postbox + Persistent "Send a card" Tag Anchor (x = -3.48, z = 1.62 — completely unobstructed!)
  const postboxKiss = prepareKissCutCanvas(postboxImg, {
    maxSize: 640,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const postboxH = 1.52;
  const postboxW = postboxH * (postboxKiss.width / postboxKiss.height);
  const postboxGroup = buildExtrudedCardstockMesh(postboxKiss, grain, {
    width: postboxW,
    height: postboxH,
    thickness: 0.045,
    anchorBottom: true,
  });
  postboxGroup.rotation.y = 0.22;
  const postboxSlot = makeForegroundHingedSlot(-3.48, 1.62);
  const { groundY: pbGroundY } = groundSys.placeOnGround(postboxGroup, postboxSlot, {
    id: 'royalMailPostbox',
    x: -3.48,
    z: 1.62,
    width: postboxW * 0.92,
    depth: 0.44,
    indoor: false,
    tuck: 0.008,
    driftHeight: 0.092,
  });
  const postboxBaseY = pbGroundY - 0.008;

  const postboxTagAnchor = new THREE.Object3D();
  postboxTagAnchor.position.set(0.24, postboxH * 0.62, 0.06);
  postboxGroup.add(postboxTagAnchor);

  hotspots.push({
    id: 'postbox',
    object: postboxGroup,
    label: 'II · Royal Mail · Send a Card',
  });

  // London Snowman + Polite Top-Hat Curiosity (x = +3.95, z = 1.22)
  const snowmanKiss = prepareKissCutCanvas(snowmanImg, {
    maxSize: 640,
    marginPx: 6,
    isIsolatedOnWhite: true,
  });
  const snowmanH = 1.58;
  const snowmanW = snowmanH * (snowmanKiss.width / snowmanKiss.height);
  const snowmanGroup = buildExtrudedCardstockMesh(snowmanKiss, grain, {
    width: snowmanW,
    height: snowmanH,
    thickness: 0.045,
    anchorBottom: true,
  });
  snowmanGroup.rotation.y = -0.22;
  const snowmanSlot = makeForegroundHingedSlot(3.95, 1.22);
  const { groundY: smGroundY } = groundSys.placeOnGround(snowmanGroup, snowmanSlot, {
    id: 'londonSnowman',
    x: 3.95,
    z: 1.22,
    width: snowmanW * 0.78,
    depth: 0.44,
    indoor: false,
    tuck: 0.008,
    driftHeight: 0.092,
  });
  const snowmanBaseY = smGroundY - 0.008;

  hotspots.push({
    id: 'snowman',
    object: snowmanGroup,
    label: 'XI · The London Snowman',
  });

  // Curiosity #10: Separate Click Zone on Snowman's Top-Hat (upper 28% of snowman)
  // revealing a tiny paper-cut winter robin hopping up from behind the felt crown!
  const hatRobinMesh = buildExtrudedCardstockMesh(wrenKiss, grain, {
    width: 0.28,
    height: 0.28,
    thickness: 0.016,
    gridRes: 28,
  });
  hatRobinMesh.position.set(-0.08, snowmanH * 0.91, 0.045);
  hatRobinMesh.scale.setScalar(0.01);
  snowmanGroup.add(hatRobinMesh);

  const snowmanHatHit = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.36, 0.36),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  snowmanHatHit.position.set(-0.06, snowmanH * 0.88, 0.05);
  snowmanGroup.add(snowmanHatHit);
  curiosityTargets.push({ id: 'snowmanTopHat', object: snowmanHatHit });

  // =========================================================================
  // 7. FLYING ENVELOPES + INCOMING ORDER DISPATCH ENVELOPE
  // =========================================================================
  const envelopeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.45, -1.24, -0.04),
    new THREE.Vector3(0.18, -0.62, -0.18),
    new THREE.Vector3(-0.72, -0.04, -0.58),
    new THREE.Vector3(0.05, 0.42, -0.86),
    new THREE.Vector3(0.86, 0.18, -0.68),
    new THREE.Vector3(0.28, -0.32, -0.34),
  ]);

  const flyingEnvKiss = prepareKissCutCanvas(drawEnvelopeBodyCanvas(), {
    maxSize: 280,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });

  const flyingEnvelopes: FlyingEnvelopeItem[] = [];
  const flyCount = 8;
  for (let i = 0; i < flyCount; i++) {
    const envMesh = buildExtrudedCardstockMesh(flyingEnvKiss, grain, {
      width: 0.32,
      height: 0.22,
      thickness: 0.015,
      gridRes: 32,
    });
    workshopGroup.add(envMesh);
    flyingEnvelopes.push({
      mesh: envMesh,
      phaseOffset: i / flyCount,
      tiltSeed: (i * 1.37) % (Math.PI * 2),
    });
  }

  // Incoming Postcard Order Envelope (flutters down into the shop at the start!)
  const incomingOrderEnvelope = buildExtrudedCardstockMesh(flyingEnvKiss, grain, {
    width: 0.44,
    height: 0.30,
    thickness: 0.018,
    gridRes: 32,
  });
  incomingOrderEnvelope.visible = false;
  root.add(incomingOrderEnvelope);

  const orderArrivalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-5.6, 2.2, 2.8),
    new THREE.Vector3(-3.8, 0.35, 1.9),
    new THREE.Vector3(-1.4, -0.55, 1.15),
    new THREE.Vector3(0.48, -1.18, 0.24),
  ]);

  const postboxMailMesh = buildExtrudedCardstockMesh(flyingEnvKiss, grain, {
    width: 0.44,
    height: 0.29,
    thickness: 0.018,
    gridRes: 32,
  });
  postboxMailMesh.visible = false;
  root.add(postboxMailMesh);

  // =========================================================================
  // 8. BUILD 12-STAGE UNFOLDING POP-UP VILLAGE AROUND THE WORKSHOP
  // =========================================================================
  const village = await buildVillageWorld(root, grain, groundSys, lighting);
  curiosityTargets.push(...village.curiosityTargets);

  // =========================================================================
  // 8b. WINTERLIGHT v4: EAST-WALL ADVENT CALENDAR, 25 ADDITIONS & REPLY WINDOWS
  // =========================================================================
  const initAdventState = getAdventState();
  const adventCalendar = buildAdventCalendar(
    workshopGroup,
    grain,
    initAdventState.today,
    initAdventState.inSeason,
  );
  const adventAdditions = await buildAdventAdditions(
    root,
    workshopGroup,
    village,
    grain,
    groundSys,
    lighting,
    {
      postboxGroup,
      postboxHeight: postboxH,
      leftOuterTree,
      rightOuterTree,
      wrenKiss,
      isMobileTier,
    },
  );
  const replyWindows = buildReplyWindows(village.adventHosts, grain);
  if (isMobileTier) {
    replyWindows.disableShadows();
  }

  // Pool for Christmas Eve sleigh chimney parcel drops
  const chimneyDropPool: Array<{
    mesh: THREE.Object3D;
    from: THREE.Vector3;
    to: THREE.Vector3;
    age: number;
    active: boolean;
    burstDone: boolean;
  }> = [];
  for (let i = 0; i < 6; i++) {
    const pKiss = prepareKissCutCanvas(drawMiniParcelCanvas((i % 3) as 0 | 1 | 2), {
      maxSize: 180,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const pMesh = buildExtrudedCardstockMesh(pKiss, grain, {
      width: 0.24,
      height: 0.24,
      thickness: 0.02,
      gridRes: 24,
    });
    pMesh.visible = false;
    root.add(pMesh);
    chimneyDropPool.push({
      mesh: pMesh,
      from: new THREE.Vector3(),
      to: new THREE.Vector3(),
      age: 0,
      active: false,
      burstDone: false,
    });
  }

  const triggerChimneyParcelDrop = (fromPos: THREE.Vector3, chimneyTop: THREE.Vector3) => {
    const slot = chimneyDropPool.find((d) => !d.active) ?? chimneyDropPool[0];
    slot.from.copy(fromPos);
    slot.to.copy(chimneyTop);
    slot.age = 0;
    slot.active = true;
    slot.burstDone = false;
    slot.mesh.visible = true;
    slot.mesh.position.copy(fromPos);
    slot.mesh.scale.setScalar(1);
  };

  // =========================================================================
  // 9. SINGLE-DRAW-CALL INSTANCED SNOWFALL + REUSABLE BURST PARTICLE POOL
  // =========================================================================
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
    opacity: 1,
    depthWrite: false,
  });
  const flakeCount = isMobileTier ? 95 : 150;
  const snowInst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), flakeMat, flakeCount);
  snowInst.frustumCulled = false;
  root.add(snowInst);

  let sSeed = 202612;
  const sRand = () => {
    sSeed = (sSeed * 1664525 + 1013904223) >>> 0;
    return sSeed / 4294967296;
  };

  const snowData = new Float32Array(flakeCount * 8);
  for (let i = 0; i < flakeCount; i++) {
    const o = i * 8;
    snowData[o] = (sRand() - 0.5) * 26.0; // baseX
    snowData[o + 1] = -2.2 + sRand() * 9.5; // startY
    snowData[o + 2] = -8.5 + sRand() * 15.5; // z
    snowData[o + 3] = 0.04 + sRand() * 0.068; // size
    snowData[o + 4] = 0.45 + sRand() * 0.65; // fallSpeed
    snowData[o + 5] = 0.15 + sRand() * 0.25; // swayAmp
    snowData[o + 6] = 0.8 + sRand() * 1.1; // swayFreq
    snowData[o + 7] = sRand() * Math.PI * 2; // phase
  }

  const _snowDummy = new THREE.Object3D();
  const updateSnowfall = (t: number) => {
    if (!snowInst.visible) return;
    const topY = 6.6;
    const spanY = 9.0;
    for (let i = 0; i < flakeCount; i++) {
      const o = i * 8;
      const rawY = snowData[o + 1] - t * snowData[o + 4];
      const wrappedY = topY - (((topY - rawY) % spanY + spanY) % spanY);
      _snowDummy.position.set(
        snowData[o] + Math.sin(t * snowData[o + 6] + snowData[o + 7]) * snowData[o + 5],
        wrappedY,
        snowData[o + 2],
      );
      _snowDummy.rotation.set(0, 0, t * 0.6 + snowData[o + 7]);
      _snowDummy.scale.setScalar(snowData[o + 3]);
      _snowDummy.updateMatrix();
      snowInst.setMatrixAt(i, _snowDummy.matrix);
    }
    snowInst.instanceMatrix.needsUpdate = true;
  };

  // Burst Particle Pool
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
  for (let i = 0; i < 40; i++) {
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
      p.life = 0.8 + Math.random() * 0.55;
      p.spin = (Math.random() - 0.5) * 7.0;
      p.mesh.material = kind === 'star' ? starBurstMat : snowBurstMat;
      p.mesh.position.copy(origin);
      p.mesh.position.x += (Math.random() - 0.5) * 0.25;
      p.mesh.position.y += (Math.random() - 0.5) * 0.2;
      p.mesh.scale.setScalar(kind === 'star' ? 0.8 : 0.65);
      p.vel.set(
        (Math.random() - 0.5) * 2.2,
        1.0 + Math.random() * 1.9,
        (Math.random() - 0.5) * 1.4,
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

    for (const d of chimneyDropPool) {
      if (!d.active) continue;
      d.age += dt;
      const u = Math.min(1, d.age / 0.8);
      d.mesh.position.lerpVectors(d.from, d.to, u * u);
      d.mesh.position.y += Math.sin(u * Math.PI) * 0.35;
      d.mesh.rotation.z = Math.sin(u * Math.PI * 2) * 0.25;
      if (u > 0.72) {
        const s = 1 - (u - 0.72) / 0.28;
        d.mesh.scale.setScalar(Math.max(0.01, s));
        if (!d.burstDone) {
          d.burstDone = true;
          spawnBurst(d.to, 'star', 8);
        }
      }
      if (u >= 1) {
        d.active = false;
        d.mesh.visible = false;
      }
    }
  };

  // =========================================================================
  // 10. WORKSHOP CURIOSITIES & DYNAMIC TEXTURE UPDATERS
  // =========================================================================
  const updateWorkshopCuriosities = (
    t: number,
    curiosityTimers: Record<CuriosityId, number>,
  ) => {
    // 1. Pediment wreath wren
    const wrRem = curiosityTimers.wreathWren ?? 0;
    if (wrRem > 0) {
      const p = Math.sin((1 - wrRem / 2.2) * Math.PI);
      wreathWrenMesh.scale.setScalar(Math.max(0.01, p));
      wreathWrenMesh.position.z = 0.61 + p * 0.14;
      wreathWrenMesh.rotation.z = Math.sin(t * 10) * 0.16;
    } else {
      wreathWrenMesh.scale.setScalar(0.01);
    }

    // 2. Type-case sliding drawer & mouse
    const tdRem = curiosityTimers.typeDrawerMouse ?? 0;
    if (tdRem > 0) {
      const p = Math.sin((1 - tdRem / 2.4) * Math.PI);
      slidingTypeDrawer.visible = true;
      slidingTypeDrawer.position.z = -0.06 + p * 0.28;
      typeMouseMesh.scale.setScalar(Math.max(0.01, p));
    } else {
      slidingTypeDrawer.visible = false;
      slidingTypeDrawer.position.z = -0.06;
      typeMouseMesh.scale.setScalar(0.01);
    }

    // 3. Drying prints overhead draught wave
    const dpRem = curiosityTimers.dryingPrintsDraft ?? 0;
    dryingPrints.forEach((piv, idx) => {
      if (dpRem > 0) {
        const p = 1 - dpRem / 2.2;
        piv.rotation.x = Math.sin(p * Math.PI * 3 - idx * 0.6) * 0.55 * (1 - p * 0.4);
        piv.rotation.z = Math.sin(p * Math.PI * 2 + idx) * 0.18;
      } else {
        piv.rotation.x = Math.sin(t * 1.4 + idx * 0.7) * 0.04;
        piv.rotation.z = Math.sin(t * 1.1 + idx * 0.9) * 0.025;
      }
    });

    // 4. Ink-pot popping cork
    const ipRem = curiosityTimers.inkPotCork ?? 0;
    if (ipRem > 0) {
      const p = 1 - ipRem / 2.0;
      poppingCorkMesh.visible = true;
      poppingCorkMesh.position.y = inkH + 0.02 + Math.sin(p * Math.PI) * 0.34;
      poppingCorkMesh.rotation.z = p * Math.PI * 4;
    } else {
      poppingCorkMesh.visible = false;
    }

    // 5. Paper ream dormouse
    const prRem = curiosityTimers.paperReamDormouse ?? 0;
    if (prRem > 0) {
      const p = Math.sin((1 - prRem / 2.4) * Math.PI);
      dormouseMesh.scale.setScalar(Math.max(0.01, p));
      dormouseMesh.position.y = reamH - 0.04 + p * 0.2;
    } else {
      dormouseMesh.scale.setScalar(0.01);
    }

    // 6. Swinging enamel pendant lamps
    const plRem = curiosityTimers.pendantLampSwing ?? 0;
    pendantLamps.forEach((lamp, idx) => {
      if (plRem > 0) {
        const p = 1 - plRem / 2.8;
        lamp.rotation.z = Math.sin(p * Math.PI * 4 + idx * 0.5) * 0.38 * (1 - p * 0.5);
      } else {
        lamp.rotation.z = Math.sin(t * 1.1 + idx * 0.8) * 0.02;
      }
    });

    // 7. Printing-house chimney smoke puffs
    const chRem = curiosityTimers.chimneySmokeRings ?? 0;
    if (chRem > 0) {
      const p = 1 - chRem / 2.6;
      chimneyPuffs.forEach((pm, idx) => {
        const lp = p * 1.4 - idx * 0.14;
        if (lp > 0 && lp < 1) {
          pm.visible = true;
          pm.position.set(
            -2.38 + Math.sin(lp * 5 + idx) * 0.16,
            2.1 + lp * 1.35,
            -0.45,
          );
          pm.scale.setScalar((0.6 + lp * 1.2) * (1 - lp * 0.7));
        } else {
          pm.visible = false;
        }
      });
    } else {
      for (const pm of chimneyPuffs) pm.visible = false;
    }

    // 9. Wishing star pinwheel & shooting comet
    const wsRem = curiosityTimers.wishingStar ?? 0;
    if (wsRem > 0) {
      const p = 1 - wsRem / 2.2;
      cometMesh.visible = true;
      cometMesh.position.set(
        THREE.MathUtils.lerp(6.8, -2.2, p),
        3.25 + Math.sin(p * Math.PI) * 0.85,
        -10.1,
      );
      cometHead.rotation.z = -p * Math.PI * 6;
      cometMesh.scale.setScalar(Math.max(0.05, Math.sin(p * Math.PI) * 1.18));
    } else {
      cometMesh.visible = false;
    }

    // 10. Snowman top-hat hidden winter robin
    const shRem = curiosityTimers.snowmanTopHat ?? 0;
    if (shRem > 0) {
      const p = Math.sin((1 - shRem / 2.2) * Math.PI);
      hatRobinMesh.scale.setScalar(Math.max(0.01, p));
      hatRobinMesh.position.y = snowmanH * 0.91 + p * 0.18;
      hatRobinMesh.rotation.z = Math.sin(t * 11) * 0.18;
    } else {
      hatRobinMesh.scale.setScalar(0.01);
    }

    // 11. Pine-bough red squirrel
    const psRem = curiosityTimers.pineSquirrel ?? 0;
    if (psRem > 0) {
      const p = Math.sin((1 - psRem / 2.2) * Math.PI);
      pineSquirrelMesh.scale.setScalar(Math.max(0.01, p));
      pineSquirrelMesh.position.x = 0.25 + p * 0.28;
    } else {
      pineSquirrelMesh.scale.setScalar(0.01);
    }
  };

  let lastRenderedRecipient = initialCardConfig.recipient;

  const updateGreetingCardTexture = (config: CardConfig) => {
    paintProgressivePostcardCanvas(liveProofCanvas, config, true);
    liveProofTexture.needsUpdate = true;

    paintGreetingCardCanvas(heroCardCanvas, config);
    heroCardTexture.needsUpdate = true;

    paintBunnyProofCanvas(proofCanvas, config);
    proofTexture.needsUpdate = true;

    if (config.recipient !== lastRenderedRecipient && ornamentTexture) {
      lastRenderedRecipient = config.recipient;
      paintPersonalOrnamentCanvas(ornamentSourceCanvas, config.recipient);
      const updatedOrnKiss = prepareKissCutCanvas(ornamentSourceCanvas, {
        maxSize: 280,
        marginPx: 6,
        isIsolatedOnWhite: false,
        trimToVisible: false,
      });
      const oCtx = ornamentCanvas.getContext('2d')!;
      oCtx.clearRect(0, 0, ornamentCanvas.width, ornamentCanvas.height);
      oCtx.drawImage(
        updatedOrnKiss,
        0,
        0,
        ornamentCanvas.width,
        ornamentCanvas.height,
      );
      ornamentTexture.needsUpdate = true;
    }
  };

  const updatePosterEdition = (edition: 0 | 1 | 2) => {
    if (!posterTexture) return;
    paintSantaPosterCanvas(posterSourceCanvas, edition);
    const updatedKiss = prepareKissCutCanvas(posterSourceCanvas, {
      maxSize: 560,
      marginPx: 8,
      isIsolatedOnWhite: false,
      trimToVisible: false,
    });
    const ctx = posterCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, posterCanvas.width, posterCanvas.height);
    ctx.drawImage(updatedKiss, 0, 0, posterCanvas.width, posterCanvas.height);
    posterTexture.needsUpdate = true;
  };

  const setOpeningVisuals: WorkshopSceneHandles['setOpeningVisuals'] = ({
    pageOpacity,
    inkReveal,
    washReveal,
    waveWorkshop,
    waveForeground,
    snowOpacity,
    orderArrivalProgress,
  }) => {
    if (pageOpacity > 0.005) {
      openingBookGroup.visible = true;
      blankPageMat.opacity = pageOpacity;
      inkPageMat.opacity = inkReveal * pageOpacity;
      washPageMat.opacity = washReveal * pageOpacity;
      snowGround.visible = pageOpacity < 0.92;
    } else {
      openingBookGroup.visible = false;
      snowGround.visible = true;
    }

    applyHingeFold(workshopHingePivot, waveWorkshop);
    for (const fgPiv of foregroundHingePivots) {
      applyHingeFold(fgPiv, waveForeground);
    }

    snowInst.visible = snowOpacity > 0.02;
    flakeMat.opacity = snowOpacity;

    if (orderArrivalProgress > 0.01 && orderArrivalProgress < 0.99) {
      incomingOrderEnvelope.visible = true;
      orderArrivalCurve.getPointAt(orderArrivalProgress, incomingOrderEnvelope.position);
      incomingOrderEnvelope.rotation.set(
        Math.sin(orderArrivalProgress * 8) * 0.3,
        orderArrivalProgress * Math.PI * 1.4,
        Math.cos(orderArrivalProgress * 6) * 0.25,
      );
      incomingOrderEnvelope.scale.setScalar(1 - orderArrivalProgress * 0.25);
    } else {
      incomingOrderEnvelope.visible = false;
    }
  };

  return {
    root,
    lighting,
    village,
    adventCalendar,
    adventAdditions,
    replyWindows,
    groundRegistry: groundSys.registry,
    openingBookGroup,
    setOpeningVisuals,
    deskHandsGroup,
    ladderArmPivot,
    pressFlywheel,
    pressPlatenPivot,
    liveProofMesh,
    cameraHeroCard,
    personalOrnamentMesh,
    postboxTagAnchor,
    flyingEnvelopes,
    envelopeCurve,
    leftOuterTree,
    rightOuterTree,
    christmasTree,
    treeFairyBulbs,
    cheerGarlandBulbs,
    treeStarHaloMat,
    atticOwl,
    atticCat,
    santaPosterMesh,
    bunnyProofCard,
    bunnyDeskGroup: rabbitDesk,
    bunnyLadderGroup: rabbitLadder,
    bearPressGroup: bearPress,
    rightCounterGroup: rightCounter,
    miniParcels,
    postboxGroup,
    postboxBaseY,
    postboxMailMesh,
    snowmanGroup,
    snowmanBaseY,
    skyMoon,
    skyStars,
    santaSleigh,
    hotspots,
    curiosityTargets,
    updateSnowfall,
    updateWorkshopCuriosities,
    spawnBurst,
    updateBursts,
    updateGreetingCardTexture,
    updatePosterEdition,
    triggerChimneyParcelDrop,
  };
}
