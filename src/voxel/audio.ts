/** Zero-dependency layered procedural Web Audio engine for VOXELFORGE */
export class VoxelAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  public muted = false;

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = Math.floor(this.ctx.sampleRate * 1.6);
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  }

  public playExplosion(power = 1.0): void {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const now = this.ctx.currentTime;

    // 1. Sub-bass punch
    const osc = this.ctx.createOscillator();
    const og = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55 * power);
    og.gain.setValueAtTime(Math.min(0.65, 0.5 * power), now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.65 * power);
    osc.connect(og).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.68 * power);

    // 2. Filtered rumble noise
    const ns = this.ctx.createBufferSource();
    ns.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + 0.9 * power);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(Math.min(0.6, 0.45 * power), now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 1.05 * power);
    ns.connect(lp).connect(ng).connect(this.ctx.destination);
    ns.start(now);
    ns.stop(now + 1.1 * power);
  }

  public playRocketLaunch(): void {
    if (!this.ctx || !this.noiseBuf || this.muted) return;
    const now = this.ctx.currentTime;
    const ns = this.ctx.createBufferSource();
    ns.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(480, now);
    bp.frequency.exponentialRampToValueAtTime(1900, now + 0.25);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    ns.connect(bp).connect(g).connect(this.ctx.destination);
    ns.start(now);
    ns.stop(now + 0.45);
  }

  public playHammer(isGlass = false): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (isGlass) {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2400 + Math.random() * 900, now);
      osc.frequency.exponentialRampToValueAtTime(900, now + 0.14);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    }
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playPlace(): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playBeep(pitch = 880): void {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }
}
