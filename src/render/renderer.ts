import { sfx } from '../audio/sfx';
import { computeWeaponGrip } from '../core/dungeon';
import { hasLineOfSight, isWalkableTile, Point } from '../core/fov';
import { ChestTier, EnemyKind, FloatingText, GameEvent, GameState, ItemQuality, MagicElement, PotionEffectId, Tile, VisualStyleId } from '../core/types';
import { getBiome, getFloorStone, StoneTone } from '../core/biomes';
import { hexToRgb, lift, toneImageData } from './tone';
import { defaultVisualWeaponWeight, drawArrowGraphic, drawChestAnimated, drawDeathRemnant, drawHeroDeath, drawHeroModular, drawItemIcon, drawMerchantCraft, drawMonsterCraft, drawMonsterDeath, HeroVisualGear } from './art';

const PIX_TILE = 24;

/** Zaaf turuncu, direnç soluk gri-mavi; ikisi de değilse olayın kendi rengi. */
function affinityColor(ev: GameEvent, fallback: string): string {
  const a = ev.affinity ?? 1;
  return a > 1 ? '#ffa03a' : a < 1 ? '#9fb0c9' : fallback;
}

type ParticleKind = 'spark' | 'blood' | 'bone' | 'stone' | 'metal' | 'ash' | 'water';

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind?: ParticleKind;
  rot?: number;
  vrot?: number;
  gravity?: number;
  drag?: number;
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
  kind: 'slash' | 'pierce' | 'crush' | 'claw' | 'graze';
}

interface BossBannerVfx {
  text: string;
  color: string;
  age: number;
  duration: number;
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
  quality?: ItemQuality;
  isBolt?: boolean;
  tintColor?: string;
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
  kind: 'fire' | 'frost' | 'heal' | 'mana' | 'poison';
  age: number;
  duration: number;
}

interface ChainWhipVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
  snagged: boolean;
  isRope?: boolean;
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

interface CurseBubbleVfx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  duration: number;
  delay: number;
}

interface SoundWaveVfx {
  x: number;
  y: number;
  age: number;
  duration: number;
  delay: number;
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
  burned: boolean;
  remembered?: string;
  deathBurstPlayed: boolean;
}

interface DeathRemnant {
  x: number;
  y: number;
  kind: EnemyKind;
  burned: boolean;
  turnCreated: number;
  fadeAge: number;
  fading: boolean;
}

interface EnemyVisualState {
  /** Unutulmuş Yankı ölürken de son rengini korusun */
  remembered?: string;
  x: number;
  y: number;
  shownHp: number;
  shownBurn: number;
  shownChill: number;
  shownFrozen: number;
  freezeRise: number;
  shownStun: number;
  holdPosTimer: number;
  holdStatusTimer: number;
  walkTimer: number;
  walkDuration: number;
  castTimer: number;
  castDuration: number;
  lunge: LungeAnim | null;
  recoilX: number;
  recoilY: number;
  squashX: number;
  squashY: number;
  flash: number;
  wobble: number;
}

interface EarthTrapVfx {
  x: number;
  y: number;
  age: number;
  duration: number;
}

interface SpellStartVfx {
  x: number;
  y: number;
  dx: number;
  dy: number;
  element: MagicElement;
  age: number;
  duration: number;
}

interface AirGustVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
}

interface LightSealVfx {
  x: number;
  y: number;
  age: number;
  duration: number;
}

interface SoulTetherVfx {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  age: number;
  duration: number;
}

interface FloorTrapVfx {
  x: number;
  y: number;
  age: number;
  duration: number;
}

interface LevelUpVfx {
  x: number;
  y: number;
  age: number;
  duration: number;
}

interface StairsIrisVfx {
  mode: 'descend' | 'arrive';
  age: number;
  duration: number;
}

interface HeroDeathAnim {
  age: number;
  duration: number;
  x: number;
  y: number;
  facing: 1 | -1;
  gear: HeroVisualGear;
  onDone?: () => void;
  doneCalled: boolean;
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

  // Cached static floor architecture buffer (mobile 60 FPS: draw static stones/walls/decor once, redraw dirty tiles only!)
  private floorCacheCanvas: HTMLCanvasElement;
  private fcCtx: CanvasRenderingContext2D;
  private toneCanvas = document.createElement('canvas');
  private toneCtx: CanvasRenderingContext2D | null = null;
  private cachedFloorRef: GameState['floor'] | null = null;
  private cachedTileSig = new Int32Array(0);
  private roomDecorMap = new Map<string, string>();
  private waterRipples: Array<{ x: number; y: number; age: number; duration: number }> = [];
  private grassBends = new Map<string, { dir: number; age: number; duration: number }>();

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
  private heroBreathTimer = 0;
  private heroSearchTimer = 0;
  private heroBowTimer = 0;
  private heroCastAnim: { age: number; duration: number; element: MagicElement } | null = null;
  private heroRecoilX = 0;
  private heroRecoilY = 0;
  private heroFlashTimer = 0;

  private enemyVis = new Map<number, EnemyVisualState>();
  private dyingGhosts: DyingEnemyGhost[] = [];
  private deathRemnants: DeathRemnant[] = [];
  private hiddenDrops = new Map<number, { delay: number; fadeAge: number }>();
  private heroDeathAnim: HeroDeathAnim | null = null;
  private scheduledBeats: ScheduledBeat[] = [];

  private floats: Array<FloatingText & { stackOffset?: number }> = [];
  private particles: SparkParticle[] = [];
  private rings: SearchRing[] = [];
  private bolts: LightningBolt[] = [];
  private slashes: SlashArcVfx[] = [];
  private bossBanners: BossBannerVfx[] = [];
  private projectiles: ProjectileVfx[] = [];
  private tileScans: TileScanVfx[] = [];
  private chestAnims: ChestOpenAnim[] = [];
  private chestBeams: ChestOpenBeamVfx[] = [];
  private itemPops: ItemPopVfx[] = [];
  private thrownItems: ThrownItemVfx[] = [];
  private dyingHazards: DyingHazardVfx[] = [];
  private prevHazardMap = new Map<string, { x: number; y: number; kind: 'fire' | 'frost' | 'heal' | 'mana' | 'poison' }>();
  private chainWhips: ChainWhipVfx[] = [];
  private spikeVis = new Map<string, { x: number; y: number; phase: 'rising' | 'idle' | 'jab' | 'retracting'; age: number; duration: number; delay: number; lastTurns: number }>();
  private hazardFadeIn = new Map<string, number>();
  private smokePuffs: SmokePuffVfx[] = [];
  private potionEmblems: PotionEmblemVfx[] = [];
  private curseBubbles: CurseBubbleVfx[] = [];
  private soundWaves: SoundWaveVfx[] = [];
  private earthTraps: EarthTrapVfx[] = [];
  private spellStarts: SpellStartVfx[] = [];
  private airGusts: AirGustVfx[] = [];
  private lightSeals: LightSealVfx[] = [];
  private soulTethers: SoulTetherVfx[] = [];
  private floorTraps: FloorTrapVfx[] = [];
  private fireballBlasts: Array<{ x: number; y: number; tiles: Array<{ x: number; y: number }>; age: number; duration: number }> = [];
  private boulderShots: Array<{ x1: number; y1: number; x2: number; y2: number; age: number; duration: number; hit: boolean }> = [];
  private chainArcs: Array<{ points: Array<{ x: number; y: number }>; age: number; duration: number }> = [];
  private flashCones: Array<{ fromX: number; fromY: number; tiles: Array<{ x: number; y: number }>; age: number; duration: number }> = [];
  private dashTrails: Array<{ tiles: Array<{ x: number; y: number }>; fromX: number; fromY: number; toX: number; toY: number; age: number; duration: number }> = [];
  private golemBursts: Array<{ x: number; y: number; outward: boolean; age: number; duration: number }> = [];
  private levelUpVfx: LevelUpVfx | null = null;
  private stairsIris: StairsIrisVfx | null = null;
  private shakeTimer = 0;
  private shakeDuration = 0.1;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private shakeMag = 3;
  private hitstopTimer = 0;
  private damageVignette = 0;
  private initialized = false;

  hoverTile: Point | null = null;
  previewPath: Point[] = [];
  /** Currently locked enemy ID for Quick-Belt ranged/spell targeting reticle! */
  lockedTargetId: number | null = null;
  /** Tactical range & trajectory preview for Bow Aim, Spell Aim, and Throw modes! */
  aimPreview: {
    range: number;
    color: string;
    allowSelf?: boolean;
    spellId?: string;
    pushOrigin?: Point;
    previewFn?: (gx: number, gy: number) => Array<{ x: number; y: number }>;
  } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    this.worldCanvas = document.createElement('canvas');
    const wCtx = this.worldCanvas.getContext('2d');
    if (!wCtx) throw new Error('Offscreen 2D context unavailable');
    this.wCtx = wCtx;

    this.floorCacheCanvas = document.createElement('canvas');
    const fcCtx = this.floorCacheCanvas.getContext('2d');
    if (!fcCtx) throw new Error('Floor cache 2D context unavailable');
    this.fcCtx = fcCtx;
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
    this.heroBreathTimer = 0;
    this.heroSearchTimer = 0;
    this.heroBowTimer = 0;
    this.heroCastAnim = null;
    this.heroRecoilX = 0;
    this.heroRecoilY = 0;
    this.heroFlashTimer = 0;
    this.dyingGhosts = [];
    this.deathRemnants = [];
    this.hiddenDrops.clear();
    this.heroDeathAnim = null;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.chestAnims = [];
    this.thrownItems = [];
    this.dyingHazards = [];
    this.prevHazardMap.clear();
    this.hazardFadeIn.clear();
    this.spikeVis.clear();
    this.smokePuffs = [];
    this.potionEmblems = [];
    this.earthTraps = [];
    this.spellStarts = [];
    this.airGusts = [];
    this.lightSeals = [];
    this.soulTethers = [];
    this.floorTraps = [];
    this.fireballBlasts = [];
    this.boulderShots = [];
    this.chainArcs = [];
    this.flashCones = [];
    this.dashTrails = [];
    this.golemBursts = [];
    this.waterRipples = [];
    this.grassBends.clear();
    this.cachedFloorRef = null;
    this.levelUpVfx = null;
    this.scheduledBeats = [];
    this.enemyVis.clear();
    for (const e of state.enemies) {
      this.enemyVis.set(e.id, {
        x: e.x, y: e.y,
        shownHp: e.hp,
        shownBurn: e.burnTurns ?? 0,
        shownChill: e.chillTurns ?? 0,
        shownFrozen: e.frozenTurns ?? 0,
        freezeRise: (e.frozenTurns ?? 0) > 0 ? 1 : 0,
        shownStun: e.stunTurns ?? 0,
        holdPosTimer: 0,
        holdStatusTimer: 0,
        walkTimer: 0, walkDuration: 0.16,
        castTimer: 0, castDuration: 0.20,
        lunge: null, recoilX: 0, recoilY: 0,
        squashX: 1, squashY: 1, flash: 0, wobble: 0,
      });
    }
    this.initialized = true;
  }

  startStairsDescent(): void {
    this.stairsIris = { mode: 'descend', age: 0, duration: 0.56 };
  }

  startStairsArrival(): void {
    this.stairsIris = { mode: 'arrive', age: 0, duration: 0.36 };
  }

  isHeroDying(): boolean {
    return this.heroDeathAnim !== null && !this.heroDeathAnim.doneCalled;
  }

  skipHeroDeath(): void {
    if (!this.heroDeathAnim || this.heroDeathAnim.doneCalled) return;
    this.heroDeathAnim.age = this.heroDeathAnim.duration;
    this.heroDeathAnim.doneCalled = true;
    const cb = this.heroDeathAnim.onDone;
    if (cb) cb();
  }

  private triggerShake(dx: number, dy: number, mag: number, dur: number): void {
    if (mag <= 0.1 || dur <= 0) return;
    const len = Math.hypot(dx, dy);
    if (dur >= this.shakeTimer || mag >= this.shakeMag) {
      this.shakeDirX = len > 0.01 ? dx / len : 0;
      this.shakeDirY = len > 0.01 ? dy / len : 0;
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTimer = Math.max(this.shakeTimer, dur);
      this.shakeDuration = Math.max(0.05, this.shakeTimer);
    }
  }

  private pushFloat(fl: FloatingText): void {
    // Non-overlapping stack: offset simultaneous texts on the same tile cleanly upward/downward!
    let overlapCount = 0;
    for (const existing of this.floats) {
      if (existing.age < 0.55 && Math.abs(existing.x - fl.x) < 0.75 && Math.abs(existing.y - fl.y) < 0.65) {
        overlapCount++;
      }
    }
    this.floats.push({ ...fl, stackOffset: overlapCount * 16 });
  }

  private pushBossBanner(text: string, color = '#ff859d', duration = 1.65): void {
    // Keep at most 2 banners stacked cleanly in top-center so they never cover the hero!
    if (this.bossBanners.length >= 2) this.bossBanners.shift();
    this.bossBanners.push({ text, color, age: 0, duration });
  }

  private getEnemyMaterial(kind?: EnemyKind, burned = false): ParticleKind {
    if (burned) return 'ash';
    switch (kind) {
      case 'skeleton':
      case 'drowned_bellman':
      case 'crypt_archer': return 'bone';
      case 'slime':
      case 'cistern_stalker':
      case 'cistern_mother':
      case 'spore_sac': return 'water';
      case 'rune_golem':
      case 'cistern_crab':
      case 'statue': return 'stone';
      case 'warden':
      case 'forge_master':
      case 'chain_warden': return 'metal';
      case 'mirror_wraith':
      case 'moon_moth':
      case 'memory_echo':
      case 'memory_self':
      case 'eclipsed_priestess': return 'spark';
      case 'ember_beetle':
      case 'cinder_hound':
      case 'wraith':
      case 'grave_priest': return 'ash';
      case 'dummy': return 'stone';
      default: return 'blood';
    }
  }

  private getDeathDuration(kind: EnemyKind): number {
    switch (kind) {
      case 'memory_self': return 1.2;
      case 'cistern_mother':
      case 'forge_master':
      case 'eclipsed_priestess':
      case 'chain_warden': return 1.05;
      case 'rune_golem':
      case 'moon_moth': return 0.82;
      case 'cistern_crab':
      case 'cinder_hound':
      case 'memory_echo': return 0.74;
      case 'warden': return 0.86;
      case 'statue': return 0.82;
      case 'grave_priest': return 0.78;
      case 'skeleton': return 0.76;
      case 'duelist':
      case 'duelist_archer': return 0.75;
      case 'crypt_archer': return 0.72;
      case 'wraith': return 0.70;
      case 'deer': return 0.66;
      case 'slime': return 0.62;
      case 'spore_sac': return 0.56;
      case 'rat':
      default: return 0.58;
    }
  }

  private syncEnemyDisplayedState(actorId: number | undefined, state: GameState): void {
    if (actorId === undefined) return;
    const evis = this.enemyVis.get(actorId);
    const live = state.enemies.find((en) => en.id === actorId);
    if (evis && live) {
      const wasFrozen = evis.shownFrozen > 0;
      evis.shownHp = live.hp;
      evis.shownBurn = live.burnTurns ?? 0;
      evis.shownChill = live.chillTurns ?? 0;
      evis.shownFrozen = live.frozenTurns ?? 0;
      if (!wasFrozen && evis.shownFrozen > 0) evis.freezeRise = 0.02;
      else if (evis.shownFrozen === 0) evis.freezeRise = 0;
      evis.shownStun = live.stunTurns ?? 0;
      evis.holdStatusTimer = 0;
    }
  }

  private syncAllEnemyDisplayedStatuses(state: GameState): void {
    for (const live of state.enemies) {
      const evis = this.enemyVis.get(live.id);
      if (evis) {
        const wasFrozen = evis.shownFrozen > 0;
        evis.shownHp = live.hp;
        evis.shownBurn = live.burnTurns ?? 0;
        evis.shownChill = live.chillTurns ?? 0;
        evis.shownFrozen = live.frozenTurns ?? 0;
        if (!wasFrozen && evis.shownFrozen > 0) evis.freezeRise = 0.02;
        else if (evis.shownFrozen === 0) evis.freezeRise = 0;
        evis.shownStun = live.stunTurns ?? 0;
        evis.holdStatusTimer = 0;
      }
    }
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
    const shatterBaseDelay = hasThrow ? 0.16 : 0;

    // Pre-pass: compute exact impact delays for every actor so visuals (HP bar, ice block, burn, enemy step, death & loot) WAIT for impact!
    const impactDelayByActor = new Map<number, number>();
    let maxHeroImpactDelay = 0;
    const registerImpact = (actorId: number | undefined, delay: number) => {
      if (delay > maxHeroImpactDelay) maxHeroImpactDelay = delay;
      if (actorId !== undefined) {
        impactDelayByActor.set(actorId, Math.max(impactDelayByActor.get(actorId) ?? 0, delay));
      }
    };
    const computeHeroAttackImpact = (ev: GameEvent): number => {
      const dmgKind = ev.dmgType ?? 'slash';
      const isSpearStrike = !ev.ranged && (
        ev.weaponVisual === 'spear' || ev.weaponVisual === 'halberd' ||
        ev.weaponVisual === 'trident' || ev.weaponVisual === 'dragon_lance'
      );
      const isDaggerStrike = !ev.ranged && (
        ev.weaponVisual === 'dagger' || ev.weaponVisual === 'dagger_stiletto' ||
        ev.weaponVisual === 'dagger_assassin' || ev.weaponVisual === 'dagger_kris'
      );
      const isFistStrike = !ev.ranged && (
        ev.weaponVisual === 'fist_knuckle' || ev.weaponVisual === 'fist_claw' ||
        ev.weaponVisual === 'fist_cestus' || ev.weaponVisual === 'fist_titan'
      );
      const isTwoHanded = ev.weaponGrip === '2h';
      const is2HSword = ev.weaponVisual === 'runeblade' || ev.weaponVisual === 'sword_curved' || ev.weaponVisual === 'greatsword' || ev.weaponVisual === 'sword_special';
      if (ev.ranged) return 0.24;
      if (isSpearStrike) return isTwoHanded ? 0.20 : 0.15;
      if (isFistStrike && isTwoHanded) return 0.22;
      if (isTwoHanded) return is2HSword ? 0.16 : 0.285;
      if (isDaggerStrike) return 0.12;
      if (isFistStrike) return 0.13;
      return dmgKind === 'crush' ? 0.175 : 0.16;
    };

    for (const ev of events) {
      if (ev.type === 'hero_spell') {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const tx = ev.targetX ?? ev.x;
        const ty = ev.targetY ?? ev.y;
        const travelDur = Math.max(0.10, Math.min(0.18, Math.hypot(tx - fx, ty - fy) * 0.032));
        registerImpact(ev.actorId, 0.13 + travelDur);
      } else if (ev.type === 'hero_attack') {
        registerImpact(ev.actorId, computeHeroAttackImpact(ev));
      } else if (ev.type === 'spark') {
        registerImpact(ev.actorId, 0.07);
      } else if (ev.type === 'throw') {
        registerImpact(ev.actorId, 0.16);
      } else if (ev.type === 'damage' && (ev.target === 'enemy' || (ev.target !== 'hero' && ev.actorId !== undefined))) {
        registerImpact(ev.actorId, hasThrow ? shatterBaseDelay : 0.12);
      }
    }

    const enemyPhaseDelay = hasHeroCombat ? Math.max(0.24, maxHeroImpactDelay + 0.08) : 0;

    // Hold enemy visual positions & pre-hit statuses until hero projectile/attack actually lands!
    if (maxHeroImpactDelay > 0) {
      for (const [id, evis] of this.enemyVis.entries()) {
        evis.holdPosTimer = Math.max(evis.holdPosTimer, maxHeroImpactDelay + 0.05);
        const actorDelay = impactDelayByActor.get(id);
        if (actorDelay !== undefined) {
          evis.holdStatusTimer = Math.max(evis.holdStatusTimer, actorDelay);
        } else {
          // Area spells/potions may also freeze/burn nearby enemies — hold until burst resolves
          evis.holdStatusTimer = Math.max(evis.holdStatusTimer, maxHeroImpactDelay);
        }
      }
    }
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
            this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#ff9c42', age: 0, duration: 0.95 });
          }
          this.syncAllEnemyDisplayedStatuses(state);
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
            this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#8ef5ff', age: 0, duration: 1.0 });
          }
          this.syncAllEnemyDisplayedStatuses(state);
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
            this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.15, text: ev.text, color: '#9cf7ff', age: 0, duration: 1.05 });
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
          this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#8ef5ff', age: 0, duration: 0.85 });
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
            this.pushFloat({ x: ev.x + 0.5, y: ev.y + 0.05, text: ev.text, color: '#ff8da3', age: 0, duration: 0.95 });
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
            this.pushFloat({ x: ev.x + 0.5, y: ev.y + 0.05, text: ev.text, color: '#7ef4ff', age: 0, duration: 0.95 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'curse_bind') {
        sfx.curseEquip();
        this.shakeTimer = Math.max(this.shakeTimer, 0.14);
        // Rising glossy pitch-black curse bubbles from the hero (smooth swell -> float -> pop!)
        for (let bi = 0; bi < 14; bi++) {
          this.curseBubbles.push({
            x: ev.x + 0.18 + Math.random() * 0.64,
            y: ev.y + 0.25 + Math.random() * 0.55,
            vx: (Math.random() - 0.5) * 0.36,
            vy: -(0.65 + Math.random() * 0.65),
            r: 3.4 + Math.random() * 3.8,
            age: 0,
            duration: 0.95 + Math.random() * 0.45,
            delay: bi * 0.045,
          });
        }
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.52, color: '175, 28, 56' });
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.05, text: ev.text, color: '#ff5c78', age: 0, duration: 1.15 });
        }
      } else if (ev.type === 'curse_cleanse') {
        sfx.curseCleanse();
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.55, color: '185, 245, 255' });
        this.spawnBurst(ev.x + 0.5, ev.y + 0.45, '#d9faff', 18);
        this.spawnBurst(ev.x + 0.5, ev.y + 0.45, '#f2be54', 10);
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.05, text: ev.text, color: '#a8f8ff', age: 0, duration: 1.1 });
        }
      } else if (ev.type === 'vine_root') {
        sfx.vineRoot();
        this.shakeTimer = Math.max(this.shakeTimer, 0.24);
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.72, age: 0, duration: 0.44, color: '72, 196, 108' });
        this.spawnBurst(ev.x + 0.5, ev.y + 0.72, '#47b863', 14);
        this.spawnBurst(ev.x + 0.5, ev.y + 0.72, '#1f5e30', 10);
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.05, text: ev.text, color: '#78e890', age: 0, duration: 1.05 });
        }
      } else if (ev.type === 'hero_step') {
        this.heroWalkTimer = 0.16;
        this.heroStepToggle = this.heroStepToggle === 1 ? 2 : 1;
        if (ev.speedStep) {
          sfx.speedDash();
          this.spawnBurst((ev.fromX ?? ev.x) + 0.5, (ev.fromY ?? ev.y) + 0.65, '#6be4ff', 8);
        } else {
          // 38. Biome/Floor-aware footstep acoustics (stone / water / grass / iron / marble)!
          let surf: 'stone' | 'water' | 'grass' | 'iron' | 'marble' = ev.surface ?? 'stone';
          if (surf === 'stone') {
            const tileAt = state.floor.tiles[ev.y * state.floor.width + ev.x] as Tile;
            const bId = getBiome(state.floor.depth).id;
            if (bId === 'ember' || tileAt === Tile.ForgeFloor || tileAt === Tile.ArmoryFloor) surf = 'iron';
            else if (bId === 'moon' || bId === 'palace') surf = 'marble';
          }
          sfx.step(surf, !!ev.loudStep);
        }
        if (ev.loudStep) {
          // Expanding acoustic sound-wave rings around hero's footsteps!
          this.soundWaves.push(
            { x: ev.x + 0.5, y: ev.y + 0.76, age: 0, duration: 0.55, delay: 0 },
            { x: ev.x + 0.5, y: ev.y + 0.76, age: 0, duration: 0.55, delay: 0.12 }
          );
        }
        if (ev.surface === 'water') {
          this.spawnBurst(ev.x + 0.5, ev.y + 0.72, '#7ef4ff', 5);
          this.waterRipples.push({ x: ev.x + 0.5, y: ev.y + 0.62, age: 0, duration: 0.78 });
        } else if (ev.surface === 'grass') {
          const bDir = (ev.x - (ev.fromX ?? ev.x)) || (state.hero.facing ?? 1);
          this.grassBends.set(`${ev.x},${ev.y}`, { dir: bDir >= 0 ? 1 : -1, age: 0, duration: 0.52 });
        }
      } else if (ev.type === 'door') {
        sfx.doorOpen();
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#c99b63', 6);
      } else if (ev.type === 'door_locked') {
        sfx.doorLocked();
        this.heroInteractTimer = 0.20;
        const dx = ev.targetX ?? ev.x;
        const dy = ev.targetY ?? ev.y;
        this.spawnBurst(dx + 0.5, dy + 0.5, '#9ea8bd', 5);
        this.pushFloat({
          x: ev.x + 0.5,
          y: ev.y - 0.14,
          text: ev.text ?? 'Tıkanmış olmalı...',
          color: '#f2c46d',
          age: 0,
          duration: 1.05,
        });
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
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.1, text: ev.text, color: '#ffe082', age: 0, duration: 0.9 });
        }
      } else if (ev.type === 'pickup') {
        this.heroInteractTimer = 0.18;
        sfx.pickup(!!ev.isGold);
        if (ev.itemVisual) {
          this.itemPops.push({ x: ev.x + 0.5, y: ev.y + 0.25, visual: ev.itemVisual, quality: ev.itemQuality, potionEffect: ev.potionEffect, age: 0, duration: 0.62 });
        }
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: ev.isGold ? '#f2be54' : '#6ee7a8', age: 0, duration: 0.8 });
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
          electric: { hex: '#5ee6ff', rgb: '94, 230, 255' },
          light: { hex: '#ffe885', rgb: '255, 232, 133' },
          dark:  { hex: '#b678ff', rgb: '182, 120, 255' },
        };
        const pal = elemColors[elem];
        // 3-phase Hero Spellcasting Stance (element-specific 2.5D gather -> release -> recover!)
        this.heroCastAnim = { age: 0, duration: 0.48, element: elem };
        sfx.castSpell(elem);
        this.spellStarts.push({ x: fx + 0.5, y: fy + 0.5, dx: tx - fx, dy: ty - fy, element: elem, age: 0, duration: 0.28 });

        const travelDur = Math.max(0.10, Math.min(0.18, Math.hypot(tx - fx, ty - fy) * 0.032));
        this.schedule(0.16, () => {
          if (elem === 'air') {
            this.airGusts.push({ x1: fx + 0.5, y1: fy + 0.5, x2: tx + 0.5, y2: ty + 0.5, age: 0, duration: Math.max(0.28, travelDur + 0.16) });
          } else if (tx !== fx || ty !== fy) {
            this.projectiles.push({
              x1: fx + 0.5, y1: fy + 0.45,
              x2: tx + 0.5, y2: ty + 0.45,
              color: pal.hex, age: 0, duration: travelDur,
              kind: 'spell', element: elem,
            });
          }
        });

        const impactDelay = 0.13 + travelDur;

        this.schedule(impactDelay, () => {
          // Distinct geometric visuals for every element (ZERO plain expanding ring!)
          if (elem === 'earth') {
            this.earthTraps.push({ x: tx, y: ty, age: 0, duration: 0.78 });
          } else if (elem === 'light') {
            this.lightSeals.push({ x: tx, y: ty, age: 0, duration: 0.80 });
          } else if (elem === 'dark' && (ev.value ?? 0) > 0) {
            this.soulTethers.push({ x1: tx + 0.5, y1: ty + 0.45, x2: fx + 0.5, y2: fy + 0.45, age: 0, duration: 0.54 });
          } else if (elem === 'fire') {
            this.smokePuffs.push(
              { x: tx + 0.45, y: ty + 0.55, vx: -0.35, vy: -0.65, age: 0, duration: 0.42, r: 9, dark: false },
              { x: tx + 0.58, y: ty + 0.48, vx: 0.35, vy: -0.75, age: 0, duration: 0.46, r: 8, dark: true }
            );
          }
          const spellAff = ev.affinity ?? 1;
          const spellMatKind = this.getEnemyMaterial(ev.enemyKind, elem === 'fire');
          this.spawnMaterialBurst(
            tx + 0.5, ty + 0.5,
            spellAff > 1 ? spellMatKind : (elem === 'earth' ? 'stone' : elem === 'water' ? 'water' : elem === 'fire' ? 'ash' : 'spark'),
            spellAff > 1 ? 14 : (spellAff < 1 ? 4 : (elem === 'earth' ? 11 : 8)),
            spellAff > 1 ? undefined : pal.hex,
            tx - fx, ty - fy,
            spellAff > 1 ? 1.5 : (spellAff < 1 ? 0.78 : 1.0)
          );
          if (spellAff < 1 && (ev.value ?? 0) > 0) {
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: Math.atan2(ty - fy, tx - fx),
              color: '#a8bcd6', age: 0, duration: 0.22, radius: 0.42, kind: 'graze',
            });
          }
          this.syncEnemyDisplayedState(ev.actorId, state);
          if ((ev.value ?? 0) > 0) {
            sfx.hitImpact(elem === 'earth' || elem === 'light');
            if (spellAff !== 1) sfx.affinityAccent(spellAff > 1);
            this.hitstopTimer = Math.max(this.hitstopTimer, elem === 'earth' ? 0.055 : 0.03);
            this.triggerShake(tx - fx, ty - fy, elem === 'earth' ? 3.8 : 2.0, elem === 'earth' ? 0.12 : 0.08);
            this.pushFloat({
              x: tx + 0.5, y: ty + 0.08,
              text: ev.text ?? `-${ev.value}`,
              color: affinityColor(ev, pal.hex), age: 0, duration: 0.9,
            });
            if (ev.actorId !== undefined) {
              const evis = this.enemyVis.get(ev.actorId);
              if (evis) {
                evis.flash = 0.06;
                if (ev.enemyKind === 'dummy') {
                  evis.wobble = 0.45;
                } else {
                  evis.recoilX = Math.sign(tx - fx) * 0.22;
                  evis.recoilY = Math.sign(ty - fy) * 0.18;
                }
              }
            }
          } else if (ev.text) {
            this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text, color: '#cbd5e8', age: 0, duration: 0.8 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'knockback') {
        const kbDelay = Math.max(0.14, (impactDelayByActor.get(ev.actorId ?? -1) ?? 0.15) + 0.03);
        this.schedule(kbDelay, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.holdPosTimer = 0;
              if ((ev.value ?? 0) > 0) {
                // Wall slam squash + stone dust!
                evis.squashX = 1.34;
                evis.squashY = 0.70;
                evis.flash = 0.06;
              }
            }
          }
          if ((ev.value ?? 0) > 0) {
            sfx.knockbackThud();
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
            this.triggerShake(ev.x - (ev.fromX ?? state.hero.x), ev.y - (ev.fromY ?? state.hero.y), 4.2, 0.14);
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'stone', 12, '#c8bba4');
            // Wall-slam dust puffs rising off the impacted stone wall!
            for (let di = 0; di < 3; di++) {
              this.smokePuffs.push({
                x: ev.x + 0.35 + di * 0.15,
                y: ev.y + 0.45 + (di % 2) * 0.14,
                vx: (di - 1) * 0.45,
                vy: -0.55 - di * 0.18,
                age: 0, duration: 0.48, r: 9 + di * 2, dark: false,
              });
            }
          }
          if (ev.text) {
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y - 0.12,
              text: ev.text,
              color: (ev.value ?? 0) > 0 ? '#ffd085' : '#9bf5d8',
              age: 0, duration: 0.9,
            });
          }
        });
      } else if (ev.type === 'stun') {
        const stDelay = Math.max(0.18, (impactDelayByActor.get(ev.actorId ?? -1) ?? 0.16) + 0.05);
        this.schedule(stDelay, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis && (ev.value ?? 0) > 0) {
              evis.squashX = 1.32;
              evis.squashY = 0.72;
              evis.flash = 0.06;
              this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'stone', 8, '#c8bba4');
            }
          }
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.18, text: ev.text ?? 'SERSEM!', color: '#f2be54', age: 0, duration: 0.9 });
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
          // Dedicated 3-Phase Bow / Crossbow Shooting Animation:
          // 0..0.155s draw string back (bowP 0..0.52) -> 0.155s exact release & shared arrow graphic flight -> impact!
          const bowGear = this.getHeroVisualGear(state);
          const isBolt = ev.weaponVisual === 'crossbow';
          const q = bowGear.weaponQuality ?? -1;
          this.heroBowTimer = 0.30;
          this.schedule(0.155, () => {
            sfx.bowShoot();
            const dLen = Math.max(0.001, Math.hypot(tx - fx, ty - fy));
            const startOff = 0.32;
            this.projectiles.push({
              x1: fx + 0.5 + ((tx - fx) / dLen) * startOff,
              y1: fy + 0.48 + ((ty - fy) / dLen) * startOff * 0.6,
              x2: tx + 0.5,
              y2: ty + 0.48,
              color: '#9bf5ff',
              age: 0,
              duration: Math.max(0.09, Math.min(0.16, dLen * 0.026)),
              kind: 'arrow',
              quality: q,
              isBolt,
            });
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
          // Weighty Two-Handed (>= 8 weight) Overhead Smash (Axe/Maul: 0.44s, lands at 285ms) or Wide Cleave (Sword: 0.34s, lands at 160ms)!
          const is2HSword = ev.weaponVisual === 'runeblade' || ev.weaponVisual === 'sword_curved' || ev.weaponVisual === 'greatsword' || ev.weaponVisual === 'sword_special';
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.42, dy: Math.sign(dy) * 0.42, age: 0, duration: is2HSword ? 0.34 : 0.44 };
          this.schedule(is2HSword ? 0.10 : 0.18, () => sfx.heavySwing());
          const reachRad = ev.crit ? 0.72 : 0.62;
          this.schedule(is2HSword ? 0.14 : 0.265, () => {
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
          // Crisp One-Handed (< 8 weight): coiled 1H Fist power punch, momentum Mace bash (175ms), or diagonal Sword/Axe/Staff slash (160ms)!
          const is1HBlunt = dmgKind === 'crush' && !isFistStrike;
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.34, dy: Math.sign(dy) * 0.34, age: 0, duration: isFistStrike ? 0.34 : is1HBlunt ? 0.28 : 0.26 };
          if (isFistStrike || is1HBlunt) this.schedule(0.08, () => sfx.swordSwing());
          else this.schedule(0.06, () => sfx.swordSwing());
          const reachRad = ev.crit ? 0.60 : 0.48;
          // Slash arc appears RIGHT as the blade/mace/staff contacts the target!
          const slashDelay = isFistStrike ? 0.11 : is1HBlunt ? 0.155 : 0.14;
          this.schedule(slashDelay, () => {
            this.slashes.push({
              x: tx + 0.5, y: ty + 0.5, angle: ang,
              color: ev.crit ? '#7ef4ff' : (dmgKind === 'crush' ? '#ffb86b' : '#ffe8a3'),
              age: 0, duration: 0.20, radius: reachRad,
              kind: dmgKind,
            });
          });
        }

        const impactDelay = computeHeroAttackImpact(ev);
        const wWeight = defaultVisualWeaponWeight(ev.weaponVisual);

        this.schedule(impactDelay, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          if (ev.physImmune || ev.zeroReason) {
            if (ev.zeroReason === 'blocked') {
              sfx.equipGear(); // Metallic armor block!
              this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? 'ENGELLENDİ!', color: '#9be8ff', age: 0, duration: 0.85 });
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'metal', 7, '#cce6ff', dx, dy);
            } else if (ev.zeroReason === 'miss') {
              sfx.evadeWhoosh();
              this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? 'ISKALADI!', color: '#cbd5e8', age: 0, duration: 0.82 });
            } else if (ev.zeroReason === 'stopped') {
              sfx.searchPing();
              this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? 'DURDURULDU!', color: '#c796ff', age: 0, duration: 0.85 });
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'spark', 7, '#b678ff', dx, dy);
            } else if (ev.text) {
              sfx.evadeWhoosh();
              this.pushFloat({
                x: tx + 0.5, y: ty + 0.05,
                text: ev.text,
                color: ev.text === 'ENGEL' ? '#cbd5e8' : '#c796ff',
                age: 0, duration: 0.85,
              });
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, ev.text === 'ENGEL' ? 'stone' : 'spark', 6, ev.text === 'ENGEL' ? '#cbd5e8' : '#b678ff', dx, dy);
            } else {
              // Empty tile ranged shot: subtle stone puff, zero text!
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'stone', 4, '#cbd5e8', dx, dy);
            }
            if (onBeatComplete) onBeatComplete();
            return;
          }
          const hitMat = this.getEnemyMaterial(ev.enemyKind, false);
          sfx.hitImpact(!!ev.crit || isTwoHanded, dmgKind, hitMat);
          if ((ev.affinity ?? 1) !== 1) sfx.affinityAccent((ev.affinity ?? 1) > 1);
          this.pushFloat({
            x: tx + 0.5, y: ty + 0.1,
            text: ev.text ?? `-${ev.value ?? 1}`,
            color: affinityColor(ev, ev.surprise ? '#ffe47a' : (ev.crit ? '#7ef4ff' : '#ffe082')),
            age: 0, duration: ev.surprise ? 1.0 : 0.85,
          });
          // Hitstop: 30ms light, 65ms heavy 2H, 75ms crit/surprise!
          const hs = ev.crit || ev.surprise ? 0.075 : isTwoHanded ? 0.065 : 0.030;
          this.hitstopTimer = Math.max(this.hitstopTimer, hs);
          // Directional weight-scaled camera shake (almost zero on light weapons!)
          const shakeStrength = ev.crit || ev.surprise
            ? (isTwoHanded ? 5.2 : 3.4)
            : (isTwoHanded || wWeight >= 8 ? 3.8 : wWeight >= 5 ? 1.8 : 0.7);
          const shakeDur = ev.crit || ev.surprise ? 0.12 : isTwoHanded ? 0.10 : 0.055;
          this.triggerShake(dx, dy, shakeStrength, shakeDur);

          // Material-specific physical impact debris (bone / water / stone / metal / blood)!
          // Weakness (affinity > 1): larger, more abundant material chunks shatter off!
          // Resistance (affinity < 1): weapon visibly bounces back + glancing graze mark!
          const aff = ev.affinity ?? 1;
          const matKind = this.getEnemyMaterial(ev.enemyKind, false);
          const customCol = ev.enemyKind === 'dummy' ? '#d6b28a' : undefined;
          if (aff > 1) {
            const weakCount = (ev.crit || ev.surprise ? 12 : isTwoHanded ? 11 : 9);
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, matKind, weakCount, customCol, dx, dy, 1.55);
          } else if (aff < 1) {
            // Glancing deflection: hero weapon recoils back + dull silver scrape streak!
            if (!ev.ranged) {
              this.heroRecoilX = -Math.sign(dx) * 0.14;
              this.heroRecoilY = -Math.sign(dy) * 0.10;
            }
            this.slashes.push({
              x: tx + 0.5 - Math.cos(ang) * 0.15, y: ty + 0.5 - Math.sin(ang) * 0.15,
              angle: ang, color: '#a8bcd6', age: 0, duration: 0.22, radius: 0.42, kind: 'graze',
            });
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'metal', 3, '#b8cbe3', -dx, -dy, 0.78);
          } else {
            const matCount = ev.crit || ev.surprise ? 9 : isTwoHanded ? 7 : 5;
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, matKind, matCount, customCol, dx, dy, 1.0);
          }
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.flash = 0.06;
              if (ev.enemyKind === 'dummy') {
                evis.wobble = 0.45;
              } else {
                const recMul = aff > 1 ? 1.32 : aff < 1 ? 0.35 : 1.0;
                evis.recoilX = Math.sign(dx) * (isTwoHanded ? 0.28 : 0.20) * recMul;
                evis.recoilY = Math.sign(dy) * (isTwoHanded ? 0.22 : 0.16) * recMul;
              }
            }
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'evade') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.evadeWhoosh();
          this.heroRecoilX = (state.hero.facing ?? 1) * -0.22;
          this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text ?? 'ISKALANDI!', color: '#6ee7a8', age: 0, duration: 0.85 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'resist') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.searchPing();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.35, color: '107, 228, 255' });
          this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text ?? 'DURDURULDU!', color: '#7ef4ff', age: 0, duration: 0.85 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'enemy_spell') {
        // 4.3 Visible 0.20s enemy spell windup + shared elemental projectile (Dark for Wraith, Fire for Warden)!
        const fx = ev.fromX ?? ev.x;
        const fy = ev.fromY ?? ev.y;
        const elem: MagicElement = ev.element ?? 'dark';
        const elemColors: Record<MagicElement, { hex: string; rgb: string }> = {
          dark:  { hex: '#b678ff', rgb: '182, 120, 255' },
          light: { hex: '#ffe787', rgb: '255, 231, 135' },
          fire:  { hex: '#ff784f', rgb: '255, 120, 79' },
          water: { hex: '#4dc8ff', rgb: '77, 200, 255' },
          earth: { hex: '#c99c5b', rgb: '201, 156, 91' },
          air:   { hex: '#9bf5d8', rgb: '155, 245, 216' },
          electric: { hex: '#5ee6ff', rgb: '94, 230, 255' },
        };
        const pal = elemColors[elem] ?? elemColors.dark;
        const windupDur = 0.20;
        const projDur = 0.15;
        this.schedule(enemyPhaseDelay, () => {
          sfx.enemyCastWindup(elem === 'fire' ? 'fire' : 'dark');
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.castDuration = windupDur;
              evis.castTimer = windupDur;
            }
          }
          this.rings.push({ x: fx + 0.5, y: fy + 0.5, age: 0, duration: windupDur, color: pal.rgb });
          this.schedule(windupDur, () => {
            sfx.castSpell(elem);
            this.projectiles.push({
              x1: fx + 0.5, y1: fy + 0.45, x2: ev.x + 0.5, y2: ev.y + 0.45,
              color: pal.hex, age: 0, duration: projDur, kind: 'spell', element: elem,
            });
            this.schedule(projDur, () => {
              const dmgVal = ev.value ?? 0;
              sfx.heroHurt();
              this.heroFlashTimer = 0.06;
              const lowHp = state.hero.hp <= state.hero.maxHp * 0.30;
              const heavyHit = dmgVal > state.hero.maxHp * 0.25;
              if (lowHp || heavyHit) {
                this.damageVignette = Math.max(this.damageVignette, heavyHit ? 0.55 : 0.42);
              }
              this.triggerShake(ev.x - fx, ev.y - fy, heavyHit ? 3.5 : 1.8, heavyHit ? 0.12 : 0.07);
              this.pushFloat({ x: ev.x + 0.5, y: ev.y + 0.1, text: ev.text ?? `-${ev.value ?? 1}`, color: pal.hex, age: 0, duration: 0.85 });
              this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, elem === 'fire' ? 'ash' : 'spark', 8, pal.hex, ev.x - fx, ev.y - fy);
              if (onBeatComplete) onBeatComplete();
            });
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
        const ek = ev.enemyKind;

        // 4.1 Per-monster bespoke attack durations & impact timings (windup -> strike -> recover)!
        const atkSpec: Record<string, { dur: number; imp: number }> = {
          rat:            { dur: 0.28, imp: 0.13 },
          slime:          { dur: 0.34, imp: 0.18 },
          skeleton:       { dur: 0.30, imp: 0.14 },
          wraith:         { dur: 0.34, imp: 0.16 },
          warden:         { dur: 0.40, imp: 0.21 },
          statue:         { dur: 0.44, imp: 0.24 },
          duelist:        { dur: 0.36, imp: 0.15 },
          duelist_archer: { dur: 0.38, imp: 0.24 },
          crypt_archer:   { dur: 0.42, imp: 0.34 },
          spore_sac:      { dur: 0.34, imp: 0.17 },
          grave_priest:   { dur: 0.34, imp: 0.16 },
          chain_warden:   { dur: 0.44, imp: 0.22 },
          crypt_bat:      { dur: 0.32, imp: 0.17 },
          cistern_crab:   { dur: 0.42, imp: 0.23 },
          cinder_hound:   { dur: 0.36, imp: 0.18 },
          moon_moth:      { dur: 0.36, imp: 0.19 },
          memory_echo:    { dur: 0.38, imp: 0.20 },
          cistern_stalker:    { dur: 0.34, imp: 0.18 },
          drowned_bellman:    { dur: 0.44, imp: 0.24 },
          cistern_mother:     { dur: 0.48, imp: 0.26 },
          ember_beetle:       { dur: 0.30, imp: 0.16 },
          rune_golem:         { dur: 0.52, imp: 0.28 },
          forge_master:       { dur: 0.52, imp: 0.28 },
          moon_monk:          { dur: 0.36, imp: 0.19 },
          mirror_wraith:      { dur: 0.32, imp: 0.17 },
          eclipsed_priestess: { dur: 0.40, imp: 0.21 },
          memory_self:        { dur: 0.34, imp: 0.18 },
        };
        const spec = atkSpec[ek ?? 'rat'] ?? { dur: 0.30, imp: 0.14 };

        this.schedule(enemyPhaseDelay, () => {
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) evis.lunge = { dx: dx * 0.42, dy: dy * 0.42, age: 0, duration: spec.dur };
          }
          if (ev.ranged) {
            // Archers visibly draw bowstring back (0..0.22s), then release arrow!
            const releaseAt = ek === 'duelist_archer' || ek === 'crypt_archer' ? 0.22 : 0.08;
            this.schedule(releaseAt, () => {
              sfx.bowShoot();
              this.projectiles.push({
                x1: fx + 0.5, y1: fy + 0.45, x2: tx + 0.5, y2: ty + 0.45,
                color: '#ffd666', age: 0, duration: 0.12, kind: 'arrow',
                quality: -2, isBolt: false, tintColor: '#a63242',
              });
            });
          } else {
            this.schedule(Math.max(0.02, spec.imp - 0.04), () => {
              sfx.monsterAttack(ek ?? 'rat');
            });
            // Delay enemy slash/claw arc until attack reaches hero; anchor on the ATTACKER's side of the hero!
            const isClawKind = ek === 'wraith' || ek === 'moon_moth' || ek === 'rat' || ek === 'crypt_bat' || ek === 'cinder_hound' || ek === 'mirror_wraith';
            const dLen = Math.max(0.001, Math.hypot(dx, dy));
            const hitX = tx + 0.5 - (dx / dLen) * 0.24;
            const hitY = ty + 0.5 - (dy / dLen) * 0.24;
            this.schedule(Math.max(0.02, spec.imp - 0.02), () => {
              this.slashes.push({
                x: hitX, y: hitY, angle: ang,
                color: ev.crit ? '#ff2e5e' : (ek === 'wraith' ? '#c8a6ff' : ek === 'moon_moth' ? '#d4e8ff' : '#ff859d'),
                age: 0, duration: 0.20, radius: ev.crit ? 0.56 : 0.44,
                kind: isClawKind ? 'claw' : (ev.dmgType ?? 'slash'),
              });
            });
          }
          const finalImp = ev.ranged ? (ek === 'duelist_archer' || ek === 'crypt_archer' ? 0.34 : 0.20) : spec.imp;
          this.schedule(finalImp, () => {
            if ((ev.value ?? 0) > 0) {
              const dmgVal = ev.value ?? 0;
              sfx.heroHurt();
              this.heroFlashTimer = 0.06;
              this.heroRecoilX = Math.sign(dx) * 0.2;
              this.heroRecoilY = Math.sign(dy) * 0.16;
              const lowHp = state.hero.hp <= state.hero.maxHp * 0.30;
              const heavyHit = dmgVal > state.hero.maxHp * 0.25;
              if (lowHp || heavyHit) {
                this.damageVignette = Math.max(this.damageVignette, heavyHit ? 0.52 : 0.38);
              }
              this.hitstopTimer = Math.max(this.hitstopTimer, ev.crit || heavyHit ? 0.055 : 0.025);
              this.triggerShake(dx, dy, ev.crit || heavyHit ? 4.0 : 2.0, ev.crit ? 0.12 : 0.08);
            } else if (ev.zeroReason === 'miss') {
              sfx.evadeWhoosh();
            } else {
              sfx.equipGear(); // Metallic armor block!
            }
            this.pushFloat({
              x: tx + 0.5, y: ty + 0.1,
              text: ev.text ?? `-${ev.value ?? 1}`,
              color: (ev.value ?? 0) > 0 ? '#ff5470' : ev.zeroReason === 'miss' ? '#cbd5e8' : '#9be8ff',
              age: 0, duration: 0.85,
            });
            if (ev.zeroReason === 'blocked') {
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'metal', 5, '#c4d8f2', dx, dy);
            } else if ((ev.value ?? 0) > 0) {
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'blood', 5, undefined, dx, dy);
            }
            if (onBeatComplete) onBeatComplete();
          });
        });
      } else if (ev.type === 'damage') {
        const isEnemyTarget = ev.target === 'enemy' || (ev.target !== 'hero' && ev.actorId !== undefined);
        const delay = isEnemyTarget
          ? (hasThrow ? shatterBaseDelay : 0.12)
          : (ev.phase === 'enemy' ? enemyPhaseDelay + 0.12 : 0.12);
        this.schedule(delay, () => {
          if (isEnemyTarget) {
            this.syncEnemyDisplayedState(ev.actorId, state);
            const val = ev.value ?? 0;
            if (val > 0) {
              sfx.hitImpact(false);
              if (ev.actorId !== undefined) {
                const evis = this.enemyVis.get(ev.actorId);
                if (evis) {
                  evis.flash = 0.06;
                  if (ev.enemyKind === 'dummy') {
                    evis.wobble = 0.42;
                  } else {
                    const pushDir = ev.x >= state.hero.x ? 1 : -1;
                    evis.recoilX = pushDir * 0.16;
                    evis.recoilY = -0.08;
                  }
                }
              }
              this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, this.getEnemyMaterial(ev.enemyKind, false), 5);
            } else if (ev.zeroReason === 'blocked') {
              sfx.equipGear();
              this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'metal', 4, '#c4d8f2');
            }
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y + 0.1,
              text: ev.text ?? (val > 0 ? `-${val}` : 'ENGELLENDİ!'),
              color: val > 0 ? affinityColor(ev, '#ff9466') : '#cbd5e8', age: 0, duration: 0.85,
            });
          } else {
            const dmgVal = ev.value ?? 0;
            sfx.heroHurt();
            this.heroFlashTimer = 0.06;
            const lowHp = state.hero.hp <= state.hero.maxHp * 0.30;
            const heavyHit = dmgVal > state.hero.maxHp * 0.25;
            if (lowHp || heavyHit) {
              this.damageVignette = Math.max(this.damageVignette, heavyHit ? 0.50 : 0.38);
            }
            this.triggerShake(0, 1, heavyHit ? 3.2 : 1.6, 0.09);
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y + 0.1,
              text: ev.text ?? `-${ev.value ?? 1}`,
              color: '#ff5470', age: 0, duration: 0.85,
            });
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'blood', 4);
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'heal') {
        if (ev.subtle) {
          // Quiet wait-turn recovery: gentle breathing lift + small muted "+1", no SFX/ring/particles
          this.heroBreathTimer = 0.42;
          this.pushFloat({
            x: ev.x + 0.5, y: ev.y + 0.14,
            text: ev.text ?? `+${ev.value ?? 1}`,
            color: '#7cc7a0', age: 0, duration: 0.65,
            subtle: true,
          });
        } else {
          // Combat lifesteal / Soul Drain heals wait until the attack/spell (and dark soul tether!) arrives (2.1 + 4.4)!
          const isDarkDrain = events.some((e) => e.type === 'hero_spell' && e.element === 'dark');
          const healDelay = !ev.itemVisual && maxHeroImpactDelay > 0
            ? maxHeroImpactDelay + (isDarkDrain ? 0.26 : 0)
            : 0;
          this.schedule(healDelay, () => {
            this.heroInteractTimer = 0.26;
            if (
              ev.itemVisual === 'food_ration' ||
              ev.itemVisual === 'food_apple' ||
              ev.itemVisual === 'food_raw_meat' ||
              ev.itemVisual === 'food_cooked_meat'
            ) {
              sfx.foodCrunch();
            } else {
              sfx.potionDrink();
            }
            this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.48, color: '110, 231, 168' });
            if (ev.itemVisual) {
              this.itemPops.push({ x: ev.x + 0.5, y: ev.y + 0.2, visual: ev.itemVisual, quality: ev.itemQuality, potionEffect: ev.potionEffect, age: 0, duration: 0.65 });
            }
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y + 0.1,
              text: ev.text ?? `+${ev.value ?? 1}`,
              color: '#6ee7a8', age: 0, duration: 0.85,
            });
            this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#5ef2a8', 10);
          });
        }
      } else if (ev.type === 'levelup' || ev.type === 'cloak' || ev.type === 'telegraph') {
        const delay = ev.type === 'telegraph' ? enemyPhaseDelay : 0;
        this.schedule(delay, () => {
          if (ev.type === 'levelup') {
            // 4.5 Celebratory 1.0s Level-Up light column rising from boots to crown!
            sfx.levelUpFanfare();
            this.heroInteractTimer = 0.48;
            this.levelUpVfx = { x: ev.x, y: ev.y, age: 0, duration: 1.0 };
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y - 0.16,
              text: ev.text ?? 'SEVİYE!',
              color: '#ffe588', age: 0, duration: 1.25,
            });
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.6, 'metal', 10, '#ffe588', 0, -1);
            return;
          }
          if (ev.type === 'telegraph') sfx.telegraphWarn();
          else if (ev.type === 'cloak') sfx.searchPing();
          this.pushFloat({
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
        this.schedule(0.07, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          sfx.hitImpact(true);
          this.pushFloat({
            x: ev.x + 0.5, y: ev.y + 0.1,
            text: ev.text ?? `-${ev.value ?? 1}`, color: '#7ef4ff', age: 0, duration: 0.85,
          });
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'spark', 12, '#7ef4ff');
          this.triggerShake(ev.x - state.hero.x, ev.y - state.hero.y, 3.0, 0.11);
        });
      } else if (ev.type === 'spell_cast_tick') {
        const elem: MagicElement = ev.element ?? 'fire';
        this.heroCastAnim = { age: 0, duration: 0.36, element: elem };
        sfx.castChannelTick(elem);
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.14, text: ev.text, color: '#ffe588', age: 0, duration: 0.65, subtle: true });
        }
      } else if (ev.type === 'spell_cast_interrupt') {
        this.heroCastAnim = null;
        sfx.telegraphWarn();
        this.triggerShake(1, 0, 3.2, 0.12);
        this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text ?? 'BÜYÜ BOZULDU!', color: '#ff5470', age: 0, duration: 1.05 });
      } else if (ev.type === 'fireball_blast') {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const tx = ev.targetX ?? ev.x;
        const ty = ev.targetY ?? ev.y;
        this.heroCastAnim = { age: 0, duration: 0.48, element: 'fire' };
        sfx.castSpell('fire');
        const travelDur = Math.max(0.11, Math.min(0.20, Math.hypot(tx - fx, ty - fy) * 0.035));
        this.projectiles.push({ x1: fx + 0.5, y1: fy + 0.45, x2: tx + 0.5, y2: ty + 0.45, color: '#ff8a3d', age: 0, duration: travelDur, kind: 'spell', element: 'fire' });
        this.schedule(travelDur, () => {
          sfx.fireBurst();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
          this.triggerShake(tx - fx, ty - fy, 5.2, 0.18);
          this.fireballBlasts.push({ x: tx, y: ty, tiles: ev.areaTiles ?? [{ x: tx, y: ty }], age: 0, duration: 0.68 });
          for (let si = 0; si < 5; si++) {
            const ang = (si / 5) * Math.PI * 2;
            this.smokePuffs.push({ x: tx + 0.5 + Math.cos(ang) * 0.6, y: ty + 0.5 + Math.sin(ang) * 0.5, vx: Math.cos(ang) * 0.55, vy: -0.75 - si * 0.08, age: 0, duration: 0.56, r: 10 + (si % 3) * 3, dark: si % 2 === 0 });
          }
          this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'ash', 18, '#ff9836', 0, -1, 1.45);
        });
      } else if (ev.type === 'magma_erupt') {
        this.heroCastAnim = { age: 0, duration: 0.52, element: 'fire' };
        sfx.fireBurst();
        sfx.castSpell('earth');
        this.triggerShake(0, 1, 5.5, 0.22);
        this.fireballBlasts.push({ x: ev.x, y: ev.y, tiles: ev.areaTiles ?? [], age: 0, duration: 0.72 });
        for (const pt of ev.areaTiles ?? []) {
          this.spawnMaterialBurst(pt.x + 0.5, pt.y + 0.5, 'ash', 5, '#ff7b24', 0, -1, 1.1);
        }
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.15, text: ev.text, color: '#ff9c47', age: 0, duration: 1.0 });
      } else if (ev.type === 'water_prison_cast') {
        this.heroCastAnim = { age: 0, duration: 0.44, element: 'water' };
        sfx.castSpell('water');
        this.waterRipples.push({ x: ev.x + 0.5, y: ev.y + 0.55, age: 0, duration: 0.85 });
        this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'water', 14, '#7ef4ff', 0, -1, 1.2);
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text, color: '#7ef4ff', age: 0, duration: 1.0 });
      } else if (ev.type === 'tsunami_surge') {
        sfx.castSpell('water');
        this.triggerShake((ev.targetX ?? ev.x) - ev.x, (ev.targetY ?? ev.y) - ev.y, 3.8, 0.16);
        for (const pt of ev.areaTiles ?? []) {
          if (Math.random() < 0.45) this.waterRipples.push({ x: pt.x + 0.5, y: pt.y + 0.55, age: 0, duration: 0.65 });
          this.spawnMaterialBurst(pt.x + 0.5, pt.y + 0.5, 'water', 3, '#a6f0ff', (ev.targetX ?? ev.x) - ev.x, (ev.targetY ?? ev.y) - ev.y, 0.9);
        }
      } else if (ev.type === 'boulder_kick') {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const tx = ev.targetX ?? ev.x;
        const ty = ev.targetY ?? ev.y;
        this.heroAttackAnim = { fromX: fx, fromY: fy, toX: tx, toY: ty, age: 0, duration: 0.30, isKick: true } as unknown as LungeAnim;
        sfx.castSpell('earth');
        const travelDur = Math.max(0.14, Math.min(0.26, Math.hypot(tx - fx, ty - fy) * 0.048));
        this.boulderShots.push({ x1: fx + 0.5, y1: fy + 0.55, x2: tx + 0.5, y2: ty + 0.55, age: 0, duration: travelDur, hit: (ev.value ?? 0) > 0 });
        this.schedule(travelDur, () => {
          sfx.knockbackThud();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
          this.triggerShake(tx - fx, ty - fy, 5.4, 0.18);
          this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'stone', 18, '#c9b48f', tx - fx, ty - fy, 1.5);
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.squashX = 1.38;
              evis.squashY = 0.66;
              evis.flash = 0.08;
              evis.recoilX = Math.sign(tx - fx) * 0.30;
              evis.recoilY = Math.sign(ty - fy) * 0.22;
            }
          }
          if (ev.text) this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text, color: '#f2c879', age: 0, duration: 0.95 });
        });
      } else if (ev.type === 'golem_transform' || ev.type === 'golem_shatter') {
        const out = ev.type === 'golem_shatter';
        sfx.castSpell('earth');
        if (out) sfx.knockbackThud();
        this.triggerShake(0, 1, out ? 5.2 : 4.0, 0.20);
        this.golemBursts.push({ x: ev.x + 0.5, y: ev.y + 0.5, outward: out, age: 0, duration: 0.62 });
        this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'stone', 16, '#b8a688', 0, out ? -1 : 0.4, 1.35);
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.18, text: ev.text, color: out ? '#ff9466' : '#ffe082', age: 0, duration: 1.1 });
      } else if (ev.type === 'vortex_pull') {
        sfx.castSpell('air');
        for (const pt of ev.areaTiles ?? []) {
          if (Math.random() < 0.35) this.spawnBurst(pt.x + 0.5, pt.y + 0.5, '#9bf5d8', 2);
        }
      } else if (ev.type === 'gale_push') {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        this.heroCastAnim = { age: 0, duration: 0.40, element: 'air' };
        sfx.castSpell('air');
        this.airGusts.push({ x1: fx + 0.5, y1: fy + 0.5, x2: ev.x + 0.5, y2: ev.y + 0.5, age: 0, duration: 0.38 });
        this.schedule(0.12, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          if ((ev.value ?? 0) > 6) {
            sfx.knockbackThud();
            this.triggerShake(ev.x - fx, ev.y - fy, 4.4, 0.15);
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'stone', 12, '#c8bba4');
          }
          if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.12, text: ev.text, color: '#9bf5d8', age: 0, duration: 0.95 });
        });
      } else if (ev.type === 'chain_lightning') {
        this.heroCastAnim = { age: 0, duration: 0.38, element: 'electric' };
        sfx.castSpell('electric');
        const pts = ev.chainPoints ?? [{ x: ev.fromX ?? state.hero.x, y: ev.fromY ?? state.hero.y }, { x: ev.x, y: ev.y }];
        this.chainArcs.push({ points: pts, age: 0, duration: 0.36 });
        for (let ci = 1; ci < pts.length; ci++) {
          this.spawnMaterialBurst(pts[ci].x + 0.5, pts[ci].y + 0.5, 'spark', 9, '#6be8ff');
        }
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.12, text: ev.text, color: '#7ef4ff', age: 0, duration: 0.78 });
      } else if (ev.type === 'shock_imbue') {
        this.heroCastAnim = { age: 0, duration: 0.42, element: 'electric' };
        sfx.castSpell('electric');
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.42, color: '94, 230, 255' });
        this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.45, 'spark', 14, '#7ef4ff');
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text, color: '#7ef4ff', age: 0, duration: 1.0 });
      } else if (ev.type === 'thunder_dash') {
        sfx.castSpell('electric');
        this.triggerShake((ev.targetX ?? ev.x) - (ev.fromX ?? ev.x), (ev.targetY ?? ev.y) - (ev.fromY ?? ev.y), 4.6, 0.16);
        this.dashTrails.push({
          tiles: ev.areaTiles ?? [],
          fromX: (ev.fromX ?? state.hero.x) + 0.5,
          fromY: (ev.fromY ?? state.hero.y) + 0.5,
          toX: ev.x + 0.5,
          toY: ev.y + 0.5,
          age: 0, duration: 0.46,
        });
        const pts = [{ x: ev.fromX ?? state.hero.x, y: ev.fromY ?? state.hero.y }, ...(ev.areaTiles ?? []), { x: ev.x, y: ev.y }];
        this.chainArcs.push({ points: pts, age: 0, duration: 0.42 });
        this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'spark', 16, '#ffe866');
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text, color: '#7ef4ff', age: 0, duration: 0.95 });
      } else if (ev.type === 'light_sanctum') {
        this.heroCastAnim = { age: 0, duration: 0.48, element: 'light' };
        sfx.castSpell('light');
        this.lightSeals.push({ x: ev.x, y: ev.y, age: 0, duration: 0.85 });
        for (const pt of ev.areaTiles ?? []) {
          if (Math.random() < 0.4) this.spawnBurst(pt.x + 0.5, pt.y + 0.5, '#ffe885', 2);
        }
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text, color: '#ffe885', age: 0, duration: 1.05 });
      } else if (ev.type === 'solar_flash') {
        this.heroCastAnim = { age: 0, duration: 0.46, element: 'light' };
        sfx.castSpell('light');
        this.triggerShake(ev.x - (ev.fromX ?? state.hero.x), ev.y - (ev.fromY ?? state.hero.y), 3.6, 0.14);
        this.flashCones.push({
          fromX: (ev.fromX ?? state.hero.x) + 0.5,
          fromY: (ev.fromY ?? state.hero.y) + 0.5,
          tiles: ev.areaTiles ?? [],
          age: 0, duration: 0.58,
        });
        if (ev.text) this.pushFloat({ x: state.hero.x + 0.5, y: state.hero.y - 0.18, text: ev.text, color: '#fff5b8', age: 0, duration: 1.0 });
      } else if (ev.type === 'dominate_bind') {
        this.heroCastAnim = { age: 0, duration: 0.46, element: 'dark' };
        sfx.castSpell('dark');
        this.soulTethers.push({ x1: (ev.fromX ?? state.hero.x) + 0.5, y1: (ev.fromY ?? state.hero.y) + 0.45, x2: ev.x + 0.5, y2: ev.y + 0.45, age: 0, duration: 0.65 });
        this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'spark', 14, '#c78cff');
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.18, text: ev.text, color: '#d9a6ff', age: 0, duration: 1.1 });
      } else if (ev.type === 'summon_servants') {
        this.heroCastAnim = { age: 0, duration: 0.50, element: 'dark' };
        sfx.castSpell('dark');
        for (const pt of ev.areaTiles ?? []) {
          this.rings.push({ x: pt.x + 0.5, y: pt.y + 0.5, age: 0, duration: 0.55, color: '182, 120, 255' });
          this.spawnMaterialBurst(pt.x + 0.5, pt.y + 0.5, 'spark', 12, '#b678ff');
        }
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.18, text: ev.text, color: '#d9a6ff', age: 0, duration: 1.05 });
      } else if (ev.type === 'enemy_death' && ev.enemyKind) {
        // Unified Death Handler (2.2 + 2.3): every kill regardless of source plays bespoke monster death & delays loot!
        const impactTime = (ev.actorId !== undefined ? impactDelayByActor.get(ev.actorId) : undefined)
          ?? (ev.deathCause === 'fire' || ev.deathCause === 'trap' ? (hasHeroCombat ? enemyPhaseDelay : 0.10) : 0.08);
        const animDur = this.getDeathDuration(ev.enemyKind);
        const prevVis = ev.actorId !== undefined ? this.enemyVis.get(ev.actorId) : undefined;
        const gx = prevVis ? prevVis.x : ev.x;
        const gy = prevVis ? prevVis.y : ev.y;
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const burned = ev.deathCause === 'fire';
        this.dyingGhosts.push({
          id: ev.actorId ?? -1,
          kind: ev.enemyKind,
          x: gx,
          y: gy,
          facing: ev.facing ?? (fx > gx ? 1 : -1),
          age: 0,
          impactTime,
          duration: impactTime + animDur,
          recoilX: Math.sign(gx - fx) * 0.22,
          recoilY: Math.sign(gy - fy) * 0.18,
          burned,
          remembered: prevVis?.remembered,
          deathBurstPlayed: false,
        });
        if (ev.droppedItemId !== undefined) {
          this.hiddenDrops.set(ev.droppedItemId, {
            delay: impactTime + animDur * 0.78,
            fadeAge: 0,
          });
        }
      } else if (ev.type === 'poison_burst') {
        const delay = ev.phase === 'enemy' ? enemyPhaseDelay : Math.max(0.08, maxHeroImpactDelay);
        this.schedule(delay, () => {
          sfx.poisonBurst();
          this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.52, color: '148, 224, 82' });
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'water', 14, '#a6eb57');
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'ash', 10, '#6a448c');
          if (ev.text) {
            this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.1, text: ev.text, color: '#b5f56e', age: 0, duration: 1.0 });
          }
        });
      } else if (ev.type === 'chain_whip') {
        const fx = ev.fromX ?? ev.x;
        const fy = ev.fromY ?? ev.y;
        const tx = ev.targetX ?? ev.x;
        const ty = ev.targetY ?? ev.y;
        this.schedule(enemyPhaseDelay, () => {
          sfx.chainWhip();
          const snagged = (ev.text ?? '').includes('TAKILDI');
          const isRope = ev.enemyKind === 'cistern_stalker';
          this.chainWhips.push({
            x1: fx + 0.5, y1: fy + 0.48,
            x2: tx + 0.5, y2: ty + 0.48,
            age: 0, duration: snagged ? 0.58 : 0.44, snagged, isRope,
          });
          this.triggerShake(tx - fx, ty - fy, snagged ? 4.8 : 3.2, 0.16);
          if (snagged) {
            sfx.sharpenClang();
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'metal', 14, '#ffe082', tx - fx, ty - fy);
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'stone', 10, '#a6b0c4');
            this.pushFloat({ x: tx + 0.5, y: ty - 0.1, text: ev.text ?? 'SÜTUNA TAKILDI!', color: '#ffe082', age: 0, duration: 1.15 });
          } else if ((ev.value ?? 0) > 0) {
            sfx.heroHurt();
            this.heroFlashTimer = 0.06;
            this.damageVignette = Math.max(this.damageVignette, 0.48);
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'blood', 8, undefined, tx - fx, ty - fy);
            this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text ?? `-${ev.value}`, color: '#ff5470', age: 0, duration: 0.95 });
          } else if (ev.text) {
            this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text, color: '#cbd5e8', age: 0, duration: 0.85 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'boss_roar') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.bossRoar();
          this.triggerShake(0, 1, 5.2, 0.26);
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'metal', 14, '#c4d2e8');
          if (ev.text) {
            this.pushBossBanner(ev.text, '#ff7a92', 1.75);
          }
        });
      } else if (ev.type === 'enemy_alert') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.monsterAlert(ev.enemyKind ?? 'rat');
        });
      } else if (ev.type === 'enemy_hurt') {
        const hurtDelay = (ev.actorId !== undefined ? impactDelayByActor.get(ev.actorId) : undefined) ?? 0.12;
        this.schedule(hurtDelay, () => {
          sfx.monsterHurt(ev.enemyKind ?? 'rat');
        });
      } else if (ev.type === 'vent_burst') {
        this.schedule(enemyPhaseDelay, () => {
          sfx.ventBurst();
          for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
            this.spawnMaterialBurst(ev.x + ox + 0.5, ev.y + oy + 0.7, 'ash', ox || oy ? 3 : 7, ox || oy ? '#ff8a3c' : '#ffd36b', 0, -1);
          }
        });
      } else if (ev.type === 'bell_ring') {
        this.schedule(enemyPhaseDelay, () => {
          // Bellman lifts & swings its bronze bell first; sound waves emanate right from the bell mouth (NO plain ring!)
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.castDuration = 0.70;
              evis.castTimer = 0.70;
            }
          }
          this.schedule(0.16, () => {
            sfx.bellRing();
            this.soundWaves.push(
              { x: ev.x + 0.58, y: ev.y + 0.22, age: 0, duration: 0.62, delay: 0 },
              { x: ev.x + 0.58, y: ev.y + 0.22, age: 0, duration: 0.62, delay: 0.16 }
            );
            if (ev.text) {
              this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.14, text: ev.text, color: '#ffe082', age: 0, duration: 1.0 });
            }
          });
        });
      } else if (ev.type === 'victory') {
        sfx.victoryFanfare();
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.85, color: '255, 224, 118' });
      } else if (ev.type === 'trap_found') {
        sfx.trapReveal();
        this.rings.push({ x: ev.x + 0.5, y: ev.y + 0.5, age: 0, duration: 0.58, color: '255, 110, 130' });
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffe082', 12);
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#ff8da3', age: 0, duration: 1.05 });
        }
      } else if (ev.type === 'trap') {
        // 4.5 3-stage mechanical floor trap (plate sinks -> steel spikes shoot up & hold -> retract cleanly!)
        if ((state.floor.armorySpikes ?? []).length === 0) {
          sfx.spikeRise();
          this.floorTraps.push({ x: ev.x, y: ev.y, age: 0, duration: 0.72 });
        }
        this.triggerShake(0, 1, 2.8, 0.12);
        if (ev.text) {
          this.pushFloat({ x: ev.x + 0.5, y: ev.y + 0.05, text: ev.text, color: '#ff7088', age: 0, duration: 0.9 });
        }
      } else if (ev.type === 'stairs') {
        this.snapToState(state);
        this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#7ef4ff', 14);
      } else if (ev.type === 'death') {
        // 1.5s Hero Death Choreography (2.4): pause -> drop to knees & weapon falls -> lantern dims -> death overlay!
        const startDelay = Math.max(0.08, enemyPhaseDelay + 0.08);
        const deathGear = this.getHeroVisualGear(state);
        const deathFacing = state.hero.facing ?? 1;
        this.heroDeathAnim = {
          age: -startDelay,
          duration: 1.5,
          x: state.hero.x,
          y: state.hero.y,
          facing: deathFacing,
          gear: deathGear,
          onDone: onBeatComplete,
          doneCalled: false,
        };
        this.schedule(startDelay, () => {
          sfx.enemyDie();
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'blood', 12);
          this.triggerShake(0, 1, 4.2, 0.22);
          this.damageVignette = 0.72;
        });
      }
    }
  }

  private spawnMaterialBurst(
    tx: number,
    ty: number,
    kind: ParticleKind,
    count: number,
    customColor?: string,
    dirX = 0,
    dirY = 0,
    sizeScale = 1
  ): void {
    const hasDir = Math.hypot(dirX, dirY) > 0.05;
    const baseAng = hasDir ? Math.atan2(dirY, dirX) : 0;
    for (let i = 0; i < count; i++) {
      const a = hasDir ? baseAng + (Math.random() - 0.5) * 2.1 : Math.random() * Math.PI * 2;
      let spd = 1.1 + Math.random() * 2.2;
      let gravity = 3.2;
      let drag = 1.6;
      let maxLife = 0.36 + Math.random() * 0.26;
      let size = 2.6;
      let color = customColor ?? '#e6eef8';

      if (kind === 'blood') {
        color = customColor ?? (Math.random() < 0.5 ? '#c92442' : '#8f142b');
        spd = 1.0 + Math.random() * 2.0;
        gravity = 4.2;
        size = 2.4 + Math.random() * 1.6;
        maxLife = 0.34 + Math.random() * 0.22;
      } else if (kind === 'bone') {
        color = customColor ?? (Math.random() < 0.5 ? '#ece5cf' : '#c9bfa3');
        spd = 1.3 + Math.random() * 2.4;
        gravity = 5.4;
        size = 3.2 + Math.random() * 1.8;
        maxLife = 0.42 + Math.random() * 0.26;
      } else if (kind === 'stone') {
        color = customColor ?? (Math.random() < 0.5 ? '#8f98ab' : '#5e6678');
        spd = 0.9 + Math.random() * 2.1;
        gravity = 6.2;
        size = 2.8 + Math.random() * 2.0;
        maxLife = 0.38 + Math.random() * 0.24;
      } else if (kind === 'metal') {
        color = customColor ?? (Math.random() < 0.55 ? '#fff2b0' : '#ffbd59');
        spd = 2.2 + Math.random() * 3.0;
        gravity = 2.4;
        drag = 0.8;
        size = 2.6 + Math.random() * 1.4;
        maxLife = 0.24 + Math.random() * 0.18;
      } else if (kind === 'ash') {
        color = customColor ?? (Math.random() < 0.28 ? '#ff8a3d' : Math.random() < 0.6 ? '#4f525c' : '#25262c');
        spd = 0.5 + Math.random() * 1.1;
        gravity = -1.2; // Gentle upward drift!
        drag = 2.4;
        size = 2.5 + Math.random() * 1.8;
        maxLife = 0.52 + Math.random() * 0.34;
      } else if (kind === 'water') {
        color = customColor ?? (Math.random() < 0.5 ? '#6ee7b7' : '#3eb88a');
        spd = 1.0 + Math.random() * 1.9;
        gravity = 4.6;
        size = 2.6 + Math.random() * 1.5;
        maxLife = 0.34 + Math.random() * 0.22;
      }

      this.particles.push({
        x: tx, y: ty,
        vx: Math.cos(a) * spd * (sizeScale > 1.2 ? 1.18 : 1),
        vy: Math.sin(a) * spd * (sizeScale > 1.2 ? 1.18 : 1) - (kind === 'ash' ? 0.55 : 0.95),
        life: 0, maxLife, color, size: size * sizeScale,
        kind,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 14,
        gravity,
        drag,
      });
    }
  }

  private spawnBurst(tx: number, ty: number, color: string, count: number): void {
    this.spawnMaterialBurst(tx, ty, 'spark', count, color);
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
      headElement: hd?.bonusElement,
      bodyQuality: bd?.quality,
      bodyElement: bd?.bonusElement,
      bootsQuality: bt?.quality,
      bootsElement: bt?.bonusElement,
      weaponQuality: wp?.quality,
    };
  }

  render(state: GameState, t: number, rawDt: number): void {
    if (!this.initialized) this.snapToState(state);

    // Hitstop (2.5): brief 30–75ms freeze-frame on solid impacts while keeping directional shake alive!
    let dt = rawDt;
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      dt = rawDt * 0.08;
    }

    // Advance scheduled combat choreography beats!
    for (let i = this.scheduledBeats.length - 1; i >= 0; i--) {
      const beat = this.scheduledBeats[i];
      beat.delay -= dt;
      if (beat.delay <= 0) {
        this.scheduledBeats.splice(i, 1);
        beat.run();
      }
    }

    // Advance hidden enemy loot drop fade-ins (2.1: loot only appears AFTER monster death animation!)
    for (const [itemId, hd] of this.hiddenDrops.entries()) {
      if (hd.delay > 0) {
        hd.delay = Math.max(0, hd.delay - rawDt);
      } else {
        hd.fadeAge += rawDt;
        if (hd.fadeAge >= 0.28) this.hiddenDrops.delete(itemId);
      }
    }

    // Advance Hero Death Choreography (2.4: 1.5s total)
    if (this.heroDeathAnim) {
      this.heroDeathAnim.age += rawDt;
      if (!this.heroDeathAnim.doneCalled && this.heroDeathAnim.age >= this.heroDeathAnim.duration) {
        this.heroDeathAnim.doneCalled = true;
        const cb = this.heroDeathAnim.onDone;
        if (cb) cb();
      }
    }

    const lerpF = Math.min(1, dt * 19);
    this.heroVisX += (state.hero.x - this.heroVisX) * lerpF;
    this.heroVisY += (state.hero.y - this.heroVisY) * lerpF;
    this.camX += (this.heroVisX - this.camX) * Math.min(1, rawDt * 9);
    this.camY += (this.heroVisY - this.camY) * Math.min(1, rawDt * 9);

    if (this.heroWalkTimer > 0) this.heroWalkTimer = Math.max(0, this.heroWalkTimer - dt);
    if (this.heroInteractTimer > 0) this.heroInteractTimer = Math.max(0, this.heroInteractTimer - dt);
    if (this.heroBreathTimer > 0) this.heroBreathTimer = Math.max(0, this.heroBreathTimer - dt);
    if (this.heroSearchTimer > 0) this.heroSearchTimer = Math.max(0, this.heroSearchTimer - dt);
    if (this.heroBowTimer > 0) this.heroBowTimer = Math.max(0, this.heroBowTimer - dt);
    if (this.heroFlashTimer > 0) this.heroFlashTimer = Math.max(0, this.heroFlashTimer - rawDt);
    this.heroRecoilX *= Math.max(0, 1 - dt * 16);
    this.heroRecoilY *= Math.max(0, 1 - dt * 16);
    if (this.heroAttackAnim) {
      this.heroAttackAnim.age += dt;
      if (this.heroAttackAnim.age >= this.heroAttackAnim.duration) this.heroAttackAnim = null;
    }
    if (this.heroCastAnim) {
      this.heroCastAnim.age += dt;
      if (this.heroCastAnim.age >= this.heroCastAnim.duration) this.heroCastAnim = null;
    }

    const aliveIds = new Set<number>();
    for (const e of state.enemies) {
      aliveIds.add(e.id);
      const cur = this.enemyVis.get(e.id);
      if (!cur) {
        this.enemyVis.set(e.id, {
          x: e.x, y: e.y,
          shownHp: e.hp,
          shownBurn: e.burnTurns ?? 0,
          shownChill: e.chillTurns ?? 0,
          shownFrozen: e.frozenTurns ?? 0,
          freezeRise: (e.frozenTurns ?? 0) > 0 ? 1 : 0,
          shownStun: e.stunTurns ?? 0,
          holdPosTimer: 0,
          holdStatusTimer: 0,
          walkTimer: 0, walkDuration: 0.16,
          castTimer: 0, castDuration: 0.20,
          lunge: null, recoilX: 0, recoilY: 0,
          squashX: 1, squashY: 1, flash: 0, wobble: 0,
        });
      } else {
        // Hold enemy visual position until hero projectile/attack actually lands (2.1)!
        if (cur.holdPosTimer > 0) {
          cur.holdPosTimer = Math.max(0, cur.holdPosTimer - dt);
        } else {
          if (Math.hypot(e.x - cur.x, e.y - cur.y) > 0.08) {
            const wDur = e.kind === 'statue' || e.kind === 'warden' ? 0.22 : e.kind === 'deer' ? 0.20 : 0.15;
            cur.walkDuration = wDur;
            cur.walkTimer = wDur;
            const eTile = state.floor.tiles[e.y * state.floor.width + e.x] as Tile;
            if (eTile === Tile.Water || eTile === Tile.WaterHeal || eTile === Tile.WaterMana) {
              this.waterRipples.push({ x: e.x + 0.5, y: e.y + 0.62, age: 0, duration: 0.72 });
            } else if (eTile === Tile.Grass || eTile === Tile.GrassTrampled) {
              this.grassBends.set(`${e.x},${e.y}`, { dir: e.x >= cur.x ? 1 : -1, age: 0, duration: 0.48 });
            }
          }
          cur.x += (e.x - cur.x) * lerpF;
          cur.y += (e.y - cur.y) * lerpF;
        }
        // Hold enemy visual HP / freeze / burn / stun until impact moment (2.1)!
        if (cur.holdStatusTimer > 0) {
          cur.holdStatusTimer = Math.max(0, cur.holdStatusTimer - dt);
        } else {
          const prevFr = cur.shownFrozen;
          cur.shownHp = e.hp;
          cur.shownBurn = e.burnTurns ?? 0;
          cur.shownChill = e.chillTurns ?? 0;
          cur.shownFrozen = e.frozenTurns ?? 0;
          if (prevFr === 0 && cur.shownFrozen > 0) cur.freezeRise = 0.02;
          else if (cur.shownFrozen === 0) cur.freezeRise = 0;
          cur.shownStun = e.stunTurns ?? 0;
        }
        if (cur.shownFrozen > 0 && cur.freezeRise < 1) {
          cur.freezeRise = Math.min(1, cur.freezeRise + dt * 4.4);
        }
        if (cur.walkTimer > 0) cur.walkTimer = Math.max(0, cur.walkTimer - dt);
        if (cur.castTimer > 0) cur.castTimer = Math.max(0, cur.castTimer - dt);
        if (cur.flash > 0) cur.flash = Math.max(0, cur.flash - rawDt);
        if (cur.wobble > 0) cur.wobble = Math.max(0, cur.wobble - dt);
        cur.recoilX *= Math.max(0, 1 - dt * 16);
        cur.recoilY *= Math.max(0, 1 - dt * 16);
        cur.squashX += (1 - cur.squashX) * Math.min(1, dt * 16);
        cur.squashY += (1 - cur.squashY) * Math.min(1, dt * 16);
        if (cur.lunge) {
          cur.lunge.age += dt;
          if (cur.lunge.age >= cur.lunge.duration) cur.lunge = null;
        }
      }
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - rawDt * 6);
    }
    for (const id of this.enemyVis.keys()) {
      if (!aliveIds.has(id)) this.enemyVis.delete(id);
    }
    if (state.hero.hitFlash > 0) state.hero.hitFlash = Math.max(0, state.hero.hitFlash - rawDt * 6);
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);
      if (this.shakeTimer <= 0) this.shakeMag = 0;
    }
    if (this.damageVignette > 0) this.damageVignette = Math.max(0, this.damageVignette - rawDt * 2.6);

    // Directional impact shake (2.5): kicks in strike direction then rebounds cleanly!
    let shakeCssX = 0;
    let shakeCssY = 0;
    if (this.shakeTimer > 0 && this.shakeMag > 0.1) {
      const sp = this.shakeTimer / Math.max(0.05, this.shakeDuration);
      const wave = Math.sin(sp * Math.PI * 3.5) * sp * this.shakeMag;
      const hasDir = Math.hypot(this.shakeDirX, this.shakeDirY) > 0.1;
      if (hasDir) {
        shakeCssX = this.shakeDirX * wave + (Math.random() - 0.5) * sp * 0.9;
        shakeCssY = this.shakeDirY * wave + (Math.random() - 0.5) * sp * 0.9;
      } else {
        shakeCssX = (Math.random() - 0.5) * wave * 1.4;
        shakeCssY = (Math.random() - 0.5) * wave * 1.4;
      }
    }

    // ---------------------------------------------------------------------
    // PASS 1: Cached Static Architecture + Animated Overlays on World Buffer
    // ---------------------------------------------------------------------
    const wCtx = this.wCtx;
    const wW = this.worldCanvas.width;
    const wH = this.worldCanvas.height;
    wCtx.imageSmoothingEnabled = false;

    const wOffX = Math.round(wW / 2 - (this.camX + 0.5) * PIX_TILE);
    const wOffY = Math.round(wH / 2 - (this.camY + 0.5) * PIX_TILE);

    const f = state.floor;
    this.ensureFloorCache(f);

    // 5.8 Deep dark carved bedrock texture behind unexplored / outer void!
    this.drawDarkRockBackdrop(wCtx, wW, wH, wOffX, wOffY, getBiome(f.depth).void);

    const minX = Math.max(0, Math.floor(-wOffX / PIX_TILE) - 1);
    const maxX = Math.min(f.width - 1, Math.ceil((wW - wOffX) / PIX_TILE) + 1);
    const minY = Math.max(0, Math.floor(-wOffY / PIX_TILE) - 1);
    const maxY = Math.min(f.height - 1, Math.ceil((wH - wOffY) / PIX_TILE) + 1);

    // Update any dirty static tiles in the visible slice (door open, grass trampled, decal added, trap revealed!)
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const idx = gy * f.width + gx;
        const sig = this.computeStaticTileSig(f, gx, gy);
        if (this.cachedTileSig[idx] !== sig) {
          this.cachedTileSig[idx] = sig;
          this.drawStaticCachedTile(this.fcCtx, f, gx, gy, gx * PIX_TILE, gy * PIX_TILE);
        }
      }
    }

    // Advance grass bend timers (5.3)
    for (const [gk, gb] of this.grassBends.entries()) {
      gb.age += rawDt;
      if (gb.age >= gb.duration) this.grassBends.delete(gk);
    }

    // Build quick fire lookup for charred grass rendering (5.3)
    const fireTileSet = new Set<string>();
    for (const hz of f.hazards ?? []) {
      if (hz.kind === 'fire') fireTileSet.add(`${hz.x},${hz.y}`);
    }

    const fogRgb = getFloorStone(f.depth) ? hexToRgb(getBiome(f.depth).void) : [7, 13, 28];
    const fog = `rgba(${fogRgb.join(', ')}, 0.64)`;
    // Blit explored static floor tiles from cache + overlay only dynamic/animated tile details!
    const fc = this.floorCacheCanvas;
    for (let gy = minY; gy <= maxY; gy++) {
      for (let gx = minX; gx <= maxX; gx++) {
        const idx = gy * f.width + gx;
        if (f.explored[idx] !== 1) continue;
        const tile = f.tiles[idx] as Tile;
        if (tile === Tile.Void) continue;
        const px = wOffX + gx * PIX_TILE;
        const py = wOffY + gy * PIX_TILE;

        wCtx.drawImage(fc, gx * PIX_TILE, gy * PIX_TILE, PIX_TILE, PIX_TILE, px, py, PIX_TILE, PIX_TILE);

        // Dynamic animated overlays (water shimmer, wind-swaying/bending/burning grass, hearth fire, stairs glow, trap blink)
        this.drawDynamicTileOverlay(wCtx, f, gx, gy, px, py, tile, t, fireTileSet);

        if (f.visible[idx] !== 1) {
          // Original Dungeon Memories Fog: nocturnal cyan-indigo memory veil!
          wCtx.fillStyle = fog;
          wCtx.fillRect(px, py, PIX_TILE, PIX_TILE);
        }
      }
    }

    this.drawEmberVents(wCtx, f, wOffX, wOffY, t);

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

    // 5.2 Expanding concentric water ripples whenever Hero or Monster steps in water!
    for (let i = this.waterRipples.length - 1; i >= 0; i--) {
      const wr = this.waterRipples[i];
      wr.age += rawDt;
      if (wr.age >= wr.duration) { this.waterRipples.splice(i, 1); continue; }
      const p = wr.age / wr.duration;
      const [rx, ry] = tileToCss(wr.x, wr.y);
      const r1 = 5 + p * this.tileCssPx * 0.48;
      ctx.save();
      ctx.strokeStyle = `rgba(180, 245, 255, ${((1 - p) * 0.62).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(rx, ry, r1, r1 * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (p > 0.22) {
        const p2 = (p - 0.22) / 0.78;
        const r2 = 3 + p2 * this.tileCssPx * 0.34;
        ctx.strokeStyle = `rgba(180, 245, 255, ${((1 - p2) * 0.42).toFixed(2)})`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(rx, ry, r2, r2 * 0.52, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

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
          if ((tx !== hx0 || ty !== hy0) && !hasLineOfSight(f, hx0, hy0, tx, ty)) continue;
          const [px, py] = tileToCss(tx, ty);
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.14;
          ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
        }
      }
      if (this.hoverTile) {
        const { x, y } = this.hoverTile;
        const d = Math.hypot(x - hx0, y - hy0);
        if (this.aimPreview.pushOrigin) {
          // Hava 3 (Güçlü İttirme) Step 2: show push direction vector from selected enemy!
          const orig = this.aimPreview.pushOrigin;
          const pdx = Math.sign(x - orig.x);
          const pdy = Math.sign(y - orig.y);
          const [ox, oy] = tileToCss(orig.x + 0.5, orig.y + 0.5);
          ctx.globalAlpha = 0.92;
          ctx.strokeStyle = '#9bf5d8';
          ctx.lineWidth = 3;
          for (let step = 1; step <= 4; step++) {
            const tx = orig.x + pdx * step;
            const ty = orig.y + pdy * step;
            if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) break;
            const [rx, ry] = tileToCss(tx, ty);
            ctx.fillStyle = 'rgba(155, 245, 216, 0.28)';
            ctx.fillRect(rx + 2, ry + 2, ts - 4, ts - 4);
            ctx.strokeRect(rx + 3, ry + 3, ts - 6, ts - 6);
          }
          if (pdx !== 0 || pdy !== 0) {
            const [ex, ey] = tileToCss(orig.x + pdx * 4 + 0.5, orig.y + pdy * 4 + 0.5);
            ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ex, ey); ctx.stroke();
          }
        } else if (
          (allowSelf || d > 0) &&
          d <= range + 0.5 &&
          x >= 0 && y >= 0 && x < f.width && y < f.height &&
          f.visible[y * f.width + x] === 1 &&
          ((x === hx0 && y === hy0) || hasLineOfSight(f, hx0, hy0, x, y))
        ) {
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
          const areaPts = this.aimPreview.previewFn ? this.aimPreview.previewFn(x, y) : [{ x, y }];
          for (const pt of areaPts) {
            const [rx, ry] = tileToCss(pt.x, pt.y);
            ctx.fillStyle = color;
            ctx.globalAlpha = 0.26;
            ctx.fillRect(rx + 2, ry + 2, ts - 4, ts - 4);
            ctx.globalAlpha = 0.9;
            ctx.strokeRect(rx + 2, ry + 2, ts - 4, ts - 4);
          }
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
    const poisonDrawList: Array<{ x: number; y: number; alpha: number }> = [];
    const poolDrawList: Array<{ x: number; y: number; kind: 'heal' | 'mana'; alpha: number }> = [];

    for (const hz of f.hazards ?? []) {
      if (f.visible[hz.y * f.width + hz.x] !== 1) continue;
      const key = `${hz.x},${hz.y},${hz.kind}`;
      const fadeIn = this.hazardFadeIn.get(key) ?? 1;
      const alpha = fadeIn * fadeIn * (3 - 2 * fadeIn);
      if (hz.kind === 'frost') frostDrawList.push({ x: hz.x, y: hz.y, alpha });
      else if (hz.kind === 'fire') fireDrawList.push({ x: hz.x, y: hz.y, alpha });
      else if (hz.kind === 'poison') poisonDrawList.push({ x: hz.x, y: hz.y, alpha });
      else poolDrawList.push({ x: hz.x, y: hz.y, kind: hz.kind, alpha });
    }
    for (const dh of this.dyingHazards) {
      if (f.visible[dh.y * f.width + dh.x] !== 1) continue;
      const u = Math.max(0, 1 - dh.age / dh.duration);
      const alpha = u * u; // Velvet fade-out!
      if (dh.kind === 'frost') frostDrawList.push({ x: dh.x, y: dh.y, alpha });
      else if (dh.kind === 'fire') fireDrawList.push({ x: dh.x, y: dh.y, alpha });
      else if (dh.kind === 'poison') poisonDrawList.push({ x: dh.x, y: dh.y, alpha });
      else poolDrawList.push({ x: dh.x, y: dh.y, kind: dh.kind, alpha });
    }

    // 0) ACTIVE 2-TURN HEAL & MANA POTION POOLS (organic multi-lobed liquid puddles with rippling specular reflections!)
    for (const pl of poolDrawList) {
      const [hx, hy] = tileToCss(pl.x, pl.y);
      const ts = this.tileCssPx;
      const cx = hx + ts * 0.5;
      const cy = hy + ts * 0.58;
      const seed = pl.x * 17 + pl.y * 29;
      const isHeal = pl.kind === 'heal';
      const ripple = Math.sin(t * 3.6 + seed);
      ctx.save();
      ctx.globalAlpha = pl.alpha;

      const lobes = 10;
      const pts: Array<[number, number]> = [];
      for (let k = 0; k < lobes; k++) {
        const a = (k / lobes) * Math.PI * 2;
        const wob = 0.78 + 0.22 * Math.sin(seed + k * 2.3) + 0.045 * Math.sin(t * 3.1 + k * 1.7 + seed);
        const rx = ts * 0.44 * wob;
        const ry = ts * 0.29 * wob;
        pts.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
      }
      const tracePuddle = () => {
        ctx.beginPath();
        for (let k = 0; k < lobes; k++) {
          const p0 = pts[k];
          const p1 = pts[(k + 1) % lobes];
          const mx = (p0[0] + p1[0]) * 0.5;
          const my = (p0[1] + p1[1]) * 0.5;
          if (k === 0) ctx.moveTo(mx, my);
          const p2 = pts[(k + 2) % lobes];
          ctx.quadraticCurveTo(p1[0], p1[1], (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5);
        }
        ctx.closePath();
      };

      tracePuddle();
      ctx.fillStyle = isHeal ? 'rgba(92, 12, 32, 0.58)' : 'rgba(10, 36, 86, 0.58)';
      ctx.fill();

      const lg = ctx.createRadialGradient(cx - ts * 0.1, cy - ts * 0.06, 2, cx, cy, ts * 0.46);
      if (isHeal) {
        lg.addColorStop(0, 'rgba(255, 134, 166, 0.84)');
        lg.addColorStop(0.55, 'rgba(218, 44, 84, 0.74)');
        lg.addColorStop(1, 'rgba(136, 18, 46, 0.62)');
      } else {
        lg.addColorStop(0, 'rgba(148, 244, 255, 0.84)');
        lg.addColorStop(0.55, 'rgba(42, 152, 238, 0.74)');
        lg.addColorStop(1, 'rgba(18, 72, 168, 0.62)');
      }
      tracePuddle();
      ctx.fillStyle = lg;
      ctx.fill();
      ctx.strokeStyle = isHeal ? 'rgba(255, 184, 202, 0.48)' : 'rgba(186, 248, 255, 0.52)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.strokeStyle = isHeal ? 'rgba(255, 224, 234, 0.55)' : 'rgba(225, 252, 255, 0.62)';
      ctx.lineWidth = 1.3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - ts * 0.18 + ripple * 2, cy - ts * 0.06);
      ctx.quadraticCurveTo(cx - ts * 0.02, cy - ts * 0.11 + ripple * 1.2, cx + ts * 0.12 + ripple * 2, cy - ts * 0.05);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.beginPath();
      ctx.ellipse(cx - ts * 0.11, cy - ts * 0.08, ts * 0.085, ts * 0.032, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + ts * 0.14, cy + ts * 0.06, ts * 0.045, ts * 0.02, 0.15, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 2; i++) {
        const rise = ((t * 18 + i * 16 + pl.x * 7) % (ts * 0.62));
        const mx = cx + (i === 0 ? -ts * 0.14 : ts * 0.15) + Math.sin(t * 3.5 + i * 2) * 2.5;
        const my = cy - rise;
        const ma = Math.sin((rise / (ts * 0.62)) * Math.PI) * 0.85;
        ctx.save();
        ctx.globalAlpha = pl.alpha * ma;
        if (isHeal) {
          ctx.fillStyle = '#ffadc2';
          ctx.fillRect(mx - 2.6, my - 0.9, 5.2, 1.8);
          ctx.fillRect(mx - 0.9, my - 2.6, 1.8, 5.2);
        } else {
          ctx.fillStyle = '#a8f8ff';
          ctx.beginPath();
          ctx.moveTo(mx, my - 3); ctx.lineTo(mx + 2.4, my);
          ctx.lineTo(mx, my + 3); ctx.lineTo(mx - 2.4, my);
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

    // 2b) 6.2 TOXIC SPORE POISON CLOUD (feathered chartreuse-violet swirling spores, harms Hero & monsters!)
    if (poisonDrawList.length > 0) {
      const ts = this.tileCssPx;
      ctx.save();
      for (const po of poisonDrawList) {
        const [hx, hy] = tileToCss(po.x, po.y);
        const cx = hx + ts * 0.5;
        const cy = hy + ts * 0.5;
        const seed = po.x * 23 + po.y * 13;
        const driftX = Math.sin(t * 1.9 + seed) * 4;
        const driftY = Math.cos(t * 1.6 + seed) * 3.5;

        const cloud = ctx.createRadialGradient(cx + driftX, cy + driftY, 3, cx + driftX, cy + driftY, ts * 0.88);
        cloud.addColorStop(0, `rgba(148, 224, 72, ${(0.38 * po.alpha).toFixed(3)})`);
        cloud.addColorStop(0.55, `rgba(92, 146, 54, ${(0.24 * po.alpha).toFixed(3)})`);
        cloud.addColorStop(1, 'rgba(62, 42, 86, 0)');
        ctx.fillStyle = cloud;
        ctx.fillRect(cx - ts, cy - ts, ts * 2, ts * 2);

        for (let si = 0; si < 3; si++) {
          const ph = (t * 0.65 + si * 0.33 + (seed % 5) * 0.13) % 1;
          const sx = hx + ts * (0.22 + si * 0.28) + Math.sin(t * 3 + seed + si) * 4;
          const sy = hy + ts * 0.80 - ph * ts * 0.65;
          ctx.fillStyle = si === 1 ? `rgba(176, 118, 224, ${(Math.sin(ph * Math.PI) * 0.72 * po.alpha).toFixed(2)})` : `rgba(198, 255, 102, ${(Math.sin(ph * Math.PI) * 0.82 * po.alpha).toFixed(2)})`;
          ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, Math.PI * 2); ctx.fill();
        }
      }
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

    // Non-blocking Monster Death Remnants (persist 2-3 turns on the floor, then gently fade out!)
    for (let i = this.deathRemnants.length - 1; i >= 0; i--) {
      const rem = this.deathRemnants[i];
      if (!rem.fading && state.turn - rem.turnCreated >= 3) {
        rem.fading = true;
      }
      if (rem.fading) {
        rem.fadeAge += rawDt;
        if (rem.fadeAge >= 0.45) {
          this.deathRemnants.splice(i, 1);
          continue;
        }
      }
      const rIdx = Math.round(rem.y) * f.width + Math.round(rem.x);
      if (rIdx < 0 || rIdx >= f.explored.length || f.explored[rIdx] !== 1) continue;
      const alpha = (f.visible[rIdx] === 1 ? 1 : 0.45) * (rem.fading ? Math.max(0, 1 - rem.fadeAge / 0.45) : 1);
      const [rx, ry] = tileToCss(rem.x + 0.5, rem.y + 0.65);
      ctx.save();
      ctx.translate(rx, ry);
      drawDeathRemnant(ctx, rem.kind, alpha, rem.burned);
      ctx.restore();
    }

    // Ground items
    for (const item of state.groundItems) {
      if (item.x === undefined || item.y === undefined) continue;
      const idx = item.y * f.width + item.x;
      if (f.explored[idx] !== 1) continue;
      // Hide newly dropped monster loot until the monster's death animation settles (2.1)!
      const dropHide = this.hiddenDrops.get(item.id);
      if (dropHide && dropHide.delay > 0) continue;
      const dropRevealAlpha = dropHide ? Math.min(1, dropHide.fadeAge / 0.28) : 1;
      // Hide newly dropped chest loot until the animated chest lid actually opens, then fade it in smoothly!
      const openingHere = this.chestAnims.find((ca) => ca.x === item.x && ca.y === item.y);
      if (openingHere && openingHere.age < openingHere.openMoment + 0.14) continue;
      const chestRevealAlpha = openingHere
        ? Math.min(1, (openingHere.age - (openingHere.openMoment + 0.14)) / 0.28)
        : 1;
      const vis = f.visible[idx] === 1;
      const [ix, iy] = tileToCss(item.x, item.y);
      const isChest = item.kind === 'chest';
      // Ground items stay completely stationary on the floor (zero bobbing!)
      const bob = 0;
      const iconSize = isChest ? this.tileCssPx * 1.14 : this.tileCssPx * 1.06;
      const potEff =
        item.kind === 'potion' && item.potionColor && state.identifiedPotions?.includes(item.potionColor)
          ? (state.potionTable?.[item.potionColor] ?? null)
          : null;
      const scrEff =
        item.kind === 'scroll' && item.scrollGlyph && state.identifiedScrolls?.includes(item.scrollGlyph)
          ? (state.scrollTable?.[item.scrollGlyph] ?? null)
          : null;
      ctx.save();
      ctx.globalAlpha = (vis ? 1 : 0.42) * chestRevealAlpha * dropRevealAlpha;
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
      drawItemIcon(ctx, item.visual, iconSize, item.quality ?? -1, potEff, item.bonusElement, item.bookTier ?? 1, scrEff);
      if (item.enchant && item.enchant > 0) {
        ctx.font = '900 10px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'top';
        ctx.strokeStyle = '#060811';
        ctx.lineWidth = 3;
        ctx.strokeText(`+${item.enchant}`, iconSize - 1, 1);
        ctx.fillStyle = '#5ef59b';
        ctx.fillText(`+${item.enchant}`, iconSize - 1, 1);
      }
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
    let activeChestHeroDir: { dx: number; dy: number } | undefined;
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
          this.pushFloat({ x: ca.x + 0.5, y: ca.y - 0.08, text: ca.text, color: isDia ? '#9cf5ff' : '#ffe082', age: 0, duration: 0.95 });
        }
      }

      // Smooth 3-stage hero hands animation: reach out -> lift lid -> retract back to idle!
      const heroEnd = ca.openMoment + 0.36;
      if (ca.age < heroEnd) {
        activeChestHeroPhase = Math.min(1, ca.age / heroEnd);
        activeChestHeroDir = { dx: ca.heroDx, dy: ca.heroDy };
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

    // 28. Five Bespoke Boss Arena Floor Centerpieces (underneath entities — unique per Boss!)
    for (const rm of f.rooms ?? []) {
      if (rm.roomType !== 'boss_arena') continue;
      const rcx = rm.x + rm.w / 2;
      const rcy = rm.y + rm.h / 2;
      const cIdx = Math.floor(rcy) * f.width + Math.floor(rcx);
      if (f.explored[cIdx] !== 1) continue;
      const [ax, ay] = tileToCss(rcx, rcy);
      const ts = this.tileCssPx;
      const bId = getBiome(f.depth).id;
      const arenaVis = f.visible[cIdx] === 1;
      ctx.save();
      ctx.globalAlpha = arenaVis ? 0.85 : 0.36;
      if (bId === 'crypt') {
        // Kat 5: Giant iron ceiling chain ring shadow + bolted iron anchor & radiating chains!
        ctx.strokeStyle = '#3c4559'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(ax, ay, ts * 1.45, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#6d7a94'; ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 5]);
        for (let k = 0; k < 4; k++) {
          const a = k * (Math.PI / 2) + Math.PI / 4;
          ctx.beginPath(); ctx.moveTo(ax + Math.cos(a) * ts * 0.4, ay + Math.sin(a) * ts * 0.4);
          ctx.lineTo(ax + Math.cos(a) * ts * 2.2, ay + Math.sin(a) * ts * 2.2); ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.fillStyle = '#252b38'; ctx.strokeStyle = '#8594ab'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(ax, ay, ts * 0.36, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      } else if (bId === 'cistern') {
        // Kat 10: Shimmering underwater nautilus tile mosaic!
        ctx.strokeStyle = 'rgba(110, 224, 240, 0.45)'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(ax, ay, ts * 1.55, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(242, 206, 118, 0.38)'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        for (let s = 0; s < 36; s++) {
          const a = s * 0.34;
          const r = s * (ts * 0.04);
          const px = ax + Math.cos(a) * r;
          const py = ay + Math.sin(a) * r;
          if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      } else if (bId === 'ember') {
        // Kat 15: Giant forged anvil floor crest + glowing molten runnel channels!
        const pulse = 0.65 + 0.35 * Math.sin(t * 4.5);
        ctx.strokeStyle = `rgba(255, 118, 36, ${(0.55 * pulse).toFixed(2)})`; ctx.lineWidth = 3.2;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          ctx.beginPath(); ctx.moveTo(ax + dx * ts * 0.5, ay + dy * ts * 0.5);
          ctx.lineTo(ax + dx * ts * 2.3, ay + dy * ts * 2.3); ctx.stroke();
        }
        ctx.fillStyle = '#2a2226'; ctx.strokeStyle = '#ff9c42'; ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(ax - ts * 0.72, ay - ts * 0.25); ctx.lineTo(ax + ts * 0.68, ay - ts * 0.25);
        ctx.lineTo(ax + ts * 0.42, ay + ts * 0.12); ctx.lineTo(ax + ts * 0.58, ay + ts * 0.42);
        ctx.lineTo(ax - ts * 0.58, ay + ts * 0.42); ctx.lineTo(ax - ts * 0.42, ay + ts * 0.12);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else if (bId === 'moon') {
        // Kat 20: Giant inlaid Eclipse Disk on the floor — closes into shadow when Tutulmuş Rahibe hits Phase 2!
        const priestess = state.enemies.find((en) => en.kind === 'eclipsed_priestess' && en.hp > 0);
        const closed = (priestess?.bossPhase ?? 1) >= 2;
        ctx.fillStyle = closed ? 'rgba(10, 8, 22, 0.72)' : 'rgba(242, 210, 122, 0.24)';
        ctx.strokeStyle = closed ? '#b878ff' : '#ffe285'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(ax, ay, ts * 1.48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (!closed) {
          ctx.fillStyle = 'rgba(16, 14, 34, 0.52)';
          ctx.beginPath(); ctx.arc(ax + ts * 0.42, ay, ts * 1.15, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.strokeStyle = 'rgba(255, 226, 133, 0.45)'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(ax, ay, ts * 1.25, 0, Math.PI * 2); ctx.stroke();
        }
      } else {
        // Kat 25: Haunting pale mirror copy of Floor 1's starting chamber threshold & memory sigil!
        ctx.strokeStyle = 'rgba(168, 232, 255, 0.42)'; ctx.lineWidth = 1.8;
        ctx.strokeRect(ax - ts * 1.65, ay - ts * 1.35, ts * 3.3, ts * 2.7);
        ctx.fillStyle = 'rgba(126, 214, 245, 0.10)';
        ctx.fillRect(ax - ts * 1.6, ay - ts * 1.3, ts * 3.2, ts * 2.6);
        ctx.strokeStyle = 'rgba(255, 232, 156, 0.36)'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(ax, ay, ts * 0.65, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }

    // 10. Aşama: 9 Yeni Oda Türü Etkileşimli Nesne Çizimleri (Lahit, Vana, Eritme Ocağı, Ayna, Anı Sunağı, Kürsü, Esir, Terazi, Çöken Zemin!)
    for (const prop of f.roomProps ?? []) {
      const idx = prop.y * f.width + prop.x;
      if (f.explored[idx] !== 1) continue;
      const vis = f.visible[idx] === 1;
      const [px, py] = tileToCss(prop.x, prop.y);
      const ts = this.tileCssPx;
      ctx.save();
      if (!vis) ctx.globalAlpha = 0.42;
      if (prop.kind === 'crumble') {
        if (prop.crumbleTimer === -1) {
          // Collapsed dark chasm rubble
          ctx.fillStyle = '#070910';
          ctx.beginPath(); ctx.ellipse(px + ts * 0.5, py + ts * 0.56, ts * 0.38, ts * 0.28, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#384159'; ctx.lineWidth = 1.6; ctx.stroke();
        } else {
          const warn = (prop.crumbleTimer ?? 0) > 0;
          ctx.strokeStyle = warn ? '#ff8a3d' : '#1b2030';
          ctx.lineWidth = warn ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.moveTo(px + ts * 0.18, py + ts * 0.28); ctx.lineTo(px + ts * 0.48, py + ts * 0.52); ctx.lineTo(px + ts * 0.82, py + ts * 0.36);
          ctx.moveTo(px + ts * 0.48, py + ts * 0.52); ctx.lineTo(px + ts * 0.34, py + ts * 0.80);
          ctx.stroke();
          if (warn) {
            ctx.fillStyle = '#ffe082'; ctx.font = '800 10px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText(String(prop.crumbleTimer), px + ts * 0.5, py + ts * 0.45);
          }
        }
      } else if (prop.kind === 'sarcophagus') {
        ctx.fillStyle = prop.used ? '#252a38' : '#58627a';
        ctx.strokeStyle = '#090b12'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(px + ts * 0.16, py + ts * 0.14, ts * 0.68, ts * 0.72, 4); ctx.fill(); ctx.stroke();
        if (!prop.used) {
          ctx.fillStyle = '#7582a0';
          ctx.fillRect(px + ts * 0.24, py + ts * 0.22, ts * 0.52, ts * 0.56);
          if (prop.revealed) {
            ctx.strokeStyle = prop.hasReward ? '#ffe066' : '#c77dff';
            ctx.lineWidth = 2.2;
            ctx.strokeRect(px + ts * 0.22, py + ts * 0.20, ts * 0.56, ts * 0.60);
          }
        } else {
          ctx.fillStyle = '#0c0e16'; ctx.fillRect(px + ts * 0.26, py + ts * 0.24, ts * 0.48, ts * 0.52);
        }
      } else if (prop.kind === 'valve') {
        ctx.strokeStyle = prop.used ? '#5c6678' : '#d9a443'; ctx.lineWidth = 3.2;
        ctx.beginPath(); ctx.arc(px + ts * 0.5, py + ts * 0.5, ts * 0.28, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(px + ts * 0.24, py + ts * 0.5); ctx.lineTo(px + ts * 0.76, py + ts * 0.5);
        ctx.moveTo(px + ts * 0.5, py + ts * 0.24); ctx.lineTo(px + ts * 0.5, py + ts * 0.76);
        ctx.stroke();
      } else if (prop.kind === 'smelter') {
        ctx.fillStyle = '#2d2428'; ctx.strokeStyle = '#090b12'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.roundRect(px + ts * 0.14, py + ts * 0.20, ts * 0.72, ts * 0.64, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = prop.used ? '#4d464a' : '#ff7b24';
        ctx.beginPath(); ctx.ellipse(px + ts * 0.5, py + ts * 0.46, ts * 0.24, ts * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      } else if (prop.kind === 'mirror_panel') {
        ctx.strokeStyle = '#9cf5ff'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(px + ts * 0.2, py + ts * 0.78); ctx.lineTo(px + ts * 0.8, py + ts * 0.22); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(px + ts * 0.24, py + ts * 0.72); ctx.lineTo(px + ts * 0.74, py + ts * 0.22); ctx.stroke();
      } else if (prop.kind === 'memory_altar') {
        ctx.fillStyle = '#2b3959'; ctx.strokeStyle = prop.used ? '#526080' : '#7ef4ff'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(px + ts * 0.5, py + ts * 0.52, ts * 0.30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (!prop.used) {
          ctx.fillStyle = '#ffe89c';
          ctx.beginPath(); ctx.arc(px + ts * 0.5, py + ts * 0.52, ts * 0.10, 0, Math.PI * 2); ctx.fill();
        }
      } else if (prop.kind === 'lectern') {
        ctx.fillStyle = '#5c3c20'; ctx.strokeStyle = '#090b12'; ctx.lineWidth = 2;
        ctx.fillRect(px + ts * 0.36, py + ts * 0.46, ts * 0.28, ts * 0.38);
        ctx.fillStyle = prop.used ? '#424757' : '#d9a443';
        ctx.fillRect(px + ts * 0.22, py + ts * 0.28, ts * 0.56, ts * 0.22); ctx.strokeRect(px + ts * 0.22, py + ts * 0.28, ts * 0.56, ts * 0.22);
      } else if (prop.kind === 'prisoner') {
        if (!prop.used) {
          ctx.fillStyle = '#6b7896'; ctx.strokeStyle = '#090b12'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px + ts * 0.5, py + ts * 0.38, ts * 0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.roundRect(px + ts * 0.32, py + ts * 0.52, ts * 0.36, ts * 0.32, 4); ctx.fill(); ctx.stroke();
          // Iron cell bars across front!
          ctx.strokeStyle = '#9aa8bf'; ctx.lineWidth = 2;
          for (const bx of [0.25, 0.50, 0.75]) {
            ctx.beginPath(); ctx.moveTo(px + ts * bx, py + ts * 0.18); ctx.lineTo(px + ts * bx, py + ts * 0.86); ctx.stroke();
          }
        }
      } else if (prop.kind === 'scales') {
        ctx.strokeStyle = prop.used ? '#5c6678' : '#f2be54'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px + ts * 0.5, py + ts * 0.24); ctx.lineTo(px + ts * 0.5, py + ts * 0.80);
        ctx.moveTo(px + ts * 0.20, py + ts * 0.34); ctx.lineTo(px + ts * 0.80, py + ts * 0.34);
        ctx.stroke();
        ctx.fillStyle = prop.used ? '#475063' : '#ffe285';
        ctx.beginPath(); ctx.arc(px + ts * 0.22, py + ts * 0.52, ts * 0.11, 0, Math.PI); ctx.fill();
        ctx.beginPath(); ctx.arc(px + ts * 0.78, py + ts * 0.52, ts * 0.11, 0, Math.PI); ctx.fill();
      }
      ctx.restore();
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

    // Dying enemy animations (2.2 + 2.3): wait until impact frame, then play bespoke per-monster death & leave floor remnant!
    for (let i = this.dyingGhosts.length - 1; i >= 0; i--) {
      const dg = this.dyingGhosts[i];
      dg.age += rawDt;
      if (dg.age >= dg.duration) {
        this.deathRemnants.push({
          x: dg.x,
          y: dg.y,
          kind: dg.kind,
          burned: dg.burned,
          turnCreated: state.turn,
          fadeAge: 0,
          fading: false,
        });
        this.dyingGhosts.splice(i, 1);
        continue;
      }
      const hitDone = dg.age >= dg.impactTime;
      if (!hitDone) {
        drawEntityAt(dg.x, dg.y, (c) =>
          drawMonsterCraft(c, dg.kind, t, {
            facing: dg.facing,
            awakened: dg.kind === 'statue' || dg.kind === 'duelist' || dg.kind === 'duelist_archer',
          })
        );
      } else {
        if (!dg.deathBurstPlayed) {
          dg.deathBurstPlayed = true;
          sfx.monsterDieByKind(dg.kind);
          const mat = this.getEnemyMaterial(dg.kind, dg.burned);
          this.spawnMaterialBurst(dg.x + 0.5, dg.y + 0.5, mat, dg.kind === 'warden' || dg.kind === 'statue' ? 14 : 10, undefined, dg.recoilX, dg.recoilY);
          if (dg.burned) {
            this.spawnMaterialBurst(dg.x + 0.5, dg.y + 0.45, 'ash', 8);
          }
        }
        const dp = Math.min(1, (dg.age - dg.impactTime) / Math.max(0.05, dg.duration - dg.impactTime));
        const recFade = Math.min(1, dp * 2.4);
        const rx = dg.recoilX * (1 - recFade * 0.55);
        const ry = dg.recoilY * (1 - recFade * 0.55);
        drawEntityAt(dg.x + rx, dg.y + ry, (c) =>
          drawMonsterDeath(c, dg.kind, dp, {
            facing: dg.facing, burned: dg.burned, remembered: dg.remembered,
            heroGear: dg.kind === 'memory_self' ? this.getHeroVisualGear(state) : undefined,
          })
        );
      }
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
      frozenTurns: number,
      freezeRise = 1
    ) => {
      const ts = this.tileCssPx;
      ctx.save();
      if (frozenTurns > 0) {
        // Faceted 3D-style Solid Ice Block climbing bottom-to-top once the ice shard lands!
        const cx = ex + ts * 0.5;
        const top = ey - ts * 0.12;
        const bot = ey + ts * 0.96;
        const hw = ts * 0.44;
        const riseEased = 1 - Math.pow(1 - Math.max(0.05, Math.min(1, freezeRise)), 2);
        const curTop = bot - (bot - top) * riseEased;
        if (riseEased < 0.99) {
          ctx.beginPath();
          ctx.rect(ex - ts * 0.2, curTop - 2, ts * 1.4, bot - curTop + 6);
          ctx.clip();
        }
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

    // 4.5 Mechanical Floor Trap Animations (plate sinks -> steel spikes shoot out & hold -> retract!)
    for (let i = this.floorTraps.length - 1; i >= 0; i--) {
      const ft = this.floorTraps[i];
      ft.age += rawDt;
      if (ft.age >= ft.duration) { this.floorTraps.splice(i, 1); continue; }
      const p = ft.age / ft.duration;
      const [fx, fy] = tileToCss(ft.x, ft.y);
      const ts = this.tileCssPx;
      // 3-stage spike height: 0..0.16 plate clicks down -> 0.16..0.44 spikes shoot & lock -> 0.44..1.0 retract!
      const plateDip = p < 0.16 ? (p / 0.16) * 2.5 : p < 0.72 ? 2.5 : 2.5 * (1 - (p - 0.72) / 0.28);
      let spExt = 0;
      if (p >= 0.14 && p < 0.34) {
        const u = (p - 0.14) / 0.20;
        spExt = u * u * 1.08;
      } else if (p >= 0.34 && p < 0.62) {
        spExt = 1.0;
      } else if (p >= 0.62) {
        const u = (p - 0.62) / 0.38;
        spExt = Math.max(0, 1 - u * u);
      }
      ctx.save();
      ctx.fillStyle = 'rgba(7, 9, 16, 0.78)';
      ctx.fillRect(fx + ts * 0.16, fy + ts * 0.16 + plateDip, ts * 0.68, ts * 0.68);
      ctx.strokeStyle = '#4e5b78';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(fx + ts * 0.16, fy + ts * 0.16 + plateDip, ts * 0.68, ts * 0.68);
      if (spExt > 0.02) {
        const fullH = ts * 0.44;
        const curH = fullH * spExt;
        for (const [ox, oy] of [[0.28, 0.34], [0.72, 0.34], [0.50, 0.54], [0.28, 0.74], [0.72, 0.74]]) {
          const bx = fx + ts * ox;
          const by = fy + ts * oy;
          ctx.fillStyle = '#dce8f8';
          ctx.beginPath(); ctx.moveTo(bx - 3, by); ctx.lineTo(bx, by - curH); ctx.lineTo(bx + 1, by); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#5a6882';
          ctx.beginPath(); ctx.moveTo(bx, by - curH); ctx.lineTo(bx + 3, by); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
    }

    // 4.4 Dawn Seal (Şafak Mührü): 8-pointed golden geometric floor seal draws, gleams & dissolves!
    for (let i = this.lightSeals.length - 1; i >= 0; i--) {
      const ls = this.lightSeals[i];
      ls.age += rawDt;
      if (ls.age >= ls.duration) { this.lightSeals.splice(i, 1); continue; }
      const p = ls.age / ls.duration;
      const [lx, ly] = tileToCss(ls.x + 0.5, ls.y + 0.5);
      const maxR = this.tileCssPx * 0.72;
      const grow = p < 0.28 ? 1 - Math.pow(1 - p / 0.28, 2) : 1;
      const alpha = p < 0.20 ? p / 0.20 : p < 0.65 ? 1 : Math.max(0, 1 - (p - 0.65) / 0.35);
      const r = maxR * (0.45 + grow * 0.55);
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(p * 0.45);
      ctx.globalAlpha = alpha;
      // Soft radiant golden disc
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.15);
      g.addColorStop(0, 'rgba(255, 248, 198, 0.55)');
      g.addColorStop(0.55, 'rgba(255, 214, 96, 0.24)');
      g.addColorStop(1, 'rgba(255, 214, 96, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2); ctx.fill();
      // Outer & inner sacred geometric circles
      ctx.strokeStyle = '#ffe994';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2); ctx.stroke();
      // 8-pointed star seal (two rotated squares) — crisp even in monochrome!
      ctx.strokeStyle = '#fff7d4';
      ctx.lineWidth = 1.8;
      for (const rot of [0, Math.PI / 4]) {
        ctx.save();
        ctx.rotate(rot);
        const s = r * 0.70;
        ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.restore();
      }
      ctx.restore();
    }

    // Helper to draw 3 crisp orbiting stun stars above any dazed entity (4.5)!
    const drawStunOrbitStars = (cx: number, cy: number) => {
      ctx.save();
      for (let si = 0; si < 3; si++) {
        const ang = t * 5.2 + (si * Math.PI * 2) / 3;
        const sx = cx + Math.cos(ang) * 13;
        const sy = cy + Math.sin(ang) * 4.5;
        const sz = 2.6 + (Math.sin(ang) + 1) * 0.85;
        ctx.fillStyle = '#090b12';
        ctx.beginPath(); ctx.arc(sx, sy, sz + 1.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = si === 0 ? '#fff5ad' : '#ffd24d';
        ctx.beginPath();
        ctx.moveTo(sx, sy - sz * 1.35);
        ctx.lineTo(sx + sz * 0.45, sy - sz * 0.45);
        ctx.lineTo(sx + sz * 1.35, sy);
        ctx.lineTo(sx + sz * 0.45, sy + sz * 0.45);
        ctx.lineTo(sx, sy + sz * 1.35);
        ctx.lineTo(sx - sz * 0.45, sy + sz * 0.45);
        ctx.lineTo(sx - sz * 1.35, sy);
        ctx.lineTo(sx - sz * 0.45, sy - sz * 0.45);
        ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    };

    // 5.4 Light-aware directional ground shadow helper (casts short soft shadow AWAY from nearest torch/moon/lantern!)
    const visibleLights: Array<{ x: number; y: number }> = [{ x: this.heroVisX + 0.5, y: this.heroVisY + 0.5 }];
    for (const torch of f.torches) {
      if (f.visible[torch.y * f.width + torch.x] === 1) visibleLights.push({ x: torch.x + 0.5, y: torch.y + 0.5 });
    }
    for (const sh of f.moonShafts) {
      if (f.visible[sh.y * f.width + sh.x] === 1) visibleLights.push({ x: sh.x + 0.5, y: sh.y + 0.5 });
    }
    const drawDirectionalShadow = (wx: number, wy: number, scaleR = 1) => {
      let bestX = wx, bestY = wy - 1, bestD = 999;
      for (const l of visibleLights) {
        const d = Math.hypot(wx + 0.5 - l.x, wy + 0.5 - l.y);
        if (d > 0.15 && d < bestD) { bestD = d; bestX = l.x; bestY = l.y; }
      }
      const dx = (wx + 0.5) - bestX;
      const dy = (wy + 0.5) - bestY;
      const len = Math.hypot(dx, dy) || 1;
      const push = Math.min(7, 2.5 + bestD * 0.7);
      const [sx, sy] = tileToCss(wx + 0.5, wy + 0.86);
      ctx.save();
      ctx.fillStyle = 'rgba(4, 6, 14, 0.34)';
      ctx.beginPath();
      ctx.ellipse(
        sx + (dx / len) * push,
        sy + (dy / len) * push * 0.45,
        this.tileCssPx * 0.36 * scaleR,
        this.tileCssPx * 0.14 * scaleR,
        0, 0, Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    };

    // 7.1 Traveling Merchant NPC (warm lantern trader on odd floors >= 3!)
    if (f.merchant && f.explored[f.merchant.y * f.width + f.merchant.x] === 1) {
      const mVis = f.visible[f.merchant.y * f.width + f.merchant.x] === 1;
      ctx.save();
      if (!mVis) ctx.globalAlpha = 0.45;
      drawEntityAt(f.merchant.x, f.merchant.y, (c) => drawMerchantCraft(c, t));
      if (mVis) {
        const [mx, my] = tileToCss(f.merchant.x + 0.5, f.merchant.y - 0.14);
        ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b12';
        ctx.fillText('TÜCCAR', mx + 1, my + 1);
        ctx.fillStyle = '#ffe082';
        ctx.fillText('TÜCCAR', mx, my);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }

    // Visible Monsters (feet planted on tile — displayed HP/status/position wait for projectile/attack impact!)
    const pendingSpeechBubbles: Array<{ ex: number; ey: number; angryTurns: number }> = [];
    for (const e of state.enemies) {
      if (e.hp <= 0 || f.visible[e.y * f.width + e.x] !== 1) continue;
      const v = this.enemyVis.get(e.id) ?? {
        x: e.x, y: e.y,
        shownHp: e.hp,
        shownBurn: e.burnTurns ?? 0,
        shownChill: e.chillTurns ?? 0,
        shownFrozen: e.frozenTurns ?? 0,
        freezeRise: (e.frozenTurns ?? 0) > 0 ? 1 : 0,
        shownStun: e.stunTurns ?? 0,
        holdPosTimer: 0, holdStatusTimer: 0,
        walkTimer: 0, walkDuration: 0.16,
        castTimer: 0, castDuration: 0.20,
        lunge: null, recoilX: 0, recoilY: 0,
        squashX: 1, squashY: 1, flash: 0, wobble: 0,
      };
      v.remembered = e.rememberedHit;
      const mAtkPhase = v.lunge ? Math.min(1, v.lunge.age / v.lunge.duration) : 0;
      const mWalkPhase = v.walkTimer > 0 ? Math.max(0, Math.min(1, 1 - v.walkTimer / Math.max(0.05, v.walkDuration))) : 0;
      const mCastPhase = v.castTimer > 0 ? Math.max(0, Math.min(1, 1 - v.castTimer / Math.max(0.05, v.castDuration))) : 0;
      const isAngryDuelist = e.kind === 'duelist' && !!e.passiveUntilHit && (e.angryTurns ?? 0) > 0;
      const angerShakeX = isAngryDuelist ? Math.sin(t * 42) * 0.055 : 0;
      const hop = isAngryDuelist ? Math.abs(Math.sin(t * 14)) * 3.8 : 0;
      // Stack offset when multiple enemies overlap inside a Vortex center!
      const sameTileGroup = state.enemies.filter((o) => o.hp > 0 && o.x === e.x && o.y === e.y);
      const stackIdx = sameTileGroup.length > 1 ? sameTileGroup.findIndex((o) => o.id === e.id) : 0;
      const stackOffX = sameTileGroup.length > 1 ? (stackIdx - (sameTileGroup.length - 1) / 2) * 0.18 : 0;
      // Water Prison float elevation (lifts trapped enemy inside water bubble!)
      const wpLift = (e.waterPrisonTurns ?? 0) > 0 ? (-0.22 + Math.sin(t * 4.2 + e.id) * 0.05) : 0;
      const drawRecX = (e.kind === 'dummy' ? 0 : v.recoilX) + stackOffX;
      const drawRecY = (e.kind === 'dummy' ? 0 : v.recoilY) + wpLift;
      const isAlly = !!(e.dominatedByHero || e.summonedServant || (e.allyTurns && e.allyTurns > 0));
      if (isAlly) {
        // Distinct luminous emerald/violet ally ring under feet so allies are immediately recognizable!
        const [ax, ay] = tileToCss(v.x + drawRecX, v.y + v.recoilY);
        const ts = this.tileCssPx;
        ctx.save();
        ctx.strokeStyle = e.summonedServant ? 'rgba(186, 128, 255, 0.88)' : 'rgba(94, 242, 164, 0.88)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(ax + ts * 0.5, ay + ts * 0.84, ts * 0.36, ts * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawDirectionalShadow(v.x + drawRecX, v.y + (e.kind === 'dummy' ? 0 : v.recoilY), e.kind === 'chain_warden' ? 1.42 : e.kind === 'warden' ? 1.25 : e.kind === 'cistern_crab' ? 1.2 : e.kind === 'rat' ? 0.78 : e.kind === 'crypt_bat' || e.kind === 'moon_moth' ? 0.62 : 1);
      drawEntityAt(v.x + drawRecX + angerShakeX, v.y + drawRecY, (c) => {
        if (Math.abs(v.squashX - 1) > 0.01 || Math.abs(v.squashY - 1) > 0.01) {
          c.translate(50, 90);
          c.scale(v.squashX, v.squashY);
          c.translate(-50, -90);
        }
        drawMonsterCraft(c, e.kind, t, {
          flash: v.flash > 0,
          charging: e.charging,
          sleeping: e.state === 'sleeping' && !e.passiveUntilHit && e.kind !== 'dummy',
          awakened: ((e.kind === 'statue' || e.kind === 'duelist' || e.kind === 'duelist_archer') && !e.passiveUntilHit) || isAngryDuelist,
          facing: e.facing ?? (state.hero.x >= e.x ? 1 : -1),
          hop,
          walkPhase: mWalkPhase,
          attackPhase: mAtkPhase,
          castPhase: mCastPhase,
          stunned: v.shownStun > 0,
          wobble: v.wobble,
          eliteMod: e.eliteMod,
          aiming: e.aimTargetX !== undefined,
          channeling: (e.ritualTurns ?? 0) > 0,
          bossPhase: e.bossPhase,
          bossSpinning: (e.bossSpinTurns ?? 0) > 0,
          submerged: e.submerged,
          soaked: e.soaked,
          inMoonbeam: e.kind === 'moon_monk' && (f.moonShafts ?? []).some((m) => Math.max(Math.abs(m.x - e.x), Math.abs(m.y - e.y)) <= 1),
          shell: (e.shellTurns ?? 0) > 0,
          remembered: e.rememberedHit,
          heroGear: e.kind === 'memory_self' ? this.getHeroVisualGear(state) : undefined,
        });
      });

      const [ex, ey] = tileToCss(v.x + drawRecX + angerShakeX, v.y + drawRecY);
      drawEntityStatusOverlay(ex, ey, v.shownBurn, v.shownChill, v.shownFrozen, v.freezeRise);

      // New Elemental & Control Status Overlays on Enemy!
      {
        const ts = this.tileCssPx;
        // 1. SU HAPSİ: Translucent shimmering floating Water Bubble encasing the lifted enemy!
        if ((e.waterPrisonTurns ?? 0) > 0) {
          ctx.save();
          const bcx = ex + ts * 0.5;
          const bcy = ey + ts * 0.48;
          const brad = ts * 0.52 + Math.sin(t * 5 + e.id) * 1.4;
          const bg = ctx.createRadialGradient(bcx - brad * 0.3, bcy - brad * 0.3, 2, bcx, bcy, brad);
          bg.addColorStop(0, 'rgba(225, 252, 255, 0.55)');
          bg.addColorStop(0.55, 'rgba(64, 198, 255, 0.32)');
          bg.addColorStop(1, 'rgba(20, 128, 210, 0.62)');
          ctx.fillStyle = bg;
          ctx.beginPath(); ctx.arc(bcx, bcy, brad, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(186, 245, 255, 0.92)';
          ctx.lineWidth = 2.2;
          ctx.stroke();
          // Glossy bubble specular arc + rising tiny bubbles
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(bcx, bcy, brad * 0.76, -2.4, -1.65); ctx.stroke();
          for (let bi = 0; bi < 3; bi++) {
            const by = bcy + brad * 0.6 - (((t * 24 + bi * 13 + e.id * 5) % (brad * 1.2)));
            const bx = bcx + Math.sin(t * 4 + bi * 2) * brad * 0.42;
            ctx.fillStyle = 'rgba(230, 252, 255, 0.82)';
            ctx.beginPath(); ctx.arc(bx, by, 1.8, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
        // 2. ISLAKLIK (WET): Clear animated dripping water droplets + cyan sheen (+25% Water dmg)!
        if ((e.wetTurns ?? 0) > 0 && (e.waterPrisonTurns ?? 0) <= 0) {
          ctx.save();
          ctx.fillStyle = 'rgba(92, 214, 255, 0.92)';
          ctx.strokeStyle = 'rgba(220, 250, 255, 0.85)';
          ctx.lineWidth = 1;
          for (let di = 0; di < 4; di++) {
            const dropP = (t * 1.65 + di * 0.27 + e.id * 0.13) % 1;
            const dxp = ex + ts * (0.24 + di * 0.18);
            const dyp = ey + ts * (0.18 + dropP * 0.68);
            ctx.globalAlpha = dropP < 0.15 ? dropP / 0.15 : dropP > 0.8 ? (1 - dropP) / 0.2 : 0.92;
            ctx.beginPath();
            ctx.moveTo(dxp, dyp - 4.2);
            ctx.quadraticCurveTo(dxp + 3.0, dyp + 0.5, dxp, dyp + 2.8);
            ctx.quadraticCurveTo(dxp - 3.0, dyp + 0.5, dxp, dyp - 4.2);
            ctx.fill(); ctx.stroke();
          }
          ctx.restore();
        }
        // 3. ŞAŞKINLIK (CONFUSED): Orbiting golden stars + floating '?' glyphs over head!
        if ((e.confusedTurns ?? 0) > 0) {
          ctx.save();
          const cx = ex + ts * 0.5;
          const cy = ey + ts * 0.04;
          ctx.font = 'bold 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          for (let qi = 0; qi < 2; qi++) {
            const ang = t * 4.4 + qi * Math.PI;
            const qx = cx + Math.cos(ang) * ts * 0.28;
            const qy = cy + Math.sin(ang) * ts * 0.10 - 2;
            ctx.fillStyle = '#090b12';
            ctx.fillText('?', qx + 1, qy + 1);
            ctx.fillStyle = qi === 0 ? '#ffe566' : '#9bf5d8';
            ctx.fillText('?', qx, qy);
          }
          // Orbiting dizzy spiral ring
          ctx.strokeStyle = 'rgba(255, 229, 102, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(cx, cy - 1, ts * 0.26, ts * 0.08, Math.sin(t * 3) * 0.2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // 4. KÖRLÜK (BLIND): Blinding radiant cross-halo pulsing over enemy head!
        if ((e.blindTurns ?? 0) > 0) {
          ctx.save();
          const cx = ex + ts * 0.5;
          const cy = ey + ts * 0.14;
          const bp = 0.6 + 0.4 * Math.sin(t * 10);
          ctx.fillStyle = `rgba(255, 248, 196, ${(0.85 * bp).toFixed(2)})`;
          ctx.strokeStyle = '#141022';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.26, ts * 0.10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = '#ff6b4a';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(cx - 6, cy - 4); ctx.lineTo(cx + 6, cy + 4);
          ctx.moveTo(cx + 6, cy - 4); ctx.lineTo(cx - 6, cy + 4);
          ctx.stroke();
          ctx.restore();
        }
        // 5. YAVAŞLAMA (SLOWED): Swirling pale turquoise wind rings around ankles!
        if ((e.slowedTurns ?? 0) > 0) {
          ctx.save();
          ctx.strokeStyle = 'rgba(155, 245, 216, 0.65)';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(ex + ts * 0.5, ey + ts * 0.82, ts * 0.34, ts * 0.12, 0, t * 3, t * 3 + Math.PI * 1.35);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 24. Visible Growing Elemental Spell Telegraph in Enemy/Boss Hands (pendingSpell / charging)!
      if (e.pendingSpell || (e.charging && (e.kind === 'eclipsed_priestess' || e.kind === 'cistern_mother' || e.kind === 'memory_self' || e.kind === 'wraith' || e.kind === 'grave_priest'))) {
        const pElem: MagicElement = e.pendingSpell?.element
          ?? (e.kind === 'cistern_mother' ? 'water' : e.kind === 'eclipsed_priestess' ? ((e.bossPhase ?? 1) === 1 ? 'light' : 'dark') : 'dark');
        const pPal: Record<MagicElement, [string, string]> = {
          fire:  ['#fff0a6', '#ff6c2c'],
          water: ['#e8fcff', '#48caff'],
          earth: ['#f2d9a2', '#b88446'],
          air:   ['#ebfff7', '#6be8c8'],
          electric: ['#ffffff', '#5ee6ff'],
          light: ['#fffce0', '#ffd85c'],
          dark:  ['#ecd4ff', '#9c52f2'],
        };
        const [cCore, cGlow] = pPal[pElem];
        const ts = this.tileCssPx;
        const pulse = 0.72 + 0.28 * Math.sin(t * 10);
        const sideDir = (e.facing ?? 1);
        const handPositions: Array<[number, number]> = [
          [ex + ts * (0.5 + sideDir * 0.26), ey + ts * 0.36],
          [ex + ts * (0.5 - sideDir * 0.22), ey + ts * 0.40],
        ];
        ctx.save();
        for (let hi = 0; hi < handPositions.length; hi++) {
          const [hx, hy] = handPositions[hi];
          const rad = ts * (0.14 + 0.05 * pulse);
          const cg = ctx.createRadialGradient(hx, hy, 1, hx, hy, rad * 1.9);
          cg.addColorStop(0, cCore);
          cg.addColorStop(0.45, cGlow);
          cg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = cg;
          ctx.beginPath(); ctx.arc(hx, hy, rad * 1.9, 0, Math.PI * 2); ctx.fill();
          for (let mi = 0; mi < 3; mi++) {
            const ang = t * (5.5 + hi) + mi * 2.1;
            const dist = rad * (1.25 - 0.35 * ((t * 2 + mi * 0.33) % 1));
            ctx.fillStyle = cCore;
            ctx.beginPath();
            ctx.arc(hx + Math.cos(ang) * dist, hy + Math.sin(ang) * dist, 1.8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Queue Duelist swearing bubble to draw AFTER all enemies & Hero so nothing ever overlaps/hides it!
      if (isAngryDuelist) {
        pendingSpeechBubbles.push({ ex, ey, angryTurns: e.angryTurns ?? 0 });
      }
      // Do NOT show 'zZ' over dormant passive Forge Statues or Training Dummies
      if (e.state === 'sleeping' && !e.passiveUntilHit && e.kind !== 'dummy') {
        ctx.fillStyle = '#8ef5ff';
        ctx.font = 'bold 11px monospace';
        ctx.fillText('zZ', ex + this.tileCssPx - 14, ey + 6 - Math.sin(t * 3) * 2);
      } else if (v.shownStun > 0) {
        drawStunOrbitStars(ex + this.tileCssPx / 2, ey - 1);
      } else if (e.charging) {
        ctx.fillStyle = '#ff4268';
        ctx.font = 'bold 13px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', ex + this.tileCssPx / 2, ey - 2);
        ctx.textAlign = 'left';
      }
      if (e.kind !== 'dummy' && v.shownHp < e.maxHp) {
        const bw = this.tileCssPx - 10;
        ctx.fillStyle = '#090b12';
        ctx.fillRect(ex + 5, ey - 5, bw, 5);
        ctx.fillStyle = '#e03e5e';
        ctx.fillRect(ex + 6, ey - 4, Math.max(2, (bw - 2) * (Math.max(0, v.shownHp) / e.maxHp)), 3);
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

    // Modular Hero (feet stay firmly planted on tile during all attacks — ZERO tile sliding!)
    if (state.alive) {
      const heroGear = this.getHeroVisualGear(state);
      let atkPhase = 0;
      let spearThrust: { phase: number; dx: number; dy: number } | undefined;
      if (this.heroAttackAnim) {
        const rawP = Math.min(1, this.heroAttackAnim.age / this.heroAttackAnim.duration);
        if (this.heroAttackAnim.isSpear) {
          spearThrust = {
            phase: rawP,
            dx: this.heroAttackAnim.rawDx ?? (state.hero.facing ?? 1),
            dy: this.heroAttackAnim.rawDy ?? 0,
          };
        } else {
          atkPhase = rawP;
        }
      }
      const walkFrame: 0 | 1 | 2 = this.heroWalkTimer > 0 ? (this.heroStepToggle as 1 | 2) : 0;
      const interPhase = this.heroInteractTimer > 0 ? 1 - this.heroInteractTimer / 0.24 : 0;
      const searchPhase = this.heroSearchTimer > 0 ? 1 - this.heroSearchTimer / 0.56 : 0;
      const bowPhase = this.heroBowTimer > 0 ? 1 - this.heroBowTimer / 0.30 : 0;

      const breathOffset = this.heroBreathTimer > 0
        ? -Math.sin((1 - this.heroBreathTimer / 0.42) * Math.PI) * 0.045
        : 0;
      const stairsDescP = this.stairsIris?.mode === 'descend'
        ? Math.min(1, this.stairsIris.age / this.stairsIris.duration)
        : 0;
      const heroStunSway = (state.hero.stunTurns ?? 0) > 0 ? Math.sin(t * 7.5) * 0.075 : 0;

      if (stairsDescP < 0.32) drawDirectionalShadow(this.heroVisX + this.heroRecoilX, this.heroVisY + this.heroRecoilY, Math.max(0, 1 - stairsDescP * 3.1));
      drawEntityAt(this.heroVisX + this.heroRecoilX, this.heroVisY + this.heroRecoilY + breathOffset, (c) => {
        if (stairsDescP > 0) {
          // True 2.5D Stairwell Descent: hero turns into the stairwell and steps downward
          // while progressively clipped by the stone stairwell rim!
          const stepU = Math.max(0, (stairsDescP - 0.20) / 0.80);
          const stepDrop = stepU * 68 + Math.abs(Math.sin(stepU * Math.PI * 3)) * 2.8;
          const depthScale = 1 - stepU * 0.16;
          c.beginPath();
          c.rect(-24, -24, 148, 115);
          c.clip();
          c.translate(50, 90);
          c.translate(0, stepDrop);
          c.scale(depthScale, depthScale);
          c.translate(-50, -90);
          if (stepU > 0.55) {
            c.globalAlpha = Math.max(0.12, 1 - (stepU - 0.55) / 0.48);
          }
        }
        if (heroStunSway !== 0) {
          c.translate(50, 88); c.rotate(heroStunSway); c.translate(-50, -88);
        }
        const heroDrawFacing: 1 | -1 = activeChestHeroDir && activeChestHeroDir.dx !== 0
          ? (activeChestHeroDir.dx > 0 ? 1 : -1)
          : (state.hero.facing ?? 1);
        const heroInLightZone = (f.lightZones ?? []).some(
          (z) => state.hero.x >= z.cx - 1 && state.hero.x <= z.cx + 2 && state.hero.y >= z.cy - 1 && state.hero.y <= z.cy + 2 && hasLineOfSight(f, z.cx, z.cy, state.hero.x, state.hero.y)
        );
        const activeCastOpt = state.hero.casting
          ? { phase: 0.25 + 0.16 * Math.sin(t * 7), element: state.hero.casting.element }
          : (this.heroCastAnim ? { phase: Math.min(1, this.heroCastAnim.age / this.heroCastAnim.duration), element: this.heroCastAnim.element } : undefined);
        drawHeroModular(c, heroGear, t, {
          flash: this.heroFlashTimer > 0,
          invisible: state.hero.invisibleTurns > 0,
          facing: heroDrawFacing,
          walkFrame,
          attackPhase: atkPhase,
          spearThrust,
          interactPhase: interPhase,
          chestOpenPhase: activeChestHeroPhase,
          chestOpenDir: activeChestHeroDir,
          searchPhase,
          bowPhase,
          stairsPhase: stairsDescP,
          castSpell: activeCastOpt,
          golemForm: !!state.hero.golemForm,
          electricWeapon: (state.hero.electricWeaponTurns ?? 0) > 0,
          radiantWeapon: heroInLightZone,
        });
      });
      const [hex, hey] = tileToCss(this.heroVisX + this.heroRecoilX, this.heroVisY + this.heroRecoilY);
      drawEntityStatusOverlay(hex, hey, state.hero.burnTurns ?? 0, state.hero.chillTurns ?? 0, state.hero.frozenTurns ?? 0);
      if (state.hero.casting) {
        // Sleek Casting Progress Bar directly above hero's head!
        const cast = state.hero.casting;
        const ts = this.tileCssPx;
        const pct = Math.max(0.08, (cast.totalTurns - cast.turnsRemaining) / Math.max(1, cast.totalTurns));
        const bw = ts * 0.92;
        const bx = hex + (ts - bw) / 2;
        const by = hey - 12;
        ctx.save();
        ctx.fillStyle = 'rgba(8, 10, 18, 0.86)';
        ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
        ctx.fillStyle = '#ffe066';
        ctx.fillRect(bx, by, bw * pct, 5);
        ctx.restore();
      }
      if ((state.hero.stunTurns ?? 0) > 0) {
        drawStunOrbitStars(hex + this.tileCssPx / 2, hey - 2);
      }
      if ((state.hero.rootTurns ?? 0) > 0) {
        // Thorny dark-emerald vines coiling tightly around the hero's boots!
        const ts = this.tileCssPx;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#091f10';
        ctx.lineWidth = 4.6;
        ctx.beginPath();
        ctx.moveTo(hex + ts * 0.18, hey + ts * 0.88);
        ctx.quadraticCurveTo(hex + ts * 0.50, hey + ts * 0.72, hex + ts * 0.82, hey + ts * 0.86);
        ctx.moveTo(hex + ts * 0.22, hey + ts * 0.74);
        ctx.quadraticCurveTo(hex + ts * 0.52, hey + ts * 0.90, hex + ts * 0.78, hey + ts * 0.74);
        ctx.stroke();
        ctx.strokeStyle = '#3da658';
        ctx.lineWidth = 2.3;
        ctx.stroke();
        ctx.fillStyle = '#75e68e';
        for (const [lx, ly] of [[0.24, 0.81], [0.50, 0.79], [0.76, 0.80]]) {
          ctx.beginPath();
          ctx.ellipse(hex + ts * lx, hey + ts * ly, 3.2, 1.8, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (this.heroDeathAnim) {
      // 1.5s Hero Death Sequence (2.4): hero never vanishes abruptly!
      const hd = this.heroDeathAnim;
      if (hd.age < 0) {
        drawEntityAt(hd.x, hd.y, (c) =>
          drawHeroModular(c, hd.gear, t, { facing: hd.facing, flash: false })
        );
      } else {
        const dp = Math.min(1, hd.age / hd.duration);
        drawEntityAt(hd.x, hd.y, (c) => drawHeroDeath(c, hd.gear, dp, hd.facing));
      }
    }

    // 6.1, 6.3 & 6.5 Visible Tactical Telegraphs (Archer Aim Line, Grave Priest Ritual Tether, Boss Chain Track!)
    for (const e of state.enemies) {
      if (e.hp <= 0 || f.visible[e.y * f.width + e.x] !== 1) continue;
      // 6.1 Mahzen Okçusu Aim Line (dashed crimson-gold sightline clipped at Pillars/Doors/Walls!)
      if (e.kind === 'crypt_archer' && e.aimTargetX !== undefined && e.aimTargetY !== undefined) {
        const [x1, y1] = tileToCss(e.x + 0.5, e.y + 0.48);
        const [x2, y2] = tileToCss(e.aimTargetX + 0.5, e.aimTargetY + 0.48);
        const pulse = 0.62 + 0.32 * Math.sin(t * 10);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 84, 112, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.setLineDash([6, 4]);
        ctx.lineDashOffset = -t * 28;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.setLineDash([]);
        // Crisp target diamond on aimed tile
        ctx.strokeStyle = `rgba(255, 214, 102, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(x2, y2 - 8); ctx.lineTo(x2 + 8, y2); ctx.lineTo(x2, y2 + 8); ctx.lineTo(x2 - 8, y2);
        ctx.closePath(); ctx.stroke();
        ctx.restore();
      }
      // Köz Tazısı: atılacağı kare — üç pençe izi yanar; o kareden çekilen kurtulur
      if (e.kind === 'cinder_hound' && e.aimTargetX !== undefined && e.aimTargetY !== undefined) {
        const [cx, cy] = tileToCss(e.aimTargetX + 0.5, e.aimTargetY + 0.5);
        const s = this.tileCssPx;
        const pulse = 0.6 + 0.35 * Math.sin(t * 13);
        ctx.save();
        ctx.fillStyle = `rgba(255, 110, 40, ${(pulse * 0.22).toFixed(2)})`;
        ctx.fillRect(cx - s / 2 + 2, cy - s / 2 + 2, s - 4, s - 4);
        ctx.strokeStyle = `rgba(255, 170, 74, ${pulse.toFixed(2)})`;
        ctx.lineCap = 'round';
        ctx.lineWidth = Math.max(2, s * 0.07);
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + i * s * 0.2 + s * 0.1, cy - s * 0.27);
          ctx.quadraticCurveTo(cx + i * s * 0.2, cy, cx + i * s * 0.2 - s * 0.12, cy + s * 0.27);
          ctx.stroke();
        }
        ctx.restore();
      }
      // 6.3 Mezar Rahibi Resurrection Tether (undulating purple ritual cord to fallen skeleton!)
      if (e.kind === 'grave_priest' && (e.ritualTurns ?? 0) > 0 && e.ritualTargetX !== undefined && e.ritualTargetY !== undefined) {
        const [x1, y1] = tileToCss(e.x + 0.5, e.y + 0.34);
        const [x2, y2] = tileToCss(e.ritualTargetX + 0.5, e.ritualTargetY + 0.55);
        const dx = x2 - x1, dy = y2 - y1;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        ctx.save();
        ctx.strokeStyle = 'rgba(182, 102, 255, 0.84)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        const segs = 12;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const wave = Math.sin(u * Math.PI * 3 - t * 9) * Math.sin(u * Math.PI) * 6;
          const px = x1 + dx * u + nx * wave;
          const py = y1 + dy * u + ny * wave;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
        // 18. Rising bone-assembly sequence on target tile (femurs -> ribs -> skull lifting into place!)
        const ts = this.tileCssPx;
        const cycle = (t * 0.9) % 1;
        ctx.strokeStyle = 'rgba(218, 158, 255, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(x2, y2 + ts * 0.22, ts * 0.34, ts * 0.12, 0, 0, Math.PI * 2);
        ctx.stroke();
        // Stage 1: leg bones lift up -> Stage 2: ribcage stacks -> Stage 3: skull floats onto spine!
        const lift1 = Math.min(1, cycle * 3);
        const lift2 = Math.max(0, Math.min(1, (cycle - 0.25) * 3));
        const lift3 = Math.max(0, Math.min(1, (cycle - 0.50) * 3));
        ctx.strokeStyle = '#e8dec6'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
        // Leg bones
        ctx.beginPath();
        ctx.moveTo(x2 - 5, y2 + ts * 0.22); ctx.lineTo(x2 - 4, y2 + ts * 0.22 - 9 * lift1);
        ctx.moveTo(x2 + 5, y2 + ts * 0.22); ctx.lineTo(x2 + 4, y2 + ts * 0.22 - 9 * lift1);
        ctx.stroke();
        // Ribs gathering
        if (lift2 > 0.05) {
          ctx.globalAlpha = lift2;
          ctx.beginPath();
          ctx.moveTo(x2 - 6, y2 + ts * 0.02 - lift2 * 4); ctx.lineTo(x2 + 6, y2 + ts * 0.02 - lift2 * 4);
          ctx.moveTo(x2 - 5, y2 - ts * 0.06 - lift2 * 4); ctx.lineTo(x2 + 5, y2 - ts * 0.06 - lift2 * 4);
          ctx.stroke();
        }
        // Skull hovering into crown position
        if (lift3 > 0.05) {
          ctx.globalAlpha = lift3;
          ctx.fillStyle = '#efe7d4'; ctx.strokeStyle = '#18141f'; ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(x2, y2 - ts * 0.18 - lift3 * 4, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.restore();
      }
      // 6.5 Zincirli Gardiyan Straight 5-Tile Chain Whip Telegraph (+ golden Pillar snag highlight in Phase 2!)
      if (e.kind === 'chain_warden' && (e.bossSpinTurns ?? 0) > 0 && (e.bossWhipDx || e.bossWhipDy)) {
        const dx = e.bossWhipDx ?? 0;
        const dy = e.bossWhipDy ?? 0;
        const ts = this.tileCssPx;
        const pulse = 0.55 + 0.35 * Math.sin(t * 11);
        ctx.save();
        for (let step = 1; step <= 5; step++) {
          const tx = e.x + dx * step;
          const ty = e.y + dy * step;
          if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) break;
          const tl = f.tiles[ty * f.width + tx] as Tile;
          if (tl === Tile.Wall || tl === Tile.Void || tl === Tile.SecretDoor) break;
          const [px, py] = tileToCss(tx, ty);
          if (tl === Tile.Pillar) {
            // Pillar blocks the chain — in Phase 2 it highlights gold to hint the Pillar Snag stun!
            ctx.strokeStyle = (e.bossPhase ?? 1) === 2 ? `rgba(255, 224, 110, ${pulse.toFixed(2)})` : `rgba(190, 205, 228, 0.65)`;
            ctx.lineWidth = (e.bossPhase ?? 1) === 2 ? 2.8 : 1.8;
            ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
            break;
          }
          ctx.fillStyle = `rgba(255, 62, 92, ${(0.22 * pulse).toFixed(2)})`;
          ctx.fillRect(px + 3, py + 3, ts - 6, ts - 6);
          ctx.strokeStyle = `rgba(255, 118, 138, ${(0.72 * pulse).toFixed(2)})`;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
        }
        ctx.restore();
      }
    }

    // 6.5 Animated Boss Chain Whip Strike VFX (extends -> snaps taut -> retracts!)
    for (let i = this.chainWhips.length - 1; i >= 0; i--) {
      const cw = this.chainWhips[i];
      cw.age += rawDt;
      if (cw.age >= cw.duration) { this.chainWhips.splice(i, 1); continue; }
      const p = cw.age / cw.duration;
      const ext = p < 0.28 ? (p / 0.28) : p < 0.66 ? 1 : Math.max(0, 1 - (p - 0.66) / 0.34);
      const [x1, y1] = tileToCss(cw.x1, cw.y1);
      const [tx2, ty2] = tileToCss(cw.x2, cw.y2);
      const x2 = x1 + (tx2 - x1) * ext;
      const y2 = y1 + (ty2 - y1) * ext;
      ctx.save();
      if (cw.isRope) {
        // 12. Real braided wet hemp harpoon rope + barbed iron spearhead for Sarnıç Avcısı!
        const rAng = Math.atan2(y2 - y1, x2 - x1);
        const sag = Math.sin(p * Math.PI) * 6;
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5 + sag;
        ctx.strokeStyle = '#14110d'; ctx.lineWidth = 5.0; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
        ctx.strokeStyle = '#c2a26e'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
        ctx.strokeStyle = '#7d623b'; ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
        ctx.setLineDash([]);
        // Barbed iron harpoon tip
        ctx.translate(x2, y2); ctx.rotate(rAng);
        ctx.fillStyle = '#d4e2f2'; ctx.strokeStyle = '#090b12'; ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(8, 0); ctx.lineTo(-4, -5); ctx.lineTo(-1, 0); ctx.lineTo(-4, 5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        ctx.strokeStyle = '#090b12'; ctx.lineWidth = 7.2;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = cw.snagged ? '#ffd875' : '#c4d2e8'; ctx.lineWidth = 3.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#384152'; ctx.strokeStyle = '#090b12'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x2, y2, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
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

    // 20. Distinct Per-Element Spell Cast Starts (zero generic rings!)
    for (let i = this.spellStarts.length - 1; i >= 0; i--) {
      const ss = this.spellStarts[i];
      ss.age += rawDt;
      if (ss.age >= ss.duration) { this.spellStarts.splice(i, 1); continue; }
      const p = ss.age / ss.duration;
      const alpha = p < 0.22 ? p / 0.22 : Math.max(0, 1 - (p - 0.22) / 0.78);
      const [sx, sy] = tileToCss(ss.x, ss.y);
      const ts = this.tileCssPx;
      const ang = Math.atan2(ss.dy, ss.dx);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (ss.element === 'fire') {
        const cx = sx + Math.cos(ang) * ts * 0.26;
        const cy = sy + Math.sin(ang) * ts * 0.26 - ts * 0.06;
        for (let k = -2; k <= 2; k++) {
          const a = ang + k * 0.34;
          const len = ts * (0.18 + p * 0.28) * (1 - Math.abs(k) * 0.15);
          ctx.strokeStyle = k === 0 ? '#fff2a6' : '#ff752b';
          ctx.lineWidth = Math.max(1.2, (1 - p) * 3.2);
          ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len); ctx.stroke();
        }
      } else if (ss.element === 'water') {
        ctx.translate(sx + Math.cos(ang) * ts * 0.22, sy + Math.sin(ang) * ts * 0.22 - ts * 0.05);
        ctx.rotate(ang);
        const len = ts * (0.22 + p * 0.42);
        ctx.fillStyle = '#d9fbff'; ctx.strokeStyle = '#48caff'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(len * 0.3, -4.5); ctx.lineTo(len, 0); ctx.lineTo(len * 0.3, 4.5); ctx.closePath();
        ctx.fill(); ctx.stroke();
      } else if (ss.element === 'earth') {
        for (let k = 0; k < 4; k++) {
          const ox = (k - 1.5) * ts * 0.22;
          const oy = ts * 0.38 - Math.sin(p * Math.PI) * ts * (0.28 + (k % 2) * 0.14);
          ctx.fillStyle = k % 2 === 0 ? '#a88354' : '#7a5d3b';
          ctx.strokeStyle = '#1d1610'; ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.moveTo(sx + ox - 3.5, sy + oy + 2); ctx.lineTo(sx + ox, sy + oy - 4); ctx.lineTo(sx + ox + 4, sy + oy + 1); ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      } else if (ss.element === 'air') {
        ctx.translate(sx, sy - ts * 0.05);
        ctx.rotate(ang);
        ctx.strokeStyle = '#9bf5d8'; ctx.lineWidth = 1.8; ctx.lineCap = 'round';
        for (let k = -1; k <= 1; k += 2) {
          ctx.beginPath();
          ctx.moveTo(-ts * 0.2, k * ts * 0.24);
          ctx.quadraticCurveTo(ts * 0.12, k * ts * (0.34 - p * 0.22), ts * (0.24 + p * 0.32), k * ts * 0.06);
          ctx.stroke();
        }
      } else if (ss.element === 'light') {
        const drawFrac = Math.min(1, p * 2.2);
        const r = ts * 0.34;
        ctx.strokeStyle = '#ffe885'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx - r * drawFrac, sy); ctx.lineTo(sx + r * drawFrac, sy);
        ctx.moveTo(sx, sy - r * drawFrac); ctx.lineTo(sx, sy + r * drawFrac);
        ctx.stroke();
        ctx.strokeStyle = '#fff9d1'; ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sx - r * 0.65 * drawFrac, sy - r * 0.65 * drawFrac);
        ctx.lineTo(sx + r * 0.65 * drawFrac, sy + r * 0.65 * drawFrac);
        ctx.moveTo(sx + r * 0.65 * drawFrac, sy - r * 0.65 * drawFrac);
        ctx.lineTo(sx - r * 0.65 * drawFrac, sy + r * 0.65 * drawFrac);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#9c54f0'; ctx.lineWidth = 2.2;
        for (let k = -1; k <= 1; k++) {
          ctx.beginPath();
          ctx.moveTo(sx + k * ts * 0.26, sy + ts * 0.42);
          ctx.quadraticCurveTo(sx + k * ts * 0.18 * (1 - p), sy + ts * 0.16, sx + Math.cos(ang) * ts * 0.2, sy - ts * 0.05);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 22. Directional Air Gust Slice (Hava Darbesi): sweeping layered wind ribbons + kicked-up dust/grass motes!
    for (let i = this.airGusts.length - 1; i >= 0; i--) {
      const ag = this.airGusts[i];
      ag.age += rawDt;
      if (ag.age >= ag.duration) { this.airGusts.splice(i, 1); continue; }
      const p = ag.age / ag.duration;
      const [x1, y1] = tileToCss(ag.x1, ag.y1);
      const [x2, y2] = tileToCss(ag.x2, ag.y2);
      const dx = x2 - x1, dy = y2 - y1;
      const dist = Math.max(this.tileCssPx * 0.9, Math.hypot(dx, dy));
      const ang = Math.atan2(dy, dx);
      const alpha = p < 0.18 ? p / 0.18 : Math.max(0, 1 - (p - 0.18) / 0.82);
      ctx.save();
      ctx.translate(x1, y1);
      ctx.rotate(ang);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      for (let r = 0; r < 4; r++) {
        const laneY = (r - 1.5) * this.tileCssPx * 0.19;
        const headX = dist * Math.min(1.12, p * 1.45 - r * 0.06);
        const tailX = Math.max(0, headX - this.tileCssPx * (0.85 + (r % 2) * 0.35));
        if (headX <= tailX) continue;
        const wave = Math.sin(p * 12 + r * 1.8) * 4;
        ctx.strokeStyle = r % 2 === 0 ? '#e6fff8' : '#7ae8c8';
        ctx.lineWidth = Math.max(1.2, (1 - p * 0.5) * (r === 1 || r === 2 ? 3.0 : 2.0));
        ctx.beginPath();
        ctx.moveTo(tailX, laneY);
        ctx.quadraticCurveTo((tailX + headX) * 0.5, laneY + wave, headX, laneY - wave * 0.5);
        ctx.stroke();
      }
      const frontX = dist * Math.min(1.05, p * 1.35);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1.2, (1 - p) * 2.8);
      ctx.beginPath();
      ctx.arc(frontX - this.tileCssPx * 0.32, 0, this.tileCssPx * 0.44, -0.78, 0.78);
      ctx.stroke();
      ctx.fillStyle = 'rgba(210, 236, 224, 0.75)';
      for (let m = 0; m < 6; m++) {
        const mx = dist * ((p * 1.2 + m * 0.14) % 1.05);
        const my = Math.sin(m * 3.7 + p * 8) * this.tileCssPx * 0.36;
        ctx.fillRect(mx, my, 2.6, 1.4);
      }
      ctx.restore();
    }

    // 23. Earth Trap (Taş Kapanı): 4 jagged staggered stone spires erupting sequentially from cracked ground, holding & crumbling back!
    for (let i = this.earthTraps.length - 1; i >= 0; i--) {
      const et = this.earthTraps[i];
      et.age += rawDt;
      if (et.age >= et.duration) { this.earthTraps.splice(i, 1); continue; }
      const p = et.age / et.duration;
      const [ex, ey] = tileToCss(et.x, et.y);
      const ts = this.tileCssPx;
      ctx.save();
      const baseVis = p < 0.16 ? p / 0.16 : p > 0.74 ? Math.max(0, 1 - (p - 0.74) / 0.26) : 1;
      ctx.fillStyle = `rgba(12, 9, 6, ${(0.58 * baseVis).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(ex + ts * 0.5, ey + ts * 0.86, ts * 0.46, ts * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(180, 146, 98, ${(0.5 * baseVis).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(ex + ts * 0.12, ey + ts * 0.86); ctx.lineTo(ex + ts * 0.38, ey + ts * 0.82);
      ctx.lineTo(ex + ts * 0.64, ey + ts * 0.89); ctx.lineTo(ex + ts * 0.88, ey + ts * 0.84);
      ctx.stroke();

      const spikes: Array<{ bx: number; by: number; lean: number; hMul: number; wMul: number; delay: number; col: string; hi: string }> = [
        { bx: 0.28, by: 0.83, lean: 0.14,  hMul: 0.46, wMul: 0.13, delay: 0.00, col: '#7d6345', hi: '#bfa075' },
        { bx: 0.72, by: 0.83, lean: -0.14, hMul: 0.48, wMul: 0.13, delay: 0.05, col: '#7d6345', hi: '#bfa075' },
        { bx: 0.18, by: 0.90, lean: 0.24,  hMul: 0.56, wMul: 0.15, delay: 0.09, col: '#997a54', hi: '#dec292' },
        { bx: 0.82, by: 0.90, lean: -0.24, hMul: 0.58, wMul: 0.15, delay: 0.13, col: '#997a54', hi: '#dec292' },
      ];
      for (const sp of spikes) {
        const spP = Math.max(0, p - sp.delay);
        let rise = 0;
        if (spP < 0.18) {
          const u = spP / 0.18;
          rise = 1 - (1 - u) * (1 - u);
        } else if (p < 0.68) {
          rise = 1;
        } else {
          const u = Math.min(1, (p - 0.68) / 0.32);
          rise = Math.max(0, 1 - u * u);
        }
        if (rise <= 0.02) continue;
        const bx = ex + ts * sp.bx;
        const by = ey + ts * sp.by;
        const fh = ts * sp.hMul * rise;
        const hw = ts * sp.wMul;
        const tipX = bx + ts * sp.lean * rise;
        const tipY = by - fh;
        const notchX = (bx + tipX) * 0.5 + (sp.lean > 0 ? -hw * 0.7 : hw * 0.7);
        const notchY = by - fh * 0.56;
        ctx.fillStyle = sp.col;
        ctx.strokeStyle = '#1b1510';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.moveTo(bx - hw, by);
        ctx.lineTo(notchX, notchY);
        ctx.lineTo(tipX, tipY);
        ctx.lineTo(bx + hw * 0.75, by - fh * 0.42);
        ctx.lineTo(bx + hw, by);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = sp.hi;
        ctx.beginPath();
        ctx.moveTo(bx - hw * 0.2, by - 1);
        ctx.lineTo(tipX, tipY + 2);
        ctx.lineTo(bx + hw * 0.35, by - 1);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // 4.4 Soul Drain Tether (Ruh Sömürüsü): undulating violet spirit ribbon + glowing beads flowing from target back to hero!
    for (let i = this.soulTethers.length - 1; i >= 0; i--) {
      const st = this.soulTethers[i];
      st.age += rawDt;
      if (st.age >= st.duration) { this.soulTethers.splice(i, 1); continue; }
      const p = st.age / st.duration;
      const [x1, y1] = tileToCss(st.x1, st.y1);
      const [x2, y2] = tileToCss(st.x2, st.y2);
      const alpha = p < 0.16 ? p / 0.16 : p < 0.72 ? 1 : Math.max(0, 1 - (p - 0.72) / 0.28);
      const dx = x2 - x1, dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const waveAmp = Math.sin(p * Math.PI) * 12;
      const cpx = (x1 + x2) / 2 + nx * waveAmp * Math.sin(t * 14);
      const cpy = (y1 + y2) / 2 + ny * waveAmp * Math.sin(t * 14);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = 'rgba(145, 74, 235, 0.45)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cpx, cpy, x2, y2); ctx.stroke();
      ctx.strokeStyle = '#dcb5ff';
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cpx, cpy, x2, y2); ctx.stroke();
      // 4 glowing spirit beads streaming from target -> hero!
      for (let bi = 0; bi < 4; bi++) {
        const u = Math.max(0, Math.min(1, p * 1.45 - bi * 0.14));
        if (u <= 0 || u >= 1) continue;
        const inv = 1 - u;
        const bx = inv * inv * x1 + 2 * inv * u * cpx + u * u * x2;
        const by = inv * inv * y1 + 2 * inv * u * cpy + u * u * y2;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(bx, by, 3.6, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#a864ff'; ctx.lineWidth = 1.6; ctx.stroke();
      }
      ctx.restore();
    }

    // 4.4b Persistent Spell Fields (Tsunami Waves, Cyclone Vortices, Kutsal Aydınlık Zones) & Live Casting Telegraphs!
    {
      const ts = this.tileCssPx;
      // 1) KUTSAL AYDINLIK (4×4 golden glowing sanctum — LOS-clipped by walls!)
      for (const lz of f.lightZones ?? []) {
        ctx.save();
        const pulse = 0.72 + 0.28 * Math.sin(t * 4.5);
        for (let dy = -1; dy <= 2; dy++) {
          for (let dx = -1; dx <= 2; dx++) {
            const tx = lz.cx + dx, ty = lz.cy + dy;
            if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height || f.visible[ty * f.width + tx] !== 1) continue;
            const tt = f.tiles[ty * f.width + tx] as Tile;
            if (!isWalkableTile(tt) || tt === Tile.DoorClosed || tt === Tile.DoorFrozen) continue;
            if (!hasLineOfSight(f, lz.cx, lz.cy, tx, ty)) continue;
            const [px, py] = tileToCss(tx, ty);
            ctx.fillStyle = `rgba(255, 232, 133, ${(0.20 * pulse).toFixed(3)})`;
            ctx.fillRect(px, py, ts, ts);
            ctx.strokeStyle = `rgba(255, 234, 138, ${(0.34 * pulse).toFixed(2)})`;
            ctx.lineWidth = 1;
            ctx.strokeRect(px + 1, py + 1, ts - 2, ts - 2);
            const my = ((t * 18 + tx * 11 + ty * 17) % ts);
            ctx.fillStyle = `rgba(255, 250, 200, ${(0.72 * pulse).toFixed(2)})`;
            ctx.fillRect(px + ts * 0.45 + Math.sin(t * 3 + tx) * 4, py + ts - my, 2, 2);
          }
        }
        ctx.restore();
      }

      // 2) HORTUM (4×4 swirling translucent cyclone funnel pulling inward!)
      for (const vx of f.vortices ?? []) {
        const [cx, cy] = tileToCss(vx.cx + 0.5, vx.cy + 0.5);
        ctx.save();
        // Outer 4×4 air vortex ring
        for (let ring = 0; ring < 4; ring++) {
          const rad = ts * (0.45 + ring * 0.48);
          const rot = t * (6.8 - ring * 1.1) + ring * 1.3;
          ctx.strokeStyle = ring === 0 ? 'rgba(220, 255, 245, 0.82)' : `rgba(145, 242, 214, ${(0.52 - ring * 0.09).toFixed(2)})`;
          ctx.lineWidth = ring === 0 ? 3.2 : 2.1;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rad, rad * 0.72, 0, rot, rot + Math.PI * 1.35);
          ctx.stroke();
          ctx.beginPath();
          ctx.ellipse(cx, cy, rad * 0.88, rad * 0.62, 0, rot + Math.PI, rot + Math.PI * 2.1);
          ctx.stroke();
        }
        // Central funnel eye
        const eyeG = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.65);
        eyeG.addColorStop(0, 'rgba(230, 255, 248, 0.46)');
        eyeG.addColorStop(1, 'rgba(130, 235, 210, 0)');
        ctx.fillStyle = eyeG;
        ctx.beginPath(); ctx.arc(cx, cy, ts * 0.65, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // 3) TSUNAMİ (5×2 crashing foam-crested water wave — ONLY active unobstructed lanes!)
      for (const wv of f.tsunamis ?? []) {
        const perpX = -wv.dirY;
        const perpY = wv.dirX;
        const lanes = wv.activeLanes && wv.activeLanes.length === 5 ? wv.activeLanes : [true, true, true, true, true];
        ctx.save();
        for (let i = -2; i <= 2; i++) {
          if (!lanes[i + 2]) continue;
          for (let depthOff = 0; depthOff <= 1; depthOff++) {
            const tx = wv.frontX - wv.dirX * depthOff + perpX * i;
            const ty = wv.frontY - wv.dirY * depthOff + perpY * i;
            if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height || f.visible[ty * f.width + tx] !== 1) continue;
            const tt = f.tiles[ty * f.width + tx] as Tile;
            if (!isWalkableTile(tt) || tt === Tile.DoorClosed || tt === Tile.DoorFrozen) continue;
            const [px, py] = tileToCss(tx, ty);
            const crest = depthOff === 0 ? 1 : 0.62;
            const wg = ctx.createLinearGradient(px, py, px, py + ts);
            wg.addColorStop(0, `rgba(210, 248, 255, ${(0.88 * crest).toFixed(2)})`);
            wg.addColorStop(0.35, `rgba(56, 178, 240, ${(0.78 * crest).toFixed(2)})`);
            wg.addColorStop(1, `rgba(18, 92, 168, ${(0.72 * crest).toFixed(2)})`);
            ctx.fillStyle = wg;
            ctx.fillRect(px + 1, py + 1 - (depthOff === 0 ? 5 : 0), ts - 2, ts - 2 + (depthOff === 0 ? 5 : 0));
            if (depthOff === 0) {
              ctx.fillStyle = 'rgba(245, 253, 255, 0.92)';
              const waveBob = Math.sin(t * 14 + i * 1.4) * 2.5;
              ctx.fillRect(px + 2, py - 4 + waveBob, ts - 4, 5);
            }
          }
        }
        ctx.restore();
      }

      // 4) LIVE CASTING TELEGRAPH & PROGRESSIVE BUILD-UP ANIMATION!
      if (state.hero.casting) {
        const cast = state.hero.casting;
        const prog = Math.max(0.25, (cast.totalTurns - cast.turnsRemaining + 0.5) / Math.max(1, cast.totalTurns));
        const pulse = 0.65 + 0.35 * Math.sin(t * 11);
        ctx.save();
        for (const pt of cast.previewTiles) {
          if (pt.x < 0 || pt.y < 0 || pt.x >= f.width || pt.y >= f.height) continue;
          const [px, py] = tileToCss(pt.x, pt.y);
          if (cast.spellId === 'magma_ground') {
            // Floor visibly cracks & melts hotter each turn!
            ctx.fillStyle = `rgba(255, 86, 20, ${(0.22 + 0.38 * prog * pulse).toFixed(2)})`;
            ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
            ctx.strokeStyle = `rgba(255, 224, 102, ${(0.55 + 0.45 * prog).toFixed(2)})`;
            ctx.lineWidth = 1.6 + prog * 1.4;
            ctx.beginPath();
            ctx.moveTo(px + ts * 0.2, py + ts * 0.25);
            ctx.lineTo(px + ts * 0.52, py + ts * 0.52);
            ctx.lineTo(px + ts * 0.82, py + ts * 0.35);
            ctx.moveTo(px + ts * 0.52, py + ts * 0.52);
            ctx.lineTo(px + ts * 0.38, py + ts * 0.84);
            ctx.stroke();
          } else if (cast.spellId === 'water_prison') {
            ctx.strokeStyle = `rgba(126, 244, 255, ${(0.82 * pulse).toFixed(2)})`;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.ellipse(px + ts * 0.5, py + ts * 0.62, ts * 0.42 * pulse, ts * 0.22, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = 'rgba(72, 202, 255, 0.28)';
            ctx.fill();
          } else if (cast.spellId === 'tsunami') {
            ctx.fillStyle = `rgba(64, 198, 255, ${(0.35 + 0.25 * pulse).toFixed(2)})`;
            ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
            ctx.fillStyle = 'rgba(230, 252, 255, 0.85)';
            const hRise = ts * (0.25 + 0.35 * pulse);
            ctx.fillRect(px + ts * 0.3, py + ts - hRise, ts * 0.4, hRise);
          } else if (cast.spellId === 'cyclone_vortex') {
            ctx.strokeStyle = `rgba(155, 245, 216, ${(0.52 + 0.35 * prog).toFixed(2)})`;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(px + ts * 0.5, py + ts * 0.5, ts * 0.36, t * 7, t * 7 + Math.PI * 1.2);
            ctx.stroke();
          } else if (cast.spellId === 'thunder_dash') {
            ctx.fillStyle = `rgba(94, 230, 255, ${(0.24 * pulse).toFixed(2)})`;
            ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
            ctx.strokeStyle = '#ffe866';
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
          } else if (cast.spellId === 'radiant_sanctum' || cast.spellId === 'solar_flash') {
            ctx.fillStyle = `rgba(255, 236, 138, ${(0.26 + 0.22 * prog * pulse).toFixed(2)})`;
            ctx.fillRect(px + 1, py + 1, ts - 2, ts - 2);
          } else {
            ctx.strokeStyle = cast.element === 'dark' ? '#c78cff' : '#f2be54';
            ctx.lineWidth = 2;
            ctx.strokeRect(px + 3, py + 3, ts - 6, ts - 6);
          }
        }
        // Earth 2 (Kaya Tekmesi): huge boulder rising in front of hero during 1-turn cast!
        if (cast.spellId === 'boulder_kick') {
          const bDir = Math.sign(cast.targetX - state.hero.x) || (state.hero.facing ?? 1);
          const [bx, by] = tileToCss(state.hero.x + 0.5 + bDir * 0.46, state.hero.y + 0.62);
          ctx.fillStyle = '#7d6e5c';
          ctx.strokeStyle = '#0a0b12';
          ctx.lineWidth = 2.6;
          const br = ts * (0.28 + 0.14 * prog);
          ctx.beginPath();
          ctx.moveTo(bx - br, by + br * 0.4);
          ctx.lineTo(bx - br * 0.65, by - br * 0.85);
          ctx.lineTo(bx + br * 0.45, by - br);
          ctx.lineTo(bx + br, by - br * 0.15);
          ctx.lineTo(bx + br * 0.7, by + br * 0.55);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // Earth 3 (Golem Form): orbiting rock slabs coalescing onto hero!
        if (cast.spellId === 'golem_form') {
          const [hx, hy] = tileToCss(state.hero.x + 0.5, state.hero.y + 0.5);
          for (let ri = 0; ri < 5; ri++) {
            const ang = t * 6 + ri * (Math.PI * 2 / 5);
            const rad = ts * (0.62 - 0.34 * prog);
            ctx.fillStyle = '#998873';
            ctx.strokeStyle = '#0a0b12';
            ctx.lineWidth = 2;
            ctx.fillRect(hx + Math.cos(ang) * rad - 5, hy + Math.sin(ang) * rad - 4, 10, 8);
            ctx.strokeRect(hx + Math.cos(ang) * rad - 5, hy + Math.sin(ang) * rad - 4, 10, 8);
          }
        }
        ctx.restore();
      }
    }

    // 4.4c New Climax Spell VFX (Fireball 3×3 Blast, Boulder Kick, Forked Chain Lightning, Thunder Dash, Solar Flash Cone, Golem Bursts!)
    // Fireball / Magma 3×3 Blast
    for (let i = this.fireballBlasts.length - 1; i >= 0; i--) {
      const fb = this.fireballBlasts[i];
      fb.age += rawDt;
      if (fb.age >= fb.duration) { this.fireballBlasts.splice(i, 1); continue; }
      const p = fb.age / fb.duration;
      const alpha = p < 0.22 ? p / 0.22 : Math.max(0, 1 - (p - 0.22) / 0.78);
      const ts = this.tileCssPx;
      ctx.save();
      for (const pt of fb.tiles) {
        const [px, py] = tileToCss(pt.x + 0.5, pt.y + 0.5);
        const rad = ts * (0.45 + 0.55 * Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5));
        const g = ctx.createRadialGradient(px, py, 2, px, py, rad);
        g.addColorStop(0, `rgba(255, 250, 196, ${(0.92 * alpha).toFixed(2)})`);
        g.addColorStop(0.42, `rgba(255, 118, 28, ${(0.76 * alpha).toFixed(2)})`);
        g.addColorStop(1, 'rgba(180, 24, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }

    // Earth 2 — Flying Spinning Giant Boulder!
    for (let i = this.boulderShots.length - 1; i >= 0; i--) {
      const bs = this.boulderShots[i];
      bs.age += rawDt;
      if (bs.age >= bs.duration) { this.boulderShots.splice(i, 1); continue; }
      const p = bs.age / bs.duration;
      const [x1, y1] = tileToCss(bs.x1, bs.y1);
      const [x2, y2] = tileToCss(bs.x2, bs.y2);
      const bx = x1 + (x2 - x1) * p;
      const by = y1 + (y2 - y1) * p - Math.sin(p * Math.PI) * 14;
      const r = this.tileCssPx * 0.38;
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(p * 11);
      ctx.fillStyle = '#8c7a64';
      ctx.strokeStyle = '#0a0b12';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-r, 2); ctx.lineTo(-r * 0.6, -r * 0.9); ctx.lineTo(r * 0.5, -r);
      ctx.lineTo(r, -2); ctx.lineTo(r * 0.65, r * 0.85); ctx.lineTo(-r * 0.5, r * 0.78);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c4b196';
      ctx.beginPath(); ctx.arc(-r * 0.25, -r * 0.3, r * 0.32, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    // Electric 1 & 3 — Forked Jagged Chain Lightning Bolts!
    for (let i = this.chainArcs.length - 1; i >= 0; i--) {
      const ca = this.chainArcs[i];
      ca.age += rawDt;
      if (ca.age >= ca.duration) { this.chainArcs.splice(i, 1); continue; }
      const p = ca.age / ca.duration;
      const alpha = Math.max(0, 1 - p * p);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let seg = 0; seg < ca.points.length - 1; seg++) {
        const [ax, ay] = tileToCss(ca.points[seg].x + 0.5, ca.points[seg].y + 0.45);
        const [bx, by] = tileToCss(ca.points[seg + 1].x + 0.5, ca.points[seg + 1].y + 0.45);
        const dx = bx - ax, dy = by - ay;
        const len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len, ny = dx / len;
        const steps = 5;
        const pts: Array<[number, number]> = [[ax, ay]];
        for (let k = 1; k < steps; k++) {
          const u = k / steps;
          const jitter = Math.sin(t * 70 + k * 9 + seg * 5) * 9;
          pts.push([ax + dx * u + nx * jitter, ay + dy * u + ny * jitter]);
        }
        pts.push([bx, by]);
        ctx.strokeStyle = `rgba(74, 214, 255, ${(0.55 * alpha).toFixed(2)})`;
        ctx.lineWidth = 7.5;
        ctx.beginPath(); pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py))); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 255, 255, ${(0.95 * alpha).toFixed(2)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath(); pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py))); ctx.stroke();
      }
      ctx.restore();
    }

    // Electric 3 — Thunder Dash Blazing Streak!
    for (let i = this.dashTrails.length - 1; i >= 0; i--) {
      const dtV = this.dashTrails[i];
      dtV.age += rawDt;
      if (dtV.age >= dtV.duration) { this.dashTrails.splice(i, 1); continue; }
      const p = dtV.age / dtV.duration;
      const alpha = Math.max(0, 1 - p);
      const [x1, y1] = tileToCss(dtV.fromX, dtV.fromY);
      const [x2, y2] = tileToCss(dtV.toX, dtV.toY);
      ctx.save();
      ctx.strokeStyle = `rgba(94, 230, 255, ${(0.65 * alpha).toFixed(2)})`;
      ctx.lineWidth = 14 * alpha + 3;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = `rgba(255, 245, 166, ${(0.95 * alpha).toFixed(2)})`;
      ctx.lineWidth = 4 * alpha + 1;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.restore();
    }

    // Light 3 — Solar Flash Lantern Cone Burst!
    for (let i = this.flashCones.length - 1; i >= 0; i--) {
      const fc = this.flashCones[i];
      fc.age += rawDt;
      if (fc.age >= fc.duration) { this.flashCones.splice(i, 1); continue; }
      const p = fc.age / fc.duration;
      const alpha = p < 0.16 ? p / 0.16 : Math.max(0, 1 - (p - 0.16) / 0.84);
      const ts = this.tileCssPx;
      ctx.save();
      for (const pt of fc.tiles) {
        const [px, py] = tileToCss(pt.x, pt.y);
        ctx.fillStyle = `rgba(255, 250, 200, ${(0.62 * alpha).toFixed(2)})`;
        ctx.fillRect(px, py, ts, ts);
      }
      ctx.restore();
    }

    // Earth 3 — Golem Stone Armor Coalesce / Shatter Burst!
    for (let i = this.golemBursts.length - 1; i >= 0; i--) {
      const gb = this.golemBursts[i];
      gb.age += rawDt;
      if (gb.age >= gb.duration) { this.golemBursts.splice(i, 1); continue; }
      const p = gb.age / gb.duration;
      const [cx, cy] = tileToCss(gb.x, gb.y);
      const ts = this.tileCssPx;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p * 0.9);
      for (let k = 0; k < 8; k++) {
        const ang = (k / 8) * Math.PI * 2 + p * 1.4;
        const dist = gb.outward ? ts * (0.15 + p * 0.95) : ts * (0.95 - p * 0.8);
        const rx = cx + Math.cos(ang) * dist;
        const ry = cy + Math.sin(ang) * dist;
        ctx.fillStyle = k % 2 === 0 ? '#9c8c76' : '#5e5345';
        ctx.strokeStyle = '#0a0b12';
        ctx.lineWidth = 1.8;
        ctx.fillRect(rx - 5, ry - 4, 10, 8);
        ctx.strokeRect(rx - 5, ry - 4, 10, 8);
      }
      ctx.restore();
    }

    // 4.5 Celebratory 1.0s Level-Up Rising Light Column (sweeps boots -> crown, holds, fades cleanly!)
    if (this.levelUpVfx) {
      const lu = this.levelUpVfx;
      lu.age += rawDt;
      if (lu.age >= lu.duration) {
        this.levelUpVfx = null;
      } else {
        const p = lu.age / lu.duration;
        const [lx, ly] = tileToCss(this.heroVisX + 0.5, this.heroVisY + 0.5);
        const ts = this.tileCssPx;
        const alpha = p < 0.20 ? p / 0.20 : p < 0.68 ? 1 : Math.max(0, 1 - (p - 0.68) / 0.32);
        const sweepY = ly + ts * 0.45 - Math.min(1, p / 0.52) * ts * 1.15;
        ctx.save();
        ctx.globalAlpha = alpha;
        // Soft vertical golden-cyan light shaft around hero
        const sg = ctx.createLinearGradient(lx, ly + ts * 0.45, lx, ly - ts * 1.1);
        sg.addColorStop(0, 'rgba(255, 224, 118, 0.42)');
        sg.addColorStop(0.55, 'rgba(126, 244, 255, 0.22)');
        sg.addColorStop(1, 'rgba(126, 244, 255, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(lx - ts * 0.38, ly - ts * 1.05, ts * 0.76, ts * 1.50);
        // Sweeping luminous golden ring rising from boots to crown
        ctx.strokeStyle = '#fff1a6';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(lx, sweepY, ts * 0.44, ts * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Weapon-specific Attack VFX (Tapered Slash arc / Pinpoint Pierce / Ground-Crack Crush / Claw Rake / Resistance Graze)!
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
      const alpha = Math.max(0, 1 - prog * prog);
      ctx.globalAlpha = alpha;
      ctx.lineCap = 'round';
      if (sl.kind === 'pierce') {
        // Pinpoint entry streak + bright contact puncture + brief exit gleam!
        const entryStart = -rad * (0.95 - prog * 0.45);
        const exitTip = rad * (0.18 + prog * 0.42);
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = Math.max(1.2, (1 - prog) * 3.4);
        ctx.beginPath();
        ctx.moveTo(entryStart, 0);
        ctx.lineTo(exitTip, 0);
        ctx.stroke();
        // Sharp white pinpoint puncture cross at contact point
        const pSz = rad * 0.24 * (1 - prog * 0.5);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1, (1 - prog) * 2.2);
        ctx.beginPath();
        ctx.moveTo(0, -pSz); ctx.lineTo(0, pSz);
        ctx.moveTo(-pSz * 0.8, 0); ctx.lineTo(pSz * 1.35, 0);
        ctx.stroke();
      } else if (sl.kind === 'crush') {
        // Ground fracture cracks radiating from strike point + compact dust clouds (ZERO expanding ring!)
        ctx.rotate(-sl.angle); // Cracks radiate along ground plane around impact
        const ext = Math.min(1, prog * 2.4);
        const dirs = [-2.55, -1.75, -0.82, 0.22, 1.35, 2.38];
        // Low dust puffs at fracture base
        ctx.fillStyle = `rgba(196, 184, 162, ${(alpha * 0.34).toFixed(3)})`;
        for (let d = 0; d < 4; d++) {
          const da = d * 1.57 + 0.4;
          const dist = rad * (0.18 + prog * 0.55);
          ctx.beginPath();
          ctx.arc(Math.cos(da) * dist, Math.sin(da) * dist * 0.68 + rad * 0.14, rad * (0.18 + prog * 0.16), 0, Math.PI * 2);
          ctx.fill();
        }
        // Dark fissure outline + bright impact-heated core crack
        for (const da of dirs) {
          const len = rad * (0.48 + (Math.abs(Math.sin(da * 3.7)) * 0.42)) * ext;
          const mx = Math.cos(da + 0.14) * len * 0.52;
          const my = Math.sin(da + 0.14) * len * 0.42 + rad * 0.14;
          const ex = Math.cos(da - 0.08) * len;
          const ey = Math.sin(da - 0.08) * len * 0.72 + rad * 0.14;
          ctx.strokeStyle = '#090b12';
          ctx.lineWidth = Math.max(1.5, (1 - prog) * 4.2);
          ctx.beginPath(); ctx.moveTo(0, rad * 0.14); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.strokeStyle = sl.color;
          ctx.lineWidth = Math.max(1, (1 - prog) * 1.9);
          ctx.beginPath(); ctx.moveTo(0, rad * 0.14); ctx.lineTo(mx, my); ctx.lineTo(ex, ey); ctx.stroke();
        }
      } else if (sl.kind === 'claw') {
        // 3 parallel raking claws originating from the attacker's side across the target's front!
        const sweep = Math.min(1, prog * 2.2);
        for (let c = -1; c <= 1; c++) {
          const oy = c * rad * 0.28;
          const x0 = -rad * 0.42 + Math.abs(c) * rad * 0.08;
          const x1 = x0 + rad * (0.88 - Math.abs(c) * 0.12) * sweep;
          const midY = oy + rad * 0.16;
          ctx.strokeStyle = sl.color;
          ctx.lineWidth = Math.max(1.1, (1 - prog) * (c === 0 ? 3.2 : 2.3));
          ctx.beginPath();
          ctx.moveTo(x0, oy - rad * 0.18);
          ctx.quadraticCurveTo((x0 + x1) * 0.5, midY, x1, oy + rad * 0.22);
          ctx.stroke();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(0.7, (1 - prog) * 1.1);
          ctx.stroke();
        }
      } else if (sl.kind === 'graze') {
        // Resistance glancing friction mark: short deflected metallic scrape!
        const gLen = rad * (0.35 + prog * 0.45);
        ctx.rotate(0.62);
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = Math.max(1.2, (1 - prog) * 2.8);
        ctx.beginPath();
        ctx.moveTo(-gLen * 0.5, 0);
        ctx.lineTo(gLen * 0.6, 0);
        ctx.stroke();
        ctx.strokeStyle = '#eef5ff';
        ctx.lineWidth = Math.max(0.8, (1 - prog) * 1.4);
        ctx.beginPath();
        ctx.moveTo(-gLen * 0.2, 0);
        ctx.lineTo(gLen * 0.35, 0);
        ctx.stroke();
      } else {
        // Sleek tapered blade slash arc following the exact weapon path (centered on contact, never behind target!)
        const aHead = -0.95 + Math.min(1, prog * 1.85) * 1.85;
        const aTail = -0.95 + Math.max(0, prog - 0.18) * 1.95;
        if (aHead > aTail + 0.04) {
          const cx = -rad * 0.62;
          const steps = 8;
          ctx.fillStyle = sl.color;
          ctx.beginPath();
          for (let s = 0; s <= steps; s++) {
            const u = s / steps;
            const a = aTail + (aHead - aTail) * u;
            const w = Math.sin(u * Math.PI) * (1 - prog * 0.55) * 5.2;
            const px = cx + Math.cos(a) * (rad + w * 0.55);
            const py = Math.sin(a) * (rad + w * 0.55);
            if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          for (let s = steps; s >= 0; s--) {
            const u = s / steps;
            const a = aTail + (aHead - aTail) * u;
            const w = Math.sin(u * Math.PI) * (1 - prog * 0.55) * 5.2;
            ctx.lineTo(cx + Math.cos(a) * (rad - w * 0.75), Math.sin(a) * (rad - w * 0.75));
          }
          ctx.closePath();
          ctx.fill();
          // Razor-thin bright steel leading edge
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = Math.max(0.9, (1 - prog) * 1.8);
          ctx.beginPath();
          ctx.arc(cx, 0, rad + 1.2, aTail + (aHead - aTail) * 0.35, aHead);
          ctx.stroke();
        }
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
        // Subtle aerodynamic slipstream trail + IDENTICAL handcrafted arrow/bolt graphic as on the hero's bow!
        ctx.strokeStyle = 'rgba(235, 244, 255, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-10, 0); ctx.stroke();
        drawArrowGraphic(ctx, pr.isBolt ? 24 : 31, pr.quality ?? -1, !!pr.isBolt, pr.tintColor);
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

    // Rising Glossy Black Curse Bubbles (on equipping a cursed item: swell -> float -> pop!)
    for (let i = this.curseBubbles.length - 1; i >= 0; i--) {
      const cb = this.curseBubbles[i];
      if (cb.delay > 0) { cb.delay -= dt; continue; }
      cb.age += dt;
      if (cb.age >= cb.duration) { this.curseBubbles.splice(i, 1); continue; }
      cb.x += (cb.vx + Math.sin(cb.age * 9 + i) * 0.18) * dt;
      cb.y += cb.vy * dt;
      const p = cb.age / cb.duration;
      const scale = p < 0.2 ? p / 0.2 : p > 0.85 ? 1 + (p - 0.85) * 1.4 : 1;
      const alpha = p > 0.82 ? Math.max(0, (1 - p) / 0.18) : 0.94;
      const [bx, by] = tileToCss(cb.x, cb.y);
      const rad = Math.max(1.5, cb.r * scale);
      ctx.save();
      ctx.globalAlpha = alpha;
      const bg = ctx.createRadialGradient(bx - rad * 0.28, by - rad * 0.28, 0.5, bx, by, rad);
      bg.addColorStop(0, '#3a1a2e');
      bg.addColorStop(0.55, '#0b0812');
      bg.addColorStop(1, '#040308');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(bx, by, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 48, 86, 0.72)';
      ctx.lineWidth = 1.25;
      ctx.stroke();
      ctx.fillStyle = 'rgba(210, 175, 245, 0.55)';
      ctx.beginPath();
      ctx.arc(bx - rad * 0.32, by - rad * 0.32, Math.max(0.8, rad * 0.24), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Expanding Footstep Acoustic Waves (Loud Steps weapon curse!)
    for (let i = this.soundWaves.length - 1; i >= 0; i--) {
      const sw = this.soundWaves[i];
      if (sw.delay > 0) { sw.delay -= dt; continue; }
      sw.age += dt;
      if (sw.age >= sw.duration) { this.soundWaves.splice(i, 1); continue; }
      const p = sw.age / sw.duration;
      const [sx, sy] = tileToCss(sw.x, sw.y);
      const rx = (0.28 + p * 1.65) * this.tileCssPx;
      const ry = rx * 0.56;
      ctx.save();
      ctx.strokeStyle = `rgba(255, 198, 118, ${((1 - p) * 0.75).toFixed(3)})`;
      ctx.lineWidth = 2.4 * (1 - p * 0.45);
      ctx.beginPath();
      ctx.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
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

    // 29. Subtle, Mobile-Friendly Biome Atmosphere (14 slow ambient motes unique per biome!)
    {
      const bId = getBiome(f.depth).id;
      ctx.save();
      for (let i = 0; i < 14; i++) {
        const seed = i * 37.3 + 11;
        if (bId === 'crypt') {
          // Slow drifting pale dungeon dust
          const px = ((seed * 41 + t * (5 + (i % 4) * 2)) % (this.cssW + 20)) - 10;
          const py = ((seed * 29 + Math.sin(t * 0.7 + i) * 18) % this.cssH + this.cssH) % this.cssH;
          ctx.fillStyle = 'rgba(210, 222, 245, 0.24)';
          ctx.fillRect(px, py, 2, 2);
        } else if (bId === 'cistern') {
          // Occasional falling ceiling water droplets + tiny surface ripple
          const cyc = (t * (0.38 + (i % 3) * 0.08) + i * 0.21) % 1;
          const px = ((seed * 53) % (this.cssW - 24)) + 12;
          const landY = ((seed * 31) % (this.cssH - 60)) + 30;
          if (cyc < 0.72) {
            const u = cyc / 0.72;
            ctx.fillStyle = 'rgba(150, 234, 255, 0.42)';
            ctx.fillRect(px, landY - (1 - u) * 70, 1.5, 5);
          } else {
            const r = ((cyc - 0.72) / 0.28) * 10;
            ctx.strokeStyle = `rgba(150, 234, 255, ${(0.38 * (1 - r / 10)).toFixed(2)})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.ellipse(px, landY, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
          }
        } else if (bId === 'ember') {
          // Slow rising warm ember sparks
          const cyc = (t * (0.22 + (i % 4) * 0.05) + i * 0.17) % 1;
          const px = ((seed * 47 + Math.sin(t * 1.4 + i) * 16) % this.cssW + this.cssW) % this.cssW;
          const py = this.cssH - cyc * this.cssH;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 228, 130, 0.55)' : 'rgba(255, 118, 42, 0.45)';
          ctx.fillRect(px, py, 2.2, 2.2);
        } else if (bId === 'moon') {
          // Slow drifting silver lunar dust
          const px = ((seed * 43 + Math.sin(t * 0.5 + i) * 22) % this.cssW + this.cssW) % this.cssW;
          const py = ((seed * 31 + t * (6 + (i % 3) * 2)) % this.cssH + this.cssH) % this.cssH;
          const tw = 0.22 + 0.24 * Math.sin(t * 2.4 + i);
          ctx.fillStyle = `rgba(218, 236, 255, ${tw.toFixed(2)})`;
          ctx.fillRect(px, py, 2, 2);
        } else {
          // Palace: reverse-gravity pale-cyan memory flecks floating gently upward!
          const cyc = (t * (0.16 + (i % 4) * 0.04) + i * 0.19) % 1;
          const px = ((seed * 51 + Math.cos(t * 0.9 + i) * 14) % this.cssW + this.cssW) % this.cssW;
          const py = this.cssH - cyc * this.cssH;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(165, 238, 255, 0.34)' : 'rgba(255, 232, 165, 0.28)';
          ctx.fillRect(px, py, 2, 3);
        }
      }
      ctx.restore();
    }

    // 5.4 Soft-Feathered Moonlight Shafts + Illuminated Silver Floor Pool + Dust Motes!
    for (const shaft of f.moonShafts) {
      if (f.visible[shaft.y * f.width + shaft.x] !== 1) continue;
      const [sx, sy] = tileToCss(shaft.x + 0.5, shaft.y + 0.5);
      // Soft illuminated elliptical moonlight pool right on the stone floor where beam lands
      const poolG = ctx.createRadialGradient(sx + 10, sy + 16, 4, sx + 10, sy + 16, 52);
      poolG.addColorStop(0, 'rgba(175, 224, 255, 0.19)');
      poolG.addColorStop(0.55, 'rgba(130, 198, 255, 0.08)');
      poolG.addColorStop(1, 'rgba(130, 198, 255, 0)');
      ctx.fillStyle = poolG;
      ctx.beginPath(); ctx.ellipse(sx + 10, sy + 16, 52, 28, 0.12, 0, Math.PI * 2); ctx.fill();

      // Feathered horizontal gradient across shaft edges (no harsh hard polygon lines!)
      const beamG = ctx.createLinearGradient(sx - 38, sy - 42, sx + 56, sy - 16);
      beamG.addColorStop(0, 'rgba(145, 212, 255, 0)');
      beamG.addColorStop(0.32, 'rgba(145, 212, 255, 0.075)');
      beamG.addColorStop(0.68, 'rgba(175, 228, 255, 0.085)');
      beamG.addColorStop(1, 'rgba(145, 212, 255, 0)');
      ctx.fillStyle = beamG;
      ctx.beginPath();
      ctx.moveTo(sx - 48, sy - 92);
      ctx.lineTo(sx + 20, sy - 92);
      ctx.lineTo(sx + 62, sy + 36);
      ctx.lineTo(sx - 18, sy + 36);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < 4; i++) {
        const mx = sx - 24 + ((i * 22 + t * 8) % 60);
        const my = sy - 50 + ((i * 27 + t * 10) % 82);
        ctx.fillStyle = 'rgba(218, 245, 255, 0.48)';
        ctx.fillRect(mx, my, 2, 2);
      }
    }

    // 5.4 Warm Dual Lighting: Hero Lantern + Independently Flickering Wall Torches (warms both wall masonry & floor!)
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
      const seed = torch.x * 13.7 + torch.y * 7.3;
      const flick = 0.88 + 0.10 * Math.sin(t * 11.5 + seed) + 0.06 * Math.cos(t * 19.2 + seed * 1.4);
      const [tx, ty] = tileToCss(torch.x + 0.5, torch.y + 0.55);
      // Crisp flickering amber reflection right across the stone wall face!
      drawGlow(tx + Math.sin(t * 14 + seed) * 2, ty - 4, 44 * flick, `rgba(255, 178, 72, ${(0.28 * flick).toFixed(2)})`);
      // Broad warm ambient pool spilling down onto the room floor!
      drawGlow(tx, ty + 14, 108 * flick, `rgba(255, 146, 48, ${(0.22 * flick).toFixed(2)})`);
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

    // Material-specific Particles (2.6: blood, bone, stone, metal, ash, water, spark!)
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) { this.particles.splice(i, 1); continue; }
      const drag = p.drag ?? 1.2;
      const damp = Math.max(0, 1 - drag * dt);
      p.vx *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.gravity ?? 3.2) * dt;
      if (p.rot !== undefined && p.vrot !== undefined) p.rot += p.vrot * dt;
      const [px, py] = tileToCss(p.x, p.y);
      const alpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px, py);
      if (p.rot) ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      const pk = p.kind ?? 'spark';
      if (pk === 'blood') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.72, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk === 'bone') {
        ctx.fillRect(-p.size * 0.9, -p.size * 0.3, p.size * 1.8, p.size * 0.6);
      } else if (pk === 'stone') {
        ctx.beginPath();
        ctx.moveTo(-p.size * 0.6, -p.size * 0.4);
        ctx.lineTo(p.size * 0.5, -p.size * 0.5);
        ctx.lineTo(p.size * 0.6, p.size * 0.45);
        ctx.lineTo(-p.size * 0.4, p.size * 0.5);
        ctx.closePath();
        ctx.fill();
      } else if (pk === 'metal') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-p.size * 1.2, 0);
        ctx.lineTo(p.size * 1.2, 0);
        ctx.stroke();
      } else if (pk === 'water') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 0.65, p.size * 0.85, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pk === 'ash') {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
      }
      ctx.restore();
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

      // Helpful section plaques inside Eşya Galerisi walking aisles (Test Arena only)
      if (f.profileId === 'test_arena') {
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
      }
      ctx.restore();
    }

    // Floating Damage / Status Numbers (non-overlapping vertical stack + viewport edge clamping so long labels never clip!)
    ctx.textAlign = 'center';
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const fl = this.floats[i];
      fl.age += rawDt;
      if (fl.age >= fl.duration) { this.floats.splice(i, 1); continue; }
      const prog = fl.age / fl.duration;
      const [fx, fy] = tileToCss(fl.x, fl.y);
      const yPos = Math.max(54, fy - prog * (fl.subtle ? 16 : 26) - (fl.stackOffset ?? 0));
      const isLongText = fl.text.length > 6;
      ctx.font = fl.subtle
        ? '700 11px -apple-system, BlinkMacSystemFont, sans-serif'
        : isLongText
          ? '800 11.5px -apple-system, BlinkMacSystemFont, sans-serif'
          : '800 15px -apple-system, BlinkMacSystemFont, sans-serif';
      const halfW = ctx.measureText(fl.text).width * 0.5;
      const drawX = Math.max(halfW + 10, Math.min(this.cssW - halfW - 10, fx));
      const baseAlpha = Math.max(0, 1 - prog * prog);
      ctx.globalAlpha = fl.subtle ? baseAlpha * 0.62 : baseAlpha;
      ctx.fillStyle = '#05070e';
      ctx.fillText(fl.text, drawX + 1.5, yPos + 1.5);
      ctx.fillStyle = fl.color;
      ctx.fillText(fl.text, drawX, yPos);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    // Dimming lantern darkness during Hero Death sequence (2.4)
    if (this.heroDeathAnim && this.heroDeathAnim.age > 0) {
      const dp = Math.min(1, this.heroDeathAnim.age / this.heroDeathAnim.duration);
      const darkP = Math.max(0, (dp - 0.35) / 0.65);
      if (darkP > 0) {
        const [hx, hy] = tileToCss(this.heroDeathAnim.x + 0.5, this.heroDeathAnim.y + 0.5);
        const outerR = Math.max(this.cssW, this.cssH) * 0.78;
        const innerR = Math.max(12, (1 - darkP * 0.88) * this.tileCssPx * 3.2);
        const dg = ctx.createRadialGradient(hx, hy, innerR, hx, hy, outerR);
        dg.addColorStop(0, `rgba(3, 4, 10, ${(darkP * 0.42).toFixed(2)})`);
        dg.addColorStop(1, `rgba(3, 4, 10, ${(0.35 + darkP * 0.58).toFixed(2)})`);
        ctx.fillStyle = dg;
        ctx.fillRect(0, 0, this.cssW, this.cssH);
      }
    }

    // 4.5 Stairs Descent / Arrival Iris Transition (light narrows cleanly into stairwell, re-opens on new floor!)
    if (this.stairsIris) {
      const si = this.stairsIris;
      si.age += rawDt;
      if (si.age >= si.duration) {
        if (si.mode === 'arrive') this.stairsIris = null;
      }
      if (this.stairsIris) {
        const p = Math.min(1, si.age / si.duration);
        const openRatio = si.mode === 'descend' ? Math.max(0.02, 1 - p * p) : p * (2 - p);
        const [hx, hy] = tileToCss(this.heroVisX + 0.5, this.heroVisY + 0.5);
        const maxR = Math.hypot(this.cssW, this.cssH) * 0.72;
        const innerR = Math.max(8, maxR * openRatio * 0.65);
        const outerR = Math.max(innerR + 36, maxR * openRatio);
        const ig = ctx.createRadialGradient(hx, hy, innerR, hx, hy, outerR);
        ig.addColorStop(0, 'rgba(3, 4, 10, 0)');
        ig.addColorStop(1, 'rgba(3, 4, 10, 0.96)');
        ctx.fillStyle = ig;
        ctx.fillRect(0, 0, this.cssW, this.cssH);
      }
    }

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
      const innerR = Math.min(this.cssW, this.cssH) * 0.42;
      const outerR = Math.max(this.cssW, this.cssH) * 0.72;
      const dv = ctx.createRadialGradient(
        this.cssW / 2, this.cssH / 2, innerR,
        this.cssW / 2, this.cssH / 2, outerR
      );
      dv.addColorStop(0, 'rgba(210, 32, 62, 0)');
      dv.addColorStop(0.55, 'rgba(210, 32, 62, 0)');
      dv.addColorStop(1, `rgba(210, 32, 62, ${(this.damageVignette * 0.42).toFixed(2)})`);
      ctx.fillStyle = dv;
      ctx.fillRect(0, 0, this.cssW, this.cssH);
    }

    // 7.6 Adaptive 2-Layer Music Tension: shifts smoothly to tension layer when awakened threat is in sight!
    const hasActiveThreat = state.alive && state.enemies.some(
      (en) => en.hp > 0 && !en.passiveUntilHit && en.kind !== 'dummy' && en.kind !== 'deer' && en.state === 'hunting' && f.visible[en.y * f.width + en.x] === 1
    );
    sfx.setBiome(getBiome(f.depth).id);
    sfx.setCombatTension(hasActiveThreat);

    // 6.5 & 7.7 Clean Top-Center Boss HP Bar (shown for ANY visible living Boss across all 5 regions!)
    const visibleBoss = state.enemies.find(
      (en) => (en.isBoss || en.kind === 'chain_warden') && en.hp > 0 && f.visible[en.y * f.width + en.x] === 1
    );
    sfx.setBossActive(!!visibleBoss);
    if (visibleBoss) {
      const evis = this.enemyVis.get(visibleBoss.id);
      const shownHp = Math.max(0, evis ? evis.shownHp : visibleBoss.hp);
      const ratio = Math.max(0, Math.min(1, shownHp / visibleBoss.maxHp));
      const bw = Math.min(280, this.cssW - 44);
      const bx = (this.cssW - bw) / 2;
      const by = 14;
      const phase = visibleBoss.bossPhase ?? 1;
      ctx.save();
      ctx.fillStyle = 'rgba(10, 12, 20, 0.86)';
      ctx.strokeStyle = phase === 3 ? '#ff4d6d' : '#c99342';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.roundRect(bx - 8, by - 4, bw + 16, 34, 6); ctx.fill(); ctx.stroke();
      ctx.font = '800 10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillStyle = '#f2dfb3';
      ctx.textAlign = 'left';
      ctx.fillText(`${visibleBoss.name.toUpperCase()} · BÖLÜM ${phase}`, bx, by + 8);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#cbd5e8';
      ctx.fillText(`${Math.ceil(shownHp)} / ${visibleBoss.maxHp}`, bx + bw, by + 8);
      // HP Bar Track + Fill + Phase Notches
      ctx.fillStyle = '#181c29';
      ctx.fillRect(bx, by + 14, bw, 10);
      ctx.fillStyle = phase === 3 ? '#ff3858' : phase === 2 ? '#e87838' : '#c92e4b';
      ctx.fillRect(bx + 1, by + 15, Math.max(0, (bw - 2) * ratio), 8);
      if (visibleBoss.kind === 'chain_warden') {
        ctx.fillStyle = 'rgba(255, 240, 200, 0.78)';
        ctx.fillRect(bx + bw * 0.60, by + 13, 1.6, 12);
        ctx.fillRect(bx + bw * 0.30, by + 13, 1.6, 12);
      } else {
        ctx.fillStyle = 'rgba(255, 240, 200, 0.78)';
        ctx.fillRect(bx + bw * 0.50, by + 13, 1.6, 12);
      }
      ctx.textAlign = 'left';
      ctx.restore();
    }

    // Dedicated Top-Center Boss Announcement Banners (never overlap hero or combat damage numbers!)
    if (this.bossBanners.length > 0) {
      const baseY = visibleBoss ? 56 : 24;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.font = '800 12px Georgia, "Times New Roman", serif';
      for (let i = this.bossBanners.length - 1; i >= 0; i--) {
        const b = this.bossBanners[i];
        b.age += rawDt;
        if (b.age >= b.duration) { this.bossBanners.splice(i, 1); continue; }
        const p = b.age / b.duration;
        const alpha = p < 0.14 ? p / 0.14 : p > 0.78 ? Math.max(0, (1 - p) / 0.22) : 1;
        const tw = Math.min(this.cssW - 36, ctx.measureText(b.text).width + 26);
        const by = baseY + i * 26 - (1 - Math.min(1, p * 6)) * 6;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = 'rgba(10, 12, 20, 0.86)';
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(this.cssW / 2 - tw / 2, by, tw, 22, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = b.color;
        ctx.fillText(b.text, this.cssW / 2, by + 15);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private ensureFloorCache(f: GameState['floor']): void {
    const needW = f.width * PIX_TILE;
    const needH = f.height * PIX_TILE;
    if (this.cachedFloorRef === f && this.floorCacheCanvas.width === needW && this.floorCacheCanvas.height === needH) {
      return;
    }
    this.cachedFloorRef = f;
    this.floorCacheCanvas.width = needW;
    this.floorCacheCanvas.height = needH;
    this.cachedTileSig = new Int32Array(f.width * f.height);
    this.roomDecorMap.clear();

    // 27. Biome-aware non-blocking thematic decor props per room (deterministic by room coords!)
    const biomeId = getBiome(f.depth).id;
    const biomeStd: Record<string, string[]> = {
      crypt:   ['cobweb', 'bones', 'chains', 'vase', 'rubble'],
      cistern: ['shells', 'bucket', 'duckweed', 'moss_rock', 'driftwood'],
      ember:   ['mini_anvil', 'coal', 'hot_rod', 'scrap', 'chains'],
      moon:    ['censer', 'cracked_mirror', 'silver_lamp', 'vase'],
      palace:  ['inverted_chair', 'ghost_sword', 'cracked_mirror', 'silver_lamp'],
    };
    const bPool = biomeStd[biomeId] ?? biomeStd.crypt;
    const roomPools: Record<string, string[]> = {
      start:             bPool,
      exit:              bPool,
      standard:          bPool,
      forge:             ['mini_anvil', 'coal', 'hot_rod', 'scrap', 'barrel'],
      armory:            ['scrap', 'barrel', 'chains', 'rubble'],
      duelist_hall:      ['goblet', 'vase', 'cobweb', 'barrel'],
      key_vault:         bPool,
      trap_vault:        ['bones', 'rubble', 'chains', 'cobweb'],
      flooded_bridge:    ['shells', 'duckweed', 'driftwood', 'moss_rock'],
      pillar_arena:      bPool,
      overgrown_grove:   ['flowers', 'mushrooms', 'moss_rock', 'driftwood'],
      submerged_chamber: ['shells', 'bucket', 'duckweed', 'moss_rock'],
      feast_grove:       ['flowers', 'mushrooms', 'driftwood', 'bones'],
      boss_arena:        bPool,
    };

    for (const rm of f.rooms ?? []) {
      const pool = roomPools[rm.roomType] ?? roomPools.standard;
      const targetProps = 3 + (Math.floor(hash(rm.x + 17, rm.y + 31) * 4)); // 3..6 pieces!
      const edgeSpots: Array<{ x: number; y: number; corner: boolean }> = [];
      for (let y = rm.y; y < rm.y + rm.h; y++) {
        for (let x = rm.x; x < rm.x + rm.w; x++) {
          const onBorder = x === rm.x || x === rm.x + rm.w - 1 || y === rm.y || y === rm.y + rm.h - 1;
          if (!onBorder) continue;
          if (x === f.stairsX && y === f.stairsY) continue;
          if (x === f.spawnX && y === f.spawnY) continue;
          const t0 = f.tiles[y * f.width + x] as Tile;
          if (t0 !== Tile.Floor && t0 !== Tile.ForgeFloor && t0 !== Tile.ArmoryFloor && t0 !== Tile.Grass) continue;
          // Skip tiles directly touching doors so pathways stay visually clean
          let nearDoor = false;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx >= 0 && ny >= 0 && nx < f.width && ny < f.height) {
              const nt = f.tiles[ny * f.width + nx] as Tile;
              if (nt === Tile.DoorClosed || nt === Tile.DoorOpen || nt === Tile.DoorFrozen) nearDoor = true;
            }
          }
          if (nearDoor) continue;
          const corner = (x === rm.x || x === rm.x + rm.w - 1) && (y === rm.y || y === rm.y + rm.h - 1);
          edgeSpots.push({ x, y, corner });
        }
      }
      // Deterministic sort using hash so props stay rock-steady across frames
      edgeSpots.sort((a, b) => hash(a.x * 3 + 7, a.y * 5 + 11) - hash(b.x * 3 + 7, b.y * 5 + 11));
      let placed = 0;
      for (const sp of edgeSpots) {
        if (placed >= targetProps) break;
        const prop = sp.corner && hash(sp.x, sp.y) < 0.45 && pool.includes('cobweb')
          ? 'cobweb'
          : pool[Math.floor(hash(sp.x + 5, sp.y + 9) * pool.length)];
        this.roomDecorMap.set(`${sp.x},${sp.y}`, prop);
        placed++;
      }
    }

    const fc = this.fcCtx;
    fc.imageSmoothingEnabled = false;
    fc.clearRect(0, 0, needW, needH);
    for (let gy = 0; gy < f.height; gy++) {
      for (let gx = 0; gx < f.width; gx++) {
        const idx = gy * f.width + gx;
        const sig = this.computeStaticTileSig(f, gx, gy);
        this.cachedTileSig[idx] = sig;
        if ((f.tiles[idx] as Tile) !== Tile.Void) {
          this.drawPixelTile(fc, f, gx, gy, gx * PIX_TILE, gy * PIX_TILE, f.tiles[idx] as Tile, 0);
        }
      }
    }
    const tone = getFloorStone(f.depth);
    if (tone) this.toneCachedArea(f, 0, 0, f.width, f.height, tone);
  }

  /** Önbellekteki kareleri bioma göre boyar; demirhane ve zırh odası kendi rengini korur. */
  private toneCachedArea(f: GameState['floor'], gx: number, gy: number, gw: number, gh: number, tone: NonNullable<StoneTone>): void {
    const w = gw * PIX_TILE, h = gh * PIX_TILE;
    const cv = this.toneCanvas;
    if (cv.width < w) cv.width = w;
    if (cv.height < h) cv.height = h;
    const tc = (this.toneCtx ??= cv.getContext('2d', { willReadFrequently: true }));
    if (!tc) return;
    tc.clearRect(0, 0, w, h);
    tc.drawImage(this.floorCacheCanvas, gx * PIX_TILE, gy * PIX_TILE, w, h, 0, 0, w, h);
    for (let y = 0; y < gh; y++) {
      for (let x = 0; x < gw; x++) {
        const tl = f.tiles[(gy + y) * f.width + gx + x] as Tile;
        if (tl === Tile.Void || tl === Tile.ForgeFloor || tl === Tile.ArmoryFloor || tl === Tile.ForgeAnvil || tl === Tile.ArmorBench) {
          tc.clearRect(x * PIX_TILE, y * PIX_TILE, PIX_TILE, PIX_TILE);
        }
      }
    }
    const img = tc.getImageData(0, 0, w, h);
    toneImageData(img, tone);
    tc.putImageData(img, 0, 0);
    this.fcCtx.drawImage(cv, 0, 0, w, h, gx * PIX_TILE, gy * PIX_TILE, w, h);
  }

  /** KÖZ ÇATLAKLARI: beklerken sönük damar; fışkırmadan bir tur önce artı biçimli kızarma. */
  private drawEmberVents(ctx: CanvasRenderingContext2D, f: GameState['floor'], ox: number, oy: number, t: number): void {
    for (const v of f.emberVents ?? []) {
      if (f.explored[v.y * f.width + v.x] !== 1) continue;
      const seen = f.visible[v.y * f.width + v.x] === 1;
      const hot = seen && v.timer <= 1;
      const px = ox + v.x * PIX_TILE, py = oy + v.y * PIX_TILE;
      const beat = hot ? 0.75 + 0.25 * Math.sin(t * 12) : seen ? 0.3 + 0.12 * Math.sin(t * 2.2 + v.x) : 0.12;
      if (hot) {
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const tl = f.tiles[(v.y + dy) * f.width + v.x + dx] as Tile;
          if (tl === Tile.Wall || tl === Tile.Void || tl === Tile.SecretDoor || tl === Tile.Pillar || tl === Tile.DoorClosed) continue;
          const qx = px + dx * PIX_TILE, qy = py + dy * PIX_TILE;
          ctx.fillStyle = `rgba(255, 92, 28, ${(beat * 0.24).toFixed(2)})`;
          ctx.fillRect(qx + 1, qy + 1, PIX_TILE - 2, PIX_TILE - 2);
          if (dx || dy) {
            ctx.fillStyle = `rgba(255, 176, 74, ${(beat * 0.85).toFixed(2)})`;
            ctx.fillRect(qx + 8, qy + 11, 5, 1); ctx.fillRect(qx + 12, qy + 12, 4, 1); ctx.fillRect(qx + 11, qy + 8, 1, 4);
          }
        }
      }
      ctx.fillStyle = '#140a08';
      ctx.fillRect(px + 3, py + 10, 6, 3); ctx.fillRect(px + 8, py + 12, 7, 3); ctx.fillRect(px + 14, py + 9, 6, 3);
      ctx.fillRect(px + 10, py + 5, 3, 8); ctx.fillRect(px + 12, py + 14, 3, 6);
      ctx.fillStyle = hot ? `rgba(255, 214, 110, ${beat.toFixed(2)})` : `rgba(240, 98, 38, ${beat.toFixed(2)})`;
      ctx.fillRect(px + 4, py + 11, 5, 1); ctx.fillRect(px + 9, py + 13, 6, 1); ctx.fillRect(px + 14, py + 10, 5, 1);
      ctx.fillRect(px + 11, py + 6, 1, 6); ctx.fillRect(px + 13, py + 15, 1, 4);
      if (seen) {
        // Yükselen kıvılcım: kızarınca sıklaşır
        const n = hot ? 4 : 1;
        for (let i = 0; i < n; i++) {
          const u = (t * (hot ? 1.5 : 0.5) + i / n + hash(v.x, v.y)) % 1;
          ctx.fillStyle = `rgba(255, 170, 70, ${((1 - u) * (hot ? 0.95 : 0.5)).toFixed(2)})`;
          ctx.fillRect(px + 8 + ((i * 5) % 9), Math.round(py + 11 - u * 15), 1, 2);
        }
      }
    }
  }

  private computeStaticTileSig(f: GameState['floor'], gx: number, gy: number): number {
    const t = f.tiles[gy * f.width + gx] | 0;
    const k = `${gx},${gy}`;
    const dec = f.decals?.[k];
    const decCode = dec === 'ash' ? 1 : dec === 'ice_shards' ? 2 : 0;
    const rev = (f.revealedRacks ?? []).includes(k) ? 1 : 0;
    // Include adjacent water/carpet state so melting/freezing updates border foam immediately!
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= f.width || y >= f.height ? 0 : (f.tiles[y * f.width + x] | 0));
    const adjMask = (at(gx, gy - 1) & 31) | ((at(gx, gy + 1) & 31) << 5) | ((at(gx - 1, gy) & 31) << 10) | ((at(gx + 1, gy) & 31) << 15);
    return (t << 24) ^ (decCode << 21) ^ (rev << 20) ^ adjMask;
  }

  // 5.8 Very dark subterranean carved rock backdrop outside rooms (replaces flat pitch-black #030408!)
  private drawDarkRockBackdrop(ctx: CanvasRenderingContext2D, wW: number, wH: number, wOffX: number, wOffY: number, base: string): void {
    const [f1, f2, f3, f4, f5] = [lift(base, 1.62), lift(base, 1.42), lift(base, 0.66), lift(base, 1.78), lift(base, 2.6)];
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, wW, wH);
    const startGx = Math.floor(-wOffX / PIX_TILE) - 1;
    const endGx = Math.ceil((wW - wOffX) / PIX_TILE) + 1;
    const startGy = Math.floor(-wOffY / PIX_TILE) - 1;
    const endGy = Math.ceil((wH - wOffY) / PIX_TILE) + 1;
    for (let gy = startGy; gy <= endGy; gy++) {
      for (let gx = startGx; gx <= endGx; gx++) {
        const h = hash(gx + 311, gy + 173);
        const px = wOffX + gx * PIX_TILE;
        const py = wOffY + gy * PIX_TILE;
        // Subtle dark rocky strata facets & deep cave texture
        if (h > 0.62) {
          ctx.fillStyle = f1;
          ctx.fillRect(px + 2, py + 3, 14, 7);
          ctx.fillRect(px + 9, py + 13, 12, 8);
        } else if (h < 0.34) {
          ctx.fillStyle = f2;
          ctx.fillRect(px + 1, py + 10, 16, 6);
          ctx.fillStyle = f3;
          ctx.fillRect(px + 5, py + 16, 10, 2);
        } else {
          ctx.fillStyle = f4;
          ctx.fillRect(px + 4, py + 5, 8, 4);
        }
        if (h > 0.85) {
          ctx.fillStyle = f5;
          ctx.fillRect(px + 6, py + 7, 4, 1);
        }
      }
    }
  }

  private drawStaticCachedTile(
    ctx: CanvasRenderingContext2D,
    f: GameState['floor'],
    gx: number, gy: number,
    x: number, y: number
  ): void {
    ctx.clearRect(x, y, PIX_TILE, PIX_TILE);
    const tile = f.tiles[gy * f.width + gx] as Tile;
    if (tile === Tile.Void) return;
    this.drawPixelTile(ctx, f, gx, gy, x, y, tile, 0);
    const tone = getFloorStone(f.depth);
    if (tone) this.toneCachedArea(f, gx, gy, 1, 1, tone);
  }

  // Dynamic animated overlays drawn per frame ONLY on tiles that actually move/shimmer/glow!
  private drawDynamicTileOverlay(
    ctx: CanvasRenderingContext2D,
    f: GameState['floor'],
    gx: number, gy: number,
    x: number, y: number,
    tile: Tile,
    t: number,
    fireTileSet: Set<string>
  ): void {
    const ts = PIX_TILE;
    const h = hash(gx, gy);

    if (tile === Tile.Water || tile === Tile.WaterHeal || tile === Tile.WaterMana) {
      // 5.2 Slow drifting wave glints across connected water surface!
      const rip = tile === Tile.WaterHeal ? '#eb6c8e' : tile === Tile.WaterMana ? '#59c4ff' : '#58c0cf';
      const hi = tile === Tile.WaterHeal ? '#ffc4d4' : tile === Tile.WaterMana ? '#c4f4ff' : '#aef2fa';
      const wave1 = Math.round(Math.sin(t * 1.8 + gx * 0.9 + gy * 0.7) * 3);
      const wave2 = Math.round(Math.cos(t * 1.4 + gx * 0.6 - gy * 0.8) * 2.5);
      ctx.fillStyle = rip;
      ctx.fillRect(x + 6 + wave1, y + 8, 7, 1);
      ctx.fillRect(x + 9 + wave2, y + 16, 6, 1);
      ctx.fillStyle = hi;
      ctx.fillRect(x + 8 + wave1, y + 8, 2, 1);
    } else if (tile === Tile.Lava || tile === Tile.LavaSteamed) {
      // Magma Zemin: pulsing molten magma veins & ember glow (+ pale steam wisps when LavaSteamed!)
      const pulse = 0.65 + 0.35 * Math.sin(t * 3.4 + gx * 1.1 + gy * 0.9);
      const shift = Math.round(Math.sin(t * 1.4 + gx + gy) * 2);
      ctx.fillStyle = `rgba(255, 224, 88, ${(0.85 * pulse).toFixed(2)})`;
      ctx.fillRect(x + 4 + shift, y + 7, 6, 2);
      ctx.fillRect(x + 12 - shift, y + 15, 7, 2);
      ctx.fillStyle = `rgba(255, 118, 24, ${(0.75 * pulse).toFixed(2)})`;
      ctx.fillRect(x + 8, y + 11, 5, 2);
      if (tile === Tile.LavaSteamed) {
        const stY = Math.round((t * 12 + gx * 5 + gy * 7) % 12);
        ctx.fillStyle = 'rgba(225, 240, 250, 0.55)';
        ctx.fillRect(x + 6 + shift, y + 14 - stY, 4, 3);
        ctx.fillRect(x + 14 - shift, y + 18 - stY, 5, 3);
      }
    } else if (tile === Tile.Grass) {
      // 5.3 Animated tall grass (5 arrangements + gentle wind sway + side bend when walked through + charred stalks when burning!)
      const burning = fireTileSet.has(`${gx},${gy}`);
      const bendRec = this.grassBends.get(`${gx},${gy}`);
      const bendAmt = bendRec ? bendRec.dir * Math.sin((1 - bendRec.age / bendRec.duration) * Math.PI) * 3.8 : 0;
      const wind = Math.sin(t * 2.1 + gx * 0.7 + gy * 0.45) * 1.2 + bendAmt;
      const wInt = Math.round(wind);
      const gVar = Math.floor(h * 5);

      // 31. Biome-specific grass palettes: Köz Ocakları -> scorched ember stalks, Hatıra Sarayı -> pale spectral blue!
      const gBiome = getBiome(f.depth).id;
      const cBase = burning ? '#1e1714' : gBiome === 'ember' ? '#1c1512' : gBiome === 'palace' ? '#1b304a' : '#153d29';
      const cMid = burning ? '#382a23' : gBiome === 'ember' ? '#3d2a21' : gBiome === 'palace' ? '#46749c' : '#2d7a49';
      const cTip = burning ? '#ff8a3d' : gBiome === 'ember' ? '#9e5a34' : gBiome === 'palace' ? '#9ad4f5' : '#65c47b';

      const tuftLayouts: Array<Array<[number, number, number]>> = [
        [[3, 19, 13], [10, 20, 16], [17, 19, 12]],
        [[2, 18, 11], [7, 21, 15], [14, 19, 14], [19, 20, 10]],
        [[4, 20, 15], [12, 18, 12], [18, 21, 14]],
        [[3, 21, 12], [9, 19, 14], [15, 21, 16], [20, 18, 10]],
        [[5, 19, 14], [11, 21, 16], [16, 18, 13]],
      ];
      const tufts = tuftLayouts[gVar] ?? tuftLayouts[0];
      for (const [bx, by, bh] of tufts) {
        const tx = bx + wInt;
        ctx.fillStyle = cBase;
        ctx.fillRect(x + bx - 1, y + by - Math.round(bh * 0.5), 4, Math.round(bh * 0.55));
        ctx.fillStyle = cMid;
        ctx.fillRect(x + Math.round((bx + tx) * 0.5), y + by - bh + 2, 3, bh - 2);
        ctx.fillStyle = cTip;
        ctx.fillRect(x + tx, y + by - bh, 2, 4);
      }
    } else if (tile === Tile.StairsDown) {
      // 5.6 Soft pulsing subterranean light well inside framed stairwell (amber/crimson on #29 rich-hard alt stairs!)
      const isAltStair = !!(f.altStairs && gx === f.altStairs.x && gy === f.altStairs.y);
      const p = 0.45 + 0.35 * Math.sin(t * 2.8);
      ctx.fillStyle = isAltStair
        ? `rgba(255, 168, 72, ${(p * 0.34).toFixed(2)})`
        : `rgba(116, 224, 255, ${(p * 0.24).toFixed(2)})`;
      ctx.fillRect(x + 12, y + 13, 8, 7);
      ctx.fillStyle = isAltStair
        ? `rgba(255, 224, 140, ${(p * 0.56).toFixed(2)})`
        : `rgba(196, 246, 255, ${(p * 0.45).toFixed(2)})`;
      ctx.fillRect(x + 15, y + 16, 4, 3);
    } else if (tile === Tile.ForgeAnvil && f.forgeQuality === 2) {
      const flick = ((t * 6) | 0) % 2;
      ctx.fillStyle = flick ? '#e6511e' : '#ff7b24';
      ctx.fillRect(x + 4, y + 3, 16, 4);
      ctx.fillStyle = flick ? '#ffd666' : '#fff7bd';
      ctx.fillRect(x + 7, y + 4, 10, 2);
      ctx.fillStyle = flick ? '#ffe082' : '#7ef4ff';
      ctx.fillRect(x + 8, y + 9, 8, 1);
    } else if (tile === Tile.ForgeFloor && f.forgeQuality === 2 && h > 0.6) {
      const em = 0.45 + 0.35 * Math.sin(t * 3.8 + gx * 1.3 + gy);
      ctx.fillStyle = `rgba(255, 118, 36, ${em.toFixed(2)})`;
      ctx.fillRect(x + 4, y + ts - 2, 8, 1);
      if (h > 0.78) ctx.fillRect(x + 13, y + 9, 5, 1);
    } else if (tile === Tile.BanquetTable && (gx + gy) % 2 === 0) {
      const fl = ((t * 7) | 0) % 2;
      ctx.fillStyle = '#ff982e'; ctx.fillRect(x + 14, y + 4 - fl, 3, 3);
      ctx.fillStyle = '#fff5bd'; ctx.fillRect(x + 15, y + 5 - fl, 1, 2);
    } else if (
      (tile === Tile.ArmorRack || tile === Tile.ArmoryCrate || tile === Tile.ArmoryShields || tile === Tile.ArmoryFloor) &&
      (f.revealedRacks ?? []).includes(`${gx},${gy}`)
    ) {
      const blink = ((t * 6) | 0) % 2;
      if (tile === Tile.ArmoryFloor && (f.armoryTriggerPlates ?? []).includes(`${gx},${gy}`)) {
        ctx.strokeStyle = blink ? '#ff4268' : '#ffe082';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 4.5, y + 4.5, ts - 9, ts - 9);
      } else if (tile !== Tile.ArmoryFloor) {
        ctx.fillStyle = blink ? '#ff385c' : '#ffe082';
        ctx.fillRect(x + 10, y + 2, 4, 4);
      }
    }
  }

  // 5.5 Small non-blocking room-themed floor/corner props drawn onto static floor cache!
  private drawRoomDecorProp(ctx: CanvasRenderingContext2D, x: number, y: number, prop: string): void {
    if (prop === 'cobweb') {
      ctx.fillStyle = 'rgba(186, 198, 224, 0.32)';
      ctx.fillRect(x + 1, y + 1, 7, 1); ctx.fillRect(x + 1, y + 2, 5, 1);
      ctx.fillRect(x + 1, y + 3, 1, 5); ctx.fillRect(x + 3, y + 3, 1, 3);
      ctx.fillRect(x + 5, y + 2, 1, 2);
    } else if (prop === 'rubble') {
      ctx.fillStyle = '#181d2b'; ctx.fillRect(x + 4, y + 15, 5, 4); ctx.fillRect(x + 11, y + 17, 4, 3);
      ctx.fillStyle = '#4c5775'; ctx.fillRect(x + 4, y + 15, 4, 2); ctx.fillRect(x + 11, y + 17, 3, 2);
      ctx.fillStyle = '#6f7c9e'; ctx.fillRect(x + 5, y + 15, 2, 1);
    } else if (prop === 'vase') {
      ctx.fillStyle = 'rgba(3,4,8,0.45)'; ctx.fillRect(x + 5, y + 18, 8, 2);
      ctx.fillStyle = '#6b3e2e'; ctx.fillRect(x + 6, y + 12, 6, 6);
      ctx.fillStyle = '#995c44'; ctx.fillRect(x + 7, y + 10, 4, 3); ctx.fillRect(x + 6, y + 13, 3, 4);
      ctx.fillStyle = '#3d2219'; ctx.fillRect(x + 10, y + 15, 3, 2); // Cracked shard beside vase
    } else if (prop === 'barrel') {
      ctx.fillStyle = 'rgba(3,4,8,0.48)'; ctx.fillRect(x + 4, y + 18, 10, 3);
      ctx.fillStyle = '#5c381f'; ctx.fillRect(x + 5, y + 10, 8, 9);
      ctx.fillStyle = '#80502d'; ctx.fillRect(x + 6, y + 10, 5, 8);
      ctx.fillStyle = '#3d475e'; ctx.fillRect(x + 5, y + 12, 8, 1); ctx.fillRect(x + 5, y + 16, 8, 1);
    } else if (prop === 'bones') {
      ctx.fillStyle = '#cfc5ad';
      ctx.fillRect(x + 5, y + 15, 6, 2); ctx.fillRect(x + 4, y + 14, 2, 4);
      ctx.fillRect(x + 13, y + 13, 4, 4); // Tiny skull
      ctx.fillStyle = '#181b26'; ctx.fillRect(x + 14, y + 15, 1, 1); ctx.fillRect(x + 16, y + 15, 1, 1);
    } else if (prop === 'chains') {
      ctx.fillStyle = '#48526b';
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(x + 4 + i * 3, y + 4 + i * 2, 2, 3);
      }
      ctx.fillStyle = '#7e8ca8';
      ctx.fillRect(x + 4, y + 4, 1, 2); ctx.fillRect(x + 10, y + 8, 1, 2);
    } else if (prop === 'coal') {
      ctx.fillStyle = '#141217'; ctx.fillRect(x + 4, y + 14, 9, 5);
      ctx.fillStyle = '#2d2830'; ctx.fillRect(x + 5, y + 14, 6, 3);
      ctx.fillStyle = '#c94c24'; ctx.fillRect(x + 7, y + 16, 2, 1);
    } else if (prop === 'scrap') {
      ctx.fillStyle = '#47556e'; ctx.fillRect(x + 5, y + 14, 7, 4);
      ctx.fillStyle = '#899cb8'; ctx.fillRect(x + 6, y + 14, 4, 2);
      ctx.fillStyle = '#754d29'; ctx.fillRect(x + 13, y + 16, 5, 2);
    } else if (prop === 'goblet') {
      ctx.fillStyle = '#c99b42'; ctx.fillRect(x + 8, y + 15, 4, 3); ctx.fillRect(x + 12, y + 16, 2, 2);
      ctx.fillStyle = '#7d182d'; ctx.fillRect(x + 4, y + 17, 5, 2);
    } else if (prop === 'flowers') {
      ctx.fillStyle = '#2b6e44'; ctx.fillRect(x + 5, y + 15, 2, 4); ctx.fillRect(x + 14, y + 14, 2, 4);
      ctx.fillStyle = '#ffe585'; ctx.fillRect(x + 5, y + 14, 2, 2);
      ctx.fillStyle = '#a8e6ff'; ctx.fillRect(x + 14, y + 13, 2, 2);
    } else if (prop === 'mushrooms') {
      ctx.fillStyle = '#ded4bc'; ctx.fillRect(x + 7, y + 16, 2, 3); ctx.fillRect(x + 13, y + 17, 2, 2);
      ctx.fillStyle = '#c4513b'; ctx.fillRect(x + 5, y + 14, 6, 3); ctx.fillRect(x + 12, y + 15, 4, 2);
      ctx.fillStyle = '#fff3d6'; ctx.fillRect(x + 7, y + 15, 1, 1);
    } else if (prop === 'moss_rock') {
      ctx.fillStyle = '#3b455e'; ctx.fillRect(x + 5, y + 14, 8, 5);
      ctx.fillStyle = '#2d754c'; ctx.fillRect(x + 5, y + 13, 6, 3);
      ctx.fillStyle = '#5bb87a'; ctx.fillRect(x + 6, y + 13, 3, 1);
    } else if (prop === 'driftwood') {
      ctx.fillStyle = '#4f3522'; ctx.fillRect(x + 4, y + 15, 11, 3);
      ctx.fillStyle = '#735036'; ctx.fillRect(x + 5, y + 15, 8, 1);
    } else if (prop === 'shells') {
      // Sarnıç: midye kabukları
      ctx.fillStyle = '#1b3640'; ctx.fillRect(x + 5, y + 15, 6, 4); ctx.fillRect(x + 13, y + 17, 5, 3);
      ctx.fillStyle = '#52808c'; ctx.fillRect(x + 6, y + 15, 4, 2); ctx.fillRect(x + 14, y + 17, 3, 2);
      ctx.fillStyle = '#a4dbe6'; ctx.fillRect(x + 7, y + 15, 2, 1);
    } else if (prop === 'bucket') {
      // Sarnıç: zincirli kova
      ctx.fillStyle = '#4a5568'; ctx.fillRect(x + 8, y + 7, 2, 6);
      ctx.fillStyle = '#5c3c22'; ctx.fillRect(x + 6, y + 13, 7, 6);
      ctx.fillStyle = '#7c8ca3'; ctx.fillRect(x + 6, y + 14, 7, 1); ctx.fillRect(x + 6, y + 17, 7, 1);
    } else if (prop === 'duckweed') {
      // Sarnıç: su mercimeği
      ctx.fillStyle = '#2d7a4f'; ctx.fillRect(x + 4, y + 15, 5, 3); ctx.fillRect(x + 12, y + 13, 6, 3);
      ctx.fillStyle = '#6ad488'; ctx.fillRect(x + 5, y + 15, 2, 2); ctx.fillRect(x + 14, y + 14, 3, 1);
    } else if (prop === 'mini_anvil') {
      // Köz: küçük demirci örsü
      ctx.fillStyle = '#1c1e26'; ctx.fillRect(x + 5, y + 13, 12, 3); ctx.fillRect(x + 8, y + 16, 6, 3);
      ctx.fillStyle = '#5c6678'; ctx.fillRect(x + 6, y + 13, 10, 1);
    } else if (prop === 'hot_rod') {
      // Köz: kızgın demir çubuk
      ctx.fillStyle = '#383238'; ctx.fillRect(x + 4, y + 16, 8, 2);
      ctx.fillStyle = '#ff6f24'; ctx.fillRect(x + 12, y + 16, 6, 2);
      ctx.fillStyle = '#ffe585'; ctx.fillRect(x + 15, y + 16, 3, 1);
    } else if (prop === 'censer') {
      // Ay Tapınağı: gümüş tütsülük
      ctx.fillStyle = '#8b99b8'; ctx.fillRect(x + 8, y + 15, 6, 4); ctx.fillRect(x + 9, y + 13, 4, 2);
      ctx.fillStyle = '#c8e4ff'; ctx.fillRect(x + 10, y + 9, 2, 3);
    } else if (prop === 'cracked_mirror') {
      // Ay & Saray: çatlak gümüş ayna
      ctx.fillStyle = '#5e6b8a'; ctx.fillRect(x + 6, y + 11, 10, 8);
      ctx.fillStyle = '#c8e6ff'; ctx.fillRect(x + 7, y + 12, 8, 6);
      ctx.fillStyle = '#252c40'; ctx.fillRect(x + 9, y + 13, 1, 4); ctx.fillRect(x + 10, y + 15, 3, 1);
    } else if (prop === 'silver_lamp') {
      // Ay & Saray: gümüş kandil
      ctx.fillStyle = '#9aaad0'; ctx.fillRect(x + 7, y + 15, 8, 3); ctx.fillRect(x + 9, y + 13, 4, 2);
      ctx.fillStyle = '#e8f7ff'; ctx.fillRect(x + 10, y + 11, 2, 2);
    } else if (prop === 'inverted_chair') {
      // Saray: ters duran eşya (ayakları yukarıda sandalye!)
      ctx.fillStyle = '#52436e'; ctx.fillRect(x + 6, y + 15, 10, 3);
      ctx.fillStyle = '#7e6da3'; ctx.fillRect(x + 7, y + 10, 2, 5); ctx.fillRect(x + 13, y + 10, 2, 5);
    } else if (prop === 'ghost_sword') {
      // Saray: kahramanın eski silahının solgun hayalet kopyası
      ctx.fillStyle = 'rgba(156, 236, 255, 0.55)';
      ctx.fillRect(x + 5, y + 15, 11, 2); ctx.fillRect(x + 13, y + 13, 2, 6);
      ctx.fillStyle = 'rgba(255, 238, 170, 0.65)';
      ctx.fillRect(x + 15, y + 15, 3, 2);
    }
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

      // 2. Solid stone cap fill for thin/protruding walls (!s with open space on opposite or 2+ sides)
      // Prevents thin walls between rooms/corridors from looking like hollow black doorways!
      if (!s && ((w && e) || (n && (w || e)))) {
        ctx.fillStyle = '#242c40';
        ctx.fillRect(x, y, ts, ts);
        ctx.fillStyle = '#181e2e';
        ctx.fillRect(x + 4, y + 10, ts - 8, 1);
        ctx.fillRect(x + 4, y + 18, ts - 8, 1);
        ctx.fillRect(x + 12, y + 5, 1, 5);
        ctx.fillRect(x + 9, y + 11, 1, 7);
        ctx.fillStyle = '#313c57';
        ctx.fillRect(x + 5, y + 6, 6, 4);
        ctx.fillRect(x + 13, y + 12, 6, 5);
      }

      // 2b. South wall rim (when room is directly above)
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
      // 26. Distinct Per-Biome Stone Flagstone Patterns (cached once per floor — ZERO per-frame cost!)
      const bId = getBiome(f.depth).id;
      const v = Math.floor(h * 6);
      const baseCols = ['#2a3147', '#262d42', '#282f45', '#242a3d', '#293046', '#272e43'];
      ctx.fillStyle = baseCols[v] ?? '#282f44';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = 'rgba(64, 76, 108, 0.34)';
      ctx.fillRect(x + 1, y + 1, ts - 2, 1);
      ctx.fillStyle = 'rgba(14, 18, 28, 0.36)';
      ctx.fillRect(x, y + ts - 1, ts, 1);
      ctx.fillRect(x + ts - 1, y, 1, ts);

      if (bId === 'crypt') {
        // Mahzen: mezar kapağı çerçevesi ve taşa gömülü kemik parçaları
        if (v === 1) {
          ctx.strokeStyle = 'rgba(16, 20, 32, 0.6)'; ctx.lineWidth = 1;
          ctx.strokeRect(x + 3.5, y + 3.5, ts - 7, ts - 7);
          ctx.fillStyle = 'rgba(84, 98, 134, 0.35)'; ctx.fillRect(x + 5, y + 5, ts - 10, 1);
        } else if (v === 2) {
          // Embedded bleached bone rib inside weathered crypt flagstone
          ctx.fillStyle = '#aba38f';
          ctx.fillRect(x + 6, y + 12, 7, 2); ctx.fillRect(x + 5, y + 11, 2, 4); ctx.fillRect(x + 12, y + 11, 2, 4);
        } else if (v === 4) {
          ctx.fillStyle = '#1f543d'; ctx.fillRect(x + 2, y + 18, 7, 4);
          ctx.fillStyle = '#3f966a'; ctx.fillRect(x + 3, y + 19, 4, 2);
        } else if (v === 5) {
          ctx.fillStyle = 'rgba(14, 18, 28, 0.42)';
          ctx.fillRect(x + 12, y + 2, 1, ts - 4); ctx.fillRect(x + 4, y + 12, ts - 8, 1);
        }
      } else if (bId === 'cistern') {
        // Sarnıç: yosunlu, damarlı, ıslak parlayan taş
        if (v === 1 || v === 3) {
          // Wet specular stone glint + damp dark pool stain
          ctx.fillStyle = 'rgba(12, 24, 38, 0.44)'; ctx.fillRect(x + 3, y + 10, 14, 9);
          ctx.fillStyle = 'rgba(155, 224, 245, 0.32)'; ctx.fillRect(x + 5, y + 12, 7, 1); ctx.fillRect(x + 11, y + 15, 4, 1);
        } else if (v === 2) {
          // Organic wet mineral vein
          ctx.fillStyle = '#1b474f';
          ctx.fillRect(x + 4, y + 7, 4, 1); ctx.fillRect(x + 8, y + 8, 5, 1); ctx.fillRect(x + 13, y + 9, 4, 1);
        } else if (v === 4) {
          // Thick wet moss seam
          ctx.fillStyle = '#1e5c45'; ctx.fillRect(x + 2, y + 16, 10, 5);
          ctx.fillStyle = '#47a87c'; ctx.fillRect(x + 3, y + 17, 6, 2);
        }
      } else if (bId === 'ember') {
        // Köz: dövme demir levha ve köşe perçinleri!
        ctx.fillStyle = 'rgba(12, 14, 22, 0.52)';
        ctx.fillRect(x + 1, y + ts - 2, ts - 2, 1); ctx.fillRect(x + ts - 2, y + 1, 1, ts - 2);
        ctx.fillStyle = 'rgba(120, 132, 158, 0.55)';
        ctx.fillRect(x + 3, y + 3, 2, 2); ctx.fillRect(x + ts - 5, y + 3, 2, 2);
        ctx.fillRect(x + 3, y + ts - 5, 2, 2); ctx.fillRect(x + ts - 5, y + ts - 5, 2, 2);
        if (v === 4) {
          ctx.fillStyle = 'rgba(255, 118, 36, 0.45)';
          ctx.fillRect(x + 6, y + ts - 2, 9, 1);
        } else if (v === 2) {
          ctx.fillStyle = 'rgba(14, 16, 24, 0.45)';
          ctx.fillRect(x + 2, y + 12, ts - 4, 1);
        }
      } else if (bId === 'moon') {
        // Ay Tapınağı: açık mermer damarları ve gümüş kakma hilal!
        ctx.fillStyle = 'rgba(182, 198, 232, 0.24)'; ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
        if (v === 1 || v === 3) {
          // Silver inlaid crescent arc in marble slab
          ctx.fillStyle = '#d4e4ff';
          ctx.fillRect(x + 10, y + 8, 4, 1); ctx.fillRect(x + 9, y + 9, 2, 5); ctx.fillRect(x + 10, y + 14, 4, 1);
        } else if (v === 2 || v === 5) {
          // Fine diagonal pale marble vein
          ctx.fillStyle = 'rgba(145, 164, 205, 0.36)';
          ctx.fillRect(x + 4, y + 16, 4, 1); ctx.fillRect(x + 8, y + 14, 5, 1); ctx.fillRect(x + 13, y + 11, 5, 1);
        }
      } else {
        // Hatıra Sarayı: aynalı taş ve ortasında soluk mühür!
        if (v === 1 || v === 4) {
          // Faint luminous memory seal at tile center
          ctx.fillStyle = 'rgba(156, 224, 255, 0.24)';
          ctx.fillRect(x + 11, y + 7, 2, 10); ctx.fillRect(x + 7, y + 11, 10, 2);
          ctx.fillStyle = 'rgba(255, 234, 168, 0.28)';
          ctx.fillRect(x + 11, y + 11, 2, 2);
        } else if (v === 2 || v === 5) {
          // Diagonal mirror-stone sheen reflection
          ctx.fillStyle = 'rgba(210, 236, 255, 0.22)';
          ctx.fillRect(x + 5, y + 6, 4, 1); ctx.fillRect(x + 8, y + 9, 5, 1); ctx.fillRect(x + 12, y + 12, 4, 1);
        }
      }
    }

    // 5.5 Render room-themed non-blocking floor decor props (only on clean floor tiles)
    const decor = this.roomDecorMap.get(`${gx},${gy}`);
    if (decor && (tile === Tile.Floor || tile === Tile.ForgeFloor || tile === Tile.ArmoryFloor || tile === Tile.Grass)) {
      this.drawRoomDecorProp(ctx, x, y, decor);
    }

    // Crisp wall shadows cast onto floor
    if (at(gx, gy - 1) === Tile.Wall) { ctx.fillStyle = 'rgba(3,4,8,0.52)'; ctx.fillRect(x, y, ts, 4); }
    if (at(gx - 1, gy) === Tile.Wall) { ctx.fillStyle = 'rgba(3,4,8,0.32)'; ctx.fillRect(x, y, 3, ts); }
    if (at(gx + 1, gy) === Tile.Wall) { ctx.fillStyle = 'rgba(3,4,8,0.32)'; ctx.fillRect(x + ts - 3, y, 3, ts); }

    if (tile === Tile.Water || tile === Tile.WaterHeal || tile === Tile.WaterMana) {
      // 5.2 Seamless connected water surface: zero seams between adjacent water tiles, shoreline foam ONLY on dry edges!
      const isWet = (tt: Tile) =>
        tt === Tile.Water || tt === Tile.WaterHeal || tt === Tile.WaterMana || tt === Tile.FrozenWater;
      const wN = isWet(at(gx, gy - 1)), wS = isWet(at(gx, gy + 1));
      const wW = isWet(at(gx - 1, gy)), wE = isWet(at(gx + 1, gy));
      const pN = wN ? 0 : 2, pS = wS ? 0 : 2, pW = wW ? 0 : 2, pE = wE ? 0 : 2;
      const rim = tile === Tile.WaterHeal ? '#4d1324' : tile === Tile.WaterMana ? '#112957' : '#123a47';
      const body = tile === Tile.WaterHeal ? '#8c223f' : tile === Tile.WaterMana ? '#1e529e' : '#1e5c6e';
      const foam = tile === Tile.WaterHeal ? 'rgba(255, 188, 206, 0.55)' : tile === Tile.WaterMana ? 'rgba(180, 236, 255, 0.55)' : 'rgba(164, 236, 245, 0.50)';

      ctx.fillStyle = rim;
      ctx.fillRect(x + pW, y + pN, ts - pW - pE, ts - pN - pS);
      ctx.fillStyle = body;
      ctx.fillRect(x + (wW ? 0 : 3), y + (wN ? 0 : 3), ts - (wW ? 0 : 3) - (wE ? 0 : 3), ts - (wN ? 0 : 3) - (wS ? 0 : 3));
      // Pale shoreline foam ONLY along non-water edges!
      ctx.fillStyle = foam;
      if (!wN) ctx.fillRect(x + (wW ? 0 : 3), y + 3, ts - (wW ? 0 : 3) - (wE ? 0 : 3), 1);
      if (!wS) ctx.fillRect(x + (wW ? 0 : 3), y + ts - 4, ts - (wW ? 0 : 3) - (wE ? 0 : 3), 1);
      if (!wW) ctx.fillRect(x + 3, y + (wN ? 0 : 3), 1, ts - (wN ? 0 : 3) - (wS ? 0 : 3));
      if (!wE) ctx.fillRect(x + ts - 4, y + (wN ? 0 : 3), 1, ts - (wN ? 0 : 3) - (wS ? 0 : 3));
    } else if (tile === Tile.FrozenWater) {
      const isWet = (tt: Tile) =>
        tt === Tile.Water || tt === Tile.WaterHeal || tt === Tile.WaterMana || tt === Tile.FrozenWater;
      const wN = isWet(at(gx, gy - 1)), wS = isWet(at(gx, gy + 1));
      const wW = isWet(at(gx - 1, gy)), wE = isWet(at(gx + 1, gy));
      const pN = wN ? 0 : 2, pS = wS ? 0 : 2, pW = wW ? 0 : 2, pE = wE ? 0 : 2;
      ctx.fillStyle = '#3a84a8';
      ctx.fillRect(x + pW, y + pN, ts - pW - pE, ts - pN - pS);
      ctx.fillStyle = '#6cc6e0';
      ctx.fillRect(x + (wW ? 0 : 3), y + (wN ? 0 : 3), ts - (wW ? 0 : 3) - (wE ? 0 : 3), ts - (wN ? 0 : 3) - (wS ? 0 : 3));
      // Glossy diagonal specular ice sheen + crisp frost cracks!
      ctx.fillStyle = '#bff4ff';
      ctx.fillRect(x + 5, y + 5, 5, 1); ctx.fillRect(x + 6, y + 6, 5, 1); ctx.fillRect(x + 7, y + 7, 4, 1);
      ctx.fillStyle = '#eafcff';
      ctx.fillRect(x + 14, y + 14, 4, 1); ctx.fillRect(x + 15, y + 13, 2, 1);
      ctx.fillStyle = '#2c6887';
      ctx.fillRect(x + 11, y + 10, 5, 1); ctx.fillRect(x + 13, y + 11, 1, 4);
    } else if (tile === Tile.Lava || tile === Tile.LavaSteamed) {
      // Molten volcanic magma tile (darker crust when steamed once!)
      ctx.fillStyle = tile === Tile.LavaSteamed ? '#40241c' : '#631b0e';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = tile === Tile.LavaSteamed ? '#993616' : '#d44211';
      ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
      ctx.fillStyle = tile === Tile.LavaSteamed ? '#d9691e' : '#ff8c24';
      ctx.fillRect(x + 4, y + 5, 8, 4);
      ctx.fillRect(x + 11, y + 13, 9, 4);
      ctx.fillStyle = tile === Tile.LavaSteamed ? '#302420' : '#421912';
      ctx.fillRect(x + 13, y + 4, 6, 5);
      ctx.fillRect(x + 3, y + 14, 6, 5);
    } else if (tile === Tile.CooledLava) {
      // Solidified cooled dark basalt/obsidian floor (safe, no longer burns!)
      ctx.fillStyle = '#181a22';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#252936';
      ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
      ctx.fillStyle = '#101218';
      ctx.fillRect(x + 5, y + 7, 10, 1);
      ctx.fillRect(x + 11, y + 8, 1, 8);
      ctx.fillStyle = '#383e52';
      ctx.fillRect(x + 6, y + 6, 4, 1);
      ctx.fillRect(x + 14, y + 16, 4, 1);
    } else if (tile === Tile.Bridge) {
      ctx.fillStyle = '#174857'; ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#633f24'; ctx.fillRect(x + 2, y, ts - 4, ts);
      ctx.fillStyle = '#8c5a35'; ctx.fillRect(x + 3, y + 1, ts - 6, 4); ctx.fillRect(x + 3, y + 12, ts - 6, 4);
      ctx.fillStyle = '#2e1b0e'; ctx.fillRect(x + 2, y + 8, ts - 4, 1); ctx.fillRect(x + 2, y + 19, ts - 4, 1);
    } else if (tile === Tile.Grass) {
      const gBiome = getBiome(f.depth).id;
      ctx.fillStyle = gBiome === 'ember' ? 'rgba(34, 22, 18, 0.62)' : gBiome === 'palace' ? 'rgba(26, 48, 74, 0.56)' : 'rgba(20, 46, 30, 0.55)';
      ctx.fillRect(x + 2, y + 14, ts - 4, 8);
    } else if (tile === Tile.GrassTrampled) {
      const gBiome = getBiome(f.depth).id;
      ctx.fillStyle = gBiome === 'ember' ? '#241915' : gBiome === 'palace' ? '#213a59' : '#1c402c';
      ctx.fillRect(x + 3, y + 14, 6, 4); ctx.fillRect(x + 12, y + 15, 8, 4); ctx.fillRect(x + 7, y + 10, 6, 3);
      ctx.fillStyle = gBiome === 'ember' ? '#5c3a28' : gBiome === 'palace' ? '#588cb8' : '#336b47';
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
      // #30 Kilitli Kestirme Kapı: kalın demir sürgü çubuğu & arka tarafı gösteren pirinç mandal!
      const owd = (f.oneWayDoors ?? []).find((d) => !d.unlocked && d.x === gx && d.y === gy);
      if (owd) {
        if (horiz) {
          ctx.fillStyle = '#202636'; ctx.fillRect(x + 4, y + 12, ts - 8, 3);
          ctx.fillStyle = '#8b99b5'; ctx.fillRect(x + 5, y + 12, ts - 10, 1);
          // Brass latch arrow on unlockable side
          ctx.fillStyle = '#f0c464';
          ctx.fillRect(x + 10, owd.openDy < 0 ? y + 6 : y + 18, 4, 2);
        } else {
          ctx.fillStyle = '#202636'; ctx.fillRect(x + 10, y + 4, 4, ts - 8);
          ctx.fillStyle = '#8b99b5'; ctx.fillRect(x + 11, y + 5, 1, ts - 10);
          ctx.fillStyle = '#f0c464';
          ctx.fillRect(owd.openDx < 0 ? x + 6 : x + 16, y + 10, 2, 4);
        }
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
      // 5.6 Immediately readable framed stairwell (#29 rich-hard alt stairs: gilded crimson-brass curb!)
      const isAltStair = !!(f.altStairs && gx === f.altStairs.x && gy === f.altStairs.y);
      ctx.fillStyle = '#141926'; ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
      ctx.fillStyle = isAltStair ? '#d99c4a' : '#7c8cb0'; ctx.fillRect(x + 1, y + 1, ts - 2, 2); ctx.fillRect(x + 1, y + 1, 2, ts - 2);
      ctx.fillStyle = isAltStair ? '#8a323e' : '#475473'; ctx.fillRect(x + 1, y + ts - 3, ts - 2, 2); ctx.fillRect(x + ts - 3, y + 1, 2, ts - 2);
      // Corner keystone studs
      ctx.fillStyle = isAltStair ? '#ffe07a' : '#d4ae62';
      ctx.fillRect(x + 1, y + 1, 2, 2); ctx.fillRect(x + ts - 3, y + 1, 2, 2);
      ctx.fillRect(x + 1, y + ts - 3, 2, 2); ctx.fillRect(x + ts - 3, y + ts - 3, 2, 2);
      // Deep inner shaft
      ctx.fillStyle = '#05070e'; ctx.fillRect(x + 3, y + 3, ts - 6, ts - 6);
      // 4 descending stone steps stepping down into the shaft!
      ctx.fillStyle = isAltStair ? '#c28d64' : '#8b9bc0'; ctx.fillRect(x + 4, y + 4, 16, 2);
      ctx.fillStyle = isAltStair ? '#8c5342' : '#5e6d91'; ctx.fillRect(x + 4, y + 6, 16, 2);
      ctx.fillStyle = isAltStair ? '#663434' : '#4a5778'; ctx.fillRect(x + 4, y + 9, 13, 3);
      ctx.fillStyle = isAltStair ? '#472129' : '#333d57'; ctx.fillRect(x + 4, y + 13, 10, 3);
      ctx.fillStyle = isAltStair ? '#2b131b' : '#20273b'; ctx.fillRect(x + 4, y + 17, 7, 3);
      // Subtle light emerging from deep stairwell bottom-right
      ctx.fillStyle = isAltStair ? '#8c3d22' : '#2b5875'; ctx.fillRect(x + 13, y + 14, 7, 6);
      ctx.fillStyle = isAltStair ? '#ffae52' : '#5cb8d6'; ctx.fillRect(x + 15, y + 16, 4, 3);
    } else if (tile === Tile.TrapHidden) {
      // Subtle floor tell for observant players (3.3): hairline pressure-plate seam & tiny dark pin marks — never flashy!
      ctx.strokeStyle = 'rgba(7, 9, 16, 0.34)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 4.5, y + 4.5, 15, 15);
      ctx.fillStyle = 'rgba(138, 154, 188, 0.16)';
      ctx.fillRect(x + 5, y + 5, 13, 1);
      ctx.fillStyle = 'rgba(8, 10, 18, 0.42)';
      ctx.fillRect(x + 7, y + 7, 1, 1);
      ctx.fillRect(x + 16, y + 16, 1, 1);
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
      // 5.7 Realistic Armorer Mannequin Stand + Draped Steel Breastplate, Helm & Side Heater Shield (no boxy square!)
      ctx.fillStyle = 'rgba(3,4,8,0.52)'; ctx.fillRect(x + 4, y + 19, 16, 3);
      // Wooden tripod cross-base + vertical center post + shoulder crossbar
      ctx.fillStyle = '#3d2413'; ctx.fillRect(x + 6, y + 18, 12, 2); ctx.fillRect(x + 10, y + 15, 2, 5);
      ctx.fillStyle = '#6b4223'; ctx.fillRect(x + 10, y + 4, 2, 14); ctx.fillRect(x + 4, y + 8, 14, 2);
      if (tile === Tile.ArmorRack) {
        // Crested Steel Helm perched atop the post
        ctx.fillStyle = '#111622'; ctx.fillRect(x + 7, y + 2, 8, 6);
        ctx.fillStyle = '#8fa4c4'; ctx.fillRect(x + 8, y + 3, 6, 4);
        ctx.fillStyle = '#d4e6fc'; ctx.fillRect(x + 9, y + 3, 3, 2);
        // Sculpted Tapered Breastplate + Layered Shoulder Pauldrons
        ctx.fillStyle = '#111622';
        ctx.fillRect(x + 4, y + 8, 14, 5);
        ctx.fillRect(x + 6, y + 13, 10, 4);
        ctx.fillStyle = '#637694';
        ctx.fillRect(x + 5, y + 9, 12, 4);
        ctx.fillRect(x + 7, y + 13, 8, 3);
        ctx.fillStyle = '#a8c2e0';
        ctx.fillRect(x + 6, y + 9, 10, 2);
        ctx.fillStyle = '#d4a64c';
        ctx.fillRect(x + 9, y + 12, 4, 1); // Brass belt clasp
        // Angled Heater Shield leaning against the right side of the stand!
        ctx.fillStyle = '#111622'; ctx.fillRect(x + 15, y + 11, 7, 9);
        ctx.fillStyle = '#5c3b22'; ctx.fillRect(x + 16, y + 12, 5, 7);
        ctx.fillStyle = '#9db4d4'; ctx.fillRect(x + 16, y + 12, 5, 1); ctx.fillRect(x + 16, y + 18, 5, 1);
        ctx.fillStyle = '#e0b454'; ctx.fillRect(x + 18, y + 14, 2, 2);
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
      // 28. Biome-adapted ceremonial floor rug (Royal Crimson in Crypt/Duelist, Moon Indigo-Gold in Moon, Pale Mirror Silk in Palace!)
      const inBossArena = (f.rooms ?? []).some((rm) => rm.roomType === 'boss_arena' && gx >= rm.x && gx < rm.x + rm.w && gy >= rm.y && gy < rm.y + rm.h);
      const bId = getBiome(f.depth).id;
      const cN = at(gx, gy - 1) === Tile.CarpetRed, cS = at(gx, gy + 1) === Tile.CarpetRed;
      const cW = at(gx - 1, gy) === Tile.CarpetRed, cE = at(gx + 1, gy) === Tile.CarpetRed;
      const darkCol = inBossArena && bId === 'moon' ? '#1c183d' : inBossArena && bId === 'palace' ? '#1e2c42' : inBossArena && bId === 'ember' ? '#361a14' : '#691224';
      const midCol  = inBossArena && bId === 'moon' ? '#2e2763' : inBossArena && bId === 'palace' ? '#2d4466' : inBossArena && bId === 'ember' ? '#59251a' : '#8f1b32';
      const trimCol = inBossArena && bId === 'moon' ? '#ffe285' : inBossArena && bId === 'palace' ? '#9ce6ff' : inBossArena && bId === 'ember' ? '#ff9c42' : '#d9ab50';
      ctx.fillStyle = darkCol; ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = midCol; ctx.fillRect(x + (cW ? 0 : 2), y + (cN ? 0 : 2), ts - (cW ? 0 : 2) - (cE ? 0 : 2), ts - (cN ? 0 : 2) - (cS ? 0 : 2));
      ctx.fillStyle = trimCol;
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
