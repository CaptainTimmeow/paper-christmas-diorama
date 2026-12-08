export type CardMotif = 'holly' | 'robin' | 'star' | 'sleigh';

export interface CardConfig {
  recipient: string;
  message: string;
  sender: string;
  motif: CardMotif;
  sealColor: string;
  collectorSealUnlocked: boolean;
}

export const DEFAULT_CARD_CONFIG: CardConfig = {
  recipient: '',
  message: "Season's Greetings from London",
  sender: 'Winterlight Printing Workshop',
  motif: 'holly',
  sealColor: '#a42d26',
  collectorSealUnlocked: false,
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
 * Parses URL query parameters (?to=&msg=&from=&motif=&seal=) into CardConfig
 * so shared links immediately customize the 3D letterpress greeting card.
 */
export function loadCardConfigFromUrl(): CardConfig {
  const params = new URLSearchParams(window.location.search);
  const motifParam = params.get('motif') as CardMotif | null;
  const sealParam = params.get('seal');
  const validHex = sealParam && /^#[0-9a-fA-F]{6}$/.test(sealParam)
    ? sealParam
    : DEFAULT_CARD_CONFIG.sealColor;

  return {
    recipient: clampText(params.get('to'), 36, DEFAULT_CARD_CONFIG.recipient),
    message: clampText(params.get('msg'), 110, DEFAULT_CARD_CONFIG.message),
    sender: clampText(params.get('from'), 40, DEFAULT_CARD_CONFIG.sender),
    motif: motifParam && VALID_MOTIFS.has(motifParam) ? motifParam : DEFAULT_CARD_CONFIG.motif,
    sealColor: validHex,
    collectorSealUnlocked: false,
  };
}

/**
 * Encodes non-default card customization fields into a shareable URL.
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
    params.set('seal', config.sealColor);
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

  const link = document.createElement('a');
  link.download = 'winterlight-christmas-card.png';
  link.href = canvas.toDataURL('image/png');
  document.body.appendChild(link);
  link.click();
  link.remove();
}
