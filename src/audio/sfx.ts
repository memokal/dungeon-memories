/**
 * Offline procedural Web Audio API sound effects for Dungeon Memories.
 * Zero external audio files needed — works offline in desktop browsers & Android WebView.
 */
import type { MagicElement, TrialId } from '../core/types';

const SOUND_STORAGE_KEY = 'dungeon_memories_sound_v1';
const AUDIO_MIX_KEY = 'dungeon_memories_audio_mix_v1';

export interface AudioVolumes {
  sfx: number;
  ambience: number;
  music: number;
}

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private musicMasterGain: GainNode | null = null;
  private calmMusicGain: GainNode | null = null;
  private tensionMusicGain: GainNode | null = null;
  private ambienceStarted = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private combatTension = false;
  private currentBiome: 'crypt' | 'cistern' | 'ember' | 'moon' | 'palace' = 'crypt';
  private bossActive = false;

  setBiome(b: 'crypt' | 'cistern' | 'ember' | 'moon' | 'palace'): void {
    this.currentBiome = b;
  }

  setBossActive(active: boolean): void {
    this.bossActive = active;
  }

  enabled = true;
  sfxVol = 0.85;
  ambienceVol = 0.55;
  musicVol = 0.45;

  constructor() {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(SOUND_STORAGE_KEY);
        if (saved === '0') this.enabled = false;
        const mixRaw = localStorage.getItem(AUDIO_MIX_KEY);
        if (mixRaw) {
          const p = JSON.parse(mixRaw) as Partial<AudioVolumes>;
          if (typeof p.sfx === 'number') this.sfxVol = Math.max(0, Math.min(1, p.sfx));
          if (typeof p.ambience === 'number') this.ambienceVol = Math.max(0, Math.min(1, p.ambience));
          if (typeof p.music === 'number') this.musicVol = Math.max(0, Math.min(1, p.music));
        }
      }
    } catch { /* ignore */ }
  }

  getVolumes(): AudioVolumes {
    return { sfx: this.sfxVol, ambience: this.ambienceVol, music: this.musicVol };
  }

  setVolumes(patch: Partial<AudioVolumes>): void {
    if (patch.sfx !== undefined) this.sfxVol = Math.max(0, Math.min(1, patch.sfx));
    if (patch.ambience !== undefined) this.ambienceVol = Math.max(0, Math.min(1, patch.ambience));
    if (patch.music !== undefined) this.musicVol = Math.max(0, Math.min(1, patch.music));
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(AUDIO_MIX_KEY, JSON.stringify(this.getVolumes()));
      }
    } catch { /* ignore */ }
    this.applyBusGains();
  }

  setEnabled(val: boolean): void {
    this.enabled = val;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(SOUND_STORAGE_KEY, val ? '1' : '0');
      }
    } catch { /* ignore */ }
    this.applyBusGains();
    if (val) this.unlock();
  }

  private applyBusGains(): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const on = this.enabled ? 1 : 0;
    const low = 1 - 0.62 * this.hushLevel;
    if (this.sfxGain) this.sfxGain.gain.setTargetAtTime(on * this.sfxVol * low, now, 0.04);
    if (this.ambienceGain) this.ambienceGain.gain.setTargetAtTime(on * this.ambienceVol * 0.42 * low, now, 0.12);
    if (this.musicMasterGain) this.musicMasterGain.gain.setTargetAtTime(on * this.musicVol * 0.36 * low, now, 0.15);
  }

  setCombatTension(tense: boolean): void {
    if (this.combatTension === tense) return;
    this.combatTension = tense;
    if (!this.ctx || !this.calmMusicGain || !this.tensionMusicGain) return;
    const now = this.ctx.currentTime;
    this.calmMusicGain.gain.setTargetAtTime(tense ? 0.32 : 1.0, now, 0.45);
    this.tensionMusicGain.gain.setTargetAtTime(tense ? 1.0 : 0.0, now, 0.45);
  }

  private ensureBuses(ctx: AudioContext): void {
    if (!this.sfxGain) {
      this.sfxGain = ctx.createGain();
      this.sfxGain.connect(ctx.destination);
    }
    if (!this.ambienceGain) {
      this.ambienceGain = ctx.createGain();
      this.ambienceGain.connect(ctx.destination);
    }
    if (!this.musicMasterGain) {
      this.musicMasterGain = ctx.createGain();
      this.musicMasterGain.connect(ctx.destination);
      this.calmMusicGain = ctx.createGain();
      this.calmMusicGain.gain.value = 1.0;
      this.calmMusicGain.connect(this.musicMasterGain);
      this.tensionMusicGain = ctx.createGain();
      this.tensionMusicGain.gain.value = 0.0;
      this.tensionMusicGain.connect(this.musicMasterGain);
    }
    this.applyBusGains();
  }

  private sfxOut(ctx: AudioContext): AudioNode {
    this.ensureBuses(ctx);
    return this.sfxGain ?? ctx.destination;
  }

  unlock(): void {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx) {
      this.ensureBuses(this.ctx);
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (!this.ambienceStarted) {
        this.ambienceStarted = true;
        this.startAmbienceAndMusic();
      }
    }
  }

  private startAmbienceAndMusic(): void {
    if (!this.ctx || !this.ambienceGain) return;
    const ctx = this.ctx;
    try {
      const buf = this.noiseBuffer(ctx, 4.0);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 110;
      const g = ctx.createGain();
      g.gain.value = 0.24;
      src.connect(lp).connect(g).connect(this.ambienceGain);
      src.start();
    } catch { /* ignore */ }

    if (this.musicTimer === null && typeof window !== 'undefined') {
      // 35. Five Biome Scales + Instruments (same 8-step dungeon motif adapted per biome!)
      const biomeMelodies: Record<'crypt' | 'cistern' | 'ember' | 'moon' | 'palace', { notes: number[]; bass: number[]; wave: OscillatorType; cutoff: number }> = {
        crypt:   { notes: [146.83, 174.61, 220.0, 196.0, 164.81, 146.83, 130.81, 164.81], bass: [73.42, 73.42, 87.31, 73.42, 82.41, 73.42, 65.41, 73.42], wave: 'triangle', cutoff: 620 },
        cistern: { notes: [130.81, 155.56, 196.0, 220.0, 174.61, 155.56, 146.83, 130.81], bass: [65.41, 65.41, 77.78, 65.41, 98.0, 87.31, 77.78, 65.41],  wave: 'sine',     cutoff: 520 },
        ember:   { notes: [164.81, 174.61, 220.0, 246.94, 196.0, 174.61, 164.81, 146.83], bass: [82.41, 82.41, 87.31, 82.41, 98.0, 87.31, 82.41, 73.42],  wave: 'sawtooth', cutoff: 420 },
        moon:    { notes: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 246.94], bass: [110.0, 110.0, 130.81, 110.0, 146.83, 130.81, 123.47, 110.0], wave: 'sine',  cutoff: 980 },
        palace:  { notes: [185.0, 220.0, 277.18, 246.94, 220.0, 196.0, 164.81, 185.0],   bass: [92.5, 92.5, 110.0, 92.5, 110.0, 98.0, 82.41, 92.5],      wave: 'triangle', cutoff: 760 },
      };
      this.musicTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || !this.enabled) return;
        const c = this.ctx;
        const now = c.currentTime;
        const step = this.musicStep++;
        const bm = this.currentBiome;

        // 34. Per-Biome Procedural Ambience!
        if (this.ambienceGain && this.ambienceVol > 0.02) {
          if (bm === 'crypt') {
            // Distant stone grind & crypt dust settle
            if (step % 11 === 3 && Math.random() < 0.65) {
              const gr = c.createBufferSource();
              gr.buffer = this.noiseBuffer(c, 0.42);
              const bp = c.createBiquadFilter();
              bp.type = 'bandpass'; bp.frequency.setValueAtTime(240 + Math.random() * 120, now); bp.Q.value = 3.2;
              const gg = c.createGain();
              gg.gain.setValueAtTime(0.001, now); gg.gain.linearRampToValueAtTime(0.07, now + 0.14); gg.gain.exponentialRampToValueAtTime(0.001, now + 0.41);
              gr.connect(bp).connect(gg).connect(this.ambienceGain); gr.start(now);
            }
          } else if (bm === 'cistern') {
            // Echoing water drips & deep cistern swell
            if (Math.random() < 0.42) {
              const drip = c.createOscillator();
              drip.type = 'sine';
              const f0 = 780 + Math.random() * 440;
              drip.frequency.setValueAtTime(f0, now);
              drip.frequency.exponentialRampToValueAtTime(f0 * 1.48, now + 0.065);
              const dg = c.createGain();
              dg.gain.setValueAtTime(0.001, now); dg.gain.linearRampToValueAtTime(0.09, now + 0.01); dg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
              drip.connect(dg).connect(this.ambienceGain); drip.start(now); drip.stop(now + 0.17);
            }
          } else if (bm === 'ember') {
            // Rhythmic forge bellows breath + distant muffled anvil hammer clink
            if (step % 6 === 0) {
              const bel = c.createBufferSource();
              bel.buffer = this.noiseBuffer(c, 0.55);
              const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(340, now); lp.frequency.exponentialRampToValueAtTime(120, now + 0.52);
              const bg = c.createGain();
              bg.gain.setValueAtTime(0.001, now); bg.gain.linearRampToValueAtTime(0.09, now + 0.18); bg.gain.exponentialRampToValueAtTime(0.001, now + 0.54);
              bel.connect(lp).connect(bg).connect(this.ambienceGain); bel.start(now);
            } else if (step % 9 === 4 && Math.random() < 0.7) {
              const anv = c.createOscillator(); anv.type = 'triangle';
              anv.frequency.setValueAtTime(1180 + Math.random() * 140, now);
              anv.frequency.exponentialRampToValueAtTime(620, now + 0.14);
              const ag = c.createGain();
              ag.gain.setValueAtTime(0.045, now); ag.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
              anv.connect(ag).connect(this.ambienceGain); anv.start(now); anv.stop(now + 0.16);
            }
          } else if (bm === 'moon') {
            // Delicate glassy crystal chimes
            if (step % 5 === 2 && Math.random() < 0.65) {
              const chime = c.createOscillator(); chime.type = 'sine';
              const cf = [1318.5, 1568, 1975.5, 2349.3][(step + Math.floor(Math.random() * 3)) % 4];
              chime.frequency.setValueAtTime(cf, now);
              const cg = c.createGain();
              cg.gain.setValueAtTime(0.001, now); cg.gain.linearRampToValueAtTime(0.045, now + 0.03); cg.gain.exponentialRampToValueAtTime(0.001, now + 0.65);
              chime.connect(cg).connect(this.ambienceGain); chime.start(now); chime.stop(now + 0.68);
            }
          } else {
            // Palace: eerie reversed/distant echoes of other biomes (swell-in reverse chime / distant drip)
            if (step % 7 === 3) {
              const rev = c.createOscillator(); rev.type = 'sine';
              rev.frequency.setValueAtTime(520 + (step % 3) * 180, now);
              rev.frequency.exponentialRampToValueAtTime(880, now + 0.34);
              const rg = c.createGain();
              rg.gain.setValueAtTime(0.001, now); rg.gain.exponentialRampToValueAtTime(0.055, now + 0.30); rg.gain.linearRampToValueAtTime(0.001, now + 0.38);
              rev.connect(rg).connect(this.ambienceGain); rev.start(now); rev.stop(now + 0.40);
            }
          }
        }

        if (this.musicVol > 0.02 && this.calmMusicGain && this.tensionMusicGain) {
          const cfg = biomeMelodies[bm] ?? biomeMelodies.crypt;
          if (step % 2 === 0) {
            const freq = cfg.notes[(step / 2) % cfg.notes.length];
            const osc = c.createOscillator();
            osc.type = cfg.wave;
            osc.frequency.setValueAtTime(freq, now);
            const lp = c.createBiquadFilter();
            lp.type = 'lowpass'; lp.frequency.value = cfg.cutoff;
            const g = c.createGain();
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(bm === 'ember' ? 0.075 : 0.11, now + 0.08);
            g.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
            osc.connect(lp).connect(g).connect(this.calmMusicGain);
            osc.start(now); osc.stop(now + 1.1);
          }
          if (this.combatTension || this.bossActive) {
            const bFreq = cfg.bass[step % cfg.bass.length];
            const bOsc = c.createOscillator();
            bOsc.type = bm === 'moon' ? 'triangle' : 'sawtooth';
            bOsc.frequency.setValueAtTime(bFreq, now);
            const lp = c.createBiquadFilter();
            lp.type = 'lowpass'; lp.frequency.value = bm === 'ember' ? 300 : 240;
            const g = c.createGain();
            g.gain.setValueAtTime(0.001, now);
            g.gain.linearRampToValueAtTime(0.15, now + 0.03);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
            bOsc.connect(lp).connect(g).connect(this.tensionMusicGain);
            bOsc.start(now); bOsc.stop(now + 0.50);
          }
          // Dedicated Boss War-Drum Percussion Layer!
          if (this.bossActive) {
            const drum = c.createOscillator();
            drum.type = 'sine';
            drum.frequency.setValueAtTime(step % 2 === 0 ? 115 : 88, now);
            drum.frequency.exponentialRampToValueAtTime(34, now + 0.18);
            const dg = c.createGain();
            dg.gain.setValueAtTime(step % 2 === 0 ? 0.24 : 0.14, now);
            dg.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
            drum.connect(dg).connect(this.tensionMusicGain);
            drum.start(now); drum.stop(now + 0.21);
          }
        }
      }, 600);
    }
  }

  private getCtx(): AudioContext | null {
    if (!this.enabled || this.sfxVol <= 0.001) return null;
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

  step(surface: 'stone' | 'water' | 'grass' | 'iron' | 'marble' = 'stone', loud = false): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (loud) {
      // Loud Steps curse: heavy echoing stomp + resonant stone clank!
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.28, now);
      og.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(og).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.18);

      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.14);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(surface === 'water' ? 950 : surface === 'iron' ? 1200 : 620, now);
      filt.Q.value = 1.4;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
      src.start(now);
      return;
    }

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
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
      src.start(now);
      return;
    }

    if (surface === 'iron') {
      // 38. Forged iron plate step: crisp muted metallic tap + brief hollow ring!
      this.blip('triangle', 520 + Math.random() * 80, 220, 0.055, 0.06);
      this.hiss(1600, 900, 0.04, 0.05, 2.2);
      return;
    }

    if (surface === 'marble') {
      // 38. Polished marble step: crisp bright high-mid heel click!
      this.blip('sine', 1350 + Math.random() * 220, 740, 0.038, 0.045);
      this.hiss(2400, 1400, 0.032, 0.038, 2.8);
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
    src.start(now);

    // Subtle low weight-shift thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(115, now + 0.02);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.11, now + 0.02);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(og).connect(this.sfxOut(ctx));
    osc.start(now + 0.02);
    osc.stop(now + 0.20);
  }

  hitImpact(
    crit = false,
    dmgType: 'slash' | 'pierce' | 'crush' = 'slash',
    targetMat: 'blood' | 'bone' | 'stone' | 'metal' | 'water' | 'ash' | 'spark' = 'blood'
  ): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 37. Distinct Damage-Type × Target-Material Impact Acoustics!
    const osc = ctx.createOscillator();
    osc.type = dmgType === 'crush' ? 'sine' : 'triangle';
    const baseF = dmgType === 'crush' ? 120 : dmgType === 'pierce' ? 240 : 165;
    osc.frequency.setValueAtTime(crit ? baseF * 1.25 : baseF, now);
    osc.frequency.exponentialRampToValueAtTime(dmgType === 'crush' ? 32 : 48, now + (dmgType === 'crush' ? 0.16 : 0.11));
    const g = ctx.createGain();
    g.gain.setValueAtTime(crit ? 0.28 : (dmgType === 'crush' ? 0.26 : 0.19), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (dmgType === 'crush' ? 0.17 : 0.12));
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.18);

    // Weapon-type transient texture (Slash slice / Pierce snap / Crush crack)
    const noiseDur = dmgType === 'slash' ? 0.095 : dmgType === 'pierce' ? 0.045 : 0.08;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer(ctx, noiseDur);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    const freq0 = dmgType === 'slash' ? 2400 : dmgType === 'pierce' ? 3100 : 780;
    filt.frequency.setValueAtTime(crit ? freq0 * 1.2 : freq0, now);
    filt.Q.value = dmgType === 'pierce' ? 2.6 : 1.1;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(crit ? 0.22 : 0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + noiseDur);
    noise.connect(filt).connect(ng).connect(this.sfxOut(ctx));
    noise.start(now);

    // Target material overtone (bone clatter / stone crunch / metal ring / water splash)
    if (targetMat === 'bone') {
      this.blip('square', 720, 340, 0.05, 0.07);
      this.blip('square', 960, 460, 0.04, 0.05, 0.03);
    } else if (targetMat === 'stone') {
      this.hiss(900, 320, 0.09, 0.11, 1.3);
      this.blip('triangle', 260, 95, 0.07, 0.09);
    } else if (targetMat === 'metal') {
      this.blip('sine', 1420, 980, 0.16, 0.09);
      this.blip('triangle', 2140, 1680, 0.12, 0.05);
    } else if (targetMat === 'water') {
      this.hiss(1200, 480, 0.12, 0.11, 1.5);
    }

    // Resonant ping on critical/surprise hit!
    if (crit) {
      const ping = ctx.createOscillator();
      ping.type = 'sine';
      ping.frequency.setValueAtTime(980, now);
      ping.frequency.exponentialRampToValueAtTime(640, now + 0.16);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(0.14, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      ping.connect(pg).connect(this.sfxOut(ctx));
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
    osc.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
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
    click.connect(cg).connect(this.sfxOut(ctx));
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
    noise.connect(filt).connect(ng).connect(this.sfxOut(ctx));
    noise.start(tScrape);

    // 3. Solid iron lock-in ring
    const ring = ctx.createOscillator();
    ring.type = 'triangle';
    ring.frequency.setValueAtTime(240, tScrape + 0.08);
    ring.frequency.exponentialRampToValueAtTime(92, tScrape + 0.24);
    const rg = ctx.createGain();
    rg.gain.setValueAtTime(0.16, tScrape + 0.08);
    rg.gain.exponentialRampToValueAtTime(0.001, tScrape + 0.25);
    ring.connect(rg).connect(this.sfxOut(ctx));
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
    noise.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    noise.connect(filt).connect(ng).connect(this.sfxOut(ctx));
    noise.start(now);

    const clunk = ctx.createOscillator();
    clunk.type = 'triangle';
    clunk.frequency.setValueAtTime(115, now + 0.18);
    clunk.frequency.exponentialRampToValueAtTime(40, now + 0.30);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.18, now + 0.18);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    clunk.connect(cg).connect(this.sfxOut(ctx));
    clunk.start(now + 0.18);
    clunk.stop(now + 0.32);
  }

  /** Eerie dark dissonant chord + heavy iron lock snap when a cursed item binds to the hero! */
  curseEquip(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Hollow metallic shackle snap
    const snap = ctx.createOscillator();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(240, now);
    snap.frequency.exponentialRampToValueAtTime(64, now + 0.14);
    const sf = ctx.createBiquadFilter();
    sf.type = 'lowpass';
    sf.frequency.value = 720;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.20, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    snap.connect(sf).connect(sg).connect(this.sfxOut(ctx));
    snap.start(now);
    snap.stop(now + 0.17);

    // 2. Ominous descending tritone drone (curse whisper)
    for (const [freqStart, freqEnd, delay] of [[156, 110, 0.04], [220, 147, 0.08]] as const) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freqStart, now + delay);
      osc.frequency.exponentialRampToValueAtTime(freqEnd, now + delay + 0.52);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(0.14, now + delay + 0.09);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.54);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now + delay);
      osc.stop(now + delay + 0.55);
    }

    // 3. Soft dark bubbling murmur
    for (let i = 0; i < 4; i++) {
      const t0 = now + 0.12 + i * 0.085;
      const b = ctx.createOscillator();
      b.type = 'sine';
      b.frequency.setValueAtTime(180 + i * 35, t0);
      b.frequency.exponentialRampToValueAtTime(340 + i * 40, t0 + 0.06);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.06, t0);
      bg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.065);
      b.connect(bg).connect(this.sfxOut(ctx));
      b.start(t0);
      b.stop(t0 + 0.07);
    }
  }

  /** Clear purifying silver bell chime when a curse is lifted! */
  curseCleanse(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t0 = now + idx * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t0);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.34);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(t0);
      osc.stop(t0 + 0.36);
    });
  }

  /** Tangling thorny vine rustle + tight root snap when Vines curse triggers! */
  vineRoot(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Foliage/vine whip rustle
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.28);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1400, now);
    filt.frequency.exponentialRampToValueAtTime(480, now + 0.26);
    filt.Q.value = 2.4;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now);
    ng.gain.linearRampToValueAtTime(0.24, now + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
    src.start(now);

    // Tight woody snare bind thud
    const thud = ctx.createOscillator();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(130, now + 0.05);
    thud.frequency.exponentialRampToValueAtTime(46, now + 0.22);
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.22, now + 0.05);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    thud.connect(tg).connect(this.sfxOut(ctx));
    thud.start(now + 0.05);
    thud.stop(now + 0.25);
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
    osc.connect(filt).connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.17);
  }

  /** Locked / barred one-way shortcut door rattle: twin dull oak thuds + iron bolt clink! */
  doorLocked(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const off of [0, 0.085]) {
      const thud = ctx.createOscillator();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(off === 0 ? 118 : 102, now + off);
      thud.frequency.exponentialRampToValueAtTime(52, now + off + 0.075);
      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.18, now + off);
      tg.gain.exponentialRampToValueAtTime(0.001, now + off + 0.085);
      thud.connect(tg).connect(this.sfxOut(ctx));
      thud.start(now + off);
      thud.stop(now + off + 0.09);
    }
    // Iron deadbolt rattle clink
    const clink = ctx.createBufferSource();
    clink.buffer = this.noiseBuffer(ctx, 0.06);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1950, now + 0.03);
    bp.Q.value = 3.2;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.11, now + 0.03);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.10);
    clink.connect(bp).connect(cg).connect(this.sfxOut(ctx));
    clink.start(now + 0.03);
  }

  /** Wasted/cancelled unidentified scroll crumpling & burning into ash! */
  scrollBurn(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Quick paper crumple + flame whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.34);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(2400, now);
    bp.frequency.exponentialRampToValueAtTime(520, now + 0.32);
    bp.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.02, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.33);
    src.connect(bp).connect(g).connect(this.sfxOut(ctx));
    src.start(now);
    // Faint ember fizzle tail
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.06, now + 0.06);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.29);
    osc.connect(og).connect(this.sfxOut(ctx));
    osc.start(now + 0.06);
    osc.stop(now + 0.30);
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    click.connect(filt).connect(cg).connect(this.sfxOut(ctx));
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
    creak.connect(cFilt).connect(g).connect(this.sfxOut(ctx));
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
    hinge.connect(hFilt).connect(hg).connect(this.sfxOut(ctx));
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
    thud.connect(tg).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
    src.start(now);

    // Low ignition thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.22);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.18, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    osc.connect(og).connect(this.sfxOut(ctx));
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
    wind.connect(wFilt).connect(wg).connect(this.sfxOut(ctx));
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
    snow.connect(sFilt).connect(sg).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.18);
  }

  /** Süzülmüş gürültü: f0 → f1, [at] sn sonra başlar */
  private sweep(f0: number, f1: number, dur: number, peak: number, at = 0, q = 1.4, type: BiquadFilterType = 'bandpass'): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + at;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, dur + 0.02);
    const filt = ctx.createBiquadFilter();
    filt.type = type;
    filt.frequency.setValueAtTime(f0, now);
    filt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), now + dur);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(peak, now + dur * 0.28);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
    src.start(now);
  }

  /** Tek ton: f0 → f1 */
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, peak: number, at = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, now);
    g.gain.linearRampToValueAtTime(peak, now + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /** Silahı kılıfa koyma / çekme */
  sheathe(drawing = false): void {
    this.sweep(drawing ? 1100 : 2300, drawing ? 2600 : 900, 0.08, 0.035, 0, 3.2);
  }
  /** Kasırga: dönen kılıcın uğultusu */
  whirlHum(windup = false): void {
    if (windup) this.sweep(420, 260, 0.13, 0.05, 0, 1.1);
    const at = windup ? 0.13 : 0;
    this.sweep(300, 980, 0.12, 0.13, at, 2.2);
    this.sweep(940, 260, 0.13, 0.11, at + 0.09, 2.2);
    this.tone('triangle', 92, 128, 0.2, 0.06, at);
  }
  /** Kasırga sonu: uç taşa sürter */
  swordDrag(): void {
    this.sweep(2700, 1500, 0.17, 0.045, 0, 5);
    this.sweep(500, 240, 0.12, 0.05, 0.02, 1.2);
  }
  guardUp(spear: boolean): void {
    this.sweep(spear ? 260 : 1500, spear ? 150 : 2600, 0.14, 0.09, 0, 1.6);
    if (spear) this.tone('triangle', 130, 78, 0.10, 0.16, 0.12);
    else this.tone('triangle', 1650, 1900, 0.16, 0.025, 0.06);
  }
  parryClash(): void {
    this.sweep(4200, 2300, 0.16, 0.18, 0, 2.6);
    this.tone('square', 1240, 1180, 0.14, 0.05);
    this.tone('triangle', 2480, 2380, 0.30, 0.05, 0.01);
  }
  golemLift(): void { this.sweep(260, 520, 0.12, 0.05, 0, 1.2); }
  golemStep(wet = false): void {
    this.tone('sine', 78, 32, 0.20, 0.34);
    this.sweep(wet ? 900 : 420, wet ? 260 : 110, wet ? 0.26 : 0.15, 0.20, 0, 0.8, 'lowpass');
    this.sweep(1500, 700, 0.09, 0.05, 0.035, 1.6);
  }
  paperBurn(): void {
    this.sweep(900, 2600, 0.30, 0.10, 0, 0.8);
    for (let i = 0; i < 6; i++) this.sweep(2400 + (i * 977) % 2200, 1400, 0.03, 0.10, 0.05 + i * 0.09 + (i % 2) * 0.03, 2.5);
    this.sweep(1400, 380, 0.45, 0.06, 0.45, 0.8);
  }
  gateOpen(id: TrialId): void {
    if (id === 'barricade') {
      this.paperBurn();
      for (const [at, f] of [[0.48, 170], [0.60, 130], [0.74, 105]] as const) { this.tone('triangle', f, f * 0.55, 0.12, 0.16, at); this.sweep(700, 200, 0.10, 0.12, at, 0.9, 'lowpass'); }
    } else if (id === 'flame') {
      this.sweep(5200, 900, 0.70, 0.16, 0, 0.7);
      this.sweep(420, 90, 0.40, 0.10, 0, 0.8, 'lowpass');
    } else if (id === 'chasm') {
      this.sweep(150, 380, 0.75, 0.24, 0, 1.1, 'lowpass'); this.sweep(1300, 700, 0.60, 0.05, 0.05, 1.6);
      this.tone('sine', 78, 40, 0.30, 0.32, 0.68); this.sweep(900, 260, 0.22, 0.10, 0.70, 0.8);
    } else if (id === 'flood') {
      this.sweep(900, 180, 1.10, 0.20, 0, 0.8, 'lowpass'); this.sweep(2400, 700, 0.90, 0.05, 0.08, 1.1);
      for (let i = 0; i < 6; i++) this.tone('sine', 150 + ((i * 67) % 120), 320 + ((i * 91) % 180), 0.10, 0.07, 0.35 + i * 0.13);
    } else if (id === 'eye') {
      this.tone('sine', 210, 120, 0.22, 0.10); this.sweep(420, 260, 0.16, 0.10, 0, 1.6, 'lowpass');
      this.sweep(240, 460, 0.42, 0.18, 0.20, 1.2, 'lowpass'); this.tone('sine', 84, 46, 0.18, 0.20, 0.60);
    } else {
      if (id === 'twin') [988, 1319, 1976].forEach((f, i) => this.tone('sine', f, f, 0.6 - i * 0.1, 0.06, i * 0.06));
      if (id === 'memory') [523, 659, 784, 1047].forEach((f, i) => this.tone('triangle', f, f, 0.5, 0.06, i * 0.07));
      if (id === 'mirror') { this.tone('sine', 1318, 1318, 0.7, 0.07); this.tone('sine', 1976, 1976, 0.5, 0.04, 0.05); }
      for (let i = 0; i < 5; i++) { this.tone('square', 190 + i * 14, 120, 0.05, 0.035, i * 0.09); this.sweep(1900, 700, 0.05, 0.07, i * 0.09, 2.2); }
      this.tone('sine', 88, 46, 0.20, 0.24, 0.48);
    }
  }
  keyTurn(open = false): void {
    this.sweep(2600, 1700, 0.05, 0.08, 0, 4);
    for (const at of open ? [0.10] : [0.13, 0.20]) { this.tone('square', 420, 210, 0.04, 0.06, at); this.sweep(3400, 1500, 0.04, 0.10, at, 3); }
    this.tone('triangle', open ? 190 : 150, 80, 0.09, 0.16, open ? 0.12 : 0.22);
  }
  doorBash(): void {
    this.tone('triangle', 150, 58, 0.16, 0.30);
    this.sweep(900, 220, 0.12, 0.22, 0, 0.9, 'lowpass');
    this.sweep(2400, 1200, 0.06, 0.05, 0.05, 4);
  }
  stoneGrind(): void { this.sweep(260, 420, 0.30, 0.20, 0, 1.2, 'lowpass'); this.sweep(1500, 800, 0.22, 0.05, 0.04, 2); }
  /** Levha kıpırdar ama çökmez */
  plateTick(): void { this.tone('triangle', 260, 170, 0.06, 0.12); this.tone('triangle', 200, 230, 0.05, 0.08, 0.2); }
  rubbleHit(): void { this.tone('triangle', 210, 90, 0.10, 0.16); for (let i = 0; i < 3; i++) this.sweep(1700 - i * 260, 700, 0.05, 0.10, i * 0.05, 1.8); }
  grassRustle(): void { this.sweep(3600, 5200, 0.16, 0.05, 0, 0.8); this.sweep(4200, 2800, 0.18, 0.045, 0.11, 0.8); }
  gateClose(): void {
    this.sweep(1500, 500, 0.18, 0.10, 0, 1.6);
    this.tone('sine', 110, 40, 0.24, 0.30, 0.20);
    this.sweep(2600, 900, 0.10, 0.10, 0.20, 2.5);
  }
  waterSplash(): void { this.sweep(1500, 320, 0.30, 0.22, 0, 0.7, 'lowpass'); this.sweep(4200, 1600, 0.26, 0.06, 0.02, 0.8); for (let i = 0; i < 4; i++) this.tone('sine', 260 + i * 70, 520 + i * 60, 0.07, 0.06, 0.14 + i * 0.07); }
  valveTurn(): void {
    for (let i = 0; i < 4; i++) { this.sweep(1300 - i * 90, 620, 0.12, 0.10, i * 0.14, 5); this.tone('sawtooth', 118 + i * 9, 92, 0.11, 0.05, i * 0.14); }
    this.tone('triangle', 170, 74, 0.10, 0.20, 0.58);
  }
  castPour(): void {
    this.sweep(300, 760, 0.50, 0.16, 0, 0.8, 'lowpass');
    this.sweep(5200, 2400, 0.70, 0.13, 0.52, 0.8);
    this.tone('triangle', 720, 690, 0.30, 0.10, 0.88); this.tone('sine', 1440, 1400, 0.40, 0.05, 0.88);
  }
  /** Anı yolunun adımları: her adım bir ses yukarı */
  memoryNote(i: number): void {
    const f = [392, 440, 523, 587, 659, 784, 880, 1047][Math.max(0, Math.min(7, i))];
    this.tone('sine', f, f, 0.42, 0.11); this.tone('triangle', f * 2, f * 2, 0.20, 0.03, 0.02);
  }
  memoryBreak(): void { [523, 440, 330, 233].forEach((f, i) => this.tone('triangle', f, f * 0.86, 0.20, 0.09, i * 0.07)); this.sweep(3400, 900, 0.32, 0.09, 0, 1.4); }
  twinGlass(on: boolean): void { (on ? [1175, 1568, 2093] : [1760, 1319, 988]).forEach((f, i) => this.tone('sine', f, f, 0.30, 0.045, i * 0.05)); this.sweep(on ? 2600 : 4800, on ? 5600 : 1800, 0.22, 0.035, 0, 2); }
  mirrorTurn(): void { this.sweep(520, 340, 0.20, 0.12, 0, 1.6, 'lowpass'); this.tone('triangle', 300, 190, 0.07, 0.08, 0.17); this.tone('sine', 1568, 1500, 0.22, 0.035, 0.19); }
  oilSplat(): void {
    this.sweep(620, 170, 0.22, 0.24, 0, 0.9, 'lowpass');
    for (let i = 0; i < 4; i++) this.tone('sine', 190 - i * 18, 90, 0.09, 0.09, 0.08 + i * 0.07);
  }
  acidSizzle(long: boolean): void {
    this.sweep(3800, 2200, long ? 1.1 : 0.55, 0.12, 0, 0.8);
    for (let i = 0; i < (long ? 9 : 5); i++) this.tone('sine', 420 + ((i * 197) % 300), 760 + ((i * 131) % 260), 0.06, 0.05, 0.05 + i * 0.09);
    if (long) { this.tone('triangle', 260, 96, 0.30, 0.14, 0.75); this.sweep(1400, 500, 0.16, 0.10, 0.80, 2); }
  }
  smokePuff(): void { this.sweep(900, 220, 0.55, 0.20, 0, 0.6, 'lowpass'); this.sweep(2200, 800, 0.40, 0.05, 0.06, 0.7); }
  rainStart(): void { this.tone('sine', 74, 38, 0.70, 0.20, 0.02); this.sweep(260, 90, 0.80, 0.16, 0.04, 0.7, 'lowpass'); this.sweep(1600, 4200, 0.50, 0.05, 0.10, 0.6); }
  waterSpray(): void { this.sweep(700, 2600, 0.26, 0.13, 0, 0.8); this.sweep(3000, 1500, 0.34, 0.08, 0.20, 0.7); for (let i = 0; i < 4; i++) this.tone('sine', 900 + i * 170, 520, 0.05, 0.04, 0.26 + i * 0.05); }
  levitate(): void { this.sweep(260, 1100, 0.50, 0.09, 0, 1.1); for (const [f, at] of [[392, 0], [494, 0.09], [659, 0.18]] as const) this.tone('sine', f, f * 1.02, 0.42, 0.05, at); }
  lightBounce(): void { this.tone('sine', 2093, 2093, 0.34, 0.07); this.tone('triangle', 3136, 3100, 0.20, 0.035, 0.03); this.sweep(3000, 5200, 0.12, 0.06, 0, 2); }
  /** Havada bir kare: ayak sesi yerine ince bir hava akışı */
  airGlide(): void { this.sweep(420, 760, 0.30, 0.05, 0, 0.7); this.sweep(900, 520, 0.26, 0.025, 0.06, 0.9); }
  fallAway(): void { this.sweep(1200, 160, 0.70, 0.16, 0, 0.8); this.tone('sine', 330, 70, 0.70, 0.08); }
  /** Aşağıdan gelen boğuk çarpma; sağ kaldıysa ardından homurtu */
  farThud(alive: boolean): void {
    this.tone('sine', 82, 34, 0.42, 0.20); this.sweep(420, 90, 0.36, 0.12, 0, 0.7, 'lowpass');
    if (alive) { this.tone('sawtooth', 112, 78, 0.52, 0.035, 0.38); this.sweep(260, 170, 0.5, 0.05, 0.38, 1.6); }
  }
  floorCrack(): void { for (let i = 0; i < 4; i++) this.sweep(2100 - i * 330, 800, 0.045, 0.10, i * 0.055, 2.0); this.tone('triangle', 150, 96, 0.16, 0.07, 0.02); }
  floorCollapse(): void { this.tone('sine', 120, 38, 0.55, 0.24); this.sweep(900, 110, 0.60, 0.20, 0, 0.7, 'lowpass'); for (let i = 0; i < 5; i++) this.sweep(1500 - i * 190, 420, 0.07, 0.08, 0.05 + i * 0.075, 1.6); }
  /** Oluktaki taş: ağır sürtünme, iki tok vuruş */
  wellRoll(): void { this.sweep(180, 330, 0.36, 0.26, 0, 1.0, 'lowpass'); this.sweep(1200, 620, 0.26, 0.05, 0.03, 1.8); this.tone('sine', 74, 50, 0.14, 0.16, 0.02); this.tone('sine', 66, 44, 0.16, 0.18, 0.24); }
  /** Taş dibe oturur: boğuk gümbürtü ve yankısı */
  wellBoom(): void { this.tone('sine', 70, 28, 0.62, 0.34); this.sweep(380, 70, 0.52, 0.20, 0, 0.7, 'lowpass'); this.tone('sine', 62, 30, 0.44, 0.10, 0.28); this.sweep(900, 300, 0.16, 0.05, 0.08, 1.4); }
  /** Karanlık kat: bir esinti, uzakta sönen meşaleler */
  lightsOut(): void { this.sweep(620, 130, 1.10, 0.13, 0, 0.7); for (let i = 0; i < 3; i++) this.sweep(3600, 1100, 0.16, 0.04 - i * 0.008, 0.18 + i * 0.24, 0.8); this.tone('sine', 98, 58, 1.0, 0.07, 0.3); }
  /** Su basmış kat: kıyıya vuran ağır su, damlalar */
  floodFloor(): void { this.sweep(260, 620, 0.55, 0.16, 0, 0.7, 'lowpass'); this.sweep(640, 200, 0.75, 0.14, 0.5, 0.7, 'lowpass'); for (let i = 0; i < 4; i++) this.tone('sine', 520 + ((i * 173) % 260), 880 + ((i * 97) % 220), 0.07, 0.045, 0.7 + i * 0.19); }
  torchCatch(v = 1): void { this.sweep(500, 1900, 0.22, 0.13 * v, 0, 0.7); this.sweep(300, 180, 0.40, 0.10 * v, 0.08, 0.8, 'lowpass'); for (let i = 0; i < 3; i++) this.sweep(2600 + i * 400, 1500, 0.025, 0.06 * v, 0.12 + i * 0.07, 2.4); }
  torchHiss(): void { this.sweep(5200, 1700, 0.50, 0.11, 0, 0.8); this.tone('sine', 190, 90, 0.18, 0.05); }
  greatLight(): void { this.tone('sine', 92, 58, 0.70, 0.20); this.sweep(240, 1300, 0.55, 0.20, 0, 0.7); this.sweep(420, 210, 0.95, 0.14, 0.35, 0.8, 'lowpass'); for (let i = 0; i < 6; i++) this.sweep(2300 + ((i * 710) % 1500), 1200, 0.03, 0.06, 0.2 + i * 0.11, 2.4); }
  /** Zincir gerilir, tunç kapak kopar */
  plugPull(): void { for (let i = 0; i < 4; i++) { this.tone('square', 640 - i * 50, 420, 0.03, 0.03, i * 0.07); this.sweep(3200, 1800, 0.03, 0.06, i * 0.07, 4); } this.tone('triangle', 196, 88, 0.22, 0.22, 0.34); this.sweep(900, 240, 0.20, 0.16, 0.36, 0.8, 'lowpass'); }
  floorDrain(dur: number): void { this.sweep(720, 150, dur, 0.24, 0, 0.7, 'lowpass'); this.sweep(2200, 620, dur * 0.9, 0.05, 0.06, 1); for (let i = 0; i < 7; i++) this.tone('sine', 140 + ((i * 67) % 120), 330 + ((i * 91) % 180), 0.10, 0.07, dur * (0.4 + i * 0.1)); }
  clanOath(): void { for (const d of [0, 0.34]) { this.tone('sine', 92, 40, 0.5, 0.30, d); this.sweep(300, 90, 0.3, 0.14, d, 0.7, 'lowpass'); } [196, 294, 392].forEach((f, i) => this.tone('triangle', f, f, 1.1, 0.07, 0.42 + i * 0.05)); }
  clanLeave(): void { this.sweep(1500, 220, 0.7, 0.13, 0, 0.8); this.tone('triangle', 220, 131, 0.6, 0.06, 0.06); }
  clanDone(proper: boolean): void { (proper ? [294, 392, 494, 587] : [294, 392]).forEach((f, i) => { this.tone('triangle', f, f, 0.5, 0.10, i * 0.11); this.tone('sine', f / 2, f / 2, 0.5, 0.08, i * 0.11); }); this.tone('sine', 98, 46, 0.4, 0.2); }
  bannerPlant(): void { this.tone('sine', 128, 44, 0.32, 0.32); this.sweep(900, 240, 0.12, 0.18, 0, 1); this.sweep(500, 1500, 0.28, 0.07, 0.16, 0.8); }
  sealWake(n: number): void { const b = [392, 494, 587][Math.min(2, n - 1)]; [b, b * 1.5, b * 2].forEach((f, i) => this.tone('sine', f, f * 1.01, 0.8 - i * 0.12, 0.09 - i * 0.02, i * 0.06)); this.tone('sine', 110, 82, 0.4, 0.14); }
  strongbox(): void { for (let i = 0; i < 3; i++) this.sweep(2600 - i * 300, 1500, 0.03, 0.12, i * 0.07, 3); this.tone('sawtooth', 130, 210, 0.34, 0.04, 0.2); this.tone('triangle', 180, 90, 0.16, 0.16, 0.5); }
  clanBlast(el: MagicElement): void { this.tone('sine', 150, 46, 0.3, 0.24); if (el === 'electric') { this.tone('square', 1700, 210, 0.13, 0.06); this.sweep(4200, 1200, 0.16, 0.13, 0, 1.2); } else if (el === 'water') this.sweep(420, 1900, 0.32, 0.16, 0, 0.8); else this.sweep(1100, 190, 0.38, 0.18, 0, 0.7); }
  clanBlink(): void { this.tone('sine', 1175, 392, 0.2, 0.07); this.tone('sine', 523, 1397, 0.2, 0.07, 0.24); this.sweep(2400, 900, 0.2, 0.05, 0, 1.4); }
  clanVeil(show: boolean): void { if (show) { this.sweep(420, 1500, 0.2, 0.12, 0, 0.9); this.tone('triangle', 330, 196, 0.16, 0.05); } else this.sweep(1300, 260, 0.36, 0.08, 0, 0.8); }
  shieldClang(hit: boolean, broken: boolean): void {
    if (!hit) { this.tone('triangle', 240, 180, 0.09, 0.09); this.sweep(1500, 900, 0.05, 0.05, 0, 1.6); return; }
    this.tone('triangle', broken ? 420 : 620, broken ? 130 : 520, broken ? 0.3 : 0.22, 0.14); this.tone('sine', 1480, 1390, 0.26, 0.05); this.sweep(3200, 1500, 0.06, 0.14, 0, 1.6);
    if (broken) this.sweep(900, 200, 0.24, 0.14, 0.05, 0.8);
  }
  standFast(): void { this.tone('sine', 82, 82, 0.8, 0.26); this.tone('triangle', 164, 246, 0.5, 0.12, 0.04); this.tone('sine', 1319, 1319, 0.7, 0.05, 0.12); this.sweep(2200, 1100, 0.1, 0.14, 0, 1.4); }
  landHard(): void { this.tone('sine', 104, 36, 0.30, 0.40); this.sweep(700, 120, 0.24, 0.26, 0, 0.8, 'lowpass'); for (let i = 0; i < 3; i++) this.sweep(1500 - i * 240, 700, 0.05, 0.06, 0.12 + i * 0.07, 1.8); }
  flashScroll(): void { this.sweep(1200, 6400, 0.10, 0.16, 0, 0.7); this.tone('sine', 1760, 1700, 0.70, 0.07, 0.02); this.sweep(5200, 1800, 0.50, 0.06, 0.08, 0.7); }
  awakenHorn(): void { this.tone('sawtooth', 87, 92, 1.0, 0.09); this.tone('triangle', 131, 139, 1.0, 0.13, 0.03); this.sweep(200, 420, 0.90, 0.10, 0, 0.9, 'lowpass'); }
  mapReveal(): void { this.sweep(1500, 3200, 0.22, 0.06, 0, 0.8); [523, 659, 784, 1046].forEach((f, i) => this.tone('triangle', f, f, 0.32, 0.055, 0.08 + i * 0.10)); }
  itemMorph(): void { this.tone('sine', 520, 260, 0.26, 0.07); this.tone('sine', 300, 880, 0.30, 0.08, 0.24); this.tone('triangle', 1318, 1318, 0.40, 0.045, 0.46); }
  cookSizzle(): void {
    for (const [at, v] of [[0.34, 0.13], [0.46, 0.10], [0.62, 0.07]] as const) this.sweep(5200, 3000, 0.42, v, at, 0.7);
    for (let i = 0; i < 6; i++) this.sweep(2600 + (i * 731) % 1800, 1500, 0.035, 0.07, 0.40 + i * 0.075, 2.4);
    this.tone('triangle', 523, 523, 0.26, 0.05, 0.86); this.tone('triangle', 784, 784, 0.34, 0.05, 0.96);
  }
  campDouse(): void { this.sweep(4600, 900, 0.70, 0.18, 0, 0.7); this.tone('sine', 150, 60, 0.40, 0.08); }
  campLight(): void { this.sweep(300, 1500, 0.34, 0.16, 0, 0.7); for (let i = 0; i < 4; i++) this.sweep(2200 + i * 340, 1200, 0.04, 0.07, 0.16 + i * 0.07, 2.2); }
  /** Günlüğe yeni sayfa: kalem sürtünür, iki yumuşak çan */
  loreFound(): void { this.sweep(1800, 3400, 0.16, 0.06, 0, 0.9); this.sweep(3000, 1900, 0.14, 0.05, 0.16, 0.9); this.tone('triangle', 587, 587, 0.46, 0.07, 0.24); this.tone('triangle', 880, 880, 0.62, 0.07, 0.38); this.tone('sine', 1760, 1760, 0.40, 0.02, 0.38); }
  private rainNode: { src: AudioBufferSourceNode; gain: GainNode; level: number } | null = null;
  /** Yağmurun sürekli sesi: 0 sessiz, 1 tam içinde. Yumuşak açılır, yumuşak kapanır. */
  rainBed(level: number): void {
    const want = Math.round(level * 10) / 10;
    if (!this.rainNode && want <= 0) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    if (!this.rainNode) {
      const src = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), lp = ctx.createBiquadFilter(), gain = ctx.createGain();
      src.buffer = this.noiseBuffer(ctx, 2); src.loop = true;
      hp.type = 'highpass'; hp.frequency.value = 900; lp.type = 'lowpass'; lp.frequency.value = 5200;
      gain.gain.value = 0;
      src.connect(hp).connect(lp).connect(gain).connect(this.sfxOut(ctx));
      src.start();
      this.rainNode = { src, gain, level: 0 };
    }
    const n = this.rainNode;
    if (n.level === want) return;
    n.level = want;
    n.gain.gain.cancelScheduledValues(ctx.currentTime);
    n.gain.gain.setTargetAtTime(want * 0.075, ctx.currentTime, 0.35);
    if (want <= 0) { n.src.stop(ctx.currentTime + 2); this.rainNode = null; }
  }
  leverPull(): void {
    this.sweep(900, 420, 0.14, 0.09, 0, 2);
    this.tone('triangle', 240, 95, 0.10, 0.18, 0.14);
  }
  runeTouch(rune: number): void {
    const f = [392, 440, 523, 587, 659][rune] ?? 440;
    this.tone('sine', f, f, 0.40, 0.14); this.tone('triangle', f * 2, f * 2, 0.24, 0.05, 0.03);
  }
  /** Yanlış rün: taş uğuldayarak dolar, akım boşalır, taş cızırdayarak söner */
  runeShock(hard: number): void {
    this.tone('sawtooth', 70, 190 + 60 * hard, 0.32, 0.07 + 0.03 * hard);
    this.sweep(500, 2400, 0.30, 0.06, 0.02, 4);
    this.sweep(5200, 700, 0.16, 0.20 + 0.10 * hard, 0.31, 0.9);
    this.tone('square', 220, 48, 0.18, 0.09 + 0.05 * hard, 0.31);
    this.tone('sine', 88, 34, 0.30, 0.16 + 0.14 * hard, 0.32);
    this.sweep(3000, 900, 0.46, 0.05, 0.42, 5);
  }
  glassFreeze(): void {
    this.sweep(3200, 5200, 0.34, 0.06, 0, 5);
    for (let i = 0; i < 3; i++) this.tone('triangle', 2600 + i * 540, 2300 + i * 500, 0.05, 0.05, 0.18 + i * 0.07);
  }
  daggerFly(): void { this.sweep(1800, 3400, 0.11, 0.09, 0, 3); }
  bowDraw(): void { this.sweep(240, 520, 0.18, 0.05, 0, 6); }
  volleyLoose(): void { for (let i = 0; i < 3; i++) this.sweep(900 + i * 160, 2600, 0.09, 0.10, i * 0.018, 1.8); }
  quakeSlam(): void {
    this.tone('sine', 92, 34, 0.42, 0.42);
    this.sweep(520, 90, 0.36, 0.26, 0, 0.7, 'lowpass');
    this.sweep(1600, 500, 0.22, 0.08, 0.05, 1.1);
  }
  armorCrunch(): void {
    this.sweep(2600, 700, 0.16, 0.17, 0, 1.4);
    this.tone('square', 310, 150, 0.12, 0.07);
    this.sweep(3600, 2400, 0.12, 0.05, 0.10, 3);
  }
  woodSplit(): void {
    this.sweep(1100, 260, 0.14, 0.26, 0, 0.9);
    this.tone('triangle', 180, 70, 0.16, 0.24);
    for (let i = 0; i < 4; i++) this.sweep(1500 + i * 220, 700, 0.05, 0.08, 0.07 + i * 0.05, 2);
  }
  /** Kömürleşmiş tahtalar yere yığılır */
  woodCollapse(): void {
    for (let i = 0; i < 5; i++) this.sweep(1300 - i * 150, 520, 0.05, 0.07, i * 0.07, 2);
    this.tone('triangle', 130, 52, 0.20, 0.22, 0.30);
    this.sweep(700, 180, 0.30, 0.16, 0.28, 0.8, 'lowpass');
  }
  /** Kafes patlar: demir çubuklar savrulur */
  cageBurst(): void {
    this.tone('sine', 120, 42, 0.22, 0.28);
    [1240, 860, 1560, 690, 1080].forEach((f, i) => { this.tone('triangle', f, f * 0.55, 0.16, 0.11, i * 0.055); this.tone('sine', f * 2.1, f * 1.9, 0.20, 0.04, i * 0.055 + 0.01); });
    this.sweep(3400, 700, 0.30, 0.16, 0, 1.1);
    for (const at of [0.36, 0.46, 0.55]) this.tone('triangle', 980 - at * 600, 430, 0.08, 0.08, at);
  }
  /** Kilit açılır, kafes zinciriyle tavana çekilir */
  cageLift(): void {
    this.tone('triangle', 1500, 900, 0.05, 0.12); this.tone('triangle', 620, 380, 0.08, 0.12, 0.06);
    for (let i = 0; i < 9; i++) this.tone('triangle', 940 + (i % 2) * 220, 620, 0.045, 0.07, 0.14 + i * 0.075);
    this.sweep(520, 260, 0.6, 0.05, 0.14, 5);
  }
  /** Sakin kızar: tüccar bağırıp çantasına davranır, esir böğürür, elçi silahını çeker */
  folkMad(kind: string): void {
    if (kind === 'merchant') { this.tone('sawtooth', 150, 230, 0.16, 0.08); this.tone('sawtooth', 210, 130, 0.18, 0.07, 0.14); for (const at of [0.30, 0.36, 0.43]) this.tone('sine', 1900 + at * 900, 1700, 0.06, 0.05, at); }
    else if (kind === 'prisoner') { this.tone('sawtooth', 96, 190, 0.24, 0.10); this.tone('sawtooth', 180, 84, 0.34, 0.08, 0.2); }
    else if (kind === 'clan_adept') { this.tone('sine', 300, 820, 0.30, 0.09); this.sweep(700, 2600, 0.30, 0.06, 0, 2); }
    else if (kind !== 'weapon_master') { this.sweep(1500, 4600, 0.20, 0.13, 0.12, 2.2); this.tone('triangle', 2100, 2500, 0.18, 0.05, 0.16); this.tone('sawtooth', 130, 90, 0.16, 0.06); }
  }
  coinSpill(): void {
    [2100, 2500, 1900, 2750, 2300, 2050].forEach((f, i) => { this.tone('triangle', f, f * 0.9, 0.09, 0.07, i * 0.045); this.tone('sine', f * 1.5, f * 1.46, 0.10, 0.03, i * 0.045); });
  }
  /** Ağır sopa yere iner */
  staffSlam(): void {
    this.tone('sine', 104, 36, 0.20, 0.30);
    this.tone('triangle', 330, 120, 0.08, 0.16);
    this.sweep(1500, 300, 0.16, 0.16, 0, 0.9, 'lowpass');
  }
  manaPull(): void {
    this.tone('sine', 420, 980, 0.30, 0.07);
    this.sweep(700, 2200, 0.28, 0.04, 0.02, 3);
  }
  staffOverflow(): void {
    this.tone('triangle', 120, 72, 0.14, 0.18);
    this.tone('sine', 523, 1046, 0.42, 0.06, 0.03);
    this.tone('sine', 784, 1568, 0.46, 0.04, 0.10);
  }
  /** Silah kazana, köze, suya ya da taşa değer */
  dipWeapon(oil: 'venom' | 'ember' | 'moon' | 'blood'): void {
    if (oil === 'ember') {
      this.sweep(3200, 1200, 0.34, 0.11, 0, 0.9);
      this.sweep(700, 240, 0.22, 0.07, 0.02, 1.1, 'lowpass');
    } else if (oil === 'blood') {
      this.sweep(1500, 620, 0.26, 0.09, 0, 3.2);
      this.tone('sine', 74, 48, 0.20, 0.20, 0.04);
      this.tone('sine', 68, 44, 0.18, 0.14, 0.24);
    } else {
      this.sweep(420, 1100, 0.10, 0.12, 0, 1.6);
      this.tone('sine', 210, 520, 0.09, 0.10, 0.03);
      this.tone('sine', 330, oil === 'venom' ? 180 : 760, 0.12, 0.07, 0.14);
      if (oil === 'venom') this.tone('sine', 150, 290, 0.08, 0.08, 0.24);
    }
  }
  dipDone(oil: 'venom' | 'ember' | 'moon' | 'blood'): void {
    const f = { venom: 392, ember: 494, moon: 784, blood: 262 }[oil];
    this.tone('triangle', f, f, 0.26, 0.06);
    this.tone('sine', f * 1.5, f * 1.5, 0.34, 0.05, 0.08);
  }
  oilProc(oil: 'venom' | 'ember' | 'moon' | 'blood'): void {
    if (oil === 'venom') this.sweep(900, 420, 0.09, 0.05, 0.02, 2);
    else if (oil === 'ember') this.sweep(2600, 900, 0.16, 0.06, 0.01, 1);
    else if (oil === 'moon') this.tone('sine', 1180, 1560, 0.16, 0.035, 0.01);
    else this.tone('sine', 96, 58, 0.20, 0.10, 0.06);
  }
  spearRise(): void {
    this.tone('triangle', 172, 236, 0.13, 0.05);
    this.sweep(520, 1100, 0.15, 0.05, 0.02, 1.2);
  }
  spearSlam(): void {
    this.sweep(1300, 280, 0.09, 0.15, 0, 1.1);
    this.tone('sine', 138, 46, 0.18, 0.24, 0.05);
    this.sweep(700, 160, 0.12, 0.09, 0.06, 0.8, 'lowpass');
  }
  axeWind(): void {
    this.sweep(300, 720, 0.19, 0.05, 0, 1.1);
  }
  axeBite(): void {
    this.tone('sine', 156, 50, 0.16, 0.24);
    this.sweep(1700, 420, 0.08, 0.15, 0, 0.9);
    this.tone('square', 98, 62, 0.05, 0.05);
  }
  axePull(): void {
    this.sweep(420, 1500, 0.12, 0.08, 0, 1.8);
    this.sweep(300, 180, 0.14, 0.07, 0.05, 0.9, 'lowpass');
  }
  fistBody(): void {
    this.tone('sine', 128, 40, 0.2, 0.3);
    this.sweep(900, 200, 0.07, 0.17, 0, 0.8, 'lowpass');
  }
  /** Yere yakın kayış: kumaş hışırtısı */
  cloakRush(): void {
    this.sweep(520, 1500, 0.09, 0.075, 0, 0.9);
    this.sweep(1400, 460, 0.09, 0.06, 0.08, 0.9);
  }
  backStab(): void {
    this.sweep(3200, 900, 0.05, 0.12, 0, 1.6);
    this.tone('sine', 176, 70, 0.1, 0.17, 0.015);
  }
  /** Ayak sürüme, taş üstünde kayış */
  skid(): void {
    this.sweep(760, 320, 0.16, 0.07, 0, 0.8);
  }
  /** Golem'e yapışan tek taş */
  stoneSet(i = 0): void {
    this.tone('sine', 128 + i * 9, 58 + i * 5, 0.1, 0.17);
    this.sweep(820, 260, 0.06, 0.09, 0, 0.8);
  }
  /** Üç büyü birleşir */
  masteryOpen(): void { [523, 659, 784, 1047].forEach((f, i) => { this.tone('sine', f, f, 0.5 - i * 0.04, 0.10, i * 0.07); this.tone('triangle', f * 2, f * 2, 0.22, 0.03, i * 0.07); }); }
  iceSpread(): void {
    this.sweep(1800, 6200, 0.45, 0.08, 0, 1.6);
    for (let i = 0; i < 7; i++) this.tone('triangle', 2100 + ((i * 733) % 1700), 1700 + ((i * 419) % 1300), 0.05, 0.05, 0.04 + i * 0.055);
  }
  rampartRise(): void {
    this.sweep(140, 420, 0.42, 0.30, 0, 0.8, 'lowpass');
    this.tone('sine', 46, 78, 0.36, 0.30);
    this.sweep(1700, 700, 0.30, 0.07, 0.08, 1.2);
    this.tone('sine', 96, 38, 0.20, 0.28, 0.32);
  }
  rampartCrumble(): void {
    this.sweep(460, 130, 0.50, 0.20, 0, 0.8, 'lowpass');
    for (let i = 0; i < 5; i++) this.sweep(1500 - i * 180, 520, 0.06, 0.07, 0.08 + i * 0.08, 1.6);
    this.tone('sine', 82, 36, 0.22, 0.18, 0.36);
  }
  windCoil(): void { this.sweep(260, 1500, 0.34, 0.12, 0, 1.4); this.sweep(1500, 420, 0.42, 0.10, 0.28, 1.2); }
  windTurn(): void { this.sweep(700, 2400, 0.11, 0.13, 0, 2); this.sweep(2400, 900, 0.14, 0.10, 0.09, 2); }
  rodPlant(): void {
    this.tone('sine', 150, 46, 0.18, 0.30);
    this.tone('triangle', 1180, 1120, 0.42, 0.10, 0.01);
    this.tone('triangle', 1770, 1700, 0.28, 0.05, 0.01);
    this.sweep(3400, 1500, 0.10, 0.10, 0.05, 3);
  }
  /** Suret belirir; hit: üstüne darbe iner */
  decoyChime(hit = false): void {
    if (hit) { this.tone('sine', 1320, 1240, 0.16, 0.09); this.sweep(3000, 1800, 0.08, 0.06, 0, 2); return; }
    [784, 988, 1319].forEach((f, i) => this.tone('sine', f, f, 0.34, 0.07, 0.06 + i * 0.06));
  }
  decoyBreak(): void {
    this.sweep(4200, 1300, 0.26, 0.12, 0, 1.2);
    for (let i = 0; i < 5; i++) this.tone('sine', 1900 - i * 210, 1500 - i * 180, 0.12, 0.06, i * 0.035);
  }
  soulBind(): void { this.tone('sine', 110, 82, 0.55, 0.16); this.tone('sine', 116, 87, 0.55, 0.14); this.sweep(900, 240, 0.40, 0.07, 0.05, 2.4); }
  soulPain(): void { this.tone('sine', 330, 140, 0.20, 0.14); this.tone('triangle', 248, 104, 0.18, 0.07, 0.02); }
  boulderCrack(): void {
    this.tone('sine', 120, 38, 0.22, 0.26);
    this.sweep(1500, 240, 0.16, 0.17, 0, 0.7);
    this.sweep(2600, 900, 0.10, 0.06, 0.09, 1.4);
    this.sweep(1900, 700, 0.09, 0.05, 0.17, 1.6);
  }
  /** Savrulan kemikler */
  sweepBones(): void {
    for (let i = 0; i < 4; i++) this.tone('triangle', 900 - i * 90, 620 - i * 60, 0.04, 0.06, i * 0.03);
    this.sweep(900, 2200, 0.13, 0.05, 0, 1.2);
  }
  waterWash(): void {
    this.sweep(700, 260, 0.34, 0.10, 0, 0.7);
  }
  waveRise(): void {
    this.sweep(180, 900, 0.36, 0.13, 0, 0.7);
    this.sweep(1200, 300, 0.45, 0.13, 0.30, 0.6);
    this.tone('sine', 62, 44, 0.5, 0.12, 0.2);
  }
  /** Büyük büyünün hazırlığı: her turda bir perde yükselir */
  ritualRise(element: 'fire' | 'water' | 'earth' | 'air' | 'electric' | 'light' | 'dark', stage: number, total: number): void {
    const base: Record<string, number> = { fire: 98, water: 130, earth: 73, air: 165, electric: 196, light: 262, dark: 82 };
    const f = (base[element] ?? 110) * Math.pow(2, Math.min(1, stage / Math.max(1, total)) * 0.58);
    this.tone('triangle', f, f * 1.34, 0.34, 0.09);
    this.tone('sine', f * 1.5, f * 2.02, 0.32, 0.05, 0.03);
    this.sweep(160 + stage * 60, 420 + stage * 160, 0.32, 0.05, 0, 0.8);
  }

  castChannelTick(element: 'fire' | 'water' | 'earth' | 'air' | 'electric' | 'light' | 'dark'): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq: Record<string, number> = {
      fire: 220, water: 360, earth: 130, air: 420, electric: 540, light: 660, dark: 190,
    };
    const f0 = baseFreq[element] ?? 300;
    const osc = ctx.createOscillator();
    osc.type = element === 'electric' ? 'sawtooth' : element === 'earth' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.28, now + 0.16);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.005, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now);
    osc.stop(now + 0.2);
  }

  castSpell(element: 'fire' | 'water' | 'earth' | 'air' | 'electric' | 'light' | 'dark'): void {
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
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
      src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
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
        osc.connect(g).connect(this.sfxOut(ctx));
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
      osc.connect(g).connect(this.sfxOut(ctx));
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
      src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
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
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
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
        osc.connect(g).connect(this.sfxOut(ctx));
        osc.start(st);
        osc.stop(st + 0.36);
      });
    } else if (element === 'electric') {
      // Crisp high-voltage snap + buzzing forked thunder crackle!
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.24);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(3200, now);
      filt.frequency.exponentialRampToValueAtTime(1100, now + 0.22);
      filt.Q.value = 3.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
      src.start(now);
      [880, 1320, 660].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        const st = now + i * 0.025;
        osc.frequency.setValueAtTime(freq, st);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.45, st + 0.14);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.09, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.15);
        osc.connect(g).connect(this.sfxOut(ctx));
        osc.start(st);
        osc.stop(st + 0.16);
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
      osc.connect(filt).connect(g).connect(this.sfxOut(ctx));
      osc.start(now);
      osc.stop(now + 0.32);
    }
  }

  /** Kayan tek ton: kısa canavar sesleri bunun birleşimidir. */
  private blip(type: OscillatorType, f0: number, f1: number, dur: number, gain: number, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const st = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, st);
    osc.frequency.exponentialRampToValueAtTime(f1, st + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, st);
    g.gain.linearRampToValueAtTime(gain, st + Math.min(0.012, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.001, st + dur);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(st); osc.stop(st + dur + 0.01);
  }

  /** Süzülmüş gürültü: kanat, kum, buhar, köz. */
  private hiss(f0: number, f1: number, dur: number, gain: number, q = 1.4, delay = 0): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const st = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, dur);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(f0, st);
    filt.frequency.exponentialRampToValueAtTime(f1, st + dur);
    filt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, st);
    g.gain.linearRampToValueAtTime(gain, st + dur * 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, st + dur);
    src.connect(filt).connect(g).connect(this.sfxOut(ctx));
    src.start(st);
  }

  /** Vuruşun üstüne: zaafta tok bir kırılma, dirençte tiz bir sekme. */
  affinityAccent(weak: boolean): void {
    if (weak) { this.blip('triangle', 210, 62, 0.16, 0.2); this.hiss(1500, 480, 0.11, 0.1, 0.9); }
    else this.blip('triangle', 1250, 880, 0.07, 0.05);
  }

  /** Köz çatlağı: yerden gelen boğuk itme + alev soluğu */
  ventBurst(): void {
    this.blip('sine', 92, 40, 0.24, 0.2);
    this.hiss(320, 1500, 0.34, 0.16, 0.8, 0.03);
  }

  private hushLevel = 0;
  /** Suskun Derviş'in yanında dünya kısılır (0-1) */
  hush(k: number): void {
    if (Math.abs(k - this.hushLevel) < 0.04 && (k > 0 || this.hushLevel === 0)) return;
    this.hushLevel = k;
    this.applyBusGains();
  }
  /** Adı olan düşman görününce: her birinin dört notalık ezgisi */
  rareMotif(id: string): void {
    const tune: Record<string, number[]> = { harun: [220, 262, 247, 165], dipsiz: [131, 196, 185, 123], kel_riza: [294, 277, 294, 440], suskun: [330, 247, 220, 0], dun: [392, 330, 294, 392] };
    (tune[id] ?? tune.harun).forEach((f, i) => {
      if (!f) return;
      this.tone('triangle', f, f * 0.996, i === 3 ? 0.9 : 0.34, 0.11, i * 0.17);
      this.tone('sine', f / 2, f / 2, i === 3 ? 1.0 : 0.36, 0.10, i * 0.17);
    });
    this.tone('sine', 62, 41, 0.9, 0.16);
  }
  /** Kemikler dökülür, kafatası takır tukur yuvarlanır */
  skullRoll(): void {
    for (let i = 0; i < 6; i++) this.tone('triangle', 900 - i * 70, 420 - i * 30, 0.05, 0.08, i * 0.035);
    for (let i = 0; i < 7; i++) this.tone('square', 480 + (i % 3) * 90, 240, 0.028, 0.05 * (1 - i * 0.09), 0.24 + i * 0.085);
  }
  harunRise(): void {
    for (let i = 0; i < 9; i++) this.tone('triangle', 360 + i * 62, 520 + i * 74, 0.045, 0.07, i * 0.045);
    this.tone('sawtooth', 82, 165, 0.5, 0.08, 0.3);
    this.sweep(300, 900, 0.4, 0.07, 0.3, 0.8);
  }
  gulp(): void {
    this.tone('sine', 420, 96, 0.17, 0.22);
    this.tone('sine', 130, 250, 0.10, 0.12, 0.17);
    this.sweep(700, 220, 0.16, 0.08, 0, 1);
    [0.34, 0.52].forEach((d) => this.sweep(420, 260, 0.08, 0.06, d, 1.4));
  }
  /** Söz boğazda kalır */
  hushedWord(): void {
    this.tone('triangle', 330, 196, 0.14, 0.06);
    this.sweep(1100, 260, 0.26, 0.06, 0.04, 0.8);
  }
  /** Ses de zaman da geri sarar */
  rewind(): void {
    this.sweep(300, 3400, 0.62, 0.14, 0, 1.2);
    [523, 440, 349, 294, 392, 587].forEach((f, i) => this.tone('sine', f * 0.8, f * 1.12, 0.12, 0.06, i * 0.085));
    this.tone('triangle', 1180, 1180, 0.03, 0.09, 0.56);
    this.tone('triangle', 880, 880, 0.03, 0.09, 0.70);
  }
  /** Huy kazanmak: alçaktan açılan üçlü ve göğse inen tok vuruş */
  traitGain(): void {
    [196, 294, 392].forEach((f, i) => { this.tone('triangle', f, f, 0.55 - i * 0.08, 0.09, i * 0.10); this.tone('sine', f * 2, f * 2, 0.4, 0.035, i * 0.10); });
    this.sweep(400, 1800, 0.4, 0.05, 0, 0.8);
    this.tone('sine', 150, 62, 0.22, 0.2, 1.22);
    [588, 784].forEach((f, i) => this.tone('sine', f, f, 0.5, 0.05, 1.26 + i * 0.05));
  }
  cardTick(): void {
    this.tone('triangle', 660, 520, 0.05, 0.06);
    this.sweep(1800, 900, 0.05, 0.03);
  }
  softStep(): void {
    this.sweep(520, 240, 0.07, 0.035, 0, 0.7);
  }
  farSteps(): void {
    [0, 0.17].forEach((d) => { this.tone('sine', 96, 52, 0.09, 0.09, d); this.sweep(260, 120, 0.08, 0.04, d, 0.8); });
  }
  trialSolved(): void {
    [392, 494, 587, 784].forEach((f, i) => { this.tone('triangle', f, f, 0.34, 0.08, i * 0.085); this.tone('sine', f * 2, f * 2, 0.26, 0.03, i * 0.085); });
  }
  slipPast(): void {
    this.sweep(300, 900, 0.34, 0.05, 0, 0.7);
    [330, 494].forEach((f, i) => this.tone('sine', f, f, 0.36, 0.07, 0.12 + i * 0.14));
  }
  ramHit(): void {
    this.tone('sine', 140, 38, 0.26, 0.3);
    this.tone('triangle', 230, 90, 0.12, 0.14);
    this.sweep(900, 180, 0.2, 0.2, 0, 0.7);
  }
  plant(): void {
    this.tone('sine', 110, 58, 0.12, 0.1);
    this.sweep(420, 180, 0.1, 0.05, 0.01, 0.8);
  }
  braceHold(): void {
    this.tone('triangle', 310, 180, 0.09, 0.15);
    this.tone('sine', 120, 70, 0.16, 0.18);
    [0.2, 0.27, 0.36].forEach((d, i) => this.sweep(900 - i * 160, 420, 0.05, 0.05, d, 1.6));
  }
  breathIn(): void {
    this.sweep(500, 1700, 0.42, 0.07, 0, 0.9);
    [523, 659].forEach((f, i) => this.tone('sine', f, f * 1.01, 0.4, 0.07, 0.36 + i * 0.09));
  }
  quickSwap(): void {
    this.sweep(1400, 3000, 0.1, 0.09, 0, 1.2);
    this.tone('triangle', 1250, 980, 0.05, 0.08, 0.09);
    this.tone('triangle', 1680, 1420, 0.06, 0.07, 0.15);
  }
  trapTickle(): void {
    [0, 0.05, 0.11, 0.2].forEach((d, i) => this.tone('triangle', 1500 + i * 190, 1250 + i * 150, 0.035, 0.05, d));
    this.tone('triangle', 420, 260, 0.06, 0.07, 0.3);
  }
  forget(): void {
    this.tone('sine', 392, 370, 0.16, 0.07);
    this.tone('sine', 311, 247, 0.26, 0.07, 0.18);
    this.sweep(900, 320, 0.4, 0.035, 0.3, 0.7);
  }
  /** Ses başlarken boğulur */
  hushKill(): void {
    this.sweep(2600, 160, 0.3, 0.12, 0, 0.8);
    this.tone('sine', 220, 70, 0.34, 0.12, 0.02);
    this.tone('sine', 98, 92, 0.5, 0.06, 0.3);
  }
  rekindle(): void {
    this.sweep(300, 2200, 0.3, 0.09, 0, 1);
    [440, 554, 659].forEach((f, i) => this.tone('triangle', f, f * 1.02, 0.12, 0.06, 0.28 + i * 0.07));
    this.sweep(700, 1500, 0.14, 0.08, 0.5, 0.7);
  }
  bladeBurst(el: string): void {
    if (el === 'fire') { this.sweep(500, 1600, 0.12, 0.14, 0, 0.7); this.sweep(1200, 300, 0.3, 0.09, 0.08, 0.6); }
    else if (el === 'water') { this.sweep(1500, 420, 0.22, 0.13, 0, 0.9); [0.08, 0.15].forEach((d) => this.tone('sine', 620, 980, 0.05, 0.06, d)); }
    else if (el === 'electric') for (let i = 0; i < 5; i++) this.tone('square', 1800 - i * 210, 700, 0.03, 0.05, i * 0.035);
    else if (el === 'earth') { this.tone('sine', 130, 48, 0.2, 0.2); [0.06, 0.12, 0.2].forEach((d) => this.sweep(700, 300, 0.05, 0.08, d, 1.4)); }
    else if (el === 'air') this.sweep(500, 2400, 0.28, 0.14, 0, 0.8);
    else if (el === 'light') [1047, 1319, 1568].forEach((f, i) => this.tone('sine', f, f, 0.24, 0.05, i * 0.03));
    else { this.tone('sawtooth', 180, 74, 0.34, 0.07); this.sweep(260, 900, 0.36, 0.07, 0.05, 1.2); }
  }
  bloodPay(): void {
    [0, 0.13].forEach((d) => this.tone('sine', 92, 46, 0.11, 0.2, d));
    [0.16, 0.26, 0.37].forEach((d, i) => this.tone('sine', 330 + i * 90, 620 + i * 110, 0.06, 0.06, d));
  }
  /** Körük dolar, örs vınlar, ipek yumak olur */
  lateCharge(kind: string): void {
    if (kind === 'bellows_man') {
      this.sweep(180, 620, 0.62, 0.15, 0, 0.8);
      for (let i = 0; i < 4; i++) this.tone('triangle', 150 + i * 26, 172 + i * 28, 0.08, 0.04, 0.05 + i * 0.13);
    } else if (kind === 'lode_anvil') {
      this.tone('sawtooth', 58, 74, 0.7, 0.07);
      this.tone('triangle', 116, 149, 0.7, 0.09, 0.02);
      for (let i = 0; i < 7; i++) this.tone('square', 2300 + (i % 3) * 210, 2050, 0.018, 0.02, 0.1 + i * 0.075);
    } else {
      for (let i = 0; i < 6; i++) this.sweep(2200 + i * 260, 2900 + i * 260, 0.06, 0.05, i * 0.06, 2);
      this.tone('sine', 880, 1320, 0.34, 0.03, 0.05);
    }
  }
  bellowsGust(): void {
    this.tone('sine', 110, 44, 0.3, 0.2);
    this.sweep(900, 260, 0.5, 0.24, 0, 0.6);
    this.sweep(2100, 700, 0.34, 0.09, 0.05, 0.9);
  }
  /** Deri yırtılır, hava bir anda boşalır */
  bellowsBurst(): void {
    this.tone('sine', 190, 38, 0.24, 0.26);
    this.sweep(2600, 700, 0.1, 0.2, 0, 0.8);
    this.sweep(1500, 200, 0.7, 0.13, 0.08, 0.8);
    for (let i = 0; i < 4; i++) this.tone('triangle', 420 - i * 50, 260 - i * 30, 0.05, 0.05, 0.16 + i * 0.09);
  }
  magnetPull(n: number): void {
    this.tone('sawtooth', 72, 168, 0.42, 0.08);
    this.tone('sine', 144, 336, 0.42, 0.1);
    for (let i = 0; i < 3 + n * 2; i++) this.tone('triangle', 1700 + (i % 4) * 240, 1500 + (i % 4) * 200, 0.05, 0.045, 0.06 + i * 0.05);
  }
  /** Kızgın demir cızırdar, çiviler taşa dökülür */
  magnetDead(): void {
    this.tone('triangle', 149, 52, 0.5, 0.1);
    this.sweep(3600, 1500, 0.6, 0.11, 0, 0.7);
    for (let i = 0; i < 7; i++) this.tone('square', 2800 - i * 90, 2300, 0.02, 0.028, 0.22 + i * 0.05);
  }
  magnetCatch(): void {
    this.tone('triangle', 1560, 1480, 0.4, 0.12);
    this.tone('triangle', 2340, 2230, 0.24, 0.05, 0.01);
    this.tone('sine', 130, 70, 0.14, 0.14);
  }
  /** Taş taşa sürtünür ve bir anda durur */
  marbleFreeze(): void {
    this.sweep(520, 340, 0.24, 0.16, 0, 1.1);
    this.sweep(1300, 800, 0.16, 0.05, 0.02, 1.4);
    this.tone('sine', 120, 58, 0.12, 0.17, 0.22);
    this.tone('triangle', 620, 410, 0.05, 0.07, 0.22);
  }
  silkShot(): void {
    this.sweep(3600, 1500, 0.16, 0.12, 0, 1.6);
    this.tone('sine', 1500, 640, 0.14, 0.04);
  }
  webCatch(): void {
    this.sweep(900, 420, 0.14, 0.12, 0, 0.9);
    [392, 440, 523].forEach((f, i) => this.tone('triangle', f, f * 0.94, 0.22, 0.045, 0.03 + i * 0.05));
  }
  webCut(): void {
    this.sweep(2400, 5200, 0.09, 0.13, 0, 1.4);
    [988, 740, 554].forEach((f, i) => this.tone('triangle', f, f * 0.7, 0.09, 0.05, 0.05 + i * 0.03));
  }
  webBurn(): void {
    this.sweep(700, 2600, 0.4, 0.16, 0, 0.7);
    for (let i = 0; i < 6; i++) this.sweep(3800, 2200, 0.03, 0.07, 0.06 + i * 0.055, 1.4);
  }

  private biomeMonsterVoice(kind: string, act: 'attack' | 'alert' | 'hurt' | 'die'): boolean {
    switch (kind) {
      case 'crypt_bat':
        if (act === 'attack') { this.hiss(900, 2600, 0.09, 0.08, 2); this.blip('square', 2900, 1700, 0.06, 0.035, 0.06); }
        else if (act === 'alert') { this.blip('square', 2300, 3300, 0.05, 0.03); this.blip('square', 2500, 3500, 0.05, 0.03, 0.08); }
        else if (act === 'hurt') this.blip('square', 3000, 1900, 0.07, 0.035);
        else { this.blip('square', 3100, 700, 0.24, 0.04); this.hiss(700, 260, 0.14, 0.09, 1, 0.3); }
        return true;
      case 'cistern_crab':
        if (act === 'attack') { this.hiss(420, 700, 0.12, 0.07, 1); this.blip('square', 900, 190, 0.045, 0.12, 0.05); }
        else if (act === 'alert') { [0, 0.07, 0.14].forEach((d) => this.blip('square', 760, 420, 0.03, 0.06, d)); }
        else if (act === 'hurt') this.blip('triangle', 420, 170, 0.08, 0.12);
        else { this.blip('triangle', 330, 70, 0.2, 0.2); this.hiss(1900, 500, 0.3, 0.13, 0.8, 0.09); }
        return true;
      case 'cinder_hound':
        if (act === 'attack') { this.blip('sawtooth', 210, 95, 0.2, 0.1); this.hiss(500, 1700, 0.18, 0.1, 0.9); }
        else if (act === 'alert') { this.blip('sawtooth', 84, 122, 0.3, 0.1); this.hiss(260, 420, 0.28, 0.05); }
        else if (act === 'hurt') this.blip('sawtooth', 620, 330, 0.13, 0.07);
        else { this.blip('sawtooth', 380, 90, 0.36, 0.08); this.hiss(1300, 240, 0.5, 0.11, 0.8, 0.12); }
        return true;
      case 'clan_guard':
        if (act === 'attack') { this.hiss(600, 1900, 0.15, 0.13, 1); this.blip('triangle', 190, 110, 0.12, 0.09); }
        else if (act === 'alert') { this.blip('sawtooth', 98, 131, 0.22, 0.07); this.blip('triangle', 520, 480, 0.08, 0.06, 0.18); }
        else if (act === 'hurt') this.blip('sawtooth', 150, 96, 0.13, 0.08);
        else { this.blip('sawtooth', 140, 58, 0.4, 0.08); this.blip('triangle', 610, 230, 0.2, 0.09, 0.26); this.hiss(1500, 300, 0.24, 0.12, 0.8, 0.3); }
        return true;
      case 'clan_adept':
        if (act === 'attack') { this.hiss(800, 1500, 0.1, 0.08, 1); this.blip('triangle', 240, 150, 0.08, 0.08); }
        else if (act === 'alert') { this.blip('sine', 440, 587, 0.2, 0.05); this.blip('sine', 660, 880, 0.24, 0.035, 0.08); }
        else if (act === 'hurt') this.blip('triangle', 330, 208, 0.12, 0.08);
        else { [660, 494, 330, 220].forEach((f, i) => this.blip('sine', f, f * 0.94, 0.3, 0.045, i * 0.09)); this.hiss(900, 240, 0.4, 0.08, 0.8, 0.1); }
        return true;
      case 'clan_shade':
        if (act === 'attack') { this.hiss(2200, 4200, 0.06, 0.1, 1.6); this.hiss(2600, 4600, 0.06, 0.09, 1.6, 0.08); }
        else if (act === 'alert') this.hiss(1100, 1700, 0.14, 0.05, 1.4);
        else if (act === 'hurt') this.blip('triangle', 260, 170, 0.09, 0.08);
        else { this.hiss(1800, 220, 0.5, 0.12, 0.8); this.blip('triangle', 220, 82, 0.3, 0.06); }
        return true;
      case 'weapon_master':
        if (act === 'attack') { this.sweep(420, 1500, 0.16, 0.13, 0, 1); this.tone('triangle', 210, 96, 0.10, 0.12, 0.05); }
        else if (act === 'alert') { this.tone('sawtooth', 104, 150, 0.22, 0.07); this.tone('triangle', 300, 210, 0.07, 0.12, 0.2); }
        else if (act === 'hurt') this.tone('sawtooth', 168, 108, 0.14, 0.08);
        else { this.tone('sawtooth', 150, 62, 0.42, 0.08); for (const at of [0.36, 0.47, 0.55]) this.tone('triangle', 420, 240, 0.05, 0.10, at); this.sweep(1200, 260, 0.26, 0.10, 0.34, 0.8); }
        return true;
      case 'merchant':
        if (act === 'attack') { this.sweep(500, 1400, 0.14, 0.12, 0, 1); this.tone('triangle', 1250, 900, 0.10, 0.07, 0.10); this.tone('triangle', 230, 110, 0.10, 0.10, 0.06); }
        else if (act === 'alert') { this.tone('sawtooth', 170, 240, 0.14, 0.07); this.tone('sawtooth', 220, 150, 0.12, 0.05, 0.13); }
        else if (act === 'hurt') { this.tone('sawtooth', 230, 140, 0.13, 0.08); this.tone('sine', 2100, 1900, 0.06, 0.04, 0.05); }
        else { this.tone('sawtooth', 220, 84, 0.42, 0.08); this.tone('sine', 110, 46, 0.18, 0.20, 0.38); [2100, 2500, 1900, 2700].forEach((f, i) => this.tone('triangle', f, f * 0.9, 0.08, 0.06, 0.24 + i * 0.05)); }
        return true;
      case 'prisoner':
        if (act === 'attack') { [900, 1250, 1600].forEach((f, i) => this.tone('triangle', f, f * 0.7, 0.07, 0.08, i * 0.03)); this.sweep(600, 1700, 0.14, 0.10, 0, 1); }
        else if (act === 'alert') this.tone('sawtooth', 120, 200, 0.22, 0.08);
        else if (act === 'hurt') this.tone('sawtooth', 210, 120, 0.15, 0.08);
        else { this.tone('sawtooth', 180, 66, 0.44, 0.08); [1100, 860, 1300, 740].forEach((f, i) => this.tone('triangle', f, f * 0.6, 0.07, 0.07, 0.24 + i * 0.05)); }
        return true;
      case 'moon_moth':
        if (act === 'attack') { this.hiss(500, 1500, 0.14, 0.1, 1); [1568, 2093, 2637].forEach((f, i) => this.blip('sine', f, f * 0.98, 0.3, 0.035, 0.08 + i * 0.03)); }
        else if (act === 'alert') this.blip('sine', 1318, 1568, 0.26, 0.04);
        else if (act === 'hurt') { this.hiss(1800, 900, 0.09, 0.07); this.blip('sine', 1760, 1245, 0.12, 0.035); }
        else [2093, 1760, 1318, 987].forEach((f, i) => this.blip('sine', f, f * 0.96, 0.34, 0.035, i * 0.11));
        return true;
      case 'memory_echo':
        if (act === 'attack') { this.blip('sine', 220, 440, 0.13, 0.07); this.blip('triangle', 880, 300, 0.12, 0.08, 0.1); this.blip('triangle', 880, 300, 0.12, 0.03, 0.24); }
        else if (act === 'alert') { this.blip('sine', 330, 311, 0.28, 0.06); this.blip('sine', 330, 311, 0.28, 0.03, 0.16); }
        else if (act === 'hurt') { this.blip('triangle', 1400, 1100, 0.08, 0.06); this.blip('triangle', 1400, 1100, 0.08, 0.025, 0.12); }
        else [1865, 1480, 2349, 1244, 1975].forEach((f, i) => this.blip('triangle', f, f * 0.9, 0.16, 0.045, i * 0.045));
        return true;
      case 'bellows_man':
        if (act === 'attack') { this.hiss(420, 900, 0.12, 0.1, 1); this.blip('triangle', 260, 120, 0.09, 0.13, 0.05); }
        else if (act === 'alert') { this.blip('sawtooth', 132, 176, 0.14, 0.07); this.blip('sawtooth', 176, 118, 0.2, 0.07, 0.15); this.hiss(300, 700, 0.3, 0.06, 0.8, 0.1); }
        else if (act === 'hurt') { this.blip('sawtooth', 210, 128, 0.12, 0.08); this.hiss(700, 300, 0.12, 0.06, 0.8, 0.04); }
        else { this.blip('sawtooth', 190, 62, 0.4, 0.08); this.hiss(1200, 160, 0.7, 0.13, 0.7, 0.1); }
        return true;
      case 'lode_anvil':
        if (act === 'attack') { this.blip('sine', 104, 40, 0.24, 0.22); this.blip('triangle', 1480, 1390, 0.34, 0.09, 0.03); this.blip('triangle', 2210, 2100, 0.2, 0.04, 0.03); }
        else if (act === 'alert') { this.blip('triangle', 98, 100, 0.34, 0.12); this.blip('triangle', 740, 760, 0.28, 0.05, 0.1); }
        else if (act === 'hurt') { this.blip('triangle', 1320, 1240, 0.18, 0.09); this.blip('square', 330, 180, 0.04, 0.06); }
        else { [0, 0.13, 0.24].forEach((d, i) => { this.blip('triangle', 1180 - i * 260, 980 - i * 240, 0.26, 0.09, d); this.blip('sine', 110 - i * 14, 38, 0.18, 0.18, d); }); for (let i = 0; i < 6; i++) this.blip('square', 2600 + i * 170, 2100, 0.02, 0.022, 0.32 + i * 0.045); }
        return true;
      case 'silver_weaver':
        if (act === 'attack') { this.hiss(2600, 1300, 0.08, 0.1, 1.6); this.blip('square', 720, 380, 0.05, 0.06, 0.05); }
        else if (act === 'alert') { for (let i = 0; i < 5; i++) this.blip('square', 1500 + (i % 2) * 260, 1200, 0.018, 0.035, i * 0.045); }
        else if (act === 'hurt') { this.hiss(3200, 1700, 0.12, 0.08, 2); }
        else { this.hiss(3400, 700, 0.42, 0.1, 1.6); for (let i = 0; i < 6; i++) this.blip('square', 1500 - i * 150, 900 - i * 90, 0.018, 0.035, 0.12 + i * 0.06); }
        return true;
      case 'marble_maiden':
        if (act === 'attack') { this.hiss(1500, 600, 0.1, 0.12, 1); this.blip('triangle', 760, 330, 0.09, 0.1, 0.04); }
        else if (act === 'alert') { this.blip('sine', 622, 587, 0.5, 0.05); this.blip('sine', 933, 880, 0.5, 0.025, 0.06); }
        else if (act === 'hurt') { this.blip('triangle', 980, 540, 0.05, 0.11); this.hiss(2400, 1100, 0.1, 0.08, 1, 0.02); }
        else { [0, 0.16, 0.27, 0.36, 0.43].forEach((d, i) => { this.blip('triangle', 860 - i * 130, 300 - i * 38, 0.08, 0.11, d); this.hiss(1700 - i * 230, 420, 0.13, 0.1, 0.9, d + 0.02); }); this.blip('sine', 622, 370, 0.7, 0.035); }
        return true;
      // 36. Bespoke 4-voice sound sets for all 10 legacy biome monsters & bosses!
      case 'rune_golem':
        if (act === 'attack') { this.blip('sine', 95, 34, 0.28, 0.22); this.hiss(460, 180, 0.22, 0.14, 1.1, 0.04); }
        else if (act === 'alert') { this.blip('triangle', 110, 165, 0.26, 0.11); this.blip('sine', 660, 740, 0.22, 0.04, 0.06); }
        else if (act === 'hurt') { this.hiss(920, 380, 0.10, 0.11); this.blip('triangle', 220, 110, 0.09, 0.12); }
        else { [0, 0.11, 0.23, 0.36].forEach((d, i) => { this.blip('triangle', 140 - i * 18, 42, 0.14, 0.15, d); this.hiss(700, 220, 0.12, 0.10, 1, d); }); }
        return true;
      case 'forge_master':
        if (act === 'attack') { this.blip('sawtooth', 140, 48, 0.26, 0.18); this.blip('triangle', 1320, 620, 0.18, 0.12, 0.05); this.hiss(1800, 500, 0.16, 0.11, 1.2, 0.04); }
        else if (act === 'alert') { this.blip('sawtooth', 92, 132, 0.36, 0.14); this.hiss(380, 180, 0.32, 0.09); }
        else if (act === 'hurt') { this.blip('triangle', 1080, 560, 0.11, 0.11); this.blip('sawtooth', 160, 95, 0.12, 0.09); }
        else { this.blip('sawtooth', 130, 36, 0.48, 0.18); this.hiss(1900, 420, 0.52, 0.14, 0.9, 0.12); this.blip('triangle', 740, 260, 0.24, 0.11, 0.26); }
        return true;
      case 'memory_self':
        if (act === 'attack') { this.blip('triangle', 392, 587, 0.14, 0.08); this.hiss(1600, 640, 0.13, 0.09, 1.4, 0.02); this.blip('sine', 587, 392, 0.18, 0.04, 0.14); }
        else if (act === 'alert') { this.blip('sine', 440, 659, 0.32, 0.07); this.blip('sine', 440, 659, 0.32, 0.035, 0.18); }
        else if (act === 'hurt') { this.blip('sine', 880, 520, 0.12, 0.07); this.blip('sine', 880, 520, 0.12, 0.03, 0.13); }
        else { [523, 659, 784, 1046, 784].forEach((f, i) => this.blip('sine', f, f * 0.96, 0.42, 0.06, i * 0.11)); }
        return true;
      case 'eclipsed_priestess':
        if (act === 'attack') { this.blip('sine', 988, 494, 0.24, 0.09); this.blip('sawtooth', 185, 92, 0.22, 0.08, 0.04); }
        else if (act === 'alert') { this.blip('sine', 659, 988, 0.34, 0.08); this.blip('triangle', 330, 247, 0.36, 0.07, 0.08); }
        else if (act === 'hurt') { this.blip('sine', 1244, 740, 0.14, 0.08); }
        else { this.blip('sine', 1174, 293, 0.55, 0.09); this.blip('triangle', 587, 146, 0.62, 0.08, 0.08); }
        return true;
      case 'cistern_mother':
        if (act === 'attack') { this.hiss(950, 280, 0.24, 0.16, 1.1); this.blip('sine', 135, 52, 0.22, 0.17, 0.05); }
        else if (act === 'alert') { this.blip('sine', 110, 175, 0.42, 0.13); this.hiss(600, 1200, 0.32, 0.09); }
        else if (act === 'hurt') { this.hiss(1100, 420, 0.13, 0.12); this.blip('sine', 240, 140, 0.12, 0.11); }
        else { this.hiss(1400, 260, 0.68, 0.17, 0.8); this.blip('sine', 165, 44, 0.58, 0.15); }
        return true;
      case 'mirror_wraith':
        if (act === 'attack') { this.blip('sine', 2480, 1420, 0.14, 0.07); this.hiss(2800, 1200, 0.12, 0.08, 2.2); }
        else if (act === 'alert') { [1760, 2217].forEach((f, i) => this.blip('sine', f, f * 1.05, 0.22, 0.045, i * 0.07)); }
        else if (act === 'hurt') { this.blip('sine', 2960, 1980, 0.09, 0.06); }
        else { [2637, 2093, 3136, 1760, 2349].forEach((f, i) => this.blip('triangle', f, f * 0.82, 0.14, 0.05, i * 0.04)); }
        return true;
      case 'cistern_stalker':
        if (act === 'attack') { this.hiss(1300, 520, 0.13, 0.11, 1.5); this.blip('triangle', 420, 160, 0.09, 0.10, 0.03); }
        else if (act === 'alert') { this.hiss(800, 1600, 0.18, 0.09, 1.8); this.blip('sine', 340, 520, 0.12, 0.06, 0.05); }
        else if (act === 'hurt') { this.hiss(1200, 480, 0.10, 0.09); this.blip('triangle', 480, 240, 0.09, 0.08); }
        else { this.hiss(1500, 320, 0.34, 0.13, 1.0); this.blip('sine', 260, 75, 0.28, 0.11); }
        return true;
      case 'drowned_bellman':
        if (act === 'attack') { this.blip('triangle', 340, 210, 0.26, 0.13); this.blip('sine', 680, 410, 0.22, 0.07); }
        else if (act === 'alert') { this.blip('sine', 415, 392, 0.38, 0.09); this.blip('triangle', 208, 196, 0.35, 0.07); }
        else if (act === 'hurt') { this.blip('triangle', 520, 310, 0.12, 0.10); }
        else { this.blip('sine', 330, 165, 0.48, 0.11); this.blip('triangle', 495, 220, 0.36, 0.08, 0.14); }
        return true;
      case 'ember_beetle':
        if (act === 'attack') { this.blip('square', 680, 260, 0.06, 0.09); this.hiss(1800, 900, 0.08, 0.08, 1.6, 0.03); }
        else if (act === 'alert') { [0, 0.05, 0.10].forEach((d) => this.blip('square', 920, 620, 0.03, 0.05, d)); }
        else if (act === 'hurt') { this.blip('square', 780, 360, 0.07, 0.08); }
        else { this.blip('sawtooth', 420, 120, 0.22, 0.08); this.hiss(1400, 360, 0.32, 0.11, 1.0, 0.06); }
        return true;
      case 'moon_monk':
        if (act === 'attack') { this.hiss(1800, 720, 0.14, 0.09, 1.8); this.blip('sine', 880, 1174, 0.14, 0.06, 0.03); }
        else if (act === 'alert') { this.blip('sine', 740, 988, 0.26, 0.06); }
        else if (act === 'hurt') { this.blip('triangle', 660, 440, 0.10, 0.07); }
        else { [988, 784, 587, 440].forEach((f, i) => this.blip('sine', f, f * 0.96, 0.28, 0.05, i * 0.08)); }
        return true;
      default:
        return false;
    }
  }

  monsterAttack(kind: string): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    if (this.biomeMonsterVoice(kind, 'attack')) return;
    const now = ctx.currentTime;
    if (kind === 'rat') {
      // Quick sharp chitter/bite snap
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.08);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.08, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now); osc.stop(now + 0.095);
    } else if (kind === 'slime') {
      // Wet elastic squelch bounce
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(140, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.07);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.16);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now); osc.stop(now + 0.18);
    } else if (kind === 'wraith') {
      // Ghostly sweeping air rush
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.22);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(480, now);
      filt.frequency.exponentialRampToValueAtTime(1150, now + 0.10);
      filt.frequency.exponentialRampToValueAtTime(360, now + 0.22);
      filt.Q.value = 3.0;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
      src.start(now);
    } else if (kind === 'warden' || kind === 'statue' || kind === 'chain_warden') {
      this.heavySwing();
    } else if (kind === 'spore_sac') {
      this.poisonBurst();
    } else if (kind === 'crypt_archer') {
      this.bowShoot();
    } else if (kind === 'grave_priest') {
      this.enemyCastWindup('dark');
    } else if (kind === 'duelist') {
      // Swift twin fencing swish
      this.swordSwing();
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer(ctx, 0.08);
      const filt = ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(2100, now + 0.09);
      filt.frequency.exponentialRampToValueAtTime(780, now + 0.17);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + 0.09);
      g.gain.linearRampToValueAtTime(0.10, now + 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      src.connect(filt).connect(g).connect(this.sfxOut(ctx));
      src.start(now + 0.09);
    } else {
      this.swordSwing();
    }
  }

  poisonBurst(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Wet fungal pop + lingering toxic hiss
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(170, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.14);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.16, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(og).connect(this.sfxOut(ctx));
    osc.start(now); osc.stop(now + 0.16);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.36);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1400, now);
    filt.frequency.exponentialRampToValueAtTime(620, now + 0.36);
    filt.Q.value = 1.6;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.01, now);
    ng.gain.linearRampToValueAtTime(0.14, now + 0.04);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
    src.start(now);
  }

  chainWhip(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Rapid metallic chain link rattle -> sharp iron snap crack!
    [980, 1340, 1680, 2120].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = now + i * 0.028;
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.72, st + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.10, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.075);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(st); osc.stop(st + 0.08);
    });
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.18);
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1850, now + 0.06);
    filt.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    filt.Q.value = 1.2;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.001, now + 0.06);
    ng.gain.linearRampToValueAtTime(0.22, now + 0.09);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
    src.connect(filt).connect(ng).connect(this.sfxOut(ctx));
    src.start(now + 0.06);
  }

  bossRoar(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.48);
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(420, now);
    filt.frequency.exponentialRampToValueAtTime(160, now + 0.48);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.20, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.50);
    osc.connect(filt).connect(g).connect(this.sfxOut(ctx));
    osc.start(now); osc.stop(now + 0.52);
  }

  enemyCastWindup(element: 'dark' | 'fire' = 'dark'): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = element === 'fire' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(element === 'fire' ? 180 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(element === 'fire' ? 420 : 190, now + 0.19);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.005, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now); osc.stop(now + 0.21);
  }

  monsterAlert(kind: string): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    if (this.biomeMonsterVoice(kind, 'alert')) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'rat' || kind === 'ember_beetle') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(1080, now + 0.08);
    } else if (kind === 'skeleton' || kind === 'crypt_archer') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
    } else if (kind === 'wraith' || kind === 'mirror_wraith' || kind === 'grave_priest') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.18);
    } else if (kind === 'warden' || kind === 'rune_golem' || kind === 'chain_warden' || kind === 'forge_master') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(130, now);
      osc.frequency.exponentialRampToValueAtTime(84, now + 0.20);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.10);
    }
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now); osc.stop(now + 0.19);
  }

  /** Sesin kalınlığı bedenin büyüklüğünden gelir */
  private voicePitch(kind: string): number {
    return ({ rat: 880, crypt_bat: 1320, cinder_hound: 300, ember_beetle: 620, cistern_stalker: 340, clan_guard: 190, clan_adept: 260, clan_shade: 250, moon_monk: 230, bellows_man: 170, silver_weaver: 760, duelist: 220, duelist_archer: 280, weapon_master: 180, merchant: 210, prisoner: 200, deer: 520 } as Record<string, number>)[kind] ?? 320;
  }
  /** Arkadaşı ölünce: korkan inler, öfkelenen böğürüp yere basar */
  monsterMood(kind: string, rage: boolean): void {
    const f = this.voicePitch(kind);
    if (!rage) {
      this.tone('triangle', f * 1.25, f * 0.8, 0.13, 0.07);
      this.tone('triangle', f * 1.1, f * 0.62, 0.20, 0.06, 0.16);
      this.sweep(f * 3, f * 1.8, 0.10, 0.02, 0, 2);
      return;
    }
    const g = Math.max(70, f * 0.42);
    this.tone('sawtooth', g * 0.8, g * 1.5, 0.22, 0.075);
    this.tone('sawtooth', g * 1.5, g * 0.6, 0.34, 0.085, 0.2);
    this.tone('square', g * 0.75, g * 0.4, 0.40, 0.03, 0.16);
    this.sweep(g * 6, g * 2.6, 0.42, 0.10, 0.10, 0.9);
    this.tone('sine', 92, 36, 0.18, 0.22, 0.34);
  }
  /** Sürü çevrende dolanırken alçak hırıltı */
  packGrowl(kind: string): void {
    const g = Math.max(80, this.voicePitch(kind) * 0.3);
    for (let i = 0; i < 5; i++) this.tone('sawtooth', g * (1 + 0.08 * (i % 2)), g * 0.86, 0.07, 0.04, i * 0.075);
    this.sweep(g * 5, g * 3.4, 0.4, 0.03, 0, 1.2);
  }
  /** Tutmayan bacak taşta sürünür */
  limpDrag(): void {
    this.sweep(520, 240, 0.20, 0.06, 0.05, 0.9);
    this.tone('sine', 120, 62, 0.09, 0.09, 0.22);
  }

  monsterHurt(kind: string): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    if (this.biomeMonsterVoice(kind, 'hurt')) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (kind === 'skeleton' || kind === 'crypt_archer') {
      osc.type = 'triangle'; osc.frequency.setValueAtTime(680, now); osc.frequency.exponentialRampToValueAtTime(280, now + 0.07);
    } else if (kind === 'slime' || kind === 'spore_sac' || kind === 'cistern_stalker') {
      osc.type = 'sine'; osc.frequency.setValueAtTime(260, now); osc.frequency.exponentialRampToValueAtTime(110, now + 0.11);
    } else if (kind === 'statue' || kind === 'rune_golem' || kind === 'warden' || kind === 'chain_warden') {
      osc.type = 'square'; osc.frequency.setValueAtTime(160, now); osc.frequency.exponentialRampToValueAtTime(75, now + 0.09);
    } else {
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(310, now); osc.frequency.exponentialRampToValueAtTime(140, now + 0.08);
    }
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(this.sfxOut(ctx));
    osc.start(now); osc.stop(now + 0.12);
  }

  monsterDieByKind(kind?: string): void {
    if (!kind) { this.enemyDie(); return; }
    if (this.biomeMonsterVoice(kind, 'die')) return;
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (kind === 'skeleton' || kind === 'crypt_archer') {
      [520, 410, 640, 320].forEach((f, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        const st = now + i * 0.04;
        osc.frequency.setValueAtTime(f, st);
        osc.frequency.exponentialRampToValueAtTime(f * 0.55, st + 0.06);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.08, st);
        g.gain.exponentialRampToValueAtTime(0.001, st + 0.07);
        osc.connect(g).connect(this.sfxOut(ctx));
        osc.start(st); osc.stop(st + 0.075);
      });
    } else if (kind === 'chain_warden' || kind === 'cistern_mother' || kind === 'forge_master' || kind === 'eclipsed_priestess' || kind === 'memory_self') {
      this.bossRoar();
    } else {
      this.enemyDie();
    }
  }

  bellRing(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 587.3, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(i === 0 ? 0.16 : 0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(now); osc.stop(now + 0.75);
    });
  }

  victoryFanfare(): void {
    const ctx = this.getCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [293.66, 369.99, 440, 587.33, 739.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const st = now + i * 0.10;
      osc.frequency.setValueAtTime(freq, st);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.005, st);
      g.gain.linearRampToValueAtTime(0.14, st + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.65);
      osc.connect(g).connect(this.sfxOut(ctx));
      osc.start(st); osc.stop(st + 0.68);
    });
  }
}

export const sfx = new SoundEngine();
