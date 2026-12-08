import './style.css';
import * as THREE from 'three';
import { RenderPipeline, WebGPURenderer } from 'three/webgpu';
import { pass, uniform } from 'three/tsl';
import { dof } from 'three/addons/tsl/display/DepthOfFieldNode.js';
import {
  buildWorkshopPopUp,
  type HotspotEntry,
  type HotspotId,
} from './scene/buildWorkshopPopUp';
import {
  COMMERCIAL_DURATION,
  evaluateCommercialShot,
  PRESET_VIEWS,
  type CameraPresetId,
} from './camera/commercialDirector';
import { FoleyAudio } from './audio/foleyAudio';
import {
  buildShareableCardUrl,
  exportCardAsPng,
  loadCardConfigFromUrl,
} from './state/cardCustomization';
import { paintGreetingCardCanvas } from './textures/workshopArt';
import { initWorkshopUI } from './ui/workshopUI';
import type { TreeLightMode } from './scene/lightingDirector';

type ActiveRenderer = WebGPURenderer | THREE.WebGLRenderer;

interface RendererBundle {
  renderer: ActiveRenderer;
  label: string;
  pipeline: RenderPipeline | null;
  focusDistUniform: { value: number } | null;
  focalLenUniform: { value: number } | null;
  bokehScaleUniform: { value: number } | null;
}

async function createRendererBundle(
  mount: HTMLElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
): Promise<RendererBundle> {
  try {
    const webgpuRenderer = new WebGPURenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    await webgpuRenderer.init();

    const backend = webgpuRenderer.backend as { isWebGPUBackend?: boolean } | undefined;
    const isWebGPU = Boolean(backend?.isWebGPUBackend);
    const label = isWebGPU ? 'WebGPU' : 'WebGL';

    webgpuRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    webgpuRenderer.setSize(mount.clientWidth, mount.clientHeight);
    webgpuRenderer.shadowMap.enabled = true;
    webgpuRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    webgpuRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    webgpuRenderer.toneMappingExposure = 1.08;

    let pipeline: RenderPipeline | null = null;
    let focusDistUniform: { value: number } | null = null;
    let focalLenUniform: { value: number } | null = null;
    let bokehScaleUniform: { value: number } | null = null;

    try {
      const scenePass = pass(scene, camera);
      const sceneColor = scenePass.getTextureNode('output');
      const sceneViewZ = scenePass.getViewZNode();

      const focusDistNode = uniform(8.2);
      const focalLenNode = uniform(4.4);
      const bokehScaleNode = uniform(1.6);

      focusDistUniform = focusDistNode;
      focalLenUniform = focalLenNode;
      bokehScaleUniform = bokehScaleNode;

      const dofPass = dof(
        sceneColor,
        sceneViewZ,
        focusDistNode,
        focalLenNode,
        bokehScaleNode,
      );

      pipeline = new RenderPipeline(webgpuRenderer);
      pipeline.outputNode = dofPass;
    } catch (dofErr) {
      console.warn('TSL DepthOfField pipeline unavailable, rendering directly:', dofErr);
      pipeline = null;
    }

    return {
      renderer: webgpuRenderer,
      label,
      pipeline,
      focusDistUniform,
      focalLenUniform,
      bokehScaleUniform,
    };
  } catch (err) {
    console.warn('WebGPURenderer initialization failed, falling back to WebGLRenderer:', err);
  }

  const webglRenderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  webglRenderer.setSize(mount.clientWidth, mount.clientHeight);
  webglRenderer.shadowMap.enabled = true;
  webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  webglRenderer.toneMappingExposure = 1.08;

  return {
    renderer: webglRenderer,
    label: 'WebGL',
    pipeline: null,
    focusDistUniform: null,
    focalLenUniform: null,
    bokehScaleUniform: null,
  };
}

async function main() {
  const mount = document.getElementById('canvas-mount');
  const loadingVeil = document.getElementById('loading-veil');
  const titleEl = document.getElementById('holiday-title');
  const hintEl = document.getElementById('explore-hint');
  const pillEl = document.getElementById('renderer-pill');
  const replayBtn = document.getElementById('btn-replay') as HTMLButtonElement | null;
  const snowBtn = document.getElementById('btn-snow') as HTMLButtonElement | null;
  const snapBtn = document.getElementById('btn-snap') as HTMLButtonElement | null;
  const soundBtn = document.getElementById('btn-sound') as HTMLButtonElement | null;
  const presetBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.preset-btn'),
  );

  if (
    !mount ||
    !loadingVeil ||
    !titleEl ||
    !hintEl ||
    !pillEl ||
    !replayBtn ||
    !snowBtn ||
    !snapBtn ||
    !soundBtn
  ) {
    throw new Error('Required DOM elements not found.');
  }

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050a18');

  const camera = new THREE.PerspectiveCamera(
    38,
    Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight),
    0.1,
    60,
  );

  const initialCardConfig = loadCardConfigFromUrl();
  const workshop = await buildWorkshopPopUp(scene, initialCardConfig);
  const bundle = await createRendererBundle(mount, scene, camera);
  const { renderer } = bundle;
  pillEl.textContent = bundle.label;
  mount.appendChild(renderer.domElement);

  const foley = new FoleyAudio();

  // Playback & interaction state
  let mode: 'commercial' | 'explore' = 'commercial';
  let activePreset: CameraPresetId = 'wide';
  let commercialElapsed = 0;
  let animElapsed = 0;
  let snap12fps = true;
  let blizzardMode = false;
  let lastSteppedAnim = -1;

  // Interactive prop state
  let exploreEnvelopeOpen = false;
  let envelopeOpenProgress = 0;
  let cardSlideProgress = 0;

  let treeLightMode: TreeLightMode = 1;
  let leftDormerOpen = false;
  let rightDormerOpen = false;
  let leftDormerFactor = 0;
  let rightDormerFactor = 0;
  let sconceOverride: boolean | null = null;
  let posterEdition: 0 | 1 | 2 = 0;
  let posterFlipTimer = 0;

  let bunnyBurstTimer = 0;
  let spawnedParcelCount = 0;
  let ladderBurstTimer = 0;
  let pressTurboTimer = 0;
  let postboxBounceTimer = 0;
  let snowmanBounceTimer = 0;
  let moonRingTimer = 0;
  let sleighFlightTimer = -1; // >= 0 while Santa sleigh glides across night sky
  let postboxMailTimer = -1;
  let finaleShimmerTimer = 0;

  // Custom Card Print-Run choreography state (-1 when inactive, 0..4.5 when printing!)
  let printRunTimer = -1;

  // Orbit & Zoom state in Free Explore mode
  let orbitAzimuth = 0;
  let orbitElevation = 0;
  let targetOrbitAzimuth = 0;
  let targetOrbitElevation = 0;
  let zoomMultiplier = 1.0;
  let targetZoomMultiplier = 1.0;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let dragLast = { x: 0, y: 0 };

  // Track lighting beats for commercial foley
  let prevDormersLit = false;
  let prevSconceLit = false;
  let prevWorkshopLit = false;
  let prevEnvOpened = false;

  // Smoothed camera pose
  const currentCamPos = new THREE.Vector3(0, -0.35, 8.2);
  const currentLookAt = new THREE.Vector3(0, -0.45, -0.6);
  const currentFocusDist = { val: 8.2 };
  const currentFocalLen = { val: 4.4 };
  const currentBokeh = { val: 1.6 };

  let targetPtrX = 0;
  let targetPtrY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;

  const syncPresetUI = (preset: CameraPresetId | null) => {
    for (const btn of presetBtns) {
      btn.classList.toggle('is-active', btn.dataset.preset === preset);
    }
  };

  const enterExplorePreset = (preset: CameraPresetId, resetOrbit = true) => {
    mode = 'explore';
    activePreset = preset;
    syncPresetUI(preset);
    if (resetOrbit) {
      targetOrbitAzimuth = 0;
      targetOrbitElevation = 0;
      targetZoomMultiplier = 1.0;
    }
    if (preset === 'openCard') {
      if (!exploreEnvelopeOpen) {
        foley.playPaperRustle(0.28);
      }
      exploreEnvelopeOpen = true;
    }
    hintEl.classList.add('is-visible');
  };

  const ui = initWorkshopUI(initialCardConfig, {
    onConfigChange(nextConfig) {
      workshop.updateGreetingCardTexture(nextConfig);
    },
    onPrintOnPress(nextConfig) {
      workshop.updateGreetingCardTexture(nextConfig);
      foley.unlock();
      foley.playLetterpressCycle();
      exploreEnvelopeOpen = false;
      envelopeOpenProgress = 0;
      cardSlideProgress = 0;
      pressTurboTimer = 2.4;
      printRunTimer = 0;
      enterExplorePreset('pressBear', true);
      const justCompletedAll = ui.discoverSecret('press');
      if (justCompletedAll) triggerGrandFinale();
      ui.showToast('🖨 Printing your custom holiday card on the letterpress...');
    },
    onShareLink(nextConfig) {
      const shareUrl = buildShareableCardUrl(nextConfig);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).then(
          () => ui.showToast('🔗 Shareable Christmas card link copied!'),
          () => ui.showToast('🔗 Link ready in browser address bar!'),
        );
      }
      window.history.replaceState(null, '', shareUrl);
    },
    onSavePng(nextConfig) {
      exportCardAsPng(paintGreetingCardCanvas, nextConfig);
      foley.playPaperRustle(0.2);
      ui.showToast('📸 Saved winterlight-christmas-card.png!');
    },
  });

  const triggerGrandFinale = () => {
    ui.setCollectorUnlocked();
    finaleShimmerTimer = 6.0;
    sleighFlightTimer = 0;
    foley.playWaxStamp();
    workshop.spawnBurst(new THREE.Vector3(0, 0.2, 0.6), 'star', 24);
    workshop.spawnBurst(new THREE.Vector3(1.72, -1.8, 2.65), 'star', 14);
  };

  const handleDiscoverSecret = (secretId?: string) => {
    if (!secretId) return;
    const completedAll = ui.discoverSecret(secretId);
    if (completedAll) {
      triggerGrandFinale();
    }
  };

  const startCommercial = () => {
    mode = 'commercial';
    commercialElapsed = 0;
    prevDormersLit = false;
    prevSconceLit = false;
    prevWorkshopLit = false;
    prevEnvOpened = false;
    exploreEnvelopeOpen = false;
    sconceOverride = null;
    leftDormerOpen = false;
    rightDormerOpen = false;
    workshop.lighting.setInteractiveOverrides({
      sconceOn: null,
      leftDormerOn: null,
      rightDormerOn: null,
    });
    printRunTimer = -1;
    workshop.deliveryEnvelope.visible = false;
    syncPresetUI(null);
    titleEl.classList.remove('is-visible');
    hintEl.classList.remove('is-visible');
  };

  // Hover + Drag + Click Raycaster setup
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const hotspotObjects = workshop.hotspots.map((h) => h.object);

  const findHotspotForHit = (hitObj: THREE.Object3D): HotspotEntry | null => {
    let cur: THREE.Object3D | null = hitObj;
    while (cur) {
      const match = workshop.hotspots.find((h) => h.object === cur);
      if (match) return match;
      cur = cur.parent;
    }
    return null;
  };

  const triggerHotspot = (id: HotspotId, hitPoint: THREE.Vector3) => {
    foley.unlock();

    if (id === 'snowEnvelope') {
      foley.playPaperRustle(0.28);
      if (mode === 'commercial') {
        enterExplorePreset('openCard');
      } else {
        exploreEnvelopeOpen = !exploreEnvelopeOpen;
        enterExplorePreset(exploreEnvelopeOpen ? 'openCard' : 'wide');
      }
      handleDiscoverSecret('card');
      return;
    }

    if (id === 'christmasTree') {
      treeLightMode = ((treeLightMode + 1) % 4) as TreeLightMode;
      workshop.lighting.setInteractiveOverrides({ treeMode: treeLightMode });
      foley.playSwitchClick(1.1);
      workshop.spawnBurst(hitPoint, 'star', 12);
      const modeNames = ['Moonlight Off', 'Warm Candlelight', '12fps Twinkle Chase', 'Berry & Gold'];
      ui.showToast(`🎄 Tree Lights: ${modeNames[treeLightMode]}`);
      handleDiscoverSecret('tree');
      return;
    }

    if (id === 'bunnyDesk') {
      bunnyBurstTimer = 1.4;
      foley.playPaperRustle(0.24);
      if (spawnedParcelCount < workshop.miniParcels.length) {
        workshop.miniParcels[spawnedParcelCount].visible = true;
        spawnedParcelCount++;
      } else {
        for (const p of workshop.miniParcels) p.visible = false;
        spawnedParcelCount = 1;
        workshop.miniParcels[0].visible = true;
      }
      workshop.spawnBurst(hitPoint, 'star', 10);
      handleDiscoverSecret('bunny');
      return;
    }

    if (id === 'bunnyLadder') {
      ladderBurstTimer = 1.3;
      foley.playPaperRustle(0.22);
      workshop.spawnBurst(hitPoint, 'star', 8);
      return;
    }

    if (id === 'pressBear') {
      pressTurboTimer = 2.0;
      foley.playLetterpressCycle();
      workshop.spawnBurst(hitPoint, 'star', 14);
      handleDiscoverSecret('press');
      ui.showToast('🐻 Letterpress roaring! Open "Write Card" to print your own!');
      return;
    }

    if (id === 'santaPoster') {
      posterEdition = ((posterEdition + 1) % 3) as 0 | 1 | 2;
      posterFlipTimer = 0.45;
      workshop.updatePosterEdition(posterEdition);
      foley.playPaperRustle(0.22);
      workshop.spawnBurst(hitPoint, 'star', 8);
      handleDiscoverSecret('gazette');
      return;
    }

    if (id === 'sideLamp') {
      const currentOn = sconceOverride !== null ? sconceOverride : true;
      sconceOverride = !currentOn;
      workshop.lighting.setInteractiveOverrides({ sconceOn: sconceOverride });
      foley.playSwitchClick(1.15);
      return;
    }

    if (id === 'leftDormer') {
      leftDormerOpen = !leftDormerOpen;
      workshop.lighting.setInteractiveOverrides({ leftDormerOn: true });
      foley.playSwitchClick(0.95);
      workshop.spawnBurst(hitPoint, 'star', 8);
      handleDiscoverSecret('attic');
      return;
    }

    if (id === 'rightDormer') {
      rightDormerOpen = !rightDormerOpen;
      workshop.lighting.setInteractiveOverrides({ rightDormerOn: true });
      foley.playSwitchClick(0.95);
      workshop.spawnBurst(hitPoint, 'star', 8);
      handleDiscoverSecret('attic');
      return;
    }

    if (id === 'postbox') {
      postboxBounceTimer = 0.9;
      postboxMailTimer = 0;
      sleighFlightTimer = 0;
      foley.playPaperRustle(0.25);
      workshop.spawnBurst(hitPoint, 'star', 14);
      handleDiscoverSecret('sleigh');
      ui.showToast('📮 Airmail posted to Santa!');
      return;
    }

    if (id === 'snowman') {
      snowmanBounceTimer = 1.0;
      foley.playSnowShake();
      workshop.spawnBurst(hitPoint, 'snow', 18);
      return;
    }

    if (id === 'skyMoon') {
      moonRingTimer = 1.4;
      sleighFlightTimer = 0;
      foley.playWaxStamp();
      workshop.spawnBurst(hitPoint, 'star', 14);
      handleDiscoverSecret('sleigh');
      return;
    }

    if (id === 'skyStar') {
      foley.playSwitchClick(1.3);
      workshop.spawnBurst(hitPoint, 'star', 12);
    }
  };

  // Pointer listeners on renderer canvas
  renderer.domElement.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    isDragging = true;
    dragStart = { x: e.clientX, y: e.clientY };
    dragLast = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener('pointermove', (e) => {
    const rect = mount.getBoundingClientRect();
    targetPtrX = Math.max(
      -1,
      Math.min(1, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1),
    );
    targetPtrY = Math.max(
      -1,
      Math.min(1, ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
    );

    if (isDragging && mode === 'explore') {
      const dx = e.clientX - dragLast.x;
      const dy = e.clientY - dragLast.y;
      dragLast = { x: e.clientX, y: e.clientY };
      targetOrbitAzimuth = Math.max(-0.85, Math.min(0.85, targetOrbitAzimuth - dx * 0.0042));
      targetOrbitElevation = Math.max(-0.08, Math.min(0.48, targetOrbitElevation + dy * 0.0032));
      ui.setTooltip(false);
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    // Hover raycast for interactive paper tag tooltip
    if (e.target === renderer.domElement) {
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hotspotObjects, true);
      const entry = hits.length > 0 ? findHotspotForHit(hits[0].object) : null;
      if (entry) {
        renderer.domElement.style.cursor = 'pointer';
        ui.setTooltip(true, entry.label, e.clientX, e.clientY);
      } else {
        renderer.domElement.style.cursor = mode === 'explore' ? 'grab' : 'default';
        ui.setTooltip(false);
      }
    } else {
      ui.setTooltip(false);
    }
  });

  window.addEventListener('pointerup', (e) => {
    const wasDragging = isDragging;
    isDragging = false;
    if (!wasDragging) return;

    const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
    if (moved < 6 && e.target === renderer.domElement) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hotspotObjects, true);
      if (hits.length > 0) {
        const entry = findHotspotForHit(hits[0].object);
        if (entry) {
          triggerHotspot(entry.id, hits[0].point);
        }
      }
    }
  });

  // Scroll wheel zoom in Free Explore mode
  renderer.domElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (mode !== 'explore') {
        enterExplorePreset(activePreset, false);
      }
      targetZoomMultiplier = Math.max(
        0.52,
        Math.min(1.42, targetZoomMultiplier + e.deltaY * 0.0009),
      );
    },
    { passive: false },
  );

  // Two-finger pinch zoom & single-finger touch parallax
  let prevPinchDist: number | null = null;
  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
        if (prevPinchDist !== null) {
          const delta = prevPinchDist - d;
          targetZoomMultiplier = Math.max(
            0.52,
            Math.min(1.42, targetZoomMultiplier + delta * 0.003),
          );
        }
        prevPinchDist = d;
      } else if (e.touches.length === 1) {
        prevPinchDist = null;
        const rect = mount.getBoundingClientRect();
        targetPtrX = Math.max(
          -1,
          Math.min(1, ((e.touches[0].clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1),
        );
        targetPtrY = Math.max(
          -1,
          Math.min(1, ((e.touches[0].clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1),
        );
      }
    },
    { passive: true },
  );
  window.addEventListener('touchend', () => {
    prevPinchDist = null;
  });

  document.addEventListener('mouseleave', () => {
    targetPtrX = 0;
    targetPtrY = 0;
    ui.setTooltip(false);
  });

  const handleResize = () => {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  // Control Bar Buttons
  replayBtn.addEventListener('click', () => {
    foley.unlock();
    startCommercial();
  });

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      foley.unlock();
      const preset = btn.dataset.preset as CameraPresetId | undefined;
      if (preset) {
        enterExplorePreset(preset, true);
      }
    });
  }

  snowBtn.addEventListener('click', () => {
    blizzardMode = !blizzardMode;
    snowBtn.textContent = blizzardMode ? '❄ Snow: Blizzard' : '❄ Snow: Cozy';
    snowBtn.classList.toggle('is-active', blizzardMode);
    snowBtn.setAttribute('aria-pressed', String(blizzardMode));
    foley.playSnowShake();
  });

  snapBtn.addEventListener('click', () => {
    snap12fps = !snap12fps;
    snapBtn.textContent = snap12fps ? '12fps: On' : '12fps: Off';
    snapBtn.classList.toggle('is-active', snap12fps);
    snapBtn.setAttribute('aria-pressed', String(snap12fps));
    lastSteppedAnim = -1;
  });

  soundBtn.addEventListener('click', () => {
    const next = !foley.isEnabled();
    foley.setEnabled(next);
    soundBtn.textContent = next ? 'Sound: On' : 'Sound: Off';
    soundBtn.classList.toggle('is-active', next);
    soundBtn.setAttribute('aria-pressed', String(next));
    if (next) foley.playSwitchClick(0.9);
  });

  // 12fps Stop-Motion Secondary Animation Update
  const updateStopMotion = (t: number, envOpen: number, cardSlide: number, workshopLit: boolean) => {
    // 1. Spectacles bunny desk ribbon flutter + click burst wiggle
    const bunnyAmp = bunnyBurstTimer > 0 ? 3.2 : 1.0;
    workshop.deskHandsGroup.position.y = -1.58 + Math.sin(t * 4.2 * bunnyAmp) * 0.012 * bunnyAmp;
    workshop.deskHandsGroup.rotation.z = Math.sin(t * 3.1 * bunnyAmp) * 0.055 * bunnyAmp;
    workshop.bunnyDeskGroup.rotation.z = bunnyBurstTimer > 0 ? Math.sin(t * 12) * 0.035 : 0;

    // 2. Ladder bunny hinged split-pin arm hoist
    const ladderAmp = ladderBurstTimer > 0 ? 2.4 : 1.0;
    workshop.ladderArmPivot.rotation.z = 0.05 + Math.sin(t * 2.3 * ladderAmp) * 0.14 * ladderAmp;
    workshop.bunnyLadderGroup.position.y =
      -2.31 + (ladderBurstTimer > 0 ? Math.abs(Math.sin(t * 8)) * 0.06 : 0);

    // 3. Printing press spoked flywheel (turbo speed on bear click or print run!)
    const wheelSpeed = pressTurboTimer > 0 ? 5.8 : 1.9;
    workshop.pressFlywheel.rotation.z = -t * wheelSpeed;
    workshop.bearPressGroup.rotation.z = pressTurboTimer > 0 ? Math.sin(t * 14) * 0.025 : 0;

    // 4. Flying paper envelopes swirling around workshop tree
    const tmpPos = new THREE.Vector3();
    for (const item of workshop.flyingEnvelopes) {
      const u = ((t * 0.16 + item.phaseOffset) % 1 + 1) % 1;
      workshop.envelopeCurve.getPointAt(u, tmpPos);
      item.mesh.position.copy(tmpPos);
      item.mesh.rotation.set(
        Math.sin(t * 2.2 + item.tiltSeed) * 0.35,
        Math.cos(t * 1.6 + item.tiltSeed) * 0.55,
        Math.sin(t * 2.9 + item.tiltSeed) * 0.42,
      );
      const pop = u < 0.08 ? u / 0.08 : u > 0.92 ? (1 - u) / 0.08 : 1;
      item.mesh.scale.setScalar(Math.max(0.01, pop));
    }

    // 5. Exterior pine trees & courtyard bounce reactions
    workshop.leftOuterTree.rotation.z = Math.sin(t * 1.1) * 0.018;
    workshop.rightOuterTree.rotation.z = Math.sin(t * 1.1 + 1.4) * 0.018;

    workshop.postboxGroup.position.y =
      -2.34 + (postboxBounceTimer > 0 ? Math.abs(Math.sin(t * 14)) * 0.12 : 0);
    workshop.postboxGroup.rotation.z =
      postboxBounceTimer > 0 ? Math.sin(t * 16) * 0.05 : 0;

    workshop.snowmanGroup.position.y =
      -2.34 + (snowmanBounceTimer > 0 ? Math.abs(Math.sin(t * 13)) * 0.14 : 0);
    workshop.snowmanGroup.rotation.z =
      snowmanBounceTimer > 0 ? Math.sin(t * 15) * 0.07 : Math.sin(t * 1.0) * 0.012;

    // 6. Sky Moon gentle mobile sway + stars twinkle
    workshop.skyMoon.rotation.z =
      Math.sin(t * 0.9) * 0.045 + (moonRingTimer > 0 ? Math.sin(t * 14) * 0.16 : 0);
    for (const s of workshop.skyStars) {
      const pulse = 0.88 + 0.15 * Math.sin(t * 2.2 + s.phase);
      s.mesh.scale.setScalar(s.baseScale * pulse);
      s.mesh.rotation.z = Math.sin(t * 1.3 + s.phase) * 0.14;
    }

    // 7. Attic owl & cat dormer peek-a-boo
    workshop.atticOwl.position.y = 0.88 + leftDormerFactor * 0.25;
    workshop.atticOwl.scale.setScalar(Math.max(0.01, leftDormerFactor));
    workshop.atticCat.position.y = 0.88 + rightDormerFactor * 0.24;
    workshop.atticCat.scale.setScalar(Math.max(0.01, rightDormerFactor));

    // 8. Holiday Gazette poster flip animation
    if (posterFlipTimer > 0) {
      const p = 1 - posterFlipTimer / 0.45;
      workshop.santaPosterMesh.rotation.y = -Math.PI / 2 + Math.sin(p * Math.PI) * 0.65;
      workshop.santaPosterMesh.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.12);
    } else {
      workshop.santaPosterMesh.rotation.y = -Math.PI / 2;
      workshop.santaPosterMesh.scale.setScalar(1);
    }

    // 9. Christmas Tree 18 miniature fairy light bulbs
    const activeTreeMode = workshopLit ? treeLightMode : 0;
    workshop.treeStarHaloMat.emissiveIntensity = activeTreeMode === 0 ? 0 : 2.2;
    for (const b of workshop.treeFairyBulbs) {
      if (activeTreeMode === 0) {
        b.mat.emissiveIntensity = 0;
      } else if (activeTreeMode === 1) {
        b.mat.emissive.set('#ffd36b');
        b.mat.emissiveIntensity = 1.65 + 0.35 * Math.sin(t * 2.5 + b.phase);
      } else if (activeTreeMode === 2) {
        b.mat.emissive.set('#ffe28a');
        const chase = Math.sin(t * 7.5 - b.index * 0.9) > 0.15 ? 2.6 : 0.35;
        b.mat.emissiveIntensity = chase;
      } else {
        const isRed = (b.index + Math.floor(t * 2.4)) % 2 === 0;
        b.mat.emissive.set(isRed ? '#ff5c4d' : '#ffd56e');
        b.mat.emissiveIntensity = 2.1;
      }
    }

    // 10. Foreground snow-ground hinged envelope flap & sliding greeting card
    workshop.envelopeFlapHinge.rotation.x = -envOpen * 3.07;
    workshop.greetingCard.position.x = cardSlide * 0.14;
    workshop.greetingCard.position.y = cardSlide * 0.46;
    workshop.greetingCard.position.z = 0.016 + cardSlide * 0.064;
    workshop.greetingCard.rotation.x = cardSlide * 0.10;
    workshop.greetingCard.rotation.z = -cardSlide * 0.12;

    // 11. Falling snow across Z-depth (Cozy vs Blizzard speed)
    const snowSpeedMul = blizzardMode ? 2.3 : 1.0;
    const topY = 5.4;
    const spanY = 8.0;
    for (const flake of workshop.snowParticles) {
      const rawY = flake.startY - t * flake.fallSpeed * snowSpeedMul;
      const wrappedY = topY - (((topY - rawY) % spanY + spanY) % spanY);
      flake.mesh.position.y = wrappedY;
      flake.mesh.position.x =
        flake.baseX +
        Math.sin(t * flake.swayFreq * snowSpeedMul + flake.phase) *
          flake.swayAmp *
          (blizzardMode ? 1.8 : 1.0);
      flake.mesh.rotation.z = t * flake.spinSpeed + flake.phase;
    }
  };

  loadingVeil.classList.add('is-hidden');
  updateStopMotion(0, 0, 0, false);

  let prevNow = performance.now();
  let useDirectFallbackRender = bundle.pipeline === null;
  const _orbitOffset = new THREE.Vector3();

  const tick = (now: number) => {
    const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
    prevNow = now;
    animElapsed += dt;

    // Decay transient interaction timers
    bunnyBurstTimer = Math.max(0, bunnyBurstTimer - dt);
    ladderBurstTimer = Math.max(0, ladderBurstTimer - dt);
    pressTurboTimer = Math.max(0, pressTurboTimer - dt);
    postboxBounceTimer = Math.max(0, postboxBounceTimer - dt);
    snowmanBounceTimer = Math.max(0, snowmanBounceTimer - dt);
    moonRingTimer = Math.max(0, moonRingTimer - dt);
    posterFlipTimer = Math.max(0, posterFlipTimer - dt);
    finaleShimmerTimer = Math.max(0, finaleShimmerTimer - dt);

    leftDormerFactor = THREE.MathUtils.lerp(
      leftDormerFactor,
      leftDormerOpen ? 1 : 0,
      1 - Math.exp(-8.5 * dt),
    );
    rightDormerFactor = THREE.MathUtils.lerp(
      rightDormerFactor,
      rightDormerOpen ? 1 : 0,
      1 - Math.exp(-8.5 * dt),
    );

    // Santa sleigh flyover animation (5.5s arc across starry sky)
    if (sleighFlightTimer >= 0) {
      sleighFlightTimer += dt;
      const u = sleighFlightTimer / 5.5;
      if (u >= 1) {
        sleighFlightTimer = -1;
        workshop.santaSleigh.visible = false;
      } else {
        workshop.santaSleigh.visible = true;
        const tStepped = snap12fps ? Math.floor(u * 66) / 66 : u;
        workshop.santaSleigh.position.set(
          THREE.MathUtils.lerp(-11.5, 11.5, tStepped),
          2.65 + Math.sin(tStepped * Math.PI) * 1.15 + Math.sin(tStepped * 22) * 0.08,
          -7.2,
        );
        workshop.santaSleigh.rotation.z = Math.cos(tStepped * Math.PI) * 0.14;
      }
    }

    // Postbox airmail envelope soaring toward the moon
    if (postboxMailTimer >= 0) {
      postboxMailTimer += dt;
      const u = postboxMailTimer / 1.9;
      if (u >= 1) {
        postboxMailTimer = -1;
        workshop.postboxMailMesh.visible = false;
      } else {
        workshop.postboxMailMesh.visible = true;
        workshop.postboxMailMesh.position.set(
          THREE.MathUtils.lerp(-4.08, -4.35, u),
          THREE.MathUtils.lerp(-1.4, 3.05, Math.pow(u, 0.78)),
          THREE.MathUtils.lerp(1.2, -8.5, u),
        );
        workshop.postboxMailMesh.rotation.set(u * 4, u * 6, Math.sin(u * 10) * 0.4);
        workshop.postboxMailMesh.scale.setScalar(1 - u * 0.5);
      }
    }

    // Custom Card Print-Run Choreography (4.5s: Bear cranks -> Envelope flies -> Lands -> Opens!)
    if (printRunTimer >= 0) {
      printRunTimer += dt;
      if (printRunTimer < 1.15) {
        workshop.deliveryEnvelope.visible = false;
      } else if (printRunTimer < 2.9) {
        const u = (printRunTimer - 1.15) / 1.75;
        if (u > 0.35 && activePreset !== 'openCard') {
          enterExplorePreset('openCard', true);
        }
        workshop.deliveryEnvelope.visible = true;
        workshop.deliveryCurve.getPointAt(u, workshop.deliveryEnvelope.position);
        workshop.deliveryEnvelope.rotation.set(
          -u * Math.PI * 0.5,
          u * Math.PI * 2.0,
          Math.sin(u * Math.PI) * 0.35,
        );
        workshop.deliveryEnvelope.scale.setScalar(0.65 + u * 0.55);
      } else {
        if (workshop.deliveryEnvelope.visible) {
          workshop.deliveryEnvelope.visible = false;
          exploreEnvelopeOpen = true;
          foley.playWaxStamp();
          workshop.spawnBurst(new THREE.Vector3(1.72, -2.0, 2.65), 'star', 14);
        }
        if (printRunTimer > 4.4) {
          printRunTimer = -1;
        }
      }
    }

    workshop.updateBursts(dt);

    // Smooth 60fps pointer & orbit damping
    const damp = 1 - Math.exp(-6.2 * dt);
    smoothPtrX += (targetPtrX - smoothPtrX) * damp;
    smoothPtrY += (targetPtrY - smoothPtrY) * damp;
    orbitAzimuth += (targetOrbitAzimuth - orbitAzimuth) * damp;
    orbitElevation += (targetOrbitElevation - orbitElevation) * damp;
    zoomMultiplier += (targetZoomMultiplier - zoomMultiplier) * damp;

    const aspect = Math.max(0.5, mount.clientWidth / Math.max(1, mount.clientHeight));

    if (mode === 'commercial') {
      commercialElapsed += dt;
      if (commercialElapsed >= COMMERCIAL_DURATION) {
        enterExplorePreset('wide', true);
        exploreEnvelopeOpen = true;
      }
    }

    const tLighting = mode === 'commercial' ? commercialElapsed : 99.0;
    workshop.lighting.setInteractiveOverrides({
      finaleShimmer: Math.min(1, finaleShimmerTimer / 1.5),
    });
    const lightState = workshop.lighting.updateLights(tLighting, animElapsed);

    if (mode === 'commercial') {
      if (lightState.dormersLit && !prevDormersLit) foley.playSwitchClick(0.95);
      if (lightState.sconceLit && !prevSconceLit) foley.playSwitchClick(1.1);
      if (lightState.workshopLit && !prevWorkshopLit) foley.playSwitchClick(1.25);
      prevDormersLit = lightState.dormersLit;
      prevSconceLit = lightState.sconceLit;
      prevWorkshopLit = lightState.workshopLit;
    }

    // Camera choreography + Dynamic Macro Autofocus
    if (mode === 'commercial') {
      const shot = evaluateCommercialShot(commercialElapsed, aspect);

      if (shot.envelopeOpenAmount > 0.05 && !prevEnvOpened) {
        prevEnvOpened = true;
        foley.playPaperRustle(0.32);
      }

      const ptrScale = shot.shotIndex === 0 || shot.shotIndex === 6 ? 0.32 : 0.12;
      camera.position.set(
        shot.position.x + smoothPtrX * ptrScale,
        shot.position.y - smoothPtrY * ptrScale * 0.55,
        shot.position.z,
      );
      camera.lookAt(shot.lookAt);

      currentCamPos.copy(camera.position);
      currentLookAt.copy(shot.lookAt);
      currentFocusDist.val = shot.focusDistance;
      currentFocalLen.val = shot.focalLength;
      currentBokeh.val = shot.bokehScale;

      envelopeOpenProgress = shot.envelopeOpenAmount;
      cardSlideProgress = shot.cardSlideAmount;
      titleEl.classList.toggle('is-visible', shot.showTitle && !ui.isDrawerOpen());
    } else {
      const preset = PRESET_VIEWS[activePreset];
      const basePos = new THREE.Vector3(...preset.pos);
      const targetLook = new THREE.Vector3(...preset.lookAt);

      if (aspect < 1.2 && activePreset === 'wide') {
        const pushBack = (1.2 / Math.max(0.55, aspect) - 1) * 4.2;
        basePos.z += pushBack;
      }

      // Apply click-drag orbit & wheel/pinch zoom around targetLook
      _orbitOffset.copy(basePos).sub(targetLook).multiplyScalar(zoomMultiplier);
      if (Math.abs(orbitAzimuth) > 0.0005 || Math.abs(orbitElevation) > 0.0005) {
        const spherical = new THREE.Spherical().setFromVector3(_orbitOffset);
        spherical.theta += orbitAzimuth;
        spherical.phi = Math.max(0.35, Math.min(Math.PI * 0.56, spherical.phi - orbitElevation));
        _orbitOffset.setFromSpherical(spherical);
      }

      const targetPos = targetLook.clone().add(_orbitOffset);
      const parallaxAmp = activePreset === 'wide' ? 0.55 : 0.18;
      targetPos.x += smoothPtrX * parallaxAmp;
      targetPos.y -= smoothPtrY * parallaxAmp * 0.45;

      const camLerp = 1 - Math.exp(-5.5 * dt);
      currentCamPos.lerp(targetPos, camLerp);
      currentLookAt.lerp(targetLook, camLerp);

      // Dynamic Autofocus: keep the looked-at focal subject razor-sharp at any zoom/orbit!
      const liveFocusDist = currentCamPos.distanceTo(currentLookAt);
      currentFocusDist.val = THREE.MathUtils.lerp(currentFocusDist.val, liveFocusDist, camLerp);
      currentFocalLen.val = THREE.MathUtils.lerp(
        currentFocalLen.val,
        preset.focalLength * zoomMultiplier,
        camLerp,
      );
      currentBokeh.val = THREE.MathUtils.lerp(currentBokeh.val, preset.bokehScale, camLerp);

      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookAt);

      const targetEnv = exploreEnvelopeOpen ? 1 : 0;
      envelopeOpenProgress = THREE.MathUtils.lerp(
        envelopeOpenProgress,
        targetEnv,
        1 - Math.exp(-6.0 * dt),
      );
      const targetCard = exploreEnvelopeOpen && envelopeOpenProgress > 0.55 ? 1 : 0;
      cardSlideProgress = THREE.MathUtils.lerp(
        cardSlideProgress,
        targetCard,
        1 - Math.exp(-5.5 * dt),
      );

      titleEl.classList.toggle('is-visible', preset.showTitle && !ui.isDrawerOpen());
    }

    if (
      bundle.focusDistUniform &&
      bundle.focalLenUniform &&
      bundle.bokehScaleUniform
    ) {
      bundle.focusDistUniform.value = currentFocusDist.val;
      bundle.focalLenUniform.value = currentFocalLen.val;
      bundle.bokehScaleUniform.value = currentBokeh.val;
    }

    const tAnim = snap12fps ? Math.floor(animElapsed * 12) / 12 : animElapsed;
    if (!snap12fps || tAnim !== lastSteppedAnim) {
      lastSteppedAnim = tAnim;
      updateStopMotion(tAnim, envelopeOpenProgress, cardSlideProgress, lightState.workshopLit);
    }

    if (!useDirectFallbackRender && bundle.pipeline) {
      try {
        bundle.pipeline.render();
      } catch (renderErr) {
        console.warn('RenderPipeline DoF error, switching to direct render:', renderErr);
        useDirectFallbackRender = true;
        renderer.render(scene, camera);
      }
    } else {
      renderer.render(scene, camera);
    }

    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);
}

main().catch((err) => {
  console.error('Failed to start Winterlight Printing Co. diorama:', err);
});
