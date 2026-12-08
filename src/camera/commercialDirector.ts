import * as THREE from 'three';

export type CameraPresetId =
  | 'wide'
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
  hint: string;
  pos: [number, number, number];
  lookAt: [number, number, number];
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
}

export const WIDE_VIEW: {
  pos: [number, number, number];
  lookAt: [number, number, number];
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
} = {
  pos: [0.0, -0.48, 8.2],
  lookAt: [0.0, -0.22, -0.65],
  focusDistance: 8.6,
  focalLength: 4.8,
  bokehScale: 1.4,
};

export const MOMENTS: MomentSpec[] = [
  {
    index: 0,
    roman: 'I',
    id: 'sideLamp',
    hotspotId: 'sideLamp',
    title: 'The Brass Sconce',
    caption: 'A single brass sconce wakes the red-brick lane.',
    hint: 'Click the glowing brass sconce on the west brick wall.',
    pos: [-5.36, -0.38, 1.56],
    lookAt: [-3.22, -0.58, -0.78],
    focusDistance: 3.3,
    focalLength: 1.35,
    bokehScale: 2.6,
  },
  {
    index: 1,
    roman: 'II',
    id: 'postbox',
    hotspotId: 'postbox',
    title: 'The Royal Mail Pillar',
    caption: 'A crimson postbox where a winter robin keeps watch.',
    hint: 'Click the Royal Mail pillar box in the west snow.',
    pos: [-3.45, -1.12, 4.35],
    lookAt: [-4.08, -1.55, 1.18],
    focusDistance: 3.25,
    focalLength: 1.5,
    bokehScale: 2.4,
  },
  {
    index: 2,
    roman: 'III',
    id: 'santaPoster',
    hotspotId: 'santaPoster',
    title: 'The Holiday Gazette',
    caption: 'Fresh broadsheets pasted beneath the brick cornice.',
    hint: 'Click the Holiday Gazette poster to turn its edition.',
    pos: [-5.10, -0.82, 0.55],
    lookAt: [-3.27, -0.96, -0.78],
    focusDistance: 2.26,
    focalLength: 1.05,
    bokehScale: 2.8,
  },
  {
    index: 3,
    roman: 'IV',
    id: 'leftDormer',
    hotspotId: 'leftDormer',
    title: 'The Attic Owl',
    caption: 'Behind the west dormer mullions, a snowy owl keeps ledger.',
    hint: 'Click the west arched attic window.',
    pos: [-1.72, 1.12, 3.25],
    lookAt: [-1.72, 1.15, 0.46],
    focusDistance: 2.79,
    focalLength: 1.25,
    bokehScale: 2.6,
  },
  {
    index: 4,
    roman: 'V',
    id: 'bunnyDesk',
    hotspotId: 'bunnyDesk',
    title: "The Scribe's Proof",
    caption: 'At the oak desk, a bespectacled rabbit inscribes your card.',
    hint: 'Click the spectacles rabbit at his oak desk.',
    pos: [-1.42, -1.08, 1.62],
    lookAt: [-1.42, -1.32, -0.18],
    focusDistance: 1.82,
    focalLength: 0.95,
    bokehScale: 2.8,
  },
  {
    index: 5,
    roman: 'VI',
    id: 'bunnyLadder',
    hotspotId: 'bunnyLadder',
    title: 'The Mezzanine Ladder',
    caption: 'Twine-bound parcels hoisted toward the upper rafters.',
    hint: 'Click the rabbit climbing the wooden stepladder.',
    pos: [-1.08, -0.44, 1.15],
    lookAt: [-1.08, -0.62, -0.92],
    focusDistance: 2.08,
    focalLength: 0.95,
    bokehScale: 2.9,
  },
  {
    index: 6,
    roman: 'VII',
    id: 'pressBear',
    hotspotId: 'pressBear',
    title: 'The Cast-Iron Press',
    caption: 'The printer bear cranks fresh impressions off the platen.',
    hint: 'Click the bear tending the olive-green letterpress.',
    pos: [0.18, -0.98, 1.74],
    lookAt: [0.20, -1.14, -0.12],
    focusDistance: 1.92,
    focalLength: 0.95,
    bokehScale: 2.9,
  },
  {
    index: 7,
    roman: 'VIII',
    id: 'christmasTree',
    hotspotId: 'christmasTree',
    title: 'The Workshop Fir',
    caption: 'Warm paper lanterns kindled along the central fir.',
    hint: 'Click the Christmas tree standing behind the press.',
    pos: [-0.04, -0.58, 3.65],
    lookAt: [-0.04, -0.78, -1.35],
    focusDistance: 5.0,
    focalLength: 2.2,
    bokehScale: 2.1,
  },
  {
    index: 8,
    roman: 'IX',
    id: 'rightCounter',
    hotspotId: 'rightCounter',
    title: "The Binder's Counter",
    caption: 'Wrapped parcels stacked neat beside spools of ribbon.',
    hint: 'Click the gift-wrapping counter on the east side.',
    pos: [1.58, -1.14, 1.95],
    lookAt: [1.68, -1.52, -0.36],
    focusDistance: 2.34,
    focalLength: 1.15,
    bokehScale: 2.7,
  },
  {
    index: 9,
    roman: 'X',
    id: 'rightDormer',
    hotspotId: 'rightDormer',
    title: 'The Dormer Cat',
    caption: 'In the east attic window, the shop cat stirs from sleep.',
    hint: 'Click the east arched attic window.',
    pos: [1.72, 1.12, 3.25],
    lookAt: [1.72, 1.15, 0.46],
    focusDistance: 2.79,
    focalLength: 1.25,
    bokehScale: 2.6,
  },
  {
    index: 10,
    roman: 'XI',
    id: 'snowman',
    hotspotId: 'snowman',
    title: 'The London Snowman',
    caption: 'By the timber signpost, a broom-bearer greets the flurry.',
    hint: 'Click the snowman standing in the east snowdrift.',
    pos: [3.45, -1.12, 4.35],
    lookAt: [4.06, -1.52, 1.08],
    focusDistance: 3.35,
    focalLength: 1.55,
    bokehScale: 2.4,
  },
  {
    index: 11,
    roman: 'XII',
    id: 'openCard',
    hotspotId: 'snowEnvelope',
    title: 'The Printed Greeting',
    caption: 'Out on the snowbank, a wax-sealed envelope unfolds its card.',
    hint: 'Click the wax-sealed envelope resting on the front snow.',
    pos: [1.74, -0.74, 4.02],
    lookAt: [1.72, -1.96, 2.30],
    focusDistance: 2.08,
    focalLength: 1.05,
    bokehScale: 2.7,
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

export interface CameraTargetState {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
  envelopeOpenAmount: number;
  cardSlideAmount: number;
  shotIndex: number;
}

interface CommercialShot {
  start: number;
  end: number;
  posStart: [number, number, number];
  posEnd: [number, number, number];
  lookStart: [number, number, number];
  lookEnd: [number, number, number];
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
}

export const COMMERCIAL_DURATION = 15.4;

const SHOTS: CommercialShot[] = [
  {
    start: 0.0,
    end: 1.8,
    posStart: [0.0, -0.35, 8.2],
    posEnd: [0.0, -0.38, 7.85],
    lookStart: [0.0, -0.45, -0.6],
    lookEnd: [0.0, -0.45, -0.6],
    focusDistance: 8.4,
    focalLength: 4.5,
    bokehScale: 1.5,
  },
  {
    start: 1.8,
    end: 3.15,
    posStart: [-5.55, -0.40, 1.75],
    posEnd: [-5.32, -0.38, 1.54],
    lookStart: [-3.22, -0.58, -0.78],
    lookEnd: [-3.22, -0.58, -0.78],
    focusDistance: 3.3,
    focalLength: 1.35,
    bokehScale: 2.8,
  },
  {
    start: 3.15,
    end: 4.55,
    posStart: [-1.15, -0.46, 7.45],
    posEnd: [-0.45, -0.44, 6.95],
    lookStart: [0.0, -0.48, -0.65],
    lookEnd: [0.0, -0.48, -0.65],
    focusDistance: 7.5,
    focalLength: 3.8,
    bokehScale: 1.7,
  },
  {
    start: 4.55,
    end: 6.25,
    posStart: [-1.52, -1.16, 1.68],
    posEnd: [-1.42, -1.14, 1.48],
    lookStart: [-1.42, -1.32, -0.22],
    lookEnd: [-1.42, -1.32, -0.22],
    focusDistance: 1.82,
    focalLength: 0.92,
    bokehScale: 3.1,
  },
  {
    start: 6.25,
    end: 7.85,
    posStart: [-1.02, -0.52, 1.28],
    posEnd: [-1.08, -0.44, 1.12],
    lookStart: [-1.08, -0.66, -0.92],
    lookEnd: [-1.08, -0.62, -0.92],
    focusDistance: 2.08,
    focalLength: 0.95,
    bokehScale: 3.1,
  },
  {
    start: 7.85,
    end: 9.75,
    posStart: [0.24, -1.04, 1.92],
    posEnd: [0.18, -0.98, 1.74],
    lookStart: [0.20, -1.18, -0.12],
    lookEnd: [0.20, -1.14, -0.12],
    focusDistance: 1.92,
    focalLength: 0.95,
    bokehScale: 3.0,
  },
  {
    start: 9.75,
    end: 12.25,
    posStart: [0.0, -0.50, 7.25],
    posEnd: [0.0, -0.48, 7.75],
    lookStart: [0.0, -0.18, -0.65],
    lookEnd: [0.0, -0.18, -0.65],
    focusDistance: 8.1,
    focalLength: 4.4,
    bokehScale: 1.6,
  },
  {
    start: 12.25,
    end: 15.4,
    posStart: [1.78, -0.78, 4.18],
    posEnd: [1.74, -0.74, 4.02],
    lookStart: [1.72, -2.04, 2.38],
    lookEnd: [1.72, -1.96, 2.30],
    focusDistance: 2.08,
    focalLength: 1.05,
    bokehScale: 2.9,
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

export function evaluateCommercialShot(
  t: number,
  aspect: number,
): CameraTargetState {
  const clamped = Math.max(0, Math.min(COMMERCIAL_DURATION, t));
  let shotIdx = SHOTS.length - 1;
  for (let i = 0; i < SHOTS.length; i++) {
    if (clamped < SHOTS[i].end) {
      shotIdx = i;
      break;
    }
  }
  const shot = SHOTS[shotIdx];
  const u = (clamped - shot.start) / Math.max(0.001, shot.end - shot.start);
  const ease = u * u * (3 - 2 * u);

  const pos = new THREE.Vector3(
    THREE.MathUtils.lerp(shot.posStart[0], shot.posEnd[0], ease),
    THREE.MathUtils.lerp(shot.posStart[1], shot.posEnd[1], ease),
    THREE.MathUtils.lerp(shot.posStart[2], shot.posEnd[2], ease),
  );
  const lookAt = new THREE.Vector3(
    THREE.MathUtils.lerp(shot.lookStart[0], shot.lookEnd[0], ease),
    THREE.MathUtils.lerp(shot.lookStart[1], shot.lookEnd[1], ease),
    THREE.MathUtils.lerp(shot.lookStart[2], shot.lookEnd[2], ease),
  );

  let focusDistance = shot.focusDistance;
  if (aspect < 1.2 && (shotIdx === 0 || shotIdx === 2 || shotIdx === 6)) {
    const pushBack = (1.2 / Math.max(0.55, aspect) - 1) * 4.2;
    pos.z += pushBack;
    focusDistance += pushBack;
  }

  return {
    position: pos,
    lookAt,
    focusDistance,
    focalLength: shot.focalLength,
    bokehScale: shot.bokehScale,
    envelopeOpenAmount: smoothstep(12.5, 13.2, clamped),
    cardSlideAmount: smoothstep(13.15, 14.2, clamped),
    shotIndex: shotIdx,
  };
}
