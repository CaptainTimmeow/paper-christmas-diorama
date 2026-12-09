import * as THREE from 'three';

export type TreeLightMode = 0 | 1 | 2 | 3;

export interface OpeningLightBeat {
  pageWashMix: number; // 0 = bright tabletop lighting on cream book page, 1 = midnight winter night
  dormersFactor: number;
  sconceFactor: number;
  lanternsFactor: number;
  workshopFactor: number;
  villageFactor: number;
}

export interface LightingHandles {
  dormerLeftBackingMat: THREE.MeshStandardMaterial;
  dormerRightBackingMat: THREE.MeshStandardMaterial;
  dormerLight: THREE.PointLight;
  sconceSpot: THREE.SpotLight;
  sconceBulbMat: THREE.MeshStandardMaterial;
  lanternLeftBulbMat: THREE.MeshStandardMaterial;
  lanternRightBulbMat: THREE.MeshStandardMaterial;
  pendantBulbMats: THREE.MeshStandardMaterial[];
  villageLampMats: THREE.MeshStandardMaterial[];
  lanternLights: THREE.PointLight[];
  workshopWarmLights: THREE.PointLight[];
  villageWarmLights: THREE.PointLight[];
  treeFairyLight: THREE.PointLight;
  interiorBackMat: THREE.MeshStandardMaterial;
  registerPendantBulb: (mat: THREE.MeshStandardMaterial) => void;
  registerVillageLamp: (mat: THREE.MeshStandardMaterial) => void;
  setInteractiveOverrides: (opts: {
    sconceOn?: boolean | null;
    leftDormerOn?: boolean | null;
    rightDormerOn?: boolean | null;
    treeMode?: TreeLightMode;
    finaleShimmer?: number;
    unlockedVillageRatio?: number;
  }) => void;
  updateLights: (
    animTime: number,
    openingBeat?: OpeningLightBeat | null,
  ) => {
    dormersLit: boolean;
    sconceLit: boolean;
    lanternsLit: boolean;
    workshopLit: boolean;
  };
}

export function createLightingDirector(
  scene: THREE.Scene,
  dormerLeftBackingMat: THREE.MeshStandardMaterial,
  dormerRightBackingMat: THREE.MeshStandardMaterial,
  sconceBulbMat: THREE.MeshStandardMaterial,
  lanternLeftBulbMat: THREE.MeshStandardMaterial,
  lanternRightBulbMat: THREE.MeshStandardMaterial,
  interiorBackMat: THREE.MeshStandardMaterial,
  isMobileTier = false,
): LightingHandles {
  // =========================================================================
  // GROUP 0: MIDNIGHT WINTER NIGHT / POP-UP PAGE READING LIGHT
  // =========================================================================
  const nightAmbient = new THREE.AmbientLight('#2c447a', 0.78);
  scene.add(nightAmbient);

  const nightHemi = new THREE.HemisphereLight('#567bc2', '#8796b2', 0.56);
  scene.add(nightHemi);

  const moonKey = new THREE.DirectionalLight('#82a9ef', 0.96);
  moonKey.position.set(6.4, 10.6, 8.6);
  moonKey.target.position.set(0, -1.2, 0.4);
  moonKey.castShadow = true;
  const shadowRes = isMobileTier ? 1024 : 2048;
  moonKey.shadow.mapSize.set(shadowRes, shadowRes);
  moonKey.shadow.camera.left = -14.5;
  moonKey.shadow.camera.right = 14.5;
  moonKey.shadow.camera.top = 9.0;
  moonKey.shadow.camera.bottom = -9.0;
  moonKey.shadow.camera.near = 1.0;
  moonKey.shadow.camera.far = 32.0;
  moonKey.shadow.bias = -0.0005;
  moonKey.shadow.normalBias = 0.018;
  moonKey.shadow.radius = 4.2;
  scene.add(moonKey);
  scene.add(moonKey.target);

  // =========================================================================
  // GROUP 1: UPPER DORMER ARCHED WINDOWS
  // =========================================================================
  const dormerLight = new THREE.PointLight('#ffb047', 0, 5.4, 1.5);
  dormerLight.position.set(0, 1.25, 1.05);
  scene.add(dormerLight);

  // =========================================================================
  // GROUP 2: LEFT BRICK WALL GOOSENECK SCONCE SPOTLIGHT
  // =========================================================================
  const sconceSpot = new THREE.SpotLight(
    '#ff9a36',
    0,
    6.6,
    Math.PI * 0.34,
    0.58,
    1.35,
  );
  sconceSpot.position.set(-3.55, 0.05, -0.78);
  sconceSpot.target.position.set(-3.2, -1.15, -0.78);
  scene.add(sconceSpot);
  scene.add(sconceSpot.target);

  // =========================================================================
  // GROUP 3: STOREFRONT LANTERNS, WORKSHOP RIG & VILLAGE STREET POOLS
  // (Kept compact <= 10 PointLights total so throttled mobile shaders fly!)
  // =========================================================================
  const lanternLeft = new THREE.PointLight('#ffa93a', 0, 7.0, 1.45);
  lanternLeft.position.set(-2.65, 0.32, 1.15);
  scene.add(lanternLeft);

  const lanternRight = new THREE.PointLight('#ffa93a', 0, 7.0, 1.45);
  lanternRight.position.set(2.65, 0.32, 1.15);
  scene.add(lanternRight);

  const workshopCenter = new THREE.PointLight('#ffbf5e', 0, 9.0, 1.35);
  workshopCenter.position.set(0.0, -0.35, 0.15);
  scene.add(workshopCenter);

  const workshopPressBed = new THREE.PointLight('#ffd484', 0, 5.6, 1.4);
  workshopPressBed.position.set(0.45, -0.82, 0.45);
  scene.add(workshopPressBed);

  const snowSpill = new THREE.PointLight('#ffbc5e', 0, 10.5, 1.3);
  snowSpill.position.set(0.0, 0.35, 6.2);
  scene.add(snowSpill);

  const treeFairyLight = new THREE.PointLight('#ffcf6b', 0, 4.6, 1.6);
  treeFairyLight.position.set(-0.04, -0.75, -1.1);
  scene.add(treeFairyLight);

  // Two wide warm street fill lights placed IN FRONT of the foreground green (z = 6.4)
  // so the +Z front faces of all buildings, stall, footbridge, skaters, and train glow warmly!
  const westVillageFill = new THREE.PointLight('#ffc068', 0, 14.5, 1.25);
  westVillageFill.position.set(-5.6, 0.85, 6.4);
  scene.add(westVillageFill);

  const eastVillageFill = new THREE.PointLight('#ffc068', 0, 14.5, 1.25);
  eastVillageFill.position.set(5.6, 0.85, 6.4);
  scene.add(eastVillageFill);

  const lanternLights = [lanternLeft, lanternRight];
  const workshopWarmLights = [workshopCenter, workshopPressBed, snowSpill];
  const villageWarmLights = [westVillageFill, eastVillageFill];
  const pendantBulbMats: THREE.MeshStandardMaterial[] = [];
  const villageLampMats: THREE.MeshStandardMaterial[] = [];

  let sconceOverride: boolean | null = null;
  let leftDormerOverride: boolean | null = null;
  let rightDormerOverride: boolean | null = null;
  let treeMode: TreeLightMode = 1;
  let finaleShimmer = 0;
  let unlockedVillageRatio = 0;

  const nightAmbCol = new THREE.Color('#2c447a');
  const pageAmbCol = new THREE.Color('#fff7ea');
  const nightKeyCol = new THREE.Color('#82a9ef');
  const pageKeyCol = new THREE.Color('#fff5e4');

  return {
    dormerLeftBackingMat,
    dormerRightBackingMat,
    dormerLight,
    sconceSpot,
    sconceBulbMat,
    lanternLeftBulbMat,
    lanternRightBulbMat,
    pendantBulbMats,
    villageLampMats,
    lanternLights,
    workshopWarmLights,
    villageWarmLights,
    treeFairyLight,
    interiorBackMat,
    registerPendantBulb(mat) {
      pendantBulbMats.push(mat);
    },
    registerVillageLamp(mat) {
      villageLampMats.push(mat);
    },
    setInteractiveOverrides(opts) {
      if (opts.sconceOn !== undefined) sconceOverride = opts.sconceOn;
      if (opts.leftDormerOn !== undefined) leftDormerOverride = opts.leftDormerOn;
      if (opts.rightDormerOn !== undefined) rightDormerOverride = opts.rightDormerOn;
      if (opts.treeMode !== undefined) treeMode = opts.treeMode;
      if (opts.finaleShimmer !== undefined) finaleShimmer = opts.finaleShimmer;
      if (opts.unlockedVillageRatio !== undefined) {
        unlockedVillageRatio = opts.unlockedVillageRatio;
      }
    },
    updateLights(animTime: number, openingBeat: OpeningLightBeat | null = null) {
      const flicker =
        0.965 + 0.035 * Math.sin(animTime * 4.8) + 0.02 * Math.cos(animTime * 10.6);
      const shimmerBoost = 1 + finaleShimmer * (0.2 + 0.14 * Math.sin(animTime * 8.5));

      const nightMix = openingBeat ? openingBeat.pageWashMix : 1.0;
      nightAmbient.color.copy(pageAmbCol).lerp(nightAmbCol, nightMix);
      nightAmbient.intensity = THREE.MathUtils.lerp(1.55, 0.8 + unlockedVillageRatio * 0.12, nightMix);
      nightHemi.intensity = THREE.MathUtils.lerp(0.85, 0.56, nightMix);
      moonKey.color.copy(pageKeyCol).lerp(nightKeyCol, nightMix);
      moonKey.intensity = THREE.MathUtils.lerp(1.15, 0.96, nightMix);

      const dBase = openingBeat ? openingBeat.dormersFactor : 1.0;
      const sBase = openingBeat ? openingBeat.sconceFactor : 1.0;
      const lBase = openingBeat ? openingBeat.lanternsFactor : 1.0;
      const wBase = openingBeat ? openingBeat.workshopFactor : 1.0;
      const vBase = openingBeat ? openingBeat.villageFactor : 1.0;

      const lDormer =
        leftDormerOverride !== null && !openingBeat
          ? leftDormerOverride
            ? 1
            : 0.25
          : dBase;
      const rDormer =
        rightDormerOverride !== null && !openingBeat
          ? rightDormerOverride
            ? 1
            : 0.25
          : dBase;

      dormerLeftBackingMat.emissiveIntensity = lDormer * 2.15 * flicker;
      dormerRightBackingMat.emissiveIntensity = rDormer * 2.15 * flicker;
      dormerLight.intensity = Math.max(lDormer, rDormer) * 1.4 * flicker;

      const sFactor =
        sconceOverride !== null && !openingBeat ? (sconceOverride ? 1 : 0) : sBase;
      sconceSpot.intensity = sFactor * 11.5 * flicker;
      sconceBulbMat.emissiveIntensity = sFactor * 2.8;

      lanternLeftBulbMat.emissiveIntensity = lBase * 2.6 * shimmerBoost;
      lanternRightBulbMat.emissiveIntensity = lBase * 2.6 * shimmerBoost;
      for (const l of lanternLights) {
        l.intensity = lBase * 3.7 * flicker * shimmerBoost;
      }

      workshopCenter.intensity = wBase * 5.6 * flicker * shimmerBoost;
      workshopPressBed.intensity = wBase * 3.8 * flicker;
      snowSpill.intensity = wBase * 2.8 * flicker;
      interiorBackMat.emissiveIntensity = wBase * 0.25 * shimmerBoost;

      for (const pMat of pendantBulbMats) {
        pMat.emissiveIntensity = wBase * 2.5 * flicker * shimmerBoost;
      }

      const vStrength = vBase * (0.15 + 0.85 * unlockedVillageRatio);
      westVillageFill.intensity = vStrength * 4.8 * flicker * shimmerBoost;
      eastVillageFill.intensity = vStrength * 4.8 * flicker * shimmerBoost;
      for (const vMat of villageLampMats) {
        vMat.emissiveIntensity = vBase * 2.4 * flicker * shimmerBoost;
      }

      const treeStrength = treeMode === 0 ? 0 : treeMode === 1 ? 1.5 : 1.85;
      treeFairyLight.intensity = wBase * treeStrength * flicker * shimmerBoost;

      return {
        dormersLit: dBase > 0.5,
        sconceLit: sFactor > 0.5,
        lanternsLit: lBase > 0.5,
        workshopLit: wBase > 0.5,
      };
    },
  };
}
