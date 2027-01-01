const SFX_FILES = {
  footstep_grass: 'footstep-grass.wav',
  footstep_stone: 'footstep-stone.wav',
  footstep_wood: 'footstep-wood.wav',
  footstep_metal: 'footstep-metal.wav',
  footstep_snow: 'footstep-snow.wav',
  footstep_water: 'footstep-water.wav',
  jump: 'jump-light.wav',
  land: 'land-soft.wav',
  swim: 'swim.wav',
  splash: 'splash.wav',
  gun_pistol: 'gun-pistol.wav',
  gun_shotgun: 'gun-shotgun.wav',
  arrow_shoot: 'arrow-shoot.wav',
  arrow_hit: 'arrow-hit.wav',
  empty_clip: 'empty-clip.wav',
  reload: 'reload.wav',
  critical_hit: 'critical-hit.wav',
  enemy_hit: 'enemy-hit.wav',
  enemy_die: 'enemy-die.wav',
  player_hurt: 'player-hurt.wav',
  wood_break: 'wood-break.wav',
  rock_break: 'rock-break.wav',
  door_open: 'door-open.wav',
  door_close: 'door-close.wav',
  chest_open: 'chest-open.wav',
  explosion_big: 'explosion-big.wav',
  explosion_small: 'explosion-small.wav',
  lever: 'lever.wav',
  locked: 'locked.wav',
  heal: 'heal.wav',
  ammo: 'ammo.wav',
  item_common: 'item-common.wav',
  purchase: 'purchase.wav',
  save: 'save.wav',
  click: 'click-soft.wav',
} as const;

type SfxKey = keyof typeof SFX_FILES;

/** Hybrid CC0 WAV sample engine with 3D HRTF PannerNode + procedural Web Audio fallback */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private sampleCache = new Map<SfxKey, AudioBuffer>();
  private loadingStarted = false;
  private volume = 0.7;
  private muted = false;
  private lastGeiger = 0;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.loadingStarted) this.preloadSamples();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.volume;
    this.masterGain.connect(this.ctx.destination);

    // Pre-generate 1.5s white noise buffer for fallback & Geiger ticks
    const len = Math.floor(this.ctx.sampleRate * 1.5);
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.preloadSamples();
  }

  private preloadSamples(): void {
    if (this.loadingStarted || !this.ctx || typeof window === 'undefined') return;
    this.loadingStarted = true;
    const base = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || '/';
    const cleanBase = base.endsWith('/') ? base : `${base}/`;
    const entries = Object.entries(SFX_FILES) as Array<[SfxKey, string]>;
    for (const [key, fname] of entries) {
      fetch(`${cleanBase}audio/${fname}`)
        .then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((ab) => (ab && this.ctx ? this.ctx.decodeAudioData(ab) : null))
        .then((buf) => {
          if (buf) this.sampleCache.set(key, buf);
        })
        .catch(() => {});
    }
  }

  private playSample(
    key: SfxKey,
    gainVal: number,
    playbackRate = 1.0,
    pos?: { x: number; y: number; z: number }
  ): boolean {
    if (!this.ctx || this.muted || this.ctx.state !== 'running') return false;
    const buf = this.sampleCache.get(key);
    if (!buf) return false;
    const dest = this.getDest(pos);
    if (!dest) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.4, Math.min(2.2, playbackRate));
    const g = this.ctx.createGain();
    g.gain.value = gainVal;
    src.connect(g);
    g.connect(dest);
    src.start(0);
    return true;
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
    panner.maxDistance = 200;
    panner.rolloffFactor = 1.1;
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
    const pitch = 0.88 + Math.random() * 0.24;
    const key: SfxKey =
      surface === 'water'
        ? 'footstep_water'
        : surface === 'metal'
        ? 'footstep_metal'
        : surface === 'wood'
        ? 'footstep_wood'
        : surface === 'stone'
        ? 'footstep_stone'
        : surface === 'snow'
        ? 'footstep_snow'
        : 'footstep_grass';
    if (this.playSample(key, surface === 'sand' ? 0.22 : 0.28, surface === 'sand' ? pitch * 0.85 : pitch)) {
      return;
    }
    this.playNoise(0.07, 650 * pitch, 'lowpass', 0.07);
  }

  public playHarvest(kind: 'wood' | 'stone' | 'metal' | 'flesh', sweetSpot = false, combo = 0): void {
    const p = 0.94 + Math.min(0.45, combo * 0.08) + (Math.random() - 0.5) * 0.08;
    if (kind === 'wood') {
      if (!this.playSample('wood_break', sweetSpot ? 0.42 : 0.28, p)) {
        this.playTone(145 * p, 68, 0.11, 'triangle', 0.28);
      }
      if (sweetSpot) this.playSample('critical_hit', 0.28, 1.15);
    } else if (kind === 'stone' || kind === 'metal') {
      if (!this.playSample('rock_break', sweetSpot ? 0.38 : 0.26, kind === 'metal' ? p * 1.18 : p)) {
        this.playTone((kind === 'metal' ? 620 : 390) * p, 220, 0.12, 'square', 0.12);
      }
      if (sweetSpot) this.playSample('critical_hit', 0.3, 1.25);
    } else {
      if (!this.playSample('enemy_hit', 0.35, p)) {
        this.playNoise(0.09, 480, 'lowpass', 0.18);
      }
    }
  }

  public playTreeFall(pos?: { x: number; y: number; z: number }): void {
    if (!this.playSample('wood_break', 0.55, 0.55, pos)) {
      this.playTone(95, 38, 0.65, 'sawtooth', 0.18, pos);
      this.playNoise(0.55, 350, 'lowpass', 0.25, pos);
    }
  }

  public playGunshot(kind: 'ak' | 'rifle' | 'smg' | 'pistol' | 'shotgun' | 'bow' | 'eoka' | 'rocket' | 'silenced', pos?: { x: number; y: number; z: number }): void {
    const jitter = 0.92 + Math.random() * 0.16;
    if (kind === 'bow') {
      if (!this.playSample('arrow_shoot', 0.4, jitter, pos)) this.playTone(260 * jitter, 110, 0.12, 'triangle', 0.18, pos);
      return;
    }
    if (kind === 'silenced') {
      if (!this.playSample('gun_pistol', 0.2, 1.35 * jitter, pos)) this.playNoise(0.08, 1600 * jitter, 'bandpass', 0.14, pos);
      return;
    }
    if (kind === 'rocket') {
      if (!this.playSample('explosion_small', 0.58, 0.68, pos)) this.playNoise(0.65, 500, 'bandpass', 0.35, pos);
      return;
    }
    if (kind === 'shotgun' || kind === 'eoka') {
      if (!this.playSample('gun_shotgun', 0.55, jitter, pos)) this.playNoise(0.28, 700 * jitter, 'lowpass', 0.45, pos);
      return;
    }
    if (kind === 'ak' || kind === 'rifle') {
      if (!this.playSample('gun_shotgun', 0.4, 1.32 * jitter, pos)) this.playNoise(0.16, 1300 * jitter, 'bandpass', 0.32, pos);
      return;
    }
    if (!this.playSample('gun_pistol', 0.42, jitter, pos)) {
      this.playNoise(0.11, 1700 * jitter, 'bandpass', 0.24, pos);
    }
  }

  public playEokaClick(): void {
    if (!this.playSample('empty_clip', 0.35, 1.15)) {
      this.playTone(1650, 900, 0.04, 'square', 0.12);
    }
  }

  public playReload(): void {
    if (!this.playSample('reload', 0.42, 1.0)) {
      this.playTone(420, 620, 0.06, 'square', 0.08);
      setTimeout(() => this.playTone(680, 520, 0.08, 'triangle', 0.09), 250);
    }
  }

  /** Iconic Rust headshot crunch! */
  public playHeadshot(): void {
    if (!this.playSample('critical_hit', 0.5, 1.08)) {
      this.playNoise(0.065, 3200, 'highpass', 0.3);
      this.playTone(1580, 680, 0.09, 'triangle', 0.28);
    }
  }

  public playHitMarker(): void {
    if (!this.playSample('click', 0.35, 1.4)) {
      this.playTone(1120, 740, 0.045, 'sine', 0.18);
    }
  }

  public playBuild(upgrade = false): void {
    if (!this.playSample(upgrade ? 'lever' : 'wood_break', 0.35, upgrade ? 1.1 : 1.3)) {
      this.playTone(upgrade ? 260 : 190, upgrade ? 520 : 110, 0.11, 'triangle', 0.2);
    }
  }

  public playDoor(open: boolean): void {
    if (!this.playSample(open ? 'door_open' : 'door_close', 0.38, 1.0)) {
      this.playTone(open ? 180 : 240, open ? 320 : 110, 0.14, 'sawtooth', 0.12);
    }
  }

  public playCodeBeep(ok: boolean): void {
    if (!this.playSample(ok ? 'purchase' : 'locked', 0.32, ok ? 1.25 : 0.95)) {
      if (ok) this.playTone(1320, 1760, 0.1, 'sine', 0.18);
      else this.playTone(220, 160, 0.22, 'sawtooth', 0.2);
    }
  }

  public playExplosion(pos?: { x: number; y: number; z: number }): void {
    if (!this.playSample('explosion_big', 0.72, 0.95, pos)) {
      this.playNoise(1.1, 280, 'lowpass', 0.65, pos);
      this.playTone(92, 24, 0.9, 'sawtooth', 0.5, pos);
    }
  }

  public playC4Beep(pos?: { x: number; y: number; z: number }, urgent = false): void {
    this.playTone(urgent ? 2400 : 1850, urgent ? 2400 : 1850, 0.055, 'square', 0.15, pos);
  }

  public playPickup(): void {
    if (!this.playSample('item_common', 0.34, 1.05)) {
      this.playTone(540, 820, 0.08, 'sine', 0.14);
    }
  }

  public playPurchase(): void {
    if (!this.playSample('purchase', 0.42, 1.0)) {
      this.playTone(620, 980, 0.14, 'triangle', 0.2);
    }
  }

  public playSave(): void {
    this.playSample('save', 0.32, 1.0);
  }

  public playChestOpen(): void {
    if (!this.playSample('chest_open', 0.4, 1.0)) {
      this.playDoor(true);
    }
  }

  public playHeal(): void {
    if (!this.playSample('heal', 0.4, 1.0)) {
      this.playTone(420, 740, 0.2, 'sine', 0.14);
    }
  }

  public playSplash(): void {
    this.playSample('splash', 0.35, 1.0);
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
