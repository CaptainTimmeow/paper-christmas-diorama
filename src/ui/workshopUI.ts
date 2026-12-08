import {
  MESSAGE_PRESETS,
  SEAL_COLOR_PRESETS,
  type CardConfig,
  type CardMotif,
} from '../state/cardCustomization';

export interface SecretSpec {
  id: string;
  title: string;
  hint: string;
}

export const WORKSHOP_SECRETS: SecretSpec[] = [
  { id: 'attic', title: 'Attic Window Peek', hint: 'Tap an arched upstairs attic window' },
  { id: 'gazette', title: 'Holiday Gazette Flip', hint: 'Click the poster on the left brick wall' },
  { id: 'tree', title: 'Fairy Tree Lights', hint: 'Click the Christmas tree inside' },
  { id: 'bunny', title: 'Bunny Gift Wrap', hint: 'Click the spectacles bunny at his desk' },
  { id: 'press', title: 'Letterpress Crank', hint: 'Click the bear or print a custom card' },
  { id: 'sleigh', title: 'Royal Mail & Santa', hint: 'Click the red postbox or paper moon' },
  { id: 'card', title: 'Snow Greeting Card', hint: 'Open the holiday envelope in the snow' },
];

export interface WorkshopUICallbacks {
  onConfigChange: (next: CardConfig) => void;
  onPrintOnPress: (config: CardConfig) => void;
  onShareLink: (config: CardConfig) => void;
  onSavePng: (config: CardConfig) => void;
}

export interface WorkshopUIHandles {
  discoverSecret: (secretId: string) => boolean;
  showToast: (text: string) => void;
  setTooltip: (visible: boolean, text?: string, x?: number, y?: number) => void;
  toggleCardDrawer: (force?: boolean) => void;
  isDrawerOpen: () => boolean;
  getConfig: () => CardConfig;
  setCollectorUnlocked: () => void;
}

export function initWorkshopUI(
  initialConfig: CardConfig,
  callbacks: WorkshopUICallbacks,
): WorkshopUIHandles {
  const config: CardConfig = { ...initialConfig };
  const discovered = new Set<string>();

  const tooltipEl = document.getElementById('hotspot-tooltip')!;
  const toastEl = document.getElementById('workshop-toast')!;

  const secretsToggleBtn = document.getElementById('btn-secrets') as HTMLButtonElement;
  const secretsCountEl = document.getElementById('secrets-count')!;
  const secretsPanel = document.getElementById('secrets-panel')!;
  const secretsListEl = document.getElementById('secrets-list')!;

  const writeCardBtn = document.getElementById('btn-write-card') as HTMLButtonElement;
  const cardDrawer = document.getElementById('card-drawer')!;
  const closeDrawerBtn = document.getElementById('btn-close-drawer') as HTMLButtonElement;

  const inputTo = document.getElementById('card-to') as HTMLInputElement;
  const inputMsg = document.getElementById('card-msg') as HTMLTextAreaElement;
  const inputFrom = document.getElementById('card-from') as HTMLInputElement;
  const msgChipsEl = document.getElementById('msg-presets')!;
  const motifBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.motif-btn'));
  const sealRowEl = document.getElementById('seal-swatches')!;
  const printBtn = document.getElementById('btn-print-card') as HTMLButtonElement;
  const shareBtn = document.getElementById('btn-share-card') as HTMLButtonElement;
  const savePngBtn = document.getElementById('btn-save-png') as HTMLButtonElement;

  // Hydrate initial values from URL config
  inputTo.value = config.recipient;
  inputMsg.value = config.message;
  inputFrom.value = config.sender;

  const renderSecretsList = () => {
    secretsCountEl.textContent = `${discovered.size} / ${WORKSHOP_SECRETS.length}`;
    secretsListEl.innerHTML = '';
    for (const s of WORKSHOP_SECRETS) {
      const done = discovered.has(s.id);
      const li = document.createElement('li');
      li.className = done ? 'secret-item is-found' : 'secret-item';
      li.innerHTML = `<span class="secret-stamp">${done ? '★' : '○'}</span><div><strong>${s.title}</strong><small>${done ? 'Discovered!' : s.hint}</small></div>`;
      secretsListEl.appendChild(li);
    }
  };
  renderSecretsList();

  let toastTimer: number | null = null;
  const showToast = (text: string) => {
    toastEl.textContent = text;
    toastEl.classList.add('is-visible');
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      toastEl.classList.remove('is-visible');
    }, 3200);
  };

  // Message quick chips
  MESSAGE_PRESETS.forEach((msg, idx) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip-btn';
    chip.textContent = ['Classic', 'Warm Hearth', 'Cocoa & Snow', 'Letterpress'][idx] ?? 'Preset';
    chip.addEventListener('click', () => {
      inputMsg.value = msg;
      config.message = msg;
      callbacks.onConfigChange({ ...config });
    });
    msgChipsEl.appendChild(chip);
  });

  // Wax seal color swatches
  const swatchBtns: HTMLButtonElement[] = [];
  for (const preset of SEAL_COLOR_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'seal-swatch';
    btn.style.backgroundColor = preset.hex;
    btn.title = preset.label;
    btn.setAttribute('aria-label', preset.label);
    if (preset.hex.toLowerCase() === config.sealColor.toLowerCase()) {
      btn.classList.add('is-active');
    }
    btn.addEventListener('click', () => {
      config.sealColor = preset.hex;
      for (const b of swatchBtns) b.classList.remove('is-active');
      btn.classList.add('is-active');
      callbacks.onConfigChange({ ...config });
    });
    sealRowEl.appendChild(btn);
    swatchBtns.push(btn);
  }

  const syncMotifButtons = () => {
    for (const btn of motifBtns) {
      btn.classList.toggle('is-active', btn.dataset.motif === config.motif);
    }
  };
  syncMotifButtons();

  for (const btn of motifBtns) {
    btn.addEventListener('click', () => {
      const m = btn.dataset.motif as CardMotif | undefined;
      if (m) {
        config.motif = m;
        syncMotifButtons();
        callbacks.onConfigChange({ ...config });
      }
    });
  }

  const syncTextInputs = () => {
    config.recipient = inputTo.value.slice(0, 36);
    config.message = inputMsg.value.slice(0, 110);
    config.sender = inputFrom.value.slice(0, 40);
    callbacks.onConfigChange({ ...config });
  };
  inputTo.addEventListener('input', syncTextInputs);
  inputMsg.addEventListener('input', syncTextInputs);
  inputFrom.addEventListener('input', syncTextInputs);

  const toggleCardDrawer = (force?: boolean) => {
    const next = force !== undefined ? force : !cardDrawer.classList.contains('is-open');
    cardDrawer.classList.toggle('is-open', next);
    writeCardBtn.classList.toggle('is-active', next);
    if (next) {
      secretsPanel.classList.remove('is-open');
    }
  };

  writeCardBtn.addEventListener('click', () => toggleCardDrawer());
  closeDrawerBtn.addEventListener('click', () => toggleCardDrawer(false));

  secretsToggleBtn.addEventListener('click', () => {
    const next = !secretsPanel.classList.contains('is-open');
    secretsPanel.classList.toggle('is-open', next);
    if (next) toggleCardDrawer(false);
  });

  printBtn.addEventListener('click', () => {
    syncTextInputs();
    toggleCardDrawer(false);
    callbacks.onPrintOnPress({ ...config });
  });

  shareBtn.addEventListener('click', () => {
    syncTextInputs();
    callbacks.onShareLink({ ...config });
  });

  savePngBtn.addEventListener('click', () => {
    syncTextInputs();
    callbacks.onSavePng({ ...config });
  });

  return {
    discoverSecret(secretId: string): boolean {
      if (discovered.has(secretId)) return false;
      discovered.add(secretId);
      renderSecretsList();
      const spec = WORKSHOP_SECRETS.find((s) => s.id === secretId);
      if (discovered.size === WORKSHOP_SECRETS.length) {
        showToast('★ 7 / 7 Complete! Master Printer Seal Unlocked & Santa Sleigh Inbound!');
      } else if (spec) {
        showToast(`🎄 Secret ${discovered.size}/7: ${spec.title}`);
      }
      return discovered.size === WORKSHOP_SECRETS.length;
    },
    showToast,
    setTooltip(visible: boolean, text = '', x = 0, y = 0) {
      if (!visible) {
        tooltipEl.classList.remove('is-visible');
        return;
      }
      tooltipEl.textContent = text;
      tooltipEl.style.left = `${Math.min(window.innerWidth - 220, Math.max(12, x + 14))}px`;
      tooltipEl.style.top = `${Math.max(12, y - 34)}px`;
      tooltipEl.classList.add('is-visible');
    },
    toggleCardDrawer,
    isDrawerOpen() {
      return cardDrawer.classList.contains('is-open');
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
