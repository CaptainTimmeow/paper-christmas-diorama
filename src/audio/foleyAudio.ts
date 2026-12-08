/**
 * Filtered-noise tactile foley engine (zero tonal beep/oscillator synthesis).
 * Generates vintage brass pull-switch clicks, cotton-paper rustles, letterpress
 * mechanical clacks, soft snow shakes, wax seal stamps, and cozy hearth warmth.
 */
export class FoleyAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private hearthSource: AudioBufferSourceNode | null = null;
  private hearthGain: GainNode | null = null;
  private enabled = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      this.startHearthBed();
    } else {
      this.stopHearthBed();
    }
    return this.enabled;
  }

  public unlock(): void {
    if (this.enabled) {
      this.ensureContext();
      this.startHearthBed();
    }
  }

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 2.0);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        // Occasional micro hearth crackle pop
        const crackle = Math.random() > 0.9994 ? (Math.random() - 0.5) * 0.65 : 0;
        data[i] = Math.max(-0.95, Math.min(0.95, (b0 + b1 + b2 + white * 0.08) * 1.55 + crackle));
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private startHearthBed(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer || this.hearthSource) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(340, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.045, ctx.currentTime + 0.5);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.hearthSource = src;
    this.hearthGain = gain;
  }

  private stopHearthBed(): void {
    if (this.hearthGain && this.ctx) {
      this.hearthGain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.15);
    }
    const src = this.hearthSource;
    this.hearthSource = null;
    this.hearthGain = null;
    if (src) {
      setTimeout(() => {
        try {
          src.stop();
        } catch {
          // ignore already stopped
        }
      }, 180);
    }
  }

  public playSwitchClick(weight = 1.0): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1450 * weight, now);
    bp.Q.setValueAtTime(2.6, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * weight, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.5, 0.08);
  }

  public playPaperRustle(duration = 0.22): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.setValueAtTime(2100, now);
    hp.Q.setValueAtTime(0.95, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    src.connect(hp);
    hp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.4, duration + 0.05);
  }

  /**
   * Mechanical wooden/cast-iron letterpress double clack when printing a card.
   */
  public playLetterpressCycle(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    for (const offset of [0, 0.24, 0.52]) {
      const now = ctx.currentTime + offset;
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(offset === 0.24 ? 520 : 880, now);
      bp.Q.setValueAtTime(1.8, now);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.11);

      src.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, Math.random() * 0.5, 0.14);
    }
  }

  /**
   * Soft muffled thud for wax seal stamp or snow flurry shake.
   */
  public playWaxStamp(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(lp);
    lp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now, Math.random() * 0.5, 0.16);
  }

  public playSnowShake(): void {
    this.playPaperRustle(0.32);
  }
}
