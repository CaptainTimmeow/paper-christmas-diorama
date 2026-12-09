/**
 * Acoustic Web Audio engine backed exclusively by verified CC0 / CC-BY stems
 * bundled under ./assets/audio/ — warm-filtered cleanly with zero synthesized oscillator beeps.
 */
export class FoleyAudio {
  private ctx: AudioContext | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmSource: AudioBufferSourceNode | null = null;
  private buffers = new Map<string, AudioBuffer>();
  private loadingPromise: Promise<void> | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      void this.loadAllAndStartBgm();
    } else if (this.bgmGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.bgmGain.gain.cancelScheduledValues(now);
      this.bgmGain.gain.setTargetAtTime(0.0001, now, 0.14);
      if (this.sfxGain) {
        this.sfxGain.gain.setTargetAtTime(0.0001, now, 0.06);
      }
    }
    return this.enabled;
  }

  public unlock(): void {
    if (this.enabled) {
      this.ensureContext();
      void this.loadAllAndStartBgm();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.bgmGain = this.ctx.createGain();
      this.bgmGain.gain.value = 0.0001;
      this.bgmGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.65;
      this.sfxGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private async fetchDecode(url: string, key: string): Promise<void> {
    if (!this.ctx || this.buffers.has(key)) return;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const arr = await res.arrayBuffer();
      const decoded = await this.ctx.decodeAudioData(arr);
      this.buffers.set(key, decoded);
    } catch {
      // Ignore transient audio decode failures gracefully
    }
  }

  private async loadAllAndStartBgm(): Promise<void> {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.loadingPromise) {
      this.loadingPromise = Promise.all([
        this.fetchDecode('./assets/audio/sugar-plum-fairy.mp3', 'bgm'),
        this.fetchDecode('./assets/audio/switch-flip.mp3', 'switch'),
        this.fetchDecode('./assets/audio/page-turn.mp3', 'page'),
        this.fetchDecode('./assets/audio/press-carriage.mp3', 'press'),
      ]).then(() => undefined);
    }

    await this.loadingPromise;
    if (!this.enabled || !this.ctx || !this.bgmGain || !this.sfxGain) return;

    const now = this.ctx.currentTime;
    this.sfxGain.gain.setTargetAtTime(0.68, now, 0.04);

    if (!this.bgmSource) {
      const bgmBuf = this.buffers.get('bgm');
      if (bgmBuf) {
        const src = this.ctx.createBufferSource();
        src.buffer = bgmBuf;
        src.loop = true;
        src.connect(this.bgmGain);
        src.start();
        this.bgmSource = src;
      }
    }
    this.bgmGain.gain.cancelScheduledValues(now);
    this.bgmGain.gain.setTargetAtTime(0.26, now, 0.35);
  }

  private playStem(
    key: 'switch' | 'page' | 'press',
    gainScale = 0.65,
    playbackRate = 1.0,
    lowpassHz = 11000,
  ): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const buf = this.buffers.get(key);
    if (!buf) {
      void this.loadAllAndStartBgm();
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpassHz;

    const g = ctx.createGain();
    g.gain.value = gainScale;

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  public playSwitchClick(weight = 1.0): void {
    this.playStem('switch', Math.min(0.82, 0.54 * weight), 0.96 + weight * 0.06, 9000);
  }

  public playPaperRustle(rate = 1.0): void {
    this.playStem('page', 0.62, rate, 7500);
  }

  public playHingeUnfold(): void {
    this.playStem('page', 0.68, 0.88, 6200);
  }

  public playLetterpressCycle(): void {
    this.playStem('press', 0.72, 1.0, 9500);
  }

  public playPlatenSlam(): void {
    this.playStem('press', 0.84, 0.88, 7800);
  }

  public playWaxStamp(): void {
    this.playStem('page', 0.54, 1.14, 6800);
  }

  public playSnowShake(): void {
    this.playStem('page', 0.46, 1.22, 8500);
  }

  public playCuriositySpark(): void {
    this.playStem('switch', 0.5, 1.18, 9200);
    this.playStem('page', 0.42, 1.12, 7400);
  }
}
