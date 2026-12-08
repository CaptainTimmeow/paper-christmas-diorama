import * as THREE from 'three';

export type CameraPresetId =
  | 'wide'
  | 'sideLamp'
  | 'bunnyDesk'
  | 'bunnyLadder'
  | 'pressBear'
  | 'openCard';

export interface CameraTargetState {
  position: THREE.Vector3;
  lookAt: THREE.Vector3;
  focusDistance: number;
  focalLength: number;
  bokehScale: number;
  showTitle: boolean;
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
  showTitle: boolean;
}

export const COMMERCIAL_DURATION = 15.4;

const SHOTS: CommercialShot[] = [
  // Shot 1 (0.00 - 1.80): Wide Nocturnal Pop-Up Building in Snow (dormers click on at 0.95s)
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
    showTitle: false,
  },
  // Shot 2 (1.80 - 3.15): 45° Left Brick Wall Macro (sconce lamp clicks on at 2.05s)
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
    showTitle: false,
  },
  // Shot 3 (3.15 - 4.55): Storefront 3/4 Wide (full golden interior bursts on at 3.30s)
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
    showTitle: false,
  },
  // Shot 4 (4.55 - 6.25): Macro Close-Up on Spectacles Rabbit at Craft Desk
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
    showTitle: false,
  },
  // Shot 5 (6.25 - 7.85): Macro Close-Up on Ladder Rabbit lifting Kraft Parcel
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
    showTitle: false,
  },
  // Shot 6 (7.85 - 9.75): Macro Close-Up on Teddy Bear Cranking Printing Press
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
    showTitle: false,
  },
  // Shot 7 (9.75 - 12.25): Hero Wide Pop-Up Workshop in Snowfall with Flying Envelopes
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
    showTitle: true,
  },
  // Shot 8 (12.25 - 15.40): Macro Close-Up on Snow Envelope Opening & Greeting Card Slide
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
    showTitle: false,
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
    showTitle: boolean;
  }
> = {
  wide: {
    pos: [0.0, -0.50, 7.80],
    lookAt: [0.0, -0.18, -0.65],
    focusDistance: 8.2,
    focalLength: 4.5,
    bokehScale: 1.6,
    showTitle: true,
  },
  sideLamp: {
    pos: [-5.36, -0.38, 1.56],
    lookAt: [-3.22, -0.58, -0.78],
    focusDistance: 3.3,
    focalLength: 1.35,
    bokehScale: 2.8,
    showTitle: false,
  },
  bunnyDesk: {
    pos: [-1.42, -1.14, 1.48],
    lookAt: [-1.42, -1.32, -0.22],
    focusDistance: 1.82,
    focalLength: 0.92,
    bokehScale: 3.1,
    showTitle: false,
  },
  bunnyLadder: {
    pos: [-1.08, -0.44, 1.12],
    lookAt: [-1.08, -0.62, -0.92],
    focusDistance: 2.08,
    focalLength: 0.95,
    bokehScale: 3.1,
    showTitle: false,
  },
  pressBear: {
    pos: [0.18, -0.98, 1.74],
    lookAt: [0.20, -1.14, -0.12],
    focusDistance: 1.92,
    focalLength: 0.95,
    bokehScale: 3.0,
    showTitle: false,
  },
  openCard: {
    pos: [1.74, -0.74, 4.02],
    lookAt: [1.72, -1.96, 2.30],
    focusDistance: 2.08,
    focalLength: 1.05,
    bokehScale: 2.9,
    showTitle: false,
  },
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const u = Math.max(0, Math.min(1, (x - edge0) / Math.max(1e-5, edge1 - edge0)));
  return u * u * (3 - 2 * u);
}

/**
 * Evaluates the 8-shot commercial camera state at timeline time t.
 * Also applies subtle responsive aspect pull-back on portrait viewports so wide shots stay framed.
 */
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

  // Portrait mobile adjustment on wide shots so building & flanking trees fit horizontally
  let focusDistance = shot.focusDistance;
  if (aspect < 1.2 && (shotIdx === 0 || shotIdx === 2 || shotIdx === 6)) {
    const pushBack = (1.2 / Math.max(0.55, aspect) - 1) * 4.2;
    pos.z += pushBack;
    focusDistance += pushBack;
  }

  const envelopeOpenAmount = smoothstep(12.50, 13.20, clamped);
  const cardSlideAmount = smoothstep(13.15, 14.20, clamped);

  return {
    position: pos,
    lookAt,
    focusDistance,
    focalLength: shot.focalLength,
    bokehScale: shot.bokehScale,
    showTitle: shot.showTitle,
    envelopeOpenAmount,
    cardSlideAmount,
    shotIndex: shotIdx,
  };
}
