import * as THREE from 'three';
import type { PaperGrainSet } from '../textures/paperTextures';
import {
  buildExtrudedCardstockMesh,
  prepareKissCutCanvas,
} from '../geometry/cardstockBuilder';
import {
  paintAdventCalendarBoardCanvas,
  paintAdventDoorFaceCanvas,
} from '../textures/adventArt';

export interface AdventCalendarHandles {
  group: THREE.Group;
  doorHitMeshes: THREE.Mesh[];
  setDoorOpen: (day: number, open: boolean, animate?: boolean) => void;
  setTodayHighlight: (day: number) => void;
  setOutOfSeason: (outOfSeason: boolean) => void;
  update: (t: number, dt: number) => void;
}

// Fixed shuffled order on a 5x5 grid with Day 25 in the center (index 12)
export const ADVENT_DOOR_ORDER: number[] = [
  14, 3, 21, 8, 19,
  11, 24, 5, 16, 2,
  18, 7, 25, 12, 22,
  6, 15, 20, 4, 13,
  9, 23, 1, 17, 10,
];

export function buildAdventCalendar(
  workshopGroup: THREE.Group,
  grain: PaperGrainSet,
  initialToday: number,
  inSeason: boolean,
): AdventCalendarHandles {
  const group = new THREE.Group();
  // Mounted flush on the outer east brick wall (+X face) mirroring the west Holiday Gazette poster
  group.position.set(3.275, -0.95, -0.78);
  group.rotation.y = Math.PI / 2;
  workshopGroup.add(group);

  const boardCanvas = paintAdventCalendarBoardCanvas(ADVENT_DOOR_ORDER, inSeason);
  const boardKiss = prepareKissCutCanvas(boardCanvas, {
    maxSize: 800,
    marginPx: 6,
    isIsolatedOnWhite: false,
    trimToVisible: false,
  });

  const boardW = 0.86;
  const boardH = 1.06;
  const boardMesh = buildExtrudedCardstockMesh(boardKiss, grain, {
    width: boardW,
    height: boardH,
    thickness: 0.022,
    gridRes: 28,
  });
  boardMesh.castShadow = false;
  group.add(boardMesh);

  // Wax seal dot shown only when calendar is out of season (Feb-Nov / day=0)
  const outSealMat = new THREE.MeshStandardMaterial({
    color: '#8c2a23',
    roughness: 0.72,
    metalness: 0.08,
  });
  const outOfSeasonSeal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.016, 18),
    outSealMat,
  );
  outOfSeasonSeal.rotation.x = Math.PI * 0.5;
  outOfSeasonSeal.position.set(0, -boardH * 0.42, 0.028);
  outOfSeasonSeal.visible = !inSeason;
  group.add(outOfSeasonSeal);

  // Build 25 individual hinged paper doors over the 5x5 cells
  const doorHitMeshes: THREE.Mesh[] = [];
  const doorStates = new Map<
    number,
    {
      pivot: THREE.Group;
      faceMat: THREE.MeshStandardMaterial;
      edgeMat: THREE.MeshStandardMaterial;
      isOpen: boolean;
      currentAngle: number;
      targetAngle: number;
      isToday: boolean;
    }
  >();

  const doorW = 0.128;
  const doorH = 0.146;
  const doorDepth = 0.008;
  const cellW = boardW * (112.8 / 688);
  const cellH = boardH * (128 / 848);
  const startX = -boardW * 0.5 + boardW * (62 / 688) + cellW * 0.5;
  const startY = boardH * 0.5 - boardH * (152 / 848) - cellH * 0.5;

  const doorGeo = new THREE.BoxGeometry(doorW, doorH, doorDepth);
  // Hinge around left edge of each paper flap
  doorGeo.translate(doorW * 0.5, 0, 0);

  const rawEdgeMat = new THREE.MeshStandardMaterial({
    color: '#e5dac3',
    roughness: 0.96,
  });

  const closedTexCache = new Map<number, THREE.CanvasTexture>();
  const makeDoorTexture = (day: number, mode: 'closed' | 'today' | 'future') => {
    const tex = new THREE.CanvasTexture(paintAdventDoorFaceCanvas(day, mode));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  let todayDay = inSeason ? initialToday : 0;

  for (let i = 0; i < 25; i++) {
    const day = ADVENT_DOOR_ORDER[i];
    const col = i % 5;
    const row = Math.floor(i / 5);
    const cellCx = startX + col * cellW;
    const cellCy = startY - row * cellH;

    const pivot = new THREE.Group();
    pivot.position.set(cellCx - doorW * 0.5, cellCy, 0.022);
    group.add(pivot);

    const mode: 'closed' | 'today' | 'future' =
      !inSeason || day > todayDay ? 'future' : day === todayDay ? 'today' : 'closed';
    const faceTex = makeDoorTexture(day, mode);
    closedTexCache.set(day, faceTex);

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.92,
      metalness: 0.0,
      emissive: new THREE.Color('#c89b44'),
      emissiveMap: faceTex,
      emissiveIntensity: mode === 'today' ? 0.25 : 0.0,
    });

    const doorMesh = new THREE.Mesh(doorGeo, [
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      rawEdgeMat,
      faceMat,
      rawEdgeMat,
    ]);
    doorMesh.castShadow = false;
    doorMesh.userData.adventDay = day;
    pivot.add(doorMesh);

    // Slightly enlarged invisible hit plate on the board face so clicking either closed or opened doors is effortless
    const hitPlane = new THREE.Mesh(
      new THREE.BoxGeometry(doorW + 0.014, doorH + 0.014, 0.03),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    hitPlane.position.set(cellCx, cellCy, 0.025);
    hitPlane.userData.adventDay = day;
    group.add(hitPlane);
    doorHitMeshes.push(hitPlane);

    doorStates.set(day, {
      pivot,
      faceMat,
      edgeMat: rawEdgeMat,
      isOpen: false,
      currentAngle: 0,
      targetAngle: 0,
      isToday: mode === 'today',
    });
  }

  const refreshDoorVisual = (day: number) => {
    const st = doorStates.get(day);
    if (!st) return;
    const mode: 'closed' | 'today' | 'future' =
      !inSeason || day > todayDay
        ? 'future'
        : day === todayDay && !st.isOpen
          ? 'today'
          : 'closed';
    st.isToday = mode === 'today';
    const old = st.faceMat.map;
    const nextTex = makeDoorTexture(day, mode);
    st.faceMat.map = nextTex;
    st.faceMat.emissiveMap = nextTex;
    st.faceMat.emissiveIntensity = mode === 'today' ? 0.25 : 0.0;
    st.faceMat.needsUpdate = true;
    if (old) old.dispose();
  };

  return {
    group,
    doorHitMeshes,
    setDoorOpen(day: number, open: boolean, animate = true) {
      const st = doorStates.get(day);
      if (!st) return;
      st.isOpen = open;
      st.targetAngle = open ? -1.9 : 0;
      if (!animate) {
        st.currentAngle = st.targetAngle;
        st.pivot.rotation.y = st.currentAngle;
      }
      refreshDoorVisual(day);
    },
    setTodayHighlight(day: number) {
      todayDay = day;
      inSeason = day > 0;
      outOfSeasonSeal.visible = !inSeason;
      for (let d = 1; d <= 25; d++) {
        refreshDoorVisual(d);
      }
    },
    setOutOfSeason(out: boolean) {
      inSeason = !out;
      if (out) todayDay = 0;
      outOfSeasonSeal.visible = out;
      for (let d = 1; d <= 25; d++) {
        refreshDoorVisual(d);
      }
    },
    update(t: number, dt: number) {
      let hasActiveAnimation = false;
      for (const st of doorStates.values()) {
        if (Math.abs(st.currentAngle - st.targetAngle) > 0.002 || (st.isToday && !st.isOpen)) {
          hasActiveAnimation = true;
          break;
        }
      }
      if (!hasActiveAnimation) return;

      const damp = 1 - Math.exp(-9.0 * dt);
      const tStepped = Math.floor(t * 12) / 12;
      for (const st of doorStates.values()) {
        if (Math.abs(st.currentAngle - st.targetAngle) > 0.002) {
          st.currentAngle = THREE.MathUtils.lerp(st.currentAngle, st.targetAngle, damp);
          st.pivot.rotation.y = st.currentAngle;
        }
        if (st.isToday && !st.isOpen) {
          st.faceMat.emissiveIntensity = 0.2 + 0.16 * Math.sin(tStepped * 3.8);
        }
      }
    },
  };
}
