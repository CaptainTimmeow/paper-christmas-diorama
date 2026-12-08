import { MOMENTS } from '../camera/commercialDirector';
import {
  SEAL_COLOR_PRESETS,
  type CardConfig,
  type CardMotif,
} from '../state/cardCustomization';
import { parseCreditsMarkdown } from './colophonParser';
import creditsMarkdown from '../../CREDITS.md?raw';

export interface EditorialUICallbacks {
  onSelectMoment: (index: number) => void;
  onReturnWide: () => void;
  onSkipToFinale: () => void;
  onReplayFilm: () => void;
  onToggleSound: () => boolean;
  onConfigChange: (next: CardConfig) => void;
  onPrintFromProof: (next: CardConfig) => void;
  onShareLink: (config: CardConfig) => void;
  onSavePng: (config: CardConfig) => void;
}

export interface EditorialUIHandles {
  discoverMoment: (index: number) => boolean;
  getDiscoveredCount: () => number;
  getDiscoveredFlags: () => boolean[];
  setActiveMoment: (index: number | null) => void;
  showCaption: (text: string, autoFadeMs?: number) => void;
  setPaperTag: (visible: boolean, text?: string, x?: number, y?: number) => void;
  setProofOpen: (open: boolean) => void;
  setCardCtaVisible: (visible: boolean) => void;
  setSoundActive: (unmuted: boolean) => void;
  toggleIndex: (force?: boolean) => void;
  toggleColophon: (force?: boolean) => void;
  closeAnyPanel: () => boolean;
  isAnyPanelOpen: () => boolean;
  isProofOpen: () => boolean;
  getConfig: () => CardConfig;
  setCollectorUnlocked: () => void;
}

export function initEditorialUI(
  initialConfig: CardConfig,
  callbacks: EditorialUICallbacks,
): EditorialUIHandles {
  const config: CardConfig = { ...initialConfig };
  const discoveredFlags = new Array<boolean>(MOMENTS.length).fill(false);
  let activeMomentIdx: number | null = null;

  const wordmarkBtn = document.getElementById('wordmark-btn') as HTMLButtonElement;
  const soundBtn = document.getElementById('sound-btn') as HTMLButtonElement;
  const indexBtn = document.getElementById('index-btn') as HTMLButtonElement;
  const colophonBtn = document.getElementById('colophon-btn') as HTMLButtonElement;
  const inlineColophonBtn = document.getElementById('inline-colophon-btn') as HTMLButtonElement;

  const captionEl = document.getElementById('scene-caption')!;
  const paperTagEl = document.getElementById('paper-tag')!;
  const paperTagTextEl = document.getElementById('paper-tag-text')!;

  const proofOverlay = document.getElementById('bunny-proof-overlay')!;
  const proofTo = document.getElementById('proof-to') as HTMLInputElement;
  const proofMsg = document.getElementById('proof-msg') as HTMLInputElement;
  const proofChoiceBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.proof-choice'),
  );
  const proofSealsEl = document.getElementById('proof-seals')!;
  const proofCancelBtn = document.getElementById('proof-cancel') as HTMLButtonElement;
  const proofSendBtn = document.getElementById('proof-send') as HTMLButtonElement;

  const cardCtaStrip = document.getElementById('card-cta-strip')!;
  const ctaSaveBtn = document.getElementById('cta-save-png') as HTMLButtonElement;
  const ctaShareBtn = document.getElementById('cta-share-link') as HTMLButtonElement;
  const ctaInscribeBtn = document.getElementById('cta-inscribe') as HTMLButtonElement;

  const indexPanel = document.getElementById('index-panel')!;
  const indexCloseBtn = document.getElementById('index-close') as HTMLButtonElement;
  const indexProgressEl = document.getElementById('index-progress')!;
  const indexListEl = document.getElementById('index-list')!;
  const indexFinaleBtn = document.getElementById('index-finale') as HTMLButtonElement;
  const indexReplayBtn = document.getElementById('index-replay') as HTMLButtonElement;

  const colophonPanel = document.getElementById('colophon-panel')!;
  const colophonCloseBtn = document.getElementById('colophon-close') as HTMLButtonElement;
  const colophonBodyEl = document.getElementById('colophon-body')!;

  // Hydrate Proof Inputs
  proofTo.value = config.recipient;
  proofMsg.value = config.message;

  const syncProofMotifs = () => {
    for (const btn of proofChoiceBtns) {
      btn.classList.toggle('is-active', btn.dataset.motif === config.motif);
    }
  };
  syncProofMotifs();

  for (const btn of proofChoiceBtns) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.motif as CardMotif | undefined;
      if (m) {
        config.motif = m;
        syncProofMotifs();
        callbacks.onConfigChange({ ...config });
      }
    });
  }

  const sealBtns: HTMLButtonElement[] = [];
  for (const seal of SEAL_COLOR_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'proof-choice';
    btn.textContent = seal.label.split(' ')[1] || seal.label;
    btn.title = seal.label;
    if (seal.hex.toLowerCase() === config.sealColor.toLowerCase()) {
      btn.classList.add('is-active');
    }
    btn.addEventListener('click', () => {
      config.sealColor = seal.hex;
      for (const b of sealBtns) b.classList.remove('is-active');
      btn.classList.add('is-active');
      callbacks.onConfigChange({ ...config });
    });
    proofSealsEl.appendChild(btn);
    sealBtns.push(btn);
  }

  const syncProofInputs = () => {
    config.recipient = proofTo.value.slice(0, 36);
    config.message = proofMsg.value.slice(0, 110);
    callbacks.onConfigChange({ ...config });
  };
  proofTo.addEventListener('input', syncProofInputs);
  proofMsg.addEventListener('input', syncProofInputs);

  proofCancelBtn.addEventListener('click', () => {
    proofOverlay.classList.remove('is-open');
    callbacks.onReturnWide();
  });

  proofSendBtn.addEventListener('click', () => {
    syncProofInputs();
    proofOverlay.classList.remove('is-open');
    callbacks.onPrintFromProof({ ...config });
  });

  // Render Index Playbill Rows (I–XII)
  const indexRowBtns: HTMLButtonElement[] = [];
  const renderIndexRows = () => {
    const count = discoveredFlags.filter(Boolean).length;
    indexProgressEl.textContent = `I – XII · ${count} of 12 lights lit`;

    if (indexRowBtns.length === 0) {
      for (const m of MOMENTS) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'index-row-btn';
        btn.innerHTML = `<span class="index-roman">${m.roman}</span><span><span class="index-title">${m.title}</span><span class="index-caption">${m.caption}</span></span>`;
        btn.addEventListener('click', () => {
          callbacks.onSelectMoment(m.index);
          if (window.innerWidth < 820) {
            toggleIndex(false);
          }
        });
        li.appendChild(btn);
        indexListEl.appendChild(li);
        indexRowBtns.push(btn);
      }
    }

    indexRowBtns.forEach((btn, i) => {
      btn.classList.toggle('is-found', discoveredFlags[i]);
      btn.classList.toggle('is-active', activeMomentIdx === i);
    });
  };
  renderIndexRows();

  // Populate Colophon dynamically from CREDITS.md
  const sections = parseCreditsMarkdown(creditsMarkdown);
  for (const sec of sections) {
    const h = document.createElement('h3');
    h.className = 'colophon-section-title';
    h.textContent = sec.heading;
    colophonBodyEl.appendChild(h);

    for (const entry of sec.entries) {
      const p = document.createElement('p');
      p.className = 'colophon-entry';

      const strong = document.createElement('strong');
      strong.textContent = entry.name;
      p.appendChild(strong);

      if (entry.role) {
        p.appendChild(document.createTextNode(` — ${entry.role}`));
      }

      if (entry.license || entry.url || entry.note) {
        const meta = document.createElement('span');
        meta.className = 'colophon-meta';
        const bits: string[] = [];
        if (entry.license) bits.push(entry.license);
        if (entry.note) bits.push(entry.note);
        meta.textContent = bits.join(' · ');
        if (entry.url) {
          if (bits.length > 0) meta.appendChild(document.createTextNode(' · '));
          const a = document.createElement('a');
          a.href = entry.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = entry.url;
          meta.appendChild(a);
        }
        p.appendChild(meta);
      }

      colophonBodyEl.appendChild(p);
    }
  }

  let captionTimer: number | null = null;
  const showCaption = (text: string, autoFadeMs = 3800) => {
    captionEl.textContent = text;
    captionEl.classList.add('is-visible');
    if (captionTimer !== null) window.clearTimeout(captionTimer);
    if (autoFadeMs > 0) {
      captionTimer = window.setTimeout(() => {
        captionEl.classList.remove('is-visible');
      }, autoFadeMs);
    }
  };

  const toggleIndex = (force?: boolean) => {
    const next = force !== undefined ? force : !indexPanel.classList.contains('is-open');
    indexPanel.classList.toggle('is-open', next);
    indexBtn.setAttribute('aria-expanded', String(next));
    if (next) {
      toggleColophon(false);
      cardCtaStrip.classList.remove('is-visible');
    }
  };

  const toggleColophon = (force?: boolean) => {
    const next = force !== undefined ? force : !colophonPanel.classList.contains('is-open');
    colophonPanel.classList.toggle('is-open', next);
    colophonBtn.setAttribute('aria-expanded', String(next));
    if (next) {
      toggleIndex(false);
      cardCtaStrip.classList.remove('is-visible');
    }
  };

  wordmarkBtn.addEventListener('click', () => {
    toggleIndex(false);
    toggleColophon(false);
    callbacks.onReturnWide();
  });

  soundBtn.addEventListener('click', () => {
    const unmuted = callbacks.onToggleSound();
    soundBtn.classList.toggle('is-unmuted', unmuted);
    soundBtn.setAttribute('aria-pressed', String(unmuted));
  });

  indexBtn.addEventListener('click', () => toggleIndex());
  indexCloseBtn.addEventListener('click', () => toggleIndex(false));
  colophonBtn.addEventListener('click', () => toggleColophon());
  colophonCloseBtn.addEventListener('click', () => toggleColophon(false));
  inlineColophonBtn.addEventListener('click', () => toggleColophon(true));

  indexFinaleBtn.addEventListener('click', () => {
    toggleIndex(false);
    callbacks.onSkipToFinale();
  });

  indexReplayBtn.addEventListener('click', () => {
    toggleIndex(false);
    callbacks.onReplayFilm();
  });

  ctaSaveBtn.addEventListener('click', () => callbacks.onSavePng({ ...config }));
  ctaShareBtn.addEventListener('click', () => callbacks.onShareLink({ ...config }));
  ctaInscribeBtn.addEventListener('click', () => callbacks.onSelectMoment(4));

  return {
    discoverMoment(index: number): boolean {
      if (index < 0 || index >= MOMENTS.length) return false;
      const wasNew = !discoveredFlags[index];
      discoveredFlags[index] = true;
      renderIndexRows();
      const count = discoveredFlags.filter(Boolean).length;
      if (wasNew && count === MOMENTS.length) {
        showCaption('All twelve lights lit — the Master Printer Seal is struck.', 5200);
        return true;
      }
      return false;
    },
    getDiscoveredCount() {
      return discoveredFlags.filter(Boolean).length;
    },
    getDiscoveredFlags() {
      return [...discoveredFlags];
    },
    setActiveMoment(index: number | null) {
      activeMomentIdx = index;
      renderIndexRows();
    },
    showCaption,
    setPaperTag(visible: boolean, text = '', x = 0, y = 0) {
      if (!visible) {
        paperTagEl.classList.remove('is-visible');
        return;
      }
      paperTagTextEl.textContent = text;
      paperTagEl.style.left = `${Math.min(window.innerWidth - 230, Math.max(12, x + 8))}px`;
      paperTagEl.style.top = `${Math.max(12, y - 18)}px`;
      paperTagEl.classList.add('is-visible');
    },
    setProofOpen(open: boolean) {
      proofOverlay.classList.toggle('is-open', open);
      if (open) {
        captionEl.classList.remove('is-visible');
      }
    },
    setCardCtaVisible(visible: boolean) {
      cardCtaStrip.classList.toggle('is-visible', visible);
    },
    setSoundActive(unmuted: boolean) {
      soundBtn.classList.toggle('is-unmuted', unmuted);
      soundBtn.setAttribute('aria-pressed', String(unmuted));
    },
    toggleIndex,
    toggleColophon,
    closeAnyPanel() {
      let closed = false;
      if (indexPanel.classList.contains('is-open')) {
        toggleIndex(false);
        closed = true;
      }
      if (colophonPanel.classList.contains('is-open')) {
        toggleColophon(false);
        closed = true;
      }
      if (proofOverlay.classList.contains('is-open')) {
        proofOverlay.classList.remove('is-open');
        closed = true;
      }
      return closed;
    },
    isAnyPanelOpen() {
      return (
        indexPanel.classList.contains('is-open') ||
        colophonPanel.classList.contains('is-open')
      );
    },
    isProofOpen() {
      return proofOverlay.classList.contains('is-open');
    },
    getConfig() {
      return { ...config };
    },
    setCollectorUnlocked() {
      if (!config.collectorSealUnlocked) {
        config.collectorSealUnlocked = true;
        callbacks.onConfigChange({ ...config });
      }
    },
  };
}
