export interface AdventDaySpec {
  day: number;
  title: string;
  caption: string;
  hostMoment: number | null;
  focus: {
    pos: [number, number, number];
    lookAt: [number, number, number];
  };
}

export interface AdventRuntimeState {
  inSeason: boolean;
  today: number; // 0 (out of season) or 1..25
  hour: number; // 0..23
}

export const ADVENT_STORAGE_KEY = 'winterlight.advent.v1';

export function isPersistenceDisabledByQuery(): boolean {
  const params = new URLSearchParams(window.location.search);
  return params.has('qa') || params.has('day');
}

export function getAdventState(now = new Date()): AdventRuntimeState {
  const params = new URLSearchParams(window.location.search);
  let inSeason = false;
  let today = 0;

  const month = now.getMonth();
  if (month === 11) {
    inSeason = true;
    today = Math.min(25, Math.max(1, now.getDate()));
  } else if (month === 0) {
    inSeason = true;
    today = 25;
  }

  const dayParam = params.get('day');
  if (dayParam !== null) {
    const parsed = parseInt(dayParam, 10);
    if (!Number.isNaN(parsed)) {
      if (parsed <= 0) {
        inSeason = false;
        today = 0;
      } else {
        inSeason = true;
        today = Math.min(25, parsed);
      }
    }
  }

  let hour = now.getHours();
  const hourParam = params.get('hour');
  if (hourParam !== null) {
    const parsedHour = parseInt(hourParam, 10);
    if (!Number.isNaN(parsedHour)) {
      hour = Math.min(23, Math.max(0, parsedHour));
    }
  }

  return { inSeason, today, hour };
}

export function loadOpenedAdventDays(): Set<number> {
  if (isPersistenceDisabledByQuery()) {
    return new Set<number>();
  }
  try {
    const raw = window.localStorage.getItem(ADVENT_STORAGE_KEY);
    if (!raw) return new Set<number>();
    const parsed = JSON.parse(raw) as { opened?: unknown };
    if (!parsed || !Array.isArray(parsed.opened)) return new Set<number>();
    const valid = new Set<number>();
    for (const item of parsed.opened) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 1 && item <= 25) {
        valid.add(item);
      }
    }
    return valid;
  } catch {
    return new Set<number>();
  }
}

export function saveOpenedAdventDays(opened: Set<number>): void {
  if (isPersistenceDisabledByQuery()) return;
  try {
    const sorted = Array.from(opened)
      .filter((d) => Number.isInteger(d) && d >= 1 && d <= 25)
      .sort((a, b) => a - b);
    window.localStorage.setItem(ADVENT_STORAGE_KEY, JSON.stringify({ opened: sorted }));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function isChristmasEveFlyoverActive(state: AdventRuntimeState): boolean {
  return (state.today === 24 && state.hour >= 18) || (state.today === 25 && state.hour < 6);
}

export const ADVENT_DAYS: AdventDaySpec[] = [
  {
    day: 1,
    title: 'Candles in Dormer Sills',
    caption: 'Six beeswax tapers warm both arched attic mullions.',
    hostMoment: null,
    focus: { pos: [0.0, 1.05, 5.2], lookAt: [0.0, 0.92, 0.45] },
  },
  {
    day: 2,
    title: 'Postbox Robin Family',
    caption: 'A pair of winter robins perches beside the crimson pillar crest.',
    hostMoment: null,
    focus: { pos: [-3.25, -0.58, 4.1], lookAt: [-3.48, -1.02, 1.62] },
  },
  {
    day: 3,
    title: 'Gilt Pine Toppers',
    caption: 'Die-cut gold stars crown both courtyard conifers.',
    hostMoment: null,
    focus: { pos: [-1.45, 0.15, 5.2], lookAt: [-2.86, -0.25, 0.88] },
  },
  {
    day: 4,
    title: 'The Lane Lamplighter',
    caption: 'A tweed-coated badger pauses beneath the west lamp with his taper pole.',
    hostMoment: 0,
    focus: { pos: [-3.85, -1.22, 3.05], lookAt: [-4.62, -1.68, 1.05] },
  },
  {
    day: 5,
    title: 'Bakery Gingerbread Row',
    caption: 'Spiced iced figures line the warm front bow window at Bramble & Crumb.',
    hostMoment: 1,
    focus: { pos: [-5.75, -1.18, 3.2], lookAt: [-5.88, -1.52, -0.15] },
  },
  {
    day: 6,
    title: 'St Nicholas Clogs',
    caption: 'Painted wooden sabots filled with navel oranges rest at Finch & Son.',
    hostMoment: 8,
    focus: { pos: [6.05, -1.52, 3.35], lookAt: [6.18, -2.02, 0.05] },
  },
  {
    day: 7,
    title: 'Alder Door Holly Wreath',
    caption: 'Fresh winter berries and crimson silk adorn the bookbinder door.',
    hostMoment: 2,
    focus: { pos: [-7.4, -1.25, 3.65], lookAt: [-7.72, -1.58, 0.55] },
  },
  {
    day: 8,
    title: 'Pond Rim Lanterns',
    caption: 'Eight warm paper lanterns ring the frozen village ice pond.',
    hostMoment: 10,
    focus: { pos: [3.25, -0.62, 7.75], lookAt: [3.25, -2.1, 3.82] },
  },
  {
    day: 9,
    title: 'Marching Toy Soldier',
    caption: 'A painted grenadier paces across the golden toymaker window ledge.',
    hostMoment: 8,
    focus: { pos: [5.15, -1.25, 3.15], lookAt: [5.12, -1.62, -0.15] },
  },
  {
    day: 10,
    title: 'Chapel Window Candles',
    caption: 'Twin tapers kindle inside St Jude’s leaded lancet arches.',
    hostMoment: 9,
    focus: { pos: [7.65, -0.95, 4.35], lookAt: [8.22, -1.28, 0.52] },
  },
  {
    day: 11,
    title: 'Field-Mouse Carollers',
    caption: 'Three bundled mice gather on the green with a song sheet and hand lantern.',
    hostMoment: null,
    focus: { pos: [-2.6, -1.25, 7.35], lookAt: [-2.7, -1.82, 4.45] },
  },
  {
    day: 12,
    title: 'Hot Chestnut Brazier',
    caption: 'Glowing coals roast winter chestnuts beside the Wreaths & Cider stall.',
    hostMoment: 7,
    focus: { pos: [-3.95, -1.35, 6.75], lookAt: [-4.02, -1.98, 3.72] },
  },
  {
    day: 13,
    title: 'St Lucia Bun Tray',
    caption: 'Golden saffron buns and a candle crown await at the bakery step.',
    hostMoment: 1,
    focus: { pos: [-4.65, -1.48, 3.18], lookAt: [-4.85, -2.02, 0.05] },
  },
  {
    day: 14,
    title: 'The Holly Mail Car',
    caption: 'A pine-green mail coach joins the brass express loop.',
    hostMoment: 6,
    focus: { pos: [0.0, -0.35, 11.8], lookAt: [0.0, -2.02, 5.42] },
  },
  {
    day: 15,
    title: 'The Snowman’s Snow-Dog',
    caption: 'A sculpted terrier with a red collar keeps watch beside the snowman.',
    hostMoment: null,
    focus: { pos: [4.68, -1.38, 4.45], lookAt: [4.8, -2.02, 1.52] },
  },
  {
    day: 16,
    title: 'Gift-Wrapped Folios',
    caption: 'Twine-tied cloth books stack neatly in Alder & Co.’s display bow.',
    hostMoment: 2,
    focus: { pos: [-8.35, -1.28, 3.55], lookAt: [-8.65, -1.65, 0.65] },
  },
  {
    day: 17,
    title: 'Sledging Hill Bonfire',
    caption: 'A crackle of ember light warms the far ridge above the toboggan run.',
    hostMoment: 3,
    focus: { pos: [-3.95, 2.35, -1.15], lookAt: [-4.65, -1.85, -6.05] },
  },
  {
    day: 18,
    title: 'Woodland Fox Kits',
    caption: 'Two russet kits trot up beside the lantern fox at the birch edge.',
    hostMoment: 4,
    focus: { pos: [-6.15, -1.15, 5.1], lookAt: [-6.65, -1.85, 1.75] },
  },
  {
    day: 19,
    title: 'Hillside Trail Lanterns',
    caption: 'Seven warm dots guide walkers down the winding Cotswold ridge path.',
    hostMoment: 3,
    focus: { pos: [4.4, 2.15, -1.3], lookAt: [3.6, -0.55, -5.98] },
  },
  {
    day: 20,
    title: 'Bell-Cote Gold Star',
    caption: 'A bright folded star crowns the stonework of St Jude’s bell-cote.',
    hostMoment: 9,
    focus: { pos: [7.2, 1.35, 4.9], lookAt: [8.22, 1.55, 0.52] },
  },
  {
    day: 21,
    title: 'Chimney Holly Sprig',
    caption: 'A berry wreath brightens the workshop’s snow-rimmed west flue.',
    hostMoment: null,
    focus: { pos: [-2.35, 1.82, 4.25], lookAt: [-2.38, 1.74, -0.25] },
  },
  {
    day: 22,
    title: 'The Royal Mail Postman',
    caption: 'A crimson-coated mole arrives with a satchel of sealed holiday cards.',
    hostMoment: null,
    focus: { pos: [-4.05, -1.15, 4.95], lookAt: [-4.25, -1.78, 1.98] },
  },
  {
    day: 23,
    title: 'Doorstep Gift Parcels',
    caption: 'Brown-paper packages wrapped in twine rest on every threshold.',
    hostMoment: null,
    focus: { pos: [0.0, -1.22, 4.2], lookAt: [0.0, -2.05, 0.85] },
  },
  {
    day: 24,
    title: 'Christmas Eve Stockings',
    caption: 'Five woollen stockings hang beside the holly arch as evening draws near.',
    hostMoment: null,
    focus: { pos: [0.0, 0.05, 5.1], lookAt: [0.0, -0.18, 0.62] },
  },
  {
    day: 25,
    title: 'Christmas Morning Gifts',
    caption: 'Wrapped presents gather under the workshop fir and both courtyard pines.',
    hostMoment: null,
    focus: { pos: [-0.45, -1.15, 2.35], lookAt: [-0.32, -2.02, -0.88] },
  },
];
