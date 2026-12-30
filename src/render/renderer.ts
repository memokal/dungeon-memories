import { DashCue } from './dashfx';
import { sfx } from '../audio/sfx';
import { computeWeaponGrip } from '../core/dungeon';
import { hasLineOfSight, isWalkableTile, Point } from '../core/fov';
import { ChestTier, Enemy, EnemyKind,
  RareId, FloatingText, GameEvent, GameState, HeroCastingState, Item, ItemQuality, MagicElement, PotionEffectId, Tile, VisualStyleId } from '../core/types';
import { getBiome, getFloorStone, StoneTone } from '../core/biomes';
import { isWaterMaterial } from '../core/materials';
import { hexToRgb, lift, toneImageData } from './tone';
import { drawWithSilhouetteFlash, defaultVisualWeaponWeight, drawArrowGraphic, drawChestAnimated, drawDeathRemnant, drawHeroDeath, drawHeroModular, drawItemIcon, drawMonsterCraft, drawMonsterDeath, drawSpellIcon, drawWeaponMasterCraft, HeroVisualGear } from './art';

import { compactFloatText, drawFloatIcon, FloatIcon } from './floatfx';
import { INGREDIENTS, MEALS } from '../core/cooking';
import { BASIN_GLOW, drawCoatBasin, drawPoisonOverlay, fxDrawIn, fxOilHit } from './coatfx';
import { WEAPON_OILS } from '../core/oils';
import { doorLeaf, drawDoorCracks, drawDoorGashes, drawHideGrass, drawLockKey, drawPillarCrack, drawRubble, drawSearchMark, drawStump, fxPillarFall, fxRubbleBurst, PILLAR_FALL_HIT } from './escapefx';
import { drawBeam, drawBloodSeal, drawCampfire, drawCrystal, drawEyeGate, drawFlameGate, drawHutRoof, drawIronGate, drawLamp, drawLever, drawMirror, drawPlate, drawRuneStone, drawSarcophagus, drawTablet, drawWoodDoor, fxBloodPrice, fxGate, fxRuneShock, fxShardJoin, paintChasm, paintLogWall, RUNE_SHOCK_AT } from './trialfx';
import {
  drawCorrosion, drawDrips, drawUpdraft, FilmLayer, fxAwaken, fxCook, fxCorrode, fxFlashBurst, fxLiftOff, fxLightBounce, fxMapReveal, fxMorph, fxSpray, fxWindSweep, liftOffset,
} from './filmfx';
import {
  drawEmberFeet, drawLightDecoy, drawRampart, drawSoulRing, drawSoulThread, drawStormRod, drawWindWall, FREEZE_SPREAD, fxDecoyBurst, fxEmberGather, fxFrostSpread, fxMasteryOpen,
  fxRampartSink, fxSoulPain, fxWindReturn, MASTERY_MERGE, PAIN_RUN, WIND_IN, WIND_OUT, WIND_TURN,
} from './masteryfx';
import { drawCageBase, drawCagedPrisoner, drawFlaskAim, drawMerchantFigure, drawStallRug, FREE_RUN, fxCageBurst, fxChainLash, fxFlaskToss, fxGhostReveal, fxPrisonerFree, isFolkKind, NPC_CALM } from './npcfx';
import { drawAimSeal, drawClanBanner, drawClanBox, drawEnvoy, drawEnvoyFlag, drawPlinth, drawSealStone, drawVeilRipple, fxClanBlast, fxClanBlink, fxClanMark, fxEnvoyLeave, fxSealWake, fxShieldClang, fxStandFast, fxVeil } from './clanfx';
import { CAST_RISE, drawDeepSwell, drawGateSign, drawLidLever, drawLidRune, drawMemoryAltar, drawMemoryPrint, drawSilverLine, drawSilverMirror, drawSmelter, drawTwinPlate, drawValve, fxCasting, fxDrainSwirl, fxKeyInLock, fxMemoryBreak, fxMemoryWalk, fxTwinGlass, MEMORY_STEP, paintDeepWater } from './biomefx';
import { HOLD_TURNS } from '../core/clans';
import { isLimping } from '../core/bestiary';
import { drawMoodSigns, easeMood, fxStomp, LOW_HEAD, makeMoodView, MoodView, poseMood, ROAR_STOMP, startBeat } from './moodfx';
import { HUSH_RADIUS } from '../core/rares';
import { drawHarunSkull, drawHush, fxBones, fxGulp, fxHushed, fxRewind } from './rarefx';
import {
  drawBladeCharge, drawBreath, drawRamReady, fxBladeBurst, fxBloodPay, fxBrace, fxBreathIn, fxForget, fxHear, fxHushKill, fxHushStep, fxPlant, fxRamHit, fxRamRun, fxRekindle, fxSwap, fxTickle, fxTracks, fxTraitGain, fxTraitPop,
} from './traitfx';
import { makeLateView, drawWeb, drawWebWrap, easeLate, fxBellowsBurst, fxGust, fxMagnetCatch, fxMagnetDead, fxMagnetPull, fxMarbleDust, fxWebBurn, fxWebCut, fxWebShot, isLateMonster, lateStill, LateView, WebLayer } from './lateMonsters';
import { drawHoleLight, fxFloorCollapse, fxFloorCrack, fxItemPlunge } from './pitfx';
import { drawFloorPlug, drawGreatBrazier, drawPushMark, drawWell, drawWellRail, drawWellStone, fxTorchSteam, fxWellDrop, WELL_BOOM, WELL_DROP, WELL_ROLL } from './linkfx';
import { DARK_SIGHT, pushSpot, TORCH_REACH } from '../core/links';
import { DIRS, traceBeam } from '../core/trials';
import { GOLEM_FOOTFALL, GOLEM_STEP_DUR, GolemPose, golemSettle, golemTravel } from './golem';
import { BOTTLE_FREEZE_BREAK, flightPose, fxBottleFreeze, fxPaperBurn, ItemFlight } from './itemfx';
import { getWeaponClassFromVisual } from '../core/weaponSkills';
import { fxArmorChips, fxClash, fxDoorSplit, fxOverflow, fxQuake, drawBrokenShield, drawPinnedFoot } from './skillfx';
import { AXE_PULL_AT, BOW_RELEASE, DIP_OUT_AT, FLURRY_AT, THROW_RELEASE, getCastHold, getCastTiming, SKILL_TIMING, SkillAnimId, WHIRL_SPIN } from './skillpose';
import {
  BOLT_HOP, drawBoulder, drawCastPrep, drawGroundMark, drawLightSanctum, drawTsunamiWave, drawVortexColumn, drawVortexFloor, drawWhirlSweep,
  fxBlast, fxBoulderShot, fxChainBolt, fxDashStreak, fxDust, fxFlashCone, fxGolemFall, fxGolemGather, fxLightShaft, fxMoltenSpit, fxShadowPool,
  GOLEM_ASSEMBLE, GOLEM_PIECES, golemRevealY, GroundMark, GroundMarkKind, SceneFx,
} from './spellfx';

/** Tüccarın atışı: hareketin süresi ve şişenin elden çıktığı an */
const FLASK_CAST = 0.5;
const FLASK_OUT = 0.2;
const PIX_TILE = 24;

type ReactKind = 'crush' | 'slash' | 'pierce' | 'stagger' | 'blind';
interface ReactAnim { kind: ReactKind; age: number; dur: number; dir: number; mag: number }

/** Bütün bedenle yapılan beceri. delay bitince age ilerler; reach: hedefe doğru kaç kare adım atılır. */
interface HeroSkillAnim {
  id: SkillAnimId;
  delay: number;
  age: number;
  dx: number;
  dy: number;
  reach: number;
  ux: number;
  uy: number;
}

/** Kahramanın konumunu durumdan bağımsız taşıyan yol (kayma, atılış, itilme) */
interface HeroPath {
  delay: number;
  age: number;
  dur: number;
  x0: number; y0: number;
  mx: number; my: number;
  x1: number; y1: number;
  /** Yol boyunca bakış; bitince durumdaki yön geçerli olur */
  facing: 1 | -1;
  ghosts: boolean;
}

const SKILL_EVENTS: Partial<Record<GameEvent['type'], SkillAnimId>> = {
  weapon_whirlwind: 'whirl', weapon_spear_overhead: 'spear', weapon_fist_blast: 'fist',
  weapon_axe_bleed: 'axe', weapon_dagger_leap: 'dagger', boulder_kick: 'kick', thunder_dash: 'dash', weapon_dip: 'dip',
  weapon_flurry: 'flurry', weapon_split: 'split', weapon_throw: 'throw', weapon_quake: 'quake', weapon_sunder: 'sunder',
  weapon_pin: 'pin', weapon_volley: 'volley', weapon_drain: 'drain', weapon_overflow: 'overflow', weapon_guard: 'parry',
};
const SPELL_EVENTS: Partial<Record<GameEvent['type'], string>> = {
  fireball_blast: 'fireball', magma_erupt: 'magma_ground', water_prison_cast: 'water_prison', tsunami_surge: 'tsunami',
  boulder_kick: 'boulder_kick', golem_transform: 'golem_form', vortex_pull: 'cyclone_vortex', gale_push: 'gale_force',
  chain_lightning: 'chain_lightning', shock_imbue: 'shock_imbue', thunder_dash: 'thunder_dash', light_sanctum: 'radiant_sanctum',
  solar_flash: 'solar_flash', dominate_bind: 'dominate', summon_servants: 'summon_servants',
  ember_walk: 'ember_walk', deep_freeze: 'deep_freeze', stone_rampart: 'stone_rampart', wind_wall: 'wind_wall', storm_rod: 'storm_rod', light_decoy: 'light_decoy', soul_bind: 'soul_bind',
};
/** Hazırlığı her tur yükselen büyük büyüler */
const RITUAL_SPELLS = new Set(['magma_ground', 'tsunami', 'golem_form', 'thunder_dash', 'solar_flash', 'summon_servants']);
const SKILL_DEMO: Record<string, SkillAnimId> = {
  sword_whirlwind: 'whirl', spear_overhead: 'spear', fist_concussive: 'fist', axe_cleave_bleed: 'axe', dagger_shadow_leap: 'dagger',
  sword_parry: 'parry_hit', spear_brace: 'brace_hit', fist_flurry: 'flurry', axe_split: 'split', dagger_throw: 'throw',
  mace_sunder: 'sunder', mace_quake: 'quake', bow_pin: 'pin', bow_volley: 'volley', staff_drain: 'drain', staff_overflow: 'overflow',
};
/** Düşman savuşturulan darbesini ya da mızrağa sokulan adımını attıktan ne kadar sonra karşılık başlar (sn) */
const COUNTER_LEAD = { parry_hit: 0.10, brace_hit: 0.06 };
const isStance = (id: SkillAnimId): boolean => id === 'parry' || id === 'brace';
/** Yoğunlaşırken tekme/atılış için beklenen kare (sn) */
const SKILL_HOLD: Record<string, number> = { boulder_kick: 0.06, thunder_dash: 0.08 };
const HIT_ICON: Record<string, FloatIcon> = { slash: 'slash', pierce: 'pierce', crush: 'crush' };
const MARK_CAP = 80;
/** İtilen birinin yolu ne kadar sürer (sn) */
/** Lahit kapağının kayma süresi */
const SARC_OPEN = 0.45;
const shoveTime = (dx: number, dy: number): number => Math.max(0.11, Math.min(0.24, Math.max(Math.abs(dx), Math.abs(dy)) * 0.05));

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
  kind: 'arrow' | 'spell' | 'bone';
  element?: MagicElement;
  quality?: ItemQuality;
  isBolt?: boolean;
  tintColor?: string;
  /** Mıknatısa kapılan metal bu noktaya doğru gider, sonra kıvrılır */
  bend?: { x: number; y: number };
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
  bend?: { x: number; y: number };
  /** Yay çizmeden, düz uçar */
  flat?: boolean;
  /** Yol boyunca kaç yarım tur döner */
  spin?: number;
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
  /** Hareketin değme pozu (faz) tam bu anda (sn) gelsin; gövde de o ana kadar bir adım girer */
  contact?: { at: number; phase: number };
  dx: number;
  dy: number;
  age: number;
  duration: number;
  isSpear?: boolean;
  rawDx?: number;
  rawDy?: number;
}

const VISUAL_SLOT_HEAD: ReadonlySet<VisualStyleId> = new Set<VisualStyleId>(['helm_chain', 'helm_scale', 'helm', 'helm_bastion', 'hood', 'wizard', 'head_robe', 'crown', 'head_day']);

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
  rare?: RareId;
  lead?: boolean;
  /** İlk vuruşta ölen sakin, vuruş inene dek sakindir */
  calm?: { turn: number };
  folk?: Partial<LateView>;
  /** Harun'un ezilen kafatası: gövde yok, kemikler saçılır */
  skull?: boolean;
  roll?: number;
  deathBurstPlayed: boolean;
  /** Karşılıkla ölen, ölmeden önce hamlesini yapar */
  lunge?: { at: number; dx: number; dy: number };
  /** Uçuruma itildi: kenardan kayar, karanlıkta küçülür, iz bırakmaz */
  pit?: { x: number; y: number };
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
  searchEase?: number;
  /** Usta bu hamlede kızdı: duruşu darbe değince alır */
  fresh?: boolean;
  mood: MoodView;
  late: LateView;
  /** Harun'un kafatası kaç radyan döndü */
  roll?: number;
  /** Ölürken de adlı düşman gibi görünsün */
  rare?: RareId;
  skull?: boolean;
  /** Gövde dağılana kadar kafatası görünmez */
  skullWait?: number;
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
  /** Kızana dek hazırlığı ve gizlenişi görünmez */
  calmFor: number;
  /** Klanın önde geleni: pelerini ve sorgucu ölürken de üstündedir */
  lead?: boolean;
  castDuration: number;
  lunge: LungeAnim | null;
  recoilX: number;
  recoilY: number;
  squashX: number;
  squashY: number;
  flash: number;
  wobble: number;
  /** Kahraman ittiyse: darbeyi bekler, sürüklenir, durur; sonra kendi turunda yürür */
  shove: { delay: number; age: number; dur: number; hold: number; x0: number; y0: number; x1: number; y1: number } | null;
  react: ReactAnim | null;
  /** Su Hapsi baloncuğunun açılması 0..1 */
  prison: number;
  /** Yerden yükselme (sn, eksi = bekliyor); 9 = tamam */
  rise: number;
}

/** Taş Kapanı'nın blokları: arkadakiler önce, öndekiler sonra çıkar (kare oranı, gecikme saniye). */
const STONE_BLOCKS = [
  { x: 0.24, y: 0.78, w: 0.13, h: 0.52, lean: 0.12, delay: 0 },
  { x: 0.78, y: 0.80, w: 0.14, h: 0.58, lean: -0.13, delay: 0.08 },
  { x: 0.14, y: 0.95, w: 0.15, h: 0.40, lean: 0.10, delay: 0.16 },
  { x: 0.86, y: 0.97, w: 0.15, h: 0.36, lean: -0.10, delay: 0.24 },
];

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
  /** Süzülürken gidişe doğru eğim; hız kesilince yavaşça doğrulur */
  private glideLean = 0;
  private heroAttackAnim: LungeAnim | null = null;
  private heroInteractTimer = 0;
  private heroBreathTimer = 0;
  private heroSearchTimer = 0;
  private heroBowTimer = 0;
  private heroBowDur = 0.30;
  /** Duruş, kuralı bitmiş olsa da düşmanın hamlesi görünene kadar bozulmaz (sn) */
  private guardHold = 0;
  private thrownWeaponId = -1;
  private heroCastAnim: { delay: number; age: number; duration: number; element: MagicElement; spellId?: string } | null = null;
  private heroSkill: HeroSkillAnim | null = null;
  private heroPath: HeroPath | null = null;
  /** Kahramanın düşüşü olaylardan kaç saniye sonra başlasın */
  fallAt = 0.18;
  private heroReact: ReactAnim | null = null;
  /** 0 = silah elde, 1 = kılıfta */
  private heroSheath = 0;
  private sheathLinger = 0;
  private whirlOn = false;
  private whirlAge = 0;
  private whirlPhi = 0;
  private whirlSpin: { delay: number; age: number; from: number } | null = null;
  /** Yoğunlaşma görüntüsü: büyü bitse de sonuç oynayana kadar kalır */
  private castView: { cast: HeroCastingState; hx: number; hy: number; age: number; prog: number; release: number | null } | null = null;
  private golemAnim: { delay: number; age: number } | null = null;
  private golemLinger = 0;
  private golemStep: { x0: number; y0: number; x1: number; y1: number; age: number; fell: boolean } | null = null;
  private golemFoot: 1 | -1 = 1;
  private golemIdle = 9;
  private golemFall = -1;
  private sceneFx: SceneFx[] = [];
  /** Huylar: karelerde bekleyen soluklar, silahtaki büyü ve koşu çizgileri */
  private breaths = new Map<string, { x: number; y: number; age: number; k: number; left: number; gone: boolean }>();
  private bladeShown: MagicElement | undefined;
  private bladeWait = 0;
  private bladeCue: { k: number; el: MagicElement } = { k: 0, el: 'fire' };
  private ramCue = { k: 0, dx: 1, dy: 0 };
  private films = new FilmLayer();
  private webs = new WebLayer();
  private websFresh = true;
  /** Suskun Derviş'in yanında dünyanın sesi kısılır */
  private hushK = 0;
  /** Kahramanın bacağına dolanan ağ */
  private heroWeb = { k: 0, wait: 0 };
  /** Boşluğa düşen kahraman */
  private heroFall: { age: number; dur: number } | null = null;
  /** Ayna odasının ışığı: çizilen uzunluk ve son yol */
  private beams = new Map<number, { len: number; pts: Array<{ x: number; y: number }> }>();
  private dipBefore: Pick<HeroVisualGear, 'weaponCoat' | 'weaponOil'> | null = null;
  /** Batırmadan sonra boşalan nesneler: geçen süre (eksi: henüz değmedi) */
  private basinDrain = new Map<number, number>();
  private groundMarks: GroundMark[] = [];
  /** Yeni açılan alanların yaşı (eksi = henüz görünmez) */
  private fieldAge = new Map<number, number>();
  private waveVis = new Map<number, { x: number; y: number; dirX: number; dirY: number; lanes: boolean[]; rise: number }>();
  private dyingWaves: Array<{ x: number; y: number; dirX: number; dirY: number; lanes: boolean[]; age: number }> = [];
  /** Süren ustalık büyülerinin açılış payı (0-1). Eksi: büyü henüz çıkmadı */
  private emberEase = 0;
  private windEase = 0;
  private soulEase = 0;
  private soulIds: number[] = [];
  private castHeat = 0;
  /** Yansıma Kapısı'nın sureti: hedefe kahramanla aynı hızda yürür */
  private twinVis: { x: number; y: number; k: number; key: string; art: HTMLCanvasElement } | null = null;
  private decoyVis: { id: number; x: number; y: number; age: number; hit: number; hitDx: number; leaving: boolean; art: HTMLCanvasElement } | null = null;
  private fieldSeen = new Map<number, { kind: 'light' | 'vortex' | 'rod'; cx: number; cy: number }>();
  private dyingFields: Array<{ kind: 'light' | 'vortex' | 'rod'; cx: number; cy: number; age: number }> = [];
  /** Yeni açılan lav ve suyun altındaki eski zemin; efekt vardıkça çekilir */
  private tileCovers: Array<{ kind: 'lava' | 'water' | 'door' | 'burnt'; delay: number; age: number; cx: number; cy: number; span: number; side?: boolean; img: HTMLCanvasElement; tiles: Map<string, { i: number; d: number }> }> = [];
  private shownTiles: Uint8Array | null = null;
  /** Kuyu taşının oluktaki son yuvarlanışı ve itme işaretinin parlaması */
  private wellRoll = { age: 9, hint: 0 };
  /** Kuyuya düşen taş: ağzın üstüne, kuyuyla birlikte çizilir */
  private wellFall: { fx: SceneFx; age: number } | null = null;
  /** Meşalelerin alevi 0-1; eksi değer beklemede */
  private torchEase = new Map<number, number>();
  private flesh = new Map<number, number>();
  /** Tayf sana dokununca dolar, turu geçince yeniden saydamlaşır */
  private fleshEase(e: Enemy, turn: number, dt: number): number {
    const was = this.flesh.get(e.id) ?? 0, on = (e.solidUntil ?? -1) >= turn;
    const k = on ? Math.min(1, was + dt / 0.22) : Math.max(0, was - dt / 0.45);
    this.flesh.set(e.id, k);
    return k * k * (3 - 2 * k);
  }
  /** Karanlık katın perdesi 0-1 */
  private darkEase = 0;
  private darkCanvas: HTMLCanvasElement | null = null;
  private plugFlow = 0;
  /** Sınav nesnelerinin 0-1 geçişi (engeller eksi anahtarla) */
  private trialEase = new Map<number, number>();
  /** Kilitteki anahtar ya da moloz: eksi değer beklemede, 1 yerleşmiş */
  private blockEase = new Map<string, number>();
  private tileShake = new Map<string, { age: number; dx: number; dy: number }>();
  /** Baltayla vurulan kapının görünen yarıkları; hold: son vuruş varana dek kapı yerinde */
  private doorChops = new Map<string, { n: number; age: number; hold?: number }>();
  private hideEase = 0;
  private keyOuts: Array<{ x: number; y: number; visual: string; age: number }> = [];
  private runeShake = 0;
  /** Usta hareketi önce kendisi gösterir */
  private folkView = new Map<string, { turn: number; near: number }>();
  /** Kızan sakinin ardında kalanların yaşı: halıdaki mal devrilir, çubuklar yere yayılır */
  private remainAge = new Map<string, number>();
  private flaskAims = new Map<number, { x: number; y: number; el: MagicElement; k: number; hold: number }>();
  private masterDrill: { id: SkillAnimId; age: number; facing: 1 | -1 } | null = null;
  private heroRecoilX = 0;
  private heroRecoilY = 0;
  private heroFlashTimer = 0;

  private enemyVis = new Map<number, EnemyVisualState>();
  private dyingGhosts: DyingEnemyGhost[] = [];
  private deathRemnants: DeathRemnant[] = [];
  private hiddenDrops = new Map<number, { delay: number; fadeAge: number }>();
  /** Rüzgârın ya da suyun taşıdığı eşyalar: varana dek kendi karelerinde görünmez */
  private itemFlights = new Map<number, ItemFlight & { visual: VisualStyleId; quality: ItemQuality; unseen?: boolean }>();
  /** Kel Rıza'nın uçuracağı parça, soluk varana kadar üstte kalır */
  private gearHold: { slot: 'head' | 'body'; visual: VisualStyleId; quality?: ItemQuality; left: number } | null = null;
  private heroDeathAnim: HeroDeathAnim | null = null;
  private scheduledBeats: ScheduledBeat[] = [];

  private floats: Array<FloatingText & { stackOffset?: number; icons?: FloatIcon[]; compact?: boolean; crit?: boolean; offX?: number; targetOffX?: number; w?: number }> = [];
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
  /** Üstüne hafif eşya konan levhanın kıpırdayışı */
  private plateDip = new Map<number, number>();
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
  readonly dashCue = new DashCue();
  /** Hız Adımı'nda geride kalan soluk izler */
  private dashGhosts: Array<{ x: number; y: number; age: number; facing: 1 | -1; frame: 1 | 2 }> = [];
  private dashIdle = 9;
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
    this.guardHold = 0;
    this.heroCastAnim = null;
    this.heroRecoilX = 0;
    this.heroRecoilY = 0;
    this.heroFlashTimer = 0;
    this.dyingGhosts = [];
    this.deathRemnants = [];
    this.hiddenDrops.clear();
    this.folkView.clear();
    this.remainAge.clear();
    this.flaskAims.clear();
    this.itemFlights.clear();
    this.gearHold = null;
    this.plateDip.clear();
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
    this.heroSkill = null;
    this.heroPath = null;
    this.heroReact = null;
    this.heroSheath = state.hero.casting ? 1 : 0;
    this.sheathLinger = 0;
    this.whirlOn = !!state.hero.weaponChannel;
    this.whirlAge = 1;
    this.whirlSpin = null;
    this.castView = null;
    this.golemAnim = null;
    this.golemLinger = 0;
    this.golemStep = null;
    this.golemIdle = 9;
    this.golemFall = -1;
    this.sceneFx = [];
    this.breaths.clear();
    this.bladeShown = undefined;
    this.bladeWait = this.ramCue.k = this.bladeCue.k = 0;
    this.films.reset();
    this.webs.reset();
    this.websFresh = true;
    this.heroWeb = { k: 0, wait: 0 };
    this.heroFall = null;
    this.beams.clear();
    this.basinDrain.clear();
    this.groundMarks = [];
    this.fieldAge.clear();
    this.waveVis.clear();
    this.dyingWaves = [];
    this.fieldSeen.clear();
    this.dyingFields = [];
    this.emberEase = (state.hero.emberWalk ?? 0) > 0 ? 1 : 0;
    this.windEase = (state.hero.windWall ?? 0) > 0 ? 1 : 0;
    this.soulEase = state.floor.soulLink ? 1 : 0;
    this.soulIds = [];
    this.decoyVis = null;
    this.twinVis = null;
    this.castHeat = 0;
    this.tileCovers = [];
    this.shownTiles = null;
    this.trialEase.clear();
    this.torchEase.clear();
    this.flesh.clear();
    this.darkEase = 0;
    this.plugFlow = 0;
    this.wellRoll = { age: 9, hint: 0 };
    this.wellFall = null;
    this.blockEase.clear();
    this.tileShake.clear();
    this.doorChops.clear();
    this.hideEase = 0;
    this.runeShake = 0;
    this.masterDrill = null;
    for (const fd of [...(state.floor.lightZones ?? []), ...(state.floor.vortices ?? []), ...(state.floor.tsunamis ?? []), ...(state.floor.rods ?? [])]) this.fieldAge.set(fd.id, 9);
    this.waterRipples = [];
    this.grassBends.clear();
    this.cachedFloorRef = null;
    this.levelUpVfx = null;
    this.scheduledBeats = [];
    this.enemyVis.clear();
    for (const e of state.enemies) {
      this.enemyVis.set(e.id, this.makeEnemyVis(e));
    }
    this.initialized = true;
  }

  /** Elçi sancağını ateşin öte yanına diker */
  private flagSide(f: GameState['floor'], x: number, y: number): 1 | -1 {
    return (f.roomProps ?? []).some((q) => q.kind === 'campfire' && q.x === x - 1 && q.y === y) ? -1 : 1;
  }

  private makeEnemyVis(e: Enemy): EnemyVisualState {
    const mood = makeMoodView();
    if (isLimping(e)) mood.k.limp = 1;
    return {
      mood,
      late: { ...lateStill(e), web: e.webbed ? 1 : 0 },
      x: e.x, y: e.y,
      shownHp: e.hp,
      shownBurn: e.burnTurns ?? 0,
      shownChill: e.chillTurns ?? 0,
      shownFrozen: e.frozenTurns ?? 0,
      freezeRise: (e.frozenTurns ?? 0) > 0 ? 1 : 0,
      shownStun: e.stunTurns ?? 0,
      holdPosTimer: 0,
      calmFor: 0,
      holdStatusTimer: 0,
      walkTimer: 0, walkDuration: 0.16,
      castTimer: 0, castDuration: 0.20,
      lunge: null, recoilX: 0, recoilY: 0,
      squashX: 1, squashY: 1, flash: 0, wobble: 0,
      shove: null, react: null, prison: (e.waterPrisonTurns ?? 0) > 0 ? 1 : 0, rise: 9,
    };
  }

  startStairsDescent(): void {
    this.stairsIris = { mode: 'descend', age: 0, duration: 0.56 };
  }

  startFall(): void {
    this.heroFall = { age: 0, dur: 0.62 };
    this.stairsIris = { mode: 'descend', age: -0.22, duration: 0.44 };
  }

  /** Düşüşün sonu: toz, sarsıntı, çatlak */
  landHard(state: GameState): void {
    const { x, y } = state.hero;
    this.schedule(0.26, () => {
      sfx.landHard();
      this.triggerShake(0, 1, 3.4, 0.24);
      for (const d of [-1, 1]) this.addFx(fxDust(x + 0.5, y + 0.9, d, 0, 5, 1.1));
      this.addMark(state, x, y, 'crack', 1);
    });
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

  private pushFloat(fl: FloatingText & { icon?: FloatIcon; crit?: boolean }): void {
    const c = compactFloatText(fl.text);
    if (!c) return;
    if (!c.compact) {
      // Söz: aynı karedeki öteki sözlerin üstüne dizilir
      let up = 0;
      for (const o of this.floats) {
        if (o.age < 0.55 && Math.abs(o.x - fl.x) < 0.75 && Math.abs(o.y - fl.y) < 0.65) up = Math.max(up, (o.stackOffset ?? 0) + 16);
      }
      this.floats.push({ ...fl, stackOffset: up });
      return;
    }
    const icons = fl.icon && !c.icons.includes(fl.icon) ? [...c.icons, fl.icon].slice(0, 2) : c.icons;
    const crit = c.crit || !!fl.crit;
    const w = c.text.length * (crit ? 11 : 9) + icons.length * 14 + 5;
    const row = this.floats.filter((o) => o.compact && o.age < 0.42 && Math.abs(o.x - fl.x) < 0.22 && Math.abs(o.y - fl.y) < 0.6);
    this.floats.push({ ...fl, text: c.text, icons, compact: true, crit, w, offX: 0, targetOffX: 0, stackOffset: 0 });
    // Aynı hedefteki sayılar yan yana ortalanır
    const all = [...row, this.floats[this.floats.length - 1]];
    let x = -all.reduce((s, o) => s + (o.w ?? 20), 0) / 2;
    for (const o of all) { o.targetOffX = x + (o.w ?? 20) / 2; x += o.w ?? 20; }
    const last = all[all.length - 1];
    last.offX = last.targetOffX;
    // Başka yönden gelen darbenin sayısı eskisinin üstüne düşerse bir satır yukarı çıkar
    const ts = this.tileCssPx;
    for (let pass = 0; pass < 4; pass++) {
      const hit = this.floats.find((o) => {
        if (o === last || !o.compact || row.includes(o) || o.age > o.duration * 0.85) return false;
        const gapX = Math.abs((o.x - last.x) * ts + (o.offX ?? 0) - (last.offX ?? 0));
        const gapY = Math.abs((o.y * ts - (o.age / o.duration) * 26 - (o.stackOffset ?? 0)) - (last.y * ts - (last.stackOffset ?? 0)));
        return gapX < ((o.w ?? 20) + (last.w ?? 20)) / 2 && gapY < 15;
      });
      if (!hit) break;
      last.stackOffset = (last.stackOffset ?? 0) + 16;
    }
  }

  private addFx(fx: SceneFx, delay = 0): void {
    fx.age = Math.min(fx.age, 0) - Math.max(0, delay);
    this.sceneFx.push(fx);
  }

  /** Golemin tabanı yere vurdu: toz iki yana kaçar, taşta ince çatlak kalır. */
  private golemFootfall(state: GameState): void {
    const gs = this.golemStep;
    if (!gs) return;
    gs.fell = true;
    this.golemFall = 0;
    const dir = Math.sign(gs.x1 - gs.x0) || (state.hero.facing ?? 1);
    const fx = gs.x1 + 0.5 + dir * 0.14 * this.golemFoot, fy = gs.y1 + 0.90;
    const tile = state.floor.tiles[gs.y1 * state.floor.width + gs.x1] as Tile;
    const wet = isWaterMaterial(tile);
    sfx.golemStep(wet);
    if (wet) return;
    this.addFx(fxDust(fx, fy, -1, 0, 3, 0.9));
    this.addFx(fxDust(fx, fy, 1, 0, 3, 0.9));
    this.shakeTimer = Math.max(this.shakeTimer, 0.05);
    if (tile !== Tile.Grass && tile !== Tile.GrassTrampled && tile !== Tile.Meadow) this.addMark(state, gs.x1, gs.y1, 'crack', 0.42, 6);
  }

  private golemPose(state: GameState): Partial<GolemPose> {
    const gs = this.golemStep, h = state.hero;
    return {
      u: gs ? Math.min(1, gs.age / GOLEM_STEP_DUR) : 1,
      foot: this.golemFoot,
      amp: golemSettle(this.golemIdle),
      side: gs && Math.abs(gs.x1 - gs.x0) < 0.3 ? 0.25 : 1,
      sinceFall: this.golemFall,
      hurt: h.golemForm ? 1 - Math.max(0, h.hp) / Math.max(1, h.maxHp) : 0,
      loose: !!h.golemForm && h.golemForm.turnsRemaining <= 2,
    };
  }

  private addMark(state: GameState, x: number, y: number, kind: GroundMarkKind, size = 1, life = 18): void {
    const f = state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return;
    const tl = f.tiles[y * f.width + x] as Tile;
    if (!isWalkableTile(tl) || tl === Tile.Water || tl === Tile.WaterHeal || tl === Tile.WaterMana || tl === Tile.Lava || tl === Tile.LavaSteamed) return;
    const old = this.groundMarks.find((m) => m.x === x && m.y === y && m.kind === kind);
    if (old) { old.turn = state.turn; old.size = Math.max(old.size, size); return; }
    if (this.groundMarks.length >= MARK_CAP) this.groundMarks.shift();
    this.groundMarks.push({ x, y, kind, turn: state.turn, life, age: 0, size, seed: x * 7 + y * 13 + state.turn });
  }

  private startReact(id: number | undefined, kind: ReactKind, dirX: number, mag = 1): void {
    const v = id !== undefined ? this.enemyVis.get(id) : undefined;
    if (v) v.react = { kind, age: 0, dur: kind === 'stagger' ? 0.5 : kind === 'blind' ? 0.62 : 0.30, dir: dirX >= 0 ? 1 : -1, mag };
  }

  /** Darbe duruşu: ezme çöker, kesme yana savrulur, delme kısa ve sert sarsılır. 100'lük uzayda ayaklara göre uygulanır. */
  private applyReact(c: CanvasRenderingContext2D, r: ReactAnim, facing = 1): void {
    const p = Math.min(1, r.age / r.dur);
    const env = (p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.6)) * r.mag;
    c.translate(50, 90);
    if (r.kind === 'crush') { c.rotate(r.dir * 0.09 * env); c.scale(1 + 0.20 * env, 1 - 0.27 * env); }
    else if (r.kind === 'slash') { c.rotate(r.dir * 0.25 * env); c.translate(r.dir * 3 * env, 0); }
    else if (r.kind === 'pierce') { c.translate(r.dir * 7 * env, 0); c.rotate(r.dir * 0.11 * env); c.scale(1 - 0.08 * env, 1 + 0.03 * env); }
    else if (r.kind === 'stagger') { c.rotate(Math.sin(p * Math.PI * 3.4) * 0.17 * (1 - p) * r.mag); }
    else { c.rotate(-facing * 0.20 * Math.min(1, env * 1.5)); c.translate(Math.sin(p * 30) * 1.4 * (1 - p), 0); }
    c.translate(-50, -90);
  }

  /** Düşmana inen darbenin ortak sonucu: can, parlama, savrulma, duruş, parça, sayı aynı anda. */
  private landBlow(ev: GameEvent, state: GameState, o: {
    dx: number; dy: number; react: ReactKind; mag?: number; hitstop?: number; shake?: number; shakeDur?: number;
    parts?: number; color?: string; x?: number; y?: number; heavy?: boolean; quiet?: boolean;
  }): void {
    this.syncEnemyDisplayedState(ev.actorId, state);
    const x = o.x ?? ev.x, y = o.y ?? ev.y;
    const val = ev.value ?? 0;
    const mat = this.getEnemyMaterial(ev.enemyKind, false);
    if (val > 0) {
      if (!o.quiet) sfx.hitImpact(!!o.heavy || !!ev.crit, ev.dmgType ?? (o.react === 'crush' ? 'crush' : o.react === 'pierce' ? 'pierce' : 'slash'), mat);
      const v = ev.actorId !== undefined ? this.enemyVis.get(ev.actorId) : undefined;
      if (v) {
        v.flash = 0.06;
        if (ev.enemyKind === 'dummy') v.wobble = 0.45;
        else {
          v.recoilX = Math.sign(o.dx) * 0.18 * (o.mag ?? 1);
          v.recoilY = Math.sign(o.dy) * 0.14 * (o.mag ?? 1);
          this.startReact(ev.actorId, o.react, o.dx || (state.hero.facing ?? 1), o.mag ?? 1);
        }
      }
      this.spawnMaterialBurst(x + 0.5, y + 0.45, mat, o.parts ?? 7, ev.enemyKind === 'dummy' ? '#d6b28a' : undefined, o.dx, o.dy, (o.mag ?? 1) > 1 ? 1.3 : 1);
      this.pushFloat({ x: x + 0.5, y: y + 0.05, text: ev.text ?? `-${val}`, crit: !!ev.crit, color: affinityColor(ev, ev.crit ? '#7ef4ff' : o.color ?? '#ffe082'), age: 0, duration: 0.9 });
    } else {
      this.spawnMaterialBurst(x + 0.5, y + 0.45, 'metal', 6, '#cce6ff', o.dx, o.dy);
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, o.hitstop ?? 0.03);
    if (o.shake) this.triggerShake(o.dx, o.dy, o.shake, o.shakeDur ?? 0.12);
  }

  private beginCast(spellId: string | undefined, element: MagicElement, delay: number, hold: number): void {
    this.heroCastAnim = { delay, age: hold, duration: getCastTiming(spellId).dur, element, spellId };
  }

  private beginSkill(id: SkillAnimId, delay: number, dx: number, dy: number, reach = 0, age = 0): void {
    const len = Math.hypot(dx, dy) || 1;
    this.heroSkill = { id, delay, age, dx, dy, reach, ux: dx / len, uy: dy / len };
    this.heroAttackAnim = null;
  }

  /** Beceri sırasında kahramanın hedefe doğru kayması (kare) */
  private skillOffset(): [number, number] {
    const s = this.heroSkill;
    if (!s || s.delay > 0) return [0, 0];
    const a = s.age;
    const sm = (u: number) => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
    let k = 0;
    if (s.id === 'spear') k = a < 0.20 ? sm(a / 0.20) * s.reach : a < 0.34 ? s.reach : s.reach * (1 - sm((a - 0.34) / 0.22));
    else if (s.id === 'axe') k = a < 0.19 ? -0.12 * sm(a / 0.19) : a < 0.27 ? -0.12 + 0.30 * sm((a - 0.19) / 0.08) : a < 0.36 ? 0.18 : 0.18 * (1 - sm((a - 0.36) / 0.20));
    else if (s.id === 'fist') k = a < 0.11 ? -0.06 * sm(a / 0.11) : a < 0.17 ? -0.06 + 0.26 * sm((a - 0.11) / 0.06) : a < 0.28 ? 0.20 : 0.20 * (1 - sm((a - 0.28) / 0.17));
    else if (s.id === 'brace_hit') k = a < 0.11 ? s.reach * sm(a / 0.11) : a < 0.24 ? s.reach : s.reach * (1 - sm((a - 0.24) / 0.20));
    else {
      const hit = SKILL_TIMING[s.id].hit, dur = SKILL_TIMING[s.id].dur;
      const step = s.id === 'split' || s.id === 'sunder' ? 0.20 : s.id === 'parry_hit' || s.id === 'drain' ? 0.18 : s.id === 'quake' || s.id === 'flurry' ? 0.12 : 0;
      const from = s.id === 'flurry' ? 0 : hit - 0.09, stay = s.id === 'flurry' ? FLURRY_AT[2] + 0.06 : hit + 0.10;
      k = step * (a < from ? 0 : a < stay ? sm((a - from) / 0.09) : 1 - sm((a - stay) / Math.max(0.1, dur - stay)));
    }
    return [s.ux * k, s.uy * k];
  }

  /** Dar ekranda üst panel ortayı kaplar: patron çubuğu ve duyurular onun altına iner */
  topInset = 0;

  private pushBossBanner(text: string, color = '#ff859d', duration = 1.65): void {
    // Keep at most 2 banners stacked cleanly in top-center so they never cover the hero!
    if (this.bossBanners.length >= 2) this.bossBanners.shift();
    this.bossBanners.push({ text, color, age: 0, duration });
  }

  /** Golem Formunda kahramandan kan değil taş kopar */
  private heroFlesh(state: GameState): ParticleKind { return state.hero.golemForm ? 'stone' : 'blood'; }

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
      case 'marble_maiden':
      case 'statue': return 'stone';
      case 'warden':
      case 'lode_anvil':
      case 'forge_master':
      case 'chain_warden': return 'metal';
      case 'mirror_wraith':
      case 'silver_weaver':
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
      case 'bellows_man':
      case 'lode_anvil':
      case 'silver_weaver':
      case 'moon_moth': return 0.82;
      case 'marble_maiden': return 1.0;
      case 'cistern_crab':
      case 'cinder_hound':
      case 'memory_echo': return 0.74;
      case 'merchant': return 1.15;
      case 'prisoner':
      case 'weapon_master': return 0.95;
      case 'warden':
      case 'clan_guard': return 0.86;
      case 'clan_adept':
      case 'clan_shade': return 0.78;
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
    } else if (evis) {
      evis.shownHp = 0;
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
      this.whirlSpin !== null ||
      (this.heroSkill !== null && this.heroSkill.id !== 'whirl_end' && !isStance(this.heroSkill.id) && this.heroSkill.age < SKILL_TIMING[this.heroSkill.id].busy) ||
      this.chestAnims.some((c) => c.age < c.openMoment + 0.14)
    );
  }

  pushEvents(events: GameEvent[], state: GameState, onBeatComplete?: () => void): void {
    if (events.length === 0) return;
    // Bir turun olayları üç sırada oynar: kahramanın hamlesi → dünya ve düşmanlar → (varsa) yoğunlaşması biten büyünün sonucu.
    const hasAttack = events.some((e) => e.type === 'hero_attack');
    const castResult = events.some((e) => e.stage === 'cast');
    const mainEv = events.find((e) =>
      (castResult ? e.stage === 'cast' : e.stage === undefined) &&
      (SKILL_EVENTS[e.type] !== undefined || SPELL_EVENTS[e.type] !== undefined) &&
      !(e.type === 'chain_lightning' && hasAttack)
    );
    const mainSpell = mainEv ? SPELL_EVENTS[mainEv.type] : undefined;
    const mainSkill = mainEv?.type === 'weapon_guard' && mainEv.spellId === 'spear_brace' ? 'brace' : mainEv ? SKILL_EVENTS[mainEv.type] : undefined;
    const hasHeroCombat = (!castResult && !!mainEv) || events.some((e) => e.type === 'hero_attack' || e.type === 'hero_spell' || e.type === 'spark' || e.type === 'throw');
    const hasThrow = events.some((e) => e.type === 'throw');
    const lodeEv = events.find((e) => e.type === 'magnet_catch'), lodeBend = lodeEv ? { x: (lodeEv.targetX ?? lodeEv.x) + 0.5, y: (lodeEv.targetY ?? lodeEv.y) + 0.48 } : undefined;
    const shatterBaseDelay = hasThrow ? 0.16 : 0;

    // Düşman hamleleri sırayla gelir: kimin vurduğu tek tek okunur.
    const slotByActor = new Map<number, number>();
    const enemyActs = events.filter((e) => e.type === 'enemy_attack' || e.type === 'enemy_spell' || e.type === 'npc_flask' || e.type === 'evade' || e.type === 'resist' || e.type === 'chain_whip' || e.type === 'weapon_counter' || e.type === 'decoy_hit' || e.type === 'wind_return');
    const counterEvs = new Map(events.filter((e) => e.type === 'weapon_counter').map((e) => [e.actorId ?? -1, e]));
    for (const e of enemyActs) {
      const key = e.actorId ?? -1;
      if (!slotByActor.has(key)) slotByActor.set(key, slotByActor.size);
    }
    const slotGap = slotByActor.size <= 1 ? 0 : slotByActor.size <= 5 ? 0.105 : 0.42 / (slotByActor.size - 1);
    // Karşılık verilen düşmandan sonra gelen, karşılığın inmesini bekler
    let lastSlot = 0, slotT = 0;
    for (const id of slotByActor.keys()) {
      slotByActor.set(id, slotT);
      lastSlot = slotT + (counterEvs.has(id) ? 0.18 : 0);
      slotT += counterEvs.has(id) ? 0.26 : slotGap;
    }
    const enemySpan = slotByActor.size > 0 ? lastSlot + 0.30 : 0;

    // Silah kılıfa girene kadar büyü başlamaz; yoğunlaşan büyüde silah zaten kılıftadır.
    const heldWeapon = this.getHeroVisualGear(state).weapon;
    const canSheathe = heldWeapon !== null && !heldWeapon.startsWith('fist_') && !state.hero.golemForm;
    const instantSpell = mainSpell !== undefined || events.some((e) => e.type === 'hero_spell');
    const lead = !castResult && instantSpell && canSheathe && mainSpell !== 'shock_imbue' ? 0.08 * (1 - this.heroSheath) : 0;
    const heroStart = castResult ? 0.04 + enemySpan : lead;
    const holdAge = castResult && mainSpell ? (SKILL_HOLD[mainSpell] ?? getCastHold(mainSpell)) : 0;
    const release = mainSkill
      ? heroStart + (mainSkill === 'flurry' ? FLURRY_AT[Math.max(1, mainEv?.hits?.length ?? 3) - 1] : SKILL_TIMING[mainSkill].hit) - (castResult ? holdAge : 0)
      : heroStart + getCastTiming(mainSpell).release - holdAge;
    const heroPos = { x: mainEv?.fromX ?? this.heroVisX, y: mainEv?.fromY ?? this.heroVisY };
    const mainDist = mainEv ? Math.hypot((mainEv.targetX ?? mainEv.x) - heroPos.x, (mainEv.targetY ?? mainEv.y) - heroPos.y) : 0;
    const boltFlight = mainSpell === 'fireball' ? Math.max(0.08, Math.min(0.20, mainDist * 0.035))
      : mainSpell === 'boulder_kick' ? Math.max(0.08, Math.min(0.24, mainDist * 0.045)) : 0;
    const mainImpact = release + boltFlight;
    const dashRun = Math.max(0.09, Math.min(0.14, mainDist * 0.034));

    // Kasırga: kılıcın o düşmana ulaştığı an
    const whirlFirst = mainSkill === 'whirl' && !this.whirlOn;
    const whirlFrom = whirlFirst ? -0.9 : this.whirlPhi;
    const whirlStart = whirlFirst ? SKILL_TIMING.whirl.hit : 0;
    const spinHitAt = (x: number, y: number): number => {
      const face = state.hero.facing ?? 1;
      const a = Math.atan2(y - state.hero.y, (x - state.hero.x) * face);
      const turn = (((a - whirlFrom) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      return whirlStart + 0.02 + (turn / (Math.PI * 2)) * WHIRL_SPIN;
    };
    /** Alan büyüsünde her hedefin kendi anı: etki oraya varınca vurur */
    const areaHitAt = (ev: GameEvent): number => {
      if (!mainEv) return 0.12;
      const d = Math.hypot(ev.x - mainEv.x, ev.y - mainEv.y);
      if (mainSkill === 'whirl') return spinHitAt(ev.x, ev.y);
      if (mainSkill === 'quake') return mainImpact + 0.01 + 0.015 * Math.max(0, (mainEv.areaTiles ?? []).findIndex((p) => p.x === ev.x && p.y === ev.y));
      if (mainSpell === 'fireball') return mainImpact + Math.min(0.08, d * 0.055);
      if (mainSpell === 'magma_ground') return mainImpact + d * 0.07;
      if (mainSpell === 'tsunami') return mainImpact + 0.05;
      if (mainSpell === 'solar_flash') return mainImpact + 0.02 + Math.hypot(ev.x - heroPos.x, ev.y - heroPos.y) * 0.03;
      if (mainSpell === 'thunder_dash') return release + dashRun * Math.min(1, Math.hypot(ev.x - heroPos.x, ev.y - heroPos.y) / Math.max(1, mainDist));
      if (mainSpell === 'chain_lightning') {
        const i = (mainEv.chainPoints ?? []).findIndex((p, k) => k > 0 && p.x === ev.x && p.y === ev.y);
        return mainImpact + Math.max(1, i) * BOLT_HOP;
      }
      if (mainSpell === 'gale_force') return mainImpact + 0.13;
      if (mainSpell === 'deep_freeze') return mainImpact + d * FREEZE_SPREAD;
      return mainImpact;
    };

    // Kızan sakin, konuştuğu yerden ve sağlam hâliyle dövüşe girer
    for (const ev of events) {
      const en = ev.type === 'npc_mad' ? state.enemies.find((q) => q.id === ev.actorId) : undefined;
      if (!en || this.enemyVis.has(en.id)) continue;
      const v = this.makeEnemyVis(en), turn = this.folkView.get(`${ev.x},${ev.y}`)?.turn ?? 1;
      Object.assign(v, { x: ev.x, y: ev.y, shownHp: en.maxHp, shownBurn: 0, shownChill: 0, shownFrozen: 0, freezeRise: 0, shownStun: 0, prison: 0, fresh: true });
      v.mood.k.limp = 0;
      Object.assign(v.late, { guard: 0, turn, charge: 0, pace: en.kind === 'merchant' ? 0.62 : en.kind === 'prisoner' ? 0.5 : en.clan ? 0.5 : 0.3 });
      this.enemyVis.set(en.id, v);
    }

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
      if (isTwoHanded) return is2HSword ? 0.16 : 0.24;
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
        registerImpact(ev.actorId, lead + 0.13 + travelDur);
      } else if (ev.type === 'hero_attack') {
        registerImpact(ev.actorId, computeHeroAttackImpact(ev));
      } else if (ev.type === 'spark') {
        registerImpact(ev.actorId, 0.07);
      } else if (ev.type === 'throw') {
        registerImpact(ev.actorId, 0.16);
      } else if (ev === mainEv) {
        if (mainSkill && mainSkill !== 'whirl' && mainSkill !== 'dash' && ev.actorId !== undefined) registerImpact(ev.actorId, mainImpact);
        else if (ev.actorId !== undefined) registerImpact(ev.actorId, ev.type === 'gale_push' && (ev.value ?? 0) > 0 ? mainImpact + shoveTime(ev.x - (ev.fromX ?? ev.x), ev.y - (ev.fromY ?? ev.y)) * 0.85 : mainImpact + (mainSpell === 'dominate' ? 0.34 : 0));
        else if (mainImpact > maxHeroImpactDelay) maxHeroImpactDelay = mainImpact;
      } else if (ev.type === 'damage' && ev.bumpBy === undefined && ev.stage !== 'world' && (ev.target === 'enemy' || (ev.target !== 'hero' && ev.actorId !== undefined))) {
        registerImpact(ev.actorId, hasThrow ? shatterBaseDelay : mainEv ? areaHitAt(ev) : maxHeroImpactDelay > 0 ? maxHeroImpactDelay : 0.12);
      }
    }

    for (const ev of events) if (ev.bumpBy !== undefined) registerImpact(ev.actorId, (impactDelayByActor.get(ev.bumpBy) ?? maxHeroImpactDelay) + 0.10);

    for (const [id, v] of this.enemyVis) if (v.fresh) { v.fresh = undefined; v.late.wait = (impactDelayByActor.get(id) ?? maxHeroImpactDelay) + 0.06; }

    const heroBusy = castResult || !mainEv ? 0
      : mainSkill ? SKILL_TIMING[mainSkill].busy
        : mainSpell === 'shock_imbue' ? 0.42 : maxHeroImpactDelay + 0.10;
    /** Kızan sakin önce toparlanır, düşmanların sırası ondan sonra başlar */
    const madAt = new Map<number, number>();
    for (const ev of events) if (ev.type === 'npc_mad' || (ev.type === 'npc_free' && ev.broken)) {
      const id = ev.actorId ?? -1, ghost = ev.type === 'npc_free', at = ghost && !madAt.has(id) ? 0.16 : (impactDelayByActor.get(id) ?? maxHeroImpactDelay) + 0.06;
      if (state.enemies.some((q) => q.id === id)) madAt.set(id, at + (ghost ? 0.72 : (this.enemyVis.get(id)?.late.pace ?? 0.3) + 0.06));
    }
    const enemyPhaseDelay = Math.max(castResult ? 0.04 : hasHeroCombat ? Math.max(0.24, maxHeroImpactDelay + 0.08, heroBusy) : 0, ...madAt.values());
    // Büyü ele geçince silah parlar, vuruş inince söner
    if (state.hero.bladeCharge?.element !== this.bladeShown && maxHeroImpactDelay > 0) this.bladeWait = Math.max(this.bladeWait, maxHeroImpactDelay + (state.hero.bladeCharge ? 0.22 : 0));
    const enemyAt = (ev: GameEvent): number => enemyPhaseDelay + (slotByActor.get(ev.actorId ?? -1) ?? 0);
    for (const en of state.enemies) { const v = this.enemyVis.get(en.id); if (!isLateMonster(en.kind) && v?.late.turn === undefined) continue; if (v && !madAt.has(en.id)) v.late.wait = Math.max(v.late.wait, enemyPhaseDelay + (slotByActor.get(en.id) ?? 0)); }
    for (const id of madAt.keys()) { const v = this.enemyVis.get(id); if (v) { v.calmFor = enemyPhaseDelay + (slotByActor.get(id) ?? 0); v.holdPosTimer = Math.max(v.holdPosTimer, v.calmFor - 0.04); } }
    /** Dünya sırasındaki etkiler (yanma, zehir, kanama) kahramanın darbesinden sonra gelir */
    const worldAt = hasHeroCombat ? enemyPhaseDelay - 0.02 : castResult ? 0.10 : 0.12;
    const counterAt = new Map<number, number>();
    for (const [id, ce] of counterEvs) {
      const k = ce.spellId === 'spear_brace' ? 'brace_hit' : 'parry_hit';
      const at = enemyAt(ce) + COUNTER_LEAD[k] + SKILL_TIMING[k].hit;
      counterAt.set(id, at);
      const v = this.enemyVis.get(id);
      if (v) v.holdStatusTimer = Math.max(v.holdStatusTimer, at);
      this.guardHold = Math.max(this.guardHold, at);
    }
    // Dönen atış, bağdan geçen acı ve dağılan suret kendi anında vurur; can çubuğu ve ölüm de onu bekler.
    const lastDecoyHit = events.filter((e) => e.type === 'decoy_hit').pop();
    const decoyGoneAt = lastDecoyHit ? enemyAt(lastDecoyHit) + 0.24 : worldAt;
    events.forEach((ev, i) => {
      const at = ev.type === 'wind_return' ? enemyAt(ev) + WIND_IN + WIND_TURN + WIND_OUT
        : ev.type === 'soul_pain' ? worldAt + PAIN_RUN
          : ev.type === 'damage' && ev.element === undefined && events.slice(0, i).some((q) => q.type === 'decoy_burst' && Math.max(Math.abs(q.x - ev.x), Math.abs(q.y - ev.y)) <= 1) ? decoyGoneAt : undefined;
      if (at === undefined || ev.actorId === undefined) return;
      counterAt.set(ev.actorId, Math.max(at, counterAt.get(ev.actorId) ?? 0));
      const v = this.enemyVis.get(ev.actorId);
      if (v) v.holdStatusTimer = Math.max(v.holdStatusTimer, at);
    });
    const heroHitAt = (ev: GameEvent): number =>
      ev.stage === 'world' ? counterAt.get(ev.actorId ?? -1) ?? worldAt : (ev.actorId !== undefined ? impactDelayByActor.get(ev.actorId) : undefined) ?? (maxHeroImpactDelay > 0 ? maxHeroImpactDelay : 0.12);

    // Hold enemy visual positions & pre-hit statuses until hero projectile/attack actually lands!
    if (maxHeroImpactDelay > 0) {
      const pushed = new Set(events.filter((e) => e.type === 'knockback' || e.type === 'gale_push').map((e) => e.actorId));
      const pulled = new Set((castResult && mainSpell === 'cyclone_vortex' ? mainEv?.areaTiles ?? [] : []).map((p) => `${p.x},${p.y}`));
      for (const [id, evis] of this.enemyVis.entries()) {
        const live = state.enemies.find((en) => en.id === id);
        if (!castResult) evis.holdPosTimer = Math.max(evis.holdPosTimer, maxHeroImpactDelay + 0.05, enemyPhaseDelay - 0.04);
        else if (live && !pushed.has(id) && pulled.has(`${live.x},${live.y}`)) evis.holdPosTimer = Math.max(evis.holdPosTimer, mainImpact);
        const actorDelay = impactDelayByActor.get(id);
        if (actorDelay !== undefined) {
          evis.holdStatusTimer = Math.max(evis.holdStatusTimer, actorDelay);
        } else {
          // Area spells/potions may also freeze/burn nearby enemies — hold until burst resolves
          evis.holdStatusTimer = Math.max(evis.holdStatusTimer, maxHeroImpactDelay);
        }
      }
    }
    for (const ev of events) {
      if ((ev.type !== 'knockback' && ev.type !== 'gale_push' && ev.type !== 'weapon_fist_blast') || ev.actorId === undefined) continue;
      const v = this.enemyVis.get(ev.actorId);
      if (!v) continue;
      const hitAt = ev === mainEv ? mainImpact : impactDelayByActor.get(ev.actorId) ?? mainImpact;
      const x0 = (ev.type === 'weapon_fist_blast' ? undefined : ev.fromX) ?? v.x, y0 = (ev.type === 'weapon_fist_blast' ? undefined : ev.fromY) ?? v.y;
      v.holdPosTimer = 0;
      v.shove = { delay: hitAt, age: 0, dur: shoveTime(ev.x - x0, ev.y - y0), hold: castResult ? 0 : enemyPhaseDelay, x0, y0, x1: ev.x, y1: ev.y };
    }
    // Yeni ateş ve ayaz, onu doğuran büyü varmadan görünmez.
    if (mainEv || events.some((e) => e.type === 'hero_spell')) {
      for (const hz of state.floor.hazards ?? []) {
        const key = `${hz.x},${hz.y},${hz.kind}`;
        if (this.prevHazardMap.has(key)) continue;
        const wait = mainEv ? areaHitAt({ type: 'damage', x: hz.x, y: hz.y }) : maxHeroImpactDelay;
        this.prevHazardMap.set(key, { x: hz.x, y: hz.y, kind: hz.kind });
        this.hazardFadeIn.set(key, -wait / 0.22);
      }
    }
    // Yoğunlaşma görüntüsü, büyünün sonucu başlayana kadar ekranda kalır.
    if (castResult && this.castView && !state.hero.casting) {
      this.castView.release = mainSpell === 'golem_form' ? heroStart
        : mainSpell === 'tsunami' ? Math.max(0.01, mainImpact - 0.10)
          : mainSpell === 'summon_servants' ? Math.max(0.01, mainImpact - 0.14) : mainImpact;
    }
    if (castResult) this.schedule(mainImpact + (mainSpell === 'golem_form' ? 0.60 : mainSpell === 'summon_servants' ? 0.42 : 0.18), () => { onBeatComplete?.(); });
    let playedFireExtSfx = false;
    /** Tüccarın şişesi elden çıkar ve iner: kahramana etkisi inişi bekler */
    const flaskOf = (ev: GameEvent) => events.find((q) => q.type === 'npc_flask' && (ev === q || (q.fromX === ev.fromX && q.fromY === ev.fromY && ev.x === q.x && ev.y === q.y)));
    const flaskLand = (fl: GameEvent): number => enemyAt(fl) + FLASK_OUT + 0.14 + 0.035 * Math.hypot(fl.x - (fl.fromX ?? fl.x), fl.y - (fl.fromY ?? fl.y));
    /** Şişenin kırıldığı an: atılınca varınca, donunca çatlayınca, savrulunca yere çarpınca */
    const bottleAt = (ev: GameEvent): number => {
      const same = (q: GameEvent) => q.x === ev.x && q.y === ev.y;
      if (events.some((q) => q.type === 'item_freeze' && same(q))) return worldAt + BOTTLE_FREEZE_BREAK;
      if (events.some((q) => q.type === 'item_fling' && same(q))) return (ev.stage === 'world' ? worldAt : mainEv ? mainImpact : 0.05) + 0.5;
      return shatterBaseDelay;
    };

    for (const ev of events) {
      if (ev.type === 'throw' && ev.itemVisual) {
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        sfx.throwWhoosh();
        this.heroInteractTimer = 0.24;
        const load = ev.weight ?? 0;
        if (load >= 6) this.schedule(shatterBaseDelay, () => {
          sfx.knockbackThud();
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.85, ev.x - fx, ev.y - fy, 5, 0.6 + load * 0.05));
          this.triggerShake(ev.x - fx, ev.y - fy, Math.min(4.5, load * 0.3), 0.12);
        });
        this.thrownItems.push({
          spin: load >= 6 ? 1 : 2.5,
          x1: fx + 0.5, y1: fy + 0.45,
          x2: ev.x + 0.5, y2: ev.y + 0.45,
          visual: ev.itemVisual,
          quality: ev.itemQuality,
          potionEffect: ev.potionEffect,
          bend: lodeBend,
          age: 0,
          duration: 0.16,
        });
      } else if (ev.type === 'gate_open' && ev.trial) {
        const id = ev.trial;
        const at = ev.stage === 'world' ? (id === 'plate' ? Math.max(0.10, shatterBaseDelay) : worldAt) : events.some((q) => q.type === 'throw') ? shatterBaseDelay : id === 'lever' ? 0.20 : id === 'mirror' ? 0.34 : id === 'tomb' && !ev.broken ? SARC_OPEN + 0.38 : id === 'cast' && !ev.broken ? 0.52 : id === 'twin' || id === 'memory' ? 0.30 : id === 'flood' ? 0.55 : mainEv ? mainImpact : id === 'barricade' && ev.broken && maxHeroImpactDelay > 0 ? maxHeroImpactDelay : 0.06;
        const tr = (state.floor.trials ?? []).find((q) => q.x === ev.x && q.y === ev.y);
        if (id === 'flood') {
          const pool = ev.areaTiles ?? [], far = pool[pool.length - 1] ?? ev;
          this.coverTiles('water', state, pool, far.x, far.y, at);
          this.addFx(fxDrainSwirl(ev.x + (tr?.dx ?? 0), ev.y + (tr?.dy ?? 0), 0.9), at);
          this.schedule(at, () => { sfx.gateOpen(id); this.triggerShake(0, 1, 1.4, 0.3); });
          continue;
        }
        if (id === 'cast' && !ev.broken) {
          this.heroInteractTimer = 0.24;
          sfx.keyTurn(true);
        }
        const fx = fxGate(ev.x, ev.y, id, at, ev.broken, tr?.dx, tr?.dy, tr?.order?.[0]);
        if (id === 'chasm') fx.layer = 'floor';
        this.addFx(fx);
        if (id === 'cast' && !ev.broken) this.addFx(fxKeyInLock(ev.x, ev.y, at, (c, s) => drawItemIcon(c, 'key_cast', s)));
        this.schedule(at, () => {
          if (ev.broken) { if (id === 'barricade') sfx.woodSplit(); else sfx.acidSizzle(true); } else sfx.gateOpen(id);
          if (id === 'chasm') this.triggerShake(0, 1, 1.6, 0.4);
        });
      } else if (ev.type === 'blood_price') {
        this.addFx(fxBloodPrice(ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.x, ev.y));
        sfx.dipWeapon('blood');
      } else if (ev.type === 'shard_join') {
        this.addFx(fxShardJoin(ev.x, ev.y, ev.value === 3));
        this.schedule(0.3, () => sfx.runeTouch(ev.value === 3 ? 4 : 1));
      } else if (ev.type === 'door_lock') {
        const key = `${ev.x},${ev.y}`;
        this.heroInteractTimer = 0.24;
        sfx.keyTurn(!!ev.good);
        if (!ev.good) this.blockEase.set(key, 0);
        else if (ev.itemVisual) this.keyOuts.push({ x: ev.x, y: ev.y, visual: ev.itemVisual, age: 0 });
      } else if (ev.type === 'door_bash' || ev.type === 'door_break' || ev.type === 'rubble_clear') {
        const byHero = ev.phase === 'hero', dx = ev.x - (ev.fromX ?? ev.x), dy = ev.y - (ev.fromY ?? ev.y);
        const swung = byHero && events.some((q) => q.type === 'hero_attack' && q.x === ev.x && q.y === ev.y);
        const at = swung ? maxHeroImpactDelay : byHero ? 0.12 : enemyAt(ev), hit = byHero ? at : at + 0.16;
        if (swung) this.chopSeen(`${ev.x},${ev.y}`, ev.type === 'door_break' ? 0 : Math.round((1 - (ev.left ?? 0)) * 3), hit);
        else if (byHero) this.heroInteractTimer = 0.24;
        else this.schedule(at, () => {
          const evis = this.enemyVis.get(ev.actorId ?? -1);
          if (evis) evis.lunge = { dx: dx * 0.36, dy: dy * 0.36, age: 0, duration: 0.32 };
        });
        if (ev.type === 'door_break') this.coverTiles('door', state, [{ x: ev.x, y: ev.y }], ev.x, ev.y, hit);
        const heard = state.floor.visible[ev.y * state.floor.width + ev.x] === 1 || Math.hypot(ev.x - state.hero.x, ev.y - state.hero.y) < 9;
        this.schedule(hit, () => {
          if (!heard) return;
          if (ev.type === 'door_break') {
            sfx.woodSplit();
            this.addFx(fxDoorSplit(ev.x + 0.5, ev.y + 0.5, dx, dy));
            this.triggerShake(dx, dy, 4, 0.16);
          } else if (ev.type === 'rubble_clear') {
            sfx.rubbleHit();
            this.addFx(fxRubbleBurst(ev.x, ev.y, dx, dy, 9));
          } else {
            this.tileShake.set(`${ev.x},${ev.y}`, { age: 0, dx, dy });
            if (ev.good) sfx.doorBash(); else { sfx.rubbleHit(); this.addFx(fxRubbleBurst(ev.x, ev.y, dx, dy, 3)); }
          }
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.85, dx, dy, ev.type === 'door_break' ? 8 : 3, 1.1));
        });
      } else if (ev.type === 'door_burnt') {
        // Kömürleşen kapı çöker: tahtaları tek tek iner
        const at = Math.max(0.05, worldAt);
        if (state.floor.visible[ev.y * state.floor.width + ev.x] !== 1) continue;
        this.coverTiles('burnt', state, [{ x: ev.x, y: ev.y }], ev.x, ev.y, at, 0.5);
        this.schedule(at + 0.22, () => sfx.woodCollapse());
        this.schedule(at + 0.55, () => {
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.75, 'ash', 12);
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.85, 0, 0, 7, 1.1));
          this.triggerShake(0, 1, 1.4, 0.14);
        });
      } else if (ev.type === 'well_push' || ev.type === 'well_drop') {
        const fx = ev.fromX ?? ev.x, fy = ev.fromY ?? ev.y, dx = ev.x - fx, dy = ev.y - fy;
        this.heroInteractTimer = 0.30;
        this.heroWalkTimer = 0.16;
        this.heroStepToggle = this.heroStepToggle === 1 ? 2 : 1;
        sfx.wellRoll();
        this.addFx(fxDust(fx + 0.5, fy + 0.86, -dx, -dy, 5, 0.8), 0.05);
        if (ev.type === 'well_push') this.wellRoll = { age: 0, hint: 0 };
        else {
          this.wellFall = { fx: fxWellDrop(fx, fy, ev.x, ev.y, this.wellRolls(state.floor, (state.floor.well?.at ?? 1) - 1)), age: 0 };
          this.schedule(WELL_DROP + 0.05, () => sfx.fallAway());
          this.schedule(WELL_BOOM, () => { sfx.wellBoom(); this.triggerShake(0, 1, 3.4, 0.30); });
        }
      } else if (ev.type === 'well_stuck') {
        this.heroInteractTimer = 0.24;
        sfx.plateTick();
        this.wellRoll.hint = ev.targetX === undefined ? 0 : 1;
        this.tileShake.set(`${ev.x},${ev.y}`, { age: 0, dx: Math.sign(ev.x - state.hero.x), dy: Math.sign(ev.y - state.hero.y) });
      } else if (ev.type === 'well_land') {
        // Kat açılırken uzaktan: taş oturmuş, kapı kalkmış
        this.schedule(0.75, () => { sfx.wellBoom(); this.triggerShake(0, 1, 1.6, 0.25); });
        this.schedule(1.35, () => sfx.gateOpen('plate'));
      } else if (ev.type === 'floor_rule') {
        this.darkEase = 0;
        this.schedule(0.35, () => (ev.rule === 'dark' ? sfx.lightsOut() : sfx.floodFloor()));
      } else if (ev.type === 'torch_light' || ev.type === 'torch_douse') {
        const at = events.some((q) => q.type === 'potion_shatter') ? bottleAt(ev) + 0.05 : ev.stage === 'world' ? worldAt : mainEv ? mainImpact : 0.14, key = ev.y * state.floor.width + ev.x;
        if (!mainEv) this.heroInteractTimer = 0.24;
        if (ev.type === 'torch_light') { this.torchEase.set(key, -at); this.schedule(at, () => { sfx.torchCatch(); this.spawnBurst(ev.x + 0.5, ev.y + 0.4, '#ffb04a', 6); }); }
        else { this.torchEase.set(key, 1 + at); this.schedule(at, () => sfx.torchHiss()); this.addFx(fxTorchSteam(ev.x, ev.y), at); }
      } else if (ev.type === 'great_light') {
        this.heroInteractTimer = 0.24;
        const list = (ev.areaTiles ?? []).map((p) => ({ ...p, d: Math.hypot(p.x - ev.x, p.y - ev.y) })).sort((a, b) => a.d - b.d);
        this.schedule(0.14, () => { sfx.greatLight(); this.spawnBurst(ev.x + 0.5, ev.y + 0.2, '#ffb04a', 12); });
        // Alev ocaktan dışarı doğru meşale meşale yayılır
        list.forEach((p, i) => {
          const at = 0.45 + p.d * 0.05;
          this.torchEase.set(p.y * state.floor.width + p.x, -at);
          if (i < 7) this.schedule(at, () => sfx.torchCatch(1 - i * 0.12));
        });
      } else if (ev.type === 'floor_drain') {
        this.heroInteractTimer = 0.24;
        const dry = ev.areaTiles ?? [], at = 0.50, span = Math.min(1.1, Math.max(0, ...dry.map((p) => Math.hypot(p.x - ev.x, p.y - ev.y))) * 0.05);
        sfx.plugPull();
        this.plugFlow = at + span + 0.55;
        this.coverTiles('water', state, dry, ev.x, ev.y, at, span);
        this.schedule(at, () => sfx.floorDrain(span + 0.6));
        for (let i = 0; i < 3; i++) this.addFx(fxDrainSwirl(ev.x, ev.y, 2.6 - i * 0.5), at + i * 0.42);
        this.triggerShake(0, 1, 1.4, 0.3);
      } else if (ev.type === 'pillar_push') {
        this.heroInteractTimer = 0.24;
        sfx.stoneGrind();
        this.tileShake.set(`${ev.x},${ev.y}`, { age: -0.06, dx: ev.x - (ev.fromX ?? ev.x), dy: ev.y - (ev.fromY ?? ev.y) });
        this.addFx(fxDust(ev.x + 0.5, ev.y + 0.9, ev.x - (ev.fromX ?? ev.x), ev.y - (ev.fromY ?? ev.y), 4, 0.9), 0.06);
      } else if (ev.type === 'pillar_fall') {
        const dx = ev.x - (ev.fromX ?? ev.x), dy = ev.y - (ev.fromY ?? ev.y), tiles = ev.areaTiles ?? [];
        this.heroInteractTimer = 0.24;
        sfx.stoneGrind();
        this.addFx(fxPillarFall(ev.x, ev.y, dx, dy, tiles.length - 1));
        for (const p of tiles) this.blockEase.set(`${p.x},${p.y}`, -PILLAR_FALL_HIT);
        this.schedule(PILLAR_FALL_HIT, () => {
          sfx.quakeSlam();
          this.triggerShake(dx, dy || 1, 6.2, 0.24);
          for (const p of tiles) { this.addMark(state, p.x, p.y, 'crack', 1); this.bendGrassAround(state, p.x, p.y, 1); }
        });
      } else if (ev.type === 'bait_eat') {
        if (state.floor.visible[ev.y * state.floor.width + ev.x] !== 1) continue;
        this.schedule(enemyAt(ev), () => {
          sfx.foodCrunch();
          const evis = this.enemyVis.get(ev.actorId ?? -1), en = state.enemies.find((o) => o.id === ev.actorId);
          if (evis && en) evis.lunge = { dx: (ev.x - en.x) * 0.22, dy: (ev.y - en.y) * 0.22 + 0.08, age: 0, duration: 0.34 };
          this.spawnBurst(ev.x + 0.5, ev.y + 0.6, '#b0563f', ev.good ? 6 : 3);
        });
      } else if (ev.type === 'hide') {
        sfx.grassRustle();
        this.bendGrassAround(state, ev.x, ev.y, 1);
      } else if (ev.type === 'gate_close') {
        sfx.gateClose();
      } else if (ev.type === 'plate_light') {
        this.schedule(Math.max(0.12, shatterBaseDelay), () => {
          this.plateDip.set(ev.propId ?? -1, 0);
          sfx.plateTick();
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.1, text: ev.text ?? '', color: '#cbd5e8', age: 0, duration: 1.1 });
        });
      } else if (ev.type === 'sarc_open') {
        this.heroInteractTimer = 0.24;
        sfx.stoneGrind();
        this.addFx(fxDust(ev.x + 0.8, ev.y + 0.85, 1, 0, 4, 0.8), SARC_OPEN * 0.7);
        this.schedule(SARC_OPEN * 0.8, () => sfx.stoneSet());
        if (ev.good) {
          const lid = (state.floor.roomProps ?? []).find((q) => q.kind === 'sarcophagus' && q.x === ev.x && q.y === ev.y);
          if (lid) this.trialEase.set(-lid.id - 0.5, 0);
          this.schedule(SARC_OPEN + 0.12, () => sfx.leverPull());
        }
        if (ev.droppedItemId !== undefined) this.hiddenDrops.set(ev.droppedItemId, { delay: SARC_OPEN * 0.7, fadeAge: 0 });
        if (ev.itemVisual) this.schedule(SARC_OPEN * 0.7, () => {
          this.itemPops.push({ x: ev.x + 0.5, y: ev.y + 0.35, visual: ev.itemVisual!, quality: ev.itemQuality, age: 0, duration: 0.72 });
        });
      } else if (ev.type === 'valve_turn') {
        this.heroInteractTimer = 0.24;
        sfx.valveTurn();
        const dry = ev.areaTiles ?? [];
        this.coverTiles('water', state, dry, ev.x, ev.y, 0.45);
        this.addFx(fxDrainSwirl(ev.x, ev.y, 2.1), 0.40);
        if (dry.length) this.schedule(0.45, () => sfx.gateOpen('flood'));
      } else if (ev.type === 'flood_freeze') {
        const at = events.some((q) => q.type === 'potion_shatter') ? bottleAt(ev) + 0.05 : mainEv ? mainImpact : 0.08;
        this.coverTiles('water', state, ev.areaTiles ?? [], ev.x, ev.y, at);
        this.schedule(at, () => sfx.iceSpread());
      } else if (ev.type === 'washed_out') {
        const x0 = ev.fromX ?? ev.x, y0 = ev.fromY ?? ev.y;
        this.heroPath = { delay: 0.12, age: 0, dur: 0.34, x0, y0, mx: (x0 + ev.x) / 2, my: (y0 + ev.y) / 2 + 0.25, x1: ev.x, y1: ev.y, facing: state.hero.facing ?? 1, ghosts: false };
        this.schedule(0.06, () => { sfx.waterSplash(); this.spawnBurst(x0 + 0.5, y0 + 0.5, '#7fd6e8', 12); });
      } else if (ev.type === 'key_cast' && ev.itemVisual) {
        const vis = ev.itemVisual, q = ev.itemQuality;
        this.heroInteractTimer = 0.24;
        this.castHeat = 1;
        this.addFx(fxCasting(ev.x, ev.y, state.hero.x, state.hero.y, (c, s) => drawItemIcon(c, vis, s, q ?? -1)));
        sfx.castPour();
        this.schedule(CAST_RISE + 0.5, () => sfx.pickup(true));
      } else if (ev.type === 'memory_show') {
        this.heroInteractTimer = 0.24;
        const path = ev.areaTiles ?? [];
        this.addFx(fxMemoryWalk(path, this.tintedHero(state, 1, 'rgba(232, 214, 255, 0.86)', 'rgba(140, 92, 214, 0.78)')), 0.12);
        path.forEach((_, i) => this.schedule(0.47 + i * MEMORY_STEP, () => sfx.memoryNote(i)));
      } else if (ev.type === 'memory_step') {
        if (ev.good) this.schedule(0.10, () => sfx.memoryNote((ev.value ?? 1) - 1));
        else {
          this.addFx(fxMemoryBreak(ev.areaTiles ?? []), 0.10);
          this.schedule(0.10, () => sfx.memoryBreak());
        }
      } else if (ev.type === 'twin_on' || ev.type === 'twin_off') {
        const at = this.twinVis && ev.type === 'twin_off' ? { x: this.twinVis.x, y: this.twinVis.y } : ev;
        this.addFx(fxTwinGlass(at.x, at.y, ev.type === 'twin_on'));
        sfx.twinGlass(ev.type === 'twin_on');
      } else if (ev.type === 'mirror_turn') {
        this.heroInteractTimer = 0.24;
        sfx.mirrorTurn();
      } else if (ev.type === 'film_burst' && ev.film) {
        const at = events.some((q) => q.type === 'potion_shatter') ? bottleAt(ev) + 0.05 : mainEv ? mainImpact : 0.08, film = ev.film;
        this.films.hold(ev.areaTiles ?? [{ x: ev.x, y: ev.y }], film, ev.x, ev.y, at);
        if (film === 'smoke' || film === 'steam') this.holdSight(state, at);
        this.schedule(at, () => { if (film === 'oil') sfx.oilSplat(); else if (film === 'acid') sfx.acidSizzle(false); else sfx.smokePuff(); });
      } else if (ev.type === 'rain_start') {
        const at = bottleAt(ev) + 0.10;
        this.films.holdRain(ev.x, ev.y, at);
        this.films.linger(at + 0.25);
        this.schedule(at, () => sfx.rainStart());
      } else if (ev.type === 'water_spray') {
        const at = mainEv ? mainImpact : 0.08;
        this.addFx(fxSpray(ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.areaTiles ?? []), at);
        this.schedule(at + 0.06, () => sfx.waterSpray());
        this.schedule(at + 0.34, () => { for (const p of ev.areaTiles ?? []) this.addMark(state, p.x, p.y, 'wet', 0.8, 6); });
      } else if (ev.type === 'wind_clear') {
        const at = mainEv ? mainImpact : 0.06;
        this.films.linger(at + 0.08);
        this.addFx(fxWindSweep(ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.x, ev.y), at);
      } else if (ev.type === 'levitate') {
        const thrown = events.some((q) => q.type === 'potion_shatter'), at = thrown ? bottleAt(ev) + 0.08 : 0.16;
        this.films.holdLift(ev.target === 'hero' ? -1 : ev.actorId ?? 0, at);
        this.addFx(fxLiftOff(ev.x, ev.y), at);
        this.schedule(at, () => sfx.levitate());
      } else if (ev.type === 'corrode') {
        const at = events.some((q) => q.type === 'potion_shatter') ? bottleAt(ev) + 0.12 : 0.10, ate = ev.target === 'hero' || (ev.value ?? 0) > 0;
        this.addFx(fxCorrode(ev.x, ev.y, ate), at);
        this.schedule(at, () => {
          sfx.acidSizzle(false);
          if (ev.target !== 'hero') this.startReact(ev.actorId, 'stagger', 1, 0.6);
          if (ate) this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: `-${ev.value ?? 3} AŞINMA`, color: '#cdea72', age: 0, duration: 1.0 });
        });
      } else if (ev.type === 'light_bounce') {
        this.addFx(fxLightBounce(ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.x, ev.y), mainImpact);
        this.schedule(mainImpact, () => sfx.lightBounce());
      } else if (ev.type === 'chasm_fall') {
        if (ev.target === 'hero') {
          // Düşüş, onu boşluğa götüren hareket bitince başlar
          const shoved = events.find((q) => q.type === 'hero_shoved' && q.into === 'pit');
          this.fallAt = shoved ? enemyAt(shoved) + 0.40 : events.some((q) => q.type === 'pit_leap') ? 0.34 : events.some((q) => q.type === 'floor_collapse') ? worldAt + 0.16 : 0.18;
        } else if (ev.target === 'item') {
          const vis = ev.itemVisual;
          if (vis) this.addFx(fxItemPlunge(ev.x, ev.y, (c, s) => drawItemIcon(c, vis, s)), mainEv ? mainImpact : 0.05);
          this.schedule(mainEv ? mainImpact : 0.05, () => sfx.fallAway());
        } else {
          const at = events.some((q) => q.type === 'floor_collapse') ? worldAt + 0.10 : heroHitAt(ev), seen = ev.actorId !== undefined ? this.enemyVis.get(ev.actorId) : undefined;
          this.schedule(at + 0.16, () => sfx.fallAway());
          this.schedule(at + 0.92, () => sfx.farThud(!!ev.survived));
          // Ölenin düşüşünü ölüm olayı çizer
          if (ev.survived && ev.enemyKind) this.dyingGhosts.push({
            id: ev.actorId ?? -1, kind: ev.enemyKind, x: seen?.x ?? ev.fromX ?? ev.x, y: seen?.y ?? ev.fromY ?? ev.y, facing: ev.facing ?? 1, age: 0, impactTime: at, duration: at + 0.75,
            recoilX: 0, recoilY: 0, burned: false, pit: { x: ev.x, y: ev.y }, deathBurstPlayed: true,
          });
        }
      } else if (ev.type === 'floor_crack') {
        this.addFx(fxFloorCrack(ev.x, ev.y), 0.10);
        this.schedule(0.10, () => sfx.floorCrack());
      } else if (ev.type === 'floor_collapse') {
        this.addFx(fxFloorCollapse(ev.x, ev.y, worldAt));
        this.schedule(worldAt, () => { sfx.floorCollapse(); this.triggerShake(0, 1, 1.8, 0.3); });
      } else if (ev.type === 'clan_oath' && ev.clan) {
        sfx.clanOath();
        this.addFx(fxClanMark(ev.x, ev.y - 0.6, ev.clan, true));
        const rival = state.clans?.pair.find((id) => id !== ev.clan);
        if (rival && ev.targetX !== undefined && ev.targetY !== undefined) {
          this.addFx(fxEnvoyLeave(ev.targetX, ev.targetY, rival, ev.targetX > ev.x ? -1 : 1));
          this.schedule(0.75, () => sfx.clanLeave());
        }
      } else if (ev.type === 'clan_done' && ev.clan) {
        const at = mainEv ? mainImpact + 0.25 : 0.2;
        this.addFx(fxClanMark(ev.x, ev.y - 0.4, ev.clan, false), at);
        this.schedule(at, () => sfx.clanDone(!!ev.proper));
      } else if (ev.type === 'clan_plant') {
        this.schedule(0.18, () => { sfx.bannerPlant(); this.triggerShake(0, 1, 1.4, 0.18); this.addFx(fxDust(ev.x + 0.5, ev.y + 0.9, 0, -1, 6)); });
      } else if (ev.type === 'clan_seal') {
        this.addFx(fxSealWake(ev.x, ev.y), 0.08);
        this.schedule(0.08, () => sfx.sealWake(ev.value ?? 1));
      } else if (ev.type === 'clan_box') {
        this.schedule(0.05, () => sfx.strongbox());
      } else if (ev.type === 'npc_flask') {
        const at = enemyAt(ev), land = flaskLand(ev), el = ev.element ?? 'fire', fx = ev.fromX ?? ev.x, fy = ev.fromY ?? ev.y, v = this.enemyVis.get(ev.actorId ?? -1), aim = this.flaskAims.get(ev.actorId ?? -1);
        if (v) {
          v.late.wait = Math.max(v.late.wait, at + FLASK_OUT * 0.75);
          this.schedule(at, () => { v.castDuration = v.castTimer = FLASK_CAST; });
          this.schedule(at + FLASK_CAST * 0.72, () => { v.late.el = el === 'fire' ? 'water' : 'fire'; });
        }
        if (aim) aim.hold = land;
        for (const hz of state.floor.hazards ?? []) {
          const key = `${hz.x},${hz.y},${hz.kind}`;
          if (Math.abs(hz.x - ev.x) + Math.abs(hz.y - ev.y) > 1 || this.prevHazardMap.has(key)) continue;
          this.prevHazardMap.set(key, { x: hz.x, y: hz.y, kind: hz.kind });
          this.hazardFadeIn.set(key, -(land + (hz.x !== ev.x || hz.y !== ev.y ? 0.08 : 0)) / 0.22);
        }
        this.schedule(at + FLASK_OUT, () => sfx.throwWhoosh());
        this.addFx(fxFlaskToss(fx, fy, ev.x, ev.y, el, land - at - FLASK_OUT), at + FLASK_OUT);
        this.schedule(land, () => {
          sfx.potionShatter();
          if (el === 'fire') sfx.fireBurst(); else sfx.frostBurst();
          this.addMark(state, ev.x, ev.y, el === 'fire' ? 'scorch' : 'wet', 0.8);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#e8f7ff', 8);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, el === 'fire' ? '#ff8c2b' : '#7ef4ff', 14);
          this.triggerShake(ev.x - fx, ev.y - fy, 1.6, 0.1);
        });
      } else if (ev.type === 'npc_mad') {
        const at = (impactDelayByActor.get(ev.actorId ?? -1) ?? (ev.stage === 'world' ? worldAt : maxHeroImpactDelay)) + 0.06;
        this.remainAge.set(`${ev.x},${ev.y}`, -at);
        if (ev.enemyKind === 'prisoner') {
          const ghost = events.some((q) => q.type === 'npc_free' && q.x === ev.x && q.y === ev.y), go = at + (state.enemies.some((q) => q.id === ev.actorId) ? 0.16 : -0.06);
          if (!ghost) for (const front of [false, true]) this.addFx(fxCageBurst(ev.x, ev.y, go, front));
          this.schedule(at + 0.02, () => sfx.folkMad('prisoner'));
          if (!ghost) this.schedule(go, () => { sfx.cageBurst(); this.triggerShake(0, 1, 2.4, 0.16); this.addFx(fxDust(ev.x + 0.5, ev.y + 0.86, 0, 0, 7, 1)); });
        } else {
          this.schedule(at, () => sfx.folkMad(ev.enemyKind ?? ''));
          if (ev.enemyKind === 'merchant') this.schedule(at + 0.1, () => this.addFx(fxDust(ev.x + 0.5, ev.y + 0.86, 0, 0, 5, 0.8)));
        }
      } else if (ev.type === 'npc_free') {
        const key = `${ev.x},${ev.y}`, view = this.folkView.get(key), face = (view?.turn ?? 1) < 0 ? -1 : 1;
        if (ev.broken) {
          // Hayalet: kafes patlar, beden dumana döner, hayalet dumandan yükselir
          const mad = events.find((q) => q.type === 'npc_mad' && q.x === ev.x && q.y === ev.y), at = mad ? (impactDelayByActor.get(mad.actorId ?? -1) ?? maxHeroImpactDelay) + 0.06 : 0.16;
          if (!mad) { this.heroInteractTimer = 0.24; this.remainAge.set(key, -at); }
          this.addFx(fxGhostReveal(ev.x, ev.y, face, at));
          for (const front of [false, true]) this.addFx(fxCageBurst(ev.x, ev.y, at, front));
          this.schedule(at, () => { sfx.cageBurst(); sfx.clanVeil(true); this.triggerShake(0, 1, 2.4, 0.16); });
          this.schedule(at + 0.22, () => this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.1, text: ev.text ?? '', color: '#ff4d6d', age: 0, duration: 1.0 }));
          const en = state.enemies.find((q) => q.id === ev.actorId);
          if (en) {
            const v = this.enemyVis.get(en.id) ?? this.makeEnemyVis(en);
            this.enemyVis.set(en.id, v);
            v.rise = -(at + 0.24);
            v.holdPosTimer = Math.max(v.holdPosTimer, enemyPhaseDelay);
          }
        } else {
          this.heroInteractTimer = 0.24;
          this.remainAge.set(key, -0.2);
          this.addFx(fxPrisonerFree(ev.x, ev.y, face, view?.near ?? 1));
          sfx.cageLift();
          this.schedule(1.05, () => { sfx.pickup(true); this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.1, text: ev.text ?? '', color: '#ffe082', age: 0, duration: 1.1 }); });
          for (let i = 0; i < 4; i++) this.schedule(FREE_RUN - 0.78 + i * 0.13, () => sfx.softStep());
        }
      } else if (ev.type === 'npc_spill' && ev.droppedItemId !== undefined && ev.itemVisual) {
        const at = heroHitAt(ev) + 0.24, x0 = ev.fromX ?? ev.x, y0 = ev.fromY ?? ev.y;
        this.itemFlights.set(ev.droppedItemId, { unseen: true, x0, y0, x1: ev.x, y1: ev.y, delay: at, age: 0, dur: 0.42, slide: false, turns: ev.x >= x0 ? 1 : -1, visual: ev.itemVisual, quality: -1 });
        this.schedule(at, () => sfx.coinSpill());
      } else if (ev.type === 'clan_blast') {
        const at = enemyAt(ev) + 0.20, bv = this.enemyVis.get(ev.actorId ?? -1);
        if (bv) this.schedule(at - 0.20, () => { bv.castDuration = bv.castTimer = 0.34; });
        this.addFx(fxClanBlast(ev.x, ev.y, ev.element ?? 'fire', !!ev.value), at);
        this.schedule(at, () => sfx.clanBlast(ev.element ?? 'fire'));
      } else if (ev.type === 'clan_blink') {
        const at = enemyAt(ev);
        this.addFx(fxClanBlink(ev.fromX ?? ev.x, ev.fromY ?? ev.y, false), at);
        this.addFx(fxClanBlink(ev.x, ev.y, true), at + 0.24);
        this.schedule(at, () => sfx.clanBlink());
        const bv = this.enemyVis.get(ev.actorId ?? -1);
        if (bv) { bv.holdPosTimer = Math.max(bv.holdPosTimer, at + 0.24); this.schedule(at + 0.24, () => { bv.x = ev.x; bv.y = ev.y; }); }
      } else if (ev.type === 'clan_veil') {
        const at = ev.target === 'hero' ? mainImpact + 0.12 : enemyAt(ev);
        this.addFx(fxVeil(ev.x, ev.y, !!ev.value), at);
        this.schedule(at, () => sfx.clanVeil(!!ev.value));
      } else if (ev.type === 'clan_guard') {
        const at = ev.phase === 'enemy' ? enemyAt(ev) : heroHitAt(ev);
        if (ev.phase === 'hero') this.addFx(fxShieldClang(ev.x, ev.y, Math.sign(ev.x - state.hero.x) || 1), at);
        this.schedule(at, () => sfx.shieldClang(ev.phase === 'hero', !!ev.text));
        if (ev.text) this.schedule(at, () => this.pushFloat({ x: ev.x + 0.5, y: ev.y + 0.1, text: ev.text!, color: '#ffe082', age: 0, duration: 0.9 }));
      } else if (ev.type === 'clan_stand') {
        const at = enemyPhaseDelay + lastSlot + 0.18;
        this.addFx(fxStandFast(ev.x, ev.y), at);
        this.schedule(at, () => sfx.standFast());
      } else if (ev.type === 'clan_join' && ev.clan) {
        this.addFx(fxClanMark(ev.x, ev.y - 0.4, ev.clan, false), 0.5);
        this.addFx(fxVeil(ev.x, ev.y, true), 0.4);
      } else if (ev.type === 'pit_leap') {
        const x0 = ev.fromX ?? ev.x, y0 = ev.fromY ?? ev.y;
        this.heroPath = { delay: 0, age: 0, dur: 0.30, x0, y0, mx: (x0 + ev.x) / 2, my: (y0 + ev.y) / 2 - 0.85, x1: ev.x, y1: ev.y, facing: ev.x === x0 ? state.hero.facing ?? 1 : ev.x > x0 ? 1 : -1, ghosts: false };
        sfx.speedDash();
        this.addFx(fxDust(x0 + 0.5, y0 + 0.9, x0 - ev.x, y0 - ev.y, 4, 0.7));
      } else if (ev.type === 'hero_shoved') {
        const x0 = ev.fromX ?? ev.x, y0 = ev.fromY ?? ev.y, at = enemyAt(ev) + 0.22, wall = ev.into === 'wall';
        const x1 = ev.targetX ?? (wall ? x0 : ev.x), y1 = ev.targetY ?? (wall ? y0 : ev.y), far = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), over = far ? 1.2 : 0.62;
        // Duvara çarpan gövde kareden taşıp geri döner
        this.heroPath = { delay: at, age: 0, dur: (wall ? 0.24 : 0.20) + 0.06 * Math.max(0, far - 1), x0, y0, mx: wall ? x1 + (ev.x - x1) * over : (x0 + x1) / 2, my: wall ? y1 + (ev.y - y1) * over : (y0 + y1) / 2, x1, y1, facing: state.hero.facing ?? 1, ghosts: far > 1 };
        this.schedule(at, () => { sfx.skid(); this.addFx(fxDust(x0 + 0.5, y0 + 0.9, x0 - ev.x, y0 - ev.y, 5, 0.9)); });
        if (far > 1) this.addFx(fxDust(x1 + 0.5, y1 + 0.9, x0 - x1, y0 - y1, 5, 0.9), at + 0.14);
        if (wall) this.schedule(at + 0.10 + 0.06 * Math.max(0, far - 1), () => { sfx.rubbleHit(); this.triggerShake(ev.x - x0, ev.y - y0, 2.2, 0.18); });
      } else if (ev.type === 'scroll_flash') {
        this.addFx(fxFlashBurst(ev.x, ev.y), 0.10);
        for (const en of state.enemies) { const v = this.enemyVis.get(en.id); if (v && (en.blindTurns ?? 0) > 0) v.holdStatusTimer = Math.max(v.holdStatusTimer, 0.22); }
        this.schedule(0.10, () => {
          sfx.flashScroll();
          for (const en of state.enemies) if (en.hp > 0 && (en.blindTurns ?? 0) > 0) this.startReact(en.id, 'blind', en.x - ev.x, 1);
        });
      } else if (ev.type === 'scroll_awaken') {
        this.addFx(fxAwaken(ev.x, ev.y), 0.08);
        this.schedule(0.08, () => { sfx.awakenHorn(); this.triggerShake(0, 1, 1.4, 0.5); });
      } else if (ev.type === 'scroll_map') {
        this.addFx(fxMapReveal(ev.x, ev.y), 0.08);
        this.schedule(0.08, () => sfx.mapReveal());
      } else if (ev.type === 'scroll_morph' && ev.itemVisual) {
        this.addFx(fxMorph(ev.x, ev.y, ev.itemVisual), 0.05);
        this.schedule(0.05, () => sfx.itemMorph());
      } else if (ev.type === 'cook' && ev.itemVisual && ev.mealId) {
        this.heroInteractTimer = 0.42;
        this.addFx(fxCook(ev.x, ev.y, ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.itemVisual, MEALS[ev.mealId].needs.map((n) => INGREDIENTS[n].visual)), 0.02);
        sfx.cookSizzle();
      } else if (ev.type === 'camp_douse') {
        this.schedule(worldAt, () => sfx.campDouse());
      } else if (ev.type === 'camp_light') {
        this.schedule(worldAt, () => sfx.campLight());
      } else if (ev.type === 'trial_lever') {
        sfx.leverPull();
      } else if (ev.type === 'trial_rune') {
        this.heroInteractTimer = 0.24;
        if (ev.good) { sfx.runeTouch(ev.rune ?? 0); continue; }
        // Boşalan akım kahramana RUNE_SHOCK_AT anında varır: sayı, sarsıntı ve irkilme o anda
        const dmg = ev.value ?? 1, share = dmg / Math.max(1, state.hero.maxHp), hard = Math.min(1, Math.max(0, (share - 0.2) / 0.5));
        const hx = state.hero.x, hy = state.hero.y;
        this.addFx(fxRuneShock(ev.x, ev.y, hx, hy, ev.rune ?? 0, hard));
        sfx.runeShock(hard);
        this.schedule(RUNE_SHOCK_AT, () => {
          this.runeShake = 0.35;
          sfx.heroHurt();
          this.heroFlashTimer = 0.06;
          this.heroReact = { kind: 'crush', age: 0, dur: 0.34, dir: Math.sign(hx - ev.x) || -(state.hero.facing ?? 1), mag: 1 + hard * 0.6 };
          this.damageVignette = Math.max(this.damageVignette, 0.34 + 0.24 * hard);
          this.triggerShake(0, 1, 2 + 2.6 * hard, 0.12);
          this.spawnBurst(hx + 0.5, hy + 0.45, '#ffb466', 5 + Math.round(7 * hard));
          this.pushFloat({ x: hx + 0.5, y: hy + 0.1, text: `-${dmg}`, color: '#ff5470', age: 0, duration: 0.95 });
        });
      } else if (ev.type === 'item_burn' && ev.itemVisual) {
        this.addFx(fxPaperBurn(ev.x, ev.y, ev.itemVisual, worldAt));
        this.schedule(worldAt, () => sfx.paperBurn());
      } else if (ev.type === 'item_freeze' && ev.itemVisual) {
        this.addFx(fxBottleFreeze(ev.x, ev.y, ev.itemVisual, worldAt));
        for (const hz of state.floor.hazards ?? []) {
          const key = `${hz.x},${hz.y},${hz.kind}`;
          if (hz.x !== ev.x || hz.y !== ev.y || this.prevHazardMap.has(key)) continue;
          this.prevHazardMap.set(key, { x: hz.x, y: hz.y, kind: hz.kind });
          this.hazardFadeIn.set(key, -(worldAt + BOTTLE_FREEZE_BREAK) / 0.22);
        }
        this.schedule(worldAt, () => sfx.glassFreeze());
      } else if (ev.type === 'item_fling' && ev.droppedItemId !== undefined && ev.itemVisual) {
        const water = ev.element === 'water';
        const x0 = ev.fromX ?? ev.x, y0 = ev.fromY ?? ev.y;
        const at = ev.flung === 'gust' ? enemyAt(ev) + 0.16 : ev.flung === 'belly' ? heroHitAt(ev) + 0.10 : ev.stage === 'world' ? worldAt : mainEv ? mainImpact : 0.05;
        if (ev.flung === 'gust') {
          const slot = VISUAL_SLOT_HEAD.has(ev.itemVisual) ? 'head' : 'body';
          this.gearHold = { slot, visual: ev.itemVisual, quality: ev.itemQuality, left: at };
        }
        this.itemFlights.set(ev.droppedItemId, {
          unseen: !!ev.flung,
          x0, y0, x1: ev.x, y1: ev.y, delay: at + (this.itemFlights.size % 4) * 0.05, age: 0,
          dur: water ? 0.42 : 0.34 + 0.07 * Math.hypot(ev.x - x0, ev.y - y0), slide: water,
          turns: water ? 0 : (ev.x >= x0 ? 1 : -1) * (1 + (ev.droppedItemId % 2)), visual: ev.itemVisual, quality: ev.itemQuality ?? -1,
        });
        if (!water) this.schedule(at, () => sfx.throwWhoosh());
      } else if (ev.type === 'potion_shatter') {
        const shatterAt = bottleAt(ev);
        const colMap: Record<string, string> = {
          fire: '#ff8a3d',
          frost: '#7ef4ff',
          heal: '#ff6b86',
          mana: '#5ee8ff',
          levitate: '#cdeef4', smoke: '#8d95a9', rain: '#8ccbf0', oil: '#4a3f5c', acid: '#b7dc4c',
        };
        const burstCol = colMap[ev.potionEffect ?? 'heal'] ?? '#d6f4ff';
        this.schedule(shatterAt, () => {
          sfx.potionShatter();
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#e8f7ff', 10);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, burstCol, 12);
          this.shakeTimer = Math.max(this.shakeTimer, 0.1);
        });
      } else if (ev.type === 'fire_burst') {
        // Effect SFX plays AFTER potion shatter (~140ms later)!
        this.schedule(bottleAt(ev) + 0.14, () => {
          sfx.fireBurst();
          this.addMark(state, ev.x, ev.y, 'scorch', 1);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ff8c2b', 20);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffe066', 12);
          if (ev.text) {
            this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#ff9c42', age: 0, duration: 0.95 });
          }
          this.syncAllEnemyDisplayedStatuses(state);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'frost_burst') {
        const delay = events.some((e) => e.type === 'potion_shatter') ? bottleAt(ev) + 0.14 : 0.05;
        this.schedule(delay, () => {
          sfx.frostBurst();
          this.addMark(state, ev.x, ev.y, 'wet', 1);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#7ef4ff', 22);
          this.spawnBurst(ev.x + 0.5, ev.y + 0.5, '#ffffff', 12);
          if (ev.text) {
            this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text, color: '#8ef5ff', age: 0, duration: 1.0 });
          }
          this.syncAllEnemyDisplayedStatuses(state);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'ice_shatter') {
        const delay = ev.phase === 'enemy' ? enemyPhaseDelay + 0.08 : Math.max(0.1, maxHeroImpactDelay);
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
        const steamAt = mainEv ? mainImpact + 0.06 : shatterBaseDelay + 0.12;
        for (const z of state.floor.films ?? []) if (z.kind === 'steam' && Math.hypot(z.x - ev.x, z.y - ev.y) <= 2) this.films.hold([z], 'steam', ev.x, ev.y, steamAt);
        this.schedule(steamAt, () => {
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
        if (mainEv) { this.films.hold([{ x: ev.x, y: ev.y }], 'smoke', ev.x, ev.y, mainImpact); this.holdSight(state, mainImpact); }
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
        this.schedule(bottleAt(ev) + 0.14, () => {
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
        this.schedule(bottleAt(ev) + 0.14, () => {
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
        // Havadayken adım yok: ayak sesi, toz ve su halkası da çıkmaz.
        const inAir = (state.hero.floatTurns ?? 0) > 0;
        if (!inAir) {
          this.heroWalkTimer = 0.16;
          this.heroStepToggle = this.heroStepToggle === 1 ? 2 : 1;
        }
        if (inAir) {
          sfx.airGlide();
        } else if (state.hero.golemForm) {
          // Sesi ve tozu, taban yere vurunca gelir
          if (this.golemStep && !this.golemStep.fell) this.golemFootfall(state);
          this.golemFoot = this.golemFoot === 1 ? -1 : 1;
          this.golemStep = { x0: this.heroVisX, y0: this.heroVisY, x1: ev.x, y1: ev.y, age: 0, fell: false };
          sfx.golemLift();
        } else if (ev.speedStep) {
          // Koşunun ilk adımı kalkış sesi verir, sonrakiler hızlı ve hafif basar
          const x0 = ev.fromX ?? ev.x, y0 = ev.fromY ?? ev.y, first = this.dashIdle > 0.26;
          this.dashIdle = 0;
          if (first) { sfx.speedDash(); this.addFx(fxDust(x0 + 0.5, y0 + 0.88, x0 - ev.x, y0 - ev.y, 6, 1)); }
          else { sfx.softStep(); this.addFx(fxDust(x0 + 0.5, y0 + 0.9, x0 - ev.x, y0 - ev.y, 3, 0.7)); }
          this.dashGhosts.push({ x: this.heroVisX, y: this.heroVisY, age: 0, facing: (state.hero.facing ?? 1) as 1 | -1, frame: this.heroStepToggle as 1 | 2 });
        } else {
          // 38. Biome/Floor-aware footstep acoustics (stone / water / grass / iron / marble)!
          let surf: 'stone' | 'water' | 'grass' | 'iron' | 'marble' = ev.surface ?? 'stone';
          if (surf === 'stone') {
            const tileAt = state.floor.tiles[ev.y * state.floor.width + ev.x] as Tile;
            const bId = getBiome(state.floor.depth).id;
            if (bId === 'ember' || tileAt === Tile.ForgeFloor || tileAt === Tile.ArmoryFloor) surf = 'iron';
            else if (bId === 'moon' || bId === 'palace') surf = 'marble';
          }
          if (ev.hushStep) { sfx.softStep(); this.addFx(fxHushStep(ev.x, ev.y), 0.05); }
          else sfx.step(surf, !!ev.loudStep);
        }
        if (ev.loudStep && !inAir) {
          // Expanding acoustic sound-wave rings around hero's footsteps!
          this.soundWaves.push(
            { x: ev.x + 0.5, y: ev.y + 0.76, age: 0, duration: 0.55, delay: 0 },
            { x: ev.x + 0.5, y: ev.y + 0.76, age: 0, duration: 0.55, delay: 0.12 }
          );
        }
        if (ev.surface === 'water' && !inAir) {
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
        this.beginCast(undefined, elem, lead, 0);
        this.schedule(lead, () => {
          sfx.castSpell(elem);
          this.spellStarts.push({ x: fx + 0.5, y: fy + 0.5, dx: tx - fx, dy: ty - fy, element: elem, age: 0, duration: 0.28 });
        });

        const travelDur = Math.max(0.10, Math.min(0.18, Math.hypot(tx - fx, ty - fy) * 0.032));
        this.schedule(lead + 0.16 - Math.min(0.03, travelDur * 0.2), () => {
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

        const impactDelay = lead + 0.13 + travelDur;

        this.schedule(impactDelay, () => {
          // Distinct geometric visuals for every element (ZERO plain expanding ring!)
          if (elem === 'earth') {
            this.earthTraps.push({ x: tx, y: ty, age: 0, duration: 0.95 });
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
          if (elem === 'fire') this.addMark(state, tx, ty, 'scorch', 0.75);
          else if (elem === 'water') this.addMark(state, tx, ty, 'wet', 0.85);
          else if (elem === 'earth') this.addMark(state, tx, ty, 'crack', 0.8);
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
                  evis.recoilX = Math.sign(tx - fx) * 0.18;
                  evis.recoilY = Math.sign(ty - fy) * 0.14;
                  this.startReact(ev.actorId, elem === 'earth' ? 'crush' : elem === 'water' ? 'pierce' : elem === 'air' ? 'slash' : 'stagger', tx - fx, spellAff > 1 ? 1.25 : spellAff < 1 ? 0.5 : 1);
                }
              }
            }
          } else if (ev.text) {
            this.pushFloat({ x: tx + 0.5, y: ty + 0.05, text: ev.text, color: '#cbd5e8', age: 0, duration: 0.8 });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'knockback') {
        if (ev.element === 'air') {
          sfx.windTurn();
          this.addFx(fxDust((ev.fromX ?? ev.x) + 0.5, (ev.fromY ?? ev.y) + 0.85, ev.x - (ev.fromX ?? ev.x), ev.y - (ev.fromY ?? ev.y), 6, 1.2), 0.1);
        }
        const kbDelay = Math.max(0.14, heroHitAt(ev) + shoveTime(ev.x - (ev.fromX ?? ev.x), ev.y - (ev.fromY ?? ev.y)) * 0.85);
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
            this.addMark(state, ev.x, ev.y, 'crack', 0.7);
            this.startReact(ev.actorId, 'crush', ev.x - (ev.fromX ?? ev.x), 1.1);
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
          // Kaya Tekmesi'nin sayısı çarpmayı da içerir; burada yalnız duvar ikonu çıkar
          const folded = mainSpell === 'boulder_kick' && (ev.value ?? 0) > 0;
          if (ev.text) {
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y - 0.12,
              text: folded ? 'ÇARPMA' : ev.text,
              color: (ev.value ?? 0) > 0 ? '#ffd085' : '#9bf5d8',
              age: 0, duration: 0.9,
            });
          }
        });
      } else if (ev.type === 'stun') {
        const stDelay = ev.phase === 'enemy' ? enemyPhaseDelay + lastSlot + 0.20 : Math.max(0.18, heroHitAt(ev) + 0.05);
        this.schedule(stDelay, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          if (ev.phase === 'enemy') this.heroReact = { kind: 'stagger', age: 0, dur: 0.5, dir: 1, mag: 1 };
          else this.startReact(ev.actorId, 'stagger', ev.x - state.hero.x);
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
          this.heroBowTimer = this.heroBowDur = 0.30;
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
              bend: lodeBend,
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
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.36, dy: Math.sign(dy) * 0.36, age: 0, duration: 0.44, contact: { at: 0.22, phase: 0.66 } };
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
          this.schedule(is2HSword ? 0.14 : 0.22, () => {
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
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.34, dy: Math.sign(dy) * 0.34, age: 0, duration: durD, contact: { at: 0.12, phase: ev.weaponVisual === 'dagger_stiletto' ? 0.46 : 0.62 } };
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
          this.heroAttackAnim = { dx: Math.sign(dx) * 0.34, dy: Math.sign(dy) * 0.34, age: 0, duration: isFistStrike ? 0.34 : is1HBlunt ? 0.28 : 0.26, contact: isFistStrike ? { at: 0.13, phase: 0.66 } : undefined };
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
          const plank = ev.actorId === undefined, chips = plank ? (ev.value ? '#cdeefc' : '#a8713c') : undefined;
          const hitMat = plank ? (ev.value ? 'stone' : 'bone') : this.getEnemyMaterial(ev.enemyKind, false);
          sfx.hitImpact(!!ev.crit || isTwoHanded, dmgKind, hitMat);
          if ((ev.affinity ?? 1) !== 1) sfx.affinityAccent((ev.affinity ?? 1) > 1);
          this.pushFloat({
            x: tx + 0.5, y: ty + 0.1,
            text: ev.text ?? `-${ev.value ?? 1}`,
            crit: !!ev.crit,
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
          const matKind = hitMat;
          const customCol = chips ?? (ev.enemyKind === 'dummy' ? '#d6b28a' : undefined);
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
                evis.recoilX = Math.sign(dx) * (isTwoHanded ? 0.22 : 0.16) * recMul;
                evis.recoilY = Math.sign(dy) * (isTwoHanded ? 0.18 : 0.13) * recMul;
                this.startReact(ev.actorId, dmgKind, dx || (state.hero.facing ?? 1), (isTwoHanded ? 1.15 : 0.85) * (aff > 1 ? 1.2 : aff < 1 ? 0.45 : 1));
              }
            }
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'evade') {
        const evLunge = ev.actorId !== undefined && !ev.ranged ? this.enemyVis.get(ev.actorId) : undefined;
        if (evLunge) this.schedule(enemyAt(ev), () => {
          evLunge.lunge = { dx: (ev.x - (ev.fromX ?? ev.x)) * 0.42, dy: (ev.y - (ev.fromY ?? ev.y)) * 0.42, age: 0, duration: 0.32 };
        });
        this.schedule(enemyAt(ev) + (evLunge ? 0.14 : 0), () => {
          sfx.evadeWhoosh();
          this.heroRecoilX = (state.hero.facing ?? 1) * -0.22;
          this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: ev.text ?? 'ISKALANDI!', color: '#6ee7a8', age: 0, duration: 0.85 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'resist') {
        const fl = flaskOf(ev);
        this.schedule(fl ? flaskLand(fl) : enemyAt(ev), () => {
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
        const fl = flaskOf(ev), windupDur = fl ? flaskLand(fl) - enemyAt(fl) - 0.04 : 0.20;
        // Meclis büyücüsü mermi atmaz: işaretlediği kare patlar
        const blast = !!fl || events.some((q) => (q.type === 'clan_blast' || q.type === 'bellows_gust') && q.actorId === ev.actorId), projDur = blast ? 0.04 : 0.15;
        this.schedule(enemyAt(ev), () => {
          if (!fl) sfx.enemyCastWindup(elem === 'fire' ? 'fire' : 'dark');
          if (ev.actorId !== undefined && !fl) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) {
              evis.castDuration = windupDur;
              evis.castTimer = windupDur;
            }
          }
          if (!blast) this.rings.push({ x: fx + 0.5, y: fy + 0.5, age: 0, duration: windupDur, color: pal.rgb });
          this.schedule(windupDur, () => {
            if (!blast) sfx.castSpell(elem);
            if (!blast) this.projectiles.push({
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
              const spIcon: Record<MagicElement, FloatIcon> = { fire: 'flame', water: 'water', earth: 'stone', air: 'wind', electric: 'bolt', light: 'light', dark: 'dark' };
              const spLen = Math.hypot(ev.x - fx, ev.y - fy) || 1;
              this.heroReact = { kind: 'stagger', age: 0, dur: 0.30, dir: Math.sign(ev.x - fx) || 1, mag: 0.7 };
              this.pushFloat({ x: ev.x + 0.5 - ((ev.x - fx) / spLen) * 0.3, y: ev.y + 0.1 - ((ev.y - fy) / spLen) * 0.24, text: ev.text ?? `-${ev.value ?? 1}`, icon: spIcon[elem], color: pal.hex, age: 0, duration: 0.95 });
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
          weapon_master:  { dur: 0.50, imp: 0.20 },
          merchant:       { dur: 0.50, imp: 0.20 },
          prisoner:       { dur: 0.46, imp: 0.19 },
          crypt_archer:   { dur: 0.42, imp: 0.34 },
          spore_sac:      { dur: 0.34, imp: 0.17 },
          grave_priest:   { dur: 0.34, imp: 0.16 },
          chain_warden:   { dur: 0.44, imp: 0.22 },
          clan_guard:     { dur: 0.42, imp: 0.21 },
          clan_adept:     { dur: 0.34, imp: 0.17 },
          clan_shade:     { dur: 0.32, imp: 0.13 },
          crypt_bat:      { dur: 0.32, imp: 0.17 },
          cistern_crab:   { dur: 0.42, imp: 0.23 },
          cinder_hound:   { dur: 0.36, imp: 0.18 },
          moon_moth:      { dur: 0.36, imp: 0.19 },
          bellows_man:    { dur: 0.38, imp: 0.19 },
          lode_anvil:     { dur: 0.50, imp: 0.27 },
          silver_weaver:  { dur: 0.32, imp: 0.15 },
          marble_maiden:  { dur: 0.34, imp: 0.16 },
          memory_echo:    { dur: 0.38, imp: 0.20 },
          cistern_stalker:    { dur: 0.34, imp: 0.18 },
          drowned_bellman:    { dur: 0.44, imp: 0.24 },
          cistern_mother:     { dur: 0.48, imp: 0.26 },
          ember_beetle:       { dur: 0.36, imp: 0.19 },
          rune_golem:         { dur: 0.52, imp: 0.28 },
          forge_master:       { dur: 0.52, imp: 0.28 },
          moon_monk:          { dur: 0.36, imp: 0.19 },
          mirror_wraith:      { dur: 0.32, imp: 0.17 },
          eclipsed_priestess: { dur: 0.44, imp: 0.24 },
          memory_self:        { dur: 0.34, imp: 0.18 },
        };
        const spec = atkSpec[ek ?? 'rat'] ?? { dur: 0.30, imp: 0.14 };
        if (ek === 'weapon_master') {
          const v = this.enemyVis.get(ev.actorId ?? -1), heavy = !!v && (v.late.charge > 0.4 || ev.zeroReason === 'miss');
          // Kalkmış sopa, inene dek havada bekler
          if (heavy) {
            v!.late.wait = enemyAt(ev) + spec.dur * 0.30;
            this.schedule(enemyAt(ev) + spec.imp, () => {
              sfx.staffSlam();
              this.addFx(fxDust(tx + 0.5, ty + 0.86, dx, dy, 7, 1.1));
              this.triggerShake(dx, dy, 3.2, 0.14);
            });
          }
        }

        this.schedule(enemyAt(ev), () => {
          if (ev.actorId !== undefined) {
            const evis = this.enemyVis.get(ev.actorId);
            if (evis) evis.lunge = { dx: dx * (ek === 'prisoner' && ev.ranged ? 0.1 : 0.42), dy: dy * (ek === 'prisoner' && ev.ranged ? 0.1 : 0.42), age: 0, duration: spec.dur };
            if (evis && ek === 'prisoner') evis.late.far = ev.ranged;
          }
          if (ev.ranged && ek === 'prisoner') {
            this.schedule(0.11, () => { sfx.chainWhip(); this.addFx(fxChainLash(fx, fy, tx, ty)); });
          } else if (ev.ranged) {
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
            const isClawKind = ek === 'wraith' || ek === 'moon_moth' || ek === 'rat' || ek === 'crypt_bat' || ek === 'cinder_hound' || ek === 'mirror_wraith' || ek === 'marble_maiden';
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
          const finalImp = ev.ranged ? (ek === 'prisoner' ? 0.25 : ek === 'duelist_archer' || ek === 'crypt_archer' ? 0.34 : 0.20) : spec.imp;
          this.schedule(finalImp, () => {
            if ((ev.value ?? 0) > 0) {
              const dmgVal = ev.value ?? 0;
              sfx.heroHurt();
              this.heroFlashTimer = 0.06;
              this.heroRecoilX = Math.sign(dx) * 0.14;
              this.heroRecoilY = Math.sign(dy) * 0.11;
              this.heroReact = { kind: ev.dmgType ?? 'slash', age: 0, dur: 0.26, dir: Math.sign(dx) || (state.hero.facing ?? 1), mag: dmgVal > state.hero.maxHp * 0.25 ? 1.1 : 0.7 };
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
            // Sayı vuranın tarafında çıkar, yanında hasar türü durur
            const sideLen = Math.hypot(dx, dy) || 1;
            this.pushFloat({
              x: tx + 0.5 - (dx / sideLen) * 0.34, y: ty + 0.1 - (dy / sideLen) * 0.24,
              text: ev.text ?? `-${ev.value ?? 1}`,
              icon: (ev.value ?? 0) > 0 ? HIT_ICON[ev.dmgType ?? 'slash'] : undefined,
              color: (ev.value ?? 0) > 0 ? '#ff5470' : ev.zeroReason === 'miss' ? '#cbd5e8' : '#9be8ff',
              age: 0, duration: 0.95,
            });
            if (ev.zeroReason === 'blocked') {
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'metal', 5, '#c4d8f2', dx, dy);
            } else if ((ev.value ?? 0) > 0) {
              this.spawnMaterialBurst(tx + 0.5, ty + 0.5, this.heroFlesh(state), 5, undefined, dx, dy);
            }
            if (onBeatComplete) onBeatComplete();
          });
        });
      } else if (ev.type === 'damage') {
        const isEnemyTarget = ev.target === 'enemy' || (ev.target !== 'hero' && ev.actorId !== undefined);
        const boneFrom = !isEnemyTarget && ev.fromX !== undefined && ev.fromY !== undefined ? { x: ev.fromX, y: ev.fromY } : null;
        const delay = isEnemyTarget
          ? (hasThrow ? shatterBaseDelay : ev.phase === 'enemy' ? enemyPhaseDelay + lastSlot + 0.14 : heroHitAt(ev))
          : boneFrom ? (ev.stage === 'world' ? worldAt : maxHeroImpactDelay || 0.12) + 0.34
            : (ev.phase === 'enemy' ? (ev.stage === 'world' ? enemyPhaseDelay + 0.12 : Math.max(0.12, maxHeroImpactDelay)) : 0.12);
        if (boneFrom) {
          // İskelet dağılınca kemikleri üstüne savrulur
          this.schedule(delay - 0.16, () => {
            sfx.sweepBones();
            for (let k = 0; k < 5; k++) this.projectiles.push({
              x1: boneFrom.x + 0.5 + (k - 2) * 0.07, y1: boneFrom.y + 0.55 - (k % 3) * 0.14,
              x2: ev.x + 0.5 + (k - 2) * 0.10, y2: ev.y + 0.30 + (k % 3) * 0.16,
              color: '#ece5cf', age: -k * 0.012, duration: 0.16, kind: 'bone',
            });
          });
        }
        const inSweep = (mainSkill === 'whirl' || mainSkill === 'quake' || mainSkill === 'volley') && ev.stage === undefined && isEnemyTarget;
        const inSpell = mainSpell !== undefined && ev.stage !== 'world' && isEnemyTarget;
        if (ev.bumpBy !== undefined) {
          const dx = ev.x - (ev.fromX ?? ev.x), dy = ev.y - (ev.fromY ?? ev.y);
          this.schedule(delay - 0.08, () => {
            const v = this.enemyVis.get(ev.bumpBy!);
            if (v) v.lunge = { dx: dx * 0.36, dy: dy * 0.36, age: 0, duration: 0.24 };
          });
          this.schedule(delay, () => {
            sfx.knockbackThud();
            this.landBlow(ev, state, { dx, dy, react: 'crush', hitstop: 0.03, color: '#ffd085' });
          });
          continue;
        }
        if (isEnemyTarget && (inSweep || inSpell) && (ev.value ?? 0) > 0) {
          this.schedule(delay, () => {
            const ox = ev.x - (inSweep ? state.hero.x : (mainEv?.x ?? ev.x) === ev.x && (mainEv?.y ?? ev.y) === ev.y ? heroPos.x : mainEv?.x ?? ev.x);
            const oy = ev.y - (inSweep ? state.hero.y : (mainEv?.x ?? ev.x) === ev.x && (mainEv?.y ?? ev.y) === ev.y ? heroPos.y : mainEv?.y ?? ev.y);
            this.landBlow(ev, state, {
              dx: mainSpell === 'tsunami' ? (mainEv?.targetX ?? 0) - (mainEv?.x ?? 0) : ox, dy: mainSpell === 'tsunami' ? (mainEv?.targetY ?? 0) - (mainEv?.y ?? 0) : oy,
              react: mainSkill === 'whirl' ? 'slash' : mainSkill === 'quake' ? 'crush' : mainSkill === 'volley' ? 'pierce' : mainSpell === 'solar_flash' ? 'blind' : mainSpell === 'gale_force' ? 'crush' : 'stagger',
              hitstop: inSweep ? 0.028 : 0.02,
              color: inSweep ? '#ffe082' : '#ff9466',
            });
            if (mainSpell === 'solar_flash' && ev.actorId !== undefined) {
              const v = this.enemyVis.get(ev.actorId);
              if (v) { v.recoilX *= 1.3; }
            }
            if (onBeatComplete) onBeatComplete();
          });
          continue;
        }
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
                    evis.recoilX = pushDir * 0.10;
                    this.startReact(ev.actorId, 'pierce', pushDir, 0.6);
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
            if (boneFrom) this.heroReact = { kind: 'pierce', age: 0, dur: 0.28, dir: Math.sign(ev.x - boneFrom.x) || 1, mag: 0.9 };
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y + 0.1, icon: boneFrom ? 'pierce' : undefined,
              text: ev.text ?? `-${ev.value ?? 1}`,
              color: '#ff5470', age: 0, duration: 0.85,
            });
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, this.heroFlesh(state), 4);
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
            const drink = ev.itemVisual === 'food_brew' || ev.itemVisual === 'food_soup';
            if (ev.itemVisual?.startsWith('food_') && !drink) {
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
        const demo = ev.type === 'levelup' && ev.spellId ? SKILL_DEMO[ev.spellId] : undefined;
        if (demo) {
          // Usta'dan öğrenilen hareket bir kez boşa gösterilir
          const fc = state.hero.facing ?? 1;
          const wm = state.floor.weaponMaster;
          let heroAt = 0.30;
          if (wm && Math.hypot(wm.x - state.hero.x, wm.y - state.hero.y) < 5) {
            heroAt = 0.20 + SKILL_TIMING[demo].dur + 0.22;
            this.schedule(0.20, () => {
              this.masterDrill = { id: demo, age: 0, facing: state.hero.x >= wm.x ? 1 : -1 };
              this.schedule(SKILL_TIMING[demo].hit, () => {
                if (demo === 'whirl') sfx.whirlHum(false); else sfx.heavySwing();
                this.addFx(fxDust(wm.x + 0.5, wm.y + 0.88, 0, 0, 5));
              });
            });
          }
          this.schedule(heroAt, () => {
            if (demo === 'whirl') {
              this.whirlOn = true; this.whirlAge = 0; this.whirlPhi = -0.9;
              this.whirlSpin = { delay: SKILL_TIMING.whirl.hit, age: 0, from: -0.9 };
              sfx.whirlHum(true);
            } else {
              const bow = demo === 'pin' || demo === 'volley';
              if (!bow) this.beginSkill(demo, 0, fc, 0, 0);
              else if (getWeaponClassFromVisual(this.getHeroVisualGear(state).weapon ?? undefined) === 'bow') this.heroBowTimer = this.heroBowDur = SKILL_TIMING[demo].dur;
              this.schedule(Math.max(0, SKILL_TIMING[demo].hit - 0.05), () => (bow ? sfx.bowDraw() : sfx.heavySwing()));
            }
            this.addFx(fxDust(state.hero.x + 0.5, state.hero.y + 0.86, -fc, 0, 5), 0.10);
          });
        }
        const delay = ev.type === 'telegraph' ? enemyPhaseDelay : maxHeroImpactDelay > 0 ? maxHeroImpactDelay + 0.35 : 0;
        this.schedule(delay, () => {
          if (ev.type === 'levelup') {
            // 4.5 Celebratory 1.0s Level-Up light column rising from boots to crown!
            sfx.levelUpFanfare();
            if (!demo) this.heroInteractTimer = 0.48;
            this.levelUpVfx = { x: ev.x, y: ev.y, age: 0, duration: 1.0 };
            this.pushFloat({
              x: ev.x + 0.5, y: ev.y - 0.16,
              text: ev.text ?? 'SEVİYE!',
              color: '#ffe588', age: 0, duration: 1.25,
            });
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.6, 'metal', 10, '#ffe588', 0, -1);
            return;
          }
          if (ev.type === 'telegraph' && ev.enemyKind && isLateMonster(ev.enemyKind)) sfx.lateCharge(ev.enemyKind);
          else if (ev.type === 'telegraph') sfx.telegraphWarn();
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
          this.startReact(ev.actorId, 'stagger', ev.x - state.hero.x);
        });
      } else if (ev.type === 'spell_cast_tick') {
        const elem: MagicElement = ev.element ?? 'fire';
        const st = ev.castStage ?? 0, tot = ev.castTotal ?? 1;
        // Son hazırlık turunun sesi büyünün kendisidir
        if (st < tot || !events.some((x) => x.stage === 'cast')) {
          if (ev.spellId && RITUAL_SPELLS.has(ev.spellId)) sfx.ritualRise(elem, st, tot);
          else sfx.castChannelTick(elem);
        }
      } else if (ev.type === 'spell_cast_interrupt') {
        const at = enemyPhaseDelay + (slotByActor.size > 0 ? lastSlot + 0.22 : 0);
        if (this.castView) this.castView.release = at;
        this.schedule(at, () => {
          this.heroCastAnim = null;
          sfx.telegraphWarn();
          this.triggerShake(1, 0, 3.2, 0.12);
          this.heroReact = { kind: 'stagger', age: 0, dur: 0.5, dir: 1, mag: 1 };
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.8, 0, 0, 6));
          this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text ?? 'BÜYÜ BOZULDU!', color: '#ff5470', age: 0, duration: 1.05 });
        });
      } else if (ev === mainEv && mainSpell === 'fireball') {
        this.beginCast('fireball', 'fire', lead, 0);
        this.schedule(lead + 0.10, () => sfx.castSpell('fire'));
        this.schedule(release, () => {
          this.projectiles.push({ x1: heroPos.x + 0.5, y1: heroPos.y + 0.42, x2: ev.x + 0.5, y2: ev.y + 0.45, color: '#ff8a3d', age: 0, duration: boltFlight, kind: 'spell', element: 'fire' });
        });
        this.schedule(mainImpact, () => {
          const tiles = ev.areaTiles ?? [{ x: ev.x, y: ev.y }];
          sfx.fireBurst();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
          this.triggerShake(ev.x - heroPos.x, ev.y - heroPos.y, 5.2, 0.18);
          this.addFx(fxBlast(ev.x, ev.y, tiles));
          for (const p of tiles) this.addMark(state, p.x, p.y, 'scorch', p.x === ev.x && p.y === ev.y ? 1.25 : 0.9);
          this.schedule(0.26, () => {
            for (let si = 0; si < 5; si++) {
              const a = (si / 5) * Math.PI * 2;
              this.smokePuffs.push({ x: ev.x + 0.5 + Math.cos(a) * 0.6, y: ev.y + 0.5 + Math.sin(a) * 0.5, vx: Math.cos(a) * 0.55, vy: -0.75 - si * 0.08, age: 0, duration: 0.62, r: 10 + (si % 3) * 3, dark: si % 2 === 0 });
            }
          });
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'ash', 14, '#ff9836', 0, -1, 1.45);
          this.bendGrassAround(state, ev.x, ev.y, 2);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev === mainEv && mainSpell === 'magma_ground') {
        this.beginCast('magma_ground', 'fire', heroStart, holdAge);
        const tiles = ev.areaTiles ?? [];
        this.coverTiles('lava', state, tiles, ev.x, ev.y, Math.max(0, mainImpact - 0.07));
        this.schedule(mainImpact - 0.08, () => sfx.castSpell('earth'));
        this.schedule(mainImpact, () => {
          sfx.fireBurst();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.085);
          this.triggerShake(0, 1, 6.2, 0.26);
          this.addFx(fxMoltenSpit(tiles, ev.x, ev.y));
          for (let k = 0; k < 4; k++) this.smokePuffs.push({ x: ev.x + 0.1 + k * 0.28, y: ev.y + 0.4 + (k % 2) * 0.3, vx: (k - 1.5) * 0.3, vy: -0.7, age: 0, duration: 0.7, r: 10, dark: true });
          this.bendGrassAround(state, ev.x, ev.y, 3);
        });
        for (const [ox, oy] of [[-2, -1], [-2, 1], [2, 0], [2, -1], [0, 2], [1, -2], [-1, 2]]) this.schedule(mainImpact + 0.15, () => this.addMark(state, ev.x + ox, ev.y + oy, 'crack', 0.6));
      } else if (ev === mainEv && mainSpell === 'water_prison') {
        this.beginCast('water_prison', 'water', heroStart, holdAge);
        this.schedule(mainImpact - 0.06, () => sfx.castSpell('water'));
        this.schedule(mainImpact, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          this.waterRipples.push({ x: ev.x + 0.5, y: ev.y + 0.55, age: 0, duration: 0.85 });
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.75, 'water', 14, '#7ef4ff', 0, -1, 1.2);
          this.addMark(state, ev.x, ev.y, 'wet', 1.1);
          this.startReact(ev.actorId, 'stagger', 1);
          if (ev.actorId === undefined && ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.16, text: ev.text, color: '#cbd5e8', age: 0, duration: 1.0 });
        });
      } else if (ev.type === 'tsunami_surge') {
        const first = ev === mainEv;
        const dirX = (ev.targetX ?? ev.x) - ev.x, dirY = (ev.targetY ?? ev.y) - ev.y;
        this.coverTiles('water', state, ev.areaTiles ?? [], ev.x, ev.y, first ? mainImpact - 0.10 : enemyPhaseDelay);
        if (first) {
          this.beginCast('tsunami', 'water', heroStart, holdAge);
          this.schedule(Math.max(heroStart, mainImpact - 0.24), () => sfx.waveRise());
          for (const wv of state.floor.tsunamis ?? []) if (!this.fieldAge.has(wv.id)) this.fieldAge.set(wv.id, -(mainImpact - 0.10));
        }
        this.schedule(first ? mainImpact : enemyPhaseDelay + 0.06, () => {
          if (first) this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
          else sfx.waterWash();
          this.triggerShake(dirX, dirY, first ? 4.6 : 2.6, first ? 0.20 : 0.14);
          for (const pt of ev.areaTiles ?? []) {
            this.addMark(state, pt.x, pt.y, 'wet', 1.05, 14);
            this.grassBends.set(`${pt.x},${pt.y}`, { dir: dirX || 1, age: 0, duration: 0.9 });
            if (Math.random() < 0.35) this.spawnMaterialBurst(pt.x + 0.5, pt.y + 0.5, 'water', 3, '#a6f0ff', dirX, dirY, 0.9);
          }
        });
      } else if (ev === mainEv && mainSpell === 'boulder_kick') {
        const tx = ev.targetX ?? ev.x, ty = ev.targetY ?? ev.y;
        const dx = tx - heroPos.x, dy = ty - heroPos.y;
        this.beginSkill('kick', heroStart, dx, dy, 0, holdAge);
        this.schedule(Math.max(heroStart, release - 0.07), () => sfx.heavySwing());
        this.schedule(release, () => {
          sfx.knockbackThud();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
          this.addFx(fxBoulderShot(heroPos.x + 0.5 + Math.sign(dx) * 0.52, heroPos.y + 0.60, tx + 0.5, ty + 0.55, boltFlight));
          this.addFx(fxDust(heroPos.x + 0.5 + Math.sign(dx) * 0.5, heroPos.y + 0.9, -dx, -dy, 5));
        });
        this.schedule(mainImpact, () => {
          sfx.boulderCrack();
          this.addMark(state, tx, ty, 'crack', 1.1);
          this.spawnMaterialBurst(tx + 0.5, ty + 0.5, 'stone', 16, '#c9b48f', dx, dy, 1.5);
          this.addFx(fxDust(tx + 0.5, ty + 0.75, dx, dy, 6, 1.2));
          if ((ev.value ?? 0) > 0) this.landBlow(ev, state, { x: tx, y: ty, dx, dy, react: 'crush', mag: 1.3, hitstop: 0.085, shake: 6, shakeDur: 0.18, heavy: true, parts: 8, color: '#f2c879' });
          else this.triggerShake(dx, dy, 4.0, 0.14);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'golem_transform') {
        this.beginCast('golem_form', 'earth', heroStart, holdAge);
        this.golemAnim = { delay: heroStart, age: 0 };
        this.addFx(fxGolemGather(ev.x, ev.y), heroStart);
        GOLEM_PIECES.forEach((g, i) => this.schedule(heroStart + g.at, () => {
          sfx.stoneSet(i);
          this.spawnMaterialBurst(ev.x + g.x, ev.y + g.y - 0.1, 'stone', 3, '#b8a688');
          this.triggerShake(0, 1, 1.6, 0.06);
        }));
        this.schedule(heroStart + GOLEM_ASSEMBLE, () => {
          sfx.knockbackThud();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
          this.triggerShake(0, 1, 5.6, 0.22);
          this.addMark(state, ev.x, ev.y, 'crack', 1.5);
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, 0, 0, 9, 1.4));
          this.bendGrassAround(state, ev.x, ev.y, 2);
        });
      } else if (ev.type === 'golem_shatter') {
        const at = ev.phase === 'enemy' ? enemyPhaseDelay + lastSlot + 0.16 : 0.05;
        this.golemLinger = at;
        this.addFx(fxGolemFall(ev.x, ev.y), at);
        this.schedule(at, () => {
          sfx.boulderCrack();
          this.triggerShake(0, 1, 5.2, 0.20);
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, 0, 0, 8, 1.3), 0.16);
          this.addMark(state, ev.x, ev.y, 'crack', 1.1);
        });
      } else if (ev.type === 'vortex_pull') {
        const first = ev === mainEv;
        if (first) {
          this.beginCast('cyclone_vortex', 'air', heroStart, holdAge);
          for (const vx of state.floor.vortices ?? []) if (!this.fieldAge.has(vx.id)) this.fieldAge.set(vx.id, -(mainImpact - 0.06));
        }
        this.schedule(first ? mainImpact - 0.06 : enemyPhaseDelay + 0.04, () => {
          sfx.castSpell('air');
          this.bendGrassAround(state, ev.x, ev.y, 3);
          for (const v of state.enemies) if (Math.hypot(v.x - ev.x, v.y - ev.y) <= 1.5) this.startReact(v.id, 'slash', ev.x - v.x || 1, 0.7);
        });
      } else if (ev === mainEv && mainSpell === 'gale_force') {
        const fx = ev.fromX ?? state.hero.x, fy = ev.fromY ?? state.hero.y;
        const self = ev.actorId === undefined;
        this.beginCast('gale_force', 'air', lead, 0);
        this.schedule(lead + 0.12, () => sfx.castSpell('air'));
        if (self) this.heroPath = { delay: release, age: 0, dur: shoveTime(ev.x - fx, ev.y - fy), x0: fx, y0: fy, mx: (fx + ev.x) / 2, my: (fy + ev.y) / 2, x1: ev.x, y1: ev.y, facing: state.hero.facing ?? 1, ghosts: true };
        this.schedule(release, () => {
          const sx = self ? fx : state.hero.x, sy = self ? fy : state.hero.y;
          this.airGusts.push({ x1: sx + 0.5, y1: sy + 0.5, x2: ev.x + 0.5, y2: ev.y + 0.5, age: 0, duration: 0.38 });
          this.addFx(fxDust(sx + 0.5, sy + 0.85, sx - ev.x, sy - ev.y, 6, 1.2));
          const steps = Math.max(Math.abs(ev.x - fx), Math.abs(ev.y - fy));
          for (let k = 0; k <= steps; k++) {
            const gx = Math.round(fx + ((ev.x - fx) * k) / Math.max(1, steps)), gy = Math.round(fy + ((ev.y - fy) * k) / Math.max(1, steps));
            this.schedule(k * 0.03, () => {
              this.grassBends.set(`${gx},${gy}`, { dir: ev.x >= fx ? 1 : -1, age: 0, duration: 0.7 });
              this.addFx(fxDust(gx + 0.5, gy + 0.85, fx - ev.x, fy - ev.y, 3, 0.8));
            });
          }
          this.startReact(ev.actorId, 'slash', ev.x - fx, 1.2);
        });
        this.schedule(release + shoveTime(ev.x - fx, ev.y - fy) * 0.85, () => {
          this.syncEnemyDisplayedState(ev.actorId, state);
          if ((ev.text ?? '').includes('ÇARPMA')) {
            sfx.knockbackThud();
            this.triggerShake(ev.x - fx, ev.y - fy, 4.4, 0.15);
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
            this.startReact(ev.actorId, 'crush', ev.x - fx, 1.2);
            this.addMark(state, ev.x, ev.y, 'crack', 0.7);
            this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.5, 'stone', 12, '#c8bba4');
          }
          if ((ev.value ?? 0) > 0 && ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.05, text: ev.text, color: '#9bf5d8', age: 0, duration: 0.95 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'chain_lightning') {
        const pts = ev.chainPoints ?? [{ x: ev.fromX ?? state.hero.x, y: ev.fromY ?? state.hero.y }, { x: ev.x, y: ev.y }];
        const cast = ev === mainEv;
        const at = cast ? mainImpact : Math.max(0.02, maxHeroImpactDelay);
        if (cast) this.beginCast('chain_lightning', 'electric', lead, 0);
        this.schedule(at, () => {
          sfx.castSpell('electric');
          this.addFx(fxChainBolt(pts, !cast));
          if (!cast && ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.05, text: ev.text, color: '#7ef4ff', age: 0, duration: 0.85 });
        });
        for (let ci = 1; ci < pts.length; ci++) this.schedule(at + ci * BOLT_HOP, () => {
          this.spawnMaterialBurst(pts[ci].x + 0.5, pts[ci].y + 0.45, 'spark', cast ? 8 : 5, '#6be8ff');
          if (cast) this.addMark(state, pts[ci].x, pts[ci].y, 'scorch', 0.45, 10);
        });
      } else if (ev.type === 'shock_imbue') {
        this.beginCast('shock_imbue', 'electric', 0, 0);
        this.schedule(0.12, () => sfx.castSpell('electric'));
        this.schedule(0.42, () => {
          sfx.sparkZap();
          this.spawnMaterialBurst(ev.x + 0.5 + (state.hero.facing ?? 1) * 0.3, ev.y + 0.3, 'spark', 8, '#7ef4ff');
        });
      } else if (ev === mainEv && mainSpell === 'thunder_dash') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y;
        this.beginSkill('dash', heroStart, dx, dy, 0, holdAge);
        this.heroPath = { delay: release, age: 0, dur: dashRun, x0: heroPos.x, y0: heroPos.y, mx: (heroPos.x + ev.x) / 2, my: (heroPos.y + ev.y) / 2, x1: ev.x, y1: ev.y, facing: dx >= 0 ? 1 : -1, ghosts: false };
        this.schedule(release, () => {
          sfx.castSpell('electric');
          sfx.speedDash();
          this.addFx(fxDashStreak(heroPos.x + 0.5, heroPos.y + 0.52, ev.x + 0.5, ev.y + 0.52, dashRun));
          this.addFx(fxDust(heroPos.x + 0.5, heroPos.y + 0.88, -dx, -dy, 6, 1.1));
        });
        (ev.areaTiles ?? []).forEach((p) => {
          const d = Math.hypot(p.x - heroPos.x, p.y - heroPos.y);
          if (d > mainDist + 0.2) return;
          this.schedule(release + dashRun * (d / Math.max(1, mainDist)), () => {
            this.addMark(state, p.x, p.y, 'scorch', 0.6);
            this.spawnMaterialBurst(p.x + 0.5, p.y + 0.7, 'spark', 4, '#9beeff');
          });
        });
        this.schedule(release + dashRun, () => {
          sfx.skid();
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
          this.triggerShake(dx, dy, 4.8, 0.16);
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, dx, dy, 6, 1.1));
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev === mainEv && mainSpell === 'radiant_sanctum') {
        this.beginCast('radiant_sanctum', 'light', heroStart, holdAge);
        for (const lz of state.floor.lightZones ?? []) if (!this.fieldAge.has(lz.id)) this.fieldAge.set(lz.id, -mainImpact);
        this.addFx(fxLightShaft(ev.x + 1, ev.y + 1.1, 0.8), Math.max(0, mainImpact - 0.16));
        this.schedule(Math.max(heroStart, mainImpact - 0.10), () => sfx.castSpell('light'));
      } else if (ev === mainEv && mainSpell === 'solar_flash') {
        this.beginCast('solar_flash', 'light', heroStart, holdAge);
        const ang = Math.abs(ev.x - heroPos.x) >= Math.abs(ev.y - heroPos.y) ? (ev.x >= heroPos.x ? 0 : Math.PI) : (ev.y >= heroPos.y ? Math.PI / 2 : -Math.PI / 2);
        const lit = [...(ev.areaTiles ?? [])];
        for (const side of [-1, 1]) {
          const lx = Math.round(heroPos.x + Math.cos(ang) - Math.sin(ang) * side), ly = Math.round(heroPos.y + Math.sin(ang) + Math.cos(ang) * side);
          const tl = state.floor.tiles[ly * state.floor.width + lx] as Tile;
          if (isWalkableTile(tl)) lit.push({ x: lx, y: ly });
        }
        this.schedule(mainImpact, () => {
          sfx.castSpell('light');
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
          this.addFx(fxFlashCone(heroPos.x + 0.5 + Math.cos(ang) * 0.34, heroPos.y + 0.36 + Math.sin(ang) * 0.24, ang, lit));
        });
      } else if (ev === mainEv && mainSpell === 'dominate') {
        this.beginCast('dominate', 'dark', heroStart, holdAge);
        this.schedule(mainImpact, () => {
          sfx.castSpell('dark');
          this.soulTethers.push({ x1: heroPos.x + 0.5, y1: heroPos.y + 0.42, x2: ev.x + 0.5, y2: ev.y + 0.42, age: 0, duration: 0.65 });
        });
        this.schedule(mainImpact + 0.30, () => this.startReact(ev.actorId, 'stagger', ev.x - heroPos.x, 1.2));
      } else if (ev === mainEv && mainSpell === 'summon_servants') {
        this.beginCast('summon_servants', 'dark', heroStart, holdAge);
        this.schedule(Math.max(heroStart, mainImpact - 0.14), () => sfx.castSpell('dark'));
        (ev.areaTiles ?? []).forEach((pt, i) => {
          const start = Math.max(0, mainImpact - 0.16) + i * 0.15;
          this.addFx(fxShadowPool(pt.x, pt.y, start));
          const sv = state.enemies.find((en) => en.x === pt.x && en.y === pt.y && en.summonedServant);
          if (sv) {
            const v = this.makeEnemyVis(sv);
            v.rise = -(start + 0.30);
            this.enemyVis.set(sv.id, v);
          }
        });
      } else if (ev.type === 'spell_mastery') {
        const el = ev.element ?? 'fire', icon = document.createElement('canvas');
        icon.width = icon.height = 132;
        drawSpellIcon(icon.getContext('2d')!, ev.spellId ?? '', el, 132);
        this.schedule(0.55, () => {
          this.addFx(fxMasteryOpen(ev.x, ev.y, el, icon));
          for (let i = 0; i < 3; i++) this.schedule(i * 0.2, () => sfx.ritualRise(el, i + 1, 3));
          this.schedule(MASTERY_MERGE, () => {
            sfx.castSpell(el);
            sfx.masteryOpen();
            if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 1.05, text: ev.text, color: '#ffe082', age: 0, duration: 1.5 });
          });
        });
      } else if (ev.type === 'ember_walk') {
        this.beginCast('ember_walk', 'fire', heroStart, 0);
        this.emberEase = -mainImpact / 0.3;
        this.addFx(fxEmberGather(ev.x, ev.y, Math.max(0.12, mainImpact - heroStart)), heroStart);
        this.schedule(mainImpact, () => {
          sfx.castSpell('fire');
          sfx.fireBurst();
          this.addMark(state, ev.x, ev.y, 'scorch', 0.8);
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.8, 'spark', 8, '#ff9a2e');
        });
      } else if (ev.type === 'deep_freeze') {
        this.beginCast('deep_freeze', 'water', heroStart, 0);
        const f = state.floor, lit: Array<{ x: number; y: number }> = [];
        for (let y = Math.max(0, ev.y - 7); y <= Math.min(f.height - 1, ev.y + 7); y++) for (let x = Math.max(0, ev.x - 7); x <= Math.min(f.width - 1, ev.x + 7); x++) {
          if (f.visible[y * f.width + x] === 1 && isWalkableTile(f.tiles[y * f.width + x] as Tile) && Math.hypot(x - ev.x, y - ev.y) <= 7.4) lit.push({ x, y });
        }
        this.addFx(fxFrostSpread(ev.x, ev.y, lit), mainImpact);
        // Alev, ayaz ona varınca söner
        for (const [key, hz] of this.prevHazardMap) {
          const d = Math.hypot(hz.x - ev.x, hz.y - ev.y);
          if (hz.kind !== 'fire' || d > 7.4 || f.hazards.some((z) => z.kind === 'fire' && z.x === hz.x && z.y === hz.y)) continue;
          this.prevHazardMap.delete(key);
          this.dyingHazards.push({ x: hz.x, y: hz.y, kind: 'fire', age: -(mainImpact + d * FREEZE_SPREAD), duration: 0.4 });
          this.schedule(mainImpact + d * FREEZE_SPREAD, () => this.addMark(state, hz.x, hz.y, 'scorch', 0.9));
        }
        for (let r = 0; r <= 7; r++) {
          const ring = (ev.areaTiles ?? []).filter((p) => Math.round(Math.hypot(p.x - ev.x, p.y - ev.y)) === r);
          if (ring.length) this.coverTiles('water', state, ring, ev.x, ev.y, mainImpact + r * FREEZE_SPREAD);
        }
        this.schedule(mainImpact, () => {
          sfx.frostBurst();
          sfx.iceSpread();
          this.triggerShake(0, 1, 2.6, 0.12);
          this.bendGrassAround(state, ev.x, ev.y, 2);
        });
        this.schedule(mainImpact + 0.42, () => this.syncAllEnemyDisplayedStatuses(state));
      } else if (ev.type === 'stone_rampart') {
        this.beginCast('stone_rampart', 'earth', heroStart, 0);
        this.holdSight(state, mainImpact);
        (ev.areaTiles ?? []).forEach((p, i) => {
          const at = mainImpact + (p.x === ev.x && p.y === ev.y ? 0 : 0.07);
          this.blockEase.set(`${p.x},${p.y}`, -at);
          this.schedule(at, () => {
            sfx.stoneSet(i);
            this.addFx(fxDust(p.x + 0.5, p.y + 0.9, 0, 0, 7, 1.3));
            this.spawnMaterialBurst(p.x + 0.5, p.y + 0.8, 'stone', 6, '#b8a07a');
            this.bendGrassAround(state, p.x, p.y, 1);
          });
          this.schedule(at + 0.26, () => this.addMark(state, p.x, p.y, 'crack', 1.1));
        });
        this.schedule(mainImpact, () => { sfx.rampartRise(); this.triggerShake(0, 1, 4.4, 0.24); });
      } else if (ev.type === 'rampart_fall') {
        if (state.floor.visible[ev.y * state.floor.width + ev.x] !== 1) continue;
        this.addFx(fxRampartSink(ev.x, ev.y, ev.x * 3.1 + ev.y * 7.3));
        if (events.find((q) => q.type === 'rampart_fall') === ev) this.schedule(0.04, () => sfx.rampartCrumble());
        this.addFx(fxDust(ev.x + 0.5, ev.y + 0.9, 0, 0, 7, 1.3), 0.3);
      } else if (ev.type === 'wind_wall') {
        this.beginCast('wind_wall', 'air', heroStart, 0);
        this.windEase = -mainImpact / 0.4;
        this.schedule(mainImpact, () => {
          sfx.castSpell('air');
          sfx.windCoil();
          this.bendGrassAround(state, ev.x, ev.y, 2);
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, 0, 0, 9, 1.5));
        });
      } else if (ev.type === 'wind_return') {
        const at = enemyAt(ev), fx = ev.fromX ?? ev.x, fy = ev.fromY ?? ev.y;
        this.schedule(at, () => {
          const v = this.enemyVis.get(ev.actorId ?? -1);
          if (v) v.lunge = { dx: Math.sign(ev.x - fx) * 0.24, dy: Math.sign(ev.y - fy) * 0.2, age: 0, duration: 0.32 };
          if (ev.element) sfx.castSpell(ev.element); else sfx.bowShoot();
          this.addFx(fxWindReturn(fx, fy, ev.x, ev.y, ev.element));
        });
        this.schedule(at + WIND_IN, () => sfx.windTurn());
        this.schedule(at + WIND_IN + WIND_TURN + WIND_OUT, () => this.landBlow(ev, state, { x: fx, y: fy, dx: fx - ev.x, dy: fy - ev.y, react: 'pierce', color: '#9bf5d8' }));
      } else if (ev.type === 'storm_rod') {
        this.beginCast('storm_rod', 'electric', heroStart, 0);
        for (const r of state.floor.rods ?? []) if (!this.fieldAge.has(r.id)) this.fieldAge.set(r.id, -(mainImpact - 0.12));
        this.schedule(Math.max(heroStart, mainImpact - 0.12), () => sfx.throwWhoosh());
        this.schedule(mainImpact, () => {
          sfx.rodPlant();
          this.triggerShake(0, 1, 3.4, 0.14);
          this.addMark(state, ev.x, ev.y, 'crack', 0.8);
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, 0, 0, 6, 1.1));
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.7, 'spark', 8, '#7ef4ff');
        });
      } else if (ev.type === 'rod_strike') {
        const byFoe = ev.phase === 'enemy', at = byFoe ? enemyPhaseDelay + lastSlot + 0.06 : worldAt, pts = [...(ev.chainPoints ?? [])];
        if (pts.length < 2 || !pts.some((p) => state.floor.visible[p.y * state.floor.width + p.x] === 1)) continue;
        const tip = byFoe ? pts.length - 1 : 0;
        pts[tip] = { x: pts[tip].x, y: pts[tip].y - 0.68 };
        this.schedule(Math.max(0, at - 0.03), () => {
          sfx.sparkZap();
          this.addFx(fxChainBolt(pts));
          pts.forEach((p, i) => { if (i !== tip) this.spawnMaterialBurst(p.x + 0.5, p.y + 0.45, 'spark', 6, '#6be8ff'); });
        });
      } else if (ev.type === 'light_decoy') {
        this.beginCast('light_decoy', 'light', heroStart, 0);
        this.decoyVis = null;
        const d = state.floor.decoy;
        if (d) this.decoyVis = this.makeDecoyVis(state, d, -(mainImpact - 0.04));
        else if (!events.some((q) => q.type === 'decoy_burst')) continue;
        this.addFx(fxLightShaft(ev.x + 0.5, ev.y + 0.85, 0.75), Math.max(0, mainImpact - 0.14));
        this.schedule(Math.max(heroStart, mainImpact - 0.08), () => { sfx.castSpell('light'); sfx.decoyChime(); });
      } else if (ev.type === 'decoy_hit') {
        const at = enemyAt(ev), dx = ev.x - (ev.fromX ?? ev.x), dy = ev.y - (ev.fromY ?? ev.y);
        this.schedule(at, () => {
          const v = this.enemyVis.get(ev.actorId ?? -1);
          if (v) v.lunge = { dx: ev.ranged ? Math.sign(dx) * 0.2 : dx * 0.42, dy: ev.ranged ? Math.sign(dy) * 0.2 : dy * 0.42, age: 0, duration: 0.32 };
          if (ev.ranged) {
            sfx.bowShoot();
            this.projectiles.push({ x1: (ev.fromX ?? ev.x) + 0.5, y1: (ev.fromY ?? ev.y) + 0.45, x2: ev.x + 0.5, y2: ev.y + 0.45, color: '#ffd666', age: 0, duration: 0.14, kind: 'arrow', quality: -2, isBolt: false, tintColor: '#a63242' });
          } else sfx.monsterAttack(ev.enemyKind ?? 'rat');
        });
        this.schedule(at + 0.15, () => {
          sfx.decoyChime(true);
          if (this.decoyVis) { this.decoyVis.hit = 0; this.decoyVis.hitDx = Math.sign(dx); }
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.45, 'spark', 9, '#ffe88f', dx, dy);
        });
      } else if (ev.type === 'decoy_burst') {
        if (this.decoyVis) this.decoyVis.leaving = true;
        this.schedule(decoyGoneAt, () => {
          if (this.decoyVis?.leaving) this.decoyVis = null;
          sfx.decoyBreak();
          this.addFx(fxDecoyBurst(ev.x, ev.y));
          for (const o of state.enemies) if (o.hp > 0 && (o.blindTurns ?? 0) > 0 && Math.max(Math.abs(o.x - ev.x), Math.abs(o.y - ev.y)) <= 1) this.startReact(o.id, 'blind', o.x - ev.x || 1, 1);
        });
      } else if (ev.type === 'soul_bind') {
        this.beginCast('soul_bind', 'dark', heroStart, 0);
        this.soulEase = -mainImpact / 0.45;
        this.soulIds = (state.floor.soulLink?.links ?? []).map((l) => l.id);
        this.schedule(mainImpact, () => {
          sfx.castSpell('dark');
          sfx.soulBind();
          for (const p of ev.areaTiles ?? []) this.soulTethers.push({ x1: heroPos.x + 0.5, y1: heroPos.y + 0.42, x2: p.x + 0.5, y2: p.y + 0.5, age: 0, duration: 0.5 });
          for (const id of this.soulIds) this.startReact(id, 'stagger', 1, 0.8);
        });
      } else if (ev.type === 'soul_pain') {
        const first = events.find((q) => q.type === 'soul_pain') === ev;
        this.schedule(worldAt, () => { if (ev.fromX !== undefined && ev.fromY !== undefined) this.addFx(fxSoulPain(ev.fromX, ev.fromY, ev.x, ev.y)); });
        this.schedule(worldAt + PAIN_RUN, () => {
          if (first) sfx.soulPain();
          this.landBlow(ev, state, { dx: ev.x - (ev.fromX ?? ev.x), dy: ev.y - (ev.fromY ?? ev.y), react: 'stagger', mag: 0.6, color: '#d8a8ff', quiet: true });
        });
      } else if (ev.type === 'raid_alert') {
        sfx.bossRoar();
        this.triggerShake(1, 0.5, 6.2, 0.28);
        // Uzaktan gelen kalabalık tavandan toz indirir
        for (let k = 0; k < 7; k++) {
          this.smokePuffs.push({ x: ev.x - 2.2 + k * 0.85, y: ev.y - 1.6 + (k % 3) * 0.7, vx: 0, vy: 0.55 + (k % 2) * 0.2, age: 0, duration: 0.8, r: 7 + (k % 3) * 2, dark: false });
        }
        if (ev.text) this.pushFloat({ x: ev.x + 0.5, y: ev.y - 0.35, text: ev.text, color: '#ff5268', age: 0, duration: 1.45 });
      } else if (ev.type === 'weapon_whirlwind') {
        if (whirlFirst) { this.whirlAge = 0; this.whirlPhi = whirlFrom; }
        this.whirlOn = true;
        this.heroSkill = null;
        this.heroAttackAnim = null;
        this.whirlSpin = { delay: whirlStart, age: 0, from: whirlFrom };
        sfx.whirlHum(whirlFirst);
        this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, 0, 0, 7, 1.5), whirlStart + 0.03);
        this.schedule(whirlStart + 0.04, () => this.bendGrassAround(state, ev.x, ev.y, 1));
        if (whirlFirst) this.schedule(whirlStart, () => this.triggerShake(state.hero.facing ?? 1, 0, 1.8, 0.10));
      } else if (ev.type === 'weapon_spear_overhead') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y;
        const cheb = Math.max(Math.abs(dx), Math.abs(dy));
        // Yolda biri varsa onun önünde dur
        let free = cheb;
        for (let k = 1; k < cheb; k++) {
          const px = Math.round(heroPos.x + (dx * k) / cheb), py = Math.round(heroPos.y + (dy * k) / cheb);
          if (state.enemies.some((en) => en.hp > 0 && en.id !== ev.actorId && en.x === px && en.y === py)) { free = k; break; }
        }
        const reach = Math.max(0.10, Math.min(0.80 * (cheb - 1), free - 0.9)) * (Math.hypot(dx, dy) / Math.max(1, cheb));
        this.beginSkill('spear', 0, dx, dy, reach);
        sfx.spearRise();
        if (reach > 0.3) { this.schedule(0.05, () => sfx.step('stone', false)); this.schedule(0.14, () => sfx.step('stone', false)); }
        this.schedule(mainImpact - 0.04, () => sfx.spearSlam());
        this.schedule(mainImpact, () => {
          this.landBlow(ev, state, { dx, dy, react: 'crush', mag: 1.15, hitstop: 0.085, shake: 4.8, shakeDur: 0.15, heavy: true });
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, dx, dy, 6, 1.1));
          this.addMark(state, ev.x, ev.y, 'crack', 0.75);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'weapon_fist_blast') {
        const dx = (ev.killed ? ev.x : this.enemyVis.get(ev.actorId ?? -1)?.x ?? ev.x) - heroPos.x;
        const dy = (ev.killed ? ev.y : this.enemyVis.get(ev.actorId ?? -1)?.y ?? ev.y) - heroPos.y;
        const hx = Math.round(heroPos.x + dx), hy = Math.round(heroPos.y + dy);
        this.beginSkill('fist', 0, dx, dy);
        this.schedule(0.07, () => sfx.heavySwing());
        this.schedule(mainImpact, () => {
          sfx.fistBody();
          this.landBlow(ev, state, { x: hx, y: hy, dx, dy, react: 'crush', mag: 1.35, hitstop: 0.085, shake: ev.killed ? 6.4 : 5.0, shakeDur: ev.killed ? 0.22 : 0.15, heavy: true });
          this.addFx(fxDust(hx + 0.5, hy + 0.86, dx, dy, ev.killed ? 9 : 6, ev.killed ? 1.6 : 1.1));
          if (ev.killed) {
            // Gövde dağılır: parçalar darbe yönünde saçılır, altındaki taş çatlar
            sfx.boulderCrack();
            this.spawnMaterialBurst(hx + 0.5, hy + 0.45, this.getEnemyMaterial(ev.enemyKind, false), 20, undefined, dx, dy, 1.5);
            this.addMark(state, hx, hy, 'crack', 1.2);
            for (let k = 0; k < 4; k++) this.smokePuffs.push({ x: hx + 0.5 + Math.sign(dx) * k * 0.18, y: hy + 0.6 + (k % 2) * 0.12, vx: Math.sign(dx) * (0.5 + k * 0.2), vy: Math.sign(dy) * 0.4 - 0.35, age: 0, duration: 0.55, r: 9 + k * 2, dark: false });
          } else if (ev.x !== hx || ev.y !== hy) {
            // Ayaklar yere sürterek geri gider
            this.schedule(0.03, () => { sfx.skid(); this.addFx(fxDust((hx + ev.x) / 2 + 0.5, (hy + ev.y) / 2 + 0.88, -dx, -dy, 6, 1.2)); });
          }
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'weapon_dip' && ev.oil) {
        const oil = ev.oil, col = WEAPON_OILS[oil].color;
        const hitAt = ev.weaponVisual ? SKILL_TIMING.dip.hit : 0.12;
        this.dipBefore = { weaponCoat: ev.element, weaponOil: ev.prevOil };
        if (ev.weaponVisual) this.beginSkill('dip', 0, ev.x - heroPos.x, ev.y - heroPos.y);
        else this.heroInteractTimer = 0.28;
        const pid = ev.propId ?? -1, bx = ev.x, by = ev.y;
        this.basinDrain.set(pid, -hitAt);
        // Nesnenin ön yüzü silahın önüne geçer: silah gerçekten içine girer.
        if (ev.weaponVisual && oil !== 'blood' && by >= heroPos.y) this.addFx({
          age: 0, dur: 0.34, layer: 'top',
          draw: (c, css, ts, _p, _age, t) => {
            const [px, py] = css(bx, by);
            c.beginPath(); c.rect(px, py + ts * 0.42, ts, ts * 0.6); c.clip();
            const { level, stir } = this.basinState(pid, true);
            drawCoatBasin(c, px, py, ts, oil, level, stir, t);
          },
        }, hitAt - 0.06);
        this.schedule(hitAt, () => {
          sfx.dipWeapon(oil);
          this.addFx(fxOilHit(oil === 'blood' || oil === 'moon' ? 'moon' : oil, ev.x + 0.5, ev.y + 0.32, 0));
        });
        this.schedule(hitAt + 0.24, () => {
          sfx.dipDone(oil);
          this.pushFloat({ x: heroPos.x + 0.5, y: heroPos.y - 0.18, text: WEAPON_OILS[oil].label, color: col, age: 0, duration: 1.1 });
          if (!ev.weaponVisual && ev.itemVisual) this.itemPops.push({ x: heroPos.x + 0.5, y: heroPos.y + 0.1, visual: ev.itemVisual, quality: ev.itemQuality, age: 0, duration: 0.7 });
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'coat_proc' && ev.oil) {
        const oil = ev.oil;
        this.schedule(heroHitAt(ev) + 0.02, () => {
          sfx.oilProc(oil);
          if (oil === 'blood') this.addFx(fxDrawIn(ev.x + 0.5, ev.y + 0.5, (ev.fromX ?? state.hero.x) + 0.5, (ev.fromY ?? state.hero.y) + 0.45), 0.10);
          else this.addFx(fxOilHit(oil, ev.x + 0.5, ev.y + 0.46, Math.sign(ev.x - (ev.fromX ?? ev.x))));
        });
        if (oil === 'blood') this.schedule(heroHitAt(ev) + 0.44, () => {
          this.pushFloat({ x: state.hero.x + 0.5, y: state.hero.y, text: `+${ev.value ?? 0}`, color: '#6ee7a8', age: 0, duration: 0.85 });
        });
      } else if (ev.type === 'weapon_guard') {
        const spear = ev.spellId === 'spear_brace';
        this.beginSkill(spear ? 'brace' : 'parry', 0, state.hero.facing ?? 1, 0);
        this.guardHold = Math.max(this.guardHold, 0.36, slotByActor.size > 0 ? enemyPhaseDelay + lastSlot + 0.2 : 0);
        this.schedule(0.08, () => sfx.guardUp(spear));
        if (spear) this.addFx(fxDust(ev.x + 0.5 - (state.hero.facing ?? 1) * 0.3, ev.y + 0.92, 0, 0, 4, 0.7), 0.16);
        this.schedule(mainImpact, () => onBeatComplete?.());
      } else if (ev.type === 'weapon_counter') {
        const parry = ev.spellId !== 'spear_brace', id = parry ? 'parry_hit' : 'brace_hit';
        const at = enemyAt(ev), dx = ev.x - state.hero.x, dy = ev.y - state.hero.y;
        this.schedule(at, () => {
          sfx.monsterAttack(ev.enemyKind ?? 'rat');
          const v = this.enemyVis.get(ev.actorId ?? -1);
          if (v) v.lunge = { dx: -Math.sign(dx) * (parry ? 0.42 : 0.72), dy: -Math.sign(dy) * (parry ? 0.42 : 0.72), age: 0, duration: 0.32 };
        });
        this.schedule(at + COUNTER_LEAD[id], () => {
          this.beginSkill(id, 0, dx, dy, parry ? 0 : 0.52);
          if (!parry) { sfx.swordSwing(); return; }
          sfx.parryClash();
          this.addFx(fxClash(state.hero.x + 0.5 + Math.sign(dx) * 0.36, state.hero.y + 0.40 + Math.sign(dy) * 0.24, dx, dy));
          this.triggerShake(-dx, -dy, 2.4, 0.09);
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        });
        this.schedule(heroHitAt(ev), () => {
          this.landBlow(ev, state, { dx, dy, react: parry ? 'slash' : 'pierce', mag: 1.25, hitstop: 0.06, shake: 3.8, heavy: true });
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_flurry') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y, hits = ev.hits ?? [ev.value ?? 0];
        this.beginSkill('flurry', 0, dx, dy);
        hits.forEach((val, i) => {
          const last = i === hits.length - 1;
          this.schedule(Math.max(0, FLURRY_AT[i] - 0.05), () => (i === 2 ? sfx.heavySwing() : sfx.swordSwing()));
          this.schedule(FLURRY_AT[i], () => {
            if (i === 2) sfx.fistBody();
            this.landBlow({ ...ev, value: val, crit: last && ev.crit }, state, {
              dx, dy, react: 'crush', mag: 0.6 + i * 0.35, hitstop: i === 2 ? 0.07 : 0.02, shake: i === 2 ? 4.2 : 1.4, parts: 4 + i * 3, heavy: i === 2,
            });
            const v = this.enemyVis.get(ev.actorId ?? -1), live = state.enemies.find((en) => en.id === ev.actorId);
            if (!last && v && live) {
              v.shownHp = live.hp + hits.slice(i + 1).reduce((a, b) => a + b, 0);
              v.holdStatusTimer = Math.max(v.holdStatusTimer, mainImpact - FLURRY_AT[i]);
            }
            if (last) onBeatComplete?.();
          });
        });
      } else if (ev.type === 'weapon_split') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y, door = ev.actorId === undefined;
        this.beginSkill('split', 0, dx, dy);
        sfx.axeWind();
        if (door) this.coverTiles('door', state, [{ x: ev.x, y: ev.y }], ev.x, ev.y, mainImpact);
        this.schedule(mainImpact, () => {
          if (door) {
            sfx.woodSplit();
            this.addFx(fxDoorSplit(ev.x + 0.5, ev.y + 0.5, dx, dy));
            this.addFx(fxDust(ev.x + 0.5, ev.y + 0.88, dx, dy, 8, 1.4));
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.07);
            this.triggerShake(dx, dy, 5.2, 0.18);
          } else {
            sfx.axeBite();
            this.landBlow(ev, state, { dx, dy, react: 'slash', mag: 1.35, hitstop: 0.09, shake: 5.2, shakeDur: 0.16, heavy: true });
            this.addFx(fxArmorChips(ev.x + 0.5, ev.y + 0.4, dx, 4));
          }
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_sunder') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y;
        this.beginSkill('sunder', 0, dx, dy);
        this.schedule(0.13, () => sfx.heavySwing());
        this.schedule(mainImpact, () => {
          sfx.armorCrunch();
          this.landBlow(ev, state, { dx, dy, react: 'crush', mag: 1.35, hitstop: 0.085, shake: 5, shakeDur: 0.15, heavy: true });
          this.addFx(fxArmorChips(ev.x + 0.5, ev.y + 0.4, dx, 8));
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_quake') {
        const dx = Math.sign(ev.x - heroPos.x), dy = Math.sign(ev.y - heroPos.y), tiles = ev.areaTiles ?? [];
        this.beginSkill('quake', 0, dx, dy);
        this.schedule(0.16, () => sfx.heavySwing());
        this.schedule(mainImpact, () => {
          sfx.quakeSlam();
          for (const l of ['floor', 'top'] as const) this.addFx(fxQuake(heroPos.x + 0.5 + dx * 0.72, heroPos.y + 0.80 + dy * 0.60, tiles, l));
          for (const p of tiles) { this.addMark(state, p.x, p.y, 'crack', 1); this.bendGrassAround(state, p.x, p.y, 1); }
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
          this.triggerShake(dx, 1, 6.6, 0.24);
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_pin' || ev.type === 'weapon_volley') {
        const pin = ev.type === 'weapon_pin', dur = SKILL_TIMING[pin ? 'pin' : 'volley'].dur, loose = dur * BOW_RELEASE;
        const gear = this.getHeroVisualGear(state);
        this.heroSkill = null;
        this.heroBowTimer = this.heroBowDur = dur;
        sfx.bowDraw();
        this.schedule(loose, () => {
          if (pin) sfx.bowShoot(); else sfx.volleyLoose();
          for (const p of pin ? [ev] : ev.areaTiles ?? []) {
            const len = Math.hypot(p.x - heroPos.x, p.y - heroPos.y) || 1;
            this.projectiles.push({
              x1: heroPos.x + 0.5 + ((p.x - heroPos.x) / len) * 0.32, y1: heroPos.y + 0.48 + ((p.y - heroPos.y) / len) * 0.19,
              x2: p.x + 0.5, y2: p.y + (pin ? 0.80 : 0.5),
              color: '#9bf5ff', age: 0, duration: mainImpact - loose, kind: 'arrow', quality: gear.weaponQuality ?? -1, isBolt: gear.weapon === 'crossbow',
            });
          }
        });
        this.schedule(mainImpact, () => {
          if (pin) {
            const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y;
            this.landBlow(ev, state, { dx, dy, react: 'pierce', mag: 1, hitstop: 0.05, shake: 2.6 });
            sfx.spikeJab();
            this.addFx(fxDust(ev.x + 0.6, ev.y + 0.9, 0, 0, 5, 0.8));
          } else {
            for (const p of ev.areaTiles ?? []) {
              if (!state.enemies.some((en) => en.x === p.x && en.y === p.y)) this.addFx(fxDust(p.x + 0.5, p.y + 0.6, p.x - heroPos.x, p.y - heroPos.y, 4, 0.7));
            }
          }
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_throw') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y;
        this.thrownWeaponId = ev.droppedItemId ?? -1;
        this.beginSkill('throw', 0, dx, dy);
        if (ev.droppedItemId !== undefined) this.hiddenDrops.set(ev.droppedItemId, { delay: mainImpact + 0.05, fadeAge: 0 });
        this.schedule(THROW_RELEASE, () => {
          sfx.daggerFly();
          if (ev.itemVisual) this.thrownItems.push({
            x1: heroPos.x + 0.5 + Math.sign(dx) * 0.3, y1: heroPos.y + 0.42, x2: ev.x + 0.5, y2: ev.y + 0.45,
            visual: ev.itemVisual, quality: ev.itemQuality, age: 0, duration: mainImpact - THROW_RELEASE, flat: true,
          });
        });
        this.schedule(mainImpact, () => {
          this.landBlow(ev, state, { dx, dy, react: 'pierce', mag: 1.1, hitstop: 0.05, shake: 2.8 });
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_drain') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y, gain = ev.castTotal ?? 0;
        this.beginSkill('drain', 0, dx, dy);
        this.schedule(0.10, () => sfx.swordSwing());
        this.schedule(mainImpact, () => {
          this.landBlow(ev, state, { dx, dy, react: 'crush', mag: 1, hitstop: 0.045, shake: 2.6 });
          if (gain > 0) {
            sfx.manaPull();
            this.addFx(fxDrawIn(ev.x + 0.5, ev.y + 0.5, heroPos.x + 0.5 + Math.sign(dx) * 0.2, heroPos.y + 0.30, ['#b6efff', '#3f9be0']));
          }
          onBeatComplete?.();
        });
        if (gain > 0) this.schedule(mainImpact + 0.34, () => this.pushFloat({ x: heroPos.x + 0.5, y: heroPos.y, text: `+${gain}`, icon: 'mana', color: '#7cc4ff', age: 0, duration: 0.85 }));
      } else if (ev.type === 'weapon_overflow') {
        this.beginSkill('overflow', 0, state.hero.facing ?? 1, 0);
        this.schedule(mainImpact, () => {
          sfx.staffOverflow();
          this.addFx(fxOverflow(ev.x + 0.5, ev.y + 0.86));
          this.triggerShake(0, 1, 1.8, 0.10);
          onBeatComplete?.();
        });
      } else if (ev.type === 'weapon_axe_bleed') {
        const dx = ev.x - heroPos.x, dy = ev.y - heroPos.y;
        this.beginSkill('axe', 0, dx, dy);
        sfx.axeWind();
        this.schedule(mainImpact, () => {
          sfx.axeBite();
          this.landBlow(ev, state, { dx, dy, react: 'slash', mag: 1.3, hitstop: 0.09, shake: 5.4, shakeDur: 0.16, heavy: true });
          if (onBeatComplete) onBeatComplete();
        });
        this.schedule(AXE_PULL_AT, () => {
          if ((ev.value ?? 0) <= 0) return;
          sfx.axePull();
          const mat = this.getEnemyMaterial(ev.enemyKind, false);
          this.spawnMaterialBurst(ev.x + 0.5, ev.y + 0.42, mat, 12, undefined, -dx, -dy, 1.25);
          if (mat === 'blood') { this.addMark(state, ev.x, ev.y, 'blood', 1.3); this.addMark(state, ev.x - Math.sign(dx), ev.y - Math.sign(dy), 'blood', 0.7); }
          this.startReact(ev.actorId, 'pierce', -dx || -1, 0.8);
        });
      } else if (ev.type === 'weapon_dagger_leap') {
        const tx = ev.targetX ?? state.hero.x, ty = ev.targetY ?? state.hero.y;
        const len = Math.hypot(tx - heroPos.x, ty - heroPos.y) || 1;
        // Düşmanın yanından geçen yol: hedefin dik yönünde açılır
        const nx = -(ty - heroPos.y) / len, ny = (tx - heroPos.x) / len;
        const side = ny * 0.62 >= 0 ? 1 : -1;
        const bx = ev.x + nx * 0.70 * side, by = ev.y + ny * 0.70 * side;
        this.beginSkill('dagger', 0, ev.x - tx, ev.y - ty);
        this.heroPath = {
          delay: 0.07, age: 0, dur: 0.13, x0: heroPos.x, y0: heroPos.y,
          mx: 2 * bx - (heroPos.x + tx) / 2, my: 2 * by - (heroPos.y + ty) / 2, x1: tx, y1: ty,
          facing: tx >= heroPos.x ? 1 : -1, ghosts: true,
        };
        this.schedule(0.05, () => { sfx.cloakRush(); this.addFx(fxDust(heroPos.x + 0.5, heroPos.y + 0.9, heroPos.x - tx, heroPos.y - ty, 5)); });
        this.schedule(0.20, () => { sfx.skid(); this.addFx(fxDust(tx + 0.5, ty + 0.9, tx - heroPos.x, ty - heroPos.y, 4, 0.8)); });
        this.schedule(mainImpact, () => {
          sfx.backStab();
          this.landBlow(ev, state, { dx: ev.x - tx, dy: ev.y - ty, react: 'pierce', mag: ev.crit ? 1.4 : 1.1, hitstop: ev.crit ? 0.075 : 0.05, shake: ev.crit ? 4.4 : 2.8, heavy: !!ev.crit });
          if (this.getEnemyMaterial(ev.enemyKind, false) === 'blood') this.addMark(state, ev.x, ev.y, 'blood', 0.7);
          if (onBeatComplete) onBeatComplete();
        });
      } else if (ev.type === 'enemy_death' && ev.enemyKind) {
        // Unified Death Handler (2.2 + 2.3): every kill regardless of source plays bespoke monster death & delays loot!
        const impactTime = heroHitAt(ev);
        const countered = counterEvs.get(ev.actorId ?? -1);
        // Sarsıcı Darbe öldürürse gövde geriye uçar; ötekilerde küçük savrulma
        const behind = state.floor.tiles[(ev.y + Math.sign(ev.y - state.hero.y)) * state.floor.width + ev.x + Math.sign(ev.x - state.hero.x)] as Tile;
        const fling = mainSkill === 'fist' && ev.stage === undefined && isWalkableTile(behind) ? 3.8 : mainSkill === 'axe' || mainSkill === 'fist' || mainSkill === 'split' || mainSkill === 'sunder' || mainSkill === 'flurry' ? 1.6 : 1;
        const pitEv = events.find((q) => q.type === 'chasm_fall' && q.actorId === ev.actorId);
        const animDur = pitEv ? 0.75 : this.getDeathDuration(ev.enemyKind);
        const prevVis = ev.actorId !== undefined ? this.enemyVis.get(ev.actorId) : undefined;
        const gx = prevVis ? prevVis.x : ev.x;
        const gy = prevVis ? prevVis.y : ev.y;
        const fx = ev.fromX ?? state.hero.x;
        const fy = ev.fromY ?? state.hero.y;
        const burned = ev.deathCause === 'fire';
        if (prevVis?.skull) this.addFx(fxBones(gx, gy, false), impactTime);
        const wasCalm = !prevVis && events.some((q) => q.type === 'npc_mad' && q.actorId === ev.actorId);
        this.dyingGhosts.push({
          id: ev.actorId ?? -1,
          kind: ev.enemyKind,
          x: gx,
          y: gy,
          facing: ev.facing ?? (fx > gx ? 1 : -1),
          age: 0,
          impactTime,
          duration: impactTime + animDur,
          recoilX: Math.sign(gx - fx) * 0.22 * fling,
          recoilY: Math.sign(gy - fy) * 0.18 * fling,
          burned,
          remembered: prevVis?.remembered,
          rare: prevVis?.rare,
          lead: prevVis?.lead ?? wasCalm,
          folk: prevVis && isFolkKind(ev.enemyKind) ? { charge: prevVis.late.charge, el: prevVis.late.el, guard: prevVis.late.guard } : undefined,
          calm: wasCalm ? { turn: this.folkView.get(`${ev.x},${ev.y}`)?.turn ?? 1 } : undefined,
          skull: prevVis?.skull,
          roll: prevVis?.roll,
          pit: pitEv ? { x: pitEv.x, y: pitEv.y } : undefined,
          deathBurstPlayed: false,
          lunge: countered ? { at: enemyAt(countered), dx: Math.sign(state.hero.x - gx) * 0.42, dy: Math.sign(state.hero.y - gy) * 0.42 } : undefined,
        });
        if (ev.droppedItemId !== undefined) {
          this.hiddenDrops.set(ev.droppedItemId, {
            delay: impactTime + animDur * 0.78,
            fadeAge: 0,
          });
        }
      } else if (ev.type === 'poison_burst') {
        const delay = ev.phase === 'enemy' ? enemyPhaseDelay : ev.stage === 'world' ? worldAt : Math.max(0.08, maxHeroImpactDelay);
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
        this.schedule(enemyAt(ev), () => {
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
            this.spawnMaterialBurst(tx + 0.5, ty + 0.5, this.heroFlesh(state), 8, undefined, tx - fx, ty - fy);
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
      } else if (ev.type === 'enemy_mood') {
        // Arkadaşının düştüğünü görünce: önce o düşer, sonra bu irkilir ya da böğürür
        const dead = ev.targetX !== undefined ? events.find((q) => q.type === 'enemy_death' && q.x === ev.targetX && q.y === ev.targetY) : undefined;
        const at = dead ? heroHitAt(dead) + 0.16 : enemyPhaseDelay, v = this.enemyVis.get(ev.actorId ?? -1), dir = (ev.targetX ?? state.hero.x) >= ev.x ? 1 : -1;
        if (v) v.mood.wait = Math.max(v.mood.wait, at);
        this.schedule(at, () => {
          const rage = ev.mood === 'rage';
          sfx.monsterMood(ev.enemyKind ?? 'rat', rage);
          if (v) startBeat(v.mood, rage ? 'roar' : 'flinch', dir);
          if (rage) { this.addFx(fxStomp(ev.x, ev.y), ROAR_STOMP); this.schedule(ROAR_STOMP, () => this.triggerShake(0, 1, 1.6, 0.12)); }
        });
      } else if (ev.type === 'rare_seen' && ev.rare) {
        this.schedule(mainImpact + 0.1, () => sfx.rareMotif(ev.rare!));
      } else if (ev.type === 'harun_skull') {
        const at = heroHitAt(ev), v = this.enemyVis.get(ev.actorId ?? -1);
        this.addFx(fxBones(ev.x, ev.y, false), at);
        this.dyingGhosts.push({ id: ev.actorId ?? -1, kind: 'skeleton', rare: 'harun', x: ev.x, y: ev.y, facing: ev.facing ?? 1, age: 0, impactTime: at, duration: at + 0.62, recoilX: 0, recoilY: 0, burned: false, deathBurstPlayed: true });
        if (v) { v.x = ev.x; v.y = ev.y; v.roll = 0; v.skullWait = at + 0.10; v.holdPosTimer = Math.max(v.holdPosTimer, at + 0.12); }
        this.schedule(at, () => sfx.skullRoll());
      } else if (ev.type === 'harun_rise') {
        const v = this.enemyVis.get(ev.actorId ?? -1);
        this.addFx(fxBones(ev.x, ev.y, true), enemyPhaseDelay);
        if (v) v.rise = -enemyPhaseDelay - 0.2;
        this.schedule(enemyPhaseDelay, () => sfx.harunRise());
      } else if (ev.type === 'dipsiz_gulp' && ev.itemVisual) {
        const v = this.enemyVis.get(ev.actorId ?? -1);
        this.addFx(fxGulp(ev.x, ev.y, ev.itemVisual, ev.itemQuality, (c, vis, s, q) => drawItemIcon(c, vis, s, q)), enemyPhaseDelay + 0.1);
        this.schedule(enemyPhaseDelay + 0.32, () => { sfx.gulp(); if (v) { v.squashX = 1.28; v.squashY = 0.76; } });
      } else if (ev.type === 'trait_gain' && ev.trait) {
        this.addFx(fxTraitGain(ev.x, ev.y, ev.trait), 0.12);
        this.schedule(0.12, () => sfx.traitGain());
      } else if (ev.type === 'trait_hear') {
        const at = enemyPhaseDelay + 0.05;
        this.addFx(fxHear(ev.x, ev.y, state.hero.x, state.hero.y), at);
        if (events.find((q) => q.type === 'trait_hear') === ev) this.schedule(at, () => sfx.farSteps());
      } else if (ev.type === 'trial_solved' || ev.type === 'slip_past') {
        const slip = ev.type === 'slip_past', at = slip ? 0.9 : 0.35;
        this.schedule(at, () => {
          if (slip) sfx.slipPast(); else sfx.trialSolved();
          this.pushFloat({ x: state.hero.x + 0.5, y: state.hero.y - 0.1, text: `+${ev.value} TP`, color: slip ? '#c3d2f6' : '#ffe588', age: 0, duration: 1.35 });
        });
      } else if (ev.type === 'trait_fire' && ev.trait) {
        this.playTrait(ev, state, ev.phase === 'enemy' ? enemyAt(ev) : heroHitAt(ev));
      } else if (ev.type === 'hush_cast') {
        this.addFx(fxHushed(ev.x, ev.y));
        sfx.hushedWord();
      } else if (ev.type === 'dun_rewind' && ev.areaTiles) {
        const at = enemyPhaseDelay + lastSlot, v = this.enemyVis.get(ev.actorId ?? -1), [a, b] = ev.areaTiles;
        if (v) v.holdPosTimer = Math.max(v.holdPosTimer, at + 0.2);
        this.addFx(fxRewind([[ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.x, ev.y], [a.x, a.y, b.x, b.y]]), at);
        if (a.x !== b.x || a.y !== b.y) this.heroPath = { delay: at + 0.2, age: 0, dur: 0.42, x0: a.x, y0: a.y, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, x1: b.x, y1: b.y, facing: state.hero.facing ?? 1, ghosts: true };
        this.schedule(at, () => sfx.rewind());
      } else if (ev.type === 'bellows_gust') {
        const at = enemyAt(ev), fx = ev.fromX ?? ev.x, fy = ev.fromY ?? ev.y, end = ev.areaTiles?.[ev.areaTiles.length - 1] ?? { x: ev.x, y: ev.y }, v = this.enemyVis.get(ev.actorId ?? -1), n = Math.max(Math.abs(end.x - fx), Math.abs(end.y - fy));
        if (v) { v.late.wait = at; this.schedule(at, () => { v.late.act = 1; }); }
        this.addFx(fxGust(fx, fy, Math.sign(end.x - fx), Math.sign(end.y - fy), n), at + 0.04);
        this.schedule(at, () => { sfx.bellowsGust(); this.triggerShake(end.x - fx, end.y - fy, 1.6, 0.2); });
        this.holdHazards(state, (ev.areaTiles ?? []).slice(0, 2), at + 0.14);
      } else if (ev.type === 'bellows_burst') {
        const at = heroHitAt(ev), v = this.enemyVis.get(ev.actorId ?? -1);
        if (v) v.late.wait = at;
        this.addFx(fxBellowsBurst(ev.x, ev.y), at);
        this.schedule(at, () => { sfx.bellowsBurst(); this.triggerShake(0, 1, 2.2, 0.16); });
        this.holdHazards(state, [{ x: ev.x, y: ev.y }], at + 0.06);
      } else if (ev.type === 'magnet_pull') {
        const at = enemyAt(ev), v = this.enemyVis.get(ev.actorId ?? -1);
        if (v) { v.late.wait = at; this.schedule(at, () => { v.late.act = 1; }); }
        this.addFx(fxMagnetPull(ev.x, ev.y, ev.fromX ?? ev.x, ev.fromY ?? ev.y), at);
        this.schedule(at, () => sfx.magnetPull(ev.value ?? 1));
      } else if (ev.type === 'magnet_dead') {
        const at = ev.actorId !== undefined && impactDelayByActor.has(ev.actorId) ? heroHitAt(ev) : enemyAt(ev), v = this.enemyVis.get(ev.actorId ?? -1);
        if (v) v.late.wait = at;
        this.addFx(fxMagnetDead(ev.x, ev.y), at + 0.1);
        this.schedule(at + 0.05, () => sfx.magnetDead());
      } else if (ev.type === 'magnet_catch') {
        const at = heroHitAt(ev);
        this.addFx(fxMagnetCatch(ev.fromX ?? ev.x, ev.fromY ?? ev.y, ev.targetX ?? ev.x, ev.targetY ?? ev.y, ev.x, ev.y), Math.max(0, at - 0.2));
        this.schedule(at, () => sfx.magnetCatch());
      } else if (ev.type === 'maiden_freeze') {
        const at = enemyPhaseDelay;
        this.addFx(fxMarbleDust(ev.x, ev.y), at + 0.12);
        this.schedule(at, () => sfx.marbleFreeze());
      } else if (ev.type === 'web_shot') {
        const at = enemyAt(ev), fx = ev.fromX ?? ev.x, fy = ev.fromY ?? ev.y, fly = 0.12 + 0.03 * Math.hypot(ev.x - fx, ev.y - fy), v = this.enemyVis.get(ev.actorId ?? -1);
        if (v) { v.late.wait = at; this.schedule(at, () => { v.late.act = 1; }); }
        this.addFx(fxWebShot(fx, fy, ev.x, ev.y, fly), at + 0.1);
        this.webs.hold(ev.areaTiles ?? [{ x: ev.x, y: ev.y }], at + 0.1 + fly);
        this.schedule(at + 0.08, () => sfx.silkShot());
      } else if (ev.type === 'web_catch') {
        const shot = events.find((q) => q.type === 'web_shot' && q.x === ev.x && q.y === ev.y), shove = events.find((q) => q.type === 'hero_shoved');
        const at = shot ? enemyAt(shot) + 0.1 + 0.12 + 0.03 * Math.hypot(ev.x - (shot.fromX ?? ev.x), ev.y - (shot.fromY ?? ev.y)) : ev.phase === 'hero' ? 0.12 : ev.target === 'hero' && shove ? enemyAt(shove) + 0.42 : enemyPhaseDelay + 0.14;
        this.webs.linger([{ x: ev.x, y: ev.y }], at);
        if (ev.target === 'hero') this.heroWeb.wait = at;
        else { const v = this.enemyVis.get(ev.actorId ?? -1); if (v) v.late.wait = Math.max(v.late.wait, at); }
        this.schedule(at, () => sfx.webCatch());
      } else if (ev.type === 'web_cut') {
        this.heroInteractTimer = 0.24;
        this.webs.linger([{ x: ev.x, y: ev.y }], 0.1, true);
        this.addFx(fxWebCut(ev.x, ev.y), 0.1);
        this.schedule(0.08, () => sfx.webCut());
      } else if (ev.type === 'web_burn' && ev.areaTiles?.length) {
        this.webs.linger(ev.areaTiles, worldAt, true);
        this.addFx(fxWebBurn(ev.areaTiles), worldAt);
        this.holdHazards(state, ev.areaTiles, worldAt + 0.1);
        this.schedule(worldAt, () => sfx.webBurn());
      } else if (ev.type === 'limp_hitch') {
        this.schedule(enemyPhaseDelay + 0.02, () => {
          const v = this.enemyVis.get(ev.actorId ?? -1);
          if (!v) return;
          sfx.limpDrag();
          startBeat(v.mood, 'hitch', (ev.targetX ?? ev.x) - ev.x || (state.enemies.find((q) => q.id === ev.actorId)?.facing ?? 1));
          this.addFx(fxDust(ev.x + 0.5, ev.y + 0.9, ev.x - (ev.targetX ?? ev.x), 0, 3, 0.7), 0.1);
          if (this.getEnemyMaterial(ev.enemyKind, false) === 'blood') this.addMark(state, ev.x, ev.y, 'blood', 0.45);
        });
      } else if (ev.type === 'pack_stalk') {
        this.schedule(enemyPhaseDelay + 0.05, () => sfx.packGrowl(ev.enemyKind ?? 'rat'));
      } else if (ev.type === 'fire_dread') {
        this.schedule(enemyPhaseDelay + 0.05, () => {
          sfx.monsterMood(ev.enemyKind ?? 'rat', false);
          const v = this.enemyVis.get(ev.actorId ?? -1);
          if (v) startBeat(v.mood, 'flinch', state.hero.x - ev.x);
        });
      } else if (ev.type === 'enemy_hurt') {
        const hurtDelay = heroHitAt(ev);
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
        const startDelay = Math.max(events.some((q) => q.type === 'trial_rune') ? RUNE_SHOCK_AT + 0.14 : 0.08, enemyPhaseDelay + lastSlot + 0.20);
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

  /** Darbe ya da rüzgâr çevredeki otları dışa yatırır */
  private bendGrassAround(state: GameState, x: number, y: number, r: number): void {
    const f = state.floor;
    for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) {
      const gx = x + ox, gy = y + oy;
      if (gx < 0 || gy < 0 || gx >= f.width || gy >= f.height) continue;
      const tl = f.tiles[gy * f.width + gx] as Tile;
      if (tl === Tile.Grass || tl === Tile.GrassTrampled) this.grassBends.set(`${gx},${gy}`, { dir: ox >= 0 ? 1 : -1, age: 0, duration: 0.7 });
    }
  }

  /** Karo değişmeden önceki zemini saklar; örtü efekt vardığında çekilir. */
  /** Yeni alev, onu getiren hareket varınca belirir. */
  private holdHazards(state: GameState, tiles: Array<{ x: number; y: number }>, delay: number): void {
    for (const q of tiles) {
      const key = `${q.x},${q.y},fire`;
      if (this.prevHazardMap.has(key) || !state.floor.hazards.some((z) => z.kind === 'fire' && z.x === q.x && z.y === q.y)) continue;
      this.prevHazardMap.set(key, { x: q.x, y: q.y, kind: 'fire' });
      this.hazardFadeIn.set(key, -delay / 0.22);
    }
  }

  /** Yarık, balta değince açılır. n 0: son vuruş, kapı o ana dek yarıklarıyla durur */
  private chopSeen(key: string, n: number, at: number): void {
    const c = this.doorChops.get(key) ?? { n: n ? n - 1 : 0, age: 9 };
    this.doorChops.set(key, c);
    if (!n) c.hold = at;
    else this.schedule(at, () => this.doorChops.set(key, { n, age: 0 }));
  }

  private coverTiles(kind: 'lava' | 'water' | 'door' | 'burnt', state: GameState, all: Array<{ x: number; y: number }>, cx: number, cy: number, delay: number, span = 0): void {
    const f = state.floor, shown = this.shownTiles;
    if (!shown || shown.length !== f.tiles.length) return;
    const tiles = all.filter((p) => shown[p.y * f.width + p.x] !== f.tiles[p.y * f.width + p.x] && (kind === 'door' || kind === 'burnt' || shown[p.y * f.width + p.x] === Tile.DeepWater || isWalkableTile(shown[p.y * f.width + p.x] as Tile)));
    if (tiles.length === 0) return;
    const img = document.createElement('canvas');
    img.width = tiles.length * PIX_TILE; img.height = PIX_TILE;
    const g = img.getContext('2d');
    if (!g) return;
    const map = new Map<string, { i: number; d: number }>();
    tiles.forEach((p, i) => {
      g.drawImage(this.floorCacheCanvas, p.x * PIX_TILE, p.y * PIX_TILE, PIX_TILE, PIX_TILE, i * PIX_TILE, 0, PIX_TILE, PIX_TILE);
      map.set(`${p.x},${p.y}`, { i, d: Math.hypot(p.x - cx, p.y - cy) });
    });
    const side = kind === 'burnt' && !(f.tiles[cy * f.width + cx - 1] === Tile.Wall && f.tiles[cy * f.width + cx + 1] === Tile.Wall);
    this.tileCovers.push({ kind, delay, age: 0, cx, cy, span, side, img, tiles: map });
  }

  /** Taşın at'inci kareye varana dek döndüğü yönler */
  private wellRolls(f: GameState['floor'], at: number): Array<[number, number, number]> {
    const p = f.well?.path ?? [];
    return p.slice(0, at).map((a, i): [number, number, number] => [p[i + 1].x - a.x, p[i + 1].y - a.y, 1]);
  }

  /** Karanlık kat: bütün sahnenin üstüne inen perde, ışıkların çevresinde yumuşakça açılır. */
  private drawDarkness(ctx: CanvasRenderingContext2D, state: GameState, css: (x: number, y: number) => [number, number], t: number, dt: number): void {
    const f = state.floor, goal = f.rule === 'dark' && !f.ruleDone ? 1 : 0;
    this.darkEase = goal ? Math.min(1, this.darkEase + dt / 1.1) : Math.max(0, this.darkEase - dt / 1.5);
    if (this.darkEase <= 0.01) return;
    const k = this.darkEase * this.darkEase * (3 - 2 * this.darkEase), q = 5, ts = this.tileCssPx;
    const c = (this.darkCanvas ??= document.createElement('canvas')), w = Math.ceil(this.cssW / q) + 1, h = Math.ceil(this.cssH / q) + 1;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const g = c.getContext('2d');
    if (!g) return;
    g.globalCompositeOperation = 'source-over';
    g.clearRect(0, 0, w, h);
    g.fillStyle = `rgba(3, 4, 11, ${(0.74 * k).toFixed(3)})`;
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    const open = (x: number, y: number, r: number, a: number) => {
      const [px, py] = css(x, y), rr = (r * ts) / q, cx = px / q, cy = py / q;
      if (a <= 0 || rr < 1 || cx + rr < 0 || cy + rr < 0 || cx - rr > w || cy - rr > h) return;
      const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
      grad.addColorStop(0, `rgba(0, 0, 0, ${a.toFixed(3)})`); grad.addColorStop(0.55, `rgba(0, 0, 0, ${(a * 0.86).toFixed(3)})`); grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad; g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
    };
    const seen = (x: number, y: number) => f.visible[y * f.width + x] === 1, near = state.hero.lanternBoostTurns > 0 ? DARK_SIGHT + 3 : DARK_SIGHT;
    open(this.heroVisX + 0.5, this.heroVisY + 0.5, near + 1.5 + 0.08 * Math.sin(t * 6.3) + 0.05 * Math.sin(t * 9.7), 1);
    for (const tr of f.torches) if (seen(tr.x, tr.y)) open(tr.x + 0.5, tr.y + 1.2, TORCH_REACH + 1 + 0.12 * Math.sin(t * 7 + tr.x), Math.max(0, Math.min(1, this.torchEase.get(tr.y * f.width + tr.x) ?? (tr.out ? 0 : 1))));
    for (const p of f.roomProps ?? []) {
      if (!seen(p.x, p.y)) continue;
      if (p.kind === 'campfire') open(p.x + 0.5, p.y + 0.5, 3.4, this.trialEase.get(p.id) ?? (p.used ? 0 : 1));
      else if (p.kind === 'smelter' || p.kind === 'memory_altar') open(p.x + 0.5, p.y + 0.5, 3.4, 0.9);
      // Sönük ocağın közü uzaktan seçilir: katta aranacak yeri belli eder
      else if (p.kind === 'great_brazier') open(p.x + 0.5, p.y + 0.4, 1.3 + 9 * (this.trialEase.get(p.id) ?? 0), 0.7);
    }
    for (const z of f.hazards ?? []) if (z.kind === 'fire' && seen(z.x, z.y)) open(z.x + 0.5, z.y + 0.5, 3, 0.95);
    for (const s of f.moonShafts) if (seen(s.x, s.y)) open(s.x + 0.5, s.y + 0.5, 2.6, 0.9);
    for (const z of f.lightZones ?? []) open(z.cx + 0.5, z.cy + 0.5, 4, 1);
    for (const tr of f.trials ?? []) if (f.tiles[tr.y * f.width + tr.x] === Tile.FlameGate && seen(tr.x, tr.y)) open(tr.x + 0.5, tr.y + 0.5, 3, 0.95);
    if (f.merchant && seen(f.merchant.x, f.merchant.y)) open(f.merchant.x + 0.5, f.merchant.y + 0.5, 3.6, 0.95);
    for (const e of state.enemies) if (e.hp > 0 && (e.burnTurns ?? 0) > 0 && seen(e.x, e.y)) open(e.x + 0.5, e.y + 0.5, 2.8, 0.9);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(c, 0, 0, w * q, h * q);
    ctx.restore();
  }

  private inGrove(f: GameState['floor'], gx: number, gy: number): boolean {
    return f.rooms.some((r) => r.roomType === 'feast_grove' && gx >= r.x && gx < r.x + r.w && gy >= r.y && gy < r.y + r.h);
  }

  private paintMeadow(ctx: CanvasRenderingContext2D, x: number, y: number, ts: number, gx: number, gy: number): void {
    // Flat lush green meadow ground tile (Av Odası / Geyik Odası zemin çimeni — distinct from tall Tile.Grass!)
    const h2 = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;
    ctx.fillStyle = '#255232';
    ctx.fillRect(x, y, ts, ts);
    ctx.fillStyle = '#2f693e';
    ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
    // Soft dappled grass blade speckles (flat, never blocks vision!)
    ctx.fillStyle = '#3d854f';
    ctx.fillRect(x + 2 + (h2 % 6), y + 3 + ((h2 >> 3) % 5), 5, 2);
    ctx.fillRect(x + 12 + ((h2 >> 6) % 5), y + 13 + ((h2 >> 9) % 5), 6, 2);
    ctx.fillStyle = '#1e4229';
    ctx.fillRect(x + 4 + ((h2 >> 12) % 8), y + 17 + ((h2 >> 15) % 4), 4, 1);
    if ((h2 % 7) === 0) {
      // Tiny meadow wildflower / bright clover fleck
      ctx.fillStyle = (h2 % 14) === 0 ? '#e8f59d' : '#6cc975';
      ctx.fillRect(x + 8 + ((h2 >> 4) % 8), y + 7 + ((h2 >> 8) % 8), 2, 2);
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

  getHeroVisualGear(state: GameState): HeroVisualGear {
    const eq = state.hero.equipment;
    const findItem = (id: number | null) => state.hero.inventory.find((i) => i.id === id);
    const hd = findItem(eq.head);
    const bd = findItem(eq.body);
    const bt = findItem(eq.boots);
    const thr = this.heroSkill?.id === 'throw' && this.heroSkill.age < THROW_RELEASE ? state.groundItems.find((i) => i.id === this.thrownWeaponId) : undefined;
    const wp = thr ?? findItem(eq.weapon);
    const on = this.gearHold, hatOn = on?.slot === 'head' ? on : hd, bodyOn = on?.slot === 'body' ? on : bd;
    return {
      head: hatOn?.visual ?? null,
      body: bodyOn?.visual ?? null,
      boots: bt?.visual ?? null,
      weapon: wp?.visual ?? null,
      weaponGrip: wp ? computeWeaponGrip(wp.visual, wp.weight ?? 6, wp.ranged) : undefined,
      weaponWeight: wp?.weight,
      headQuality: hatOn?.quality,
      headElement: hd?.bonusElement,
      bodyQuality: bodyOn?.quality,
      bodyElement: bd?.bonusElement,
      bootsQuality: bt?.quality,
      bootsElement: bt?.bonusElement,
      weaponQuality: wp?.quality,
      overflow: (state.hero.freeSpellTurns ?? 0) > 0 && !(this.heroSkill?.id === 'overflow' && this.heroSkill.age < SKILL_TIMING.overflow.hit),
      ...this.shownCoat(state, wp),
    };
  }

  private basinState(id: number, used: boolean): { level: number; stir: number } {
    const age = this.basinDrain.get(id);
    if (age === undefined) return { level: used ? 0 : 1, stir: -1 };
    const u = Math.max(0, Math.min(1, (age - 0.12) / 0.6));
    return { level: 1 - u * u * (3 - 2 * u), stir: age >= 0 && age < 0.45 ? age / 0.45 : -1 };
  }

  /** Silah nesneden çıkana kadar eski kaplamasıyla görünür. */
  private shownCoat(state: GameState, wp?: Item): Pick<HeroVisualGear, 'weaponCoat' | 'weaponOil' | 'oilOut'> {
    const dip = this.heroSkill?.id === 'dip' ? this.heroSkill : null;
    if (dip && this.dipBefore && (dip.delay > 0 || dip.age < DIP_OUT_AT)) return this.dipBefore;
    const out = wp?.coatOil === 'ember' && isWaterMaterial(state.floor.tiles[state.hero.y * state.floor.width + state.hero.x] as Tile);
    return { weaponCoat: this.bladeShown ?? wp?.coatElement, weaponOil: wp?.coatOil, oilOut: out };
  }

  private advanceTraits(state: GameState, dt: number): void {
    const h = state.hero;
    if (this.bladeWait > 0) this.bladeWait -= dt;
    else this.bladeShown = h.bladeCharge?.element;
    if (this.bladeShown) this.bladeCue.el = this.bladeShown;
    this.bladeCue.k = Math.max(0, Math.min(1, this.bladeCue.k + (this.bladeShown ? dt / 0.3 : -dt / 0.18)));
    const r = h.run, ready = !!r && r.n >= 2 && state.turn - r.turn <= 1 && !!h.traits?.includes('ram');
    if (ready) { this.ramCue.dx = r.dx; this.ramCue.dy = r.dy; }
    this.ramCue.k = Math.max(0, Math.min(1, this.ramCue.k + (ready ? dt / 0.16 : -dt / 0.22)));
    for (const b of state.floor.breaths ?? []) {
      const key = `${b.x},${b.y}`, v = this.breaths.get(key), left = Math.min(1, b.turns / 3);
      // Yeni soluk, gövde yere serildikten sonra yükselir
      if (!v || v.gone) this.breaths.set(key, { x: b.x, y: b.y, age: -0.95, k: 0, left, gone: false });
      else v.left += (left - v.left) * Math.min(1, dt * 6);
    }
    for (const [key, v] of this.breaths) {
      const on = !v.gone && (state.floor.breaths ?? []).some((b) => b.x === v.x && b.y === v.y);
      if (!on) v.gone = true;
      v.age += dt;
      v.k = Math.max(0, Math.min(1, v.k + (on ? (v.age > 0 ? dt / 0.4 : 0) : -dt / 0.4)));
      if (v.gone && v.k <= 0) this.breaths.delete(key);
    }
  }

  /** Beceri, kılıf, yoğunlaşma ve Kasırga saatleri */
  private advanceHeroSkills(state: GameState, dt: number): void {
    this.advanceTraits(state, dt);
    const s = this.heroSkill;
    if (this.guardHold > 0) this.guardHold -= dt;
    const otherMove = this.heroAttackAnim !== null || this.heroBowTimer > 0 || this.whirlOn || this.heroCastAnim !== null || this.castView !== null || !!state.hero.golemForm;
    if (s && isStance(s.id)) {
      // Duruş beklerken sürer, bitince geldiği yoldan iner
      const keep = this.guardHold > 0 || !!state.hero.guard;
      s.age = Math.min(SKILL_TIMING[s.id].dur, s.age + (keep ? dt : -dt * 1.2));
      if (otherMove || s.age <= 0) this.heroSkill = null;
    } else if (s) {
      if (s.delay > 0) s.delay -= dt; else s.age += dt;
      if (s.age >= SKILL_TIMING[s.id].dur) this.heroSkill = null;
    } else if (state.hero.guard && !otherMove) {
      this.beginSkill(state.hero.guard.skillId === 'spear_brace' ? 'brace' : 'parry', 0, state.hero.facing ?? 1, 0);
    }

    // Kasırga: vuruşta bir tam tur, aralarda ağır ağır dönmeyi sürdürür
    if (this.whirlOn) {
      this.whirlAge += dt;
      const sp = this.whirlSpin;
      if (sp) {
        if (sp.delay > 0) {
          sp.delay -= dt;
          this.whirlPhi = sp.from;
        } else {
          sp.age += dt;
          const u = Math.min(1, sp.age / WHIRL_SPIN);
          this.whirlPhi = sp.from + u * Math.PI * 2;
          if (u >= 1) this.whirlSpin = null;
        }
      } else if (state.hero.weaponChannel) {
        this.whirlPhi += dt * 4.4;
      } else {
        // Kanal bitti (ya da bozuldu): uç yere sürter, kahraman toparlanır
        this.whirlOn = false;
        this.beginSkill('whirl_end', 0, state.hero.facing ?? 1, 0);
        sfx.swordDrag();
        this.addFx(fxDust(state.hero.x + 0.5 + (state.hero.facing ?? 1) * 0.42, state.hero.y + 0.92, state.hero.facing ?? 1, 0, 4, 0.8), 0.04);
      }
    }

    // Yoğunlaşma görüntüsü
    if (state.hero.casting) {
      if (!this.castView || this.castView.cast.learnedId !== state.hero.casting.learnedId) {
        this.castView = { cast: state.hero.casting, hx: state.hero.x, hy: state.hero.y, age: 0, prog: 0, release: null };
      }
      this.castView.cast = state.hero.casting;
      this.castView.release = null;
    }
    const cv = this.castView;
    if (cv) {
      cv.age += dt;
      const c = cv.cast;
      const want = Math.min(1, (c.totalTurns - c.turnsRemaining + 0.35) / Math.max(1, c.totalTurns));
      cv.prog += (want - cv.prog) * Math.min(1, dt * 5);
      if (cv.release !== null) {
        cv.release -= dt;
        if (cv.release <= 0) this.castView = null;
      } else if (!state.hero.casting) this.castView = null;
    }

    // Kılıf: büyü boyunca silah belde ya da sırtta, bitince geri çekilir
    const w = this.getHeroVisualGear(state).weapon;
    const canSheathe = w !== null && !w.startsWith('fist_') && !state.hero.golemForm;
    const casting = this.castView !== null
      || (this.heroCastAnim !== null && this.heroCastAnim.spellId !== 'shock_imbue')
      || (this.heroSkill !== null && (this.heroSkill.id === 'kick' || this.heroSkill.id === 'dash'));
    const fighting = this.heroAttackAnim !== null || this.heroBowTimer > 0 || this.whirlOn || (this.heroSkill !== null && !casting);
    if (casting) this.sheathLinger = 0.30;
    else if (fighting) this.sheathLinger = 0;
    else this.sheathLinger = Math.max(0, this.sheathLinger - dt);
    const wantSheath = canSheathe && (casting || this.sheathLinger > 0) ? 1 : 0;
    const before = this.heroSheath;
    if (this.heroSheath < wantSheath) this.heroSheath = Math.min(1, this.heroSheath + dt / 0.08);
    else if (this.heroSheath > wantSheath) this.heroSheath = Math.max(0, this.heroSheath - dt / (fighting ? 0.04 : 0.11));
    if (before === 0 && this.heroSheath > 0) sfx.sheathe();
    else if (before === 1 && this.heroSheath < 1 && !fighting) sfx.sheathe(true);

    if (this.golemAnim) {
      if (this.golemAnim.delay > 0) this.golemAnim.delay -= dt; else this.golemAnim.age += dt;
      if (this.golemAnim.age >= GOLEM_ASSEMBLE) this.golemAnim = null;
    }
    if (this.golemLinger > 0) this.golemLinger = Math.max(0, this.golemLinger - dt);
    for (const lv of this.tileCovers) if (lv.delay > 0) lv.delay -= dt; else lv.age += dt;
    this.tileCovers = this.tileCovers.filter((lv) => lv.age < 0.56 + lv.span);
    if (!this.shownTiles || this.shownTiles.length !== state.floor.tiles.length) this.shownTiles = new Uint8Array(state.floor.tiles.length);
    this.shownTiles.set(state.floor.tiles as ArrayLike<number>);
  }

  /** Eski zemin: lavda ortadan kenara yarılarak, suda dalga geçtikçe solarak çekilir. */
  private drawTileCover(ctx: CanvasRenderingContext2D, lv: HybridDungeonRenderer['tileCovers'][number], gx: number, gy: number, px: number, py: number): void {
    const e = lv.tiles.get(`${gx},${gy}`);
    if (!e) return;
    if (lv.kind === 'door') {
      // Yarıldığı an yerini uçan parçalara bırakır
      if (lv.delay > 0) ctx.drawImage(lv.img, e.i * PIX_TILE, 0, PIX_TILE, PIX_TILE, px, py, PIX_TILE, PIX_TILE);
      return;
    }
    if (lv.kind === 'burnt') {
      // Taş çerçeve solar; kanat önce kararır, sonra dört dilimi sırayla olduğu yere yığılır
      const u = lv.delay > 0 ? 0 : lv.age / 1.02, T = PIX_TILE, L = doorLeaf(!!lv.side), sm = (k: number) => { const q = Math.max(0, Math.min(1, k)); return q * q * (3 - 2 * q); };
      const part = (x: number, y: number, w: number, h: number, dy = 0, dh = h) => { if (w > 0 && h > 0) ctx.drawImage(lv.img, e.i * T + x, y, w, h, px + x, py + y + dy, w, dh); };
      ctx.save();
      ctx.globalAlpha = 1 - sm((u - 0.3) / 0.5);
      part(0, 0, T, L.y); part(0, L.y + L.h, T, T - L.y - L.h); part(0, L.y, L.x, L.h); part(L.x + L.w, L.y, T - L.x - L.w, L.h);
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const w = L.w / 4, k = Math.max(0, Math.min(1, (u - 0.22 - ((i * 3) % 4) * 0.075) / 0.42)), hh = L.h * (1 - 0.84 * k * k), x = L.x + i * w;
        ctx.save();
        ctx.globalAlpha = 1 - sm((k - 0.72) / 0.28);
        part(x, L.y, w, L.h, L.h - hh, hh);
        ctx.globalAlpha *= 0.82 * sm(u / 0.24);
        ctx.fillStyle = '#120c0a'; ctx.fillRect(px + x, py + L.y + L.h - hh, w, hh);
        ctx.restore();
      }
      return;
    }
    if (lv.kind === 'water') {
      // span: uzaktaki su önce çekilir, sırayla gidere varır
      const u = Math.max(0, Math.min(1, (lv.age - Math.max(0, lv.span - e.d * 0.05)) / 0.45));
      ctx.save();
      ctx.globalAlpha = 1 - u * u * (3 - 2 * u);
      ctx.drawImage(lv.img, e.i * PIX_TILE, 0, PIX_TILE, PIX_TILE, px, py, PIX_TILE, PIX_TILE);
      ctx.restore();
      return;
    }
    const u = Math.max(0, Math.min(1, lv.age / 0.36));
    if (u >= 1) return;
    // Bütün alanın ortak yarığı: merkezden büyüyen tek düzensiz ağız
    const cx = px + (lv.cx - gx + 0.5) * PIX_TILE, cy = py + (lv.cy - gy + 0.5) * PIX_TILE;
    const r = PIX_TILE * (0.25 + 2.55 * u * (2 - u));
    const mouth = () => {
      for (let i = 0; i <= 26; i++) {
        const a = (i / 26) * Math.PI * 2, q = r * (0.74 + 0.36 * hash(lv.cx * 5 + (i % 26), lv.cy * 9 + 3));
        if (i === 0) ctx.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); else ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
      ctx.closePath();
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(px, py, PIX_TILE, PIX_TILE); ctx.clip();
    ctx.save();
    ctx.beginPath(); ctx.rect(px - 1, py - 1, PIX_TILE + 2, PIX_TILE + 2); mouth(); ctx.rect(cx - PIX_TILE * 6, cy - PIX_TILE * 6, 0, 0);
    ctx.clip('evenodd');
    if (r > 0) ctx.drawImage(lv.img, e.i * PIX_TILE, 0, PIX_TILE, PIX_TILE, px, py, PIX_TILE, PIX_TILE);
    ctx.restore();
    ctx.strokeStyle = 'rgba(40, 14, 8, 0.9)'; ctx.lineWidth = 4; ctx.beginPath(); mouth(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 168, 62, 0.95)'; ctx.lineWidth = 1.6; ctx.beginPath(); mouth(); ctx.stroke();
    ctx.restore();
  }

  /** Zemin izleri, yoğunlaşma hazırlığı ve süren alanların yerdeki kısmı (varlıkların altında) */
  private drawFloorEffects(ctx: CanvasRenderingContext2D, state: GameState, css: (x: number, y: number) => [number, number], t: number, dt: number): void {
    const f = state.floor, ts = this.tileCssPx;
    const seen = (x: number, y: number) => x >= 0 && y >= 0 && x < f.width && y < f.height && f.visible[y * f.width + x] === 1;

    for (let i = this.groundMarks.length - 1; i >= 0; i--) {
      const m = this.groundMarks[i];
      m.age += dt;
      const left = 1 - (state.turn - m.turn) / m.life;
      if (left <= 0) { this.groundMarks.splice(i, 1); continue; }
      if (!seen(m.x, m.y)) continue;
      const [px, py] = css(m.x, m.y);
      if (px < -ts || py < -ts || px > this.cssW + ts || py > this.cssH + ts) continue;
      drawGroundMark(ctx, m, px, py, ts, Math.min(1, left * 2.2));
    }

    // Alanların açılış ve kapanış yaşı
    const ids = new Set<number>();
    const ageOf = (id: number): number => {
      ids.add(id);
      const a = (this.fieldAge.get(id) ?? 0) + dt;
      this.fieldAge.set(id, a);
      return a;
    };
    const sanctumTiles = (cx: number, cy: number) => {
      const out: Array<{ x: number; y: number }> = [];
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) {
        const tx = cx + dx, ty = cy + dy;
        if (!seen(tx, ty)) continue;
        const tl = f.tiles[ty * f.width + tx] as Tile;
        if (!isWalkableTile(tl) || tl === Tile.DoorClosed || tl === Tile.DoorFrozen || !hasLineOfSight(f, cx, cy, tx, ty)) continue;
        out.push({ x: tx, y: ty });
      }
      return out;
    };
    for (const lz of f.lightZones ?? []) {
      const a = ageOf(lz.id);
      this.fieldSeen.set(lz.id, { kind: 'light', cx: lz.cx, cy: lz.cy });
      if (a > 0) drawLightSanctum(ctx, css, ts, t, lz.cx, lz.cy, sanctumTiles(lz.cx, lz.cy), Math.min(1, a / 0.45), Math.min(1, a / 0.20));
    }
    for (const vx of f.vortices ?? []) {
      const a = ageOf(vx.id);
      this.fieldSeen.set(vx.id, { kind: 'vortex', cx: vx.cx, cy: vx.cy });
      if (a > 0) drawVortexFloor(ctx, css, ts, t, vx.cx, vx.cy, Math.min(1, a / 0.35));
    }
    for (const r of f.rods ?? []) {
      ageOf(r.id);
      this.fieldSeen.set(r.id, { kind: 'rod', cx: r.x, cy: r.y });
    }
    const ease = (v: number, on: boolean, up: number, down: number) => (on ? Math.min(1, v + dt / up) : v < 0 ? 0 : Math.max(0, v - dt / down));
    this.emberEase = ease(this.emberEase, (state.hero.emberWalk ?? 0) > 0, 0.3, 0.4);
    this.windEase = ease(this.windEase, (state.hero.windWall ?? 0) > 0, 0.4, 0.45);
    this.soulEase = ease(this.soulEase, !!f.soulLink, 0.45, 0.35);
    if (f.soulLink) this.soulIds = f.soulLink.links.map((l) => l.id);
    for (const id of this.soulIds) {
      const v = this.enemyVis.get(id), en = state.enemies.find((o) => o.id === id);
      if (v && en && seen(en.x, en.y)) drawSoulRing(ctx, ...css(v.x, v.y), ts, t, Math.min(1, this.soulEase * 1.6));
    }
    this.stepTwinVis(state, dt);
    if (f.decoy && this.decoyVis?.id !== f.decoy.id) this.decoyVis = this.makeDecoyVis(state, f.decoy, 9);
    if (!f.decoy && this.decoyVis && !this.decoyVis.leaving) this.decoyVis = null;
    if (this.decoyVis) { this.decoyVis.age += dt; this.decoyVis.hit += dt; }
    for (const wv of f.tsunamis ?? []) {
      const a = ageOf(wv.id);
      const lanes = wv.activeLanes && wv.activeLanes.length === 5 ? wv.activeLanes : [true, true, true, true, true];
      let v = this.waveVis.get(wv.id);
      if (!v) {
        v = { x: wv.frontX - wv.dirX * 0.7, y: wv.frontY - wv.dirY * 0.7, dirX: wv.dirX, dirY: wv.dirY, lanes, rise: 0.15 };
        this.waveVis.set(wv.id, v);
      }
      if (a > 0) {
        v.x += (wv.frontX - v.x) * Math.min(1, dt * 8);
        v.y += (wv.frontY - v.y) * Math.min(1, dt * 8);
        v.rise = Math.min(1, 0.15 + a / 0.22);
      }
      v.lanes = [...lanes];
    }
    for (const id of [...this.fieldAge.keys()]) {
      if (ids.has(id)) continue;
      this.fieldAge.delete(id);
      const fs = this.fieldSeen.get(id);
      if (fs) { this.dyingFields.push({ ...fs, age: 0 }); this.fieldSeen.delete(id); }
      const wv = this.waveVis.get(id);
      if (wv) { this.dyingWaves.push({ ...wv, age: 0 }); this.waveVis.delete(id); }
    }
    for (const v of this.dyingWaves) v.age += dt;
    this.dyingWaves = this.dyingWaves.filter((v) => v.age < 0.45);
    for (let i = this.dyingFields.length - 1; i >= 0; i--) {
      const d = this.dyingFields[i];
      d.age += dt;
      const k = 1 - d.age / 0.5;
      if (k <= 0) { this.dyingFields.splice(i, 1); continue; }
      if (d.kind === 'light') drawLightSanctum(ctx, css, ts, t, d.cx, d.cy, sanctumTiles(d.cx, d.cy), 1, k);
      else if (d.kind === 'vortex') drawVortexFloor(ctx, css, ts, t, d.cx, d.cy, k);
    }

    const cv = this.castView;
    if (cv) {
      const c = cv.cast;
      drawCastPrep(ctx, css, ts, t, {
        spellId: c.spellId, element: c.element, tiles: c.previewTiles.filter((p) => seen(p.x, p.y)),
        hx: cv.hx, hy: cv.hy, tx: c.targetX, ty: c.targetY,
        dirX: c.dirX ?? (Math.sign(c.targetX - cv.hx) || 1), dirY: c.dirY ?? 0,
        prog: cv.prog * Math.min(1, cv.age / 0.25),
      });
    } else if (this.heroSkill?.id === 'kick' && this.heroSkill.age < SKILL_TIMING.kick.hit) {
      // Kaya, ayak değene kadar yerinde bekler
      const [bx, by] = css(this.heroVisX + 0.5 + (Math.sign(this.heroSkill.dx) || (state.hero.facing ?? 1)) * 0.52, this.heroVisY + 0.96);
      drawBoulder(ctx, bx, by - ts * 0.24, ts * 0.32, 0.2);
    }
    this.drawSceneFx(ctx, css, t, 'floor');
  }

  /** Kahramanın boyanmış sureti (ışık sureti, yansıma, anı) */
  private tintedHero(state: GameState, facing: 1 | -1, top: string, low: string): HTMLCanvasElement {
    const art = document.createElement('canvas');
    art.width = art.height = 300;
    const c = art.getContext('2d')!;
    c.save(); c.scale(2, 2); c.translate(25, 25);
    drawHeroModular(c, this.getHeroVisualGear(state), 0, { facing });
    c.restore();
    c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, 40, 0, 260);
    g.addColorStop(0, top); g.addColorStop(1, low);
    c.fillStyle = g; c.fillRect(0, 0, 300, 300);
    return art;
  }

  private stepTwinVis(state: GameState, dt: number): void {
    const tr = (state.floor.trials ?? []).find((q) => q.id === 'twin'), goal = tr?.twin, v = this.twinVis;
    if (!goal) {
      if (v && (v.k -= dt / 0.22) <= 0) this.twinVis = null;
      return;
    }
    const facing = state.hero.facing === -1 ? 1 : -1, eq = state.hero.equipment, key = `${facing}:${eq.weapon}:${eq.head}:${eq.body}:${eq.boots}`;
    if (!v || Math.abs(v.x - goal.x) > 1.6 || Math.abs(v.y - goal.y) > 1.6) {
      this.twinVis = { x: goal.x, y: goal.y, k: 0, key, art: this.tintedHero(state, facing, 'rgba(216, 234, 255, 0.70)', 'rgba(112, 152, 214, 0.66)') };
      return;
    }
    if (v.key !== key) { v.key = key; v.art = this.tintedHero(state, facing, 'rgba(216, 234, 255, 0.70)', 'rgba(112, 152, 214, 0.66)'); }
    const step = dt / 0.17;
    v.x += Math.max(-step, Math.min(step, goal.x - v.x));
    v.y += Math.max(-step, Math.min(step, goal.y - v.y));
    v.k = Math.min(1, v.k + dt / 0.3);
  }

  private makeDecoyVis(state: GameState, d: { id: number; x: number; y: number; facing: 1 | -1 }, age: number): NonNullable<HybridDungeonRenderer['decoyVis']> {
    const art = this.tintedHero(state, d.facing, 'rgba(255, 248, 214, 0.78)', 'rgba(255, 206, 92, 0.62)');
    return { id: d.id, x: d.x, y: d.y, age, hit: 9, hitDx: 0, leaving: false, art };
  }

  /** Yerde duran direk ve suret: önünde biri varsa bedenlerden önce (back), yoksa sonra çizilir. */
  private drawStanding(ctx: CanvasRenderingContext2D, state: GameState, css: (x: number, y: number) => [number, number], t: number, back: boolean): void {
    const f = state.floor, ts = this.tileCssPx;
    const covers = (x: number, y: number, vx: number, vy: number) => Math.abs(vx - x) < 0.95 && vy > y + 0.05 && vy < y + 1.6;
    const mine = (x: number, y: number) => f.visible[y * f.width + x] === 1
      && (covers(x, y, this.heroVisX, this.heroVisY) || state.enemies.some((o) => { const v = o.hp > 0 ? this.enemyVis.get(o.id) : undefined; return !!v && covers(x, y, v.x, v.y); })) === back;
    for (const r of f.rods ?? []) {
      const a = this.fieldAge.get(r.id) ?? 0;
      if (a > 0 && mine(r.x, r.y)) drawStormRod(ctx, ...css(r.x, r.y), ts, t, Math.min(1, a / 0.12), 0);
    }
    for (const d of this.dyingFields) if (d.kind === 'rod' && mine(d.cx, d.cy)) drawStormRod(ctx, ...css(d.cx, d.cy), ts, t, 1, Math.min(1, d.age / 0.5));
    const tw = this.twinVis;
    if (tw && mine(Math.round(tw.x), Math.round(tw.y))) {
      const [px, py] = css(tw.x, tw.y), sz = ts * 1.77;
      ctx.save();
      ctx.fillStyle = `rgba(176, 208, 246, ${(0.30 * tw.k).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(px + ts * 0.5, py + ts * 0.88, ts * 0.42, ts * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = tw.k * (0.80 + 0.05 * Math.sin(t * 2.3));
      ctx.drawImage(tw.art, px - ts * 0.385, py - ts * 0.455, sz, sz);
      ctx.restore();
    }
    const d = this.decoyVis;
    if (d && d.age > 0 && mine(d.x, d.y)) drawLightDecoy(ctx, d.art, ...css(d.x, d.y), ts, t, Math.min(1, d.age / 0.42), d.hit, d.hitDx);
  }

  /** Huy işledi. at: darbenin ya da düşman sırasının anı */
  private playTrait(ev: GameEvent, state: GameState, at: number): void {
    const id = ev.trait!, h = state.hero, tx = ev.targetX ?? ev.x, ty = ev.targetY ?? ev.y, fx = ev.fromX ?? ev.x, fy = ev.fromY ?? ev.y;
    const face: 1 | -1 = h.facing === -1 ? -1 : 1;
    const pop = (delay: number) => this.addFx(fxTraitPop(h.x, h.y, id), delay);
    if (id === 'ram') {
      const dx = Math.sign(tx - ev.x), dy = Math.sign(ty - ev.y);
      this.addFx(fxRamRun(fx, fy, ev.x, ev.y));
      this.addFx(fxRamHit(tx, ty, dx, dy), at);
      this.schedule(at, () => { sfx.ramHit(); this.triggerShake(dx, dy, 2, 0.14); });
      pop(at + 0.05);
    } else if (id === 'brace' && ev.actorId === undefined) {
      this.addFx(fxPlant(ev.x, ev.y));
      sfx.plant();
    } else if (id === 'brace') {
      this.addFx(fxBrace(ev.x, ev.y, Math.sign(fx - ev.x), Math.sign(fy - ev.y)), at + 0.03);
      this.schedule(at + 0.12, () => sfx.braceHold());
    } else if (id === 'harvest') {
      this.breaths.delete(`${ev.x},${ev.y}`);
      this.addFx(fxBreathIn(ev.x, ev.y), 0.1);
      this.schedule(0.1, () => sfx.breathIn());
      this.schedule(0.62, () => this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: `+${ev.value} Can`, color: '#6ee7a8', age: 0, duration: 1 }));
    } else if (id === 'quickhands') {
      this.addFx(fxSwap(ev.x, ev.y, face));
      sfx.quickSwap();
      pop(0.1);
    } else if (id === 'fade') {
      const e = state.enemies.find((q) => q.id === ev.actorId), dx = e ? ev.x - e.x : 1, dy = e ? ev.y - e.y : 0, seen = (x: number, y: number) => state.floor.visible[y * state.floor.width + x] === 1;
      if (seen(ev.x, ev.y)) this.addFx(fxTracks(ev.x, ev.y, dx || (dy ? 0 : 1), dy), at);
      if (e && seen(e.x, e.y)) { this.addFx(fxForget(e.x, e.y), at + 0.1); this.schedule(at + 0.1, () => sfx.forget()); }
    } else if (id === 'trapfoot') {
      this.addFx(fxTickle(ev.x, ev.y), 0.16);
      this.schedule(0.16, () => sfx.trapTickle());
    } else if (id === 'hushkill') {
      this.addFx(fxHushKill(tx, ty), at + 0.04);
      this.schedule(at + 0.04, () => sfx.hushKill());
    } else if (id === 'rekindle') {
      this.addFx(fxRekindle(ev.x, ev.y, tx, ty, ev.element ?? 'fire'), at + 0.22);
      this.schedule(at + 0.22, () => sfx.rekindle());
      if (ev.value) this.schedule(at + 0.75, () => this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: `+${ev.value} MANA`, color: '#8fc0ff', age: 0, duration: 1 }));
    } else if (id === 'spellblade') {
      this.addFx(fxBladeBurst(ev.element ?? 'fire', ev.x, ev.y, Math.sign(ev.x - fx), Math.sign(ev.y - fy)), at);
      this.schedule(at, () => sfx.bladeBurst(ev.element ?? 'fire'));
    } else if (id === 'bloodcast') {
      this.addFx(fxBloodPay(ev.x, ev.y, face, ev.value ?? 2));
      sfx.bloodPay();
      this.pushFloat({ x: ev.x + 0.5, y: ev.y, text: `-${ev.value} KAN`, color: '#ff8da3', age: 0, duration: 1 });
    }
  }

  private drawSceneFx(ctx: CanvasRenderingContext2D, css: (x: number, y: number) => [number, number], t: number, layer: 'floor' | 'top'): void {
    for (const fx of this.sceneFx) {
      if (fx.layer !== layer || fx.age < 0 || fx.age >= fx.dur) continue;
      ctx.save();
      fx.draw(ctx, css, this.tileCssPx, fx.age / fx.dur, fx.age, t);
      ctx.restore();
    }
  }

  /** Ayna Odası: fenerin ışığı aynadan aynaya uzar, kristale varınca o da yanar. */
  private drawMirrorLight(ctx: CanvasRenderingContext2D, f: GameState['floor'], tr: { x: number; y: number }, css: (x: number, y: number) => [number, number], t: number, dt: number): void {
    const ti = (f.trials ?? []).findIndex((q) => q.x === tr.x && q.y === tr.y), key = -(tr.y * f.width + tr.x + 1) - 0.25;
    const { pts, hit } = traceBeam(f, tr, ti, isWalkableTile);
    const was = this.beams.get(ti);
    const full = pts.reduce((s, p, i) => (i ? s + Math.abs(p.x - pts[i - 1].x) + Math.abs(p.y - pts[i - 1].y) : 0), 0);
    let len = was ? was.len : full;
    if (was) {
      // Dönen aynaya kadarki yol yerinde kalır, gerisi yeniden uzar.
      let same = 0;
      for (let i = 1; i < Math.min(pts.length, was.pts.length); i++) {
        const [a, b, q] = [pts[i - 1], pts[i], was.pts[i]], sameDir = Math.sign(b.x - a.x) === Math.sign(q.x - a.x) && Math.sign(b.y - a.y) === Math.sign(q.y - a.y);
        if (!sameDir) break;
        same += Math.min(Math.abs(b.x - a.x) + Math.abs(b.y - a.y), Math.abs(q.x - a.x) + Math.abs(q.y - a.y));
        if (b.x !== q.x || b.y !== q.y) break;
      }
      const changed = pts.length !== was.pts.length || pts.some((p, i) => p.x !== was.pts[i].x || p.y !== was.pts[i].y);
      if (changed) len = Math.min(len, same);
      len = Math.min(full, len + dt * 20);
    }
    this.beams.set(ti, { len, pts });
    const lit = hit && len >= full - 0.05 ? 1 : 0, lk = this.trialEase.get(key) ?? lit;
    this.trialEase.set(key, lk + Math.max(-dt / 0.2, Math.min(dt / 0.2, lit - lk)));
    if (pts.some((p) => f.visible[p.y * f.width + p.x] === 1)) drawBeam(ctx, css, this.tileCssPx, pts, len, t);
  }

  /** Dalga, hortum sütunu ve anlık büyü efektleri (varlıkların üstünde) */
  private drawTopEffects(ctx: CanvasRenderingContext2D, state: GameState, css: (x: number, y: number) => [number, number], t: number): void {
    const f = state.floor, ts = this.tileCssPx;
    const seen = (x: number, y: number) => x >= 0 && y >= 0 && x < f.width && y < f.height && f.visible[y * f.width + x] === 1;
    this.films.drawTop(ctx, f, css, ts, t, this.heroVisX, this.heroVisY);
    for (const vx of f.vortices ?? []) {
      const a = this.fieldAge.get(vx.id) ?? 0;
      if (a > 0 && seen(vx.cx, vx.cy)) drawVortexColumn(ctx, css, ts, t, vx.cx, vx.cy, Math.min(1, a / 0.35));
    }
    for (const d of this.dyingFields) if (d.kind === 'vortex') drawVortexColumn(ctx, css, ts, t, d.cx, d.cy, Math.max(0, 1 - d.age / 0.5));
    for (const [id, v] of this.waveVis) if ((this.fieldAge.get(id) ?? 0) > 0) drawTsunamiWave(ctx, css, ts, t, v, v.rise, 0.94);
    for (const v of this.dyingWaves) {
      const k = 1 - v.age / 0.45;
      drawTsunamiWave(ctx, css, ts, t, { ...v, x: v.x + v.dirX * v.age * 1.3, y: v.y + v.dirY * v.age * 1.3 }, k * 0.8, k * 0.9);
    }
    const bound = this.soulIds.map((id) => ({ v: this.enemyVis.get(id), en: state.enemies.find((o) => o.id === id) })).filter((q) => q.v && q.en && seen(q.en.x, q.en.y));
    for (let i = 1; i < bound.length; i++) {
      const [x1, y1] = css(bound[i - 1].v!.x + 0.5, bound[i - 1].v!.y + 0.5), [x2, y2] = css(bound[i].v!.x + 0.5, bound[i].v!.y + 0.5);
      drawSoulThread(ctx, x1, y1, x2, y2, ts, t, this.soulEase);
    }
    if (this.bladeCue.k > 0) { const [wx, wy] = css(this.heroVisX + 0.5, this.heroVisY + 0.5); drawBladeCharge(ctx, wx, wy, ts, t, this.bladeCue.k, this.bladeCue.el, state.hero.facing === -1 ? -1 : 1); }
    // Son nefes, ölenden düşen eşyanın üstünde yükselir
    for (const v of this.breaths.values()) {
      if (state.floor.visible[v.y * state.floor.width + v.x] !== 1) continue;
      const [bx, by] = css(v.x + 0.5, v.y + (state.groundItems.some((i) => i.x === v.x && i.y === v.y) ? 0.14 : 0.5));
      drawBreath(ctx, bx, by, ts, t, v.k, v.left);
    }
    this.drawSceneFx(ctx, css, t, 'top');
  }

  /** Duman görüşü hemen keser; ekranda ise bulut yerine varana kadar son görülen alan açık kalır. */
  private lastSeen: { floor: GameState['floor']; seen: Uint8Array; clouds: number } | null = null;
  private sightHold: { floor: GameState['floor']; seen: Uint8Array; left: number } | null = null;

  private holdSight(state: GameState, at: number): void {
    const s = this.lastSeen;
    if (!s || s.floor !== state.floor) return;
    this.sightHold = { floor: s.floor, seen: Uint8Array.from(s.seen), left: at + 0.48 };
  }

  render(state: GameState, t: number, rawDt: number): void {
    const f = state.floor, real = f.visible;
    let clouds = 0;
    for (const z of f.films ?? []) if (z.kind === 'smoke' || z.kind === 'steam') clouds++;
    if (!this.sightHold && this.lastSeen && clouds > this.lastSeen.clouds) this.holdSight(state, 0);
    const hold = this.sightHold;
    if (hold && (hold.floor !== f || (hold.left -= rawDt) <= 0)) this.sightHold = null;
    if (this.sightHold) {
      const seen = this.sightHold.seen;
      f.visible = real.map((v, i) => (v === 1 || seen[i] === 1 ? 1 : v)) as typeof real;
    }
    try {
      this.paint(state, t, rawDt);
    } finally {
      f.visible = real;
    }
    if (this.lastSeen?.floor !== f || this.lastSeen.seen.length !== real.length) this.lastSeen = { floor: f, seen: Uint8Array.from(real), clouds };
    else {
      this.lastSeen.seen.set(real);
      this.lastSeen.clouds = clouds;
    }
  }

  private paint(state: GameState, t: number, rawDt: number): void {
    if (this.gearHold && (this.gearHold.left -= rawDt) <= 0) this.gearHold = null;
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

    const lerpF = Math.min(1, dt * ((state.hero.floatTurns ?? 0) > 0 ? 9.5 : 19));
    const hp = this.heroPath;
    if (hp) {
      if (hp.delay > 0) hp.delay -= dt; else hp.age += dt;
      const u = Math.max(0, Math.min(1, hp.age / hp.dur));
      const k = 1 - (1 - u) * (1 - u) * (1 - u * 0.4), inv = 1 - k;
      this.heroVisX = inv * inv * hp.x0 + 2 * inv * k * hp.mx + k * k * hp.x1;
      this.heroVisY = inv * inv * hp.y0 + 2 * inv * k * hp.my + k * k * hp.y1;
      if (hp.age >= hp.dur) { this.heroVisX = hp.x1; this.heroVisY = hp.y1; this.heroPath = null; }
    } else if (this.golemStep) {
      const gs = this.golemStep;
      gs.age += dt;
      this.golemIdle = 0;
      const u = gs.age / GOLEM_STEP_DUR, k = golemTravel(u);
      this.heroVisX = gs.x0 + (gs.x1 - gs.x0) * k;
      this.heroVisY = gs.y0 + (gs.y1 - gs.y0) * k;
      if (!gs.fell && u >= GOLEM_FOOTFALL) this.golemFootfall(state);
      // Yoldan başka bir şey (savrulma, ışınlanma) aldıysa adım biter
      if (u >= 1 || state.hero.x !== gs.x1 || state.hero.y !== gs.y1) this.golemStep = null;
    } else {
      this.heroVisX += (state.hero.x - this.heroVisX) * lerpF;
      this.heroVisY += (state.hero.y - this.heroVisY) * lerpF;
    }
    if (!this.golemStep) this.golemIdle += dt;
    if (this.golemFall >= 0) this.golemFall += dt;
    this.camX += (this.heroVisX - this.camX) * Math.min(1, rawDt * 9);
    this.camY += (this.heroVisY - this.camY) * Math.min(1, rawDt * 9);

    this.dashIdle += dt;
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
      if (this.heroCastAnim.delay > 0) this.heroCastAnim.delay -= dt; else this.heroCastAnim.age += dt;
      if (this.heroCastAnim.age >= this.heroCastAnim.duration) this.heroCastAnim = null;
    }
    this.advanceHeroSkills(state, dt);

    const aliveIds = new Set<number>(), f0 = state.floor;
    for (const e of state.enemies) {
      aliveIds.add(e.id);
      const cur = this.enemyVis.get(e.id);
      if (!cur) {
        this.enemyVis.set(e.id, this.makeEnemyVis(e));
      } else {
        // Hold enemy visual position until hero projectile/attack actually lands (2.1)!
        const sv = cur.shove;
        if (sv) {
          sv.hold -= dt;
          if (sv.delay > 0) {
            sv.delay -= dt;
            cur.x += (sv.x0 - cur.x) * lerpF;
            cur.y += (sv.y0 - cur.y) * lerpF;
          } else {
            sv.age += dt;
            const u = Math.min(1, sv.age / sv.dur), k = 1 - (1 - u) * (1 - u);
            cur.x = sv.x0 + (sv.x1 - sv.x0) * k;
            cur.y = sv.y0 + (sv.y1 - sv.y0) * k;
            if (u >= 1 && sv.hold <= 0) cur.shove = null;
          }
        } else if (cur.holdPosTimer > 0) {
          cur.holdPosTimer = Math.max(0, cur.holdPosTimer - dt);
        } else {
          if (Math.hypot(e.x - cur.x, e.y - cur.y) > 0.08) {
            const wDur = (e.kind === 'statue' || e.kind === 'warden' ? 0.22 : e.kind === 'deer' ? 0.20 : 0.15) + 0.10 * cur.mood.k.limp;
            cur.walkDuration = wDur;
            cur.walkTimer = wDur;
            const eTile = state.floor.tiles[e.y * state.floor.width + e.x] as Tile;
            if (eTile === Tile.Water || eTile === Tile.WaterHeal || eTile === Tile.WaterMana) {
              this.waterRipples.push({ x: e.x + 0.5, y: e.y + 0.62, age: 0, duration: 0.72 });
            } else if (eTile === Tile.Grass || eTile === Tile.GrassTrampled) {
              this.grassBends.set(`${e.x},${e.y}`, { dir: e.x >= cur.x ? 1 : -1, age: 0, duration: 0.48 });
            }
          }
          // Topallayan bacağını sürür: adımı daha ağır tamamlanır
          const drag = 1 - 0.45 * cur.mood.k.limp;
          cur.x += (e.x - cur.x) * lerpF * drag;
          cur.y += (e.y - cur.y) * lerpF * drag;
        }
        const limps = isLimping(e, cur.shownHp), live = !(e.frozenTurns || e.stunTurns || e.waterPrisonTurns);
        if (limps && cur.mood.k.limp === 0 && live) {
          startBeat(cur.mood, 'buckle', e.facing ?? 1);
          if (f0.visible[e.y * f0.width + e.x] === 1) sfx.limpDrag();
        }
        easeMood(cur.mood, { limp: limps && live, fear: e.mood === 'fear' && live, rage: e.mood === 'rage' && live, stalk: !!e.stalking && live, cower: !!e.cowed && e.mood !== 'fear' && live }, dt);
        cur.calmFor = Math.max(0, cur.calmFor - dt);
        easeLate(cur.late, { charge: !!e.charging && cur.calmFor <= 0, torn: !!e.torn, hot: (e.hotTurns ?? 0) > 0, stone: (e.stoneTurns ?? 0) > 0, web: !!e.webbed && (e.pinTurns ?? 0) > 0, guard: !e.passiveUntilHit && (e.kind === 'weapon_master' || isFolkKind(e.kind) || e.clanRole === 'envoy') ? e.facing ?? 1 : undefined }, dt);
        if (cur.castTimer <= 0 && cur.late.wait <= 0) cur.late.el = e.flask;
        cur.lead = !!e.clanRole;
        cur.late.bald = e.rare === 'kel_riza';
        cur.rare = e.rare;
        cur.skull = !!e.skullTurns;
        if (cur.react && (cur.react.age += dt) >= cur.react.dur) cur.react = null;
        if (cur.rise < 9) {
          cur.rise += dt;
          if (cur.rise > 0.5) cur.rise = 9;
        }
        const wantPrison = (e.waterPrisonTurns ?? 0) > 0 && cur.holdStatusTimer <= 0 ? 1 : 0;
        if (wantPrison === 0 && cur.prison > 0.9) this.spawnMaterialBurst(cur.x + 0.5, cur.y + 0.4, 'water', 12, '#a6ecff', 0, 0, 1.1);
        cur.prison += Math.max(-dt / 0.14, Math.min(dt / 0.26, wantPrison - cur.prison));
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
    if (this.heroReact && (this.heroReact.age += dt) >= this.heroReact.dur) this.heroReact = null;
    for (let i = this.sceneFx.length - 1; i >= 0; i--) {
      this.sceneFx[i].age += dt;
      if (this.sceneFx[i].age >= this.sceneFx[i].dur) this.sceneFx.splice(i, 1);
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
        for (const lv of this.tileCovers) this.drawTileCover(wCtx, lv, gx, gy, px, py);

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
      const goal = torch.out ? 0 : 1, was = this.torchEase.get(idx) ?? goal, k = goal ? Math.min(1, was + dt / (was < 0 ? 1 : 0.45)) : Math.max(0, was - dt / (was > 1 ? 1 : 0.35));
      this.torchEase.set(idx, k);
      this.drawPixelBrazier(wCtx, px, py, torch.x, t, f.visible[idx] === 1, Math.max(0, Math.min(1, k)));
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

    this.dashCue.draw(ctx, tileToCss, this.tileCssPx, t, dt, state.hero.x, state.hero.y);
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

    this.drawFloorEffects(ctx, state, tileToCss, t, dt);
    this.films.step(f, dt);
    this.films.drawFloor(ctx, f, tileToCss, this.tileCssPx, t);
    this.webs.step(f, dt, this.websFresh);
    this.websFresh = false;
    if (this.ramCue.k > 0) { const [rx, ry] = tileToCss(this.heroVisX + 0.5, this.heroVisY + 0.5); drawRamReady(ctx, rx, ry, this.tileCssPx, t, this.ramCue.k, this.ramCue.dx, this.ramCue.dy); }
    for (const e of state.enemies) if (e.rare === 'suskun') {
      const v = this.enemyVis.get(e.id), key = -e.id - 0.35, on = e.hp > 0 && f.visible[e.y * f.width + e.x] === 1 && !e.dominatedByHero, k = Math.max(0, Math.min(1, (this.trialEase.get(key) ?? 0) + (on ? dt / 0.5 : -dt / 0.4)));
      this.trialEase.set(key, k);
      const near = Math.max(Math.abs(e.x - state.hero.x), Math.abs(e.y - state.hero.y)) <= HUSH_RADIUS && on;
      this.hushK = Math.max(0, Math.min(1, this.hushK + (near ? dt / 0.3 : -dt / 0.5)));
      if (v && k > 0) { const [hx, hy] = tileToCss(v.x + 0.5, v.y + 0.5); drawHush(ctx, hx, hy, this.tileCssPx, t, k, this.hushK); }
    }
    if (this.hushK > 0 && !state.enemies.some((e) => e.rare === 'suskun' && e.hp > 0)) this.hushK = Math.max(0, this.hushK - dt / 0.5);
    sfx.hush(this.hushK);
    this.webs.draw(ctx, tileToCss, this.tileCssPx, t, (x, y) => f.visible[y * f.width + x] === 1);
    sfx.rainBed(state.alive ? this.films.rainNear(this.heroVisX, this.heroVisY) : 0);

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
        if (curA < 1) this.hazardFadeIn.set(key, Math.min(1, curA + dt / 0.22)); // eksi değer: büyü daha varmadı
      }
    }
    for (const [key, prev] of this.prevHazardMap.entries()) {
      if (!curHazardKeys.has(key)) {
        this.dyingHazards.push({ x: prev.x, y: prev.y, kind: prev.kind, age: 0, duration: 0.62 });
        if (prev.kind === 'fire') this.addMark(state, prev.x, prev.y, 'scorch', 0.9);
        else if (prev.kind === 'frost') this.addMark(state, prev.x, prev.y, 'wet', 0.8, 8);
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
      const fadeIn = Math.max(0, this.hazardFadeIn.get(key) ?? 1);
      if (fadeIn <= 0) continue;
      const alpha = fadeIn * fadeIn * (3 - 2 * fadeIn);
      if (hz.kind === 'frost') frostDrawList.push({ x: hz.x, y: hz.y, alpha });
      else if (hz.kind === 'fire') fireDrawList.push({ x: hz.x, y: hz.y, alpha });
      else if (hz.kind === 'poison') poisonDrawList.push({ x: hz.x, y: hz.y, alpha });
      else poolDrawList.push({ x: hz.x, y: hz.y, kind: hz.kind, alpha });
    }
    for (const dh of this.dyingHazards) {
      if (f.visible[dh.y * f.width + dh.x] !== 1) continue;
      const u = Math.max(0, 1 - Math.max(0, dh.age) / dh.duration);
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

    // 10. Aşama: 9 Yeni Oda Türü Etkileşimli Nesne Çizimleri (Lahit, Vana, Eritme Ocağı, Ayna, Anı Sunağı, Kürsü, Esir, Terazi, Çöken Zemin!)
    for (const o of f.holes ?? []) {
      if (f.visible[o.y * f.width + o.x] !== 1) continue;
      const [hx, hy] = tileToCss(o.x, o.y);
      drawHoleLight(ctx, hx, hy, this.tileCssPx, t, o.x * 7 + o.y);
    }
    for (const tr of f.trials ?? []) {
      const room = tr.room === undefined ? undefined : f.rooms.find((q) => q.id === tr.room);
      if (!room) continue;
      const inside = state.hero.x >= room.x && state.hero.x < room.x + room.w && state.hero.y >= room.y && state.hero.y < room.y + room.h;
      if (tr.id === 'twin') {
        const [lx, y0] = tileToCss(room.x + room.w / 2, room.y), [, y1] = tileToCss(room.x, room.y + room.h);
        const seen = [...Array(room.h).keys()].some((o) => f.explored[(room.y + o) * f.width + room.x + (room.w >> 1)] === 1);
        if (seen) { ctx.save(); if (!inside) ctx.globalAlpha = 0.42; drawSilverLine(ctx, lx, y0, y1, this.tileCssPx, t); ctx.restore(); }
      } else if (tr.id === 'memory' && tr.path) {
        // Doğru basılan kareler yanık kalır.
        tr.path.forEach((q, i) => {
          const key = -(q.y * f.width + q.x + 1) - 0.125, on = !tr.open && i < (tr.progress ?? 0), was = this.trialEase.get(key) ?? 0;
          const k = was + Math.max(-dt / (tr.open ? 0.9 : 0.12), Math.min(dt / 0.2, (on ? 1 : 0) - was));
          this.trialEase.set(key, k);
          const a = tr.path![i + 1] ? q : tr.path![i - 1], b = tr.path![i + 1] ?? q;
          if (k > 0) drawMemoryPrint(ctx, ...tileToCss(q.x, q.y), this.tileCssPx, b.x - a.x, b.y - a.y, k, t);
        });
      }
    }
    this.wellRoll.age += dt;
    this.wellRoll.hint = Math.max(0, this.wellRoll.hint - dt / 1.1);
    this.plugFlow = Math.max(0, this.plugFlow - dt);
    if (f.well) {
      drawWellRail(ctx, tileToCss, this.tileCssPx, f.well.path, (x, y) => (f.explored[y * f.width + x] !== 1 ? 0 : f.visible[y * f.width + x] === 1 ? 1 : 0.42));
      if (!f.well.done && this.wellRoll.age > WELL_ROLL) {
        const s = pushSpot(f.well), a = f.well.path[f.well.at];
        if (f.visible[s.y * f.width + s.x] === 1 && (state.hero.x !== s.x || state.hero.y !== s.y) && Math.hypot(state.hero.x - s.x, state.hero.y - s.y) < 5.5) drawPushMark(ctx, ...tileToCss(s.x, s.y), this.tileCssPx, a.x - s.x, a.y - s.y, t, this.wellRoll.hint);
      }
    }
    for (const r of f.remains ?? []) {
      const key = `${r.x},${r.y}`, age = this.remainAge.get(key) ?? 9;
      if (age < 9) this.remainAge.set(key, age + dt);
      if (f.explored[r.y * f.width + r.x] !== 1) continue;
      const [px, py] = tileToCss(r.x, r.y), ts = this.tileCssPx;
      ctx.save();
      if (f.visible[r.y * f.width + r.x] !== 1) ctx.globalAlpha = 0.42;
      if (r.kind === 'banner' && r.clan) drawEnvoyFlag(ctx, px, py, ts, r.clan, t, this.flagSide(f, r.x, r.y));
      else {
        ctx.translate(px - ts * 0.09, py - ts * 0.16); ctx.scale((ts * 1.18) / 100, (ts * 1.18) / 100);
        if (r.kind === 'rug') drawStallRug(ctx, t, Math.min(1, Math.max(0, age / 0.4)));
        else drawCageBase(ctx, r.broken ? Math.min(1, Math.max(0, (age - 0.55) / 0.25)) : 0);
      }
      ctx.restore();
    }
    for (const prop of f.roomProps ?? []) {
      const idx = prop.y * f.width + prop.x;
      if (f.explored[idx] !== 1 || prop.kind === 'clan_envoy' || prop.kind === 'prisoner') continue;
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
        const goal = prop.used ? 1 : 0, was = this.trialEase.get(prop.id) ?? goal;
        const k = Math.min(goal, was + dt / SARC_OPEN);
        this.trialEase.set(prop.id, k);
        drawSarcophagus(ctx, px, py, ts, k, prop.revealed ? (prop.hasReward ? '#ffe066' : '#c77dff') : undefined);
        if (prop.trial !== undefined && prop.used) {
          const pull = Math.min(1, (this.trialEase.get(-prop.id - 0.5) ?? 1) + (k >= 1 ? dt / 0.35 : 0));
          this.trialEase.set(-prop.id - 0.5, pull);
          drawLidLever(ctx, px, py, ts, pull);
        }
        if (prop.rune !== undefined) drawLidRune(ctx, px, py, ts, prop.rune, k);
      } else if (prop.kind === 'valve' || prop.kind === 'smelter' || prop.kind === 'memory_altar') {
        const goal = prop.used ? 1 : 0, was = this.trialEase.get(prop.id) ?? goal, k = Math.min(goal, was + dt / (prop.kind === 'valve' ? 0.7 : 1.1));
        this.trialEase.set(prop.id, k);
        if (prop.kind === 'valve') drawValve(ctx, px, py, ts, k * k * (3 - 2 * k));
        else if (prop.kind === 'memory_altar') drawMemoryAltar(ctx, px, py, ts, t, 1 - k);
        else {
          this.castHeat = Math.max(0, this.castHeat - dt / 1.2);
          drawSmelter(ctx, px, py, ts, t, 1 - k, Math.sin(this.castHeat * Math.PI));
        }
      } else if (prop.kind === 'well') {
        const was = this.trialEase.get(prop.id) ?? (prop.used ? 1 : -WELL_BOOM / 0.8), fed = prop.used ? Math.min(1, was + dt / 0.8) : was;
        this.trialEase.set(prop.id, fed);
        drawWell(ctx, px, py, ts, t, Math.max(0, fed));
        if (this.wellFall) {
          this.wellFall.age += dt;
          const { fx, age } = this.wellFall;
          if (age >= fx.dur) this.wellFall = null;
          else fx.draw(ctx, tileToCss, ts, age / fx.dur, age, t);
        }
      } else if (prop.kind === 'well_stone') {
        const w = prop.used ? undefined : f.well, u = Math.min(1, this.wellRoll.age / WELL_ROLL), k = 1 - (1 - u) * (1 - u), sh = this.tileShake.get(`${prop.x},${prop.y}`);
        const jolt = sh && sh.age > 0 ? Math.sin(sh.age * 62) * Math.exp(-sh.age * 13) * ts * 0.05 : 0;
        if (w && w.at > 0 && k < 1) {
          const a = w.path[w.at - 1], b = w.path[w.at], rolls = this.wellRolls(f, w.at);
          rolls[rolls.length - 1][2] = k;
          drawWellStone(ctx, ...tileToCss(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k), ts, rolls);
        } else drawWellStone(ctx, px + jolt * (sh?.dx || 0), py + jolt * (sh?.dy || 0), ts, w ? this.wellRolls(f, w.at) : []);
      } else if (prop.kind === 'great_brazier' || prop.kind === 'floor_plug') {
        const goal = prop.used ? 1 : 0, was = this.trialEase.get(prop.id) ?? goal, k = Math.min(goal, was + dt / (prop.kind === 'floor_plug' ? 0.55 : 0.7));
        this.trialEase.set(prop.id, k);
        if (prop.kind === 'great_brazier') drawGreatBrazier(ctx, px, py, ts, t, k);
        else drawFloorPlug(ctx, px, py, ts, t, k, k < 0.6 ? 0 : Math.min(1, this.plugFlow / 0.5));
      } else if (prop.kind === 'mirror_panel') {
        drawSilverMirror(ctx, px, py, ts, t + prop.id);
      } else if (prop.kind === 'lectern') {
        ctx.fillStyle = '#5c3c20'; ctx.strokeStyle = '#090b12'; ctx.lineWidth = 2;
        ctx.fillRect(px + ts * 0.36, py + ts * 0.46, ts * 0.28, ts * 0.38);
        ctx.fillStyle = prop.used ? '#424757' : '#d9a443';
        ctx.fillRect(px + ts * 0.22, py + ts * 0.28, ts * 0.56, ts * 0.22); ctx.strokeRect(px + ts * 0.22, py + ts * 0.28, ts * 0.56, ts * 0.22);
      } else if (prop.kind === 'scales') {
        ctx.strokeStyle = prop.used ? '#5c6678' : '#f2be54'; ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(px + ts * 0.5, py + ts * 0.24); ctx.lineTo(px + ts * 0.5, py + ts * 0.80);
        ctx.moveTo(px + ts * 0.20, py + ts * 0.34); ctx.lineTo(px + ts * 0.80, py + ts * 0.34);
        ctx.stroke();
        ctx.fillStyle = prop.used ? '#475063' : '#ffe285';
        ctx.beginPath(); ctx.arc(px + ts * 0.22, py + ts * 0.52, ts * 0.11, 0, Math.PI); ctx.fill();
        ctx.beginPath(); ctx.arc(px + ts * 0.78, py + ts * 0.52, ts * 0.11, 0, Math.PI); ctx.fill();
      } else if (prop.kind === 'coat_basin' && prop.oil) {
        const age = this.basinDrain.get(prop.id);
        const { level, stir } = this.basinState(prop.id, !!prop.used);
        if (age !== undefined) {
          if (age > 0.8) this.basinDrain.delete(prop.id);
          else this.basinDrain.set(prop.id, age + dt);
        }
        drawCoatBasin(ctx, px, py, ts, prop.oil, level, stir, t);
      } else if (prop.kind === 'campfire') {
        const goal = prop.used ? 0 : 1, was = this.trialEase.get(prop.id) ?? goal;
        const k = was + Math.max(-dt / 0.8, Math.min(dt / 0.6, goal - was));
        this.trialEase.set(prop.id, k);
        drawCampfire(ctx, px, py, ts, t, k);
      } else if (prop.clan) {
        const goal = prop.used ? 1 : 0, was = this.trialEase.get(prop.id) ?? goal, k = was + Math.min(dt / 0.55, goal - was);
        this.trialEase.set(prop.id, k);
        if (prop.kind === 'clan_plinth') drawPlinth(ctx, px, py, ts, prop.clan, t, k, (state.clans?.task?.hold ?? 0) / HOLD_TURNS);
        else if (prop.kind === 'clan_seal') drawSealStone(ctx, px, py, ts, t, k, prop.id);
        else if (prop.kind === 'clan_box') drawClanBox(ctx, px, py, ts, prop.clan, k);
        else { ctx.translate(px, py - ts * 0.18); ctx.scale(ts / 100, ts / 100); ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b0d14'; drawClanBanner(ctx, prop.clan, t, 1, 92); }
      } else if (prop.kind === 'trial_twin') {
        const tr = f.trials?.[prop.trial ?? -1], room = (f.rooms ?? []).find((q) => q.id === prop.roomId);
        const on = !!tr?.open || (state.hero.x === prop.x && state.hero.y === prop.y) || (tr?.twin?.x === prop.x && tr.twin.y === prop.y);
        const was = this.trialEase.get(prop.id) ?? (on ? 1 : 0), k = was + Math.max(-dt / 0.18, Math.min(dt / 0.18, (on ? 1 : 0) - was));
        if (on && was === 0) sfx.plateTick();
        this.trialEase.set(prop.id, k);
        drawTwinPlate(ctx, px, py, ts, !!room && 2 * (prop.x - room.x) > room.w - 1, k);
      } else if (prop.kind.startsWith('trial_')) {
        // Kol, levha ve rünler bir hâlden ötekine yumuşak geçer.
        const goal = prop.kind === 'trial_plate' ? (f.trials?.[prop.trial ?? -1]?.open ? 1 : 0) : prop.kind === 'trial_mirror' ? prop.rune ?? 0 : prop.used ? 1 : 0;
        const was = this.trialEase.get(prop.id) ?? goal;
        const k = was + Math.max(-dt / 0.22, Math.min(dt / 0.22, goal - was));
        this.trialEase.set(prop.id, k);
        if (prop.kind === 'trial_lever') drawLever(ctx, px, py, ts, k);
        else if (prop.kind === 'trial_plate') {
          const dip = this.plateDip.get(prop.id);
          if (dip !== undefined) { if (dip > 0.4) this.plateDip.delete(prop.id); else this.plateDip.set(prop.id, dip + dt); }
          drawPlate(ctx, px, py, ts, Math.max(k, dip === undefined ? 0 : 0.4 * Math.sin(Math.min(1, dip / 0.4) * Math.PI)));
        }
        else if (prop.kind === 'trial_tablet') drawTablet(ctx, px, py, ts, f.trials?.[prop.trial ?? -1]?.order ?? []);
        else if (prop.kind === 'trial_lamp') drawLamp(ctx, px, py, ts, ...DIRS[prop.rune ?? 0], t);
        else if (prop.kind === 'trial_mirror') drawMirror(ctx, px, py, ts, k, !!this.beams.get(prop.trial ?? -1)?.pts.some((p, i) => i > 0 && p.x === prop.x && p.y === prop.y));
        else {
          const sh = this.runeShake > 0 ? Math.sin(this.runeShake * 62) * this.runeShake / 0.35 : 0;
          drawRuneStone(ctx, px, py, ts, prop.rune ?? 0, k, sh);
        }
      }
      ctx.restore();
    }

    // Ground items
    for (const item of state.groundItems) {
      if (item.x === undefined || item.y === undefined) continue;
      const idx = item.y * f.width + item.x;
      if (f.explored[idx] !== 1) continue;
      // Hide newly dropped monster loot until the monster's death animation settles (2.1)!
      if (this.itemFlights.has(item.id)) continue;
      // Atılan eşya yere varana dek yalnız havada görünür.
      if (this.thrownItems.some((ti) => ti.visual === item.visual && Math.floor(ti.x2) === item.x && Math.floor(ti.y2) === item.y)) continue;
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
      if (item.inStump) drawStump(ctx, iconSize);
      drawItemIcon(ctx, item.visual, iconSize, item.quality ?? -1, potEff, item.bonusElement, item.bookTier ?? 1, scrEff);
      if (item.priceLock) drawBloodSeal(ctx, iconSize / 2, iconSize * 0.5, iconSize * 0.9);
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

    this.runeShake = Math.max(0, this.runeShake - dt);
    for (const tr of f.trials ?? []) {
      if (!tr.hut || f.explored[tr.y * f.width + tr.x] !== 1) continue;
      // Ev: çatı kapı açılana kadar içeriyi örter, açılınca yavaşça kalkar.
      const key = -(tr.y * f.width + tr.x + 1) - 0.5, goal = tr.open ? 0 : 1;
      const k = Math.max(0, Math.min(1, (this.trialEase.get(key) ?? goal) + Math.sign(goal - (this.trialEase.get(key) ?? goal)) * dt / 0.7));
      this.trialEase.set(key, k);
      if (k <= 0) continue;
      const v = tr.vault, ts = this.tileCssPx;
      // Kapının duvarı açıkta kalır, gerisi çatının altında.
      const x0 = v.x - (tr.dx > 0 ? 0 : 1), y0 = v.y - (tr.dy > 0 ? 0 : 1);
      const w = v.w + (tr.dx ? 1 : 2), h = v.h + (tr.dy ? 1 : 2);
      const [px, py] = tileToCss(x0, y0), [dxp, dyp] = tileToCss(tr.x, tr.y);
      ctx.save();
      if (f.visible[tr.y * f.width + tr.x] !== 1) ctx.globalAlpha = 0.5;
      drawHutRoof(ctx, px, py, w * ts, h * ts, ts, k * k * (3 - 2 * k), { x: dxp, y: dyp, dy: tr.dy });
      ctx.restore();
    }
    for (const tr of f.trials ?? []) {
      const idx = tr.y * f.width + tr.x, tl = f.tiles[idx] as Tile;
      const key = -(idx + 1);
      if (tr.id === 'mirror' && f.explored[idx] === 1) this.drawMirrorLight(ctx, f, tr, tileToCss, t, dt);
      if (tr.id === 'flood' && tl === Tile.DeepWater) {
        const v = tr.vault, cells = [[tr.x, tr.y]];
        if (tr.dy) for (let x = v.x; x < v.x + v.w; x++) cells.push([x, tr.y + tr.dy]); else for (let y = v.y; y < v.y + v.h; y++) cells.push([tr.x + tr.dx, y]);
        for (const [x, y] of cells) if (f.visible[y * f.width + x] === 1) drawDeepSwell(ctx, ...tileToCss(x, y), this.tileCssPx, t, x * 7 + y * 3);
        continue;
      }
      if (tl < Tile.Barricade || tl === Tile.Chasm) { this.trialEase.set(key, 1); continue; }
      const up = Math.max(0, (this.trialEase.get(key) ?? 0) - dt / 0.24);
      this.trialEase.set(key, up);
      if (f.explored[idx] !== 1) continue;
      const [px, py] = tileToCss(tr.x, tr.y), ts = this.tileCssPx;
      ctx.save();
      if (f.visible[idx] !== 1) ctx.globalAlpha = 0.42;
      if (tl === Tile.Barricade) {
        const at = `${tr.x},${tr.y}`, sh = this.tileShake.get(at), push = sh && sh.age > 0 ? Math.sin(sh.age * 62) * Math.exp(-sh.age * 13) * ts * 0.09 : 0;
        drawWoodDoor(ctx, px + push * (sh?.dx || 0), py + push * (sh?.dy || 0), ts, this.doorChops.get(at)?.n ?? 3 - (f.doorHp?.[at] ?? 3));
      }
      else if (tl === Tile.FlameGate) drawFlameGate(ctx, px, py, ts, t);
      else if (tl === Tile.EyeGate) {
        // Göz kahramanı izler; kapı inerken kapağı açılır.
        const ex = this.heroVisX - tr.x, ey = this.heroVisY - tr.y, d = Math.hypot(ex, ey) || 1;
        drawEyeGate(ctx, px, py, ts, up * up, Math.min(1, up * 2.5), ex / d, ey / d, t);
      } else {
        drawIronGate(ctx, px, py, ts, up * up);
        if (tr.id === 'mirror') drawCrystal(ctx, px, py, ts, this.trialEase.get(key - 0.25) ?? 0, t);
        else drawGateSign(ctx, px, py, ts, tr.id, up * up, t, tr.order?.[0]);
      }
      ctx.restore();
    }

    for (const b of f.blocks ?? []) {
      const idx = b.y * f.width + b.x, key = `${b.x},${b.y}`, was = this.blockEase.get(key) ?? 1;
      const k = Math.min(1, was < 0 ? Math.min(0.001, was + dt) : was + dt / (b.turns !== undefined ? 0.30 : b.key ? 0.34 : 0.14));
      this.blockEase.set(key, k);
      if (f.explored[idx] !== 1) continue;
      const [px, py] = tileToCss(b.x, b.y), sh = this.tileShake.get(key);
      const push = sh && sh.age > 0 ? Math.sin(sh.age * 62) * Math.exp(-sh.age * 13) * this.tileCssPx * 0.09 : 0;
      const ox = push * (sh?.dx || 0), oy = push * (sh?.dy || 0);
      ctx.save();
      if (f.visible[idx] !== 1) ctx.globalAlpha = 0.42;
      if (f.tiles[idx] === Tile.DoorLocked) {
        if (push) ctx.drawImage(this.floorCacheCanvas, b.x * PIX_TILE, b.y * PIX_TILE, PIX_TILE, PIX_TILE, px + ox, py + oy, this.tileCssPx, this.tileCssPx);
        drawDoorCracks(ctx, px + ox, py + oy, this.tileCssPx, b.hp / b.max);
        if (b.key) drawLockKey(ctx, px + ox, py + oy, this.tileCssPx, b.key.visual, Math.max(0, k));
      } else if (b.turns !== undefined) drawRampart(ctx, px + ox, py + oy, this.tileCssPx, k <= 0.001 ? 0 : 1 - (1 - k) * (1 - k), b.hp / b.max, b.x * 3.1 + b.y * 7.3, b.turns <= 3);
      else drawRubble(ctx, px + ox, py + oy, this.tileCssPx, Math.max(0, k), b.hp / b.max, b.x * 3.1 + b.y * 7.3);
      ctx.restore();
    }
    // Baltayla vurulan tıkanmış kapı: titrer, her vuruşta bir yarık daha açılır
    for (const d of f.oneWayDoors ?? []) {
      const idx = d.y * f.width + d.x, key = `${d.x},${d.y}`, c = this.doorChops.get(key), shut = f.tiles[idx] === Tile.DoorClosed;
      if (f.tiles[idx] === Tile.DoorFrozen) this.doorChops.delete(key);
      if (f.explored[idx] !== 1 || (!shut && !c?.hold)) continue;
      const n = c ? c.n : 3 - Math.min(3, f.doorHp?.[key] ?? 3);
      if (n <= 0 && !this.tileShake.has(key)) continue;
      if (!c && n > 0) this.doorChops.set(key, { n, age: 9 });
      const [px, py] = tileToCss(d.x, d.y), sh = this.tileShake.get(key), ts = this.tileCssPx;
      const push = sh && sh.age > 0 ? Math.sin(sh.age * 62) * Math.exp(-sh.age * 13) * ts * 0.09 : 0, ox = push * (sh?.dx || 0), oy = push * (sh?.dy || 0);
      ctx.save();
      if (f.visible[idx] !== 1) ctx.globalAlpha = 0.42;
      const side = !(f.tiles[idx - 1] === Tile.Wall && f.tiles[idx + 1] === Tile.Wall), L = doorLeaf(side), q = ts / PIX_TILE;
      if (push && shut) ctx.drawImage(this.floorCacheCanvas, d.x * PIX_TILE + L.x, d.y * PIX_TILE + L.y, L.w, L.h, px + ox + L.x * q, py + oy + L.y * q, L.w * q, L.h * q);
      drawDoorGashes(ctx, px + ox, py + oy, ts, n, c ? Math.min(1, c.age / 0.09) : 1, side);
      ctx.restore();
    }
    for (const [key, c] of this.doorChops) {
      c.age += dt;
      if (c.hold !== undefined && (c.hold -= dt) <= 0) this.doorChops.delete(key);
    }
    for (const [key, sh] of this.tileShake) if ((sh.age += dt) > 0.4) this.tileShake.delete(key);
    if (state.hero.pillarPush) {
      const [x, y] = state.hero.pillarPush.split(',').map(Number), [px, py] = tileToCss(x, y), sh = this.tileShake.get(state.hero.pillarPush);
      if (f.tiles[y * f.width + x] === Tile.Pillar && f.explored[y * f.width + x] === 1) drawPillarCrack(ctx, px + (sh && sh.age > 0 ? Math.sin(sh.age * 50) * Math.exp(-sh.age * 10) * 2 : 0), py, this.tileCssPx);
    }
    this.keyOuts = this.keyOuts.filter((q) => {
      q.age += dt;
      const p = q.age / 0.3;
      if (p >= 1) return false;
      const [px, py] = tileToCss(q.x, q.y);
      ctx.save(); ctx.globalAlpha = 1 - p * p; drawLockKey(ctx, px, py, this.tileCssPx, q.visual, 1 - p); ctx.restore();
      return true;
    });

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
        const flew = Math.hypot(dg.recoilX, dg.recoilY) > 0.5;
        if (!dg.pit) this.deathRemnants.push({
          x: dg.x + (flew ? dg.recoilX : 0),
          y: dg.y + (flew ? dg.recoilY : 0),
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
        const lg = dg.lunge ? Math.sin(Math.max(0, Math.min(1, (dg.age - dg.lunge.at) / 0.32)) * Math.PI) : 0;
        drawEntityAt(dg.x + (dg.lunge?.dx ?? 0) * lg, dg.y + (dg.lunge?.dy ?? 0) * lg, (c) =>
          dg.skull ? drawHarunSkull(c, t, dg.roll ?? 0, 0) : drawMonsterCraft(c, dg.kind, t, {
            facing: dg.facing,
            rare: dg.rare,
            late: { ...makeLateView(), bald: dg.rare === 'kel_riza', guard: 1, ...dg.folk, ...(dg.calm ? { guard: 0, turn: dg.calm.turn } : {}) },
            leader: dg.lead,
            awakened: dg.kind === 'statue' || dg.kind === 'duelist' || dg.kind === 'duelist_archer',
          })
        );
      } else if (dg.pit) {
        const a = dg.age - dg.impactTime, go = Math.min(1, a / 0.20), u = Math.max(0, Math.min(1, (a - 0.16) / 0.55));
        drawEntityAt(dg.x + (dg.pit.x - dg.x) * go, dg.y + (dg.pit.y - dg.y) * go, (c) => {
          c.translate(50, 60 + u * u * 34); c.rotate((dg.facing * 1.5) * u); c.scale(1 - 0.82 * u * u, 1 - 0.82 * u * u); c.translate(-50, -60);
          c.globalAlpha *= 1 - u * u;
          if (dg.skull) drawHarunSkull(c, t, u * 6, 0);
          else drawMonsterCraft(c, dg.kind, t, { facing: dg.facing, wobble: 0.5, rare: dg.rare });
        });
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
        const far = Math.hypot(dg.recoilX, dg.recoilY) > 0.5;
        const out = Math.min(1, (dg.age - dg.impactTime) / 0.20);
        const rx = dg.recoilX * (far ? 1 - (1 - out) * (1 - out) : 1 - recFade * 0.55);
        const ry = dg.recoilY * (far ? 1 - (1 - out) * (1 - out) : 1 - recFade * 0.55);
        drawEntityAt(dg.x + rx, dg.y + ry, (c) => {
          if (dg.skull) { c.globalAlpha *= 1 - Math.min(1, dp / 0.25); c.translate(50, 90); c.scale(1 + dp * 1.2, Math.max(0.05, 1 - dp * 3.4)); c.translate(-50, -90); drawHarunSkull(c, t, dg.roll ?? 0, 0); return; }
          if (dg.rare === 'dipsiz') { c.translate(50, 90); c.scale(1.2, 1.2); c.translate(-50, -90); }
          drawMonsterDeath(c, dg.kind, dp, {
            facing: dg.facing, burned: dg.burned, remembered: dg.remembered, rare: dg.rare, leader: dg.lead, calm: !!dg.calm,
            heroGear: dg.kind === 'memory_self' ? this.getHeroVisualGear(state) : undefined,
          });
        });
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
      if (!torch.out && f.visible[torch.y * f.width + torch.x] === 1) visibleLights.push({ x: torch.x + 0.5, y: torch.y + 0.5 });
    }
    for (const sh of f.moonShafts) {
      if (f.visible[sh.y * f.width + sh.x] === 1) visibleLights.push({ x: sh.x + 0.5, y: sh.y + 0.5 });
    }
    for (const p of f.roomProps ?? []) if (p.kind === 'campfire' && !p.used && f.visible[p.y * f.width + p.x] === 1) visibleLights.push({ x: p.x + 0.5, y: p.y + 0.5 });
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

    // Kat sakinleri: tüccar, usta, elçiler ve kafesteki esir. Yaklaşana yumuşakça dönerler
    const folkAt = (x: number, y: number, rest: 1 | -1, draw: (c: CanvasRenderingContext2D, turn: number, near: number) => void): boolean => {
      const i = y * f.width + x;
      if (f.explored[i] !== 1) return false;
      const seen = f.visible[i] === 1, dx = state.hero.x - x, d = Math.max(Math.abs(dx), Math.abs(state.hero.y - y)), key = `${x},${y}`;
      const want = seen && d <= 4 && dx !== 0 ? Math.sign(dx) : 0, v = this.folkView.get(key) ?? { turn: want || rest, near: 0 };
      const to = want || (d > 4 ? rest : Math.sign(v.turn) || rest);
      v.turn = Math.max(-1, Math.min(1, v.turn + (to * dt) / 0.1));
      v.near = Math.max(0, Math.min(1, v.near + (seen && d <= 1 ? dt : -dt) / 0.35));
      this.folkView.set(key, v);
      ctx.save();
      if (!seen) ctx.globalAlpha = 0.45;
      drawEntityAt(x, y, (c) => draw(c, v.turn, v.near));
      ctx.restore();
      return seen;
    };
    const turned = (c: CanvasRenderingContext2D, turn: number): void => { c.translate(50, 0); c.scale((turn < 0 ? -1 : 1) * (0.3 + 0.7 * Math.abs(turn)), 1); c.translate(-50, 0); };
    for (const prop of f.roomProps ?? []) {
      if (prop.used) continue;
      if (prop.kind === 'prisoner') folkAt(prop.x, prop.y, 1, (c, turn, near) => drawCagedPrisoner(c, t + prop.id, near, turn));
      else if (prop.kind === 'clan_envoy' && prop.clan) {
        const side = this.flagSide(f, prop.x, prop.y), clan = prop.clan;
        folkAt(prop.x, prop.y, side, (c, turn) => drawEnvoy(c, 9 / 1.18, 16 / 1.18, 100 / 1.18, clan, t + prop.id, side, turn, side));
      }
    }
    if (f.merchant) {
      const { x, y } = f.merchant;
      const mVis = folkAt(x, y, 1, (c, turn, near) => { drawStallRug(c, t, 0); turned(c, turn); drawMerchantFigure(c, t, { ...NPC_CALM, near }); });
      if (mVis) {
        const [mx, my] = tileToCss(x + 0.5, y - 0.2);
        ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b12';
        ctx.fillText('TÜCCAR', mx + 1, my + 1);
        ctx.fillStyle = '#ffe082';
        ctx.fillText('TÜCCAR', mx, my);
        ctx.textAlign = 'left';
      }
    }

    // Savaşçı Usta NPC (inside Weapon Master Hut!)
    if (f.weaponMaster && f.explored[f.weaponMaster.y * f.width + f.weaponMaster.x] === 1) {
      const wm = f.weaponMaster;
      ctx.save();
      if (this.masterDrill && (this.masterDrill.age += dt) >= SKILL_TIMING[this.masterDrill.id].dur) this.masterDrill = null;
      const drill = this.masterDrill;
      const wVis = folkAt(wm.x, wm.y, 1, (c, turn) => { if (!drill) turned(c, turn); drawWeaponMasterCraft(c, t, drill ? { id: drill.id, p: drill.age / SKILL_TIMING[drill.id].dur, facing: drill.facing } : undefined); });
      if (wVis) {
        const [wx, wy] = tileToCss(wm.x + 0.5, wm.y - 0.2);
        const hasSword = state.hero.inventory.some((i) => !!i.isQuestMithrilSword);
        const tag = wm.questCompleted
          ? (wm.taughtSkillId ? 'USTA' : 'USTA · EĞİTİM!')
          : hasSword
            ? 'USTA · TESLİM!'
            : wm.questAccepted
              ? 'USTA (?)'
              : 'USTA (!)';
        ctx.font = '800 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#090b12';
        ctx.fillText(tag, wx + 1, wy + 1);
        ctx.fillStyle = hasSword || (wm.questCompleted && !wm.taughtSkillId) ? '#7ef4ff' : '#ffd470';
        ctx.fillText(tag, wx, wy);
        ctx.textAlign = 'left';
      }
      ctx.restore();
    }

    // Visible Monsters (feet planted on tile — displayed HP/status/position wait for projectile/attack impact!)
    const eqWeapon = state.hero.inventory.find((i) => i.id === state.hero.equipment.weapon);
    const heroDmgType = eqWeapon?.dmgType ?? null;
    const pendingSpeechBubbles: Array<{ ex: number; ey: number; angryTurns: number }> = [];
    this.drawStanding(ctx, state, tileToCss, t, true);
    for (const e of state.enemies) {
      if (e.hp <= 0 || f.visible[e.y * f.width + e.x] !== 1) continue;
      const v = this.enemyVis.get(e.id) ?? this.makeEnemyVis(e);
      v.remembered = e.rememberedHit;
      if (e.kind === 'clan_shade') {
        // Duman gövdeyi örtünce fedai silinir, yerinde yalnız hafif bir titreşim kalır
        const key = -e.id - 0.75, under = e.submerged && v.calmFor <= 0, was = this.trialEase.get(key) ?? (under ? 1 : 0), k = under ? Math.min(1, was + dt / 0.22) : 0;
        this.trialEase.set(key, k);
        if (k >= 1) {
          drawVeilRipple(ctx, ...tileToCss(e.x, e.y), this.tileCssPx, t, Math.hypot(e.x - state.hero.x, e.y - state.hero.y) <= 3.2 ? 1 : 0.28);
          continue;
        }
      }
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
      let vortexLift = 0;
      for (const vx of f.vortices ?? []) {
        const d = Math.max(Math.abs(v.x - vx.cx), Math.abs(v.y - vx.cy));
        const open = Math.min(1, Math.max(0, (this.fieldAge.get(vx.id) ?? 0) / 0.35));
        if (d < 1.5 && e.kind !== 'dummy') vortexLift = Math.max(vortexLift, open * (1.5 - d) / 1.5);
      }
      const wpLift = (v.prison > 0 ? (-0.22 + Math.sin(t * 4.2 + e.id) * 0.05) * v.prison : 0)
        - vortexLift * (0.24 + 0.05 * Math.sin(t * 5.4 + e.id));
      if ((v.skullWait ?? 0) > 0) { v.skullWait! -= rawDt; continue; }
      if (v.rise < 0 && e.rare !== 'harun') continue; // hizmetkar henüz gölgeden çıkmadı
      const statusLive = v.holdStatusTimer <= 0;
      const drawRecX = (e.kind === 'dummy' ? 0 : v.recoilX) + stackOffX;
      const airK = this.films.lift(e.id, (e.floatTurns ?? 0) > 0, dt);
      const drawRecY = (e.kind === 'dummy' ? 0 : v.recoilY) + wpLift - liftOffset(airK, t, e.id, (e.floatTurns ?? 0) === 1);
      if (airK > 0) { const [ux, uy] = tileToCss(v.x + 0.5, v.y + 0.86); drawUpdraft(ctx, ux, uy, this.tileCssPx, t + e.id, airK); }
      const isAlly = !!(e.dominatedByHero || e.summonedServant || (e.allyTurns && e.allyTurns > 0));
      if (isAlly && statusLive && v.rise >= 0.30) {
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
      } else if (e.isMithrilCarrier || e.isShrineLeader || e.magicImmune) {
        const [ax, ay] = tileToCss(v.x + drawRecX, v.y + v.recoilY);
        const ts = this.tileCssPx;
        ctx.save();
        ctx.strokeStyle = e.isMithrilCarrier
          ? 'rgba(130, 232, 255, 0.92)'
          : e.isShrineLeader
            ? 'rgba(255, 206, 92, 0.92)'
            : 'rgba(176, 118, 255, 0.78)';
        ctx.lineWidth = e.isMithrilCarrier || e.isShrineLeader ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.ellipse(ax + ts * 0.5, ay + ts * 0.84, ts * 0.38, ts * 0.15, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawDirectionalShadow(v.x + drawRecX, v.y + (e.kind === 'dummy' ? 0 : v.recoilY), e.kind === 'chain_warden' ? 1.42 : e.kind === 'warden' ? 1.25 : e.kind === 'cistern_crab' ? 1.2 : e.kind === 'rat' ? 0.78 : e.kind === 'crypt_bat' || e.kind === 'moon_moth' ? 0.62 : 1);
      drawEntityAt(v.x + drawRecX + angerShakeX, v.y + drawRecY, (c) => {
        if (e.skullTurns || (e.rare === 'harun' && v.rise < 0)) {
          // Gövde dağılana kadar iskelet, sonra yuvarlanan kafatası
          v.roll = (v.roll ?? 0) + (e.x + e.y * 0.3 - v.x - v.y * 0.3) * dt * 34;
          const go = Math.min(1, Math.hypot(e.x - v.x, e.y - v.y));
          if (v.flash > 0) drawWithSilhouetteFlash(c, (q) => drawHarunSkull(q, t, v.roll!, 0), 0.5); else drawHarunSkull(c, t, v.roll, Math.abs(Math.sin(t * 13)) * 9 * go);
          return;
        }
        if (e.rare === 'dipsiz') { const chew = e.skillCd ? Math.sin(t * 11) * 0.05 : 0; c.translate(50, 90); c.scale(1.2 + chew, 1.2 - chew); c.translate(-50, -90); }
        if (v.rise < 9) {
          // Gölgeden yükselme: ayak çizgisinin altı görünmez
          const up = 1 - Math.pow(1 - Math.min(1, v.rise / 0.42), 2);
          c.beginPath(); c.rect(-40, -60, 180, 148); c.clip();
          c.translate(0, (1 - up) * 82);
        }
        if (airK > 0) { c.translate(50, 60); c.rotate(Math.sin(t * 2.3 + e.id * 1.7) * 0.20 * airK); c.translate(-50, -60); }
        if (vortexLift > 0) { c.translate(50, 60); c.rotate(Math.sin(t * 4.6 + e.id * 1.7) * 0.22 * vortexLift); c.translate(-50, -60); }
        poseMood(c, v.mood, t, e.id, e.facing ?? 1, mWalkPhase);
        if (v.react) this.applyReact(c, v.react, e.facing ?? 1);
        if (Math.abs(v.squashX - 1) > 0.01 || Math.abs(v.squashY - 1) > 0.01) {
          c.translate(50, 90);
          c.scale(v.squashX, v.squashY);
          c.translate(-50, -90);
        }
        drawMonsterCraft(c, e.kind, t, {
          flash: v.flash > 0,
          charging: e.charging && v.calmFor <= 0,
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
          shell: (e.shellTurns ?? 0) > 0 || !!e.guardUp,
          leader: !!e.clanRole || (!!e.clan && !!e.dominatedByHero),
          remembered: e.rememberedHit,
          late: v.late,
          rare: e.rare,
          solid: e.kind === 'wraith' ? this.fleshEase(e, state.turn, dt) : undefined,
          belly: e.swallowed?.map((it) => it.visual),
          heroGear: e.kind === 'memory_self' ? this.getHeroVisualGear(state) : undefined,
        });
      });
      if (v.late.web > 0) drawWebWrap(ctx, ...tileToCss(v.x + drawRecX, v.y + drawRecY), this.tileCssPx, v.late.web, t);

      const [ex, ey] = tileToCss(v.x + drawRecX + angerShakeX, v.y + drawRecY);
      drawEntityStatusOverlay(ex, ey, v.shownBurn, v.shownChill, v.shownFrozen, v.freezeRise);

      // New Elemental & Control Status Overlays on Enemy!
      {
        const ts = this.tileCssPx;
        // 0. Enemy Bleed droplets (Balta — Derin Yarık) & Shrine/Carrier badges!
        if ((e.bleedTurns ?? 0) > 0 && statusLive) {
          ctx.save();
          ctx.fillStyle = '#e8344c';
          for (let b = 0; b < 3; b++) {
            const fall = ((t * 2.2 + b * 0.37) % 1);
            const bx = ex + ts * (0.28 + b * 0.22);
            const by = ey + ts * (0.35 + fall * 0.45);
            ctx.beginPath();
            ctx.arc(bx, by, Math.max(1.5, ts * 0.045), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }
        if ((e.poisonTurns ?? 0) > 0 && statusLive) drawPoisonOverlay(ctx, ex, ey, ts, t, e.id);
        if (e.carriesKey && statusLive) {
          // Belinde asılı anahtar: yürürken sallanır.
          const ks = ts * 0.52;
          ctx.save();
          ctx.translate(ex + ts * 0.74, ey + ts * 0.46);
          ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(0, -ts * 0.07); ctx.lineTo(0, 0); ctx.stroke();
          ctx.rotate(Math.sin(t * 2.6 + e.id) * 0.16 - 0.78);
          ctx.translate(-ks * 0.72, -ks * 0.28);
          drawItemIcon(ctx, e.carriesKey === 'gold' ? 'key_gold' : e.carriesKey === 'diamond' ? 'key_diamond' : 'key_shard_1', ks);
          ctx.restore();
        }
        if (e.isShrineLeader) {
          ctx.save();
          const cx = ex + ts * 0.5;
          const cy = ey - ts * 0.04;
          ctx.fillStyle = '#ffd452';
          ctx.strokeStyle = '#180d04';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(cx - 7, cy + 3); ctx.lineTo(cx - 6, cy - 4); ctx.lineTo(cx - 2, cy);
          ctx.lineTo(cx, cy - 6); ctx.lineTo(cx + 2, cy); ctx.lineTo(cx + 6, cy - 4);
          ctx.lineTo(cx + 7, cy + 3); ctx.closePath();
          ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        // 1. SU HAPSİ: Translucent shimmering floating Water Bubble encasing the lifted enemy!
        if (v.prison > 0.02) {
          ctx.save();
          const bcx = ex + ts * 0.5;
          const bcy = ey + ts * (0.90 - 0.42 * v.prison);
          const brad = Math.max(1, (ts * 0.52 + Math.sin(t * 5 + e.id) * 1.4) * v.prison);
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
        if ((e.wetTurns ?? 0) > 0 && (e.waterPrisonTurns ?? 0) <= 0 && statusLive && !isWaterMaterial(f.tiles[e.y * f.width + e.x] as Tile)) {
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
        if (e.corroded && statusLive) drawCorrosion(ctx, ex, ey, this.tileCssPx, t, e.id);
        // 3. ŞAŞKINLIK (CONFUSED): Orbiting golden stars + floating '?' glyphs over head!
        if ((e.confusedTurns ?? 0) > 0 && statusLive) {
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
        if ((e.blindTurns ?? 0) > 0 && statusLive) {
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
        if ((e.slowedTurns ?? 0) > 0 && statusLive) {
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

      drawMoodSigns(ctx, v.mood, ex, ey, this.tileCssPx, t, e.id, e.facing ?? 1, LOW_HEAD.has(e.kind));
      if ((e.pinTurns ?? 0) > 0 && statusLive) drawPinnedFoot(ctx, ex, ey, this.tileCssPx, t);
      if ((e.sunderTurns ?? 0) > 0 && statusLive) drawBrokenShield(ctx, ex, ey - 2, 5.4);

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
      } else if ((e.searchTurns ?? 0) > 0) {
        v.searchEase = Math.min(1, (v.searchEase ?? 0) + dt / 0.18);
        drawSearchMark(ctx, ex + this.tileCssPx / 2, ey - 6, v.searchEase, t);
      } else if (e.charging && v.calmFor <= 0) {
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
      // Bilinen zaaf ya da direnç: eldeki silahın hasar türüne göre
      const known = heroDmgType ? state.discoveredAffinities?.[e.kind]?.[heroDmgType] : undefined;
      if (known !== undefined && known !== 1 && !isAlly && e.kind !== 'dummy' && e.state !== 'sleeping') {
        const up = known > 1;
        const mx = ex + this.tileCssPx + 1, my = ey - 2;
        ctx.fillStyle = up ? '#ffa03a' : '#9fb0c9';
        ctx.strokeStyle = '#05070e'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(mx - 4, my + (up ? 3 : -3)); ctx.lineTo(mx + 4, my + (up ? 3 : -3)); ctx.lineTo(mx, my + (up ? -4 : 4));
        ctx.closePath(); ctx.stroke(); ctx.fill();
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
      const whirlC = this.whirlOn ? tileToCss(this.heroVisX + 0.5, this.heroVisY + 0.62) : null;
      const whirlK = !whirlC ? 0 : this.whirlSpin && this.whirlSpin.delay <= 0 ? 1 : 0.12;
      if (whirlC && this.whirlAge > 0.11) drawWhirlSweep(ctx, whirlC[0], whirlC[1], this.tileCssPx, this.whirlPhi, whirlK, false, state.hero.facing === -1 ? -1 : 1);
      const heroGear = this.getHeroVisualGear(state);
      let atkPhase = 0;
      let lungeX = 0, lungeY = 0;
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
          const an = this.heroAttackAnim, ct = an.contact;
          if (ct) {
            atkPhase = an.age < ct.at ? (an.age / ct.at) * ct.phase : ct.phase + (1 - ct.phase) * Math.min(1, (an.age - ct.at) / (an.duration - ct.at));
            const k = an.age < ct.at ? Math.pow(an.age / ct.at, 2) : 1 - Math.min(1, (an.age - ct.at) / (an.duration - ct.at));
            lungeX = an.dx * 0.62 * k; lungeY = an.dy * 0.50 * k;
          } else atkPhase = rawP;
        }
      }
      const [skX, skY] = this.skillOffset();
      const skill = this.heroSkill && this.heroSkill.delay <= 0 ? this.heroSkill : null;
      const stepping = skill?.id === 'spear' && skill.reach > 0.3 && (skill.age < 0.20 || skill.age > 0.34);
      const walkFrame: 0 | 1 | 2 = stepping ? (Math.floor(skill.age / 0.09) % 2 === 0 ? 1 : 2) : this.heroWalkTimer > 0 ? (this.heroStepToggle as 1 | 2) : 0;
      const airK = this.films.lift(-1, (state.hero.floatTurns ?? 0) > 0, dt), airY = liftOffset(airK, t, 0, (state.hero.floatTurns ?? 0) <= 3 && airK > 0.9);
      const heroX = this.heroVisX + this.heroRecoilX + skX + lungeX, groundY = this.heroVisY + this.heroRecoilY + skY + lungeY, heroY = groundY - airY;
      const overPit = f.tiles[Math.round(this.heroVisY) * f.width + Math.round(this.heroVisX)] === Tile.Chasm;
      const pull = Math.max(-1, Math.min(1, (state.hero.x - this.heroVisX) * 1.5)) * (state.hero.facing ?? 1);
      this.glideLean += ((airK > 0 ? pull : 0) - this.glideLean) * Math.min(1, dt * (Math.abs(pull) > Math.abs(this.glideLean) ? 9 : 3.6));
      const interPhase = this.heroInteractTimer > 0 ? 1 - this.heroInteractTimer / 0.24 : 0;
      const searchPhase = this.heroSearchTimer > 0 ? 1 - this.heroSearchTimer / 0.56 : 0;
      const bowPhase = this.heroBowTimer > 0 ? 1 - this.heroBowTimer / this.heroBowDur : 0;

      const breathOffset = this.heroBreathTimer > 0
        ? -Math.sin((1 - this.heroBreathTimer / 0.42) * Math.PI) * 0.045
        : 0;
      const stairsDescP = this.stairsIris?.mode === 'descend' && !this.heroFall
        ? Math.min(1, this.stairsIris.age / this.stairsIris.duration)
        : 0;
      const heroStunSway = (state.hero.stunTurns ?? 0) > 0 ? Math.sin(t * 7.5) * 0.075 : 0;

      if (stairsDescP < 0.32 && !overPit) drawDirectionalShadow(heroX, groundY, Math.max(0, 1 - stairsDescP * 3.1) * (1 - 0.35 * airK));
      if (airK > 0 && !this.heroFall) { const [ux, uy] = tileToCss(heroX + 0.5, groundY + 0.86); drawUpdraft(ctx, ux, uy, this.tileCssPx, t, airK); }
      const fallP = this.heroFall ? Math.min(1, (this.heroFall.age += dt) / this.heroFall.dur) : 0;
      for (const g of this.dashGhosts) {
        g.age += dt;
        if (g.age >= 0.26 || Math.hypot(g.x - this.heroVisX, g.y - this.heroVisY) < 0.25) continue;
        ctx.save();
        ctx.globalAlpha = 0.24 * (1 - g.age / 0.26);
        drawEntityAt(g.x, g.y, (c) => drawHeroModular(c, heroGear, t, { facing: g.facing, walkFrame: g.frame }));
        ctx.restore();
      }
      this.dashGhosts = this.dashGhosts.filter((g) => g.age < 0.26);
      // Hızlı kaymada arkada soluk iz kalır
      if (this.heroPath?.ghosts && this.heroPath.delay <= 0) {
        const hp2 = this.heroPath;
        for (const [back, a] of [[0.42, 0.14], [0.22, 0.26]] as Array<[number, number]>) {
          const u = Math.max(0, hp2.age / hp2.dur - back), inv = 1 - u;
          ctx.save();
          ctx.globalAlpha = a;
          drawEntityAt(inv * inv * hp2.x0 + 2 * inv * u * hp2.mx + u * u * hp2.x1, inv * inv * hp2.y0 + 2 * inv * u * hp2.my + u * u * hp2.y1, (c) =>
            drawHeroModular(c, heroGear, t, { facing: hp2.facing, skill: skill ? { id: skill.id, age: skill.age, dx: hp2.facing, dy: 0 } : undefined }));
          ctx.restore();
        }
      }
      const golemA = this.golemAnim && this.golemAnim.delay <= 0 ? this.golemAnim.age : null;
      const golemNow = this.golemLinger > 0 || (!!state.hero.golemForm && !this.golemAnim);
      const paintHero = (c: CanvasRenderingContext2D, asGolem: boolean) => {
        if (this.heroReact) this.applyReact(c, this.heroReact, state.hero.facing ?? 1);
        if (fallP > 0) {
          // Önce boşlukta asılı kalır, sonra dönerek küçülür.
          const u = Math.max(0, (fallP - 0.16) / 0.84), q = u * u;
          c.translate(50, 60 - Math.sin(Math.min(1, fallP / 0.16) * Math.PI) * 4 + q * 30); c.rotate((state.hero.facing ?? 1) * 1.7 * q); c.scale(1 - 0.84 * q, 1 - 0.84 * q); c.translate(-50, -60);
          c.globalAlpha *= Math.max(0, 1 - q * q);
        }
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
        const heroDrawFacing: 1 | -1 = this.heroPath && this.heroPath.delay <= 0.02 ? this.heroPath.facing : activeChestHeroDir && activeChestHeroDir.dx !== 0
          ? (activeChestHeroDir.dx > 0 ? 1 : -1)
          : (state.hero.facing ?? 1);
        const heroInLightZone = (f.lightZones ?? []).some(
          (z) => state.hero.x >= z.cx - 1 && state.hero.x <= z.cx + 2 && state.hero.y >= z.cy - 1 && state.hero.y <= z.cy + 2 && hasLineOfSight(f, z.cx, z.cy, state.hero.x, state.hero.y)
        );
        // Yoğunlaşırken eller hazırlık duruşunda bekler, güç arttıkça titrer; büyü çıkınca hareket oradan sürer.
        const cv = this.castView;
        const ca = this.heroCastAnim;
        const castRunning = ca !== null && ca.delay <= 0;
        const holdSpell = cv && !castRunning && !skill ? cv.cast.spellId : undefined;
        const holdSkill: SkillAnimId | null = holdSpell === 'boulder_kick' ? 'kick' : holdSpell === 'thunder_dash' ? 'dash' : null;
        const tremble = cv ? Math.sin(t * 34) * 0.006 * cv.prog : 0;
        const holdIn = cv ? Math.min(1, cv.age / 0.24) : 0;
        const activeCastOpt = castRunning
          ? { phase: Math.max(0.001, Math.min(1, ca.age / ca.duration)), element: ca.element, spellId: ca.spellId }
          : cv && holdSpell && !holdSkill
            ? { phase: Math.max(0.001, (getCastHold(holdSpell) / getCastTiming(holdSpell).dur) * holdIn * (2 - holdIn) + (holdSpell === 'cyclone_vortex' ? Math.sin(t * 5) * 0.10 * holdIn : 0) + tremble), element: cv.cast.element, spellId: holdSpell }
            : undefined;
        const skillOpt = this.whirlOn
          ? { id: 'whirl' as SkillAnimId, age: this.whirlAge, dx: heroDrawFacing, dy: 0, phi: this.whirlPhi }
          : skill
            ? { id: skill.id, age: skill.age, dx: skill.dx, dy: skill.dy }
            : cv && holdSkill
              ? { id: holdSkill, age: (SKILL_HOLD[holdSpell ?? ''] ?? 0.06) * holdIn + tremble, dx: (cv.cast.dirX ?? cv.cast.targetX - state.hero.x) || heroDrawFacing, dy: 0 }
              : undefined;
        // Golem gövdesi beceri pozunu taşımaz: aynı anda yumruğunu indirir
        const golemSmash = asGolem && atkPhase === 0 && (skill || castRunning)
          ? Math.min(1, skill ? skill.age / SKILL_TIMING[skill.id].dur : (ca?.age ?? 0) / (ca?.duration ?? 1)) : atkPhase;
        drawHeroModular(c, heroGear, t, {
          flash: this.heroFlashTimer > 0,
          invisible: state.hero.invisibleTurns > 0,
          facing: heroDrawFacing,
          walkFrame,
          glide: airK > 0 ? { k: airK, lean: this.glideLean } : undefined,
          attackPhase: golemSmash,
          spearThrust,
          interactPhase: interPhase,
          chestOpenPhase: activeChestHeroPhase,
          chestOpenDir: activeChestHeroDir,
          searchPhase,
          bowPhase,
          stairsPhase: stairsDescP,
          castSpell: activeCastOpt,
          skill: skillOpt,
          sheath: this.heroSheath,
          golemForm: asGolem,
          golem: asGolem ? this.golemPose(state) : undefined,
          electricWeapon: (state.hero.electricWeaponTurns ?? 0) > 0,
          radiantWeapon: heroInLightZone,
        });
      };
      const [auraX, auraY] = tileToCss(heroX, heroY), auraTs = this.tileCssPx;
      drawEmberFeet(ctx, auraX, auraY, auraTs, t, this.emberEase, false);
      drawWindWall(ctx, auraX + auraTs / 2, auraY + auraTs * 0.45, auraTs, t, this.windEase, false);
      drawEntityAt(heroX, heroY + breathOffset, (c) => paintHero(c, golemNow));
      drawEmberFeet(ctx, auraX, auraY, auraTs, t, this.emberEase, true);
      drawWindWall(ctx, auraX + auraTs / 2, auraY + auraTs * 0.45, auraTs, t, this.windEase, true);
      if (golemA !== null) {
        // Taş, ayaktan başa kapanır
        drawEntityAt(heroX, heroY, (c) => {
          const y = golemRevealY(golemA);
          c.beginPath(); c.rect(-30, y, 160, 130 - y); c.clip();
          paintHero(c, true);
        });
      }
      if (whirlC && this.whirlAge > 0.11) drawWhirlSweep(ctx, whirlC[0], whirlC[1], this.tileCssPx, this.whirlPhi, whirlK, true, state.hero.facing === -1 ? -1 : 1);
      const [hex, hey] = tileToCss(heroX, heroY);
      this.hideEase = Math.max(0, Math.min(1, this.hideEase + (state.hero.hidden ? dt / 0.22 : -dt / 0.16)));
      drawHideGrass(ctx, hex, hey, this.tileCssPx, this.hideEase, t);
      drawEntityStatusOverlay(hex, hey, state.hero.burnTurns ?? 0, state.hero.chillTurns ?? 0, state.hero.frozenTurns ?? 0);
      if ((state.hero.wetTurns ?? 0) > 0 && !isWaterMaterial(f.tiles[state.hero.y * f.width + state.hero.x] as Tile)) drawDrips(ctx, hex, hey, this.tileCssPx, t, 1);
      if ((state.hero.acidTurns ?? 0) > 0) drawCorrosion(ctx, hex, hey, this.tileCssPx, t, 1);
      if (this.castView && this.castView.release === null) {
        const ts = this.tileCssPx;
        const pct = Math.max(0.06, this.castView.prog);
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
      const hw = this.heroWeb, inWeb = !!state.hero.webbed && (state.hero.rootTurns ?? 0) > 0;
      if (hw.wait > 0) hw.wait -= dt; else hw.k = Math.max(0, Math.min(1, hw.k + (inWeb ? dt / 0.18 : -dt / 0.24)));
      if (hw.k > 0) drawWebWrap(ctx, hex, hey, this.tileCssPx, hw.k, t);
      if ((state.hero.rootTurns ?? 0) > 0 && !inWeb) {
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

    this.drawStanding(ctx, state, tileToCss, t, false);

    // Tüccarın şişesinin ineceği yer: belirir, şişe inene kadar durur, söner
    for (const [id, m] of this.flaskAims) {
      const dying = this.dyingGhosts.find((g) => g.id === id);
      m.hold = dying ? dying.impactTime - dying.age : state.enemies.some((q) => q.id === id) ? m.hold - dt : 0;
      m.k = Math.min(1, m.k + (m.hold > 0 ? dt / 0.32 : -dt / 0.16));
      if (m.k <= 0) { this.flaskAims.delete(id); continue; }
      const arms = m.el !== 'fire' ? [] : ([[1, 0], [-1, 0], [0, 1], [0, -1]] as Array<[number, number]>).filter(([dx, dy]) => isWalkableTile(f.tiles[(m.y + dy) * f.width + m.x + dx] as Tile));
      drawFlaskAim(ctx, ...tileToCss(m.x, m.y), this.tileCssPx, m.el, t, m.k, arms);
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
      if (e.kind === 'clan_adept' && e.charging && !this.enemyVis.get(e.id)?.calmFor && e.aimTargetX !== undefined && e.aimTargetY !== undefined) {
        const key = -e.id - 0.5, k = Math.min(1, (this.trialEase.get(key) ?? 0) + dt / 0.28);
        this.trialEase.set(key, k);
        const [cx, cy] = tileToCss(e.aimTargetX + 0.5, e.aimTargetY + 0.5);
        drawAimSeal(ctx, cx, cy, this.tileCssPx, t, e.magicElement ?? 'fire', k, e.clanRole === 'leader');
      } else if (e.kind === 'clan_adept') this.trialEase.delete(-e.id - 0.5);
      if (e.kind === 'merchant' && e.charging && e.aimTargetX !== undefined && e.aimTargetY !== undefined && !this.enemyVis.get(e.id)?.calmFor && (this.enemyVis.get(e.id)?.late.wait ?? 0) <= 0) {
        this.flaskAims.set(e.id, { x: e.aimTargetX, y: e.aimTargetY, el: e.flask ?? 'fire', k: this.flaskAims.get(e.id)?.k ?? 0, hold: 0.05 });
      }
      // Örücü: ağın ineceği karede ipler belirir. Örs: metalden örse demir tozu akar.
      if (e.kind === 'silver_weaver') {
        const key = -e.id - 0.75, on = e.charging && e.aimTargetX !== undefined && e.aimTargetY !== undefined, k = Math.max(0, Math.min(1, (this.trialEase.get(key) ?? 0) + (on ? dt / 0.34 : -dt / 0.12)));
        this.trialEase.set(key, k);
        if (on && k > 0) {
          const [wx, wy] = tileToCss(e.aimTargetX!, e.aimTargetY!), s = this.tileCssPx, pulse = 0.5 + 0.5 * Math.sin(t * 9);
          ctx.save();
          ctx.globalAlpha = k * (0.5 + 0.2 * pulse); drawWeb(ctx, wx, wy, s, e.aimTargetX! * 7.3 + e.aimTargetY! * 3.1, 0.55 + 0.1 * pulse, t);
          ctx.globalAlpha = k * (0.65 + 0.3 * pulse); ctx.strokeStyle = '#ff8fa3'; ctx.lineWidth = Math.max(1.6, s * 0.045); ctx.lineCap = 'round';
          const g = s * (0.05 + 0.05 * pulse), q = s * 0.2;
          for (const [cx, cy, ox, oy] of [[g, g, 1, 1], [s - g, g, -1, 1], [g, s - g, 1, -1], [s - g, s - g, -1, -1]]) { ctx.beginPath(); ctx.moveTo(wx + cx + ox * q, wy + cy); ctx.lineTo(wx + cx, wy + cy); ctx.lineTo(wx + cx, wy + cy + oy * q); ctx.stroke(); }
          ctx.restore();
        }
      }
      if (e.kind === 'lode_anvil') {
        const k = this.enemyVis.get(e.id)?.late.charge ?? 0;
        if (k > 0) fxMagnetPull(this.heroVisX, this.heroVisY, e.x, e.y).draw(ctx, tileToCss, this.tileCssPx, 0.24 * k, 0, t * 0.6);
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

    // 23. Taş Kapanı: dört kaya bloğu sırayla zemini yarıp içe doğru kapanır, tutar, ufalanıp yere çöker.
    for (let i = this.earthTraps.length - 1; i >= 0; i--) {
      const et = this.earthTraps[i];
      et.age += dt;
      if (et.age >= et.duration) { this.earthTraps.splice(i, 1); continue; }
      const [ex, ey] = tileToCss(et.x, et.y);
      const ts = this.tileCssPx;
      const left = et.duration - et.age;
      const sinkT = Math.min(1, left / 0.26);
      ctx.save();
      for (let k = 0; k < STONE_BLOCKS.length; k++) {
        const b = STONE_BLOCKS[k];
        const a = et.age - b.delay;
        if (a <= 0) continue;
        const u = Math.min(1, a / 0.11);
        const over = a < 0.2 ? Math.sin(Math.min(1, a / 0.2) * Math.PI) * 0.12 : 0;
        const rise = (1 - (1 - u) * (1 - u) + over) * sinkT * sinkT;
        const bx = ex + ts * b.x, by = ey + ts * b.y;
        const hw = ts * b.w, fh = ts * b.h * rise;
        // Yarılan zemin: bloğun dibindeki koyu yarık ve iki kısa çatlak
        ctx.globalAlpha = Math.min(1, u * 1.4) * Math.min(1, left / 0.12);
        ctx.fillStyle = 'rgba(12, 9, 7, 0.7)';
        ctx.beginPath(); ctx.ellipse(bx, by, hw * 1.35, hw * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = 'rgba(12, 9, 7, 0.6)'; ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(bx - hw * 1.2, by); ctx.lineTo(bx - hw * 1.7, by + hw * 0.3); ctx.lineTo(bx - hw * 2.1, by + hw * 0.2);
        ctx.moveTo(bx + hw * 1.2, by); ctx.lineTo(bx + hw * 1.6, by - hw * 0.3); ctx.lineTo(bx + hw * 2, by - hw * 0.1);
        ctx.stroke();
        if (rise > 0.03) {
          // Üç yüzlü kaya: kırık üst yüz (açık), sol yüz (orta), sağ yüz (koyu); içe doğru yatık
          const lx = ts * b.lean * rise;
          const top = by - fh;
          const pL: [number, number] = [bx - hw * 0.72 + lx, top + fh * 0.16];
          const pT: [number, number] = [bx - hw * 0.1 + lx, top];
          const pR: [number, number] = [bx + hw * 0.62 + lx, top + fh * 0.1];
          const pM: [number, number] = [bx + hw * 0.12 + lx * 0.9, top + fh * 0.27];
          const mL: [number, number] = [bx - hw * 1.02 + lx * 0.4, by - fh * 0.42];
          const mR: [number, number] = [bx + hw * 0.96 + lx * 0.4, by - fh * 0.5];
          const poly = (pts: Array<[number, number]>, col: string) => {
            ctx.fillStyle = col; ctx.beginPath();
            pts.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.closePath(); ctx.fill();
          };
          const foot: [number, number] = [bx + hw * 0.05, by + hw * 0.28];
          ctx.globalAlpha = Math.min(1, left / 0.08);
          poly([pL, pT, pR, mR, [bx + hw, by], foot, [bx - hw, by], mL], '#6f675d');
          poly([pM, pR, mR, [bx + hw, by], foot], '#4b453f');
          poly([pL, pT, pR, pM], '#a39a8a');
          ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = Math.max(1.4, ts * 0.036); ctx.lineJoin = 'round';
          ctx.beginPath();
          [pL, pT, pR, mR, [bx + hw, by] as [number, number], foot, [bx - hw, by] as [number, number], mL].forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
          ctx.closePath(); ctx.stroke();
          // Yüzeydeki kırık çizgisi
          ctx.strokeStyle = 'rgba(29, 26, 23, 0.65)'; ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx - hw * 0.5 + lx * 0.7, by - fh * 0.62); ctx.lineTo(bx - hw * 0.2 + lx * 0.5, by - fh * 0.44);
          ctx.lineTo(bx - hw * 0.42 + lx * 0.2, by - fh * 0.2);
          ctx.stroke();
        }
        // Yerden sıçrayan ufak taşlar ve çökerken düşen kırıntı
        const chip = a < 0.3 ? a / 0.3 : left < 0.24 ? 1 - left / 0.24 : -1;
        if (chip >= 0) {
          ctx.globalAlpha = 1 - chip * chip;
          ctx.fillStyle = '#8b8172';
          for (let c = 0; c < 3; c++) {
            const dir = (c - 1) * 0.9 + (b.lean > 0 ? -0.4 : 0.4);
            const s = Math.max(2, ts * (0.05 + 0.015 * c));
            ctx.fillRect(bx + dir * ts * 0.26 * chip, by - Math.sin(chip * Math.PI) * ts * (0.2 + 0.05 * c), s, s);
          }
        }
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

    this.drawTopEffects(ctx, state, tileToCss, t);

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

    // Flying Arrows, Elemental Spell Projectiles & thrown bones!
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.age += dt;
      if (pr.age >= pr.duration) { this.projectiles.splice(i, 1); continue; }
      if (pr.age < 0) continue;
      const p = pr.age / pr.duration;
      const [x1, y1] = tileToCss(pr.x1, pr.y1);
      const [x2, y2] = tileToCss(pr.x2, pr.y2);
      const [bx, by] = pr.bend ? tileToCss(pr.bend.x, pr.bend.y) : [(x1 + x2) / 2, (y1 + y2) / 2], v = 1 - p;
      const cx = v * v * x1 + 2 * v * p * bx + p * p * x2;
      const cy = v * v * y1 + 2 * v * p * by + p * p * y2;
      const ang = Math.atan2(v * (by - y1) + p * (y2 - by), v * (bx - x1) + p * (x2 - bx));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      if (pr.kind === 'arrow') {
        // Subtle aerodynamic slipstream trail + IDENTICAL handcrafted arrow/bolt graphic as on the hero's bow!
        ctx.strokeStyle = 'rgba(235, 244, 255, 0.32)';
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(-10, 0); ctx.stroke();
        drawArrowGraphic(ctx, pr.isBolt ? 24 : 31, pr.quality ?? -1, !!pr.isBolt, pr.tintColor);
      } else if (pr.kind === 'bone') {
        // Dönerek savrulan kemik
        ctx.rotate(p * 11 + i);
        ctx.strokeStyle = '#4a4436'; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
        ctx.strokeStyle = pr.color; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
        ctx.fillStyle = pr.color;
        for (const [kx, ky] of [[-6, -1.6], [-6, 1.6], [6, -1.6], [6, 1.6]]) { ctx.beginPath(); ctx.arc(kx, ky, 1.9, 0, Math.PI * 2); ctx.fill(); }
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
    for (const [id, fl] of this.itemFlights) {
      if (fl.delay > 0) fl.delay -= dt; else fl.age += dt;
      if (fl.unseen && fl.delay > 0) continue;
      if (fl.age >= fl.dur) {
        this.itemFlights.delete(id);
        if (!fl.slide) this.addFx(fxDust(fl.x1 + 0.5, fl.y1 + 0.72, 0, 0, 4, 0.7));
        continue;
      }
      const ps = flightPose(fl);
      const [sx, sy] = tileToCss(ps.x + 0.5, ps.y + 0.5);
      const ts = this.tileCssPx, size = ts * 1.06, k = 1 - ps.lift * 0.45;
      ctx.fillStyle = `rgba(3,4,10,${(0.34 * k).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(sx, sy + ts * 0.34, ts * 0.34 * k, 4 * k, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save();
      ctx.translate(sx, sy - 2 - ps.lift * ts);
      ctx.rotate(ps.rot);
      ctx.translate(-size / 2, -size / 2);
      drawItemIcon(ctx, fl.visual, size, fl.quality);
      ctx.restore();
    }

    for (let i = this.thrownItems.length - 1; i >= 0; i--) {
      const ti = this.thrownItems[i];
      ti.age += dt;
      if (ti.age >= ti.duration) { this.thrownItems.splice(i, 1); continue; }
      const p = ti.age / ti.duration;
      const [x1, y1] = tileToCss(ti.x1, ti.y1);
      const [x2, y2] = tileToCss(ti.x2, ti.y2);
      const arcLift = ti.flat ? 0 : Math.sin(p * Math.PI) * 20;
      const [bx, by] = ti.bend ? tileToCss(ti.bend.x, ti.bend.y) : [(x1 + x2) / 2, (y1 + y2) / 2], v = 1 - p;
      const cx = v * v * x1 + 2 * v * p * bx + p * p * x2;
      const cy = v * v * y1 + 2 * v * p * by + p * p * y2 - arcLift;
      const sz = this.tileCssPx * 0.92;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(p * Math.PI * (ti.spin ?? 2.5));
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

    this.drawDarkness(ctx, state, tileToCss, t, dt);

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
      const lit = Math.max(0, Math.min(1, this.torchEase.get(torch.y * f.width + torch.x) ?? (torch.out ? 0 : 1)));
      if (lit <= 0 || f.visible[torch.y * f.width + torch.x] !== 1) continue;
      const seed = torch.x * 13.7 + torch.y * 7.3;
      const flick = lit * (0.88 + 0.10 * Math.sin(t * 11.5 + seed) + 0.06 * Math.cos(t * 19.2 + seed * 1.4));
      const [tx, ty] = tileToCss(torch.x + 0.5, torch.y + 0.55);
      // Crisp flickering amber reflection right across the stone wall face!
      drawGlow(tx + Math.sin(t * 14 + seed) * 2, ty - 4, 44 * flick, `rgba(255, 178, 72, ${(0.28 * flick).toFixed(2)})`);
      // Broad warm ambient pool spilling down onto the room floor!
      drawGlow(tx, ty + 14, 108 * flick, `rgba(255, 146, 48, ${(0.22 * flick).toFixed(2)})`);
    }

    for (const tr of f.trials ?? []) {
      if (f.tiles[tr.y * f.width + tr.x] !== Tile.FlameGate || f.visible[tr.y * f.width + tr.x] !== 1) continue;
      const [bx, by] = tileToCss(tr.x + 0.5, tr.y + 0.5);
      drawGlow(bx, by, 1.9 * this.tileCssPx * (0.94 + 0.06 * Math.sin(t * 9)), 'rgba(255, 132, 48, 0.34)');
    }
    for (const p of f.roomProps ?? []) {
      if (p.kind === 'great_brazier' && f.visible[p.y * f.width + p.x] === 1) {
        const k = this.trialEase.get(p.id) ?? (p.used ? 1 : 0), [gx, gy] = tileToCss(p.x + 0.5, p.y + 0.4);
        if (k > 0.02) drawGlow(gx, gy, this.tileCssPx * (3.8 + 0.14 * Math.sin(t * 5.1)) * (0.4 + 0.6 * k), `rgba(255, 150, 62, ${(0.32 * k).toFixed(3)})`);
        continue;
      }
      if (p.kind === 'campfire' && f.visible[p.y * f.width + p.x] === 1) {
        const k = this.trialEase.get(p.id) ?? (p.used ? 0 : 1), [gx, gy] = tileToCss(p.x + 0.5, p.y + 0.6);
        if (k > 0.02) drawGlow(gx, gy, this.tileCssPx * (2.7 + 0.12 * Math.sin(t * 5.3 + p.id) + 0.08 * Math.sin(t * 8.1)) * (0.5 + 0.5 * k), `rgba(255, 150, 70, ${(0.26 * k).toFixed(3)})`);
        continue;
      }
      if ((p.kind === 'smelter' || p.kind === 'memory_altar') && f.visible[p.y * f.width + p.x] === 1) {
        const k = 1 - (this.trialEase.get(p.id) ?? (p.used ? 1 : 0)), [gx, gy] = tileToCss(p.x + 0.5, p.y + 0.5), pour = p.kind === 'smelter' ? Math.sin(this.castHeat * Math.PI) : 0;
        if (k > 0.02) drawGlow(gx, gy, this.tileCssPx * (2.2 + pour + 0.08 * Math.sin(t * 4 + p.id)) * k, p.kind === 'smelter' ? `rgba(255, 128, 48, ${(0.24 + 0.14 * pour).toFixed(2)})` : 'rgba(176, 128, 255, 0.20)');
        continue;
      }
      if (p.kind !== 'coat_basin' || p.used || !p.oil || f.visible[p.y * f.width + p.x] !== 1) continue;
      const [bx, by] = tileToCss(p.x + 0.5, p.y + 0.45);
      const [col, rad] = BASIN_GLOW[p.oil];
      drawGlow(bx, by, rad * this.tileCssPx * fp, col);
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
      if (ring.age < 0) continue; // gecikmeli halka: sırası gelmeden çizilmez (eksi yarıçap oyunu dondurur)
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
      if (fl.compact) {
        // Sayı + küçük ikon: aynı hedefte yan yana, ekran kenarında içeri çekilir
        const slide = Math.min(1, rawDt * 18);
        fl.offX = (fl.offX ?? 0) + ((fl.targetOffX ?? 0) - (fl.offX ?? 0)) * slide;
        const pop = fl.age < 0.10 ? 0.72 + 0.5 * (fl.age / 0.10) : fl.age < 0.18 ? 1.22 - 0.22 * ((fl.age - 0.10) / 0.08) : 1;
        const size = (fl.subtle ? 11 : fl.crit ? 19 : 15) * (fl.subtle ? 1 : pop);
        ctx.font = `${fl.subtle ? 700 : 800} ${size.toFixed(1)}px -apple-system, BlinkMacSystemFont, sans-serif`;
        const icons = fl.icons ?? [];
        const icS = fl.subtle ? 9 : 12;
        const tw = fl.text ? ctx.measureText(fl.text).width : 0;
        const full = tw + icons.length * (icS + 2);
        const cxF = Math.max(full / 2 + 8, Math.min(this.cssW - full / 2 - 8, fx + (fl.offX ?? 0)));
        const a = Math.max(0, 1 - prog * prog) * (fl.subtle ? 0.62 : 1);
        ctx.globalAlpha = a;
        let ix = cxF - full / 2;
        if (fl.text) {
          ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = '#05070e';
          ctx.strokeText(fl.text, ix + tw / 2, yPos);
          ctx.fillStyle = fl.color;
          ctx.fillText(fl.text, ix + tw / 2, yPos);
          ix += tw + 3;
        }
        for (const ic of icons) { drawFloatIcon(ctx, ic, ix + icS / 2, yPos - size * 0.34, icS); ix += icS + 2; }
        continue;
      }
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
      const by = 14 + this.topInset;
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
      const baseY = (visibleBoss ? 56 : 24) + this.topInset;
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
      venom_vat:         ['mushrooms', 'bones', 'mushrooms', 'cobweb'],
      ember_trough:      ['coal', 'scrap', 'hot_rod', 'rubble'],
      moon_basin:        ['silver_lamp', 'cracked_mirror', 'flowers'],
      blood_altar:       ['chains', 'bones', 'rubble'],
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
    // Kaplama nesnesinin altında çevresindeki zemin sürer.
    const under = (tx: number, ty: number): Tile => {
      const near = f.tiles[(ty + 1) * f.width + tx] as Tile;
      return near === Tile.ForgeFloor || near === Tile.ShrineFloor ? near : Tile.Floor;
    };
    // Koruda yanan kamp ateşinin altı da çimendir.
    const ground = (tx: number, ty: number): Tile => ([1, -1, f.width, -f.width].some((o) => f.tiles[ty * f.width + tx + o] === Tile.Meadow) ? Tile.Meadow : Tile.Floor);
    const at = (tx: number, ty: number): Tile => {
      if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) return Tile.Void;
      const tl = f.tiles[ty * f.width + tx] as Tile;
      return tl === Tile.CoatBasin ? under(tx, ty) : tl === Tile.DoorLocked ? Tile.DoorClosed : tl === Tile.TrialStone ? ground(tx, ty) : tl >= Tile.Barricade ? Tile.Floor : tl;
    };
    if (tile === Tile.CoatBasin) tile = under(gx, gy);
    // Engeller ve sınav taşları zeminin üstüne ayrıca çizilir.
    if (tile === Tile.Chasm && f.roomProps?.some((p) => p.kind === 'well' && p.x === gx && p.y === gy)) tile = Tile.Floor;
    if (tile === Tile.Chasm) {
      const pit = (tx: number, ty: number) => f.tiles[ty * f.width + tx] === Tile.Chasm;
      paintChasm(ctx, x, y, ts, { n: pit(gx, gy - 1), s: pit(gx, gy + 1), w: pit(gx - 1, gy), e: pit(gx + 1, gy) });
      return;
    }
    if (tile === Tile.DeepWater) {
      const wet = (tx: number, ty: number) => { const q = f.tiles[ty * f.width + tx]; return q === Tile.DeepWater || q === Tile.FrozenWater || q === Tile.Water; };
      paintDeepWater(ctx, x, y, ts, { n: wet(gx, gy - 1), s: wet(gx, gy + 1), w: wet(gx - 1, gy), e: wet(gx + 1, gy) });
      return;
    }
    if (tile === Tile.DoorLocked) tile = Tile.DoorClosed;
    else if (tile === Tile.TrialStone) tile = ground(gx, gy);
    else if (tile >= Tile.Barricade) tile = Tile.Floor;
    const isOpen = (tt: Tile) => tt !== Tile.Void && tt !== Tile.Wall && tt !== Tile.SecretDoor;

    // SecretDoor looks 100% IDENTICAL to Wall until revealed by Search!
    if (tile === Tile.Wall || tile === Tile.SecretDoor) {
      const n = isOpen(at(gx, gy - 1));
      const s = isOpen(at(gx, gy + 1));
      if (f.trials?.some((q) => q.hut && gx >= q.vault.x - 1 && gx <= q.vault.x + q.vault.w && gy >= q.vault.y - 1 && gy <= q.vault.y + q.vault.h)) {
        paintLogWall(ctx, x, y, ts, s);
        return;
      }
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
      if (this.inGrove(f, gx, gy)) this.paintMeadow(ctx, x, y, ts, gx, gy);
      const gBiome = getBiome(f.depth).id;
      ctx.fillStyle = gBiome === 'ember' ? 'rgba(34, 22, 18, 0.62)' : gBiome === 'palace' ? 'rgba(26, 48, 74, 0.56)' : 'rgba(20, 46, 30, 0.55)';
      ctx.fillRect(x + 2, y + 14, ts - 4, 8);
    } else if (tile === Tile.Meadow) {
      this.paintMeadow(ctx, x, y, ts, gx, gy);
    } else if (tile === Tile.HutFloor) {
      // Warm hand-hewn oak cabin planks for Savaşçı Usta Kulübesi!
      ctx.fillStyle = '#472d1b';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#5e3c24';
      ctx.fillRect(x, y + 1, ts, 6);
      ctx.fillRect(x, y + 9, ts, 6);
      ctx.fillRect(x, y + 17, ts, 6);
      ctx.fillStyle = '#734b2e';
      ctx.fillRect(x + 2, y + 2, ts - 4, 2);
      ctx.fillRect(x + 4, y + 10, ts - 6, 2);
      ctx.fillRect(x + 1, y + 18, ts - 5, 2);
      ctx.fillStyle = '#2b1a0e';
      ctx.fillRect(x, y + 7, ts, 1);
      ctx.fillRect(x, y + 15, ts, 1);
      ctx.fillRect(x + ((gx + gy) % 2 === 0 ? 10 : 16), y + 1, 1, 6);
      ctx.fillRect(x + ((gx + gy) % 2 === 0 ? 17 : 7), y + 9, 1, 6);
    } else if (tile === Tile.ShrineFloor) {
      // Arcane indigo-slate inlaid floor for Büyü Mabedi!
      ctx.fillStyle = '#1b1633';
      ctx.fillRect(x, y, ts, ts);
      ctx.fillStyle = '#27204a';
      ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
      ctx.fillStyle = '#3d3170';
      ctx.fillRect(x + 3, y + 3, ts - 6, 1);
      ctx.fillRect(x + 3, y + ts - 4, ts - 6, 1);
      if ((gx + gy) % 2 === 0) {
        ctx.fillStyle = 'rgba(138, 114, 240, 0.35)';
        ctx.fillRect(x + 10, y + 10, 4, 4);
      }
    } else if (tile === Tile.GrassTrampled) {
      if (this.inGrove(f, gx, gy)) this.paintMeadow(ctx, x, y, ts, gx, gy);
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

  private drawPixelBrazier(ctx: CanvasRenderingContext2D, x: number, y: number, seed: number, t: number, vis: boolean, k = 1): void {
    ctx.fillStyle = '#141018'; ctx.fillRect(x + 9, y + 14, 6, 5);
    ctx.fillStyle = '#6e7b99'; ctx.fillRect(x + 10, y + 15, 4, 3);
    if (!vis || k <= 0.04) return;
    const fl = ((t * 8 + seed) | 0) % 2;
    if (k < 1) {
      // Alev fitilden büyür ya da fitile çekilir
      const h = Math.max(1, Math.round(6 * k)), w = Math.max(2, Math.round(6 * k));
      ctx.fillStyle = '#e85d2a'; ctx.fillRect(x + 12 - (w >> 1), y + 14 - h, w, h);
      ctx.fillStyle = '#ffaa33'; ctx.fillRect(x + 11, y + 14 - Math.max(1, h - 1), 2, Math.max(1, h - 1));
      return;
    }
    ctx.fillStyle = '#e85d2a'; ctx.fillRect(x + 9, y + 8 - fl, 6, 6);
    ctx.fillStyle = '#ffaa33'; ctx.fillRect(x + 10, y + 7 - fl, 4, 6);
    ctx.fillStyle = '#fff5bd'; ctx.fillRect(x + 11, y + 8 - fl, 2, 3);
    const ey = (t * 9 + seed * 3) % 7;
    ctx.fillStyle = '#ffd670'; ctx.fillRect(x + 11 + (fl ? 1 : -1), (y + 5 - ey) | 0, 1, 1);
  }
}
