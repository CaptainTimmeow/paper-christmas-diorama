import * as THREE from 'three';
import type { PaperGrainSet } from '../textures/paperTextures';
import {
  buildExtrudedCardstockMesh,
  loadImage,
  prepareKissCutCanvas,
} from '../geometry/cardstockBuilder';
import {
  drawBonfireCanvas,
  drawChestnutBrazierCanvas,
  drawGiftBookStackCanvas,
  drawGingerbreadRowCanvas,
  drawGiltStarCanvas,
  drawHollyWreathCanvas,
  drawSnowDogCanvas,
  drawStLuciaTrayCanvas,
  drawStNicholasClogsCanvas,
  drawStockingCanvas,
  drawToySoldierCanvas,
} from '../textures/adventArt';
import { drawMiniParcelCanvas } from '../textures/workshopArt';
import {
  getSnowSurfaceY,
  SNOW_FLOOR_Y,
  WORKSHOP_FLOOR_Y,
  type GroundContactSystem,
} from './terrain';
import type { LightingHandles } from './lightingDirector';
import type { VillageWorldHandles } from './buildVillageWorld';
import { ADVENT_DAYS } from '../state/advent';

export interface AdventAdditionsHandles {
  setDayFactor: (day: number, factor: number) => void;
  getFocus: (day: number) => { pos: [number, number, number]; lookAt: [number, number, number] };
  update: (t: number, dt: number, openedDays: Set<number>) => void;
  disableShadows: () => void;
}

function applyAdventHingeFold(pivot: THREE.Object3D, factor: number): void {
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

export async function buildAdventAdditions(
  root: THREE.Group,
  workshopGroup: THREE.Group,
  village: VillageWorldHandles,
  grain: PaperGrainSet,
  groundSys: GroundContactSystem,
  _lighting: LightingHandles,
  refs: {
    postboxGroup: THREE.Object3D;
    postboxHeight: number;
    leftOuterTree: THREE.Object3D;
    rightOuterTree: THREE.Object3D;
    wrenKiss: HTMLCanvasElement;
    isMobileTier: boolean;
  },
): Promise<AdventAdditionsHandles> {
  const [lamplighterImg, carollersImg, postmanImg] = await Promise.all([
    loadImage('./assets/watercolor/lamplighter.png'),
    loadImage('./assets/watercolor/carollers.png'),
    loadImage('./assets/watercolor/postman.png'),
  ]);

  const dayGroups = new Map<number, THREE.Group[]>();
  for (let d = 1; d <= 25; d++) {
    dayGroups.set(d, []);
  }

  const registerGroundedPivot = (day: number, pivot: THREE.Group) => {
    pivot.userData.isAdventPivot = true;
    pivot.visible = false;
    dayGroups.get(day)?.push(pivot);
  };

  const registerScalePopPivot = (day: number, pivot: THREE.Group) => {
    pivot.userData.adventPop = 'scale';
    pivot.visible = false;
    dayGroups.get(day)?.push(pivot);
  };

  const smallGridRes = refs.isMobileTier ? 24 : 30;
  const cutGridRes = (height: number) =>
    refs.isMobileTier && height < 0.5 ? 24 : refs.isMobileTier ? 32 : 44;

  // Shared emissive & wax materials
  const waxMat = new THREE.MeshStandardMaterial({ color: '#f4efe2', roughness: 0.92 });
  const flameMat = new THREE.MeshStandardMaterial({
    color: '#ffe599',
    emissive: new THREE.Color('#ffbe58'),
    emissiveIntensity: 2.2,
    roughness: 0.35,
  });
  const ironCapMat = new THREE.MeshStandardMaterial({
    color: '#23262d',
    roughness: 0.65,
    metalness: 0.25,
  });

  // Helper to spawn a grounded cut-out with hinge pivot, contact dressing, and groundAudit registration
  const addGroundedCutout = (
    day: number,
    parent: THREE.Object3D,
    src: HTMLImageElement | HTMLCanvasElement,
    opts: {
      id: string;
      x: number;
      z: number;
      height: number;
      isolatedOnWhite: boolean;
      rotY?: number;
      indoor?: boolean;
      localInBuilding?: boolean;
      emissive?: string;
      emissiveIntensity?: number;
      driftHeight?: number;
    },
  ) => {
    const kiss = prepareKissCutCanvas(src, {
      maxSize: 540,
      marginPx: 6,
      isIsolatedOnWhite: opts.isolatedOnWhite,
    });
    const w = opts.height * (kiss.width / kiss.height);
    const mesh = buildExtrudedCardstockMesh(kiss, grain, {
      width: w,
      height: opts.height,
      thickness: 0.032,
      gridRes: cutGridRes(opts.height),
      anchorBottom: true,
      emissive: opts.emissive,
      emissiveIntensity: opts.emissiveIntensity,
    });
    if (refs.isMobileTier) {
      mesh.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) o.castShadow = false;
      });
    }

    if (opts.localInBuilding) {
      const anchor = new THREE.Group();
      anchor.position.set(opts.x, 0, opts.z);
      const pivot = new THREE.Group();
      if (opts.rotY) pivot.rotation.y = opts.rotY;
      pivot.add(mesh);
      anchor.add(pivot);
      const dressing = groundSys.createContactDressings({
        width: w * 0.9,
        depth: 0.32,
        indoor: false,
        driftHeight: opts.driftHeight ?? 0.065,
      });
      dressing.position.y = 0.008;
      anchor.add(dressing);
      parent.add(anchor);
      groundSys.registry.push({
        id: opts.id,
        object: mesh,
        expectedGroundY: SNOW_FLOOR_Y,
        indoor: false,
      });
      registerGroundedPivot(day, pivot);
      return { anchor, pivot, mesh, width: w };
    }

    const gy = opts.indoor ? WORKSHOP_FLOOR_Y : getSnowSurfaceY(opts.x, opts.z);
    const tuck = opts.indoor ? 0.005 : 0.008;
    const anchor = new THREE.Group();
    anchor.position.set(opts.x, gy, opts.z);
    const pivot = new THREE.Group();
    if (opts.rotY) pivot.rotation.y = opts.rotY;
    mesh.position.y = -tuck;
    pivot.add(mesh);
    anchor.add(pivot);
    anchor.add(
      groundSys.createContactDressings({
        width: w * 0.9,
        depth: opts.indoor ? 0.28 : 0.36,
        indoor: Boolean(opts.indoor),
        driftHeight: opts.driftHeight ?? 0.075,
        withSnowDrift: !opts.indoor,
      }),
    );
    parent.add(anchor);
    groundSys.registry.push({
      id: opts.id,
      object: mesh,
      expectedGroundY: gy,
      indoor: Boolean(opts.indoor),
    });
    registerGroundedPivot(day, pivot);
    return { anchor, pivot, mesh, width: w };
  };

  // --- DAY 1: Candles in both dormer sills (per-item scale pivots at local item coords) ---
  {
    const candleGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.07, 8);
    const flameGeo = new THREE.SphereGeometry(0.016, 8, 8);
    for (const dormerX of [-1.72, 1.72]) {
      for (const dx of [-0.18, 0.0, 0.18]) {
        const pivot = new THREE.Group();
        pivot.position.set(dormerX + dx, 0.945, 0.53);
        const c = new THREE.Mesh(candleGeo, waxMat);
        c.castShadow = false;
        pivot.add(c);
        const f = new THREE.Mesh(flameGeo, flameMat);
        f.position.y = 0.047;
        f.castShadow = false;
        pivot.add(f);
        workshopGroup.add(pivot);
        registerScalePopPivot(1, pivot);
      }
    }
  }

  // --- DAY 2: Robin family on top of the postbox (per-item scale pivots) ---
  {
    for (const rx of [-0.15, 0.15]) {
      const pivot = new THREE.Group();
      pivot.position.set(rx, refs.postboxHeight - 0.02, 0.03);
      pivot.rotation.y = rx < 0 ? 0.15 : -0.15;
      const robin = buildExtrudedCardstockMesh(refs.wrenKiss, grain, {
        width: 0.18,
        height: 0.18,
        thickness: 0.014,
        gridRes: smallGridRes,
      });
      pivot.add(robin);
      refs.postboxGroup.add(pivot);
      registerScalePopPivot(2, pivot);
    }
  }

  // --- DAY 3: Gold stars atop the courtyard pines (per-item scale pivots) ---
  const starKiss = prepareKissCutCanvas(drawGiltStarCanvas(), {
    maxSize: 180,
    marginPx: 4,
    isIsolatedOnWhite: false,
  });
  {
    for (const pine of [refs.leftOuterTree, refs.rightOuterTree]) {
      const pivot = new THREE.Group();
      pivot.position.set(0, 2.12, 0.03);
      const star = buildExtrudedCardstockMesh(starKiss, grain, {
        width: 0.26,
        height: 0.26,
        thickness: 0.02,
        gridRes: smallGridRes,
        emissive: '#ffd56b',
        emissiveIntensity: 0.24,
      });
      pivot.add(star);
      pine.add(pivot);
      registerScalePopPivot(3, pivot);
    }
  }

  // --- DAY 4: The Lamplighter (hostMoment: 0, new AI art) ---
  let lamplighterPivot: THREE.Object3D;
  {
    const res = addGroundedCutout(4, village.momentPieces[0], lamplighterImg, {
      id: 'adventLamplighter',
      x: -4.62,
      z: 1.05,
      height: 1.05,
      isolatedOnWhite: true,
      rotY: 0.22,
      emissive: '#ffcf76',
      emissiveIntensity: 0.12,
    });
    lamplighterPivot = res.pivot;
  }

  // --- DAY 5: Gingerbread row in Bramble & Crumb bakery window (hostMoment: 1) ---
  {
    const b = village.adventHosts.bakery;
    const pivot = new THREE.Group();
    pivot.position.set(-0.18 * b.width, 0.205 * b.height, 0.06);
    const gKiss = prepareKissCutCanvas(drawGingerbreadRowCanvas(), {
      maxSize: 280,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const gMesh = buildExtrudedCardstockMesh(gKiss, grain, {
      width: 0.54,
      height: 0.27,
      thickness: 0.018,
      gridRes: smallGridRes,
    });
    pivot.add(gMesh);
    b.group.add(pivot);
    registerScalePopPivot(5, pivot);
  }

  // --- DAY 6: St Nicholas' clogs at Finch & Son door (hostMoment: 8) ---
  {
    const t = village.adventHosts.toymaker;
    addGroundedCutout(6, t.group, drawStNicholasClogsCanvas(), {
      id: 'adventStNicholasClogs',
      x: 0.27 * t.width,
      z: 0.14,
      height: 0.24,
      isolatedOnWhite: false,
      localInBuilding: true,
      driftHeight: 0.045,
    });
  }

  // --- DAY 7: Holly wreath on Alder & Co. door (hostMoment: 2) ---
  const wreathKiss = prepareKissCutCanvas(drawHollyWreathCanvas(), {
    maxSize: 200,
    marginPx: 4,
    isIsolatedOnWhite: false,
  });
  {
    const c = village.adventHosts.clockhouse;
    const pivot = new THREE.Group();
    pivot.position.set(0.16 * c.width, 0.175 * c.height, 0.06);
    const wr = buildExtrudedCardstockMesh(wreathKiss, grain, {
      width: 0.34,
      height: 0.34,
      thickness: 0.02,
      gridRes: smallGridRes,
    });
    pivot.add(wr);
    c.group.add(pivot);
    registerScalePopPivot(7, pivot);
  }

  // --- DAY 8: 8 glowing paper lanterns ringing the pond (per-lantern scale pivots at rim points) ---
  {
    const lanternGeo = new THREE.CylinderGeometry(0.055, 0.045, 0.125, 8);
    const lanternCapGeo = new THREE.ConeGeometry(0.072, 0.045, 8);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const lx = Math.cos(ang) * 1.72;
      const lz = Math.sin(ang) * 1.08;

      const anchor = new THREE.Group();
      anchor.position.set(lx, 0, lz);
      const pivot = new THREE.Group();
      const body = new THREE.Mesh(lanternGeo, flameMat);
      body.position.y = 0.062;
      body.castShadow = false;
      pivot.add(body);
      const cap = new THREE.Mesh(lanternCapGeo, ironCapMat);
      cap.position.y = 0.142;
      cap.castShadow = false;
      pivot.add(cap);
      anchor.add(pivot);

      const shadow = groundSys.createContactDressings({
        width: 0.22,
        depth: 0.22,
        indoor: false,
        withSnowDrift: false,
        shadowScale: 0.55,
      });
      anchor.add(shadow);
      village.adventHosts.pondPivot.add(anchor);

      if (i === 0) {
        groundSys.registry.push({
          id: 'adventPondLantern_0',
          object: body,
          expectedGroundY: SNOW_FLOOR_Y,
          indoor: false,
        });
      }
      registerScalePopPivot(8, pivot);
    }
  }

  // --- DAY 9: Marching Toy Soldier in Finch & Son window (hostMoment: 8) ---
  let soldierPivot: THREE.Group;
  let soldierBaseX = 0;
  {
    const t = village.adventHosts.toymaker;
    soldierPivot = new THREE.Group();
    soldierBaseX = -0.18 * t.width;
    soldierPivot.position.set(soldierBaseX, 0.175 * t.height, 0.065);
    const sKiss = prepareKissCutCanvas(drawToySoldierCanvas(), {
      maxSize: 220,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const soldierMesh = buildExtrudedCardstockMesh(sKiss, grain, {
      width: 0.2,
      height: 0.3,
      thickness: 0.018,
      gridRes: smallGridRes,
    });
    soldierPivot.add(soldierMesh);
    t.group.add(soldierPivot);
    registerScalePopPivot(9, soldierPivot);
  }

  // --- DAY 10: Candles in St. Jude's chapel lancet windows (per-candle scale pivots) ---
  {
    const ch = village.adventHosts.chapel;
    const cGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.08, 8);
    const fGeo = new THREE.SphereGeometry(0.018, 8, 8);
    for (const fx of [-0.32, 0.32]) {
      for (const dx of [-0.045, 0.045]) {
        const pivot = new THREE.Group();
        pivot.position.set(fx * ch.width + dx, 0.21 * ch.height, 0.055);
        const c = new THREE.Mesh(cGeo, waxMat);
        c.castShadow = false;
        pivot.add(c);
        const f = new THREE.Mesh(fGeo, flameMat);
        f.position.y = 0.05;
        f.castShadow = false;
        pivot.add(f);
        ch.group.add(pivot);
        registerScalePopPivot(10, pivot);
      }
    }
  }

  // --- DAY 11: Field-mouse carollers on the green (moved clear of shop arch to (-2.7, 4.45)) ---
  let carollersPivot: THREE.Object3D;
  {
    const res = addGroundedCutout(11, root, carollersImg, {
      id: 'adventCarollers',
      x: -2.7,
      z: 4.45,
      height: 0.95,
      isolatedOnWhite: true,
      rotY: 0.14,
      emissive: '#ffd278',
      emissiveIntensity: 0.14,
    });
    carollersPivot = res.pivot;
    const lanternGlow = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), flameMat);
    lanternGlow.position.set(-res.width * 0.25, 0.36, 0.045);
    lanternGlow.castShadow = false;
    res.mesh.add(lanternGlow);
  }

  // --- DAY 12: Hot Chestnut Brazier beside the Wreath Stall (hostMoment: 7) ---
  let coalMat: THREE.MeshStandardMaterial;
  {
    const bx = -3.88;
    const bz = 3.72;
    const res = addGroundedCutout(12, village.momentPieces[7], drawChestnutBrazierCanvas(), {
      id: 'adventChestnutBrazier',
      x: bx,
      z: bz,
      height: 0.48,
      isolatedOnWhite: false,
      rotY: 0.16,
      driftHeight: 0.055,
    });
    coalMat = new THREE.MeshStandardMaterial({
      color: '#ff9044',
      emissive: new THREE.Color('#ff5d1a'),
      emissiveIntensity: 1.9,
      roughness: 0.4,
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), coalMat);
    glow.position.set(0, 0.34, 0.03);
    glow.castShadow = false;
    res.mesh.add(glow);
  }

  // --- DAY 13: St Lucia tray at Bramble & Crumb bakery doorstep (hostMoment: 1) ---
  {
    const b = village.adventHosts.bakery;
    addGroundedCutout(13, b.group, drawStLuciaTrayCanvas(), {
      id: 'adventStLuciaTray',
      x: 0.24 * b.width,
      z: 0.16,
      height: 0.32,
      isolatedOnWhite: false,
      localInBuilding: true,
      emissive: '#ffcf76',
      emissiveIntensity: 0.12,
      driftHeight: 0.05,
    });
  }

  // --- DAY 14: Holly Mail Car on the train loop (hostMoment: 6) ---
  const day14Proxy = new THREE.Group();
  root.add(day14Proxy);
  registerScalePopPivot(14, day14Proxy);

  // --- DAY 15: The Snow-Dog beside the London Snowman (hostMoment: null) ---
  {
    addGroundedCutout(15, root, drawSnowDogCanvas(), {
      id: 'adventSnowDog',
      x: 4.8,
      z: 1.52,
      height: 0.44,
      isolatedOnWhite: false,
      rotY: -0.2,
      driftHeight: 0.058,
    });
  }

  // --- DAY 16: Gift-wrapped folios in Alder & Co. window (hostMoment: 2) ---
  {
    const c = village.adventHosts.clockhouse;
    const pivot = new THREE.Group();
    pivot.position.set(-0.21 * c.width, 0.15 * c.height, 0.06);
    const bookKiss = prepareKissCutCanvas(drawGiftBookStackCanvas(), {
      maxSize: 220,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const books = buildExtrudedCardstockMesh(bookKiss, grain, {
      width: 0.42,
      height: 0.34,
      thickness: 0.02,
      gridRes: smallGridRes,
    });
    pivot.add(books);
    c.group.add(pivot);
    registerScalePopPivot(16, pivot);
  }

  // --- DAY 17: Sledging Hill Bonfire (hostMoment: 3) ---
  let bonfireLight: THREE.PointLight | null = null;
  {
    const fx = -4.65;
    const fz = -6.05;
    const res = addGroundedCutout(17, village.adventHosts.hillsMomentGroup, drawBonfireCanvas(), {
      id: 'adventHillBonfire',
      x: fx,
      z: fz,
      height: 0.56,
      isolatedOnWhite: false,
      emissive: '#ff9b42',
      emissiveIntensity: 0.72,
      driftHeight: 0.06,
    });
    if (!refs.isMobileTier) {
      bonfireLight = new THREE.PointLight('#ff9e44', 1.8, 5.2, 1.5);
      bonfireLight.position.set(0, 0.38, 0.25);
      res.anchor.add(bonfireLight);
    }
  }

  // --- DAY 18: Two Fox Kits beside the Woodland Fox (hostMoment: 4) ---
  {
    addGroundedCutout(18, village.adventHosts.foxMomentGroup, village.adventHosts.foxImg, {
      id: 'adventFoxKit_0',
      x: -6.18,
      z: 1.88,
      height: 0.47,
      isolatedOnWhite: true,
      rotY: 0.36,
      emissive: '#ffca68',
      emissiveIntensity: 0.12,
      driftHeight: 0.045,
    });
    addGroundedCutout(18, village.adventHosts.foxMomentGroup, village.adventHosts.foxImg, {
      id: 'adventFoxKit_1',
      x: -7.42,
      z: 1.92,
      height: 0.47,
      isolatedOnWhite: true,
      rotY: -0.22,
      emissive: '#ffca68',
      emissiveIntensity: 0.12,
      driftHeight: 0.045,
    });
  }

  // --- DAY 19: 7 glowing lanterns winding up the hill trail (per-dot scale pivots) ---
  {
    const dotGeo = new THREE.SphereGeometry(0.085, 10, 10);
    const haloGeo = new THREE.SphereGeometry(0.18, 10, 10);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#ffcf6e',
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    for (let i = 0; i < 7; i++) {
      const f = i / 6;
      const pivot = new THREE.Group();
      pivot.position.set(
        1.8 + f * 3.4 + Math.sin(f * Math.PI * 1.4) * 0.25,
        -1.45 + f * 2.05,
        -5.98,
      );
      const dot = new THREE.Mesh(dotGeo, flameMat);
      dot.castShadow = false;
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.castShadow = false;
      pivot.add(dot, halo);
      village.adventHosts.hillsMomentGroup.add(pivot);
      registerScalePopPivot(19, pivot);
    }
  }

  // --- DAY 20: Gold star atop St. Jude's bell-cote (per-item scale pivot) ---
  {
    const ch = village.adventHosts.chapel;
    const pivot = new THREE.Group();
    pivot.position.set(0, 1.035 * ch.height, 0.045);
    const star = buildExtrudedCardstockMesh(starKiss, grain, {
      width: 0.34,
      height: 0.34,
      thickness: 0.022,
      gridRes: smallGridRes,
      emissive: '#ffd56b',
      emissiveIntensity: 0.28,
    });
    pivot.add(star);
    ch.group.add(pivot);
    registerScalePopPivot(20, pivot);
  }

  // --- DAY 21: Holly wreath on the printing-house chimney (per-item scale pivot) ---
  {
    const pivot = new THREE.Group();
    pivot.position.set(-2.38, 1.72, -0.235);
    const chWreath = buildExtrudedCardstockMesh(wreathKiss, grain, {
      width: 0.28,
      height: 0.28,
      thickness: 0.018,
      gridRes: smallGridRes,
    });
    pivot.add(chWreath);
    workshopGroup.add(pivot);
    registerScalePopPivot(21, pivot);
  }

  // --- DAY 22: The Royal Mail Postman beside the postbox (hostMoment: null, new AI art) ---
  {
    addGroundedCutout(22, root, postmanImg, {
      id: 'adventPostman',
      x: -4.25,
      z: 1.98,
      height: 1.0,
      isolatedOnWhite: true,
      rotY: 0.22,
      driftHeight: 0.075,
    });
  }

  // --- DAY 23: Parcels on workshop step & every neighbour doorstep ---
  {
    const parcelCoords = [-0.55, 0.0, 0.55];
    parcelCoords.forEach((px, idx) => {
      addGroundedCutout(23, root, drawMiniParcelCanvas((idx % 3) as 0 | 1 | 2), {
        id: `adventStepParcel_${idx}`,
        x: px,
        z: 0.85,
        height: 0.24,
        isolatedOnWhite: false,
        driftHeight: 0.04,
      });
    });

    const buildingDrops: Array<{
      host: { group: THREE.Group; width: number };
      fx: number;
      variant: 0 | 1 | 2;
      id: string;
    }> = [
      { host: village.adventHosts.bakery, fx: 0.42, variant: 0, id: 'adventDoorParcel_bakery' },
      { host: village.adventHosts.clockhouse, fx: 0.02, variant: 1, id: 'adventDoorParcel_clockhouse' },
      { host: village.adventHosts.toymaker, fx: 0.4, variant: 2, id: 'adventDoorParcel_toymaker' },
      { host: village.adventHosts.chapel, fx: -0.16, variant: 0, id: 'adventDoorParcel_chapel' },
    ];
    for (const d of buildingDrops) {
      addGroundedCutout(23, d.host.group, drawMiniParcelCanvas(d.variant), {
        id: d.id,
        x: d.fx * d.host.width,
        z: 0.16,
        height: 0.24,
        isolatedOnWhite: false,
        localInBuilding: true,
        driftHeight: 0.04,
      });
    }
  }

  // --- DAY 24: 5 stockings along the arch sides (per-stocking scale pivots) ---
  {
    const berryKiss = prepareKissCutCanvas(drawStockingCanvas('berry'), {
      maxSize: 160,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const pineKiss = prepareKissCutCanvas(drawStockingCanvas('pine'), {
      maxSize: 160,
      marginPx: 4,
      isIsolatedOnWhite: false,
    });
    const spots: Array<{ x: number; y: number; rotZ: number; variant: 'berry' | 'pine' }> = [
      { x: -1.9, y: -0.34, rotZ: 0.08, variant: 'berry' },
      { x: -1.58, y: 0.04, rotZ: 0.04, variant: 'pine' },
      { x: -1.2, y: 0.24, rotZ: 0.02, variant: 'berry' },
      { x: 1.2, y: 0.24, rotZ: -0.02, variant: 'pine' },
      { x: 1.98, y: -0.32, rotZ: -0.08, variant: 'berry' },
    ];
    for (const sp of spots) {
      const pivot = new THREE.Group();
      pivot.position.set(sp.x, sp.y, 0.62);
      pivot.rotation.z = sp.rotZ;
      const mesh = buildExtrudedCardstockMesh(
        sp.variant === 'berry' ? berryKiss : pineKiss,
        grain,
        {
          width: 0.21,
          height: 0.28,
          thickness: 0.018,
          gridRes: smallGridRes,
        },
      );
      pivot.add(mesh);
      workshopGroup.add(pivot);
      registerScalePopPivot(24, pivot);
    }
  }

  // --- DAY 25: Christmas Morning gifts (indoor workshop fir + courtyard pines) ---
  {
    const treeX = [-0.62, -0.32, -0.02];
    treeX.forEach((gx, idx) => {
      addGroundedCutout(25, workshopGroup, drawMiniParcelCanvas((idx % 3) as 0 | 1 | 2), {
        id: `adventFirGift_${idx}`,
        x: gx,
        z: -0.88,
        height: 0.24,
        isolatedOnWhite: false,
        indoor: true,
        driftHeight: 0,
      });
    });

    const outerSpots: Array<[number, number, 0 | 1 | 2]> = [
      [-2.52, 1.16, 0],
      [-3.14, 1.12, 1],
      [2.52, 1.16, 2],
      [3.14, 1.12, 0],
    ];
    outerSpots.forEach(([ox, oz, v], idx) => {
      addGroundedCutout(25, root, drawMiniParcelCanvas(v), {
        id: `adventPineGift_${idx}`,
        x: ox,
        z: oz,
        height: 0.24,
        isolatedOnWhite: false,
        driftHeight: 0.045,
      });
    });
  }

  const dayFactors = new Array<number>(26).fill(0);

  const disableShadows = () => {
    for (const list of dayGroups.values()) {
      for (const g of list) {
        g.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = false;
          }
        });
      }
    }
  };
  if (refs.isMobileTier) {
    disableShadows();
  }

  return {
    setDayFactor(day: number, factor: number) {
      dayFactors[day] = factor;
      if (day === 14) {
        village.setExtraMailCarVisible(factor > 0.25);
      }
      const list = dayGroups.get(day);
      if (!list) return;
      for (const g of list) {
        if (factor <= 0.004) {
          g.visible = false;
        } else {
          g.visible = true;
          if (g.userData.adventPop === 'scale') {
            g.scale.setScalar(Math.max(0.01, Math.min(1.03, factor)));
          } else if (g.userData.isAdventPivot) {
            applyAdventHingeFold(g, factor);
          }
        }
      }
    },
    getFocus(day: number) {
      const spec = ADVENT_DAYS.find((d) => d.day === day);
      return spec ? spec.focus : ADVENT_DAYS[0].focus;
    },
    update(t: number, _dt: number, openedDays: Set<number>) {
      const tStepped = Math.floor(t * 12) / 12;

      if (openedDays.has(4) && dayFactors[4] > 0.5) {
        lamplighterPivot.rotation.z = Math.sin(tStepped * 2.1) * 0.025;
      }
      if (openedDays.has(9) && dayFactors[9] > 0.5) {
        soldierPivot.position.x = soldierBaseX + Math.sin(t * 0.8 * Math.PI * 2) * 0.12;
      }
      if (openedDays.has(11) && dayFactors[11] > 0.5) {
        carollersPivot.rotation.z = Math.sin(tStepped * 2.8) * 0.035;
      }
      if (openedDays.has(12) && dayFactors[12] > 0.5) {
        coalMat.emissiveIntensity = 1.65 + 0.45 * Math.sin(t * 7.2);
      }
      if (openedDays.has(17) && dayFactors[17] > 0.5 && bonfireLight) {
        bonfireLight.intensity = 1.55 + 0.45 * Math.sin(t * 9.5);
      }
    },
    disableShadows,
  };
}
