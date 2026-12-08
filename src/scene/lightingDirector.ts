import * as THREE from 'three';

export type TreeLightMode = 0 | 1 | 2 | 3;

export interface LightingHandles {
  dormerLeftBackingMat: THREE.MeshStandardMaterial;
  dormerRightBackingMat: THREE.MeshStandardMaterial;
  dormerLight: THREE.PointLight;
  sconceSpot: THREE.SpotLight;
  sconceBulbMat: THREE.MeshStandardMaterial;
  lanternLeftBulbMat: THREE.MeshStandardMaterial;
  lanternRightBulbMat: THREE.MeshStandardMaterial;
  lanternLights: THREE.PointLight[];
  workshopWarmLights: THREE.PointLight[];
  treeFairyLight: THREE.PointLight;
  interiorBackMat: THREE.MeshStandardMaterial;
  setInteractiveOverrides: (opts: {
    sconceOn?: boolean | null;
    leftDormerOn?: boolean | null;
    rightDormerOn?: boolean | null;
    treeMode?: TreeLightMode;
    finaleShimmer?: number;
  }) => void;
  updateLights: (
    t: number,
    animTime: number,
    awaitingSpark?: boolean,
  ) => {
    dormersLit: boolean;
    sconceLit: boolean;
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
): LightingHandles {
  // =========================================================================
  // GROUP 0: COLD MIDNIGHT WINTER NIGHT (Always active)
  // =========================================================================
  const nightAmbient = new THREE.AmbientLight('#273e72', 0.74);
  scene.add(nightAmbient);

  const nightHemi = new THREE.HemisphereLight('#4f73b8', '#8393b0', 0.54);
  scene.add(nightHemi);

  const moonKey = new THREE.DirectionalLight('#7ca4eb', 0.94);
  moonKey.position.set(5.6, 9.2, 7.8);
  moonKey.target.position.set(0, -1.2, -0.5);
  moonKey.castShadow = true;
  moonKey.shadow.mapSize.set(2048, 2048);
  moonKey.shadow.camera.left = -10.5;
  moonKey.shadow.camera.right = 10.5;
  moonKey.shadow.camera.top = 7.5;
  moonKey.shadow.camera.bottom = -7.5;
  moonKey.shadow.camera.near = 1.0;
  moonKey.shadow.camera.far = 26.0;
  moonKey.shadow.bias = -0.0006;
  moonKey.shadow.normalBias = 0.015;
  moonKey.shadow.radius = 3.5;
  scene.add(moonKey);
  scene.add(moonKey.target);

  // =========================================================================
  // GROUP 1: UPPER DORMER ARCHED WINDOWS
  // =========================================================================
  const dormerLight = new THREE.PointLight('#ffb047', 0, 5.2, 1.5);
  dormerLight.position.set(0, 1.25, 1.05);
  dormerLight.castShadow = false;
  scene.add(dormerLight);

  // =========================================================================
  // GROUP 2: LEFT BRICK WALL GOOSENECK SCONCE SPOTLIGHT
  // =========================================================================
  const sconceSpot = new THREE.SpotLight(
    '#ff9a36',
    0,
    6.4,
    Math.PI * 0.32,
    0.58,
    1.35,
  );
  sconceSpot.position.set(-3.55, 0.05, -0.78);
  sconceSpot.target.position.set(-3.20, -1.15, -0.78);
  sconceSpot.castShadow = false;
  scene.add(sconceSpot);
  scene.add(sconceSpot.target);

  // =========================================================================
  // GROUP 3: STOREFRONT LANTERNS, TREE FAIRY GLOW & WORKSHOP RIG
  // =========================================================================
  const lanternLeft = new THREE.PointLight('#ffa93a', 0, 6.8, 1.45);
  lanternLeft.position.set(-2.65, 0.32, 1.12);
  scene.add(lanternLeft);

  const lanternRight = new THREE.PointLight('#ffa93a', 0, 6.8, 1.45);
  lanternRight.position.set(2.65, 0.32, 1.12);
  scene.add(lanternRight);

  const workshopCenter = new THREE.PointLight('#ffbe5c', 0, 8.5, 1.35);
  workshopCenter.position.set(0.0, -0.45, 0.15);
  scene.add(workshopCenter);

  const workshopLeftDesk = new THREE.PointLight('#ffd07e', 0, 5.0, 1.45);
  workshopLeftDesk.position.set(-1.35, -0.75, 0.35);
  scene.add(workshopLeftDesk);

  const workshopRightPress = new THREE.PointLight('#ffc86b', 0, 5.2, 1.45);
  workshopRightPress.position.set(0.85, -0.75, 0.45);
  scene.add(workshopRightPress);

  const snowSpill = new THREE.PointLight('#ffb14d', 0, 7.4, 1.45);
  snowSpill.position.set(0.0, -1.45, 1.95);
  scene.add(snowSpill);

  const tabletopCardLight = new THREE.PointLight('#ffe2a8', 0, 5.5, 1.4);
  tabletopCardLight.position.set(1.85, -0.75, 3.35);
  scene.add(tabletopCardLight);

  const treeFairyLight = new THREE.PointLight('#ffcf6b', 0, 4.4, 1.6);
  treeFairyLight.position.set(-0.04, -0.75, -1.05);
  scene.add(treeFairyLight);

  const lanternLights = [lanternLeft, lanternRight];
  const workshopWarmLights = [
    workshopCenter,
    workshopLeftDesk,
    workshopRightPress,
    snowSpill,
    tabletopCardLight,
  ];

  let sconceOverride: boolean | null = null;
  let leftDormerOverride: boolean | null = null;
  let rightDormerOverride: boolean | null = null;
  let treeMode: TreeLightMode = 1;
  let finaleShimmer = 0;

  return {
    dormerLeftBackingMat,
    dormerRightBackingMat,
    dormerLight,
    sconceSpot,
    sconceBulbMat,
    lanternLeftBulbMat,
    lanternRightBulbMat,
    lanternLights,
    workshopWarmLights,
    treeFairyLight,
    interiorBackMat,
    setInteractiveOverrides(opts) {
      if (opts.sconceOn !== undefined) sconceOverride = opts.sconceOn;
      if (opts.leftDormerOn !== undefined) leftDormerOverride = opts.leftDormerOn;
      if (opts.rightDormerOn !== undefined) rightDormerOverride = opts.rightDormerOn;
      if (opts.treeMode !== undefined) treeMode = opts.treeMode;
      if (opts.finaleShimmer !== undefined) finaleShimmer = opts.finaleShimmer;
    },
    updateLights(t: number, animTime: number, awaitingSpark = false) {
      if (awaitingSpark) {
        // First 5 seconds: hushed midnight blue night with ONE softly breathing brass lamp cue
        const breathe = 0.78 + 0.22 * Math.sin(animTime * 2.1);
        dormerLeftBackingMat.emissiveIntensity = 0;
        dormerRightBackingMat.emissiveIntensity = 0;
        dormerLight.intensity = 0;

        sconceSpot.intensity = 9.5 * breathe;
        sconceBulbMat.emissiveIntensity = 2.4 * breathe;

        lanternLeftBulbMat.emissiveIntensity = 2.6 * breathe;
        lanternRightBulbMat.emissiveIntensity = 0;
        lanternLeft.intensity = 3.8 * breathe;
        lanternRight.intensity = 0;

        for (const l of workshopWarmLights) l.intensity = 0;
        treeFairyLight.intensity = 0;
        interiorBackMat.emissiveIntensity = 0;

        return { dormersLit: false, sconceLit: true, workshopLit: false };
      }

      const autoDormers = t >= 0.95;
      const autoSconce = t >= 2.05;
      const workshopLit = t >= 3.30;

      const leftLit = leftDormerOverride !== null ? leftDormerOverride : autoDormers;
      const rightLit = rightDormerOverride !== null ? rightDormerOverride : autoDormers;
      const sconceLit = sconceOverride !== null ? sconceOverride : autoSconce;

      const flicker =
        0.96 + 0.04 * Math.sin(animTime * 5.2) + 0.025 * Math.cos(animTime * 11.4);
      const shimmerBoost = 1 + finaleShimmer * (0.18 + 0.14 * Math.sin(animTime * 9.0));

      const dFactor = autoDormers ? Math.min(1, (t - 0.95) / 0.1) : 0;
      const lTarget = leftDormerOverride !== null ? (leftDormerOverride ? 1 : 0) : dFactor;
      const rTarget = rightDormerOverride !== null ? (rightDormerOverride ? 1 : 0) : dFactor;
      dormerLeftBackingMat.emissiveIntensity = lTarget * 2.15 * flicker;
      dormerRightBackingMat.emissiveIntensity = rTarget * 2.15 * flicker;
      dormerLight.intensity = Math.max(lTarget, rTarget) * 1.35 * flicker;

      const sFactor =
        sconceOverride !== null
          ? sconceOverride
            ? 1
            : 0
          : autoSconce
            ? Math.min(1, (t - 2.05) / 0.09)
            : 0;
      sconceSpot.intensity = sFactor * 11.8 * flicker;
      sconceBulbMat.emissiveIntensity = sFactor * 2.8;

      const wFactor = workshopLit ? Math.min(1, (t - 3.30) / 0.12) : 0;
      lanternLeftBulbMat.emissiveIntensity = wFactor * 2.6 * shimmerBoost;
      lanternRightBulbMat.emissiveIntensity = wFactor * 2.6 * shimmerBoost;
      for (const l of lanternLights) {
        l.intensity = wFactor * 3.6 * flicker * shimmerBoost;
      }

      workshopCenter.intensity = wFactor * 5.2 * flicker * shimmerBoost;
      workshopLeftDesk.intensity = wFactor * 3.4 * flicker;
      workshopRightPress.intensity = wFactor * 3.4 * flicker;
      snowSpill.intensity = wFactor * 2.5 * flicker;
      tabletopCardLight.intensity = wFactor * 1.7 * flicker;
      interiorBackMat.emissiveIntensity = wFactor * 0.24 * shimmerBoost;

      const treeStrength = treeMode === 0 ? 0 : treeMode === 1 ? 1.45 : 1.75;
      treeFairyLight.intensity = wFactor * treeStrength * flicker * shimmerBoost;

      return {
        dormersLit: leftLit || rightLit,
        sconceLit,
        workshopLit,
      };
    },
  };
}
