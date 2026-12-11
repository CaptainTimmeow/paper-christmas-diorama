import * as THREE from 'three';
import type { OpeningLightBeat } from '../scene/lightingDirector';

export type CameraPresetId =
  | 'wide'
  | 'advent'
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
  | 'openCard';

export interface MomentSpec {
  index: number;
  roman: string;
  id: CameraPresetId;
  hotspotId: string;
  title: string;
  caption: string;
  unfoldNote: string;
  proofPieceLabel: string;
  hint: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
}

export const WIDE_VIEW = {
  pos: [0.0, -0.25, 10.6] as [number, number, number],
  lookAt: [0.0, -0.38, 0.25] as [number, number, number],
  focusDistance: 10.4,
  focalLength: 5.2,
  bokehScale: 1.15,
};

/**
 * Returns the dynamic wide-shot camera framing: starts intimate on the single printing shop
 * (z ≈ 10.2) and smoothly breathes outward (to z ≈ 15.2) as the 12 village pieces unfold!
 */
export function getResponsiveFov(aspect: number): number {
  if (aspect >= 0.95) return 38;
  const t = Math.min(1, (0.95 - aspect) / 0.5);
  return THREE.MathUtils.lerp(38, 50, t);
}

export function getDynamicWideView(
  unlockedCount: number,
  aspect: number,
): {
  pos: THREE.Vector3;
  lookAt: THREE.Vector3;
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
} {
  const expand = Math.min(1, unlockedCount / 10);
  let z = THREE.MathUtils.lerp(10.6, 18.2, expand);
  let y = THREE.MathUtils.lerp(-0.22, 0.68, expand);
  let lookY = THREE.MathUtils.lerp(-0.4, -0.2, expand);
  const lookZ = THREE.MathUtils.lerp(0.2, 0.55, expand);

  if (aspect < 1.35) {
    // Compute exact horizontal frustum fit so all 5 buildings stay inside narrow portrait phones
    const fovRad = THREE.MathUtils.degToRad(getResponsiveFov(aspect));
    const halfTanH = Math.tan(fovRad * 0.5) * Math.max(0.42, aspect);
    const targetHalfWidth = THREE.MathUtils.lerp(4.3, 9.48, expand);
    const requiredDist = targetHalfWidth / Math.max(0.14, halfTanH);
    z = Math.max(z, lookZ + requiredDist);
    if (aspect < 0.85) {
      // Portrait phone framing: eye-level camera tilted slightly toward sky & hills so the village
      // sits in the golden lower-middle band instead of leaving half the screen empty snow
      y = THREE.MathUtils.lerp(-0.35, -0.05, expand);
      lookY = THREE.MathUtils.lerp(-0.18, 1.55, expand);
    } else {
      y = THREE.MathUtils.lerp(0.2, 1.15, expand);
      lookY = THREE.MathUtils.lerp(-0.48, -0.25, expand);
    }
  }

  const pos = new THREE.Vector3(0, y, z);
  const lookAt = new THREE.Vector3(0, lookY, lookZ);
  return {
    pos,
    lookAt,
    focusDistance: pos.distanceTo(lookAt),
    focalLength: THREE.MathUtils.lerp(4.6, 5.8, expand),
    bokehScale: 0.95,
  };
}

export const MOMENTS: MomentSpec[] = [
  {
    index: 0,
    roman: 'I',
    id: 'sideLamp',
    hotspotId: 'sideLamp',
    title: 'The Brass Sconce',
    caption: 'A single brass sconce wakes the red-brick lane.',
    unfoldNote: 'West cobble lane & Victorian gas lamps unfold.',
    proofPieceLabel: 'Paper locked to registration pins',
    hint: 'Click the brass sconce on the west brick wall.',
    pos: [-6.1, -0.25, 3.6],
    lookAt: [-4.1, -0.68, -0.35],
    focusDistance: 4.4,
    focalLength: 1.8,
    bokehScale: 2.2,
  },
  {
    index: 1,
    roman: 'II',
    id: 'postbox',
    hotspotId: 'postbox',
    title: 'The Royal Mail Pillar',
    caption: 'By the crimson postbox, your card order meets Bramble & Crumb Bakery.',
    unfoldNote: 'Bramble & Crumb Bakery unfolds beside the workshop.',
    proofPieceLabel: 'Recipient salutation set in display type',
    hint: 'Click the Royal Mail pillar box carrying the Send a card tag.',
    pos: [-4.6, -0.45, 5.8],
    lookAt: [-4.5, -1.05, 0.45],
    focusDistance: 5.9,
    focalLength: 2.4,
    bokehScale: 2.0,
  },
  {
    index: 2,
    roman: 'III',
    id: 'santaPoster',
    hotspotId: 'santaPoster',
    title: 'The Holiday Gazette',
    caption: 'Fresh broadsheets turn as Alder & Co. Clockhouse rises down the lane.',
    unfoldNote: 'Alder & Co. Bookbinders & Clockhouse unfolds.',
    proofPieceLabel: 'Sepia key-plate rules rolled',
    hint: 'Click the Holiday Gazette poster on the west brick wall.',
    pos: [-5.65, -0.32, 6.35],
    lookAt: [-5.65, -0.68, -0.15],
    focusDistance: 6.5,
    focalLength: 2.1,
    bokehScale: 2.1,
  },
  {
    index: 3,
    roman: 'IV',
    id: 'leftDormer',
    hotspotId: 'leftDormer',
    title: 'The Attic Owl',
    caption: 'Behind the west mullions, a snowy owl watches the sledging hills rise.',
    unfoldNote: 'North sledging hills & tobogganers unfold.',
    proofPieceLabel: "King's Road circular postmark cancelled",
    hint: 'Click the west arched attic dormer window.',
    pos: [-2.15, 1.05, 4.65],
    lookAt: [-2.1, 0.85, -0.8],
    focusDistance: 4.8,
    focalLength: 2.0,
    bokehScale: 2.1,
  },
  {
    index: 4,
    roman: 'V',
    id: 'bunnyDesk',
    hotspotId: 'bunnyDesk',
    title: "The Scribe's Proof",
    caption: 'At the oak desk, the bespectacled rabbit inscribes your winter greeting.',
    unfoldNote: 'West whispering birch & pine forest edge unfolds.',
    proofPieceLabel: 'Italic holiday greeting composed',
    hint: 'Click the spectacles rabbit at his oak desk.',
    pos: [-1.42, -1.04, 1.85],
    lookAt: [-1.42, -1.34, -0.22],
    focusDistance: 2.1,
    focalLength: 1.05,
    bokehScale: 2.5,
  },
  {
    index: 5,
    roman: 'VI',
    id: 'bunnyLadder',
    hotspotId: 'bunnyLadder',
    title: 'The Type Cases & Ladder',
    caption: 'Beside the California job cases, twine-bound parcels climb to the rafters.',
    unfoldNote: 'East pine & silver birch woodland unfolds.',
    proofPieceLabel: 'Double crimson & sepia border locked',
    hint: 'Click the rabbit on the wooden stepladder.',
    pos: [-1.35, -0.58, 1.75],
    lookAt: [-1.45, -0.88, -0.98],
    focusDistance: 2.75,
    focalLength: 1.25,
    bokehScale: 2.4,
  },
  {
    index: 6,
    roman: 'VII',
    id: 'pressBear',
    hotspotId: 'pressBear',
    title: 'The Cast-Iron Press',
    caption: 'On the platen bed, your live proof gains warm ink as the village train departs.',
    unfoldNote: 'The Winterlight brass steam train loop unfolds.',
    proofPieceLabel: 'Second-colour watercolour wash registered',
    hint: 'Click the printer bear or the live proof on the press bed.',
    pos: [0.38, -0.86, 1.92],
    lookAt: [0.42, -1.24, -0.06],
    focusDistance: 2.02,
    focalLength: 1.05,
    bokehScale: 2.5,
  },
  {
    index: 7,
    roman: 'VIII',
    id: 'christmasTree',
    hotspotId: 'christmasTree',
    title: 'The Workshop Fir',
    caption: 'Lanterns kindle on the central fir and across the village wreath kiosk.',
    unfoldNote: 'Village festoon garlands & wreath kiosk unfold.',
    proofPieceLabel: 'Central watercolour motif & personal ornament painted',
    hint: 'Click the decorated fir tree inside the workshop.',
    pos: [-0.04, -0.52, 3.85],
    lookAt: [-0.04, -0.78, -1.35],
    focusDistance: 5.2,
    focalLength: 2.2,
    bokehScale: 2.0,
  },
  {
    index: 8,
    roman: 'IX',
    id: 'rightCounter',
    hotspotId: 'rightCounter',
    title: "The Binder's Counter",
    caption: 'Deckle reams and ribbons stack neat beside Finch & Son Toymakers.',
    unfoldNote: 'Finch & Son Toymakers unfolds to the east.',
    proofPieceLabel: 'Antique gold corner stars struck',
    hint: 'Click the east gift-wrapping counter inside the workshop.',
    pos: [1.52, -0.82, 2.22],
    lookAt: [1.92, -1.36, -0.58],
    focusDistance: 2.85,
    focalLength: 1.45,
    bokehScale: 2.2,
  },
  {
    index: 9,
    roman: 'X',
    id: 'rightDormer',
    hotspotId: 'rightDormer',
    title: 'The Dormer Cat',
    caption: 'In the east attic window, the shop cat wakes to the stone bell-cote.',
    unfoldNote: "St. Jude's stone tea-house & bell-cote unfolds.",
    proofPieceLabel: 'Penny holiday postage stamp affixed',
    hint: 'Click the east arched attic dormer window.',
    pos: [3.65, 0.88, 6.85],
    lookAt: [4.55, 0.48, 0.25],
    focusDistance: 6.7,
    focalLength: 1.95,
    bokehScale: 2.1,
  },
  {
    index: 10,
    roman: 'XI',
    id: 'snowman',
    hotspotId: 'snowman',
    title: 'The London Snowman',
    caption: 'By the timber signpost, skaters glide out onto the frozen village pond.',
    unfoldNote: 'Frozen village skating pond & skaters unfold.',
    proofPieceLabel: 'Embossed wax seal pressed',
    hint: 'Click the snowman standing in the east snowdrift.',
    pos: [4.35, -0.62, 6.85],
    lookAt: [3.65, -1.65, 2.55],
    focusDistance: 4.5,
    focalLength: 1.95,
    bokehScale: 2.0,
  },
  {
    index: 11,
    roman: 'XII',
    id: 'openCard',
    hotspotId: 'pressProofFinale',
    title: 'The Finale Impression',
    caption: 'The iron platen slams down and your finished postcard flies from the press.',
    unfoldNote: 'Stone footbridge & full village illumination unfold.',
    proofPieceLabel: 'Master Printer colophon & final pull',
    hint: 'Click the live proof on the press bed (or foreground easel) to pull the final card.',
    pos: [0.42, -0.78, 2.65],
    lookAt: [0.42, -1.16, 0.15],
    focusDistance: 2.5,
    focalLength: 1.25,
    bokehScale: 2.3,
  },
];

export const PRESET_VIEWS: Record<
  CameraPresetId,
  {
    pos: [number, number, number];
    lookAt: [number, number, number];
    focusDistance: number;
    focalLength: number;
    bokehScale: number;
  }
> = {
  wide: WIDE_VIEW,
  advent: {
    pos: [5.55, -0.55, 2.15],
    lookAt: [3.28, -0.95, -0.78],
    focusDistance: 3.72,
    focalLength: 2.0,
    bokehScale: 2.0,
  },
  sideLamp: MOMENTS[0],
  postbox: MOMENTS[1],
  santaPoster: MOMENTS[2],
  leftDormer: MOMENTS[3],
  bunnyDesk: MOMENTS[4],
  bunnyLadder: MOMENTS[5],
  pressBear: MOMENTS[6],
  christmasTree: MOMENTS[7],
  rightCounter: MOMENTS[8],
  rightDormer: MOMENTS[9],
  snowman: MOMENTS[10],
  openCard: MOMENTS[11],
};

// ===========================================================================
// 18.0-SECOND POP-UP BOOK OPENING CHOREOGRAPHY (SKIPPABLE)
// Order:
//   0.0 - 2.2s : Blank cream cotton page
//   2.2 - 4.8s : Sepia ink architectural sketch draws across the page
//   4.8 - 7.4s : Watercolour washes bloom & page lowers into 3D space
//   7.4 - 12.6s: Layers fold up on hinges in 4 waves:
//                hills (7.4-8.8s) -> village (8.5-10.0s) -> workshop (9.6-11.3s) -> foreground (10.9-12.4s)
//  12.6 - 15.2s: Lamps light one by one (dormers -> sconce -> lanterns -> interior)
//  15.2 - 18.0s: Snowfall begins + Santa's sleigh glides across the moon + card order arrives!
// ===========================================================================
export const OPENING_DURATION = 18.0;

export interface OpeningState {
  cameraPos: THREE.Vector3;
  cameraLookAt: THREE.Vector3;
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
  pageOpacity: number;
  inkReveal: number;
  washReveal: number;
  waveHills: number;
  waveVillage: number;
  waveWorkshop: number;
  waveForeground: number;
  snowOpacity: number;
  sleighProgress: number; // -1 if hidden, 0..1 across moon
  orderArrivalProgress: number; // 0..1 order envelope fluttering to postbox/press
  caption: string;
  lights: OpeningLightBeat;
}

function smoothstep(e0: number, e1: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-5, e1 - e0)));
  return u * u * (3 - 2 * u);
}

/**
 * Paper-hinge spring curve with gentle asymmetric cardstock overshoot (+3.5%)
 * and crisp settle to 1.0 (Disney animation anticipation/overshoot/settle).
 */
export function evaluatePaperHingeFold(t: number, start: number, duration: number): number {
  const u = (t - start) / Math.max(0.001, duration);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < 0.76) {
    const p = u / 0.76;
    const ease = 1 - Math.pow(1 - p, 2.6);
    return ease * 1.038;
  }
  const s = (u - 0.76) / 0.24;
  return 1.038 - 0.038 * (s * s * (3 - 2 * s));
}

export function evaluateOpeningState(
  tRaw: number,
  aspect: number,
  targetUnlockedCount: number,
): OpeningState {
  const t = Math.max(0, Math.min(OPENING_DURATION, tRaw));

  // Camera starts looking straight down at the open cream folio page on the table,
  // then tilts down & glides back into the wide winter theatre view as layers fold up!
  const camLift = smoothstep(5.4, 11.4, t);
  const wideEnd = getDynamicWideView(targetUnlockedCount, aspect);

  const pageDist = aspect < 1.0 ? 13.2 : 9.4;
  const startPos = new THREE.Vector3(0, pageDist * 0.82 - 2.35, pageDist * 0.62);
  const startLook = new THREE.Vector3(0, -2.34, 0.65);

  const cameraPos = startPos.clone().lerp(wideEnd.pos, camLift);
  const cameraLookAt = startLook.clone().lerp(wideEnd.lookAt, camLift);

  const inkReveal = smoothstep(2.0, 4.7, t);
  const washReveal = smoothstep(4.7, 7.2, t);
  const pageOpacity = 1 - smoothstep(7.2, 9.6, t);

  const waveHills = evaluatePaperHingeFold(t, 7.3, 1.55);
  const waveVillage = evaluatePaperHingeFold(t, 8.35, 1.55);
  const waveWorkshop = evaluatePaperHingeFold(t, 9.45, 1.7);
  const waveForeground = evaluatePaperHingeFold(t, 10.75, 1.55);

  const lights: OpeningLightBeat = {
    pageWashMix: smoothstep(5.8, 8.8, t),
    dormersFactor: smoothstep(12.5, 12.85, t),
    sconceFactor: smoothstep(13.25, 13.6, t),
    lanternsFactor: smoothstep(13.95, 14.35, t),
    workshopFactor: smoothstep(14.55, 15.05, t),
    villageFactor: smoothstep(14.8, 15.4, t),
  };

  const snowOpacity = smoothstep(15.0, 16.0, t);
  const sleighProgress = t >= 15.05 && t <= 17.85 ? (t - 15.05) / 2.8 : -1;
  const orderArrivalProgress = smoothstep(15.6, 17.6, t);

  let caption = 'A blank sheet of cold-press cotton paper.';
  if (t >= 2.1 && t < 4.8) {
    caption = 'Sepia ink sketches the printing house on King’s Road.';
  } else if (t >= 4.8 && t < 7.4) {
    caption = 'Winter watercolours wash across brick, slate, and pine.';
  } else if (t >= 7.4 && t < 12.5) {
    caption = 'Cardstock layers fold upward along their paper hinges.';
  } else if (t >= 12.5 && t < 15.1) {
    caption = 'One by one, the brass lamps kindle against the frost.';
  } else if (t >= 15.1) {
    caption = 'Snow drifts over the moon — and the first postcard order arrives.';
  }

  return {
    cameraPos,
    cameraLookAt,
    focusDistance: cameraPos.distanceTo(cameraLookAt),
    focalLength: THREE.MathUtils.lerp(4.2, wideEnd.focalLength, camLift),
    bokehScale: THREE.MathUtils.lerp(0.5, wideEnd.bokehScale, camLift),
    pageOpacity,
    inkReveal,
    washReveal,
    waveHills,
    waveVillage,
    waveWorkshop,
    waveForeground,
    snowOpacity,
    sleighProgress,
    orderArrivalProgress,
    caption,
    lights,
  };
}
