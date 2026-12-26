/**
 * Offline procedural Web Audio API sound effects for Dungeon Memories.
 * Zero external audio files needed — works offline in desktop browsers & Android WebView.
 */
const SOUND_STORAGE_KEY = 'dungeon_memories_sound_v1';

class SoundEngine {
  private ctx: AudioContext | null = null;
  enabled = true;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(SOUND_STORAGE_KEY);
        if (saved === '0') this.enabled = false;
      }
    } catch { /* ignore */ }
  }

  setEnabled(val: boolean): void {
    this.enabled = val;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SOUND_STORAGE_KEY, val ? '1' : '0');
      }
    } catch { /* ignore */ }
    if (val) this.unlock();
  }

  unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private noiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const len = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  step(surface: 'stone' | 'water' | 'grass' = 'stone'): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (surface === 'water') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.08);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(900 + Math.random() * 260, now);
      filt.Q.value = 1.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start(now);
      return;
    }

    // Soft stone tap or grass brush
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.045);
    const filt = ctx.createBiquadFilter();
    filt.type = surface === 'grass' ? 'highpass' : 'lowpass';
    filt.frequency.setValueAtTime(surface === 'grass' ? 1800 : 420 + Math.random() * 140, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(surface === 'grass' ? 0.045 : 0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  swordSwing(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.11);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, now);
    filt.frequency.exponentialRampToValueAtTime(520, now + 0.1);
    filt.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  heavySwing(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Deep heavy air-cleave whoosh for >8 weight two-handed weapons!
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.22);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(760, now);
    filt.frequency.exponentialRampToValueAtTime(190, now + 0.20);
    filt.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.17, now + 0.055);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);

    // Subtle low weight-shift thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.11, now + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(og).connect(ctx.destination);
    osc.start(now + 0.02);
    osc.stop(now + 0.20);
  }

  hitImpact(crit = false): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy low-mid body thud
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(crit ? 210 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(crit ? 0.28 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);

    // Crisp transient crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 0.07);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(crit ? 2200 : 1200, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(crit ? 0.22 : 0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    noise.connect(filt).connect(ng).connect(ctx.destination);
    noise.start(now);

    // Resonant metallic ping on critical/surprise hit!
    if (crit) {
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(980, now);
      ping.frequency.exponentialRampToValueAtTime(640, now + 0.16);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.14, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      ping.connect(pg).connect(ctx.destination);
      ping.start(now);
      ping.stop(now + 0.18);
    }
  }

  heroHurt(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.16);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 480;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(filt).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  enemyDie(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.2);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.23);
  }

  /** Mechanical latch click + metallic steel floor spikes emerging cleanly out of stone sockets! */
  spikeRise(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Trigger mechanism click
    const click = ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(520, now);
    click.frequency.exponentialRampToValueAtTime(140, now + 0.035);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.12, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    click.connect(cg).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.045);

    // 2. Rising steel blade scrape (0.035s..0.24s)
    const tScrape = now + 0.035;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 0.22);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(700, tScrape);
    filt.frequency.exponentialRampToValueAtTime(2300, tScrape + 0.16);
    filt.Q.value = 3.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, tScrape);
    ng.gain.linearRampToValueAtTime(0.19, tScrape + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.001, tScrape + 0.22);
    noise.connect(filt).connect(ng).connect(ctx.destination);
    noise.start(tScrape);

    // 3. Solid iron lock-in ring
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(240, tScrape + 0.08);
    ring.frequency.exponentialRampToValueAtTime(92, tScrape + 0.24);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.16, tScrape + 0.08);
    rg.gain.exponentialRampToValueAtTime(0.001, tScrape + 0.25);
    ring.connect(rg).connect(ctx.destination);
    ring.start(tScrape + 0.08);
    ring.stop(tScrape + 0.26);
  }

  /** Crisp 2nd-turn metallic jab of extended floor spikes */
  spikeJab(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 0.14);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1150, now);
    filt.frequency.exponentialRampToValueAtTime(2500, now + 0.1);
    filt.Q.value = 3.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    noise.connect(filt).connect(g).connect(ctx.destination);
    noise.start(now);
  }

  /** Heavy descending mechanical slide & clunk as floor spikes retract back underground! */
  spikeRetract(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, 0.26);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1700, now);
    filt.frequency.exponentialRampToValueAtTime(340, now + 0.22);
    filt.Q.value = 2.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.13, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    noise.connect(filt).connect(ng).connect(ctx.destination);
    noise.start(now);

    const clunk = ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(115, now + 0.18);
    clunk.frequency.exponentialRampToValueAtTime(40, now + 0.30);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.18, now + 0.18);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    clunk.connect(cg).connect(ctx.destination);
    clunk.start(now + 0.18);
    clunk.stop(now + 0.32);
  }

  doorOpen(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.linearRampToValueAtTime(220, now + 0.08);
    osc.frequency.linearRampToValueAtTime(130, now + 0.15);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(filt).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  pickup(isGold = false): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isGold ? [1046, 1318] : [587, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.12);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.13);
    });
  }

  chestLatch(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Metallic latch click
    const click = ctx.createBufferSource();
    click.buffer = this.noiseBuffer(ctx, 0.045);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(2100, now);
    filt.Q.value = 2.4;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.14, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    click.connect(filt).connect(cg).connect(ctx.destination);
    click.start(now);

    // Brief wooden lid creak
    const creak = ctx.createOscillator();
    creak.type = 'sawtooth';
    creak.frequency.setValueAtTime(145, now + 0.02);
    creak.frequency.linearRampToValueAtTime(235, now + 0.13);
    const cFilt = ctx.createBiquadFilter();
    cFilt.type = 'bandpass';
    cFilt.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    creak.connect(cFilt).connect(g).connect(ctx.destination);
    creak.start(now + 0.02);
    creak.stop(now + 0.15);
  }

  chestOpen(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Heavy wooden lid swinging open + hinge creak
    const hinge = ctx.createOscillator();
    hinge.type = 'sawtooth';
    hinge.frequency.setValueAtTime(175, now);
    hinge.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    const hFilt = ctx.createBiquadFilter();
    hFilt.type = 'bandpass';
    hFilt.frequency.setValueAtTime(640, now);
    hFilt.Q.value = 3.0;
    const hg = ctx.createGain();
    hg.gain.setValueAtTime(0.09, now);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    hinge.connect(hFilt).connect(hg).connect(ctx.destination);
    hinge.start(now);
    hinge.stop(now + 0.17);

    // 2. Soft wooden lid-stop thud
    const thud = ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(125, now + 0.12);
    thud.frequency.exponentialRampToValueAtTime(52, now + 0.22);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.14, now + 0.12);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    thud.connect(tg).connect(ctx.destination);
    thud.start(now + 0.12);
    thud.stop(now + 0.24);

    // 3. Warm treasure reveal chime
    [440, 554, 659, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + 0.06 + i * 0.05);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.10, now + 0.06 + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.06 + i * 0.05 + 0.17);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + 0.06 + i * 0.05);
      osc.stop(now + 0.06 + i * 0.05 + 0.18);
    });
  }

  potionDrink(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 523, 659].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + i * 0.07 + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.15);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.16);
    });
  }

  sparkZap(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  searchPing(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(740, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  stairsDescend(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.11, 0.22].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(170 - i * 24, now + offset);
      osc.frequency.exponentialRampToValueAtTime(60, now + offset + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.1);
    });
  }

  equipGear(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  evadeWhoosh(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.12);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(650, now);
    filt.frequency.exponentialRampToValueAtTime(1900, now + 0.11);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  bowShoot(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.07);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  sharpenClang(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1320].forEach((f, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      osc.frequency.exponentialRampToValueAtTime(f * 1.15, now + i * 0.07 + 0.18);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.13, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.24);
    });
  }

  speedDash(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  throwWhoosh(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.12);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1100, now);
    filt.frequency.exponentialRampToValueAtTime(420, now + 0.11);
    filt.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  potionShatter(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // High-frequency crisp glass burst
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.14);
    const filt = ctx.createBiquadFilter();
    filt.type = 'highpass';
    filt.frequency.setValueAtTime(2800, now);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(now);

    // Rapid sparkling glass shard tinkles
    [2450, 3180, 1920, 3860].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const st = now + i * 0.022;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.78, st + 0.065);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.07);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.08);
    });
  }

  fireBurst(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Warm roaring flame whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.34);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(340, now);
    filt.frequency.exponentialRampToValueAtTime(920, now + 0.08);
    filt.frequency.exponentialRampToValueAtTime(210, now + 0.34);
    filt.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.26, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);

    // Low ignition thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  frostBurst(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Realistic Howling Blizzard Snowstorm Wind (sweeping cold gusts + crisp snow hiss!)
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer(ctx, 0.72);
    const wFilt = ctx.createBiquadFilter();
    wFilt.type = 'bandpass';
    wFilt.frequency.setValueAtTime(380, now);
    wFilt.frequency.exponentialRampToValueAtTime(1180, now + 0.2);
    wFilt.frequency.exponentialRampToValueAtTime(520, now + 0.45);
    wFilt.frequency.exponentialRampToValueAtTime(840, now + 0.58);
    wFilt.frequency.exponentialRampToValueAtTime(260, now + 0.72);
    wFilt.Q.value = 2.6;
    const wg = ctx.createGain();
    wg.gain.setValueAtTime(0.005, now);
    wg.gain.linearRampToValueAtTime(0.24, now + 0.14);
    wg.gain.linearRampToValueAtTime(0.18, now + 0.48);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    wind.connect(wFilt).connect(wg).connect(ctx.destination);
    wind.start(now);

    // High snowy grit / wind-whipped frost layer
    const snow = ctx.createBufferSource();
    snow.buffer = this.noiseBuffer(ctx, 0.55);
    const sFilt = ctx.createBiquadFilter();
    sFilt.type = 'highpass';
    sFilt.frequency.setValueAtTime(3200, now);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.005, now);
    sg.gain.linearRampToValueAtTime(0.09, now + 0.12);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    snow.connect(sFilt).connect(sg).connect(ctx.destination);
    snow.start(now);
  }

  steamHiss(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sizzling hot-meets-cold steam extinguish hiss!
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.42);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(4200, now);
    filt.frequency.exponentialRampToValueAtTime(1600, now + 0.42);
    filt.Q.value = 0.8;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  iceSlide(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.24);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(2600, now);
    filt.frequency.exponentialRampToValueAtTime(1100, now + 0.24);
    filt.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  iceShatter(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Heavy crystalline crack
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.18);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(3200, now);
    filt.Q.value = 1.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.28, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    src.connect(filt).connect(ng).connect(ctx.destination);
    src.start(now);

    [1980, 2820, 1460].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = now + i * 0.018;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, st + 0.12);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.13);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.14);
    });
  }

  fireExtinguish(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Soft smoky puff + fading ember sizzle as fire dies out!
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.36);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1600, now);
    filt.frequency.exponentialRampToValueAtTime(420, now + 0.36);
    filt.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.008, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(filt).connect(g).connect(ctx.destination);
    src.start(now);
  }

  healBurst(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Warm, radiant rising healing shimmer chord!
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const st = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.02, st + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.005, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.32);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.34);
    });
  }

  manaBurst(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Ethereal crystalline arcane mana resonance!
    [740, 1108.7, 1480, 2217.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = now + i * 0.038;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, st + 0.24);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.005, st);
      g.gain.linearRampToValueAtTime(0.085, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.3);
    });
  }

  foodCrunch(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.095].forEach((off) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.07);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(1150 + off * 1400, now + off);
      filt.Q.value = 1.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now + off);
      g.gain.linearRampToValueAtTime(0.16, now + off + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.068);
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start(now + off);
    });
  }

  levelUpFanfare(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.005, st);
      g.gain.linearRampToValueAtTime(0.12, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.36);
    });
  }

  telegraphWarn(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.16);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 900;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.008, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(filt).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  trapReveal(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const st = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.11);
      osc.connect(g).connect(ctx.destination);
      osc.start(st);
      osc.stop(st + 0.12);
    });
  }

  knockbackThud(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  castSpell(element: 'fire' | 'water' | 'earth' | 'air' | 'light' | 'dark'): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (element === 'fire') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.32);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(620, now);
      filt.frequency.exponentialRampToValueAtTime(2100, now + 0.11);
      filt.frequency.exponentialRampToValueAtTime(480, now + 0.32);
      filt.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.22, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start(now);
    } else if (element === 'water') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.24);
      const filt = ctx.createBiquadFilter();
      filt.type = 'highpass';
      filt.frequency.setValueAtTime(2600, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.11, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filt).connect(ng).connect(ctx.destination);
      src.start(now);
      [1560, 2340].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const st = now + i * 0.04;
        osc.frequency.setValueAtTime(freq, st);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, st + 0.16);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.1, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.17);
        osc.connect(g).connect(ctx.destination);
        osc.start(st);
        osc.stop(st + 0.18);
      });
    } else if (element === 'earth') {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(125, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.28);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.3);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.26);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(520, now);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      src.connect(filt).connect(ng).connect(ctx.destination);
      src.start(now);
    } else if (element === 'air') {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.28);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(420, now);
      filt.frequency.exponentialRampToValueAtTime(2400, now + 0.09);
      filt.frequency.exponentialRampToValueAtTime(700, now + 0.28);
      filt.Q.value = 2.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.24, now + 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(filt).connect(g).connect(ctx.destination);
      src.start(now);
    } else if (element === 'light') {
      [587.33, 880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        const st = now + i * 0.032;
        osc.frequency.setValueAtTime(freq, st);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.005, st);
        g.gain.linearRampToValueAtTime(0.11, st + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.34);
        osc.connect(g).connect(ctx.destination);
        osc.start(st);
        osc.stop(st + 0.36);
      });
    } else {
      // Dark soul drain: resonant descending undertone + glassy whisper
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(115, now + 0.28);
      const filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(680, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(filt).connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    }
  }
}

export const sfx = new SoundEngine();
