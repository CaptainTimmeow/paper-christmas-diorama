export type CuriosityId =
  | 'wreathWren'
  | 'typeDrawerMouse'
  | 'dryingPrintsDraft'
  | 'inkPotCork'
  | 'paperReamDormouse'
  | 'pendantLampSwing'
  | 'chimneySmokeRings'
  | 'moonSleigh'
  | 'wishingStar'
  | 'snowmanTopHat'
  | 'pineSquirrel'
  | 'bakeryCroissants'
  | 'clockhouseChime'
  | 'toymakerRockingHorse'
  | 'chapelBronzeBell'
  | 'steamTrainWhistle'
  | 'pondPirouette'
  | 'forestLanternFox';

export interface CuriositySpec {
  id: CuriosityId;
  title: string;
  caption: string;
  duration: number;
  requiredMomentIndex?: number;
  focusPos: [number, number, number];
  focusLookAt: [number, number, number];
}

export const CURIOSITIES: CuriositySpec[] = [
  {
    id: 'wreathWren',
    title: 'The Pediment Wren',
    caption: 'Tucked in the gable holly wreath, a winter wren tilts out to greet the snow.',
    duration: 2.2,
    focusPos: [0.0, 1.55, 3.85],
    focusLookAt: [0.0, 1.58, 0.6],
  },
  {
    id: 'typeDrawerMouse',
    title: 'The Composing-Case Mouse',
    caption: 'A California job-case drawer slides open and a tiny compositor checks his lead type.',
    duration: 2.4,
    focusPos: [-1.45, -1.05, 1.35],
    focusLookAt: [-2.42, -1.42, -1.18],
  },
  {
    id: 'dryingPrintsDraft',
    title: 'The Clothespin Broadsheets',
    caption: 'A warm draught from the press ripples across the overhead drying line.',
    duration: 2.2,
    focusPos: [0.0, 0.15, 2.55],
    focusLookAt: [0.0, 0.18, -0.68],
  },
  {
    id: 'inkPotCork',
    title: 'The Apothecary Ink Jars',
    caption: 'The crimson berry ink cork pops as the brass brayer rolls a fresh sheen.',
    duration: 2.0,
    focusPos: [1.24, -0.18, 1.45],
    focusLookAt: [1.18, -1.32, -1.04],
  },
  {
    id: 'paperReamDormouse',
    title: 'The Cotton-Ream Dormouse',
    caption: 'Under the top deckle sheet, a nightcapped dormouse peeks out from his paper bed.',
    duration: 2.4,
    focusPos: [1.55, -1.08, 1.45],
    focusLookAt: [2.52, -1.5, -1.2],
  },
  {
    id: 'pendantLampSwing',
    title: 'The Swinging Enamel Lamps',
    caption: 'Three brass workshop pendants sway in gentle harmony beneath the oak beams.',
    duration: 2.8,
    focusPos: [0.04, 0.12, 2.15],
    focusLookAt: [0.04, 0.36, -0.45],
  },
  {
    id: 'chimneySmokeRings',
    title: 'The Printing-House Chimney',
    caption: 'Five warm paper smoke puffs curl upward from the snow-rimmed brick flue.',
    duration: 2.6,
    focusPos: [-2.35, 2.15, 4.95],
    focusLookAt: [-2.38, 2.18, -0.45],
  },
  {
    id: 'moonSleigh',
    title: 'The Crescent Moon Transit',
    caption: 'The hanging paper moon rocks on its thread as reindeer cross its golden horn.',
    duration: 3.6,
    focusPos: [-3.4, 2.25, 6.2],
    focusLookAt: [-5.6, 4.35, -11.2],
  },
  {
    id: 'wishingStar',
    title: 'The Pinwheel Wishing Star',
    caption: 'A folk-art sky star spins and casts a golden paper comet across the frost.',
    duration: 2.2,
    focusPos: [2.1, 1.95, 5.8],
    focusLookAt: [2.35, 3.2, -8.6],
  },
  {
    id: 'snowmanTopHat',
    title: 'The Top-Hat Robin',
    caption: 'From behind the snowman’s felt crown, a hidden winter robin hops out to greet the snow.',
    duration: 2.2,
    focusPos: [3.65, -0.75, 4.55],
    focusLookAt: [3.95, -1.08, 1.22],
  },
  {
    id: 'pineSquirrel',
    title: 'The Pine-Bough Squirrel',
    caption: 'Powdered snow shakes loose as a red squirrel darts out clutching a winter acorn.',
    duration: 2.2,
    focusPos: [-2.18, -0.85, 4.35],
    focusLookAt: [-2.72, -1.25, 0.88],
  },
  {
    id: 'bakeryCroissants',
    title: 'The Baker’s Warm Peel',
    caption: 'From Bramble & Crumb’s doorway, a wooden peel slides out steaming braided buns.',
    duration: 2.4,
    requiredMomentIndex: 1,
    focusPos: [-5.0, -0.65, 4.15],
    focusLookAt: [-5.48, -1.25, -0.2],
  },
  {
    id: 'clockhouseChime',
    title: 'The Midnight Gable Clock',
    caption: 'Alder & Co.’s brass clock hands race to twelve as the gable bird heralds the hour.',
    duration: 2.4,
    requiredMomentIndex: 2,
    focusPos: [-7.15, 0.65, 4.85],
    focusLookAt: [-8.18, 0.68, 0.52],
  },
  {
    id: 'toymakerRockingHorse',
    title: 'The Dapple Rocking Horse',
    caption: 'In Finch & Son’s glowing bay window, the painted rocking horse trots in place.',
    duration: 2.4,
    requiredMomentIndex: 8,
    focusPos: [5.0, -0.72, 4.15],
    focusLookAt: [5.48, -1.28, -0.2],
  },
  {
    id: 'chapelBronzeBell',
    title: 'The Stone Bell-Cote',
    caption: 'High in the Cotswold stone arch, the bronze bell swings and sends gold rings aloft.',
    duration: 2.6,
    requiredMomentIndex: 9,
    focusPos: [7.05, 1.15, 5.05],
    focusLookAt: [8.22, 1.25, 0.52],
  },
  {
    id: 'steamTrainWhistle',
    title: 'The Brass Steam Whistle',
    caption: 'Three white paper whistle puffs burst from the funnel as the express gathers speed.',
    duration: 2.6,
    requiredMomentIndex: 6,
    focusPos: [0.0, -0.88, 9.15],
    focusLookAt: [0.0, -1.98, 5.42],
  },
  {
    id: 'pondPirouette',
    title: 'The Ice-Pond Pirouette',
    caption: 'Hand in paw, the waistcoat rabbit and hedgehog spin a joyful figure-eight pirouette.',
    duration: 2.4,
    requiredMomentIndex: 10,
    focusPos: [3.25, -0.75, 7.65],
    focusLookAt: [3.25, -2.05, 3.82],
  },
  {
    id: 'forestLanternFox',
    title: 'The Woodland Lantern Fox',
    caption: 'At the snowy birch edge, a tartan-scarfed fox lifts his glowing brass lantern.',
    duration: 2.5,
    requiredMomentIndex: 4,
    focusPos: [-6.15, -0.82, 5.15],
    focusLookAt: [-6.85, -1.62, 1.72],
  },
];
