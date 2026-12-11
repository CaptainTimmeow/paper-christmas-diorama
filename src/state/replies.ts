import { getRecipientInitial } from './cardCustomization';
import { isPersistenceDisabledByQuery } from './advent';

export interface ReplyWindowRecord {
  key: string;
  name: string;
  initial: string;
  sealColor: string;
  motif: string;
  receivedAt: string;
}

export const REPLIES_STORAGE_KEY = 'winterlight.replies.v1';
export const MAX_STORED_REPLIES = 60;
export const MAX_WINDOW_SLOTS = 12;

export function hashReplyKey(
  from: string,
  to: string,
  msg: string,
  seal: string,
  motif: string,
): string {
  const raw = `${from.trim()}|${to.trim()}|${msg.trim()}|${seal.toLowerCase()}|${motif}`;
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function loadStoredReplies(): ReplyWindowRecord[] {
  if (isPersistenceDisabledByQuery()) {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(REPLIES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const out: ReplyWindowRecord[] = [];
    for (const item of parsed) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as ReplyWindowRecord).key === 'string' &&
        typeof (item as ReplyWindowRecord).name === 'string' &&
        typeof (item as ReplyWindowRecord).initial === 'string'
      ) {
        out.push({
          key: (item as ReplyWindowRecord).key,
          name: (item as ReplyWindowRecord).name,
          initial: (item as ReplyWindowRecord).initial,
          sealColor:
            typeof (item as ReplyWindowRecord).sealColor === 'string'
              ? (item as ReplyWindowRecord).sealColor
              : '#a42d26',
          motif:
            typeof (item as ReplyWindowRecord).motif === 'string'
              ? (item as ReplyWindowRecord).motif
              : 'holly',
          receivedAt:
            typeof (item as ReplyWindowRecord).receivedAt === 'string'
              ? (item as ReplyWindowRecord).receivedAt
              : '',
        });
      }
    }
    return out.slice(-MAX_STORED_REPLIES);
  } catch {
    return [];
  }
}

export function saveStoredReplies(records: ReplyWindowRecord[]): void {
  if (isPersistenceDisabledByQuery()) return;
  try {
    window.localStorage.setItem(
      REPLIES_STORAGE_KEY,
      JSON.stringify(records.slice(-MAX_STORED_REPLIES)),
    );
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function formatReplyDate(date = new Date()): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${date.getDate()} ${months[date.getMonth()]}`;
}

export function appendReplyRecord(
  current: ReplyWindowRecord[],
  input: { from: string; to: string; msg: string; sealColor: string; motif: string },
): { records: ReplyWindowRecord[]; added: boolean; litSlotIndex: number } {
  const cleanName = input.from.trim() || 'Friend';
  const key = hashReplyKey(cleanName, input.to, input.msg, input.sealColor, input.motif);
  const existingIdx = current.findIndex((r) => r.key === key);
  if (existingIdx >= 0) {
    const visible = current.slice(-MAX_WINDOW_SLOTS);
    const slotIdx = Math.max(0, visible.findIndex((r) => r.key === key));
    return { records: current, added: false, litSlotIndex: slotIdx };
  }

  const nextRecord: ReplyWindowRecord = {
    key,
    name: cleanName,
    initial: getRecipientInitial(cleanName) || 'F',
    sealColor: input.sealColor,
    motif: input.motif,
    receivedAt: formatReplyDate(),
  };

  const next = [...current, nextRecord].slice(-MAX_STORED_REPLIES);
  saveStoredReplies(next);
  const visible = next.slice(-MAX_WINDOW_SLOTS);
  return {
    records: next,
    added: true,
    litSlotIndex: Math.max(0, visible.length - 1),
  };
}

export function buildSeededQaReplies(count: number): ReplyWindowRecord[] {
  const sampleNames = [
    'Clara',
    'Arthur',
    'Beatrix',
    'Oliver',
    'Eleanor',
    'Theo',
    'Harriet',
    'Milo',
    'Poppy',
    'felix',
    'Iris',
    'Rowan',
    'Nora',
    'Jude',
  ];
  const sampleSeals = ['#a42d26', '#28593a', '#c6933b', '#5c2d52'];
  const out: ReplyWindowRecord[] = [];
  for (let i = 0; i < count; i++) {
    const name = sampleNames[i % sampleNames.length];
    const clean = name[0].toUpperCase() + name.slice(1);
    out.push({
      key: `qa_reply_${i}`,
      name: clean,
      initial: getRecipientInitial(clean),
      sealColor: sampleSeals[i % sampleSeals.length],
      motif: 'holly',
      receivedAt: `${(i % 24) + 1} Dec`,
    });
  }
  return out;
}
