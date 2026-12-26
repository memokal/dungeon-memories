import { sfx } from '../audio/sfx';
import { computeWeaponGrip } from '../core/dungeon';
import { Point } from '../core/fov';
import { ChestTier, EnemyKind, FloatingText, GameEvent, GameState, ItemQuality, MagicElement, PotionEffectId, Tile, VisualStyleId } from '../core/types';
import { drawChestAnimated, drawHeroModular, drawItemIcon, drawMonsterCraft, HeroVisualGear } from './art';

const PIX_TILE = 24;

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

interface SearchRing {
  x: number;
  y: number;
  age: number;
  duration: number;
  color: string;
}

interface LightningBolt {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
}

interface SlashArcVfx {
  x: number;
  y: number;
  angle: number;
  color: string;
  age: number;
  duration: number;
  radius: number;
  kind: 'slash' | 'pierce' | 'crush';
}

interface ProjectileVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  age: number;
  duration: number;
  kind: 'arrow' | 'spell';
  element?: MagicElement;
}

interface TileScanVfx {
  x: number;
  y: number;
  delay: number;
  age: number;
  duration: number;
}

interface ChestOpenAnim {
  x: number;
  y: number;
  heroDx: number;
  heroDy: number;
  age: number;
  openMoment: number;
  duration: number;
  chestTier: ChestTier;
  itemVisual?: VisualStyleId;
  itemQuality?: ItemQuality;
  text?: string;
  soundPlayed: boolean;
}

interface ChestOpenBeamVfx {
  x: number;
  y: number;
  age: number;
  duration: number;
  isDiamond?: boolean;
}

interface ItemPopVfx {
  x: number;
  y: number;
  visual: VisualStyleId;
  quality?: ItemQuality;
  potionEffect?: PotionEffectId;
  age: number;
  duration: number;
}

interface ThrownItemVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  visual: VisualStyleId;
  quality?: ItemQuality;
  potionEffect?: PotionEffectId;
  age: number;
  duration: number;
}

interface DyingHazardVfx {
  x: number;
  y: number;
  kind: 'fire' | 'frost' | 'heal' | 'mana';
  age: number;
  duration: number;
}

interface SmokePuffVfx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  duration: number;
  dark: boolean;
}

interface PotionEmblemVfx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  kind: 'heal' | 'mana';
  age: number;
  duration: number;
}

interface LungeAnim {
  dx: number;
  dy: number;
  age: number;
  duration: number;
  isSpear?: boolean;
  rawDx?: number;
  rawDy?: number;
}

interface DyingEnemyGhost {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  facing: 1 | -1;
  age: number;
  impactTime: number;
  duration: number;
  recoilX: number;
  recoilY: number;
}

interface ScheduledBeat {
  delay: number;
  run: () => void;
}

function hash(x: number, y: number): number {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
}

export class HybridDungeonRenderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  // Offscreen crisp pixel-art dungeon buffer (drawn at PIX_TILE=24, scaled cleanly onto HiDPI canvas!)
  private worldCanvas: HTMLCanvasElement;
  private wCtx: CanvasRenderingContext2D;

  // CSS dimensions & HiDPI backing store
  private cssW = 360;
  private cssH = 540;
  private dpr = 1;
  // How many CSS pixels one dungeon tile occupies (thumb-friendly ~46-50px!)
  private tileCssPx = 46;

  heroVisX = 0;
  heroVisY = 0;
  camX = 0;
  camY = 0;
  private heroWalkTimer = 0;
  private heroStepToggle = 1;
  private heroAttackAnim: LungeAnim | null = null;
  private heroInteractTimer = 0;
  private heroSearchTimer = 0;
  private heroBowTimer = 0;
  private heroRecoilX = 0;
  private heroRecoilY = 0;
  private heroFlashTimer = 0;

  private enemyVis = new Map<number, { x: number; y: number; walkTimer: number; lunge: LungeAnim | null; recoilX: number; recoilY: number; flash: number }>();
  private dyingGhosts: DyingEnemyGhost[] = [];
  private scheduledBeats: ScheduledBeat[] = [];

  private floats: FloatingText[] = [];
  private particles: SparkParticle[] = [];
  private rings: SearchRing[] = [];
  private bolts: LightningBolt[] = [];
  private slashes: SlashArcVfx[] = [];
  private projectiles: ProjectileVfx[] = [];
  private tileScans: TileScanVfx[] = [];
  private chestAnims: ChestOpenAnim[] = [];
  private chestBeams: ChestOpenBeamVfx[] = [];
  private itemPops: ItemPopVfx[] = [];
  private thrownItems: ThrownItemVfx[] = [];
  private dyingHazards: DyingHazardVfx[] = [];
  private prevHazardMap = new Map<string, { x: number; y: number; kind: 'fire' | 'frost' | 'heal' | 'mana' }>();
  private spikeVis = new Map<string, { x: number; y: number; phase: 'rising' | 'idle' | 'jab' | 'retracting'; age: number; duration: number; delay: number; lastTurns: number }>();
  private hazardFadeIn = new Map<string, number>();
  private smokePuffs: SmokePuffVfx[] = [];
  private potionEmblems: PotionEmblemVfx[] = [];
  private shakeTimer = 0;
  private damageVignette = 0;
  private initialized = false;

  hoverTile: Point | null = null;
  previewPath: Point[] = [];
  /** Currently locked enemy ID for Quick-Belt ranged/spell targeting reticle! */
  lockedTargetId: number | null = null;
  /** Tactical range & trajectory preview for Bow Aim, Spell Aim, and Throw modes! */
  aimPreview: { range: number; color: string; allowSelf?: boolean } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    this.worldCanvas = document.createElement('canvas');
    const wCtx = this.worldCanvas.getContext('2d');
    if (!wCtx) throw new Error('Offscreen 2D context unavailable');
    this.wCtx = wCtx;
    this.resize();
  }

  resize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.cssW = Math.max(260, rect.width || 360);
    this.cssH = Math.max(320, rect.height || 540);
    this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
    // Clean thumb-friendly tile size (~46px on phone, ~48px on desktop shell)
    this.tileCssPx = this.cssW < 380 ? 44 : 48;

    const bw = Math.round(this.cssW * this.dpr);
    const bh = Math.round(this.cssH * this.dpr);
    if (this.canvas.width !== bw || this.canvas.height !== bh) {
      this.canvas.width = bw;
      this.canvas.height = bh;
    }

    const ww = Math.ceil((this.cssW / this.tileCssPx) * PIX_TILE) + 2;
    const wh = Math.ceil((this.cssH / this.tileCssPx) * PIX_TILE) + 2;
    if (this.worldCanvas.width !== ww || this.worldCanvas.height !== wh) {
      this.worldCanvas.width = ww;
      this.worldCanvas.height = wh;
    }
  }

  snapToState(state: GameState): void {
    this.heroVisX = state.hero.x;
    this.heroVisY = state.hero.y;
    this.camX = state.hero.x;
    this.camY = state.hero.y;
    this.heroWalkTimer = 0;
    this.heroAttackAnim = null;
    this.heroInteractTimer = 0;
    this.heroSearchTimer = 0;
    this.heroBowTimer = 0;
    this.heroRecoilX = 0;
    this.heroRecoilY = 0;
    this.heroFlashTimer = 0;
    this.dyingGhosts = [];
    this.chestAnims = [];
    this.thrownItems = [];
    this.dyingHazards = [];
    this.prevHazardMap.clear();
    this.hazardFadeIn.clear();
    this.spikeVis.clear();
    this.smokePuffs = [];
    this.potionEmblems = [];
    this.scheduledBeats = [];
    this.enemyVis.clear();
    for (const e of state.enemies) {
      this.enemyVis.set(e.id, { x: e.x, y: e.y, walkTimer: 0, lunge: null, recoilX: 0, recoilY: 0, flash: 0 });
    }
    this.initialized = true;
  }

  screenToTile(clientX: number, clientY: number): Point | null {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const worldX = (sx - this.cssW / 2) / this.tileCssPx + (this.camX + 0.5);
    const worldY = (sy - this.cssH / 2) / this.tileCssPx + (this.camY + 0.5);
    return { x: Math.floor(worldX), y: Math.floor(worldY) };
  }

  private schedule(delaySec: number, run: () => void): void {
    if (delaySec <= 0) run();
    else this.scheduledBeats.push({ delay: delaySec, run });
  }

  isAnimatingCombat(): boolean {
    return (
      this.heroAttackAnim !== null ||
      this.scheduledBeats.length > 0 ||
      this.chestAnims.some((c) => c.age < c.openMoment + 0.14)
    );
  }

  pushEvents(events: GameEvent[], state: GameState, onBeatComplete?: () => void): void {
    const hasHeroCombat = events.some((e) => e.type === 'hero_attack' || e.type === 'hero_spell' || e.type === 'spark' || e.type === 'throw');
    const hasThrow = events.some((e) => e.type === 'throw');
    const enemyPhaseDelay = hasHeroCombat ? 0.23 : 0;
    const shatterBaseDelay = hasThrow ? 0.16 : 0;
    let playedFireExtSfx = false;

    for (const ev of events) {
      if (ev.type === 'throw' && ev.itemVisual) {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        sfx.throwWhoosh();
        this.thrownItems.push({
          x1: fx + 0.5, y1: fy + 0.45,
          x2: ev.x + 0.5, y2: ev.y + 0.45,
          visual: ev.itemVisual,
          quality: ev.itemQuality,
          potionEffect: ev.potionEffect,
          age: 0,
          duration: 0.16,
        });
      } else if (ev.type === 'potion_shatter') {
        const colMap: Record<string, string> = {
          fire: '#ff8a3d',
          frost: '#7ef4ff',
          heal: '#ff6b86',
          mana: '#5ee8ff',
        };
        const burstCol = colMap[ev.potionEffect ?? 'heal'] ?? '#d6f4ff';
        this.schedule(shatterBaseDelay, () => {
          sfx.potionShatter();
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#e8f7ff', 10);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, burstCol, 12);
          this.shakeTimer = Math.max(this.shakeTimer, 0.1);
        });
      } else if (ev.type === 'fire_burst') {
        // Effect SFX plays AFTER potion shatter (~140ms later)!
        this.schedule(shatterBaseDelay + 0.14, () => {
          sfx.fireBurst();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.42, color: '255, 130, 45' });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ff8c2b', 20);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffe066', 12);
          if (ev.text) {
            this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#ff9c42', age: 0, duration: 0.95 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'frost_burst') {
        const delay = events.some((e) => e.type === 'potion_shatter') ? shatterBaseDelay + 0.14 : 0.05;
        this.schedule(delay, () => {
          sfx.frostBurst();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.45, color: '126, 244, 255' });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#7ef4ff', 22);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffffff', 12);
          if (ev.text) {
            this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#8ef5ff', age: 0, duration: 1.0 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'ice_shatter') {
        const delay = ev.phase === 'enemy' ? enemyPhaseDelay + 0.08 : 0.1;
        this.schedule(delay, () => {
          sfx.iceShatter();
          this.spawnBurst(ev.x + 0.5, ev.y + 0.45, '#aef8ff', 22);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.45, '#ffffff', 14);
          this.shakeTimer = Math.max(this.shakeTimer, 0.18);
          if (ev.text) {
            this.floats.push({ x: ev.x + 0.5, y: ev.y - 0.15, text: ev.text, color: '#9cf7ff', age: 0, duration: 1.05 });
          }
        });
      } else if (ev.type === 'steam_hiss') {
        this.schedule(shatterBaseDelay + 0.12, () => {
          sfx.steamHiss();
          this.spawnBurst(ev.x + 0.5, ev.y + 0.45, '#dce8f5', 14);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.35, '#ffffff', 10);
        });
      } else if (ev.type === 'ice_slide') {
        sfx.iceSlide();
        this.spawnBurst((ev.fromX ?? ev.x) + 0.5, (ev.fromY ?? ev.y) + 0.65, '#a8f4ff', 10);
        this.spawnBurst(ev.x + 0.5, ev.y + 0.65, '#ffffff', 8);
        if (ev.text) {
          this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#8ef5ff', age: 0, duration: 0.85 });
        }
      } else if (ev.type === 'fire_extinguish') {
        if (!playedFireExtSfx) {
          playedFireExtSfx = true;
          sfx.fireExtinguish();
        }
        // Billowing rising smoke puffs from the dying fire tile!
        for (let si = 0; si < 5; si++) {
          this.smokePuffs.push({
            x: ev.x + 0.25 + Math.random() * 0.5,
            y: ev.y + 0.55 + Math.random() * 0.2,
            vx: (Math.random() - 0.5) * 0.45,
            vy: -(0.7 + Math.random() * 0.65),
            r: 5 + Math.random() * 4,
            age: 0,
            duration: 0.85 + Math.random() * 0.45,
            dark: si % 2 === 0,
          });
        }
      } else if (ev.type === 'heal_burst') {
        // Warm healing burst AFTER glass shatter!
        this.schedule(shatterBaseDelay + 0.14, () => {
          sfx.healBurst();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.52, color: '255, 108, 138' });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ff6b86', 16);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffd4de', 10);
          for (let ei = 0; ei < 6; ei++) {
            this.potionEmblems.push({
              x: ev.x + 0.2 + Math.random() * 0.6,
              y: ev.y + 0.35 + Math.random() * 0.35,
              vx: (Math.random() - 0.5) * 0.35,
              vy: -(0.85 + Math.random() * 0.55),
              kind: 'heal',
              age: 0,
              duration: 0.85 + Math.random() * 0.25,
            });
          }
          if (ev.text) {
            this.floats.push({ x: ev.x + 0.5, y: ev.y + 0.05, text: ev.text, color: '#ff8da3', age: 0, duration: 0.95 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'mana_burst') {
        // Crystalline arcane mana burst AFTER glass shatter!
        this.schedule(shatterBaseDelay + 0.14, () => {
          sfx.manaBurst();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.52, color: '94, 224, 255' });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#5ee8ff', 16);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffffff', 10);
          for (let ei = 0; ei < 6; ei++) {
            this.potionEmblems.push({
              x: ev.x + 0.2 + Math.random() * 0.6,
              y: ev.y + 0.35 + Math.random() * 0.35,
              vx: (Math.random() - 0.5) * 0.35,
              vy: -(0.85 + Math.random() * 0.55),
              kind: 'mana',
              age: 0,
              duration: 0.85 + Math.random() * 0.25,
            });
          }
          if (ev.text) {
            this.floats.push({ x: ev.x + 0.5, y: ev.y + 0.05, text: ev.text, color: '#7ef4ff', age: 0, duration: 0.95 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'hero_step') {
        this.heroWalkTimer = 0.16;
        this.heroStepToggle = this.heroStepToggle === 1 ? 2 : 1;
        if (ev.speedStep) {
          sfx.speedDash();
          this.spawnBurst((ev.fromX ?? ev.x) + 0.5, (ev.fromY ?? ev.y) + 0.65, '#6be4ff', 8);
        } else {
          sfx.step(ev.surface ?? 'stone');
        }
        if (ev.surface === 'water') {
          this.spawnBurst(ev.x + 0.5, ev.y + 0.72, '#7ef4ff', 5);
        }
      } else if (ev.type === 'door') {
        sfx.doorOpen();
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#c99b63', 6);
      } else if (ev.type === 'chest') {
        // 3-stage realistic chest opening:
        //  1) Hero reaches hands out & unlatches clasp (chestLatch SFX + lid wiggle)
        //  2) Lid swings wide open (chestOpen creak + thud + treasure chime + loot emerges)
        //  3) Opened chest stays visible briefly, then fades away cleanly leaving loot on tile!
        sfx.chestLatch();
        this.chestAnims.push({
          x: ev.x,
          y: ev.y,
          heroDx: ev.x - (ev.fromX ?? state.hero.x),
          heroDy: ev.y - (ev.fromY ?? state.hero.y),
          age: 0,
          openMoment: 0.24,
          duration: 0.96,
          chestTier: ev.chestTier ?? 'normal',
          itemVisual: ev.itemVisual,
          itemQuality: ev.itemQuality,
          text: ev.text,
          soundPlayed: false,
        });
      } else if (ev.type === 'sharpen') {
        this.heroInteractTimer = 0.28;
        sfx.sharpenClang();
        this.spawnBurst(ev.x + 0.5, ev.y + 0.4, '#ffe082', 16);
        this.spawnBurst(ev.x + 0.5, ev.y + 0.4, '#7ef4ff', 10);
        if (ev.text) {
          this.floats.push({ x: ev.x + 0.5, y: ev.y - 0.1, text: ev.text, color: '#ffe082', age: 0, duration: 0.9 });
        }
      } else if (ev.type === 'pickup') {
        this.heroInteractTimer = 0.18;
        sfx.pickup(!!ev.isGold);
        if (ev.itemVisual) {
          this.itemPops.push({ x: ev.x + 0.5, y: ev.y + 0.25, visual: ev.itemVisual, quality: ev.itemQuality, potionEffect: ev.potionEffect, age: 0, duration: 0.62 });
        }
        if (ev.text) {
          this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: ev.isGold ? '#f2be54' : '#6ee7a8', age: 0, duration: 0.8 });
        }
      } else if (ev.type === 'hero_spell') {
        // 3-Stage Realistic Elemental Spell Choreography:
        // Stage 1 (0..0.06s): cast focus + elemental SFX -> Stage 2 (0.06..0.22s): travel/manifest -> Stage 3: grounded impact!
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const tx = ev.targetX ?? ev.x;
        const ty = ev.targetY ?? ev.y;
        const elem: MagicElement = ev.element ?? 'fire';
        const elemColors: Record<MagicElement, { hex: string; rgb: string }> = {
          fire:  { hex: '#ff8a3d', rgb: '255, 138, 61' },
          water: { hex: '#6be4ff', rgb: '107, 228, 255' },
          earth: { hex: '#d4a359', rgb: '212, 163, 89' },
          air:   { hex: '#8ef5d4', rgb: '142, 245, 212' },
          light: { hex: '#ffe885', rgb: '255, 232, 133' },
          dark:  { hex: '#b678ff', rgb: '182, 120, 255' },
        };
        const pal = elemColors[elem];
        this.heroInteractTimer = 0.24;
        sfx.castSpell(elem);
        this.rings.push({ x: fx + 0.5, y: fy + 0.5, age: 0, duration: 0.24, color: pal.rgb });

        const travelDur = Math.max(0.10, Math.min(0.18, Math.hypot(tx - fx, ty - fy) * 0.032));
        this.schedule(0.06, () => {
          if (tx !== fx || ty !== fy) {
            this.projectiles.push({
              x1: fx + 0.5, y1: fy + 0.45,
              x2: tx + 0.5, y2: ty + 0.45,
              color: pal.hex, age: 0, duration: travelDur,
              kind: 'spell', element: elem,
            });
          }
        });

        const impactDelay = 0.06 + travelDur;
        if (ev.killed && ev.enemyKind && ev.actorId !== undefined) {
          this.dyingGhosts.push({
            id: ev.actorId, kind: ev.enemyKind, x: tx, y: ty,
            facing: fx > tx ? 1 : -1, age: 0, impactTime: impactDelay, duration: impactDelay + 0.22,
            recoilX: Math.sign(tx - fx) * 0.2, recoilY: Math.sign(ty - fy) * 0.16,
          });
        }

        this.schedule(impactDelay, () => {
          this.rings.push({ x: tx + 0.5, y: ty + 0.5, age: 0, duration: elem === 'light' ? 0.52 : 0.34, color: pal.rgb });
          this.spawnBurst(tx + 0.5, ty + 0.5, pal.hex, elem === 'earth' ? 12 : 9);
          if ((ev.value ?? 0) > 0) {
            sfx.hitImpact(elem === 'earth' || elem === 'light');
            this.shakeTimer = Math.max(this.shakeTimer, elem === 'earth' ? 0.14 : 0.08);
            this.floats.push({
              x: tx + 0.5, y: ty + 0.08,
              text: ev.text ?? `-${ev.value}`,
              color: pal.hex, age: 0, duration: 0.9,
            });
            if (ev.actorId !== undefined) {
              const evis = this.enemyVis.get(ev.actorId);
              if (evis) {
                evis.flash = 0.18;
                evis.recoilX = Math.sign(tx - fx) * 0.22;
                evis.recoilY = Math.sign(ty - fy) * 0.18;
              }
            }
            if (ev.killed) {
              this.schedule(0.06, () => {
                sfx.enemyDie();
                this.spawnBurst(tx + 0.5, ty + 0.5, pal.hex, 12);
              });
            }
          } else if (ev.text) {
            this.floats.push({ x: tx + 0.5, y: ty + 0.05, text: ev.text, color: '#cbd5e8', age: 0, duration: 0.8 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'knockback') {
        this.schedule(0.18, () => {
          if ((ev.value ?? 0) > 0) {
            sfx.knockbackThud();
            this.shakeTimer = Math.max(this.shakeTimer, 0.13);
            this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#d4c2a1', 10);
          }
          if (ev.text) {
            this.floats.push({
              x: ev.x + 0.5, y: ev.y - 0.12,
              text: ev.text,
              color: (ev.value ?? 0) > 0 ? '#ffd085' : '#9bf5d8',
              age: 0, duration: 0.9,
            });
          }
        });
      } else if (ev.type === 'stun') {
        this.schedule(0.22, () => {
          this.floats.push({ x: ev.x + 0.5, y: ev.y - 0.18, text: ev.text ?? 'SERSEM!', color: '#f2be54', age: 0, duration: 0.9 });
        });
      } else if (ev.type === 'equip') {
        this.heroInteractTimer = 0.24;
        sfx.equipGear();
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#f2be54', 8);
      } else if (ev.type === 'hero_attack') {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const tx = ev.targetX ?? ev.x;
        const ty = ev.targetY ?? ev.y;
        const dx = tx - fx;
        const dy = ty - fy;
        const ang = Math.atan2(dy, dx);
        const dmgKind = ev.dmgType ?? 'slash';

        const isSpearStrike = !ev.ranged && (
          ev.weaponVisual === 'spear' ||
          ev.weaponVisual === 'halberd' ||
          ev.weaponVisual === 'trident' ||
          ev.weaponVisual === 'dragon_lance'
        );

        const isDaggerStrike = !ev.ranged && (
          ev.weaponVisual === 'dagger' ||
          ev.weaponVisual === 'dagger_stiletto' ||
          ev.weaponVisual === 'dagger_assassin' ||
          ev.weaponVisual === 'dagger_kris'
        );
        const isFistStrike = !ev.ranged && (
          ev.weaponVisual === 'fist_knuckle' ||
          ev.weaponVisual === 'fist_claw' ||
          ev.weaponVisual === 'fist_cestus' ||
          ev.weaponVisual === 'fist_titan'
        );
        const isTwoHanded = ev.weaponGrip === '2h';

        if (ev.ranged) {
          // Dedicated Bow Shooting Animation: 0..0.13s draw bowstring back -> 0.13s release + arrow flight -> 0.24s impact!
          this.heroBowTimer = 0.28;
          this.schedule(0.13, () => {
            sfx.bowShoot();
            this.projectiles.push({ x1: fx + 0.5, y1: fy + 0.45, x2: tx + 0.5, y2: ty + 0.45, color: '#9bf5ff', age: 0, duration: 0.11, kind: 'arrow' });
          });
        } else if (isSpearStrike) {
          // Realistic Horizontal Spear/Polearm Thrust (2H >=4 weight heavier & deeper than 1H <4!)
          this.heroAttackAnim = {
            dx: Math.sign(dx) * (isTwoHanded ? 0.18 : 0.14),
            dy: Math.sign(dy) * (isTwoHanded ? 0.18 : 0.14),
            age: 0,
            duration: isTwoHanded ? 0.40 : 0.30,
            isSpear: true,
            rawDx: dx,
            rawDy: dy,
          };
          this.schedule(0.08, () => (isTwoHanded ? sfx.heavySwing() : sfx.swordSwing()));
        } else if (isFistStrike && isTwoHanded) {
          // Dual-Wield Fist Weapons (>= 8 weight): weighty 1-2 left-jab + heavy right-cross combo!
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.36, dy: Math.sign(dy) * 0.36, age: 0, duration: 0.44 };
          this.schedule(0.08, () => sfx.swordSwing());
          this.schedule(0.20, () => sfx.heavySwing());
          const reachRad = ev.crit ? 0.62 : 0.50;
          this.schedule(0.22, () => {
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: ang,
              color: ev.crit ? '#7ef4ff' : '#ffb86b',
              age: 0, duration: 0.22, radius: reachRad,
              kind: 'crush',
            });
          });
        } else if (isTwoHanded) {
          // Weighty Two-Handed (>= 8 weight) Overhead Smash (Axe/Maul) or Wide Cleave (Sword)!
          const is2HSword = ev.weaponVisual === 'runeblade' || ev.weaponVisual === 'sword_curved' || ev.weaponVisual === 'greatsword' || ev.weaponVisual === 'sword_special';
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.42, dy: Math.sign(dy) * 0.42, age: 0, duration: is2HSword ? 0.34 : 0.38 };
          this.schedule(0.10, () => sfx.heavySwing());
          const reachRad = ev.crit ? 0.74 : 0.64;
          this.schedule(0.13, () => {
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: ang,
              color: ev.crit ? '#7ef4ff' : (dmgKind === 'crush' ? '#ffb86b' : '#ffe8a3'),
              age: 0, duration: 0.24, radius: reachRad,
              kind: dmgKind,
            });
          });
        } else if (isDaggerStrike) {
          // Character-matched Dagger Strike (Reverse whip-slash / Viper needle thrust / Kris dive-stab)!
          const durD = ev.weaponVisual === 'dagger_stiletto' ? 0.30 : 0.34;
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.34, dy: Math.sign(dy) * 0.34, age: 0, duration: durD };
          this.schedule(0.07, () => sfx.swordSwing());
          this.schedule(0.10, () => {
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: ang,
              color: ev.crit ? '#7ef4ff' : '#e2f4ff',
              age: 0, duration: 0.19, radius: ev.crit ? 0.56 : 0.44,
              kind: 'pierce',
            });
          });
        } else {
          // Crisp One-Handed (< 8 weight): coiled 1H Fist power punch, momentum Mace bash, or diagonal Sword/Axe slash!
          const is1HBlunt = dmgKind === 'crush' && !isFistStrike;
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.34, dy: Math.sign(dy) * 0.34, age: 0, duration: isFistStrike ? 0.34 : is1HBlunt ? 0.28 : 0.22 };
          if (isFistStrike || is1HBlunt) this.schedule(0.08, () => sfx.swordSwing());
          else sfx.swordSwing();
          const reachRad = ev.crit ? 0.60 : 0.48;
          this.schedule(isFistStrike ? 0.11 : 0, () => {
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: ang,
              color: ev.crit ? '#7ef4ff' : (dmgKind === 'crush' ? '#ffb86b' : '#ffe8a3'),
              age: 0, duration: 0.20, radius: reachRad,
              kind: dmgKind,
            });
          });
        }

        const impactDelay = ev.ranged ? 0.24 : isSpearStrike ? (isTwoHanded ? 0.20 : 0.15) : (isFistStrike && isTwoHanded) ? 0.22 : isTwoHanded ? 0.16 : isDaggerStrike ? 0.12 : isFistStrike ? 0.13 : (dmgKind === 'crush' ? 0.12 : 0.085);
        if (ev.killed && ev.enemyKind && ev.actorId !== undefined) {
          this.dyingGhosts.push({
            id: ev.actorId, kind: ev.enemyKind, x: tx, y: ty,
            facing: fx > tx ? 1 : -1, age: 0, impactTime: impactDelay, duration: impactDelay + 0.2,
            recoilX: Math.sign(dx) * 0.22, recoilY: Math.sign(dy) * 0.18,
          });
        }

        this.schedule(impactDelay, () => {
          if (ev.physImmune || ev.zeroReason) {
            if (ev.zeroReason === 'blocked') {
              sfx.equipGear(); // Metallic armor block!
              this.floats.push({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? 'ENGELLENDİ!', color: '#9be8ff', age: 0, duration: 0.85 });
              this.spawnBurst(tx + 0.5, ty + 0.5, '#9be8ff', 8);
            } else if (ev.zeroReason === 'miss') {
              sfx.evadeWhoosh();
              this.floats.push({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? 'ISKALADI!', color: '#cbd5e8', age: 0, duration: 0.82 });
            } else if (ev.zeroReason === 'stopped') {
              sfx.searchPing();
              this.floats.push({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? 'DURDURULDU!', color: '#c796ff', age: 0, duration: 0.85 });
              this.spawnBurst(tx + 0.5, ty + 0.5, '#b678ff', 8);
            } else if (ev.text) {
              sfx.evadeWhoosh();
              this.floats.push({
                x: tx + 0.5, y: ty + 0.05,
                text: ev.text,
                color: ev.text === 'ENGEL' ? '#cbd5e8' : '#c796ff',
                age: 0, duration: 0.85,
              });
              this.spawnBurst(tx + 0.5, ty + 0.5, ev.text === 'ENGEL' ? '#cbd5e8' : '#b678ff', 8);
            } else {
              // Empty tile ranged shot: subtle stone puff, zero text!
              this.spawnBurst(tx + 0.5, ty + 0.5, '#cbd5e8', 5);
            }
            if (onBeatComplete) onBeatComplete();
            return;
          }
          sfx.hitImpact(!!ev.crit);
          this.floats.push({
            x: tx + 0.5, y: ty + 0.1,
            text: ev.text ?? `-${ev.value ?? 1}`,
            color: ev.surprise ? '#ffe47a' : (ev.crit ? '#7ef4ff' : '#ffe082'),
            age: 0, duration: ev.surprise ? 1.0 : 0.85,
          });
          // Grounded physical hit feedback (no flashy neon fireworks on regular strikes!)
          if (ev.crit || ev.surprise) {
            this.spawnBurst(tx + 0.5, ty + 0.5, '#ffe47a', 6);
            this.shakeTimer = Math.max(this.shakeTimer, 0.12);
          } else {
            this.spawnBurst(tx + 0.5, ty + 0.5, '#d6b28a', 3);
            this.shakeTimer = Math.max(this.shakeTimer, 0.06);
          }
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.flash = 0.16;
              evis.recoilX = Math.sign(dx) * 0.22;
              evis.recoilY = Math.sign(dy) * 0.18;
            }
          }
          if (ev.killed) {
            this.schedule(0.06, () => {
              sfx.enemyDie();
              this.spawnBurst(tx + 0.5, ty + 0.5, '#ff7a92', 12);
            });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'evade') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.evadeWhoosh();
          this.heroRecoilX = (state.hero.facing ?? 1) * -0.22;
          this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text ?? 'ISKALANDI!', color: '#6ee7a8', age: 0, duration: 0.85 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'resist') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.searchPing();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.35, color: '107, 228, 255' });
          this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text ?? 'DURDURULDU!', color: '#7ef4ff', age: 0, duration: 0.85 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'enemy_spell') {
        const fx = ev.fromX ?? ev.x;
        const fy = ev.fromY ?? ev.y;
        const elemColors: Record<string, string> = {
          dark: '#b678ff',
          light: '#ffe787',
          fire: '#ff784f',
          water: '#4dc8ff',
          earth: '#c99c5b',
          air: '#9bf5d8',
        };
        const col = elemColors[ev.element ?? 'dark'] ?? '#b678ff';
        this.schedule(enemyPhaseDelay, () => {
          sfx.sparkZap();
          this.projectiles.push({ x1: fx + 0.5, y1: fy + 0.45, x2: ev.x + 0.5, y2: ev.y + 0.45, color: col, age: 0, duration: 0.14, kind: 'spell' });
          this.schedule(0.13, () => {
            sfx.heroHurt();
            this.heroFlashTimer = 0.18;
            this.damageVignette = 0.62;
            this.shakeTimer = Math.max(this.shakeTimer, 0.18);
            this.floats.push({ x: ev.x + 0.5, y: ev.y + 0.1, text: ev.text ?? `-${ev.value ?? 1}`, color: col, age: 0, duration: 0.85 });
            this.spawnBurst(ev.x + 0.5, ev.y + 0.5, col, 14);
            if (onBeatComplete) onBeatComplete();
          });
        });
      } else if (ev.type === 'enemy_attack') {
        const fx = ev.fromX ?? ev.x;
        const fy = ev.fromY ?? ev.y;
        const tx = ev.targetX ?? state.hero.x;
        const ty = ev.targetY ?? state.hero.y;
        const dx = tx - fx;
        const dy = ty - fy;
        const ang = Math.atan2(dy, dx);

        this.schedule(enemyPhaseDelay, () => {
          if (ev.ranged) {
            sfx.bowShoot();
            this.projectiles.push({
              x1: fx + 0.5, y1: fy + 0.45, x2: tx + 0.5, y2: ty + 0.45,
              color: '#ffd666', age: 0, duration: 0.12, kind: 'arrow',
            });
          } else {
            if (ev.actorId !== undefined) {
              const evis = this.enemyVis.get(ev.actorId);
              if (evis) evis.lunge = { dx: dx * 0.42, dy: dy * 0.42, age: 0, duration: 0.22 };
            }
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: ang,
              color: ev.crit ? '#ff2e5e' : '#ff859d',
              age: 0, duration: 0.18, radius: ev.crit ? 0.6 : 0.46,
              kind: ev.dmgType ?? 'slash',
            });
          }
          this.schedule(ev.ranged ? 0.12 : 0.085, () => {
            if ((ev.value ?? 0) > 0) {
              sfx.heroHurt();
              this.heroFlashTimer = 0.14;
              this.heroRecoilX = Math.sign(dx) * 0.2;
              this.heroRecoilY = Math.sign(dy) * 0.16;
              if (ev.crit) this.damageVignette = 0.35;
              this.shakeTimer = Math.max(this.shakeTimer, ev.crit ? 0.16 : 0.1);
            } else if (ev.zeroReason === 'miss') {
              sfx.evadeWhoosh();
            } else {
              sfx.equipGear(); // Metallic armor block!
            }
            this.floats.push({
              x: tx + 0.5, y: ty + 0.1,
              text: ev.text ?? `-${ev.value ?? 1}`,
              color: (ev.value ?? 0) > 0 ? '#ff5470' : ev.zeroReason === 'miss' ? '#cbd5e8' : '#9be8ff',
              age: 0, duration: 0.85,
            });
            if (ev.zeroReason === 'blocked') {
              this.spawnBurst(tx + 0.5, ty + 0.5, '#c4d8f2', 4);
            } else if ((ev.value ?? 0) > 0) {
              this.spawnBurst(tx + 0.5, ty + 0.5, '#c9384e', 4);
            }
            if (onBeatComplete) onBeatComplete();
          });
        });
      } else if (ev.type === 'damage') {
        const delay = ev.phase === 'enemy' ? enemyPhaseDelay + 0.12 : 0.12;
        this.schedule(delay, () => {
          sfx.heroHurt();
          this.heroFlashTimer = 0.14;
          this.shakeTimer = Math.max(this.shakeTimer, 0.1);
          this.floats.push({
            x: ev.x + 0.5, y: ev.y + 0.1,
            text: ev.text ?? `-${ev.value ?? 1}`,
            color: '#ff5470', age: 0, duration: 0.85,
          });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#c9384e', 4);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'heal') {
        this.heroInteractTimer = 0.26;
        if (ev.itemVisual === 'food_ration' || ev.itemVisual === 'food_apple') sfx.foodCrunch();
        else sfx.potionDrink();
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.48, color: '110, 231, 168' });
        if (ev.itemVisual) {
          this.itemPops.push({ x: ev.x + 0.5, y: ev.y + 0.2, visual: ev.itemVisual, quality: ev.itemQuality, potionEffect: ev.potionEffect, age: 0, duration: 0.65 });
        }
        this.floats.push({
          x: ev.x + 0.5, y: ev.y + 0.1,
          text: ev.text ?? `+${ev.value ?? 1}`,
          color: '#6ee7a8', age: 0, duration: 0.85,
        });
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#5ef2a8', 12);
      } else if (ev.type === 'levelup' || ev.type === 'cloak' || ev.type === 'telegraph') {
        const delay = ev.type === 'telegraph' ? enemyPhaseDelay : 0;
        this.schedule(delay, () => {
          if (ev.type === 'levelup') sfx.levelUpFanfare();
          else if (ev.type === 'telegraph') sfx.telegraphWarn();
          else if (ev.type === 'cloak') sfx.searchPing();
          this.floats.push({
            x: ev.x + 0.5, y: ev.y - 0.1,
            text: ev.text ?? '!',
            color: ev.type === 'telegraph' ? '#ff4d6d' : '#7ef4ff',
            age: 0, duration: 1.05,
          });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, ev.type === 'telegraph' ? '#ff4d6d' : '#7ef4ff', 14);
        });
      } else if (ev.type === 'search') {
        // Smooth Outward Clockwise Spiral Wave with gentle fade-in & fade-out!
        this.heroSearchTimer = 0.72;
        sfx.searchPing();
        const tiles = [...(ev.scannedTiles ?? [])];
        tiles.sort((a, b) => {
          const rA = Math.hypot(a.x - ev.x, a.y - ev.y) > 1.55 ? 1 : 0;
          const rB = Math.hypot(b.x - ev.x, b.y - ev.y) > 1.55 ? 1 : 0;
          if (rA !== rB) return rA - rB;
          const angA = (Math.atan2(a.y - ev.y, a.x - ev.x) + Math.PI * 2.5) % (Math.PI * 2);
          const angB = (Math.atan2(b.y - ev.y, b.x - ev.x) + Math.PI * 2.5) % (Math.PI * 2);
          return angA - angB;
        });
        tiles.forEach((pt, idx) => {
          this.tileScans.push({
            x: pt.x,
            y: pt.y,
            delay: idx * 0.042,
            age: 0,
            duration: 0.72,
          });
        });
      } else if (ev.type === 'spark') {
        this.heroInteractTimer = 0.24;
        sfx.sparkZap();
        this.bolts.push({
          x1: state.hero.x + 0.5, y1: state.hero.y + 0.5,
          x2: ev.x + 0.5, y2: ev.y + 0.5, age: 0,
        });
        if (ev.killed && ev.enemyKind && ev.actorId !== undefined) {
          this.dyingGhosts.push({
            id: ev.actorId, kind: ev.enemyKind, x: ev.x, y: ev.y,
            facing: state.hero.x > ev.x ? 1 : -1, age: 0, impactTime: 0.07, duration: 0.25,
            recoilX: 0, recoilY: -0.1,
          });
        }
        this.schedule(0.07, () => {
          sfx.hitImpact(true);
          this.floats.push({
            x: ev.x + 0.5, y: ev.y + 0.1,
            text: `-${ev.value ?? 1}`, color: '#7ef4ff', age: 0, duration: 0.85,
          });
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#7ef4ff', 14);
          this.shakeTimer = Math.max(this.shakeTimer, 0.16);
          if (ev.killed) sfx.enemyDie();
        });
      } else if (ev.type === 'trap_found') {
        sfx.trapReveal();
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.58, color: '255, 110, 130' });
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffe082', 12);
        if (ev.text) {
          this.floats.push({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#ff8da3', age: 0, duration: 1.05 });
        }
      } else if (ev.type === 'trap') {
        // Realistic physical trap feedback (NO full-screen flash, NO neon fireworks! Armory spike audio handled by 3-stage spikeVis!)
        if ((state.floor.armorySpikes ?? []).length === 0) {
          sfx.spikeRise();
        }
        this.shakeTimer = Math.max(this.shakeTimer, 0.14);
      } else if (ev.type === 'stairs') {
        this.snapToState(state);
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#7ef4ff', 14);
      } else if (ev.type === 'death') {
        this.schedule(enemyPhaseDelay + 0.1, () => {
          sfx.enemyDie();
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ff385c', 24);
          this.shakeTimer = 0.35;
          this.damageVignette = 0.9;
          if (onBeatComplete) onBeatComplete();
        });
      }
    }
  }

  private spawnBurst(tx: number, ty: number, color: string, count: number): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.4;
      this.particles.push({
        x: tx, y: ty,
        vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 0.8,
        life: 0, maxLife: 0.34 + Math.random() * 0.28,
        color, size: Math.random() < 0.45 ? 3.5 : 2.2,
      });
    }
  }

  private getHeroVisualGear(state: GameState): HeroVisualGear {
    const eq = state.hero.equipment;
    const findItem = (id: number | null) => state.hero.inventory.find((i) => i.id === id);
    const hd = findItem(eq.head);
    const bd = findItem(eq.body);
    const bt = findItem(eq.boots);
    const wp = findItem(eq.weapon);
    return {
      head: hd?.visual ?? null,
      body: bd?.visual ?? null,
      boots: bt?.visual ?? null,
      weapon: wp?.visual ?? null,
      weaponGrip: wp ? computeWeaponGrip(wp.visual, wp.weight ?? 6, wp.ranged) : undefined,
      weaponWeight: wp?.weight,
      headQuality: hd?.quality,
      bodyQuality: bd?.quality,
      bootsQuality: bt?.quality,
      weaponQuality: wp?.quality,
    };
  }

  render(state: GameState, t: number, dt: number): void {
    if (!this.initialized) this.snapToState(state);

    // Advance scheduled combat choreography beats!
    for (let i = this.scheduledBeats.length - 1; i >= 0; i--) {
      const beat = this.scheduledBeats[i];
      beat.delay -= dt;
      if (beat.delay <= 0) {
        this.scheduledBeats.splice(i, 1);
        beat.run();
      }
    }

    const lerpF = Math.min(1, dt * 19);
    this.heroVisX += (state.hero.x - this.heroVisX) * lerpF;
    this.heroVisY += (state.hero.y - this.heroVisY) * lerpF;
    this.camX += (this.heroVisX - this.camX) * Math.min(1, dt * 9);
    this.camY += (this.heroVisY - this.camY) * Math.min(1, dt * 9);

    if (this.heroWalkTimer > 0) this.heroWalkTimer = Math.max(0, this.heroWalkTimer - dt);
    if (this.heroInteractTimer > 0) this.heroInteractTimer = Math.max(0, this.heroInteractTimer - dt);
    if (this.heroSearchTimer > 0) this.heroSearchTimer = Math.max(0, this.heroSearchTimer - dt);
    if (this.heroBowTimer > 0) this.heroBowTimer = Math.max(0, this.heroBowTimer - dt);
    if (this.heroFlashTimer > 0) this.heroFlashTimer = Math.max(0, this.heroFlashTimer - dt);
    this.heroRecoilX *= Math.max(0, 1 - dt * 16);
    this.heroRecoilY *= Math.max(0, 1 - dt * 16);
    if (this.heroAttackAnim) {
      this.heroAttackAnim.age += dt;
      if (this.heroAttackAnim.age >= this.heroAttackAnim.duration) this.heroAttackAnim = null;
    }

    const aliveIds = new Set<number>();
    for (const e of state.enemies) {
      aliveIds.add(e.id);
      const cur = this.enemyVis.get(e.id);
      if (!cur) {
        this.enemyVis.set(e.id, { x: e.x, y: e.y, walkTimer: 0, lunge: null, recoilX: 0, recoilY: 0, flash: 0 });
      } else {
        if (Math.hypot(e.x - cur.x, e.y - cur.y) > 0.08) cur.walkTimer = 0.14;
        cur.x += (e.x - cur.x) * lerpF;
        cur.y += (e.y - cur.y) * lerpF;
        if (cur.walkTimer > 0) cur.walkTimer = Math.max(0, cur.walkTimer - dt);
        if (cur.flash > 0) cur.flash = Math.max(0, cur.flash - dt);
        cur.recoilX *= Math.max(0, 1 - dt * 16);
        cur.recoilY *= Math.max(0, 1 - dt * 16);
        if (cur.lunge) {
          cur.lunge.age += dt;
          if (cur.lunge.age >= cur.lunge.duration) cur.lunge = null;
        }
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 6);
    }
    for (const id of this.enemyVis.keys()) {
      if (!aliveIds.has(id)) this.enemyVis.delete(id);
    }
    if (state.hero.hitFlash > 0) state.hero.hitFlash = Math.max(0, state.hero.hitFlash - dt * 6);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.damageVignette > 0) this.damageVignette = Math.max(0, this.damageVignette - dt * 1.8);

    const shakeCssX = this.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;
    const shakeCssY = this.shakeTimer > 0 ? (Math.random() - 0.5) * 6 : 0;

    // ---------------------------------------------------------------------
    // PASS 1: Crisp Pixel-Art Architecture on Offscreen World Buffer
    // ---------------------------------------------------------------------
    const wCtx = this.wCtx;
    const wW = this.worldCanvas.width;
    const wH = this.worldCanvas.height;
    wCtx.imageSmoothingEnabled = false;
    // Pure pitch-black negative space — seamless with solid wall interiors!
    wCtx.fillStyle = '#030408';
    wCtx.fillRect(0, 0, wW, wH);

    const wOffX = Math.round(wW / 2 - (this.camX + 0.5) * PIX_TILE);
    const wOffY = Math.round(wH / 2 - (this.camY + 0.5) * PIX_TILE);

    const f = state.floor;
    const minX = Math.max(0, Math.floor(-wOffX / PIX_TILE) - 1);
    const maxX = Math.min(f.width - 1, Math.ceil((wW - wOffX) / PIX_TILE) + 1);
    const minY = Math.max(0, Math.floor(-wOffY / PIX_TILE) - 1);
    const maxY = Math.min(f.height - 1, Math.ceil((wH - wOffY) / PIX_TILE) + 1);

    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const idx = gy * f.width + gx;
        if (f.explored[idx] !== 1) continue;
        const tile = f.tiles[idx] as Tile;
        if (tile === Tile.Void) continue;
        const px = wOffX + gx * PIX_TILE;
        const py = wOffY + gy * PIX_TILE;
        this.drawPixelTile(wCtx, f, gx, gy, px, py, tile, t);

        if (f.visible[idx] !== 1) {
          // Original Dungeon Memories Fog: nocturnal cyan-indigo memory veil!
          wCtx.fillStyle = 'rgba(7, 13, 28, 0.64)';
          wCtx.fillRect(px, py, PIX_TILE, PIX_TILE);
        }
      }
    }

    // Wall braziers on pixel buffer
    for (const torch of f.torches) {
      const idx = torch.y * f.width + torch.x;
      if (f.explored[idx] !== 1) continue;
      const px = wOffX + torch.x * PIX_TILE;
      const py = wOffY + torch.y * PIX_TILE;
      if (px < -PIX_TILE || px > wW + PIX_TILE || py < -PIX_TILE || py > wH + PIX_TILE) continue;
      this.drawPixelBrazier(wCtx, px, py, torch.x, t, f.visible[idx] === 1);
    }

    // Wall-mounted Sewer Drain Grates pouring water into rooms!
    for (const drain of f.sewerDrains ?? []) {
      const idx = drain.y * f.width + drain.x;
      if (f.explored[idx] !== 1) continue;
      const px = wOffX + drain.x * PIX_TILE;
      const py = wOffY + drain.y * PIX_TILE;
      if (px < -PIX_TILE || px > wW + PIX_TILE || py < -PIX_TILE || py > wH + PIX_TILE) continue;
      this.drawPixelSewerDrain(wCtx, px, py, drain.x, t, f.visible[idx] === 1);
    }

    // ---------------------------------------------------------------------
    // PASS 2: Blit Crisp Pixel Dungeon + Smooth HiDPI Illustrated Characters!
    // ---------------------------------------------------------------------
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.fillStyle = '#030408';
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    // Exact alignment transform between pixel buffer and HiDPI CSS coordinates
    const scaleToCss = this.tileCssPx / PIX_TILE;
    const cssOffX = this.cssW / 2 - (this.camX + 0.5) * this.tileCssPx + shakeCssX;
    const cssOffY = this.cssH / 2 - (this.camY + 0.5) * this.tileCssPx + shakeCssY;

    const blitX = cssOffX - wOffX * scaleToCss;
    const blitY = cssOffY - wOffY * scaleToCss;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.worldCanvas, blitX, blitY, wW * scaleToCss, wH * scaleToCss);
    ctx.imageSmoothingEnabled = true;

    const tileToCss = (tx: number, ty: number): [number, number] => [
      cssOffX + tx * this.tileCssPx,
      cssOffY + ty * this.tileCssPx,
    ];

    // Tactical Aim / Throw / Spell Range & Trajectory Overlay
    if (this.aimPreview && state.alive) {
      const { range, color, allowSelf } = this.aimPreview;
      const hx0 = state.hero.x;
      const hy0 = state.hero.y;
      const ts = this.tileCssPx;
      ctx.save();
      for (let ty = Math.max(0, hy0 - range); ty <= Math.min(f.height - 1, hy0 + range); ty++) {
        for (let tx = Math.max(0, hx0 - range); tx <= Math.min(f.width - 1, hx0 + range); tx++) {
          if (!allowSelf && tx === hx0 && ty === hy0) continue;
          if (Math.hypot(tx - hx0, ty - hy0) > range + 0.5) continue;
          if (f.visible[ty * f.width + tx] !== 1) continue;
          const tl = f.tiles[ty * f.width + tx] as Tile;
          if (tl === Tile.Void || tl === Tile.Wall || tl === Tile.SecretDoor || tl === Tile.Pillar) continue;
          const [px, py] = tileToCss(tx, ty);
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.14;
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
        }
      }
      if (this.hoverTile) {
        const { x, y } = this.hoverTile;
        const d = Math.hypot(x - hx0, y - hy0);
        if ((allowSelf || d > 0) && d <= range + 0.5 && x >= 0 && y >= 0 && x < f.width && y < f.height && f.visible[y * f.width + x] === 1) {
          const [x1, y1] = tileToCss(hx0 + 0.5, hy0 + 0.5);
          const [x2, y2] = tileToCss(x + 0.5, y + 0.5);
          ctx.globalAlpha = 0.72;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.setLineDash([]);
          const [rx, ry] = tileToCss(x, y);
          ctx.globalAlpha = 0.9;
          ctx.strokeRect(rx + 2, ry + 2, ts - 4, ts - 4);
        }
      }
      ctx.restore();
    }

    // Path preview & hover ring
    if (this.previewPath.length > 0) {
      for (let i = 0; i < this.previewPath.length; i++) {
        const pt = this.previewPath[i];
        const [cx, cy] = tileToCss(pt.x + 0.5, pt.y + 0.5);
        const isLast = i === this.previewPath.length - 1;
        ctx.fillStyle = isLast ? 'rgba(107, 228, 255, 0.85)' : 'rgba(107, 228, 255, 0.45)';
        ctx.beginPath();
        ctx.arc(cx, cy, isLast ? 5 : 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (this.hoverTile) {
      const { x, y } = this.hoverTile;
      if (x >= 0 && y >= 0 && x < f.width && y < f.height && f.explored[y * f.width + x] === 1) {
        const tile = f.tiles[y * f.width + x] as Tile;
        if (tile !== Tile.Void && tile !== Tile.Wall && tile !== Tile.Pillar) {
          const [hx, hy] = tileToCss(x, y);
          ctx.strokeStyle = 'rgba(126, 244, 255, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(hx + 2, hy + 2, this.tileCssPx - 4, this.tileCssPx - 4);
        }
      }
    }

    // Track newly-added & just-removed hazards for smooth Fade-In & Fade-Out (zero sudden pop/vanish!)
    const curHazardKeys = new Set<string>();
    for (const hz of f.hazards ?? []) {
      const key = `${hz.x},${hz.y},${hz.kind}`;
      curHazardKeys.add(key);
      if (!this.prevHazardMap.has(key)) {
        this.prevHazardMap.set(key, { x: hz.x, y: hz.y, kind: hz.kind });
        this.hazardFadeIn.set(key, 0);
      } else {
        const curA = this.hazardFadeIn.get(key) ?? 1;
        if (curA < 1) this.hazardFadeIn.set(key, Math.min(1, curA + dt / 0.22));
      }
    }
    for (const [key, prev] of this.prevHazardMap.entries()) {
      if (!curHazardKeys.has(key)) {
        this.dyingHazards.push({ x: prev.x, y: prev.y, kind: prev.kind, age: 0, duration: 0.62 });
        this.prevHazardMap.delete(key);
        this.hazardFadeIn.delete(key);
      }
    }
    for (let i = this.dyingHazards.length - 1; i >= 0; i--) {
      this.dyingHazards[i].age += dt;
      if (this.dyingHazards[i].age >= this.dyingHazards[i].duration) this.dyingHazards.splice(i, 1);
    }

    // Build combined render list of Active + Fading-Out Hazards with smooth alpha!
    const frostDrawList: Array<{ x: number; y: number; alpha: number }> = [];
    const fireDrawList: Array<{ x: number; y: number; alpha: number }> = [];
    const poolDrawList: Array<{ x: number; y: number; kind: 'heal' | 'mana'; alpha: number }> = [];

    for (const hz of f.hazards ?? []) {
      if (f.visible[hz.y * f.width + hz.x] !== 1) continue;
      const key = `${hz.x},${hz.y},${hz.kind}`;
      const fadeIn = this.hazardFadeIn.get(key) ?? 1;
      const alpha = fadeIn * fadeIn * (3 - 2 * fadeIn);
      if (hz.kind === 'frost') frostDrawList.push({ x: hz.x, y: hz.y, alpha });
      else if (hz.kind === 'fire') fireDrawList.push({ x: hz.x, y: hz.y, alpha });
      else poolDrawList.push({ x: hz.x, y: hz.y, kind: hz.kind, alpha });
    }
    for (const dh of this.dyingHazards) {
      if (f.visible[dh.y * f.width + dh.x] !== 1) continue;
      const u = Math.max(0, 1 - dh.age / dh.duration);
      const alpha = u * u; // Velvet fade-out!
      if (dh.kind === 'frost') frostDrawList.push({ x: dh.x, y: dh.y, alpha });
      else if (dh.kind === 'fire') fireDrawList.push({ x: dh.x, y: dh.y, alpha });
      else poolDrawList.push({ x: dh.x, y: dh.y, kind: dh.kind, alpha });
    }

    // 0) ACTIVE 2-TURN HEAL & MANA POTION POOLS (luminous rising vapor + floating + / diamond sparkles!)
    for (const pl of poolDrawList) {
      const [hx, hy] = tileToCss(pl.x, pl.y);
      const ts = this.tileCssPx;
      const cx = hx + ts * 0.5;
      const cy = hy + ts * 0.55;
      const pulse = 0.8 + 0.2 * Math.sin(t * 5.2 + pl.x + pl.y);
      ctx.save();
      ctx.globalAlpha = pl.alpha;
      const pg = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.72);
      if (pl.kind === 'heal') {
        pg.addColorStop(0, `rgba(255, 118, 152, ${(0.56 * pulse).toFixed(3)})`);
        pg.addColorStop(0.55, `rgba(224, 48, 86, ${(0.28 * pulse).toFixed(3)})`);
        pg.addColorStop(1, 'rgba(200, 30, 70, 0)');
      } else {
        pg.addColorStop(0, `rgba(120, 236, 255, ${(0.56 * pulse).toFixed(3)})`);
        pg.addColorStop(0.55, `rgba(42, 148, 240, ${(0.28 * pulse).toFixed(3)})`);
        pg.addColorStop(1, 'rgba(24, 96, 210, 0)');
      }
      ctx.fillStyle = pg;
      ctx.fillRect(cx - ts * 0.8, cy - ts * 0.8, ts * 1.6, ts * 1.6);

      // Gentle orbiting shimmer ring on floor
      ctx.strokeStyle = pl.kind === 'heal' ? 'rgba(255, 185, 204, 0.55)' : 'rgba(170, 246, 255, 0.58)';
      ctx.lineWidth = 1.4;
      const rAng = t * 2.4 + pl.x;
      ctx.beginPath();
      ctx.ellipse(cx, cy + ts * 0.12, ts * 0.34, ts * 0.18, 0, rAng, rAng + Math.PI * 1.2);
      ctx.stroke();

      // Rising mini emblems (+ for heal, diamond for mana)
      for (let i = 0; i < 3; i++) {
        const rise = ((t * 22 + i * 14 + pl.x * 7) % (ts * 0.75));
        const mx = hx + ts * (0.26 + i * 0.24) + Math.sin(t * 4 + i * 2) * 3;
        const my = hy + ts * 0.78 - rise;
        const ma = Math.sin((rise / (ts * 0.75)) * Math.PI);
        ctx.save();
        ctx.globalAlpha = pl.alpha * ma;
        if (pl.kind === 'heal') {
          ctx.fillStyle = '#ff9bb2';
          ctx.fillRect(mx - 3, my - 1, 6, 2);
          ctx.fillRect(mx - 1, my - 3, 2, 6);
        } else {
          ctx.fillStyle = '#9cf7ff';
          ctx.beginPath();
          ctx.moveTo(mx, my - 3.5); ctx.lineTo(mx + 2.8, my);
          ctx.lineTo(mx, my + 3.5); ctx.lineTo(mx - 2.8, my);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
    }

    // 1) PURE ORGANIC BLIZZARD FROST STORM (ZERO borders, ZERO tile outlines — purely feathered icy mist + blowing snow!)
    if (frostDrawList.length > 0) {
      const ts = this.tileCssPx;
      ctx.save();
      for (const fr of frostDrawList) {
        const [hx, hy] = tileToCss(fr.x, fr.y);
        const cx = hx + ts * 0.5;
        const cy = hy + ts * 0.5;
        const seed = fr.x * 19 + fr.y * 11;
        const driftX = Math.sin(t * 2.4 + seed) * 5;
        const driftY = Math.cos(t * 2.0 + seed) * 4;

        // Soft feathered cloud mist (blends organically with adjacent tiles — zero hard square edges!)
        const mist = ctx.createRadialGradient(cx + driftX, cy + driftY, 3, cx + driftX, cy + driftY, ts * 0.92);
        mist.addColorStop(0, `rgba(205, 246, 255, ${(0.34 * fr.alpha).toFixed(3)})`);
        mist.addColorStop(0.55, `rgba(128, 222, 255, ${(0.18 * fr.alpha).toFixed(3)})`);
        mist.addColorStop(1, 'rgba(110, 210, 255, 0)');
        ctx.fillStyle = mist;
        ctx.fillRect(cx - ts, cy - ts, ts * 2, ts * 2);

        // Sweeping diagonal blizzard wind wisp across tile
        ctx.strokeStyle = `rgba(232, 253, 255, ${(0.44 * fr.alpha).toFixed(3)})`;
        ctx.lineWidth = 1.5;
        ctx.lineCap = 'round';
        const wp = (t * 1.55 + (seed % 7) * 0.17) % 1;
        const wx = hx - 6 + wp * (ts + 10);
        const wy = hy + ((seed * 7) % ts) * 0.65 + wp * 14;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 16, wy + 7);
        ctx.stroke();

        // Blowing snowflakes
        ctx.fillStyle = `rgba(255, 255, 255, ${(0.88 * fr.alpha).toFixed(3)})`;
        for (let si = 0; si < 4; si++) {
          const sx = hx + (((t * (36 + si * 9) + seed * 13 + si * 29) % ts));
          const sy = hy + (((t * (20 + si * 6) + seed * 7 + si * 19) % ts));
          const sz = si === 0 ? 2.5 : 1.7;
          ctx.fillRect(sx, sy, sz, sz);
        }
      }
      ctx.restore();
    }

    // 2) BLAZING FIRE TILES (with smooth fade-in & shrinking fade-out as fire dies!)
    for (const fiItem of fireDrawList) {
      const [hx, hy] = tileToCss(fiItem.x, fiItem.y);
      const ts = this.tileCssPx;
      const a = fiItem.alpha;
      const scaleH = 0.35 + 0.65 * a;
      ctx.save();
      ctx.globalAlpha = a;
      const fg = ctx.createRadialGradient(hx + ts / 2, hy + ts * 0.62, 2, hx + ts / 2, hy + ts * 0.55, ts * 0.72);
      fg.addColorStop(0, 'rgba(255, 190, 50, 0.55)');
      fg.addColorStop(0.55, 'rgba(255, 76, 20, 0.36)');
      fg.addColorStop(1, 'rgba(255, 40, 0, 0)');
      ctx.fillStyle = fg;
      ctx.fillRect(hx - ts * 0.2, hy - ts * 0.2, ts * 1.4, ts * 1.4);

      for (let fi = 0; fi < 3; fi++) {
        const seed = fiItem.x * 13 + fiItem.y * 7 + fi * 19;
        const sway = Math.sin(t * 11 + seed) * 3.2;
        const hScale = (0.78 + 0.25 * Math.sin(t * 14 + seed * 1.3)) * scaleH;
        const bx = hx + ts * (0.24 + fi * 0.26);
        const by = hy + ts * (0.82 - (fi % 2) * 0.14);
        const fh = ts * 0.54 * hScale;
        const fw = ts * 0.18 * (0.55 + 0.45 * a);

        ctx.fillStyle = 'rgba(255, 86, 24, 0.88)';
        ctx.beginPath();
        ctx.moveTo(bx - fw, by);
        ctx.quadraticCurveTo(bx - fw * 0.7, by - fh * 0.6, bx + sway, by - fh);
        ctx.quadraticCurveTo(bx + fw * 0.7, by - fh * 0.6, bx + fw, by);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(255, 232, 110, 0.92)';
        ctx.beginPath();
        ctx.moveTo(bx - fw * 0.5, by);
        ctx.quadraticCurveTo(bx - fw * 0.25, by - fh * 0.4, bx + sway * 0.6, by - fh * 0.62);
        ctx.quadraticCurveTo(bx + fw * 0.25, by - fh * 0.4, bx + fw * 0.5, by);
        ctx.closePath();
        ctx.fill();
      }
      const spY = ((t * 28 + fiItem.x * 17 + fiItem.y * 11) % (ts * 0.8));
      ctx.fillStyle = '#fff29c';
      ctx.fillRect(hx + ts * 0.35 + Math.sin(t * 8 + fiItem.x) * 6, hy + ts * 0.78 - spY, 2.2, 2.2);
      ctx.restore();
    }

    // 3) CHOREOGRAPHED 3-STAGE ARMORY FLOOR SPIKES:
    //    Stage 1 (rising, 0.30s): sfx.spikeRise() + blades physically slide UP from floor sockets -> settle at steady idle height!
    //    Stage 2 (jab, 0.24s): on turn 2 while still active -> sfx.spikeJab() + crisp metallic re-thrust!
    //    Stage 3 (retracting, 0.34s): when trap ends -> sfx.spikeRetract() + blades smoothly slide BACK INTO floor sockets!
    const activeSpikeMap = new Map<string, { x: number; y: number; turns: number }>();
    for (const sp of f.armorySpikes ?? []) {
      activeSpikeMap.set(`${sp.x},${sp.y}`, sp);
    }
    let anySpikeRising = false;
    let anySpikeJab = false;
    let anySpikeRetracting = false;
    for (const [k, sp] of activeSpikeMap.entries()) {
      const vis = this.spikeVis.get(k);
      if (!vis) {
        anySpikeRising = true;
        this.spikeVis.set(k, {
          x: sp.x, y: sp.y, phase: 'rising', age: 0, duration: 0.30,
          delay: ((sp.x * 3 + sp.y * 5) % 4) * 0.018, lastTurns: sp.turns,
        });
      } else if (vis.phase === 'retracting') {
        anySpikeRising = true;
        vis.phase = 'rising'; vis.age = 0; vis.duration = 0.28; vis.delay = 0; vis.lastTurns = sp.turns;
      } else if (sp.turns < vis.lastTurns) {
        anySpikeJab = true;
        vis.phase = 'jab'; vis.age = 0; vis.duration = 0.24; vis.delay = 0; vis.lastTurns = sp.turns;
      }
    }
    for (const [k, vis] of this.spikeVis.entries()) {
      if (!activeSpikeMap.has(k) && vis.phase !== 'retracting') {
        anySpikeRetracting = true;
        vis.phase = 'retracting'; vis.age = 0; vis.duration = 0.34; vis.delay = ((vis.x * 2 + vis.y * 3) % 4) * 0.015;
      }
    }
    if (anySpikeRising) sfx.spikeRise();
    else if (anySpikeJab) sfx.spikeJab();
    if (anySpikeRetracting) sfx.spikeRetract();

    for (const [k, vis] of this.spikeVis.entries()) {
      if (vis.delay > 0) {
        vis.delay = Math.max(0, vis.delay - dt);
      } else if (vis.phase !== 'idle') {
        vis.age += dt;
        if (vis.age >= vis.duration) {
          if (vis.phase === 'retracting') {
            this.spikeVis.delete(k);
            continue;
          }
          vis.phase = 'idle';
          vis.age = 0;
        }
      }

      if (f.visible[vis.y * f.width + vis.x] !== 1) continue;
      let ext = 1;
      if (vis.phase === 'rising') {
        if (vis.delay > 0) ext = 0;
        else {
          const u = Math.min(1, vis.age / vis.duration);
          // Crisp mechanical rise with tiny lock-in overshoot!
          ext = u < 0.78 ? (u / 0.78) * (u / 0.78) * 1.08 : 1.08 - ((u - 0.78) / 0.22) * 0.08;
        }
      } else if (vis.phase === 'jab') {
        const u = Math.min(1, vis.age / vis.duration);
        ext = u < 0.35 ? 1 - (u / 0.35) * 0.32 : u < 0.72 ? 0.68 + ((u - 0.35) / 0.37) * 0.40 : 1.08 - ((u - 0.72) / 0.28) * 0.08;
      } else if (vis.phase === 'retracting') {
        const u = vis.delay > 0 ? 0 : Math.min(1, vis.age / vis.duration);
        ext = Math.max(0, 1 - u * u);
      }

      const [sx, sy] = tileToCss(vis.x, vis.y);
      const ts = this.tileCssPx;
      const fullH = ts * 0.42;
      const curH = fullH * ext;
      const pts: Array<[number, number]> = [
        [0.24, 0.42], [0.72, 0.40], [0.34, 0.82], [0.76, 0.80],
      ];

      ctx.save();
      for (const [ox, oy] of pts) {
        const bx = sx + ts * ox;
        const by = sy + ts * oy;
        // Dark machined steel socket recessed into floor stone
        ctx.fillStyle = '#07090f';
        ctx.beginPath(); ctx.ellipse(bx, by + 1, 5.2, 2.2, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#38465e'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(bx, by + 1, 5.4, 2.4, 0, 0, Math.PI * 2); ctx.stroke();

        if (curH > 0.8) {
          // Clip cleanly at the socket baseline so spikes literally emerge FROM & slide BACK INTO the hole!
          ctx.save();
          ctx.beginPath();
          ctx.rect(bx - 7, by - fullH - 6, 14, fullH + 7);
          ctx.clip();
          const tipY = by - curH;
          const baseY = tipY + fullH;
          // Forged two-tone steel spike blade
          ctx.fillStyle = '#d4e2f5';
          ctx.beginPath(); ctx.moveTo(bx - 3.8, baseY); ctx.lineTo(bx, tipY); ctx.lineTo(bx + 0.6, baseY); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#5a6a85';
          ctx.beginPath(); ctx.moveTo(bx, tipY); ctx.lineTo(bx + 3.8, baseY); ctx.lineTo(bx, baseY); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#0a0d14'; ctx.lineWidth = 1.1;
          ctx.beginPath(); ctx.moveTo(bx - 3.8, baseY); ctx.lineTo(bx, tipY); ctx.lineTo(bx + 3.8, baseY); ctx.stroke();
          // Subtle polished steel edge glint near tip
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.moveTo(bx - 1.1, tipY + 5); ctx.lineTo(bx, tipY + 0.5); ctx.lineTo(bx + 0.3, tipY + 5); ctx.closePath(); ctx.fill();
          ctx.restore();
        }
      }
      ctx.restore();
    }

    // Ground items
    for (const item of state.groundItems) {
      if (item.x === undefined || item.y === undefined) continue;
      const idx = item.y * f.width + item.x;
      if (f.explored[idx] !== 1) continue;
      // Hide newly dropped chest loot until the animated chest lid actually opens, then fade it in smoothly!
      const openingHere = this.chestAnims.find((ca) => ca.x === item.x && ca.y === item.y);
      if (openingHere && openingHere.age < openingHere.openMoment + 0.14) continue;
      const chestRevealAlpha = openingHere
        ? Math.min(1, (openingHere.age - (openingHere.openMoment + 0.14)) / 0.28)
        : 1;
      const vis = f.visible[idx] === 1;
      const [ix, iy] = tileToCss(item.x, item.y);
      const isChest = item.kind === 'chest';
      const bob = vis && !isChest ? Math.sin(t * 3.8 + item.id) * 1.6 : 0;
      const iconSize = isChest ? this.tileCssPx * 1.14 : this.tileCssPx * 1.06;
      const potEff =
        item.kind === 'potion' && item.potionColor && state.identifiedPotions?.includes(item.potionColor)
          ? (state.potionTable?.[item.potionColor] ?? null)
          : null;
      ctx.save();
      ctx.globalAlpha = (vis ? 1 : 0.42) * chestRevealAlpha;
      if (isChest) {
        // Subtle floor shadow under big chest
        ctx.fillStyle = 'rgba(3,4,10,0.55)';
        ctx.beginPath();
        ctx.ellipse(ix + this.tileCssPx / 2, iy + this.tileCssPx * 0.88, this.tileCssPx * 0.45, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(3,4,10,0.34)';
        ctx.beginPath();
        ctx.ellipse(ix + this.tileCssPx / 2, iy + this.tileCssPx * 0.84, this.tileCssPx * 0.34, 4, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.translate(ix + (this.tileCssPx - iconSize) / 2, iy + (this.tileCssPx - iconSize) / 2 + bob - (isChest ? 4 : 2));
      drawItemIcon(ctx, item.visual, iconSize, item.quality ?? -1, potEff);
      ctx.restore();
    }

    // Smooth Spiral Search Scan Highlights (cubic fade-in & gentle fade-out, zero harsh on/off snap!)
    for (let i = this.tileScans.length - 1; i >= 0; i--) {
      const tsV = this.tileScans[i];
      if (tsV.delay > 0) { tsV.delay -= dt; continue; }
      tsV.age += dt;
      if (tsV.age >= tsV.duration) { this.tileScans.splice(i, 1); continue; }
      const p = tsV.age / tsV.duration;
      // Smooth ease-in (0..0.32) -> long velvet ease-out (0.32..1.0)!
      let alpha: number;
      if (p < 0.32) {
        const u = p / 0.32;
        alpha = u * u * (3 - 2 * u);
      } else {
        const u = 1 - (p - 0.32) / 0.68;
        alpha = u * u * (3 - 2 * u);
      }
      const [sx, sy] = tileToCss(tsV.x, tsV.y);
      const inset = 5 - alpha * 2.2;
      const s = this.tileCssPx - inset * 2;
      ctx.save();
      const rg = ctx.createRadialGradient(
        sx + this.tileCssPx / 2, sy + this.tileCssPx / 2, 2,
        sx + this.tileCssPx / 2, sy + this.tileCssPx / 2, this.tileCssPx * 0.62
      );
      rg.addColorStop(0, `rgba(145, 240, 255, ${(alpha * 0.28).toFixed(3)})`);
      rg.addColorStop(1, `rgba(107, 228, 255, ${(alpha * 0.04).toFixed(3)})`);
      ctx.fillStyle = rg;
      ctx.fillRect(sx + inset, sy + inset, s, s);
      // Softly fading golden corner accents
      ctx.strokeStyle = `rgba(245, 215, 130, ${(alpha * 0.82).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      const b = 7;
      ctx.beginPath();
      ctx.moveTo(sx + inset, sy + inset + b); ctx.lineTo(sx + inset, sy + inset); ctx.lineTo(sx + inset + b, sy + inset);
      ctx.moveTo(sx + inset + s - b, sy + inset); ctx.lineTo(sx + inset + s, sy + inset); ctx.lineTo(sx + inset + s, sy + inset + b);
      ctx.moveTo(sx + inset, sy + inset + s - b); ctx.lineTo(sx + inset, sy + inset + s); ctx.lineTo(sx + inset + b, sy + inset + s);
      ctx.moveTo(sx + inset + s - b, sy + inset + s); ctx.lineTo(sx + inset + s, sy + inset + s); ctx.lineTo(sx + inset + s, sy + inset + s - b);
      ctx.stroke();
      ctx.restore();
    }

    // Active Opening Chest Animations (Stationary hero body — hands lift lid -> Sound fires -> Lid opens & loot pops!)
    let activeChestHeroPhase = 0;
    for (let i = this.chestAnims.length - 1; i >= 0; i--) {
      const ca = this.chestAnims[i];
      ca.age += dt;
      if (ca.age >= ca.duration) {
        this.chestAnims.splice(i, 1);
        continue;
      }

      // Trigger hinge-creak + treasure chime SFX and radiant reveal right when hero lifts the lid!
      if (!ca.soundPlayed && ca.age >= ca.openMoment) {
        ca.soundPlayed = true;
        sfx.chestOpen();
        const isDia = ca.chestTier === 'diamond';
        this.chestBeams.push({ x: ca.x + 0.5, y: ca.y + 0.5, age: 0, duration: 0.52, isDiamond: isDia });
        this.spawnBurst(ca.x + 0.5, ca.y + 0.42, isDia ? '#7ef4ff' : '#ffd666', 14);
        if (ca.itemVisual) {
          this.itemPops.push({ x: ca.x + 0.5, y: ca.y + 0.35, visual: ca.itemVisual, quality: ca.itemQuality, age: 0, duration: 0.72 });
        }
        if (ca.text) {
          this.floats.push({ x: ca.x + 0.5, y: ca.y - 0.08, text: ca.text, color: isDia ? '#9cf5ff' : '#ffe082', age: 0, duration: 0.95 });
        }
      }

      // Smooth 3-stage hero hands animation: reach out -> lift lid -> retract back to idle!
      const heroEnd = ca.openMoment + 0.24;
      if (ca.age < heroEnd) {
        activeChestHeroPhase = Math.min(1, ca.age / heroEnd);
      }

      // Draw animated chest on its tile matching static chest's exact size & alignment (zero pop/shrink!)
      const [cx, cy] = tileToCss(ca.x, ca.y);
      const iconSize = this.tileCssPx * 1.14;
      let openRatio: number;
      if (ca.age < ca.openMoment) {
        openRatio = (ca.age / ca.openMoment) * 0.14;
      } else {
        const u = Math.min(1, (ca.age - ca.openMoment) / 0.22);
        const eased = 1 - (1 - u) * (1 - u);
        openRatio = 0.14 + eased * 0.86;
      }
      const wiggle = ca.age < ca.openMoment ? Math.sin(ca.age * 46) * 1.4 : 0;
      const fadeOut = ca.age > ca.duration - 0.28 ? Math.max(0, (ca.duration - ca.age) / 0.28) : 1;

      ctx.save();
      ctx.globalAlpha = fadeOut;
      ctx.fillStyle = 'rgba(3,4,10,0.55)';
      ctx.beginPath();
      ctx.ellipse(cx + this.tileCssPx / 2, cy + this.tileCssPx * 0.88, this.tileCssPx * 0.45, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(cx + (this.tileCssPx - iconSize) / 2 + wiggle, cy + (this.tileCssPx - iconSize) / 2 - 4);
      drawChestAnimated(ctx, iconSize, openRatio, ca.chestTier);
      ctx.restore();
    }

    // Chest Opening Light Beam (Golden for Normal/Gold, Icy Diamond-Cyan for Diamond!)
    for (let i = this.chestBeams.length - 1; i >= 0; i--) {
      const cb = this.chestBeams[i];
      cb.age += dt;
      if (cb.age >= cb.duration) { this.chestBeams.splice(i, 1); continue; }
      const p = cb.age / cb.duration;
      const alpha = Math.sin(p * Math.PI);
      const [bx, by] = tileToCss(cb.x, cb.y);
      const g = ctx.createLinearGradient(bx, by + 10, bx, by - 58);
      if (cb.isDiamond) {
        g.addColorStop(0, `rgba(126, 244, 255, ${(alpha * 0.72).toFixed(2)})`);
        g.addColorStop(1, 'rgba(126, 244, 255, 0)');
      } else {
        g.addColorStop(0, `rgba(255, 224, 110, ${(alpha * 0.65).toFixed(2)})`);
        g.addColorStop(1, 'rgba(255, 224, 110, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 16, by + 6); ctx.lineTo(bx + 16, by + 6);
      ctx.lineTo(bx + 26, by - 54); ctx.lineTo(bx - 26, by - 54);
      ctx.closePath(); ctx.fill();
    }

    // Helper to place a 100x100 illustrated figure grounded firmly on tile (tx, ty)
    const drawEntityAt = (tx: number, ty: number, drawFn: (c: CanvasRenderingContext2D) => void) => {
      const [ex, ey] = tileToCss(tx, ty);
      const sz = this.tileCssPx * 1.18;
      ctx.save();
      ctx.translate(ex - this.tileCssPx * 0.09, ey - this.tileCssPx * 0.16);
      ctx.scale(sz / 100, sz / 100);
      drawFn(ctx);
      ctx.restore();
    };

    // Memory Echoes (ghostly cyan silhouettes of unseen enemies at their last-known tile!)
    // IMPORTANT: Dormant Forge Statues (kind === 'statue' && passiveUntilHit) NEVER show as cyan echoes — identical to inert stone statues in fog!
    for (const e of state.enemies) {
      if (e.hp <= 0) continue;
      if (f.visible[e.y * f.width + e.x] === 1) continue;
      if (e.kind === 'statue' && e.passiveUntilHit) {
        if (f.explored[e.y * f.width + e.x] === 1) {
          ctx.save();
          ctx.globalAlpha = 0.42;
          drawEntityAt(e.x, e.y, (c) => drawMonsterCraft(c, 'statue', 0, { awakened: false }));
          ctx.restore();
        }
        continue;
      }
      if (e.echoX !== null && e.echoY !== null && f.explored[e.echoY * f.width + e.echoX] === 1) {
        drawEntityAt(e.echoX, e.echoY, (c) => drawMonsterCraft(c, e.kind, t, { echo: true }));
      }
    }

    // Dying enemy ghosts (stay visible until sword impact frame, then flash & burst!)
    for (let i = this.dyingGhosts.length - 1; i >= 0; i--) {
      const dg = this.dyingGhosts[i];
      dg.age += dt;
      if (dg.age >= dg.duration) { this.dyingGhosts.splice(i, 1); continue; }
      const hitDone = dg.age >= dg.impactTime;
      const fade = hitDone ? 1 - (dg.age - dg.impactTime) / (dg.duration - dg.impactTime) : 1;
      const rx = hitDone ? dg.recoilX * (1 - fade) : 0;
      const ry = hitDone ? dg.recoilY * (1 - fade) : 0;
      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);
      drawEntityAt(dg.x + rx, dg.y + ry, (c) =>
        drawMonsterCraft(c, dg.kind, t, { flash: hitDone, facing: dg.facing })
      );
      ctx.restore();
    }

    // Inert Forge Stone Statues (rendered with the EXACT SAME stone knight art as dormant living statues!)
    for (let sy = 0; sy < f.height; sy++) {
      for (let sx = 0; sx < f.width; sx++) {
        if (f.tiles[sy * f.width + sx] !== Tile.StatueInert) continue;
        const idx = sy * f.width + sx;
        if (f.explored[idx] !== 1) continue;
        const vis = f.visible[idx] === 1;
        ctx.save();
        if (!vis) ctx.globalAlpha = 0.42;
        drawEntityAt(sx, sy, (c) => drawMonsterCraft(c, 'statue', 0, { awakened: false }));
        ctx.restore();
      }
    }

    // Helper to draw rich elemental status VFX right over a burning, chilled, or solidly FROZEN entity!
    const drawEntityStatusOverlay = (
      ex: number,
      ey: number,
      burnTurns: number,
      chillTurns: number,
      frozenTurns: number
    ) => {
      const ts = this.tileCssPx;
      ctx.save();
      if (frozenTurns > 0) {
        // Faceted 3D-style Solid Ice Block encasing the frozen character/monster!
        const cx = ex + ts * 0.5;
        const top = ey - ts * 0.12;
        const bot = ey + ts * 0.96;
        const hw = ts * 0.44;
        const ig = ctx.createLinearGradient(cx - hw, top, cx + hw, bot);
        ig.addColorStop(0, 'rgba(225, 253, 255, 0.68)');
        ig.addColorStop(0.42, 'rgba(98, 224, 255, 0.54)');
        ig.addColorStop(1, 'rgba(32, 132, 210, 0.64)');

        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.76, top + 6);
        ctx.lineTo(cx - hw * 0.22, top - 3);
        ctx.lineTo(cx + hw * 0.28, top + 1);
        ctx.lineTo(cx + hw * 0.84, top + 9);
        ctx.lineTo(cx + hw, bot - 8);
        ctx.lineTo(cx + hw * 0.74, bot);
        ctx.lineTo(cx - hw * 0.78, bot);
        ctx.lineTo(cx - hw, bot - 9);
        ctx.closePath();
        ctx.fillStyle = ig;
        ctx.fill();

        // Crisp crystalline white-cyan rim + internal facet cracks
        ctx.strokeStyle = 'rgba(230, 254, 255, 0.92)';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Diagonal glossy ice shine streaks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
        ctx.beginPath();
        ctx.moveTo(cx - hw * 0.55, top + 9);
        ctx.lineTo(cx - hw * 0.2, top + 9);
        ctx.lineTo(cx - hw * 0.65, bot - 12);
        ctx.lineTo(cx - hw * 0.82, bot - 18);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx + hw * 0.15, top + 4);
        ctx.lineTo(cx - hw * 0.08, top + ts * 0.34);
        ctx.lineTo(cx + hw * 0.42, top + ts * 0.55);
        ctx.stroke();

        // Sparkling ice crystal star on top-right facet
        const gl = 0.6 + 0.4 * Math.sin(t * 7 + ex);
        ctx.fillStyle = `rgba(255, 255, 255, ${gl.toFixed(2)})`;
        ctx.fillRect(cx + hw * 0.34 - 1, top + 7, 2.5, 8);
        ctx.fillRect(cx + hw * 0.34 - 4, top + 10, 8, 2.5);
      } else if (chillTurns > 0) {
        // Icy frost rim warning around feet (1 more turn -> frozen!)
        const pulse = 0.65 + 0.35 * Math.sin(t * 9);
        ctx.strokeStyle = `rgba(130, 240, 255, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(ex + ts * 0.5, ey + ts * 0.86, ts * 0.42, ts * 0.16, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (burnTurns > 0) {
        // Licking flames wrapping the burning entity + rising sparks!
        for (let fi = 0; fi < 4; fi++) {
          const sway = Math.sin(t * 14 + fi * 2.1 + ex) * 3.4;
          const bx = ex + ts * (0.2 + fi * 0.2);
          const by = ey + ts * (0.86 - (fi === 1 || fi === 2 ? 0.1 : 0));
          const fh = ts * (0.45 + 0.18 * Math.sin(t * 16 + fi * 1.7));
          ctx.fillStyle = 'rgba(255, 92, 24, 0.82)';
          ctx.beginPath();
          ctx.moveTo(bx - 5.5, by);
          ctx.quadraticCurveTo(bx - 3, by - fh * 0.6, bx + sway, by - fh);
          ctx.quadraticCurveTo(bx + 3, by - fh * 0.6, bx + 5.5, by);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = 'rgba(255, 236, 118, 0.9)';
          ctx.beginPath();
          ctx.moveTo(bx - 2.6, by);
          ctx.quadraticCurveTo(bx, by - fh * 0.55, bx + sway * 0.5, by - fh * 0.6);
          ctx.quadraticCurveTo(bx + 2, by - fh * 0.3, bx + 2.6, by);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // Visible Monsters (with facing, walking hop, attack lunge, and hit recoil!)
    const pendingSpeechBubbles: Array<{ ex: number; ey: number; angryTurns: number }> = [];
    for (const e of state.enemies) {
      if (e.hp <= 0 || f.visible[e.y * f.width + e.x] !== 1) continue;
      const v = this.enemyVis.get(e.id) ?? { x: e.x, y: e.y, walkTimer: 0, lunge: null, recoilX: 0, recoilY: 0, flash: 0 };
      let lx = 0, ly = 0;
      if (v.lunge) {
        const p = Math.sin((v.lunge.age / v.lunge.duration) * Math.PI);
        lx = v.lunge.dx * p;
        ly = v.lunge.dy * p;
      }
      const isAngryDuelist = e.kind === 'duelist' && !!e.passiveUntilHit && (e.angryTurns ?? 0) > 0;
      const angerShakeX = isAngryDuelist ? Math.sin(t * 42) * 0.055 : 0;
      const hop = isAngryDuelist
        ? Math.abs(Math.sin(t * 14)) * 3.8
        : (v.walkTimer > 0 ? Math.sin((v.walkTimer / 0.14) * Math.PI) * 5.5 : 0);
      drawEntityAt(v.x + lx + v.recoilX + angerShakeX, v.y + ly + v.recoilY, (c) =>
        drawMonsterCraft(c, e.kind, t, {
          flash: v.flash > 0,
          charging: e.charging,
          sleeping: e.state === 'sleeping' && !e.passiveUntilHit,
          awakened: ((e.kind === 'statue' || e.kind === 'duelist' || e.kind === 'duelist_archer') && !e.passiveUntilHit) || isAngryDuelist,
          facing: e.facing ?? (state.hero.x >= e.x ? 1 : -1),
          hop,
        })
      );

      const [ex, ey] = tileToCss(v.x + lx + v.recoilX + angerShakeX, v.y + ly + v.recoilY);
      drawEntityStatusOverlay(ex, ey, e.burnTurns ?? 0, e.chillTurns ?? 0, e.frozenTurns ?? 0);

      // Queue Duelist swearing bubble to draw AFTER all enemies & Hero so nothing ever overlaps/hides it!
      if (isAngryDuelist) {
        pendingSpeechBubbles.push({ ex, ey, angryTurns: e.angryTurns ?? 0 });
      }
      // Do NOT show 'zZ' over dormant passive Forge Statues (keeps the statue mystery 100% hidden!)
      if (e.state === 'sleeping' && !e.passiveUntilHit) {
        ctx.fillStyle = '#8ef5ff';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('zZ', ex + this.tileCssPx - 14, ey + 6 - Math.sin(t * 3) * 2);
      } else if ((e.stunTurns ?? 0) > 0) {
        ctx.fillStyle = '#ffe066';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('★', ex + this.tileCssPx / 2 + Math.sin(t * 8) * 5, ey - 2);
        ctx.textAlign = 'left';
      } else if (e.charging) {
        ctx.fillStyle = '#ff4268';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', ex + this.tileCssPx / 2, ey - 2);
        ctx.textAlign = 'left';
      }
      if (e.hp < e.maxHp) {
        const bw = this.tileCssPx - 10;
        ctx.fillStyle = '#090b12';
        ctx.fillRect(ex + 5, ey - 5, bw, 5);
        ctx.fillStyle = '#e03e5e';
        ctx.fillRect(ex + 6, ey - 4, Math.max(2, (bw - 2) * (e.hp / e.maxHp)), 3);
      }

      // Pulsing Tactical Target Reticle when locked by Quick-Belt Ranged Weapon!
      if (this.lockedTargetId === e.id) {
        const pulse = Math.sin(t * 9) * 2.2;
        const pad = 2 - pulse * 0.4;
        const s = this.tileCssPx - pad * 2;
        const b = 10;
        ctx.save();
        ctx.fillStyle = 'rgba(242, 190, 84, 0.14)';
        ctx.fillRect(ex + pad, ey + pad, s, s);
        ctx.strokeStyle = '#ffe082';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(ex + pad, ey + pad + b); ctx.lineTo(ex + pad, ey + pad); ctx.lineTo(ex + pad + b, ey + pad);
        ctx.moveTo(ex + pad + s - b, ey + pad); ctx.lineTo(ex + pad + s, ey + pad); ctx.lineTo(ex + pad + s, ey + pad + b);
        ctx.moveTo(ex + pad, ey + pad + s - b); ctx.lineTo(ex + pad, ey + pad + s); ctx.lineTo(ex + pad + b, ey + pad + s);
        ctx.moveTo(ex + pad + s - b, ey + pad + s); ctx.lineTo(ex + pad + s, ey + pad + s); ctx.lineTo(ex + pad + s, ey + pad + s - b);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Modular Hero (with 3/4 facing, 3-frame walk cycle, attack lunge + sword swing, interaction bob, recoil!)
    if (state.alive) {
      const heroGear = this.getHeroVisualGear(state);
      let hlx = 0, hly = 0, atkPhase = 0;
      let spearThrust: { phase: number; dx: number; dy: number } | undefined;
      if (this.heroAttackAnim) {
        const rawP = this.heroAttackAnim.age / this.heroAttackAnim.duration;
        if (this.heroAttackAnim.isSpear) {
          spearThrust = {
            phase: rawP,
            dx: this.heroAttackAnim.rawDx ?? (state.hero.facing ?? 1),
            dy: this.heroAttackAnim.rawDy ?? 0,
          };
          // Subtle grounded forward lean only during peak spear thrust!
          const leanP = rawP > 0.25 && rawP < 0.75 ? Math.sin(((rawP - 0.25) / 0.5) * Math.PI) : 0;
          hlx = this.heroAttackAnim.dx * leanP;
          hly = this.heroAttackAnim.dy * leanP;
        } else {
          atkPhase = rawP;
          const p = Math.sin(atkPhase * Math.PI);
          hlx = this.heroAttackAnim.dx * p;
          hly = this.heroAttackAnim.dy * p;
        }
      }
      const walkFrame: 0 | 1 | 2 = this.heroWalkTimer > 0 ? (this.heroStepToggle as 1 | 2) : 0;
      const interPhase = this.heroInteractTimer > 0 ? 1 - this.heroInteractTimer / 0.24 : 0;
      const searchPhase = this.heroSearchTimer > 0 ? 1 - this.heroSearchTimer / 0.56 : 0;
      const bowPhase = this.heroBowTimer > 0 ? 1 - this.heroBowTimer / 0.28 : 0;

      drawEntityAt(this.heroVisX + hlx + this.heroRecoilX, this.heroVisY + hly + this.heroRecoilY, (c) =>
        drawHeroModular(c, heroGear, t, {
          flash: this.heroFlashTimer > 0,
          invisible: state.hero.invisibleTurns > 0,
          facing: state.hero.facing ?? 1,
          walkFrame,
          attackPhase: atkPhase,
          spearThrust,
          interactPhase: interPhase,
          chestOpenPhase: activeChestHeroPhase,
          searchPhase,
          bowPhase,
        })
      );
      const [hex, hey] = tileToCss(this.heroVisX + hlx + this.heroRecoilX, this.heroVisY + hly + this.heroRecoilY);
      drawEntityStatusOverlay(hex, hey, state.hero.burnTurns ?? 0, state.hero.chillTurns ?? 0, state.hero.frozenTurns ?? 0);
    }

    // Foreground Speech Bubbles (always rendered ABOVE all enemies, archer companion & Hero!)
    for (const sb of pendingSpeechBubbles) {
      const phrases = ['#@!&%', 'BIRAK!', '!@#$*', 'HEY!!'];
      const phrase = phrases[((t * 1.65) | 0) % phrases.length];
      const bobB = Math.sin(t * 12) * 2;
      const bx = sb.ex + this.tileCssPx * 0.5;
      const by = sb.ey - 22 + bobB;
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 2;
      ctx.fillStyle = '#fff3f5';
      ctx.strokeStyle = '#b81d3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx - 32, by - 13, 64, 20, 6);
      ctx.fill();
      ctx.stroke();
      ctx.shadowColor = 'transparent';
      // Speech bubble pointer tail
      ctx.beginPath();
      ctx.moveTo(bx - 5, by + 7); ctx.lineTo(bx, by + 13); ctx.lineTo(bx + 5, by + 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Seamless white fill over tail join so red outline doesn't cut across the bubble bottom
      ctx.fillRect(bx - 4, by + 5.5, 8, 2.6);
      // Swearing glyphs + turns left
      ctx.font = '900 10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#c9183a';
      ctx.fillText(`${phrase} ${sb.angryTurns}`, bx, by + 0.5);
      ctx.textAlign = 'left';
      ctx.restore();
    }

    // Weapon-specific Attack VFX (Slash crescent / Pierce lance / Crush shockwave)!
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      const sl = this.slashes[i];
      sl.age += dt;
      if (sl.age >= sl.duration) { this.slashes.splice(i, 1); continue; }
      const prog = sl.age / sl.duration;
      const [sx, sy] = tileToCss(sl.x, sl.y);
      const rad = sl.radius * this.tileCssPx;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sl.angle);
      ctx.globalAlpha = Math.max(0, 1 - prog * prog);
      ctx.strokeStyle = sl.color;
      ctx.lineCap = 'round';
      if (sl.kind === 'pierce') {
        // Sharp forward lance thrust line!
        ctx.lineWidth = Math.max(2, (1 - prog) * 6);
        ctx.beginPath();
        ctx.moveTo(-rad * (1.1 - prog * 0.4), 0);
        ctx.lineTo(rad * (0.4 + prog * 0.7), 0);
        ctx.stroke();
      } else if (sl.kind === 'crush') {
        // Heavy blunt impact shockwave ring!
        ctx.lineWidth = Math.max(2, (1 - prog) * 6);
        ctx.beginPath();
        ctx.arc(0, 0, rad * (0.35 + prog * 0.75), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        // Wide sweeping slash crescent!
        ctx.lineWidth = Math.max(1.5, (1 - prog) * 7);
        ctx.beginPath();
        ctx.arc(-rad * 0.22, 0, rad, -1.05 + prog * 0.6, 0.25 + prog * 0.85);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Flying Arrows & Elemental Spell Projectiles!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      if (pr.age >= pr.duration) { this.projectiles.splice(i, 1); continue; }
      const p = pr.age / pr.duration;
      const [x1, y1] = tileToCss(pr.x1, pr.y1);
      const [x2, y2] = tileToCss(pr.x2, pr.y2);
      const cx = x1 + (x2 - x1) * p;
      const cy = y1 + (y2 - y1) * p;
      const ang = Math.atan2(y2 - y1, x2 - x1);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      if (pr.kind === 'arrow') {
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(8, 0); ctx.stroke();
        ctx.fillStyle = pr.color;
        ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(5, -4); ctx.lineTo(5, 4); ctx.closePath(); ctx.fill();
      } else if (pr.element === 'air') {
        // Sharp twin wind crescent arcs
        ctx.strokeStyle = '#e8fff7'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(-4, 0, 11, -0.85, 0.85); ctx.stroke();
        ctx.strokeStyle = pr.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(-9, 0, 8, -0.75, 0.75); ctx.stroke();
      } else if (pr.element === 'water') {
        // Sharp crystalline ice lance shard
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-2, -4.5); ctx.lineTo(-10, 0); ctx.lineTo(-2, 4.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = pr.color; ctx.lineWidth = 1.6; ctx.stroke();
      } else if (pr.element === 'earth') {
        // Craggy spinning rock projectile
        ctx.rotate(p * 8);
        ctx.fillStyle = '#8c6438';
        ctx.beginPath(); ctx.moveTo(8, -2); ctx.lineTo(3, 7); ctx.lineTo(-7, 5); ctx.lineTo(-8, -4); ctx.lineTo(1, -8); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#f2d399'; ctx.lineWidth = 1.4; ctx.stroke();
      } else {
        // Fire / Light / Dark focused elemental orb with tapered comet trail
        ctx.strokeStyle = pr.color; ctx.lineWidth = 4; ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(0, 0); ctx.stroke();
        ctx.globalAlpha = 1;
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
        g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, pr.color); g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Arcing Spinning Thrown Items (Potions / Weapons / Gear flying through the air!)
    for (let i = this.thrownItems.length - 1; i >= 0; i--) {
      const ti = this.thrownItems[i];
      ti.age += dt;
      if (ti.age >= ti.duration) { this.thrownItems.splice(i, 1); continue; }
      const p = ti.age / ti.duration;
      const [x1, y1] = tileToCss(ti.x1, ti.y1);
      const [x2, y2] = tileToCss(ti.x2, ti.y2);
      const arcLift = Math.sin(p * Math.PI) * 20;
      const cx = x1 + (x2 - x1) * p;
      const cy = y1 + (y2 - y1) * p - arcLift;
      const sz = this.tileCssPx * 0.92;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p * Math.PI * 2.5);
      ctx.translate(-sz / 2, -sz / 2);
      drawItemIcon(ctx, ti.visual, sz, ti.quality ?? -1, ti.potionEffect);
      ctx.restore();
    }

    // Rising Smoke Puffs (from dying fire!)
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const sp = this.smokePuffs[i];
      sp.age += dt;
      if (sp.age >= sp.duration) { this.smokePuffs.splice(i, 1); continue; }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      const p = sp.age / sp.duration;
      const alpha = p < 0.2 ? (p / 0.2) * 0.55 : (1 - (p - 0.2) / 0.8) * 0.55;
      const rad = sp.r * (0.7 + p * 1.45);
      const [sx, sy] = tileToCss(sp.x, sp.y);
      ctx.save();
      const sg = ctx.createRadialGradient(sx, sy, 1, sx, sy, rad);
      if (sp.dark) {
        sg.addColorStop(0, `rgba(90, 96, 112, ${alpha.toFixed(3)})`);
        sg.addColorStop(1, 'rgba(50, 54, 66, 0)');
      } else {
        sg.addColorStop(0, `rgba(195, 204, 218, ${(alpha * 0.9).toFixed(3)})`);
        sg.addColorStop(1, 'rgba(140, 150, 168, 0)');
      }
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Rising Thrown Heal (+) & Mana (◆) Potion Emblems!
    for (let i = this.potionEmblems.length - 1; i >= 0; i--) {
      const pe = this.potionEmblems[i];
      pe.age += dt;
      if (pe.age >= pe.duration) { this.potionEmblems.splice(i, 1); continue; }
      pe.x += pe.vx * dt;
      pe.y += pe.vy * dt;
      const p = pe.age / pe.duration;
      const alpha = p < 0.18 ? p / 0.18 : 1 - (p - 0.18) / 0.82;
      const [px, py] = tileToCss(pe.x, pe.y);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      if (pe.kind === 'heal') {
        // Luminous crimson-rose healing cross (+)
        ctx.fillStyle = '#ff6b86';
        ctx.fillRect(px - 4.5, py - 1.5, 9, 3);
        ctx.fillRect(px - 1.5, py - 4.5, 3, 9);
        ctx.fillStyle = '#ffe6ec';
        ctx.fillRect(px - 2.5, py - 0.8, 5, 1.6);
        ctx.fillRect(px - 0.8, py - 2.5, 1.6, 5);
      } else {
        // Luminous arcane cyan mana diamond/droplet
        ctx.fillStyle = '#5ee8ff';
        ctx.beginPath();
        ctx.moveTo(px, py - 5.5);
        ctx.lineTo(px + 4, py);
        ctx.lineTo(px, py + 5.5);
        ctx.lineTo(px - 4, py);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py - 1, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // Rising Item Interaction Popups (Chest loot / Pickups / Potion drink)
    for (let i = this.itemPops.length - 1; i >= 0; i--) {
      const ip = this.itemPops[i];
      ip.age += dt;
      if (ip.age >= ip.duration) { this.itemPops.splice(i, 1); continue; }
      const p = ip.age / ip.duration;
      const [ix, iy] = tileToCss(ip.x, ip.y - p * 0.72);
      const sz = this.tileCssPx * 0.82;
      ctx.save();
      ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
      ctx.translate(ix - sz / 2, iy - sz / 2);
      drawItemIcon(ctx, ip.visual, sz, ip.quality ?? -1, ip.potionEffect);
      ctx.restore();
    }

    // Diagonal Moonlight Shafts + Dust Motes (Dungeon Memories signature atmosphere!)
    for (const shaft of f.moonShafts) {
      if (f.visible[shaft.y * f.width + shaft.x] !== 1) continue;
      const [sx, sy] = tileToCss(shaft.x + 0.5, shaft.y + 0.5);
      ctx.fillStyle = 'rgba(130, 200, 255, 0.075)';
      ctx.beginPath();
      ctx.moveTo(sx - 44, sy - 86);
      ctx.lineTo(sx + 16, sy - 86);
      ctx.lineTo(sx + 56, sy + 42);
      ctx.lineTo(sx - 12, sy + 42);
      ctx.closePath();
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const mx = sx - 24 + ((i * 22 + t * 8) % 60);
        const my = sy - 50 + ((i * 27 + t * 10) % 82);
        ctx.fillStyle = 'rgba(210, 242, 255, 0.55)';
        ctx.fillRect(mx, my, 2, 2);
      }
    }

    // Warm Dual Lighting (Hero Lantern + Braziers)
    const fp = 1 + 0.05 * Math.sin(t * 9);
    const drawGlow = (cx: number, cy: number, rad: number, col: string) => {
      const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, rad);
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
    };

    const [hpx, hpy] = tileToCss(this.heroVisX + 0.5, this.heroVisY + 0.5);
    const lanternRad = state.hero.lanternBoostTurns > 0 ? 180 : 128;
    drawGlow(hpx, hpy, lanternRad * fp, 'rgba(255, 192, 92, 0.17)');

    for (const torch of f.torches) {
      if (f.visible[torch.y * f.width + torch.x] !== 1) continue;
      const [tx, ty] = tileToCss(torch.x + 0.5, torch.y + 0.6);
      drawGlow(tx, ty, 98 * fp, 'rgba(255, 152, 54, 0.22)');
    }

    // Forge Room Hearth Glow: Quality 2 (Master) radiates rich blazing warmth + sparks; Quality 1 (Simple) has faint dim embers!
    for (let fy = 0; fy < f.height; fy++) {
      for (let fx = 0; fx < f.width; fx++) {
        if (f.tiles[fy * f.width + fx] === Tile.ForgeAnvil && f.visible[fy * f.width + fx] === 1) {
          const [ax, ay] = tileToCss(fx + 0.5, fy + 0.5);
          const hot = f.forgeCharges > 0;
          const isMaster = f.forgeQuality === 2;
          if (isMaster) {
            drawGlow(ax, ay, (hot ? 148 : 74) * fp, hot ? 'rgba(255, 128, 36, 0.36)' : 'rgba(255, 120, 48, 0.12)');
            if (hot) {
              for (let s = 0; s < 6; s++) {
                const phase = (t * 0.95 + s * 0.19) % 1;
                const ex = ax + Math.sin(t * 3 + s * 2.1) * 15;
                const ey = ay + 4 - phase * 38;
                ctx.fillStyle = s % 2 === 0 ? '#ffe082' : '#7ef4ff';
                ctx.globalAlpha = Math.sin(phase * Math.PI);
                ctx.fillRect(ex, ey, 2.5, 2.5);
              }
              ctx.globalAlpha = 1;
            }
          } else {
            // Simple/Rough Forge: modest dim charcoal glow only
            drawGlow(ax, ay, (hot ? 64 : 42) * fp, hot ? 'rgba(210, 96, 42, 0.18)' : 'rgba(120, 90, 75, 0.08)');
          }
        }
      }
    }

    // Search / Interaction Sonar Rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const ring = this.rings[i];
      ring.age += dt;
      if (ring.age >= ring.duration) { this.rings.splice(i, 1); continue; }
      const p = ring.age / ring.duration;
      const [rx, ry] = tileToCss(ring.x, ring.y);
      ctx.strokeStyle = `rgba(${ring.color}, ${(1 - p).toFixed(2)})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(rx, ry, 14 + p * this.tileCssPx * 2.2, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spark lightning bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.age += dt;
      if (b.age >= 0.28) { this.bolts.splice(i, 1); continue; }
      const [x1, y1] = tileToCss(b.x1, b.y1);
      const [x2, y2] = tileToCss(b.x2, b.y2);
      const midX = (x1 + x2) / 2 + (Math.random() - 0.5) * 18;
      const midY = (y1 + y2) / 2 + (Math.random() - 0.5) * 18;
      ctx.strokeStyle = `rgba(126, 244, 255, ${(1 - b.age / 0.28).toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x1, y1); ctx.lineTo(midX, midY); ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 3.2 * dt;
      const [px, py] = tileToCss(p.x, p.y);
      ctx.globalAlpha = 1 - p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.fillRect(px, py, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Test Mode Room Nameplate Plaques & Gallery Row Labels
    if (state.sandbox?.isTestMode && f.rooms) {
      ctx.save();
      ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const drawPlaque = (wx: number, wy: number, label: string, accent = '#d4ae62') => {
        const [px, py] = tileToCss(wx, wy);
        if (px < -140 || px > this.cssW + 140 || py < -30 || py > this.cssH + 30) return;
        const tw = ctx.measureText(label).width;
        const pw = tw + 12;
        const ph = 17;
        ctx.fillStyle = 'rgba(10, 13, 22, 0.84)';
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(px - pw / 2, py - ph / 2, pw, ph, 3);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f2dfb3';
        ctx.fillText(label, px, py + 0.5);
      };

      for (const rm of f.rooms) {
        if (!rm.label) continue;
        const cx = rm.x + rm.w / 2;
        const topTileIdx = Math.max(0, rm.y - 1) * f.width + Math.floor(cx);
        if (f.explored[topTileIdx] !== 1) continue;
        drawPlaque(cx, rm.y - 0.35, rm.label.toUpperCase());
      }

      // Helpful section plaques inside Eşya Galerisi walking aisles
      const galleryLabels: Array<[number, number, string]> = [
        [7.5, 2.35, 'KILIÇ · MIZRAK · BALTA'],
        [24.5, 2.35, 'TOPUZ · BIÇAK · YUMRUK'],
        [38.5, 2.35, 'YAY · ASA'],
        [12.5, 4.35, 'METAL ZIRH SETLERİ'],
        [31.5, 4.35, 'TEMA ZIRH SETLERİ'],
        [13.5, 6.35, 'BÜYÜ KİTAPLARI · TAKILAR · ARTİFAKTLAR'],
        [28.5, 6.35, '7 MALZEME KADEMESİ'],
        [15.5, 8.35, 'İKSİR · YİYECEK · BİLEME · ANAHTAR · SANDIK'],
      ];
      for (const [gx, gy, gl] of galleryLabels) {
        const idx = Math.floor(gy) * f.width + Math.floor(gx);
        if (f.explored[idx] === 1) {
          drawPlaque(gx, gy, gl, 'rgba(107, 228, 255, 0.65)');
        }
      }
      ctx.restore();
    }

    // Floating Damage / Status Numbers
    ctx.font = '800 15px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'center';
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const fl = this.floats[i];
      fl.age += dt;
      if (fl.age >= fl.duration) { this.floats.splice(i, 1); continue; }
      const prog = fl.age / fl.duration;
      const [fx, fy] = tileToCss(fl.x, fl.y);
      const yPos = fy - prog * 28;
      ctx.globalAlpha = Math.max(0, 1 - prog * prog);
      ctx.fillStyle = '#05070e';
      ctx.fillText(fl.text, fx + 1.5, yPos + 1.5);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, fx, yPos);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Subtle atmospheric vignette + hit damage flash
    const vg = ctx.createRadialGradient(
      this.cssW / 2, this.cssH / 2, Math.min(this.cssW, this.cssH) * 0.34,
      this.cssW / 2, this.cssH / 2, Math.max(this.cssW, this.cssH) * 0.74
    );
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(3, 4, 10, 0.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    if (this.damageVignette > 0) {
      ctx.fillStyle = `rgba(224, 42, 74, ${(this.damageVignette * 0.28).toFixed(2)})`;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }

    ctx.restore();
  }

  private drawPixelTile(
    ctx: CanvasRenderingContext2D,
    f: GameState['floor'],
    gx: number, gy: number,
    x: number, y: number,
    tile: Tile,
    t: number
  ): void {
    const ts = PIX_TILE;
    const h = hash(gx, gy);
    const at = (tx: number, ty: number): Tile => {
      if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) return Tile.Void;
      return f.tiles[ty * f.width + tx] as Tile;
    };
    const isOpen = (tt: Tile) => tt !== Tile.Void && tt !== Tile.Wall && tt !== Tile.SecretDoor;

    // SecretDoor looks 100% IDENTICAL to Wall until revealed by Search!
    if (tile === Tile.Wall || tile === Tile.SecretDoor) {
      const n = isOpen(at(gx, gy - 1));
      const s = isOpen(at(gx, gy + 1));
      const w = isOpen(at(gx - 1, gy));
      const e = isOpen(at(gx + 1, gy));
      const nw = isOpen(at(gx - 1, gy - 1));
      const ne = isOpen(at(gx + 1, gy - 1));
      const sw = isOpen(at(gx - 1, gy + 1));
      const se = isOpen(at(gx + 1, gy + 1));

      // Helper rim drawers (flush to tile edges so every corner connects 100% watertight!)
      const drawHorizRim = (ly: number) => {
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x, ly, ts, 5);
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x, ly, ts, 1);
        ctx.fillStyle = '#47516b'; ctx.fillRect(x, ly + 4, ts, 1);
        ctx.fillRect(x + 8, ly, 1, 5); ctx.fillRect(x + 17, ly, 1, 5);
        if (h > 0.72) { ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + 12, ly + 2, 2, 1); }
      };
      const drawVertRim = (lx: number) => {
        ctx.fillStyle = '#7c89a8'; ctx.fillRect(lx, y, 5, ts);
        ctx.fillStyle = '#b1bdd9'; ctx.fillRect(lx, y, 1, ts);
        ctx.fillStyle = '#444e69'; ctx.fillRect(lx + 4, y, 1, ts);
        ctx.fillRect(lx, y + 8, 5, 1); ctx.fillRect(lx, y + 17, 5, 1);
      };

      // 1. North wall above an open room/corridor: flush top parapet (y..y+4) + Gothic masonry face (y+5..y+23)
      if (s) {
        drawHorizRim(y);
        // Brick face
        ctx.fillStyle = '#2d354d'; ctx.fillRect(x, y + 5, ts, 19);
        ctx.fillStyle = '#445070'; ctx.fillRect(x, y + 5, ts, 2);
        ctx.fillStyle = '#161b29';
        ctx.fillRect(x, y + 11, ts, 1);
        ctx.fillRect(x, y + 17, ts, 1);
        ctx.fillRect(x, y + 23, ts, 1);
        ctx.fillRect(x + 11, y + 5, 1, 6);
        ctx.fillRect(x + 5, y + 11, 1, 6);
        ctx.fillRect(x + 17, y + 11, 1, 6);
        ctx.fillRect(x + 10, y + 17, 1, 6);
        ctx.fillStyle = '#384361';
        ctx.fillRect(x + 1, y + 7, 9, 4);
        ctx.fillRect(x + 13, y + 7, 10, 4);
        ctx.fillRect(x + 6, y + 12, 10, 5);
        // Subtle Dungeon Memories cyan vein or moss detail
        if (h > 0.84) {
          ctx.fillStyle = 'rgba(107, 228, 255, 0.55)';
          ctx.fillRect(x + 7, y + 14, 4, 1); ctx.fillRect(x + 10, y + 15, 2, 2);
        } else if (h < 0.25) {
          ctx.fillStyle = '#255c4a'; ctx.fillRect(x + 2, y + 20, 5, 3);
          ctx.fillStyle = '#439671'; ctx.fillRect(x + 3, y + 20, 2, 1);
        }
      }

      // 2. South wall rim (when room is directly above)
      if (n && !s) drawHorizRim(y);

      // 3. Side wall rims (east/west of open space)
      if (w) drawVertRim(x);
      if (e) drawVertRim(x + ts - 5);

      // 4. Watertight Outer Corners!
      // Top-left outer corner (!s && !e && se): full-height right vertical rim connects north parapet to west wall!
      if (!s && !e && se) {
        drawVertRim(x + ts - 5);
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x + ts - 5, y, 5, 1);
        ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + ts - 3, y + 2, 1, 1);
      }
      // Top-right outer corner (!s && !w && sw): full-height left vertical rim connects north parapet to east wall!
      if (!s && !w && sw) {
        drawVertRim(x);
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x, y, 5, 1);
        ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + 2, y + 2, 1, 1);
      }
      // Bottom-left outer corner (!n && !e && ne): 5x5 top-right cap connects west wall to south parapet!
      if (!n && !e && ne) {
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x + ts - 5, y, 5, 5);
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x + ts - 5, y, 5, 1);
        ctx.fillStyle = '#47516b'; ctx.fillRect(x + ts - 5, y + 4, 5, 1);
        ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + ts - 3, y + 2, 1, 1);
      }
      // Bottom-right outer corner (!n && !w && nw): 5x5 top-left cap connects east wall to south parapet!
      if (!n && !w && nw) {
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x, y, 5, 5);
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x, y, 5, 1);
        ctx.fillStyle = '#47516b'; ctx.fillRect(x, y + 4, 5, 1);
        ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + 2, y + 2, 1, 1);
      }

      // Clean corner highlights where vertical & horizontal rims meet on the same tile
      if ((n || s) && w) {
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x, y, 5, 1);
        ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + 2, y + 2, 1, 1);
      }
      if ((n || s) && e) {
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x + ts - 5, y, 5, 1);
        ctx.fillStyle = '#d4aa63'; ctx.fillRect(x + ts - 3, y + 2, 1, 1);
      }
      return;
    }

    // Distinct Forge Room Floors (Volcanic) vs Armory Workshop Floors (Cool Steel-Slate) vs Standard Stone!
    if (tile === Tile.ForgeFloor || tile === Tile.ForgeAnvil || tile === Tile.StatueInert) {
      if (f.forgeQuality === 2) {
        // Ornate Master Forge floor: dark obsidian-iron plates, gleaming brass rivets, warm glowing ember cracks!
        ctx.fillStyle = h > 0.5 ? '#291e23' : '#23191e';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#402c30'; ctx.fillRect(x + 1, y + 1, ts - 2, 1);
        ctx.fillStyle = '#140e12'; ctx.fillRect(x, y + ts - 1, ts, 1); ctx.fillRect(x + ts - 1, y, 1, ts);
        ctx.fillStyle = '#c99d4a';
        ctx.fillRect(x + 2, y + 2, 2, 2); ctx.fillRect(x + ts - 4, y + 2, 2, 2);
        const isEdge = at(gx - 1, gy) === Tile.Wall || at(gx + 1, gy) === Tile.Wall || at(gx, gy - 1) === Tile.Wall || at(gx, gy + 1) === Tile.Wall;
        if (isEdge || h > 0.6) {
          const em = 0.5 + 0.38 * Math.sin(t * 3.8 + gx * 1.3 + gy);
          ctx.fillStyle = `rgba(255, 118, 36, ${em.toFixed(2)})`;
          ctx.fillRect(x + 4, y + ts - 2, 8, 1);
          if (h > 0.78) ctx.fillRect(x + 13, y + 9, 5, 1);
        }
      } else {
        // Simple Rough Forge floor: plain weathered charcoal-soot stone blocks (humble & muted!)
        ctx.fillStyle = h > 0.5 ? '#262529' : '#212024';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#333138'; ctx.fillRect(x + 1, y + 1, ts - 2, 1);
        ctx.fillStyle = '#161519'; ctx.fillRect(x, y + ts - 1, ts, 1); ctx.fillRect(x + ts - 1, y, 1, ts);
        if (h > 0.65) {
          ctx.fillStyle = '#18171b';
          ctx.fillRect(x + 6, y + 11, 5, 2); ctx.fillRect(x + 14, y + 16, 4, 2);
        }
      }
    } else if (
      tile === Tile.ArmoryFloor || tile === Tile.ArmorBench || tile === Tile.ArmorRack ||
      tile === Tile.ArmorRackEmpty || tile === Tile.ArmoryCrate || tile === Tile.ArmoryShields
    ) {
      // Cool Steel-Slate Armorer Workshop Floor (visually distinct from fiery Forge!)
      const masterA = f.armoryQuality === 2;
      ctx.fillStyle = h > 0.5 ? (masterA ? '#222e3d' : '#242a33') : (masterA ? '#1c2633' : '#1e242c');
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = masterA ? '#384c66' : '#313a47'; ctx.fillRect(x + 1, y + 1, ts - 2, 1);
      ctx.fillStyle = '#121821'; ctx.fillRect(x, y + ts - 1, ts, 1); ctx.fillRect(x + ts - 1, y, 1, ts);
      // Steel floor corner studs
      ctx.fillStyle = masterA ? '#7ea3cc' : '#586475';
      ctx.fillRect(x + 2, y + 2, 1, 1); ctx.fillRect(x + ts - 3, y + 2, 1, 1);
      ctx.fillRect(x + 2, y + ts - 3, 1, 1); ctx.fillRect(x + ts - 3, y + ts - 3, 1, 1);
      // If a hidden Armory floor pressure plate was spotted via Search -> crisp crimson-gold pressure plate border!
      if (tile === Tile.ArmoryFloor && (f.armoryTriggerPlates ?? []).includes(`${gx},${gy}`) && (f.revealedRacks ?? []).includes(`${gx},${gy}`)) {
        const blink = ((t * 5) | 0) % 2;
        ctx.fillStyle = '#381622'; ctx.fillRect(x + 4, y + 4, ts - 8, ts - 8);
        ctx.strokeStyle = blink ? '#ff4268' : '#ffe082';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 4.5, y + 4.5, ts - 9, ts - 9);
        ctx.fillStyle = '#ff6b86'; ctx.fillRect(x + 10, y + 10, 4, 4);
      }
    } else {
      // Twilight-indigo stone flagstones (standard dungeon rooms!)
      ctx.fillStyle = h > 0.5 ? '#2a3147' : '#252b3e';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#353e59'; ctx.fillRect(x + 1, y + 1, ts - 2, 1);
      ctx.fillStyle = '#1b2030'; ctx.fillRect(x, y + ts - 1, ts, 1); ctx.fillRect(x + ts - 1, y, 1, ts);
      if (h > 0.74) {
        ctx.fillStyle = '#1a1f2e';
        ctx.fillRect(x + 5, y + 8, 5, 1); ctx.fillRect(x + 9, y + 9, 1, 4);
      }
    }

    // Crisp wall shadows cast onto floor
    if (at(gx, gy - 1) === Tile.Wall) { ctx.fillStyle = 'rgba(3,4,8,0.52)'; ctx.fillRect(x, y, ts, 4); }
    if (at(gx - 1, gy) === Tile.Wall) { ctx.fillStyle = 'rgba(3,4,8,0.32)'; ctx.fillRect(x, y, 3, ts); }
    if (at(gx + 1, gy) === Tile.Wall) { ctx.fillStyle = 'rgba(3,4,8,0.32)'; ctx.fillRect(x + ts - 3, y, 3, ts); }

    if (tile === Tile.Water || tile === Tile.WaterHeal || tile === Tile.WaterMana) {
      const isWet = (tt: Tile) =>
        tt === Tile.Water || tt === Tile.WaterHeal || tt === Tile.WaterMana || tt === Tile.FrozenWater;
      const wN = isWet(at(gx, gy - 1)), wS = isWet(at(gx, gy + 1));
      const wW = isWet(at(gx - 1, gy)), wE = isWet(at(gx + 1, gy));
      const pN = wN ? 0 : 3, pS = wS ? 0 : 3, pW = wW ? 0 : 3, pE = wE ? 0 : 3;
      const outer = tile === Tile.WaterHeal ? '#61192e' : tile === Tile.WaterMana ? '#15326b' : '#174857';
      const inner = tile === Tile.WaterHeal ? '#9c2747' : tile === Tile.WaterMana ? '#2259a8' : '#226575';
      const rip = tile === Tile.WaterHeal ? '#eb6c8e' : tile === Tile.WaterMana ? '#59c4ff' : '#5ac2cf';
      const hi = tile === Tile.WaterHeal ? '#ffc4d4' : tile === Tile.WaterMana ? '#c4f4ff' : '#a3f0f7';
      ctx.fillStyle = outer;
      ctx.fillRect(x + pW, y + pN, ts - pW - pE, ts - pN - pS);
      ctx.fillStyle = inner;
      ctx.fillRect(x + pW + 2, y + pN + 2, ts - pW - pE - 4, ts - pN - pS - 4);
      const sh = ((t * 2.5 + gx + gy) | 0) % 5;
      ctx.fillStyle = rip; ctx.fillRect(x + 5 + sh, y + 9, 6, 1);
      ctx.fillStyle = hi; ctx.fillRect(x + 6 + sh, y + 9, 2, 1);
    } else if (tile === Tile.FrozenWater) {
      const isWet = (tt: Tile) =>
        tt === Tile.Water || tt === Tile.WaterHeal || tt === Tile.WaterMana || tt === Tile.FrozenWater;
      const wN = isWet(at(gx, gy - 1)), wS = isWet(at(gx, gy + 1));
      const wW = isWet(at(gx - 1, gy)), wE = isWet(at(gx + 1, gy));
      const pN = wN ? 0 : 2, pS = wS ? 0 : 2, pW = wW ? 0 : 2, pE = wE ? 0 : 2;
      ctx.fillStyle = '#3a84a8';
      ctx.fillRect(x + pW, y + pN, ts - pW - pE, ts - pN - pS);
      ctx.fillStyle = '#6cc6e0';
      ctx.fillRect(x + pW + 2, y + pN + 2, ts - pW - pE - 4, ts - pN - pS - 4);
      // Glossy diagonal specular ice sheen + crisp frost cracks!
      ctx.fillStyle = '#bff4ff';
      ctx.fillRect(x + 5, y + 5, 5, 1); ctx.fillRect(x + 6, y + 6, 5, 1); ctx.fillRect(x + 7, y + 7, 4, 1);
      ctx.fillStyle = '#eafcff';
      ctx.fillRect(x + 14, y + 14, 4, 1); ctx.fillRect(x + 15, y + 13, 2, 1);
      ctx.fillStyle = '#2c6887';
      ctx.fillRect(x + 11, y + 10, 5, 1); ctx.fillRect(x + 13, y + 11, 1, 4);
    } else if (tile === Tile.Bridge) {
      ctx.fillStyle = '#174857'; ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#633f24'; ctx.fillRect(x + 2, y, ts - 4, ts);
      ctx.fillStyle = '#8c5a35'; ctx.fillRect(x + 3, y + 1, ts - 6, 4); ctx.fillRect(x + 3, y + 12, ts - 6, 4);
      ctx.fillStyle = '#2e1b0e'; ctx.fillRect(x + 2, y + 8, ts - 4, 1); ctx.fillRect(x + 2, y + 19, ts - 4, 1);
    } else if (tile === Tile.Grass) {
      // Dense tall sight-blocking dungeon grass!
      ctx.fillStyle = '#153d29';
      ctx.fillRect(x + 2, y + 5, 5, 16); ctx.fillRect(x + 9, y + 3, 6, 18); ctx.fillRect(x + 16, y + 6, 6, 15);
      ctx.fillStyle = '#2f7d4c';
      ctx.fillRect(x + 3, y + 4, 3, 14); ctx.fillRect(x + 10, y + 2, 4, 16); ctx.fillRect(x + 17, y + 5, 3, 13);
      ctx.fillStyle = '#65c47b';
      ctx.fillRect(x + 4, y + 4, 1, 5); ctx.fillRect(x + 11, y + 2, 2, 5); ctx.fillRect(x + 18, y + 5, 1, 4);
    } else if (tile === Tile.GrassTrampled) {
      // Flattened trampled grass (no longer blocks sight!)
      ctx.fillStyle = '#1c402c';
      ctx.fillRect(x + 3, y + 14, 6, 4); ctx.fillRect(x + 12, y + 15, 8, 4); ctx.fillRect(x + 7, y + 10, 6, 3);
      ctx.fillStyle = '#336b47';
      ctx.fillRect(x + 4, y + 15, 4, 2); ctx.fillRect(x + 13, y + 16, 6, 2); ctx.fillRect(x + 8, y + 11, 4, 1);
    } else if (tile === Tile.DoorClosed) {
      const horiz = at(gx - 1, gy) === Tile.Wall && at(gx + 1, gy) === Tile.Wall;
      if (horiz) {
        // Horizontal stone archway built seamlessly into left & right walls!
        // Top stone lintel matching north wall parapet
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x, y, ts, 4);
        ctx.fillStyle = '#bcc7e0'; ctx.fillRect(x, y, ts, 1);
        ctx.fillStyle = '#3c4663'; ctx.fillRect(x, y + 4, ts, 2);
        // Stone side jambs
        ctx.fillStyle = '#475375'; ctx.fillRect(x, y + 4, 4, ts - 4); ctx.fillRect(x + ts - 4, y + 4, 4, ts - 4);
        ctx.fillStyle = '#252c40'; ctx.fillRect(x + 3, y + 5, 1, ts - 5); ctx.fillRect(x + ts - 4, y + 5, 1, ts - 5);
        // Recessed heavy dark-oak dungeon door (2.5D masonry-aligned!)
        ctx.fillStyle = '#120b07'; ctx.fillRect(x + 4, y + 5, ts - 8, ts - 6);
        ctx.fillStyle = '#5c361d'; ctx.fillRect(x + 5, y + 6, ts - 10, ts - 8);
        // Vertical oak planks + subtle highlight
        ctx.fillStyle = '#784827'; ctx.fillRect(x + 6, y + 6, 3, ts - 8); ctx.fillRect(x + 12, y + 6, 3, ts - 8);
        ctx.fillStyle = '#361d0e'; ctx.fillRect(x + 10, y + 6, 1, ts - 8); ctx.fillRect(x + 15, y + 6, 1, ts - 8);
        // Forged iron cross-bands & studs
        ctx.fillStyle = '#3a4254'; ctx.fillRect(x + 5, y + 9, ts - 10, 2); ctx.fillRect(x + 5, y + 17, ts - 10, 2);
        ctx.fillStyle = '#79859e'; ctx.fillRect(x + 6, y + 9, 2, 1); ctx.fillRect(x + 16, y + 9, 2, 1);
        // Brass handle ring
        ctx.fillStyle = '#d9b066'; ctx.fillRect(x + 15, y + 13, 2, 2);
        // Ground threshold shadow
        ctx.fillStyle = 'rgba(3,4,8,0.6)'; ctx.fillRect(x + 4, y + ts - 2, ts - 8, 2);
      } else {
        // Vertical stone doorway built seamlessly into north & south walls!
        // Dark threshold shadow on both sides
        ctx.fillStyle = 'rgba(3,4,8,0.45)'; ctx.fillRect(x + 5, y, 14, ts);
        // Top & bottom stone jamb blocks connecting to adjacent walls
        ctx.fillStyle = '#637194'; ctx.fillRect(x + 6, y, 12, 4); ctx.fillRect(x + 6, y + ts - 4, 12, 4);
        ctx.fillStyle = '#9aa8c7'; ctx.fillRect(x + 6, y, 12, 1); ctx.fillRect(x + 6, y + ts - 4, 12, 1);
        // Thick vertical iron-bound oak door leaf
        ctx.fillStyle = '#120b07'; ctx.fillRect(x + 8, y + 3, 8, ts - 6);
        ctx.fillStyle = '#633b20'; ctx.fillRect(x + 9, y + 4, 6, ts - 8);
        ctx.fillStyle = '#85512d'; ctx.fillRect(x + 9, y + 4, 2, ts - 8);
        ctx.fillStyle = '#3a4254'; ctx.fillRect(x + 9, y + 7, 6, 2); ctx.fillRect(x + 9, y + 15, 6, 2);
        ctx.fillStyle = '#d9b066'; ctx.fillRect(x + 13, y + 11, 2, 2);
      }
    } else if (tile === Tile.DoorOpen) {
      const horiz = at(gx - 1, gy) === Tile.Wall && at(gx + 1, gy) === Tile.Wall;
      if (horiz) {
        // Carved stone threshold sill on floor + stone jambs on both sides
        ctx.fillStyle = '#3b4460'; ctx.fillRect(x + 3, y + 8, ts - 6, 8);
        ctx.fillStyle = '#23283b'; ctx.fillRect(x + 3, y + 15, ts - 6, 1);
        ctx.fillStyle = '#536185'; ctx.fillRect(x, y, 4, ts); ctx.fillRect(x + ts - 4, y, 4, ts);
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x, y, 4, 4); ctx.fillRect(x + ts - 4, y, 4, 4);
        // Heavy oak door leaf swung neatly open along the left jamb!
        ctx.fillStyle = '#120b07'; ctx.fillRect(x + 3, y + 4, 4, 14);
        ctx.fillStyle = '#6e4122'; ctx.fillRect(x + 4, y + 5, 2, 12);
        ctx.fillStyle = '#d9b066'; ctx.fillRect(x + 4, y + 14, 1, 2);
      } else {
        // Vertical open doorway: stone threshold + top/bottom stone jambs + door leaf swung up against top jamb!
        ctx.fillStyle = '#3b4460'; ctx.fillRect(x + 8, y + 3, 8, ts - 6);
        ctx.fillStyle = '#23283b'; ctx.fillRect(x + 8, y + 3, 1, ts - 6);
        ctx.fillStyle = '#536185'; ctx.fillRect(x + 6, y, 12, 4); ctx.fillRect(x + 6, y + ts - 4, 12, 4);
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x + 6, y, 12, 1); ctx.fillRect(x + 6, y + ts - 4, 12, 1);
        // Oak door swung flat along north jamb
        ctx.fillStyle = '#120b07'; ctx.fillRect(x + 4, y + 3, 13, 4);
        ctx.fillStyle = '#6e4122'; ctx.fillRect(x + 5, y + 4, 11, 2);
        ctx.fillStyle = '#d9b066'; ctx.fillRect(x + 13, y + 4, 2, 1);
      }
    } else if (tile === Tile.DoorFrozen) {
      // Solid Ice-Encased Frozen Door (must be smashed 2-3 times to shatter!)
      const horiz = at(gx - 1, gy) === Tile.Wall && at(gx + 1, gy) === Tile.Wall;
      if (horiz) {
        ctx.fillStyle = '#8693b3'; ctx.fillRect(x, y, ts, 4);
        ctx.fillStyle = '#475375'; ctx.fillRect(x, y + 4, 4, ts - 4); ctx.fillRect(x + ts - 4, y + 4, 4, ts - 4);
        // Thick translucent glacier ice sealing the wooden door!
        ctx.fillStyle = '#1c4f70'; ctx.fillRect(x + 3, y + 4, ts - 6, ts - 5);
        ctx.fillStyle = '#58c4e8'; ctx.fillRect(x + 4, y + 5, ts - 8, ts - 7);
        ctx.fillStyle = '#9cf2ff'; ctx.fillRect(x + 5, y + 6, ts - 10, 5);
        // Jagged ice crystals & fracture cracks
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 6, y + 7, 4, 2); ctx.fillRect(x + 14, y + 14, 3, 2);
        ctx.fillStyle = '#19486b'; ctx.fillRect(x + 10, y + 10, 1, 7); ctx.fillRect(x + 11, y + 13, 4, 1);
      } else {
        ctx.fillStyle = '#637194'; ctx.fillRect(x + 6, y, 12, 4); ctx.fillRect(x + 6, y + ts - 4, 12, 4);
        ctx.fillStyle = '#1c4f70'; ctx.fillRect(x + 7, y + 3, 10, ts - 6);
        ctx.fillStyle = '#58c4e8'; ctx.fillRect(x + 8, y + 4, 8, ts - 8);
        ctx.fillStyle = '#9cf2ff'; ctx.fillRect(x + 8, y + 4, 3, ts - 8);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x + 9, y + 6, 2, 4);
        ctx.fillStyle = '#19486b'; ctx.fillRect(x + 11, y + 10, 3, 1); ctx.fillRect(x + 12, y + 11, 1, 4);
      }
    } else if (tile === Tile.Pillar) {
      // Sculpted pillar with bronze/crimson memory tapestry
      ctx.fillStyle = 'rgba(3,4,8,0.55)'; ctx.fillRect(x + 3, y + 19, 18, 5);
      ctx.fillStyle = '#0c0f1a'; ctx.fillRect(x + 3, y - 3, 18, 24);
      ctx.fillStyle = '#53628a'; ctx.fillRect(x + 4, y - 2, 16, 22);
      ctx.fillStyle = '#0a0c14'; ctx.fillRect(x + 6, y, 12, 5);
      ctx.fillStyle = '#7d2036'; ctx.fillRect(x + 6, y + 7, 12, 11);
      ctx.fillStyle = '#b8324f'; ctx.fillRect(x + 7, y + 8, 10, 9);
      ctx.fillStyle = '#f2be54'; ctx.fillRect(x + 10, y + 11, 4, 3);
    } else if (tile === Tile.StairsDown) {
      ctx.fillStyle = '#05070d'; ctx.fillRect(x + 3, y + 3, 18, 18);
      ctx.fillStyle = '#5c6b8f'; ctx.fillRect(x + 4, y + 4, 16, 4);
      ctx.fillStyle = '#424d69'; ctx.fillRect(x + 4, y + 9, 13, 4);
      ctx.fillStyle = '#2c344a'; ctx.fillRect(x + 4, y + 14, 10, 4);
      const p = 0.4 + 0.45 * Math.sin(t * 3.4);
      ctx.strokeStyle = `rgba(107, 228, 255, ${p.toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 2.5, y + 2.5, 19, 19);
    } else if (tile === Tile.TrapRevealed) {
      ctx.fillStyle = '#1b1424'; ctx.fillRect(x + 4, y + 4, 16, 16);
      ctx.fillStyle = '#e04260';
      ctx.fillRect(x + 6, y + 6, 3, 3); ctx.fillRect(x + 15, y + 6, 3, 3);
      ctx.fillRect(x + 10, y + 10, 4, 4);
      ctx.fillRect(x + 6, y + 15, 3, 3); ctx.fillRect(x + 15, y + 15, 3, 3);
    } else if (tile === Tile.TrapTriggered) {
      ctx.fillStyle = '#191d2b'; ctx.fillRect(x + 5, y + 5, 14, 14);
      ctx.fillStyle = '#57617a'; ctx.fillRect(x + 7, y + 7, 3, 3); ctx.fillRect(x + 14, y + 14, 3, 3);
    } else if (tile === Tile.ForgeAnvil) {
      if (f.forgeQuality === 2) {
        // QUALITY 2 — MASTER ORNATE FORGE ANVIL: brass-rimmed dais, blazing coal hearth, gleaming steel horned anvil & rune glow!
        ctx.fillStyle = '#140e12'; ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
        ctx.fillStyle = '#d4a64c'; ctx.fillRect(x + 2, y + 2, ts - 4, 1); ctx.fillRect(x + 2, y + ts - 3, ts - 4, 1);
        ctx.fillRect(x + 2, y + 2, 1, ts - 4); ctx.fillRect(x + ts - 3, y + 2, 1, ts - 4);
        const flick = ((t * 6) | 0) % 2;
        ctx.fillStyle = flick ? '#e6511e' : '#ff7b24';
        ctx.fillRect(x + 4, y + 3, 16, 4);
        ctx.fillStyle = flick ? '#ffd666' : '#fff7bd';
        ctx.fillRect(x + 7, y + 4, 10, 2);
        ctx.fillStyle = '#0a0b12'; ctx.fillRect(x + 2, y + 8, 20, 13);
        ctx.fillStyle = '#d4e2f7'; ctx.fillRect(x + 3, y + 9, 18, 2);
        ctx.fillStyle = '#7c8ca8'; ctx.fillRect(x + 4, y + 11, 16, 3);
        ctx.fillStyle = '#48546e'; ctx.fillRect(x + 8, y + 14, 8, 3);
        ctx.fillStyle = '#b88f46'; ctx.fillRect(x + 5, y + 17, 14, 3);
        ctx.fillStyle = flick ? '#ffe082' : '#7ef4ff';
        ctx.fillRect(x + 8, y + 9, 8, 1);
      } else {
        // QUALITY 1 — SIMPLE / ROUGH FORGE ANVIL: plain cracked stone/iron block, tiny dim embers, zero gold trim!
        ctx.fillStyle = '#1a191d'; ctx.fillRect(x + 3, y + 4, ts - 6, ts - 7);
        // Small dim charcoal pit
        ctx.fillStyle = '#5c2618'; ctx.fillRect(x + 8, y + 5, 8, 2);
        ctx.fillStyle = '#a84420'; ctx.fillRect(x + 10, y + 5, 4, 1);
        // Simple rough stone/cast-iron block anvil (chipped & basic)
        ctx.fillStyle = '#0c0c10'; ctx.fillRect(x + 5, y + 9, 14, 11);
        ctx.fillStyle = '#5c5e66'; ctx.fillRect(x + 6, y + 10, 12, 4);
        ctx.fillStyle = '#3d3f45'; ctx.fillRect(x + 8, y + 14, 8, 5);
        ctx.fillStyle = '#25262b'; ctx.fillRect(x + 11, y + 10, 1, 3); // Cracked chip!
      }
    } else if (tile === Tile.ArmorBench) {
      // Solid Armorer Reinforcement Workbench (Armor ONLY!)
      const masterA = f.armoryQuality === 2;
      ctx.fillStyle = '#0e131c'; ctx.fillRect(x + 2, y + 4, ts - 4, ts - 6);
      // Heavy wood & reinforced steel tabletop
      ctx.fillStyle = masterA ? '#3e5e87' : '#574636'; ctx.fillRect(x + 3, y + 5, ts - 6, 10);
      ctx.fillStyle = masterA ? '#8fc4f5' : '#8a725a'; ctx.fillRect(x + 4, y + 6, ts - 8, 2);
      // Legs
      ctx.fillStyle = '#2d241c'; ctx.fillRect(x + 4, y + 15, 3, 5); ctx.fillRect(x + ts - 7, y + 15, 3, 5);
      // Miniature steel breastplate & armorer hammer resting on bench!
      ctx.fillStyle = masterA ? '#d8ecff' : '#9ba6b8'; ctx.fillRect(x + 6, y + 8, 6, 6);
      ctx.fillStyle = masterA ? '#f2be54' : '#7a4d29'; ctx.fillRect(x + 14, y + 9, 4, 2); ctx.fillRect(x + 15, y + 11, 2, 4);
      if (masterA) {
        ctx.fillStyle = '#7ef4ff'; ctx.fillRect(x + 8, y + 10, 2, 2);
      }
    } else if (tile === Tile.ArmorRack || tile === Tile.ArmorRackEmpty) {
      // Steel Armor Rack flanking the Armorer Bench!
      ctx.fillStyle = 'rgba(3,4,8,0.5)'; ctx.fillRect(x + 4, y + 19, 16, 3);
      // Vertical stand pole + wooden cross-bar
      ctx.fillStyle = '#52341d'; ctx.fillRect(x + 11, y + 4, 2, 16); ctx.fillRect(x + 6, y + 18, 12, 2);
      ctx.fillRect(x + 5, y + 7, 14, 2);
      if (tile === Tile.ArmorRack) {
        // Draped steel armor plates hanging on the uninspected rack!
        ctx.fillStyle = '#10141f'; ctx.fillRect(x + 5, y + 6, 14, 11);
        ctx.fillStyle = '#6c7e9c'; ctx.fillRect(x + 6, y + 7, 12, 9);
        ctx.fillStyle = '#a8bdd9'; ctx.fillRect(x + 7, y + 7, 10, 3);
        ctx.fillStyle = '#d4a64c'; ctx.fillRect(x + 10, y + 11, 4, 2);
        // If player used Search and revealed a trap on this rack -> show clear red warning glint!
        if ((f.revealedRacks ?? []).includes(`${gx},${gy}`)) {
          const blink = ((t * 6) | 0) % 2;
          ctx.fillStyle = blink ? '#ff385c' : '#ffe082';
          ctx.fillRect(x + 10, y + 2, 4, 4);
        }
      }
    } else if (tile === Tile.ArmoryCrate) {
      // Riveted Wood & Iron Armorer Supply Crate (clickable prop in Armory!)
      ctx.fillStyle = 'rgba(3,4,8,0.55)'; ctx.fillRect(x + 3, y + 19, 18, 4);
      ctx.fillStyle = '#0e1017'; ctx.fillRect(x + 3, y + 4, 18, 16);
      ctx.fillStyle = '#6b4223'; ctx.fillRect(x + 4, y + 5, 16, 14);
      ctx.fillStyle = '#8c5a33'; ctx.fillRect(x + 5, y + 6, 14, 4);
      // Iron cross-straps & corner rivets
      ctx.fillStyle = '#4e5b73'; ctx.fillRect(x + 4, y + 11, 16, 2); ctx.fillRect(x + 11, y + 5, 2, 14);
      ctx.fillStyle = '#a8bdd9'; ctx.fillRect(x + 5, y + 6, 2, 2); ctx.fillRect(x + 17, y + 6, 2, 2);
      ctx.fillRect(x + 5, y + 16, 2, 2); ctx.fillRect(x + 17, y + 16, 2, 2);
      if ((f.revealedRacks ?? []).includes(`${gx},${gy}`)) {
        const blink = ((t * 6) | 0) % 2;
        ctx.fillStyle = blink ? '#ff385c' : '#ffe082';
        ctx.fillRect(x + 10, y + 2, 4, 4);
      }
    } else if (tile === Tile.ArmoryShields) {
      // Wooden Shield & Helm Stand (clickable prop in Armory!)
      ctx.fillStyle = 'rgba(3,4,8,0.5)'; ctx.fillRect(x + 4, y + 19, 16, 3);
      ctx.fillStyle = '#4f3018'; ctx.fillRect(x + 5, y + 18, 14, 2); ctx.fillRect(x + 11, y + 5, 2, 14);
      // Round steel heater shield mounted on stand
      ctx.fillStyle = '#0d1018'; ctx.fillRect(x + 5, y + 6, 14, 12);
      ctx.fillStyle = '#627699'; ctx.fillRect(x + 6, y + 7, 12, 10);
      ctx.fillStyle = '#a8c2e3'; ctx.fillRect(x + 7, y + 8, 10, 3);
      ctx.fillStyle = '#d4a64c'; ctx.fillRect(x + 10, y + 10, 4, 4);
      if ((f.revealedRacks ?? []).includes(`${gx},${gy}`)) {
        const blink = ((t * 6) | 0) % 2;
        ctx.fillStyle = blink ? '#ff385c' : '#ffe082';
        ctx.fillRect(x + 10, y + 2, 4, 4);
      }
    } else if (tile === Tile.BanquetTable) {
      // Grand Carved Oak Banquet Table with Crimson Runner, Golden Goblets & Roast Platter!
      const tW = at(gx - 1, gy) === Tile.BanquetTable, tE = at(gx + 1, gy) === Tile.BanquetTable;
      const tN = at(gx, gy - 1) === Tile.BanquetTable, tS = at(gx, gy + 1) === Tile.BanquetTable;
      const l = tW ? 0 : 2, r = tE ? 0 : 2, tp = tN ? 0 : 3, bt = tS ? 0 : 4;
      // Floor shadow beneath table
      ctx.fillStyle = 'rgba(3,4,8,0.58)'; ctx.fillRect(x + l, y + ts - 4, ts - l - r, 4);
      // Dark oak tabletop & carved edge
      ctx.fillStyle = '#120a06'; ctx.fillRect(x + l, y + tp, ts - l - r, ts - tp - bt);
      ctx.fillStyle = '#5c3419'; ctx.fillRect(x + l + 1, y + tp + 1, ts - l - r - 2, ts - tp - bt - 3);
      ctx.fillStyle = '#824d28'; ctx.fillRect(x + l + 1, y + tp + 1, ts - l - r - 2, 3);
      // Royal crimson velvet & gold runner down center!
      ctx.fillStyle = '#991b34'; ctx.fillRect(x + l + 2, y + 9, ts - l - r - 4, 6);
      ctx.fillStyle = '#e0b454'; ctx.fillRect(x + l + 2, y + 9, ts - l - r - 4, 1); ctx.fillRect(x + l + 2, y + 14, ts - l - r - 4, 1);
      // Feast props (golden goblet + glowing candle OR silver roast platter!)
      if ((gx + gy) % 2 === 0) {
        // Golden goblet & wax candle with tiny flickering flame
        ctx.fillStyle = '#f2be54'; ctx.fillRect(x + 6, y + 8, 3, 5);
        ctx.fillStyle = '#f5ecd8'; ctx.fillRect(x + 14, y + 7, 3, 6);
        const fl = ((t * 7) | 0) % 2;
        ctx.fillStyle = '#ff982e'; ctx.fillRect(x + 14, y + 4 - fl, 3, 3);
        ctx.fillStyle = '#fff5bd'; ctx.fillRect(x + 15, y + 5 - fl, 1, 2);
      } else {
        // Silver feast platter with roast & wine chalice
        ctx.fillStyle = '#b7c7de'; ctx.fillRect(x + 5, y + 8, 10, 6);
        ctx.fillStyle = '#b85c28'; ctx.fillRect(x + 7, y + 9, 6, 4);
        ctx.fillStyle = '#f2be54'; ctx.fillRect(x + 17, y + 9, 3, 4);
      }
    } else if (tile === Tile.OrnateChair) {
      // Lavish High-Backed Royal Crimson Velvet & Gold-Trimmed Chair!
      ctx.fillStyle = 'rgba(3,4,8,0.52)'; ctx.fillRect(x + 5, y + 18, 14, 4);
      // High ornate gilded backrest
      ctx.fillStyle = '#120a07'; ctx.fillRect(x + 5, y + 2, 14, 17);
      ctx.fillStyle = '#d4a64c'; ctx.fillRect(x + 6, y + 3, 12, 15);
      ctx.fillStyle = '#8f1b32'; ctx.fillRect(x + 8, y + 5, 8, 8);
      ctx.fillStyle = '#c42746'; ctx.fillRect(x + 9, y + 6, 6, 4);
      // Velvet seat cushion & carved gold armrests
      ctx.fillStyle = '#a8203b'; ctx.fillRect(x + 6, y + 13, 12, 5);
      ctx.fillStyle = '#f2be54'; ctx.fillRect(x + 5, y + 12, 2, 7); ctx.fillRect(x + 17, y + 12, 2, 7);
      // Crown finial on top of chair back
      ctx.fillStyle = '#ffe082'; ctx.fillRect(x + 10, y + 1, 4, 2);
    } else if (tile === Tile.CarpetRed) {
      // Clean Royal Crimson Velvet Carpet with woven gold border along outer carpet edges (zero distracting center dots!)
      const cN = at(gx, gy - 1) === Tile.CarpetRed, cS = at(gx, gy + 1) === Tile.CarpetRed;
      const cW = at(gx - 1, gy) === Tile.CarpetRed, cE = at(gx + 1, gy) === Tile.CarpetRed;
      ctx.fillStyle = '#691224'; ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#8f1b32'; ctx.fillRect(x + (cW ? 0 : 2), y + (cN ? 0 : 2), ts - (cW ? 0 : 2) - (cE ? 0 : 2), ts - (cN ? 0 : 2) - (cS ? 0 : 2));
      // Woven gold trim along outer edges!
      ctx.fillStyle = '#d9ab50';
      if (!cN) ctx.fillRect(x, y + 1, ts, 2);
      if (!cS) ctx.fillRect(x, y + ts - 3, ts, 2);
      if (!cW) ctx.fillRect(x + 1, y, 2, ts);
      if (!cE) ctx.fillRect(x + ts - 3, y, 2, ts);
    }
    // Persistent Floor/Water Decals: 'ash' (dirty charred ash/soot, cleaned by water!) & 'ice_shards' (shattered ice chunks!)
    const decal = f.decals?.[`${gx},${gy}`];
    if (decal === 'ash') {
      ctx.fillStyle = 'rgba(14, 15, 20, 0.78)';
      ctx.fillRect(x + 4, y + 6, 7, 5);
      ctx.fillRect(x + 12, y + 12, 8, 6);
      ctx.fillRect(x + 6, y + 14, 6, 4);
      ctx.fillStyle = 'rgba(58, 60, 68, 0.78)';
      ctx.fillRect(x + 6, y + 8, 4, 2);
      ctx.fillRect(x + 14, y + 14, 4, 2);
      ctx.fillStyle = 'rgba(120, 122, 132, 0.65)';
      ctx.fillRect(x + 11, y + 10, 2, 2);
      ctx.fillRect(x + 7, y + 16, 2, 1);
    } else if (decal === 'ice_shards') {
      ctx.fillStyle = '#3c8eb5';
      ctx.fillRect(x + 4, y + 7, 5, 4);
      ctx.fillRect(x + 14, y + 5, 5, 5);
      ctx.fillRect(x + 9, y + 15, 6, 4);
      ctx.fillStyle = '#9ef2ff';
      ctx.fillRect(x + 5, y + 8, 3, 2);
      ctx.fillRect(x + 15, y + 6, 3, 3);
      ctx.fillRect(x + 10, y + 16, 4, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 5, y + 8, 1, 1);
      ctx.fillRect(x + 16, y + 6, 1, 1);
      ctx.fillRect(x + 12, y + 16, 1, 1);
    }
  }

  private drawPixelSewerDrain(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, t: number, vis: boolean): void {
    // Carved iron-framed sewer culvert arch embedded in the North wall!
    ctx.fillStyle = '#182030';
    ctx.fillRect(x + 5, y + 8, 14, 15);
    ctx.fillStyle = '#070a12';
    ctx.fillRect(x + 7, y + 10, 10, 13);
    // Stone arch top & rusted iron bars
    ctx.fillStyle = '#5a6887';
    ctx.fillRect(x + 5, y + 7, 14, 2);
    ctx.fillStyle = '#3d475e';
    ctx.fillRect(x + 9, y + 10, 1, 11);
    ctx.fillRect(x + 12, y + 10, 1, 11);
    ctx.fillRect(x + 15, y + 10, 1, 11);
    // Flowing animated water stream pouring out of the sewer pipe into the room below!
    if (!vis) {
      ctx.fillStyle = 'rgba(28, 94, 116, 0.5)';
      ctx.fillRect(x + 8, y + 17, 8, 7);
      return;
    }
    const flow = ((t * 9 + seed) | 0) % 4;
    ctx.fillStyle = '#26788c';
    ctx.fillRect(x + 8, y + 16, 8, 8);
    ctx.fillStyle = '#6ad4e6';
    ctx.fillRect(x + 9, y + 17 + flow, 2, 4);
    ctx.fillRect(x + 13, y + 16 + ((flow + 2) % 4), 2, 4);
    ctx.fillStyle = '#d4fbff';
    ctx.fillRect(x + 8, y + 22, 8, 2);
  }

  private drawPixelBrazier(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, t: number, vis: boolean): void {
    ctx.fillStyle = '#141018'; ctx.fillRect(x + 9, y + 14, 6, 5);
    ctx.fillStyle = '#6e7b99'; ctx.fillRect(x + 10, y + 15, 4, 3);
    if (!vis) return;
    const fl = ((t * 8 + seed) | 0) % 2;
    ctx.fillStyle = '#e85d2a'; ctx.fillRect(x + 9, y + 8 - fl, 6, 6);
    ctx.fillStyle = '#ffaa33'; ctx.fillRect(x + 10, y + 7 - fl, 4, 6);
    ctx.fillStyle = '#fff5bd'; ctx.fillRect(x + 11, y + 8 - fl, 2, 3);
    const ey = (t * 9 + seed * 3) % 7;
    ctx.fillStyle = '#ffd670'; ctx.fillRect(x + 11 + (fl ? 1 : -1), (y + 5 - ey) | 0, 1, 1);
  }
}
