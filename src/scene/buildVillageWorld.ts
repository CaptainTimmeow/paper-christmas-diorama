import * as THREE from 'three';
import type { PaperGrainSet } from '../textures/paperTextures';
import {
  buildExtrudedCardstockMesh,
  loadImage,
  prepareKissCutCanvas,
} from '../geometry/cardstockBuilder';
import {
  drawCuriosityVignetteCanvas,
  drawSkatingPondCanvas,
  drawTobogganSledgerCanvas,
  drawWinterBirchCanvas,
} from '../textures/villageArt';
import { drawHollyWreathCanvas } from '../textures/adventArt';
import { drawOuterPineTreeCanvas } from '../textures/workshopArt';
import {
  getSnowSurfaceY,
  SNOW_FLOOR_Y,
  type GroundContactSystem,
} from './terrain';
import type { LightingHandles } from './lightingDirector';
import type { CuriosityId } from '../state/curiosities';

export interface CuriosityTarget {
  id: CuriosityId;
  object: THREE.Object3D;
}

export interface BuildingHostHandle {
  group: THREE.Group;
  width: number;
  height: number;
  momentIndex: number;
  pivot: THREE.Group;
}

export interface AdventHostsHandle {
  bakery: BuildingHostHandle;
  clockhouse: BuildingHostHandle;
  toymaker: BuildingHostHandle;
  chapel: BuildingHostHandle;
  kioskPivot: THREE.Group;
  pondPivot: THREE.Group;
  hillsHinge: THREE.Group;
  hillsMomentGroup: THREE.Group;
  foxMomentGroup: THREE.Group;
  foxImg: HTMLImageElement;
}

export interface VillageWorldHandles {
  horizonHillsHinge: THREE.Group;
  streetKerbsHinge: THREE.Group;
  momentPieces: THREE.Group[]; // length 12 (Moments I..XII)
  curiosityTargets: CuriosityTarget[];
  adventHosts: AdventHostsHandle;
  setExtraMailCarVisible: (visible: boolean) => void;
  setPieceUnfold: (momentIndex: number, factor: number) => void;
  setHorizonFold: (factor: number) => void;
  setStreetKerbsFold: (factor: number) => void;
  setTrainPhase: (phase: number) => void;
  getLocomotiveWorldPosition: (out: THREE.Vector3) => THREE.Vector3;
  updateVillageAnimations: (
    t: number,
    dt: number,
    curiosityTimers: Record<CuriosityId, number>,
    freezeTrack?: boolean,
  ) => void;
}

/**
 * Evaluates a point and tangent along the foreground stadium-oval railway loop:
 * Two straight segments x in [-5.4, +5.4] at z = 2.22 (back) and z = 5.42 (front),
 * joined by semicircles of radius R = 1.60 centered at (±5.4, 3.82).
 */
function sampleTrainTrack(
  uRaw: number,
  outPos: THREE.Vector3,
  outTangent: THREE.Vector3,
): void {
  const u = ((uRaw % 1) + 1) % 1;
  const straightLen = 10.8;
  const R = 1.6;
  const arcLen = Math.PI * R;
  const totalLen = 2 * straightLen + 2 * arcLen;
  const s = u * totalLen;
  const cz = 3.82;
  const hx = 5.4;

  if (s < straightLen) {
    // Front straight: left (-hx) -> right (+hx) at z = cz + R
    const f = s / straightLen;
    outPos.set(-hx + f * straightLen, SNOW_FLOOR_Y + 0.025, cz + R);
    outTangent.set(1, 0, 0);
  } else if (s < straightLen + arcLen) {
    // East semicircle: angle +PI/2 -> -PI/2 around (+hx, cz)
    const f = (s - straightLen) / arcLen;
    const ang = Math.PI * 0.5 - f * Math.PI;
    outPos.set(
      hx + Math.cos(ang) * R,
      SNOW_FLOOR_Y + 0.025,
      cz + Math.sin(ang) * R,
    );
    outTangent.set(Math.sin(ang), 0, -Math.cos(ang));
  } else if (s < 2 * straightLen + arcLen) {
    // Back straight: right (+hx) -> left (-hx) at z = cz - R
    const f = (s - straightLen - arcLen) / straightLen;
    outPos.set(hx - f * straightLen, SNOW_FLOOR_Y + 0.025, cz - R);
    outTangent.set(-1, 0, 0);
  } else {
    // West semicircle: angle -PI/2 -> -3PI/2 around (-hx, cz)
    const f = (s - 2 * straightLen - arcLen) / arcLen;
    const ang = -Math.PI * 0.5 - f * Math.PI;
    outPos.set(
      -hx + Math.cos(ang) * R,
      SNOW_FLOOR_Y + 0.025,
      cz + Math.sin(ang) * R,
    );
    outTangent.set(Math.sin(ang), 0, -Math.cos(ang));
  }

  // Match subtle terrain elevation outside flat zone
  outPos.y = getSnowSurfaceY(outPos.x, outPos.z) + 0.024;
}

function applyHingeFoldTransform(hingePivot: THREE.Object3D, factor: number): void {
  if (factor <= 0.004) {
    hingePivot.visible = false;
    return;
  }
  hingePivot.visible = true;
  const clamped = Math.min(1, Math.max(0.02, factor));
  const overshoot = factor > 1 ? (factor - 1) * 0.9 : 0;
  hingePivot.rotation.x = -(1 - clamped) * Math.PI * 0.47 + overshoot;
  hingePivot.scale.set(1, Math.max(0.05, Math.min(1.03, factor)), 1);
}

export async function buildVillageWorld(
  root: THREE.Group,
  grain: PaperGrainSet,
  groundSys: GroundContactSystem,
  lighting: LightingHandles,
): Promise<VillageWorldHandles> {
  const [
    bakeryImg,
    bookbinderImg,
    toymakerImg,
    chapelImg,
    skatersImg,
    foxImg,
    hillsRidgeImg,
    marketStallImg,
    footbridgeImg,
  ] = await Promise.all([
    loadImage('./assets/watercolor/bakery-shopfront.png'),
    loadImage('./assets/watercolor/bookbinder-clockhouse.png'),
    loadImage('./assets/watercolor/toymaker-shopfront.png'),
    loadImage('./assets/watercolor/chapel-bellcote.png'),
    loadImage('./assets/watercolor/skating-animals.png'),
    loadImage('./assets/watercolor/forest-fox-lantern.png'),
    loadImage('./assets/watercolor/winter-hills-ridge.png'),
    loadImage('./assets/watercolor/wreath-market-stall.png'),
    loadImage('./assets/watercolor/stone-footbridge.png'),
  ]);

  const curiosityTargets: CuriosityTarget[] = [];

  // Shared materials for streetlamps, train, and architectural depth returns
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1e2127',
    roughness: 0.65,
    metalness: 0.25,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#cfa048',
    roughness: 0.45,
    metalness: 0.45,
  });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: '#8f2922',
    roughness: 0.88,
    metalness: 0.05,
  });
  const pineMat = new THREE.MeshStandardMaterial({
    color: '#295238',
    roughness: 0.9,
    metalness: 0.0,
  });
  const creamPaperMat = new THREE.MeshStandardMaterial({
    color: '#f3ecde',
    roughness: 0.95,
    metalness: 0.0,
  });

  const makeGasStreetlamp = (
    pivot: THREE.Group,
    anchor: THREE.Group,
    expectedGroundY: number,
    id: string,
  ) => {
    const lampRoot = new THREE.Group();
    lampRoot.position.set(0, -0.008, 0);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 0.26, 10),
      ironMat,
    );
    plinth.position.y = 0.13;
    plinth.castShadow = true;
    lampRoot.add(plinth);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.052, 1.88, 10),
      ironMat,
    );
    post.position.y = 1.18;
    post.castShadow = true;
    lampRoot.add(post);

    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.03, 0.03), ironMat);
    crossBar.position.y = 1.98;
    lampRoot.add(crossBar);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: '#4a3822',
      emissive: new THREE.Color('#ffbe58'),
      emissiveIntensity: 2.2,
      roughness: 0.35,
    });
    lighting.registerVillageLamp(bulbMat);

    const lanternGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(0.095, 0.068, 0.22, 6),
      bulbMat,
    );
    lanternGlass.position.y = 2.22;
    lampRoot.add(lanternGlass);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.12, 6), ironMat);
    cap.position.y = 2.38;
    lampRoot.add(cap);

    const snowCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: '#eff2f8', roughness: 0.96 }),
    );
    snowCap.position.y = 2.39;
    lampRoot.add(snowCap);

    const dressings = groundSys.createContactDressings({
      width: 0.42,
      depth: 0.42,
      indoor: false,
      driftHeight: 0.075,
    });
    anchor.add(dressings);
    pivot.add(lampRoot);

    groundSys.registry.push({
      id,
      object: lampRoot,
      expectedGroundY,
      indoor: false,
    });
  };

  /**
   * Builds a 3D folded pop-up architectural house from an AI watercolour elevation
   * plus matching 3D depth-return walls and a pitched slate roof box behind it so
   * mouse parallax and orbit views never reveal flat paper backs or wall gaps.
   */
  const buildPopUpBuilding = (
    img: HTMLImageElement,
    targetHeight: number,
    wallColor: string,
    roofColor: string,
  ) => {
    const kiss = prepareKissCutCanvas(img, {
      maxSize: 820,
      marginPx: 6,
      isIsolatedOnWhite: true,
    });
    const w = targetHeight * (kiss.width / kiss.height);
    const group = new THREE.Group();

    const frontMesh = buildExtrudedCardstockMesh(kiss, grain, {
      width: w,
      height: targetHeight,
      thickness: 0.05,
      anchorBottom: true,
      emissive: '#ffba5c',
      emissiveIntensity: 0.09,
    });
    group.add(frontMesh);

    // 3D depth return box tucked slightly behind the kiss-cut front elevation (84% width, 72% height)
    const bodyDepth = 0.92;
    const bodyW = w * 0.84;
    const bodyH = targetHeight * 0.68;
    const { bumpMap, roughnessMap } = grain.getTiledGrain(2.5, 2.5);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: wallColor,
      roughness: 0.96,
      metalness: 0.0,
      bumpMap,
      bumpScale: 0.035,
      roughnessMap,
    });
    const bodyBox = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW, bodyH, bodyDepth),
      bodyMat,
    );
    bodyBox.position.set(0, bodyH * 0.5 + 0.01, -bodyDepth * 0.5 - 0.024);
    bodyBox.castShadow = true;
    bodyBox.receiveShadow = true;
    group.add(bodyBox);

    const roofMat = new THREE.MeshStandardMaterial({
      color: roofColor,
      roughness: 0.95,
      metalness: 0.0,
      bumpMap,
      bumpScale: 0.03,
    });
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(bodyW + 0.08, 0.14, bodyDepth + 0.04),
      roofMat,
    );
    roofCap.position.set(0, bodyH + 0.07, -bodyDepth * 0.5 - 0.024);
    roofCap.castShadow = true;
    group.add(roofCap);

    return { group, width: w, height: targetHeight };
  };

  // =========================================================================
  // WAVE 1 (ALWAYS IN OPENING): DISTANT MOONLIT HORIZON HILLS (BEATRIX POTTER WATERCOLOUR!)
  // =========================================================================
  const horizonHillsHinge = new THREE.Group();
  const horizonY = getSnowSurfaceY(0, -10.4);
  horizonHillsHinge.position.set(0, horizonY, -10.4);
  root.add(horizonHillsHinge);

  const hillRidgeKiss = prepareKissCutCanvas(hillsRidgeImg, {
    maxSize: 1100,
    marginPx: 6,
    isIsolatedOnWhite: true,
    whiteCutoff: 242,
  });

  const backHorizonPanorama = buildExtrudedCardstockMesh(hillRidgeKiss, grain, {
    width: 31.0,
    height: 4.8,
    thickness: 0.038,
    gridRes: 76,
    anchorBottom: true,
  });
  backHorizonPanorama.position.set(0, -0.02, 0);
  horizonHillsHinge.add(backHorizonPanorama);

  // =========================================================================
  // WAVE 2 (ALWAYS IN OPENING): LOW SNOWY VILLAGE LANE KERBS & HEDGEROWS
  // =========================================================================
  const streetKerbsHinge = new THREE.Group();
  streetKerbsHinge.position.set(0, SNOW_FLOOR_Y, 0.85);
  root.add(streetKerbsHinge);

  const kerbStoneMat = new THREE.MeshStandardMaterial({
    color: '#cfc4b2',
    roughness: 0.96,
    bumpMap: grain.getTiledGrain(4, 1).bumpMap,
    bumpScale: 0.03,
  });
  for (const side of [-1, 1]) {
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 0.24), kerbStoneMat);
    kerb.position.set(side * 6.55, 0.06, 0);
    kerb.receiveShadow = true;
    kerb.castShadow = true;
    streetKerbsHinge.add(kerb);

    const kerbSnow = new THREE.Mesh(
      new THREE.BoxGeometry(5.84, 0.045, 0.26),
      new THREE.MeshStandardMaterial({ color: '#eef1f7', roughness: 0.96 }),
    );
    kerbSnow.position.set(side * 6.55, 0.14, 0);
    streetKerbsHinge.add(kerbSnow);
  }

  // =========================================================================
  // 12 PERMANENT UNFOLDING WORLD PIECES (MOMENTS I .. XII)
  // =========================================================================
  const momentPieces: THREE.Group[] = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.Group();
    root.add(g);
    momentPieces.push(g);
  }

  // Reusable conifer & silver birch cutouts for forest edge (shared canvases for fast init!)
  const pineKissA = prepareKissCutCanvas(drawOuterPineTreeCanvas(0), {
    maxSize: 560,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const pineKissB = prepareKissCutCanvas(drawOuterPineTreeCanvas(1), {
    maxSize: 560,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const birchKissA = prepareKissCutCanvas(drawWinterBirchCanvas(0), {
    maxSize: 520,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });
  const birchKissB = prepareKissCutCanvas(drawWinterBirchCanvas(1), {
    maxSize: 520,
    marginPx: 6,
    isIsolatedOnWhite: false,
  });

  // Helper to create a ground-hinged sub-assembly inside momentPieces[idx]
  const makeHingedAssembly = (momentIdx: number, hx: number, hz: number) => {
    const gy = getSnowSurfaceY(hx, hz);
    const anchor = new THREE.Group();
    anchor.position.set(hx, gy, hz);
    const pivot = new THREE.Group();
    pivot.userData.isHingePivot = true;
    anchor.add(pivot);
    momentPieces[momentIdx].add(anchor);
    return { anchor, pivot, gy };
  };

  // --- PIECE 0 (Moment I): West Cobble Lane & Victorian Gas Streetlamps ---
  {
    const { anchor, pivot, gy } = makeHingedAssembly(0, -4.15, 0.72);
    makeGasStreetlamp(pivot, anchor, gy, 'westGasLampNear');
    const { anchor: farAnchor, pivot: farPivot, gy: farGy } = makeHingedAssembly(0, -6.95, 1.08);
    makeGasStreetlamp(farPivot, farAnchor, farGy, 'westGasLampFar');
  }

  // --- PIECE 1 (Moment II): Bramble & Crumb Bakery + Baker's Peel Curiosity ---
  let bakeryPeelMesh: THREE.Object3D;
  let bakeryHost!: BuildingHostHandle;
  {
    const bx = -5.48;
    const bz = -0.24;
    const { anchor, pivot, gy } = makeHingedAssembly(1, bx, bz);
    pivot.rotation.y = 0.12;

    const bakery = buildPopUpBuilding(bakeryImg, 3.82, '#b86c4d', '#334055');
    bakery.group.position.y = -0.008;
    pivot.add(bakery.group);
    bakeryHost = { group: bakery.group, width: bakery.width, height: bakery.height, momentIndex: 1, pivot };

    const dressings = groundSys.createContactDressings({
      width: bakery.width,
      depth: 1.05,
      indoor: false,
      driftHeight: 0.09,
    });
    dressings.rotation.y = 0.12;
    anchor.add(dressings);

    groundSys.registry.push({
      id: 'brambleBakery',
      object: bakery.group,
      expectedGroundY: gy,
      indoor: false,
    });

    // Curiosity #12: Baker's Warm Peel sliding out from doorway
    const peelKiss = prepareKissCutCanvas(drawCuriosityVignetteCanvas('croissants'), {
      maxSize: 220,
      marginPx: 5,
      isIsolatedOnWhite: false,
    });
    bakeryPeelMesh = buildExtrudedCardstockMesh(peelKiss, grain, {
      width: 0.56,
      height: 0.56,
      thickness: 0.022,
      gridRes: 40,
    });
    bakeryPeelMesh.position.set(0.56, 0.72, 0.08);
    bakeryPeelMesh.scale.setScalar(0.01);
    bakery.group.add(bakeryPeelMesh);

    curiosityTargets.push({ id: 'bakeryCroissants', object: bakery.group });
  }

  // --- PIECE 2 (Moment III): Alder & Co. Bookbinders & Clockhouse + Clock Curiosity ---
  let clockMinuteHand: THREE.Mesh;
  let clockHourHand: THREE.Mesh;
  let clockBirdMesh: THREE.Object3D;
  let clockhouseHost!: BuildingHostHandle;
  {
    const cx = -8.18;
    const cz = 0.52;
    const { anchor, pivot, gy } = makeHingedAssembly(2, cx, cz);
    pivot.rotation.y = 0.28;

    const clockhouse = buildPopUpBuilding(bookbinderImg, 4.02, '#7a947b', '#364454');
    clockhouse.group.position.y = -0.008;
    pivot.add(clockhouse.group);
    clockhouseHost = { group: clockhouse.group, width: clockhouse.width, height: clockhouse.height, momentIndex: 2, pivot };

    // Live 3D brass clock hands centered on the gable dial (y ≈ 72.5% of building height)
    const dialHub = new THREE.Group();
    dialHub.position.set(0.0, clockhouse.height * 0.725, 0.042);
    clockhouse.group.add(dialHub);

    const handGeoMin = new THREE.BoxGeometry(0.022, 0.19, 0.014);
    handGeoMin.translate(0, 0.075, 0);
    clockMinuteHand = new THREE.Mesh(handGeoMin, brassMat);
    dialHub.add(clockMinuteHand);

    const handGeoHr = new THREE.BoxGeometry(0.026, 0.13, 0.016);
    handGeoHr.translate(0, 0.05, 0);
    clockHourHand = new THREE.Mesh(handGeoHr, ironMat);
    dialHub.add(clockHourHand);

    const birdKiss = prepareKissCutCanvas(drawCuriosityVignetteCanvas('wren'), {
      maxSize: 180,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    clockBirdMesh = buildExtrudedCardstockMesh(birdKiss, grain, {
      width: 0.34,
      height: 0.34,
      thickness: 0.018,
      gridRes: 32,
    });
    clockBirdMesh.position.set(0, clockhouse.height * 0.83, 0.055);
    clockBirdMesh.scale.setScalar(0.01);
    clockhouse.group.add(clockBirdMesh);

    const dressings = groundSys.createContactDressings({
      width: clockhouse.width,
      depth: 1.05,
      indoor: false,
      driftHeight: 0.09,
    });
    dressings.rotation.y = 0.28;
    anchor.add(dressings);

    groundSys.registry.push({
      id: 'alderClockhouse',
      object: clockhouse.group,
      expectedGroundY: gy,
      indoor: false,
    });

    curiosityTargets.push({ id: 'clockhouseChime', object: clockhouse.group });
  }

  // --- PIECE 3 (Moment IV): North Sledging Hills & Animated Tobogganers ---
  let sledgerMesh: THREE.Object3D;
  const sledgeCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-6.4, 1.45, -5.85),
    new THREE.Vector3(-4.8, 0.68, -5.72),
    new THREE.Vector3(-3.1, -0.45, -5.6),
    new THREE.Vector3(-1.4, -1.55, -5.48),
  ]);
  {
    const { pivot: midHillPivot, gy: mGy } = makeHingedAssembly(3, 0.0, -6.15);
    const sledHillMid = buildExtrudedCardstockMesh(hillRidgeKiss, grain, {
      width: 22.5,
      height: 4.15,
      thickness: 0.04,
      gridRes: 76,
      anchorBottom: true,
    });
    sledHillMid.position.y = -0.01;
    midHillPivot.add(sledHillMid);

    groundSys.registry.push({
      id: 'sledgingHillRidge',
      object: sledHillMid,
      expectedGroundY: mGy,
      indoor: false,
    });

    const sledgerKiss = prepareKissCutCanvas(drawTobogganSledgerCanvas(), {
      maxSize: 220,
      marginPx: 5,
      isIsolatedOnWhite: false,
    });
    sledgerMesh = buildExtrudedCardstockMesh(sledgerKiss, grain, {
      width: 0.72,
      height: 0.54,
      thickness: 0.024,
      gridRes: 36,
    });
    momentPieces[3].add(sledgerMesh);
  }

  // --- PIECE 4 (Moment V): West Whispering Forest Edge + Woodland Lantern Fox ---
  let forestFoxGroup: THREE.Object3D;
  let foxBaseY = SNOW_FLOOR_Y;
  {
    const westTrees: Array<{ x: number; z: number; h: number; kind: 'p0' | 'p1' | 'b0' | 'b1' }> = [
      { x: -9.85, z: -1.85, h: 3.05, kind: 'p0' },
      { x: -8.65, z: -3.55, h: 2.85, kind: 'b0' },
      { x: -6.95, z: -3.65, h: 3.2, kind: 'p1' },
      { x: -5.35, z: -3.85, h: 2.75, kind: 'b1' },
      { x: -3.95, z: -3.35, h: 2.9, kind: 'p0' },
    ];

    westTrees.forEach((spec, idx) => {
      const { anchor, pivot, gy } = makeHingedAssembly(4, spec.x, spec.z);
      const kiss =
        spec.kind === 'p0'
          ? pineKissA
          : spec.kind === 'p1'
            ? pineKissB
            : spec.kind === 'b0'
              ? birchKissA
              : birchKissB;
      const w = spec.h * (kiss.width / kiss.height);
      const tree = buildExtrudedCardstockMesh(kiss, grain, {
        width: w,
        height: spec.h,
        thickness: 0.04,
        gridRes: 64,
        anchorBottom: true,
      });
      tree.position.y = -0.008;
      pivot.add(tree);

      anchor.add(
        groundSys.createContactDressings({
          width: w * 0.72,
          depth: 0.45,
          indoor: false,
          driftHeight: 0.085,
        }),
      );
      groundSys.registry.push({
        id: `westForestTree_${idx}`,
        object: tree,
        expectedGroundY: gy,
        indoor: false,
      });
    });

    // Woodland Fox holding glowing brass lantern (Curiosity #18!)
    const foxX = -6.85;
    const foxZ = 1.72;
    const { anchor: foxAnchor, pivot: foxPivot, gy: foxGy } = makeHingedAssembly(4, foxX, foxZ);
    foxBaseY = -0.006;
    const foxKiss = prepareKissCutCanvas(foxImg, {
      maxSize: 560,
      marginPx: 6,
      isIsolatedOnWhite: true,
    });
    const foxH = 1.05;
    const foxW = foxH * (foxKiss.width / foxKiss.height);
    forestFoxGroup = buildExtrudedCardstockMesh(foxKiss, grain, {
      width: foxW,
      height: foxH,
      thickness: 0.036,
      anchorBottom: true,
      emissive: '#ffca68',
      emissiveIntensity: 0.14,
    });
    forestFoxGroup.position.y = foxBaseY;
    forestFoxGroup.rotation.y = 0.28;
    foxPivot.add(forestFoxGroup);

    foxAnchor.add(
      groundSys.createContactDressings({
        width: foxW,
        depth: 0.36,
        indoor: false,
        driftHeight: 0.068,
      }),
    );
    groundSys.registry.push({
      id: 'forestLanternFox',
      object: forestFoxGroup,
      expectedGroundY: foxGy,
      indoor: false,
    });
    curiosityTargets.push({ id: 'forestLanternFox', object: forestFoxGroup });
  }

  // --- PIECE 5 (Moment VI): East Whispering Forest & Birch Copse + Gas Streetlamp ---
  {
    const eastTrees: Array<{ x: number; z: number; h: number; kind: 'p0' | 'p1' | 'b0' | 'b1' }> = [
      { x: 3.95, z: -3.35, h: 2.9, kind: 'p1' },
      { x: 5.35, z: -3.85, h: 2.75, kind: 'b0' },
      { x: 6.95, z: -3.65, h: 3.2, kind: 'p0' },
      { x: 8.65, z: -3.55, h: 2.85, kind: 'b1' },
      { x: 9.85, z: -1.85, h: 3.05, kind: 'p1' },
    ];

    eastTrees.forEach((spec, idx) => {
      const { anchor, pivot, gy } = makeHingedAssembly(5, spec.x, spec.z);
      const kiss =
        spec.kind === 'p0'
          ? pineKissA
          : spec.kind === 'p1'
            ? pineKissB
            : spec.kind === 'b0'
              ? birchKissA
              : birchKissB;
      const w = spec.h * (kiss.width / kiss.height);
      const tree = buildExtrudedCardstockMesh(kiss, grain, {
        width: w,
        height: spec.h,
        thickness: 0.04,
        gridRes: 64,
        anchorBottom: true,
      });
      tree.position.y = -0.008;
      pivot.add(tree);

      anchor.add(
        groundSys.createContactDressings({
          width: w * 0.72,
          depth: 0.45,
          indoor: false,
          driftHeight: 0.085,
        }),
      );
      groundSys.registry.push({
        id: `eastForestTree_${idx}`,
        object: tree,
        expectedGroundY: gy,
        indoor: false,
      });
    });

    const { anchor: eastLampAnchor, pivot: eastLampPivot, gy: eastLampGy } = makeHingedAssembly(
      5,
      4.15,
      0.72,
    );
    makeGasStreetlamp(eastLampPivot, eastLampAnchor, eastLampGy, 'eastGasLampNear');
  }

  // --- PIECE 6 (Moment VII): The Winterlight Village Train Loop + Brass Steam Express ---
  const trainCars: THREE.Group[] = [];
  const trainSteamPuffs: THREE.Mesh[] = [];
  let extraMailCar!: THREE.Group;
  let trainPhase = 0;
  {
    const trackGroup = momentPieces[6];

    // 44 wooden sleepers rendered in a SINGLE InstancedMesh (1 draw call!)
    const sleeperCount = 44;
    const sleeperGeo = new THREE.BoxGeometry(0.08, 0.024, 0.34);
    const sleeperMat = new THREE.MeshStandardMaterial({
      color: '#6b4428',
      roughness: 0.94,
    });
    const sleeperInst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    sleeperInst.receiveShadow = true;

    const pTmp = new THREE.Vector3();
    const tTmp = new THREE.Vector3();
    const dummy = new THREE.Object3D();
    const outerRailPts: THREE.Vector3[] = [];
    const innerRailPts: THREE.Vector3[] = [];

    for (let i = 0; i < sleeperCount; i++) {
      const u = i / sleeperCount;
      sampleTrainTrack(u, pTmp, tTmp);
      const yaw = Math.atan2(tTmp.x, tTmp.z);
      dummy.position.set(pTmp.x, pTmp.y - 0.01, pTmp.z);
      dummy.rotation.set(0, yaw + Math.PI * 0.5, 0);
      dummy.updateMatrix();
      sleeperInst.setMatrixAt(i, dummy.matrix);
    }
    sleeperInst.instanceMatrix.needsUpdate = true;
    trackGroup.add(sleeperInst);

    const railSampleCount = 72;
    for (let i = 0; i < railSampleCount; i++) {
      sampleTrainTrack(i / railSampleCount, pTmp, tTmp);
      const nx = -tTmp.z;
      const nz = tTmp.x;
      outerRailPts.push(new THREE.Vector3(pTmp.x + nx * 0.105, pTmp.y + 0.006, pTmp.z + nz * 0.105));
      innerRailPts.push(new THREE.Vector3(pTmp.x - nx * 0.105, pTmp.y + 0.006, pTmp.z - nz * 0.105));
    }

    const outerCurve = new THREE.CatmullRomCurve3(outerRailPts, true);
    const innerCurve = new THREE.CatmullRomCurve3(innerRailPts, true);
    const railMat = new THREE.MeshStandardMaterial({
      color: '#9b8254',
      roughness: 0.52,
      metalness: 0.4,
    });
    trackGroup.add(new THREE.Mesh(new THREE.TubeGeometry(outerCurve, 96, 0.014, 6, true), railMat));
    trackGroup.add(new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 96, 0.014, 6, true), railMat));

    // 3D Handcrafted Toy Steam Locomotive + Coal Tender + 2 Glowing Carriages
    const carWindowMat = new THREE.MeshStandardMaterial({
      color: '#ffd98a',
      emissive: new THREE.Color('#ffbe55'),
      emissiveIntensity: 2.0,
      roughness: 0.4,
    });
    lighting.registerVillageLamp(carWindowMat);

    const wheelGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.025, 12);
    wheelGeo.rotateX(Math.PI * 0.5);

    const addWheels = (car: THREE.Group, halfLen: number) => {
      for (const lx of [-halfLen, halfLen]) {
        for (const lz of [-0.11, 0.11]) {
          const wh = new THREE.Mesh(wheelGeo, brassMat);
          wh.position.set(lx, 0.055, lz);
          car.add(wh);
        }
      }
    };

    // Car 0: Crimson & Brass Steam Locomotive (+X is forward)
    const loco = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.23), ironMat);
    chassis.position.y = 0.08;
    loco.add(chassis);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.22), crimsonMat);
    cab.position.set(-0.15, 0.22, 0);
    cab.castShadow = true;
    loco.add(cab);

    const cabWin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.23), carWindowMat);
    cabWin.position.set(-0.15, 0.24, 0);
    loco.add(cabWin);

    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.035, 0.25), creamPaperMat);
    cabRoof.position.set(-0.15, 0.35, 0);
    loco.add(cabRoof);

    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(0.088, 0.088, 0.34, 12),
      pineMat,
    );
    boiler.rotation.z = Math.PI * 0.5;
    boiler.position.set(0.11, 0.19, 0);
    boiler.castShadow = true;
    loco.add(boiler);

    const funnel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.028, 0.14, 10),
      brassMat,
    );
    funnel.position.set(0.21, 0.31, 0);
    loco.add(funnel);

    const headlamp = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), carWindowMat);
    headlamp.position.set(0.29, 0.2, 0);
    loco.add(headlamp);

    addWheels(loco, 0.18);
    trackGroup.add(loco);
    trainCars.push(loco);

    // Steam puff spheres anchored in world space above locomotive funnel
    const puffGeo = new THREE.SphereGeometry(0.075, 10, 8);
    const puffMat = new THREE.MeshStandardMaterial({
      color: '#f5f2ea',
      roughness: 0.96,
    });
    for (let p = 0; p < 5; p++) {
      const puff = new THREE.Mesh(puffGeo, puffMat);
      trackGroup.add(puff);
      trainSteamPuffs.push(puff);
    }

    // Cars 1 & 2: Glowing Holiday Mail & Passenger Coaches
    for (let c = 0; c < 2; c++) {
      const coach = new THREE.Group();
      const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.045, 0.22), ironMat);
      cBase.position.y = 0.08;
      coach.add(cBase);

      const cBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.22, 0.21),
        c === 0 ? crimsonMat : pineMat,
      );
      cBody.position.y = 0.21;
      cBody.castShadow = true;
      coach.add(cBody);

      const cWindows = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.095, 0.22), carWindowMat);
      cWindows.position.y = 0.22;
      coach.add(cWindows);

      const cRoof = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.24), creamPaperMat);
      cRoof.position.y = 0.33;
      coach.add(cRoof);

      addWheels(coach, 0.16);
      trackGroup.add(coach);
      trainCars.push(coach);
    }

    // Invisible generous click collider moving with locomotive for Curiosity #16!
    const locoHit = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.65, 0.65),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    locoHit.position.y = 0.24;
    loco.add(locoHit);
    curiosityTargets.push({ id: 'steamTrainWhistle', object: locoHit });

    // Car 3 (Day 14 Advent Addition): Holly-decked Holiday Mail Coach
    extraMailCar = new THREE.Group();
    const mBase = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.045, 0.22), ironMat);
    mBase.position.y = 0.08;
    extraMailCar.add(mBase);
    const mBody = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.21), pineMat);
    mBody.position.y = 0.21;
    mBody.castShadow = true;
    extraMailCar.add(mBody);
    const mWindows = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.095, 0.22), carWindowMat);
    mWindows.position.y = 0.22;
    extraMailCar.add(mWindows);
    const mRoof = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.04, 0.24), creamPaperMat);
    mRoof.position.y = 0.33;
    extraMailCar.add(mRoof);
    const hollyKiss = prepareKissCutCanvas(drawHollyWreathCanvas(), {
      maxSize: 160,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const mHolly = buildExtrudedCardstockMesh(hollyKiss, grain, {
      width: 0.16,
      height: 0.16,
      thickness: 0.015,
      gridRes: 24,
    });
    mHolly.position.set(0, 0.42, 0);
    extraMailCar.add(mHolly);
    addWheels(extraMailCar, 0.16);
    extraMailCar.visible = false;
    trackGroup.add(extraMailCar);
    trainCars.push(extraMailCar);
  }

  // --- PIECE 7 (Moment VIII): Village Square Wreath Kiosk (AI Watercolour!) & Festoon Lamps ---
  let kioskPivot!: THREE.Group;
  {
    // Placed in the west meadow green (x = -4.95, z = 3.72) so it NEVER occludes the Postbox (-3.48, 1.62)!
    const kx = -4.95;
    const kz = 3.72;
    const { anchor, pivot, gy } = makeHingedAssembly(7, kx, kz);
    pivot.rotation.y = 0.24;
    kioskPivot = pivot;

    const kioskKiss = prepareKissCutCanvas(marketStallImg, {
      maxSize: 640,
      marginPx: 6,
      isIsolatedOnWhite: true,
    });
    const kioskH = 1.44;
    const kioskW = kioskH * (kioskKiss.width / kioskKiss.height);
    const kioskMesh = buildExtrudedCardstockMesh(kioskKiss, grain, {
      width: kioskW,
      height: kioskH,
      thickness: 0.044,
      anchorBottom: true,
    });
    kioskMesh.position.y = -0.008;
    pivot.add(kioskMesh);

    anchor.add(
      groundSys.createContactDressings({
        width: kioskW * 0.92,
        depth: 0.55,
        indoor: false,
        driftHeight: 0.075,
      }),
    );
    groundSys.registry.push({
      id: 'villageWreathKiosk',
      object: kioskMesh,
      expectedGroundY: gy,
      indoor: false,
    });

    const {
      anchor: kioskLampAnchor,
      pivot: kioskLampPivot,
      gy: kioskLampGy,
    } = makeHingedAssembly(7, -6.28, 3.38);
    makeGasStreetlamp(kioskLampPivot, kioskLampAnchor, kioskLampGy, 'kioskFestoonWest');
  }

  // --- PIECE 8 (Moment IX): Finch & Son Toymakers + Rocking-Horse Curiosity ---
  let rockingHorseMesh: THREE.Object3D;
  let toymakerHost!: BuildingHostHandle;
  {
    const tx = 5.48;
    const tz = -0.24;
    const { anchor, pivot, gy } = makeHingedAssembly(8, tx, tz);
    pivot.rotation.y = -0.12;

    const toymaker = buildPopUpBuilding(toymakerImg, 3.84, '#778da3', '#334052');
    toymaker.group.position.y = -0.008;
    pivot.add(toymaker.group);
    toymakerHost = { group: toymaker.group, width: toymaker.width, height: toymaker.height, momentIndex: 8, pivot };

    // Curiosity #14: Animated dapple rocking horse gleaming inside/in front of bay window
    const horseKiss = prepareKissCutCanvas(drawCuriosityVignetteCanvas('rockingHorse'), {
      maxSize: 220,
      marginPx: 5,
      isIsolatedOnWhite: false,
    });
    rockingHorseMesh = buildExtrudedCardstockMesh(horseKiss, grain, {
      width: 0.62,
      height: 0.62,
      thickness: 0.022,
      gridRes: 40,
    });
    rockingHorseMesh.position.set(-0.34, 0.88, 0.05);
    rockingHorseMesh.scale.setScalar(0.01);
    toymaker.group.add(rockingHorseMesh);

    const dressings = groundSys.createContactDressings({
      width: toymaker.width,
      depth: 1.05,
      indoor: false,
      driftHeight: 0.09,
    });
    dressings.rotation.y = -0.12;
    anchor.add(dressings);

    groundSys.registry.push({
      id: 'finchToymakers',
      object: toymaker.group,
      expectedGroundY: gy,
      indoor: false,
    });
    curiosityTargets.push({ id: 'toymakerRockingHorse', object: toymaker.group });
  }

  // --- PIECE 9 (Moment X): St. Jude's Stone Tea-House & Bell-Cote + Bronze Bell Curiosity ---
  let bronzeBellPivot: THREE.Group;
  const bellRings: THREE.Mesh[] = [];
  let chapelHost!: BuildingHostHandle;
  {
    const sx = 8.22;
    const sz = 0.52;
    const { anchor, pivot, gy } = makeHingedAssembly(9, sx, sz);
    pivot.rotation.y = -0.28;

    const chapel = buildPopUpBuilding(chapelImg, 4.12, '#c5ae87', '#394657');
    chapel.group.position.y = -0.008;
    pivot.add(chapel.group);
    chapelHost = { group: chapel.group, width: chapel.width, height: chapel.height, momentIndex: 9, pivot };

    // Curiosity #15: Expanding golden paper chime rings around the watercolour bell-cote arch
    bronzeBellPivot = new THREE.Group();
    bronzeBellPivot.position.set(0, chapel.height * 0.84, 0.055);
    chapel.group.add(bronzeBellPivot);

    const ringGeo = new THREE.RingGeometry(0.16, 0.195, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#ffd97d',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    for (let r = 0; r < 3; r++) {
      const rm = new THREE.Mesh(ringGeo, ringMat.clone());
      rm.position.set(0, chapel.height * 0.84, 0.09);
      rm.visible = false;
      chapel.group.add(rm);
      bellRings.push(rm);
    }

    const dressings = groundSys.createContactDressings({
      width: chapel.width,
      depth: 1.05,
      indoor: false,
      driftHeight: 0.09,
    });
    dressings.rotation.y = -0.28;
    anchor.add(dressings);

    groundSys.registry.push({
      id: 'stJudeChapel',
      object: chapel.group,
      expectedGroundY: gy,
      indoor: false,
    });
    curiosityTargets.push({ id: 'chapelBronzeBell', object: chapel.group });
  }

  // --- PIECE 10 (Moment XI): Frozen Village Skating Pond & Figure-Eight Skaters ---
  let skatersGroup: THREE.Group;
  let skatersCardMesh: THREE.Object3D;
  let pondPivot!: THREE.Group;
  {
    const px = 3.25;
    const pz = 3.82;
    const { pivot, gy } = makeHingedAssembly(10, px, pz);
    pondPivot = pivot;

    const pondTex = new THREE.CanvasTexture(drawSkatingPondCanvas());
    pondTex.colorSpace = THREE.SRGBColorSpace;
    pondTex.anisotropy = 4;
    const pondGeo = new THREE.PlaneGeometry(3.25, 1.98);
    pondGeo.rotateX(-Math.PI * 0.5);
    const pondMat = new THREE.MeshStandardMaterial({
      map: pondTex,
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.36,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const pondMesh = new THREE.Mesh(pondGeo, pondMat);
    pondMesh.position.y = 0.012;
    pondMesh.receiveShadow = true;
    pivot.add(pondMesh);

    const skatersKiss = prepareKissCutCanvas(skatersImg, {
      maxSize: 560,
      marginPx: 6,
      isIsolatedOnWhite: true,
    });
    const skH = 0.86;
    const skW = skH * (skatersKiss.width / skatersKiss.height);
    skatersCardMesh = buildExtrudedCardstockMesh(skatersKiss, grain, {
      width: skW,
      height: skH,
      thickness: 0.032,
      anchorBottom: true,
    });

    skatersGroup = new THREE.Group();
    skatersGroup.position.y = 0.014;
    skatersGroup.add(skatersCardMesh);

    skatersGroup.add(
      groundSys.createContactDressings({
        width: skW * 0.85,
        depth: 0.26,
        indoor: false,
        withSnowDrift: false,
        shadowScale: 0.85,
      }),
    );
    pivot.add(skatersGroup);

    groundSys.registry.push({
      id: 'pondSkaters',
      object: skatersCardMesh,
      expectedGroundY: gy + 0.014,
      indoor: false,
    });

    const pondHit = new THREE.Mesh(
      new THREE.BoxGeometry(3.0, 1.05, 1.8),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    pondHit.position.y = 0.52;
    pivot.add(pondHit);
    curiosityTargets.push({ id: 'pondPirouette', object: pondHit });
  }

  // --- PIECE 11 (Moment XII): Cotswold Stone Arched Footbridge (AI Watercolour!) & Eastern Gas Lamp ---
  {
    // Placed gracefully on the eastern pond bank (x = +5.18, z = 3.55) keeping the central shop archway wide open!
    const fx = 5.18;
    const fz = 3.55;
    const { anchor, pivot, gy } = makeHingedAssembly(11, fx, fz);
    pivot.rotation.y = -0.24;

    const bridgeKiss = prepareKissCutCanvas(footbridgeImg, {
      maxSize: 600,
      marginPx: 6,
      isIsolatedOnWhite: true,
    });
    const brH = 0.74;
    const brW = brH * (bridgeKiss.width / bridgeKiss.height);
    const bridgeMesh = buildExtrudedCardstockMesh(bridgeKiss, grain, {
      width: brW,
      height: brH,
      thickness: 0.14,
      anchorBottom: true,
    });
    bridgeMesh.position.y = -0.008;
    pivot.add(bridgeMesh);

    anchor.add(
      groundSys.createContactDressings({
        width: brW * 0.92,
        depth: 0.42,
        indoor: false,
        driftHeight: 0.068,
      }),
    );
    groundSys.registry.push({
      id: 'stoneFootbridge',
      object: bridgeMesh,
      expectedGroundY: gy,
      indoor: false,
    });

    const {
      anchor: farEastLampAnchor,
      pivot: farEastLampPivot,
      gy: farEastLampGy,
    } = makeHingedAssembly(11, 6.95, 1.08);
    makeGasStreetlamp(farEastLampPivot, farEastLampAnchor, farEastLampGy, 'eastGasLampFar');
  }

  // Start all 12 moment pieces folded flat until unlocked
  const setPieceUnfold = (momentIndex: number, factor: number) => {
    const piece = momentPieces[momentIndex];
    if (!piece) return;
    piece.visible = factor > 0.004;
    piece.traverse((obj) => {
      if (obj.userData.isHingePivot) {
        applyHingeFoldTransform(obj, factor);
      }
    });
  };
  for (let i = 0; i < 12; i++) {
    setPieceUnfold(i, 0);
  }

  const _p = new THREE.Vector3();
  const _tan = new THREE.Vector3();

  return {
    horizonHillsHinge,
    streetKerbsHinge,
    momentPieces,
    curiosityTargets,
    adventHosts: {
      bakery: bakeryHost,
      clockhouse: clockhouseHost,
      toymaker: toymakerHost,
      chapel: chapelHost,
      kioskPivot,
      pondPivot,
      hillsHinge: horizonHillsHinge,
      hillsMomentGroup: momentPieces[3],
      foxMomentGroup: momentPieces[4],
      foxImg,
    },
    setExtraMailCarVisible(visible: boolean) {
      extraMailCar.visible = visible;
    },
    setPieceUnfold,
    setHorizonFold(factor: number) {
      applyHingeFoldTransform(horizonHillsHinge, factor);
    },
    setStreetKerbsFold(factor: number) {
      applyHingeFoldTransform(streetKerbsHinge, factor);
    },
    setTrainPhase(phase: number) {
      trainPhase = ((phase % 1) + 1) % 1;
    },
    getLocomotiveWorldPosition(out: THREE.Vector3) {
      if (trainCars.length > 0) {
        trainCars[0].updateWorldMatrix(true, false);
        trainCars[0].getWorldPosition(out);
      } else {
        out.set(0, SNOW_FLOOR_Y + 0.025, 5.42);
      }
      return out;
    },
    updateVillageAnimations(t, dt, curiosityTimers, freezeTrack = false) {
      // 1. Sledging hill tobogganer (Moment IV)
      if (momentPieces[3].visible) {
        const uSledge = (t * 0.22) % 1;
        sledgeCurve.getPointAt(uSledge, sledgerMesh.position);
        sledgerMesh.rotation.z = -0.28 + Math.sin(t * 7) * 0.03;
        const fade =
          uSledge < 0.08 ? uSledge / 0.08 : uSledge > 0.9 ? (1 - uSledge) / 0.1 : 1;
        sledgerMesh.scale.setScalar(Math.max(0.01, fade));
      }

      // 2. Steam train chugging smoothly around stadium track (Moment VII + Curiosity #16)
      if (momentPieces[6].visible) {
        const whistleRem = curiosityTimers.steamTrainWhistle ?? 0;
        const speedMult = whistleRem > 0 ? 2.35 : 1.0;
        if (!freezeTrack) {
          trainPhase = (trainPhase + dt * 0.068 * speedMult) % 1;
        }

        const carOffsets = [0, -0.025, -0.049, -0.073];
        for (let c = 0; c < trainCars.length; c++) {
          const car = trainCars[c];
          if (!car.visible) continue;
          sampleTrainTrack(trainPhase + carOffsets[c], _p, _tan);
          car.position.copy(_p);
          // Train local +X points forward along tangent (_tan.x, 0, _tan.z)
          car.rotation.y = Math.atan2(-_tan.z, _tan.x);
        }

        // Paper steam puffs rising from locomotive funnel
        const locoPos = trainCars[0].position;
        for (let p = 0; p < trainSteamPuffs.length; p++) {
          const puffAge = ((t * (whistleRem > 0 ? 2.6 : 1.3) + p * 0.2) % 1 + 1) % 1;
          const puff = trainSteamPuffs[p];
          puff.position.set(
            locoPos.x + Math.sin(t * 2 + p) * 0.08,
            locoPos.y + 0.38 + puffAge * (whistleRem > 0 ? 0.85 : 0.45),
            locoPos.z + Math.cos(t * 1.7 + p) * 0.06,
          );
          const s =
            (0.45 + puffAge * (whistleRem > 0 ? 1.45 : 0.75)) * (1 - puffAge * 0.78);
          puff.scale.setScalar(Math.max(0.01, s));
        }
      }

      // 3. Frozen Skating Pond figure-eight skaters (Moment XI + Curiosity #17 pirouette)
      if (momentPieces[10].visible) {
        const pirRem = curiosityTimers.pondPirouette ?? 0;
        const ang = freezeTrack ? 0.45 : t * 1.05;
        skatersGroup.position.x = Math.sin(ang) * 0.82;
        skatersGroup.position.z = Math.sin(ang * 2) * 0.34;
        if (pirRem > 0) {
          const p = 1 - pirRem / 2.4;
          const glide = Math.sin(p * Math.PI);
          // Keep skate blades cleanly planted on the ice surface (<= 0.008m) during the spin!
          skatersCardMesh.position.y = glide * 0.008;
          skatersGroup.rotation.y = p * Math.PI * 4;
          skatersCardMesh.rotation.z = Math.sin(p * Math.PI * 2) * 0.11;
        } else {
          skatersCardMesh.position.y = 0;
          skatersGroup.rotation.y = Math.cos(ang) * 0.25;
          skatersCardMesh.rotation.z = Math.sin(ang * 2) * 0.06;
        }
      }

      // 4. Bakery warm croissants peel (Curiosity #12)
      const bakRem = curiosityTimers.bakeryCroissants ?? 0;
      if (bakRem > 0) {
        const p = Math.sin((1 - bakRem / 2.4) * Math.PI);
        bakeryPeelMesh.scale.setScalar(Math.max(0.01, p));
        bakeryPeelMesh.position.z = 0.06 + p * 0.34;
      } else {
        bakeryPeelMesh.scale.setScalar(0.01);
      }

      // 5. Clockhouse midnight chime & gable wren (Curiosity #13)
      const clkRem = curiosityTimers.clockhouseChime ?? 0;
      if (clkRem > 0) {
        const p = 1 - clkRem / 2.4;
        clockMinuteHand.rotation.z = -p * Math.PI * 6;
        clockHourHand.rotation.z = -p * Math.PI * 2;
        const birdOut = Math.sin(p * Math.PI);
        clockBirdMesh.scale.setScalar(Math.max(0.01, birdOut));
        clockBirdMesh.position.z = 0.04 + birdOut * 0.18;
      } else {
        clockMinuteHand.rotation.z = -((t * 0.08) % (Math.PI * 2));
        clockHourHand.rotation.z = -0.52;
        clockBirdMesh.scale.setScalar(0.01);
      }

      // 6. Toymaker rocking horse (Curiosity #14)
      const toyRem = curiosityTimers.toymakerRockingHorse ?? 0;
      if (toyRem > 0) {
        const p = 1 - toyRem / 2.4;
        const pop = Math.sin(p * Math.PI);
        rockingHorseMesh.scale.setScalar(Math.max(0.01, 0.35 + pop * 0.78));
        rockingHorseMesh.position.z = 0.04 + pop * 0.24;
        rockingHorseMesh.rotation.z = Math.sin(p * Math.PI * 6) * 0.28;
      } else {
        rockingHorseMesh.scale.setScalar(0.01);
      }

      // 7. Chapel bronze bell & golden sound rings (Curiosity #15)
      const belRem = curiosityTimers.chapelBronzeBell ?? 0;
      if (belRem > 0) {
        const p = 1 - belRem / 2.6;
        bronzeBellPivot.rotation.z = Math.sin(p * Math.PI * 7) * 0.48 * (1 - p * 0.4);
        bellRings.forEach((rm, idx) => {
          const rp = (p * 1.4 - idx * 0.22);
          if (rp > 0 && rp < 1) {
            rm.visible = true;
            rm.scale.setScalar(0.5 + rp * 3.4);
            (rm.material as THREE.MeshBasicMaterial).opacity = (1 - rp) * 0.85;
          } else {
            rm.visible = false;
          }
        });
      } else {
        bronzeBellPivot.rotation.z = Math.sin(t * 1.2) * 0.04;
        for (const rm of bellRings) rm.visible = false;
      }

      // 8. Forest lantern fox tail/lantern greeting lift (Curiosity #18)
      const foxRem = curiosityTimers.forestLanternFox ?? 0;
      if (foxRem > 0) {
        const p = 1 - foxRem / 2.5;
        const hop = Math.abs(Math.sin(p * Math.PI * 2)) * 0.14 * (1 - p * 0.3);
        forestFoxGroup.position.y = foxBaseY + hop;
        forestFoxGroup.rotation.z = Math.sin(p * Math.PI * 4) * 0.1;
      } else {
        forestFoxGroup.position.y = foxBaseY;
        forestFoxGroup.rotation.z = 0;
      }
    },
  };
}
