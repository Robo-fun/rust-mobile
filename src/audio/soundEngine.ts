/** Fully procedural Web Audio API sound synthesizer with 3D PannerNode */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private volume = 0.7;
  private muted = false;
  private lastGeiger = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white noise buffer
    const len = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  public setSettings(volume: number, muted: boolean): void {
    this.volume = Math.max(0, Math.min(1, volume));
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.02);
    }
  }

  public updateListener(x: number, y: number, z: number, fx: number, fz: number): void {
    if (!this.ctx) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = x;
      l.positionY.value = y;
      l.positionZ.value = z;
      l.forwardX.value = fx;
      l.forwardY.value = 0;
      l.forwardZ.value = fz;
      l.upX.value = 0;
      l.upY.value = 1;
      l.upZ.value = 0;
    }
  }

  private getDest(pos?: { x: number; y: number; z: number }): AudioNode | null {
    if (!this.ctx || !this.masterGain) return null;
    if (!pos) return this.masterGain;
    const panner = this.ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 4;
    panner.maxDistance = 180;
    panner.rolloffFactor = 1.2;
    panner.positionX.value = pos.x;
    panner.positionY.value = pos.y;
    panner.positionZ.value = pos.z;
    panner.connect(this.masterGain);
    return panner;
  }

  private playTone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    gainVal: number,
    pos?: { x: number; y: number; z: number }
  ): void {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
    const dest = this.getDest(pos);
    if (!dest) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private playNoise(
    dur: number,
    filterFreq: number,
    filterType: BiquadFilterType,
    gainVal: number,
    pos?: { x: number; y: number; z: number }
  ): void {
    if (!this.ctx || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    const dest = this.getDest(pos);
    if (!dest) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = filterType;
    filt.frequency.setValueAtTime(filterFreq, t);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest);
    src.start(t, Math.random() * 0.5, dur + 0.02);
  }

  public playFootstep(surface: 'grass' | 'sand' | 'snow' | 'stone' | 'wood' | 'metal' | 'water'): void {
    const pitch = 0.9 + Math.random() * 0.2;
    switch (surface) {
      case 'water':
        this.playNoise(0.14, 950 * pitch, 'bandpass', 0.12);
        break;
      case 'metal':
        this.playTone(320 * pitch, 140, 0.07, 'triangle', 0.1);
        this.playNoise(0.05, 2200, 'highpass', 0.06);
        break;
      case 'wood':
        this.playTone(170 * pitch, 80, 0.08, 'sine', 0.14);
        break;
      case 'stone':
        this.playNoise(0.06, 1300 * pitch, 'bandpass', 0.09);
        break;
      case 'snow':
        this.playNoise(0.1, 1800 * pitch, 'bandpass', 0.06);
        break;
      case 'sand':
        this.playNoise(0.08, 1100 * pitch, 'lowpass', 0.08);
        break;
      default:
        this.playNoise(0.07, 650 * pitch, 'lowpass', 0.07);
    }
  }

  public playHarvest(kind: 'wood' | 'stone' | 'metal' | 'flesh', sweetSpot = false, combo = 0): void {
    const p = 1 + Math.min(0.45, combo * 0.08);
    if (kind === 'wood') {
      this.playTone(145 * p, 68, 0.11, 'triangle', 0.28);
      this.playNoise(0.09, 900 * p, 'bandpass', 0.14);
      if (sweetSpot) this.playTone(880 * p, 1220 * p, 0.12, 'sine', 0.18);
    } else if (kind === 'stone' || kind === 'metal') {
      this.playTone((kind === 'metal' ? 620 : 390) * p, 220, 0.12, 'square', 0.12);
      this.playNoise(0.08, 2600, 'highpass', 0.14);
      if (sweetSpot) this.playTone(1240 * p, 1680 * p, 0.14, 'sine', 0.2);
    } else {
      this.playNoise(0.09, 480, 'lowpass', 0.18);
      this.playTone(180, 90, 0.09, 'sawtooth', 0.1);
    }
  }

  public playTreeFall(pos?: { x: number; y: number; z: number }): void {
    this.playTone(95, 38, 0.65, 'sawtooth', 0.18, pos);
    this.playNoise(0.55, 350, 'lowpass', 0.25, pos);
  }

  public playGunshot(kind: 'ak' | 'rifle' | 'smg' | 'pistol' | 'shotgun' | 'bow' | 'eoka' | 'rocket' | 'silenced', pos?: { x: number; y: number; z: number }): void {
    const jitter = 0.94 + Math.random() * 0.12;
    if (kind === 'bow') {
      this.playTone(260 * jitter, 110, 0.12, 'triangle', 0.18, pos);
      this.playNoise(0.1, 1800, 'bandpass', 0.08, pos);
      return;
    }
    if (kind === 'silenced') {
      this.playNoise(0.08, 1600 * jitter, 'bandpass', 0.14, pos);
      this.playTone(180 * jitter, 60, 0.07, 'sine', 0.12, pos);
      return;
    }
    if (kind === 'rocket') {
      this.playNoise(0.65, 500, 'bandpass', 0.35, pos);
      this.playTone(130, 55, 0.5, 'sawtooth', 0.25, pos);
      return;
    }
    if (kind === 'shotgun' || kind === 'eoka') {
      this.playNoise(0.28, 700 * jitter, 'lowpass', 0.45, pos);
      this.playTone(120 * jitter, 38, 0.25, 'sawtooth', 0.3, pos);
      return;
    }
    if (kind === 'ak' || kind === 'rifle') {
      this.playNoise(0.16, 1300 * jitter, 'bandpass', 0.32, pos);
      this.playTone(185 * jitter, 52, 0.14, 'sawtooth', 0.26, pos);
      return;
    }
    // pistol / smg
    this.playNoise(0.11, 1700 * jitter, 'bandpass', 0.24, pos);
    this.playTone(240 * jitter, 85, 0.09, 'triangle', 0.2, pos);
  }

  public playEokaClick(): void {
    this.playTone(1650, 900, 0.04, 'square', 0.12);
    this.playNoise(0.04, 3800, 'highpass', 0.1);
  }

  public playReload(): void {
    this.playTone(420, 620, 0.06, 'square', 0.08);
    setTimeout(() => this.playTone(680, 520, 0.08, 'triangle', 0.09), 250);
  }

  /** Iconic Rust headshot crunch! */
  public playHeadshot(): void {
    this.playNoise(0.065, 3200, 'highpass', 0.3);
    this.playTone(1580, 680, 0.09, 'triangle', 0.28);
    this.playTone(920, 340, 0.11, 'square', 0.16);
  }

  public playHitMarker(): void {
    this.playTone(1120, 740, 0.045, 'sine', 0.18);
  }

  public playBuild(upgrade = false): void {
    this.playTone(upgrade ? 260 : 190, upgrade ? 520 : 110, 0.11, 'triangle', 0.2);
    this.playNoise(0.08, upgrade ? 1500 : 800, 'bandpass', 0.14);
  }

  public playDoor(open: boolean): void {
    this.playTone(open ? 180 : 240, open ? 320 : 110, 0.14, 'sawtooth', 0.12);
  }

  public playCodeBeep(ok: boolean): void {
    if (ok) {
      this.playTone(1320, 1760, 0.1, 'sine', 0.18);
    } else {
      this.playTone(220, 160, 0.22, 'sawtooth', 0.2);
    }
  }

  public playExplosion(pos?: { x: number; y: number; z: number }): void {
    this.playNoise(1.1, 280, 'lowpass', 0.65, pos);
    this.playTone(92, 24, 0.9, 'sawtooth', 0.5, pos);
  }

  public playC4Beep(pos?: { x: number; y: number; z: number }, urgent = false): void {
    this.playTone(urgent ? 2400 : 1850, urgent ? 2400 : 1850, 0.055, 'square', 0.15, pos);
  }

  public playPickup(): void {
    this.playTone(540, 820, 0.08, 'sine', 0.14);
  }

  public playHeal(): void {
    this.playTone(420, 740, 0.2, 'sine', 0.14);
  }

  public playGeigerTick(radLevel: number): void {
    const now = performance.now();
    const interval = Math.max(45, 550 - radLevel * 12);
    if (now - this.lastGeiger > interval) {
      this.lastGeiger = now;
      this.playNoise(0.015, 4200, 'highpass', 0.12);
    }
  }

  public playPredatorWarn(kind: 'bear' | 'wolf', pos?: { x: number; y: number; z: number }): void {
    if (kind === 'bear') {
      this.playTone(95, 52, 0.72, 'sawtooth', 0.24, pos);
      this.playNoise(0.65, 290, 'lowpass', 0.22, pos);
    } else {
      this.playTone(170, 92, 0.45, 'sawtooth', 0.16, pos);
      this.playNoise(0.4, 520, 'bandpass', 0.15, pos);
    }
  }
}
