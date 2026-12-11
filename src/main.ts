import '@fontsource/cormorant-garamond/400.css';
import '@fontsource/cormorant-garamond/400-italic.css';
import '@fontsource/cormorant-garamond/500.css';
import '@fontsource/cormorant-garamond/600.css';
import '@fontsource/cormorant-garamond/600-italic.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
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
import type { CuriosityTarget } from './scene/buildVillageWorld';
import {
  evaluateOpeningState,
  evaluatePaperHingeFold,
  getDynamicWideView,
  getResponsiveFov,
  MOMENTS,
  OPENING_DURATION,
  PRESET_VIEWS,
  type CameraPresetId,
} from './camera/commercialDirector';
import { FoleyAudio } from './audio/foleyAudio';
import {
  buildShareableCardUrl,
  exportCardAsPng,
  loadCardConfigFromUrl,
} from './state/cardCustomization';
import {
  ADVENT_DAYS,
  getAdventState,
  isChristmasEveFlyoverActive,
  loadOpenedAdventDays,
  saveOpenedAdventDays,
} from './state/advent';
import {
  appendReplyRecord,
  buildSeededQaReplies,
  loadStoredReplies,
  MAX_WINDOW_SLOTS,
  type ReplyWindowRecord,
} from './state/replies';
import { CURIOSITIES, type CuriosityId } from './state/curiosities';
import { paintGreetingCardCanvas } from './textures/workshopArt';
import { initEditorialUI } from './ui/editorialUI';
import type { TreeLightMode } from './scene/lightingDirector';

type ActiveRenderer = WebGPURenderer | THREE.WebGLRenderer;

interface RendererBundle {
  renderer: ActiveRenderer;
  pipeline: RenderPipeline | null;
  focusDistUniform: { value: number } | null;
  focalLenUniform: { value: number } | null;
  bokehScaleUniform: { value: number } | null;
}

async function createRendererBundle(
  mount: HTMLElement,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  isMobileTier: boolean,
): Promise<RendererBundle> {
  const maxDpr = isMobileTier ? 1.5 : 2.0;

  try {
    const webgpuRenderer = new WebGPURenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    await webgpuRenderer.init();

    webgpuRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    webgpuRenderer.setSize(mount.clientWidth, mount.clientHeight);
    webgpuRenderer.shadowMap.enabled = true;
    webgpuRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
    webgpuRenderer.toneMapping = THREE.ACESFilmicToneMapping;
    webgpuRenderer.toneMappingExposure = 1.08;

    let pipeline: RenderPipeline | null = null;
    let focusDistUniform: { value: number } | null = null;
    let focalLenUniform: { value: number } | null = null;
    let bokehScaleUniform: { value: number } | null = null;

    // Skip heavy multi-tap bokeh shader on mobile tier so throttled mobile maintains high FPS
    if (!isMobileTier) {
      try {
        const scenePass = pass(scene, camera);
        const sceneColor = scenePass.getTextureNode('output');
        const sceneViewZ = scenePass.getViewZNode();

        const focusDistNode = uniform(10.4);
        const focalLenNode = uniform(5.0);
        const bokehScaleNode = uniform(1.1);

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
    }

    return {
      renderer: webgpuRenderer,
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
  webglRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  webglRenderer.setSize(mount.clientWidth, mount.clientHeight);
  webglRenderer.shadowMap.enabled = true;
  webglRenderer.shadowMap.type = THREE.PCFSoftShadowMap;
  webglRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  webglRenderer.toneMappingExposure = 1.08;

  return {
    renderer: webglRenderer,
    pipeline: null,
    focusDistUniform: null,
    focalLenUniform: null,
    bokehScaleUniform: null,
  };
}

const runtimeErrors: string[] = [];
window.addEventListener('error', (ev) => {
  runtimeErrors.push(String(ev.message || ev.error || 'window.error'));
});
window.addEventListener('unhandledrejection', (ev) => {
  runtimeErrors.push(`unhandledrejection: ${String(ev.reason)}`);
});

async function main() {
  const mount = document.getElementById('canvas-mount');
  const loadingVeil = document.getElementById('loading-veil');
  if (!mount || !loadingVeil) {
    throw new Error('Required DOM elements not found.');
  }

  const isMobileTier =
    window.innerWidth <= 820 ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  const scene = new THREE.Scene();
  const nightBgColor = new THREE.Color('#050a18');
  const creamPageBgColor = new THREE.Color('#f4efe2');
  scene.background = creamPageBgColor.clone();

  const initAspect = Math.max(1, mount.clientWidth) / Math.max(1, mount.clientHeight);
  const camera = new THREE.PerspectiveCamera(
    getResponsiveFov(initAspect),
    initAspect,
    0.25,
    110,
  );

  const initialCardConfig = loadCardConfigFromUrl();
  const urlParams = new URLSearchParams(window.location.search);
  const qaDirective = urlParams.get('qa');
  if (qaDirective) {
    document.body.classList.add('is-qa-instant');
  }
  const skipOpeningFromParam = urlParams.get('skip') === '1';

  let adventState = getAdventState();
  if (adventState.today === 25) {
    initialCardConfig.editionMark = 'christmasDay';
  }

  const workshop = await buildWorkshopPopUp(scene, initialCardConfig, isMobileTier);
  const bundle = await createRendererBundle(mount, scene, camera, isMobileTier);
  const { renderer } = bundle;
  mount.appendChild(renderer.domElement);

  const foley = new FoleyAudio();

  // Mode: 'opening' (18s skippable pop-up book build) | 'explore' | 'curiosityFocus'
  let mode: 'opening' | 'explore' | 'curiosityFocus' = skipOpeningFromParam
    ? 'explore'
    : 'opening';
  let openingPausedForQA = false;
  let openingElapsed = 0;
  let activePreset: CameraPresetId = 'wide';
  let activeCuriosityFocusId: CuriosityId | null = null;
  let customFocusView: {
    pos: [number, number, number];
    lookAt: [number, number, number];
  } | null = null;

  let animElapsed = 0;
  let lastSteppedAnim = -1;

  // Per-Moment (0..11) permanent world-piece unfold animation state
  const pieceUnfoldElapsed = new Array<number>(12).fill(-1);
  const pieceUnfoldFactors = new Array<number>(12).fill(0);
  for (let i = 0; i < 12; i++) {
    if (((initialCardConfig.unlockedMask >> i) & 1) === 1) {
      pieceUnfoldElapsed[i] = 99;
      pieceUnfoldFactors[i] = 1;
    }
  }

  // Advent calendar & daily additions state (days 1..25)
  const storedAdvent = loadOpenedAdventDays();
  const adventOpenedDays = new Set<number>(storedAdvent);
  const adventDayElapsed = new Array<number>(26).fill(-999);
  const adventDayFactors = new Array<number>(26).fill(0);
  const pendingCascadeDays: number[] = [];

  if (!qaDirective && adventState.inSeason) {
    for (let d = 1; d < adventState.today; d++) {
      if (storedAdvent.has(d)) {
        adventDayElapsed[d] = 99;
        adventDayFactors[d] = 1;
        workshop.adventCalendar.setDoorOpen(d, true, false);
        workshop.adventAdditions.setDayFactor(d, 1);
      } else {
        pendingCascadeDays.push(d);
      }
    }
    if (storedAdvent.has(adventState.today)) {
      adventDayElapsed[adventState.today] = 99;
      adventDayFactors[adventState.today] = 1;
      workshop.adventCalendar.setDoorOpen(adventState.today, true, false);
      workshop.adventAdditions.setDayFactor(adventState.today, 1);
    }
  } else if (!qaDirective && !adventState.inSeason) {
    for (const d of storedAdvent) {
      adventDayElapsed[d] = 99;
      adventDayFactors[d] = 1;
      workshop.adventCalendar.setDoorOpen(d, true, false);
      workshop.adventAdditions.setDayFactor(d, 1);
    }
  }

  let cascadeQueue: number[] = [];
  let cascadeTimer = 0;
  let pendingDoorFocusTimer = -1;
  let pendingDoorFocusDay: number | null = null;
  let christmasEveTimer = isChristmasEveFlyoverActive(adventState) ? 34 : 0;
  const eveDroppedChimneys = new Set<string>();

  // Reply keepsake windows state
  let storedReplies: ReplyWindowRecord[] = loadStoredReplies();
  let pendingReplyArrival: {
    from: string;
    to: string;
    msg: string;
    sealColor: string;
    motif: string;
  } | null = initialCardConfig.isReply
    ? {
        from: initialCardConfig.sender,
        to: initialCardConfig.recipient,
        msg: initialCardConfig.message,
        sealColor: initialCardConfig.sealColor,
        motif: initialCardConfig.motif,
      }
    : null;
  let pendingReplyWindowLight: {
    from: string;
    to: string;
    msg: string;
    sealColor: string;
    motif: string;
  } | null = null;
  workshop.replyWindows.syncReplies(storedReplies);

  // Curiosity animation timers (all 18 start silent at 0)
  const curiosityTimers = Object.fromEntries(
    CURIOSITIES.map((c) => [c.id, 0]),
  ) as Record<CuriosityId, number>;
  let frozenCuriosityForQA = false;

  // Finale press slam & card-to-camera state
  let finaleSequenceTimer = -1; // >= 0 while playing press slam -> card flight
  let finaleCardPresented = false;

  // Interactive workshop prop timers
  let proofRaiseProgress = 0;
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
  let sleighFlightTimer = -1;
  let postboxMailTimer = -1;
  let finaleShimmerTimer = 0;

  // Orbit & zoom state
  let orbitAzimuth = 0;
  let orbitElevation = 0;
  let targetOrbitAzimuth = 0;
  let targetOrbitElevation = 0;
  let zoomMultiplier = 1.0;
  let targetZoomMultiplier = 1.0;
  let isDragging = false;
  let dragStart = { x: 0, y: 0 };
  let dragLast = { x: 0, y: 0 };

  // Opening lamp click audio triggers
  let prevOpenDormers = false;
  let prevOpenSconce = false;
  let prevOpenLanterns = false;
  let prevOpenWorkshop = false;

  const currentCamPos = new THREE.Vector3(0, 0, 11);
  const currentLookAt = new THREE.Vector3(0, -0.35, 0.25);
  const currentFocusDist = { val: 10.6 };
  const currentFocalLen = { val: 5.0 };
  const currentBokeh = { val: 1.1 };

  let targetPtrX = 0;
  let targetPtrY = 0;
  let smoothPtrX = 0;
  let smoothPtrY = 0;

  // Adaptive DoF frame-time watchdog so throttled devices automatically drop DoF if slow
  let useDirectFallbackRender = bundle.pipeline === null;
  let slowFrameStreak = 0;

  const beginAdventCascadeIfNeeded = () => {
    if (pendingCascadeDays.length > 0 && !qaDirective) {
      cascadeQueue = pendingCascadeDays.splice(0, pendingCascadeDays.length);
      cascadeTimer = 0.05;
      const n = cascadeQueue.length;
      const tail =
        adventState.inSeason && !adventOpenedDays.has(adventState.today)
          ? ' Today’s door waits on the east wall.'
          : '';
      ui.showCaption(
        `${n} Advent ${n === 1 ? 'door' : 'doors'} opened while you were away.${tail}`,
        5200,
      );
      return true;
    }
    return false;
  };

  const focusAdventAddition = (day: number, captionText?: string) => {
    const spec = ADVENT_DAYS.find((d) => d.day === day);
    if (!spec) return;
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }
    dismissFinaleCard();

    const hostVisible =
      spec.hostMoment === null || ui.getDiscoveredFlags()[spec.hostMoment];
    if (!hostVisible && spec.hostMoment !== null) {
      activePreset = 'advent';
      mode = 'explore';
      activeCuriosityFocusId = null;
      customFocusView = null;
      const hostTitle = MOMENTS[spec.hostMoment]?.title ?? 'the village';
      ui.showCaption(
        `${day} December opened · it appears when ${hostTitle} unfolds.`,
        4600,
      );
      return;
    }

    mode = 'curiosityFocus';
    activeCuriosityFocusId = null;
    customFocusView = workshop.adventAdditions.getFocus(day);
    targetOrbitAzimuth = 0;
    targetOrbitElevation = 0;
    targetZoomMultiplier = 1.0;

    if (adventDayElapsed[day] < -10) {
      adventDayElapsed[day] = 0;
      foley.playHingeUnfold();
    }
    if (captionText) {
      ui.showCaption(captionText, 4800);
    } else {
      ui.showCaption(`${day} December · ${spec.title}. ${spec.caption}`, 4600);
    }
  };

  const handleAdventDoorClick = (day: number) => {
    foley.unlock();
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }

    if (!adventState.inSeason) {
      ui.showCaption('The Winterlight Advent calendar opens on 1 December.', 4200);
      return;
    }
    if (day > adventState.today) {
      ui.showCaption(`Opens on ${day} December.`, 3600);
      return;
    }
    if (adventOpenedDays.has(day)) {
      focusAdventAddition(day);
      return;
    }

    // Today's unopened door
    adventOpenedDays.add(day);
    saveOpenedAdventDays(adventOpenedDays);
    workshop.adventCalendar.setDoorOpen(day, true, true);
    foley.playHingeUnfold();
    ui.renderAdventIndex(adventOpenedDays, adventState.inSeason);

    const spec = ADVENT_DAYS.find((d) => d.day === day);
    if (spec && day === 25) {
      ui.setRuntimeEditionMark('christmasDay');
    }
    pendingDoorFocusDay = day;
    pendingDoorFocusTimer = 0.7;
  };

  const openAdventCalendarView = () => {
    foley.unlock();
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }
    dismissFinaleCard();
    mode = 'explore';
    activeCuriosityFocusId = null;
    customFocusView = null;
    activePreset = 'advent';
    targetOrbitAzimuth = 0;
    targetOrbitElevation = 0;
    targetZoomMultiplier = 1.0;
    ui.setActiveMoment(null);
    ui.setProofOpen(false);
    if (!adventState.inSeason) {
      ui.showCaption('The Winterlight Advent calendar opens on 1 December.', 4200);
    } else if (!adventOpenedDays.has(adventState.today)) {
      ui.showCaption(`Click door ${adventState.today} on the east wall to open today’s surprise.`, 4400);
    } else {
      ui.showCaption(`Winterlight Advent · ${adventOpenedDays.size} of 25 doors opened.`, 3800);
    }
  };

  const finishOpeningToExplore = (quiet = false) => {
    if (mode !== 'opening') return;
    mode = 'explore';
    openingPausedForQA = false;
    workshop.setOpeningVisuals({
      pageOpacity: 0,
      inkReveal: 1,
      washReveal: 1,
      waveWorkshop: 1,
      waveForeground: 1,
      snowOpacity: 1,
      orderArrivalProgress: 1,
    });
    workshop.village.setHorizonFold(1);
    workshop.village.setStreetKerbsFold(1);
    for (let i = 0; i < 12; i++) {
      workshop.village.setPieceUnfold(i, pieceUnfoldFactors[i]);
    }
    scene.background = nightBgColor;
    ui.setPaperModeChrome(false);
    ui.setSkipOpeningVisible(false);
    ui.setAdventChromeVisible(true);

    if (!quiet) {
      if (pendingReplyArrival && !qaDirective) {
        const rep = pendingReplyArrival;
        pendingReplyArrival = null;
        pendingReplyWindowLight = rep;
        triggerFinalePressPull();
        ui.showCaption(`A reply from ${rep.from}, struck on the Winterlight press.`, 4800);
        return;
      }

      const cascaded = beginAdventCascadeIfNeeded();
      if (cascaded) return;

      const cfg = ui.getConfig();
      if (cfg.isSharedArrival && cfg.recipient.trim()) {
        ui.showCaption(
          `A Winterlight dispatch for ${cfg.recipient.trim()} · spot your initial ornament on the shop arch.`,
          5400,
        );
      } else if (adventState.inSeason && !adventOpenedDays.has(adventState.today)) {
        ui.showCaption(
          `Today’s Advent door waits on the east wall · explore twelve moments to unfold the village.`,
          5200,
        );
      } else {
        ui.showCaption(
          'An order has arrived at the press · explore twelve moments to unfold the village.',
          5200,
        );
      }
    }
  };

  const triggerFinalePressPull = () => {
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }
    mode = 'explore';
    activeCuriosityFocusId = null;
    customFocusView = null;
    activePreset = 'openCard';
    targetOrbitAzimuth = 0;
    targetOrbitElevation = 0;
    targetZoomMultiplier = 1.0;

    // Ensure Moment XII is marked discovered & its stone footbridge / village illumination unfolds
    const res = ui.discoverMoment(11);
    if (res.wasNew && pieceUnfoldElapsed[11] < 0) {
      pieceUnfoldElapsed[11] = 0;
    }
    ui.setCollectorUnlocked();
    ui.setActiveMoment(11);
    ui.setProofOpen(false);
    ui.setCardCtaVisible(false);

    finaleCardPresented = false;
    finaleSequenceTimer = 0;
    finaleShimmerTimer = 5.5;
    pressTurboTimer = 1.8;
    sleighFlightTimer = 0;
    foley.playLetterpressCycle();
    ui.showCaption('The cast-iron platen descends for the final impression.', 2400);
  };

  const dismissFinaleCard = () => {
    finaleSequenceTimer = -1;
    finaleCardPresented = false;
    workshop.cameraHeroCard.visible = false;
    workshop.pressPlatenPivot.rotation.x = -1.38;
    ui.setCardCtaVisible(false);
  };

  const focusMoment = (index: number, showMomentCaption = true) => {
    const m = MOMENTS[index];
    if (!m) return;
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }

    if (m.id === 'openCard') {
      triggerFinalePressPull();
      return;
    }

    dismissFinaleCard();
    mode = 'explore';
    activeCuriosityFocusId = null;
    customFocusView = null;
    activePreset = m.id;
    targetOrbitAzimuth = 0;
    targetOrbitElevation = 0;
    targetZoomMultiplier = 1.0;
    ui.setActiveMoment(index);

    if (m.id === 'leftDormer') leftDormerOpen = true;
    if (m.id === 'rightDormer') rightDormerOpen = true;

    ui.setProofOpen(m.id === 'bunnyDesk');

    const { wasNew, completedAll } = ui.discoverMoment(index);
    if (wasNew && pieceUnfoldElapsed[index] < 0) {
      pieceUnfoldElapsed[index] = 0;
      foley.playHingeUnfold();
      // Unfold any already-opened Advent additions hosted on this moment piece 0.4s after the host
      for (const spec of ADVENT_DAYS) {
        if (spec.hostMoment === index && adventOpenedDays.has(spec.day) && adventDayElapsed[spec.day] < -10) {
          adventDayElapsed[spec.day] = -0.4;
        }
      }
    }

    if (completedAll) {
      triggerFinalePressPull();
    } else if (showMomentCaption && m.id !== 'bunnyDesk') {
      const count = ui.getDiscoveredCount();
      if (wasNew) {
        ui.showCaption(
          `${m.roman} · ${m.unfoldNote} (${count} of 12 unfolded)`,
          4400,
        );
      } else {
        ui.showCaption(`${m.roman} · ${m.caption} (${count} of 12 unfolded)`, 3800);
      }
    }
  };

  const returnToWide = (quiet = false) => {
    if (mode === 'opening') {
      finishOpeningToExplore(quiet);
      return;
    }
    dismissFinaleCard();
    mode = 'explore';
    activeCuriosityFocusId = null;
    customFocusView = null;
    activePreset = 'wide';
    targetOrbitAzimuth = 0;
    targetOrbitElevation = 0;
    targetZoomMultiplier = 1.0;
    ui.setActiveMoment(null);
    ui.setProofOpen(false);
    if (!quiet) {
      if (pendingReplyWindowLight) {
        const pending = pendingReplyWindowLight;
        pendingReplyWindowLight = null;
        const { records, litSlotIndex } = appendReplyRecord(storedReplies, pending);
        storedReplies = records;
        workshop.replyWindows.syncReplies(storedReplies, litSlotIndex);
        ui.renderRepliesIndex(storedReplies);
        foley.playSwitchClick(1.15);
        ui.showCaption(`${pending.from} wrote back · their window is lit on the lane.`, 5000);
        return;
      }
      const count = ui.getDiscoveredCount();
      ui.showCaption(`Winterlight Village · ${count} of 12 pieces unfolded.`, 3400);
    }
  };

  const startOpeningSequence = () => {
    dismissFinaleCard();
    ui.closeAnyPanel();
    ui.setActiveMoment(null);
    mode = 'opening';
    openingPausedForQA = false;
    openingElapsed = 0;
    prevOpenDormers = false;
    prevOpenSconce = false;
    prevOpenLanterns = false;
    prevOpenWorkshop = false;
    sleighFlightTimer = -1;
    ui.setSkipOpeningVisible(true);
    ui.setAdventChromeVisible(false);
  };

  const openSendCardOrder = (keepReplyMode = false) => {
    foley.unlock();
    if (!keepReplyMode) {
      ui.clearReplyFlag();
    }
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }
    dismissFinaleCard();
    foley.playPaperRustle();
    // Unfold Moment II (Postbox / Bakery) if not yet unfolded, then open the order slip
    const { wasNew } = ui.discoverMoment(1);
    if (wasNew && pieceUnfoldElapsed[1] < 0) {
      pieceUnfoldElapsed[1] = 0;
      foley.playHingeUnfold();
      for (const spec of ADVENT_DAYS) {
        if (spec.hostMoment === 1 && adventOpenedDays.has(spec.day) && adventDayElapsed[spec.day] < -10) {
          adventDayElapsed[spec.day] = -0.4;
        }
      }
    }
    mode = 'explore';
    activeCuriosityFocusId = null;
    customFocusView = null;
    activePreset = 'bunnyDesk';
    targetOrbitAzimuth = 0;
    targetOrbitElevation = 0;
    targetZoomMultiplier = 1.0;
    ui.setActiveMoment(4);
    ui.setProofOpen(true);
  };

  const triggerCuriosity = (id: CuriosityId, hitPoint?: THREE.Vector3, fromIndex = false) => {
    const spec = CURIOSITIES.find((c) => c.id === id);
    if (!spec) return;
    foley.unlock();
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }

    frozenCuriosityForQA = false;
    curiosityTimers[id] = spec.duration;
    foley.playCuriositySpark();

    if (id === 'moonSleigh') {
      moonRingTimer = 1.6;
      sleighFlightTimer = 0;
    }

    if (hitPoint) {
      workshop.spawnBurst(
        hitPoint,
        id === 'snowmanTopHat' || id === 'pineSquirrel' || id === 'pondPirouette'
          ? 'snow'
          : 'star',
        12,
      );
    }

    if (fromIndex) {
      dismissFinaleCard();
      mode = 'curiosityFocus';
      activeCuriosityFocusId = id;
      customFocusView = {
        pos: spec.focusPos,
        lookAt: spec.focusLookAt,
      };
      targetOrbitAzimuth = 0;
      targetOrbitElevation = 0;
      targetZoomMultiplier = 1.0;
    }

    const { wasNew, foundCount } = ui.discoverCuriosity(id);
    if (wasNew) {
      ui.showCaption(
        `Curiosity found (${foundCount}) · ${spec.title} — ${spec.caption}`,
        4600,
      );
    } else {
      ui.showCaption(`${spec.title} · ${spec.caption}`, 3600);
    }
  };

  const ui = initEditorialUI(initialCardConfig, {
    onSelectMoment(index) {
      foley.unlock();
      focusMoment(index, true);
    },
    onSelectCuriosity(id) {
      triggerCuriosity(id, undefined, true);
    },
    onOpenAdventCalendar() {
      openAdventCalendarView();
    },
    onSelectAdventDay(day) {
      focusAdventAddition(day);
    },
    onOpenSendCard() {
      openSendCardOrder(false);
    },
    onWriteBack() {
      foley.unlock();
      if (pendingReplyWindowLight) {
        const pending = pendingReplyWindowLight;
        pendingReplyWindowLight = null;
        const { records, litSlotIndex } = appendReplyRecord(storedReplies, pending);
        storedReplies = records;
        workshop.replyWindows.syncReplies(storedReplies, litSlotIndex);
        ui.renderRepliesIndex(storedReplies);
      }
      openSendCardOrder(true);
      ui.prepareWriteBackForm();
    },
    onReturnWide() {
      returnToWide(false);
    },
    onSkipOpening() {
      finishOpeningToExplore(false);
    },
    onSkipToFinale() {
      foley.unlock();
      for (let i = 0; i < MOMENTS.length; i++) {
        const { wasNew } = ui.discoverMoment(i);
        if (wasNew || pieceUnfoldElapsed[i] < 0) {
          pieceUnfoldElapsed[i] = 0;
        }
      }
      triggerFinalePressPull();
    },
    onReplayOpening() {
      foley.unlock();
      startOpeningSequence();
    },
    onToggleSound() {
      return foley.setEnabled(!foley.isEnabled());
    },
    onConfigChange(nextConfig) {
      workshop.updateGreetingCardTexture(nextConfig);
    },
    onPrintFromProof(nextConfig) {
      workshop.updateGreetingCardTexture(nextConfig);
      foley.unlock();
      // Unlock all remaining moments on the final press pull OR pull the live proof straight off the press!
      for (let i = 0; i < MOMENTS.length; i++) {
        const { wasNew } = ui.discoverMoment(i);
        if (wasNew && pieceUnfoldElapsed[i] < 0) {
          pieceUnfoldElapsed[i] = 0;
        }
      }
      triggerFinalePressPull();
    },
    onShareLink(nextConfig) {
      const shareUrl = buildShareableCardUrl(nextConfig);
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareUrl).then(
          () => ui.showCaption('Personalised village & card link copied to clipboard.'),
          () => ui.showCaption('Personalised share link updated in the address bar.'),
        );
      } else {
        ui.showCaption('Personalised share link updated in the address bar.');
      }
      window.history.replaceState(null, '', shareUrl);
    },
    onSavePng(nextConfig) {
      exportCardAsPng(paintGreetingCardCanvas, nextConfig);
      foley.playPaperRustle();
      ui.showCaption('Finished letterpress postcard saved as PNG.');
    },
  });

  ui.renderAdventIndex(adventOpenedDays, adventState.inSeason);
  ui.renderRepliesIndex(storedReplies);

  if (skipOpeningFromParam) {
    ui.setSkipOpeningVisible(false);
    ui.setAdventChromeVisible(true);
    ui.setPaperModeChrome(false);
    scene.background = nightBgColor;
    workshop.setOpeningVisuals({
      pageOpacity: 0,
      inkReveal: 1,
      washReveal: 1,
      waveWorkshop: 1,
      waveForeground: 1,
      snowOpacity: 1,
      orderArrivalProgress: 1,
    });
    workshop.village.setHorizonFold(1);
    workshop.village.setStreetKerbsFold(1);
    for (let i = 0; i < 12; i++) {
      workshop.village.setPieceUnfold(i, pieceUnfoldFactors[i]);
    }
    const startWide = getDynamicWideView(
      ui.getDiscoveredCount(),
      Math.max(0.5, mount.clientWidth / Math.max(1, mount.clientHeight)),
    );
    currentCamPos.copy(startWide.pos);
    currentLookAt.copy(startWide.lookAt);
    camera.position.copy(currentCamPos);
    camera.lookAt(currentLookAt);

    if (pendingReplyArrival && !qaDirective) {
      const rep = pendingReplyArrival;
      pendingReplyArrival = null;
      pendingReplyWindowLight = rep;
      triggerFinalePressPull();
      ui.showCaption(`A reply from ${rep.from}, struck on the Winterlight press.`, 4800);
    } else if (!qaDirective) {
      beginAdventCascadeIfNeeded();
    }
  } else {
    ui.setSkipOpeningVisible(true);
    ui.setAdventChromeVisible(false);
    ui.setPaperModeChrome(true);
  }

  // =========================================================================
  // RAYCASTING: ADVENT DOORS + MOMENTS + CURIOSITIES (SILENT UNTIL FOUND!)
  // =========================================================================
  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  const doorHitObjects = workshop.adventCalendar.doorHitMeshes;
  const hotspotObjects = workshop.hotspots.map((h) => h.object);
  const curiosityObjects = workshop.curiosityTargets.map((c) => c.object);
  const allInteractiveObjects = [...doorHitObjects, ...curiosityObjects, ...hotspotObjects];

  const findHotspotForHit = (hitObj: THREE.Object3D): HotspotEntry | null => {
    let cur: THREE.Object3D | null = hitObj;
    while (cur) {
      const match = workshop.hotspots.find((h) => h.object === cur);
      if (match) return match;
      cur = cur.parent;
    }
    return null;
  };

  const findCuriosityForHit = (hitObj: THREE.Object3D): CuriosityTarget | null => {
    let cur: THREE.Object3D | null = hitObj;
    while (cur) {
      const match = workshop.curiosityTargets.find((c) => c.object === cur);
      if (match) return match;
      cur = cur.parent;
    }
    return null;
  };

  const triggerHotspot = (id: HotspotId, hitPoint: THREE.Vector3) => {
    foley.unlock();
    if (mode === 'opening') {
      finishOpeningToExplore(true);
    }

    if (id === 'sideLamp') {
      const alreadyFound = ui.getDiscoveredFlags()[0];
      if (activePreset !== 'sideLamp' && !alreadyFound) {
        sconceOverride = true;
        workshop.lighting.setInteractiveOverrides({ sconceOn: true });
        foley.playSwitchClick(1.1);
        focusMoment(0, true);
        return;
      }
      const currentOn = sconceOverride !== null ? sconceOverride : true;
      sconceOverride = !currentOn;
      workshop.lighting.setInteractiveOverrides({ sconceOn: sconceOverride });
      foley.playSwitchClick(1.15);
      focusMoment(0, true);
      return;
    }

    if (id === 'postbox') {
      postboxBounceTimer = 0.9;
      postboxMailTimer = 0;
      foley.playPaperRustle();
      workshop.spawnBurst(hitPoint, 'star', 12);
      focusMoment(1, false);
      ui.setProofOpen(true);
      return;
    }

    if (id === 'santaPoster') {
      posterEdition = ((posterEdition + 1) % 3) as 0 | 1 | 2;
      posterFlipTimer = 0.45;
      workshop.updatePosterEdition(posterEdition);
      foley.playPaperRustle();
      workshop.spawnBurst(hitPoint, 'star', 8);
      focusMoment(2, true);
      return;
    }

    if (id === 'leftDormer') {
      leftDormerOpen = !leftDormerOpen;
      workshop.lighting.setInteractiveOverrides({ leftDormerOn: true });
      foley.playSwitchClick(0.95);
      workshop.spawnBurst(hitPoint, 'star', 8);
      focusMoment(3, true);
      return;
    }

    if (id === 'bunnyDesk') {
      bunnyBurstTimer = 1.4;
      foley.playPaperRustle();
      if (spawnedParcelCount < workshop.miniParcels.length) {
        workshop.miniParcels[spawnedParcelCount].visible = true;
        spawnedParcelCount++;
      } else {
        for (const p of workshop.miniParcels) p.visible = false;
        spawnedParcelCount = 1;
        workshop.miniParcels[0].visible = true;
      }
      workshop.spawnBurst(hitPoint, 'star', 10);
      focusMoment(4, true);
      return;
    }

    if (id === 'bunnyLadder') {
      ladderBurstTimer = 1.3;
      foley.playPaperRustle();
      workshop.spawnBurst(hitPoint, 'star', 8);
      focusMoment(5, true);
      return;
    }

    if (id === 'pressBear') {
      pressTurboTimer = 2.0;
      foley.playLetterpressCycle();
      workshop.spawnBurst(hitPoint, 'star', 12);
      focusMoment(6, true);
      return;
    }

    if (id === 'christmasTree') {
      treeLightMode = ((treeLightMode + 1) % 4) as TreeLightMode;
      workshop.lighting.setInteractiveOverrides({ treeMode: treeLightMode });
      foley.playSwitchClick(1.1);
      workshop.spawnBurst(hitPoint, 'star', 12);
      focusMoment(7, true);
      return;
    }

    if (id === 'rightCounter') {
      foley.playPaperRustle();
      workshop.spawnBurst(hitPoint, 'star', 10);
      focusMoment(8, true);
      return;
    }

    if (id === 'rightDormer') {
      rightDormerOpen = !rightDormerOpen;
      workshop.lighting.setInteractiveOverrides({ rightDormerOn: true });
      foley.playSwitchClick(0.95);
      workshop.spawnBurst(hitPoint, 'star', 8);
      focusMoment(9, true);
      return;
    }

    if (id === 'snowman') {
      snowmanBounceTimer = 1.0;
      foley.playSnowShake();
      workshop.spawnBurst(hitPoint, 'snow', 16);
      focusMoment(10, true);
      return;
    }

    if (id === 'pressProofFinale') {
      triggerFinalePressPull();
    }
  };

  // Pointer & Wheel Handlers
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

    if (isDragging && mode !== 'opening' && !finaleCardPresented) {
      const dx = e.clientX - dragLast.x;
      const dy = e.clientY - dragLast.y;
      dragLast = { x: e.clientX, y: e.clientY };
      targetOrbitAzimuth = Math.max(-0.82, Math.min(0.82, targetOrbitAzimuth - dx * 0.004));
      targetOrbitElevation = Math.max(-0.06, Math.min(0.45, targetOrbitElevation + dy * 0.003));
      ui.setPaperTag(false);
      renderer.domElement.style.cursor = 'grabbing';
      return;
    }

    if (
      e.target === renderer.domElement &&
      mode !== 'opening' &&
      !ui.isAnyPanelOpen() &&
      !finaleCardPresented
    ) {
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      // Hover checks Moments + ALREADY-FOUND Curiosities ONLY!
      // Unfound Curiosities stay 100% silent with zero hover tag and zero cursor hint!
      const foundCuriosityObjs = workshop.curiosityTargets
        .filter((c) => ui.isCuriosityFound(c.id))
        .map((c) => c.object);
      const hits = raycaster.intersectObjects(
        [...doorHitObjects, ...foundCuriosityObjs, ...hotspotObjects],
        true,
      );

      let label: string | null = null;
      for (const h of hits) {
        if (!h.object.visible) continue;
        const adventDay = h.object.userData.adventDay as number | undefined;
        if (typeof adventDay === 'number') {
          if (!adventState.inSeason) {
            label = 'Opens 1 December';
          } else if (adventDay > adventState.today) {
            label = `Opens ${adventDay} December`;
          } else if (adventOpenedDays.has(adventDay)) {
            const spec = ADVENT_DAYS.find((d) => d.day === adventDay);
            label = spec ? `Advent · ${spec.title}` : `Advent · ${adventDay} December`;
          } else {
            label = `Advent · ${adventDay} December`;
          }
          break;
        }
        const cMatch = findCuriosityForHit(h.object);
        if (cMatch && ui.isCuriosityFound(cMatch.id)) {
          const spec = CURIOSITIES.find((s) => s.id === cMatch.id);
          label = spec ? `Curiosity · ${spec.title}` : null;
          break;
        }
        const mMatch = findHotspotForHit(h.object);
        if (mMatch) {
          label = mMatch.label;
          break;
        }
      }

      if (label) {
        renderer.domElement.style.cursor = 'pointer';
        ui.setPaperTag(true, label, e.clientX, e.clientY);
      } else {
        renderer.domElement.style.cursor = 'grab';
        ui.setPaperTag(false);
      }
    } else {
      renderer.domElement.style.cursor = mode === 'opening' ? 'default' : 'grab';
      ui.setPaperTag(false);
    }
  });

  window.addEventListener('pointerup', (e) => {
    const wasDragging = isDragging;
    isDragging = false;
    if (!wasDragging) return;

    const moved = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y);
    if (moved < 6 && e.target === renderer.domElement) {
      if (finaleCardPresented) {
        return;
      }

      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);

      const hits = raycaster.intersectObjects(allInteractiveObjects, true);
      for (const hit of hits) {
        // Ignore objects inside folded/invisible parent groups
        let visibleChain = true;
        let p: THREE.Object3D | null = hit.object;
        while (p) {
          if (!p.visible && !(p instanceof THREE.Mesh && (p.material as THREE.Material).visible === false)) {
            visibleChain = false;
            break;
          }
          p = p.parent;
        }
        if (!visibleChain) continue;

        const adventDay = hit.object.userData.adventDay as number | undefined;
        if (typeof adventDay === 'number') {
          handleAdventDoorClick(adventDay);
          return;
        }

        // Check specific curiosity target first (e.g. snowman top-hat or left pine squirrel)
        const cEntry = findCuriosityForHit(hit.object);
        const hEntry = findHotspotForHit(hit.object);

        if (cEntry && (!hEntry || cEntry.object !== hEntry.object)) {
          triggerCuriosity(cEntry.id, hit.point, false);
          return;
        }
        if (hEntry) {
          triggerHotspot(hEntry.id, hit.point);
          return;
        }
        if (cEntry) {
          triggerCuriosity(cEntry.id, hit.point, false);
          return;
        }
      }
    }
  });

  renderer.domElement.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (mode === 'opening' || finaleCardPresented) return;
      targetZoomMultiplier = Math.max(
        0.55,
        Math.min(1.38, targetZoomMultiplier + e.deltaY * 0.0009),
      );
    },
    { passive: false },
  );

  // Keyboard Navigation
  window.addEventListener('keydown', (e) => {
    const tag = (document.activeElement as HTMLElement | null)?.tagName;
    const typingInInput = tag === 'INPUT' || tag === 'TEXTAREA';

    if (e.key === 'Escape') {
      if (typingInInput) {
        (document.activeElement as HTMLElement).blur();
      }
      if (ui.closeAnyPanel()) return;
      if (mode === 'opening') {
        finishOpeningToExplore(false);
        return;
      }
      if (finaleCardPresented || activePreset !== 'wide' || mode === 'curiosityFocus') {
        returnToWide(false);
      }
      return;
    }

    if (typingInInput) return;

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      foley.unlock();
      const curIdx = MOMENTS.findIndex((m) => m.id === activePreset);
      const nextIdx = curIdx < 0 ? 0 : (curIdx + 1) % MOMENTS.length;
      focusMoment(nextIdx, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      foley.unlock();
      const curIdx = MOMENTS.findIndex((m) => m.id === activePreset);
      const prevIdx = curIdx <= 0 ? MOMENTS.length - 1 : curIdx - 1;
      focusMoment(prevIdx, true);
    } else if (e.key === ' ') {
      e.preventDefault();
      foley.unlock();
      if (mode === 'opening') {
        finishOpeningToExplore(false);
        return;
      }
      const flags = ui.getDiscoveredFlags();
      const nextUnfound = flags.findIndex((f) => !f);
      if (nextUnfound >= 0) {
        focusMoment(nextUnfound, true);
      } else {
        returnToWide(false);
      }
    } else if (e.key === 'm' || e.key === 'M') {
      const nextSound = foley.setEnabled(!foley.isEnabled());
      ui.setSoundActive(nextSound);
      ui.showCaption(nextSound ? 'Music & acoustic foley unmuted.' : 'Sound muted.', 2200);
    }
  });

  // Touch pinch & parallax
  let prevPinchDist: number | null = null;
  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY,
        );
        if (prevPinchDist !== null && mode !== 'opening') {
          targetZoomMultiplier = Math.max(
            0.55,
            Math.min(1.38, targetZoomMultiplier + (prevPinchDist - d) * 0.003),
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
    ui.setPaperTag(false);
  });

  const handleResize = () => {
    const w = Math.max(1, mount.clientWidth);
    const h = Math.max(1, mount.clientHeight);
    const nextAspect = w / h;
    camera.aspect = nextAspect;
    camera.fov = getResponsiveFov(nextAspect);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', handleResize);

  // 12fps Stop-Motion Secondary Animation Update
  const updateStopMotion = (t: number, proofRaise: number, workshopLit: boolean) => {
    const bunnyAmp = bunnyBurstTimer > 0 ? 3.2 : 1.0;
    workshop.deskHandsGroup.position.y = -1.58 + Math.sin(t * 4.2 * bunnyAmp) * 0.012 * bunnyAmp;
    workshop.deskHandsGroup.rotation.z = Math.sin(t * 3.1 * bunnyAmp) * 0.055 * bunnyAmp;
    workshop.bunnyDeskGroup.rotation.z = bunnyBurstTimer > 0 ? Math.sin(t * 12) * 0.03 : 0;

    workshop.bunnyProofCard.position.y = -1.56 + proofRaise * 0.34;
    workshop.bunnyProofCard.position.z = -0.12 + proofRaise * 0.14;
    workshop.bunnyProofCard.rotation.x = -Math.PI * 0.42 + proofRaise * (Math.PI * 0.36);

    const ladderAmp = ladderBurstTimer > 0 ? 2.4 : 1.0;
    workshop.ladderArmPivot.rotation.z = 0.05 + Math.sin(t * 2.3 * ladderAmp) * 0.14 * ladderAmp;

    const wheelSpeed = pressTurboTimer > 0 ? 5.8 : 1.9;
    workshop.pressFlywheel.rotation.z = -t * wheelSpeed;
    workshop.bearPressGroup.rotation.z = pressTurboTimer > 0 ? Math.sin(t * 14) * 0.02 : 0;

    // Gentle sway on personalised shopfront window ornament
    workshop.personalOrnamentMesh.rotation.z = Math.sin(t * 1.6) * 0.045;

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

    workshop.leftOuterTree.rotation.z = Math.sin(t * 1.1) * 0.014;
    workshop.rightOuterTree.rotation.z = Math.sin(t * 1.1 + 1.4) * 0.014;

    workshop.postboxGroup.position.y =
      workshop.postboxBaseY +
      (postboxBounceTimer > 0 ? Math.abs(Math.sin(t * 14)) * 0.1 : 0);
    workshop.postboxGroup.rotation.z =
      postboxBounceTimer > 0 ? Math.sin(t * 16) * 0.045 : 0;

    workshop.snowmanGroup.position.y =
      workshop.snowmanBaseY +
      (snowmanBounceTimer > 0 ? Math.abs(Math.sin(t * 13)) * 0.11 : 0);
    workshop.snowmanGroup.rotation.z =
      snowmanBounceTimer > 0 ? Math.sin(t * 15) * 0.06 : Math.sin(t * 1.0) * 0.01;

    workshop.skyMoon.rotation.z =
      Math.sin(t * 0.9) * 0.04 + (moonRingTimer > 0 ? Math.sin(t * 14) * 0.16 : 0);
    for (const s of workshop.skyStars) {
      const pulse = 0.88 + 0.14 * Math.sin(t * 2.2 + s.phase);
      s.mesh.scale.setScalar(s.baseScale * pulse);
      s.mesh.rotation.z = Math.sin(t * 1.3 + s.phase) * 0.14;
    }

    workshop.atticOwl.position.y = 0.92 + leftDormerFactor * 0.22;
    workshop.atticOwl.scale.setScalar(Math.max(0.01, leftDormerFactor));
    workshop.atticCat.position.y = 0.92 + rightDormerFactor * 0.21;
    workshop.atticCat.scale.setScalar(Math.max(0.01, rightDormerFactor));

    if (posterFlipTimer > 0) {
      const p = 1 - posterFlipTimer / 0.45;
      workshop.santaPosterMesh.rotation.y = -Math.PI / 2 + Math.sin(p * Math.PI) * 0.65;
      workshop.santaPosterMesh.scale.setScalar(1 + Math.sin(p * Math.PI) * 0.12);
    } else {
      workshop.santaPosterMesh.rotation.y = -Math.PI / 2;
      workshop.santaPosterMesh.scale.setScalar(1);
    }

    const flags = ui.getDiscoveredFlags();
    for (let i = 0; i < workshop.cheerGarlandBulbs.length; i++) {
      const bulb = workshop.cheerGarlandBulbs[i];
      if (flags[i]) {
        bulb.mat.emissive.set('#ffd36b');
        bulb.mat.emissiveIntensity = 2.25 + 0.35 * Math.sin(t * 2.4 + bulb.phase);
      } else {
        bulb.mat.emissiveIntensity = 0;
      }
    }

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
        b.mat.emissiveIntensity = Math.sin(t * 7.5 - b.index * 0.9) > 0.15 ? 2.6 : 0.35;
      } else {
        const isRed = (b.index + Math.floor(t * 2.4)) % 2 === 0;
        b.mat.emissive.set(isRed ? '#ff5c4d' : '#ffd56e');
        b.mat.emissiveIntensity = 2.1;
      }
    }

    workshop.updateSnowfall(t);
  };

  loadingVeil.classList.add('is-hidden');
  updateStopMotion(0, 0, mode !== 'opening');

  const _orbitOffset = new THREE.Vector3();
  const _tagWorld = new THREE.Vector3();
  const _tagView = new THREE.Vector3();
  const _locoWorld = new THREE.Vector3();
  const _pressWorld = new THREE.Vector3();
  const _cardTargetWorld = new THREE.Vector3();
  const _cardQuat = new THREE.Quaternion();
  const _tiltEuler = new THREE.Euler();
  const _tiltQuat = new THREE.Quaternion();

  let prevNow = performance.now();

  const stepFrame = (dt: number) => {
    animElapsed += dt;

    bunnyBurstTimer = Math.max(0, bunnyBurstTimer - dt);
    ladderBurstTimer = Math.max(0, ladderBurstTimer - dt);
    pressTurboTimer = Math.max(0, pressTurboTimer - dt);
    postboxBounceTimer = Math.max(0, postboxBounceTimer - dt);
    snowmanBounceTimer = Math.max(0, snowmanBounceTimer - dt);
    moonRingTimer = Math.max(0, moonRingTimer - dt);
    posterFlipTimer = Math.max(0, posterFlipTimer - dt);
    finaleShimmerTimer = Math.max(0, finaleShimmerTimer - dt);

    if (!frozenCuriosityForQA) {
      for (const c of CURIOSITIES) {
        if (curiosityTimers[c.id] > 0) {
          curiosityTimers[c.id] = Math.max(0, curiosityTimers[c.id] - dt);
        }
      }
    }

    // Update 12 permanent village piece hinge unfolds
    let unfoldedTotal = 0;
    for (let i = 0; i < 12; i++) {
      if (pieceUnfoldElapsed[i] >= 0) {
        pieceUnfoldElapsed[i] += dt;
        pieceUnfoldFactors[i] = evaluatePaperHingeFold(pieceUnfoldElapsed[i], 0, 1.45);
      } else {
        pieceUnfoldFactors[i] = 0;
      }
      if (pieceUnfoldFactors[i] > 0.5) unfoldedTotal++;
      if (mode !== 'opening') {
        workshop.village.setPieceUnfold(i, pieceUnfoldFactors[i]);
      }
    }

    // Update Advent missed-days cascade stagger (0.18s intervals)
    if (cascadeQueue.length > 0 && mode !== 'opening') {
      cascadeTimer -= dt;
      while (cascadeQueue.length > 0 && cascadeTimer <= 0) {
        const nextDay = cascadeQueue.shift()!;
        adventOpenedDays.add(nextDay);
        saveOpenedAdventDays(adventOpenedDays);
        workshop.adventCalendar.setDoorOpen(nextDay, true, true);
        if (adventDayElapsed[nextDay] < -10) {
          adventDayElapsed[nextDay] = 0;
        }
        ui.renderAdventIndex(adventOpenedDays, adventState.inSeason);
        cascadeTimer += 0.18;
      }
    }

    // Update pending Today's Door click -> smooth camera transition to addition after 0.7s
    if (pendingDoorFocusTimer > 0) {
      pendingDoorFocusTimer -= dt;
      if (pendingDoorFocusTimer <= 0 && pendingDoorFocusDay !== null) {
        const dayToFocus = pendingDoorFocusDay;
        pendingDoorFocusDay = null;
        focusAdventAddition(dayToFocus);
      }
    }

    // Update 25 Advent daily additions hinge unfold
    for (let d = 1; d <= 25; d++) {
      if (adventDayElapsed[d] > -10) {
        adventDayElapsed[d] += dt;
        const factor =
          adventDayElapsed[d] < 0
            ? 0
            : evaluatePaperHingeFold(adventDayElapsed[d], 0, 1.2);
        adventDayFactors[d] = factor;
        workshop.adventAdditions.setDayFactor(d, factor);
      } else {
        adventDayFactors[d] = 0;
        workshop.adventAdditions.setDayFactor(d, 0);
      }
    }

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

    const targetProofRaise = activePreset === 'bunnyDesk' && ui.isProofOpen() ? 1 : 0;
    proofRaiseProgress = THREE.MathUtils.lerp(
      proofRaiseProgress,
      targetProofRaise,
      1 - Math.exp(-7.5 * dt),
    );

    if (postboxMailTimer >= 0) {
      postboxMailTimer += dt;
      const u = postboxMailTimer / 1.8;
      if (u >= 1) {
        postboxMailTimer = -1;
        workshop.postboxMailMesh.visible = false;
      } else {
        workshop.postboxMailMesh.visible = true;
        workshop.postboxMailMesh.position.set(
          THREE.MathUtils.lerp(-3.95, -4.65, u),
          THREE.MathUtils.lerp(-1.3, 3.45, Math.pow(u, 0.78)),
          THREE.MathUtils.lerp(1.28, -10.4, u),
        );
        workshop.postboxMailMesh.rotation.set(u * 4, u * 6, Math.sin(u * 10) * 0.4);
        workshop.postboxMailMesh.scale.setScalar(1 - u * 0.5);
      }
    }

    workshop.updateBursts(dt);

    const damp = 1 - Math.exp(-6.2 * dt);
    smoothPtrX += (targetPtrX - smoothPtrX) * damp;
    smoothPtrY += (targetPtrY - smoothPtrY) * damp;
    orbitAzimuth += (targetOrbitAzimuth - orbitAzimuth) * damp;
    orbitElevation += (targetOrbitElevation - orbitElevation) * damp;
    zoomMultiplier += (targetZoomMultiplier - zoomMultiplier) * damp;

    const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));

    workshop.lighting.setInteractiveOverrides({
      finaleShimmer: Math.min(1, finaleShimmerTimer / 1.5),
      unlockedVillageRatio: unfoldedTotal / 12,
    });

    let workshopLitNow = true;

    if (mode === 'opening') {
      if (!openingPausedForQA) {
        openingElapsed += dt;
      }
      if (openingElapsed >= OPENING_DURATION && !openingPausedForQA) {
        finishOpeningToExplore(false);
      } else {
        const op = evaluateOpeningState(
          openingElapsed,
          aspect,
          ui.getDiscoveredCount(),
        );

        scene.background = creamPageBgColor
          .clone()
          .lerp(nightBgColor, op.lights.pageWashMix);
        ui.setPaperModeChrome(op.lights.pageWashMix < 0.55);
        ui.showCaption(op.caption, 0);

        workshop.setOpeningVisuals({
          pageOpacity: op.pageOpacity,
          inkReveal: op.inkReveal,
          washReveal: op.washReveal,
          waveWorkshop: op.waveWorkshop,
          waveForeground: op.waveForeground,
          snowOpacity: op.snowOpacity,
          orderArrivalProgress: op.orderArrivalProgress,
        });
        workshop.village.setHorizonFold(op.waveHills);
        workshop.village.setStreetKerbsFold(op.waveVillage);
        for (let i = 0; i < 12; i++) {
          workshop.village.setPieceUnfold(i, pieceUnfoldFactors[i] * op.waveVillage);
        }

        const lightState = workshop.lighting.updateLights(animElapsed, op.lights);
        workshopLitNow = lightState.workshopLit;

        if (!openingPausedForQA) {
          if (lightState.dormersLit && !prevOpenDormers) foley.playSwitchClick(0.95);
          if (lightState.sconceLit && !prevOpenSconce) foley.playSwitchClick(1.05);
          if (lightState.lanternsLit && !prevOpenLanterns) foley.playSwitchClick(1.15);
          if (lightState.workshopLit && !prevOpenWorkshop) foley.playSwitchClick(1.25);
          prevOpenDormers = lightState.dormersLit;
          prevOpenSconce = lightState.sconceLit;
          prevOpenLanterns = lightState.lanternsLit;
          prevOpenWorkshop = lightState.workshopLit;
        }

        // Sleigh across the moon during opening (15.05s - 17.85s)
        if (op.sleighProgress >= 0) {
          workshop.santaSleigh.visible = true;
          const u = op.sleighProgress;
          workshop.santaSleigh.position.set(
            THREE.MathUtils.lerp(-9.6, 2.2, u),
            3.15 + Math.sin(u * Math.PI) * 0.72,
            -9.4,
          );
          workshop.santaSleigh.rotation.z = Math.cos(u * Math.PI) * 0.12;
        } else {
          workshop.santaSleigh.visible = false;
        }

        camera.position.set(
          op.cameraPos.x + smoothPtrX * 0.25,
          op.cameraPos.y - smoothPtrY * 0.14,
          op.cameraPos.z,
        );
        camera.lookAt(op.cameraLookAt);
        currentCamPos.copy(camera.position);
        currentLookAt.copy(op.cameraLookAt);
        currentFocusDist.val = op.focusDistance;
        currentFocalLen.val = op.focalLength;
        currentBokeh.val = op.bokehScale;
      }
    }

    if (mode !== 'opening') {
      const lightState = workshop.lighting.updateLights(animElapsed, null);
      workshopLitNow = lightState.workshopLit;

      if (isChristmasEveFlyoverActive(adventState) && mode === 'explore' && sleighFlightTimer < 0 && !qaDirective) {
        christmasEveTimer += dt;
        if (christmasEveTimer >= 40) {
          christmasEveTimer = 0;
          sleighFlightTimer = 0;
          eveDroppedChimneys.clear();
        }
      }

      if (sleighFlightTimer >= 0) {
        sleighFlightTimer += dt;
        const u = sleighFlightTimer / 5.2;
        if (u >= 1) {
          sleighFlightTimer = -1;
          workshop.santaSleigh.visible = false;
        } else {
          workshop.santaSleigh.visible = true;
          const tStepped = Math.floor(u * 62) / 62;
          workshop.santaSleigh.position.set(
            THREE.MathUtils.lerp(-12.5, 12.5, tStepped),
            3.05 + Math.sin(tStepped * Math.PI) * 1.15,
            -9.2,
          );
          workshop.santaSleigh.rotation.z = Math.cos(tStepped * Math.PI) * 0.14;

          if (isChristmasEveFlyoverActive(adventState)) {
            const flags = ui.getDiscoveredFlags();
            const chimneys: Array<{
              key: string;
              top: [number, number, number];
              hostMoment: number | null;
            }> = [
              { key: 'workshop', top: [-2.38, 2.08, -0.45], hostMoment: null },
              { key: 'bakery', top: [-6.13, 1.45, -0.24], hostMoment: 1 },
              { key: 'clockhouse', top: [-7.83, 1.65, 0.52], hostMoment: 2 },
              { key: 'toymaker', top: [6.13, 1.48, -0.24], hostMoment: 8 },
              { key: 'chapel', top: [7.37, 1.72, 0.52], hostMoment: 9 },
            ];
            for (const ch of chimneys) {
              if (eveDroppedChimneys.has(ch.key)) continue;
              if (ch.hostMoment !== null && !flags[ch.hostMoment]) continue;
              if (Math.abs(workshop.santaSleigh.position.x - ch.top[0]) <= 0.35) {
                eveDroppedChimneys.add(ch.key);
                workshop.triggerChimneyParcelDrop(
                  workshop.santaSleigh.position,
                  new THREE.Vector3(...ch.top),
                );
              }
            }
          }
        }
      }

      let basePos: THREE.Vector3;
      let targetLook: THREE.Vector3;
      let presetFocal = 4.8;
      let presetBokeh = 1.2;

      if (mode === 'curiosityFocus' && customFocusView) {
        if (activeCuriosityFocusId === 'steamTrainWhistle') {
          workshop.village.getLocomotiveWorldPosition(_locoWorld);
          targetLook = new THREE.Vector3(_locoWorld.x, _locoWorld.y + 0.22, _locoWorld.z);
          basePos = new THREE.Vector3(_locoWorld.x, _locoWorld.y + 1.18, _locoWorld.z + 3.65);
        } else {
          basePos = new THREE.Vector3(...customFocusView.pos);
          targetLook = new THREE.Vector3(...customFocusView.lookAt);
        }
        if (aspect < 1.0) {
          basePos.z += (1.0 / Math.max(0.45, aspect) - 1) * 1.85;
          if (activeCuriosityFocusId === null && customFocusView.pos[2] < 0) {
            basePos.z = Math.min(-0.35, basePos.z);
          }
        }
        presetFocal = 1.8;
        presetBokeh = 2.0;
      } else if (activePreset === 'wide') {
        const dynWide = getDynamicWideView(ui.getDiscoveredCount(), aspect);
        basePos = dynWide.pos;
        targetLook = dynWide.lookAt;
        presetFocal = dynWide.focalLength;
        presetBokeh = dynWide.bokehScale;
      } else {
        const preset = PRESET_VIEWS[activePreset];
        basePos = new THREE.Vector3(...preset.pos);
        targetLook = new THREE.Vector3(...preset.lookAt);
        if (aspect < 1.0) {
          if (activePreset === 'advent') {
            const rayDir = basePos.clone().sub(targetLook);
            const factor = 1 + (1.0 / Math.max(0.45, aspect) - 1) * 0.42;
            basePos.copy(targetLook).addScaledVector(rayDir, factor);
          } else {
            basePos.z += (1.0 / Math.max(0.45, aspect) - 1) * 1.65;
          }
        }
        presetFocal = preset.focalLength;
        presetBokeh = preset.bokehScale;
      }

      _orbitOffset.copy(basePos).sub(targetLook).multiplyScalar(zoomMultiplier);
      if (Math.abs(orbitAzimuth) > 0.0005 || Math.abs(orbitElevation) > 0.0005) {
        const spherical = new THREE.Spherical().setFromVector3(_orbitOffset);
        spherical.theta += orbitAzimuth;
        spherical.phi = Math.max(0.36, Math.min(Math.PI * 0.54, spherical.phi - orbitElevation));
        _orbitOffset.setFromSpherical(spherical);
      }

      const targetPos = targetLook.clone().add(_orbitOffset);
      const parallaxAmp = activePreset === 'wide' ? 0.72 : 0.2;
      targetPos.x += smoothPtrX * parallaxAmp;
      targetPos.y -= smoothPtrY * parallaxAmp * 0.42;

      const camLerp = 1 - Math.exp(-5.8 * dt);
      currentCamPos.lerp(targetPos, camLerp);
      currentLookAt.lerp(targetLook, camLerp);

      const liveFocusDist = finaleCardPresented
        ? 1.75
        : currentCamPos.distanceTo(currentLookAt);
      currentFocusDist.val = THREE.MathUtils.lerp(currentFocusDist.val, liveFocusDist, camLerp);
      currentFocalLen.val = THREE.MathUtils.lerp(
        currentFocalLen.val,
        presetFocal * zoomMultiplier,
        camLerp,
      );
      currentBokeh.val = THREE.MathUtils.lerp(
        currentBokeh.val,
        finaleCardPresented ? 2.4 : presetBokeh,
        camLerp,
      );

      camera.position.copy(currentCamPos);
      camera.lookAt(currentLookAt);
    }

    // =======================================================================
    // FINALE PRESS PLATEN SLAM -> FINISHED POSTCARD FLIES TO CAMERA!
    // =======================================================================
    if (finaleSequenceTimer >= 0) {
      finaleSequenceTimer += dt;
      const ft = finaleSequenceTimer;

      if (ft < 0.25) {
        // Anticipation lift
        const p = ft / 0.25;
        workshop.pressPlatenPivot.rotation.x = THREE.MathUtils.lerp(-1.38, -1.52, p);
        workshop.cameraHeroCard.visible = false;
      } else if (ft < 0.48) {
        // Fast heavy platen SLAM onto press bed!
        const p = (ft - 0.25) / 0.23;
        const slamEase = p * p * p;
        workshop.pressPlatenPivot.rotation.x = THREE.MathUtils.lerp(-1.52, -0.02, slamEase);
        if (ft - dt < 0.46 && ft >= 0.46) {
          foley.playPlatenSlam();
          workshop.liveProofMesh.getWorldPosition(_pressWorld);
          workshop.spawnBurst(_pressWorld, 'star', 22);
        }
      } else if (ft < 0.76) {
        // Compression hold on paper
        workshop.pressPlatenPivot.rotation.x = -0.02;
      } else if (ft < 1.05) {
        // Platen releases upward
        const p = (ft - 0.76) / 0.29;
        workshop.pressPlatenPivot.rotation.x = THREE.MathUtils.lerp(-0.02, -1.38, p);
        if (ft - dt < 0.85 && ft >= 0.85) {
          foley.playPaperRustle(0.94);
        }
      } else {
        workshop.pressPlatenPivot.rotation.x = -1.38;
        const flyU = Math.min(1, (ft - 1.05) / 1.15);
        const easeFly = 1 - Math.pow(1 - flyU, 3);

        camera.updateMatrixWorld(true);
        workshop.liveProofMesh.getWorldPosition(_pressWorld);

        // Compute target hero card placement directly in front of camera
        // using exact horizontal frustum half-tan so portrait phone NEVER crops left/right edges!
        const halfTanV = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const halfTanH = halfTanV * aspect;
        const camDist = Math.max(1.72, (0.48 * 1.22) / Math.max(0.12, halfTanH));
        const localYOffset = aspect < 0.75 ? 0.18 : 0.08;
        _cardTargetWorld.set(0, localYOffset, -camDist).applyMatrix4(camera.matrixWorld);

        workshop.cameraHeroCard.visible = true;
        workshop.cameraHeroCard.position.lerpVectors(_pressWorld, _cardTargetWorld, easeFly);
        workshop.cameraHeroCard.position.y += Math.sin(flyU * Math.PI) * 0.26;

        _cardQuat.copy(camera.quaternion);
        _tiltEuler.set(
          -smoothPtrY * 0.08 + (1 - easeFly) * -0.9,
          smoothPtrX * 0.12 + (1 - easeFly) * Math.PI,
          (1 - easeFly) * 0.25,
        );
        _tiltQuat.setFromEuler(_tiltEuler);
        _cardQuat.multiply(_tiltQuat);
        workshop.cameraHeroCard.quaternion.copy(_cardQuat);
        workshop.cameraHeroCard.scale.setScalar(THREE.MathUtils.lerp(0.58, 1.0, easeFly));

        if (flyU > 0.75) {
          // Keep TSL DepthOfField locked tack-sharp on the hero postcard!
          currentFocusDist.val = camDist;
          currentBokeh.val = 0.2;
        }

        if (flyU >= 1 && !finaleCardPresented) {
          finaleCardPresented = true;
          ui.setCardCtaVisible(true);
        }
      }
    }

    // Update Village, Workshop Curiosities, Advent & Reply Window Glows
    workshop.village.updateVillageAnimations(
      animElapsed,
      dt,
      curiosityTimers,
      frozenCuriosityForQA,
    );
    workshop.updateWorkshopCuriosities(animElapsed, curiosityTimers);
    workshop.adventCalendar.update(animElapsed, dt);
    workshop.adventAdditions.update(animElapsed, dt, adventOpenedDays);
    workshop.replyWindows.update(animElapsed, dt);

    // Update Persistent "Send a card" Tag on the Postbox from second one!
    workshop.root.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    if (mode === 'opening' && openingElapsed < 11.2) {
      _tagWorld.set(-3.48, -1.45, 1.62);
    } else {
      workshop.postboxTagAnchor.getWorldPosition(_tagWorld);
    }
    _tagView.copy(_tagWorld).applyMatrix4(camera.matrixWorldInverse);
    _tagWorld.project(camera);
    const inFront =
      _tagView.z < -0.25 &&
      _tagWorld.x > -1.08 &&
      _tagWorld.x < 1.08 &&
      _tagWorld.y > -1.05 &&
      _tagWorld.y < 1.05;
    const screenX = (_tagWorld.x * 0.5 + 0.5) * mount.clientWidth;
    const screenY = (-_tagWorld.y * 0.5 + 0.5) * mount.clientHeight;
    ui.updatePostboxTagScreenPos(inFront && !finaleCardPresented, screenX, screenY);

    if (
      bundle.focusDistUniform &&
      bundle.focalLenUniform &&
      bundle.bokehScaleUniform
    ) {
      bundle.focusDistUniform.value = currentFocusDist.val;
      bundle.focalLenUniform.value = currentFocalLen.val;
      bundle.bokehScaleUniform.value = currentBokeh.val;
    }

    const tAnim = Math.floor(animElapsed * 12) / 12;
    if (tAnim !== lastSteppedAnim) {
      lastSteppedAnim = tAnim;
      updateStopMotion(tAnim, proofRaiseProgress, workshopLitNow);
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
  };

  // =========================================================================
  // AUTOMATED RUNTIME QA & DETERMINISTIC SCREENSHOT HARNESS
  // =========================================================================
  (window as unknown as Record<string, unknown>).__winterlightQA = {
    auditGroundAndBounds() {
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3();
      const contactResults: Array<{
        id: string;
        minY: number;
        expectedY: number;
        gap: number;
        sinking: number;
        pass: boolean;
      }> = [];
      const boundsViolations: string[] = [];

      const isChainVisible = (obj: THREE.Object3D): boolean => {
        let cur: THREE.Object3D | null = obj;
        while (cur) {
          if (!cur.visible) return false;
          cur = cur.parent;
        }
        return true;
      };

      for (const entry of workshop.groundRegistry) {
        if (!isChainVisible(entry.object)) continue;
        box.setFromObject(entry.object);
        if (box.isEmpty()) continue;

        const gap = Number((box.min.y - entry.expectedGroundY).toFixed(4));
        const sinking = Number((entry.expectedGroundY - box.min.y).toFixed(4));
        const pass = gap <= 0.01 && sinking <= 0.03;
        contactResults.push({
          id: entry.id,
          minY: Number(box.min.y.toFixed(4)),
          expectedY: Number(entry.expectedGroundY.toFixed(4)),
          gap,
          sinking,
          pass,
        });

        // QA Rule 2: Interior props must stay strictly inside workshop walls, floor & roof!
        if (entry.indoor) {
          if (box.min.x < -3.21 || box.max.x > 3.21) {
            boundsViolations.push(
              `${entry.id} pokes through side wall: x=[${box.min.x.toFixed(3)}, ${box.max.x.toFixed(3)}]`,
            );
          }
          if (box.max.y > 1.31 || box.min.y < -2.36) {
            boundsViolations.push(
              `${entry.id} pokes through roof/floor: y=[${box.min.y.toFixed(3)}, ${box.max.y.toFixed(3)}]`,
            );
          }
          if (box.min.z < -2.29 || box.max.z > 0.56) {
            boundsViolations.push(
              `${entry.id} pokes through back/front plane: z=[${box.min.z.toFixed(3)}, ${box.max.z.toFixed(3)}]`,
            );
          }
        }
      }

      const failedContacts = contactResults.filter((r) => !r.pass);
      return {
        allContactsPass: failedContacts.length === 0,
        checkedCount: contactResults.length,
        failedContacts,
        boundsPass: boundsViolations.length === 0,
        boundsViolations,
        contactResults,
      };
    },
    setOpeningBeat(timeSec: number) {
      dismissFinaleCard();
      ui.closeAnyPanel();
      mode = 'opening';
      openingPausedForQA = true;
      openingElapsed = timeSec;
      ui.setSkipOpeningVisible(true);
      stepFrame(0.016);
      return { mode, openingElapsed };
    },
    unlockAllMoments(recipientName?: string) {
      if (mode === 'opening') {
        finishOpeningToExplore(true);
      }
      for (let i = 0; i < 12; i++) {
        ui.discoverMoment(i);
        pieceUnfoldElapsed[i] = 99;
        pieceUnfoldFactors[i] = 1;
        workshop.village.setPieceUnfold(i, 1);
      }
      if (recipientName !== undefined) {
        const input = document.getElementById('proof-to') as HTMLInputElement | null;
        if (input) {
          input.value = recipientName;
          input.dispatchEvent(new Event('input'));
        }
      }
      stepFrame(0.016);
      return { unlockedCount: ui.getDiscoveredCount() };
    },
    focusWideImmediate() {
      if (mode === 'opening') finishOpeningToExplore(true);
      dismissFinaleCard();
      ui.closeAnyPanel();
      mode = 'explore';
      activeCuriosityFocusId = null;
      customFocusView = null;
      activePreset = 'wide';
      targetOrbitAzimuth = orbitAzimuth = 0;
      targetOrbitElevation = orbitElevation = 0;
      targetZoomMultiplier = zoomMultiplier = 1;
      targetPtrX = smoothPtrX = 0;
      targetPtrY = smoothPtrY = 0;
      const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));
      const wv = getDynamicWideView(ui.getDiscoveredCount(), aspect);
      currentCamPos.copy(wv.pos);
      currentLookAt.copy(wv.lookAt);
      stepFrame(0.016);
    },
    focusMomentImmediate(index: number) {
      if (mode === 'opening') finishOpeningToExplore(true);
      ui.closeAnyPanel();
      targetOrbitAzimuth = orbitAzimuth = 0;
      targetOrbitElevation = orbitElevation = 0;
      targetZoomMultiplier = zoomMultiplier = 1;
      targetPtrX = smoothPtrX = 0;
      targetPtrY = smoothPtrY = 0;

      if (index === 11) {
        triggerFinalePressPull();
        finaleSequenceTimer = 2.4;
        stepFrame(0.05);
        return;
      }

      focusMoment(index, true);
      pieceUnfoldElapsed[index] = 99;
      pieceUnfoldFactors[index] = 1;
      workshop.village.setPieceUnfold(index, 1);
      if (index === 3) leftDormerFactor = 1;
      if (index === 9) rightDormerFactor = 1;
      if (index === 4) proofRaiseProgress = 1;

      const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));
      const p = PRESET_VIEWS[MOMENTS[index].id];
      currentCamPos.set(...p.pos);
      if (aspect < 1.0) {
        currentCamPos.z += (1.0 / Math.max(0.45, aspect) - 1) * 1.65;
      }
      currentLookAt.set(...p.lookAt);
      lastSteppedAnim = -1;
      stepFrame(0.016);
    },
    poseCuriosityMidAnimation(id: CuriosityId) {
      if (mode === 'opening') finishOpeningToExplore(true);
      dismissFinaleCard();
      ui.closeAnyPanel();
      const spec = CURIOSITIES.find((c) => c.id === id);
      if (!spec) throw new Error(`Unknown curiosity ${id}`);

      if (spec.requiredMomentIndex !== undefined) {
        ui.discoverMoment(spec.requiredMomentIndex);
        pieceUnfoldElapsed[spec.requiredMomentIndex] = 99;
        pieceUnfoldFactors[spec.requiredMomentIndex] = 1;
        workshop.village.setPieceUnfold(spec.requiredMomentIndex, 1);
      }

      for (const c of CURIOSITIES) curiosityTimers[c.id] = 0;
      curiosityTimers[id] = spec.duration * 0.5;
      frozenCuriosityForQA = true;
      if (id === 'moonSleigh') {
        sleighFlightTimer = 2.6;
        moonRingTimer = 0.8;
      }
      if (id === 'steamTrainWhistle') {
        workshop.village.setTrainPhase(0.175);
      }
      ui.discoverCuriosity(id);

      mode = 'curiosityFocus';
      activeCuriosityFocusId = id;
      customFocusView = { pos: spec.focusPos, lookAt: spec.focusLookAt };
      targetOrbitAzimuth = orbitAzimuth = 0;
      targetOrbitElevation = orbitElevation = 0;
      targetZoomMultiplier = zoomMultiplier = 1;
      targetPtrX = smoothPtrX = 0;
      targetPtrY = smoothPtrY = 0;

      stepFrame(0.016);
      const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));
      if (id === 'steamTrainWhistle') {
        workshop.village.getLocomotiveWorldPosition(_locoWorld);
        currentLookAt.set(_locoWorld.x, _locoWorld.y + 0.22, _locoWorld.z);
        currentCamPos.set(_locoWorld.x, _locoWorld.y + 1.18, _locoWorld.z + 3.65);
      } else {
        currentCamPos.set(...spec.focusPos);
        currentLookAt.set(...spec.focusLookAt);
      }
      if (aspect < 1.0) {
        currentCamPos.z += (1.0 / Math.max(0.45, aspect) - 1) * 1.85;
      }
      lastSteppedAnim = -1;
      stepFrame(0.016);
      return { id, title: spec.title, foundCount: ui.getFoundCuriosityCount() };
    },
    setParallaxImmediate(px: number, py: number) {
      frozenCuriosityForQA = false;
      targetPtrX = smoothPtrX = px;
      targetPtrY = smoothPtrY = py;
      const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));
      if (activePreset === 'wide' && mode === 'explore') {
        const wv = getDynamicWideView(ui.getDiscoveredCount(), aspect);
        currentCamPos.set(wv.pos.x + px * 0.72, wv.pos.y - py * 0.72 * 0.42, wv.pos.z);
        currentLookAt.copy(wv.lookAt);
      }
      stepFrame(0.016);
    },
    measureFps(durationMs = 1500): Promise<{ fps: number; frames: number; avgMs: number }> {
      return new Promise((resolve) => {
        const start = performance.now();
        let frames = 0;
        const sample = (now: number) => {
          frames++;
          if (now - start >= durationMs) {
            const elapsedSec = (now - start) / 1000;
            resolve({
              fps: Number((frames / elapsedSec).toFixed(1)),
              frames,
              avgMs: Number(((now - start) / frames).toFixed(2)),
            });
          } else {
            requestAnimationFrame(sample);
          }
        };
        requestAnimationFrame(sample);
      });
    },
  };

  let simulatedCpuThrottleFactor = 1;

  const tick = (now: number) => {
    const rawDtMs = now - prevNow;
    const dt = Math.min(0.05, Math.max(0.001, rawDtMs / 1000));
    prevNow = now;

    if (simulatedCpuThrottleFactor > 1) {
      // Simulate throttled mobile CPU budget burn alongside WebGPU/WebGL render
      const burnUntil = performance.now() + (simulatedCpuThrottleFactor - 1) * 1.6;
      while (performance.now() < burnUntil) {
        // intentional busy-wait for throttled mobile QA profile test
      }
    }

    // Automatic frame-rate guard: if WebGPU DoF pipeline causes sustained >30ms frames,
    // gracefully bypass DoF to direct hardware render so FPS stays smooth!
    if (!useDirectFallbackRender && rawDtMs > 32 && rawDtMs < 250) {
      slowFrameStreak++;
      if (slowFrameStreak > 18) {
        useDirectFallbackRender = true;
      }
    } else {
      slowFrameStreak = 0;
    }

    stepFrame(dt);
    requestAnimationFrame(tick);
  };

  requestAnimationFrame(tick);

  // =========================================================================
  // URL-DRIVEN QA DIRECTIVE RUNNER (enables deterministic browser QA with zero page.evaluate!)
  // =========================================================================
  const qaReportEl = document.getElementById('qa-dom-report');
  if (qaDirective && qaReportEl) {
    const qaApi = (window as unknown as { __winterlightQA: Record<string, (...args: unknown[]) => unknown> }).__winterlightQA;
    const recipientParam = urlParams.get('to') || 'Clara';

    const showVisibleReport =
      qaDirective === 'report_wide0' ||
      qaDirective === 'report_wide12' ||
      qaDirective === 'fps_throttled' ||
      qaDirective === 'advent_wide';
    if (showVisibleReport && urlParams.get('show_report') !== '0') {
      qaReportEl.removeAttribute('hidden');
      qaReportEl.classList.add('is-qa-visible');
    }

    const applyAdventDaysUpTo = (targetDay: number, hourOverride?: number) => {
      adventState = {
        inSeason: targetDay > 0,
        today: Math.min(25, Math.max(0, targetDay)),
        hour: hourOverride ?? adventState.hour,
      };
      workshop.adventCalendar.setTodayHighlight(adventState.today);
      workshop.adventCalendar.setOutOfSeason(!adventState.inSeason);
      adventOpenedDays.clear();
      for (let d = 1; d <= 25; d++) {
        const opened = adventState.inSeason && d <= adventState.today;
        if (opened) {
          adventOpenedDays.add(d);
          adventDayElapsed[d] = 99;
          adventDayFactors[d] = 1;
          workshop.adventCalendar.setDoorOpen(d, true, false);
          workshop.adventAdditions.setDayFactor(d, 1);
        } else {
          adventDayElapsed[d] = -999;
          adventDayFactors[d] = 0;
          workshop.adventCalendar.setDoorOpen(d, false, false);
          workshop.adventAdditions.setDayFactor(d, 0);
        }
      }
      if (adventState.today === 25) {
        ui.setRuntimeEditionMark('christmasDay');
      } else {
        ui.setRuntimeEditionMark(undefined);
      }
      ui.renderAdventIndex(adventOpenedDays, adventState.inSeason);
    };

    const publishReport = (extra: Record<string, unknown> = {}) => {
      const groundAudit = qaApi.auditGroundAndBounds();
      const indexBlock = document.getElementById('index-curiosities-block');
      const indexKicker = document.getElementById('index-curiosities-kicker');
      const postboxTag = document.getElementById('postbox-send-tag');
      const payload = {
        qaDirective,
        viewport: { w: mount.clientWidth, h: mount.clientHeight, isMobileTier },
        runtimeErrors,
        postboxTagVisible: postboxTag?.classList.contains('is-visible') ?? false,
        postboxTagText: postboxTag?.textContent?.trim() ?? '',
        curiositiesHiddenInDom: indexBlock?.hidden ?? true,
        curiositiesKickerText: indexKicker?.textContent?.trim() ?? '',
        advent: { today: adventState.today, opened: adventOpenedDays.size },
        repliesLit: Math.min(MAX_WINDOW_SLOTS, storedReplies.length),
        groundAudit,
        ...extra,
      };
      qaReportEl.textContent = JSON.stringify(payload);
      qaReportEl.setAttribute('data-ready', 'true');
    };

    const openBeats: Record<string, number> = {
      open_1: 1.0,
      open_2: 4.0,
      open_3: 6.5,
      open_4: 10.6,
      open_5: 14.6,
      open_6: 16.6,
    };

    if (qaDirective in openBeats) {
      qaApi.setOpeningBeat(openBeats[qaDirective]);
      publishReport();
    } else if (qaDirective === 'wide0' || qaDirective === 'report_wide0') {
      qaApi.focusWideImmediate();
      publishReport();
    } else if (qaDirective === 'wide12' || qaDirective === 'report_wide12') {
      qaApi.unlockAllMoments(recipientParam);
      qaApi.focusWideImmediate();
      publishReport();
    } else if (qaDirective === 'parallax_lt') {
      qaApi.unlockAllMoments(recipientParam);
      qaApi.focusWideImmediate();
      qaApi.setParallaxImmediate(-1, -1);
      publishReport();
    } else if (qaDirective === 'parallax_rb') {
      qaApi.unlockAllMoments(recipientParam);
      qaApi.focusWideImmediate();
      qaApi.setParallaxImmediate(1, 1);
      publishReport();
    } else if (qaDirective.startsWith('moment_')) {
      const idx = parseInt(qaDirective.slice('moment_'.length), 10);
      if (!Number.isNaN(idx) && idx >= 0 && idx < 12) {
        finishOpeningToExplore(true);
        const input = document.getElementById('proof-to') as HTMLInputElement | null;
        if (input && recipientParam) {
          input.value = recipientParam;
          input.dispatchEvent(new Event('input'));
        }
        for (let k = 0; k <= idx; k++) {
          ui.discoverMoment(k);
          pieceUnfoldElapsed[k] = 99;
          pieceUnfoldFactors[k] = 1;
          workshop.village.setPieceUnfold(k, 1);
        }
        qaApi.focusMomentImmediate(idx);
        publishReport({ momentIndex: idx });
      }
    } else if (qaDirective.startsWith('curiosity_')) {
      const cid = qaDirective.slice('curiosity_'.length) as CuriosityId;
      qaApi.unlockAllMoments(recipientParam);
      qaApi.poseCuriosityMidAnimation(cid);
      publishReport({ curiosityId: cid });
    } else if (qaDirective === 'advent_cal') {
      qaApi.unlockAllMoments(recipientParam);
      const dayNum = parseInt(urlParams.get('day') ?? String(adventState.today), 10);
      applyAdventDaysUpTo(Number.isNaN(dayNum) ? 11 : dayNum);
      if (adventState.today > 0 && !urlParams.has('keep_today_open')) {
        adventOpenedDays.delete(adventState.today);
        workshop.adventCalendar.setDoorOpen(adventState.today, false, false);
        ui.renderAdventIndex(adventOpenedDays, adventState.inSeason);
      }
      openAdventCalendarView();
      const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));
      const calPreset = PRESET_VIEWS.advent;
      currentLookAt.set(...calPreset.lookAt);
      currentCamPos.set(...calPreset.pos);
      if (aspect < 1.0) {
        const rayDir = currentCamPos.clone().sub(currentLookAt);
        const factor = 1 + (1.0 / Math.max(0.45, aspect) - 1) * 0.42;
        currentCamPos.copy(currentLookAt).addScaledVector(rayDir, factor);
      }
      stepFrame(0.016);
      publishReport();
    } else if (qaDirective === 'advent_wide') {
      qaApi.unlockAllMoments(recipientParam);
      const dayNum = parseInt(urlParams.get('day') ?? '25', 10);
      applyAdventDaysUpTo(Number.isNaN(dayNum) ? 25 : dayNum);
      workshop.village.setTrainPhase(0.11);
      qaApi.focusWideImmediate();
      publishReport();
    } else if (qaDirective.startsWith('advent_day_')) {
      const dayNum = parseInt(qaDirective.slice('advent_day_'.length), 10);
      const targetDay = Number.isNaN(dayNum) ? 1 : Math.min(25, Math.max(1, dayNum));
      qaApi.unlockAllMoments(recipientParam);
      applyAdventDaysUpTo(targetDay);
      if (targetDay === 14) {
        workshop.village.setTrainPhase(0.13);
      }
      focusAdventAddition(targetDay);
      const aspect = Math.max(0.45, mount.clientWidth / Math.max(1, mount.clientHeight));
      const fv = workshop.adventAdditions.getFocus(targetDay);
      currentCamPos.set(...fv.pos);
      if (aspect < 1.0) {
        currentCamPos.z += (1.0 / Math.max(0.45, aspect) - 1) * 1.65;
        if (fv.pos[2] < 0) {
          currentCamPos.z = Math.min(-0.35, currentCamPos.z);
        }
      }
      currentLookAt.set(...fv.lookAt);
      stepFrame(0.016);
      publishReport({ adventDayFocused: targetDay });
    } else if (qaDirective === 'advent_eve') {
      qaApi.unlockAllMoments(recipientParam);
      applyAdventDaysUpTo(24, 21);
      qaApi.focusWideImmediate();
      sleighFlightTimer = 2.08;
      workshop.triggerChimneyParcelDrop(
        new THREE.Vector3(-2.38, 4.15, -9.2),
        new THREE.Vector3(-2.38, 2.08, -0.45),
      );
      stepFrame(0.25);
      publishReport();
    } else if (qaDirective === 'reply_arrival') {
      qaApi.unlockAllMoments(urlParams.get('to') || 'Tim');
      triggerFinalePressPull();
      finaleSequenceTimer = 2.4;
      stepFrame(0.05);
      ui.showCaption(
        `A reply from ${initialCardConfig.sender}, struck on the Winterlight press.`,
        0,
      );
      publishReport();
    } else if (qaDirective.startsWith('replies_')) {
      const cnt = parseInt(qaDirective.slice('replies_'.length), 10);
      qaApi.unlockAllMoments(recipientParam);
      storedReplies = buildSeededQaReplies(Number.isNaN(cnt) ? 0 : cnt);
      workshop.replyWindows.syncReplies(storedReplies);
      ui.renderRepliesIndex(storedReplies);
      qaApi.focusWideImmediate();
      publishReport();
    } else if (qaDirective === 'index0') {
      qaApi.focusWideImmediate();
      ui.toggleIndex(true);
      publishReport();
    } else if (qaDirective === 'index18') {
      qaApi.unlockAllMoments(recipientParam);
      applyAdventDaysUpTo(11);
      storedReplies = buildSeededQaReplies(5);
      workshop.replyWindows.syncReplies(storedReplies);
      ui.renderRepliesIndex(storedReplies);
      for (const c of CURIOSITIES) {
        ui.discoverCuriosity(c.id);
      }
      qaApi.focusWideImmediate();
      ui.toggleIndex(true);
      publishReport();
    } else if (qaDirective === 'fps_throttled') {
      qaApi.unlockAllMoments(recipientParam);
      applyAdventDaysUpTo(25);
      storedReplies = buildSeededQaReplies(12);
      workshop.replyWindows.syncReplies(storedReplies);
      qaApi.focusWideImmediate();
      simulatedCpuThrottleFactor = 4;
      void (qaApi.measureFps(1600) as Promise<{ fps: number; frames: number; avgMs: number }>).then(
        (fpsStats) => {
          simulatedCpuThrottleFactor = 1;
          publishReport({ fpsStats });
        },
      );
    }
  }
}

main().catch((err) => {
  console.error('Failed to start Winterlight Printing Co. programme:', err);
});
