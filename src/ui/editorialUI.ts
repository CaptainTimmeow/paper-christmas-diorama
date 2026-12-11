import { MOMENTS } from '../camera/commercialDirector';
import {
  ALL_MOMENTS_MASK,
  DEFAULT_CARD_CONFIG,
  SEAL_COLOR_PRESETS,
  type CardConfig,
  type CardMotif,
} from '../state/cardCustomization';
import { CURIOSITIES, type CuriosityId } from '../state/curiosities';
import { ADVENT_DAYS } from '../state/advent';
import { MAX_WINDOW_SLOTS, type ReplyWindowRecord } from '../state/replies';
import { parseCreditsMarkdown } from './colophonParser';
import creditsMarkdown from '../../CREDITS.md?raw';

export interface EditorialUICallbacks {
  onSelectMoment: (index: number) => void;
  onSelectCuriosity: (id: CuriosityId) => void;
  onOpenAdventCalendar: () => void;
  onSelectAdventDay: (day: number) => void;
  onOpenSendCard: () => void;
  onWriteBack: () => void;
  onReturnWide: () => void;
  onSkipOpening: () => void;
  onSkipToFinale: () => void;
  onReplayOpening: () => void;
  onToggleSound: () => boolean;
  onConfigChange: (next: CardConfig) => void;
  onPrintFromProof: (next: CardConfig) => void;
  onShareLink: (config: CardConfig) => void;
  onSavePng: (config: CardConfig) => void;
}

export interface EditorialUIHandles {
  discoverMoment: (index: number) => { wasNew: boolean; completedAll: boolean };
  discoverCuriosity: (id: CuriosityId) => { wasNew: boolean; foundCount: number };
  isCuriosityFound: (id: CuriosityId) => boolean;
  getFoundCuriosityCount: () => number;
  getDiscoveredCount: () => number;
  getDiscoveredFlags: () => boolean[];
  getUnlockedMask: () => number;
  setActiveMoment: (index: number | null) => void;
  showCaption: (text: string, autoFadeMs?: number) => void;
  setPaperModeChrome: (onPaper: boolean) => void;
  setSkipOpeningVisible: (visible: boolean) => void;
  setAdventChromeVisible: (visible: boolean) => void;
  renderAdventIndex: (openedDays: Set<number>, inSeason: boolean) => void;
  renderRepliesIndex: (records: ReplyWindowRecord[]) => void;
  prepareWriteBackForm: () => void;
  clearReplyFlag: () => void;
  setRuntimeEditionMark: (mark?: 'christmasDay') => void;
  updatePostboxTagScreenPos: (visible: boolean, x?: number, y?: number) => void;
  setPaperTag: (visible: boolean, text?: string, x?: number, y?: number) => void;
  setProofOpen: (open: boolean) => void;
  setCardCtaVisible: (visible: boolean) => void;
  setSoundActive: (unmuted: boolean) => void;
  toggleIndex: (force?: boolean) => void;
  toggleColophon: (force?: boolean) => void;
  closeAnyPanel: () => boolean;
  isAnyPanelOpen: () => boolean;
  isProofOpen: () => boolean;
  isCardCtaVisible: () => boolean;
  getConfig: () => CardConfig;
  setCollectorUnlocked: () => void;
}

export function initEditorialUI(
  initialConfig: CardConfig,
  callbacks: EditorialUICallbacks,
): EditorialUIHandles {
  const config: CardConfig = { ...initialConfig };
  const discoveredFlags = MOMENTS.map((_, i) => ((config.unlockedMask >> i) & 1) === 1);
  const foundCuriosities = new Set<CuriosityId>();
  const foundCuriosityOrder: CuriosityId[] = [];
  let activeMomentIdx: number | null = null;

  const wordmarkBtn = document.getElementById('wordmark-btn') as HTMLButtonElement;
  const soundBtn = document.getElementById('sound-btn') as HTMLButtonElement;
  const adventBtn = document.getElementById('advent-btn') as HTMLButtonElement;
  const adventChromeRule = document.getElementById('advent-chrome-rule')!;
  const indexBtn = document.getElementById('index-btn') as HTMLButtonElement;
  const colophonBtn = document.getElementById('colophon-btn') as HTMLButtonElement;
  const skipOpeningBtn = document.getElementById('skip-opening-btn') as HTMLButtonElement;
  const inlineColophonBtn = document.getElementById('inline-colophon-btn') as HTMLButtonElement;

  const captionEl = document.getElementById('scene-caption')!;
  const postboxSendTagBtn = document.getElementById('postbox-send-tag') as HTMLButtonElement;
  const paperTagEl = document.getElementById('paper-tag')!;
  const paperTagTextEl = document.getElementById('paper-tag-text')!;

  const proofOverlay = document.getElementById('bunny-proof-overlay')!;
  const proofTo = document.getElementById('proof-to') as HTMLInputElement;
  const proofMsg = document.getElementById('proof-msg') as HTMLInputElement;
  const proofFrom = document.getElementById('proof-from') as HTMLInputElement;
  const proofChoiceBtns = Array.from(
    document.querySelectorAll<HTMLButtonElement>('.proof-choice'),
  );
  const proofSealsEl = document.getElementById('proof-seals')!;
  const proofCancelBtn = document.getElementById('proof-cancel') as HTMLButtonElement;
  const proofSendBtn = document.getElementById('proof-send') as HTMLButtonElement;

  const cardCtaStrip = document.getElementById('card-cta-strip')!;
  const ctaSaveBtn = document.getElementById('cta-save-png') as HTMLButtonElement;
  const ctaShareBtn = document.getElementById('cta-share-link') as HTMLButtonElement;
  const ctaWriteBackBtn = document.getElementById('cta-write-back') as HTMLButtonElement;
  const ctaWriteBackDot = document.getElementById('cta-write-back-dot')!;
  const ctaInscribeBtn = document.getElementById('cta-inscribe') as HTMLButtonElement;
  const ctaReturnVillageBtn = document.getElementById('cta-return-village') as HTMLButtonElement;

  const indexPanel = document.getElementById('index-panel')!;
  const indexCloseBtn = document.getElementById('index-close') as HTMLButtonElement;
  const indexProgressEl = document.getElementById('index-progress')!;
  const indexListEl = document.getElementById('index-list')!;
  const indexCuriositiesBlock = document.getElementById('index-curiosities-block')!;
  const indexCuriositiesKicker = document.getElementById('index-curiosities-kicker')!;
  const indexCuriositiesList = document.getElementById('index-curiosities-list')!;
  const indexAdventKicker = document.getElementById('index-advent-kicker')!;
  const indexAdventList = document.getElementById('index-advent-list')!;
  const indexRepliesBlock = document.getElementById('index-replies-block')!;
  const indexRepliesKicker = document.getElementById('index-replies-kicker')!;
  const indexRepliesList = document.getElementById('index-replies-list')!;
  const indexFinaleBtn = document.getElementById('index-finale') as HTMLButtonElement;
  const indexReplayBtn = document.getElementById('index-replay') as HTMLButtonElement;

  const colophonPanel = document.getElementById('colophon-panel')!;
  const colophonCloseBtn = document.getElementById('colophon-close') as HTMLButtonElement;
  const colophonBodyEl = document.getElementById('colophon-body')!;

  // Hydrate Proof Inputs
  proofTo.value = config.recipient;
  proofMsg.value = config.message;
  proofFrom.value =
    config.sender !== DEFAULT_CARD_CONFIG.sender ? config.sender : '';

  const computeMask = () => {
    let m = 0;
    for (let i = 0; i < discoveredFlags.length; i++) {
      if (discoveredFlags[i]) m |= 1 << i;
    }
    return m & ALL_MOMENTS_MASK;
  };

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
    config.message = proofMsg.value.slice(0, 110) || DEFAULT_CARD_CONFIG.message;
    config.sender =
      proofFrom.value.trim().slice(0, 40) || DEFAULT_CARD_CONFIG.sender;
    callbacks.onConfigChange({ ...config });
  };
  proofTo.addEventListener('input', syncProofInputs);
  proofMsg.addEventListener('input', syncProofInputs);
  proofFrom.addEventListener('input', syncProofInputs);

  proofCancelBtn.addEventListener('click', () => {
    proofOverlay.classList.remove('is-open');
    callbacks.onReturnWide();
  });

  proofSendBtn.addEventListener('click', () => {
    syncProofInputs();
    proofOverlay.classList.remove('is-open');
    callbacks.onPrintFromProof({ ...config });
  });

  postboxSendTagBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    callbacks.onOpenSendCard();
  });

  // Render Index Playbill Rows (Moments I–XII + Silent Curiosities block once >= 1 found!)
  const indexRowBtns: HTMLButtonElement[] = [];
  const renderIndexRows = () => {
    const count = discoveredFlags.filter(Boolean).length;
    indexProgressEl.textContent = `I – XII · ${count} of 12 unfolded`;

    if (indexRowBtns.length === 0) {
      for (const m of MOMENTS) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'index-row-btn';
        btn.innerHTML = `<span class="index-roman">${m.roman}</span><span><span class="index-title">${m.title}</span><span class="index-caption">${m.unfoldNote}</span></span>`;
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

  const renderCuriositiesIndex = () => {
    const n = foundCuriosityOrder.length;
    if (n === 0) {
      indexCuriositiesBlock.hidden = true;
      return;
    }
    // Strictly "Curiosities · n found" with NO total shown beforehand!
    indexCuriositiesBlock.hidden = false;
    indexCuriositiesKicker.textContent = `Curiosities · ${n} found`;
    indexCuriositiesList.innerHTML = '';

    foundCuriosityOrder.forEach((cid, idx) => {
      const spec = CURIOSITIES.find((c) => c.id === cid);
      if (!spec) return;
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'index-row-btn is-found';
      btn.innerHTML = `<span class="index-roman">${idx + 1}.</span><span><span class="index-title">${spec.title}</span><span class="index-caption">${spec.caption}</span></span>`;
      btn.addEventListener('click', () => {
        callbacks.onSelectCuriosity(cid);
        if (window.innerWidth < 820) {
          toggleIndex(false);
        }
      });
      li.appendChild(btn);
      indexCuriositiesList.appendChild(li);
    });
  };

  renderIndexRows();
  renderCuriositiesIndex();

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
        p.appendChild(document.createTextNode(` · ${entry.role}`));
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
  let lastCaptionText = '';
  const showCaption = (text: string, autoFadeMs = 4000) => {
    if (text === lastCaptionText && captionEl.classList.contains('is-visible') && autoFadeMs === 0) {
      return;
    }
    lastCaptionText = text;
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
    }
  };

  const toggleColophon = (force?: boolean) => {
    const next = force !== undefined ? force : !colophonPanel.classList.contains('is-open');
    colophonPanel.classList.toggle('is-open', next);
    colophonBtn.setAttribute('aria-expanded', String(next));
    if (next) {
      toggleIndex(false);
    }
  };

  wordmarkBtn.addEventListener('click', () => {
    toggleIndex(false);
    toggleColophon(false);
    callbacks.onReturnWide();
  });

  skipOpeningBtn.addEventListener('click', () => {
    callbacks.onSkipOpening();
  });

  soundBtn.addEventListener('click', () => {
    const unmuted = callbacks.onToggleSound();
    soundBtn.classList.toggle('is-unmuted', unmuted);
    soundBtn.setAttribute('aria-pressed', String(unmuted));
  });

  indexBtn.addEventListener('click', () => toggleIndex());
  adventBtn.addEventListener('click', () => {
    toggleIndex(false);
    toggleColophon(false);
    callbacks.onOpenAdventCalendar();
  });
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
    callbacks.onReplayOpening();
  });

  ctaSaveBtn.addEventListener('click', () => callbacks.onSavePng({ ...config }));
  ctaShareBtn.addEventListener('click', () => callbacks.onShareLink({ ...config }));
  ctaWriteBackBtn.addEventListener('click', () => {
    cardCtaStrip.classList.remove('is-visible');
    callbacks.onWriteBack();
  });
  ctaInscribeBtn.addEventListener('click', () => {
    cardCtaStrip.classList.remove('is-visible');
    callbacks.onOpenSendCard();
  });
  ctaReturnVillageBtn.addEventListener('click', () => {
    cardCtaStrip.classList.remove('is-visible');
    callbacks.onReturnWide();
  });

  return {
    discoverMoment(index: number) {
      if (index < 0 || index >= MOMENTS.length) {
        return { wasNew: false, completedAll: false };
      }
      const wasNew = !discoveredFlags[index];
      discoveredFlags[index] = true;
      config.unlockedMask = computeMask();
      if (config.unlockedMask === ALL_MOMENTS_MASK) {
        config.collectorSealUnlocked = true;
      }
      callbacks.onConfigChange({ ...config });
      renderIndexRows();
      const count = discoveredFlags.filter(Boolean).length;
      return {
        wasNew,
        completedAll: wasNew && count === MOMENTS.length,
      };
    },
    discoverCuriosity(id: CuriosityId) {
      const wasNew = !foundCuriosities.has(id);
      if (wasNew) {
        foundCuriosities.add(id);
        foundCuriosityOrder.push(id);
        renderCuriositiesIndex();
      }
      return {
        wasNew,
        foundCount: foundCuriosityOrder.length,
      };
    },
    isCuriosityFound(id: CuriosityId) {
      return foundCuriosities.has(id);
    },
    getFoundCuriosityCount() {
      return foundCuriosityOrder.length;
    },
    getDiscoveredCount() {
      return discoveredFlags.filter(Boolean).length;
    },
    getDiscoveredFlags() {
      return [...discoveredFlags];
    },
    getUnlockedMask() {
      return config.unlockedMask;
    },
    setActiveMoment(index: number | null) {
      activeMomentIdx = index;
      renderIndexRows();
    },
    showCaption,
    setPaperModeChrome(onPaper: boolean) {
      for (const el of [wordmarkBtn, adventBtn, indexBtn, colophonBtn, skipOpeningBtn]) {
        el.classList.toggle('is-on-paper', onPaper);
      }
      soundBtn.classList.toggle('is-on-paper', onPaper);
      captionEl.classList.toggle('is-on-paper', onPaper);
    },
    setSkipOpeningVisible(visible: boolean) {
      skipOpeningBtn.classList.toggle('is-hidden', !visible);
    },
    setAdventChromeVisible(visible: boolean) {
      adventBtn.hidden = !visible;
      adventChromeRule.hidden = !visible;
    },
    renderAdventIndex(openedDays: Set<number>, inSeason: boolean) {
      const sorted = Array.from(openedDays)
        .filter((d) => d >= 1 && d <= 25)
        .sort((a, b) => a - b);
      indexAdventKicker.textContent = inSeason
        ? `Advent · ${sorted.length} of 25 opened`
        : 'Advent · Opens 1 Dec';
      indexAdventList.innerHTML = '';

      for (const day of sorted) {
        const spec = ADVENT_DAYS.find((d) => d.day === day);
        if (!spec) continue;
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'index-row-btn is-date-row is-found';
        btn.innerHTML = `<span class="index-roman">${day} Dec</span><span><span class="index-title">${spec.title}</span><span class="index-caption">${spec.caption}</span></span>`;
        btn.addEventListener('click', () => {
          callbacks.onSelectAdventDay(day);
          if (window.innerWidth < 820) {
            toggleIndex(false);
          }
        });
        li.appendChild(btn);
        indexAdventList.appendChild(li);
      }
    },
    renderRepliesIndex(records: ReplyWindowRecord[]) {
      const newest = records.slice(-MAX_WINDOW_SLOTS);
      if (newest.length === 0) {
        indexRepliesBlock.hidden = true;
        return;
      }
      indexRepliesBlock.hidden = false;
      const n = newest.length;
      indexRepliesKicker.textContent =
        n === 1 ? 'Replies · 1 window lit' : `Replies · ${n} windows lit`;
      indexRepliesList.innerHTML = '';

      for (const rec of [...newest].reverse()) {
        const li = document.createElement('li');
        li.className = 'index-reply-row';
        const initialEl = document.createElement('span');
        initialEl.className = 'index-roman';
        initialEl.textContent = rec.initial;

        const textWrap = document.createElement('span');
        const titleEl = document.createElement('span');
        titleEl.className = 'index-title';
        titleEl.textContent = rec.name;
        const capEl = document.createElement('span');
        capEl.className = 'index-caption';
        capEl.textContent = rec.receivedAt ? `Window lit · ${rec.receivedAt}` : 'Window lit';
        textWrap.appendChild(titleEl);
        textWrap.appendChild(capEl);

        li.appendChild(initialEl);
        li.appendChild(textWrap);
        indexRepliesList.appendChild(li);
      }
    },
    prepareWriteBackForm() {
      const origRecipient = config.recipient.trim();
      const origSender = config.sender.trim();
      const nextTo =
        origSender && origSender !== DEFAULT_CARD_CONFIG.sender ? origSender : '';
      proofTo.value = nextTo;
      proofFrom.value = origRecipient;
      proofMsg.value = DEFAULT_CARD_CONFIG.message;
      config.recipient = nextTo.slice(0, 36);
      config.sender = origRecipient.slice(0, 40) || DEFAULT_CARD_CONFIG.sender;
      config.message = DEFAULT_CARD_CONFIG.message;
      config.isReply = true;
      config.isSharedArrival = false;
      callbacks.onConfigChange({ ...config });
      proofOverlay.classList.add('is-open');
      captionEl.classList.remove('is-visible');
      cardCtaStrip.classList.remove('is-visible');
    },
    clearReplyFlag() {
      if (config.isReply) {
        config.isReply = false;
        callbacks.onConfigChange({ ...config });
      }
    },
    setRuntimeEditionMark(mark?: 'christmasDay') {
      if (config.editionMark !== mark) {
        config.editionMark = mark;
        callbacks.onConfigChange({ ...config });
      }
    },
    updatePostboxTagScreenPos(visible: boolean, x = 0, y = 0) {
      const blocked =
        indexPanel.classList.contains('is-open') ||
        colophonPanel.classList.contains('is-open') ||
        proofOverlay.classList.contains('is-open') ||
        cardCtaStrip.classList.contains('is-visible');

      if (!visible || blocked) {
        postboxSendTagBtn.classList.remove('is-visible');
        return;
      }
      const clampedX = Math.min(window.innerWidth - 135, Math.max(10, x + 6));
      const clampedY = Math.min(window.innerHeight - 62, Math.max(46, y - 14));
      postboxSendTagBtn.style.left = `${Math.round(clampedX)}px`;
      postboxSendTagBtn.style.top = `${Math.round(clampedY)}px`;
      postboxSendTagBtn.classList.add('is-visible');
    },
    setPaperTag(visible: boolean, text = '', x = 0, y = 0) {
      if (!visible) {
        paperTagEl.classList.remove('is-visible');
        return;
      }
      paperTagTextEl.textContent = text;
      paperTagEl.style.left = `${Math.min(window.innerWidth - 240, Math.max(12, x + 10))}px`;
      paperTagEl.style.top = `${Math.max(12, y - 20)}px`;
      paperTagEl.classList.add('is-visible');
    },
    setProofOpen(open: boolean) {
      proofOverlay.classList.toggle('is-open', open);
      if (open) {
        captionEl.classList.remove('is-visible');
        cardCtaStrip.classList.remove('is-visible');
      }
    },
    setCardCtaVisible(visible: boolean) {
      const canWriteBack =
        visible && config.isSharedArrival && config.recipient.trim().length > 0;
      ctaWriteBackBtn.hidden = !canWriteBack;
      ctaWriteBackDot.hidden = !canWriteBack;
      cardCtaStrip.classList.toggle('is-visible', visible);
      if (visible) {
        captionEl.classList.remove('is-visible');
      }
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
    isCardCtaVisible() {
      return cardCtaStrip.classList.contains('is-visible');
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
