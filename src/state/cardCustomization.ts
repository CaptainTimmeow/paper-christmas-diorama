export type CardMotif = 'holly' | 'robin' | 'star' | 'sleigh';

export const ALL_MOMENTS_MASK = 0xfff; // 12 bits (Moments I..XII)

export interface CardConfig {
  recipient: string;
  message: string;
  sender: string;
  motif: CardMotif;
  sealColor: string;
  collectorSealUnlocked: boolean;
  unlockedMask: number;
  isSharedArrival: boolean;
  isReply: boolean;
  editionMark?: 'christmasDay';
}

export const DEFAULT_CARD_CONFIG: CardConfig = {
  recipient: '',
  message: "Season's Greetings from London",
  sender: 'Winterlight Printing Workshop',
  motif: 'holly',
  sealColor: '#a42d26',
  collectorSealUnlocked: false,
  unlockedMask: 0,
  isSharedArrival: false,
  isReply: false,
};

export const SEAL_COLOR_PRESETS: Array<{ label: string; hex: string }> = [
  { label: 'Crimson Berry', hex: '#a42d26' },
  { label: 'Forest Pine', hex: '#28593a' },
  { label: 'Antique Gold', hex: '#c6933b' },
  { label: 'Sugar Plum', hex: '#5c2d52' },
];

export const MESSAGE_PRESETS: string[] = [
  "Season's Greetings from London",
  'May your hearth glow warm and your winter nights shine bright!',
  'Hot cocoa, soft snow, and handmade holiday wishes for you.',
  'Sending cozy Christmas cheer straight off the letterpress!',
];

const VALID_MOTIFS = new Set<CardMotif>(['holly', 'robin', 'star', 'sleigh']);

function clampText(val: string | null, maxLen: number, fallback: string): string {
  if (!val) return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  return trimmed.slice(0, maxLen);
}

/**
 * Extracts the single display monogram initial for the recipient's personalised
 * snow-dusted shopfront ornament and matching postcard motif.
 */
export function getRecipientInitial(recipient: string): string {
  const cleaned = recipient.trim();
  if (!cleaned) return '';
  for (const ch of cleaned) {
    if (/\p{L}|\p{N}/u.test(ch)) {
      return ch.toUpperCase();
    }
  }
  return cleaned[0].toUpperCase();
}

/**
 * Parses URL query parameters (?to=&msg=&from=&motif=&seal=&m=) into CardConfig
 * so shared links immediately personalise the shopfront ornament, world state, and card.
 */
export function loadCardConfigFromUrl(): CardConfig {
  const params = new URLSearchParams(window.location.search);
  const motifParam = params.get('motif') as CardMotif | null;
  const sealParam = params.get('seal');
  const normalizedSeal =
    sealParam && /^#?[0-9a-fA-F]{6}$/.test(sealParam)
      ? sealParam.startsWith('#')
        ? sealParam
        : `#${sealParam}`
      : DEFAULT_CARD_CONFIG.sealColor;

  const maskParam = params.get('m');
  let unlockedMask = 0;
  if (maskParam && /^[0-9a-fA-F]{1,3}$/.test(maskParam)) {
    unlockedMask = parseInt(maskParam, 16) & ALL_MOMENTS_MASK;
  } else if (params.has('to') || params.has('msg')) {
    // Shared links sent to a recipient default to a warm unfolded village if m was omitted
    unlockedMask = ALL_MOMENTS_MASK;
  }

  const isReply = params.get('reply') === '1';

  const isSharedArrival =
    params.has('to') ||
    params.has('msg') ||
    params.has('from') ||
    params.has('m') ||
    isReply;

  return {
    recipient: clampText(params.get('to'), 36, DEFAULT_CARD_CONFIG.recipient),
    message: clampText(params.get('msg'), 110, DEFAULT_CARD_CONFIG.message),
    sender: clampText(params.get('from'), 40, DEFAULT_CARD_CONFIG.sender),
    motif: motifParam && VALID_MOTIFS.has(motifParam) ? motifParam : DEFAULT_CARD_CONFIG.motif,
    sealColor: normalizedSeal,
    collectorSealUnlocked: unlockedMask === ALL_MOMENTS_MASK,
    unlockedMask,
    isSharedArrival,
    isReply,
  };
}

/**
 * Encodes card customization and unfolded world state into a clean shareable URL (no backend).
 */
export function buildShareableCardUrl(config: CardConfig): string {
  const params = new URLSearchParams();
  if (config.recipient.trim()) {
    params.set('to', config.recipient.trim().slice(0, 36));
  }
  if (config.message.trim() && config.message.trim() !== DEFAULT_CARD_CONFIG.message) {
    params.set('msg', config.message.trim().slice(0, 110));
  }
  if (config.sender.trim() && config.sender.trim() !== DEFAULT_CARD_CONFIG.sender) {
    params.set('from', config.sender.trim().slice(0, 40));
  }
  if (config.motif !== DEFAULT_CARD_CONFIG.motif) {
    params.set('motif', config.motif);
  }
  if (config.sealColor.toLowerCase() !== DEFAULT_CARD_CONFIG.sealColor) {
    params.set('seal', config.sealColor.replace(/^#/, ''));
  }
  if (config.isReply) {
    params.set('reply', '1');
  }
  if (config.unlockedMask > 0) {
    params.set('m', (config.unlockedMask & ALL_MOMENTS_MASK).toString(16));
  }

  const query = params.toString();
  const base = `${window.location.origin}${window.location.pathname}`;
  return query ? `${base}?${query}` : base;
}

/**
 * Renders a crisp high-res 1200x780 postcard canvas and triggers PNG download.
 */
export function exportCardAsPng(
  paintFn: (canvas: HTMLCanvasElement, config: CardConfig) => void,
  config: CardConfig,
): void {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 780;
  paintFn(canvas, config);

  const slug = config.recipient.trim()
    ? `winterlight-card-for-${config.recipient
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'friend'}.png`
    : 'winterlight-christmas-card.png';

  const link = document.createElement('a');
  link.download = slug;
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
