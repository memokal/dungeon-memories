import {
  applyQualityToItem,
  computeWeaponGrip,
  createChestItem,
  createEnemyForDepth,
  createFoodItem,
  createKeyItem,
  itemPushPct,
  PUSH_CAP,
  createPotionItem,
  createScrollItem,
  createShuffledPotionSession,
  createShuffledScrollSession,
  createSpellbookItem,
  createStarterItem,
  regradeArmor,
  MASTERY_SPELLS,
  pickWantedBook,
  setWantedBook,
  CURSE_INFO,
  GEAR_CURSES,
  WEAPON_CURSES,
  isKeyShard,
  isEquippableCurseable,
  isDaggerVisual,
  isSpearVisual,
  generateFloor,
  METAL_ARMOR_CATALOG,
  NECKLACE_VISUAL_LABELS,
  POTION_COLOR_LABELS,
  POTION_EFFECT_INFO,
  RING_VISUAL_LABELS,
  rollArtifact,
  rollGuaranteedQualityOrArtifact,
  rollMonsterDrop,
  rollQualityEquipmentDrop,
  rollRandomLoot,
  rollRandomTrinket,
  SCROLL_EFFECT_INFO,
  SCROLL_GLYPH_LABELS,
  SCROLL_GLYPHS,
  THEME_ARMOR_CATALOG,
} from './dungeon';
import { computeFOV, findPath, hasLineOfSight, isWalkableTile, Point } from './fov';
import { getTileMaterial, isFlammableMaterial, isWaterMaterial } from './materials';
import { affinityText, DamageKind, dreadsFire, FIRE_NERVE, getAffinity, getDominationRestriction, isFlying, isLimping, isUndeadOrSpirit, KIND_RULES, KIND_SPECS, HOT_TURNS, MAGNET_STEPS } from './bestiary';
import { ENEMY_PACKS, XP_SCALE, getBiome, getFloorStep } from './biomes';
import { CLANS, FREE_CASTS, HOLD_RANGE, HOLD_TURNS, rollClanPair, SEAL_TURNS, VEIL_EVERY } from './clans';
import { ingredientOf, IngredientId, MEAL_LAST, MEALS, mealFrom, mealLines, mealOf } from './cooking';
import { fullAffinity, KIND_LORE, loadLore, Lore, saveLore, SHIFTING } from './lore';
import { HUSH_RADIUS, RARE_CHANCE, RARE_OF_BIOME, RARES, SKULL_BACK, SKULL_TURNS } from './rares';
import { DIFFICULTY, HEAL_RAISE, HOOK_REST, potionHeal, restHeal, runeShock, WALL_MUFFLE, type DifficultySpec } from './balance';
import { DARK_ENEMY_SIGHT, DARK_REACH, DARK_SIGHT, FloorRule, lightMap, pushSpot, RULE_INFO, WADE_HIT, WELL_HINT, wellCells } from './links';
import { BIOME_TRIALS, FloorTrial, isInsideVault, mirrorOf, mirrorSide, plateNeed, rollStagePlan, RUNE_NAMES, StagePlan, stepTwin, traceBeam, TRIAL_GATE, TRIAL_INFO, trialHint } from './trials';
import { COAT_ROOMS, getFloorProfile, getRegionInfo, pickWeightedEnemy, rollCoatRooms, ROOM_REGISTRY, rollRunRooms, RunFloorPlan } from './rooms';
import {
  FLURRY_POWER, frontArc, getWeaponClassFromVisual, OVERFLOW_LOCK, OVERFLOW_TURNS, sideStep, SUNDER_PROT, WEAPON_SKILL_CATALOG,
} from './weaponSkills';
import { BLOOD_HEAL_SHARE, BLOOD_HP_COST, EMBER_SHARE, MOON_BONUS, OIL_TURNS, VENOM_SHARE, WEAPON_OILS } from './oils';
import { clearSave, hasSeenTip, isTipMarked, loadGame, markTipSeen, saveGame, updateRecords } from './save';
import { buildAllShowcaseItems, generateDummyRoom, generateTestArena, TEST_MONSTER_CELLS } from './testArena';
import {
  AdjustableStatKey,
  ClanId,
  ClanState,
  FloorRoomPropKind,
  DungeonFloor,
  Enemy,
  FloorBlock,
  EnemyKind,
  RareId,
  EquipSlotKey,
  FilmKind,
  FloorMerchant,
  FloorRemain,
  FloorRoomProp,
  FloorWeaponMaster,
  OneWayDoor,
  DashCell,
  RainField,
  TileFilm,
  GameDifficulty,
  GameEvent,
  GameMode,
  GameState,
  HeroCastingState,
  HeroStatsSummary,
  ChestPrice,
  Item,
  ItemQuality,
  LearnedSpell,
  LearnedWeaponSkill,
  LightZone,
  LogEntry,
  MagicElement,
  MealId,
  PhysDamageType,
  RoomPlacementMeta,
  PotionColorId,
  PotionEffectId,
  QuickBeltPage,
  QuickBeltPageIndex,
  SandboxStatOffsets,
  ScrollEffectId,
  ScrollGlyphId,
  StarterChoice,
  Tile,
  TileDecal,
  TipId,
  INFO_MARK,
  TileHazard,
  TsunamiWave,
  VisualStyleId,
  VortexField,
  WeaponClassId,
  WeaponSkillId,
  RoomTypeId,
  SpellBookTier,
  TrialRewardId,
} from './types';

import { hasMilestone, MILESTONES, MilestoneId, STAT_NAMES, StatKey } from './milestones';
import { BLADE_TURNS, BREATH_HEAL, BREATH_TURNS, KEEN_RANGE, rollTraitOffer, SLIP_SHARE, TraitFamily, TraitId, TRAITS, traitsDue, trialXp } from './traits';

/** Konuşan, saldırılınca dövüşen kat sakini */
type FloorFolk = FloorWeaponMaster | FloorMerchant | FloorRoomProp;
/** Kilitli kapının dayanımı: iskelet 3, muhafız 2 vuruşta kırar */
const DOOR_HP = 24;
/** Odun kapı kaç balta darbesine dayanır */
const DOOR_CHOPS = 3;
const RUBBLE_HP = 18;
const RAMPART_HP = 24;
/** Taş Sur'un yükselebildiği zeminler. Gizli tuzak da içinde: yoksa önizleme tuzağı ele verirdi. */
const RAMPART_GROUND = new Set<Tile>([
  Tile.Floor, Tile.Grass, Tile.GrassTrampled, Tile.Meadow, Tile.CarpetRed, Tile.CooledLava, Tile.Water, Tile.WaterHeal, Tile.WaterMana, Tile.FrozenWater,
  Tile.ForgeFloor, Tile.ArmoryFloor, Tile.HutFloor, Tile.ShrineFloor, Tile.TrapHidden, Tile.TrapRevealed, Tile.TrapTriggered,
]);
const PILLAR_DMG = 12;
/** İtilip çarpanın ve tosladığı düşmanın aldığı hasar */
const SLAM_DMG = 3;
const BUMP_DMG = 2;
/** Boşluğa düşen düşmanın kaybettiği can payı (ezme zaafı ayrıca çarpar) */
const FALL_HURT = 0.22;
/** Yemin edildikten sonra bir katta rakip devriye çıkma ihtimali */
const CLAN_PATROL = 0.5;
/** Yumruğu yerinden oynatan yaratıklar (Boşluk Muhafızı yalnız ağır darbesinde) */
/** Ağır yaratığın sıradan vuruşu bu olasılıkla iter; muhafızın kaldırıp indirdiği balta hep iter */
const SHOVE_CHANCE = 0.35;
const SHOVERS: ReadonlySet<string> = new Set(['rune_golem', 'statue', 'chain_warden']);
/** Bırakılan ete giden canavarlar */
/** Öfkeli canavarın vuruş çarpanı */
const RAGE_HIT = 1.3;
const MEAT_EATERS: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['rat', 'crypt_bat', 'cinder_hound', 'cistern_crab', 'cistern_stalker']);
/** Eti yenen hayvanlar: başka bir şey düşmezse bu ihtimalle et bırakır (geyik her zaman) */
const MEAT_CHANCE: Partial<Record<EnemyKind, number>> = { rat: 0.10, cistern_crab: 0.25, cinder_hound: 0.15 };
const SPORE_MUSHROOM_CHANCE = 0.25;
/** Uzun çimende adım başına ot bulma ihtimali ve kattaki en çok ot */
const HERB_CHANCE = 0.05, HERBS_PER_FLOOR = 2;

const isMeat = (it: Item): boolean => it.visual === 'food_raw_meat' || it.visual === 'food_cooked_meat';

export const MAX_ENCHANT = 2;

/** Zemin örtüleri ve hava */
const OIL_LAST = 60, ACID_LAST = 4, SMOKE_LAST = 9, STEAM_LAST = 3, RAIN_LAST = 9, FLOAT_LAST = 13;
const ACID_BITE = 3, ACID_HERO_TURNS = 12, WET_LAST = 4;
/** Üstünden ok, büyü ve şişe geçer */
const isAiry = (t: Tile) => isWalkableTile(t) || t === Tile.Chasm || t === Tile.DeepWater;

/**
 * Hangi özellik hangi silaha işler:
 *  - Güç silahı (kılıç, balta, topuz, yumruk): Güç tavana tam, Çeviklik tabana yarım
 *  - Çeviklik silahı (hançer, mızrak, yay): Çeviklik yarısı tabana yarısı tavana, Güç tavana yarım; puan başına +%2 kritik
 *  - Asa: Zeka yarısı tabana yarısı tavana, Güç tavana yarım
 *  - Karma: Kıvrık Kris (Çeviklik + Zeka), Ay Hilali (Güç + Zeka), Üç Dişli Zıpkın (Güç + Çeviklik)
 */
export type WeaponScaleKind = 'heavy' | 'light' | 'staff' | 'agi_int' | 'str_int' | 'str_agi';
export function getWeaponScaleKind(visual?: VisualStyleId | null): WeaponScaleKind {
  if (!visual) return 'heavy';
  if (visual === 'dagger_kris') return 'agi_int';
  if (visual === 'sword_special') return 'str_int';
  if (visual === 'trident') return 'str_agi';
  if (visual === 'staff' || visual === 'staff_rune' || visual === 'staff_astral') return 'staff';
  if (isBowVisual(visual) || isSpearVisual(visual) || isDaggerVisual(visual)) return 'light';
  return 'heavy';
}
/** Silahı güçlendiren özellikler, önemli olan önce */
export const WEAPON_SCALE_STATS: Record<WeaponScaleKind, StatKey[]> = {
  heavy: ['str'], light: ['agi'], staff: ['int'], agi_int: ['agi', 'int'], str_int: ['str', 'int'], str_agi: ['str', 'agi'],
};
/** Çeviklik'in puan başına kritik şansı verdiği silahlar */
export const AGI_CRIT_PER_POINT = 2;
export function isBowVisual(visual?: VisualStyleId | null): boolean {
  return visual === 'bow' || visual === 'bone_bow' || visual === 'longbow' || visual === 'crossbow';
}
export function getStatWeaponBonus(visual: VisualStyleId | null | undefined, str: number, int: number, agi: number): { min: number; max: number } {
  const kind = getWeaponScaleKind(visual);
  if (kind === 'staff') return { min: Math.ceil(int / 2), max: Math.floor(int / 2) + Math.ceil(str / 2) };
  if (kind === 'light') return { min: Math.ceil(agi / 2), max: Math.floor(agi / 2) + Math.ceil(str / 2) };
  if (kind === 'agi_int') return { min: Math.ceil(agi / 2), max: Math.floor(agi / 2) + Math.ceil(int / 2) };
  if (kind === 'str_agi') return { min: Math.ceil(str / 2), max: Math.floor(str / 2) + Math.ceil(agi / 2) };
  if (kind === 'str_int') return { min: Math.ceil(int / 2), max: str };
  return { min: Math.ceil(agi / 2), max: str };
}

/** Eritilebilen zırhlar: yalnız metal setler (Koruması olan) */
export function isMeltableArmor(item: Item): boolean {
  return (item.kind === 'body' || item.kind === 'head' || item.kind === 'boots') && !!item.material && (item.prot ?? 0) > 0
    && METAL_ARMOR_CATALOG.some((m) => m.visual === item.visual);
}
/** Mıknatısın tuttuğu yük: metal zırh ve metal silah. Yay, asa, deri ve kumaş çekilmez. */
function metalWeight(it: Item): number {
  if (it.kind === 'weapon') return /^(bow|bone_bow|longbow|staff)/.test(it.visual) ? 0 : it.weight ?? 0;
  return METAL_ARMOR_CATALOG.some((m) => m.visual === it.visual) ? it.weight ?? 0 : 0;
}
export const MAX_MELTED_POWER = 20;
export const MELT_POWER_PER_PROT = 4;
const ELEMENT_LABELS_TR: Record<MagicElement, string> = {
  fire: 'Ateş', water: 'Su', earth: 'Toprak', air: 'Hava', electric: 'Elektrik', light: 'Aydınlık', dark: 'Karanlık',
};

/** Anı Sunağı'nın uyandırdığı eski katların canavarları */
const ALTAR_ECHOES: EnemyKind[] = ['skeleton', 'cistern_stalker', 'ember_beetle', 'moon_monk'];

/** Bitişikteki düşmana karşılık, arkadakini delme ve uzak atış: sınıfın ortak vuruş biçimi */
const RIPOSTE_MUL = 1.25;
const LONGSHOT_MUL = 1.25;
const LONGSHOT_DIST = 3;
const FIST_COMBO_MAX = 3;

export type WeaponFamily = WeaponClassId | 'mace' | 'bow' | 'staff';
export function getWeaponFamily(visual?: VisualStyleId | null): WeaponFamily | null {
  if (!visual) return null;
  if (isBowVisual(visual)) return 'bow';
  if (getWeaponScaleKind(visual) === 'staff') return 'staff';
  if (visual === 'mace' || visual === 'spiked_maul' || visual === 'flail' || visual === 'warhammer') return 'mace';
  return getWeaponClassFromVisual(visual);
}

/** Her sınıfın tek cümlelik vuruş biçimi (eşya kartında sayılardan önce yazar) */
const WEAPON_FAMILY_ROLE: Record<WeaponFamily, string> = {
  sword: 'Sana saldıran düşmana sonraki vuruşun %25 daha sert iner.',
  spear: '2 kareden vurur; aynı hatta arkada durana da yarı hasar verir.',
  axe: 'Tavanı yüksek ağır vuruş; hedefin yanındakilere de savurur.',
  mace: 'Arada düşmanı geri iter.',
  dagger: 'Seni görmeyen düşmana ilk vuruşu çok serttir.',
  fist: 'Aynı düşmana art arda her vuruş +1 hasar ekler (en çok +3).',
  bow: 'Uzaktan vurur; 3 kare ve ötesinde %25 daha serttir.',
  staff: 'Hasarı Zekadan gelir; yakın vuruşta mana yeniler.',
};
export function getItemRole(item: Item): string {
  const fam = item.kind === 'weapon' ? getWeaponFamily(item.visual) : null;
  if (fam) return WEAPON_FAMILY_ROLE[fam];
  if (METAL_ARMOR_CATALOG.some((m) => m.visual === item.visual)) return 'Yediğin her fiziksel vuruştan sabit hasar siler; ağırdır.';
  const first = item.desc.split(/(?<=[.!?;:—])\s/)[0].replace(/[;:—]$/, '').trim();
  return first.length > 6 ? first : item.desc;
}

/** Yoğunlaşırken kareyi değil seçilen düşmanı izleyen büyüler */
const TRACKED_CASTS = new Set(['dominate', 'water_prison', 'boulder_kick']);

/** Yerdeki eşyanın her tur etkilenme olasılığı */
/** Kan mühürlü sandığın azami candan aldığı pay */
const BLOOD_PRICE_SHARE = 0.20;
const PAPER_BURN_CHANCE = 0.35;
const BOOK_BURN_CHANCE = 0.15;
const BOTTLE_BREAK_CHANCE = 0.30;
const BOTTLE_DROP_BREAK_CHANCE = 0.15;

/** Aşırı yükte her büyünün ek mana bedeli */
const OVERLOAD_MP_TAX = 2;
/** Aşırı yükte kaç adımda bir düşmanlar tur kazanır */
const OVERLOAD_STEP_LAG = 3;

/** İksir, çimen ve tuzak ateşinin tur başına yakması */
const PLAIN_BURN_DMG = 3;
/** Büyü ateşi: büyü hasarının dörtte biri, en az 1 */
const spellBurnDmg = (spellDmg: number): number => Math.max(1, Math.round(spellDmg * 0.25));

const DIFFICULTY_STORAGE_KEY = 'dungeon_memories_difficulty';

export function getSavedDifficulty(): GameDifficulty {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(DIFFICULTY_STORAGE_KEY) : null;
    if (raw === 'easy' || raw === 'normal' || raw === 'hard') return raw;
  } catch { /* ignore */ }
  return 'normal';
}

export function savePreferredDifficulty(diff: GameDifficulty): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(DIFFICULTY_STORAGE_KEY, diff);
  } catch { /* ignore */ }
}

function randInt(min: number, max: number): number {
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(Math.random() * (hi - lo + 1));
}

export const ALL_EQUIP_SLOTS: EquipSlotKey[] = [
  'weapon', 'head', 'body', 'boots',
  'trinket1', 'trinket2', 'artifact1', 'artifact2',
];

export function canEquipInSlot(item: Item, slot: EquipSlotKey): boolean {
  if (item.kind === 'weapon') return slot === 'weapon';
  if (item.kind === 'head') return slot === 'head';
  if (item.kind === 'body') return slot === 'body';
  if (item.kind === 'boots') return slot === 'boots';
  if (item.kind === 'trinket') {
    return slot === 'trinket1' || slot === 'trinket2' || slot === 'artifact1' || slot === 'artifact2';
  }
  if (item.kind === 'artifact') {
    return slot === 'artifact1' || slot === 'artifact2';
  }
  return false;
}

export function canSharpenWeapon(item: Item): boolean {
  if ((item.enchant ?? 0) >= MAX_ENCHANT) return false;
  return item.kind === 'weapon' && (item.maxDmg !== undefined || item.dmg !== undefined);
}

export function canReinforceArmor(item: Item): boolean {
  if ((item.enchant ?? 0) >= MAX_ENCHANT) return false;
  if (item.kind !== 'head' && item.kind !== 'body' && item.kind !== 'boots') return false;
  return item.prot !== undefined;
}

export function canUpgradeTrinket(item: Item): boolean {
  if ((item.enchant ?? 0) >= MAX_ENCHANT) return false;
  return item.kind === 'trinket';
}

export class GameEngine {
  state: GameState;
  events: GameEvent[] = [];
  /** Ölünce de kalan bilgi. Deneme odalarında kopyası kullanılır, saklanmaz. */
  lore: Lore = loadLore();

  constructor(existingState?: GameState | null) {
    if (existingState && existingState.alive) {
      this.state = existingState;
      if (!this.state.armorPerPiece) { regradeArmor(this.state); this.state.armorPerPiece = true; }
      this.adoptOldKnowledge();
      for (const d of this.state.floor.oneWayDoors ?? []) this.dropBolt(d.x, d.y);
      const seats = new Set(this.folkHere.map((n) => n.bodyId));
      this.standEnvoys(true);
      this.state.enemies = this.state.enemies.filter((q) => !seats.has(q.id) && !(this.state.floor.weaponMaster && q.kind === 'weapon_master'));
      if (!this.state.hero.learnedSpells) this.state.hero.learnedSpells = [];
      if (!this.state.scrollTable || !this.state.activeScrollGlyphs) {
        const s = createShuffledScrollSession();
        this.state.scrollTable = s.scrollTable;
        this.state.activeScrollGlyphs = s.activeScrollGlyphs;
        this.state.identifiedScrolls = this.state.identifiedScrolls ?? [];
      } else {
        // Migrate legacy 'backfire' scroll saves to 'blood_curse' & backfill 6th scroll 'remove_curse'
        for (const k of Object.keys(this.state.scrollTable)) {
          const gk = k as ScrollGlyphId;
          if ((this.state.scrollTable[gk] as string) === 'backfire') {
            this.state.scrollTable[gk] = 'blood_curse';
          }
        }
        const hasRemoveCurse = Object.values(this.state.scrollTable).includes('remove_curse');
        if (!hasRemoveCurse) {
          const unused = SCROLL_GLYPHS.find((g) => !this.state.activeScrollGlyphs!.includes(g));
          if (unused) {
            this.state.scrollTable[unused] = 'remove_curse';
            this.state.activeScrollGlyphs.push(unused);
          }
        }
      }
      if (!this.state.identifiedScrolls) this.state.identifiedScrolls = [];
      this.grantMastery();
      this.recalcDerivedVitals(false);
      this.refreshVisionAndEchoes();
      if (this.state.hero.falling) this.finishFall();
    } else {
      this.state = this.createNewRun();
    }
  }

  private persistLore(): void {
    if (this.getGameMode() === 'dungeon') saveLore(this.lore);
  }

  private knownAffinities(): GameState['discoveredAffinities'] {
    const out: NonNullable<GameState['discoveredAffinities']> = {};
    for (const [k, v] of Object.entries(this.lore.tried)) out[k as EnemyKind] = { ...v };
    for (const k of this.lore.known) if (!SHIFTING.has(k)) out[k] = fullAffinity(k);
    return out;
  }

  /** Günlük gelmeden önce başlamış oyunda öğrenilenler de sayılır. */
  private adoptOldKnowledge(): void {
    if (this.getGameMode() !== 'dungeon') return;
    const lore = this.lore, disc = this.state.discoveredAffinities ?? {};
    const before = lore.met.length + lore.known.length;
    for (const k of Object.keys(KIND_LORE) as EnemyKind[]) {
      const hits = Object.entries(disc[k] ?? {});
      if ((hits.length || isTipMarked(`kind_${k}`)) && !lore.met.includes(k)) lore.met.push(k);
      if (hits.some(([, v]) => (v ?? 0) > 1) && !lore.known.includes(k)) lore.known.push(k);
      if (hits.length) lore.tried[k] = { ...lore.tried[k], ...disc[k] };
    }
    this.state.discoveredAffinities = this.knownAffinities();
    if (lore.met.length + lore.known.length !== before) this.persistLore();
  }

  /** Zaafı bulundu: tür günlüğe geçer, bütün hasar değerleri açılır. */
  private learnKind(kind: EnemyKind): void {
    const info = KIND_LORE[kind];
    if (!info || this.lore.known.includes(kind)) return;
    this.lore.known.push(kind);
    if (!this.lore.met.includes(kind)) this.lore.met.push(kind);
    this.lore.fresh.push(kind);
    if (!SHIFTING.has(kind)) (this.state.discoveredAffinities ??= {})[kind] = fullAffinity(kind);
    this.persistLore();
    this.emit({ type: 'lore', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, enemyKind: kind });
    this.addLog(`Artık ${info.acc} tanıyorsun. ${info.text}`, 'memory');
  }

  /** Günlük açıldı: yeni işaretleri kalkar */
  readLore(): void {
    if (!this.lore.fresh.length) return;
    this.lore.fresh = [];
    this.persistLore();
  }

  private learnRecipe(id: MealId): void {
    if (this.lore.recipes.includes(id)) return;
    this.lore.recipes.push(id);
    this.persistLore();
    this.emit({ type: 'lore', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, mealId: id });
    this.addLog(`Yeni tarif: ${MEALS[id].name} (${mealLines(MEALS[id]).join(' · ')}).`, 'memory');
  }

  /** Yanındaki ateş: yanan kamp ateşi, lav ya da yerde yanan alev */
  getHeat(): { x: number; y: number; camp: boolean } | null {
    const h = this.state.hero, f = this.state.floor;
    if (!this.state.alive) return null;
    const by = (p: { x: number; y: number }) => Math.max(Math.abs(p.x - h.x), Math.abs(p.y - h.y)) === 1;
    const camp = (f.roomProps ?? []).find((p) => p.kind === 'campfire' && !p.used && by(p));
    if (camp) return { x: camp.x, y: camp.y, camp: true };
    const flame = f.hazards?.find((z) => z.kind === 'fire' && by(z));
    if (flame) return { x: flame.x, y: flame.y, camp: false };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const t = this.getTile(h.x + dx, h.y + dy);
      if ((dx || dy) && (t === Tile.Lava || t === Tile.LavaSteamed)) return { x: h.x + dx, y: h.y + dy, camp: false };
    }
    return null;
  }

  getIngredients(): Record<IngredientId, number> {
    const out: Record<IngredientId, number> = { meat: 0, mushroom: 0, herb: 0 };
    for (const it of this.state.hero.inventory) {
      const k = ingredientOf(it);
      if (k) out[k] += it.qty ?? 1;
    }
    return out;
  }

  /** Seçilen malzemelerden birer tane harcar, yemeği çantaya koyar. */
  cookMeal(parts: IngredientId[]): MealId | null {
    const h = this.state.hero, heat = this.getHeat(), meal = mealFrom(parts);
    if (!heat || !meal || h.frozenTurns > 0 || (h.stunTurns ?? 0) > 0) return null;
    const have = this.getIngredients();
    if (meal.needs.some((n) => have[n] < 1)) return null;
    for (const n of meal.needs) this.consumeStackable(h.inventory.findIndex((it) => ingredientOf(it) === n));
    if (heat.x !== h.x) h.facing = heat.x > h.x ? 1 : -1;
    this.emit({ type: 'cook', phase: 'hero', x: heat.x, y: heat.y, fromX: h.x, fromY: h.y, mealId: meal.id, itemVisual: meal.visual });
    this.addLog(`${meal.name} pişirdin.`, 'good');
    this.learnRecipe(meal.id);
    this.addToInventoryOrDrop(createFoodItem(this.state.nextEntityId++, meal.id), h.x, h.y);
    this.endHeroTurn(false);
    saveGame(this.state);
    return meal.id;
  }

  /** Yağmur ve ayaz kamp ateşini söndürür, yanındaki alev yeniden yakar. */
  private tickCamps(): void {
    const f = this.state.floor;
    for (const p of f.roomProps ?? []) {
      if (p.kind !== 'campfire') continue;
      const near = (kind: string) => (f.hazards ?? []).some((z) => z.kind === kind && Math.max(Math.abs(z.x - p.x), Math.abs(z.y - p.y)) <= 1);
      const wet = (f.rains ?? []).some((r) => Math.hypot(r.cx - p.x, r.cy - p.y) <= r.r) || near('frost');
      if (!p.used && wet) {
        p.used = true;
        this.emit({ type: 'camp_douse', phase: 'hero', x: p.x, y: p.y });
        if (this.isVisible(p.x, p.y)) this.addLog('Kamp ateşi söndü. Bir alev yeniden yakar.', 'info');
      } else if (p.used && !wet && near('fire')) {
        p.used = false;
        this.emit({ type: 'camp_light', phase: 'hero', x: p.x, y: p.y });
        if (this.isVisible(p.x, p.y)) this.addLog('Kamp ateşi yeniden tutuştu.', 'good');
      }
    }
  }

  static boot(): GameEngine {
    const saved = loadGame();
    return new GameEngine(saved);
  }

  createNewRun(difficultyOverride?: GameDifficulty, mode: GameMode = 'dungeon', startDepth = 1, starter?: StarterChoice): GameState {
    setWantedBook(undefined);
    clearSave();
    this.lore = loadLore();
    const difficulty: GameDifficulty = difficultyOverride ?? getSavedDifficulty();
    savePreferredDifficulty(difficulty);
    const { potionTable, potionShapes, activePotionColors } = createShuffledPotionSession(mode !== 'dungeon');
    const { scrollTable, activeScrollGlyphs } = createShuffledScrollSession(mode !== 'dungeon');
    const isTestMode = mode === 'test';
    const isDummyMode = mode === 'dummy';
    const isSandboxFloor = isTestMode || isDummyMode;
    const defaultItemQuality: ItemQuality = -1;
    const runRooms = rollRunRooms();
    const stagePlan = rollStagePlan(getBiome(startDepth).index, undefined, activePotionColors.map((c) => potionTable[c]));
    const gen = isDummyMode
      ? generateDummyRoom(100)
      : isTestMode
        ? generateTestArena(100, potionTable, activePotionColors, defaultItemQuality, activeScrollGlyphs)
        : generateFloor(startDepth, 100, activePotionColors, difficulty, activeScrollGlyphs, false, GameEngine.floorPlanFrom(runRooms, stagePlan, startDepth, potionTable));

    const healColor = activePotionColors.find((c) => potionTable[c] === 'heal') ?? activePotionColors[0];
    const manaColor = activePotionColors.find((c) => potionTable[c] === 'mana') ?? activePotionColors[1];

    // Standard Dungeon Mode: hero starts with ONLY the single item chosen at start!
    // Sandbox Modes (Dummy / Test Arena): keep multi-item showcase kit for rapid testing.
    let starterItems: Item[] = [];
    let learnedSpells: LearnedSpell[] = [];
    const equipment: {
      weapon: number | null;
      head: number | null;
      body: number | null;
      boots: number | null;
      trinket1: number | null;
      trinket2: number | null;
      artifact1: number | null;
      artifact2: number | null;
    } = {
      weapon: null, head: null, body: null, boots: null,
      trinket1: null, trinket2: null, artifact1: null, artifact2: null,
    };
    let quickPages: [QuickBeltPage, QuickBeltPage, QuickBeltPage] = [
      [null, null, null, null],
      [null, null, null, null],
      [null, null, null, null],
    ];

    if (isSandboxFloor) {
      starterItems = [
        applyQualityToItem({
          id: 1, kind: 'weapon', visual: 'runeblade', name: 'Kısa Kılıç',
          desc: 'Hafif ve dengeli tek el kesme kılıcı.',
          power: 5, minDmg: 2, maxDmg: 5, dmg: 5, dmgType: 'slash', grip: '1h', weight: 4, minQuality: -3, rarity: 'common',
        }, -3),
        applyQualityToItem({
          id: 7, kind: 'weapon', visual: 'spear', name: 'Avcı Mızrağı',
          desc: 'Hafif ve tek elle seri dürten 2 kare delme mızrağı.',
          power: 5, minDmg: 1, maxDmg: 5, dmg: 5, dmgType: 'pierce', grip: '1h', range: 2, weight: 3, minQuality: -3, rarity: 'common',
        }, -3),
        applyQualityToItem({
          id: 8, kind: 'weapon', visual: 'bow', name: 'Avcı Yayı',
          desc: 'Dengeli menzilli av yayı (Çeviklikle ölçeklenir).',
          power: 3, minDmg: 1, maxDmg: 3, dmg: 3, dmgType: 'pierce', grip: '2h', ranged: true, range: 4, weight: 3, minQuality: -3, rarity: 'common',
        }, -3),
        createSpellbookItem(13, 'fire'),
        createScrollItem(14, activeScrollGlyphs[0], 1),
        createPotionItem(6, healColor, 2),
        createPotionItem(9, manaColor, 2),
        {
          id: 10, kind: 'food', visual: 'food_ration', name: 'Kuru Tayın',
          desc: 'Yolculuk erzağı. +45 Tokluk verir.',
          power: 45, qty: 1, rarity: 'common',
        },
      ];
      equipment.weapon = 1;
      quickPages = [
        [6, 9, 13, 8],
        [1, 7, 10, null],
        [null, null, null, null],
      ];
    } else {
      const chosen = createStarterItem(starter ?? { id: 'sword' }, 1);
      if (chosen.kind === 'spellbook' && chosen.spellElement) {
        // Selected starter elemental spellbook starts ALREADY LEARNED and placed in Quick-Belt Slot 1!
        const learned: LearnedSpell = {
          id: chosen.id,
          spellId: chosen.spellId ?? `${chosen.spellElement}_1`,
          name: chosen.spellName ?? chosen.name,
          desc: chosen.desc,
          spellElement: chosen.spellElement,
          bookTier: chosen.bookTier ?? 1,
          visual: chosen.visual,
          dmg: chosen.dmg ?? 5,
          mpCost: chosen.mpCost ?? chosen.power ?? 4,
          range: chosen.range ?? 4,
        };
        learnedSpells = [learned];
        starterItems = [];
        quickPages[0][0] = learned.id;
      } else {
        starterItems = [chosen];
        if (chosen.kind === 'weapon') {
          equipment.weapon = chosen.id;
          quickPages[0][0] = chosen.id;
        } else if (chosen.kind === 'head') {
          equipment.head = chosen.id;
        } else if (chosen.kind === 'body') {
          equipment.body = chosen.id;
        } else if (chosen.kind === 'boots') {
          equipment.boots = chosen.id;
        }
      }
    }

    const state: GameState = {
      version: 23,
      armorPerPiece: true,
      difficulty,
      turn: 1,
      alive: true,
      deathCause: '',
      nextEntityId: gen.nextId,
      hero: {
        race: 'human',
        x: gen.floor.spawnX,
        y: gen.floor.spawnY,
        hp: 25,
        maxHp: 25,
        mp: 10,
        maxMp: 10,
        level: 1,
        xp: 0,
        nextXp: 12,
        str: 1,
        int: 1,
        agi: 1,
        statPoints: 0,
        statOffsets: {},
        speed: 1,
        maxSpeed: 1,
        speedRegenCounter: 0,
        hunger: 100,
        maxHunger: 100,
        starveTick: 0,
        starveHits: 0,
        chargeCounter: 0,
        bagCapacity: 20,
        gold: isTestMode ? 500 : 0,
        kills: 0,
        regenCounter: 0,
        bleedTurns: 0,
        burnTurns: 0,
        chillTurns: 0,
        frozenTurns: 0,
        iceStreak: 0,
        invisibleTurns: 0,
        lanternBoostTurns: 0,
        cloakAmbushReady: false,
        recentDmgLog: [0, 0, 0, 0, 0],
        inventory: starterItems,
        learnedSpells,
        learnedWeaponSkills: [],
        weaponSkillCooldowns: {},
        starterElement: starter?.id === 'spellbook' ? (starter.element ?? 'fire') : undefined,
        equipment,
        quickPages,
        activeQuickPage: 0,
        facing: 1,
        hitFlash: 0,
      },
      floor: gen.floor,
      enemies: gen.enemies,
      groundItems: gen.items,
      logs: [
        isDummyMode
          ? { text: 'Kukla Odası · Nötr İnsan (1 Güç · 1 Zeka · 1 Çeviklik · 25 Can · 10 Mana · %0 Büyü Gücü). Üstten mod değiştirebilirsin.', tone: 'memory', turn: 1 }
          : isTestMode
            ? { text: 'Test Odası hazır! Kuzeyde tüm eşyalar, güneyde tüm canavarlar ve odalar. Statlar (P) · Test Paneli (T).', tone: 'memory', turn: 1 }
            : { text: `${startDepth}. kata indin.`, tone: 'memory', turn: 1 },
      ],
      potionTable,
      potionShapes,
      activePotionColors,
      identifiedPotions: isSandboxFloor ? [...activePotionColors] : [],
      scrollTable,
      activeScrollGlyphs,
      runRooms,
      stagePlan,
      discoveredAffinities: this.knownAffinities(),
      identifiedScrolls: isSandboxFloor ? [...activeScrollGlyphs] : [],
      sandbox: {
        mode,
        isTestMode,
        revealAll: isSandboxFloor,
        godMode: false,
        itemQuality: defaultItemQuality,
      },
    };

    this.state = state;
    if (mode === 'dungeon') updateRecords({ depth: startDepth });
    this.recalcDerivedVitals(true);
    this.refreshVisionAndEchoes();
    saveGame(state);
    return state;
  }

  // 7.4 Run Summary Helpers (Best Hit & Best Item Found)
  private recordBestHit(dmg: number, source: string): void {
    if (dmg <= 0) return;
    this.recordRecentHeroDmg(dmg);
    const h = this.state.hero;
    if (dmg > (h.bestHitDmg ?? 0)) {
      h.bestHitDmg = dmg;
      h.bestHitSource = source;
      if (this.ranked()) updateRecords({ hitDmg: dmg });
    }
  }

  private scoreItemValue(it: Item): number {
    if (it.kind === 'artifact') return 120;
    if (it.kind === 'weapon' || it.kind === 'head' || it.kind === 'body' || it.kind === 'boots' || it.kind === 'trinket') {
      const qScore = ((it.quality ?? -3) + 4) * 18;
      const eScore = (it.enchant ?? 0) * 12;
      const rScore = it.rarity === 'memory' ? 35 : it.rarity === 'rare' ? 16 : 5;
      return qScore + eScore + rScore;
    }
    return 0;
  }

  private recordBestItem(it: Item): void {
    const sc = this.scoreItemValue(it);
    if (sc <= 0) return;
    const h = this.state.hero;
    if (sc > (h.bestItemScore ?? 0)) {
      h.bestItemScore = sc;
      h.bestItemName = it.name;
    }
  }

  /** Test odasından bağlı bir kata iner: karakter aynı kalır, kat istenen kuralla kurulur. */
  visitLinkedFloor(kind: 'well' | FloorRule): void {
    const plan = rollStagePlan(2, undefined, this.state.activePotionColors.map((c) => this.state.potionTable[c]));
    plan.sign = 0;
    plan.well = kind === 'well' ? 1 : undefined;
    plan.rule = kind === 'well' ? undefined : { step: 1, id: kind };
    this.state.stagePlan = plan;
    this.state.floor.depth = 6;
    this.state.floor.well = undefined;
    this.goDown(false);
  }

  /** Oda havuzu oyun başında seçilir; atölye iki katta bir gelebilir, üçüncü katta mutlaka gelir. */
  private nextFloorPlan(depth: number): RunFloorPlan {
    this.state.runRooms ??= rollRunRooms();
    // Eski kayıtlar kaplama odası bilmez.
    if (!this.state.runRooms.some((r) => COAT_ROOMS.includes(r))) this.state.runRooms.push(...rollCoatRooms());
    const stage = getBiome(depth).index;
    // Eski kayıtların planında sandık bilgisi yok.
    if (this.state.stagePlan?.stage !== stage || !this.state.stagePlan.floors) {
      this.state.stagePlan = rollStagePlan(stage, undefined, this.state.activePotionColors.map((c) => this.state.potionTable[c]));
    }
    const up = this.state.floor, plan = GameEngine.floorPlanFrom(this.state.runRooms, this.state.stagePlan, depth, this.state.potionTable);
    if (up.well && up.depth + 1 === depth) plan.wellGate = { done: !!up.well.done };
    return plan;
  }

  /** Aşama planının bu kata düşen payı */
  private static floorPlanFrom(rooms: RoomTypeId[], sp: StagePlan, depth: number, table: GameState['potionTable']): RunFloorPlan {
    const step = getFloorStep(depth);
    const colorOf = (eff: PotionEffectId) => (Object.keys(table) as PotionColorId[]).find((c) => table[c] === eff);
    return {
      rooms, workshop: sp.workshops[step - 1] ?? null,
      chestPlan: { ...(sp.floors[step - 1] ?? { chests: [], trials: [] }), sign: sp.sign === step - 1 },
      camp: sp.camp === undefined ? undefined : sp.camp === step - 1,
      well: sp.well === step - 1, rule: sp.rule?.step === step - 1 ? sp.rule.id : undefined,
      healColor: colorOf('heal'), fireColor: colorOf('fire'), frostColor: colorOf('frost'), floatColor: colorOf('levitate'), smokeColor: colorOf('smoke'),
    };
  }

  private noteWorkshop(floor: DungeonFloor): void {
    // Bölge sınavı bu kata sığmadıysa bir sonrakine kalır.
    const sp = this.state.stagePlan, own = BIOME_TRIALS[getBiome(floor.depth).index - 1];
    if (sp && sp.sign === getFloorStep(floor.depth) - 1 && !(floor.trials ?? []).some((t) => t.id === own.id)) sp.sign++;
    // Dökülen anahtar yalnız kendi katının kilidine uyar.
    this.state.hero.inventory = this.state.hero.inventory.filter((i) => i.visual !== 'key_cast');
    if ((floor.rooms ?? []).some((r) => r.roomType === 'forge' || r.roomType === 'armory')) this.state.lastWorkshopDepth = floor.depth;
  }

  /** İlk kez görülen canavarın tek cümlelik kuralı; turda en çok bir tane. */
  private introduceNewKinds(): void {
    if (this.getGameMode() !== 'dungeon') return;
    let met = false, named = false;
    for (const en of this.state.enemies) {
      if (en.hp <= 0 || en.submerged || this.isSeated(en) || !KIND_LORE[en.kind] || this.lore.met.includes(en.kind) || !this.isVisible(en.x, en.y)) continue;
      this.lore.met.push(en.kind);
      met = true;
    }
    for (const en of this.state.enemies) {
      if (!en.rare || en.rareSeen || en.hp <= 0 || en.submerged || !this.isVisible(en.x, en.y)) continue;
      const who = RARES[en.rare];
      en.rareSeen = true;
      this.lore.rares[en.rare] ??= 0;
      met = true;
      this.emit({ type: 'rare_seen', phase: 'hero', x: en.x, y: en.y, actorId: en.id, rare: en.rare });
      this.emit({ type: 'tip', phase: 'hero', x: en.x, y: en.y, text: `${who.name}, ${who.title}: ${who.rule}` });
      this.addLog(`${who.name}, ${who.title}: ${who.rule}`, 'memory');
      named = true;
    }
    if (met) this.persistLore();
    for (const en of this.state.enemies) {
      if (!en.fallen || en.hp <= 0 || !this.isVisible(en.x, en.y)) continue;
      en.fallen = undefined;
      this.addLog(`Yukarıdan düşen ${en.name} burada. ${en.hp < en.maxHp * 0.4 ? 'Zor ayakta duruyor.' : 'Yaralı ama ayakta.'}`, 'warn');
    }
    if (named) return;
    const f = this.state.floor, h = this.state.hero;
    const stone = f.well && !f.well.done ? f.well.path[f.well.at] : undefined;
    if (stone && this.wellSeen !== f.depth && this.isVisible(stone.x, stone.y)) {
      this.wellSeen = f.depth;
      if (!hasSeenTip('well')) { this.emitTipOnce('well'); return; }
      if (f.well!.at === 0) this.addLog(INFO_MARK + WELL_HINT, 'memory');
    }
    if (!hasSeenTip('pit')) {
      for (let y = h.y - 4; y <= h.y + 4; y++) for (let x = h.x - 4; x <= h.x + 4; x++) {
        if (x >= 0 && y >= 0 && x < f.width && y < f.height && f.tiles[y * f.width + x] === Tile.Chasm && this.isVisible(x, y)) { this.emitTipOnce('pit'); return; }
      }
    }
    for (const en of this.state.enemies) {
      const rule = KIND_RULES[en.kind];
      if (!rule || en.rare || en.hp <= 0 || en.submerged || !this.isVisible(en.x, en.y)) continue;
      const key = `kind_${en.kind}` as const;
      if (hasSeenTip(key)) continue;
      markTipSeen(key);
      this.emit({ type: 'tip', phase: 'hero', x: en.x, y: en.y, text: rule });
      this.addLog(INFO_MARK + rule, 'memory');
      return;
    }
  }

  // 7.5 First-Time Contextual Tip Emitter (shown at most once across sessions!)
  private wellSeen = 0;
  /** Boşluğun kenarında ilk dokunuş sorar, ikincisi atlar */
  private pitAsk = '';

  private emitTipOnce(tipId: TipId): void {
    if (this.getGameMode() !== 'dungeon') return;
    if (hasSeenTip(tipId)) return;
    markTipSeen(tipId);
    const msgs: Record<TipId, string> = {
      affinity: 'Zaaf ve Direnç: Her canavar türü başka bir hasara zayıf, bir başkasına dayanıklıdır. Zaafını bulunca günlüğüne yazılır.',
      surprise: 'Sürpriz Saldırı: Seni görmeyen veya uyuyan düşmana ilk vuruşun her zaman kritik vurur.',
      noise: 'Gürültü: Ağır adımlar ve su sıçramaları yakındaki düşmanları uyandırır; çimenler sesini kısar.',
      water_crit: 'Suda Kritik: Su veya buz üstünde dengesini kaybeden hedeflere her vuruş garanti kritik olur.',
      heavy_attack: 'Ağır Darbe: Kırmızı uyarılı saldırı bir sonraki tur çok sert iner — geri çekil veya siper al.',
      search: 'İzini Kaybettirdin: Soru işaretli düşman seni son gördüğü yerin çevresinde arar. Birkaç tur görünmezsen vazgeçer.',
      lock_door: 'Kapıyı Kilitle: Anahtarın varsa yanındaki kapıyı kilitleyebilirsin. Canavar kırana kadar zaman kazanırsın.',
      pillar: 'Sütunu Devir: Yanındaki sütunu itip kovalayanın üstüne yıkabilirsin. Molozu yolu kapatır.',
      hide: 'Saklandın: Uzun çimenlerin arasında beklediğin sürece uzaktaki düşmanlar seni göremez.',
      wet: 'Islak: Alev tutmaz, ama ayazda hemen donar ve elektrik daha çok çarpar. Birkaç turda kurur.',
      oil: 'Yağ: Basan kayar. Bir kıvılcım bütün birikintiyi tutuşturur.',
      smoke: 'Duman: İçinden ötesi görünmez. Duman arkanda kalırsa kovalayan izini kaybeder.',
      well: WELL_HINT,
      rule_dark: RULE_INFO.dark.hint,
      rule_flood: RULE_INFO.flood.hint,
      pit: 'Boşluk: İttiğin düşman alt kata düşer. Ölmezse yaralı hâlde seni orada bekler. Sen de atlayabilirsin.',
      float: 'Süzülüyorsun: Tuzak, su, yağ, lav ve uçurum altında kalır. Süre bitince neyin üstündeysen ona inersin.',
      bait: 'Yem: Yere bıraktığın ya da attığın et hayvanları çeker. Yerken sana sırtları dönüktür.',
      limp: 'Topallıyor: Ağır yaralı canavar yürürken duraksar. Ondan kaçmak da onu yakalamak da kolaylaşır.',
      mood: 'Arkadaşı Öldü: Kimi canavar korkup kaçar, kimi öfkelenir. Öfkeli olan sert vurur ama kendini korumaz.',
      pack: 'Sürü: Birlikte avlananlar çevreni sarınca atılır. Sırtını duvara ver ya da biri yalnızken saldır.',
      web: 'Ağ: Takılan iki tur yürüyemez, kesen silahla bir tur. Ateş bütün ağı yakar, canavarlar da takılır.',
      gaze: 'Mermer Bakire: Yüzün ona dönükken taş kesilir. Dönüp gidersen peşinden gelir.',
      magnet: 'Mıknatıs: Üstündeki metal zırh ve silah ne kadar ağırsa o kadar çekilirsin.',
      gust: 'Körük: Yükün ağırsa daha az savrulursun. Sırtın duvara ya da boşluğa dönük durma.',
      dread: 'Ateş Korkusu: Hayvanlar ateşe yaklaşmaz. Alevin yanında soluklanabilirsin ama bir süre sonra alışırlar.',
    };
    this.emit({ type: 'tip', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, tipId, text: msgs[tipId] });
    this.addLog(INFO_MARK + msgs[tipId], 'memory');
  }

  // 7.1 Traveling Merchant helpers & purchases
  isAdjacentToMerchant(): boolean {
    const m = this.state.floor.merchant;
    if (!m) return false;
    const h = this.state.hero;
    return Math.max(Math.abs(h.x - m.x), Math.abs(h.y - m.y)) <= 1;
  }

  buyMerchantOffer(offerId: string): boolean {
    if (!this.state.alive) return false;
    const m = this.state.floor.merchant;
    if (!m) return false;
    const offer = m.offers.find((o) => o.id === offerId && !o.sold);
    if (!offer) return false;
    const h = this.state.hero;
    const disc = h.merchantDiscountPct ?? 0;
    const effPrice = Math.max(1, Math.round(offer.price * (1 - disc / 100)));
    if (h.gold < effPrice) {
      this.addLog(`Yetersiz altın! ${effPrice} altın gerekli (Mevcut: ${h.gold}).`, 'warn');
      return false;
    }
    h.gold -= effPrice;
    if (disc > 0) {
      h.merchantDiscountPct = 0;
      this.addLog(`Kurtardığın esirin selamıyla %${disc} indirim kazandın!`, 'memory');
    }
    if ((offer.left ?? 1) > 1) {
      offer.left!--;
      offer.price = Math.round(offer.price * HEAL_RAISE);
    } else offer.sold = true;
    const bought = { ...offer.item, id: this.state.nextEntityId++ };
    if (offerId === 'heal' && bought.potionColor && !this.isPotionIdentified(bought.potionColor)) this.state.identifiedPotions.push(bought.potionColor);
    this.emit({ type: 'pickup', phase: 'hero', x: h.x, y: h.y, itemVisual: bought.visual, itemQuality: bought.quality, text: bought.name });
    this.addToInventoryOrDrop(bought, h.x, h.y);
    this.addLog(`Gezgin Tüccardan ${this.getItemDisplayName(bought)} aldın (-${effPrice} altın).`, 'good');
    saveGame(this.state);
    return true;
  }

  merchantIdentifyItem(itemId: number): boolean {
    if (!this.state.alive) return false;
    const m = this.state.floor.merchant;
    if (!m) return false;
    const h = this.state.hero;
    const item = this.getItemById(itemId);
    if (!item || this.isItemIdentified(item)) return false;
    if (h.gold < m.identifyCost) {
      this.addLog(`Tanımlama için ${m.identifyCost} altın gerekli.`, 'warn');
      return false;
    }
    h.gold -= m.identifyCost;
    item.identified = true;
    if (item.cursed) item.cursedKnown = true;
    this.emit({ type: 'sharpen', phase: 'hero', x: h.x, y: h.y, itemVisual: item.visual, text: 'TANIMLANDI!' });
    this.addLog(`Gezgin Tüccar eşyayı inceledi: ${this.getItemDisplayName(item)} (-${m.identifyCost} altın).`, 'memory');
    saveGame(this.state);
    return true;
  }

  getItemSellValue(item: Item): number {
    if (item.isQuestMithrilSword || item.kind === 'key' || item.kind === 'gold' || item.kind === 'chest' || item.kind === 'stone') return 0;
    const isId = this.isItemIdentified(item);
    let val = 10;
    if (item.kind === 'weapon' || item.kind === 'head' || item.kind === 'body' || item.kind === 'boots') {
      if (!isId) {
        val = item.kind === 'weapon' ? 18 : 16;
      } else {
        const qStep = (item.quality ?? -3) + 3; // 0..6
        const base = item.kind === 'weapon' ? 18 : item.kind === 'body' ? 18 : 14;
        val = base + qStep * 9 + (item.enchant ?? 0) * 14 + (item.isSpecial ? 14 : 0);
      }
    } else if (item.kind === 'trinket') {
      if (!isId) {
        val = item.trinketType === 'necklace' ? 28 : 20;
      } else {
        val = (item.trinketType === 'necklace' ? 38 : 24) + (item.enchant ?? 0) * 14;
      }
    } else if (item.kind === 'artifact') {
      val = 42 + ((item.tier ?? 1) - 1) * 16;
    } else if (item.kind === 'spellbook') {
      const tier = item.bookTier ?? 1;
      val = item.isBlankBook ? 14 : tier === 3 ? 85 : tier === 2 ? 50 : 24;
    } else if (item.kind === 'whetstone' || item.kind === 'armorkit') {
      val = 18;
    } else if (item.kind === 'potion') {
      val = 14;
    } else if (item.kind === 'scroll') {
      val = 14;
    } else if (item.kind === 'food') {
      val = item.visual === 'food_cooked_meat' ? 22 : 12;
    }
    if (isId && item.cursed && item.cursedKnown) {
      val = Math.max(6, Math.round(val * 0.5));
    }
    return Math.max(5, Math.round(val));
  }

  sellItemToMerchant(itemId: number): boolean {
    if (!this.state.alive) return false;
    const m = this.state.floor.merchant;
    if (!m || !this.isAdjacentToMerchant()) return false;
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx < 0) return false;
    const item = h.inventory[idx];
    if (this.getEquippedSlotOf(item.id)) {
      this.addLog('Önce giyili eşyayı çıkarman gerek!', 'warn');
      return false;
    }
    const price = this.getItemSellValue(item);
    if (price <= 0) {
      this.addLog('Tüccar bu eşyayı satın almıyor.', 'warn');
      return false;
    }
    const label = this.getItemDisplayName(item);
    if ((item.qty ?? 1) > 1) {
      item.qty = (item.qty ?? 1) - 1;
    } else {
      h.inventory.splice(idx, 1);
      for (const page of h.quickPages) {
        for (let i = 0; i < page.length; i++) {
          if (page[i] === item.id) page[i] = null;
        }
      }
    }
    h.gold += price;
    this.emit({ type: 'pickup', phase: 'hero', x: h.x, y: h.y, isGold: true, itemVisual: 'gold', text: `+${price}g` });
    this.addLog(`${label} eşyasını tüccara sattın (+${price} altın).`, 'good');
    saveGame(this.state);
    return true;
  }

  // =========================================================================
  // SAVAŞÇI USTA KULÜBESİ (WEAPON MASTER NPC, QUEST & 5 WEAPON SKILLS)
  // =========================================================================
  isAdjacentToWeaponMaster(): boolean {
    const wm = this.state.floor.weaponMaster;
    if (!wm) return false;
    const h = this.state.hero;
    return Math.max(Math.abs(h.x - wm.x), Math.abs(h.y - wm.y)) <= 1;
  }

  /** Kat sakinleri: saldırı sürerken dövüşen bedenleri burada durur */
  private folk: Array<{ n: FloorFolk; body: Enemy }> | undefined;

  private get folkHere(): FloorFolk[] {
    const f = this.state.floor;
    return [f.weaponMaster, f.merchant, ...(f.roomProps ?? []).filter((p) => !p.used && (p.kind === 'prisoner' || p.kind === 'clan_envoy'))].filter((n): n is FloorFolk => !!n);
  }

  private get folkCalm(): boolean {
    return !this.folk && this.folkHere.length > 0;
  }

  /** Henüz dokunulmamış sakin: vurulabilir ama düşman sayılmaz */
  private isSeated(en: Enemy): boolean {
    return !!en.passiveUntilHit && !!this.folk?.some((s) => s.body === en);
  }

  private isFolk(en: Enemy): boolean {
    return !!en.folk || en.kind === 'weapon_master' || en.kind === 'merchant' || en.kind === 'prisoner' || en.clanRole === 'envoy';
  }

  private folkBody(n: FloorFolk): Enemy {
    const f = this.state.floor, depth = Math.max(1, f.depth);
    n.bodyId ??= this.state.nextEntityId++;
    if (n === f.weaponMaster) return createEnemyForDepth('weapon_master', depth, n.bodyId, n.x, n.y);
    if (n === f.merchant) return createEnemyForDepth('merchant', depth, n.bodyId, n.x, n.y);
    const clan = (n as FloorRoomProp).clan;
    if (!clan) return createEnemyForDepth('prisoner', depth, n.bodyId, n.x, n.y);
    const en = createEnemyForDepth(CLANS[clan].kind, depth, n.bodyId, n.x, n.y);
    en.maxHp = en.hp = Math.round(en.maxHp * 1.6);
    return Object.assign(en, {
      name: `${CLANS[clan].name} Elçisi`, clanRole: 'envoy', dmg: Math.round(en.dmg * 1.1), xpValue: Math.round(en.xpValue * 2),
      state: 'wandering', passiveUntilHit: true, immuneToSurprise: true,
    } satisfies Partial<Enemy>);
  }

  /** Sakinler canavar değildir; yalnız senin saldırın sürerken vurulabilirler. Dokunulmayan yerine döner, her biri kendi hesabını görür. */
  private withFolk<T>(act: () => T): T {
    const floor = this.state.floor, sat = this.folkHere.map((n) => ({ n, body: Object.assign(this.folkBody(n), { folk: true }) }));
    this.folk = sat;
    this.standEnvoys(false);
    this.state.enemies.push(...sat.map((s) => s.body));
    try {
      return act();
    } finally {
      this.folk = undefined;
      for (const { n, body } of sat) {
        if (this.state.floor === floor) {
          if (!this.folkHere.includes(n)) { if (!body.passiveUntilHit) continue; }
          else if (this.folkTouched(n, body)) {
            if (body.hp > 0) this.provokeEnemy(body, false);
            else this.angerFolk(body);
            continue;
          }
        }
        this.state.enemies = this.state.enemies.filter((e) => e !== body);
      }
      if (this.state.floor === floor) this.standEnvoys(true);
    }
  }

  /** Konuşurken elçinin karesi geçilmez; saldırı sürerken açılır ki atılan şey ona ulaşsın */
  private standEnvoys(calm: boolean): void {
    for (const n of this.folkHere) if ('clan' in n && n.clan) this.setTile(n.x, n.y, calm ? Tile.TrialStone : n.under ?? Tile.Floor);
  }

  private folkTouched(n: FloorFolk, b: Enemy): boolean {
    return !b.passiveUntilHit || b.hp < b.maxHp || b.x !== n.x || b.y !== n.y
      || [b.burnTurns, b.frozenTurns, b.chillTurns, b.stunTurns, b.poisonTurns, b.bleedTurns, b.confusedTurns, b.blindTurns, b.waterPrisonTurns, b.pinTurns, b.sunderTurns, b.floatTurns].some((q) => (q ?? 0) > 0);
  }

  /** Senden kalan alev, dalga ya da hortum bir sakine uzanabilir mi */
  private folkInReach(): boolean {
    const f = this.state.floor;
    if (f.tsunamis?.length || f.rods?.length) return true;
    return this.folkHere.some((n) => {
      const by = (x: number, y: number, r: number) => Math.max(Math.abs(x - n.x), Math.abs(y - n.y)) <= r;
      return (f.hazards ?? []).some((z) => z.hero && by(z.x, z.y, 2)) || (f.fireWaves ?? []).some((w) => by(w.cx, w.cy, 3)) || (f.vortices ?? []).some((v) => by(v.cx, v.cy, 4));
    });
  }

  /** Saldırıya uğrayan sakin artık karşında. Yalnız kendisi: başka kattakiler bunu bilmez */
  private angerFolk(en: Enemy): void {
    const f = this.state.floor, n = this.folkHere.find((q) => q.bodyId === en.id), up = en.hp > 0;
    if (!n) return;
    this.emit({ type: 'npc_mad', phase: 'hero', x: n.x, y: n.y, actorId: en.id, enemyKind: en.kind });
    if (!up) this.addLog(`${en.name} yere yıkıldı.`, 'danger');
    const left = (kind: FloorRemain['kind'], more: Partial<FloorRemain> = {}) => { (f.remains ??= []).push({ kind, x: n.x, y: n.y, ...more }); };
    if (n === f.weaponMaster) { this.angerMaster(f.weaponMaster, en); return; }
    if (f.merchant && n === f.merchant) {
      if (up) this.addLog(`${en.name} tezgâhını kapattı: "Haydut!"`, 'danger');
      const rest = f.merchant.offers.filter((o) => !o.sold);
      en.guaranteedDrop = rest[randInt(0, rest.length - 1)]?.item;
      en.purse = 20 + f.depth * 5 + randInt(0, 10);
      f.merchant = undefined;
      left('rug');
      return;
    }
    const prop = n as FloorRoomProp;
    if (prop.clan) {
      if (up) this.addLog(`${en.name} silahına davrandı: "Elçiye el kalkmaz!"`, 'danger');
      this.dropClanProp(prop);
      left('banner', { clan: prop.clan });
      return;
    }
    prop.used = true;
    left('cage', { broken: true });
    if (!prop.hasReward) this.revealGhost(prop, en);
    else if (up) this.addLog('Esir kafesini parçaladı: "Sen de onlardansın!"', 'danger');
  }

  /** Kafesteki esir aslında hayaletse yüzünü gösterir. en: dövüşe girmiş bedeni */
  private revealGhost(p: FloorRoomProp, en?: Enemy): void {
    const h = this.state.hero, depth = this.state.floor.depth;
    const amb = createEnemyForDepth(depth >= 6 ? 'mirror_wraith' : 'wraith', depth, en?.id ?? this.state.nextEntityId++, p.x, p.y);
    amb.name = `Kılık Değiştirmiş ${amb.name}`;
    amb.state = 'hunting'; amb.lastSeenX = h.x; amb.lastSeenY = h.y;
    if (en) { en.immuneToSurprise = undefined; Object.assign(en, amb); }
    else this.state.enemies.push(amb);
    this.emit({ type: 'npc_free', phase: 'enemy', x: p.x, y: p.y, actorId: amb.id, text: 'PUSU!', broken: true });
    this.addLog('Kafesteki esir bir hayaletmiş, üstüne atıldı!', 'danger');
  }

  /** Saldırıya uğrayan Usta: görev iptal */
  private angerMaster(wm: FloorWeaponMaster, en: Enemy): void {
    if (en.hp > 0) this.addLog(`${en.name} sopasını kavradı: "Bunu ödeyeceksin!"`, 'danger');
    this.state.floor.weaponMaster = undefined;
    if (!wm.taughtSkillId) this.addLog('Görevi iptal oldu, sana artık bir şey öğretmez.', 'warn');
    const sword = [...this.state.hero.inventory, ...this.state.groundItems, ...this.state.enemies.map((e) => e.guaranteedDrop)].find((i) => i?.isQuestMithrilSword);
    if (sword) {
      sword.isQuestMithrilSword = undefined;
      sword.desc = 'Savaşçı Usta’nın kaybettiği kadim Mitril kılıcı. Onu bekleyen kimse kalmadı.';
    }
  }

  /** Tüccar: aradaysa şişe kaldırır, sonraki tur işaretlediği yere atar; dibine girersen fenerini savurup geri çekilir. true: turunu harcadı */
  private merchantMove(en: Enemy, sees: boolean, d: number): boolean {
    const h = this.state.hero;
    if (en.folkCd) en.folkCd--;
    if (en.charging) {
      const x = en.aimTargetX ?? h.x, y = en.aimTargetY ?? h.y, el = en.flask ?? 'fire';
      en.charging = false;
      en.aimTargetX = en.aimTargetY = undefined;
      en.folkCd = 2;
      en.flask = el === 'fire' ? 'water' : 'fire';
      const hit = h.x === x && h.y === y;
      this.emit({ type: 'npc_flask', phase: 'enemy', x, y, fromX: en.x, fromY: en.y, actorId: en.id, element: el });
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        // Alev dört yana yalar; ayaz yalnız düştüğü kareyi tutar
        if ((dx || dy) && (el !== 'fire' || !this.hasClearShotTilePath(x, y, x + dx, y + dy))) continue;
        this.addOrRefreshHazard(x + dx, y + dy, el === 'fire' ? 'fire' : 'frost', dx || dy ? 2 : 3);
      }
      if (hit) this.applyMagicDamageToHero(Math.round(en.dmg * 1.3), el, `${en.name} (Şişe)`, en);
      else if (this.isVisible(x, y)) this.addLog(`${en.name} şişesini boşa attı.`, 'good');
      return true;
    }
    if (!sees || h.invisibleTurns > 0) return false;
    if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
    if (d <= 1) {
      if ((en.blows ?? 0) > 0 && this.stepAway(en)) { en.blows = 0; return true; }
      en.blows = 1;
      return false;
    }
    if (d <= 5 && !en.folkCd && this.hasClearShotTilePath(en.x, en.y, h.x, h.y)) {
      en.charging = true;
      en.aimTargetX = h.x;
      en.aimTargetY = h.y;
      this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, text: 'ŞİŞE!' });
      this.addLog(`${en.name} ${en.flask === 'water' ? 'ayaz' : 'alev'} şişesini kaldırdı! Yerinden çekil.`, 'warn');
      return true;
    }
    return d <= 4 && !!en.folkCd;
  }

  /** Esir: zinciri iki kare öteye uzanır, sonra toplaması gerekir */
  private prisonerMove(en: Enemy, sees: boolean, d: number): boolean {
    const h = this.state.hero;
    if (en.folkCd) en.folkCd--;
    if (d !== 2 || !sees || en.folkCd || h.invisibleTurns > 0 || !this.hasClearShotTilePath(en.x, en.y, h.x, h.y)) return false;
    en.folkCd = 3;
    if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
    this.applyPhysicalDamageToHero(Math.round(en.dmg * 0.8), en.dmgType, `${en.name} (Zincir)`, false, en, true);
    return true;
  }

  /** Usta: iki vuruştan sonra sopasını kaldırır, sonraki tur dibindeysen ağır iner. true: turunu harcadı */
  private masterMove(en: Enemy, d: number): boolean {
    const h = this.state.hero, near = d <= 1 && h.invisibleTurns <= 0;
    if (en.charging) {
      en.charging = false;
      en.blows = 0;
      const x = en.aimTargetX ?? h.x, y = en.aimTargetY ?? h.y;
      en.aimTargetX = en.aimTargetY = undefined;
      if (near) {
        if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
        this.applyPhysicalDamageToHero(Math.round(en.dmg * 1.7), en.dmgType, `${en.name} (Ağır Darbe)`, false, en);
      } else {
        this.emit({ type: 'enemy_attack', phase: 'enemy', x, y, fromX: en.x, fromY: en.y, targetX: x, targetY: y, actorId: en.id, enemyKind: en.kind, dmgType: en.dmgType, value: 0, zeroReason: 'miss', text: 'BOŞA GİTTİ' });
        this.addLog(`${en.name} ağır darbesini boşa indirdi.`, 'good');
      }
      return true;
    }
    if (!near) return false;
    if ((en.blows ?? 0) >= 2) {
      en.charging = true;
      en.aimTargetX = h.x;
      en.aimTargetY = h.y;
      if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
      this.emitTipOnce('heavy_attack');
      this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, text: 'AĞIR DARBE!' });
      this.addLog(`${en.name} sopasını başının üstüne kaldırdı! Dibinden çekil.`, 'warn');
      return true;
    }
    en.blows = (en.blows ?? 0) + 1;
    return false;
  }

  hasQuestMithrilSword(): Item | undefined {
    return this.state.hero.inventory.find((i) => !!i.isQuestMithrilSword);
  }

  acceptWeaponMasterQuest(): boolean {
    const wm = this.state.floor.weaponMaster;
    if (!wm || wm.questAccepted) return false;
    wm.questAccepted = true;
    const carrier = this.state.enemies.find((e) => e.id === wm.carrierEnemyId && e.hp > 0);
    this.addLog(
      carrier
        ? `Savaşçı Usta görevi kabul edildi! Bu katta dolaşan ${carrier.name} canavarını yenip Mitril Kılıcı geri getir.`
        : 'Savaşçı Usta görevi kabul edildi! Bu kattaki kayıp Mitril Kılıcı bulup Ustaya geri getir.',
      'memory'
    );
    saveGame(this.state);
    return true;
  }

  turnInMithrilSword(): boolean {
    const wm = this.state.floor.weaponMaster;
    if (!wm || wm.questCompleted) return false;
    const sword = this.hasQuestMithrilSword();
    if (!sword) return false;
    const h = this.state.hero;
    if (h.equipment.weapon === sword.id) {
      h.equipment.weapon = null;
    }
    h.inventory = h.inventory.filter((i) => i.id !== sword.id);
    for (const page of h.quickPages) {
      for (let q = 0; q < 4; q++) if (page[q] === sword.id) page[q] = null;
    }
    wm.questAccepted = true;
    wm.questCompleted = true;
    this.recalcDerivedVitals(false);
    this.emit({ type: 'levelup', phase: 'hero', x: h.x, y: h.y, text: 'GÖREV TAMAMLANDI!' });
    this.addLog('Savaşçı Usta kayıp Mitril Kılıcına kavuştu! Sana özel bir Silah Sanatı öğretmeyi teklif ediyor!', 'good');
    saveGame(this.state);
    return true;
  }

  learnWeaponSkill(skillId: WeaponSkillId, bypassMaster = false): LearnedWeaponSkill | null {
    const h = this.state.hero;
    const wm = this.state.floor.weaponMaster;
    if (!bypassMaster) {
      if (!wm || !wm.questCompleted || wm.taughtSkillId) return null;
    }
    if (!h.learnedWeaponSkills) h.learnedWeaponSkills = [];
    if (h.learnedWeaponSkills.some((s) => s.skillId === skillId)) {
      this.addLog('Bu silah sanatını zaten biliyorsun!', 'warn');
      return null;
    }
    const meta = WEAPON_SKILL_CATALOG[skillId];
    const learned: LearnedWeaponSkill = {
      id: this.state.nextEntityId++,
      skillId,
      weaponClass: meta.weaponClass,
      name: meta.name,
      desc: meta.desc,
      range: meta.range,
      cooldown: meta.cooldown,
      mpCost: meta.mpCost,
    };
    h.learnedWeaponSkills.push(learned);
    if (!bypassMaster && wm) wm.taughtSkillId = skillId;

    // Auto-place in first empty Quick-Belt slot (Page 1 or Page 2) for instant access!
    let placed = false;
    for (let p = 0; p < 2 && !placed; p++) {
      for (let s = 0; s < 4; s++) {
        if (h.quickPages[p][s] === null) {
          h.quickPages[p][s] = learned.id;
          placed = true;
          break;
        }
      }
    }

    this.emit({ type: 'levelup', phase: 'hero', x: h.x, y: h.y, spellId: skillId, text: `${meta.name.toLocaleUpperCase('tr')}!` });
    this.addLog(`Savaşçı Ustadan ${meta.classLabel} Sanatı öğrendin: ${meta.name}!`, 'memory');
    saveGame(this.state);
    return learned;
  }

  getLearnedWeaponSkillById(id: number | null | undefined): LearnedWeaponSkill | undefined {
    if (id === null || id === undefined) return undefined;
    return (this.state.hero.learnedWeaponSkills ?? []).find((s) => s.id === id);
  }

  getWeaponSkillCooldown(skillId: WeaponSkillId): number {
    return this.state.hero.weaponSkillCooldowns?.[skillId] ?? 0;
  }

  getEquippedWeaponClass(): WeaponClassId | null {
    const w = this.getItemById(this.state.hero.equipment.weapon);
    return getWeaponClassFromVisual(w?.visual);
  }

  private rollWeaponSkillHit(
    enemy: Enemy,
    opts: { flatDmgBonus: number; bonusCritChance?: number; dmgLabel?: string; skipAttackEvent?: boolean; power?: number; ignoreArmor?: boolean }
  ): { dmg: number; killed: boolean; isCrit: boolean; blocked: boolean } {
    const h = this.state.hero;
    const st = this.getHeroStats();
    const w = this.getItemById(h.equipment.weapon);
    const wVis = w?.visual;
    const wGrip: '1h' | '2h' | undefined = w ? computeWeaponGrip(w.visual, w.weight ?? 6, w.ranged) : undefined;
    const isSurprise = this.isSurpriseAttack(enemy);
    if (h.invisibleTurns > 0) h.invisibleTurns = 0;
    if (h.cloakAmbushReady) h.cloakAmbushReady = false;

    if (this.isPhased(enemy) && !isSurprise) {
      enemy.state = 'hunting';
      enemy.lastSeenX = h.x;
      enemy.lastSeenY = h.y;
      enemy.sawHeroLastTurn = true;
      this.emit({
        type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y,
        actorId: enemy.id, enemyKind: enemy.kind, value: 0, physImmune: true, zeroReason: 'stopped', text: 'DURDURULDU!',
      });
      return { dmg: 0, killed: false, isCrit: false, blocked: true };
    }

    const calm = isSurprise ? this.rememberCalm(enemy) : null;
    this.provokeEnemy(enemy, isSurprise);
    enemy.state = 'hunting';
    enemy.lastSeenX = h.x;
    enemy.lastSeenY = h.y;
    enemy.sawHeroLastTurn = true;
    if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;

    const enemyTile = this.getTile(enemy.x, enemy.y);
    const isUnstable = !isFlying(enemy.kind) && KIND_SPECS[enemy.kind].family !== 'deep'
      && (isWaterMaterial(enemyTile) || enemyTile === Tile.FrozenWater);
    if (st.dmgType === 'crush') this.crackShell(enemy);
    const totalCritChance = st.critChance + (opts.bonusCritChance ?? 0);
    const isCrit = isSurprise || isUnstable || (Math.random() * 100 < totalCritChance);
    const critExtra = w?.weaponTrait === 'backstab' ? 50 : 0;

    // Flat +1 / +2 added cleanly to the normal weapon attack roll (not changing min/max!)
    let raw = randInt(st.minDmg, st.maxDmg) + opts.flatDmgBonus;
    if (isCrit) raw = Math.round(raw * (1 + (st.critDmgPct + critExtra) / 100));

    const aff = getAffinity(enemy, st.dmgType);
    this.recordDiscoveredAffinity(enemy.kind, st.dmgType, aff);
    const lensMul = enemy.lensMarked ? 1.5 : 1;
    if (enemy.lensMarked) enemy.lensMarked = false;
    raw = Math.round(raw * aff * lensMul * (opts.power ?? 1));

    const inMoon = enemy.kind === 'moon_monk' && this.isInMoonbeam(enemy.x, enemy.y);
    const baseProt = enemy.prot + (inMoon ? 1 : 0);
    const enemyDef = opts.ignoreArmor || w?.weaponTrait === 'pierce_armor'
      ? 0
      : Math.max(0, baseProt - Math.round(baseProt * (st.armorPenPct / 100)));
    let dmg = Math.max(0, raw - enemyDef);

    if (dmg <= 0) {
      this.emit({
        type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y,
        actorId: enemy.id, enemyKind: enemy.kind, value: 0, zeroReason: 'blocked', text: 'ENGELLENDİ!',
      });
      return { dmg: 0, killed: false, isCrit, blocked: true };
    }

    if ((enemy.frozenTurns ?? 0) > 0) {
      enemy.frozenTurns = 0;
      const shatterBonus = randInt(2, 4);
      dmg += shatterBonus;
      this.emit({ type: 'ice_shatter', phase: 'hero', x: enemy.x, y: enemy.y, value: shatterBonus, text: `BUZ KIRILDI +${shatterBonus}!` });
    }
    if ((h.electricWeaponTurns ?? 0) > 0 && enemy.hp > 0) {
      const eAff = getAffinity(enemy, 'electric');
      const eBonus = Math.max(0, Math.round(randInt(1, 5) * eAff));
      if (eBonus > 0) dmg += eBonus;
    }
    if (this.isHeroInLightZone() && enemy.hp > 0) {
      const lAff = getAffinity(enemy, 'light');
      const lBonus = Math.max(0, Math.round(randInt(2, 4) * lAff));
      if (lBonus > 0) dmg += lBonus;
    }
    dmg += this.rollCoatBonus(enemy, w, dmg) + this.bladeBonus(enemy);

    enemy.hp -= dmg;
    enemy.hitFlash = 1;
    if (enemy.submerged) enemy.submerged = false;
    if (st.lifesteal > 0 && h.hp < h.maxHp) {
      const healed = Math.min(st.lifesteal, h.maxHp - h.hp);
      if (healed > 0) {
        h.hp += healed;
        this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: healed, subtle: true });
      }
    }
    this.recordBestHit(dmg, opts.dmgLabel ?? (w?.name ?? 'Silah Sanatı'));
    if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;

    const killed = enemy.kind !== 'dummy' && enemy.hp <= 0;
    this.applyWeaponOil(enemy, w, dmg, killed);
    if (!opts.skipAttackEvent) {
      this.emit({
        type: 'hero_attack', phase: 'hero',
        x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, targetX: enemy.x, targetY: enemy.y,
        actorId: enemy.id, enemyKind: enemy.kind, dmgType: st.dmgType, weaponVisual: wVis, weaponGrip: wGrip,
        value: dmg, crit: isCrit, surprise: isSurprise, affinity: aff, killed,
        text: isCrit ? `${opts.dmgLabel ? opts.dmgLabel + ' ' : ''}KRİTİK -${dmg}!` : (opts.dmgLabel ? `${opts.dmgLabel} -${dmg}` : undefined),
      });
    }
    if (killed) {
      this.quietKill = !!calm;
      this.onEnemyKilled(enemy, 'physical');
      if (calm) this.hushedKill(enemy, calm);
    } else {
      this.onEnemyWounded(enemy, st.dmgType);
    }
    this.releaseBlade(enemy, killed);
    return { dmg, killed, isCrit, blocked: false };
  }

  /** Silah kaplaması: 1. seviye kitap 1–2, 2. seviye 2–3, 3. seviye 3–4 element hasarı katar. */
  private rollCoatBonus(enemy: Enemy, w: Item | undefined, dmg: number): number {
    if (w?.coatOil === 'moon') return isUndeadOrSpirit(enemy.kind) ? Math.max(2, Math.round(dmg * MOON_BONUS)) : 0;
    if (w?.coatOil === 'ember') {
      const fire = getAffinity(enemy, 'fire');
      this.recordDiscoveredAffinity(enemy.kind, 'fire', fire);
      return fire > 0 && !this.isEmberCoatOut() ? 1 : 0;
    }
    if (!w?.coatElement || enemy.magicImmune) return 0;
    const tier = w.coatTier ?? 1;
    const aff = getAffinity(enemy, w.coatElement);
    this.recordDiscoveredAffinity(enemy.kind, w.coatElement, aff);
    return Math.max(0, Math.round(randInt(tier, tier + 1) * aff));
  }

  /** Köz kaplaması suya basınca söner, sudan çıkınca yeniden parlar. */
  isEmberCoatOut(): boolean {
    return isWaterMaterial(this.getTile(this.state.hero.x, this.state.hero.y));
  }

  /** Oda kaplamasının vuruştan sonraki etkisi. Güç, vuruşun kendisinden gelir. */
  private applyWeaponOil(enemy: Enemy, w: Item | undefined, dmg: number, killed: boolean): void {
    const oil = w?.coatOil;
    if (!oil || dmg <= 0 || enemy.kind === 'dummy' && oil === 'blood') return;
    const h = this.state.hero;
    const proc = (value?: number) => this.emit({
      type: 'coat_proc', phase: 'hero', oil, x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, actorId: enemy.id, value,
    });
    if (oil === 'blood') {
      if (!killed) return;
      const gain = Math.min(h.maxHp - h.hp, Math.max(2, Math.round(h.maxHp * BLOOD_HEAL_SHARE)));
      if (gain <= 0) return;
      h.hp += gain;
      proc(gain);
    } else if (oil === 'moon') {
      if (isUndeadOrSpirit(enemy.kind)) proc();
    } else if (oil === 'venom') {
      const aff = getAffinity(enemy, 'poison');
      this.recordDiscoveredAffinity(enemy.kind, 'poison', aff);
      if (killed || aff <= 0) return;
      const base = Math.max(2, Math.round(dmg * VENOM_SHARE));
      enemy.poisonDmg = (enemy.poisonTurns ?? 0) > 0 ? Math.max(enemy.poisonDmg ?? 0, base) : base;
      enemy.poisonTurns = OIL_TURNS;
      proc();
    } else if (getAffinity(enemy, 'fire') > 1 && !this.isEmberCoatOut()) {
      if (!killed) this.igniteEnemy(enemy, OIL_TURNS, Math.max(1, Math.round(dmg * EMBER_SHARE)));
      proc();
    }
  }

  /** Bileme örsünde: kitabı yakıp elementini silaha işler. Yeni kaplama eskisini siler. */
  coatWeaponWithBook(weaponId: number, bookId: number): boolean {
    if (!this.state.alive || this.state.floor.forgeCharges <= 0) return false;
    const w = this.getItemById(weaponId);
    const idx = this.state.hero.inventory.findIndex((i) => i.id === bookId);
    const book = this.state.hero.inventory[idx];
    if (!w || w.kind !== 'weapon' || w.ranged || !book || book.kind !== 'spellbook' || !book.spellElement) return false;
    this.state.floor.forgeCharges--;
    delete w.coatOil;
    w.coatElement = book.spellElement;
    w.coatTier = book.bookTier ?? 1;
    this.consumeStackable(idx);
    this.emit({ type: 'sharpen', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, itemVisual: w.visual, element: w.coatElement });
    this.addLog(`${book.name} örste yandı; ${ELEMENT_LABELS_TR[w.coatElement]} elementi ${this.getItemDisplayName(w)} üzerine işledi (+${w.coatTier}–${w.coatTier + 1} hasar).`, 'memory');
    saveGame(this.state);
    return true;
  }

  /** Bileme örsünde: metal zırhı eritip asaya büyü gücü katar (Koruma başına +%4, en çok +%20). */
  meltArmorIntoStaff(staffId: number, armorId: number): boolean {
    if (!this.state.alive || this.state.floor.forgeCharges <= 0) return false;
    const staff = this.getItemById(staffId);
    const idx = this.state.hero.inventory.findIndex((i) => i.id === armorId);
    const armor = this.state.hero.inventory[idx];
    if (!staff || getWeaponScaleKind(staff.visual) !== 'staff' || !armor || !isMeltableArmor(armor)) return false;
    if (this.getEquippedSlotOf(armorId)) return false;
    const before = staff.meltedPowerPct ?? 0;
    const gain = Math.min(MAX_MELTED_POWER - before, Math.max(1, armor.prot ?? 1) * MELT_POWER_PER_PROT);
    if (gain <= 0) return false;
    this.state.floor.forgeCharges--;
    staff.meltedPowerPct = before + gain;
    staff.bonusMagicPowerPct = (staff.bonusMagicPowerPct ?? 0) + gain;
    this.consumeStackable(idx);
    this.emit({ type: 'sharpen', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, itemVisual: staff.visual });
    this.addLog(`${armor.name} eridi; ${this.getItemDisplayName(staff)} +%${gain} Büyü Gücü kazandı.`, 'memory');
    saveGame(this.state);
    return true;
  }

  private executeWhirlwindSpin(): boolean {
    const h = this.state.hero;
    const ch = h.weaponChannel;
    if (!ch) return false;
    const adjEnemies = this.state.enemies.filter(
      (e) => e.hp > 0 && !this.isHeroAlly(e) && Math.max(Math.abs(e.x - h.x), Math.abs(e.y - h.y)) <= 1
    );
    const w = this.getItemById(h.equipment.weapon);
    const turnIdx = ch.totalTurns - ch.turnsRemaining + 1;
    this.emit({
      type: 'weapon_whirlwind', phase: 'hero', x: h.x, y: h.y,
      weaponVisual: w?.visual, castStage: turnIdx, castTotal: ch.totalTurns,
    });
    let hitAny = false;
    for (const enemy of adjEnemies) {
      const res = this.rollWeaponSkillHit(enemy, { flatDmgBonus: 1, dmgLabel: 'KASIRGA', skipAttackEvent: true });
      if (!res.blocked) {
        hitAny = true;
        this.emit({
          type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y,
          actorId: enemy.id, enemyKind: enemy.kind, value: res.dmg, crit: res.isCrit,
          text: res.isCrit ? `KRİTİK -${res.dmg}!` : `-${res.dmg}`,
        });
      }
    }
    this.emitNoise(h.x, h.y, 5);
    ch.turnsRemaining--;
    if (ch.turnsRemaining <= 0) {
      h.weaponChannel = undefined;
      this.addLog('Kasırga Dönüşü tamamlandı!', 'good');
    } else {
      this.addLog(`Kasırga Dönüşü dönüyor (${ch.turnsRemaining} tur kaldı — sadece hareket edebilirsin).`, 'memory');
    }
    return hitAny;
  }

  useWeaponSkill(skillId: WeaponSkillId, gx?: number, gy?: number): boolean {
    if (this.folkCalm) return this.withFolk(() => this.useWeaponSkill(skillId, gx, gy));
    if (!this.state.alive) return false;
    const h = this.state.hero;
    if (h.frozenTurns > 0 || (h.stunTurns ?? 0) > 0) {
      this.addLog('Hareket edemiyorken silah sanatı kullanamazsın!', 'warn');
      return false;
    }
    if (h.casting || h.weaponChannel) {
      this.addLog('Şu an başka bir yoğunlaşma sürüyor!', 'warn');
      return false;
    }
    const meta = WEAPON_SKILL_CATALOG[skillId];
    const eqClass = this.getEquippedWeaponClass();
    if (eqClass !== meta.weaponClass) {
      this.addLog(`${meta.name} için elinde ${meta.classLabel} olmalı!`, 'warn');
      return false;
    }
    if (this.getHeroStats().loadTier === 2) {
      this.addLog(`Yükün çok ağır! ${meta.name} yapılamaz — yükünü sınırın 1,5 katının altına indir.`, 'warn');
      return false;
    }
    const cd = this.getWeaponSkillCooldown(skillId);
    if (cd > 0) {
      this.addLog(`${meta.name} hazır değil (${cd} tur bekleme süresi).`, 'warn');
      return false;
    }
    if (h.mp < meta.mpCost) {
      this.addLog(`Yetersiz Mana! (${meta.mpCost} MP gerekli)`, 'warn');
      return false;
    }

    const startCd = () => {
      if (!h.weaponSkillCooldowns) h.weaponSkillCooldowns = {};
      h.weaponSkillCooldowns[skillId] = meta.cooldown;
    };

    // 1. KILIÇ: Kasırga Dönüşü (3-turn movement-only channeling, +1 dmg to all adjacent enemies each turn!)
    if (skillId === 'sword_whirlwind') {
      h.mp -= meta.mpCost;
      startCd();
      h.weaponChannel = { skillId: 'sword_whirlwind', turnsRemaining: 3, totalTurns: 3 };
      const hitAny = this.executeWhirlwindSpin();
      this.endHeroTurn(hitAny);
      return true;
    }

    if (skillId === 'sword_parry' || skillId === 'spear_brace') {
      h.mp -= meta.mpCost;
      startCd();
      h.guard = { skillId, turnsRemaining: skillId === 'spear_brace' ? 3 : 1, held: true };
      this.emit({ type: 'weapon_guard', phase: 'hero', x: h.x, y: h.y, spellId: skillId });
      this.addLog(skillId === 'sword_parry' ? 'Kılıcını kaldırıp darbeyi bekliyorsun.' : 'Mızrağını yere dayadın. Yaklaşan ilk düşman ucuna gelecek.', 'memory');
      this.endHeroTurn(false);
      return true;
    }

    if (skillId === 'staff_overflow') {
      startCd();
      h.freeSpellTurns = OVERFLOW_TURNS + 1;
      this.emit({ type: 'weapon_overflow', phase: 'hero', x: h.x, y: h.y, weaponVisual: this.getItemById(h.equipment.weapon)?.visual });
      this.addLog(`Asan taşıyor: ${OVERFLOW_TURNS} tur içindeki ilk büyün Mana istemez.`, 'memory');
      this.endHeroTurn(false);
      return true;
    }

    if (skillId === 'axe_split' && gx !== undefined && gy !== undefined && this.splitDoor(gx, gy)) {
      h.mp -= meta.mpCost;
      startCd();
      this.endHeroTurn(false);
      return true;
    }

    // Targeted weapon skills require (gx, gy) and a living non-ally enemy!
    if (gx === undefined || gy === undefined) return false;
    const target = this.getEnemyAt(gx, gy);
    if (!target || this.isHeroAlly(target) || !this.isVisible(gx, gy)) {
      this.addLog('Geçerli bir düşman hedef seçmelisin!', 'warn');
      return false;
    }
    const cheb = Math.max(Math.abs(gx - h.x), Math.abs(gy - h.y));
    if (cheb === 0 || cheb > meta.range) {
      this.addLog(`Hedef menzil dışında (Menzil: ${meta.range} kare)!`, 'warn');
      return false;
    }
    if (cheb > 1 && !hasLineOfSight(this.state.floor, h.x, h.y, gx, gy)) {
      this.addLog('Arada engel var — görüş hattın kapalı!', 'warn');
      return false;
    }

    if (gx !== h.x) h.facing = gx > h.x ? 1 : -1;
    const w = this.getItemById(h.equipment.weapon);

    // 2. MIZRAK: Uzun Tepe Darbesi (3-tile reach overhead smash, +2 flat dmg!)
    if (skillId === 'spear_overhead') {
      const line = this.traceLineTiles(h.x, h.y, gx, gy);
      for (let i = 0; i < line.length - 1; i++) {
        const pt = line[i];
        const t = this.getTile(pt.x, pt.y);
        if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen) {
          this.addLog('Mızrak yolunda engel var!', 'warn');
          return false;
        }
      }
      h.mp -= meta.mpCost;
      startCd();
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 2, dmgLabel: 'TEPE DARBESİ', skipAttackEvent: true });
      this.emit({
        type: 'weapon_spear_overhead', phase: 'hero',
        fromX: h.x, fromY: h.y, x: target.x, y: target.y, targetX: target.x, targetY: target.y,
        actorId: target.id, enemyKind: target.kind, weaponVisual: w?.visual,
        value: res.dmg, crit: res.isCrit, killed: res.killed,
        text: res.blocked ? 'ENGELLENDİ!' : (res.isCrit ? `TEPE KRİTİK -${res.dmg}!` : `TEPE DARBESİ -${res.dmg}!`),
      });
      this.addLog(`Mızrağını uzatıp ${target.name} başına indirdin (-${res.dmg})!`, 'good');
      this.emitNoise(target.x, target.y, 4);
      this.endHeroTurn(true);
      return true;
    }

    // 3. YUMRUK: Sarsıcı Darbe (+1 flat dmg, push back 1 tile, 10% confuse 2t, death explosion!)
    if (skillId === 'fist_concussive') {
      h.mp -= meta.mpCost;
      startCd();
      const tx0 = target.x;
      const ty0 = target.y;
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 1, dmgLabel: 'SARSICI', skipAttackEvent: true });
      let pushed = false;
      let slammed = false;
      let confused = false;
      if (!res.killed && target.hp > 0 && target.kind !== 'dummy' && !target.isBoss) {
        const { hit } = this.shove(target, Math.sign(target.x - h.x), Math.sign(target.y - h.y), 1);
        pushed = !hit;
        slammed = hit === 'wall' || hit === 'enemy';
        if (slammed) {
          target.hp -= SLAM_DMG;
          if (target.hp <= 0) this.onEnemyKilled(target, 'wall');
        }
        if (target.hp > 0 && Math.random() < 0.10) {
          target.confusedTurns = Math.max(target.confusedTurns ?? 0, 2);
          confused = true;
        }
      }
      this.emit({
        type: 'weapon_fist_blast', phase: 'hero',
        fromX: h.x, fromY: h.y, x: res.killed ? tx0 : target.x, y: res.killed ? ty0 : target.y,
        targetX: res.killed ? tx0 : target.x, targetY: res.killed ? ty0 : target.y,
        actorId: target.id, enemyKind: target.kind, weaponVisual: w?.visual,
        value: res.dmg, crit: res.isCrit, killed: res.killed,
        text: res.killed
          ? `-${res.dmg}`
          : `-${res.dmg}${slammed ? ` · ÇARPMA -${SLAM_DMG}` : ''}${confused ? ' · ŞAŞIRDI!' : pushed ? ' · İTİLDİ!' : ''}`,
      });
      this.addLog(
        res.killed
          ? `Sarsıcı Darbe ${target.name} düşmanını geriye uçurdu (-${res.dmg})!`
          : `Sarsıcı Darbe ${target.name} hedefine -${res.dmg} vurdu${pushed ? ', 1 kare geri itti' : slammed ? `, çarpınca -${SLAM_DMG} daha aldı` : ''}${confused ? ' ve 2 tur şaşırttı' : ''}!`,
        'good'
      );
      this.emitNoise(tx0, ty0, res.killed ? 7 : 5);
      this.endHeroTurn(true);
      return true;
    }

    // 4. BALTA: Derin Yarık (+2 flat dmg + 3 turns Bleed!)
    if (skillId === 'axe_cleave_bleed') {
      h.mp -= meta.mpCost;
      startCd();
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 2, dmgLabel: 'YARIK', skipAttackEvent: true });
      if (!res.killed && target.hp > 0 && !res.blocked) {
        target.bleedTurns = Math.max(target.bleedTurns ?? 0, 3);
      }
      this.emit({
        type: 'weapon_axe_bleed', phase: 'hero',
        fromX: h.x, fromY: h.y, x: target.x, y: target.y, targetX: target.x, targetY: target.y,
        actorId: target.id, enemyKind: target.kind, weaponVisual: w?.visual,
        value: res.dmg, crit: res.isCrit, killed: res.killed,
        text: res.blocked ? 'ENGELLENDİ!' : `YARIK -${res.dmg} · KANAMA!`,
      });
      this.addLog(`Derin Yarık ile ${target.name} hedefine -${res.dmg} vurdun (3 tur Kanama)!`, 'good');
      this.emitNoise(target.x, target.y, 5);
      this.endHeroTurn(true);
      return true;
    }

    // 5. BIÇAK: Gölge Sıçrayışı (3-tile leap behind enemy, +1 flat dmg, +30% crit chance!)
    if (skillId === 'dagger_shadow_leap') {
      const startX = h.x;
      const startY = h.y;
      const dx = Math.sign(target.x - h.x);
      const dy = Math.sign(target.y - h.y);
      const candidates: Array<{ x: number; y: number }> = [
        { x: target.x + dx, y: target.y + dy },
        { x: target.x + dx, y: target.y },
        { x: target.x, y: target.y + dy },
      ];
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (ox === 0 && oy === 0) continue;
          candidates.push({ x: target.x + ox, y: target.y + oy });
        }
      }
      const land = candidates.find((c) => {
        const t = this.getTile(c.x, c.y);
        return isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.DoorFrozen && !this.getEnemyAt(c.x, c.y) && !(this.state.floor.merchant?.x === c.x && this.state.floor.merchant?.y === c.y) && !(this.state.floor.weaponMaster?.x === c.x && this.state.floor.weaponMaster?.y === c.y);
      });
      if (!land) {
        this.addLog('Hedefin arkasında atlanacak boş yer yok!', 'warn');
        return false;
      }
      h.mp -= meta.mpCost;
      startCd();
      h.x = land.x;
      h.y = land.y;
      if (target.x !== h.x) h.facing = target.x > h.x ? 1 : -1;
      this.refreshVisionAndEchoes();
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 1, bonusCritChance: 30, dmgLabel: 'SIRTTAN', skipAttackEvent: true });
      this.emit({
        type: 'weapon_dagger_leap', phase: 'hero',
        fromX: startX, fromY: startY, x: target.x, y: target.y, targetX: h.x, targetY: h.y,
        actorId: target.id, enemyKind: target.kind, weaponVisual: w?.visual,
        value: res.dmg, crit: res.isCrit, killed: res.killed,
        text: res.isCrit ? `SIRTTAN KRİTİK -${res.dmg}!` : `GÖLGE BIÇAĞI -${res.dmg}!`,
      });
      this.addLog(`Gölge Sıçrayışı ile ${target.name} arkasına atlayıp -${res.dmg} vurdun${res.isCrit ? ' (KRİTİK!)' : ''}!`, 'good');
      this.emitNoise(target.x, target.y, 3);
      this.endHeroTurn(true);
      return true;
    }

    const at0 = { x: target.x, y: target.y };
    const strike = (type: GameEvent['type'], res: { dmg: number; killed: boolean; isCrit: boolean }, extra: Partial<GameEvent> = {}): void => {
      this.emit({
        type, phase: 'hero', fromX: h.x, fromY: h.y, x: at0.x, y: at0.y, targetX: at0.x, targetY: at0.y,
        actorId: target.id, enemyKind: target.kind, weaponVisual: w?.visual, itemQuality: w?.quality,
        value: res.dmg, crit: res.isCrit, killed: res.killed, ...extra,
      });
    };

    if (skillId === 'fist_flurry') {
      h.mp -= meta.mpCost;
      startCd();
      const hits: number[] = [];
      let last = { dmg: 0, killed: false, isCrit: false, blocked: false };
      for (const power of FLURRY_POWER) {
        last = this.rollWeaponSkillHit(target, { flatDmgBonus: 0, dmgLabel: 'SERİ', skipAttackEvent: true, power });
        hits.push(last.dmg);
        if (last.killed) break;
      }
      const total = hits.reduce((a, b) => a + b, 0);
      strike('weapon_flurry', { ...last, dmg: total }, { hits });
      this.addLog(`Seri Yumruk ${target.name} hedefine ${hits.join(' + ')} vurdu!`, 'good');
      this.emitNoise(at0.x, at0.y, 5);
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'axe_split') {
      h.mp -= meta.mpCost;
      startCd();
      this.crackShell(target);
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 1, dmgLabel: 'YARMA', skipAttackEvent: true, ignoreArmor: true });
      strike('weapon_split', res);
      this.addLog(`Odun Yarma ${target.name} zırhını hiçe saydı (-${res.dmg})!`, 'good');
      this.emitNoise(at0.x, at0.y, 6);
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'mace_sunder') {
      h.mp -= meta.mpCost;
      startCd();
      if ((target.sunderTurns ?? 0) <= 0) {
        target.sunderAmt = Math.min(SUNDER_PROT, Math.max(0, target.prot));
        target.prot -= target.sunderAmt;
      }
      target.sunderTurns = 4;
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 1, dmgLabel: 'EZME', skipAttackEvent: true });
      strike('weapon_sunder', res);
      this.addLog(target.sunderAmt ? `${target.name} korumasından ${target.sunderAmt} kaybetti (-${res.dmg}).` : `${target.name} zaten zırhsız (-${res.dmg}).`, 'good');
      this.emitNoise(at0.x, at0.y, 6);
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'mace_quake') {
      h.mp -= meta.mpCost;
      startCd();
      const tiles = frontArc(at0.x - h.x, at0.y - h.y).map(([ox, oy]) => ({ x: h.x + ox, y: h.y + oy })).filter((p) => isWalkableTile(this.getTile(p.x, p.y)));
      this.emit({ type: 'weapon_quake', phase: 'hero', fromX: h.x, fromY: h.y, x: at0.x, y: at0.y, targetX: at0.x, targetY: at0.y, weaponVisual: w?.visual, areaTiles: tiles });
      let struck = 0;
      for (const p of tiles) {
        const en = this.getEnemyAt(p.x, p.y);
        if (!en || this.isHeroAlly(en)) continue;
        const res = this.rollWeaponSkillHit(en, { flatDmgBonus: 0, dmgLabel: 'SARSMA', skipAttackEvent: true, power: 0.6 });
        struck++;
        // Zırh vuruşu kesse de yer ayağının altından kayar
        if (!res.killed && !isFlying(en.kind)) this.applyControl(en, 'stun', 2);
        if (res.blocked) continue;
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: p.x, y: p.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, crit: res.isCrit, text: `-${res.dmg}` });
      }
      this.addLog(`Yer sarsıldı: ${struck} düşman yerinden oynadı!`, 'good');
      this.emitNoise(h.x, h.y, 9);
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'bow_pin') {
      h.mp -= meta.mpCost;
      startCd();
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 0, dmgLabel: 'ÇİVİ', skipAttackEvent: true });
      if (!res.killed && !res.blocked) target.pinTurns = target.isBoss ? 1 : 2;
      strike('weapon_pin', res, { ranged: true });
      this.addLog(res.killed ? `Ok ${target.name} düşmanını yere serdi (-${res.dmg})!` : `${target.name} yere çivilendi (-${res.dmg})!`, 'good');
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'bow_volley') {
      h.mp -= meta.mpCost;
      startCd();
      const [sx, sy] = sideStep(at0.x - h.x, at0.y - h.y);
      const tiles = [-1, 0, 1].map((k) => ({ x: at0.x + sx * k, y: at0.y + sy * k }))
        .filter((p) => (p.x !== h.x || p.y !== h.y) && isWalkableTile(this.getTile(p.x, p.y)) && hasLineOfSight(this.state.floor, h.x, h.y, p.x, p.y));
      this.emit({ type: 'weapon_volley', phase: 'hero', fromX: h.x, fromY: h.y, x: at0.x, y: at0.y, targetX: at0.x, targetY: at0.y, weaponVisual: w?.visual, areaTiles: tiles, ranged: true });
      let total = 0;
      for (const p of tiles) {
        const en = this.getEnemyAt(p.x, p.y);
        if (!en || this.isHeroAlly(en)) continue;
        const res = this.rollWeaponSkillHit(en, { flatDmgBonus: 0, dmgLabel: 'YAYLIM', skipAttackEvent: true, power: 0.75 });
        if (res.blocked) continue;
        total += res.dmg;
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: p.x, y: p.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, crit: res.isCrit, text: `-${res.dmg}` });
      }
      this.addLog(`Yaylım ${tiles.length} kareye indi (toplam -${total}).`, 'good');
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'staff_drain') {
      startCd();
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 1, dmgLabel: 'MANA', skipAttackEvent: true });
      const gain = res.blocked ? 0 : Math.max(0, Math.min(3, this.getEffectiveMaxMp() - h.mp));
      h.mp += gain;
      strike('weapon_drain', res, { castTotal: gain });
      this.addLog(`Mana Darbesi ${target.name} hedefine -${res.dmg} vurdu${gain > 0 ? `, ${gain} Mana aldın` : ''}.`, 'good');
      this.emitNoise(at0.x, at0.y, 4);
      this.endHeroTurn(true);
      return true;
    }

    if (skillId === 'dagger_throw' && w) {
      if (w.cursed) {
        w.cursedKnown = true;
        this.emit({ type: 'curse_bind', phase: 'hero', x: h.x, y: h.y, text: 'LANETLİ!' });
        this.addLog(`${this.getItemDisplayName(w)} lanetli, elinden çıkmıyor!`, 'danger');
        return false;
      }
      h.mp -= meta.mpCost;
      startCd();
      const res = this.rollWeaponSkillHit(target, { flatDmgBonus: 0, dmgLabel: 'FIRLATMA', skipAttackEvent: true });
      h.equipment.weapon = null;
      h.inventory = h.inventory.filter((i) => i.id !== w.id);
      w.x = at0.x;
      w.y = at0.y;
      w.thrownBySkill = true;
      this.state.groundItems.push(w);
      this.recalcDerivedVitals(false);
      strike('weapon_throw', res, { itemVisual: w.visual, droppedItemId: w.id });
      this.addLog(`Bıçağın ${target.name} hedefine saplandı (-${res.dmg}). Üstüne basınca eline döner.`, 'good');
      this.emitNoise(at0.x, at0.y, 2);
      this.endHeroTurn(true);
      return true;
    }

    return false;
  }

  /** Odun Yarma'nın kapı hali: sürgü ve buz dinlemez, ama bütün çevre duyar. */
  private splitDoor(x: number, y: number): boolean {
    const h = this.state.hero;
    const f = this.state.floor;
    const t = this.getTile(x, y);
    if ((t !== Tile.DoorClosed && t !== Tile.DoorFrozen && t !== Tile.DoorLocked && t !== Tile.Barricade) || Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) !== 1) return false;
    if (x !== h.x) h.facing = x > h.x ? 1 : -1;
    const gate = this.trialAt(x, y);
    if (gate && t === Tile.Barricade) this.openTrialGate(gate, 'Barikatı parçaladın.');
    this.setTile(x, y, Tile.Floor);
    if (f.doorHp) delete f.doorHp[`${x},${y}`];
    for (const d of f.oneWayDoors ?? []) if (d.x === x && d.y === y) d.unlocked = true;
    this.emit({ type: 'weapon_split', phase: 'hero', fromX: h.x, fromY: h.y, x, y, targetX: x, targetY: y, weaponVisual: this.getItemById(h.equipment.weapon)?.visual });
    if (!gate) this.addLog('Kapıyı ortadan ikiye yardın! Sesi bütün kata yayıldı.', 'warn');
    const behind = this.getEnemyAt(x + Math.sign(x - h.x), y + Math.sign(y - h.y));
    if (behind && !this.isHeroAlly(behind)) this.applyControl(behind, 'stun', 2);
    this.refreshVisionAndEchoes();
    this.emitNoise(x, y, 12);
    return true;
  }

  // ==================== SINAV ODALARI ====================
  private trialAt(x: number, y: number): FloorTrial | undefined {
    return (this.state.floor.trials ?? []).find((t) => t.x === x && t.y === y);
  }

  /** Batık Kapı'nın su altındaki kareleri: eşik ve odanın ilk sırası */
  private isFloodTile(t: FloorTrial, x: number, y: number): boolean {
    return (x === t.x && y === t.y) || (isInsideVault(t, x, y) && (t.dy ? y === t.y + t.dy : x === t.x + t.dx));
  }

  private floodTiles(t: FloorTrial): Point[] {
    const v = t.vault, out: Point[] = [{ x: t.x, y: t.y }];
    if (t.dy) for (let x = v.x; x < v.x + v.w; x++) out.push({ x, y: t.y + t.dy });
    else for (let y = v.y; y < v.y + v.h; y++) out.push({ x: t.x + t.dx, y });
    return out;
  }

  private openTrialGate(t: FloorTrial, log = TRIAL_INFO[t.id].solved, broken = false): void {
    if (t.open) return;
    t.open = true;
    this.setTile(t.x, t.y, t.hut ? Tile.HutFloor : Tile.Floor);
    if (t.id === 'chasm') this.setTile(t.x + t.dx, t.y + t.dy, Tile.Floor);
    const wet = t.id === 'flood' ? this.floodTiles(t) : undefined;
    for (const p of wet ?? []) this.setTile(p.x, p.y, Tile.Floor);
    if (t.id === 'barricade' && !broken) this.setDecal(t.x, t.y, 'ash');
    this.emit({ type: 'gate_open', phase: 'hero', x: t.x, y: t.y, trial: t.id, broken, areaTiles: wet });
    this.emitNoise(t.x, t.y, 5);
    this.addLog(log, 'good');
    this.refreshVisionAndEchoes();
  }

  /** Ateş barikatı yakar; buz ve su sönmez alevi söndürür. */
  private reactGate(x: number, y: number, by: 'fire' | 'frost' | 'water'): void {
    const tile = this.getTile(x, y);
    if (this.state.floor.rule === 'dark') this.touchTorches(x, y, by === 'fire');
    if (tile === Tile.DeepWater && by === 'frost') {
      const pool = (this.state.floor.trials ?? []).find((q) => q.id === 'flood' && this.isFloodTile(q, x, y));
      if (!pool) return;
      const ice = this.floodTiles(pool).filter((p) => this.getTile(p.x, p.y) === Tile.DeepWater);
      for (const p of ice) this.setTile(p.x, p.y, Tile.FrozenWater);
      this.emit({ type: 'flood_freeze', phase: 'hero', x, y, areaTiles: ice });
      this.addLog('Derin su baştan başa dondu. Üstünden geçilir.', 'good');
      return;
    }
    if (!(tile === Tile.Barricade && by === 'fire') && !(tile === Tile.FlameGate && by !== 'fire')) return;
    const t = this.trialAt(x, y);
    if (t) this.openTrialGate(t);
    else this.setTile(x, y, Tile.Floor);
    if (t?.hut) this.burnHut(t);
  }

  /** Işık kristali doldurur, ışık da karanlık da gözü körleştirir; karanlık alevi boğar. */
  private gateMagic(tiles: Point[], elem: MagicElement): void {
    if (elem !== 'light' && elem !== 'dark') return;
    for (const t of this.state.floor.trials ?? []) {
      if (t.open || !tiles.some((p) => Math.abs(p.x - t.x) + Math.abs(p.y - t.y) <= 1)) continue;
      if (t.id === 'mirror' && elem === 'light') this.openTrialGate(t, 'Işığın kristale değdi, kapı açıldı.');
      else if (t.id === 'flame' && elem === 'dark') this.openTrialGate(t, 'Karanlık alevi boğdu.');
      else if (t.id === 'eye') {
        t.blind = 6;
        this.addLog(elem === 'light' ? 'Göz kamaştı. Birkaç tur göremez.' : 'Gözün önü karardı. Birkaç tur göremez.', 'good');
      }
    }
  }

  /** Göz seni görüyor mu? Duman, görünmezlik ve kör edici ışık onu yanıltır. */
  private eyeSees(t: FloorTrial): boolean {
    const h = this.state.hero;
    const d = this.state.floor.decoy;
    if (d && Math.hypot(d.x - t.x, d.y - t.y) <= 8 && hasLineOfSight(this.state.floor, t.x, t.y, d.x, d.y)) return false;
    return !(t.blind ?? 0) && h.invisibleTurns <= 0 && !h.hidden && !this.inCloud(h.x, h.y)
      && hasLineOfSight(this.state.floor, t.x, t.y, h.x, h.y);
  }

  /** Gözcü Kapı her adımda bakar: yakındaysan ve görmüyorsa aralanır, görürse kapanır. */
  private watchEye(t: FloorTrial): void {
    if (t.solved) return;
    const h = this.state.hero;
    const far = Math.hypot(h.x - t.x, h.y - t.y);
    const sees = this.eyeSees(t);
    if (!t.open && far <= 3.6 && !sees) {
      const first = !t.progress;
      t.progress = 1;
      t.open = true;
      this.setTile(t.x, t.y, Tile.Floor);
      this.emit({ type: 'gate_open', phase: 'hero', x: t.x, y: t.y, trial: t.id });
      if (first) this.addLog(TRIAL_INFO.eye.solved, 'good');
      this.refreshVisionAndEchoes();
    } else if (t.open && (sees || far > 5) && !(h.x === t.x && h.y === t.y) && !this.getEnemyAt(t.x, t.y) && !this.getItemAt(t.x, t.y)) {
      t.open = false;
      this.setTile(t.x, t.y, Tile.EyeGate);
      this.emit({ type: 'gate_close', phase: 'hero', x: t.x, y: t.y, trial: t.id });
      if (sees) this.addLog('Göz seni gördü, kapı kapandı.', 'warn');
      this.refreshVisionAndEchoes();
    }
  }

  /** Kapıyı yakmanın bedeli: alev iki tur evin içinde de sürer. Et pişer, kâğıt yanabilir. */
  private burnHut(t: FloorTrial): void {
    const v = t.vault;
    for (let y = v.y; y < v.y + v.h; y++) {
      for (let x = v.x; x < v.x + v.w; x++) {
        const chest = this.state.groundItems.find((i) => i.kind === 'chest' && i.x === x && i.y === y);
        if (chest) chest.scorched = true;
        else this.addOrRefreshHazard(x, y, 'fire', 2);
      }
    }
  }

  /** Engele yürümek: içerideysen her engel açılır, dışarıdaysan ne istediğini söyler. */
  private bumpGate(tile: Tile, x: number, y: number): boolean {
    const h = this.state.hero;
    const t = this.trialAt(x, y);
    if (!t) return false;
    if (x !== h.x) h.facing = x > h.x ? 1 : -1;
    if (isInsideVault(t, h.x, h.y)) {
      this.openTrialGate(t, t.id === 'flood' ? 'İçerideki gideri açtın, su boşaldı.' : 'Engeli içeriden kaldırdın.', t.id !== 'flood');
      return true;
    }
    if (t.id === 'cast') {
      const key = h.inventory.find((i) => i.visual === 'key_cast');
      if (key) {
        h.inventory = h.inventory.filter((i) => i !== key);
        this.recalcDerivedVitals(false);
        this.openTrialGate(t);
        return true;
      }
    }
    if (tile === Tile.Barricade) {
      if (this.canChopDoor()) {
        if (this.chopDoor(x, y) <= 0) this.openTrialGate(t, 'Kapıyı kırdın. İçerisi sapasağlam, ama sesi çok uzağa gitti.', true);
        return true;
      }
    }
    this.addLog(INFO_MARK + trialHint(t), 'memory');
    this.emit({ type: 'door_locked', phase: 'hero', x: h.x, y: h.y, targetX: x, targetY: y });
    return false;
  }

  /** Levha ağırlığı: üstündeki canlı ya da yeterince ağır eşya */
  private isPlatePressed(p: FloorRoomProp, need: number): boolean {
    const h = this.state.hero;
    if ((h.x === p.x && h.y === p.y && !this.isFloating()) || this.getEnemyAt(p.x, p.y)) return true;
    const pile = this.state.groundItems.filter((i) => i.x === p.x && i.y === p.y);
    if (pile.reduce((s, i) => s + (i.weight ?? 0), 0) >= need) return true;
    // Yetmeyen yığın bir kez uyarır; üstüne bir şey konup alınınca yeniden.
    const key = pile.reduce((s, i) => s + i.id, 0);
    if (key && key !== p.lightPile && this.isVisible(p.x, p.y)) {
      this.emit({ type: 'plate_light', phase: 'hero', x: p.x, y: p.y, propId: p.id, text: 'ÇOK HAFİF!' });
      this.addLog(`Levha kıpırdadı ama çökmedi. En az ${need} yük ister.`, 'warn');
    }
    p.lightPile = key;
    return false;
  }

  /** Yansıma ve Anı Kapısı her adıma bakar. */
  private stepTrials(): void {
    const f = this.state.floor, h = this.state.hero;
    for (const t of f.trials ?? []) {
      if ((t.id !== 'twin' && t.id !== 'memory') || t.room === undefined) continue;
      const r = (f.rooms ?? []).find((q) => q.id === t.room);
      if (!r) continue;
      const inside = h.x >= r.x && h.x < r.x + r.w && h.y >= r.y && h.y < r.y + r.h;
      const from = t.last;
      if (inside && from && from.x === h.x && from.y === h.y) continue;
      t.last = inside ? { x: h.x, y: h.y } : undefined;
      if (t.id === 'twin') this.moveTwin(t, r, from, inside);
      else if (!t.open && t.shown) this.walkMemory(t, r, from, inside);
    }
  }

  private moveTwin(t: FloorTrial, r: RoomPlacementMeta, from: Point | undefined, inside: boolean): void {
    const f = this.state.floor, h = this.state.hero;
    const free = (x: number, y: number) => isWalkableTile(this.getTile(x, y));
    const had = !!t.twin;
    if (!inside) t.twin = undefined;
    else {
      const near = from && Math.max(Math.abs(from.x - h.x), Math.abs(from.y - h.y)) === 1 && mirrorSide(r, from.x) === mirrorSide(r, h.x);
      const face = mirrorOf(r, h.x, h.y);
      if (near && t.twin) t.twin = stepTwin(r, t.twin, h.x - from.x, h.y - from.y, free);
      else t.twin = mirrorSide(r, h.x) !== 0 && free(face.x, face.y) ? face : undefined;
    }
    if (had !== !!t.twin && this.isVisible(t.twin?.x ?? h.x, t.twin?.y ?? h.y)) {
      this.emit({ type: t.twin ? 'twin_on' : 'twin_off', phase: 'hero', x: t.twin?.x ?? h.x, y: t.twin?.y ?? h.y });
    }
    if (t.open || !t.twin || this.isFloating()) return;
    const plates = (f.roomProps ?? []).filter((p) => p.kind === 'trial_twin' && f.trials?.[p.trial ?? -1] === t);
    const on = (p: Point) => plates.findIndex((q) => q.x === p.x && q.y === p.y);
    const a = on(h), b = on(t.twin);
    if (a >= 0 && b >= 0 && a !== b) this.openTrialGate(t);
  }

  /** Gösterilen yol aynı sırayla yürünür; yanlış adım yolu siler, ilk üç yanlışta bir yankı uyanır. */
  private walkMemory(t: FloorTrial, r: RoomPlacementMeta, from: Point | undefined, inside: boolean): void {
    const h = this.state.hero, path = t.path ?? [], at = t.progress ?? 0;
    const next = path[at];
    if (inside && next && next.x === h.x && next.y === h.y && !this.isFloating()) {
      t.progress = at + 1;
      this.emit({ type: 'memory_step', phase: 'hero', x: h.x, y: h.y, good: true, value: t.progress });
      if (t.progress >= path.length) {
        for (const p of this.state.floor.roomProps ?? []) if (p.kind === 'memory_altar' && p.roomId === r.id) p.used = true;
        this.openTrialGate(t);
      }
      return;
    }
    if (!at) return;
    t.progress = 0;
    this.emit({ type: 'memory_step', phase: 'hero', x: h.x, y: h.y, good: false, areaTiles: path.slice(0, at), fromX: from?.x, fromY: from?.y });
    if ((t.echoes ?? 0) >= 3) { this.addLog('Yanlış adım. Yol silindi, baştan yürü.', 'warn'); return; }
    t.echoes = (t.echoes ?? 0) + 1;
    const cells: Point[] = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      const d = Math.max(Math.abs(x - h.x), Math.abs(y - h.y));
      if (d >= 2 && isWalkableTile(this.getTile(x, y)) && !this.getEnemyAt(x, y) && !(this.state.floor.roomProps ?? []).some((p) => p.x === x && p.y === y)) cells.push({ x, y });
    }
    if (cells.length) {
      const spot = cells[randInt(0, cells.length - 1)];
      const e = createEnemyForDepth(ALTAR_ECHOES[(this.state.floor.depth + t.echoes) % ALTAR_ECHOES.length], this.state.floor.depth, this.state.nextEntityId++, spot.x, spot.y);
      e.name = `Anı ${e.name}`;
      e.state = 'hunting'; e.lastSeenX = h.x; e.lastSeenY = h.y;
      this.state.enemies.push(e);
    }
    this.addLog('Yanlış adım. Yol silindi ve bir yankı uyandı.', 'danger');
  }

  private updateTrials(): void {
    const f = this.state.floor;
    const h = this.state.hero;
    this.stepTrials();
    (f.trials ?? []).forEach((t, i) => {
      if (!t.seen && t.open) t.seen = true;
      if (!t.seen && this.isVisible(t.x, t.y)) {
        t.seen = true;
        const hint = trialHint(t);
        this.addLog(INFO_MARK + hint, 'memory');
        const key = `trial_${t.id}` as const;
        if (this.getGameMode() === 'dungeon' && !hasSeenTip(key)) {
          markTipSeen(key);
          this.emit({ type: 'tip', phase: 'hero', x: t.x, y: t.y, text: hint });
        }
      }
      if (t.id === 'chasm' && !t.open && isInsideVault(t, h.x, h.y) && this.getTile(h.x, h.y) !== Tile.Chasm) this.openTrialGate(t);
      if (t.id === 'flood' && !t.open && isInsideVault(t, h.x, h.y) && this.getTile(h.x, h.y) !== Tile.DeepWater && this.getTile(h.x, h.y) !== Tile.FrozenWater) this.openTrialGate(t, 'İçerideki gideri açtın, su boşaldı.');
      if (t.id === 'mirror' && !t.open && traceBeam(f, t, i, isWalkableTile).hit) this.openTrialGate(t);
      if (t.open && !t.solved && ((h.x === t.x && h.y === t.y) || isInsideVault(t, h.x, h.y))) this.solveTrial(t);
      if (t.id === 'eye' && !t.solved) {
        this.watchEye(t);
        if (t.blind) t.blind--;
      }
      if (t.id === 'barricade' && !t.open && (f.hazards ?? []).some((z) => z.kind === 'fire' && Math.abs(z.x - t.x) + Math.abs(z.y - t.y) === 1) && Math.random() < 0.5) {
        this.reactGate(t.x, t.y, 'fire');
      }
      if ((t.id !== 'plate' && t.id !== 'well') || t.solved) return;
      const plate = (f.roomProps ?? []).find((p) => p.kind === 'trial_plate' && p.trial === i);
      if (!plate) return;
      const pressed = (f.roomProps ?? []).some((p) => p.kind === 'well_stone' && p.x === plate.x && p.y === plate.y) || this.isPlatePressed(plate, plateNeed(t));
      if (pressed && !t.open) {
        const byHero = h.x === plate.x && h.y === plate.y;
        this.openTrialGate(t, byHero ? 'Levha çöktü, demir kapı kalktı. İnersen kapanacak.' : TRIAL_INFO.plate.solved);
      } else if (!pressed && t.open && !this.getEnemyAt(t.x, t.y) && !this.getItemAt(t.x, t.y)) {
        t.open = false;
        this.setTile(t.x, t.y, Tile.IronGate);
        this.emit({ type: 'gate_close', phase: 'hero', x: t.x, y: t.y, trial: t.id });
        this.addLog('Levha yükseldi, demir kapı indi.', 'warn');
        this.refreshVisionAndEchoes();
      }
    });
  }

  private useTrialProp(prop: FloorRoomProp): boolean {
    const t = this.state.floor.trials?.[prop.trial ?? -1];
    if (!t) return false;
    const at = { x: prop.x, y: prop.y };
    if (prop.x !== this.state.hero.x) this.state.hero.facing = prop.x > this.state.hero.x ? 1 : -1;
    if (prop.kind === 'trial_lever') {
      prop.used = true;
      this.emit({ type: 'trial_lever', phase: 'hero', ...at });
      this.openTrialGate(t);
      return true;
    }
    if (prop.kind === 'trial_lamp') return false;
    if (prop.kind === 'trial_mirror') {
      if (t.open) return false;
      prop.rune = 1 - (prop.rune ?? 0);
      this.emit({ type: 'mirror_turn', phase: 'hero', ...at, rune: prop.rune, propId: prop.id });
      return true;
    }
    const order = t.order ?? [];
    if (prop.kind === 'trial_tablet') {
      this.addLog(`Kitabe: ${order.map((r) => RUNE_NAMES[r]).join(', sonra ')}.`, 'memory');
      this.emit({ type: 'trial_tablet', phase: 'hero', ...at, runes: order });
      return true;
    }
    if (t.open) return false;
    const runes = (this.state.floor.roomProps ?? []).filter((p) => p.kind === 'trial_rune' && p.trial === prop.trial);
    const good = order[t.progress ?? 0] === prop.rune;
    if (good) {
      this.emit({ type: 'trial_rune', phase: 'hero', ...at, rune: prop.rune, good });
      prop.used = true;
      t.progress = (t.progress ?? 0) + 1;
      if (t.progress >= order.length) this.openTrialGate(t);
      else this.addLog(`${RUNE_NAMES[prop.rune ?? 0]} rünü yandı (${t.progress}/${order.length}).`, 'good');
    } else {
      const missed = t.missed ?? 0, dmg = Math.max(1, Math.round(this.state.hero.maxHp * runeShock(missed)));
      t.progress = 0;
      t.missed = missed + 1;
      for (const r of runes) r.used = false;
      this.emit({ type: 'trial_rune', phase: 'hero', ...at, rune: prop.rune, good, value: dmg });
      this.addLog(`Yanlış taş. Rünler söndü ve seni çarptı (-${dmg} Can). Bir dahaki daha sert çarpar.`, 'danger');
      this.applyRawHpLoss(dmg, 'Rün Çarpması', false);
      this.emitNoise(prop.x, prop.y, 6 + missed);
    }
    return true;
  }

  /** Kilitli sandık: altında en az Mitril, elmasta en az Ay Çeliği iki eşya ve o seviyeden bir büyü kitabı */
  private rollLockedOptions(tier: 'gold' | 'diamond', depth: number): Item[] {
    const id = () => this.state.nextEntityId++;
    const elems: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];
    const known = new Set((this.state.hero.learnedSpells ?? []).map((s) => s.spellId));
    const bookTier: SpellBookTier = tier === 'diamond' ? 3 : 2;
    let book = createSpellbookItem(id(), elems[Math.floor(Math.random() * elems.length)], bookTier);
    const wanted = pickWantedBook(bookTier);
    if (wanted) book = createSpellbookItem(book.id, wanted, bookTier);
    for (let i = 0; i < 20 && known.has(book.spellId!); i++) book = createSpellbookItem(book.id, elems[Math.floor(Math.random() * elems.length)], bookTier);
    const out: Item[] = [];
    for (let tries = 0; tries < 120 && out.length < 2; tries++) {
      const it = rollGuaranteedQualityOrArtifact(depth, id(), tier === 'diamond' ? 1 : 0);
      if (!out.length && tries < 60 && !this.fitsHeroPath(it)) continue;
      if (!out.some((o) => o.visual === it.visual)) out.push(it);
    }
    out.push(book);
    return this.cleanOptions(out);
  }

  private cleanOptions(list: Item[]): Item[] {
    for (const it of list) {
      if (!isEquippableCurseable(it)) continue;
      it.identified = true;
      it.cursed = false;
      it.cursedKnown = false;
    }
    return list;
  }

  /** Yanan kulübenin sandığı: kâğıtlar kül olmuş olabilir, en az bir şey sağlam kalır. */
  private burnOptions(list: Item[]): Item[] {
    const left = list.filter((it) => !((it.kind === 'scroll' && Math.random() < PAPER_BURN_CHANCE) || (it.kind === 'spellbook' && Math.random() < BOOK_BURN_CHANCE)));
    if (left.length === list.length) return list;
    this.addLog('Ateş sandığa da değmiş. İçindeki kâğıtların bir kısmı kül olmuş.', 'warn');
    return left.length ? left : list.slice(0, 1);
  }

  /** Anahtarsız sandık: türü aşama planından gelir, üç seçenekten biri alınır. */
  private rollTrialOptions(reward: TrialRewardId, depth: number): Item[] {
    const id = () => this.state.nextEntityId++;
    const out: Item[] = [];
    const fill = (make: () => Item, same: (a: Item, b: Item) => boolean) => {
      for (let tries = 0; tries < 80 && out.length < 3; tries++) {
        const it = make();
        if (!out.length && tries < 40 && !this.fitsHeroPath(it)) continue;
        if (!out.some((o) => same(o, it))) out.push(it);
      }
    };
    if (reward === 'kit') {
      out.push(
        { id: id(), kind: 'whetstone', visual: 'whetstone_fine', name: 'Bileme Taşı', desc: 'Bir silahın hasarını +1 artırır (en fazla +2).', power: 1, qty: 1, rarity: 'rare' },
        { id: id(), kind: 'armorkit', visual: 'armorkit_fine', name: 'Sağlamlaştırma Seti', desc: 'Bir zırhın korumasını +1 artırır (en fazla +2).', power: 1, qty: 1, rarity: 'rare' },
      );
      const glyph = (Object.keys(this.state.scrollTable ?? {}) as ScrollGlyphId[]).find((g) => this.state.scrollTable![g] === 'upgrade_trinket');
      if (glyph) {
        if (!this.state.identifiedScrolls?.includes(glyph)) (this.state.identifiedScrolls ??= []).push(glyph);
        out.push(createScrollItem(id(), glyph));
      }
    } else if (reward === 'book') {
      const elems: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];
      const tier: SpellBookTier = depth <= 5 ? 1 : depth <= 15 ? 2 : 3;
      fill(() => createSpellbookItem(id(), elems[Math.floor(Math.random() * elems.length)], tier), (a, b) => a.spellElement === b.spellElement);
    } else if (reward === 'trinket') {
      fill(() => rollRandomTrinket(id(), depth), (a, b) => a.visual === b.visual || a.trinketPassive === b.trinketPassive);
    } else {
      fill(() => rollQualityEquipmentDrop(depth + 1, id()), (a, b) => a.visual === b.visual);
    }
    return this.cleanOptions(out);
  }

  /** Bekleyen duruşun karşılığı: Karşılama'da vurana, Siper'de sokulana. */
  private counterStrike(enemy: Enemy, skillId: 'sword_parry' | 'spear_brace'): void {
    const h = this.state.hero;
    h.guard = undefined;
    if (enemy.x !== h.x) h.facing = enemy.x > h.x ? 1 : -1;
    const at = { x: enemy.x, y: enemy.y };
    const res = this.rollWeaponSkillHit(enemy, { flatDmgBonus: 2, dmgLabel: 'KARŞILIK', skipAttackEvent: true });
    this.emit({
      type: 'weapon_counter', phase: 'enemy', spellId: skillId, fromX: h.x, fromY: h.y, x: at.x, y: at.y, targetX: at.x, targetY: at.y,
      actorId: enemy.id, enemyKind: enemy.kind, weaponVisual: this.getItemById(h.equipment.weapon)?.visual, value: res.dmg, crit: res.isCrit, killed: res.killed,
    });
    this.addLog(skillId === 'sword_parry'
      ? `${enemy.name} darbesini savuşturup karşılık verdin (-${res.dmg})!`
      : `${enemy.name} mızrağının ucuna geldi (-${res.dmg})!`, 'good');
  }

  private guardReady(skillId: 'sword_parry' | 'spear_brace'): boolean {
    const h = this.state.hero;
    return h.guard?.skillId === skillId && h.frozenTurns <= 0 && (h.stunTurns ?? 0) <= 0 && !h.golemForm
      && this.getEquippedWeaponClass() === WEAPON_SKILL_CATALOG[skillId].weaponClass;
  }

  getGameMode(): GameMode {
    if (this.state?.sandbox?.mode) return this.state.sandbox.mode;
    return this.state?.sandbox?.isTestMode ? 'test' : 'dungeon';
  }

  /** Test odasından çıkan karakter rekora yazılmaz */
  private ranked(): boolean {
    return this.getGameMode() === 'dungeon' && !this.state.sandbox?.tried;
  }

  restart(difficultyOverride?: GameDifficulty, mode?: GameMode, startDepth = 1, starter?: StarterChoice): void {
    this.events = [];
    const targetMode = mode ?? this.getGameMode();
    this.state = this.createNewRun(difficultyOverride ?? this.state?.difficulty, targetMode, startDepth, starter);
  }

  setDifficulty(diff: GameDifficulty): void {
    this.state.difficulty = diff;
    savePreferredDifficulty(diff);
    const label = diff === 'easy' ? 'Kolay' : diff === 'hard' ? 'Zor' : 'Normal';
    this.addLog(
      diff === 'hard'
        ? `Zorluk: ${label} (+%20 düşman · -1 yemek)`
        : diff === 'easy'
          ? `Zorluk: ${label} (-%20 düşman · +1 yemek)`
          : `Zorluk: ${label} (Dengeli düşman ve yemek)`,
      'memory'
    );
    saveGame(this.state);
  }

  consumeEvents(): GameEvent[] {
    const copy = this.events;
    this.events = [];
    return copy;
  }

  /** Çizim, aynı turun olaylarını sıraya koyarken bunu okur (kahraman → dünya → büyü sonucu). */
  private eventStage: GameEvent['stage'];
  /** Kahramana gelen dolaylı hasarın çıktığı yer (ör. patlayan iskelet) */
  private hurtOrigin: { x: number; y: number } | null = null;

  private emit(ev: GameEvent): void {
    if (this.eventStage) ev.stage = this.eventStage;
    this.events.push(ev);
  }

  addLog(text: string, tone: LogEntry['tone'] = 'info'): void {
    this.state.logs.push({ text, tone, turn: this.state.turn });
    if (this.state.logs.length > 60) {
      // Bilgiler savaş satırları arasında kaybolmasın: önce sıradan satırlar silinir
      const i = this.state.logs.findIndex((l) => !l.text.startsWith(INFO_MARK));
      this.state.logs.splice(Math.max(0, i), 1);
    }
  }

  isPotionIdentified(color: PotionColorId): boolean {
    return this.state.identifiedPotions.includes(color);
  }

  getIdentifiedPotionEffect(item: Item): PotionEffectId | null {
    if (item.kind !== 'potion' || !item.potionColor) return null;
    if (!this.isPotionIdentified(item.potionColor)) return null;
    return this.state.potionTable[item.potionColor] ?? null;
  }

  isScrollIdentified(glyph: ScrollGlyphId): boolean {
    return (this.state.identifiedScrolls ?? []).includes(glyph);
  }

  getIdentifiedScrollEffect(item: Item): ScrollEffectId | null {
    if (item.kind !== 'scroll' || !item.scrollGlyph) return null;
    if (!this.isScrollIdentified(item.scrollGlyph)) return null;
    return this.state.scrollTable?.[item.scrollGlyph] ?? null;
  }

  getLearnedSpells(): LearnedSpell[] {
    if (!this.state.hero.learnedSpells) this.state.hero.learnedSpells = [];
    return this.state.hero.learnedSpells;
  }

  getLearnedSpellById(id: number | null): LearnedSpell | undefined {
    if (id === null) return undefined;
    return this.getLearnedSpells().find((s) => s.id === id);
  }

  isItemIdentified(item: Item): boolean {
    return item.identified !== false;
  }

  isItemKnownCursed(item: Item): boolean {
    return !!(item.cursed && item.cursedKnown);
  }

  getItemDisplayName(item: Item): string {
    if (item.kind === 'potion' && item.potionColor) {
      const eff = this.getIdentifiedPotionEffect(item);
      if (eff) return POTION_EFFECT_INFO[eff].name;
      return POTION_COLOR_LABELS[item.potionColor];
    }
    if (item.kind === 'scroll' && item.scrollGlyph) {
      const eff = this.getIdentifiedScrollEffect(item);
      if (eff) return SCROLL_EFFECT_INFO[eff].name;
      return SCROLL_GLYPH_LABELS[item.scrollGlyph];
    }
    if (!this.isItemIdentified(item)) {
      const baseName = item.kind === 'trinket'
        ? (item.trinketType === 'necklace'
            ? (NECKLACE_VISUAL_LABELS[item.visual] ?? 'Bilinmeyen Kolye')
            : (RING_VISUAL_LABELS[item.visual] ?? 'Bilinmeyen Yüzük'))
        : item.name;
      const curseTag = this.isItemKnownCursed(item) ? ' [Lanetli]' : '';
      return `${baseName} (Bilinmiyor)${curseTag}`;
    }
    const base = (item.enchant ?? 0) > 0 ? `${item.name} +${item.enchant}` : item.name;
    return this.isItemKnownCursed(item) ? `${base} [Lanetli]` : base;
  }

  getItemDisplayDesc(item: Item): string {
    if (item.kind === 'potion' && item.potionColor) {
      const eff = this.getIdentifiedPotionEffect(item);
      if (eff) return `${POTION_COLOR_LABELS[item.potionColor]} · ${POTION_EFFECT_INFO[eff].desc}`;
      return 'Bilinmeyen iksir. Etkisini öğrenmek için içmen gerekir.';
    }
    if (item.kind === 'scroll' && item.scrollGlyph) {
      const eff = this.getIdentifiedScrollEffect(item);
      if (eff) return `${SCROLL_GLYPH_LABELS[item.scrollGlyph]} · ${SCROLL_EFFECT_INFO[eff].desc}`;
      return 'Üzerinde kadim bir sembol yazılı bilinmeyen parşömen. Ne olduğunu öğrenmek için okuman veya tanıman gerekir.';
    }
    if (!this.isItemIdentified(item)) {
      const cNote = this.isItemKnownCursed(item)
        ? ' Üzerinde kara bir lanet hissediliyor — Lanet Kaldırma olmadan çıkarılamaz!'
        : '';
      return `Özellikleri bilinmiyor. Kullandıkça veya Tanıma Parşömeni ile tam statlarını öğrenebilirsin.${cNote}`;
    }
    return item.desc;
  }

  private advanceEquipmentIdentification(trigger: 'turn' | 'attack' | 'hit_taken'): void {
    const eq = this.getEquippedItems();
    for (const it of eq) {
      if (this.isItemIdentified(it)) continue;
      let gain = 0;
      let thresh = 10;
      if (it.kind === 'weapon') {
        gain = trigger === 'attack' ? 2 : trigger === 'turn' ? 0.5 : 0;
        thresh = 10;
      } else if (it.kind === 'head' || it.kind === 'body' || it.kind === 'boots') {
        gain = trigger === 'hit_taken' ? 2 : trigger === 'turn' ? 0.5 : 0;
        thresh = 10;
      } else if (it.kind === 'trinket') {
        gain = trigger === 'turn' ? 1 : 0.5;
        thresh = 15;
      }
      if (gain <= 0) continue;
      it.idXp = (it.idXp ?? 0) + gain;
      if (it.idXp >= thresh) {
        it.identified = true;
        it.cursedKnown = true;
        this.emit({
          type: 'sharpen', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y,
          itemVisual: it.visual, text: 'EŞYA TANINDI!',
        });
        this.addLog(`Kullandıkça eşyayı tanıdın: ${this.getItemDisplayName(it)}!`, 'memory');
      }
    }
  }

  getUnequippedInventory(): Item[] {
    return this.state.hero.inventory.filter((it) => !this.getEquippedSlotOf(it.id));
  }

  private traceLineTiles(x0: number, y0: number, x1: number, y1: number): Array<{ x: number; y: number }> {
    const pts: Array<{ x: number; y: number }> = [];
    let x = x0;
    let y = y0;
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    while (x !== x1 || y !== y1) {
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
      pts.push({ x, y });
    }
    return pts;
  }

  private hasClearShotTilePath(x0: number, y0: number, x1: number, y1: number): boolean {
    const path = this.traceLineTiles(x0, y0, x1, y1);
    for (let i = 0; i < path.length - 1; i++) {
      const t = this.getTile(path[i].x, path[i].y);
      if (!isAiry(t) || t === Tile.DoorClosed) return false;
    }
    return true;
  }

  isHeroAlly(e: Enemy): boolean {
    return !!(e.dominatedByHero || e.summonedServant || (e.allyTurns && e.allyTurns > 0));
  }

  getTotalSealedMana(): number {
    let total = 0;
    for (const e of this.state.enemies) {
      if (e.hp > 0 && (e.dominatedByHero || e.summonedServant) && (e.sealedMana ?? 0) > 0) {
        total += e.sealedMana!;
      }
    }
    return total;
  }

  getEffectiveMaxMp(): number {
    return Math.max(0, this.state.hero.maxMp - this.getTotalSealedMana());
  }

  isHeroInLightZone(): boolean {
    const h = this.state.hero;
    const f = this.state.floor;
    return (f.lightZones ?? []).some(
      (z) => h.x >= z.cx - 1 && h.x <= z.cx + 2 && h.y >= z.cy - 1 && h.y <= z.cy + 2 && hasLineOfSight(f, z.cx, z.cy, h.x, h.y)
    );
  }

  /** Prevents diagonal clipping between two touching solid walls/doors. */
  private canPassStep(fromX: number, fromY: number, toX: number, toY: number): boolean {
    const t = this.getTile(toX, toY);
    if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen) return false;
    const dx = toX - fromX;
    const dy = toY - fromY;
    if (dx !== 0 && dy !== 0) {
      const tA = this.getTile(fromX + dx, fromY);
      const tB = this.getTile(fromX, fromY + dy);
      const aSolid = !isWalkableTile(tA) || tA === Tile.DoorClosed || tA === Tile.DoorFrozen;
      const bSolid = !isWalkableTile(tB) || tB === Tile.DoorClosed || tB === Tile.DoorFrozen;
      if (aSolid && bSolid) return false;
    }
    return true;
  }

  /** Computes which of the 5 Tsunami perpendicular lanes (-2..+2) are unobstructed sideways from center start tile. */
  private computeInitialTsunamiLanes(startX: number, startY: number, dirX: number, dirY: number): boolean[] {
    const f = this.state.floor;
    const perpX = -dirY;
    const perpY = dirX;
    const lanes = [false, false, false, false, false];
    const isOpen = (x: number, y: number): boolean => {
      if (x < 1 || y < 1 || x >= f.width - 1 || y >= f.height - 1) return false;
      const t = this.getTile(x, y);
      return isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.DoorFrozen;
    };
    if (!isOpen(startX, startY)) return lanes;
    lanes[2] = true; // i = 0 (center)
    // Expand right (+1, +2) until hitting a wall/obstacle
    for (let i = 1; i <= 2; i++) {
      if (!isOpen(startX + perpX * i, startY + perpY * i)) break;
      lanes[i + 2] = true;
    }
    // Expand left (-1, -2) until hitting a wall/obstacle
    for (let i = -1; i >= -2; i--) {
      if (!isOpen(startX + perpX * i, startY + perpY * i)) break;
      lanes[i + 2] = true;
    }
    return lanes;
  }

  getSpellCooldown(spellId: string): number {
    return Math.max(0, this.state.hero.spellCooldowns?.[spellId] ?? 0);
  }

  findNearestVisibleEnemyInRange(maxRange: number): Enemy | null {
    const h = this.state.hero;
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.state.enemies) {
      if (e.hp <= 0 || e.passiveUntilHit || this.isHeroAlly(e)) continue;
      if (!this.isVisible(e.x, e.y)) continue;
      const d = Math.hypot(e.x - h.x, e.y - h.y);
      if (d <= maxRange + 0.5 && d < bestDist && this.hasClearShotTilePath(h.x, h.y, e.x, e.y)) {
        bestDist = d;
        best = e;
      }
    }
    return best;
  }

  getItemById(id: number | null): Item | undefined {
    if (id === null) return undefined;
    return this.state.hero.inventory.find((i) => i.id === id);
  }

  getEquippedSlotOf(itemId: number): EquipSlotKey | null {
    const eq = this.state.hero.equipment;
    for (const key of ALL_EQUIP_SLOTS) {
      if (eq[key] === itemId) return key;
    }
    return null;
  }

  getEquippedItems(): Item[] {
    const out: Item[] = [];
    const eq = this.state.hero.equipment;
    for (const key of ALL_EQUIP_SLOTS) {
      const it = this.getItemById(eq[key]);
      if (it) out.push(it);
    }
    return out;
  }

  /** Süren yemeğin etkisi */
  private mealBuff() {
    const m = this.state.hero.meal;
    return m ? MEALS[m.id]?.buff : undefined;
  }

  getHeroStats(): HeroStatsSummary {
    const h = this.state.hero;
    const eq = this.getEquippedItems();

    let str = h.str;
    let int = h.int;
    let agi = h.agi;
    let weight = 0;
    let prot = 0;
    let gearCritChance = 0;
    let gearCritDmgPct = 0;
    let protection = 0;
    let rawEvade = 0;
    let resistDark = 0;
    let resistLight = 0;
    let resistFire = 0;
    let resistWater = 0;
    let resistEarth = 0;
    let resistAir = 0;
    let resistElectric = 0;
    let sight = 7;
    let rawStealth = 0;
    let bonusMagicPowerPct = 0;
    let spellMpDiscount = 0;
    let manaOnHit = 0;
    let bonusHp = 0;
    let bonusMp = 0;
    let bonusMaxWeight = 0;
    let bonusMaxSpeed = 0;
    let bonusMinDmg = 0;
    let bonusMaxDmg = 0;
    let lifesteal = 0;
    let pushPct = 0;
    let waterSplashLevel = 0;
    let armorPenPct = 0;
    let magicPenPct = 0;
    let luckDropPct = 0;
    let luckHighTierPct = 0;
    const physPassive: Record<PhysDamageType, number> = { slash: 0, pierce: 0, crush: 0 };
    const elementDmgBonus: Record<MagicElement, number> = { fire: 0, water: 0, earth: 0, air: 0, electric: 0, light: 0, dark: 0 };

    for (const it of eq) {
      if (it.bonusStr) str += it.bonusStr;
      if (it.bonusInt) int += it.bonusInt;
      if (it.bonusAgi) agi += it.bonusAgi;
      if (it.weight) weight += it.weight;
      if (it.prot !== undefined) prot += it.prot;
      if (it.bonusCritChance) gearCritChance += it.bonusCritChance;
      if (it.bonusCritDmg) gearCritDmgPct += it.bonusCritDmg;
      if (it.bonusProtection) protection += it.bonusProtection;
      if (it.bonusEvade) rawEvade += it.bonusEvade;
      if (it.resistDark) resistDark += it.resistDark;
      if (it.resistLight) resistLight += it.resistLight;
      if (it.resistFire) resistFire += it.resistFire;
      if (it.resistWater) resistWater += it.resistWater;
      if (it.resistEarth) resistEarth += it.resistEarth;
      if (it.resistAir) resistAir += it.resistAir;
      if (it.resistElectric) resistElectric += it.resistElectric;
      if (it.bonusSight) sight += it.bonusSight;
      if (it.bonusStealth) rawStealth += it.bonusStealth;
      if (it.bonusMagicPowerPct) bonusMagicPowerPct += it.bonusMagicPowerPct;
      if (it.bonusElement && it.bonusElementDmgPct) {
        elementDmgBonus[it.bonusElement] = (elementDmgBonus[it.bonusElement] ?? 0) + it.bonusElementDmgPct;
      }
      if (it.spellMpDiscount) spellMpDiscount += it.spellMpDiscount;
      if (it.manaOnHit) manaOnHit += it.manaOnHit;
      if (it.bonusHp) bonusHp += it.bonusHp;
      if (it.bonusMp) bonusMp += it.bonusMp;
      if (it.bonusMaxWeight) bonusMaxWeight += it.bonusMaxWeight;
      if (it.bonusMaxSpeed) bonusMaxSpeed += it.bonusMaxSpeed;
      if (it.bonusMinDmg) bonusMinDmg += it.bonusMinDmg;
      if (it.bonusMaxDmg) bonusMaxDmg += it.bonusMaxDmg;
      if (it.lifesteal) lifesteal += it.lifesteal;
      pushPct += itemPushPct(it);
      if (it.waterSplashLevel) waterSplashLevel += it.waterSplashLevel;
      if (it.armorPenPct) armorPenPct += it.armorPenPct;
      if (it.magicPenPct) magicPenPct += it.magicPenPct;
      if (it.luckDropPct) luckDropPct += it.luckDropPct;
      if (it.luckHighTierPct) luckHighTierPct += it.luckHighTierPct;
      if (it.physPassive) {
        if (it.physPassive.slash) physPassive.slash += it.physPassive.slash;
        if (it.physPassive.pierce) physPassive.pierce += it.physPassive.pierce;
        if (it.physPassive.crush) physPassive.crush += it.physPassive.crush;
      }
    }

    if (h.lanternBoostTurns > 0) sight += 3;
    const dish = this.mealBuff();
    if (dish === 'edge') { bonusMinDmg++; bonusMaxDmg++; }
    if (dish === 'hide') prot++;
    if (dish === 'quiet') rawStealth += 2;

    const off: SandboxStatOffsets = h.statOffsets ?? {};
    const bloodCurseStacks = h.bloodCurseStacks ?? 0;

    // Active Equipment Curses!
    const w = this.getItemById(h.equipment.weapon);
    const hasDullCurse = !!(w?.cursed && w.curseId === 'dull');
    const hasLoudStepsCurse = !!(w?.cursed && w.curseId === 'loud_steps');
    const hasBrittleCurse = eq.some((it) => it.kind !== 'weapon' && it.cursed && it.curseId === 'brittle');

    // Encumbrance:
    //  - Load limit = 6 + STR * 2 + bonusMaxWeight (+ sandbox offset)
    //  - When overweight: Speed Points (SP) are LOCKED + Spell Power drops -10% per overweight point!
    const maxWeight = Math.max(1, 6 + str * 2 + bonusMaxWeight + (off.maxWeight ?? 0));
    const overweight = Math.max(0, weight - maxWeight);
    const encumbered = overweight > 0;
    const loadTier: 0 | 1 | 2 = !encumbered ? 0 : weight >= maxWeight * 1.5 ? 2 : 1;

    // Overweight penalty (3.7): never touches Damage or Defense! Every 2 overweight adds +1 Noise and -3% Evade!
    const weightSteps = Math.floor(overweight / 2);
    const weightNoisePen = weightSteps;
    const weightEvadePen = weightSteps * 3;

    // Noise Range (Gürültü — kaç kare öteden adım sesinin duyulduğu; taban 4 kare, +3 if Loud Steps curse, +1 per 2 overweight!)
    const stealth = Math.max(0, rawStealth + (off.stealth ?? 0));
    const noiseRange = this.hasTrait('wallwalk') && !hasLoudStepsCurse && this.hugsWall() ? 0 : Math.max(0, 4 - stealth + weightNoisePen + (hasLoudStepsCurse ? 5 : 0) + (off.noise ?? 0));
    const agiCrit = !h.golemForm && WEAPON_SCALE_STATS[getWeaponScaleKind(w?.visual)].includes('agi') && w ? agi * AGI_CRIT_PER_POINT : 0;
    const critChance = Math.max(0, Math.min(100, Math.round((gearCritChance + agiCrit + bloodCurseStacks * 10 + (off.critChance ?? 0)) * 10) / 10));
    // Critical Damage: base +50% (+ gear + blood curse + offset)
    const critDmgPct = Math.max(0, 50 + gearCritDmgPct + bloodCurseStacks * 10 + (off.critDmgPct ?? 0));
    // Core Attributes (every single point counts directly!):
    //  - Güç:      +5 Can, +2 Yük, Güç silahlarının tavanı (ötekilere yarım)
    //  - Çeviklik: +%3 Kaçınma, 3 puanda +1 Hız, Çeviklik silahlarının hasarı ve kritiği
    //  - Zeka:     +%8 Büyü Gücü, +5 Mana, +%5 Büyü Koruması
    const halfIfBrittle = (v: number) => (hasBrittleCurse ? Math.floor(v / 2) : v);
    const totalEvade = halfIfBrittle(Math.max(0, Math.min(95, agi * 3 + rawEvade - weightEvadePen + (off.evade ?? 0))));
    const totalProtection = halfIfBrittle(Math.max(0, Math.min(95, int * 5 + protection + (off.protection ?? 0))));

    // Weapon Damage Range from hero's perspective (min >= 1, zero random weapon miss):
    //  - Özellik payı silahın sınıfına bağlıdır: getStatWeaponBonus
    //  - Dull weapon curse: -1 Taban & -1 Tavan!
    //  - Golem Dönüşümü (Toprak 3): en az 8 Güç, 7 Koruma, ağır Ezme vuruşları!
    const inGolem = !!h.golemForm;
    if (inGolem) {
      str = Math.max(str, 8);
    }
    const isRanged = inGolem ? false : !!w?.ranged;
    const range = inGolem ? 1 : (w?.range ?? (w?.ranged ? 4 : 1));
    const dmgType: PhysDamageType = inGolem || (h.anvilHeartTurns ?? 0) > 0 ? 'crush' : (w?.dmgType ?? 'crush');
    const anvilProt = (h.anvilHeartTurns ?? 0) > 0 ? 6 : 0;
    const baseMin = inGolem ? 7 : (w ? (w.minDmg ?? w.dmg ?? 1) : 1);
    const baseMax = inGolem ? 11 : (w ? (w.maxDmg ?? w.dmg ?? 2) : 2);
    const dullPen = !inGolem && hasDullCurse ? 1 : 0;
    const statDmg = getStatWeaponBonus(inGolem ? null : w?.visual, str, int, agi);
    const minDmg = Math.max(1, baseMin + statDmg.min + bonusMinDmg - dullPen + (off.dmg ?? 0));
    const maxDmg = Math.max(minDmg, baseMax + statDmg.max + bonusMaxDmg - dullPen + (off.dmg ?? 0));
    // Spell Power Bonus %: +5% per INT + gear - overweight * 10%
    const magicPowerPct = Math.max(-90, int * 8 + bonusMagicPowerPct - overweight * 10 + (off.magicPowerPct ?? 0));
    const rawProt = Math.max(0, prot + anvilProt + (off.prot ?? 0) - ((this.state.hero.acidTurns ?? 0) > 0 ? ACID_BITE : 0));
    const effProt = inGolem ? Math.max(7, rawProt) : rawProt;

    return {
      str, int, agi,
      weight, maxWeight, overweight, encumbered, loadTier,
      minDmg,
      maxDmg,
      dmg: maxDmg,
      dmgType,
      weaponTrait: inGolem ? 'knockback' : w?.weaponTrait,
      isRanged, range,
      magicPowerPct,
      elementDmgBonus,
      spellMpDiscount,
      manaOnHit,
      critChance,
      critDmgPct,
      prot: halfIfBrittle(effProt),
      physPassive,
      protection: totalProtection,
      evade: totalEvade,
      resistDark: halfIfBrittle(Math.max(0, Math.min(100, resistDark + (off.resistDark ?? 0)))),
      resistLight: halfIfBrittle(Math.max(0, Math.min(100, resistLight + (off.resistLight ?? 0)))),
      resistFire: halfIfBrittle(Math.max(0, Math.min(100, resistFire + (off.resistFire ?? 0)))),
      resistWater: halfIfBrittle(Math.max(0, Math.min(100, resistWater + (off.resistWater ?? 0)))),
      resistEarth: halfIfBrittle(Math.max(0, Math.min(100, resistEarth + (off.resistEarth ?? 0)))),
      resistAir: halfIfBrittle(Math.max(0, Math.min(100, resistAir + (off.resistAir ?? 0)))),
      resistElectric: halfIfBrittle(Math.max(0, Math.min(100, resistElectric + (off.resistElectric ?? 0)))),
      sight: Math.max(1, Math.min(20, sight + (off.sight ?? 0))),
      maxSpeed: Math.max(1, 1 + Math.floor(agi / 3) + bonusMaxSpeed + (off.maxSpeed ?? 0)),
      noiseRange,
      stealth,
      bonusHp,
      bonusMp,
      bonusMaxWeight,
      bonusMaxSpeed,
      bonusMinDmg,
      bonusMaxDmg,
      lifesteal,
      pushPct: Math.min(PUSH_CAP, inGolem ? 35 : pushPct),
      waterSplashLevel,
      armorPenPct: Math.min(100, armorPenPct),
      magicPenPct: Math.min(100, magicPenPct),
      luckDropPct,
      luckHighTierPct,
      bloodCurseStacks,
      hasLoudStepsCurse,
      hasBrittleCurse,
      hasDullCurse,
    };
  }

  /**
   * Returns a weapon's effective damage range from the hero's current perspective
   * (stat share by weapon class + ring bonuses, minus Dull curse if known).
   */
  getEffectiveWeaponDamage(item: Item, extraEnchant = 0): { min: number; max: number } {
    const st = this.getHeroStats();
    const off: SandboxStatOffsets = this.state.hero.statOffsets ?? {};
    const dullPen = item.cursed && item.cursedKnown && item.curseId === 'dull' ? 1 : 0;
    const baseMin = (item.minDmg ?? item.dmg ?? 1) + extraEnchant;
    const baseMax = (item.maxDmg ?? item.dmg ?? baseMin) + extraEnchant;
    const sb = getStatWeaponBonus(item.visual, st.str, st.int, st.agi);
    const min = Math.max(1, baseMin + sb.min + st.bonusMinDmg - dullPen + (off.dmg ?? 0));
    const max = Math.max(min, baseMax + sb.max + st.bonusMaxDmg - dullPen + (off.dmg ?? 0));
    return { min, max };
  }

  /** Yeni açılan eşiği bir kez duyurur. */
  private announceMilestones(): void {
    const h = this.state.hero, st = this.getHeroStats();
    const seen = (h.milestonesSeen ??= []);
    for (const k of ['str', 'agi', 'int'] as const) {
      for (const m of MILESTONES[k]) {
        if (st[k] < m.at || seen.includes(m.id)) continue;
        seen.push(m.id);
        const text = `${STAT_NAMES[k]} ${m.at}, ${m.name}: ${m.text}`;
        this.emit({ type: 'tip', phase: 'hero', x: h.x, y: h.y, text });
        this.addLog(INFO_MARK + text, 'memory');
      }
    }
  }

  hasPerk(id: MilestoneId): boolean {
    return hasMilestone(this.getHeroStats(), id);
  }

  hasTrait(id: TraitId): boolean {
    return !!this.state.hero.traits?.includes(id);
  }

  /** Seçilmeyi bekleyen ikili; eşik geçilmediyse boş. Aynı ikili seçilene dek değişmez. */
  getTraitOffer(): TraitId[] {
    const h = this.state.hero, own = (h.traits ??= []);
    if (!this.state.alive || traitsDue(h.level, own.length) === 0) return [];
    if (!h.traitOffer?.length) {
      const st = this.getHeroStats(), caster = !!h.learnedSpells?.length;
      const lead: TraitFamily = caster && st.int >= st.str && st.int >= st.agi ? 'magic' : st.agi > st.str ? 'stealth' : 'war';
      h.traitOffer = rollTraitOffer(own, (h.traitsShown ??= []), caster, lead);
      h.traitsShown.push(...h.traitOffer);
      saveGame(this.state);
    }
    return h.traitOffer;
  }

  chooseTrait(id: TraitId): boolean {
    const h = this.state.hero;
    if (!this.getTraitOffer().includes(id)) return false;
    h.traits!.push(id);
    h.traitOffer = undefined;
    this.emit({ type: 'trait_gain', phase: 'hero', x: h.x, y: h.y, trait: id });
    this.addLog(`${TRAITS[id].name}: ${TRAITS[id].text}`, 'memory');
    saveGame(this.state);
    return true;
  }

  /** Test odası: huyu aç ya da kapa */
  toggleTrait(id: TraitId): void {
    if (this.getGameMode() === 'dungeon') return;
    const h = this.state.hero, own = (h.traits ??= []);
    if (own.includes(id)) h.traits = own.filter((t) => t !== id);
    else {
      own.push(id);
      this.emit({ type: 'trait_gain', phase: 'hero', x: h.x, y: h.y, trait: id });
    }
    if (id === 'spellblade') h.bladeCharge = undefined;
    saveGame(this.state);
  }

  private fireTrait(trait: TraitId, more: Partial<GameEvent> = {}): void {
    const h = this.state.hero;
    this.emit({ type: 'trait_fire', phase: 'hero', x: h.x, y: h.y, trait, ...more });
  }

  /** Kahramanın dört yanından biri duvar mı */
  hugsWall(): boolean {
    const h = this.state.hero;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
      const t = this.getTile(h.x + dx, h.y + dy);
      return t === Tile.Wall || t === Tile.SecretDoor || t === Tile.Void;
    });
  }

  /** Koçbaşı: bu yöne iki adım koşup geldi mi */
  isRamReady(dx?: number, dy?: number): boolean {
    const r = this.state.hero.run;
    return !!r && r.n >= 2 && this.hasTrait('ram') && this.state.turn - r.turn <= 1 && (dx === undefined || (r.dx === dx && r.dy === dy));
  }

  /** Tuzak Dili: iki kare içindeki gizli tuzaklar görünür */
  private senseTraps(): void {
    const h = this.state.hero;
    for (let y = h.y - 2; y <= h.y + 2; y++) {
      for (let x = h.x - 2; x <= h.x + 2; x++) {
        if (this.getTile(x, y) !== Tile.TrapHidden || !this.isVisible(x, y)) continue;
        this.setTile(x, y, Tile.TrapRevealed);
        this.emit({ type: 'trap_found', phase: 'hero', x, y, text: 'TUZAK!' });
      }
    }
  }

  /** Son Nefes: soluğun üstüne basınca içine çeker */
  private takeBreath(): void {
    const h = this.state.hero, f = this.state.floor;
    if (!f.breaths?.length || h.hp >= h.maxHp) return;
    const here = f.breaths.find((b) => b.x === h.x && b.y === h.y);
    if (!here) return;
    f.breaths = f.breaths.filter((b) => b !== here);
    const gain = Math.min(h.maxHp - h.hp, Math.max(3, Math.round(h.maxHp * BREATH_HEAL)));
    h.hp += gain;
    this.fireTrait('harvest', { value: gain });
    this.addLog(`Son nefesini içine çektin (+${gain} Can).`, 'good');
  }

  /** Büyü bitince: öldürdüyse yeniden hazır, silaha elementi geçer */
  private afterSpell(spellId: string | undefined, element: MagicElement | undefined, paid: number, at: Point): void {
    const h = this.state.hero, killed = this.spellKilled;
    this.spellKilled = false;
    if (!this.state.alive) return;
    if (killed && spellId && this.hasTrait('rekindle')) {
      const back = Math.min(Math.ceil(paid / 2), Math.max(0, this.getEffectiveMaxMp() - h.mp)), wait = h.spellCooldowns?.[spellId];
      h.mp += back;
      if (wait) delete h.spellCooldowns![spellId];
      if (back || wait) {
        this.fireTrait('rekindle', { element, spellId, value: back, targetX: at.x, targetY: at.y });
        this.addLog(wait ? `Yeniden Tutuş: +${back} Mana, büyün hemen hazır.` : `Yeniden Tutuş: +${back} Mana.`, 'good');
        saveGame(this.state);
      }
    }
    if (element && this.hasTrait('spellblade')) {
      h.bladeCharge = { element, turns: BLADE_TURNS };
      saveGame(this.state);
    }
  }

  private bladeBonus(enemy: Enemy): number {
    const b = this.state.hero.bladeCharge;
    if (!b || enemy.magicImmune) return 0;
    const aff = getAffinity(enemy, b.element);
    this.recordDiscoveredAffinity(enemy.kind, b.element, aff);
    return Math.max(0, Math.round(randInt(1, 3) * aff));
  }

  /** Silahtaki element vuruşla boşalır: her element kendi huyunu gösterir */
  private releaseBlade(enemy: Enemy, killed: boolean): void {
    const h = this.state.hero, b = h.bladeCharge;
    if (!b) return;
    h.bladeCharge = undefined;
    this.fireTrait('spellblade', { element: b.element, x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, actorId: enemy.id, killed });
    if (b.element === 'dark' && h.hp < h.maxHp) {
      const gain = Math.min(3, h.maxHp - h.hp);
      h.hp += gain;
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: gain, subtle: true });
    }
    if (killed || enemy.hp <= 0 || enemy.magicImmune || enemy.kind === 'dummy' || getAffinity(enemy, b.element) <= 0) return;
    if (b.element === 'fire') this.igniteEnemy(enemy, 2);
    else if (b.element === 'water') {
      if ((enemy.wetTurns ?? 0) > 0) this.applyControl(enemy, 'frozen', 1);
      this.soak(enemy);
    } else if (b.element === 'electric') {
      if (this.applyControl(enemy, 'stun', 1)) this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'SERSEM!' });
    } else if (b.element === 'earth') {
      this.crackShell(enemy);
      if ((enemy.sunderTurns ?? 0) <= 0) {
        enemy.sunderAmt = Math.min(SUNDER_PROT, Math.max(0, enemy.prot));
        enemy.prot -= enemy.sunderAmt;
      }
      enemy.sunderTurns = Math.max(enemy.sunderTurns ?? 0, 3);
    } else if (b.element === 'air') this.knockBack(enemy, 1);
    else if (b.element === 'light' && !enemy.isBoss) enemy.blindTurns = Math.max(enemy.blindTurns ?? 0, 2);
  }

  /** Vuruşun geri savurması: çarpan sersemler, tuzağa düşen dikeni yer */
  private knockBack(enemy: Enemy, steps: number): void {
    const h = this.state.hero;
    if (enemy.isBoss || enemy.kind === 'dummy' || enemy.hp <= 0) return;
    const startX = enemy.x, startY = enemy.y;
    const { hit, into } = this.shove(enemy, Math.sign(enemy.x - h.x), Math.sign(enemy.y - h.y), steps);
    enemy.pushedAt = this.state.turn;
    if (hit === 'wall' || hit === 'enemy') {
      enemy.hp -= SLAM_DMG;
      enemy.stunTurns = Math.max(enemy.stunTurns ?? 0, 1);
      enemy.charging = false;
      this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, value: SLAM_DMG, text: `ÇARPMA -${SLAM_DMG} · SERSEM!` });
      this.addLog(`${enemy.name} ${into ? `${into.name} ile çarpıştı` : 'duvara çarptı'} (-${SLAM_DMG} ve 1 tur Sersem)!`, 'memory');
      if (enemy.hp <= 0) this.onEnemyKilled(enemy, 'wall');
    }
    if (hit !== 'chasm' && (enemy.x !== startX || enemy.y !== startY)) {
      this.emit({ type: 'knockback', phase: 'hero', fromX: startX, fromY: startY, x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'GERİ İTİLDİ!' });
      if (!hit) this.addLog(`${enemy.name} geriye savruldu!`, 'memory');
      if (enemy.hp > 0 && !isFlying(enemy.kind) && (enemy.floatTurns ?? 0) <= 0) this.springTrap(enemy);
    }
  }

  /** Düşmanın bastığı tuzak. Öldüyse true. */
  private springTrap(enemy: Enemy): boolean {
    const t = this.getTile(enemy.x, enemy.y);
    if (t !== Tile.TrapHidden && t !== Tile.TrapRevealed) return false;
    this.setTile(enemy.x, enemy.y, Tile.TrapTriggered);
    const dmg = randInt(2, 4) + this.state.floor.depth;
    enemy.hp -= dmg;
    enemy.hitFlash = 1;
    if (this.isVisible(enemy.x, enemy.y)) {
      this.emit({ type: 'trap', phase: 'enemy', x: enemy.x, y: enemy.y, value: dmg, text: `TUZAK -${dmg}!` });
      this.addLog(`${enemy.name} diken tuzağına bastı (-${dmg})!`, 'memory');
    }
    if (enemy.hp > 0) return false;
    this.onEnemyKilled(enemy, 'trap');
    return true;
  }

  /** Bekleyen büyü bedelini öder mi: Kan Bedeli eksik manayı candan alır */
  canAffordSpell(spell: Item | LearnedSpell): boolean {
    const h = this.state.hero, lack = this.getSpellEffectiveMpCost(spell) - h.mp;
    return lack <= 0 || (this.hasTrait('bloodcast') && h.hp > lack);
  }

  /** Bölge sınavı çözüldü */
  private solveTrial(t: FloorTrial): void {
    if (t.solved) return;
    t.solved = true;
    if (this.getGameMode() !== 'dungeon') return;
    const xp = trialXp(this.state.floor.depth);
    this.emit({ type: 'trial_solved', phase: 'hero', x: t.x, y: t.y, trial: t.id, value: xp });
    this.addLog(`Sınavı çözdün (+${xp} TP).`, 'good');
    this.gainXp(xp);
  }

  /** Gördüğün ama seni hiç fark etmeyen canavarların tecrübe payı; kattan ayrılırken bir kez */
  private slipXp(): { n: number; xp: number } {
    const past = this.state.enemies.filter((e) => e.hp > 0 && e.glimpsed && !e.roused && !e.isBoss && !e.passiveUntilHit && !e.clanRole
      && e.kind !== 'dummy' && e.kind !== 'deer' && !this.isHeroAlly(e));
    return { n: past.length, xp: Math.round(past.reduce((s, e) => s + e.xpValue / XP_SCALE, 0) * SLIP_SHARE) };
  }

  allocateStat(attr: 'str' | 'int' | 'agi'): boolean {
    const h = this.state.hero;
    if (!this.state.alive || h.statPoints <= 0) return false;
    h.statPoints--;
    h[attr]++;
    this.recalcDerivedVitals(false);
    this.addLog(`${STAT_NAMES[attr]} ${h[attr]} oldu.`, 'good');
    this.announceMilestones();
    saveGame(this.state);
    return true;
  }

  /**
   * Sandbox / Test Mode: Directly increase or decrease ANY stat in the game!
   */
  adjustStat(key: AdjustableStatKey, delta: number): void {
    if (!this.state.alive || this.getGameMode() === 'dungeon') return;
    const h = this.state.hero;
    if (!h.statOffsets) h.statOffsets = {};
    const off = h.statOffsets;

    if (key === 'str' || key === 'int' || key === 'agi') {
      h[key] = Math.max(0, Math.min(99, h[key] + delta));
      this.recalcDerivedVitals(false);
    } else if (key === 'level') {
      h.level = Math.max(1, Math.min(99, h.level + delta));
      this.recalcDerivedVitals(false);
    } else if (key === 'hp') {
      h.hp = Math.max(1, Math.min(h.maxHp, h.hp + delta));
    } else if (key === 'mp') {
      h.mp = Math.max(0, Math.min(this.getEffectiveMaxMp(), h.mp + delta));
    } else if (key === 'speed') {
      h.speed = Math.max(0, Math.min(h.maxSpeed, h.speed + delta));
    } else if (key === 'hunger') {
      h.hunger = Math.max(0, Math.min(h.maxHunger, Math.round(h.hunger + delta)));
    } else if (key === 'gold') {
      h.gold = Math.max(0, h.gold + delta);
    } else if (key === 'noise') {
      const curNoise = this.getHeroStats().noiseRange;
      const nextNoise = Math.max(0, Math.min(20, curNoise + delta));
      off.noise = (off.noise ?? 0) + (nextNoise - curNoise);
    } else {
      off[key] = (off[key] ?? 0) + delta;
      if (key === 'maxHp' || key === 'maxMp' || key === 'maxSpeed') {
        this.recalcDerivedVitals(false);
      } else if (key === 'sight') {
        this.refreshVisionAndEchoes();
      }
    }
    saveGame(this.state);
  }

  resetAllStats(): void {
    const h = this.state.hero;
    h.str = 1;
    h.int = 1;
    h.agi = 1;
    h.level = 1;
    h.xp = 0;
    h.nextXp = 12;
    h.statPoints = 0;
    h.statOffsets = {};
    h.bloodCurseStacks = 0;
    h.hunger = h.maxHunger;
    this.recalcDerivedVitals(true);
    this.refreshVisionAndEchoes();
    this.addLog('Tüm karakter statları başlangıç değerlerine (1/1/1 · 25 Can · 10 Mana) sıfırlandı.', 'memory');
    saveGame(this.state);
  }

  fullRestoreHero(): void {
    const h = this.state.hero;
    this.recalcDerivedVitals(true);
    h.hunger = h.maxHunger;
    h.starveTick = 0;
    h.starveHits = 0;
    h.bleedTurns = 0;
    h.burnTurns = 0;
    h.chillTurns = 0;
    h.frozenTurns = 0;
    h.confusedTurns = 0;
    h.stunTurns = 0;
    h.rootTurns = 0;
    for (const it of h.inventory) {
      if (it.kind === 'artifact' && it.maxCharge) it.charge = it.maxCharge;
    }
    this.addLog('Can, Mana, Hız, Tokluk ve Artifakt şarjları tamamen yenilendi!', 'good');
    saveGame(this.state);
  }

  private ensureSandbox(): NonNullable<GameState['sandbox']> {
    if (!this.state.sandbox) {
      this.state.sandbox = { mode: 'dungeon', isTestMode: false, revealAll: false, godMode: false, itemQuality: -1 };
    }
    return this.state.sandbox;
  }

  toggleRevealAll(): boolean {
    const sb = this.ensureSandbox();
    sb.revealAll = !sb.revealAll;
    this.refreshVisionAndEchoes();
    this.addLog(sb.revealAll ? 'Tam Harita Görüşü AÇILDI (tüm odalar ve canavarlar görünür).' : 'Tam Görüş KAPATILDI (normal FOV / gizlilik aktif).', 'memory');
    saveGame(this.state);
    return sb.revealAll;
  }

  toggleGodMode(): boolean {
    const sb = this.ensureSandbox();
    sb.godMode = !sb.godMode;
    this.addLog(sb.godMode ? 'Ölümsüzlük (God Mode) AÇILDI — Canın 1\'in altına düşmez.' : 'Ölümsüzlük KAPATILDI.', 'memory');
    saveGame(this.state);
    return sb.godMode;
  }

  toggleIdentifyAllPotions(): boolean {
    const activeScrolls = this.state.activeScrollGlyphs ?? [];
    const allPot = this.state.activePotionColors.every((c) => this.state.identifiedPotions.includes(c));
    const allScr = activeScrolls.every((g) => (this.state.identifiedScrolls ?? []).includes(g));
    if (allPot && allScr) {
      this.state.identifiedPotions = [];
      this.state.identifiedScrolls = [];
      this.addLog('Tüm iksir ve parşömenlerin kimliği gizlendi (tekrar deneyebilirsin).', 'info');
      saveGame(this.state);
      return false;
    }
    this.state.identifiedPotions = [...this.state.activePotionColors];
    this.state.identifiedScrolls = [...activeScrolls];
    this.addLog('Tüm iksirler ve parşömenler tanındı!', 'good');
    saveGame(this.state);
    return true;
  }

  clearUnequippedBag(): number {
    const equippedIds = new Set(ALL_EQUIP_SLOTS.map((s) => this.state.hero.equipment[s]).filter((v): v is number => v !== null));
    const before = this.state.hero.inventory.length;
    this.state.hero.inventory = this.state.hero.inventory.filter((it) => equippedIds.has(it.id));
    // Clean stale quick-belt references (keep equipped items + learned spells!)
    const validIds = new Set([
      ...this.state.hero.inventory.map((i) => i.id),
      ...this.getLearnedSpells().map((s) => s.id),
    ]);
    for (let p = 0; p < 3; p++) {
      for (let s = 0; s < 4; s++) {
        const id = this.state.hero.quickPages[p][s];
        if (id !== null && !validIds.has(id)) this.state.hero.quickPages[p][s] = null;
      }
    }
    const removed = before - this.state.hero.inventory.length;
    this.addLog(`Çantadaki ${removed} boşta eşya temizlendi (kuşanılanlar korundu).`, 'info');
    saveGame(this.state);
    return removed;
  }

  refillFloorWorkshopCharges(): void {
    this.state.floor.forgeCharges = Math.max(this.state.floor.forgeCharges, 0) + 10;
    this.state.floor.armoryCharges = Math.max(this.state.floor.armoryCharges ?? 0, 0) + 10;
    this.addLog('Bileme Örsü ve Sağlamlaştırma Tezgâhı hakları +10 yenilendi!', 'good');
    saveGame(this.state);
  }

  switchToDummyRoom(keepHero = false): void {
    if (!keepHero) {
      this.restart(this.state.difficulty, 'dummy');
      return;
    }
    const sb = this.ensureSandbox();
    sb.mode = 'dummy';
    sb.isTestMode = false;
    sb.revealAll = true;
    const gen = generateDummyRoom(this.state.nextEntityId);
    this.state.nextEntityId = gen.nextId;
    this.state.floor = gen.floor;
    this.state.enemies = gen.enemies;
    this.state.groundItems = gen.items;
    this.state.hero.x = gen.floor.spawnX;
    this.state.hero.y = gen.floor.spawnY;
    this.state.hero.facing = 1;
    this.state.alive = true;
    this.state.deathCause = '';
    if (this.state.hero.hp <= 0) this.state.hero.hp = this.state.hero.maxHp;
    this.refreshVisionAndEchoes();
    this.addLog('Kukla Odasına geçildi!', 'memory');
    saveGame(this.state);
  }

  resetTestArenaMap(keepHero = true): void {
    if (!keepHero) {
      this.restart(this.state.difficulty, 'test');
      return;
    }
    const sb = this.ensureSandbox();
    sb.mode = 'test';
    sb.isTestMode = true;
    sb.revealAll = true;
    const gen = generateTestArena(
      this.state.nextEntityId,
      this.state.potionTable,
      this.state.activePotionColors,
      sb.itemQuality,
      this.state.activeScrollGlyphs ?? []
    );
    this.state.nextEntityId = gen.nextId;
    this.state.floor = gen.floor;
    this.state.enemies = gen.enemies;
    this.state.groundItems = gen.items;
    this.state.hero.x = gen.floor.spawnX;
    this.state.hero.y = gen.floor.spawnY;
    this.state.alive = true;
    this.state.deathCause = '';
    if (this.state.hero.hp <= 0) this.state.hero.hp = this.state.hero.maxHp;
    this.refreshVisionAndEchoes();
    this.addLog('Test Odası tamamen sıfırlandı (karakter statları ve ekipman korundu)!', 'memory');
    saveGame(this.state);
  }

  switchToProceduralFloor(depth = 1, keepHero = true): void {
    if (!keepHero) {
      this.restart(this.state.difficulty, 'dungeon', depth);
      return;
    }
    const sb = this.ensureSandbox();
    if (this.getGameMode() !== 'dungeon') sb.tried = true;
    sb.mode = 'dungeon';
    sb.isTestMode = false;
    sb.revealAll = false;
    const gen = generateFloor(depth, this.state.nextEntityId, this.state.activePotionColors, this.state.difficulty, this.state.activeScrollGlyphs ?? [], false, this.nextFloorPlan(depth));
    this.noteWorkshop(gen.floor);
    this.state.nextEntityId = gen.nextId;
    this.state.floor = gen.floor;
    this.state.enemies = gen.enemies;
    this.state.groundItems = gen.items;
    this.state.hero.x = gen.floor.spawnX;
    this.state.hero.y = gen.floor.spawnY;
    this.state.alive = true;
    this.state.deathCause = '';
    if (this.state.hero.hp <= 0) this.state.hero.hp = this.state.hero.maxHp;
    this.refreshVisionAndEchoes();
    this.addLog(`${depth}. kata geçtin.`, 'memory');
    saveGame(this.state);
  }

  teleportToRoom(roomId: number): boolean {
    if (!this.state.alive) return false;
    const rm = (this.state.floor.rooms ?? []).find((r) => r.id === roomId);
    if (!rm) return false;
    const cx = rm.x + ((rm.w / 2) | 0);
    const cy = rm.y + ((rm.h / 2) | 0);

    // Pick closest free walkable tile inside the room (preferring walking aisle near top/center)
    let best: { x: number; y: number } | null = null;
    let bestDist = Infinity;
    for (let y = rm.y; y < rm.y + rm.h; y++) {
      for (let x = rm.x; x < rm.x + rm.w; x++) {
        const t = this.getTile(x, y);
        if (!isWalkableTile(t)) continue;
        if (this.getEnemyAt(x, y)) continue;
        const g = this.getItemAt(x, y);
        if (g && g.kind === 'chest') continue;
        if (t === Tile.TrapHidden || t === Tile.TrapRevealed) continue;
        // For Item Gallery, prefer walking aisle y = 2 near center
        const targetY = rm.label === 'Eşya Galerisi' ? rm.y : cy;
        const d = Math.hypot(x - cx, y - targetY);
        if (d < bestDist) {
          bestDist = d;
          best = { x, y };
        }
      }
    }
    if (!best) return false;
    this.state.hero.x = best.x;
    this.state.hero.y = best.y;
    this.refreshVisionAndEchoes();
    const lbl = rm.label ?? ROOM_REGISTRY[rm.roomType]?.name ?? 'Oda';
    this.addLog(`Işınlandın: ${lbl}.`, 'memory');
    saveGame(this.state);
    return true;
  }

  spawnTestEnemyNearHero(kind: EnemyKind, rare?: RareId): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const rings = [2, 1, 3, 4];
    for (const r of rings) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const nx = h.x + dx;
          const ny = h.y + dy;
          const t = this.getTile(nx, ny);
          if (!isWalkableTile(t) || t === Tile.DoorClosed) continue;
          if (this.getEnemyAt(nx, ny)) continue;
          const g = this.getItemAt(nx, ny);
          if (g && g.kind === 'chest') continue;
          const depth = Math.max(1, this.state.floor.depth);
          let e = createEnemyForDepth(kind, depth, this.state.nextEntityId++, nx, ny);
          this.state.enemies.push(e);
          if (rare) e = this.makeRare(rare, e);
          this.refreshVisionAndEchoes();
          this.addLog(`Canavar doğuruldu: ${e.name} (${nx}, ${ny}).`, 'warn');
          saveGame(this.state);
          return true;
        }
      }
    }
    this.addLog('Yakında canavar doğurmak için uygun boş kare yok.', 'warn');
    return false;
  }

  respawnTestArenaMonsters(): void {
    const sb = this.ensureSandbox();
    if (!sb.isTestMode) {
      this.addLog('Hücre canavarlarını yenilemek için Test Odasında olmalısın.', 'warn');
      return;
    }
    // Remove enemies inside monster cells (y: 22..25) and respawn fresh ones
    this.state.enemies = this.state.enemies.filter((e) => e.y < 22 || e.y > 25);
    for (const cell of TEST_MONSTER_CELLS) {
      const sx = cell.x + 2;
      const sy = cell.y + 2;
      if (this.state.hero.x === sx && this.state.hero.y === sy) continue;
      const e = createEnemyForDepth(cell.kind, 1, this.state.nextEntityId++, sx, sy);
      e.state = 'sleeping';
      e.facing = -1;
      this.state.enemies.push(e);
      // Re-close cell doors cleanly if hero isn't standing in the doorway
      if (!(this.state.hero.x === cell.doorX && this.state.hero.y === cell.doorY)) {
        this.setTile(cell.doorX, cell.doorY, Tile.DoorClosed);
      }
    }
    this.refreshVisionAndEchoes();
    this.addLog('Canavar Arenası hücrelerindeki tüm 8 canavar yenilendi!', 'memory');
    saveGame(this.state);
  }

  clearAllEnemies(): void {
    const n = this.state.enemies.length;
    this.state.enemies = [];
    this.addLog(`Haritadaki ${n} canavar temizlendi.`, 'info');
    saveGame(this.state);
  }

  setTestArenaItemQuality(q: ItemQuality): void {
    const sb = this.ensureSandbox();
    sb.itemQuality = q;
    if (sb.isTestMode) {
      // Replace ground items inside Eşya Galerisi (x: 3..46, y: 2..11) cleanly at the new material tier!
      this.state.groundItems = this.state.groundItems.filter(
        (it) => it.x === undefined || it.y === undefined || it.x < 3 || it.x > 46 || it.y < 2 || it.y > 11
      );
      const rebuilt = buildAllShowcaseItems(
        this.state.nextEntityId,
        q,
        this.state.potionTable,
        this.state.activePotionColors,
        this.state.activeScrollGlyphs ?? []
      );
      this.state.nextEntityId = rebuilt.nextId;
      this.state.groundItems.push(...rebuilt.items);
      this.addLog(`Eşya Galerisi malzeme kademesi güncellendi!`, 'memory');
    }
    saveGame(this.state);
  }

  private recalcDerivedVitals(fill = false): void {
    const h = this.state.hero;
    const st = this.getHeroStats();
    const off: SandboxStatOffsets = h.statOffsets ?? {};
    const eq = this.getEquippedItems();
    let gearStr = 0;
    let bonusHp = 0;
    for (const it of eq) {
      if (it.bonusStr) gearStr += it.bonusStr;
      if (it.bonusHp) bonusHp += it.bonusHp;
    }
    // Always compute base Max HP from real STR (never temporary Golem Form STR clamp!)
    const realStr = h.str + gearStr;
    const fullMaxHp = Math.max(1, 20 + (h.level - 1) * 4 + realStr * 5 + bonusHp - (h.bloodPrice ?? 0) - st.bloodCurseStacks * 10 + (off.maxHp ?? 0));
    // Kan Taşı kaplaması elde tutuldukça azami canı düşürür; bırakınca yalnız tavan geri gelir, can dolmaz.
    const oilPenalty = this.getItemById(h.equipment.weapon)?.coatOil === 'blood' ? Math.round(fullMaxHp * BLOOD_HP_COST) : 0;
    const releasedPenalty = Math.max(0, (h.oilHpPenalty ?? 0) - oilPenalty);
    h.oilHpPenalty = oilPenalty;
    const nextMaxHp = Math.max(1, fullMaxHp - oilPenalty);
    if (h.golemForm) {
      const savedDiff = nextMaxHp - h.golemForm.savedMaxHp;
      h.golemForm.savedMaxHp = nextMaxHp;
      if (savedDiff > 0) h.golemForm.savedHp = Math.min(nextMaxHp, h.golemForm.savedHp + savedDiff);
      else if (h.golemForm.savedHp > nextMaxHp) h.golemForm.savedHp = nextMaxHp;
      h.maxHp = h.golemForm.golemMaxHp;
      h.hp = fill ? h.golemForm.golemMaxHp : Math.min(h.golemForm.golemMaxHp, h.golemForm.golemHp);
      h.golemForm.golemHp = h.hp;
    } else {
      const hpDiff = nextMaxHp - h.maxHp - releasedPenalty;
      h.maxHp = nextMaxHp;
      if (fill) h.hp = nextMaxHp;
      else if (hpDiff > 0) h.hp = Math.min(h.maxHp, h.hp + hpDiff);
      else if (h.hp > h.maxHp) h.hp = h.maxHp;
    }

    const nextMaxMp = Math.max(0, 5 + st.int * 5 + st.bonusMp + (off.maxMp ?? 0));
    const mpDiff = nextMaxMp - h.maxMp;
    h.maxMp = nextMaxMp;
    const effMaxMp = this.getEffectiveMaxMp();
    if (fill) h.mp = effMaxMp;
    else if (mpDiff > 0) h.mp = Math.min(effMaxMp, h.mp + mpDiff);
    else if (h.mp > effMaxMp) h.mp = effMaxMp;

    const spDiff = st.maxSpeed - h.maxSpeed;
    h.maxSpeed = st.maxSpeed;
    if (fill) h.speed = h.maxSpeed;
    else if (spDiff > 0) h.speed = Math.min(h.maxSpeed, h.speed + spDiff);
    else if (h.speed > h.maxSpeed) h.speed = h.maxSpeed;
  }

  private refreshVisionAndEchoes(): void {
    const h = this.state.hero;
    const f = this.state.floor;
    if (this.state.sandbox?.revealAll) {
      for (let i = 0; i < f.tiles.length; i++) {
        const open = f.tiles[i] !== Tile.Void;
        f.explored[i] = open ? 1 : 0;
        f.visible[i] = open ? 1 : 0;
      }
    } else {
      const sight = this.getHeroStats().sight, dark = this.floorRule() === 'dark';
      this.lit = dark ? lightMap(f, this.state.enemies) : null;
      computeFOV(f, h.x, h.y, dark ? Math.max(DARK_REACH, sight) : sight, this.lit ? { near: Math.max(DARK_SIGHT, sight - 4), lit: this.lit } : undefined);
    }

    for (const e of this.state.enemies) {
      if (e.hp <= 0) continue;
      if (e.state === 'hunting') e.roused = true;
      if (f.visible[e.y * f.width + e.x] === 1) {
        e.glimpsed = true;
        e.echoX = e.x;
        e.echoY = e.y;
      } else if (e.echoX !== null && e.echoY !== null && f.visible[e.echoY * f.width + e.echoX] === 1) {
        e.echoX = null;
        e.echoY = null;
      }
    }

    // Check Baskın (Raid) map-exploration triggers!
    if (f.raidSchedule && !this.state.sandbox?.isTestMode && this.state.turn > 1 && this.state.alive) {
      const sched = f.raidSchedule;
      if (sched.triggeredCount < sched.thresholds.length) {
        const ratio = this.getFloorExplorationRatio();
        while (sched.triggeredCount < sched.thresholds.length && ratio >= sched.thresholds[sched.triggeredCount]) {
          sched.triggeredCount++;
          this.triggerFloorRaid(sched.triggeredCount, sched.thresholds.length);
        }
      }
    }
  }

  /** Keskin Kulak: bu tur duvar ardında yer değiştirenler */
  private listenThroughWalls(before: Map<number, string>): void {
    const h = this.state.hero, d = (e: Enemy) => Math.hypot(e.x - h.x, e.y - h.y);
    this.state.enemies
      .filter((e) => e.hp > 0 && !this.isHeroAlly(e) && !this.isVisible(e.x, e.y) && d(e) <= KEEN_RANGE + 0.35 && before.has(e.id) && before.get(e.id) !== `${e.x},${e.y}`)
      .sort((a, b) => d(a) - d(b))
      .slice(0, 4)
      .forEach((e) => {
        e.echoX = e.x;
        e.echoY = e.y;
        this.emit({ type: 'trait_hear', phase: 'enemy', x: e.x, y: e.y, actorId: e.id, enemyKind: e.kind });
      });
  }

  getFloorExplorationRatio(): number {
    const f = this.state.floor;
    let totalWalk = 0;
    let exploredWalk = 0;
    for (let i = 0; i < f.tiles.length; i++) {
      const t = f.tiles[i] as Tile;
      if (t !== Tile.Void && t !== Tile.Wall && t !== Tile.SecretDoor) {
        totalWalk++;
        if (f.explored[i] === 1) exploredWalk++;
      }
    }
    return totalWalk > 0 ? exploredWalk / totalWalk : 0;
  }

  triggerFloorRaid(waveNum = 1, totalWaves = 1): number {
    const h = this.state.hero;
    const f = this.state.floor;
    const profile = getFloorProfile(Math.max(1, f.depth));
    const squadSize = randInt(3, 5);
    const candidates: Array<{ x: number; y: number; dist: number }> = [];
    for (let y = 1; y < f.height - 1; y++) {
      for (let x = 1; x < f.width - 1; x++) {
        const t = f.tiles[y * f.width + x] as Tile;
        if (!isWalkableTile(t) || t === Tile.DoorClosed) continue;
        if (x === h.x && y === h.y) continue;
        if (this.getEnemyAt(x, y)) continue;
        if (f.merchant && f.merchant.x === x && f.merchant.y === y) continue;
        if (f.weaponMaster && f.weaponMaster.x === x && f.weaponMaster.y === y) continue;
        const d = Math.hypot(x - h.x, y - h.y);
        if (d >= 4.5 && d <= 12) {
          candidates.push({ x, y, dist: d });
        }
      }
    }
    candidates.sort((a, b) => Math.abs(a.dist - 7) - Math.abs(b.dist - 7) + (Math.random() - 0.5) * 3);
    let spawned = 0;
    for (const c of candidates) {
      if (spawned >= squadSize) break;
      const kind = pickWeightedEnemy(profile);
      const raider = createEnemyForDepth(kind, Math.max(1, f.depth), this.state.nextEntityId++, c.x, c.y);
      raider.name = `Baskıncı ${raider.name}`;
      raider.state = 'hunting';
      raider.lastSeenX = h.x;
      raider.lastSeenY = h.y;
      raider.isRaidEnemy = true;
      this.state.enemies.push(raider);
      spawned++;
    }
    if (spawned > 0) {
      this.emit({
        type: 'raid_alert', phase: 'enemy', x: h.x, y: h.y,
        text: totalWaves > 1 ? `BASKIN! (${waveNum}/${totalWaves})` : 'BASKIN!',
      });
      this.addLog(
        `BASKIN! Koridorlardan ${spawned} düşmandan oluşan bir baskın mangası üstüne akın ediyor!`,
        'danger'
      );
    }
    return spawned;
  }

  getTile(x: number, y: number): Tile {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return Tile.Void;
    return f.tiles[y * f.width + x] as Tile;
  }

  setTile(x: number, y: number, tile: Tile): void {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return;
    const i = y * f.width + x, old = f.tiles[i];
    f.tiles[i] = tile;
    if (old !== tile) this.dropBolt(x, y);
    if (old === tile || (old !== Tile.DoorLocked && old !== Tile.Rubble)) return;
    const b = this.blockAt(x, y);
    f.blocks = (f.blocks ?? []).filter((o) => o !== b);
    // Kapı yanınca ya da yarılınca anahtar yere düşer.
    if (b?.key) this.state.groundItems.push(Object.assign(b.key, { x, y }));
  }

  /** Yanan ya da parçalanan kapının sürgüsü de gider, yol açılır */
  private dropBolt(x: number, y: number): void {
    const f = this.state.floor, t = this.getTile(x, y);
    if (t === Tile.DoorClosed || t === Tile.DoorFrozen || t === Tile.DoorLocked) return;
    for (const d of f.oneWayDoors ?? []) if (d.x === x && d.y === y && !d.unlocked) {
      d.unlocked = true;
      if (f.doorHp) delete f.doorHp[`${x},${y}`];
    }
  }

  /** Önünde durduğun tıkanmış kapı: sürgüsü öbür yanda */
  private jammedDoor(x: number, y: number): OneWayDoor | undefined {
    const h = this.state.hero;
    if (this.getTile(x, y) !== Tile.DoorClosed) return undefined;
    return (this.state.floor.oneWayDoors ?? []).find((d) => !d.unlocked && d.x === x && d.y === y && (h.x - d.x) * d.openDx + (h.y - d.y) * d.openDy <= 0);
  }

  private canChopDoor(): boolean {
    const h = this.state.hero;
    return !!h.golemForm || getWeaponFamily(this.getItemById(h.equipment.weapon)?.visual) === 'axe';
  }

  /** Odun kapıya bir darbe; kalan darbe sayısını döner. Golem tek vuruşta kırar. */
  private chopDoor(x: number, y: number): number {
    const h = this.state.hero, f = this.state.floor, key = `${x},${y}`;
    const w = h.golemForm ? undefined : this.getItemById(h.equipment.weapon);
    const left = h.golemForm ? 0 : (f.doorHp[key] ?? DOOR_CHOPS) - 1;
    if (x !== h.x) h.facing = x > h.x ? 1 : -1;
    this.emit({ type: 'hero_attack', phase: 'hero', x, y, fromX: h.x, fromY: h.y, targetX: x, targetY: y, dmgType: h.golemForm ? 'crush' : 'slash', weaponVisual: w?.visual, weaponGrip: w ? computeWeaponGrip(w.visual, w.weight ?? 6, w.ranged) : undefined, value: 0, text: '' });
    this.emitNoise(x, y, 8);
    if (left > 0) {
      f.doorHp[key] = left;
      this.emit({ type: 'door_bash', phase: 'hero', x, y, fromX: h.x, fromY: h.y, left: left / DOOR_CHOPS, good: true });
      this.addLog(`Kapı çatırdadı. ${left} vuruş daha gerek.`, 'info');
    } else delete f.doorHp[key];
    return left;
  }

  private blockAt(x: number, y: number): FloorBlock | undefined {
    return this.state.floor.blocks?.find((b) => b.x === x && b.y === y);
  }

  /** Seni kovalayan ya da arayan biri var mı */
  isHunted(range = 12): boolean {
    const h = this.state.hero;
    return this.state.enemies.some((o) => o.hp > 0 && !o.passiveUntilHit && o.kind !== 'dummy' && !this.isHeroAlly(o)
      && (o.state === 'hunting' || (o.searchTurns ?? 0) > 0) && Math.hypot(o.x - h.x, o.y - h.y) <= range);
  }

  /** Yanındaki kapıyı kilitlemek ya da sütunu devirmek: neyi, nerede */
  getEscapeMoves(): Array<{ kind: 'lock' | 'pillar'; x: number; y: number }> {
    const h = this.state.hero, out: Array<{ kind: 'lock' | 'pillar'; x: number; y: number }> = [];
    if (!this.state.alive) return out;
    const hasKey = h.inventory.some((i) => i.kind === 'key');
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = h.x + dx, y = h.y + dy, t = this.getTile(x, y);
      if (t === Tile.Pillar) out.push({ kind: 'pillar', x, y });
      else if (t === Tile.DoorClosed && hasKey && !(this.state.floor.oneWayDoors ?? []).some((d) => !d.unlocked && d.x === x && d.y === y)) out.push({ kind: 'lock', x, y });
    }
    const near = (p: { x: number; y: number }) => Math.min(99, ...this.state.enemies
      .filter((o) => o.hp > 0 && o.state === 'hunting' && !this.isHeroAlly(o)).map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
    return out.sort((a, b) => near(a) - near(b));
  }

  /** Kapıyı kilitler; anahtar kilitte kalır. Önce paslı, yoksa altın, yoksa elmas anahtar harcanır. */
  lockDoor(x: number, y: number, keyId?: number): boolean {
    const h = this.state.hero;
    if (!this.getEscapeMoves().some((m) => m.kind === 'lock' && m.x === x && m.y === y)) return false;
    const rank = (k: Item) => (k.visual === 'key_rusty' ? 0 : k.chestTier === 'gold' ? 1 : 2);
    const key = h.inventory.filter((i) => i.kind === 'key' && (keyId === undefined || i.id === keyId)).sort((a, b) => rank(a) - rank(b))[0];
    if (!key) return false;
    this.consumeStackable(h.inventory.indexOf(key));
    if (x !== h.x) h.facing = x > h.x ? 1 : -1;
    this.setTile(x, y, Tile.DoorLocked);
    (this.state.floor.blocks ??= []).push({ x, y, hp: DOOR_HP, max: DOOR_HP, key });
    // Peşindekiler hangi kapıdan geçtiğini gördü.
    for (const o of this.state.enemies) {
      if (o.state === 'hunting' && !this.isHeroAlly(o) && Math.hypot(o.lastSeenX - x, o.lastSeenY - y) <= 2) { o.lastSeenX = h.x; o.lastSeenY = h.y; }
    }
    this.emit({ type: 'door_lock', phase: 'hero', x, y, fromX: h.x, fromY: h.y, itemVisual: key.visual });
    this.addLog(`Kapıyı ${key.name} ile kilitledin. Anahtarı geri almak için kapıya dokun.`, 'good');
    this.refreshVisionAndEchoes();
    this.emitNoise(x, y, 3);
    this.endHeroTurn(false);
    return true;
  }

  private unlockDoor(x: number, y: number): void {
    const h = this.state.hero, b = this.blockAt(x, y), key = b?.key;
    if (b) b.key = undefined;
    this.setTile(x, y, Tile.DoorClosed);
    this.emit({ type: 'door_lock', phase: 'hero', x, y, fromX: h.x, fromY: h.y, itemVisual: key?.visual, good: true });
    this.addLog(key ? `Kilidi açtın, ${key.name} yine sende.` : 'Kilidi açtın.', 'info');
    if (key) this.addToInventoryOrDrop(key, h.x, h.y);
    this.emitNoise(x, y, 2);
  }

  /** Canavar kapıya ya da moloza vurur. */
  private bashBlock(enemy: Enemy, x: number, y: number): void {
    const b = this.blockAt(x, y), door = this.getTile(x, y) === Tile.DoorLocked;
    if (!b) return;
    enemy.bashTurn = this.state.turn;
    enemy.lookDx = Math.sign(x - enemy.x);
    enemy.lookDy = Math.sign(y - enemy.y);
    if (x !== enemy.x) enemy.facing = x > enemy.x ? 1 : -1;
    b.hp -= 2 + KIND_SPECS[enemy.kind].str;
    // Gürültüye uyananlar da aynı yere yönelir.
    for (const o of this.state.enemies) {
      if (o === enemy || o.hp <= 0 || o.state === 'hunting' || o.passiveUntilHit || o.kind === 'dummy' || o.kind === 'deer' || o.eating || this.isHeroAlly(o) || Math.hypot(o.x - x, o.y - y) > 5) continue;
      o.state = 'hunting';
      o.lastSeenX = enemy.lastSeenX;
      o.lastSeenY = enemy.lastSeenY;
    }
    if (b.hp > 0) {
      this.emit({ type: 'door_bash', phase: 'enemy', x, y, fromX: enemy.x, fromY: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, left: b.hp / b.max, good: door });
      return;
    }
    const key = b.key;
    b.key = undefined;
    this.setTile(x, y, b.under ?? Tile.Floor);
    this.emit({ type: door ? 'door_break' : 'rubble_clear', phase: 'enemy', x, y, fromX: enemy.x, fromY: enemy.y, actorId: enemy.id, enemyKind: enemy.kind });
    if (door) this.addLog(`${enemy.name} kapıyı kırdı.${key ? ` ${key.name} kilitte parçalandı.` : ''}`, 'danger');
    this.refreshVisionAndEchoes();
  }

  /** Sütunu öteki yana devirir: altında kalan ezilir, yol molozla kapanır. */
  pushPillar(x: number, y: number): boolean {
    if (this.folkCalm) return this.withFolk(() => this.pushPillar(x, y));
    const h = this.state.hero;
    if (!this.getEscapeMoves().some((m) => m.kind === 'pillar' && m.x === x && m.y === y)) return false;
    const key = `${x},${y}`, dx = x - h.x, dy = y - h.y;
    if (dx) h.facing = dx > 0 ? 1 : -1;
    if (h.pillarPush !== key && !h.golemForm && !this.hasPerk('steady')) {
      h.pillarPush = key;
      this.emit({ type: 'pillar_push', phase: 'hero', x, y, fromX: h.x, fromY: h.y });
      this.addLog('Sütun yerinden oynadı. Bir daha itersen devrilir.', 'info');
      this.emitNoise(x, y, 4);
      this.endHeroTurn(false);
      return true;
    }
    h.pillarPush = undefined;
    const f = this.state.floor, tiles = [{ x, y }];
    for (let i = 1; i <= 2; i++) {
      const p = { x: x + dx * i, y: y + dy * i };
      if (!isWalkableTile(this.getTile(p.x, p.y))) break;
      tiles.push(p);
    }
    this.setTile(x, y, Tile.Floor);
    this.emit({ type: 'pillar_fall', phase: 'hero', x, y, fromX: h.x, fromY: h.y, areaTiles: tiles });
    this.addLog('Sütun gürültüyle devrildi!', 'memory');
    for (const p of tiles) {
      for (const o of this.getEnemiesAt(p.x, p.y)) {
        if (o.hp <= 0) continue;
        this.provokeEnemy(o);
        const dmg = Math.max(1, Math.round((PILLAR_DMG + f.depth * 2) * getAffinity(o, 'crush')) - o.prot);
        o.hp -= dmg;
        o.hitFlash = 1;
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: o.x, y: o.y, actorId: o.id, enemyKind: o.kind, value: dmg, dmgType: 'crush', text: `-${dmg}` });
        if (o.kind !== 'dummy' && o.hp <= 0) this.onEnemyKilled(o, 'wall');
        else this.applyControl(o, 'stun', 2);
      }
      const t = this.getTile(p.x, p.y);
      const busy = this.getEnemyAt(p.x, p.y) || this.getItemAt(p.x, p.y) || (f.roomProps ?? []).some((q) => q.x === p.x && q.y === p.y)
        || (f.merchant?.x === p.x && f.merchant.y === p.y) || (f.weaponMaster?.x === p.x && f.weaponMaster.y === p.y);
      if (busy || (t !== Tile.Floor && t !== Tile.Grass && t !== Tile.GrassTrampled && t !== Tile.Meadow && t !== Tile.CarpetRed)) continue;
      this.setTile(p.x, p.y, Tile.Rubble);
      (f.blocks ??= []).push({ x: p.x, y: p.y, hp: RUBBLE_HP, max: RUBBLE_HP });
    }
    this.refreshVisionAndEchoes();
    this.emitNoise(x, y, 9);
    this.endHeroTurn(true);
    return true;
  }

  isVisible(x: number, y: number): boolean {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return false;
    return f.visible[y * f.width + x] === 1;
  }

  getEnemyAt(x: number, y: number): Enemy | undefined {
    return this.state.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
  }

  getEnemiesAt(x: number, y: number): Enemy[] {
    return this.state.enemies.filter((e) => e.hp > 0 && e.x === x && e.y === y);
  }

  getItemAt(x: number, y: number): Item | undefined {
    return this.state.groundItems.find((it) => it.x === x && it.y === y);
  }

  getGroundItemsAtHero(): Item[] {
    const h = this.state.hero;
    return this.state.groundItems.filter((it) => it.kind !== 'chest' && it.x === h.x && it.y === h.y);
  }

  pickupTopGroundItem(): boolean {
    if (!this.state.alive) return false;
    const here = this.getGroundItemsAtHero();
    if (here.length === 0) return false;
    const top = here[here.length - 1];
    this.pickupItem(top);
    this.endHeroTurn();
    return true;
  }

  hasVisibleEnemy(): boolean {
    return this.state.enemies.some((e) => e.hp > 0 && this.isVisible(e.x, e.y));
  }

  /** Üstüne basınca yürümek yerine kullanılan oda nesnesi */
  private propInWay(x: number, y: number): FloorRoomProp | undefined {
    return (this.state.floor.roomProps ?? []).find(
      (p) => p.x === x && p.y === y && (!p.used || p.kind === 'campfire' || !!p.clan) && p.kind !== 'crumble' && p.kind !== 'mirror_panel' && p.kind !== 'coat_basin' && p.kind !== 'trial_plate' && p.kind !== 'trial_twin' && p.kind !== 'well'
        // Kapı açıldıysa basılmamış rün taşı yalnız zemindir
        && !(p.kind === 'trial_rune' && this.state.floor.trials?.[p.trial ?? -1]?.open)
    );
  }

  /** Eldeki hızla, tur geçmeden varılabilecek kareler */
  dashReach(): DashCell[] {
    const h = this.state.hero, f = this.state.floor, floating = this.isFloating(), seen = new Set([h.y * f.width + h.x]), out: DashCell[] = [];
    const blocked = (x: number, y: number) => {
      const t = this.getTile(x, y);
      return f.explored[y * f.width + x] !== 1 || (this.isVisible(x, y) && !!this.getEnemyAt(x, y)) || !!this.propInWay(x, y) || !!this.jammedDoor(x, y)
        || this.getItemAt(x, y)?.kind === 'chest' || [f.merchant, f.weaponMaster].some((n) => n?.x === x && n.y === y)
        || (!floating && (!!this.webAt(x, y) || (t === Tile.TrapRevealed && !this.hasTrait('trapfoot')) || this.getHazardAt(x, y)?.kind === 'fire'));
    };
    const enter = (a: Point, x: number, y: number) => {
      const t = this.getTile(x, y);
      if (this.canPassStep(a.x, a.y, x, y)) return true;
      return (t === Tile.DoorClosed && (x === a.x || y === a.y)) || (floating && (t === Tile.Chasm || t === Tile.DeepWater));
    };
    let ring: Array<DashCell & { w: number }> = [{ x: h.x, y: h.y, d: 0, w: 0 }];
    for (let d = 1; d <= h.speed && ring.length; d++) {
      const next = new Map<number, DashCell & { w: number }>();
      for (const a of ring) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = a.x + dx, y = a.y + dy, k = y * f.width + x, w = a.w + Math.hypot(dx, dy), was = next.get(k);
        if (x < 0 || y < 0 || x >= f.width || y >= f.height || seen.has(k) || (was && was.w <= w) || blocked(x, y) || !enter(a, x, y)) continue;
        next.set(k, { x, y, d, w, from: a });
      }
      ring = [...next.values()];
      for (const [k, c] of next) { seen.add(k); out.push(c); }
    }
    return out;
  }

  /** Hız Adımı yolu: hedef uzaksa hızın yettiği yere kadar. whole: hedefin yanına varır */
  dashPath(gx: number, gy: number, reach = this.dashReach()): { path: Point[]; whole: boolean } {
    const path: Point[] = [], speed = this.state.hero.speed;
    for (let c = reach.find((q) => q.x === gx && q.y === gy); c && c.d > 0; c = c.from) path.unshift({ x: c.x, y: c.y });
    if (path.length) return { path, whole: true };
    const far = this.isInteractableTile(gx, gy) ? this.computePathToInteract(gx, gy) : this.computeHeroPath(gx, gy);
    return { path: far.slice(0, speed), whole: far.length <= speed };
  }

  computeHeroPath(gx: number, gy: number): Point[] {
    const h = this.state.hero;
    const shut = (this.state.floor.oneWayDoors ?? []).filter((d) => d.tried && !d.unlocked && (h.x - d.x) * d.openDx + (h.y - d.y) * d.openDy <= 0);
    const { merchant, weaponMaster } = this.state.floor;
    const used = (x: number, y: number) => !!this.propInWay(x, y) || this.getItemAt(x, y)?.kind === 'chest'
      || [merchant, weaponMaster].some((n) => n && n.x === x && n.y === y);
    const inWay = (x: number, y: number) => !!this.webAt(x, y) || used(x, y);
    const route = (skirt: boolean) => findPath(this.state.floor, h.x, h.y, gx, gy, (x, y) => {
      if (shut.some((d) => d.x === x && d.y === y)) return true;
      if (!this.isVisible(x, y)) return false;
      const goal = x === gx && y === gy;
      return !goal && (!!this.getEnemyAt(x, y) || (skirt && inWay(x, y)));
    }, false, false, this.isFloating());
    // Gördüğü ağın ve kullanılan nesnelerin çevresinden dolanır; ağ için yol çok uzarsa içinden geçer
    const direct = route(false);
    const between = direct.slice(0, -1);
    if (!between.some((p) => inWay(p.x, p.y))) return direct;
    const round = route(true);
    return round.length && (round.length <= direct.length + 6 || between.some((p) => used(p.x, p.y))) ? round : direct;
  }

  /**
   * Returns true if (x, y) contains a solid or ground interactable object (Forge, Armory Bench/Props,
   * Stone Statue, Frozen Door, Chest, or living visible Enemy) that requires standing adjacent!
   */
  isInteractableTile(x: number, y: number): boolean {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return false;
    if (f.explored[y * f.width + x] !== 1) return false;
    const t = this.getTile(x, y);
    if (
      t === Tile.ForgeAnvil ||
      t === Tile.ArmorBench ||
      t === Tile.CoatBasin ||
      t === Tile.Barricade ||
      t === Tile.FlameGate ||
      t === Tile.IronGate ||
      t === Tile.EyeGate ||
      ((t === Tile.Chasm || t === Tile.DeepWater) && !this.isFloating()) ||
      t === Tile.TrialStone ||
      t === Tile.DoorLocked ||
      t === Tile.Rubble ||
      t === Tile.ArmorRack ||
      t === Tile.ArmoryCrate ||
      t === Tile.ArmoryShields ||
      t === Tile.StatueInert ||
      t === Tile.DoorFrozen
    ) {
      return true;
    }
    if (this.jammedDoor(x, y)?.tried) return true;
    if (this.floorRule() === 'dark' && f.torches.some((q) => q.out && q.x === x && q.y === y)) return true;
    const g = this.getItemAt(x, y);
    if (g && g.kind === 'chest') return true;
    const m = f.merchant;
    if (m && m.x === x && m.y === y) return true;
    if (this.isVisible(x, y) && this.getEnemyAt(x, y)) return true;
    return false;
  }

  /**
   * Computes the shortest walkable path to an adjacent tile (Chebyshev dist 1) of (gx, gy)
   * so clicking any distant interactable prop/chest/statue/anvil walks right up to it!
   */
  computePathToInteract(gx: number, gy: number): Point[] {
    const h = this.state.hero;
    const f = this.state.floor;
    // Kuyu taşına dokununca itilecek tarafa yürünür
    if (f.well && !f.well.done && f.well.path[f.well.at].x === gx && f.well.path[f.well.at].y === gy) {
      const s = pushSpot(f.well), p = this.computeHeroPath(s.x, s.y);
      if (p.length) return p;
    }
    let bestPath: Point[] = [];
    let bestScore = Infinity;

    const dirs: Array<[number, number, number]> = [
      [1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0],
      [1, 1, 0.15], [-1, 1, 0.15], [1, -1, 0.15], [-1, -1, 0.15],
    ];
    for (const [dx, dy, diagBias] of dirs) {
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 0 || ny < 0 || nx >= f.width || ny >= f.height) continue;
      if (f.explored[ny * f.width + nx] !== 1) continue;
      if (!isWalkableTile(this.getTile(nx, ny))) continue;
      if (this.isVisible(nx, ny) && this.getEnemyAt(nx, ny)) continue;
      const chestAtN = this.getItemAt(nx, ny);
      if (chestAtN && chestAtN.kind === 'chest') continue;

      if (nx === h.x && ny === h.y) return [];
      const p = findPath(f, h.x, h.y, nx, ny, (x, y) => {
        if (this.isVisible(x, y) && this.getEnemyAt(x, y)) return true;
        const it = this.getItemAt(x, y);
        return !!(it && it.kind === 'chest');
      });
      if (p.length > 0) {
        const score = p.length + diagBias;
        if (score < bestScore) {
          bestScore = score;
          bestPath = p;
        }
      }
    }
    return bestPath;
  }

  /**
   * Weapon Upgrade (+1/+1 Damage, max +2) via Floor Forge Anvil or portable Whetstone!
   */
  sharpenTarget(targetId: number, whetstoneId?: number, useFloorForge = false): boolean {
    if (!this.state.alive) return false;
    const item = this.getItemById(targetId);
    if (!item || !canSharpenWeapon(item)) return false;

    if (useFloorForge) {
      if (this.state.floor.forgeCharges <= 0) {
        this.addLog('Bu kattaki bileme örsünün enerjisi tükendi.', 'warn');
        return false;
      }
      this.state.floor.forgeCharges--;
    } else if (whetstoneId !== undefined) {
      const wIdx = this.state.hero.inventory.findIndex((i) => i.id === whetstoneId);
      if (wIdx === -1) return false;
      this.consumeStackable(wIdx);
    }

    if (item.minDmg !== undefined && item.maxDmg !== undefined) {
      item.minDmg += 1;
      item.maxDmg += 1;
      item.dmg = item.maxDmg;
    } else if (item.dmg !== undefined) {
      item.dmg += 1;
    }
    item.enchant = (item.enchant ?? 0) + 1;
    const eff = this.getEffectiveWeaponDamage(item);
    this.addLog(`${this.getItemDisplayName(item)} güçlendirildi → ${eff.min}–${eff.max} Hasar!`, 'memory');

    this.emit({
      type: 'sharpen', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y,
      itemVisual: item.visual, text: `+1/+1 HASAR!`,
    });
    saveGame(this.state);
    return true;
  }

  /**
   * Armor Upgrade (+1 Protection, max +2) via Floor Armory Bench or portable Armor Kit!
   */
  reinforceArmorTarget(targetId: number, armorKitId?: number, useFloorArmory = false): boolean {
    if (!this.state.alive) return false;
    const item = this.getItemById(targetId);
    if (!item || !canReinforceArmor(item) || item.prot === undefined) return false;

    if (useFloorArmory) {
      if ((this.state.floor.armoryCharges ?? 0) <= 0) {
        this.addLog('Bu kattaki sağlamlaştırma tezgâhının enerjisi tükendi.', 'warn');
        return false;
      }
      this.state.floor.armoryCharges--;
    } else if (armorKitId !== undefined) {
      const kIdx = this.state.hero.inventory.findIndex((i) => i.id === armorKitId);
      if (kIdx === -1) return false;
      this.consumeStackable(kIdx);
    }

    item.prot += 1;
    item.enchant = (item.enchant ?? 0) + 1;
    this.addLog(`${this.getItemDisplayName(item)} sağlamlaştırıldı → ${item.prot} Koruma!`, 'memory');

    this.emit({
      type: 'sharpen', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y,
      itemVisual: item.visual, text: `+1 KORUMA!`,
    });
    saveGame(this.state);
    return true;
  }

  private pickEquipSlot(item: Item, preferredSlot?: EquipSlotKey, fromBelt = false): EquipSlotKey | null {
    if (preferredSlot && canEquipInSlot(item, preferredSlot)) return preferredSlot;
    const eq = this.state.hero.equipment;
    const legal = ALL_EQUIP_SLOTS.filter((s) => canEquipInSlot(item, s));
    if (legal.length === 0) return null;
    const remembered = item.lastEquipSlot && legal.includes(item.lastEquipSlot) ? item.lastEquipSlot : null;
    // Kemerden: önceki yuvası, yoksa ilk uygun yuva. Çantadan: önce boş yuva.
    if (fromBelt) return remembered ?? legal[0];
    if (remembered && eq[remembered] === null) return remembered;
    return legal.find((s) => eq[s] === null) ?? remembered ?? legal[0];
  }

  /** Kuşanım değişirse yük ne olurdu; sınır aşılmıyorsa ya da zaten aşılmış yük artmıyorsa null. */
  private overloadAfter(change: (eq: Record<EquipSlotKey, number | null>) => void): { weight: number; max: number } | null {
    const h = this.state.hero;
    const before = this.getHeroStats().overweight;
    const saved = h.equipment;
    h.equipment = { ...saved };
    change(h.equipment);
    const st = this.getHeroStats();
    h.equipment = saved;
    return st.overweight > before ? { weight: st.weight, max: st.maxWeight } : null;
  }

  /** Eşya takılırsa yük sınırı aşılır mı; aşılırsa olacak yük. */
  getEquipOverload(itemId: number, preferredSlot?: EquipSlotKey): { weight: number; max: number } | null {
    const item = this.getItemById(itemId);
    const slot = item && this.pickEquipSlot(item, preferredSlot);
    if (!slot) return null;
    const cur = this.getEquippedSlotOf(itemId);
    return this.overloadAfter((eq) => { if (cur) eq[cur] = null; eq[slot] = itemId; });
  }

  equipItem(itemId: number, preferredSlot?: EquipSlotKey, fromBelt = false): boolean {
    if (this.state.hero.weaponChannel) {
      this.addLog('Kasırga Dönüşü sırasında sadece hareket edebilirsin!', 'warn');
      return false;
    }
    if (!this.state.alive) return false;
    const item = this.getItemById(itemId);
    if (!item) return false;

    const eq = this.state.hero.equipment;
    const currentSlot = this.getEquippedSlotOf(itemId);
    if (currentSlot && (!preferredSlot || preferredSlot === currentSlot)) return false;

    const targetSlot = this.pickEquipSlot(item, preferredSlot, fromBelt);
    if (!targetSlot) return false;

    if (currentSlot) {
      const curItem = this.getItemById(eq[currentSlot]);
      if (curItem?.cursed) {
        curItem.cursedKnown = true;
        this.emit({ type: 'curse_bind', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, text: 'LANETLİ!' });
        this.addLog(`${this.getItemDisplayName(curItem)} lanetli — Lanet Kaldırma Parşömeni olmadan çıkarılamaz!`, 'danger');
        saveGame(this.state);
        return false;
      }
    }
    const displaced = this.getItemById(eq[targetSlot]);
    if (displaced?.cursed) {
      displaced.cursedKnown = true;
      this.emit({ type: 'curse_bind', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, text: 'LANETLİ!' });
      this.addLog(`${this.getItemDisplayName(displaced)} lanetli — çıkarılamadığı için yerine başka eşya takılamaz!`, 'danger');
      saveGame(this.state);
      return false;
    }
    const over = this.getEquipOverload(itemId, targetSlot);
    if (over) {
      this.addLog(`${this.getItemDisplayName(item)} çok ağır: yükün ${over.weight}/${over.max} olurdu. Güç artır ya da ağır bir parçayı çıkar.`, 'warn');
      return false;
    }

    if (currentSlot) eq[currentSlot] = null;
    eq[targetSlot] = itemId;
    item.lastEquipSlot = targetSlot;
    this.recalcDerivedVitals(false);
    this.announceMilestones();
    this.refreshVisionAndEchoes();
    if (item.cursed) {
      item.cursedKnown = true;
      this.emit({ type: 'curse_bind', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, itemVisual: item.visual, text: 'LANETLENDİN!' });
      const cName = item.curseId ? CURSE_INFO[item.curseId].name : 'Lanet';
      this.addLog(`LANET! ${this.getItemDisplayName(item)} üzerine kilitlendi (${cName}) — Lanet Kaldırma olmadan çıkarılamaz!`, 'danger');
    } else {
      this.emit({ type: 'equip', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, itemVisual: item.visual });
      this.addLog(`${this.getItemDisplayName(item)} kuşandın.`, 'good');
    }
    if (item.kind === 'weapon' && this.hasTrait('quickhands')) {
      this.fireTrait('quickhands');
      saveGame(this.state);
    } else this.endHeroTurn();
    return true;
  }

  unequipSlot(slot: EquipSlotKey): boolean {
    if (this.state.hero.weaponChannel) {
      this.addLog('Kasırga Dönüşü sırasında sadece hareket edebilirsin!', 'warn');
      return false;
    }
    if (!this.state.alive) return false;
    const eq = this.state.hero.equipment;
    const id = eq[slot];
    if (id === null) return false;
    const item = this.getItemById(id);
    if (item?.cursed) {
      item.cursedKnown = true;
      this.emit({ type: 'curse_bind', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, text: 'LANETLİ!' });
      this.addLog(`${this.getItemDisplayName(item)} lanetli! Lanet Kaldırma Parşömeni olmadan çıkarılamaz!`, 'danger');
      saveGame(this.state);
      return false;
    }
    const over = this.overloadAfter((q) => { q[slot] = null; });
    if (over) {
      this.addLog(`${item ? this.getItemDisplayName(item) : 'Eşya'} çıkarsa üstündekileri taşıyamazsın (${over.weight}/${over.max}). Önce ağır bir parçayı çıkar.`, 'warn');
      return false;
    }
    eq[slot] = null;
    this.recalcDerivedVitals(false);
    this.refreshVisionAndEchoes();
    if (item) this.addLog(`${this.getItemDisplayName(item)} çıkarıldı (1 tur).`, 'info');
    this.endHeroTurn();
    return true;
  }

  cycleQuickPage(): QuickBeltPageIndex {
    const next = ((this.state.hero.activeQuickPage + 1) % 3) as QuickBeltPageIndex;
    this.state.hero.activeQuickPage = next;
    saveGame(this.state);
    return next;
  }

  setQuickPage(page: QuickBeltPageIndex): void {
    this.state.hero.activeQuickPage = page;
    saveGame(this.state);
  }

  getActiveQuickSlots(): QuickBeltPage {
    return this.state.hero.quickPages[this.state.hero.activeQuickPage];
  }

  assignQuickSlot(pageIdx: QuickBeltPageIndex, slotIdx: 0 | 1 | 2 | 3, itemId: number | null): void {
    const page = this.state.hero.quickPages[pageIdx];
    if (itemId !== null) {
      for (let i = 0; i < 4; i++) {
        if (page[i] === itemId) page[i] = null;
      }
    }
    page[slotIdx] = itemId;
    saveGame(this.state);
  }

  isAdjacentToActiveForge(): boolean {
    if (!this.state.alive || this.state.floor.forgeCharges <= 0) return false;
    const h = this.state.hero;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (this.getTile(h.x + dx, h.y + dy) === Tile.ForgeAnvil) return true;
      }
    }
    return false;
  }

  isAdjacentToActiveArmory(): boolean {
    if (!this.state.alive || (this.state.floor.armoryCharges ?? 0) <= 0) return false;
    const h = this.state.hero;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (this.getTile(h.x + dx, h.y + dy) === Tile.ArmorBench) return true;
      }
    }
    return false;
  }

  /** Yanında durulan, henüz kullanılmamış kaplama nesnesi */
  getAdjacentBasin(): FloorRoomProp | undefined {
    if (!this.state.alive) return undefined;
    const h = this.state.hero;
    return (this.state.floor.roomProps ?? []).find(
      (p) => p.kind === 'coat_basin' && !p.used && !!p.oil && Math.max(Math.abs(p.x - h.x), Math.abs(p.y - h.y)) <= 1
    );
  }

  /** Silahı kaplama nesnesine batırır. Kaplama tek silahta durur; yenisi eskisini siler. */
  dipWeapon(weaponId: number): boolean {
    const basin = this.getAdjacentBasin();
    const h = this.state.hero;
    const w = h.inventory.find((i) => i.id === weaponId);
    if (!basin?.oil || !w || w.kind !== 'weapon') return false;
    const def = WEAPON_OILS[basin.oil];
    const prevOil = w.coatOil;
    const prevElement = w.coatElement;
    for (const it of h.inventory) delete it.coatOil;
    delete w.coatElement;
    delete w.coatTier;
    w.coatOil = basin.oil;
    basin.used = true;
    if (basin.x !== h.x) h.facing = basin.x > h.x ? 1 : -1;
    this.emit({
      type: 'weapon_dip', phase: 'hero', x: basin.x, y: basin.y, fromX: h.x, fromY: h.y,
      oil: basin.oil, prevOil, element: prevElement, propId: basin.id,
      weaponVisual: h.equipment.weapon === w.id && !w.ranged ? w.visual : undefined, itemVisual: w.visual, itemQuality: w.quality,
    });
    this.addLog(`${this.getItemDisplayName(w)} kaplandı: ${def.label}. ${def.rule}`, 'memory');
    this.recalcDerivedVitals();
    this.endHeroTurn();
    saveGame(this.state);
    return true;
  }

  dropItem(itemId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const orig = h.inventory[idx];
    if (this.getEquippedSlotOf(itemId) && orig.cursed) {
      orig.cursedKnown = true;
      this.emit({ type: 'curse_bind', phase: 'hero', x: h.x, y: h.y, text: 'LANETLİ!' });
      this.addLog(`${this.getItemDisplayName(orig)} lanetli — yere bırakılamaz!`, 'danger');
      saveGame(this.state);
      return false;
    }

    let dropped: Item;
    if (orig.kind === 'key' && orig.qty && orig.qty > 1) {
      orig.qty--;
      dropped = { ...orig, id: this.state.nextEntityId++, qty: 1 };
    } else {
      const eqSlot = this.getEquippedSlotOf(itemId);
      if (eqSlot) h.equipment[eqSlot] = null;
      for (const page of h.quickPages) {
        for (let q = 0; q < 4; q++) if (page[q] === itemId) page[q] = null;
      }
      const [removed] = h.inventory.splice(idx, 1);
      dropped = removed;
    }

    dropped.x = h.x;
    dropped.y = h.y;
    if (isMeat(dropped)) dropped.bait = true;
    dropped.droppedByHero = true; // Dropped items stay on ground and show in the pickup square above Bag!
    this.state.groundItems.push(dropped);
    if (this.dropOverPit(dropped, h.x, h.y)) this.addLog(`${dropped.name} karanlığa düştü. Alt katta bulursun.`, 'warn');
    this.recalcDerivedVitals(false);
    this.addLog(`${dropped.name} yere bırakıldı.`, 'info');
    this.updateTrials();
    this.checkDuelistKeyReturned(dropped);
    saveGame(this.state);
    return true;
  }

  private isTileInDuelistHall(x: number, y: number): boolean {
    return (this.state.floor.rooms ?? []).some(
      (rm) => rm.roomType === 'duelist_hall' && x >= rm.x && x < rm.x + rm.w && y >= rm.y && y < rm.y + rm.h
    );
  }

  private angerDuelistOverStolenKey(keyItem: Item): void {
    const h = this.state.hero;
    const duelist = this.state.enemies.find((e) => e.hp > 0 && e.kind === 'duelist' && e.passiveUntilHit);
    if (!duelist) return;
    const fullTurns = 5 + Math.floor(Math.random() * 2); // 5-6 full turns after pickup!
    // +1 compensates for endHeroTurn() ticking processEnemies() at the end of the pickup turn itself!
    duelist.angryTurns = fullTurns + 1;
    duelist.stolenKeyTier = keyItem.chestTier === 'diamond' ? 'diamond' : 'gold';
    if (h.x !== duelist.x) duelist.facing = h.x > duelist.x ? 1 : -1;
    this.addLog(
      `Kızıl Düellocu öfkelendi: "#@!&% O anahtarı hemen yere bırak!" (${fullTurns} tur içinde bırakmazsan saldıracak!)`,
      'danger'
    );
  }

  private checkDuelistKeyReturned(item: Item): void {
    if (item.kind !== 'key') return;
    for (const e of this.state.enemies) {
      if (e.hp > 0 && e.kind === 'duelist' && e.passiveUntilHit && (e.angryTurns ?? 0) > 0) {
        if (!e.stolenKeyTier || item.chestTier === e.stolenKeyTier) {
          e.angryTurns = 0;
          e.stolenKeyTier = undefined;
          item.belongsToDuelist = true; // Re-picking it up will anger him again!
          this.addLog('Kızıl Düellocu sakinleşti: "Aferin, akıllıca bir karar."', 'good');
        }
      }
    }
  }

  useItem(itemId: number): boolean {
    if (!this.state.alive) return false;
    if (this.state.hero.weaponChannel) {
      this.addLog('Kasırga Dönüşü sırasında sadece hareket edebilirsin!', 'warn');
      return false;
    }
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const item = h.inventory[idx];

    if (item.kind === 'weapon' || item.kind === 'head' || item.kind === 'body' || item.kind === 'boots' || item.kind === 'trinket') {
      return this.equipItem(item.id, undefined, true);
    }

    if (item.kind === 'artifact') {
      const slot = this.getEquippedSlotOf(item.id);
      if (!slot) return this.equipItem(item.id, undefined, true);
      return this.activateArtifact(item);
    }

    if (item.kind === 'potion' && item.potionColor) {
      const color = item.potionColor;
      const eff = this.state.potionTable[color] ?? 'heal';
      const info = POTION_EFFECT_INFO[eff];
      const wasKnown = this.isPotionIdentified(color);
      if (!wasKnown) this.state.identifiedPotions.push(color);
      this.consumeStackable(idx);

      const prefix = wasKnown ? `${info.name} içildi` : `${POTION_COLOR_LABELS[color]} = ${info.name}!`;

      if (eff === 'heal') {
        const before = h.hp;
        h.hp = Math.min(h.maxHp, h.hp + potionHeal(h.maxHp));
        const gained = h.hp - before;
        h.bleedTurns = 0;
        this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: gained > 0 ? `+${gained} Can` : 'Tam Can!' });
        this.addLog(gained > 0 ? `${prefix} (+${gained} Can)` : `${prefix} (Canın zaten tamdı!)`, 'good');
      } else if (eff === 'mana') {
        const before = h.mp;
        const cap = this.getEffectiveMaxMp();
        h.mp = Math.min(cap, h.mp + 10);
        const gained = h.mp - before;
        this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: gained > 0 ? `+${gained} Mana` : 'Tam Mana!' });
        this.addLog(gained > 0 ? `${prefix} (+${gained} Mana)` : `${prefix} (Kullanılabilir Manan zaten tam!)`, 'memory');
      } else if (eff === 'levitate') {
        this.addLog(`${prefix}.`, 'memory');
        this.floatHero(item.visual);
      } else {
        // Drinking a hazard potion acts just like shattering it right on yourself!
        const calm = eff === 'smoke' || eff === 'rain';
        this.addLog(calm ? `${prefix}. Şişeyi ayaklarının dibinde kırdın.` : `${prefix} Yanlışlıkla kendi üzerine patlattın!`, calm ? 'memory' : 'danger');
        this.triggerPotionEffectAt(eff, h.x, h.y, color, true);
      }
      this.endHeroTurn();
      return true;
    }

    if (item.kind === 'food') {
      const before = h.hunger;
      h.hunger = Math.min(h.maxHunger, Math.round((h.hunger + item.power) * 10) / 10);
      if (h.hunger > 0) {
        h.starveTick = 0;
        h.starveHits = 0;
      }
      const gained = Math.round(h.hunger - before);
      let healGain = 0;
      const meal = mealOf(item);
      const heal = meal ? meal.heal : item.visual === 'food_apple' ? 2 : item.visual === 'food_herb' ? 3 : 0;
      if (heal && h.hp < h.maxHp) {
        const prev = h.hp;
        h.hp = Math.min(h.maxHp, h.hp + heal);
        healGain = h.hp - prev;
      }
      const mpBefore = h.mp;
      if (meal?.mana) h.mp = Math.max(h.mp, Math.min(this.getEffectiveMaxMp(), h.mp + meal.mana));
      if (meal?.cure) { h.bleedTurns = 0; h.acidTurns = 0; }
      if (meal?.buff) h.meal = { id: meal.id, turns: MEAL_LAST };
      this.consumeStackable(idx);
      const popLbl = [`+${gained} Tokluk`, healGain > 0 ? `+${healGain} Can` : '', h.mp > mpBefore ? `+${h.mp - mpBefore} Mana` : ''].filter(Boolean).join(' · ');
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: popLbl });
      this.addLog(`${item.name} ${item.visual === 'food_brew' || item.visual === 'food_soup' ? 'içtin' : 'yedin'} (${popLbl}).${meal?.buff ? ` ${mealLines(meal).pop()}.` : ''}`, 'good');
      this.endHeroTurn();
      return true;
    }

    return false;
  }

  /** Atış menzili: Güç + 3 yüke kadar 7 kare, üstündeki her yük 2 kare kısaltır. 0: kaldıramaz. */
  getThrowRange(item: Item): number {
    return Math.max(0, 7 - 2 * Math.max(0, (item.weight ?? 0) - this.getHeroStats().str - 3));
  }

  /** Eşyayı bir kare olsun fırlatmak için gereken Güç */
  getThrowStrNeed(item: Item): number {
    return (item.weight ?? 0) - 6;
  }

  /**
   * Throws ANY inventory item toward (gx, gy).
   *  - Potions shatter on impact (shatter SFX + delayed effect SFX) and trigger their tile/area effect!
   *  - Weapons hitting a monster deal HALF their damage range and drop at impact tile!
   *  - Any item landing on a trap triggers it safely!
   */
  throwItem(itemId: number, gx: number, gy: number): boolean {
    if (this.folkCalm) return this.withFolk(() => this.throwItem(itemId, gx, gy));
    if (!this.state.alive) return false;
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return true;
    }

    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const orig = h.inventory[idx];
    if (this.getEquippedSlotOf(itemId) && orig.cursed) {
      orig.cursedKnown = true;
      this.emit({ type: 'curse_bind', phase: 'hero', x: h.x, y: h.y, text: 'LANETLİ!' });
      this.addLog(`${this.getItemDisplayName(orig)} lanetli — fırlatılamaz!`, 'danger');
      saveGame(this.state);
      return false;
    }

    const reach = this.getThrowRange(orig);
    if (reach < 1) {
      this.addLog(`${this.getItemDisplayName(orig)} fırlatmak için çok ağır. ${this.getThrowStrNeed(orig)} Güç ister.`, 'warn');
      return false;
    }
    if (Math.hypot(gx - h.x, gy - h.y) > reach + 0.5) {
      this.addLog(`O kadar uzağa fırlatamazsın (en fazla ${reach} kare).`, 'warn');
      return false;
    }

    let impactX = h.x;
    let impactY = h.y;
    let hitEnemy: Enemy | undefined;

    if (gx !== h.x || gy !== h.y) {
      const line = this.traceLineTiles(h.x, h.y, gx, gy);
      // Boşluğa bırakılmaz: son sağlam kareye düşer
      while (line.length && (this.getTile(line[line.length - 1].x, line[line.length - 1].y) === Tile.Chasm
        || (orig.kind !== 'potion' && this.getTile(line[line.length - 1].x, line[line.length - 1].y) === Tile.DeepWater))) line.pop();
      let prevX = h.x;
      let prevY = h.y;
      for (const pt of line) {
        const t = this.getTile(pt.x, pt.y);
        if (!isAiry(t) || t === Tile.DoorClosed) {
          // Thrown potions shatter directly ON closed/frozen doors so Fire burns doors & Frost freezes doors!
          if (orig.kind === 'potion' && (t === Tile.DoorClosed || t === Tile.DoorFrozen || t === Tile.DoorLocked || t === Tile.Barricade || t === Tile.FlameGate || t === Tile.IronGate || t === Tile.EyeGate)) {
            impactX = pt.x;
            impactY = pt.y;
          } else {
            impactX = prevX;
            impactY = prevY;
          }
          break;
        }
        impactX = pt.x;
        impactY = pt.y;
        const en = this.getEnemyAt(pt.x, pt.y);
        if (en) {
          hitEnemy = en;
          break;
        }
        prevX = pt.x;
        prevY = pt.y;
      }
      if (impactX === h.x && impactY === h.y && !hitEnemy && orig.kind !== 'potion') {
        this.addLog('Önünde duvar var, oraya fırlatamazsın!', 'warn');
        return false;
      }
    }

    const lode = metalWeight(orig) > 0 ? this.lodeFor(impactX, impactY, hitEnemy) : undefined;
    if (lode) { hitEnemy = lode; impactX = lode.x; impactY = lode.y; }
    if (impactX !== h.x) h.facing = impactX > h.x ? 1 : -1;

    // Extract 1 thrown unit from inventory (unequip if worn!)
    let thrown: Item;
    if (orig.qty && orig.qty > 1) {
      orig.qty--;
      thrown = { ...orig, id: this.state.nextEntityId++, qty: 1 };
    } else {
      const eqSlot = this.getEquippedSlotOf(orig.id);
      if (eqSlot) {
        h.equipment[eqSlot] = null;
        this.recalcDerivedVitals(false);
      }
      for (const page of h.quickPages) {
        for (let q = 0; q < 4; q++) if (page[q] === orig.id) page[q] = null;
      }
      h.inventory.splice(idx, 1);
      thrown = orig;
    }

    this.emit({
      type: 'throw', phase: 'hero',
      fromX: h.x, fromY: h.y, x: impactX, y: impactY,
      itemVisual: thrown.visual,
      itemQuality: thrown.quality,
      weight: thrown.weight,
      potionEffect: thrown.kind === 'potion' ? (this.getIdentifiedPotionEffect(thrown) ?? undefined) : undefined,
    });

    // 1. Thrown POTION shatters on impact and triggers its effect!
    if (thrown.kind === 'potion' && thrown.potionColor) {
      const eff = this.state.potionTable[thrown.potionColor] ?? 'heal';
      this.triggerPotionEffectAt(eff, impactX, impactY, thrown.potionColor, false);
      this.endHeroTurn(!!hitEnemy);
      return true;
    }

    // 2. Thrown WEAPON or OTHER ITEM hitting an enemy!
    if (hitEnemy) {
      const isSurprise = this.isSurpriseAttack(hitEnemy); // uyandırmadan önce bakılır
      this.provokeEnemy(hitEnemy);
      hitEnemy.state = 'hunting';
      hitEnemy.lastSeenX = h.x;
      hitEnemy.lastSeenY = h.y;
      hitEnemy.hitFlash = 1;

      if (this.isPhased(hitEnemy) && !isSurprise) {
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: hitEnemy.id, enemyKind: hitEnemy.kind, x: hitEnemy.x, y: hitEnemy.y, value: 0, zeroReason: 'stopped', text: 'DURDURULDU!' });
        this.addLog(`Fırlattığın ${thrown.name} ${hitEnemy.name} içinden geçti!`, 'warn');
      } else {
        // Darbenin yarısı silahın keskinliğinden, yarısı ağırlıktan gelir.
        const baseRaw = Math.max(1, Math.round((thrown.kind === 'weapon' ? (thrown.dmg ?? 0) * 0.45 : 0) + (thrown.weight ?? 0) * 0.6));
        // Silah kendi hasar türüyle çarpar; silah olmayan eşya ezer.
        const throwType = (thrown.kind === 'weapon' ? thrown.dmgType : undefined) ?? 'crush';
        if (throwType === 'crush' && thrown.kind === 'weapon') this.crackShell(hitEnemy);
        const tAff = getAffinity(hitEnemy, throwType);
        this.recordDiscoveredAffinity(hitEnemy.kind, throwType, tAff);
        let dmg = Math.max(0, Math.round(baseRaw * tAff) - hitEnemy.prot);
        let shattered = 0;
        if ((hitEnemy.frozenTurns ?? 0) > 0) {
          hitEnemy.frozenTurns = 0;
          shattered = randInt(2, 4);
          dmg += shattered;
          this.emit({ type: 'ice_shatter', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, value: shattered, text: `BUZ KIRILDI +${shattered}!` });
        }
        if (dmg <= 0) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: hitEnemy.id, enemyKind: hitEnemy.kind, x: hitEnemy.x, y: hitEnemy.y, value: 0, zeroReason: 'blocked', text: 'ENGELLENDİ!' });
          this.addLog(`${hitEnemy.name} korumasıyla fırlattığın ${thrown.name} eşyasını engelledi!`, 'warn');
        } else {
          hitEnemy.hp -= dmg;
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: hitEnemy.id, enemyKind: hitEnemy.kind, x: hitEnemy.x, y: hitEnemy.y, value: dmg, affinity: tAff, text: affinityText(tAff, dmg) ?? `-${dmg}` });
          this.onEnemyWounded(hitEnemy, throwType);
          if (hitEnemy.hp <= 0) {
            this.addLog(`Fırlattığın ${thrown.name} ${hitEnemy.name} düşmanını indirdi (-${dmg})!`, 'good');
            this.onEnemyKilled(hitEnemy, 'physical');
          } else {
            this.addLog(
              shattered > 0
                ? `Fırlattığın ${thrown.name} buzu kırdı ve ${hitEnemy.name} -${dmg} hasar aldı!`
                : `Fırlattığın ${thrown.name} ${hitEnemy.name} hedefine çarptı (-${dmg} hasar).`,
              'info'
            );
          }
        }
      }
    } else {
      this.addLog(`${thrown.name} fırlatıldı.`, 'info');
    }

    // Trigger hidden/revealed traps if an item lands on them!
    const landTile = this.getTile(impactX, impactY);
    if (landTile === Tile.TrapHidden || landTile === Tile.TrapRevealed) {
      this.setTile(impactX, impactY, Tile.TrapTriggered);
      this.emit({ type: 'trap', phase: 'hero', x: impactX, y: impactY, text: 'TUZAK!' });
      this.addLog('Fırlattığın eşya gizli tuzağı tetikledi!', 'memory');
    }

    // Drop the thrown item on the landing tile so it can be recovered!
    thrown.x = impactX;
    thrown.y = impactY;
    delete thrown.droppedByHero;
    if (isMeat(thrown)) thrown.bait = true;
    this.state.groundItems.push(thrown);
    if (this.dropOverPit(thrown, impactX, impactY)) this.addLog(`${thrown.name} karanlığa düştü. Alt katta bulursun.`, 'warn');
    else if ((thrown.weight ?? 0) >= 8 && (this.state.floor.roomProps ?? []).some((p) => p.kind === 'crumble' && p.x === impactX && p.y === impactY)) {
      this.addLog('Ağırlık çatlak zemini çökertti!', 'memory');
      this.collapseTile(impactX, impactY);
    }
    this.checkDuelistKeyReturned(thrown);

    // Thrown item landing makes a distraction sound at impact tile!
    this.emitNoise(impactX, impactY, 5);

    this.endHeroTurn(!!hitEnemy);
    return true;
  }

  private setDecal(x: number, y: number, decal: TileDecal): void {
    const f = this.state.floor;
    if (!f.decals) f.decals = {};
    f.decals[`${x},${y}`] = decal;
  }

  private cleanAshWithWater(x: number, y: number): void {
    const f = this.state.floor;
    if (f.decals && f.decals[`${x},${y}`] === 'ash') {
      delete f.decals[`${x},${y}`];
    }
  }

  private pourWaterAt(x: number, y: number, waterTile: Tile = Tile.Water): void {
    this.reactGate(x, y, 'water');
    const t = this.getTile(x, y);
    if (t === Tile.Lava) {
      // 1st water hit on Lava: water turns into steam! Lava stays hot & steaming!
      this.setTile(x, y, Tile.LavaSteamed);
      this.steamAt(x, y, true);
      if (this.isVisible(x, y)) {
        this.addLog('Lav suya temas etti ve buhara dönüştü! (Tekrar su değerse soğuyacak)', 'memory');
      }
      return;
    }
    if (t === Tile.LavaSteamed) {
      // 2nd water hit on Lava: cools permanently into dark basalt floor (no longer burns)!
      this.setTile(x, y, Tile.CooledLava);
      this.steamAt(x, y, true);
      if (this.isVisible(x, y)) {
        this.addLog('Lav soğuyup kara taşa dönüştü — artık yakmıyor!', 'good');
      }
      return;
    }
    if (t === Tile.Floor || t === Tile.GrassTrampled || t === Tile.CooledLava) {
      this.setTile(x, y, waterTile);
    }
    // Pouring water onto any dirty/ash tile (floor OR ash floating on water!) cleans the ash cleanly!
    this.cleanAshWithWater(x, y);
  }

  private addOrRefreshHazard(
    x: number, y: number, kind: 'fire' | 'frost' | 'heal' | 'mana' | 'poison', turns: number,
    extra: Partial<Pick<TileHazard, 'spell' | 'fresh' | 'power' | 'litIds' | 'hero'>> = {}
  ): boolean {
    const f = this.state.floor;
    if (this.eventStage !== 'world') extra = { ...extra, hero: true };
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return false;
    if (kind === 'fire' || kind === 'frost') this.reactGate(x, y, kind);
    const t = this.getTile(x, y);
    if (!isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.DoorFrozen && !(t === Tile.DoorLocked && kind === 'fire')) return false;

    if (!f.hazards) f.hazards = [];
    if (!f.doorHp) f.doorHp = {};
    if (!f.decals) f.decals = {};
    const mat = getTileMaterial(t);

    if (kind === 'poison') {
      if (t === Tile.DoorClosed || t === Tile.DoorFrozen) return false;
      const existing = f.hazards.find((hz) => hz.x === x && hz.y === y && hz.kind === 'poison');
      if (existing) existing.turns = Math.max(existing.turns, turns);
      else f.hazards.push({ x, y, kind: 'poison', turns, ...extra });
      return true;
    }

    if (kind === 'heal' || kind === 'mana') {
      if (t === Tile.DoorClosed || t === Tile.DoorFrozen) return false;
      f.hazards = f.hazards.filter((hz) => !(hz.x === x && hz.y === y && (hz.kind === 'heal' || hz.kind === 'mana')));
      f.hazards.push({ x, y, kind, turns });
      return true;
    }

    if (kind === 'fire') {
      if (mat.isWater) return false;
      // Fire melts any frozen ice shards decal on this tile
      if (f.decals[`${x},${y}`] === 'ice_shards') delete f.decals[`${x},${y}`];
      // Material-driven melting (FrozenWater -> Water, DoorFrozen -> DoorClosed)!
      if (mat.meltsTo !== undefined) {
        // Batık Kapı'nın buzu erirse su yine derindir.
        const deep = (f.trials ?? []).some((q) => q.id === 'flood' && !q.open && this.isFloodTile(q, x, y)) && !this.getEnemyAt(x, y) && !this.getItemAt(x, y) && (this.state.hero.x !== x || this.state.hero.y !== y);
        const melted = deep ? Tile.DeepWater : mat.meltsTo;
        this.setTile(x, y, melted);
        delete f.doorHp[`${x},${y}`];
        this.steamAt(x, y);
        if (deep || isWaterMaterial(melted)) {
          this.cleanAshWithWater(x, y);
          return false;
        }
        f.hazards.push({ x, y, kind: 'fire', turns: 2 });
        return true;
      }
      // If thrown into a Frost Storm: extinguishes frost and fire only burns for 1 turn then snuffs out with steam hiss!
      const hadFrost = f.hazards.some((hz) => hz.x === x && hz.y === y && hz.kind === 'frost');
      if (hadFrost) {
        f.hazards = f.hazards.filter((hz) => !(hz.x === x && hz.y === y && hz.kind === 'frost'));
        this.steamAt(x, y);
        f.hazards.push({ x, y, kind: 'fire', turns: 2 });
        return true;
      }
      const dur = mat.flammable && mat.burnDuration ? mat.burnDuration : turns;
      const existing = f.hazards.find((hz) => hz.x === x && hz.y === y && hz.kind === 'fire');
      if (existing) {
        existing.turns = Math.max(existing.turns, dur);
        existing.spell = existing.spell && extra.spell;
        existing.hero ||= extra.hero;
        existing.power = Math.max(existing.power ?? 0, extra.power ?? 0) || undefined;
        if (extra.litIds) existing.litIds = [...(existing.litIds ?? []), ...extra.litIds];
      } else f.hazards.push({ x, y, kind: 'fire', turns: dur, ...extra });
      return true;
    }

    // kind === 'frost' — Material-driven freezing (Water -> FrozenWater, Doors -> DoorFrozen) + Lava cooling!
    if (t === Tile.Lava || t === Tile.LavaSteamed) {
      this.pourWaterAt(x, y, Tile.Water);
      return true;
    }
    if (mat.freezesTo !== undefined) {
      this.setTile(x, y, mat.freezesTo);
      if (mat.freezesTo === Tile.DoorFrozen) {
        f.doorHp[`${x},${y}`] = Math.max(12, 10 + f.depth * 2); // 2-3 hits to smash open!
      }
    }
    const hadFire = f.hazards.some((hz) => hz.x === x && hz.y === y && hz.kind === 'fire');
    if (hadFire) {
      f.hazards = f.hazards.filter((hz) => !(hz.x === x && hz.y === y && hz.kind === 'fire'));
      this.steamAt(x, y);
    }
    const existing = f.hazards.find((hz) => hz.x === x && hz.y === y && hz.kind === 'frost');
    if (existing) existing.turns = Math.max(existing.turns, turns);
    else f.hazards.push({ x, y, kind: 'frost', turns, ...extra });
    return true;
  }

  isFloating(): boolean {
    return (this.state.hero.floatTurns ?? 0) > 0;
  }

  filmAt(x: number, y: number, kind?: FilmKind): TileFilm | undefined {
    return (this.state.floor.films ?? []).find((z) => z.x === x && z.y === y && (!kind || z.kind === kind));
  }

  private inCloud(x: number, y: number): boolean {
    return !!this.filmAt(x, y, 'smoke') || !!this.filmAt(x, y, 'steam');
  }

  private addFilm(x: number, y: number, kind: FilmKind, turns: number): void {
    const t = this.getTile(x, y);
    if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen) return;
    if ((kind === 'oil' || kind === 'acid') && (isWaterMaterial(t) || t === Tile.Lava || t === Tile.LavaSteamed || t === Tile.StairsDown)) return;
    const old = this.filmAt(x, y, kind);
    if (old) old.turns = Math.max(old.turns, turns);
    else (this.state.floor.films ??= []).push({ x, y, kind, turns });
  }

  private dropFilms(x: number, y: number, kinds: FilmKind[]): boolean {
    const f = this.state.floor;
    const before = f.films?.length ?? 0;
    if (before) f.films = f.films!.filter((z) => z.x !== x || z.y !== y || !kinds.includes(z.kind));
    return (f.films?.length ?? 0) < before;
  }

  /** Merkezden açık yolla ulaşılan kareler */
  private areaAround(cx: number, cy: number, r: number): Point[] {
    const out: Point[] = [];
    const n = Math.ceil(r);
    for (let dy = -n; dy <= n; dy++) {
      for (let dx = -n; dx <= n; dx++) {
        const x = cx + dx, y = cy + dy;
        if (Math.hypot(dx, dy) > r + 0.25 || !isWalkableTile(this.getTile(x, y))) continue;
        if ((dx || dy) && !this.hasClearShotTilePath(cx, cy, x, y)) continue;
        out.push({ x, y });
      }
    }
    return out;
  }

  /** Sıcakla su buluştu: ince bir buhar görüşü keser. */
  private steamAt(x: number, y: number, wide = false): void {
    this.emit({ type: 'steam_hiss', phase: 'hero', x, y });
    for (const p of wide ? this.areaAround(x, y, 1) : [{ x, y }]) this.addFilm(p.x, p.y, 'steam', STEAM_LAST);
  }

  private soak(en: Enemy, turns = WET_LAST): void {
    if (en.magicImmune) return;
    if ((en.burnTurns ?? 0) > 0) {
      en.burnTurns = 0;
      if (this.isVisible(en.x, en.y)) this.emit({ type: 'fire_extinguish', phase: 'hero', x: en.x, y: en.y });
    }
    en.wetTurns = Math.max(en.wetTurns ?? 0, turns);
    if (KIND_SPECS[en.kind].family === 'ember' && !en.soaked) {
      en.soaked = true;
      if (en.kind === 'forge_master') en.prot = 1;
    }
  }

  private soakHero(turns = WET_LAST): void {
    const h = this.state.hero;
    if (h.burnTurns > 0) {
      h.burnTurns = 0;
      this.addLog('Su üzerindeki alevleri söndürdü!', 'good');
    }
    if ((h.wetTurns ?? 0) <= 0) this.emitTipOnce('wet');
    h.wetTurns = Math.max(h.wetTurns ?? 0, turns);
  }

  /** Islak olan önce kurur, sonra tutuşur. */
  private igniteHero(turns: number): void {
    const h = this.state.hero;
    if ((h.emberWalk ?? 0) > 0) return;
    h.chillTurns = 0;
    h.frozenTurns = 0;
    if ((h.wetTurns ?? 0) > 0) {
      h.wetTurns = 0;
      this.steamAt(h.x, h.y);
      this.addLog('Islak giysin alevi tutmadı, ama kurudun.', 'warn');
      return;
    }
    h.burnTurns = Math.max(h.burnTurns, turns);
  }

  private emberPower(): number {
    const m = this.getLearnedSpells().find((s) => s.spellId === 'ember_walk');
    return m ? this.getSpellScaledDmg(m) : 3;
  }

  private floatHero(visual?: Item['visual']): void {
    const h = this.state.hero;
    h.floatTurns = Math.max(h.floatTurns ?? 0, FLOAT_LAST);
    h.rootTurns = 0;
    this.emit({ type: 'levitate', phase: 'hero', target: 'hero', x: h.x, y: h.y, itemVisual: visual });
    this.addLog(`Ayakların yerden kesildi. ${FLOAT_LAST - 1} tur süzülürsün.`, 'memory');
    this.emitTipOnce('float');
  }

  private liftEnemy(en: Enemy): void {
    this.provokeEnemy(en);
    en.state = 'hunting';
    if (!this.applyControl(en, 'stun', 3)) return;
    en.floatTurns = en.stunTurns;
    this.emit({ type: 'levitate', phase: 'hero', target: 'enemy', actorId: en.id, enemyKind: en.kind, x: en.x, y: en.y });
    this.addLog(`${en.name} yerden kesildi, havada çırpınıyor!`, 'memory');
  }

  /** Asit zırhı bir kez yer; kabuğu da açar. */
  private corrode(en: Enemy): void {
    if (en.corroded) return;
    this.provokeEnemy(en);
    if (en.state === 'sleeping') en.state = 'hunting';
    this.crackShell(en);
    en.corroded = true;
    const ate = Math.min(ACID_BITE, en.prot);
    en.prot -= ate;
    this.emit({ type: 'corrode', phase: 'hero', target: 'enemy', actorId: en.id, enemyKind: en.kind, x: en.x, y: en.y, value: ate });
    if (this.isVisible(en.x, en.y)) this.addLog(ate > 0 ? `Asit ${en.name} zırhını eritti (-${ate} Koruma).` : `${en.name} zaten zırhsızdı.`, ate > 0 ? 'good' : 'info');
  }

  private corrodeHero(): void {
    const h = this.state.hero;
    if ((h.acidTurns ?? 0) <= 0) {
      this.emit({ type: 'corrode', phase: 'hero', target: 'hero', x: h.x, y: h.y });
      this.addLog(`Asit zırhını yiyor: ${ACID_HERO_TURNS} tur -${ACID_BITE} Koruma!`, 'danger');
    }
    h.acidTurns = ACID_HERO_TURNS;
  }

  /** Yağmurun bir turu: söndürür, soğutur, yıkar, ıslatır, çimeni canlandırır. */
  private rainFall(r: RainField): void {
    const f = this.state.floor;
    const h = this.state.hero;
    for (const p of this.areaAround(r.cx, r.cy, r.r)) {
      const lit = f.hazards.some((z) => z.x === p.x && z.y === p.y && z.kind === 'fire');
      if (f.hazards.some((z) => z.x === p.x && z.y === p.y && (z.kind === 'fire' || z.kind === 'poison'))) {
        f.hazards = f.hazards.filter((z) => z.x !== p.x || z.y !== p.y || (z.kind !== 'fire' && z.kind !== 'poison'));
      }
      if (lit) this.steamAt(p.x, p.y);
      this.dropFilms(p.x, p.y, ['oil', 'acid', 'smoke']);
      const t = this.getTile(p.x, p.y);
      if (t === Tile.Lava || t === Tile.LavaSteamed) this.pourWaterAt(p.x, p.y);
      else this.cleanAshWithWater(p.x, p.y);
      const en = this.getEnemyAt(p.x, p.y);
      const hero = h.x === p.x && h.y === p.y;
      if (en) this.soak(en);
      if (hero) this.soakHero();
      if (t === Tile.GrassTrampled && !en && !hero && !this.getItemAt(p.x, p.y) && Math.random() < 0.14) this.setTile(p.x, p.y, Tile.Grass);
    }
    for (const t of f.trials ?? []) {
      if (t.id === 'flame' && !t.open && Math.hypot(t.x - r.cx, t.y - r.cy) <= r.r + 0.5 && this.hasClearShotTilePath(r.cx, r.cy, t.x, t.y)) this.reactGate(t.x, t.y, 'water');
    }
  }

  /** Rüzgârın yolu: dumanı ve zehri dağıtır, alevi bir kare ileri iter, sudan geçerse suyu ileri serper. */
  private windSweep(path: Point[], dx: number, dy: number): void {
    const f = this.state.floor;
    const h = this.state.hero;
    if (!path.length || (!dx && !dy)) return;
    let cleared = false;
    for (const p of path) {
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (this.dropFilms(p.x + ox, p.y + oy, ['smoke', 'steam'])) cleared = true;
          const n = f.hazards?.length ?? 0;
          if (n) f.hazards = f.hazards.filter((z) => z.kind !== 'poison' || z.x !== p.x + ox || z.y !== p.y + oy);
          if ((f.hazards?.length ?? 0) < n) cleared = true;
        }
      }
    }
    const end = path[path.length - 1];
    if (cleared) this.emit({ type: 'wind_clear', phase: 'hero', fromX: path[0].x, fromY: path[0].y, x: end.x, y: end.y });
    const lit = path.filter((p) => (f.hazards ?? []).some((z) => z.x === p.x && z.y === p.y && z.kind === 'fire'));
    for (const p of lit) if (this.canPassStep(p.x, p.y, p.x + dx, p.y + dy)) this.addOrRefreshHazard(p.x + dx, p.y + dy, 'fire', 3);
    const src = path.filter((p) => isWaterMaterial(this.getTile(p.x, p.y))).pop();
    if (!src) return;
    const tiles: Point[] = [];
    for (let i = 0; i <= 3; i++) {
      const cx = src.x + dx * i, cy = src.y + dy * i;
      if (i && !this.canPassStep(cx - dx, cy - dy, cx, cy)) break;
      for (let s = -1; s <= 1; s++) {
        const x = cx - dy * s, y = cy + dx * s;
        if (!isWalkableTile(this.getTile(x, y)) || (s && !this.canPassStep(cx, cy, x, y))) continue;
        tiles.push({ x, y });
        for (const en of this.getEnemiesAt(x, y)) this.soak(en);
        if (h.x === x && h.y === y) this.soakHero();
      }
      if (i === 1) this.pourWaterAt(cx, cy);
    }
    this.emit({ type: 'water_spray', phase: 'hero', fromX: src.x, fromY: src.y, x: src.x + dx * 3, y: src.y + dy * 3, areaTiles: tiles });
  }

  /** Buz ışığı kırar: donmuş hedefe ya da buza düşen ışık ikinci bir düşmana sıçrar. */
  private bounceLight(x: number, y: number, first: Enemy | undefined, dmg: number, name: string): void {
    const icy = (first?.frozenTurns ?? 0) > 0 || this.getTile(x, y) === Tile.FrozenWater || this.getTile(x, y) === Tile.DoorFrozen
      || (this.state.floor.hazards ?? []).some((z) => z.x === x && z.y === y && z.kind === 'frost');
    if (!icy) return;
    const next = this.state.enemies
      .filter((en) => en.hp > 0 && en !== first && !en.passiveUntilHit && !this.isHeroAlly(en) && Math.hypot(en.x - x, en.y - y) <= 5.5 && hasLineOfSight(this.state.floor, x, y, en.x, en.y))
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!next) return;
    this.emit({ type: 'light_bounce', phase: 'hero', fromX: x, fromY: y, x: next.x, y: next.y, actorId: next.id });
    const res = this.applyElementalSpellDamage(next, Math.max(1, dmg * 0.6), 'light', name);
    if (res.landed) this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: next.x, y: next.y, actorId: next.id, enemyKind: next.kind, value: res.dmg, affinity: res.aff, text: `-${res.dmg}` });
    this.addLog(`Işık buzdan sekip ${next.name} hedefine vurdu!`, 'memory');
  }

  /** Karanlık çevredeki alevi boğar, yerinde duman kalır. */
  private quenchAround(x: number, y: number): void {
    const f = this.state.floor;
    for (const p of this.areaAround(x, y, 2)) {
      if (!(f.hazards ?? []).some((z) => z.x === p.x && z.y === p.y && z.kind === 'fire')) continue;
      f.hazards = f.hazards.filter((z) => z.x !== p.x || z.y !== p.y || z.kind !== 'fire');
      this.emit({ type: 'fire_extinguish', phase: 'hero', x: p.x, y: p.y });
      this.addFilm(p.x, p.y, 'smoke', 4);
    }
  }

  /** Alev değen yağ birikintisi üç kare üç kare tutuşur. */
  private igniteOil(): void {
    const f = this.state.floor;
    const oil = new Set((f.films ?? []).filter((z) => z.kind === 'oil').map((z) => `${z.x},${z.y}`));
    if (!oil.size) return;
    const near = (p: Point) => [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oy]) => ({ x: p.x + ox, y: p.y + oy }));
    const h = this.state.hero;
    let edge: Point[] = f.hazards.filter((z) => z.kind === 'fire').flatMap(near);
    if (h.burnTurns > 0 && !this.isFloating()) edge.push({ x: h.x, y: h.y });
    for (const en of this.state.enemies) if (en.hp > 0 && (en.burnTurns ?? 0) > 0) edge.push({ x: en.x, y: en.y });
    let first = true;
    for (let ring = 0; ring < 3 && edge.length; ring++) {
      const lit: Point[] = [];
      for (const p of edge) {
        if (!oil.delete(`${p.x},${p.y}`)) continue;
        this.dropFilms(p.x, p.y, ['oil']);
        this.addOrRefreshHazard(p.x, p.y, 'fire', 4);
        if (first) this.emit({ type: 'fire_burst', phase: 'hero', x: p.x, y: p.y });
        first = false;
        lit.push(p);
      }
      edge = lit.flatMap(near);
    }
    if (!first) this.addLog('Yağ alev aldı!', 'warn');
  }

  private tickFilms(): void {
    const f = this.state.floor;
    for (const r of f.rains ?? []) {
      r.turns--;
      if (r.turns > 0) this.rainFall(r);
    }
    f.rains = (f.rains ?? []).filter((r) => r.turns > 0);
    for (const z of f.films ?? []) z.turns--;
    f.films = (f.films ?? []).filter((z) => z.turns > 0);
  }

  /** Boşluğun üstünde süzülme bitti: alt kata düşersin. İnişi arayüz oynatır, sonra finishFall çağrılır. */
  private fallIfOverChasm(): boolean {
    const h = this.state.hero;
    if (this.isFloating()) return false;
    if (this.getTile(h.x, h.y) === Tile.DeepWater) {
      // Derin suya inen kıyıya vurur.
      const shore = this.firmSpot(h.x, h.y);
      this.emit({ type: 'washed_out', phase: 'hero', target: 'hero', fromX: h.x, fromY: h.y, x: shore.x, y: shore.y });
      h.x = shore.x;
      h.y = shore.y;
      this.applyRawHpLoss(randInt(2, 4), 'Derin Su', false);
      this.addLog('Derin suya düştün, yutkuna yutkuna kıyıya çıktın.', 'danger');
      this.refreshVisionAndEchoes();
      return false;
    }
    if (this.getTile(h.x, h.y) !== Tile.Chasm) return false;
    h.falling = true;
    this.emit({ type: 'chasm_fall', phase: 'hero', target: 'hero', x: h.x, y: h.y });
    this.addLog('Boşluğa düştün!', 'danger');
    saveGame(this.state);
    return true;
  }

  finishFall(): void {
    const h = this.state.hero;
    if (!h.falling) return;
    h.falling = undefined;
    this.goDown(false, { x: h.x, y: h.y });
    const wet = isWaterMaterial(this.getTile(h.x, h.y));
    const dmg = Math.ceil((randInt(5, 8) + Math.floor(this.state.floor.depth / 2)) * (wet ? 0.5 : 1));
    this.addLog(wet ? `Suya düştün, su darbeyi yumuşattı (-${dmg} Can).` : `Alt kata çakıldın (-${dmg} Can).`, 'danger');
    this.applyRawHpLoss(dmg, 'Düşüş', false);
    saveGame(this.state);
  }

  /** İtilen düşmanın tosladığı düşman da az hasar alır. Kahramanın dostu incinmez. */
  private bump(mover: Enemy, o: Enemy): void {
    if (this.isHeroAlly(o) || o.hp <= 0) return;
    const h = this.state.hero;
    this.crackShell(o);
    const aff = getAffinity(o, 'crush');
    this.recordDiscoveredAffinity(o.kind, 'crush', aff);
    this.provokeEnemy(o);
    o.state = 'hunting';
    o.lastSeenX = h.x;
    o.lastSeenY = h.y;
    const dmg = Math.max(1, Math.round(BUMP_DMG * aff));
    o.hp -= dmg;
    o.hitFlash = 1;
    this.emit({
      type: 'damage', phase: 'hero', target: 'enemy', fromX: mover.x, fromY: mover.y, x: o.x, y: o.y, actorId: o.id, enemyKind: o.kind,
      value: dmg, dmgType: 'crush', affinity: aff, bumpBy: mover.id, text: `-${dmg}`,
    });
    if (o.kind === 'dummy') { if (o.hp <= 100) o.hp = o.maxHp; }
    else if (o.hp <= 0) this.onEnemyKilled(o, 'wall');
  }

  /** Düz itiş: önü açıksa kayar, uçurumsa düşer, duvara ya da başka bir düşmana gelirse çarpar. */
  private shove(en: Enemy, dx: number, dy: number, steps: number): { hit?: 'wall' | 'enemy' | 'chasm'; into?: Enemy } {
    const h = this.state.hero;
    for (let i = 0; i < steps; i++) {
      const x = en.x + dx, y = en.y + dy;
      if (this.pushIntoChasm(en, x, y)) return { hit: 'chasm' };
      if (this.getTile(x, y) === Tile.Chasm && ((en.floatTurns ?? 0) > 0 || isFlying(en.kind)) && !this.getEnemyAt(x, y)) { en.x = x; en.y = y; continue; }
      const into = this.getEnemyAt(x, y);
      if (into) {
        this.bump(en, into);
        return { hit: 'enemy', into };
      }
      if (!this.canPassStep(en.x, en.y, x, y) || (x === h.x && y === h.y)) return { hit: 'wall' };
      en.x = x;
      en.y = y;
      en.charging = false;
      if (this.getTile(x, y) === Tile.Grass) this.setTile(x, y, Tile.GrassTrampled);
    }
    return {};
  }

  /**
   * İtilen düşman uçuruma mı gitti? Düşüş yakar; sağ kalan alt katta, düştüğü yerin altında bekler.
   * defer: öldüyse ölümünü çağıran işler.
   */
  private pushIntoChasm(en: Enemy, x: number, y: number, defer = false): boolean {
    if (this.getTile(x, y) !== Tile.Chasm || (en.floatTurns ?? 0) > 0 || isFlying(en.kind) || en.isBoss || en.kind === 'dummy') return false;
    // Anahtar ve görev eşyası aşağı kaçmaz: kenarda kalır
    if (en.guaranteedDrop && this.staysOnFloor(en.guaranteedDrop)) {
      const left = en.guaranteedDrop;
      this.state.groundItems.push(Object.assign(left, this.firmSpot(en.x, en.y)));
      en.guaranteedDrop = undefined;
      en.carriesKey = undefined;
      en.isMithrilCarrier = undefined;
      this.addLog(`${this.getItemDisplayName(left)} düşerken elinden kurtuldu, kenarda duruyor.`, 'memory');
    }
    const dmg = Math.max(2, Math.round((randInt(4, 7) + en.maxHp * FALL_HURT) * getAffinity(en, 'crush')));
    en.hp = Math.max(0, en.hp - dmg);
    const survived = en.hp > 0;
    this.emit({ type: 'chasm_fall', phase: 'hero', target: 'enemy', actorId: en.id, enemyKind: en.kind, facing: en.facing ?? 1, fromX: en.x, fromY: en.y, x, y, value: dmg, survived });
    this.addLog(survived ? `${en.name} boşluğa düştü (-${dmg}). Aşağıdan homurtusu geliyor.` : `${en.name} boşluğa düştü. Aşağıdan ses gelmedi.`, survived ? 'warn' : 'good');
    en.x = x;
    en.y = y;
    if (survived) {
      this.state.enemies = this.state.enemies.filter((o) => o.id !== en.id);
      this.belowBox().foes.push({ en, x, y, turn: this.state.turn });
    } else if (!defer) this.onEnemyKilled(en, 'trap');
    return true;
  }

  // ==================== BAĞLI KATLAR ====================
  /** Karanlık katta aydınlık kareler; her görüş yenilemesinde baştan kurulur */
  lit: Uint8Array | null = null;

  /** Süren kat kuralı; bozan nesne kullanıldıysa yok */
  floorRule(): FloorRule | undefined {
    const f = this.state.floor;
    return f.ruleDone ? undefined : f.rule;
  }

  private inDark(x: number, y: number): boolean {
    if (this.floorRule() !== 'dark') return false;
    this.lit ??= lightMap(this.state.floor, this.state.enemies);
    return !this.lit[y * this.state.floor.width + x];
  }

  /** Ateş değen meşale ve ocak yanar, su değen meşale söner. only: yalnız bu kare */
  private touchTorches(x: number, y: number, fire: boolean, only = false): boolean {
    const f = this.state.floor;
    if (f.ruleDone) return false;
    let hit = false;
    for (const t of f.torches) {
      if (!!t.out !== fire || (only ? t.x !== x || t.y !== y : Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) > 1)) continue;
      t.out = !fire;
      hit = true;
      this.emit({ type: fire ? 'torch_light' : 'torch_douse', phase: 'hero', x: t.x, y: t.y });
      this.addLog(fire ? 'Meşale tutuştu. Işıkta duranı herkes görür.' : 'Meşale cızırdayıp söndü.', fire ? 'good' : 'info');
    }
    const pit = fire && !only ? (f.roomProps ?? []).find((p) => p.kind === 'great_brazier' && !p.used && Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= 1) : undefined;
    if (pit) this.lightGreatBrazier(pit);
    else if (hit) this.refreshVisionAndEchoes();
    return hit || !!pit;
  }

  private lightGreatBrazier(prop: FloorRoomProp): boolean {
    const f = this.state.floor, h = this.state.hero;
    if (prop.used || f.ruleDone) return false;
    if (prop.x !== h.x) h.facing = prop.x > h.x ? 1 : -1;
    prop.used = true;
    const woken = f.torches.filter((t) => t.out).map((t) => ({ x: t.x, y: t.y }));
    for (const t of f.torches) t.out = false;
    // Işığın değdiği her yer haritaya işlenir
    lightMap(f, this.state.enemies).forEach((on, i) => { if (on && f.tiles[i] !== Tile.Void) f.explored[i] = 1; });
    f.ruleDone = true;
    this.lit = null;
    this.emit({ type: 'great_light', phase: 'hero', x: prop.x, y: prop.y, propId: prop.id, areaTiles: woken });
    this.addLog(RULE_INFO.dark.done, 'good');
    this.refreshVisionAndEchoes();
    return true;
  }

  private pullPlug(prop: FloorRoomProp): boolean {
    const f = this.state.floor, h = this.state.hero;
    if (prop.used || f.ruleDone) return false;
    if (prop.x !== h.x) h.facing = prop.x > h.x ? 1 : -1;
    prop.used = true;
    const dry: Point[] = [];
    // Taşkının suyu da eski birikintiler de aynı gidere akar; sınavın derin suyu kalır.
    const pools = (f.trials ?? []).filter((q) => q.id === 'flood' && !q.open);
    for (let i = 0; i < f.tiles.length; i++) {
      const x = i % f.width, y = Math.floor(i / f.width), t = f.tiles[i] as Tile;
      if ((t !== Tile.Water && t !== Tile.FrozenWater) || pools.some((q) => this.isFloodTile(q, x, y))) continue;
      this.setTile(x, y, Tile.Floor);
      dry.push({ x, y });
    }
    let left = 0;
    for (const i of f.sunk ?? []) {
      const x = i % f.width, y = Math.floor(i / f.width);
      if (this.getItemAt(x, y) || !isWalkableTile(this.getTile(x, y))) continue;
      this.state.groundItems.push({ id: this.state.nextEntityId++, kind: 'gold', visual: 'gold', name: 'Altın Kesesi', desc: 'Suyun altında kalmış.', x, y, power: randInt(10, 18) * f.depth });
      left++;
    }
    f.ruleDone = true;
    for (const en of this.state.enemies) if (en.submerged && !isWaterMaterial(this.getTile(en.x, en.y))) en.submerged = false;
    this.emit({ type: 'floor_drain', phase: 'hero', x: prop.x, y: prop.y, propId: prop.id, areaTiles: dry });
    this.addLog(RULE_INFO.flood.done + (left ? ' Dipte altın keseleri parlıyor.' : ''), 'good');
    this.refreshVisionAndEchoes();
    this.emitNoise(prop.x, prop.y, 9);
    return true;
  }

  /** Taş oluğu boyunca bir kare kayar, sen de peşinden. Önündeki canavarı da sürükler. */
  private pushWellStone(prop: FloorRoomProp): boolean {
    const f = this.state.floor, h = this.state.hero, w = f.well;
    if (!w || w.done) return false;
    const a = w.path[w.at], b = w.path[w.at + 1], dx = b.x - a.x, dy = b.y - a.y, s = pushSpot(w);
    if (a.x !== h.x) h.facing = a.x > h.x ? 1 : -1;
    if (h.x !== s.x || h.y !== s.y) {
      this.emit({ type: 'well_stuck', phase: 'hero', x: a.x, y: a.y, targetX: s.x, targetY: s.y });
      this.addLog('Taş yalnız oluğu boyunca kayar. İşaretli yerden it.', 'info');
      return false;
    }
    const foe = this.getEnemyAt(b.x, b.y);
    if (foe) {
      if (this.isHeroAlly(foe)) { this.addLog(`Taşın önünde ${foe.name} duruyor.`, 'info'); return false; }
      this.provokeEnemy(foe);
      this.shove(foe, dx, dy, 1);
    }
    const last = w.at + 2 >= w.path.length, tile = this.getTile(b.x, b.y);
    if (this.getEnemyAt(b.x, b.y) || (tile !== Tile.Chasm && (!isWalkableTile(tile) || tile === Tile.DoorClosed))) {
      this.emit({ type: 'well_stuck', phase: 'hero', x: a.x, y: a.y });
      this.addLog('Taşın önü kapalı.', 'warn');
      return !!foe;
    }
    if (this.webAt(b.x, b.y)) this.dropWeb(b.x, b.y);
    for (const it of this.looseItemsAt(b.x, b.y)) this.flingItem(it, a.x, a.y, 'air');
    this.setTile(a.x, a.y, Tile.Floor);
    const fromX = h.x, fromY = h.y;
    h.x = a.x;
    h.y = a.y;
    w.at++;
    const drop = last || tile === Tile.Chasm;
    this.emit({ type: drop ? 'well_drop' : 'well_push', phase: 'hero', x: b.x, y: b.y, fromX: a.x, fromY: a.y, targetX: fromX, targetY: fromY, propId: prop.id });
    if (drop) {
      w.done = true;
      f.roomProps = (f.roomProps ?? []).filter((p) => p !== prop);
      for (const p of f.roomProps) if (p.kind === 'well') p.used = true;
      this.addLog('Taş kuyuya yuvarlandı. Aşağıda ağır bir şey yerine oturdu.', 'memory');
      this.emitNoise(b.x, b.y, 6);
    } else {
      prop.x = b.x;
      prop.y = b.y;
      this.setTile(b.x, b.y, Tile.TrialStone);
      this.emitNoise(b.x, b.y, 4);
    }
    this.refreshVisionAndEchoes();
    return true;
  }

  /** Üst kattan düşen taş levhasına oturmuş, kapısını açmış olarak bulunur. */
  private landWellStone(): void {
    const f = this.state.floor, i = (f.trials ?? []).findIndex((t) => t.id === 'well'), t = f.trials?.[i];
    const plate = t && (f.roomProps ?? []).find((p) => p.kind === 'trial_plate' && p.trial === i);
    if (!t || !plate) {
      // Kapıya yer çıkmadı: taş boşa gitmesin, düştüğü yerde altın dolu bir kovuk açar.
      const at = this.landSpot(f.stairsX, f.stairsY, f.width, f.height);
      this.state.groundItems.push({ id: this.state.nextEntityId++, kind: 'gold', visual: 'gold', name: 'Altın Kesesi', desc: 'Düşen taşın kırdığı zeminden çıktı.', x: at.x, y: at.y, power: randInt(24, 40) * f.depth });
      (f.holes ??= []).push({ x: at.x, y: at.y });
      return;
    }
    this.setTile(plate.x, plate.y, Tile.TrialStone);
    f.roomProps!.push({ id: this.state.nextEntityId++, kind: 'well_stone', x: plate.x, y: plate.y, roomId: plate.roomId, used: true, under: Tile.Floor });
    (f.holes ??= []).push({ x: plate.x, y: plate.y });
    t.open = true;
    t.seen = true;
    this.setTile(t.x, t.y, Tile.Floor);
    this.emit({ type: 'well_land', phase: 'hero', x: plate.x, y: plate.y, targetX: t.x, targetY: t.y });
    this.addLog('Düşürdüğün taş bir levhaya oturmuş. Bu katta bir kapı açık bekliyor.', 'good');
  }

  /** Alt kata gidenlerin kutusu; kat değişince içindekiler yerini alır */
  private belowBox(): NonNullable<GameState['below']> {
    const f = this.state.floor;
    if (this.state.below?.depth !== f.depth + 1) this.state.below = { depth: f.depth + 1, foes: [], items: [], w: f.width, h: f.height };
    return this.state.below!;
  }

  /** Bu katta işi olan eşya boşluğa gitmez */
  private staysOnFloor(it: Item): boolean {
    return it.kind === 'key' || it.kind === 'stone' || it.kind === 'chest' || !!it.isQuestMithrilSword;
  }

  /** Boşluğun üstündeki eşya: katta işi olan kenara iner, ötekiler alt katta bulunur. Aşağı gittiyse true. */
  private dropOverPit(it: Item, x: number, y: number): boolean {
    if (this.getTile(x, y) !== Tile.Chasm) return false;
    if (this.staysOnFloor(it)) {
      const edge = this.firmSpot(x, y);
      it.x = x; it.y = y;
      this.flingItem(it, edge.x, edge.y, 'air');
      return false;
    }
    this.state.groundItems = this.state.groundItems.filter((g) => g !== it);
    this.belowBox().items.push({ it, x, y });
    this.emit({ type: 'chasm_fall', phase: 'hero', target: 'item', x, y, itemVisual: it.visual });
    return true;
  }

  /** Taş taban koptu: üstündeki kim varsa düşer. */
  private collapseTile(x: number, y: number): void {
    const f = this.state.floor;
    f.roomProps = (f.roomProps ?? []).filter((p) => p.kind !== 'crumble' || p.x !== x || p.y !== y);
    if (f.depth % 5 === 0) return;
    this.setTile(x, y, Tile.Chasm);
    this.emit({ type: 'floor_collapse', phase: 'enemy', x, y });
    this.emitNoise(x, y, 6);
    for (const en of this.getEnemiesAt(x, y)) this.pushIntoChasm(en, x, y);
    for (const it of this.looseItemsAt(x, y)) this.dropOverPit(it, x, y);
  }

  private crackTile(x: number, y: number, turns: number): boolean {
    const p = (this.state.floor.roomProps ?? []).find((q) => q.kind === 'crumble' && q.x === x && q.y === y && q.crumbleTimer === 0);
    if (!p) return false;
    p.crumbleTimer = turns;
    this.emit({ type: 'floor_crack', phase: 'hero', x, y });
    return true;
  }

  /** Üst kattaki kareye denk gelen, girişten yürüyerek varılabilen en yakın boş kare */
  private landSpot(x: number, y: number, w: number, hgt: number): { x: number; y: number } {
    const f = this.state.floor, h = this.state.hero, start = { x: f.spawnX, y: f.spawnY };
    const boss = f.depth % 5 === 0;
    const gx = boss ? start.x : (x / w) * f.width, gy = boss ? start.y : (y / hgt) * f.height;
    const seen = new Uint8Array(f.width * f.height), queue = [start];
    seen[start.y * f.width + start.x] = 1;
    let best = start, bestD = Infinity;
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], t = this.getTile(c.x, c.y), d = Math.hypot(c.x - gx, c.y - gy);
      if (boss && q > 40) break;
      const solid = t === Tile.StairsDown || t === Tile.Lava || t === Tile.LavaSteamed || t === Tile.TrapHidden || t === Tile.TrapRevealed || t === Tile.DoorClosed || t === Tile.DoorOpen;
      const busy = this.getEnemyAt(c.x, c.y) || this.getItemAt(c.x, c.y) || (c.x === h.x && c.y === h.y)
        || (f.merchant?.x === c.x && f.merchant.y === c.y) || (f.weaponMaster?.x === c.x && f.weaponMaster.y === c.y)
        || (f.roomProps ?? []).some((p) => p.x === c.x && p.y === c.y) || (f.emberVents ?? []).some((p) => p.x === c.x && p.y === c.y);
      if (!solid && !busy && d < bestD) { bestD = d; best = c; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c.x + dx, ny = c.y + dy, k = ny * f.width + nx;
        if (nx < 0 || ny < 0 || nx >= f.width || ny >= f.height || seen[k] || !isWalkableTile(this.getTile(nx, ny))) continue;
        if ((f.oneWayDoors ?? []).some((o) => !o.unlocked && o.x === nx && o.y === ny)) continue;
        seen[k] = 1;
        queue.push({ x: nx, y: ny });
      }
    }
    return best;
  }

  /** Yukarıdan düşenler yerini alır. */
  private settleFallen(): void {
    const b = this.state.below, f = this.state.floor;
    if (!b) return;
    this.state.below = undefined;
    if (b.depth !== f.depth) return;
    for (const { en, x, y, turn } of b.foes) {
      const at = this.landSpot(x, y, b.w, b.h);
      Object.assign(en, { x: at.x, y: at.y, echoX: null, echoY: null, fallen: true, charging: false, sawHeroLastTurn: false, state: 'wandering', allyGroup: undefined, passiveUntilHit: false });
      en.frozenTurns = en.burnTurns = en.floatTurns = en.pinTurns = 0;
      // Hemen peşinden inen onu sersem bulur
      en.stunTurns = this.state.turn - turn <= 10 ? 3 : 0;
      this.state.enemies.push(en);
      (f.holes ??= []).push({ x: at.x, y: at.y });
    }
    for (const { it, x, y } of b.items) {
      const at = this.landSpot(x, y, b.w, b.h);
      this.state.groundItems.push(Object.assign(it, { x: at.x, y: at.y }));
      if (!(f.holes ?? []).some((o) => Math.hypot(o.x - at.x, o.y - at.y) < 2)) (f.holes ??= []).push({ x: at.x, y: at.y });
    }
  }

  /** Ağır yaratığın yumruğu kahramanı bir kare iter: arkası duvarsa çarpar, boşluksa düşer. */
  private shoveHero(by: Enemy): void {
    const h = this.state.hero;
    if (h.golemForm || this.isFloating() || h.falling || h.braced || h.str >= (by.str ?? 0)) return;
    const dx = Math.sign(h.x - by.x), dy = Math.sign(h.y - by.y), x = h.x + dx, y = h.y + dy, fromX = h.x, fromY = h.y;
    if (this.getEnemyAt(x, y)) return;
    const pit = this.getTile(x, y) === Tile.Chasm;
    const wall = !pit && !this.canPassStep(h.x, h.y, x, y);
    if (wall && isWalkableTile(this.getTile(x, y))) return;
    if (!wall) { h.x = x; h.y = y; h.rootTurns = 0; }
    this.emit({ type: 'hero_shoved', phase: 'enemy', x, y, fromX, fromY, actorId: by.id, into: pit ? 'pit' : wall ? 'wall' : undefined });
    if (wall) {
      this.addLog(`${by.name} seni duvara çarptı (-${SLAM_DMG} Can).`, 'danger');
      this.applyRawHpLoss(SLAM_DMG, 'Çarpma', false);
    } else if (!pit) this.addLog(`${by.name} seni geri savurdu.`, 'warn');
  }

  // =========================================================================
  // KLANLAR: kamp, yemin, üç rütbe, rakip devriyeler
  // =========================================================================
  getRivalClan(): ClanId | undefined {
    const c = this.state.clans;
    return c?.sworn ? c.pair.find((id) => id !== c.sworn) : undefined;
  }

  /** Yürüyerek varılan kareler (girişten ya da verilen yerden). open: üstüne bir şey konsa yol kesilmez · wide: çevresi de boş */
  private clanGround(from?: { x: number; y: number }): Array<{ x: number; y: number; d: number; open: boolean; wide: boolean }> {
    const f = this.state.floor, h = this.state.hero, sx = from?.x ?? f.spawnX, sy = from?.y ?? f.spawnY, plain = new Set<Tile>([Tile.Floor, Tile.Grass, Tile.GrassTrampled, Tile.CarpetRed, Tile.Meadow, Tile.ShrineFloor, Tile.ArmoryFloor]);
    const dist = new Map<number, number>([[sy * f.width + sx, 0]]), queue = [{ x: sx, y: sy }];
    for (let q = 0; q < queue.length; q++) {
      const c = queue[q], d = dist.get(c.y * f.width + c.x)!;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = c.x + dx, y = c.y + dy, k = y * f.width + x;
        if (dist.has(k) || !isWalkableTile(this.getTile(x, y)) || (f.oneWayDoors ?? []).some((o) => !o.unlocked && o.x === x && o.y === y)) continue;
        dist.set(k, d + 1);
        queue.push({ x, y });
      }
    }
    const props = new Set([...(f.roomProps ?? []), ...wellCells(f.well)].map((p) => p.y * f.width + p.x));
    // Yansıma ve Anı odası sınavına kalsın; klan eşyası adımların önünü kesmesin.
    const kept = f.rooms.filter((r) => (f.trials ?? []).some((q) => (q.id === 'twin' || q.id === 'memory') && q.room === r.id));
    const busy = (x: number, y: number) => props.has(y * f.width + x) || kept.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || !!this.getEnemyAt(x, y) || !!this.getItemAt(x, y) || (x === h.x && y === h.y)
      || (f.merchant?.x === x && f.merchant.y === y) || (f.weaponMaster?.x === x && f.weaponMaster.y === y) || (f.emberVents ?? []).some((v) => v.x === x && v.y === y);
    return queue.filter((c) => plain.has(this.getTile(c.x, c.y)) && !busy(c.x, c.y)).map((c) => {
      // Çevredeki sekiz kare halka gibi gezilir: yürünür kareler tek parçaysa bu kare kapanınca yol kesilmez
      const around = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]].map(([dx, dy]) => {
        const t = this.getTile(c.x + dx, c.y + dy);
        return { t: isWalkableTile(t) ? t : -1, clear: t !== Tile.StairsDown && t !== Tile.TrapHidden && !props.has((c.y + dy) * f.width + c.x + dx) };
      });
      const ring = around.map((q) => (q.clear ? q.t : -1));
      const split = (r: number[]) => r.filter((t, i) => t !== -1 && r[(i + 7) % 8] === -1 && (i % 2 === 0 || r[(i + 1) % 8] !== -1)).length;
      // Tuzaklı ya da eşyalı kare de geçittir: tek yol oradan geçiyorsa önü kapatılmaz
      const parts = Math.max(split(ring), split(around.map((q) => q.t)));
      const away = Math.max(Math.abs(c.x - f.spawnX), Math.abs(c.y - f.spawnY)) > 1, wide = away && ring.every((t) => t !== -1 && t !== Tile.DoorClosed && t !== Tile.DoorOpen);
      return { ...c, d: dist.get(c.y * f.width + c.x)!, wide, open: away && (wide || (parts === 1 && !ring.includes(Tile.DoorClosed) && !ring.includes(Tile.DoorOpen))) };
    });
  }

  private putClanProp(kind: FloorRoomPropKind, clan: ClanId, x: number, y: number): FloorRoomProp {
    const p: FloorRoomProp = { id: this.state.nextEntityId++, kind, x, y, roomId: -1, clan, under: this.getTile(x, y) };
    this.setTile(x, y, Tile.TrialStone);
    (this.state.floor.roomProps ??= []).push(p);
    return p;
  }

  private dropClanProp(p: FloorRoomProp): void {
    this.setTile(p.x, p.y, p.under ?? Tile.Floor);
    this.state.floor.roomProps = (this.state.floor.roomProps ?? []).filter((q) => q !== p);
  }

  private spawnClan(clan: ClanId, x: number, y: number, role?: 'hunter' | 'leader'): Enemy {
    const en = createEnemyForDepth(CLANS[clan].kind, this.state.floor.depth, this.state.nextEntityId++, x, y);
    if (role) {
      en.clanRole = role;
      en.maxHp = Math.round(en.maxHp * (role === 'leader' ? 2.4 : 1.7));
      en.hp = en.maxHp;
      en.dmg = Math.round(en.dmg * (role === 'leader' ? 1.25 : 1.1));
      en.xpValue = Math.round(en.xpValue * (role === 'leader' ? 4 : 2.2));
      en.post = { x, y };
    }
    this.state.enemies.push(en);
    return en;
  }

  /** Kat kurulduktan sonra: bölge başında kamp, görev katında görev, ötekilerde rakip devriye */
  private placeClans(): void {
    const f = this.state.floor, depth = f.depth, step = getFloorStep(depth);
    if (this.getGameMode() !== 'dungeon' || depth < 6 || step === 5) return;
    const c = (this.state.clans ??= { pair: rollClanPair(), rank: 0 });
    c.freeCasts = c.sworn === 'mage' && c.rank >= 2 ? FREE_CASTS : 0;
    if (c.task && c.task.depth < depth) { c.task = undefined; c.missed = true; }
    if (step === 1) { this.setUpCamp(c); return; }
    const rival = this.getRivalClan();
    if (!c.sworn || !rival || c.broken) return;
    const ground = this.clanGround(), far = Math.max(1, ...ground.map((g) => g.d));
    // Yeri belli olmayan iş girişe yakın kurulmaz
    const spots = ground.filter((g) => g.open && g.d >= Math.min(14, far * 0.5)).sort((a, b) => Number(b.wide) - Number(a.wide) || Math.random() - 0.5);
    const near = (x: number, y: number, n: number) => ground.filter((g) => Math.max(Math.abs(g.x - x), Math.abs(g.y - y)) <= 2 && (g.x !== x || g.y !== y) && !this.getEnemyAt(g.x, g.y)).sort(() => Math.random() - 0.5).slice(0, n);
    const t = c.task;
    if (t && t.depth === depth && spots.length) {
      const s = spots[0];
      if (t.rank === 1) {
        const en = this.spawnClan(rival, s.x, s.y, 'hunter');
        en.name = t.foe ?? CLANS[rival].hunters[0];
        if (c.sworn === 'shadow') en.state = 'sleeping';
        this.addLog(`${en.name} bu katta.`, 'warn');
      } else if (t.rank === 2 && c.sworn === 'warrior') {
        this.putClanProp('clan_plinth', 'warrior', s.x, s.y);
        this.addLog('Eski sancak kaidesi bu katta.', 'memory');
      } else if (t.rank === 2 && c.sworn === 'mage') {
        const got: Array<{ x: number; y: number }> = [];
        const pool = ground.filter((g) => g.open && g.d >= 4).sort(() => Math.random() - 0.5);
        for (let gap = 14; got.length < 3 && gap >= 0; gap -= 2) {
          for (const g of pool) if (got.length < 3 && got.every((o) => Math.hypot(o.x - g.x, o.y - g.y) >= Math.max(2.5, gap))) got.push(g);
        }
        for (const g of got) this.putClanProp('clan_seal', 'mage', g.x, g.y);
        t.lit = 3 - got.length;
        this.addLog('Üç mühür taşı bu katta uyuyor.', 'memory');
      } else if (t.rank === 2) {
        this.putClanProp('clan_box', rival, s.x, s.y);
        near(s.x, s.y, 2).forEach((g, i) => {
          const en = this.spawnClan(rival, g.x, g.y);
          en.post = { x: g.x, y: g.y };
          if (i === 0) en.state = 'sleeping';
        });
        this.addLog(`${CLANS[rival].name} kasasını bu katta saklıyor.`, 'memory');
      } else this.setUpDen(rival, s, near(s.x, s.y, 24));
    } else if (depth === 24 && spots.length) {
      // Lideri aramadıysan o seni son kapının önünde bekler
      this.setUpDen(rival, spots[0], near(spots[0].x, spots[0].y, 24));
    } else if (Math.random() < CLAN_PATROL) {
      const at = ground.filter((g) => g.d >= 10).sort(() => Math.random() - 0.5)[0];
      if (!at) return;
      this.spawnClan(rival, at.x, at.y);
      for (const g of near(at.x, at.y, c.rank >= 1 ? 2 : 1)) this.spawnClan(rival, g.x, g.y);
      this.addLog(`Duvarda taze bir işaret var: ${CLANS[rival].name} bu katta geziyor.`, 'warn');
    }
  }

  private setUpDen(rival: ClanId, s: { x: number; y: number }, by: Array<{ x: number; y: number; open: boolean }>): void {
    const en = this.spawnClan(rival, s.x, s.y, 'leader');
    en.name = CLANS[rival].leader;
    en.allyGroup = 'clan_den';
    // Sancak dikilir ve üstünden geçilmez: yolu kesmeyen bir kare yoksa hiç dikilmez
    const flag = by.find((g) => g.open);
    if (flag) this.putClanProp('clan_flag', rival, flag.x, flag.y).used = true;
    by.filter((g) => g !== flag).slice(0, 2).forEach((g) => {
      const m = this.spawnClan(rival, g.x, g.y);
      m.post = { x: g.x, y: g.y };
      m.allyGroup = 'clan_den';
    });
    this.addLog(`${en.name} bu katta. ${CLANS[rival].name} sancağını burada açmış.`, 'warn');
  }

  private setUpCamp(c: ClanState): void {
    const f = this.state.floor, who = c.sworn ? [c.sworn] : [...c.pair];
    if ((c.sworn && c.rank >= 3) || (!c.sworn && f.depth > 16)) return;
    const open = this.clanGround().filter((g) => g.open && g.d >= 2).sort((a, b) => a.d - b.d);
    const is = new Set(open.filter((g) => g.wide).map((g) => g.y * f.width + g.x));
    const fire = open.find((g) => g.wide && g.d <= 14 && is.has(g.y * f.width + g.x - 1) && is.has(g.y * f.width + g.x + 1));
    if (fire) {
      f.roomProps = [...(f.roomProps ?? []), { id: this.state.nextEntityId++, kind: 'campfire', x: fire.x, y: fire.y, roomId: -1 }];
      who.forEach((id, i) => this.putClanProp('clan_envoy', id, fire.x + (i ? 1 : -1), fire.y));
    } else {
      const got: typeof open = [];
      for (const g of open) if (got.length < who.length && got.every((o) => Math.hypot(o.x - g.x, o.y - g.y) >= 2.5)) got.push(g);
      got.forEach((g, i) => this.putClanProp('clan_envoy', who[i], g.x, g.y));
    }
    this.addLog(c.sworn ? `${CLANS[c.sworn].name} elçisi seni bekliyor.` : `${CLANS[c.pair[0]].name} ile ${CLANS[c.pair[1]].name} aynı ateşin başında. İkisi de seninle konuşmak istiyor.`, 'memory');
  }

  /** Elçinin vereceği ya da verdiği görev */
  getClanOffer(clan: ClanId): { title: string; text: string; way: string; rank: 1 | 2 | 3 } | null {
    const c = this.state.clans;
    if (!c) return null;
    const rank = c.task?.rank ?? ((c.sworn ? c.rank : 0) + 1) as 1 | 2 | 3;
    if (rank > 3) return null;
    const me = CLANS[clan], rival = CLANS[c.pair.find((id) => id !== clan)!], t = c.sworn === clan ? c.task : undefined;
    const when = t ? `${t.depth}. katta` : 'aşağıdaki katlardan birinde';
    if (rank === 2 && t) return { rank, title: me.second.title, text: me.second.text(t.depth, rival.name), way: me.second.way };
    if (rank === 3) return { rank, title: 'Lideri devir', text: `${rival.leader} ${when}. O düşerse ${rival.name} dağılır.`, way: me.way };
    return { rank, title: 'Avcıyı devir', text: t ? `${rival.name} peşimize ${t.foe} adında birini taktı. ${t.depth}. katta dolaşıyor.` : `${rival.name} peşimize bir avcı taktı. Onu devir.`, way: me.way };
  }

  swearToClan(clan: ClanId): boolean {
    const c = this.state.clans, f = this.state.floor;
    if (!c || c.sworn || !c.pair.includes(clan)) return false;
    c.sworn = clan;
    const rival = this.getRivalClan()!;
    const mine = (f.roomProps ?? []).find((p) => p.kind === 'clan_envoy' && p.clan === clan), other = (f.roomProps ?? []).find((p) => p.kind === 'clan_envoy' && p.clan === rival);
    this.emit({ type: 'clan_oath', phase: 'hero', x: mine?.x ?? this.state.hero.x, y: mine?.y ?? this.state.hero.y, targetX: other?.x, targetY: other?.y, clan });
    if (other) this.dropClanProp(other);
    this.addLog(`${CLANS[clan].dative} yemin ettin.`, 'memory');
    if (other) this.addLog(`${CLANS[rival].name} elçisi ateşin başından kalktı: "Bir dahaki sefere konuşmayacağız."`, 'danger');
    this.takeClanTask();
    return true;
  }

  takeClanTask(): boolean {
    const c = this.state.clans;
    if (!c?.sworn || c.task || c.rank >= 3) return false;
    const rank = (c.rank + 1) as 1 | 2 | 3, rival = CLANS[this.getRivalClan()!];
    c.task = { rank, depth: this.state.floor.depth + (rank === 3 ? 2 : randInt(1, 2)), proper: rank === 2, foe: rank === 1 ? rival.hunters[randInt(0, 2)] : rank === 3 ? rival.leader : undefined };
    c.missed = undefined;
    const o = this.getClanOffer(c.sworn)!;
    this.addLog(`${o.title}: ${o.text}`, 'memory');
    saveGame(this.state);
    return true;
  }

  private useClanProp(p: FloorRoomProp): boolean {
    const c = this.state.clans, t = c?.task;
    if (!c?.sworn || !t || p.used) return false;
    if (p.kind === 'clan_plinth') {
      p.used = true;
      t.hold = HOLD_TURNS;
      this.emit({ type: 'clan_plant', phase: 'hero', x: p.x, y: p.y, clan: c.sworn });
      this.emitNoise(p.x, p.y, 9);
      this.addLog(`Sancak kaidede. ${HOLD_TURNS} tur başında dur!`, 'warn');
      this.callRivals(2, p.x, p.y);
      return true;
    }
    if (p.kind === 'clan_seal') {
      p.used = true;
      t.lit = (t.lit ?? 0) + 1;
      t.timer ??= 0;
      this.emit({ type: 'clan_seal', phase: 'hero', x: p.x, y: p.y, value: t.lit, clan: c.sworn });
      if (t.lit >= 3) this.finishClanTask(p.x, p.y, t.proper);
      else {
        this.addLog(`Mühür taşı uyandı (${t.lit}/3).`, 'memory');
        if (t.lit === 2) { this.addLog(`${CLANS[this.getRivalClan()!].name} taşın sesini duydu!`, 'danger'); this.callRivals(2, p.x, p.y); }
      }
      return true;
    }
    if (p.kind === 'clan_box') {
      const seen = this.state.enemies.some((o) => o.clan && o.hp > 0 && !this.isHeroAlly(o) && o.state === 'hunting');
      p.used = true;
      this.emit({ type: 'clan_box', phase: 'hero', x: p.x, y: p.y, clan: p.clan });
      this.emitNoise(p.x, p.y, 5);
      this.finishClanTask(p.x, p.y, !seen);
      return true;
    }
    return false;
  }

  /** Rakip klandan n kişi yakından çıkar ve sana koşar */
  private callRivals(n: number, cx: number, cy: number): void {
    const rival = this.getRivalClan();
    if (!rival) return;
    const h = this.state.hero;
    const at = this.clanGround(h).map((g) => ({ ...g, r: Math.hypot(g.x - cx, g.y - cy) })).filter((g) => g.r >= 5 && g.r <= 11).sort((a, b) => Math.abs(a.r - 7) - Math.abs(b.r - 7) + (Math.random() - 0.5) * 3).slice(0, n);
    for (const g of at) Object.assign(this.spawnClan(rival, g.x, g.y), { state: 'hunting', lastSeenX: h.x, lastSeenY: h.y });
  }

  private tickClans(): void {
    const c = this.state.clans, t = c?.task, h = this.state.hero;
    if (!c?.sworn || !t || t.depth !== this.state.floor.depth) return;
    if (t.timer !== undefined && ++t.timer > SEAL_TURNS && t.proper) {
      t.proper = false;
      this.addLog('Mühürlerin yankısı söndü. Görev sürüyor ama usulünce olmadı.', 'warn');
    }
    if (!t.hold) return;
    const p = (this.state.floor.roomProps ?? []).find((q) => q.kind === 'clan_plinth');
    if (!p) return;
    if (Math.max(Math.abs(p.x - h.x), Math.abs(p.y - h.y)) > HOLD_RANGE) {
      if (t.proper) this.addLog('Sancaktan uzaklaştın! Sayaç durdu, geri dön.', 'danger');
      t.proper = false;
      return;
    }
    t.hold--;
    if (t.hold === 5) this.callRivals(c.pair && this.state.floor.depth >= 12 ? 2 : 1, p.x, p.y);
    if (t.hold <= 0) { t.hold = undefined; this.finishClanTask(p.x, p.y, t.proper); }
  }

  private finishClanTask(x: number, y: number, proper: boolean): void {
    const c = this.state.clans;
    if (!c?.sworn || !c.task) return;
    const me = CLANS[c.sworn], rank = c.task.rank, options = this.rollClanGifts(c.sworn, rank);
    c.rank = rank;
    c.task = undefined;
    this.emit({ type: 'clan_done', phase: 'hero', x, y, clan: c.sworn, value: rank, proper });
    this.addLog(proper ? 'Görev bitti, hem de usulünce. Armağanını kendin seç.' : 'Görev bitti. Armağanı bu kez klan seçti.', 'good');
    if (rank === 2) {
      if (c.sworn === 'mage') c.freeCasts = FREE_CASTS;
      this.addLog(`${me.oath.name}: ${me.oath.text}`, 'memory');
    }
    if (rank === 3) {
      c.broken = true;
      this.addLog(`${CLANS[this.getRivalClan()!].name} dağıldı. Artık peşinde değiller.`, 'good');
      this.joinClanFriend(c.sworn);
    }
    const gifts = proper ? options : [options[randInt(0, options.length - 1)]];
    if (this.state.chestChoice) for (const it of gifts.slice(0, 1)) this.addToInventoryOrDrop(it, this.state.hero.x, this.state.hero.y);
    else this.state.chestChoice = { x, y, tier: 'gold', options: gifts, clan: c.sworn };
    saveGame(this.state);
  }

  private joinClanFriend(clan: ClanId): void {
    const h = this.state.hero;
    for (let r = 1; r <= 3; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const x = h.x + dx, y = h.y + dy;
      if ((!dx && !dy) || !isWalkableTile(this.getTile(x, y)) || this.getTile(x, y) === Tile.DoorClosed || this.getEnemyAt(x, y)) continue;
      const en = this.spawnClan(clan, x, y);
      Object.assign(en, { name: CLANS[clan].friend, dominatedByHero: true, sealedMana: 0, guardUp: undefined, state: 'hunting', xpValue: 0, maxHp: Math.round(en.maxHp * 2.2), dmg: Math.round(en.dmg * 1.2) });
      en.hp = en.maxHp;
      this.emit({ type: 'clan_join', phase: 'hero', x, y, actorId: en.id, clan });
      this.addLog(`${en.name} yanında: "Sonuna kadar beraberiz."`, 'good');
      return;
    }
  }

  private rollClanGifts(clan: ClanId, rank: 1 | 2 | 3): Item[] {
    const depth = this.state.floor.depth, id = () => this.state.nextEntityId++, minQ = (rank >= 2 ? 1 : 0) as ItemQuality;
    const gear = (ok: (it: Item) => boolean): Item => {
      for (let i = 0; i < 160; i++) { const it = rollGuaranteedQualityOrArtifact(depth, id(), minQ); if (ok(it)) return it; }
      return rollQualityEquipmentDrop(depth, id());
    };
    const cloth = (names: RegExp): Item => { const pool = THEME_ARMOR_CATALOG.filter((a) => names.test(a.name)); return { id: id(), ...pool[randInt(0, pool.length - 1)] }; };
    const trinket = rollRandomTrinket(id(), depth + rank * 2);
    if (clan === 'warrior') return this.cleanOptions([
      gear((it) => it.kind === 'weapon' && !it.ranged && !isDaggerVisual(it.visual)),
      gear((it) => (it.kind === 'body' || it.kind === 'head' || it.kind === 'boots') && METAL_ARMOR_CATALOG.some((m) => m.visual === it.visual)), trinket]);
    if (clan === 'shadow') return this.cleanOptions([
      gear((it) => it.kind === 'weapon' && (!!it.ranged || isDaggerVisual(it.visual))), cloth(/^Ge(ce|zgin)/), trinket]);
    const tier: SpellBookTier = rank === 1 ? 2 : 3, known = new Set((this.state.hero.learnedSpells ?? []).map((s) => s.spellId)), elems: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];
    const wanted = pickWantedBook(tier);
    let book = createSpellbookItem(id(), wanted ?? elems[randInt(0, 6)], tier);
    for (let i = 0; i < 20 && !wanted && known.has(book.spellId!); i++) book = createSpellbookItem(book.id, elems[randInt(0, 6)], tier);
    return this.cleanOptions([book, cloth(/^(Yıldız|Kızıl)/), trinket]);
  }

  /** Klan üyesi ölünce: avcı ya da liderse görev kapanır */
  private clanKill(en: Enemy, cause: string): void {
    const c = this.state.clans;
    if (!c?.sworn || !en.clanRole || en.clanRole === 'envoy') return;
    const proper = c.sworn === 'warrior' ? cause === 'physical' : c.sworn === 'mage' ? cause === 'magic' || cause === 'fire' : en.firstBlood === true;
    if (en.clanRole === 'leader') c.task = { rank: 3, depth: this.state.floor.depth, proper };
    if (c.task?.rank === (en.clanRole === 'leader' ? 3 : 1)) this.finishClanTask(en.x, en.y, proper);
  }

  /** Kalkan önden gelen vuruşu yarıya indirir; ezen vuruş kalkanı açar. */
  private shieldMul(en: Enemy, dmgType: PhysDamageType, surprise: boolean): number {
    if (!en.guardUp || surprise || (en.stunTurns ?? 0) > 0 || (en.frozenTurns ?? 0) > 0) return 1;
    const crush = dmgType === 'crush';
    if (crush) en.guardUp = false;
    this.emit({ type: 'clan_guard', phase: 'hero', x: en.x, y: en.y, actorId: en.id, text: crush ? 'KALKAN AÇILDI!' : undefined });
    return crush ? 1 : 0.5;
  }

  /** Klan üyesinin kendine özgü davranışı. true: turunu harcadı */
  private clanMove(en: Enemy, sees: boolean, d: number): boolean {
    const h = this.state.hero, lead = en.clanRole === 'leader', hidden = h.invisibleTurns > 0;
    if (en.clanCd) en.clanCd--;
    if (lead && !en.called && en.hp <= en.maxHp * 0.5) {
      en.called = true;
      this.addLog(`${en.name} düdüğünü çaldı!`, 'danger');
      this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, text: 'TOPLANIN!' });
      this.callRivals(2, en.x, en.y);
      return true;
    }
    if (en.kind === 'clan_guard') {
      if (en.mood === 'rage') { en.guardUp = false; return false; }
      if (!sees || d > 1 || hidden) { en.guardUp = true; return false; }
      if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
      if (!en.guardUp) { en.guardUp = true; this.emit({ type: 'clan_guard', phase: 'enemy', x: en.x, y: en.y, actorId: en.id }); return true; }
      en.guardUp = false;
      this.applyPhysicalDamageToHero(Math.round(en.dmg * 1.4), en.dmgType, en.name, false, en);
      return true;
    }
    if (en.kind === 'clan_adept') {
      if (en.charging && en.aimTargetX !== undefined && en.aimTargetY !== undefined) {
        const x = en.aimTargetX, y = en.aimTargetY, off = Math.abs(h.x - x) + Math.abs(h.y - y);
        en.charging = false;
        en.aimTargetX = en.aimTargetY = undefined;
        this.emit({ type: 'clan_blast', phase: 'enemy', x, y, fromX: en.x, fromY: en.y, actorId: en.id, element: en.magicElement, value: lead ? 1 : 0 });
        if (off <= (lead ? 1 : 0) && !hidden) this.applyMagicDamageToHero(Math.round(en.dmg * 1.5), en.magicElement ?? 'fire', en.name, en);
        else if (this.isVisible(x, y)) this.addLog(`${en.name} boş kareyi patlattı.`, 'good');
        return true;
      }
      en.charging = false;
      if (!sees || hidden) return false;
      if (d <= 1 && !en.clanCd) {
        const spots = this.clanGround(h).filter((g) => { const r = Math.hypot(g.x - h.x, g.y - h.y); return r >= 3 && r <= 4.6 && Math.hypot(g.x - en.x, g.y - en.y) <= 5.5 && hasLineOfSight(this.state.floor, g.x, g.y, h.x, h.y); });
        const to = spots[randInt(0, spots.length - 1)];
        if (to) {
          this.emit({ type: 'clan_blink', phase: 'enemy', fromX: en.x, fromY: en.y, x: to.x, y: to.y, actorId: en.id, element: en.magicElement });
          en.x = to.x;
          en.y = to.y;
          en.clanCd = lead ? 4 : 6;
          return true;
        }
      }
      if (d >= 2 && d <= 5) {
        en.charging = true;
        en.aimTargetX = h.x;
        en.aimTargetY = h.y;
        if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
        this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id });
        return true;
      }
      return false;
    }
    // Fedai: uzakta görünmez; yaralanınca, suda ya da kutsal ışıkta gizlenemez
    if ((en.clanHp ?? en.hp) > en.hp) en.clanCd = Math.max(en.clanCd ?? 0, 3);
    en.clanHp = en.hp;
    const lit = isWaterMaterial(this.getTile(en.x, en.y)) || (this.state.floor.lightZones ?? []).length > 0 && this.isHeroInLightZone();
    const was = !!en.submerged;
    if (d <= 1 && sees && !hidden) {
      en.submerged = undefined;
      if (was) this.emit({ type: 'clan_veil', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, value: 1 });
      if (h.x !== en.x) en.facing = h.x > en.x ? 1 : -1;
      if (en.clanCd === 1 && Math.random() < 0.7 && this.stepAway(en)) return true;
      en.clanCd = Math.max(en.clanCd ?? 0, 3);
      this.applyPhysicalDamageToHero(Math.round(en.dmg * (was ? 1.6 : 1)), en.dmgType, was ? `${en.name} (Pusu)` : en.name, false, en);
      return true;
    }
    en.submerged = d >= 2 && !lit && !en.clanCd && en.state !== 'sleeping' ? true : undefined;
    if (was !== !!en.submerged && this.isVisible(en.x, en.y)) this.emit({ type: 'clan_veil', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, value: en.submerged ? 0 : 1 });
    return false;
  }

  private payMana(cost: number): void {
    const h = this.state.hero, c = this.state.clans;
    this.spellPaid = cost;
    const lack = cost - h.mp;
    h.mp = Math.max(0, h.mp - cost);
    if (lack > 0) {
      h.hp = Math.max(1, h.hp - lack);
      this.fireTrait('bloodcast', { value: lack });
      this.addLog(`Eksik ${lack} manayı canınla ödedin.`, 'warn');
    }
    if (cost <= 0 && c?.freeCasts && (h.freeSpellTurns ?? 0) <= 0) {
      c.freeCasts--;
      this.addLog(c.freeCasts ? `Açık Kanal: ${c.freeCasts} bedava büyün kaldı.` : 'Açık Kanal bu kat için kapandı.', 'info');
    }
  }

  private getHazardAt(x: number, y: number): TileHazard | undefined {
    return (this.state.floor.hazards ?? []).find((hz) => hz.x === x && hz.y === y);
  }

  private leaveColoredWater(x: number, y: number, kind: 'heal' | 'mana'): void {
    this.pourWaterAt(x, y, kind === 'heal' ? Tile.WaterHeal : Tile.WaterMana);
  }

  private applyPoolEffectToHero(kind: 'heal' | 'mana', x: number, y: number): void {
    const h = this.state.hero;
    if (kind === 'heal') {
      const gain = Math.min(h.maxHp - h.hp, potionHeal(h.maxHp) - 2);
      h.hp += gain;
      h.bleedTurns = 0;
      this.emit({ type: 'heal_burst', phase: 'hero', x, y, value: gain, text: gain > 0 ? `+${gain}` : undefined });
      this.addLog(gain > 0 ? `Şifa iksirinden yararlandın (+${gain} Can).` : 'Şifa iksiri üzerine dağıldı (Canın zaten tam).', 'good');
    } else {
      const cap = this.getEffectiveMaxMp();
      const gain = Math.max(0, Math.min(cap - h.mp, 10));
      h.mp += gain;
      this.emit({ type: 'mana_burst', phase: 'hero', x, y, value: gain, text: gain > 0 ? `+${gain}` : undefined });
      this.addLog(gain > 0 ? `Mana iksirinden yararlandın (+${gain} Mana).` : 'Mana iksiri üzerine dağıldı (Manan zaten tam).', 'memory');
    }
    this.leaveColoredWater(x, y, kind);
  }

  private applyPoolEffectToEnemy(kind: 'heal' | 'mana', enemy: Enemy, x: number, y: number): void {
    if (kind === 'heal') {
      const gain = Math.min(enemy.maxHp - enemy.hp, 14);
      enemy.hp += gain;
      this.emit({ type: 'heal_burst', phase: 'hero', x, y, value: gain, text: gain > 0 ? `+${gain}` : undefined });
      this.addLog(`${enemy.name} Can İksirinden yararlandı (+${gain} Can)!`, 'warn');
    } else {
      const gain = Math.min(enemy.maxHp - enemy.hp, 6);
      enemy.hp += gain;
      this.emit({ type: 'mana_burst', phase: 'hero', x, y, value: gain, text: gain > 0 ? `+${gain}` : undefined });
      this.addLog(`${enemy.name} Mana İksirinin enerjisini emdi${gain > 0 ? ` (+${gain} Can)` : ''}!`, 'warn');
    }
    this.leaveColoredWater(x, y, kind);
  }

  /** Yanma tek kapıdan başlar. Büyü ateşinde güç, büyü hasarının dörtte biridir. */
  private igniteEnemy(enemy: Enemy, turns: number, perTurn = PLAIN_BURN_DMG): void {
    if ((enemy.wetTurns ?? 0) > 0) {
      enemy.wetTurns = 0;
      this.steamAt(enemy.x, enemy.y);
      return;
    }
    const wasBurning = (enemy.burnTurns ?? 0) > 0;
    enemy.burnTurns = Math.max(enemy.burnTurns ?? 0, turns);
    enemy.burnDmg = wasBurning ? Math.max(enemy.burnDmg ?? 0, perTurn) : perTurn;
    enemy.frozenTurns = 0;
    enemy.chillTurns = 0;
  }

  private applyFireRing(cx: number, cy: number, minDist: number, maxDist: number, turns: number): void {
    const h = this.state.hero;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const d = Math.hypot(dx, dy);
        if (d < minDist || d > maxDist) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (d > 0.5 && !this.hasClearShotTilePath(cx, cy, tx, ty)) continue;
        if (this.addOrRefreshHazard(tx, ty, 'fire', turns, { hero: true })) {
          if (h.x === tx && h.y === ty && !isWaterMaterial(this.getTile(tx, ty))) this.igniteHero(2);
          const en = this.getEnemyAt(tx, ty);
          if (en && !isWaterMaterial(this.getTile(tx, ty))) {
            this.igniteEnemy(en, 2);
            if (en.state === 'sleeping') en.state = 'hunting';
          }
        }
      }
    }
  }

  private triggerPotionEffectAt(
    eff: PotionEffectId,
    x: number,
    y: number,
    color: PotionColorId,
    drankSelf: boolean
  ): void {
    const h = this.state.hero;
    const f = this.state.floor;
    if (!f.fireWaves) f.fireWaves = [];
    if (!f.hazards) f.hazards = [];

    const visibleHere = drankSelf || this.isVisible(x, y);
    if (visibleHere && !this.isPotionIdentified(color)) {
      this.state.identifiedPotions.push(color);
      this.addLog(`${POTION_COLOR_LABELS[color]} = ${POTION_EFFECT_INFO[eff].name}!`, 'memory');
    }

    // Shattering a potion creates loud glass-breaking noise that nearby enemies can hear!
    this.emitNoise(x, y, 6);

    // Shatter sound + glass burst ALWAYS plays!
    this.emit({ type: 'potion_shatter', phase: 'hero', x, y, potionEffect: eff, itemVisual: (`potion_${color}`) as Item['visual'] });

    if (eff === 'fire') {
      const hitFrost = this.getHazardAt(x, y)?.kind === 'frost';
      this.emit({ type: 'fire_burst', phase: 'hero', x, y });
      // 1-tile circular spread: center ignites with turns=4 (ends 1 turn EARLIER so fire extinguishes outward from center!)
      // Ring 1 spreads on next turn with turns=5 (persists 3 full turns after spread, extinguishing 1 turn after center!)
      this.applyFireRing(x, y, 0, 0.2, 4);
      if (!hitFrost) {
        f.fireWaves.push({ cx: x, cy: y, stage: 0 });
        if (!drankSelf) this.addLog('Ateş İksiri kırıldı! Alevler etrafa yayılıyor!', 'warn');
      } else {
        this.addLog('Ateş kar fırtınasının içine düştü — cızırdayıp 1 turda sönecek!', 'info');
      }
    } else if (eff === 'frost') {
      this.emit({ type: 'frost_burst', phase: 'hero', x, y });
      // Instant 1-tile blizzard storm (+1 extra turn duration -> 5 -> 4 turns active) and freezes Water & Doors!
      let frozeAnyWater = false;
      let frozeAnyDoor = false;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = x + dx;
          const ty = y + dy;
          const tBefore = this.getTile(tx, ty);
          if (isWaterMaterial(tBefore)) frozeAnyWater = true;
          if (tBefore === Tile.DoorClosed || tBefore === Tile.DoorOpen) frozeAnyDoor = true;
          if (this.addOrRefreshHazard(tx, ty, 'frost', 5)) {
            if (h.x === tx && h.y === ty) h.burnTurns = 0;
            const en = this.getEnemyAt(tx, ty);
            if (en) {
              en.burnTurns = 0;
              if (en.state === 'sleeping') en.state = 'hunting';
            }
          }
        }
      }
      if (!drankSelf) {
        const msg = frozeAnyDoor
          ? 'Buz İksiri kapıyı dondurdu! Açmak için vurarak kırman gerek!'
          : frozeAnyWater
            ? 'Buz İksiri kırıldı! Kar fırtınası suyu dondurdu!'
            : 'Buz İksiri kırıldı! Etrafı kar fırtınası sardı!';
        this.addLog(msg, 'memory');
      }
    } else if (eff === 'levitate') {
      const direct = this.getEnemyAt(x, y);
      const lifted = direct ? [direct] : this.areaAround(x, y, 1).flatMap((p) => this.getEnemiesAt(p.x, p.y));
      for (const en of lifted) this.liftEnemy(en);
      if (h.x === x && h.y === y) this.floatHero();
      else if (!lifted.length) this.addLog('Süzülme İksiri kırıldı, kimseye değmedi.', 'info');
    } else if (eff === 'smoke') {
      const tiles = this.areaAround(x, y, 2);
      for (const p of tiles) this.addFilm(p.x, p.y, 'smoke', SMOKE_LAST);
      this.emit({ type: 'film_burst', phase: 'hero', x, y, film: 'smoke', areaTiles: tiles });
      this.addLog('Koyu bir duman yayıldı.', 'memory');
      this.refreshVisionAndEchoes();
      this.emitTipOnce('smoke');
    } else if (eff === 'rain') {
      const r: RainField = { cx: x, cy: y, r: 4, turns: RAIN_LAST };
      (f.rains ??= []).push(r);
      this.emit({ type: 'rain_start', phase: 'hero', x, y });
      this.addLog(`Yağmur başladı. ${RAIN_LAST - 1} tur yağacak.`, 'memory');
      this.rainFall(r);
    } else if (eff === 'oil') {
      const tiles = this.areaAround(x, y, 1.2);
      for (const p of tiles) {
        this.addFilm(p.x, p.y, 'oil', OIL_LAST);
        for (const en of this.getEnemiesAt(p.x, p.y)) {
          if (isFlying(en.kind) || en.kind === 'dummy') continue;
          this.provokeEnemy(en);
          if (Math.random() < 0.5 && this.applyControl(en, 'stun', 1)) this.emit({ type: 'stun', phase: 'hero', x: en.x, y: en.y, actorId: en.id, text: 'KAYDI' });
        }
      }
      this.emit({ type: 'film_burst', phase: 'hero', x, y, film: 'oil', areaTiles: tiles });
      this.addLog('Yere kaygan yağ döküldü.', 'memory');
      this.emitTipOnce('oil');
    } else if (eff === 'acid') {
      const tiles = this.areaAround(x, y, 1.2);
      this.emit({ type: 'film_burst', phase: 'hero', x, y, film: 'acid', areaTiles: tiles });
      for (const p of tiles) {
        this.addFilm(p.x, p.y, 'acid', ACID_LAST);
        for (const en of this.getEnemiesAt(p.x, p.y)) if (!this.isHeroAlly(en)) this.corrode(en);
        if (h.x === p.x && h.y === p.y && !this.isFloating()) this.corrodeHero();
      }
      const gate = (f.trials ?? []).find((t) => !t.open && TRIAL_GATE[t.id] === Tile.IronGate && Math.max(Math.abs(t.x - x), Math.abs(t.y - y)) <= 1);
      if (gate) {
        this.openTrialGate(gate, 'Asit demir parmaklığı eritti.', true);
        this.solveTrial(gate);
      }
    } else if (eff === 'heal' || eff === 'mana') {
      const en = this.getEnemyAt(x, y);
      if (en) {
        this.applyPoolEffectToEnemy(eff, en, x, y);
      } else if (h.x === x && h.y === y) {
        this.applyPoolEffectToHero(eff, x, y);
      } else {
        // Empty tile: stays active for 2 FULL turns (turns=3 before endHeroTurn tick) so hero OR enemies can walk into it!
        this.emit({ type: eff === 'heal' ? 'heal_burst' : 'mana_burst', phase: 'hero', x, y });
        this.addOrRefreshHazard(x, y, eff, 3);
        this.addLog(
          eff === 'heal'
            ? 'Can İksiri kırıldı — şifa buharı 2 tur boyunca yerde kalacak!'
            : 'Mana İksiri kırıldı — mana enerjisi 2 tur boyunca yerde kalacak!',
          eff === 'heal' ? 'good' : 'memory'
        );
      }
    }
  }

  recordDiscoveredAffinity(kind: EnemyKind, dmg: DamageKind, mult: number): void {
    if (this.lore.known.includes(kind) && !SHIFTING.has(kind)) return;
    if (!this.state.discoveredAffinities) this.state.discoveredAffinities = {};
    const entry = this.state.discoveredAffinities[kind] ?? {};
    entry[dmg] = mult;
    this.state.discoveredAffinities[kind] = entry;
    const tried = (this.lore.tried[kind] ??= {});
    if (tried[dmg] !== mult) {
      tried[dmg] = mult;
      if (mult > 1) this.learnKind(kind);
      else this.persistLore();
    }
  }

  revealAllAffinitiesForKind(kind: EnemyKind): void {
    (this.state.discoveredAffinities ??= {})[kind] = fullAffinity(kind);
    this.learnKind(kind);
  }

  private recordRecentHeroDmg(dmg: number): void {
    if (dmg <= 0) return;
    const h = this.state.hero;
    if (!h.recentDmgLog || h.recentDmgLog.length === 0) h.recentDmgLog = [0, 0, 0, 0, 0];
    h.recentDmgLog[0] = (h.recentDmgLog[0] ?? 0) + dmg;
  }

  private activateArtifact(art: Item): boolean {
    if (this.folkCalm) return this.withFolk(() => this.activateArtifact(art));
    const h = this.state.hero;
    const maxCh = art.maxCharge ?? 1;
    const curCh = art.charge ?? 0;
    if (curCh < maxCh) {
      this.addLog(`${art.name} henüz dolmadı (${curCh}/${maxCh} · düşman yenerek veya yeni oda keşfederek doldur).`, 'warn');
      return false;
    }

    if (art.visual === 'art_chalice') {
      const recentSum = (h.recentDmgLog ?? []).reduce((a, b) => a + b, 0);
      if (recentSum <= 0) {
        this.addLog('Kan Kadehi boş — önce savaşta hasar ver (son 5 tur hasarının yarısını yeniler).', 'warn');
        return false;
      }
      art.charge = 0;
      const healAmt = Math.max(1, Math.round(recentSum * 0.5));
      const before = h.hp;
      h.hp = Math.min(h.maxHp, h.hp + healAmt);
      const gained = h.hp - before;
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), text: `+${gained} Can!` });
      this.addLog(`Kan Kadehi son 5 tur hasarından (+${gained} Can) yeniledi.`, 'good');
      this.endHeroTurn();
      return true;
    }

    art.charge = 0;

    if (art.visual === 'art_cloak') {
      // +1 compensates for endHeroTurn() decrementing at end of activation turn -> gives 3 FULL turns of invisibility!
      h.invisibleTurns = art.power + 1;
      h.cloakAmbushReady = true;
      this.emit({ type: 'cloak', phase: 'hero', x: h.x, y: h.y, text: 'Gölge (3 Tur)!' });
      this.addLog(`Gölge Pelerini aktif! ${art.power} tur görünmezsin — çıkarken ilk vuruşun Sürpriz Kritik sayılır.`, 'memory');
      this.endHeroTurn();
      return true;
    }
    if (art.visual === 'art_lantern') {
      h.lanternBoostTurns = art.power + 1;
      this.refreshVisionAndEchoes();
      // Reveal hidden traps & secret doors within radius 6!
      const f = this.state.floor;
      let revealed = 0;
      for (let dy = -6; dy <= 6; dy++) {
        for (let dx = -6; dx <= 6; dx++) {
          const tx = h.x + dx;
          const ty = h.y + dy;
          if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) continue;
          const tl = this.getTile(tx, ty);
          if (tl === Tile.TrapHidden) {
            this.setTile(tx, ty, Tile.TrapRevealed);
            this.emit({ type: 'trap_found', phase: 'hero', x: tx, y: ty, text: 'Tuzak!' });
            revealed++;
          } else if (tl === Tile.SecretDoor) {
            this.setTile(tx, ty, Tile.DoorClosed);
            this.emit({ type: 'trap_found', phase: 'hero', x: tx, y: ty, text: 'Gizli Kapı!' });
            revealed++;
          }
        }
      }
      // Slow/daze visible ghosts for 1 turn!
      let dazed = 0;
      for (const en of this.state.enemies) {
        if (en.hp <= 0 || !this.isVisible(en.x, en.y)) continue;
        if (en.kind === 'wraith' || en.kind === 'mirror_wraith' || en.kind === 'memory_echo') {
          en.chillTurns = Math.max(en.chillTurns ?? 0, 2);
          en.stunTurns = Math.max(en.stunTurns ?? 0, 1);
          this.emit({ type: 'stun', phase: 'hero', x: en.x, y: en.y, actorId: en.id, text: 'IŞIKLA YAVAŞLADI!' });
          dazed++;
        }
      }
      this.emit({ type: 'spark', phase: 'hero', x: h.x, y: h.y, text: '+3 Görüş!' });
      const extraNote = [revealed > 0 ? `${revealed} gizli şey açığa çıktı` : '', dazed > 0 ? `${dazed} hayalet yavaşladı` : ''].filter(Boolean).join(', ');
      this.addLog(`Parlak Fener yandı! ${art.power} tur +3 Görüş${extraNote ? ` (${extraNote})` : ''}.`, 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.6 Kemik Düdük: Son öldürdüğün canavar (Ölümsüz ve Yapı hariç!) 8 tur yanında savaşır!
    if (art.visual === 'art_whistle') {
      const lastKind = h.lastSlainAllyKind;
      if (!lastKind) {
        art.charge = maxCh;
        this.addLog('Kemik Düdük sessiz — önce Ölümsüz veya Yapı olmayan bir canavar yenmelisin!', 'warn');
        return false;
      }
      let sx = -1, sy = -1;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
        const tx = h.x + dx, ty = h.y + dy;
        if (tx >= 0 && ty >= 0 && tx < this.state.floor.width && ty < this.state.floor.height && isWalkableTile(this.getTile(tx, ty)) && !this.getEnemyAt(tx, ty)) {
          sx = tx; sy = ty; break;
        }
      }
      if (sx === -1) {
        art.charge = maxCh;
        this.addLog('Kemik Düdük için yanında boş bir kare yok!', 'warn');
        return false;
      }
      const ally = createEnemyForDepth(lastKind, Math.max(1, this.state.floor.depth), this.state.nextEntityId++, sx, sy);
      ally.name = `Dost ${ally.name}`;
      ally.allyTurns = art.power + 1;
      ally.state = 'hunting';
      ally.isBoss = false;
      ally.guaranteedDrop = undefined;
      this.state.enemies.push(ally);
      this.emit({ type: 'spark', phase: 'hero', x: sx, y: sy, text: 'DOST ÇAĞRILDI!' });
      this.addLog(`Kemik Düdük çaldı — ${ally.name} ${art.power} tur yanında savaşacak!`, 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.7 Çan Dili: Baktığın yönde çan çalar; 6 kare içindeki canavarlar oraya koşar!
    if (art.visual === 'art_bell') {
      const f = this.state.floor;
      const dirX = h.facing ?? 1;
      let bx = h.x, by = h.y;
      for (let step = 1; step <= 4; step++) {
        const nx = h.x + dirX * step;
        if (nx < 1 || nx >= f.width - 1 || !isWalkableTile(this.getTile(nx, by))) break;
        bx = nx;
      }
      let lured = 0;
      for (const en of this.state.enemies) {
        if (en.hp <= 0 || (en.allyTurns ?? 0) > 0 || en.kind === 'dummy') continue;
        if (Math.hypot(en.x - bx, en.y - by) <= 6.5) {
          en.state = 'hunting';
          en.lastSeenX = bx;
          en.lastSeenY = by;
          lured++;
        }
      }
      this.emit({ type: 'bell_ring', phase: 'hero', x: bx, y: by, text: 'ÇAN DİLİ!' });
      this.addLog(`Çan Dili yankılandı — ${lured} canavar o noktaya çekildi!`, 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.8 Köz Mangalı: Önündeki 3 kareye kızgın köz çatlağı & ateş açar!
    if (art.visual === 'art_brazier') {
      const f = this.state.floor;
      const dirX = h.facing ?? 1;
      let placed = 0;
      for (let step = 1; step <= 3; step++) {
        const tx = h.x + dirX * step;
        const ty = h.y;
        if (tx < 1 || tx >= f.width - 1) break;
        const tl = this.getTile(tx, ty);
        if (!isWalkableTile(tl) && tl !== Tile.DoorClosed) break;
        if (!isWaterMaterial(tl)) {
          (f.hazards ??= []).push({ x: tx, y: ty, kind: 'fire', turns: 3 });
          (f.emberVents ??= []).push({ x: tx, y: ty, timer: 2 });
          this.emit({ type: 'vent_burst', phase: 'hero', x: tx, y: ty });
          placed++;
        }
      }
      if (placed === 0) {
        art.charge = maxCh;
        this.addLog('Önünde köz çatlağı açılacak kuru zemin yok!', 'warn');
        return false;
      }
      this.addLog(`Köz Mangalı önündeki ${placed} kareye köz çatlağı açtı — üstünde kalma!`, 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.9 Ay Aynası: Sana gelen bir sonraki düşman büyüsünü sahibine geri döndürür!
    if (art.visual === 'art_mirror') {
      h.spellReflectTurns = (art.power ?? 6) + 1;
      this.emit({ type: 'spark', phase: 'hero', x: h.x, y: h.y, text: 'AY AYNASI!' });
      this.addLog('Ay Aynası parladı — sana gelen bir sonraki büyü sahibine geri dönecek!', 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.10 Örs Kalbi: 3 tur kıpırdayamazsın, +6 Koruma ve tüm vuruşlar Ezme sayılır!
    if (art.visual === 'art_anvil_heart') {
      h.rootTurns = Math.max(h.rootTurns ?? 0, art.power + 1);
      h.anvilHeartTurns = art.power + 1;
      this.emit({ type: 'spark', phase: 'hero', x: h.x, y: h.y, text: 'ÖRS KALBİ (+6K)!' });
      this.addLog('Örs Kalbi! 3 tur sabitlenirsin, +6 Koruma ve tüm vuruşların Ezme hasarı vurur!', 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.11 Tür Merceği: En yakındaki görünür canavarın tüm zaaflarını gösterir & ilk vuruş 1,5×!
    if (art.visual === 'art_lens') {
      const target = this.findNearestVisibleEnemyInRange(8);
      if (!target) {
        art.charge = maxCh;
        this.addLog('Tür Merceği için görüş alanında bir canavar olmalı!', 'warn');
        return false;
      }
      this.revealAllAffinitiesForKind(target.kind);
      target.lensMarked = true;
      this.emit({ type: 'spark', phase: 'hero', x: target.x, y: target.y, text: 'ZAAF İŞARETLENDİ!' });
      this.addLog(`Tür Merceği ${target.name} türünün tüm zaaflarını açığa çıkardı — ilk vuruşun 1,5× işleyecek!`, 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.12 Kırık Kum Saati: Katta 1 kez 3 tur önceki konumuna ve canına dönersin!
    if (art.visual === 'art_hourglass') {
      if (h.hourglassUsedDepth === this.state.floor.depth) {
        art.charge = maxCh;
        this.addLog('Kırık Kum Saati bu katta zaten kullanıldı!', 'warn');
        return false;
      }
      const hist = h.timeHistory ?? [];
      if (hist.length === 0) {
        art.charge = maxCh;
        this.addLog('Kırık Kum Saati için henüz yeterli zaman akmadı.', 'warn');
        return false;
      }
      const snap = hist[hist.length - 1];
      if (!isWalkableTile(this.getTile(snap.x, snap.y)) || this.getEnemyAt(snap.x, snap.y)) {
        // Fallback to closest safe tile around snap
        h.hp = Math.min(h.maxHp, Math.max(h.hp, snap.hp));
      } else {
        h.x = snap.x;
        h.y = snap.y;
        h.hp = Math.min(h.maxHp, snap.hp);
        h.mp = Math.min(this.getEffectiveMaxMp(), snap.mp);
      }
      h.hourglassUsedDepth = this.state.floor.depth;
      this.refreshVisionAndEchoes();
      this.emit({ type: 'cloak', phase: 'hero', x: h.x, y: h.y, text: 'ZAMAN GERİ SARILDI!' });
      this.addLog('Kırık Kum Saati zamanı 3 tur geri sardı!', 'memory');
      this.endHeroTurn();
      return true;
    }
    // 9.13 Hırsız Anahtarlığı: Yanındaki/altındaki kilitli sandığı anahtarsız açar (2× lanet ihtimali)!
    if (art.visual === 'art_lockpick') {
      const chest = this.state.groundItems.find(
        (it) => it.kind === 'chest' && (it.chestTier === 'gold' || it.chestTier === 'diamond') &&
          it.x !== undefined && it.y !== undefined && Math.max(Math.abs(it.x - h.x), Math.abs(it.y - h.y)) <= 1
      );
      if (!chest) {
        art.charge = maxCh;
        this.addLog('Hırsız Anahtarlığı için yanında kilitli bir Altın veya Elmas Sandık olmalı!', 'warn');
        return false;
      }
      this.openChest(chest, true);
      this.endHeroTurn();
      return true;
    }
    return false;
  }

  private consumeStackable(idx: number): void {
    const h = this.state.hero;
    const item = h.inventory[idx];
    if (item.qty && item.qty > 1) {
      item.qty--;
    } else {
      const id = item.id;
      h.inventory.splice(idx, 1);
      for (const page of h.quickPages) {
        for (let q = 0; q < 4; q++) if (page[q] === id) page[q] = null;
      }
    }
  }

  /**
   * Extended-reach attack: handles BOTH 2-tile Melee Polearms (Spears!) AND Ranged Bows!
   * Line-of-fire rule:
   *  - Bow/Ranged: walls/closed doors block; any monster in front intercepts the arrow and takes the hit!
   *  - Spear (2-tile reach): walls, closed doors, OR any monster in front blocks reaching the enemy behind!
   */
  tryRangedAttack(gx: number, gy: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return true;
    }
    const st = this.getHeroStats();
    if (st.range <= 1) return false;
    const aimedEnemy = this.getEnemyAt(gx, gy);
    if (!aimedEnemy || !this.isVisible(gx, gy)) return false;

    const cheb = Math.max(Math.abs(gx - h.x), Math.abs(gy - h.y));
    if (cheb === 0) return false;

    let actualTarget = aimedEnemy;

    if (st.isRanged) {
      if (Math.hypot(gx - h.x, gy - h.y) > st.range + 0.5) return false;
      const line = this.traceLineTiles(h.x, h.y, gx, gy);
      for (let i = 0; i < line.length - 1; i++) {
        const pt = line[i];
        const t = this.getTile(pt.x, pt.y);
        if (!isWalkableTile(t) || t === Tile.DoorClosed) {
          this.addLog('Atış yolu kapalı!', 'warn');
          return false;
        }
        const blocker = this.getEnemyAt(pt.x, pt.y);
        if (blocker) {
          actualTarget = blocker;
          this.addLog(`${blocker.name} önü kapattı — ok ona gitti!`, 'warn');
          break;
        }
      }
    } else {
      // Melee reach weapon (Spear: range 2 -> cannot strike past walls, closed doors, OR another monster in front!)
      if (cheb > st.range) return false;
      if (cheb === 2) {
        const line = this.traceLineTiles(h.x, h.y, gx, gy);
        for (let i = 0; i < line.length - 1; i++) {
          const pt = line[i];
          const midTile = this.getTile(pt.x, pt.y);
          if (!isWalkableTile(midTile) || midTile === Tile.DoorClosed) {
            this.addLog('Önündeki duvar mızrağı engelliyor!', 'warn');
            return false;
          }
          const blocker = this.getEnemyAt(pt.x, pt.y);
          if (blocker) {
            this.addLog(`Önünde ${blocker.name} var — arkadaki hedefe mızrak ulaşmıyor!`, 'warn');
            return false;
          }
        }
      }
    }

    if (st.isRanged) actualTarget = this.lodeFor(actualTarget.x, actualTarget.y, actualTarget) ?? actualTarget;
    if (actualTarget.x !== h.x) h.facing = actualTarget.x > h.x ? 1 : -1;
    this.heroAttack(actualTarget, st.isRanged);
    this.endHeroTurn(true);
    return true;
  }

  private closeEmptyOpenDoors(): void {
    const f = this.state.floor;
    const h = this.state.hero;
    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        if (f.tiles[y * f.width + x] !== Tile.DoorOpen) continue;
        if (h.x === x && h.y === y) continue;
        if (this.getEnemyAt(x, y)) continue;
        f.tiles[y * f.width + x] = Tile.DoorClosed;
      }
    }
  }

  stepToward(tx: number, ty: number, useSpeedStep = false): { acted: boolean; stopAutoWalk: boolean; openedSmelter?: number; openedForge?: boolean; openedArmory?: boolean; openedMerchant?: boolean; openedMaster?: boolean; openedBasin?: boolean; openedClan?: ClanId } {
    if (!this.state.alive) return { acted: false, stopAutoWalk: true };
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      if (h.weaponChannel) h.weaponChannel = undefined;
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }
    if ((h.stunTurns ?? 0) > 0) {
      if (h.weaponChannel) h.weaponChannel = undefined;
      this.addLog(`Sersem haldesin! Hareket edemiyorsun (${h.stunTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }
    let dx = Math.sign(tx - h.x);
    let dy = Math.sign(ty - h.y);
    if (dx === 0 && dy === 0) {
      this.waitTurn();
      return { acted: true, stopAutoWalk: true };
    }

    // Disorient Weapon Curse (Yön Şaşırtma): 4 turns of stepping in a random direction OTHER than intended!
    if ((h.confusedTurns ?? 0) > 0 && !this.getEnemyAt(h.x + dx, h.y + dy)) {
      const allDirs: Array<[number, number]> = [
        [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1],
      ];
      const dirs = allDirs.filter(([ax, ay]) => !(ax === dx && ay === dy));
      const walkableDirs = dirs.filter(([ax, ay]) => {
        const nt = this.getTile(h.x + ax, h.y + ay);
        return isWalkableTile(nt) && !this.getEnemyAt(h.x + ax, h.y + ay);
      });
      if (walkableDirs.length > 0) {
        const picked = walkableDirs[Math.floor(Math.random() * walkableDirs.length)];
        dx = picked[0];
        dy = picked[1];
        this.addLog('Yön Şaşırtma! İstediğin yönün aksine savruldun!', 'warn');
      }
    }

    const nx = h.x + dx;
    const ny = h.y + dy;
    if (dx !== 0) h.facing = dx > 0 ? 1 : -1;

    if (h.casting) {
      return { acted: false, stopAutoWalk: true };
    }
    const targetEnemy = this.getEnemyAt(nx, ny);
    if (targetEnemy) {
      if (this.isHeroAlly(targetEnemy)) {
        // Swap places cleanly with our dominated ally or summoned shadow servant!
        const ox = h.x;
        const oy = h.y;
        h.x = nx;
        h.y = ny;
        targetEnemy.x = ox;
        targetEnemy.y = oy;
        this.refreshVisionAndEchoes();
        this.emit({ type: 'hero_step', phase: 'hero', fromX: ox, fromY: oy, x: h.x, y: h.y, surface: 'stone' });
        this.endHeroTurn(false);
        return { acted: true, stopAutoWalk: false };
      }
      if (h.weaponChannel) {
        const hitAny = this.executeWhirlwindSpin();
        this.endHeroTurn(hitAny);
        return { acted: true, stopAutoWalk: true };
      }
      this.heroAttack(targetEnemy, false);
      this.endHeroTurn(true);
      return { acted: true, stopAutoWalk: true };
    }

    // 7.1 Stepping onto / tapping the Traveling Merchant opens the Shop!
    const merch = this.state.floor.merchant;
    if (merch && merch.x === nx && merch.y === ny) {
      return { acted: true, stopAutoWalk: true, openedMerchant: true };
    }

    // Stepping onto / tapping the Weapon Master opens the Weapon Master Hut dialog!
    const master = this.state.floor.weaponMaster;
    if (master && master.x === nx && master.y === ny) {
      return { acted: true, stopAutoWalk: true, openedMaster: true };
    }

    // Vines Curse Root: cannot walk while rooted (struggling spends 1 turn to break free!)
    if ((h.rootTurns ?? 0) > 0) {
      this.addLog('Ayağın tutulu — kurtulmaya çalıştın!', 'warn');
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }

    const groundItem = this.getItemAt(nx, ny);
    if (groundItem && groundItem.kind === 'chest') {
      const opened = this.openChest(groundItem);
      if (!opened) return { acted: false, stopAutoWalk: true };
      this.endHeroTurn();
      return { acted: true, stopAutoWalk: true };
    }

    // 10. Aşama: 9 Yeni Oda Türü Etkileşimli Nesne Tetiklemesi!
    const clanProp = (this.state.floor.roomProps ?? []).find((p) => p.clan && p.x === nx && p.y === ny);
    if (clanProp?.kind === 'clan_envoy') return { acted: true, stopAutoWalk: true, openedClan: clanProp.clan };
    if (clanProp) {
      const done = this.useClanProp(clanProp);
      if (done) this.endHeroTurn();
      return { acted: done, stopAutoWalk: true };
    }
    const propAtTarget = this.propInWay(nx, ny);
    if (propAtTarget?.kind === 'smelter') return { acted: true, stopAutoWalk: true, openedSmelter: propAtTarget.id };
    if (propAtTarget) {
      const interacted = this.interactRoomProp(propAtTarget);
      if (interacted) {
        this.endHeroTurn();
        return { acted: true, stopAutoWalk: true };
      }
      return { acted: false, stopAutoWalk: true };
    }

    if (this.floorRule() === 'dark' && this.touchTorches(nx, ny, true, true)) {
      if (nx !== h.x) h.facing = nx > h.x ? 1 : -1;
      this.endHeroTurn();
      return { acted: true, stopAutoWalk: true };
    }

    if (this.webAt(nx, ny) && !this.isFloating() && this.getHeroStats().dmgType === 'slash' && this.getItemById(h.equipment.weapon)) {
      this.dropWeb(nx, ny);
      this.emit({ type: 'web_cut', phase: 'hero', x: nx, y: ny, fromX: h.x, fromY: h.y });
      this.addLog('Ağı kesip yolu açtın.', 'good');
      this.endHeroTurn();
      return { acted: true, stopAutoWalk: true };
    }

    const tile = this.getTile(nx, ny);
    // Smashable Frozen Door (2-3 weapon hits to shatter open!)
    if (tile === Tile.DoorFrozen) {
      const f = this.state.floor;
      if (!f.doorHp) f.doorHp = {};
      const key = `${nx},${ny}`;
      const st = this.getHeroStats();
      const dmg = Math.max(2, st.dmg);
      const curHp = (f.doorHp[key] ?? Math.max(12, 10 + f.depth * 2)) - dmg;
      this.emitNoise(nx, ny, 5);
      if (curHp <= 0) {
        delete f.doorHp[key];
        this.setTile(nx, ny, Tile.Floor);
        this.setDecal(nx, ny, 'ice_shards');
        this.emit({
          type: 'hero_attack', phase: 'hero',
          x: nx, y: ny, fromX: h.x, fromY: h.y, targetX: nx, targetY: ny,
          dmgType: st.dmgType, value: dmg, text: `-${dmg}`,
        });
        this.emit({ type: 'ice_shatter', phase: 'hero', x: nx, y: ny });
        this.addLog('Donmuş kapıyı parçalayarak açtın!', 'memory');
      } else {
        f.doorHp[key] = curHp;
        this.emit({
          type: 'hero_attack', phase: 'hero',
          x: nx, y: ny, fromX: h.x, fromY: h.y, targetX: nx, targetY: ny,
          dmgType: st.dmgType, value: dmg, text: `-${dmg}`,
        });
        this.addLog(`Donmuş kapıya vurdun (-${dmg} · Kalan buz: ${curHp}).`, 'info');
      }
      this.endHeroTurn(true);
      return { acted: true, stopAutoWalk: true };
    }
    if (tile === Tile.DoorLocked) {
      this.unlockDoor(nx, ny);
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }
    if (tile === Tile.Rubble) {
      const b = this.blockAt(nx, ny), st = this.getHeroStats();
      if (b) b.hp -= h.golemForm ? b.max : Math.max(6, st.dmg);
      if (!b || b.hp <= 0) {
        this.setTile(nx, ny, b?.under ?? Tile.Floor);
        this.emit({ type: 'rubble_clear', phase: 'hero', x: nx, y: ny, fromX: h.x, fromY: h.y });
      } else {
        this.emit({ type: 'door_bash', phase: 'hero', x: nx, y: ny, fromX: h.x, fromY: h.y, left: b.hp / b.max });
      }
      this.emitNoise(nx, ny, 5);
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }
    const floating = this.isFloating();
    if (tile === Tile.Chasm && !floating && !(this.trialAt(nx, ny) && isInsideVault(this.trialAt(nx, ny)!, h.x, h.y))) {
      const ask = `${this.state.floor.depth}:${nx},${ny}:${this.state.turn}`;
      if (this.pitAsk !== ask) {
        this.pitAsk = ask;
        if (this.trialAt(nx, ny)) this.bumpGate(tile, nx, ny);
        this.addLog('Aşağısı karanlık. Atlamak için bir daha dokun: alt kata düşersin, canın yanar.', 'warn');
        return { acted: false, stopAutoWalk: true };
      }
      this.pitAsk = '';
      this.emit({ type: 'pit_leap', phase: 'hero', fromX: h.x, fromY: h.y, x: nx, y: ny });
      h.x = nx;
      h.y = ny;
      this.fallIfOverChasm();
      return { acted: true, stopAutoWalk: true };
    }
    if (tile === Tile.Barricade || tile === Tile.FlameGate || tile === Tile.IronGate || tile === Tile.EyeGate || ((tile === Tile.Chasm || tile === Tile.DeepWater) && !floating)) {
      if (!this.bumpGate(tile, nx, ny)) return { acted: false, stopAutoWalk: true };
      this.endHeroTurn();
      return { acted: true, stopAutoWalk: true };
    }
    // Solid Forge Anvil: interact when adjacent (NEVER walkable, even after its charges are spent!)
    if (tile === Tile.ForgeAnvil) {
      if (this.state.floor.forgeCharges > 0) {
        return { acted: true, stopAutoWalk: true, openedForge: true };
      }
      this.addLog('Bu bileme örsünün enerjisi tükendi.', 'info');
      return { acted: false, stopAutoWalk: true };
    }
    if (tile === Tile.CoatBasin) {
      if (this.getAdjacentBasin()) return { acted: true, stopAutoWalk: true, openedBasin: true };
      this.addLog('Burada silahına işleyecek bir şey kalmadı.', 'info');
      return { acted: false, stopAutoWalk: true };
    }
    // Solid Armory Bench: armor reinforcement ONLY (NEVER walkable!)
    if (tile === Tile.ArmorBench) {
      if ((this.state.floor.armoryCharges ?? 0) > 0) {
        return { acted: true, stopAutoWalk: true, openedArmory: true };
      }
      this.addLog('Bu sağlamlaştırma tezgâhının enerjisi tükendi.', 'info');
      return { acted: false, stopAutoWalk: true };
    }
    // Armory Thematic Props (Armor Rack, Riveted Crate, Shield Stand): inspect for hidden Armor Kit (30%) OR risk triggering FULL-ROOM SPIKE TRAP!
    if (tile === Tile.ArmorRack || tile === Tile.ArmoryCrate || tile === Tile.ArmoryShields) {
      const f = this.state.floor;
      const key = `${nx},${ny}`;
      const propName =
        tile === Tile.ArmoryCrate ? 'Zırh sandığı' :
        tile === Tile.ArmoryShields ? 'Kalkan standı' : 'Zırh askısı';
      this.setTile(nx, ny, Tile.ArmorRackEmpty);
      const trapIdx = (f.trappedRacks ?? []).indexOf(key);
      const isTrapped = trapIdx !== -1;
      const hasKit = f.rackKitPos === key;
      if (isTrapped) {
        f.trappedRacks.splice(trapIdx, 1);
        this.addLog(`${propName} içindeki gizli mekanizma tetiklendi! Odanın tüm zemini dikenlerle kaplandı!`, 'danger');
        this.triggerArmoryRoomSpikes(nx, ny);
      }
      if (this.state.alive && hasKit) {
        f.rackKitPos = null;
        const kit: Item = {
          id: this.state.nextEntityId++, kind: 'armorkit', visual: 'armorkit_fine', name: 'Sağlamlaştırma Seti',
          desc: 'Bir zırhın korumasını +1 artırır (en fazla +2).',
          power: 1, qty: 1, rarity: 'rare',
        };
        this.addLog(`${propName} içinden ${kit.name} buldun!`, 'memory');
        this.emit({ type: 'pickup', phase: 'hero', x: nx, y: ny, itemVisual: kit.visual, text: kit.name });
        this.addToInventoryOrDrop(kit, h.x, h.y);
      } else if (!isTrapped) {
        this.addLog(`${propName} incelendi — içinde işe yarar bir set yoktu.`, 'info');
      }
      this.endHeroTurn();
      return { acted: true, stopAutoWalk: true };
    }
    if (tile === Tile.ArmorRackEmpty) {
      this.addLog('Bu eşya zaten incelendi.', 'info');
      return { acted: false, stopAutoWalk: true };
    }
    // Allow player to test/probe inert Forge Statues by attacking them!
    if (tile === Tile.StatueInert) {
      this.emit({
        type: 'hero_attack', phase: 'hero',
        x: nx, y: ny, fromX: h.x, fromY: h.y, targetX: nx, targetY: ny,
        dmgType: this.getHeroStats().dmgType, value: 0, physImmune: true, text: 'TAŞ HEYKEL',
      });
      this.addLog('Sadece soğuk bir taş heykel — kıpırdamadı.', 'info');
      this.endHeroTurn();
      return { acted: true, stopAutoWalk: true };
    }
    if (!isWalkableTile(tile) && !(floating && (tile === Tile.Chasm || tile === Tile.DeepWater))) return { acted: false, stopAutoWalk: true };
    if (dx !== 0 && dy !== 0) {
      if (!isAiry(this.getTile(h.x + dx, h.y)) && !isAiry(this.getTile(h.x, h.y + dy))) {
        return { acted: false, stopAutoWalk: true };
      }
    }

    const hadEnemyVisibleBefore = this.hasVisibleEnemy();

    // #30 Kestirme kapı (One-Way Shortcut Door): yalnızca arka tarafından açılır!
    const jam = this.jammedDoor(nx, ny);
    if (jam) {
      if (jam.tried && this.canChopDoor()) {
        if (this.chopDoor(nx, ny) <= 0) {
          this.setTile(nx, ny, Tile.Floor);
          this.emit({ type: 'door_break', phase: 'hero', x: nx, y: ny, fromX: h.x, fromY: h.y });
          this.addLog('Tıkanmış kapıyı kırıp yolu açtın. Sesi uzağa gitti.', 'good');
          this.refreshVisionAndEchoes();
        }
        this.endHeroTurn();
        return { acted: true, stopAutoWalk: true };
      }
      jam.tried = true;
      const burning = this.getHazardAt(nx, ny)?.kind === 'fire';
      this.emit({ type: 'door_locked', phase: 'hero', x: h.x, y: h.y, targetX: nx, targetY: ny, text: burning ? 'Kapı yanıyor!' : 'Tıkanmış olmalı...' });
      this.addLog(burning ? 'Kapı yanıyor, birazdan çöker.'
        : this.canChopDoor() ? 'Kapı arkadan sürgülenmiş. Bir daha dokun, kırmaya başla.'
        : 'Kapı arkadan sürgülenmiş. Baltayla kırılır, ateşle yanar.', 'warn');
      return { acted: false, stopAutoWalk: true };
    }
    // Yol bulucu kapıya çaprazdan da girer: sürgünün tarafında olmak yeter
    const bolt = tile === Tile.DoorClosed && (this.state.floor.oneWayDoors ?? []).find((d) => !d.unlocked && d.x === nx && d.y === ny);
    if (bolt) {
      bolt.unlocked = true;
      if (this.state.floor.doorHp) delete this.state.floor.doorHp[`${nx},${ny}`];
      this.emit({ type: 'spark', phase: 'hero', x: nx, y: ny, text: 'KESTİRME AÇILDI!' });
      this.addLog('Kestirme kapının demir sürgüsünü çektin — kalıcı kısayol açıldı!', 'good');
    }

    if (tile === Tile.DoorClosed) {
      this.setTile(nx, ny, Tile.DoorOpen);
      this.emit({ type: 'door', phase: 'hero', x: nx, y: ny });
      this.addLog('Kapı aralandı.', 'info');
      this.emitNoise(nx, ny, 4);
    }

    const prevX = h.x;
    const prevY = h.y;
    h.x = nx;
    h.y = ny;

    // Trample tall grass permanently on step so sight opens past it — and check for hidden keys!
    let foundGrassKey = false;
    if (this.getTile(h.x, h.y) === Tile.Grass) {
      this.setTile(h.x, h.y, Tile.GrassTrampled);
      const gk = `${h.x},${h.y}`;
      const f = this.state.floor;
      if ((f.herbs ?? 0) < HERBS_PER_FLOOR && this.getGameMode() === 'dungeon' && Math.random() < HERB_CHANCE) {
        f.herbs = (f.herbs ?? 0) + 1;
        this.state.groundItems.push(createFoodItem(this.state.nextEntityId++, 'herb', 1, h.x, h.y));
      }
      const hiddenTier = f.grassHiddenKeys?.[gk];
      if (hiddenTier) {
        delete f.grassHiddenKeys[gk];
        const keyItem = createKeyItem(this.state.nextEntityId++, hiddenTier);
        this.addLog(`Çimenlerin arasından ${keyItem.name} çıktı!`, 'memory');
        this.emit({ type: 'pickup', phase: 'hero', x: h.x, y: h.y, itemVisual: keyItem.visual, text: keyItem.name });
        this.addToInventoryOrDrop(keyItem, h.x, h.y);
        foundGrassKey = true;
      }
    }

    // Automatically close any open door the hero just stepped off!
    this.closeEmptyOpenDoors();
    const isEncumberedNow = this.getHeroStats().encumbered;
    if ((h.emberWalk ?? 0) > 0 && this.getTile(prevX, prevY) !== Tile.StairsDown) this.addOrRefreshHazard(prevX, prevY, 'fire', 4, { power: this.emberPower() });
    const didSpeedStep = useSpeedStep && h.speed > 0 && !isEncumberedNow;
    if (useSpeedStep && h.speed > 0 && isEncumberedNow) {
      this.addLog('Aşırı yük! Hız Adımı (SP) kilitli — yükünü azalt veya Güç artır.', 'warn');
    }
    if (didSpeedStep) h.speed--;
    const run = h.run;
    h.run = { dx, dy, n: run && run.dx === dx && run.dy === dy && this.state.turn - run.turn <= 1 ? run.n + 1 : 1, turn: this.state.turn };

    const stStep = this.getHeroStats();
    const surface = isWaterMaterial(tile) ? 'water' : (tile === Tile.Grass || tile === Tile.GrassTrampled || tile === Tile.Meadow) ? 'grass' : 'stone';
    this.emit({
      type: 'hero_step', phase: 'hero', x: h.x, y: h.y, fromX: prevX, fromY: prevY,
      surface, speedStep: didSpeedStep, loudStep: stStep.hasLoudStepsCurse,
      hushStep: this.hasTrait('wallwalk') && stStep.noiseRange <= 0 && this.hugsWall() ? true : undefined,
    });

    let stopAutoWalk = foundGrassKey;
    let openedForge = false;

    // Gear Curse: VINES (Sarmaşıklar) — 1% chance per step to root hero for 1 turn with vine SFX + screen shake!
    const hasVinesCurse = this.getEquippedItems().some((it) => it.kind !== 'weapon' && it.cursed && it.curseId === 'vines');
    if (hasVinesCurse && Math.random() < 0.01) {
      h.rootTurns = Math.max(h.rootTurns ?? 0, 1);
      this.emit({ type: 'vine_root', phase: 'hero', x: h.x, y: h.y, text: 'SARMAŞIK!' });
      this.addLog('Sarmaşık Laneti! Yerden fışkıran sarmaşıklar ayaklarını 1 tur kilitledi!', 'danger');
      stopAutoWalk = true;
    }

    // SLIPPERY FROZEN WATER: stepping on frozen water builds iceStreak & increasing chance to slide uncontrollably!
    if (tile === Tile.FrozenWater && !floating) {
      h.iceStreak = (h.iceStreak ?? 0) + 1;
      const slideChance = Math.min(0.92, 0.05 + h.iceStreak * 0.25); // 30% -> 55% -> 80% -> 92%!
      if (Math.random() < slideChance) {
        const slideStartX = h.x;
        const slideStartY = h.y;
        let slX = h.x;
        let slY = h.y;
        for (let step = 0; step < 12; step++) {
          const cx = slX + dx;
          const cy = slY + dy;
          const ct = this.getTile(cx, cy);
          if (ct === Tile.Chasm) { slX = cx; slY = cy; break; }
          if (!isWalkableTile(ct) || ct === Tile.DoorClosed || this.getEnemyAt(cx, cy)) break;
          if (dx !== 0 && dy !== 0 && !isWalkableTile(this.getTile(slX + dx, slY)) && !isWalkableTile(this.getTile(slX, slY + dy))) break;
          slX = cx;
          slY = cy;
          if (ct === Tile.Grass) this.setTile(slX, slY, Tile.GrassTrampled);
          if (ct !== Tile.FrozenWater) {
            h.iceStreak = 0;
            break;
          }
          h.iceStreak++;
        }
        if (slX !== slideStartX || slY !== slideStartY) {
          h.x = slX;
          h.y = slY;
          this.emit({ type: 'ice_slide', phase: 'hero', fromX: slideStartX, fromY: slideStartY, x: slX, y: slY, text: 'KAYDIN!' });
          this.addLog('Donmuş suda kontrolü kaybedip kaydın!', 'warn');
          stopAutoWalk = true;
        }
      }
    } else {
      h.iceStreak = 0;
    }
    if (!floating && this.filmAt(h.x, h.y, 'oil') && Math.random() < 0.4) {
      const sx = h.x + dx, sy = h.y + dy;
      if ((this.canPassStep(h.x, h.y, sx, sy) || this.getTile(sx, sy) === Tile.Chasm) && !this.getEnemyAt(sx, sy) && this.getItemAt(sx, sy)?.kind !== 'chest') {
        this.emit({ type: 'ice_slide', phase: 'hero', fromX: h.x, fromY: h.y, x: sx, y: sy, film: 'oil' });
        this.addLog('Yağda ayağın kaydı!', 'warn');
        h.x = sx;
        h.y = sy;
        stopAutoWalk = true;
      }
    }

    if (this.webAt(h.x, h.y)) { this.webHero(1); stopAutoWalk = true; }

    // Çöken Zemin: sağlam çatlak taşa basınca çökme sayacı başlar (ağır yükte 1 tur, normalde 2 tur)!
    const crumbleHere = (this.state.floor.roomProps ?? []).find((p) => p.kind === 'crumble' && p.x === h.x && p.y === h.y);
    if (crumbleHere && crumbleHere.crumbleTimer === 0 && !floating) {
      const heavy = this.getHeroStats().encumbered || this.getHeroStats().weight >= 14;
      // Bu adımın turu da sayılır: ağır yüklü hemen çekilmeli, hafif olan bir tur oyalanabilir
      this.crackTile(h.x, h.y, heavy ? 2 : 3);
      this.addLog(heavy ? 'Altındaki taş ağırlığınla çatırdadı. Hemen çekil!' : 'Altındaki taş çatırdadı, birazdan kopacak!', 'warn');
    }

    // Footstep noise emission (matches hero's Gürültü stat in tiles: Stone +0, Water +1, Grass/Meadow -1, +5 if Loud Steps curse!)
    if (h.invisibleTurns <= 0 && !floating) {
      const stNow = this.getHeroStats();
      const tileMod = isWaterMaterial(tile) ? 1 : (tile === Tile.Grass || tile === Tile.GrassTrampled || tile === Tile.Meadow) ? -1 : 0;
      const rawStepNoise = stNow.noiseRange <= 0 && this.hasTrait('wallwalk') && this.hugsWall() ? 0 : Math.max(0, stNow.noiseRange + tileMod);
      const noiseRadius = didSpeedStep ? Math.min(1, rawStepNoise) : rawStepNoise;
      if (noiseRadius > 0) this.emitNoise(h.x, h.y, noiseRadius);
    }

    const trapfoot = this.hasTrait('trapfoot');
    if (trapfoot) this.senseTraps();
    this.takeBreath();
    const steppedTile = this.getTile(h.x, h.y);
    if (trapfoot && steppedTile === Tile.TrapRevealed && !floating) this.fireTrait('trapfoot');
    else if ((steppedTile === Tile.TrapHidden || steppedTile === Tile.TrapRevealed) && !floating) {
      this.setTile(h.x, h.y, Tile.TrapTriggered);
      const dmg = randInt(2, 4) + this.state.floor.depth;
      this.applyPhysicalDamageToHero(dmg, 'pierce', 'Gizli Diken Tuzağı', true);
      this.emit({ type: 'trap', phase: 'hero', x: h.x, y: h.y, value: dmg });
      stopAutoWalk = true;
    }

    // Armory hidden floor pressure plate -> covers ENTIRE Armory room in animated steel spikes (2 turns · 10+10 = 20 dmg)!
    const stepKey = `${h.x},${h.y}`;
    const plateIdx = (this.state.floor.armoryTriggerPlates ?? []).indexOf(stepKey);
    if (plateIdx !== -1 && this.state.alive && !floating && trapfoot) this.fireTrait('trapfoot');
    else if (plateIdx !== -1 && this.state.alive && !floating) {
      this.state.floor.armoryTriggerPlates.splice(plateIdx, 1);
      this.addLog('Gizli basamağa bastın! Odanın tüm zemini dikenlerle kaplandı!', 'danger');
      this.triggerArmoryRoomSpikes(h.x, h.y);
      stopAutoWalk = true;
    }

    // Normal dungeon items on the tile are picked up immediately on step!
    // Dropped / showcase items (droppedByHero) stay on the tile so the pickup square above Bag lets you take them.
    const normalItemsHere = this.state.groundItems.filter(
      (it) => it.kind !== 'chest' && !it.droppedByHero && it.x === h.x && it.y === h.y
    );
    for (const it of normalItemsHere) {
      this.pickupItem(it);
      stopAutoWalk = true;
    }
    const showcaseHere = this.state.groundItems.filter(
      (it) => it.kind !== 'chest' && it.droppedByHero && it.x === h.x && it.y === h.y
    );
    if (showcaseHere.length > 0 && normalItemsHere.length === 0) {
      const top = showcaseHere[showcaseHere.length - 1];
      this.addLog(`Yerde: ${this.getItemDisplayName(top)} (Al: G / sağ alt kutu)`, 'info');
    }

    // Room-entry discovery hook: charges equipped artifacts (+1) & logs special room intro!
    const fl = this.state.floor;
    let currentRoomId: number | undefined;
    for (const rm of fl.rooms ?? []) {
      if (h.x >= rm.x && h.x < rm.x + rm.w && h.y >= rm.y && h.y < rm.y + rm.h) {
        currentRoomId = rm.id;
        if (!rm.entered) {
          rm.entered = true;
          if (rm.roomType !== 'start') {
            this.rechargeArtifacts(1);
          }
          // Sessiz Kütüphane: gürültün yüksekse (> 3) uyuyan bekçiler anında uyanır!
          if (rm.roomType === 'silent_library' && this.getHeroStats().noiseRange > 3) {
            for (const en of this.state.enemies) {
              if (en.hp > 0 && en.x >= rm.x && en.x < rm.x + rm.w && en.y >= rm.y && en.y < rm.y + rm.h) {
                en.state = 'hunting';
                en.lastSeenX = h.x;
                en.lastSeenY = h.y;
              }
            }
            this.addLog('Gürültülü adımların kütüphane bekçilerini uyandırdı!', 'danger');
          }
          const rdef = ROOM_REGISTRY[rm.roomType];
          if (rdef?.entryLog) {
            this.addLog(rdef.entryLog, rdef.entryTone ?? 'memory');
            stopAutoWalk = true;
          }
        }
      }
    }

    // #28 Değişen kat (Hatıra Sarayı): başka bir odaya geçince geride bıraktığın oda yeni bir hatıraya dönüşür!
    if (fl.layoutId === 'shifting' && currentRoomId !== undefined && fl.lastRoomId !== undefined && currentRoomId !== fl.lastRoomId) {
      const prevRm = (fl.rooms ?? []).find((r) => r.id === fl.lastRoomId);
      if (prevRm && prevRm.roomType !== 'start' && prevRm.roomType !== 'exit' && Math.random() < 0.55) {
        const themes: Array<'water' | 'grass' | 'carpet' | 'forge'> = ['water', 'grass', 'carpet', 'forge'];
        const chosen = themes[Math.floor(Math.random() * themes.length)];
        let changed = 0;
        for (let ry = prevRm.y + 1; ry < prevRm.y + prevRm.h - 1; ry++) {
          for (let rx = prevRm.x + 1; rx < prevRm.x + prevRm.w - 1; rx++) {
            const ct = this.getTile(rx, ry);
            if (ct !== Tile.Floor && ct !== Tile.Water && ct !== Tile.Grass && ct !== Tile.GrassTrampled && ct !== Tile.CarpetRed && ct !== Tile.ForgeFloor) continue;
            if (this.getEnemyAt(rx, ry) || this.getItemAt(rx, ry)) continue;
            if (Math.random() < 0.32) {
              const nt = chosen === 'water' ? Tile.Water : chosen === 'grass' ? Tile.Grass : chosen === 'carpet' ? Tile.CarpetRed : Tile.ForgeFloor;
              this.setTile(rx, ry, nt);
              changed++;
            } else if (ct !== Tile.Floor && Math.random() < 0.45) {
              this.setTile(rx, ry, Tile.Floor);
            }
          }
        }
        if (changed > 0) {
          this.addLog('Arkanı döndüğünde geride bıraktığın oda başka bir hatıraya dönüştü...', 'memory');
        }
      }
      fl.lastRoomId = currentRoomId;
    } else if (currentRoomId !== undefined) {
      fl.lastRoomId = currentRoomId;
    }

    if (steppedTile === Tile.StairsDown) {
      const onAlt = !!(fl.altStairs && h.x === fl.altStairs.x && h.y === fl.altStairs.y);
      this.addLog(
        onAlt
          ? 'Tehlikeli Merdiven! Buradan inersen sonraki kat daha zorlu ama daha zengin ganimetli olur.'
          : 'Alt kata inen merdiven! İnmek için düğmeye dokun.',
        onAlt ? 'memory' : 'good'
      );
      stopAutoWalk = true;
    }

    // Sword Channeling (Kasırga Dönüşü): moving 1 tile during whirlwind automatically spins and damages all adjacent foes!
    let channelHit = false;
    if (h.weaponChannel && !didSpeedStep) {
      channelHit = this.executeWhirlwindSpin();
      stopAutoWalk = true;
    }

    // Speed-step does NOT advance enemy turn! (RF3: normal movement is always 1 turn; Encumbrance locks SP & penalizes Spell Power!)
    if (didSpeedStep) {
      this.refreshVisionAndEchoes();
      for (const t of this.state.floor.trials ?? []) if (t.id === 'eye') this.watchEye(t);
      this.stepTrials();
      saveGame(this.state);
      this.addLog(`Hız Adımı! (Kalan Hız: ${h.speed}/${h.maxSpeed})`, 'memory');
    } else {
      this.endHeroTurn(channelHit);
      if (isEncumberedNow && this.state.alive) {
        h.heavySteps = (h.heavySteps ?? 0) + 1;
        if (h.heavySteps >= OVERLOAD_STEP_LAG) {
          h.heavySteps = 0;
          if (this.hasVisibleEnemy()) this.addLog('Ağır yükün altında sendeledin — düşmanlar bir tur kazandı!', 'warn');
          this.endHeroTurn(false);
        }
      } else {
        h.heavySteps = 0;
      }
    }

    if (!hadEnemyVisibleBefore && this.hasVisibleEnemy()) stopAutoWalk = true;
    if (!this.state.alive) stopAutoWalk = true;

    return { acted: true, stopAutoWalk, openedForge };
  }

  /**
   * Free-Aim Ranged Firing: shoots toward ANY tile (gx, gy) up to weapon's range!
   *  - Hits the FIRST enemy or obstacle (wall, closed door, frozen door) along the line!
   *  - Returns { fired, hitEnemyId } so the UI knows whether to keep target-lock or reset targeting!
   */
  fireRangedWeaponAtTile(weaponId: number, gx: number, gy: number): { fired: boolean; hitEnemyId: number | null } {
    if (this.folkCalm) return this.withFolk(() => this.fireRangedWeaponAtTile(weaponId, gx, gy));
    if (!this.state.alive) return { fired: false, hitEnemyId: null };
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { fired: true, hitEnemyId: null };
    }
    const w = this.getItemById(weaponId);
    if (!w || w.kind !== 'weapon' || !w.ranged) return { fired: false, hitEnemyId: null };
    if (gx === h.x && gy === h.y) return { fired: false, hitEnemyId: null };

    if (h.equipment.weapon !== weaponId) {
      h.equipment.weapon = weaponId;
      this.recalcDerivedVitals(false);
    }

    const st = this.getHeroStats();
    const maxR = st.range;
    const line = this.traceLineTiles(h.x, h.y, gx, gy);
    if (line.length === 0) return { fired: false, hitEnemyId: null };

    if (gx !== h.x) h.facing = gx > h.x ? 1 : -1;

    let landX = h.x;
    let landY = h.y;
    let hitEnemy: Enemy | undefined;
    let hitWall = false;
    let hitFrozenDoor: { x: number; y: number } | null = null;

    for (const pt of line) {
      if (Math.hypot(pt.x - h.x, pt.y - h.y) > maxR + 0.5) break;
      const t = this.getTile(pt.x, pt.y);
      if (t === Tile.DoorFrozen) {
        landX = pt.x;
        landY = pt.y;
        hitFrozenDoor = { x: pt.x, y: pt.y };
        break;
      }
      if (!isWalkableTile(t) || t === Tile.DoorClosed) {
        landX = pt.x;
        landY = pt.y;
        hitWall = true;
        break;
      }
      landX = pt.x;
      landY = pt.y;
      const en = this.getEnemyAt(pt.x, pt.y);
      if (en) {
        hitEnemy = en;
        break;
      }
    }

    if (hitEnemy) {
      this.heroAttack(hitEnemy, true);
      this.emitNoise(hitEnemy.x, hitEnemy.y, 4);
      this.endHeroTurn(true);
      return { fired: true, hitEnemyId: hitEnemy.hp > 0 ? hitEnemy.id : null };
    }

    if (hitFrozenDoor) {
      const f = this.state.floor;
      if (!f.doorHp) f.doorHp = {};
      const key = `${hitFrozenDoor.x},${hitFrozenDoor.y}`;
      const dmg = Math.max(2, st.dmg);
      const curHp = (f.doorHp[key] ?? Math.max(12, 10 + f.depth * 2)) - dmg;
      this.emit({
        type: 'hero_attack', phase: 'hero',
        x: hitFrozenDoor.x, y: hitFrozenDoor.y, fromX: h.x, fromY: h.y,
        targetX: hitFrozenDoor.x, targetY: hitFrozenDoor.y,
        dmgType: st.dmgType, ranged: true, value: dmg, text: `-${dmg}`,
      });
      if (curHp <= 0) {
        delete f.doorHp[key];
        this.setTile(hitFrozenDoor.x, hitFrozenDoor.y, Tile.Floor);
        this.setDecal(hitFrozenDoor.x, hitFrozenDoor.y, 'ice_shards');
        this.emit({ type: 'ice_shatter', phase: 'hero', x: hitFrozenDoor.x, y: hitFrozenDoor.y });
        this.addLog('Okun donmuş kapıyı parçaladı!', 'memory');
      } else {
        f.doorHp[key] = curHp;
        this.addLog(`Ok donmuş kapıya saplandı (-${dmg} · Kalan buz: ${curHp}).`, 'info');
      }
      this.emitNoise(hitFrozenDoor.x, hitFrozenDoor.y, 4);
      this.endHeroTurn(true);
      return { fired: true, hitEnemyId: null };
    }

    // Fired at an obstacle (wall/closed door) or empty floor tile!
    this.emit({
      type: 'hero_attack', phase: 'hero',
      x: landX, y: landY, fromX: h.x, fromY: h.y, targetX: landX, targetY: landY,
      dmgType: st.dmgType, ranged: true, value: 0, physImmune: true, text: hitWall ? 'ENGEL' : undefined,
    });
    this.emitNoise(landX, landY, 4);
    this.addLog(hitWall ? 'Ok öndeki engele çarptı!' : 'Ok boş kareye saplandı.', 'info');
    this.endHeroTurn(false);
    return { fired: true, hitEnemyId: null };
  }

  fireRangedWeaponAt(weaponId: number, gx: number, gy: number): boolean {
    return this.fireRangedWeaponAtTile(weaponId, gx, gy).fired;
  }

  /**
   * Learns a spell permanently from a Spellbook item if the hero meets its INT requirement!
   */
  learnSpellbook(itemId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const item = h.inventory[idx];
    if (item.kind !== 'spellbook' || !item.spellElement) return false;

    if (item.isBlankBook) {
      this.addLog(`${item.name} henüz boş bir taslak kitap (büyü eklenmedi).`, 'warn');
      return false;
    }

    const req = item.intReq ?? 1;
    const st = this.getHeroStats();
    if (st.int < req) {
      this.addLog(`${item.spellName ?? item.name} büyüsünü öğrenmek için en az ${req} Zeka gerekli (Mevcut: ${st.int}).`, 'warn');
      return false;
    }

    const spellId = item.spellId ?? `${item.spellElement}_${item.bookTier ?? 1}`;
    const learned = this.getLearnedSpells();
    if (learned.some((s) => s.spellId === spellId)) {
      this.addLog(`${item.spellName ?? item.name} büyüsünü zaten biliyorsun!`, 'warn');
      return false;
    }
    const newSpell: LearnedSpell = {
      id: this.state.nextEntityId++,
      spellId,
      name: item.spellName ?? item.name,
      desc: item.desc,
      spellElement: item.spellElement,
      bookTier: item.bookTier ?? 1,
      visual: item.visual,
      dmg: item.dmg ?? 4,
      mpCost: item.mpCost ?? item.power ?? 4,
      range: item.range ?? 4,
      castTurns: item.castTurns,
      cooldown: item.cooldown,
      selfCast: item.selfCast,
      sealedMp: item.sealedMp,
    };
    learned.push(newSpell);

    // If the book was assigned on Quick Belt, seamlessly swap that Quick Belt slot to the learned spell!
    for (let p = 0; p < 3; p++) {
      for (let s = 0; s < 4; s++) {
        if (h.quickPages[p][s] === item.id) h.quickPages[p][s] = newSpell.id;
      }
    }
    this.consumeStackable(idx);

    this.emit({
      type: 'sharpen', phase: 'hero', x: h.x, y: h.y,
      itemVisual: newSpell.visual, text: `ÖĞRENİLDİ: ${newSpell.name}!`,
    });
    this.addLog(`Yeni büyü öğrendin: ${newSpell.name}! Çantadaki Büyüler sekmesinden kullanabilir veya kemere atayabilirsin.`, 'memory');
    this.grantMastery();
    this.endHeroTurn();
    return true;
  }

  /** Bir elementin üç büyüsünü de bilene dördüncüsü açılır; iki büyüsü olana eksik kitabı daha sık çıkar. */
  private grantMastery(): void {
    const h = this.state.hero, learned = this.getLearnedSpells();
    const tiers = (el: MagicElement) => new Set(learned.filter((s) => s.spellElement === el && s.bookTier < 4).map((s) => s.bookTier));
    for (const m of MASTERY_SPELLS) {
      if (tiers(m.spellElement).size < 3 || learned.some((s) => s.spellId === m.spellId)) continue;
      learned.push({ ...m, id: this.state.nextEntityId++ });
      this.emit({ type: 'spell_mastery', phase: 'hero', x: h.x, y: h.y, element: m.spellElement, spellId: m.spellId, text: `${m.name}!` });
      this.addLog(`Bu elementin üç büyüsünü de biliyorsun. ${m.name} kendiliğinden açıldı!`, 'memory');
    }
    const near = MASTERY_SPELLS.map((m) => m.spellElement).find((el) => tiers(el).size === 2);
    setWantedBook(near && { element: near, tier: ([3, 2, 1] as SpellBookTier[]).find((t) => !tiers(near).has(t))! });
  }

  private teleportHeroRandom(logMsg: string, tone: 'memory' | 'warn' | 'danger' = 'memory'): boolean {
    const h = this.state.hero;
    const f = this.state.floor;
    const spots: Array<{ x: number; y: number; dist: number }> = [];
    for (let y = 1; y < f.height - 1; y++) {
      for (let x = 1; x < f.width - 1; x++) {
        if (x === h.x && y === h.y) continue;
        const t = this.getTile(x, y);
        if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen || t === Tile.TrapHidden || t === Tile.TrapRevealed) continue;
        if (this.getEnemyAt(x, y)) continue;
        spots.push({ x, y, dist: Math.hypot(x - h.x, y - h.y) });
      }
    }
    const farSpots = spots.filter((s) => s.dist >= 5);
    const pool = farSpots.length > 0 ? farSpots : spots;
    if (pool.length === 0) return false;
    const dst = pool[Math.floor(Math.random() * pool.length)];
    h.x = dst.x;
    h.y = dst.y;
    this.refreshVisionAndEchoes();
    this.emit({ type: 'cloak', phase: 'hero', x: h.x, y: h.y, text: 'IŞINLANDIN!' });
    this.addLog(logMsg, tone);
    return true;
  }

  /**
   * Reads a Scroll (no Magic Power or spellbook needed!).
   * Always identifies the scroll's ancient glyph for the rest of the session.
   * Returns { needsModal } for targeted scrolls (Identify / Upgrade Trinket / Remove Curse).
   */
  readScroll(itemId: number): { acted: boolean; needsModal?: 'trinket' | 'identify' | 'remove_curse' | 'transmute'; scrollId?: number; wasUnidentified?: boolean } {
    if (this.folkCalm) return this.withFolk(() => this.readScroll(itemId));
    if (!this.state.alive) return { acted: false };
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return { acted: false };
    const item = h.inventory[idx];
    if (item.kind !== 'scroll' || !item.scrollGlyph) return { acted: false };

    const glyph = item.scrollGlyph;
    const eff = this.state.scrollTable?.[glyph];
    if (!eff) return { acted: false };

    if (!this.state.identifiedScrolls) this.state.identifiedScrolls = [];
    const newlyId = !this.state.identifiedScrolls.includes(glyph);
    if (newlyId) {
      this.state.identifiedScrolls.push(glyph);
      this.addLog(`${SCROLL_GLYPH_LABELS[glyph]} tanındı → ${SCROLL_EFFECT_INFO[eff].name}!`, SCROLL_EFFECT_INFO[eff].good ? 'memory' : 'danger');
    }

    if (eff === 'identify') {
      saveGame(this.state);
      return { acted: false, needsModal: 'identify', scrollId: item.id, wasUnidentified: newlyId };
    }

    if (eff === 'upgrade_trinket') {
      saveGame(this.state);
      return { acted: false, needsModal: 'trinket', scrollId: item.id, wasUnidentified: newlyId };
    }

    if (eff === 'remove_curse') {
      saveGame(this.state);
      return { acted: false, needsModal: 'remove_curse', scrollId: item.id, wasUnidentified: newlyId };
    }

    if (eff === 'transmute') {
      saveGame(this.state);
      return { acted: false, needsModal: 'transmute', scrollId: item.id, wasUnidentified: newlyId };
    }

    if (eff === 'discovery') {
      this.consumeStackable(idx);
      this.mapFloor();
      this.endHeroTurn();
      return { acted: true };
    }

    if (eff === 'awakening') {
      this.consumeStackable(idx);
      this.state.floor.awakened = true;
      let n = 0;
      for (const en of this.state.enemies) {
        if (en.hp <= 0 || en.passiveUntilHit || en.kind === 'dummy' || en.kind === 'deer' || this.isHeroAlly(en)) continue;
        en.state = 'hunting';
        en.lastSeenX = h.x;
        en.lastSeenY = h.y;
        en.searchTurns = undefined;
        n++;
      }
      this.emit({ type: 'scroll_awaken', phase: 'hero', x: h.x, y: h.y });
      this.addLog(`Kat uyandı: ${n} düşman sana koşuyor. Bu katta kazandığın tecrübe iki kat.`, 'danger');
      this.endHeroTurn();
      return { acted: true };
    }

    if (eff === 'flash') {
      this.consumeStackable(idx);
      this.emit({ type: 'scroll_flash', phase: 'hero', x: h.x, y: h.y });
      let n = 0;
      for (const en of this.state.enemies) {
        if (en.hp <= 0 || this.isHeroAlly(en) || en.kind === 'dummy' || en.passiveUntilHit || en.state === 'sleeping') continue;
        if (Math.hypot(en.x - h.x, en.y - h.y) > 9 || !hasLineOfSight(this.state.floor, en.x, en.y, h.x, h.y)) continue;
        en.blindTurns = Math.max(en.blindTurns ?? 0, en.isBoss ? 1 : isUndeadOrSpirit(en.kind) ? 5 : 3);
        en.charging = false;
        en.pendingSpell = undefined;
        en.submerged = false;
        n++;
      }
      for (const t of this.state.floor.trials ?? []) {
        if (t.id === 'eye' && Math.hypot(t.x - h.x, t.y - h.y) <= 9 && hasLineOfSight(this.state.floor, t.x, t.y, h.x, h.y)) t.blind = 7;
      }
      this.addLog(n > 0 ? `Işık patladı: ${n} düşman kör oldu.` : 'Işık patladı, ama seni gören yoktu.', n > 0 ? 'good' : 'info');
      this.endHeroTurn();
      return { acted: true };
    }

    if (eff === 'invisibility') {
      h.invisibleTurns = Math.max(h.invisibleTurns, 10);
      this.consumeStackable(idx);
      this.emit({ type: 'cloak', phase: 'hero', x: h.x, y: h.y, text: '10 TUR GÖRÜNMEZ!' });
      this.addLog('Görünmezlik Parşömeni okundu — 10 tur boyunca görünmezsin!', 'memory');
      this.endHeroTurn();
      return { acted: true };
    }

    if (eff === 'teleport') {
      if (!this.teleportHeroRandom('Işınlanma Parşömeni seni katta başka bir noktaya taşıdı!', 'memory')) {
        this.addLog('Bu katta ışınlanacak başka uygun kare yok!', 'warn');
        saveGame(this.state);
        return { acted: false };
      }
      this.consumeStackable(idx);
      this.endHeroTurn();
      return { acted: true };
    }

    // Self-curse scroll: Blood Seal (seals 10 Max HP permanently in exchange for +10% Crit Chance & +10% Crit Damage!)
    this.consumeStackable(idx);
    h.bloodCurseStacks = (h.bloodCurseStacks ?? 0) + 1;
    this.recalcDerivedVitals(false);
    this.emit({ type: 'curse_bind', phase: 'hero', x: h.x, y: h.y, text: '-10 CAN · +%10 KRİT!' });
    this.addLog('Kan Mührü Laneti! 10 Maks. Canın mühürlendi; kalıcı +%10 Kritik Şansı ve +%10 Kritik Hasarı kazandın!', 'danger');
    this.endHeroTurn();
    return { acted: true };
  }

  /** Keşif Parşömeni: katın planı, gizli kapıları, tuzakları ve sınavları açılır. */
  private mapFloor(): void {
    const f = this.state.floor;
    const h = this.state.hero;
    for (let y = 0; y < f.height; y++) {
      for (let x = 0; x < f.width; x++) {
        let known = false;
        for (let oy = -1; oy <= 1 && !known; oy++) {
          for (let ox = -1; ox <= 1 && !known; ox++) {
            const t = this.getTile(x + ox, y + oy);
            known = isAiry(t) || t === Tile.SecretDoor;
          }
        }
        if (!known) continue;
        const t = this.getTile(x, y);
        if (t === Tile.SecretDoor) this.setTile(x, y, Tile.DoorClosed);
        else if (t === Tile.TrapHidden) this.setTile(x, y, Tile.TrapRevealed);
        f.explored[y * f.width + x] = 1;
      }
    }
    f.mapped = true;
    this.emit({ type: 'scroll_map', phase: 'hero', x: h.x, y: h.y });
    this.addLog('Katın bütün planı gözünde canlandı.', 'memory');
    for (const t of f.trials ?? []) {
      if (t.seen) continue;
      t.seen = true;
      this.addLog(INFO_MARK + trialHint(t), 'memory');
    }
  }

  canTransmute(it: Item): boolean {
    if (it.isQuestMithrilSword || it.isBlankBook) return false;
    return ['weapon', 'head', 'body', 'boots', 'trinket', 'artifact', 'spellbook'].includes(it.kind);
  }

  /** Dönüştürme: aynı türden, aynı kalitede başka eşya. Laneti ve bilemesi üstünde kalır. */
  transmuteWithScroll(targetId: number, scrollId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const sIdx = h.inventory.findIndex((i) => i.id === scrollId);
    const tIdx = h.inventory.findIndex((i) => i.id === targetId);
    const old = h.inventory[tIdx];
    if (sIdx === -1 || !old || !this.canTransmute(old)) return false;
    const elems: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];
    const differs = (it: Item) => it.kind === old.kind && it.visual !== old.visual && it.trinketType === old.trinketType
      && (old.kind !== 'weapon' || getWeaponFamily(it.visual) !== getWeaponFamily(old.visual))
      && (old.kind !== 'trinket' || it.trinketPassive !== old.trinketPassive);
    let next: Item | undefined;
    if (old.kind === 'spellbook') {
      const rest = elems.filter((el) => el !== old.spellElement);
      next = createSpellbookItem(old.id, rest[randInt(0, rest.length - 1)], old.bookTier ?? 1);
    } else if (old.kind === 'artifact') for (let i = 0; i < 40 && !next; i++) { const it = rollArtifact(old.id); if (differs(it)) next = it; }
    else for (let i = 0; i < 400 && !next; i++) {
      const it = rollRandomLoot(this.state.floor.depth, old.id, old.quality);
      if (differs(it)) next = it;
    }
    if (!next) return false;
    const before = this.getItemDisplayName(old);
    if (old.kind !== 'spellbook') {
      next.identified = true;
      next.cursed = old.cursed;
      next.curseId = old.curseId;
      next.cursedKnown = old.cursedKnown;
      for (let i = 0; i < (old.enchant ?? 0); i++) {
        next.enchant = (next.enchant ?? 0) + 1;
        if (next.kind === 'weapon') { next.minDmg = (next.minDmg ?? 0) + 1; next.maxDmg = (next.maxDmg ?? 0) + 1; next.dmg = next.maxDmg; }
        else if (next.prot !== undefined) next.prot++;
      }
    }
    const slot = this.getEquippedSlotOf(old.id);
    if (slot && !old.cursed) h.equipment[slot] = null;
    h.inventory[tIdx] = next;
    this.consumeStackable(h.inventory.findIndex((i) => i.id === scrollId));
    this.recalcDerivedVitals(false);
    this.emit({ type: 'scroll_morph', phase: 'hero', x: h.x, y: h.y, itemVisual: next.visual });
    this.addLog(`${before} döndü: ${this.getItemDisplayName(next)}.${slot && !old.cursed ? ' Yeniden takman gerek.' : ''}`, 'memory');
    this.endHeroTurn();
    return true;
  }

  /** Consumes an already-unsealed unidentified scroll when the player cancels or has no valid target! */
  wasteScroll(scrollId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === scrollId);
    if (idx === -1) return false;
    const item = h.inventory[idx];
    const name = this.getItemDisplayName(item);
    this.consumeStackable(idx);
    this.addLog(`${name} kullanılmadan boşa gitti ve küle döndü!`, 'warn');
    this.endHeroTurn();
    return true;
  }

  getUnidentifiedItems(excludeItemId?: number): Item[] {
    const seen = new Set<string>();
    const out: Item[] = [];
    for (const it of this.state.hero.inventory) {
      if (it.id === excludeItemId) continue;
      if (!this.isItemIdentified(it)) {
        out.push(it);
      } else if (it.kind === 'potion' && it.potionColor && !this.isPotionIdentified(it.potionColor)) {
        const k = `p:${it.potionColor}`;
        if (!seen.has(k)) { seen.add(k); out.push(it); }
      } else if (it.kind === 'scroll' && it.scrollGlyph && !this.isScrollIdentified(it.scrollGlyph)) {
        const k = `s:${it.scrollGlyph}`;
        if (!seen.has(k)) { seen.add(k); out.push(it); }
      }
    }
    return out;
  }

  identifyItemWithScroll(targetItemId: number, scrollId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const sIdx = h.inventory.findIndex((i) => i.id === scrollId);
    const target = this.getItemById(targetItemId);
    if (sIdx === -1 || !target) return false;

    let label = '';
    if (!this.isItemIdentified(target)) {
      target.identified = true;
      target.cursedKnown = true;
      label = this.getItemDisplayName(target);
      if (target.cursed && target.curseId) {
        label += ` — LANETLİ (${CURSE_INFO[target.curseId].name})!`;
      }
    } else if (target.kind === 'potion' && target.potionColor && !this.isPotionIdentified(target.potionColor)) {
      this.state.identifiedPotions.push(target.potionColor);
      const eff = this.state.potionTable[target.potionColor];
      label = eff ? `${POTION_COLOR_LABELS[target.potionColor]} → ${POTION_EFFECT_INFO[eff].name}` : POTION_COLOR_LABELS[target.potionColor];
    } else if (target.kind === 'scroll' && target.scrollGlyph && !this.isScrollIdentified(target.scrollGlyph)) {
      if (!this.state.identifiedScrolls) this.state.identifiedScrolls = [];
      this.state.identifiedScrolls.push(target.scrollGlyph);
      const eff = this.state.scrollTable?.[target.scrollGlyph];
      label = eff ? `${SCROLL_GLYPH_LABELS[target.scrollGlyph]} → ${SCROLL_EFFECT_INFO[eff].name}` : SCROLL_GLYPH_LABELS[target.scrollGlyph];
    } else {
      return false;
    }

    this.consumeStackable(sIdx);
    this.emit({ type: 'sharpen', phase: 'hero', x: h.x, y: h.y, itemVisual: target.visual, text: 'TANINDI!' });
    this.addLog(`Tanıma Parşömeni: ${label}`, target.cursed ? 'danger' : 'memory');
    this.endHeroTurn();
    return true;
  }

  removeCurseWithScroll(targetItemId: number, scrollId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const sIdx = h.inventory.findIndex((i) => i.id === scrollId);
    const target = this.getItemById(targetItemId);
    if (sIdx === -1 || !target) return false;
    if (!target.cursed && this.isItemIdentified(target)) return false;

    const wasCursed = !!target.cursed;
    target.cursed = false;
    target.curseId = undefined;
    target.cursedKnown = true;
    this.consumeStackable(sIdx);
    this.recalcDerivedVitals(false);
    this.refreshVisionAndEchoes();
    this.emit({
      type: 'curse_cleanse', phase: 'hero', x: h.x, y: h.y, itemVisual: target.visual,
      text: wasCursed ? 'LANET KALKTI!' : 'TEMİZ!',
    });
    this.addLog(
      wasCursed
        ? `${this.getItemDisplayName(target)} üzerindeki lanet kaldırıldı — artık normal eşya!`
        : `${this.getItemDisplayName(target)} üzerinde lanet bulunmuyordu.`,
      'memory'
    );
    this.endHeroTurn();
    return true;
  }

  removeHeroBloodCurseWithScroll(scrollId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    if ((h.bloodCurseStacks ?? 0) <= 0) return false;
    const sIdx = h.inventory.findIndex((i) => i.id === scrollId);
    if (sIdx === -1) return false;

    h.bloodCurseStacks = 0;
    this.consumeStackable(sIdx);
    this.recalcDerivedVitals(false);
    this.emit({ type: 'curse_cleanse', phase: 'hero', x: h.x, y: h.y, text: 'KAN MÜHRÜ KALKTI!' });
    this.addLog('Lanet Kaldırma Parşömeni üzerindeki Kan Mührü lanetini tamamen temizledi! Mühürlü canın geri döndü.', 'memory');
    this.endHeroTurn();
    return true;
  }

  upgradeTrinketWithScroll(trinketId: number, scrollId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const sIdx = h.inventory.findIndex((i) => i.id === scrollId);
    const item = this.getItemById(trinketId);
    if (sIdx === -1 || !item || !canUpgradeTrinket(item)) return false;

    const addElemRes = (delta: number) => {
      if (item.resistFire) item.resistFire += delta;
      if (item.resistWater) item.resistWater += delta;
      if (item.resistEarth) item.resistEarth += delta;
      if (item.resistAir) item.resistAir += delta;
      if (item.resistElectric) item.resistElectric += delta;
      if (item.resistDark) item.resistDark += delta;
      if (item.resistLight) item.resistLight += delta;
    };

    switch (item.trinketPassive) {
      case 'ring_str': item.bonusStr = (item.bonusStr ?? 1) + 1; break;
      case 'ring_agi': item.bonusAgi = (item.bonusAgi ?? 1) + 1; break;
      case 'ring_int': item.bonusInt = (item.bonusInt ?? 1) + 1; break;
      case 'ring_crit_chance': item.bonusCritChance = (item.bonusCritChance ?? 10) + 5; break;
      case 'ring_crit_dmg': item.bonusCritDmg = (item.bonusCritDmg ?? 10) + 5; break;
      case 'ring_noise': item.bonusStealth = (item.bonusStealth ?? 1) + 1; break;
      case 'ring_elem_res': addElemRes(5); break;
      case 'ring_elem_dmg': item.bonusElementDmgPct = (item.bonusElementDmgPct ?? 10) + 5; break;
      case 'ring_min_dmg': item.bonusMinDmg = (item.bonusMinDmg ?? 0) + 1; break;
      case 'ring_max_dmg': item.bonusMaxDmg = (item.bonusMaxDmg ?? 0) + 1; break;
      case 'ring_weight': item.bonusMaxWeight = (item.bonusMaxWeight ?? 2) + 1; break;
      case 'ring_mp': item.bonusMp = (item.bonusMp ?? 5) + 5; break;
      case 'ring_hp': item.bonusHp = (item.bonusHp ?? 5) + 5; break;
      case 'ring_speed': item.bonusMaxSpeed = (item.bonusMaxSpeed ?? 1) + 1; break;
      case 'ring_magic_prot': item.bonusProtection = (item.bonusProtection ?? 10) + 5; break;

      case 'neck_lifesteal': item.lifesteal = (item.lifesteal ?? 1) + 1; break;
      case 'neck_knockback': item.onHitKnockback = (item.onHitKnockback ?? 1) + 1; break;
      case 'neck_water_bath': item.waterSplashLevel = (item.waterSplashLevel ?? 1) + 1; break;
      case 'neck_armor_pen': item.armorPenPct = (item.armorPenPct ?? 20) + 10; break;
      case 'neck_elem_res': addElemRes(5); break;
      case 'neck_magic_prot': item.bonusProtection = (item.bonusProtection ?? 5) + 10; break;
      case 'neck_magic_pen': item.magicPenPct = (item.magicPenPct ?? 20) + 5; break;
      case 'neck_luck':
        item.luckDropPct = (item.luckDropPct ?? 10) + 5;
        item.luckHighTierPct = (item.luckHighTierPct ?? 1) + 1;
        break;
      default:
        // Fallback for legacy trinkets from older saves
        if (item.bonusStr) item.bonusStr += 1;
        if (item.bonusInt) item.bonusInt += 1;
        if (item.bonusAgi) item.bonusAgi += 1;
        if (item.bonusProtection) item.bonusProtection += 5;
        if (item.bonusCritChance) item.bonusCritChance += 5;
        if (item.bonusCritDmg) item.bonusCritDmg += 5;
        if (item.bonusEvade) item.bonusEvade += 4;
        if (item.bonusHp) item.bonusHp += 5;
        if (item.bonusSight) item.bonusSight += 1;
        addElemRes(5);
        break;
    }

    item.enchant = (item.enchant ?? 0) + 1;
    this.consumeStackable(sIdx);
    this.recalcDerivedVitals(false);
    this.emit({ type: 'sharpen', phase: 'hero', x: h.x, y: h.y, itemVisual: item.visual, text: `TAKI +${item.enchant}!` });
    this.addLog(`${this.getItemDisplayName(item)} güçlendirildi!`, 'memory');
    this.endHeroTurn();
    return true;
  }

  /** Returns the hero's spell damage scaled by magicPowerPct + matching element robe bonus. */
  getSpellScaledDmg(spell: Item | LearnedSpell): number {
    const st = this.getHeroStats();
    const elemBonus = spell.spellElement ? (st.elementDmgBonus[spell.spellElement] ?? 0) : 0;
    return Math.max(1, Math.round((spell.dmg ?? 4) * ((100 + st.magicPowerPct + elemBonus) / 100)));
  }

  /** Returns effective MP cost after staff discount (minimum 1 MP). */
  getSpellEffectiveMpCost(spell: Item | LearnedSpell): number {
    const st = this.getHeroStats();
    if ((this.state.hero.freeSpellTurns ?? 0) > 0 || (this.state.clans?.freeCasts ?? 0) > 0) return 0;
    const rawMp = 'mpCost' in spell && spell.mpCost !== undefined ? spell.mpCost : ('power' in spell ? spell.power : 4);
    return Math.max(1, rawMp - st.spellMpDiscount) + (st.loadTier > 0 ? OVERLOAD_MP_TAX : 0);
  }

  /** Control spells (Su Hapsi, Tsunami stun, Güçlü İttirme şaşırma, Flaş körlük, vb.):
   *  - Every 5 INT adds +1 turn to duration.
   *  - Target's effective magic protection reduces chance to succeed AND reduces duration (% rounded UP with Math.ceil).
   */
  private computeControlSpell(baseTurns: number, enemy: Enemy): { landed: boolean; turns: number } {
    if (enemy.magicImmune) return { landed: false, turns: 0 };
    const st = this.getHeroStats();
    const rawTurns = baseTurns + Math.floor(st.int / 5);
    const rawMProt = enemy.magicProt ?? 0;
    const effMProt = rawMProt > 0 ? Math.max(0, Math.round(rawMProt * (1 - st.magicPenPct / 100))) : 0;
    if (effMProt > 0 && Math.random() * 100 < effMProt) {
      return { landed: false, turns: 0 };
    }
    const finalTurns = Math.max(1, Math.ceil(rawTurns * (1 - effMProt / 100)));
    return { landed: true, turns: finalTurns };
  }

  /** Computes preview/affected tiles for AoE & directional spells (used during aim preview AND casting telegraph!). */
  getSpellPreviewTiles(spellId: string, gx: number, gy: number): Array<{ x: number; y: number }> {
    const h = this.state.hero;
    const f = this.state.floor;
    const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < f.width && y < f.height;
    const out: Array<{ x: number; y: number }> = [];

    if (spellId === 'fireball' || spellId === 'magma_ground') {
      // Trace impact point for Fireball so preview reflects wall/obstacle blocking!
      let cx = gx, cy = gy;
      if (spellId === 'fireball') {
        const line = this.traceLineTiles(h.x, h.y, gx, gy);
        let px = h.x, py = h.y;
        for (const pt of line) {
          const t = this.getTile(pt.x, pt.y);
          if (t === Tile.DoorClosed || t === Tile.DoorFrozen) { cx = pt.x; cy = pt.y; break; }
          if (!isWalkableTile(t)) { cx = px; cy = py; break; }
          cx = pt.x; cy = pt.y;
          if (this.getEnemiesAt(pt.x, pt.y).some((e) => !this.isHeroAlly(e))) break;
          px = pt.x; py = pt.y;
        }
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx, y = cy + dy;
          if (inBounds(x, y) && isWalkableTile(this.getTile(x, y)) && hasLineOfSight(f, cx, cy, x, y)) {
            out.push({ x, y });
          }
        }
      }
      return out;
    }

    if (spellId === 'cyclone_vortex' || spellId === 'radiant_sanctum') {
      for (let dy = -1; dy <= 2; dy++) {
        for (let dx = -1; dx <= 2; dx++) {
          const x = gx + dx, y = gy + dy;
          if (inBounds(x, y) && isWalkableTile(this.getTile(x, y)) && hasLineOfSight(f, gx, gy, x, y)) {
            out.push({ x, y });
          }
        }
      }
      return out;
    }

    if (spellId === 'tsunami') {
      const adx = gx - h.x;
      const ady = gy - h.y;
      const dirX = Math.abs(adx) >= Math.abs(ady) ? (adx >= 0 ? 1 : -1) : 0;
      const dirY = dirX === 0 ? (ady >= 0 ? 1 : -1) : 0;
      const perpX = -dirY;
      const perpY = dirX;
      const sx = h.x + dirX;
      const sy = h.y + dirY;
      const lanes = this.computeInitialTsunamiLanes(sx, sy, dirX, dirY);
      for (let i = -2; i <= 2; i++) {
        if (!lanes[i + 2]) continue;
        out.push({ x: sx + perpX * i, y: sy + perpY * i });
      }
      return out;
    }

    if (spellId === 'thunder_dash') {
      const ddx = Math.sign(gx - h.x);
      const ddy = Math.sign(gy - h.y);
      if (ddx === 0 && ddy === 0) return [{ x: h.x, y: h.y }];
      let px = h.x, py = h.y;
      for (let step = 1; step <= 4; step++) {
        const x = h.x + ddx * step;
        const y = h.y + ddy * step;
        if (!inBounds(x, y) || (!this.canPassStep(px, py, x, y) && !(this.getTile(x, y) === Tile.Chasm && (!ddx || !ddy)))) break;
        out.push({ x, y });
        px = x; py = y;
      }
      return out;
    }

    if (spellId === 'solar_flash') {
      const adx = gx - h.x;
      const ady = gy - h.y;
      let dirX = 0, dirY = 0;
      if (adx === 0 && ady === 0) {
        dirX = h.facing ?? 1;
      } else if (Math.abs(adx) >= Math.abs(ady)) {
        dirX = adx >= 0 ? 1 : -1;
      } else {
        dirY = ady >= 0 ? 1 : -1;
      }
      const perpX = -dirY;
      const perpY = dirX;
      // 4-tile flashlight / lantern cone: depth 1 -> width 1 (center), depth 2 -> width 3, depth 3 -> width 3, depth 4 -> width 5!
      for (let d = 1; d <= 4; d++) {
        const halfW = d === 1 ? 0 : d <= 3 ? 1 : 2;
        for (let w = -halfW; w <= halfW; w++) {
          const x = h.x + dirX * d + perpX * w;
          const y = h.y + dirY * d + perpY * w;
          if (inBounds(x, y) && isWalkableTile(this.getTile(x, y)) && hasLineOfSight(f, h.x, h.y, x, y)) {
            out.push({ x, y });
          }
        }
      }
      return out;
    }

    if (spellId === 'golem_form' || spellId === 'shock_imbue') {
      return [{ x: h.x, y: h.y }];
    }
    if (spellId === 'stone_rampart') return this.rampartTiles(gx, gy);

    if (inBounds(gx, gy)) out.push({ x: gx, y: gy });
    return out;
  }

  isHeroCasting(): boolean {
    return this.state.alive && !!this.state.hero.casting;
  }

  interruptHeroCast(reason = 'Büyü yoğunlaşman bozuldu!'): void {
    const h = this.state.hero;
    if (!h.casting) return;
    const prev = h.casting;
    h.casting = undefined;
    this.emit({
      type: 'spell_cast_interrupt', phase: 'enemy',
      x: h.x, y: h.y, element: prev.element, spellId: prev.spellId,
      text: 'BÜYÜ BOZULDU!',
    });
    this.addLog(reason, 'danger');
    saveGame(this.state);
  }

  /** Yoğunlaşma boyunca hedef yürürse büyü onunla gider; ölür, gözden kaybolur ya da menzilden çıkarsa olduğu yerde kalır. */
  private trackCastTarget(cast: HeroCastingState): void {
    if (cast.targetId === undefined) return;
    const h = this.state.hero;
    const en = this.state.enemies.find((e) => e.id === cast.targetId && e.hp > 0);
    const range = (this.getLearnedSpellById(cast.learnedId)?.range ?? 5) + 1.5;
    const reachable = !!en && Math.hypot(en.x - h.x, en.y - h.y) <= range
      && this.isVisible(en.x, en.y) && hasLineOfSight(this.state.floor, h.x, h.y, en.x, en.y);
    if (!en || !reachable) return;
    cast.targetX = en.x;
    cast.targetY = en.y;
    cast.previewTiles = [{ x: en.x, y: en.y }];
    if (en.x !== h.x) h.facing = en.x > h.x ? 1 : -1;
  }

  /** Called every 0.30s by the main loop while hero is in an unstoppable casting state. */
  advanceCastingTurn(): boolean {
    const h = this.state.hero;
    if (!this.state.alive || !h.casting) return false;
    if ((h.stunTurns ?? 0) > 0 || h.frozenTurns > 0) {
      this.interruptHeroCast('Sersemlediğin veya donduğun için büyü yoğunlaşman bozuldu!');
      return true;
    }

    const cast = h.casting;
    cast.turnsRemaining = Math.max(0, cast.turnsRemaining - 1);
    const stage = cast.totalTurns - cast.turnsRemaining;
    this.emit({
      type: 'spell_cast_tick', phase: 'hero',
      x: h.x, y: h.y, targetX: cast.targetX, targetY: cast.targetY,
      element: cast.element, spellId: cast.spellId,
      castStage: stage, castTotal: cast.totalTurns,
      areaTiles: cast.previewTiles,
      text: cast.turnsRemaining > 0 ? `HAZIRLIK ${stage}/${cast.totalTurns}` : undefined,
    });

    // Advance 1 world turn — enemies move, attack, and CAN stun the hero to cancel the cast!
    this.endHeroTurn(true);

    if (!this.state.alive) {
      h.casting = undefined;
      return true;
    }
    if (h.casting) this.trackCastTarget(h.casting);
    if ((h.stunTurns ?? 0) > 0 || h.frozenTurns > 0) {
      this.interruptHeroCast('Darbe alıp sersemlediğin için büyü yoğunlaşman bozuldu!');
      return true;
    }

    if (h.casting && h.casting.turnsRemaining <= 0) {
      const done = h.casting;
      h.casting = undefined;
      this.eventStage = 'cast';
      this.spellKilled = false;
      this.resolveCompletedCast(done);
      this.afterSpell(done.spellId, done.element, done.mpCost, { x: done.targetX, y: done.targetY });
      this.eventStage = undefined;
      this.refreshVisionAndEchoes();
      saveGame(this.state);
    }
    return true;
  }

  /** Applies single-target elemental spell hit (handles affinity, wet +25% water bonus, magicProt, reflect, death). */
  private applyElementalSpellDamage(
    target: Enemy,
    rawDmg: number,
    elem: MagicElement,
    spellName: string,
    opts?: { ignoreMagicProt?: boolean; pureCrushEarth?: boolean }
  ): { landed: boolean; dmg: number; killed: boolean; aff: number } {
    const h = this.state.hero;
    const stCast = this.getHeroStats();
    let aff = opts?.pureCrushEarth
      ? Math.max(getAffinity(target, 'earth'), getAffinity(target, 'crush'))
      : getAffinity(target, elem);
    this.recordDiscoveredAffinity(target.kind, elem, aff);
    if (opts?.pureCrushEarth) this.recordDiscoveredAffinity(target.kind, 'crush', getAffinity(target, 'crush'));

    // Su Hapsi (Islak durumu) -> Su hasarına +%25 zaaf!
    const wetMul = elem === 'water' && (target.wetTurns ?? 0) > 0 ? 1.25 : 1;
    // Elektrik + Su iletkenliği -> +%25 hasar!
    const waterCondMul = elem === 'electric' && (isWaterMaterial(this.getTile(target.x, target.y)) || (target.wetTurns ?? 0) > 0) ? 1.25 : 1;

    const rawEnemyMProt = opts?.ignoreMagicProt ? 0 : (target.magicProt ?? 0);
    const effEnemyMProt = rawEnemyMProt > 0
      ? Math.max(0, Math.round(rawEnemyMProt * (1 - stCast.magicPenPct / 100)))
      : 0;
    const immune = aff === 0 || !!target.magicImmune;
    if (immune || (effEnemyMProt > 0 && Math.random() * 100 < effEnemyMProt)) {
      this.provokeEnemy(target);
      target.state = 'hunting';
      target.lastSeenX = h.x;
      target.lastSeenY = h.y;
      this.emit({
        type: 'damage', phase: 'hero', target: 'enemy',
        x: target.x, y: target.y, actorId: target.id, enemyKind: target.kind,
        value: 0, zeroReason: 'stopped', text: 'DURDURULDU!',
      });
      return { landed: false, dmg: 0, killed: false, aff };
    }

    this.provokeEnemy(target);
    target.state = 'hunting';
    target.lastSeenX = h.x;
    target.lastSeenY = h.y;
    target.sawHeroLastTurn = true;
    if (h.x !== target.x) target.facing = h.x > target.x ? 1 : -1;
    if (opts?.pureCrushEarth) this.crackShell(target);

    const dmg = Math.max(1, Math.round(rawDmg * aff * wetMul * waterCondMul));
    target.hp -= dmg;
    target.hitFlash = 1;
    if (target.submerged) target.submerged = false;

    if (elem === 'water' && KIND_SPECS[target.kind].family === 'ember' && !target.soaked) {
      target.soaked = true;
      if (target.kind === 'forge_master') target.prot = 1;
    }

    if (target.eliteMod === 'reflecting' && dmg > 0 && aff > 0) {
      const refDmg = Math.max(1, Math.round(dmg * 0.35));
      this.applyRawHpLoss(refDmg, `${target.name} Yansıtması`, true);
      this.addLog(`${target.name} büyünün bir kısmını sana yansıttı (-${refDmg} Can)!`, 'warn');
    }

    if (target.kind === 'dummy' && target.hp <= 100) target.hp = target.maxHp;
    const killed = target.kind !== 'dummy' && target.hp <= 0;
    this.recordBestHit(dmg, spellName);
    this.onEnemyWounded(target, elem);
    this.onHitFromAfar(target);
    if (killed) {
      this.onEnemyKilled(target, elem === 'fire' ? 'fire' : 'magic');
    }
    return { landed: true, dmg, killed, aff };
  }

  private resolveCompletedCast(cast: HeroCastingState): void {
    if (this.folkCalm) return this.withFolk(() => this.resolveCompletedCast(cast));
    const h = this.state.hero;
    const f = this.state.floor;
    const sp = this.getLearnedSpellById(cast.learnedId);
    const baseDmg = sp ? this.getSpellScaledDmg(sp) : 10;
    h.lastCastElement = cast.element;

    // 1. ATEŞ 3 — MAGMA ZEMİN (3×3 Lav — duvarların arkasına sızmaz!)
    if (cast.spellId === 'magma_ground') {
      const lavaTiles: Array<{ x: number; y: number }> = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cast.targetX + dx;
          const ty = cast.targetY + dy;
          if (tx < 1 || ty < 1 || tx >= f.width - 1 || ty >= f.height - 1) continue;
          const t = this.getTile(tx, ty);
          if (!isWalkableTile(t) || t === Tile.StairsDown || t === Tile.DoorClosed || t === Tile.DoorFrozen) continue;
          if (!hasLineOfSight(f, cast.targetX, cast.targetY, tx, ty)) continue;
          if (isWaterMaterial(t)) {
            // Magma hitting water erupts into steaming lava!
            this.setTile(tx, ty, Tile.LavaSteamed);
            this.steamAt(tx, ty);
          } else {
            this.setTile(tx, ty, Tile.Lava);
          }
          lavaTiles.push({ x: tx, y: ty });
          for (const en of [...this.getEnemiesAt(tx, ty)]) {
            if (this.isHeroAlly(en) || isFlying(en.kind)) continue;
            const res = this.applyElementalSpellDamage(en, baseDmg, 'fire', cast.spellName);
            if (res.landed) {
              if (!res.killed && getAffinity(en, 'fire') > 0) this.igniteEnemy(en, 2, spellBurnDmg(baseDmg));
              this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: tx, y: ty, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `-${res.dmg}` });
            }
          }
        }
      }
      this.emit({ type: 'magma_erupt', phase: 'hero', x: cast.targetX, y: cast.targetY, element: 'fire', areaTiles: lavaTiles, text: 'MAGMA ZEMİN!' });
      this.emitNoise(cast.targetX, cast.targetY, 7);
      this.addLog('Zemin yarıldı — 3×3 alan kızgın lava dönüştü!', 'memory');
      return;
    }

    // 2. SU 2 — SU HAPSİ (su karesindeki hedefi 3t+ baloncuğa hapseder)
    if (cast.spellId === 'water_prison') {
      const tx = cast.targetX;
      const ty = cast.targetY;
      const targets = this.getEnemiesAt(tx, ty).filter((e) => !this.isHeroAlly(e));
      if (targets.length === 0) {
        this.emit({ type: 'water_prison_cast', phase: 'hero', x: tx, y: ty, element: 'water', text: 'BOŞA ÇIKTI!' });
        this.addLog('Su Hapsi tamamlandı ama rakip o kareden uzaklaşmıştı!', 'warn');
        return;
      }
      for (const en of targets) {
        const ctrl = this.computeControlSpell(3, en);
        if (!ctrl.landed) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: tx, y: ty, actorId: en.id, value: 0, zeroReason: 'stopped', text: 'DURDURULDU!' });
          this.addLog(`${en.name} büyü korumasıyla Su Hapsi büyüsünü durdurdu!`, 'warn');
          continue;
        }
        const dur = en.isBoss ? 1 : ctrl.turns;
        en.waterPrisonTurns = Math.max(en.waterPrisonTurns ?? 0, dur);
        en.burnTurns = 0;
        en.charging = false;
        en.pendingSpell = undefined;
        this.provokeEnemy(en);
        this.emit({ type: 'water_prison_cast', phase: 'hero', x: tx, y: ty, actorId: en.id, enemyKind: en.kind, element: 'water', text: `SU HAPSİ (${dur}T)!` });
        this.addLog(`${en.name} ${dur} tur boyunca Su Hapsi baloncuğuna yükseldi (her tur 2 hasar, dışarıdan vurulabilir)!`, 'memory');
      }
      return;
    }

    // 3. SU 3 — TSUNAMİ (5 karelik dik hattan 2 kare derinlikte ilerleyen dalga; duvarlar şeritleri kalıcı keser!)
    if (cast.spellId === 'tsunami') {
      if (!f.tsunamis) f.tsunamis = [];
      const dirX = cast.dirX ?? 1;
      const dirY = cast.dirY ?? 0;
      const startX = h.x + dirX;
      const startY = h.y + dirY;
      const activeLanes = this.computeInitialTsunamiLanes(startX, startY, dirX, dirY);
      if (!activeLanes.some(Boolean)) {
        this.addLog('Önündeki duvar Tsunami dalgasını engelledi!', 'warn');
        return;
      }
      const wave: TsunamiWave = {
        id: this.state.nextEntityId++,
        frontX: startX,
        frontY: startY,
        dirX,
        dirY,
        turnsRemaining: 5,
        dmg: baseDmg,
        hitEnemyIds: [],
        activeLanes,
      };
      f.tsunamis.push(wave);
      this.applyTsunamiBand(wave);
      this.emitNoise(wave.frontX, wave.frontY, 8);
      this.addLog('Dev Tsunami dalgası yükselip ileri atıldı!', 'memory');
      return;
    }

    // 4. TOPRAK 2 — KAYA TEKMESİ (dev kaya fırlat, Ezme+Toprak saf hasar, 2 kare geri it, parçala)
    if (cast.spellId === 'boulder_kick') {
      let landX = cast.targetX;
      let landY = cast.targetY;
      let hitEnemy: Enemy | undefined;
      const line = this.traceLineTiles(h.x, h.y, cast.targetX, cast.targetY);
      let prevX = h.x;
      let prevY = h.y;
      for (const pt of line) {
        if (Math.hypot(pt.x - h.x, pt.y - h.y) > 5.5) break;
        const t = this.getTile(pt.x, pt.y);
        if (t === Tile.DoorFrozen) {
          if (f.doorHp) delete f.doorHp[`${pt.x},${pt.y}`];
          this.setTile(pt.x, pt.y, Tile.Floor);
          this.setDecal(pt.x, pt.y, 'ice_shards');
          this.emit({ type: 'ice_shatter', phase: 'hero', x: pt.x, y: pt.y, text: 'PARÇALANDI!' });
        } else if (!this.canPassStep(prevX, prevY, pt.x, pt.y)) {
          landX = prevX;
          landY = prevY;
          break;
        }
        landX = pt.x;
        landY = pt.y;
        const en = this.getEnemiesAt(pt.x, pt.y).find((e) => !this.isHeroAlly(e));
        if (en) { hitEnemy = en; break; }
        prevX = pt.x;
        prevY = pt.y;
      }
      if (!hitEnemy) {
        const direct = this.getEnemiesAt(cast.targetX, cast.targetY).find((e) => !this.isHeroAlly(e));
        if (direct && hasLineOfSight(f, h.x, h.y, cast.targetX, cast.targetY)) {
          hitEnemy = direct;
          landX = direct.x;
          landY = direct.y;
        }
      }

      if (hitEnemy) {
        const res = this.applyElementalSpellDamage(hitEnemy, baseDmg, 'earth', cast.spellName, { ignoreMagicProt: true, pureCrushEarth: true });
        let kbWallBonus = 0;
        const fromX = hitEnemy.x;
        const fromY = hitEnemy.y;
        if (!res.killed && hitEnemy.kind !== 'dummy' && !hitEnemy.isBoss) {
          const { hit } = this.shove(hitEnemy, Math.sign(hitEnemy.x - h.x) || (h.facing ?? 1), Math.sign(hitEnemy.y - h.y), 2);
          if (hit === 'wall' || hit === 'enemy') {
            kbWallBonus = 4;
            hitEnemy.hp -= kbWallBonus;
            if (hitEnemy.hp <= 0) this.onEnemyKilled(hitEnemy, 'wall');
          }
        }
        this.emit({
          type: 'boulder_kick', phase: 'hero',
          fromX: h.x, fromY: h.y, x: landX, y: landY, targetX: landX, targetY: landY,
          actorId: hitEnemy.id, enemyKind: hitEnemy.kind, element: 'earth',
          value: res.dmg + kbWallBonus, affinity: res.aff,
          text: `KAYA -${res.dmg + kbWallBonus}!`,
        });
        if (hitEnemy.x !== fromX || hitEnemy.y !== fromY || kbWallBonus > 0) {
          this.emit({
            type: 'knockback', phase: 'hero',
            fromX, fromY, x: hitEnemy.x, y: hitEnemy.y, actorId: hitEnemy.id, value: kbWallBonus,
            text: kbWallBonus > 0 ? `ÇARPMA -${kbWallBonus}!` : '2 KARE İTİLDİ!',
          });
        }
        this.addLog(`Dev kayayı tekmeledin! ${hitEnemy.name} -${res.dmg} saf Ezme/Toprak hasarı aldı ve savruldu!`, 'memory');
      } else {
        this.emit({ type: 'boulder_kick', phase: 'hero', fromX: h.x, fromY: h.y, x: landX, y: landY, targetX: landX, targetY: landY, element: 'earth', value: 0, text: 'PARÇALANDI!' });
        this.addLog('Dev kayayı fırlattın ve engele çarpıp parçalandı!', 'info');
      }
      this.emitNoise(landX, landY, 7);
      return;
    }

    // 5. TOPRAK 3 — GOLEM DÖNÜŞÜMÜ (7 Koruma, 8 Güç, 45 Golem Canı, ölürse zırh parçalanır!)
    if (cast.spellId === 'golem_form') {
      const savedHp = h.golemForm ? h.golemForm.savedHp : h.hp;
      const savedMaxHp = h.golemForm ? h.golemForm.savedMaxHp : h.maxHp;
      h.golemForm = {
        turnsRemaining: 12,
        golemHp: 45,
        golemMaxHp: 45,
        savedHp,
        savedMaxHp,
      };
      h.maxHp = 45;
      h.hp = 45;
      this.emit({ type: 'golem_transform', phase: 'hero', x: h.x, y: h.y, element: 'earth', text: 'GOLEM FORMU! (45 CAN)' });
      this.emitNoise(h.x, h.y, 6);
      this.addLog('Kaya zırh tüm bedenini sardı! 12 tur boyunca Golem Formu: 7 Koruma · 8 Güç · 45 Can!', 'memory');
      return;
    }

    // 6. HAVA 2 — HORTUM (4×4 alanda 5 tur çekici hortum)
    if (cast.spellId === 'cyclone_vortex') {
      if (!f.vortices) f.vortices = [];
      const vortex: VortexField = {
        id: this.state.nextEntityId++,
        cx: cast.targetX,
        cy: cast.targetY,
        turnsRemaining: 5,
        maxTurns: 5,
      };
      f.vortices.push(vortex);
      this.applyVortexPull(vortex);
      this.emitNoise(vortex.cx, vortex.cy, 7);
      this.addLog('Şiddetli Hortum açıldı! 5 tur boyunca çevredeki düşmanları merkeze çekecek!', 'memory');
      return;
    }

    // 7. ELEKTRİK 3 — YILDIRIM ATILIŞI (4 kare düşmanların içinden dash, yüksek elektrik hasar, %5 stun, %5 3t şaşırma)
    if (cast.spellId === 'thunder_dash') {
      const startX = h.x;
      const startY = h.y;
      const pathTiles = this.getSpellPreviewTiles('thunder_dash', cast.targetX, cast.targetY);
      const hitIds = new Set<number>();
      let landX = startX;
      let landY = startY;

      for (const pt of pathTiles) {
        for (const en of [...this.getEnemiesAt(pt.x, pt.y)]) {
          if (this.isHeroAlly(en) || hitIds.has(en.id)) continue;
          hitIds.add(en.id);
          const res = this.applyElementalSpellDamage(en, baseDmg, 'electric', cast.spellName);
          if (res.landed) {
            let note = '';
            if (!res.killed && Math.random() < 0.05 && this.applyControl(en, 'stun', 1)) {
              note += ' · SERSEM!';
              this.emit({ type: 'stun', phase: 'hero', x: en.x, y: en.y, actorId: en.id, text: 'SERSEM!' });
            }
            if (!res.killed && Math.random() < 0.05) {
              en.confusedTurns = Math.max(en.confusedTurns ?? 0, 3);
              note += ' · ŞAŞIRDI!';
            }
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `⚡ -${res.dmg}${note}` });
          }
        }
        if (this.getEnemiesAt(pt.x, pt.y).length === 0) {
          landX = pt.x;
          landY = pt.y;
        }
      }
      h.x = landX;
      h.y = landY;
      if (landX !== startX) h.facing = landX > startX ? 1 : -1;
      this.emit({
        type: 'thunder_dash', phase: 'hero',
        fromX: startX, fromY: startY, x: landX, y: landY, targetX: landX, targetY: landY,
        element: 'electric', areaTiles: pathTiles, text: 'YILDIRIM ATILIŞI!',
      });
      this.emitNoise(landX, landY, 6);
      this.addLog(`Yıldırım gibi atıldın (${hitIds.size} düşman çarpıldı)!`, 'memory');
      return;
    }

    // 8. AYDINLIK 2 — KUTSAL AYDINLIK (4×4 alan 7 tur aydınlatılır, ölümsüz/hayalet 4-5 hasar/tur, silah +2-4 aydınlık!)
    if (cast.spellId === 'radiant_sanctum') {
      if (!f.lightZones) f.lightZones = [];
      const zone: LightZone = {
        id: this.state.nextEntityId++,
        cx: cast.targetX,
        cy: cast.targetY,
        turnsRemaining: 7,
        maxTurns: 7,
      };
      f.lightZones.push(zone);
      const tiles: Array<{ x: number; y: number }> = [];
      for (let dy = -1; dy <= 2; dy++) {
        for (let dx = -1; dx <= 2; dx++) {
          const rx = zone.cx + dx;
          const ry = zone.cy + dy;
          if (rx < 0 || ry < 0 || rx >= f.width || ry >= f.height) continue;
          if (!hasLineOfSight(f, zone.cx, zone.cy, rx, ry)) continue;
          const rt = this.getTile(rx, ry);
          if (rt === Tile.SecretDoor) { this.setTile(rx, ry, Tile.DoorClosed); this.emit({ type: 'trap_found', phase: 'hero', x: rx, y: ry, text: 'GİZLİ KAPI!' }); }
          if (rt === Tile.TrapHidden) { this.setTile(rx, ry, Tile.TrapRevealed); this.emit({ type: 'trap_found', phase: 'hero', x: rx, y: ry, text: 'TUZAK!' }); }
          if (isWalkableTile(rt)) tiles.push({ x: rx, y: ry });
        }
      }
      this.gateMagic(tiles, 'light');
      this.emit({ type: 'light_sanctum', phase: 'hero', x: zone.cx, y: zone.cy, element: 'light', areaTiles: tiles, text: 'KUTSAL AYDINLIK (7T)!' });
      this.addLog('4×4 alan 7 tur boyunca Kutsal Aydınlık ile parladı — ölümsüzler yanacak ve silahın bu alanda parlayacak!', 'memory');
      return;
    }

    // 9. AYDINLIK 3 — FLAŞ PATLAMA (4 kare fener konisi: ağır ışık hasarı, hortlak 5t kör / normal 3t kör, dostları arındır!)
    if (cast.spellId === 'solar_flash') {
      const cone = this.getSpellPreviewTiles('solar_flash', cast.targetX, cast.targetY);
      const hitSet = new Set<number>();
      let cleansed = 0;
      // Also cleanse hero if hero has debuffs
      if (h.burnTurns > 0 || h.bleedTurns > 0 || (h.confusedTurns ?? 0) > 0 || (h.rootTurns ?? 0) > 0) {
        h.burnTurns = 0; h.bleedTurns = 0; h.confusedTurns = 0; h.rootTurns = 0;
        cleansed++;
      }
      for (const pt of cone) {
        for (const en of [...this.getEnemiesAt(pt.x, pt.y)]) {
          if (hitSet.has(en.id)) continue;
          hitSet.add(en.id);
          if (this.isHeroAlly(en)) {
            en.burnTurns = 0; en.chillTurns = 0; en.frozenTurns = 0; en.stunTurns = 0;
            en.confusedTurns = 0; en.blindTurns = 0; en.slowedTurns = 0; en.waterPrisonTurns = 0;
            cleansed++;
            this.emit({ type: 'curse_cleanse', phase: 'hero', x: en.x, y: en.y, text: 'ARINDIRILDI!' });
            continue;
          }
          const res = this.applyElementalSpellDamage(en, baseDmg, 'light', cast.spellName);
          if (res.landed) {
            let blindNote = '';
            if (!res.killed) {
              const baseBlind = isUndeadOrSpirit(en.kind) ? 5 : 3;
              const ctrl = this.computeControlSpell(baseBlind, en);
              if (ctrl.landed) {
                const dur = en.isBoss ? Math.min(2, ctrl.turns) : ctrl.turns;
                en.blindTurns = Math.max(en.blindTurns ?? 0, dur);
                blindNote = ` · KÖR ${dur}T!`;
              }
            }
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `✦ -${res.dmg}${blindNote}` });
          }
        }
      }
      this.gateMagic(cone, 'light');
      this.emit({ type: 'solar_flash', phase: 'hero', fromX: h.x, fromY: h.y, x: cast.targetX, y: cast.targetY, element: 'light', areaTiles: cone, text: 'FLAŞ PATLAMA!' });
      this.emitNoise(h.x, h.y, 7);
      this.addLog(`Flaş Patlama koniyi kör edici ışıkla doldurdu!${cleansed > 0 ? ` (${cleansed} dost arındırıldı)` : ''}`, 'memory');
      return;
    }

    // 10. KARANLIK 2 — DOMİNE ET (en fazla 3 canavar, mana mühürleme!)
    if (cast.spellId === 'dominate') {
      const target = this.getEnemiesAt(cast.targetX, cast.targetY).find((e) => !this.isHeroAlly(e));
      if (!target) {
        this.addLog('Domine Et bozuldu: hedef gözden kayboldu ya da menzilden çıktı!', 'warn');
        this.emit({ type: 'spell_cast_interrupt', phase: 'hero', x: h.x, y: h.y, element: 'dark', spellId: 'dominate' });
        return;
      }
      const restrict = getDominationRestriction(target);
      if (restrict) {
        this.addLog(restrict, 'warn');
        return;
      }
      const sealedCost = Math.max(4, Math.min(10, Math.round(target.maxHp / 5 + (target.str ?? 3) * 0.5)));
      const dominated = this.state.enemies
        .filter((e) => e.hp > 0 && e.dominatedByHero)
        .sort((a, b) => (a.dominateOrder ?? 0) - (b.dominateOrder ?? 0));
      let freedMana = 0;
      if (dominated.length >= 3) {
        const oldest = dominated[0];
        freedMana = oldest.sealedMana ?? 0;
        oldest.dominatedByHero = false;
        oldest.sealedMana = 0;
        oldest.state = 'hunting';
        this.addLog(`En eski dominen ${oldest.name} serbest bırakıldı (+${freedMana} Mana mührü açıldı).`, 'info');
      }
      if (this.getTotalSealedMana() + sealedCost > h.maxMp) {
        this.addLog(`Yeterli maksimum Mana yok! (${target.name} için ${sealedCost} Mana mühürlenmeli)`, 'warn');
        return;
      }
      h.dominateSeq = (h.dominateSeq ?? 0) + 1;
      target.dominatedByHero = true;
      if (target.carriesKey && target.guaranteedDrop) {
        // Artık dostun: üstündeki anahtarı ayağının dibine bırakır.
        this.state.groundItems.push({ ...target.guaranteedDrop, ...this.firmSpot(target.x, target.y) });
        target.guaranteedDrop = undefined;
        target.carriesKey = undefined;
      }
      target.dominateOrder = h.dominateSeq;
      target.sealedMana = sealedCost;
      target.passiveUntilHit = false;
      target.state = 'hunting';
      target.charging = false;
      target.pendingSpell = undefined;
      h.mp = Math.min(h.mp, this.getEffectiveMaxMp());
      this.emit({ type: 'dominate_bind', phase: 'hero', fromX: h.x, fromY: h.y, x: target.x, y: target.y, actorId: target.id, element: 'dark', text: `DOMİNE EDİLDİ! (${sealedCost} MP)` });
      this.addLog(`${target.name} artık senin dostun! (${sealedCost} Mana mühürlendi)`, 'memory');
      return;
    }

    // 11. KARANLIK 3 — HİZMETKAR ÇAĞIR (2 Gölge Hizmetkarı, en fazla 2, 6'şar Mana mühürler)
    if (cast.spellId === 'summon_servants') {
      // Remove any existing summoned servants first so max 2 is strictly enforced and mana reseals cleanly
      const oldServants = this.state.enemies.filter((e) => e.hp > 0 && e.summonedServant);
      if (oldServants.length > 0) {
        this.state.enemies = this.state.enemies.filter((e) => !e.summonedServant);
      }
      const perServantSeal = 6;
      const spawnedTiles: Array<{ x: number; y: number }> = [];
      const cx = cast.targetX;
      const cy = cast.targetY;
      const candidates: Array<{ x: number; y: number; dist: number }> = [];
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const sx = cx + dx;
          const sy = cy + dy;
          if (sx === h.x && sy === h.y) continue;
          if (sx < 1 || sy < 1 || sx >= f.width - 1 || sy >= f.height - 1) continue;
          const t = this.getTile(sx, sy);
          if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen || this.getEnemyAt(sx, sy)) continue;
          if (!hasLineOfSight(f, cx, cy, sx, sy)) continue;
          candidates.push({ x: sx, y: sy, dist: Math.hypot(sx - cx, sy - cy) });
        }
      }
      candidates.sort((a, b) => a.dist - b.dist);
      for (let i = 0; i < 2 && i < candidates.length; i++) {
        if (this.getTotalSealedMana() + perServantSeal > h.maxMp) break;
        const spot = candidates[i];
        const serv = createEnemyForDepth('shadow_servant', Math.max(1, f.depth), this.state.nextEntityId++, spot.x, spot.y);
        serv.summonedServant = true;
        serv.sealedMana = perServantSeal;
        serv.name = `Gölge Hizmetkarı ${i + 1}`;
        this.state.enemies.push(serv);
        spawnedTiles.push({ x: spot.x, y: spot.y });
      }
      h.mp = Math.min(h.mp, this.getEffectiveMaxMp());
      this.emit({ type: 'summon_servants', phase: 'hero', x: cx, y: cy, element: 'dark', areaTiles: spawnedTiles, text: `${spawnedTiles.length} HİZMETKAR ÇAĞRILDI!` });
      this.addLog(
        spawnedTiles.length > 0
          ? `${spawnedTiles.length} Gölge Hizmetkarı karanlıktan yükseldi (${spawnedTiles.length * perServantSeal} Mana mühürlendi)!`
          : 'Hizmetkar çağırmak için yeterli boş alan veya mühürlenebilir Mana yok!',
        spawnedTiles.length > 0 ? 'memory' : 'warn'
      );
      return;
    }
  }

  /** Executes 1 Tsunami wave band hit + wetting + lava cooling across active unobstructed lanes! */
  private applyTsunamiBand(wave: TsunamiWave): void {
    const f = this.state.floor;
    const perpX = -wave.dirY;
    const perpY = wave.dirX;
    if (!wave.activeLanes || wave.activeLanes.length !== 5) {
      wave.activeLanes = [true, true, true, true, true];
    }
    const waveTiles: Array<{ x: number; y: number }> = [];

    // First check every active lane's leading edge: if it hits a wall/pillar/closed door, that lane STOPS permanently!
    for (let i = -2; i <= 2; i++) {
      const idx = i + 2;
      if (!wave.activeLanes[idx]) continue;
      const fx = wave.frontX + perpX * i;
      const fy = wave.frontY + perpY * i;
      const outOfBounds = fx < 1 || fy < 1 || fx >= f.width - 1 || fy >= f.height - 1;
      const ft = outOfBounds ? Tile.Wall : this.getTile(fx, fy);
      if (ft === Tile.FlameGate) this.reactGate(fx, fy, 'water');
      if (outOfBounds || !isWalkableTile(ft) || ft === Tile.DoorClosed || ft === Tile.DoorFrozen) {
        wave.activeLanes[idx] = false;
        continue;
      }
      // Active lane flows across its 2-tile depth (front & trailing tile if also open!)
      for (let depthOff = 0; depthOff <= 1; depthOff++) {
        const tx = fx - wave.dirX * depthOff;
        const ty = fy - wave.dirY * depthOff;
        if (tx < 1 || ty < 1 || tx >= f.width - 1 || ty >= f.height - 1) continue;
        const t = this.getTile(tx, ty);
        if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen) continue;
        waveTiles.push({ x: tx, y: ty });
        if (f.hazards) f.hazards = f.hazards.filter((hz) => !(hz.x === tx && hz.y === ty && hz.kind === 'fire'));
        this.pourWaterAt(tx, ty, Tile.Water);
        for (const en of [...this.getEnemiesAt(tx, ty)]) {
          if (this.isHeroAlly(en) || wave.hitEnemyIds.includes(en.id)) continue;
          wave.hitEnemyIds.push(en.id);
          const res = this.applyElementalSpellDamage(en, wave.dmg, 'water', 'Tsunami');
          if (res.landed) {
            let stunNote = '';
            if (!res.killed) {
              const ctrl = this.computeControlSpell(1, en);
              if (ctrl.landed && this.applyControl(en, 'stun', ctrl.turns)) {
                stunNote = ` · SERSEM ${en.stunTurns}T!`;
              }
            }
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: tx, y: ty, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `TSUNAMİ -${res.dmg}${stunNote}` });
          }
        }
      }
    }
    if (waveTiles.length > 0) {
      this.sweepItems(waveTiles, wave.dirX, wave.dirY, 1, 'water');
      this.emit({ type: 'tsunami_surge', phase: 'hero', x: wave.frontX, y: wave.frontY, targetX: wave.frontX + wave.dirX, targetY: wave.frontY + wave.dirY, element: 'water', areaTiles: waveTiles });
    }
  }

  /** Pulls enemies inside a 4×4 Vortex toward center (LOS-blocked by walls!) and slows the 4-tile outer ring. */
  /** Yerden bir eşya eksiltir (yığındaysa yalnız birini). */
  private destroyGroundItem(it: Item): void {
    if ((it.qty ?? 1) > 1) it.qty!--;
    else this.state.groundItems = this.state.groundItems.filter((g) => g !== it);
  }

  /**
   * Yerdeki eşyaya çevrenin yaptığı: kâğıt yanar, et pişer, ateş iksiri alevde patlar, şişe ayazda çatlar.
   * Kırılan iksirin içi o kareye dökülür.
   */
  private reactGroundItems(): void {
    for (const it of [...this.state.groundItems]) {
      if (it.x === undefined || it.y === undefined || it.trialClue) continue;
      const x = it.x, y = it.y, tile = this.getTile(x, y);
      const kinds = (this.state.floor.hazards ?? []).filter((hz) => hz.x === x && hz.y === y).map((hz) => hz.kind);
      const lava = tile === Tile.Lava || tile === Tile.LavaSteamed;
      const hot = lava || kinds.includes('fire');
      const seen = this.isVisible(x, y);
      const name = this.getItemDisplayName(it);
      if (hot && it.visual === 'food_raw_meat') {
        this.cookOnGround(it, 'roast', seen);
      } else if (hot && it.visual === 'food_mushroom') {
        this.cookOnGround(it, 'ember_mushroom', seen);
      } else if (hot && it.visual === 'food_herb') {
        this.destroyGroundItem(it);
        if (seen) {
          this.emit({ type: 'item_burn', phase: 'hero', x, y, itemVisual: it.visual });
          this.addLog('Şifalı ot alevde kavrulup kül oldu.', 'info');
        }
      } else if (hot && (it.kind === 'scroll' || it.kind === 'spellbook')) {
        if (!lava && Math.random() >= (it.kind === 'scroll' ? PAPER_BURN_CHANCE : BOOK_BURN_CHANCE)) continue;
        this.destroyGroundItem(it);
        if (!lava && !isWaterMaterial(tile)) this.setDecal(x, y, 'ash');
        if (seen) {
          this.emit({ type: 'item_burn', phase: 'hero', x, y, itemVisual: it.visual });
          this.addLog(`${name} alevlerin içinde yanıp kül oldu.`, 'warn');
        }
      } else if (it.kind === 'potion' && it.potionColor) {
        const eff = this.state.potionTable[it.potionColor] ?? 'heal';
        const bursts = hot && eff === 'fire' && Math.random() < BOTTLE_BREAK_CHANCE;
        const freezes = !hot && eff !== 'frost' && kinds.includes('frost') && Math.random() < BOTTLE_BREAK_CHANCE;
        if (!bursts && !freezes) continue;
        this.destroyGroundItem(it);
        if (seen) {
          if (freezes) this.emit({ type: 'item_freeze', phase: 'hero', x, y, itemVisual: it.visual });
          this.addLog(freezes ? `${name} ayazda dondu ve şişesi çatladı!` : `${name} alevin içinde patladı!`, 'warn');
        }
        this.triggerPotionEffectAt(eff, x, y, it.potionColor, false);
      }
    }
  }

  private cookOnGround(it: Item, id: MealId, seen: boolean): void {
    const was = it.name, done = createFoodItem(it.id, id, it.qty ?? 1);
    it.visual = done.visual; it.name = done.name; it.desc = done.desc; it.power = done.power; it.rarity = done.rarity;
    if (!seen) return;
    this.addLog(`Yerdeki ${was} alevde pişti: ${done.name}.`, 'good');
    this.learnRecipe(id);
  }

  /** Rüzgârın ya da suyun taşıyabildiği eşyalar; sandık yerinden oynamaz. */
  private looseItemsAt(x: number, y: number): Item[] {
    return this.state.groundItems.filter((i) => i.kind !== 'chest' && i.x === x && i.y === y);
  }

  /** Boşluğun üstüne düşen eşya asılı kalmaz: en yakın sağlam kareye iner (kapalı sınavın arkasına değil). */
  private firmSpot(x: number, y: number): { x: number; y: number } {
    if (this.getTile(x, y) !== Tile.Chasm && this.getTile(x, y) !== Tile.DeepWater) return { x, y };
    const f = this.state.floor, h = this.state.hero;
    const shut = (f.trials ?? []).filter((t) => !t.open && !isInsideVault(t, h.x, h.y));
    let best = { x, y }, bestD = Infinity;
    for (let ty = Math.max(0, y - 9); ty <= Math.min(f.height - 1, y + 9); ty++) {
      for (let tx = Math.max(0, x - 9); tx <= Math.min(f.width - 1, x + 9); tx++) {
        const t = this.getTile(tx, ty);
        if (!isWalkableTile(t) || t === Tile.Lava || t === Tile.StairsDown || t === Tile.TrapHidden || t === Tile.TrapRevealed) continue;
        if ((f.blocks ?? []).some((b) => b.x === tx && b.y === ty) || shut.some((s) => isInsideVault(s, tx, ty))) continue;
        const d = Math.hypot(tx - x, ty - y) + Math.hypot(tx - h.x, ty - h.y) * 0.01;
        if (d < bestD) { bestD = d; best = { x: tx, y: ty }; }
      }
    }
    return best;
  }

  /** from: eşyayı üstünden uçuran ya da karnından saçan adlı düşman */
  private flingItem(it: Item, x: number, y: number, by: 'air' | 'water', from?: { id: number; how: 'gust' | 'belly' }): void {
    const fromX = it.x!, fromY = it.y!;
    if (fromX === x && fromY === y) return;
    it.x = x; it.y = y;
    this.emit({ type: 'item_fling', phase: 'hero', x, y, fromX, fromY, droppedItemId: it.id, itemVisual: it.visual, itemQuality: it.quality, element: by, ...(from ? { actorId: from.id, flung: from.how } : {}) });
  }

  /** Hortum: alanındaki eşyaları kapıp çevreye rastgele savurur; şişeler çarpınca kırılabilir. */
  private whirlItems(cx: number, cy: number, tiles: Array<{ x: number; y: number }>): void {
    const h = this.state.hero;
    const items = tiles.flatMap((p) => this.looseItemsAt(p.x, p.y));
    if (items.length === 0) return;
    const spots: Array<{ x: number; y: number }> = [];
    for (let dy = -3; dy <= 3; dy++) {
      for (let dx = -3; dx <= 3; dx++) {
        const x = cx + dx, y = cy + dy, t = this.getTile(x, y);
        if ((dx === 0 && dy === 0) || (x === h.x && y === h.y) || !isWalkableTile(t)) continue;
        if (t === Tile.DoorClosed || t === Tile.DoorFrozen || t === Tile.StairsDown || t === Tile.Lava || t === Tile.LavaSteamed) continue;
        if (this.getItemAt(x, y) || !this.hasClearShotTilePath(cx, cy, x, y)) continue;
        spots.push({ x, y });
      }
    }
    for (const it of items) {
      if (spots.length === 0) return;
      const [to] = spots.splice(Math.floor(Math.random() * spots.length), 1);
      this.flingItem(it, to.x, to.y, 'air');
      if (it.kind === 'potion' && it.potionColor && Math.random() < BOTTLE_DROP_BREAK_CHANCE) {
        this.destroyGroundItem(it);
        if (this.isVisible(to.x, to.y)) this.addLog(`Hortum ${this.getItemDisplayName(it)} şişesini yere çarpıp kırdı!`, 'warn');
        this.triggerPotionEffectAt(this.state.potionTable[it.potionColor] ?? 'heal', to.x, to.y, it.potionColor, false);
      }
    }
  }

  /** Düz itiş: yoldaki eşyalar en çok `far` kare ileri kayar. */
  private sweepItems(tiles: Array<{ x: number; y: number }>, dx: number, dy: number, far: number, by: 'air' | 'water'): void {
    const moving = tiles.flatMap((p) => this.looseItemsAt(p.x, p.y));
    for (const it of moving) {
      let x = it.x!, y = it.y!;
      for (let i = 0; i < far && this.canPassStep(x, y, x + dx, y + dy); i++) {
        const t = this.getTile(x + dx, y + dy);
        if (t === Tile.StairsDown || t === Tile.Lava || t === Tile.LavaSteamed) break;
        x += dx; y += dy;
      }
      this.flingItem(it, x, y, by);
    }
  }

  private applyVortexPull(vortex: VortexField): void {
    const h = this.state.hero;
    const f = this.state.floor;
    const pullTiles: Array<{ x: number; y: number }> = [];
    for (let dy = -1; dy <= 2; dy++) {
      for (let dx = -1; dx <= 2; dx++) {
        const px = vortex.cx + dx;
        const py = vortex.cy + dy;
        if (isWalkableTile(this.getTile(px, py)) && hasLineOfSight(f, vortex.cx, vortex.cy, px, py)) {
          pullTiles.push({ x: px, y: py });
        }
      }
    }
    for (const en of this.state.enemies) {
      if (en.hp <= 0 || this.isHeroAlly(en) || en.kind === 'dummy' || en.isBoss) continue;
      if (!hasLineOfSight(f, vortex.cx, vortex.cy, en.x, en.y)) continue;
      const dist = Math.hypot(en.x - vortex.cx, en.y - vortex.cy);
      const in4x4 = en.x >= vortex.cx - 1 && en.x <= vortex.cx + 2 && en.y >= vortex.cy - 1 && en.y <= vortex.cy + 2;
      if (in4x4) {
        const steps = dist <= 1.6 ? 2 : 1;
        for (let s = 0; s < steps; s++) {
          if (en.x === vortex.cx && en.y === vortex.cy) break;
          const nx = en.x + Math.sign(vortex.cx - en.x);
          const ny = en.y + Math.sign(vortex.cy - en.y);
          if (!this.canPassStep(en.x, en.y, nx, ny)) break;
          if (nx === h.x && ny === h.y) break;
          if ((nx !== vortex.cx || ny !== vortex.cy) && this.getEnemyAt(nx, ny)) break;
          en.x = nx;
          en.y = ny;
          en.charging = false;
        }
        this.provokeEnemy(en);
      } else if (dist <= 4.2) {
        en.slowedTurns = Math.max(en.slowedTurns ?? 0, 2);
      }
    }
    // Hortum önüne geleni kapar: dumanı dağıtır, suyu serper, alevi döndürür.
    const wet = pullTiles.some((p) => isWaterMaterial(this.getTile(p.x, p.y)));
    const lit = pullTiles.some((p) => (f.hazards ?? []).some((z) => z.x === p.x && z.y === p.y && z.kind === 'fire'));
    for (const p of pullTiles) {
      this.dropFilms(p.x, p.y, ['smoke', 'steam']);
      if (f.hazards) f.hazards = f.hazards.filter((z) => z.x !== p.x || z.y !== p.y || z.kind !== 'poison');
      for (const en of this.getEnemiesAt(p.x, p.y)) {
        if (this.isHeroAlly(en)) continue;
        if (wet) this.soak(en);
        else if (lit && getAffinity(en, 'fire') > 0 && !en.magicImmune) this.igniteEnemy(en, 2);
      }
      if (wet && h.x === p.x && h.y === p.y) this.soakHero();
    }
    if (wet) this.emit({ type: 'water_spray', phase: 'hero', fromX: vortex.cx, fromY: vortex.cy, x: vortex.cx, y: vortex.cy, areaTiles: pullTiles });
    this.emit({ type: 'vortex_pull', phase: 'hero', x: vortex.cx, y: vortex.cy, element: 'air', areaTiles: pullTiles });
    this.whirlItems(vortex.cx, vortex.cy, pullTiles);
  }

  /** When a Vortex expires, gently separates stacked enemies onto adjacent free walkable tiles! */
  private scatterStackedEnemiesAt(cx: number, cy: number): void {
    const h = this.state.hero;
    const stacked = this.getEnemiesAt(cx, cy);
    if (stacked.length <= 1) return;
    const offsets: Array<[number, number]> = [
      [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1],
      [2, 0], [-2, 0], [0, 2], [0, -2],
    ];
    for (let i = 1; i < stacked.length; i++) {
      const en = stacked[i];
      for (const [dx, dy] of offsets) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx === h.x && ny === h.y) continue;
        const t = this.getTile(nx, ny);
        if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.DoorFrozen) continue;
        if (this.getEnemyAt(nx, ny)) continue;
        en.x = nx;
        en.y = ny;
        break;
      }
    }
  }

  /** Taş Sur'un kareleri: atış yönüne dik üç kare; dolu ya da özel zeminler atlanır. */
  private rampartTiles(gx: number, gy: number): Point[] {
    const h = this.state.hero, f = this.state.floor;
    const flat = Math.abs(gx - h.x) >= Math.abs(gy - h.y), out: Point[] = [];
    for (const i of [0, -1, 1]) {
      const x = gx + (flat ? 0 : i), y = gy + (flat ? i : 0), t = this.getTile(x, y);
      if (!RAMPART_GROUND.has(t)) continue;
      if ((x === h.x && y === h.y) || this.getItemAt(x, y) || (f.roomProps ?? []).some((q) => q.x === x && q.y === y) || !hasLineOfSight(f, h.x, h.y, x, y)
        || (f.merchant?.x === x && f.merchant.y === y) || (f.weaponMaster?.x === x && f.weaponMaster.y === y)) continue;
      out.push({ x, y });
    }
    return out;
  }

  /** 4. seviye büyülerin sonucu; atılamıyorsa nedenini yazar ve false döner. */
  private castMastery(id: string, gx: number, gy: number, dmg: number): boolean {
    const h = this.state.hero, f = this.state.floor;
    const foes = () => this.state.enemies.filter((o) => o.hp > 0 && !o.passiveUntilHit && !this.isHeroAlly(o) && this.isVisible(o.x, o.y));
    const hurt = (en: Enemy, elem: MagicElement, name: string) => {
      const res = this.applyElementalSpellDamage(en, dmg, elem, name);
      if (res.landed) this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `-${res.dmg}` });
      return res;
    };
    if (gx !== h.x) h.facing = gx > h.x ? 1 : -1;

    if (id === 'ember_walk') {
      h.emberWalk = 9;
      h.burnTurns = h.chillTurns = h.wetTurns = 0;
      this.emit({ type: 'ember_walk', phase: 'hero', x: h.x, y: h.y, element: 'fire' });
      this.addLog('Ayakların köze döndü. 8 tur ateş ve lav sana işlemez.', 'memory');
      return true;
    }

    if (id === 'deep_freeze') {
      const tiles = this.areaAround(h.x, h.y, 7.4).filter((p) => this.isVisible(p.x, p.y)), froze: Point[] = [];
      const soaked = new Set(foes().filter((o) => (o.wetTurns ?? 0) > 0 || (o.waterPrisonTurns ?? 0) > 0 || (!isFlying(o.kind) && isWaterMaterial(this.getTile(o.x, o.y)))).map((o) => o.id));
      for (const p of tiles) {
        const t = this.getTile(p.x, p.y), burning = (f.hazards ?? []).some((z) => z.x === p.x && z.y === p.y && z.kind === 'fire');
        if (burning) {
          f.hazards = f.hazards.filter((z) => z.x !== p.x || z.y !== p.y || z.kind !== 'fire');
          this.steamAt(p.x, p.y);
        }
        if (t === Tile.Lava || t === Tile.LavaSteamed) {
          this.setTile(p.x, p.y, Tile.CooledLava);
          froze.push(p);
        } else if (isWaterMaterial(t)) {
          const ice = getTileMaterial(t).freezesTo;
          if (ice === undefined) continue;
          this.setTile(p.x, p.y, ice);
          froze.push(p);
        } else if (burning) froze.push(p);
      }
      for (const t of f.trials ?? []) if ((t.id === 'flame' || t.id === 'flood') && !t.open && Math.hypot(t.x - h.x, t.y - h.y) <= 7.4 && this.hasClearShotTilePath(h.x, h.y, t.x, t.y)) this.reactGate(t.x, t.y, 'frost');
      h.burnTurns = 0;
      let iced = 0;
      for (const o of foes()) {
        if (Math.hypot(o.x - h.x, o.y - h.y) > 7.4) continue;
        const res = hurt(o, 'water', 'Büyük Ayaz');
        if (!res.landed || o.hp <= 0) continue;
        o.burnTurns = 0;
        if (soaked.has(o.id)) {
          o.wetTurns = 0;
          if (this.applyControl(o, 'frozen', 4)) iced++;
        } else {
          o.chillTurns = 1;
          o.slowedTurns = Math.max(o.slowedTurns ?? 0, 4);
        }
      }
      this.emit({ type: 'deep_freeze', phase: 'hero', x: h.x, y: h.y, element: 'water', areaTiles: froze });
      this.addLog(iced > 0 ? `Ayaz her yanı sardı, ${iced} düşman dondu!` : 'Ayaz her yanı sardı.', 'memory');
      return true;
    }

    if (id === 'stone_rampart') {
      const tiles = this.rampartTiles(gx, gy), up: Point[] = [];
      const flat = Math.abs(gx - h.x) >= Math.abs(gy - h.y), dx = flat ? Math.sign(gx - h.x) : 0, dy = flat ? 0 : Math.sign(gy - h.y);
      if (!tiles.length) {
        this.addLog('Burada duvar yükselecek yer yok.', 'warn');
        return false;
      }
      for (const p of tiles) {
        const on = this.getEnemyAt(p.x, p.y);
        if (on && !this.isHeroAlly(on) && !on.passiveUntilHit) {
          hurt(on, 'earth', 'Taş Sur');
          if (on.hp > 0 && on.kind !== 'dummy' && !on.isBoss) {
            const x = on.x, y = on.y;
            this.shove(on, dx, dy, 1);
            if (on.x !== x || on.y !== y) this.emit({ type: 'knockback', phase: 'hero', fromX: x, fromY: y, x: on.x, y: on.y, actorId: on.id });
          }
        }
        // Ezilenin düşürdüğü eşya taşın altında kalmasın
        if (this.getEnemyAt(p.x, p.y) || this.getItemAt(p.x, p.y)) continue;
        const under = this.getTile(p.x, p.y);
        this.setTile(p.x, p.y, Tile.Rubble);
        (f.blocks ??= []).push({ x: p.x, y: p.y, hp: RAMPART_HP, max: RAMPART_HP, turns: 13, under: under === Tile.Grass ? Tile.GrassTrampled : under });
        up.push(p);
      }
      this.emit({ type: 'stone_rampart', phase: 'hero', x: gx, y: gy, element: 'earth', areaTiles: up });
      this.emitNoise(gx, gy, 6);
      this.addLog('Yerden taş bir sur yükseldi. 12 tur ayakta kalır.', 'memory');
      this.refreshVisionAndEchoes();
      return true;
    }

    if (id === 'wind_wall') {
      h.windWall = 7;
      for (const p of this.areaAround(h.x, h.y, 2.5)) this.dropFilms(p.x, p.y, ['smoke', 'steam']);
      f.hazards = (f.hazards ?? []).filter((z) => z.kind !== 'poison' || Math.hypot(z.x - h.x, z.y - h.y) > 2.5);
      this.emit({ type: 'wind_wall', phase: 'hero', x: h.x, y: h.y, element: 'air' });
      this.addLog('Rüzgâr çevrende dönmeye başladı. 6 tur seni korur.', 'memory');
      return true;
    }

    if (id === 'storm_rod' || id === 'light_decoy') {
      const t = this.getTile(gx, gy);
      if (!isWalkableTile(t) || t === Tile.DoorClosed || t === Tile.StairsDown || this.getEnemyAt(gx, gy) || (gx === h.x && gy === h.y)) {
        this.addLog(id === 'storm_rod' ? 'Direk için boş bir kare seç.' : 'Suret için boş bir kare seç.', 'warn');
        return false;
      }
      if (id === 'storm_rod') {
        (f.rods ??= []).push({ id: this.state.nextEntityId++, x: gx, y: gy, turns: 9, dmg });
        this.emit({ type: 'storm_rod', phase: 'hero', x: gx, y: gy, fromX: h.x, fromY: h.y, element: 'electric' });
        this.addLog('Yıldırım Direği dikildi. 8 tur çevresini çarpar.', 'memory');
      } else {
        f.decoy = { id: this.state.nextEntityId++, x: gx, y: gy, turns: 9, hits: 3, facing: h.facing ?? 1 };
        this.emit({ type: 'light_decoy', phase: 'hero', x: gx, y: gy, fromX: h.x, fromY: h.y, element: 'light' });
        this.addLog('Işıktan bir kopyan belirdi. Düşmanlar onu sen sanacak.', 'memory');
      }
      return true;
    }

    const bound = foes().filter((o) => !o.submerged && Math.hypot(o.x - h.x, o.y - h.y) <= 6.5).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y)).slice(0, 4);
    if (bound.length < 2) {
      this.addLog('Ruh Bağı için yakınında en az iki düşman görmelisin.', 'warn');
      return false;
    }
    f.soulLink = { turns: 9, links: bound.map((o) => ({ id: o.id, hp: o.hp, x: o.x, y: o.y })) };
    this.emit({ type: 'soul_bind', phase: 'hero', x: h.x, y: h.y, element: 'dark', areaTiles: bound.map((o) => ({ x: o.x, y: o.y })) });
    this.addLog(`${bound.length} düşmanın ruhu birbirine bağlandı.`, 'memory');
    return true;
  }

  /** Bağlı düşmanlardan biri can kaybettiyse yarısını ötekiler de çeker. Hasarın nereden geldiği önemsiz. */
  private shareSoulPain(): void {
    const sl = this.state.floor.soulLink;
    if (!sl) return;
    const now = sl.links.map((l) => ({ was: l.hp, at: { x: l.x, y: l.y }, en: this.state.enemies.find((o) => o.id === l.id) }));
    const lost = now.map(({ was, en }) => (en && this.isHeroAlly(en) ? 0 : Math.max(0, was - Math.max(0, en?.hp ?? 0))));
    now.forEach(({ en }, i) => {
      // Aynı anda birkaçı vurulduysa en büyük yara geçer; toplansaydı alan büyüsü kendini katlardı.
      const pain = Math.round(Math.max(0, ...lost.filter((_, j) => j !== i)) / 2);
      if (!en || en.hp <= 0 || pain <= 0 || this.isHeroAlly(en)) return;
      const from = lost.reduce((best, v, j) => (j !== i && v > (best < 0 ? 0 : lost[best]) ? j : best), -1), src = this.state.enemies.find((o) => o.id === sl.links[from]?.id) ?? now[from]?.at;
      en.hp -= pain;
      en.hitFlash = 1;
      this.provokeEnemy(en);
      if (en.state === 'sleeping') en.state = 'hunting';
      this.emit({ type: 'soul_pain', phase: 'hero', target: 'enemy', x: en.x, y: en.y, fromX: src?.x, fromY: src?.y, actorId: en.id, enemyKind: en.kind, value: pain, text: `-${pain}` });
      if (en.kind === 'dummy') { if (en.hp <= 100) en.hp = en.maxHp; }
      else if (en.hp <= 0) this.onEnemyKilled(en, 'magic');
    });
    sl.links = now.filter(({ en }) => en && en.hp > 0 && !this.isHeroAlly(en)).map(({ en }) => ({ id: en!.id, hp: en!.hp, x: en!.x, y: en!.y }));
    if (sl.links.length < 2) this.state.floor.soulLink = undefined;
  }

  /** Sur eskir, direk çarpar, suret solar. */
  private tickMasteries(): void {
    const f = this.state.floor, h = this.state.hero;
    if (f.soulLink && --f.soulLink.turns <= 0) {
      f.soulLink = undefined;
      this.addLog('Ruh Bağı çözüldü.', 'info');
    }
    for (const b of [...(f.blocks ?? [])]) {
      if (b.turns === undefined || --b.turns > 0) continue;
      this.setTile(b.x, b.y, b.under ?? Tile.Floor);
      this.emit({ type: 'rampart_fall', phase: 'hero', x: b.x, y: b.y });
    }
    for (const r of f.rods ?? []) {
      if (--r.turns <= 0) continue;
      const near = (x: number, y: number, range: number, hit: Enemy[]) => this.state.enemies
        .filter((o) => o.hp > 0 && !this.isHeroAlly(o) && !o.passiveUntilHit && !hit.includes(o) && Math.hypot(o.x - x, o.y - y) <= range && hasLineOfSight(f, x, y, o.x, o.y))
        .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y));
      const first = near(r.x, r.y, 3.3, [])[0];
      if (!first) continue;
      const hit = [first];
      while (hit.length < 4) {
        const last = hit[hit.length - 1], next = near(last.x, last.y, 3.3, hit).find((o) => (o.wetTurns ?? 0) > 0 || isWaterMaterial(this.getTile(o.x, o.y)));
        if (!next) break;
        hit.push(next);
      }
      this.emit({ type: 'rod_strike', phase: 'hero', x: r.x, y: r.y, element: 'electric', chainPoints: [{ x: r.x, y: r.y }, ...hit.map((o) => ({ x: o.x, y: o.y }))] });
      for (const o of hit) {
        const res = this.applyElementalSpellDamage(o, r.dmg, 'electric', 'Yıldırım Direği');
        if (!this.canEnemySeeHero(o)) { o.lastSeenX = r.x; o.lastSeenY = r.y; }
        if (res.landed) this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: o.x, y: o.y, actorId: o.id, enemyKind: o.kind, value: res.dmg, affinity: res.aff, text: `-${res.dmg}` });
      }
    }
    f.rods = (f.rods ?? []).filter((r) => r.turns > 0);
    if (f.decoy && --f.decoy.turns <= 0) this.burstDecoy();
    if ((h.windWall ?? 0) > 0 && --h.windWall! === 0) this.addLog('Rüzgâr Kalkanı dindi.', 'info');
    if ((h.emberWalk ?? 0) > 0) {
      h.emberWalk!--;
      const t = this.getTile(h.x, h.y), hot = t === Tile.Lava || t === Tile.LavaSteamed;
      if (h.emberWalk === 0) this.addLog('Ayaklarındaki köz söndü.', 'info');
      else if (h.emberWalk! <= 2 && hot) this.addLog('Köz sönmek üzere, lavdan çık!', 'danger');
    }
  }

  /** Suret dağılırken parlar: dibindekiler ışık yer ve kör olur. */
  private burstDecoy(): void {
    const d = this.state.floor.decoy;
    if (!d) return;
    this.state.floor.decoy = undefined;
    this.emit({ type: 'decoy_burst', phase: 'hero', x: d.x, y: d.y, element: 'light' });
    const m = this.getLearnedSpells().find((s) => s.spellId === 'light_decoy');
    for (const o of this.state.enemies.filter((q) => q.hp > 0 && !this.isHeroAlly(q) && Math.max(Math.abs(q.x - d.x), Math.abs(q.y - d.y)) <= 1)) {
      const res = this.applyElementalSpellDamage(o, m ? this.getSpellScaledDmg(m) : 6, 'light', 'Işık Sureti');
      if (!res.landed) continue;
      this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: o.x, y: o.y, actorId: o.id, enemyKind: o.kind, value: res.dmg, affinity: res.aff, text: `-${res.dmg}` });
      if (!res.killed && !o.isBoss) o.blindTurns = Math.max(o.blindTurns ?? 0, 3);
    }
  }

  /** Sureti gören düşman onu kahraman sanır: ona yürür, ona vurur. Dibindeysen kanmaz. */
  private lureByDecoy(enemy: Enemy): boolean {
    const d = this.state.floor.decoy, h = this.state.hero;
    if (!d || enemy.isBoss) return false;
    const far = Math.max(Math.abs(d.x - enemy.x), Math.abs(d.y - enemy.y)), toHero = Math.max(Math.abs(h.x - enemy.x), Math.abs(h.y - enemy.y));
    if (far > 8 || (toHero <= 1 && far > 1) || !hasLineOfSight(this.state.floor, enemy.x, enemy.y, d.x, d.y)) return false;
    enemy.state = 'hunting';
    enemy.searchTurns = undefined;
    enemy.charging = false;
    enemy.pendingSpell = undefined;
    enemy.aimTargetX = enemy.aimTargetY = undefined;
    enemy.sawHeroLastTurn = false;
    enemy.lastSeenX = d.x;
    enemy.lastSeenY = d.y;
    enemy.lookDx = Math.sign(d.x - enemy.x);
    enemy.lookDy = Math.sign(d.y - enemy.y);
    if (d.x !== enemy.x) enemy.facing = d.x > enemy.x ? 1 : -1;
    const shot = far > 1 && !!enemy.rangedRange && Math.hypot(d.x - enemy.x, d.y - enemy.y) <= enemy.rangedRange + 0.35 && this.hasClearShotTilePath(enemy.x, enemy.y, d.x, d.y);
    if (far > 1 && !shot) {
      this.moveEnemyOneStepToward(enemy, d.x, d.y);
      return true;
    }
    d.hits--;
    this.emit({ type: 'decoy_hit', phase: 'enemy', x: d.x, y: d.y, fromX: enemy.x, fromY: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, ranged: shot });
    if (d.hits <= 0) this.burstDecoy();
    return true;
  }

  /** Rüzgâr Kalkanı: dibine geleni savurur. Arkası kapalı olan yerinde kalır ve vurabilir. */
  private windRepel(enemy: Enemy): boolean {
    const h = this.state.hero;
    if ((h.windWall ?? 0) <= 0 || enemy.isBoss || Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) > 1) return false;
    const x = enemy.x, y = enemy.y, dx = Math.sign(x - h.x), dy = Math.sign(y - h.y);
    const res = this.shove(enemy, dx, dy, 2);
    if (res.hit === 'chasm') return true;
    if (enemy.x === x && enemy.y === y) return false;
    enemy.charging = false;
    if (res.hit) {
      const dmg = Math.max(1, Math.round(SLAM_DMG * getAffinity(enemy, 'crush')));
      enemy.hp -= dmg;
      enemy.hitFlash = 1;
      this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: dmg, dmgType: 'crush', text: `-${dmg}` });
    }
    this.emit({ type: 'knockback', phase: 'enemy', fromX: x, fromY: y, x: enemy.x, y: enemy.y, actorId: enemy.id, element: 'air' });
    if (enemy.hp <= 0) this.onEnemyKilled(enemy, 'wall');
    return true;
  }

  /** Rüzgâr Kalkanı oku ve büyüyü atana çevirir. */
  private windReturn(attacker: Enemy, raw: number, source: string, element?: MagicElement): void {
    const h = this.state.hero, dmg = Math.max(1, Math.round(raw * 0.6));
    attacker.hp -= dmg;
    attacker.hitFlash = 1;
    this.emit({ type: 'wind_return', phase: 'enemy', x: h.x, y: h.y, fromX: attacker.x, fromY: attacker.y, actorId: attacker.id, enemyKind: attacker.kind, element, value: dmg, text: `-${dmg}` });
    this.addLog(`Rüzgâr ${source} atışını geri çevirdi (-${dmg}).`, 'good');
    if (attacker.hp <= 0) this.onEnemyKilled(attacker, 'magic');
  }

  /**
   * 7-Element Spellcasting Engine (casts from hero.learnedSpells!):
   * Supports instant spells, unstoppable multi-turn Casting spells, self-buffs, and directional pushes!
   */
  castSpellAtTile(
    spellIdOrItemId: number,
    gx: number,
    gy: number,
    pushDir?: { dx: number; dy: number }
  ): { cast: boolean; hitEnemyId: number | null; startedCasting?: boolean } {
    if (this.folkCalm) return this.withFolk(() => this.castSpellAtTile(spellIdOrItemId, gx, gy, pushDir));
    const h = this.state.hero;
    if (this.hushed(h.x, h.y) && !h.casting) {
      this.emit({ type: 'hush_cast', phase: 'hero', x: h.x, y: h.y });
      this.addLog('Suskun Derviş sözünü aldı: ondan iki kare uzaklaşmadan büyü yapamazsın.', 'warn');
      return { cast: false, hitEnemyId: null };
    }
    if ((h.spellLockTurns ?? 0) > 0) {
      this.addLog(`Asan boşaldı: ${h.spellLockTurns} tur daha büyü yapamazsın.`, 'warn');
      return { cast: false, hitEnemyId: null };
    }
    const free = (h.freeSpellTurns ?? 0) > 0 && h.frozenTurns <= 0 && (h.stunTurns ?? 0) <= 0
      && !(this.getLearnedSpellById(spellIdOrItemId)?.spellId === 'dominate' && this.getEnemiesAt(gx, gy).some((e) => e.dominatedByHero));
    this.spellKilled = false;
    const res = this.castSpellInner(spellIdOrItemId, gx, gy, pushDir);
    if (res.cast && !h.casting) {
      const sp = this.getLearnedSpellById(spellIdOrItemId) ?? this.getItemById(spellIdOrItemId);
      this.afterSpell(sp?.spellId, sp?.spellElement, this.spellPaid, { x: gx, y: gy });
    }
    if (free && res.cast) {
      h.freeSpellTurns = 0;
      h.spellLockTurns = OVERFLOW_LOCK + (h.casting ? h.casting.turnsRemaining : 0);
      this.addLog(`Taşan güçle bedava büyü yaptın; ${OVERFLOW_LOCK} tur büyü yok.`, 'memory');
    }
    return res;
  }

  private castSpellInner(
    spellIdOrItemId: number,
    gx: number,
    gy: number,
    pushDir?: { dx: number; dy: number }
  ): { cast: boolean; hitEnemyId: number | null; startedCasting?: boolean } {
    if (!this.state.alive) return { cast: false, hitEnemyId: null };
    const h = this.state.hero;
    if (h.casting) {
      this.addLog('Şu an başka bir büyü için yoğunlaşıyorsun!', 'warn');
      return { cast: false, hitEnemyId: null };
    }
    if (h.weaponChannel) {
      this.addLog('Kasırga Dönüşü sırasında büyü yapamazsın — sadece hareket edebilirsin!', 'warn');
      return { cast: false, hitEnemyId: null };
    }
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Büyü yapamıyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { cast: true, hitEnemyId: null };
    }
    if ((h.stunTurns ?? 0) > 0) {
      this.addLog(`Sersem haldesin! Büyü yapamıyorsun (${h.stunTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { cast: true, hitEnemyId: null };
    }
    const learned = this.getLearnedSpellById(spellIdOrItemId);
    const spell: {
      id: number;
      spellId: string;
      name: string;
      spellElement: MagicElement;
      dmg: number;
      mpCost: number;
      range: number;
      castTurns: number;
      cooldown: number;
      selfCast: boolean;
    } | null = learned
      ? {
          id: learned.id,
          spellId: learned.spellId,
          name: learned.name,
          spellElement: learned.spellElement,
          dmg: learned.dmg,
          mpCost: learned.mpCost,
          range: learned.range,
          castTurns: learned.castTurns ?? 0,
          cooldown: learned.cooldown ?? 0,
          selfCast: !!learned.selfCast,
        }
      : (() => {
          const it = this.getItemById(spellIdOrItemId);
          if (!it || it.kind !== 'spellbook' || !it.spellElement || it.isBlankBook) return null;
          return {
            id: it.id,
            spellId: it.spellId ?? `${it.spellElement}_${it.bookTier ?? 1}`,
            name: it.spellName ?? it.name,
            spellElement: it.spellElement,
            dmg: it.dmg ?? 4,
            mpCost: it.mpCost ?? it.power ?? 4,
            range: it.range ?? 4,
            castTurns: it.castTurns ?? 0,
            cooldown: it.cooldown ?? 0,
            selfCast: !!it.selfCast,
          };
        })();
    if (!spell) return { cast: false, hitEnemyId: null };
    if (spell.castTurns > 0 && this.hasPerk('swift_mind')) spell.castTurns--;

    // Çok aşırı yük: ellerin zırhın altında, ağır büyüler yapılamaz.
    const spellTier = learned?.bookTier ?? this.getItemById(spellIdOrItemId)?.bookTier ?? 1;
    if (spellTier >= 2 && this.getHeroStats().loadTier === 2) {
      this.addLog(`Yükün çok ağır! ${spell.name} yapılamaz — yükünü sınırın 1,5 katının altına indir.`, 'warn');
      return { cast: false, hitEnemyId: null };
    }

    // Cooldown check
    const cdLeft = this.getSpellCooldown(spell.spellId);
    if (cdLeft > 0) {
      this.addLog(`${spell.name} henüz hazır değil (${cdLeft} tur bekleme süresi).`, 'warn');
      return { cast: false, hitEnemyId: null };
    }

    // Dark 2 (Domine Et) on our OWN dominated ally -> instant free release!
    if (spell.spellId === 'dominate') {
      const ownDom = this.getEnemiesAt(gx, gy).find((e) => e.dominatedByHero);
      if (ownDom) {
        const freed = ownDom.sealedMana ?? 0;
        ownDom.dominatedByHero = false;
        ownDom.sealedMana = 0;
        ownDom.state = 'hunting';
        this.emit({ type: 'curse_cleanse', phase: 'hero', x: ownDom.x, y: ownDom.y, text: `SERBEST (+${freed} MP)` });
        this.addLog(`${ownDom.name} serbest bırakıldı (+${freed} mühürlü Mana açıldı).`, 'info');
        this.endHeroTurn(false);
        return { cast: true, hitEnemyId: null };
      }
    }

    const mpCost = this.getSpellEffectiveMpCost(learned ?? this.getItemById(spellIdOrItemId)!);
    if (!this.canAffordSpell(learned ?? this.getItemById(spellIdOrItemId)!)) {
      this.addLog(`Yetersiz Mana! ${spell.name} için ${mpCost} Mana gerekli (Mevcut: ${h.mp}).`, 'warn');
      return { cast: false, hitEnemyId: null };
    }

    const elem = spell.spellElement;
    const maxR = spell.range ?? 4;
    const allowSelfTarget =
      spell.selfCast ||
      (elem === 'light' && spellTier < 4) ||
      spell.spellId === 'cyclone_vortex' ||
      spell.spellId === 'magma_ground' ||
      spell.spellId === 'summon_servants' ||
      spell.spellId === 'gale_force';
    if (!allowSelfTarget && gx === h.x && gy === h.y) {
      this.addLog('Bu büyüyü kendi üzerine atamazsın — bir hedef kare seç!', 'warn');
      return { cast: false, hitEnemyId: null };
    }
    if (!spell.selfCast && Math.hypot(gx - h.x, gy - h.y) > maxR + 0.5) {
      this.addLog(`Menzil dışı! (${spell.name} menzili: ${maxR} kare)`, 'warn');
      return { cast: false, hitEnemyId: null };
    }
    // Universal Visibility & Line-of-Sight rule: NEVER cast behind walls or into unseen fog!
    if (!spell.selfCast && (gx !== h.x || gy !== h.y)) {
      const f = this.state.floor;
      const tDest = this.getTile(gx, gy);
      const isDirectional = spell.spellId === 'tsunami' || spell.spellId === 'solar_flash' || spell.spellId === 'thunder_dash';
      if (!isDirectional) {
        if (!this.isVisible(gx, gy)) {
          this.addLog('Görmediğin bir kareye büyü yapamazsın!', 'warn');
          return { cast: false, hitEnemyId: null };
        }
        if (!hasLineOfSight(f, h.x, h.y, gx, gy)) {
          this.addLog('Duvar veya engel görüş hattını kapatıyor — arkasına büyü yapamazsın!', 'warn');
          return { cast: false, hitEnemyId: null };
        }
        if (tDest === Tile.Void || tDest === Tile.Wall || tDest === Tile.SecretDoor || tDest === Tile.Pillar) {
          this.addLog('Katı bir duvarın veya sütunun içine büyü yapamazsın!', 'warn');
          return { cast: false, hitEnemyId: null };
        }
      }
    }

    // Helper to set spell cooldown
    const startCooldown = () => {
      if (spell.cooldown > 0) {
        if (!h.spellCooldowns) h.spellCooldowns = {};
        h.spellCooldowns[spell.spellId] = spell.cooldown;
      }
    };

    if (spellTier === 4) {
      if (!this.castMastery(spell.spellId, gx, gy, this.getSpellScaledDmg(learned!))) return { cast: false, hitEnemyId: null };
      this.payMana(mpCost);
      h.lastCastElement = elem;
      startCooldown();
      this.endHeroTurn(true);
      return { cast: true, hitEnemyId: null };
    }

    // ==================== SPECIAL SPELL HANDLERS ====================

    // SU 2 — SU HAPSİ: If target tile is NOT water -> NO casting! Instant splash wetting (+25% water dmg)!
    if (spell.spellId === 'water_prison') {
      const targetTile = this.getTile(gx, gy);
      if (!isWaterMaterial(targetTile)) {
        const wetTargets = this.getEnemiesAt(gx, gy).filter((e) => !this.isHeroAlly(e));
        if (wetTargets.length === 0) {
          this.addLog('Su Hapsi için su zemini veya ıslatılacak bir rakip seçmelisin!', 'warn');
          return { cast: false, hitEnemyId: null };
        }
        this.payMana(mpCost);
        if (gx !== h.x) h.facing = gx > h.x ? 1 : -1;
        h.lastCastElement = 'water';
        for (const en of wetTargets) {
          en.wetTurns = Math.max(en.wetTurns ?? 0, 5);
          en.burnTurns = 0;
          this.provokeEnemy(en);
          this.emit({ type: 'hero_spell', phase: 'hero', fromX: h.x, fromY: h.y, x: en.x, y: en.y, targetX: en.x, targetY: en.y, element: 'water', actorId: en.id, value: 0, text: 'ISLANDI (+%25 SU)!' });
          this.addLog(`Zeminde su yok — ${en.name} 5 tur boyunca ıslandı (Su hasarına +%25 zayıf)!`, 'memory');
        }
        this.endHeroTurn(true);
        return { cast: true, hitEnemyId: wetTargets[0].id };
      }
      // Target tile IS water -> falls through to 1-turn casting!
    }

    // KARANLIK 2 — DOMİNE ET pre-validation before spending MP / entering casting!
    if (spell.spellId === 'dominate') {
      const target = this.getEnemiesAt(gx, gy).find((e) => !this.isHeroAlly(e));
      if (!target) {
        this.addLog('Domine Et için bir düşman canavar seçmelisin!', 'warn');
        return { cast: false, hitEnemyId: null };
      }
      const restrict = getDominationRestriction(target);
      if (restrict) {
        this.addLog(restrict, 'warn');
        return { cast: false, hitEnemyId: null };
      }
      const sealedCost = Math.max(4, Math.min(10, Math.round(target.maxHp / 5 + (target.str ?? 3) * 0.5)));
      const dominated = this.state.enemies.filter((e) => e.hp > 0 && e.dominatedByHero).sort((a, b) => (a.dominateOrder ?? 0) - (b.dominateOrder ?? 0));
      const freedIfFull = dominated.length >= 3 ? (dominated[0].sealedMana ?? 0) : 0;
      if (this.getTotalSealedMana() - freedIfFull + sealedCost > h.maxMp) {
        this.addLog(`Yeterli Mana kapasitesi yok! ${target.name} ${sealedCost} Mana mühürler (Maks: ${h.maxMp}).`, 'warn');
        return { cast: false, hitEnemyId: null };
      }
    }

    // ELEKTRİK 2 — YILDIRIM YÜKLEMESİ (Instant Self-Buff: +1 compensates for endHeroTurn tick -> 10 FULL turns!)
    if (spell.spellId === 'shock_imbue') {
      this.payMana(mpCost);
      h.electricWeaponTurns = 11;
      h.lastCastElement = 'electric';
      startCooldown();
      this.emit({ type: 'shock_imbue', phase: 'hero', x: h.x, y: h.y, element: 'electric', text: 'ELEKTRİKLİ SİLAH (10T)!' });
      this.addLog('Silahın 10 tur boyunca elektrikle yüklendi (+1–5 Elektrik hasarı, %5 sersemletme)!', 'memory');
      this.endHeroTurn(false);
      return { cast: true, hitEnemyId: null };
    }

    // ATEŞ 2 — ALEV TOPU (Instant 3×3 Explosion — stops at obstacles/enemies along path & never bleeds through walls!)
    if (spell.spellId === 'fireball') {
      const f = this.state.floor;
      let cx = gx;
      let cy = gy;
      const line = this.traceLineTiles(h.x, h.y, gx, gy);
      let prevX = h.x;
      let prevY = h.y;
      for (const pt of line) {
        const lt = this.getTile(pt.x, pt.y);
        if (lt === Tile.DoorClosed || lt === Tile.DoorFrozen) { cx = pt.x; cy = pt.y; break; }
        if (!isWalkableTile(lt)) { cx = prevX; cy = prevY; break; }
        cx = pt.x; cy = pt.y;
        if (this.getEnemiesAt(pt.x, pt.y).some((e) => !this.isHeroAlly(e))) break;
        prevX = pt.x; prevY = pt.y;
      }

      this.payMana(mpCost);
      if (cx !== h.x) h.facing = cx > h.x ? 1 : -1;
      h.lastCastElement = 'fire';
      startCooldown();
      const dmgBase = this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!);
      const blastTiles: Array<{ x: number; y: number }> = [];
      let hitCount = 0;
      let firstSurvivor: number | null = null;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const tx = cx + dx;
          const ty = cy + dy;
          const t = this.getTile(tx, ty);
          if (!isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.DoorFrozen && t !== Tile.DoorLocked && t !== Tile.Barricade) continue;
          if (!hasLineOfSight(f, cx, cy, tx, ty)) continue;
          blastTiles.push({ x: tx, y: ty });
          if (isWaterMaterial(t)) {
            this.steamAt(tx, ty);
          } else {
            this.addOrRefreshHazard(tx, ty, 'fire', 3, {
              spell: true, power: spellBurnDmg(dmgBase), litIds: this.getEnemiesAt(tx, ty).map((x) => x.id),
            });
          }
          for (const en of [...this.getEnemiesAt(tx, ty)]) {
            if (this.isHeroAlly(en)) continue;
            const onWater = isWaterMaterial(t);
            const effDmg = onWater ? Math.max(1, Math.round(dmgBase * 0.75)) : dmgBase;
            const res = this.applyElementalSpellDamage(en, effDmg, 'fire', spell.name);
            if (res.landed) {
              hitCount++;
              if (!res.killed) {
                if (firstSurvivor === null) firstSurvivor = en.id;
                if (!onWater && getAffinity(en, 'fire') > 0) {
                  this.igniteEnemy(en, 3, spellBurnDmg(dmgBase));
                }
              }
              this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: tx, y: ty, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: affinityText(res.aff, res.dmg) ?? `-${res.dmg}!` });
            }
          }
        }
      }
      this.emit({ type: 'fireball_blast', phase: 'hero', fromX: h.x, fromY: h.y, x: cx, y: cy, targetX: cx, targetY: cy, element: 'fire', areaTiles: blastTiles, text: 'ALEV TOPU!' });
      this.emitNoise(cx, cy, 8);
      this.addLog(`Alev Topu 3×3 alanda patladı (${hitCount} hedef vuruldu ve tutuştu)!`, 'memory');
      this.endHeroTurn(hitCount > 0);
      return { cast: true, hitEnemyId: firstSurvivor };
    }

    // HAVA 3 — GÜÇLÜ İTTİRME:
    //  - Önce hedefi 4 kare seçilen yöne iter, HASARI İTİLDİĞİ YERDE (çarpma varsa birlikte) hesaplar!
    //  - Kendi dostlarımızı hasarsız itip düşmana çarptırabiliriz!
    //  - Kendimizi de 4 kare itebiliriz (boşa/duvara hasarsız, düşmana çarparsak biz de düşman da çarpma hasarı alır)!
    if (spell.spellId === 'gale_force') {
      const pushingSelf = gx === h.x && gy === h.y;
      const anyTarget = pushingSelf ? null : this.getEnemiesAt(gx, gy)[0];
      if (!pushingSelf && !anyTarget) {
        this.addLog('Güçlü İttirme için bir düşman, kendi dostun veya kendini seçmelisin!', 'warn');
        return { cast: false, hitEnemyId: null };
      }

      const pdx = pushDir && (pushDir.dx !== 0 || pushDir.dy !== 0)
        ? Math.sign(pushDir.dx)
        : (pushingSelf ? (h.facing ?? 1) : (Math.sign(gx - h.x) || (h.facing ?? 1)));
      const pdy = pushDir && (pushDir.dx !== 0 || pushDir.dy !== 0)
        ? Math.sign(pushDir.dy)
        : (pushingSelf ? 0 : Math.sign(gy - h.y));

      this.payMana(mpCost);
      if (pdx !== 0) h.facing = pdx > 0 ? 1 : -1;
      h.lastCastElement = 'air';
      startCooldown();
      // Rüzgâr yolundaki eşyaları da sürükler
      const path = [{ x: gx, y: gy }];
      for (let i = 0; i < 3 && this.canPassStep(path[i].x, path[i].y, path[i].x + pdx, path[i].y + pdy); i++) path.push({ x: path[i].x + pdx, y: path[i].y + pdy });
      this.sweepItems(path, pdx, pdy, 3, 'air');
      this.windSweep(path, pdx, pdy);

      // CASE A: Pushing OURSELVES (Mobility launch! Safe unless slamming into an enemy!)
      if (pushingSelf) {
        const startX = h.x;
        const startY = h.y;
        let hitFoe: Enemy | undefined;
        for (let step = 0; step < 4; step++) {
          const nx = h.x + pdx;
          const ny = h.y + pdy;
          const foe = this.getEnemiesAt(nx, ny)[0];
          if (foe) {
            hitFoe = foe;
            break;
          }
          if (!this.canPassStep(h.x, h.y, nx, ny) && !(this.getTile(nx, ny) === Tile.Chasm && (!pdx || !pdy))) break;
          h.x = nx;
          h.y = ny;
          const nt = this.getTile(nx, ny);
          if (nt === Tile.Grass) this.setTile(nx, ny, Tile.GrassTrampled);
        }
        this.refreshVisionAndEchoes();
        if (hitFoe && !this.isHeroAlly(hitFoe)) {
          this.crackShell(hitFoe);
          const cAff = getAffinity(hitFoe, 'crush');
          const cDmg = Math.max(1, Math.round(7 * cAff * (1 + this.getHeroStats().magicPowerPct / 200)));
          hitFoe.hp -= cDmg;
          hitFoe.hitFlash = 1;
          const ctrl = this.computeControlSpell(2, hitFoe);
          if (ctrl.landed) hitFoe.confusedTurns = Math.max(hitFoe.confusedTurns ?? 0, ctrl.turns);
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: hitFoe.x, y: hitFoe.y, actorId: hitFoe.id, enemyKind: hitFoe.kind, value: cDmg, text: `ÇARPMA -${cDmg} · ŞAŞIRDI!` });
          if (hitFoe.kind !== 'dummy' && hitFoe.hp <= 0) this.onEnemyKilled(hitFoe, 'wall');
          this.applyPhysicalDamageToHero(5, 'crush', `${hitFoe.name} Çarpması`, true);
          this.addLog(`Kendini fırlatıp ${hitFoe.name} ile çarpıştın (rakip -${cDmg} & Şaşkın, sen de çarpma hasarı aldın)!`, 'warn');
        } else {
          this.addLog('Hava basıncıyla kendini ileri fırlattın!', 'memory');
        }
        this.emit({ type: 'gale_push', phase: 'hero', fromX: startX, fromY: startY, x: h.x, y: h.y, targetX: h.x, targetY: h.y, element: 'air', value: 0, text: 'KENDİNİ İTTİN!' });
        this.emitNoise(h.x, h.y, 5);
        this.endHeroTurn(!!hitFoe);
        return { cast: true, hitEnemyId: null };
      }

      const target = anyTarget!;
      const pushingAlly = this.isHeroAlly(target);
      const startX = target.x;
      const startY = target.y;
      let slammedWall = false;
      let collidedEnemy: Enemy | undefined;
      let collidedHero = false;

      // Step 1: PHYSICALLY PUSH FIRST (zero damage before landing!)
      if (target.kind !== 'dummy' && !target.isBoss) {
        for (let step = 0; step < 4; step++) {
          const nx = target.x + pdx;
          const ny = target.y + pdy;
          if (nx === h.x && ny === h.y) {
            collidedHero = true;
            break;
          }
          const blocker = this.getEnemiesAt(nx, ny).find((e) => e.id !== target.id);
          if (blocker) {
            collidedEnemy = blocker;
            break;
          }
          if (!pushingAlly && this.pushIntoChasm(target, nx, ny)) {
            this.emit({ type: 'gale_push', phase: 'hero', fromX: startX, fromY: startY, x: target.x, y: target.y, targetX: target.x, targetY: target.y, actorId: target.id, element: 'air', value: 0 });
            this.endHeroTurn(true);
            return { cast: true, hitEnemyId: null };
          }
          if (!this.canPassStep(target.x, target.y, nx, ny)) {
            slammedWall = true;
            break;
          }
          target.x = nx;
          target.y = ny;
          const nt = this.getTile(nx, ny);
          if (nt === Tile.Grass) this.setTile(nx, ny, Tile.GrassTrampled);
          if (nt === Tile.TrapHidden || nt === Tile.TrapRevealed) {
            this.setTile(nx, ny, Tile.TrapTriggered);
            if (!pushingAlly) {
              target.hp -= 4;
              this.emit({ type: 'trap', phase: 'hero', x: nx, y: ny, value: 4, text: 'TUZAK -4!' });
            }
            break;
          }
        }
      }

      const slammed = slammedWall || !!collidedEnemy || collidedHero;

      // CASE B: Pushing OUR OWN ALLY (NO damage to our ally! If slammed into an enemy, the ENEMY takes heavy Crush + 2t Confused!)
      if (pushingAlly) {
        if (collidedEnemy && !this.isHeroAlly(collidedEnemy) && collidedEnemy.hp > 0) {
          this.crackShell(collidedEnemy);
          const cAff = getAffinity(collidedEnemy, 'crush');
          const cDmg = Math.max(1, Math.round(8 * cAff * (1 + this.getHeroStats().magicPowerPct / 200)));
          collidedEnemy.hp -= cDmg;
          collidedEnemy.hitFlash = 1;
          const cCtrl = this.computeControlSpell(2, collidedEnemy);
          if (cCtrl.landed) collidedEnemy.confusedTurns = Math.max(collidedEnemy.confusedTurns ?? 0, cCtrl.turns);
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: collidedEnemy.x, y: collidedEnemy.y, actorId: collidedEnemy.id, enemyKind: collidedEnemy.kind, value: cDmg, text: `ÇARPMA -${cDmg} · ŞAŞIRDI!` });
          if (collidedEnemy.kind !== 'dummy' && collidedEnemy.hp <= 0) this.onEnemyKilled(collidedEnemy, 'wall');
          this.addLog(`${target.name} hasar almadan fırlatılıp ${collidedEnemy.name} düşmanına çarptı (-${cDmg} & 2t Şaşkın)!`, 'memory');
        } else {
          this.addLog(`${target.name} hava basıncıyla hasarsız taşındı!`, 'memory');
        }
        this.emit({ type: 'gale_push', phase: 'hero', fromX: startX, fromY: startY, x: target.x, y: target.y, targetX: target.x, targetY: target.y, actorId: target.id, enemyKind: target.kind, element: 'air', value: 0, text: 'DOST İTİLDİ!' });
        this.emitNoise(target.x, target.y, 6);
        this.endHeroTurn(!!collidedEnemy);
        return { cast: true, hitEnemyId: null };
      }

      // CASE C: Pushing an ENEMY — calculate Wind + Collision Crush damage TOGETHER at the final landing spot!
      const baseBlast = this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!);
      let combinedDmg = baseBlast;
      if (slammed) {
        this.crackShell(target);
        const crushAff = getAffinity(target, 'crush');
        this.recordDiscoveredAffinity(target.kind, 'crush', crushAff);
        combinedDmg += Math.max(1, Math.round(7 * crushAff * (1 + this.getHeroStats().magicPowerPct / 200)));
      }
      const resEnd = this.applyElementalSpellDamage(target, combinedDmg, 'air', spell.name);
      if (slammed && !resEnd.killed && target.hp > 0) {
        const ctrl = this.computeControlSpell(2, target);
        if (ctrl.landed) target.confusedTurns = Math.max(target.confusedTurns ?? 0, ctrl.turns);
      }
      if (collidedEnemy && collidedEnemy.hp > 0 && !this.isHeroAlly(collidedEnemy)) {
        this.crackShell(collidedEnemy);
        const cAff = getAffinity(collidedEnemy, 'crush');
        const cDmg = Math.max(1, Math.round(7 * cAff * (1 + this.getHeroStats().magicPowerPct / 200)));
        collidedEnemy.hp -= cDmg;
        collidedEnemy.hitFlash = 1;
        const cCtrl = this.computeControlSpell(2, collidedEnemy);
        if (cCtrl.landed) collidedEnemy.confusedTurns = Math.max(collidedEnemy.confusedTurns ?? 0, cCtrl.turns);
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: collidedEnemy.x, y: collidedEnemy.y, actorId: collidedEnemy.id, enemyKind: collidedEnemy.kind, value: cDmg, text: `ÇARPMA -${cDmg} · ŞAŞIRDI!` });
        if (collidedEnemy.kind !== 'dummy' && collidedEnemy.hp <= 0) this.onEnemyKilled(collidedEnemy, 'wall');
      }
      if (collidedHero) {
        this.applyPhysicalDamageToHero(5, 'crush', `${target.name} Çarpması`, true);
      }

      this.emit({
        type: 'gale_push', phase: 'hero',
        fromX: startX, fromY: startY, x: target.x, y: target.y, targetX: target.x, targetY: target.y,
        actorId: target.id, enemyKind: target.kind, element: 'air',
        value: resEnd.dmg,
        text: slammed ? `ÇARPMA -${resEnd.dmg} · ŞAŞIRDI!` : `SAVRULDU -${resEnd.dmg}`,
      });
      this.emitNoise(target.x, target.y, 7);
      this.addLog(
        slammed
          ? `Güçlü İttirme ${target.name} düşmanını savurup çarptırdı (-${resEnd.dmg} & 2 tur Şaşkın)!`
          : `Güçlü İttirme ${target.name} düşmanını hava basıncıyla savurdu (-${resEnd.dmg})!`,
        'memory'
      );
      this.endHeroTurn(true);
      return { cast: true, hitEnemyId: target.hp > 0 ? target.id : null };
    }

    // ELEKTRİK 1 — ZİNCİR YILDIRIM (Düşük tekli hasar, max 2-3 chain jump — duvarların arkasına sıçramaz!)
    if (spell.spellId === 'chain_lightning') {
      const f = this.state.floor;
      const primary = this.getEnemiesAt(gx, gy).find((e) => !this.isHeroAlly(e));
      this.payMana(mpCost);
      if (gx !== h.x) h.facing = gx > h.x ? 1 : -1;
      h.lastCastElement = 'electric';
      const baseDmg = this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!);
      const chainPts: Array<{ x: number; y: number }> = [{ x: h.x, y: h.y }];

      if (!primary) {
        chainPts.push({ x: gx, y: gy });
        this.emit({ type: 'chain_lightning', phase: 'hero', fromX: h.x, fromY: h.y, x: gx, y: gy, element: 'electric', chainPoints: chainPts, value: 0 });
        this.addLog('Zincir Yıldırım boş kareye düştü.', 'info');
        this.endHeroTurn(false);
        return { cast: true, hitEnemyId: null };
      }

      const hitList: Enemy[] = [primary];
      let cur = primary;
      const maxTargets = 3; // Primary + up to 2 chain jumps (3 total targets!)
      while (hitList.length < maxTargets) {
        const jumpRange = isWaterMaterial(this.getTile(cur.x, cur.y)) ? 4.2 : 3.2;
        const next = this.state.enemies
          .filter((e) =>
            e.hp > 0 &&
            !this.isHeroAlly(e) &&
            !hitList.includes(e) &&
            Math.hypot(e.x - cur.x, e.y - cur.y) <= jumpRange &&
            hasLineOfSight(f, cur.x, cur.y, e.x, e.y)
          )
          .sort((a, b) => Math.hypot(a.x - cur.x, a.y - cur.y) - Math.hypot(b.x - cur.x, b.y - cur.y))[0];
        if (!next) break;
        hitList.push(next);
        cur = next;
      }

      let survivorId: number | null = null;
      for (const en of hitList) {
        chainPts.push({ x: en.x, y: en.y });
        const res = this.applyElementalSpellDamage(en, baseDmg, 'electric', spell.name);
        if (res.landed) {
          if (!res.killed && survivorId === null) survivorId = en.id;
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `⚡ -${res.dmg}` });
        }
      }
      this.emit({ type: 'chain_lightning', phase: 'hero', fromX: h.x, fromY: h.y, x: primary.x, y: primary.y, element: 'electric', chainPoints: chainPts, value: baseDmg });
      this.emitNoise(primary.x, primary.y, 6);
      this.addLog(`Zincir Yıldırım ${hitList.length} düşmana sıçradı!`, 'memory');
      this.endHeroTurn(true);
      return { cast: true, hitEnemyId: survivorId };
    }

    // ==================== MULTI-TURN UNSTOPPABLE CASTING SPELLS ====================
    if (spell.castTurns > 0) {
      this.payMana(mpCost);
      if (gx !== h.x) h.facing = gx > h.x ? 1 : -1;
      startCooldown();
      const previewTiles = this.getSpellPreviewTiles(spell.spellId, gx, gy);
      let dirX: number | undefined;
      let dirY: number | undefined;
      if (spell.spellId === 'tsunami' || spell.spellId === 'solar_flash') {
        const adx = gx - h.x;
        const ady = gy - h.y;
        dirX = Math.abs(adx) >= Math.abs(ady) ? (adx >= 0 ? 1 : -1) : 0;
        dirY = dirX === 0 ? (ady >= 0 ? 1 : -1) : 0;
      } else if (spell.spellId === 'thunder_dash') {
        dirX = Math.sign(gx - h.x);
        dirY = Math.sign(gy - h.y);
      }

      h.casting = {
        spellId: spell.spellId,
        learnedId: spell.id,
        spellName: spell.name,
        element: elem,
        targetX: gx,
        targetY: gy,
        dirX,
        dirY,
        turnsRemaining: spell.castTurns,
        totalTurns: spell.castTurns,
        mpCost,
        targetId: TRACKED_CASTS.has(spell.spellId)
          ? this.getEnemiesAt(gx, gy).find((en) => !this.isHeroAlly(en))?.id
          : undefined,
        previewTiles,
      };
      this.emit({
        type: 'spell_cast_tick', phase: 'hero',
        x: h.x, y: h.y, targetX: gx, targetY: gy,
        element: elem, spellId: spell.spellId,
        castStage: 0, castTotal: spell.castTurns,
        areaTiles: previewTiles,
        text: `${spell.name.toUpperCase()} (${spell.castTurns}T)...`,
      });
      this.addLog(`${spell.name} için yoğunlaşıyorsun (${spell.castTurns} tur — hareket edemezsin, sersemlersen bozulur)!`, 'memory');
      saveGame(this.state);
      return { cast: true, hitEnemyId: null, startedCasting: true };
    }

    // ==================== STANDARD TIER-1 PROJECTILE SPELLS ====================
    let landX = gx;
    let landY = gy;
    let hitEnemy: Enemy | undefined;
    let hitWall = false;

    if (gx !== h.x || gy !== h.y) {
      const line = this.traceLineTiles(h.x, h.y, gx, gy);
      let prevX = h.x;
      let prevY = h.y;
      for (const pt of line) {
        if (Math.hypot(pt.x - h.x, pt.y - h.y) > maxR + 0.5) break;
        const t = this.getTile(pt.x, pt.y);
        if (t === Tile.DoorClosed || t === Tile.DoorFrozen || t === Tile.DoorLocked || t === Tile.Barricade || t === Tile.FlameGate || t === Tile.EyeGate || t === Tile.IronGate) {
          landX = pt.x;
          landY = pt.y;
          break;
        }
        if (!isAiry(t)) {
          landX = prevX;
          landY = prevY;
          hitWall = true;
          break;
        }
        landX = pt.x;
        landY = pt.y;
        const en = this.getEnemyAt(pt.x, pt.y);
        if (en) {
          hitEnemy = en;
          break;
        }
        prevX = pt.x;
        prevY = pt.y;
      }
      // Fallback: if player explicitly clicked a visible enemy within range with clear LOS (e.g. diagonal corner), hit it reliably!
      if (!hitEnemy) {
        const directTarget = this.getEnemyAt(gx, gy);
        if (directTarget && hasLineOfSight(this.state.floor, h.x, h.y, gx, gy) && Math.hypot(gx - h.x, gy - h.y) <= maxR + 0.5) {
          hitEnemy = directTarget;
          landX = gx;
          landY = gy;
          hitWall = false;
        }
      }
    }

    // Spend MP & orient hero (all 6 elements including Dark Soul Drain now cast cleanly without silently failing!)
    this.payMana(mpCost);
    if (landX !== h.x) h.facing = landX > h.x ? 1 : -1;

    let dmg = hitEnemy ? this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!) : 0;
    let extraNote = '';
    const landTile = this.getTile(landX, landY);

    // Büyü koruması etkilerden ÖNCE bakılır: durdurulan büyü yakmaz, dondurmaz, sersemletmez.
    const isStoppedBy = (en: Enemy | undefined): boolean => {
      if (!en) return false;
      if (en.magicImmune || getAffinity(en, elem) === 0) return true;
      const rawM = en.magicProt ?? 0;
      const effM = rawM > 0 ? Math.max(0, Math.round(rawM * (1 - this.getHeroStats().magicPenPct / 100))) : 0;
      return effM > 0 && Math.random() * 100 < effM;
    };
    let stopped = isStoppedBy(hitEnemy);

    // 1. Element-specific damage modifiers & world interactions!
    if (stopped) {
      // büyü hedefin üstünde söner; yere de bir şey bırakmaz
    } else if (elem === 'fire') {
      if (hitEnemy && isWaterMaterial(landTile)) {
        dmg = Math.max(1, Math.round(dmg * 0.75));
        this.steamAt(landX, landY, true);
        extraNote = ' (Su buharlaştırdı!)';
      } else {
        const boltDmg = this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!);
        this.addOrRefreshHazard(landX, landY, 'fire', 3, {
          spell: true, power: spellBurnDmg(boltDmg), litIds: hitEnemy ? [hitEnemy.id] : [],
        });
        if (hitEnemy && !isWaterMaterial(landTile) && getAffinity(hitEnemy, 'fire') > 0) {
          this.igniteEnemy(hitEnemy, 2, spellBurnDmg(boltDmg));
          extraNote = ' (Yandı!)';
        }
      }
    } else if (elem === 'water') {
      this.addOrRefreshHazard(landX, landY, 'frost', 3, { spell: true, fresh: true });
      if (hitEnemy) {
        hitEnemy.burnTurns = 0;
        if (isWaterMaterial(landTile) || landTile === Tile.FrozenWater || (hitEnemy.wetTurns ?? 0) > 0 || (hitEnemy.chillTurns ?? 0) > 0) {
          hitEnemy.chillTurns = 0;
          hitEnemy.wetTurns = 0;
          if (this.applyControl(hitEnemy, 'frozen', 3)) extraNote = ' (DONDU!)';
        } else {
          hitEnemy.chillTurns = Math.max(hitEnemy.chillTurns ?? 0, 2);
          extraNote = ' (Üşüdü!)';
        }
      }
    } else if (elem === 'earth') {
      if (landTile === Tile.DoorFrozen) {
        const f = this.state.floor;
        if (f.doorHp) delete f.doorHp[`${landX},${landY}`];
        this.setTile(landX, landY, Tile.Floor);
        this.setDecal(landX, landY, 'ice_shards');
        this.emit({ type: 'ice_shatter', phase: 'hero', x: landX, y: landY, text: 'PARÇALANDI!' });
        this.addLog('Taş Kapanı donmuş kapıyı tek vuruşta parçaladı!', 'memory');
      }
      if (hitEnemy) {
        const brokeCharge = hitEnemy.charging;
        if (this.applyControl(hitEnemy, 'stun', 1)) {
          extraNote = brokeCharge ? ' (ŞARJ BOZULDU & SERSEM!)' : ' (Sersemledi!)';
        }
      }
    } else if (elem === 'light') {
      // 3×3 Radiant Reveal: illuminates & uncovers hidden traps, secret doors, and Armory traps!
      const f = this.state.floor;
      let revealedCount = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const rx = landX + dx, ry = landY + dy;
          if (rx < 0 || ry < 0 || rx >= f.width || ry >= f.height) continue;
          const rt = this.getTile(rx, ry);
          if (rt === Tile.SecretDoor) {
            this.setTile(rx, ry, Tile.DoorClosed);
            this.emit({ type: 'trap_found', phase: 'hero', x: rx, y: ry, text: 'GİZLİ KAPI!' });
            revealedCount++;
          } else if (rt === Tile.TrapHidden) {
            this.setTile(rx, ry, Tile.TrapRevealed);
            this.emit({ type: 'trap_found', phase: 'hero', x: rx, y: ry, text: 'TUZAK!' });
            revealedCount++;
          }
          const rk = `${rx},${ry}`;
          if ((f.trappedRacks ?? []).includes(rk) && !(f.revealedRacks ?? []).includes(rk)) {
            if (!f.revealedRacks) f.revealedRacks = [];
            f.revealedRacks.push(rk);
            this.emit({ type: 'trap_found', phase: 'hero', x: rx, y: ry, text: 'TUZAKLI!' });
            revealedCount++;
          }
          if ((f.armoryTriggerPlates ?? []).includes(rk) && !(f.revealedRacks ?? []).includes(rk)) {
            if (!f.revealedRacks) f.revealedRacks = [];
            f.revealedRacks.push(rk);
            this.emit({ type: 'trap_found', phase: 'hero', x: rx, y: ry, text: 'BASAMAK!' });
            revealedCount++;
          }
        }
      }
      for (const en of this.state.enemies) {
        if (en.submerged && en.hp > 0 && Math.hypot(en.x - landX, en.y - landY) <= 3) { en.submerged = false; revealedCount++; }
      }
      // Lahit Odası: Işık büyüsü lahitlerin içinde ganimet mi iskelet mi olduğunu gösterir!
      let revealedSarc = 0;
      for (const prop of this.state.floor.roomProps ?? []) {
        if (prop.kind === 'sarcophagus' && !prop.used && !prop.revealed && Math.hypot(prop.x - landX, prop.y - landY) <= 6) {
          prop.revealed = true;
          revealedSarc++;
        }
      }
      if (revealedSarc > 0) extraNote += ` (${revealedSarc} lahit aydınlandı!)`;
      if (revealedCount > 0) extraNote += ` (${revealedCount} gizli unsur açığa çıktı!)`;
    }

    // Ayna Koridoru: aynalardan büyü sekmesi (doğru açıyla gizli düşmanı vurur, düşman yoksa sana döner!)
    const inMirrorRoom = (this.state.floor.roomProps ?? []).some((p) => p.kind === 'mirror_panel' && Math.hypot(p.x - landX, p.y - landY) <= 4.5);
    if (inMirrorRoom && !hitEnemy) {
      const bounceTarget = this.state.enemies
        .filter((e) => e.hp > 0 && !(e.allyTurns && e.allyTurns > 0) && Math.hypot(e.x - landX, e.y - landY) <= 6.5)
        .sort((a, b) => Math.hypot(a.x - landX, a.y - landY) - Math.hypot(b.x - landX, b.y - landY))[0];
      if (bounceTarget) {
        hitEnemy = bounceTarget;
        stopped = isStoppedBy(hitEnemy);
        landX = bounceTarget.x;
        landY = bounceTarget.y;
        extraNote += ' (Aynadan Sekti!)';
      } else {
        const selfDmg = Math.max(1, Math.round(dmg * 0.3));
        this.applyRawHpLoss(selfDmg, 'Ayna Yansıması', false);
        this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, value: selfDmg, text: `AYNA -${selfDmg}!` });
        this.addLog(`Büyü aynadan sekip sana geri döndü (-${selfDmg} Can)!`, 'warn');
      }
    }

    // Remember hero's last cast element for Region 4 Mirror Wraith!
    h.lastCastElement = elem;

    // Tür çarpanı (bestiary): kesin değer her büyü için tek yerden gelir.
    const spellAff = hitEnemy ? getAffinity(hitEnemy, elem) : 1;
    if (hitEnemy) {
      this.recordDiscoveredAffinity(hitEnemy.kind, elem, spellAff);
      const wetMul = elem === 'water' && (hitEnemy.wetTurns ?? 0) > 0 ? 1.25 : 1;
      dmg = Math.round(dmg * spellAff * wetMul);
      if (wetMul > 1) extraNote += ' (Islak +%25!)';
      if (spellAff > 1) extraNote += ` (Zaaf ${String(spellAff).replace('.', ',')}×!)`;
      else if (spellAff < 1 && spellAff > 0) extraNote += ' (Direndi)';
      if (!stopped && elem === 'water' && KIND_SPECS[hitEnemy.kind].family === 'ember' && !hitEnemy.soaked) {
        hitEnemy.soaked = true;
        if (hitEnemy.kind === 'forge_master') hitEnemy.prot = 1;
        extraNote += ' (Söndürüldü!)';
      }
      // 8.8 Reflecting Elite: bounces 35% of magical spell damage back at the caster!
      if (!stopped && hitEnemy.eliteMod === 'reflecting' && dmg > 0) {
        const refDmg = Math.max(1, Math.round(dmg * 0.35));
        h.hp = Math.max(1, h.hp - refDmg);
        this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, value: refDmg, text: `YANSITTI -${refDmg}!` });
        this.addLog(`${hitEnemy.name} büyünün bir kısmını sana yansıttı (-${refDmg} Can)!`, 'warn');
      }
    }

    // 2. Apply spell hit to enemy (respecting enemy magicProt reduced by hero's magicPenPct!)
    let survivedId: number | null = null;
    if (hitEnemy) {
      const immune = spellAff === 0 || !!hitEnemy.magicImmune;
      if (stopped) {
        this.provokeEnemy(hitEnemy);
        hitEnemy.state = 'hunting';
        hitEnemy.lastSeenX = h.x;
        hitEnemy.lastSeenY = h.y;
        this.emit({
          type: 'hero_spell', phase: 'hero',
          fromX: h.x, fromY: h.y, x: landX, y: landY, targetX: landX, targetY: landY,
          element: elem, actorId: hitEnemy.id, enemyKind: hitEnemy.kind,
          value: 0, zeroReason: 'stopped', text: 'DURDURULDU!',
        });
        this.addLog(
          immune
            ? `${spell.name} ${hitEnemy.name} hedefine hiç işlemedi — bu element onun kendi doğası!`
            : `${hitEnemy.name} büyü korumasıyla ${spell.name} büyüsünü durdurdu!`,
          'warn'
        );
        this.emitNoise(landX, landY, elem === 'air' ? 6 : 5);
        this.endHeroTurn(true);
        return { cast: true, hitEnemyId: hitEnemy.id };
      }

      this.provokeEnemy(hitEnemy);
      hitEnemy.state = 'hunting';
      hitEnemy.lastSeenX = h.x;
      hitEnemy.lastSeenY = h.y;
      hitEnemy.sawHeroLastTurn = true;
      if (h.x !== hitEnemy.x) hitEnemy.facing = h.x > hitEnemy.x ? 1 : -1;

      hitEnemy.hp -= dmg;
      hitEnemy.hitFlash = 1;

      // Dark spell HP drain!
      if (elem === 'dark' && dmg > 0) {
        // Kanayan ya da zehirli hedeften iki kat can emilir
        const drain = Math.max(2, Math.floor(dmg * ((hitEnemy.bleedTurns ?? 0) > 0 || (hitEnemy.poisonTurns ?? 0) > 0 ? 1 : 0.5)));
        const beforeHp = h.hp;
        h.hp = Math.min(h.maxHp, h.hp + drain);
        const gained = h.hp - beforeHp;
        if (gained > 0) {
          this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: gained, text: `+${gained} Can` });
          extraNote = ` (+${gained} Can emildi)`;
        }
      }

      // Air spell 2-tile physical knockback!
      let kbWallBonus = 0;
      let kbFromX = hitEnemy.x;
      let kbFromY = hitEnemy.y;
      if (elem === 'air' && hitEnemy.hp > 0 && hitEnemy.kind !== 'dummy' && !hitEnemy.isBoss) {
        const kdx = Math.sign(hitEnemy.x - h.x);
        const kdy = Math.sign(hitEnemy.y - h.y);
        for (let step = 0; step < ((hitEnemy.floatTurns ?? 0) > 0 ? 4 : 2); step++) {
          const nx = hitEnemy.x + kdx;
          const ny = hitEnemy.y + kdy;
          const nt = this.getTile(nx, ny);
          if (this.pushIntoChasm(hitEnemy, nx, ny, true)) {
            kbFromX = nx; kbFromY = ny;
            extraNote = ' (Boşluğa savruldu!)';
            break;
          }
          const blocked =
            (!isWalkableTile(nt) && nt !== Tile.Chasm) || nt === Tile.DoorClosed ||
            !!this.getEnemyAt(nx, ny) || (nx === h.x && ny === h.y);
          if (blocked) {
            const into = this.getEnemyAt(nx, ny);
            if (into) this.bump(hitEnemy, into);
            kbWallBonus = SLAM_DMG;
            hitEnemy.hp -= kbWallBonus;
            extraNote = ` (${into ? `${into.name} ile çarpıştı` : 'Duvara çarptı'} +${kbWallBonus}!)`;
            break;
          }
          hitEnemy.x = nx;
          hitEnemy.y = ny;
          if (nt === Tile.Grass) this.setTile(nx, ny, Tile.GrassTrampled);
          if (nt === Tile.TrapHidden || nt === Tile.TrapRevealed) {
            this.setTile(nx, ny, Tile.TrapTriggered);
            const trapDmg = randInt(2, 4) + this.state.floor.depth;
            hitEnemy.hp -= trapDmg;
            this.emit({ type: 'trap', phase: 'hero', x: nx, y: ny, value: trapDmg, text: `TUZAK -${trapDmg}!` });
            extraNote = ` (Tuzağa savruldu -${trapDmg}!)`;
            break;
          }
          const hz = this.getHazardAt(nx, ny);
          if (hz?.kind === 'fire') {
            this.igniteEnemy(hitEnemy, 2, hz.power);
            extraNote = ' (Ateşe savruldu!)';
          } else if (nt === Tile.FrozenWater && step === 1) {
            // Extra icy slip if pushed onto ice!
            const sx = nx + kdx, sy = ny + kdy;
            const stTile = this.getTile(sx, sy);
            if (isWalkableTile(stTile) && stTile !== Tile.DoorClosed && !this.getEnemyAt(sx, sy) && !(sx === h.x && sy === h.y)) {
              hitEnemy.x = sx;
              hitEnemy.y = sy;
              extraNote = ' (Buzda kaydı!)';
            }
          }
        }
        if (hitEnemy.x !== kbFromX || hitEnemy.y !== kbFromY || kbWallBonus > 0) {
          this.emit({
            type: 'knockback', phase: 'hero',
            fromX: kbFromX, fromY: kbFromY, x: hitEnemy.x, y: hitEnemy.y,
            actorId: hitEnemy.id, value: kbWallBonus,
            text: kbWallBonus > 0 ? `ÇARPMA -${kbWallBonus}!` : 'SAVRULDU!',
          });
        }
      }

      if (hitEnemy.kind === 'dummy' && hitEnemy.hp <= 100) {
        hitEnemy.hp = hitEnemy.maxHp;
      }
      const killed = hitEnemy.kind !== 'dummy' && hitEnemy.hp <= 0;
      const totalShown = dmg;
      this.emit({
        type: 'hero_spell', phase: 'hero',
        fromX: h.x, fromY: h.y, x: landX, y: landY, targetX: landX, targetY: landY,
        element: elem, actorId: hitEnemy.id, enemyKind: hitEnemy.kind,
        value: totalShown, killed, affinity: spellAff,
        text: affinityText(spellAff, totalShown) ?? `-${totalShown}`,
      });
      if (spellAff !== 1) this.emitTipOnce('affinity');
      this.onEnemyWounded(hitEnemy, elem);
      this.onHitFromAfar(hitEnemy);
      if (elem === 'earth' && !killed) {
        this.emit({ type: 'stun', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, text: 'SERSEM!' });
      }

      if (killed) {
        this.recordBestHit(totalShown, spell.name);
        this.addLog(`${spell.name} ${hitEnemy.name} hedefine -${totalShown} vurdu${extraNote}!`, 'good');
        this.onEnemyKilled(hitEnemy, elem === 'fire' ? 'fire' : 'magic');
      } else {
        this.recordBestHit(totalShown, spell.name);
        survivedId = hitEnemy.id;
        this.emit({ type: 'enemy_hurt', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, actorId: hitEnemy.id, enemyKind: hitEnemy.kind });
        this.addLog(`${spell.name} → ${hitEnemy.name} -${totalShown}${extraNote}`, 'memory');
      }
    } else {
      this.emit({
        type: 'hero_spell', phase: 'hero',
        fromX: h.x, fromY: h.y, x: landX, y: landY, targetX: landX, targetY: landY,
        element: elem, value: 0,
        text: hitWall ? 'ENGEL' : undefined,
      });
      this.addLog(
        hitWall
          ? `${spell.name} engele çarptı.${extraNote}`
          : `${spell.name} hedef kareye uygulandı.${extraNote}`,
        'memory'
      );
    }

    // Büyünün çevreye değen yanı
    if (!stopped) {
      if (elem === 'light') this.bounceLight(landX, landY, hitEnemy, this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!), spell.name);
      else if (elem === 'dark') this.quenchAround(landX, landY);
      else if (elem === 'air') {
        const line = this.traceLineTiles(h.x, h.y, landX, landY);
        if (hitEnemy && line.some((p) => isWaterMaterial(this.getTile(p.x, p.y)))) this.soak(hitEnemy);
        this.windSweep(line, Math.sign(landX - h.x), Math.sign(landY - h.y));
        this.refreshVisionAndEchoes();
      }
      this.gateMagic([{ x: landX, y: landY }], elem);
    }
    this.emitNoise(landX, landY, elem === 'air' ? 6 : 5);
    this.endHeroTurn(!!hitEnemy);
    return { cast: true, hitEnemyId: survivedId };
  }

  private triggerArmoryRoomSpikes(originX: number, originY: number): void {
    const f = this.state.floor;
    if (!f.armorySpikes) f.armorySpikes = [];
    const h = this.state.hero;

    // Locate the Armory room containing (originX, originY)
    const armoryRoom =
      (f.rooms ?? []).find(
        (rm) => rm.roomType === 'armory' &&
          originX >= rm.x - 1 && originX <= rm.x + rm.w &&
          originY >= rm.y - 1 && originY <= rm.y + rm.h
      ) ?? (f.rooms ?? []).find((rm) => rm.roomType === 'armory');

    const newSpikeKeys = new Set<string>();
    const spikesToAdd: Array<{ x: number; y: number; turns: number }> = [];
    if (armoryRoom) {
      for (let y = armoryRoom.y; y < armoryRoom.y + armoryRoom.h; y++) {
        for (let x = armoryRoom.x; x < armoryRoom.x + armoryRoom.w; x++) {
          if (this.getTile(x, y) === Tile.ArmoryFloor) {
            // turns: 2 -> stays up Turn 0 (1st immediate 10 dmg) and Turn 1 (2nd 10 dmg at end of Turn 1), then retracts!
            spikesToAdd.push({ x, y, turns: 2 });
            newSpikeKeys.add(`${x},${y}`);
          }
        }
      }
    } else {
      // Fallback: every ArmoryFloor tile on the floor
      for (let y = 0; y < f.height; y++) {
        for (let x = 0; x < f.width; x++) {
          if (this.getTile(x, y) === Tile.ArmoryFloor) {
            spikesToAdd.push({ x, y, turns: 2 });
            newSpikeKeys.add(`${x},${y}`);
          }
        }
      }
    }

    // Replace any existing spikes on those tiles cleanly
    f.armorySpikes = f.armorySpikes.filter((s) => !newSpikeKeys.has(`${s.x},${s.y}`));
    f.armorySpikes.push(...spikesToAdd);

    // Emit trap spike burst VFX/SFX at origin & hero
    this.emit({ type: 'trap', phase: 'hero', x: originX, y: originY, value: 10, text: 'DİKEN TUZAĞI!' });

    // Immediate 1st wave (10 damage — Turn 1 of 2; 2nd wave of 10 hits next turn -> exact 20 total!)
    if (newSpikeKeys.has(`${h.x},${h.y}`)) {
      this.applyRawHpLoss(10, 'Zırh Odası Dikenleri', true);
    }
    const enemiesCopy = [...this.state.enemies];
    for (const en of enemiesCopy) {
      if (en.hp <= 0 || !newSpikeKeys.has(`${en.x},${en.y}`)) continue;
      this.provokeEnemy(en);
      en.hp -= 10;
      en.hitFlash = 1;
      if (this.isVisible(en.x, en.y)) {
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: en.id, enemyKind: en.kind, x: en.x, y: en.y, value: 10, text: '-10' });
      }
      if (en.hp <= 0) this.onEnemyKilled(en, 'trap');
    }
  }

  /** Eritme Ocağı: çantadaki hangi metal erir, eriyince ne olur */
  getSmelter(propId: number): { items: Item[]; key: boolean; blade: Item | null } | null {
    const h = this.state.hero, f = this.state.floor;
    const prop = (f.roomProps ?? []).find((p) => p.id === propId && p.kind === 'smelter' && !p.used);
    if (!prop || !this.state.alive || Math.max(Math.abs(prop.x - h.x), Math.abs(prop.y - h.y)) > 1) return null;
    const own = prop.trial === undefined ? undefined : f.trials?.[prop.trial];
    const held = this.getItemById(h.equipment.weapon);
    const worn = new Set(Object.values(h.equipment).filter((v): v is number => v !== null));
    const items = h.inventory.filter((i) => !worn.has(i.id) && !i.isQuestMithrilSword && (i.visual === 'scrap_iron' || isMeltableArmor(i)
      || (i.kind === 'weapon' && getWeaponFamily(i.visual) !== 'bow' && getWeaponFamily(i.visual) !== 'staff')));
    return {
      items, blade: held?.kind === 'weapon' && (held.quality ?? -3) < 3 ? held : null,
      key: !!own && !own.open && ![...h.inventory, ...this.state.groundItems].some((i) => i.visual === 'key_cast'),
    };
  }

  /** key: eşyadan kapının anahtarı dökülür · blade: yedek silah eldekine katılır, ocak söner */
  smeltItem(propId: number, itemId: number, into: 'key' | 'blade'): boolean {
    const s = this.getSmelter(propId), it = s?.items.find((i) => i.id === itemId), h = this.state.hero;
    const prop = (this.state.floor.roomProps ?? []).find((p) => p.id === propId);
    if (!s || !it || !prop || (into === 'key' ? !s.key : !s.blade || it.kind !== 'weapon')) return false;
    h.inventory = h.inventory.filter((i) => i !== it);
    if (prop.x !== h.x) h.facing = prop.x > h.x ? 1 : -1;
    if (into === 'key') {
      const key: Item = {
        id: this.state.nextEntityId++, kind: 'stone', visual: 'key_cast', name: 'Döküm Anahtarı', power: 0, weight: 1, rarity: 'rare',
        desc: 'Daha ılık. Bu kattaki Döküm Kapısı\'nı açar.',
      };
      h.inventory.push(key);
      this.emit({ type: 'key_cast', phase: 'hero', x: prop.x, y: prop.y, itemVisual: key.visual, propId });
      this.addLog(`${this.getItemDisplayName(it)} eridi, kalıptan bir anahtar çıktı.`, 'good');
    } else {
      const w = s.blade!;
      w.quality = ((w.quality ?? -3) + 1) as ItemQuality;
      w.minDmg = (w.minDmg ?? w.dmg ?? 1) + 1;
      w.maxDmg = (w.maxDmg ?? w.dmg ?? 2) + 1;
      w.dmg = w.maxDmg;
      w.power = w.maxDmg;
      prop.used = true;
      this.emit({ type: 'key_cast', phase: 'hero', x: prop.x, y: prop.y, itemVisual: w.visual, itemQuality: w.quality, propId });
      this.addLog(`${this.getItemDisplayName(it)} eridi, ${this.getItemDisplayName(w)} bir kademe yükseldi. Ocak söndü.`, 'good');
    }
    this.recalcDerivedVitals(false);
    this.endHeroTurn();
    return true;
  }

  private interactRoomProp(prop: FloorRoomProp): boolean {
    if (prop.kind.startsWith('trial_')) return this.useTrialProp(prop);
    if (prop.kind === 'well_stone') return this.pushWellStone(prop);
    if (prop.kind === 'great_brazier') return this.lightGreatBrazier(prop);
    if (prop.kind === 'floor_plug') return this.pullPlug(prop);
    if (prop.kind === 'campfire') {
      if (prop.used) this.addLog('Kamp ateşi sönmüş. Yanına bir alev düşerse yeniden yanar.', 'info');
      else this.emit({ type: 'cook_open', phase: 'hero', x: prop.x, y: prop.y });
      return false;
    }
    const h = this.state.hero;
    const f = this.state.floor;
    const depth = Math.max(1, f.depth);

    if (prop.kind === 'sarcophagus') {
      prop.used = true;
      const own = prop.trial === undefined ? undefined : f.trials?.[prop.trial];
      if (own && !own.open) {
        this.emit({ type: 'sarc_open', phase: 'hero', x: prop.x, y: prop.y, good: true });
        this.openTrialGate(own);
        return true;
      }
      if (prop.hasReward) {
        const loot = rollQualityEquipmentDrop(depth, this.state.nextEntityId++);
        loot.x = prop.x; loot.y = prop.y;
        this.state.groundItems.push(loot);
        this.emit({ type: 'sarc_open', phase: 'hero', x: prop.x, y: prop.y, droppedItemId: loot.id, itemVisual: loot.visual, itemQuality: loot.quality });
        this.addLog(`Lahiti açtın — içinden ${this.getItemDisplayName(loot)} çıktı!`, 'good');
      } else {
        const sk = createEnemyForDepth('skeleton', depth, this.state.nextEntityId++, prop.x, prop.y);
        sk.state = 'hunting'; sk.lastSeenX = h.x; sk.lastSeenY = h.y;
        this.state.enemies.push(sk);
        this.emit({ type: 'sarc_open', phase: 'hero', x: prop.x, y: prop.y });
        this.emit({ type: 'spark', phase: 'enemy', x: prop.x, y: prop.y, text: 'İSKELET UYANDI!' });
        this.addLog('Lahit kapağı gıcırdadı — içinden bir Kalkanlı İskelet fırladı!', 'danger');
      }
      return true;
    }

    if (prop.kind === 'valve') {
      prop.used = true;
      const dry: Point[] = [];
      for (let y = Math.max(1, prop.y - 10); y < Math.min(f.height - 1, prop.y + 11); y++) {
        for (let x = Math.max(1, prop.x - 10); x < Math.min(f.width - 1, prop.x + 11); x++) {
          if (this.getTile(x, y) !== Tile.Water) continue;
          this.setTile(x, y, Tile.Floor);
          dry.push({ x, y });
        }
      }
      this.emit({ type: 'valve_turn', phase: 'hero', x: prop.x, y: prop.y, areaTiles: dry, propId: prop.id });
      const own = prop.trial === undefined ? undefined : f.trials?.[prop.trial];
      if (!own) this.state.groundItems.push(createChestItem(this.state.nextEntityId++, 'gold', prop.x, prop.y, depth + 1));
      let spawned = 0;
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        if (spawned >= 2) break;
        const sx = prop.x + dx, sy = prop.y + dy;
        if (sx > 0 && sy > 0 && sx < f.width - 1 && sy < f.height - 1 && isWalkableTile(this.getTile(sx, sy)) && !this.getEnemyAt(sx, sy) && !(sx === h.x && sy === h.y)) {
          const st = createEnemyForDepth('cistern_stalker', depth, this.state.nextEntityId++, sx, sy);
          st.state = 'hunting'; st.lastSeenX = h.x; st.lastSeenY = h.y;
          this.state.enemies.push(st);
          spawned++;
        }
      }
      this.addLog(`Vana döndü, sular çekildi.${spawned ? ' Suda saklananlar ortada kaldı!' : ''}`, spawned ? 'danger' : 'good');
      if (own) this.openTrialGate(own);
      return true;
    }

    if (prop.kind === 'memory_altar') {
      const own = prop.trial === undefined ? undefined : f.trials?.[prop.trial];
      if (own && !own.open && own.path) {
        own.shown = true;
        own.progress = 0;
        own.last = undefined;
        this.emit({ type: 'memory_show', phase: 'hero', x: prop.x, y: prop.y, areaTiles: own.path });
        this.addLog('Sunak hatırladı: biri bu odada bir yol yürümüş. Aynısını yürü.', 'memory');
        return true;
      }
      prop.used = true;
      const chosen = ALTAR_ECHOES[(depth + prop.id) % ALTAR_ECHOES.length];
      let spawned = 0;
      for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        if (spawned >= 2) break;
        const sx = prop.x + dx, sy = prop.y + dy;
        if (sx > 0 && sy > 0 && sx < f.width - 1 && sy < f.height - 1 && isWalkableTile(this.getTile(sx, sy)) && !this.getEnemyAt(sx, sy) && !(sx === h.x && sy === h.y)) {
          const e = createEnemyForDepth(chosen, depth, this.state.nextEntityId++, sx, sy);
          e.name = `Anı ${e.name}`;
          e.state = 'hunting'; e.lastSeenX = h.x; e.lastSeenY = h.y;
          if (spawned === 0) e.guaranteedDrop = rollGuaranteedQualityOrArtifact(depth + 1, this.state.nextEntityId++);
          this.state.enemies.push(e);
          spawned++;
        }
      }
      this.emit({ type: 'spark', phase: 'hero', x: prop.x, y: prop.y, text: 'ANI CANLANDI!' });
      this.addLog('Anı Sunağı önceki katlardan 2 yankı çağırdı — onları yen ve yadigâr ganimeti al!', 'memory');
      return true;
    }

    if (prop.kind === 'lectern') {
      for (const p of f.roomProps ?? []) {
        if (p.kind === 'lectern' && p.roomId === prop.roomId) p.used = true;
      }
      const book = createSpellbookItem(this.state.nextEntityId++, prop.element ?? 'fire', 1);
      book.x = prop.x; book.y = prop.y;
      this.state.groundItems.push(book);
      this.emit({ type: 'spark', phase: 'hero', x: prop.x, y: prop.y, text: 'KİTAP ALINDI!' });
      this.addLog(`Kürsüden ${book.name} aldın — diğer iki kürsü mühürlendi.`, 'good');
      if (this.getHeroStats().noiseRange > 3) {
        const rm = (f.rooms ?? []).find((r) => r.id === prop.roomId);
        if (rm) {
          for (const en of this.state.enemies) {
            if (en.hp > 0 && en.x >= rm.x && en.x < rm.x + rm.w && en.y >= rm.y && en.y < rm.y + rm.h) {
              en.state = 'hunting'; en.lastSeenX = h.x; en.lastSeenY = h.y;
            }
          }
        }
        this.addLog('Gürültün kütüphane bekçilerini uyandırdı!', 'danger');
      }
      return true;
    }

    if (prop.kind === 'prisoner') {
      prop.used = true;
      if (prop.hasReward) {
        h.merchantDiscountPct = 30;
        (f.remains ??= []).push({ kind: 'cage', x: prop.x, y: prop.y });
        this.emit({ type: 'npc_free', phase: 'hero', x: prop.x, y: prop.y, text: '%30 İNDİRİM!' });
        this.addLog('Kurtardığın esir minnetle fısıldadı: "Gezgin Tüccara selamımı söyle, sana %30 indirim yapacak!"', 'good');
      } else {
        (f.remains ??= []).push({ kind: 'cage', x: prop.x, y: prop.y, broken: true });
        this.revealGhost(prop);
      }
      return true;
    }

    if (prop.kind === 'scales') {
      const eqSet = new Set(Object.values(h.equipment).filter((v): v is number => v !== null));
      const candidateIdx = h.inventory.findIndex((it) => !eqSet.has(it.id) && it.kind !== 'key' && it.kind !== 'gold');
      if (candidateIdx === -1) {
        this.addLog('Kader Terazisi için çantanda kuşanılmamış takaslık bir eşya olmalı!', 'warn');
        return false;
      }
      const oldIt = h.inventory[candidateIdx];
      h.inventory.splice(candidateIdx, 1);
      const q = oldIt.quality ?? -1;
      const newIt = isEquippableCurseable(oldIt)
        ? applyQualityToItem(rollQualityEquipmentDrop(depth, this.state.nextEntityId++), q)
        : rollRandomLoot(depth, this.state.nextEntityId++);
      newIt.x = prop.x; newIt.y = prop.y;
      this.state.groundItems.push(newIt);
      prop.used = true;
      this.emit({ type: 'spark', phase: 'hero', x: prop.x, y: prop.y, text: 'TAKAS EDİLDİ!' });
      this.addLog(`Kader Terazisi ${this.getItemDisplayName(oldIt)} yerine ${this.getItemDisplayName(newIt)} sundu!`, 'memory');
      return true;
    }

    return false;
  }

  private openChest(chest: Item, viaLockpick = false): boolean {
    const h = this.state.hero;
    const cx = chest.x!, cy = chest.y!;
    if (cx !== h.x) h.facing = cx > h.x ? 1 : -1;

    const tier = chest.chestTier ?? 'normal';
    if (chest.priceLock && !viaLockpick) {
      this.state.chestChoice = { x: cx, y: cy, tier, options: [], prices: this.chestPrices(), chestId: chest.id };
      return false;
    }
    if (!viaLockpick && !chest.pricePaid && (tier === 'gold' || tier === 'diamond')) {
      const keyIdx = h.inventory.findIndex((i) => i.kind === 'key' && i.chestTier === tier);
      if (keyIdx === -1) {
        const msg = tier === 'diamond'
          ? 'Elmas Sandık kilitli! Açmak için Elmas Anahtar gerekli.'
          : 'Altın Sandık kilitli! Açmak için Altın Anahtar gerekli.';
        this.addLog(msg, 'warn');
        return false;
      }
      this.consumeStackable(keyIdx);
      this.addLog(tier === 'diamond' ? 'Elmas Anahtar ile kilit açıldı!' : 'Altın Anahtar ile kilit açıldı!', 'memory');
    } else if (viaLockpick) {
      this.addLog('Hırsız Anahtarlığı kilidi zorlayarak açtı — lanet riski iki kat!', 'warn');
    }
    const maybeDoubleCurse = (it: Item) => {
      if (viaLockpick && !it.cursed && isEquippableCurseable(it) && Math.random() < 0.36) {
        it.cursed = true;
        it.curseId = it.kind === 'weapon' ? 'dull' : 'brittle';
      }
      return it;
    };

    this.state.groundItems = this.state.groundItems.filter((i) => i.id !== chest.id);
    this.wakeGuard(chest);

    const depth = Math.max(1, this.state.floor.depth);
    // BÜYÜ MABEDİ SANDIĞI: ALWAYS drops at least a Tier 2 Spellbook (90% T2 / 10% T3);
    // if hero picked a starter element at run start, that element's Tier 2 book has +20% higher chance!
    if (chest.isSpellShrineChest) {
      const allElems: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];
      const bookTier: 2 | 3 = Math.random() < 0.10 ? 3 : 2;
      let chosenElem: MagicElement;
      if (bookTier === 2 && h.starterElement) {
        const starterChance = Math.min(0.95, 1 / allElems.length + 0.20);
        if (Math.random() < starterChance) {
          chosenElem = h.starterElement;
        } else {
          const others = allElems.filter((el) => el !== h.starterElement);
          chosenElem = others[Math.floor(Math.random() * others.length)];
        }
      } else {
        chosenElem = allElems[Math.floor(Math.random() * allElems.length)];
      }
      const tome = createSpellbookItem(this.state.nextEntityId++, pickWantedBook(bookTier) ?? chosenElem, bookTier);
      tome.x = cx;
      tome.y = cy;
      this.state.groundItems.push(tome);
      this.emit({
        type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y,
        chestTier: 'gold', itemVisual: tome.visual,
      });
      this.addLog(`Büyü Mabedi Sandığı açıldı! İçinden ${tome.name} (${bookTier}. Seviye) çıktı!`, 'memory');
      return true;
    }

    if (chest.trialReward) {
      const rolled = this.rollTrialOptions(chest.trialReward, depth);
      this.state.chestChoice = { x: cx, y: cy, tier, trial: true, options: chest.scorched ? this.burnOptions(rolled) : rolled };
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier });
      return true;
    }
    if (tier === 'gold' || tier === 'diamond') {
      this.state.chestChoice = { x: cx, y: cy, tier, options: this.rollLockedOptions(tier, depth).map(maybeDoubleCurse) };
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier });
      return true;
    }

    // Drop revealed loot ON THE GROUND at the chest's tile so the player sees it & walks onto it!
    if (tier === 'food') {
      // Guarded Pantry / Food Chest (3.8): Easy +1 / Normal 0 / Hard -1 food items!
      const foodDrops: Item[] = [
        createFoodItem(this.state.nextEntityId++, 'ration', 1, cx, cy),
      ];
      if (this.state.difficulty !== 'hard') {
        foodDrops.push(createFoodItem(this.state.nextEntityId++, 'apple', 1, cx, cy));
      }
      if (Math.random() < 0.65) {
        foodDrops.push(createFoodItem(this.state.nextEntityId++, 'cooked_meat', 1, cx, cy));
      } else {
        foodDrops.push(createFoodItem(this.state.nextEntityId++, 'ration', 1, cx, cy));
      }
      if (this.state.difficulty === 'easy') {
        foodDrops.push(createFoodItem(this.state.nextEntityId++, 'ration', 1, cx, cy));
      }
      for (const fd of foodDrops) this.state.groundItems.push(fd);
      this.emit({
        type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y,
        chestTier: tier, itemVisual: foodDrops[foodDrops.length - 1].visual,
      });
      this.addLog(`Yemek Sandığı açıldı! ${foodDrops.length} adet erzak döküldü!`, 'good');
      return true;
    }

    // Üç eşyadan biri: ilk seçenek kahramanın gidişine uyar.
    const st = this.getHeroStats();
    const roll = (): Item => {
      const id = this.state.nextEntityId++;
      return Math.random() * 100 < st.luckHighTierPct
        ? rollQualityEquipmentDrop(depth, id)
        : rollRandomLoot(depth, id, undefined, st.luckHighTierPct);
    };
    const options: Item[] = [];
    const rollDistinct = (want?: (it: Item) => boolean): Item => {
      let it = roll();
      for (let tries = 0; tries < 60; tries++) {
        if (!options.some((o) => o.visual === it.visual || (!want && o.kind === it.kind)) && (!want || want(it))) break;
        it = roll();
      }
      return it;
    };
    options.push(rollDistinct((it) => this.fitsHeroPath(it)));
    options.push(rollDistinct());
    const color = this.state.activePotionColors[Math.floor(Math.random() * this.state.activePotionColors.length)];
    options.push(Math.random() < 0.5 || !color
      ? { id: this.state.nextEntityId++, kind: 'gold', visual: 'gold', name: 'Altın Sikke', desc: 'Zindan altını.', power: randInt(24, 46) * depth }
      : createPotionItem(this.state.nextEntityId++, color, 2));
    this.cleanOptions(options);
    this.state.chestChoice = { x: cx, y: cy, tier, options };
    this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier });
    return true;
  }

  /** Başında bekçi olan eşyaya dokunulunca bekçi uyanır. */
  private wakeGuard(it: Item): void {
    const g = it.guardedBy !== undefined ? this.state.enemies.find((en) => en.id === it.guardedBy && en.hp > 0) : undefined;
    delete it.guardedBy;
    if (!g || g.state === 'hunting' || g.dominatedByHero) return;
    g.state = 'hunting';
    g.lastSeenX = this.state.hero.x;
    g.lastSeenY = this.state.hero.y;
    this.addLog(`${g.name} uyandı!`, 'danger');
  }

  private bloodPriceHp(): number {
    const h = this.state.hero;
    return Math.max(4, Math.round((h.golemForm?.savedMaxHp ?? h.maxHp) * BLOOD_PRICE_SHARE));
  }

  /** Kan mühürlü sandığın isteyebileceği bedeller; ödeyemeyeceğin çıkmaz. */
  private chestPrices(): ChestPrice[] {
    const out: ChestPrice[] = [{ id: 'life', title: 'Canından ver', text: `Azami canın kalıcı olarak ${this.bloodPriceHp()} azalır.` }];
    // Çantadakiler de sayılır: değersiz bir şey kuşanıp bedelden kaçılmaz.
    const owned = this.state.hero.inventory.filter((it) => isEquippableCurseable(it)).sort((a, b) => this.scoreItemValue(b) - this.scoreItemValue(a));
    if (owned[0]) out.push({ id: 'item', itemId: owned[0].id, title: `${this.getItemDisplayName(owned[0])} ver`, text: 'En değerli eşyan. Sandık onu yutar.' });
    const clean = owned.find((it) => !it.cursed);
    if (clean) out.push({ id: 'curse', itemId: clean.id, title: 'Lanet kabul et', text: `${this.getItemDisplayName(clean)} lanetlenir. Kuşanırsan çıkaramazsın.` });
    return out;
  }

  payChestPrice(index: number): boolean {
    const choice = this.state.chestChoice, price = choice?.prices?.[index];
    const chest = this.state.groundItems.find((i) => i.id === choice?.chestId);
    this.state.chestChoice = undefined;
    if (!price || !chest || !this.state.alive) return false;
    const h = this.state.hero;
    if (price.id === 'life') {
      const lost = this.bloodPriceHp();
      h.bloodPrice = (h.bloodPrice ?? 0) + lost;
      this.addLog(`Sandık kanını içti. Azami canın ${lost} azaldı.`, 'danger');
    } else {
      const it = this.getItemById(price.itemId ?? null);
      if (!it) return false;
      if (price.id === 'item') {
        for (const slot of Object.keys(h.equipment) as EquipSlotKey[]) if (h.equipment[slot] === it.id) h.equipment[slot] = null;
        h.inventory = h.inventory.filter((i) => i.id !== it.id);
        this.addLog(`Sandık ${this.getItemDisplayName(it)} eşyanı yuttu.`, 'danger');
      } else {
        const pool = it.kind === 'weapon' ? WEAPON_CURSES : GEAR_CURSES;
        it.cursed = true;
        it.cursedKnown = true;
        it.curseId = pool[Math.floor(Math.random() * pool.length)];
        this.addLog(`${this.getItemDisplayName(it)} lanetlendi: ${CURSE_INFO[it.curseId].name}.`, 'danger');
      }
    }
    this.recalcDerivedVitals(false);
    this.emit({ type: 'blood_price', phase: 'hero', x: chest.x!, y: chest.y!, fromX: h.x, fromY: h.y });
    chest.priceLock = false;
    chest.pricePaid = true;
    this.openChest(chest);
    this.endHeroTurn();
    return true;
  }

  /** Bedeli ödemeden sandığın başından ayrılmak */
  leaveChest(): void {
    if (this.state.chestChoice?.prices) this.state.chestChoice = undefined;
  }

  /** Eşya, kahramanın tuttuğu yola uyuyor mu? (sandığın ilk seçeneği) */
  private fitsHeroPath(it: Item): boolean {
    const h = this.state.hero;
    const st = this.getHeroStats();
    const held = getWeaponFamily(this.getItemById(h.equipment.weapon)?.visual);
    const mage = held === 'staff' || (st.int > st.str && st.int > st.agi);
    if (mage) {
      if (it.kind === 'spellbook') {
        return !it.isBlankBook && (it.intReq ?? 1) <= st.int + 2 && !(h.learnedSpells ?? []).some((s) => s.spellId === it.spellId);
      }
      return !!(it.bonusMagicPowerPct || it.bonusInt || it.bonusMp || it.bonusElementDmgPct);
    }
    if (it.kind === 'weapon') return held ? getWeaponFamily(it.visual) === held : true;
    const worn = (it.kind === 'head' || it.kind === 'body' || it.kind === 'boots') ? this.getItemById(h.equipment[it.kind]) : undefined;
    return (it.prot ?? 0) > (worn?.prot ?? 0) && st.weight - (worn?.weight ?? 0) + (it.weight ?? 0) <= st.maxWeight + 2;
  }

  /** Sandıktan seçileni verir, gerisi kaybolur. */
  takeChestOption(index: number): Item | null {
    const choice = this.state.chestChoice;
    const it = choice?.options[index];
    if (!choice || !it || !this.state.alive) return null;
    this.state.chestChoice = undefined;
    if (it.kind === 'gold') {
      this.state.hero.gold += it.power;
      this.addLog(`Sandıktan ${it.power} altın aldın.`, 'good');
    } else {
      this.addLog(`${choice.clan ? 'Klandan' : 'Sandıktan'} ${this.getItemDisplayName(it)} aldın.`, 'good');
      this.addToInventoryOrDrop(it, this.state.hero.x, this.state.hero.y);
    }
    this.emit({ type: 'pickup', phase: 'hero', x: choice.x, y: choice.y, itemVisual: it.visual, isGold: it.kind === 'gold', text: it.kind === 'gold' ? `+${it.power}g` : it.name });
    saveGame(this.state);
    return it;
  }

  private pickupItem(item: Item): void {
    const px = item.x ?? this.state.hero.x;
    const py = item.y ?? this.state.hero.y;
    const stolenFromDuelist = item.kind === 'key' && (item.belongsToDuelist || this.isTileInDuelistHall(px, py));
    this.state.groundItems = this.state.groundItems.filter((i) => i.id !== item.id);
    delete item.droppedByHero;
    this.wakeGuard(item);
    delete item.inStump;
    if (item.trialClue && item.potionColor) {
      delete item.trialClue;
      const eff = this.state.potionTable[item.potionColor];
      if (eff && !this.isPotionIdentified(item.potionColor)) {
        this.state.identifiedPotions.push(item.potionColor);
        this.addLog(`${POTION_COLOR_LABELS[item.potionColor]} = ${POTION_EFFECT_INFO[eff].name}!`, 'memory');
      }
    }
    if (item.kind === 'gold') {
      this.state.hero.gold += item.power;
      this.emit({ type: 'pickup', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, isGold: true, itemVisual: 'gold', text: `+${item.power}g` });
      this.addLog(`${item.power} altın topladın.`, 'good');
      return;
    }
    this.emit({ type: 'pickup', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, itemVisual: item.visual, text: item.name });
    this.addToInventoryOrDrop(item, this.state.hero.x, this.state.hero.y);
    if (stolenFromDuelist) {
      this.angerDuelistOverStolenKey(item);
    }
  }

  private addToInventoryOrDrop(item: Item, x: number, y: number): void {
    const h = this.state.hero;
    if (item.thrownBySkill) {
      delete item.thrownBySkill;
      if (h.equipment.weapon === null) {
        delete item.x;
        delete item.y;
        h.inventory.push(item);
        h.equipment.weapon = item.id;
        this.recalcDerivedVitals(false);
        this.addLog(`${this.getItemDisplayName(item)} yeniden elinde.`, 'good');
        return;
      }
    }
    // Kırık Elmas Anahtar: parçalar kendiliğinden birleşir, üçüncüsü anahtarı tamamlar.
    if (isKeyShard(item)) {
      const held = h.inventory.find(isKeyShard);
      if (held) {
        const n = (held.qty ?? 1) + (item.qty ?? 1);
        if (n >= 3) {
          h.inventory = h.inventory.filter((i) => i !== held);
          const key = createKeyItem(this.state.nextEntityId++, 'diamond');
          h.inventory.push(key);
          this.emit({ type: 'shard_join', phase: 'hero', x: h.x, y: h.y, value: 3, itemVisual: key.visual });
          this.addLog('Son parça yerine oturdu: Elmas Anahtar tamam.', 'memory');
        } else {
          held.qty = n;
          held.visual = 'key_shard_2';
          this.emit({ type: 'shard_join', phase: 'hero', x: h.x, y: h.y, value: 2, itemVisual: held.visual });
          this.addLog('İki parça birbirine geçti. Biri daha eksik.', 'memory');
        }
        return;
      }
    }
    // Keys NEVER stack — each key takes its own individual inventory slot!
    if (item.kind === 'key') {
      item.qty = 1;
    } else if (item.kind === 'potion' || item.kind === 'scroll' || item.kind === 'food' || item.kind === 'whetstone' || item.kind === 'armorkit') {
      const existing = h.inventory.find(
        (i) =>
          i.kind === item.kind &&
          i.visual === item.visual &&
          i.potionColor === item.potionColor &&
          i.scrollGlyph === item.scrollGlyph &&
          i.chestTier === item.chestTier
      );
      if (existing) {
        existing.qty = (existing.qty ?? 1) + (item.qty ?? 1);
        this.addLog(`${this.getItemDisplayName(item)} çantaya eklendi (×${existing.qty}).`, 'good');
        return;
      }
      item.qty = item.qty ?? 1;
    }

    if (this.getUnequippedInventory().length >= h.bagCapacity) {
      item.x = x;
      item.y = y;
      this.state.groundItems.push(item);
      this.addLog(`Çanta dolu (${h.bagCapacity}/${h.bagCapacity})! Eşya yerde kaldı.`, 'warn');
      return;
    }
    delete item.x;
    delete item.y;
    h.inventory.push(item);
    this.recordBestItem(item);
    this.addLog(`${this.getItemDisplayName(item)} çantaya alındı.`, 'good');
  }

  /** Bu ölümü kimse fark etmedi · bu büyü can aldı */
  private quietKill = false;
  private spellKilled = false;
  private spellPaid = 0;
  private stayingStill = false;

  /** Uzun çimenlerin arasında ve o an kimse seni görmüyorsa saklanabilirsin. */
  private canHideHere(): boolean {
    const h = this.state.hero, t = this.getTile(h.x, h.y);
    if (t !== Tile.Grass && t !== Tile.GrassTrampled && t !== Tile.Meadow) return false;
    let tall = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.getTile(h.x + dx, h.y + dy) === Tile.Grass) tall++;
    return tall >= 3 && !this.state.enemies.some((o) => o.hp > 0 && !this.isHeroAlly(o) && o.state === 'hunting' && this.canEnemySeeHero(o));
  }

  waitTurn(): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    if (h.weaponChannel) {
      const hitAny = this.executeWhirlwindSpin();
      this.endHeroTurn(hitAny);
      return;
    }
    if (h.guard) h.guard.held = true;
    const wasHidden = !!h.hidden;
    h.hidden = this.canHideHere();
    if (h.hidden && !wasHidden) {
      this.emit({ type: 'hide', phase: 'hero', x: h.x, y: h.y });
      this.emitTipOnce('hide');
    }
    this.stayingStill = true;
    h.braced = this.hasTrait('brace');
    if (h.braced && this.state.enemies.some((e) => e.hp > 0 && e.state === 'hunting' && !this.isHeroAlly(e) && Math.hypot(e.x - h.x, e.y - h.y) <= 3)) this.fireTrait('brace');
    const dangerNear = this.state.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= 2);
    const onSpikes = (this.state.floor.armorySpikes ?? []).some((s) => s.x === h.x && s.y === h.y);
    const onHazard = !!this.getHazardAt(h.x, h.y);
    if (!dangerNear && !onSpikes && !onHazard && h.hunger >= 30 && h.hp < h.maxHp) {
      const gain = Math.min(h.maxHp - h.hp, restHeal(h.maxHp));
      h.hp += gain;
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: gain, subtle: true });
    }
    this.endHeroTurn(false);
  }

  searchArea(): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return;
    }
    const f = this.state.floor;
    let foundTraps = 0;
    let foundSecrets = 0;
    const scannedTiles: Array<{ x: number; y: number }> = [];
    // Tight 1-tile circular search around hero (keeps smooth spiral fade animation!)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const dist = Math.hypot(dx, dy);
        if (dist < 0.5 || dist > 1.5) continue;
        const tx = h.x + dx, ty = h.y + dy;
        if (tx < 0 || ty < 0 || tx >= f.width || ty >= f.height) continue;
        const tile = this.getTile(tx, ty);
        if (tile === Tile.SecretDoor) {
          this.setTile(tx, ty, Tile.DoorClosed);
          scannedTiles.push({ x: tx, y: ty });
          this.emit({ type: 'trap_found', phase: 'hero', x: tx, y: ty, text: 'GİZLİ KAPI!' });
          foundSecrets++;
        } else if (tile !== Tile.Void && tile !== Tile.Wall) {
          scannedTiles.push({ x: tx, y: ty });
        }
        if (tile === Tile.TrapHidden) {
          this.setTile(tx, ty, Tile.TrapRevealed);
          this.emit({ type: 'trap_found', phase: 'hero', x: tx, y: ty, text: 'TUZAK!' });
          foundTraps++;
        }
        const rk = `${tx},${ty}`;
        if (tile === Tile.ArmorRack || tile === Tile.ArmoryCrate || tile === Tile.ArmoryShields) {
          if ((f.trappedRacks ?? []).includes(rk) && !(f.revealedRacks ?? []).includes(rk)) {
            if (!f.revealedRacks) f.revealedRacks = [];
            f.revealedRacks.push(rk);
            this.emit({ type: 'trap_found', phase: 'hero', x: tx, y: ty, text: 'TUZAKLI EŞYA!' });
            foundTraps++;
          }
        }
        if ((f.armoryTriggerPlates ?? []).includes(rk) && !(f.revealedRacks ?? []).includes(rk)) {
          if (!f.revealedRacks) f.revealedRacks = [];
          f.revealedRacks.push(rk);
          this.emit({ type: 'trap_found', phase: 'hero', x: tx, y: ty, text: 'BASAMAK TUZAĞI!' });
          foundTraps++;
        }
      }
    }
    this.emit({ type: 'search', phase: 'hero', x: h.x, y: h.y, scannedTiles });
    if (foundSecrets > 0) this.addLog('Gizli bir kapı buldun!', 'memory');
    else if (foundTraps > 0) this.addLog(`${foundTraps} gizli tuzak ortaya çıkarıldı!`, 'memory');
    else this.addLog('Çevredeki alan dairesel olarak arandı.', 'info');
    this.endHeroTurn();
  }

  descendStairs(): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    if (this.getTile(h.x, h.y) !== Tile.StairsDown) return;

    // 7.8 Kat 25 Final Victory Gate!
    if (this.state.floor.depth >= 25) {
      const bossAlive = this.state.enemies.some((e) => e.isBoss && e.hp > 0);
      if (bossAlive) {
        this.addLog('Önce Kendi Hatıranla yüzleşmelisin!', 'warn');
        return;
      }
      this.triggerVictory();
      return;
    }

    const alt = this.state.floor.altStairs;
    this.goDown(!!(alt && h.x === alt.x && h.y === alt.y));
  }

  private goDown(goingRichHard: boolean, fall?: { x: number; y: number }): void {
    const stoneSent = !!this.state.floor.well?.done;
    const h = this.state.hero, fromW = this.state.floor.width, fromH = this.state.floor.height;
    const nextDepth = Math.max(1, this.state.floor.depth + 1);
    const slip = this.getGameMode() === 'dungeon' ? this.slipXp() : { n: 0, xp: 0 };
    if (this.state.sandbox) {
      if (this.getGameMode() !== 'dungeon') this.state.sandbox.tried = true;
      this.state.sandbox.mode = 'dungeon';
      this.state.sandbox.isTestMode = false;
    }
    const gen = generateFloor(nextDepth, this.state.nextEntityId, this.state.activePotionColors, this.state.difficulty, this.state.activeScrollGlyphs ?? [], goingRichHard, this.nextFloorPlan(nextDepth));
    this.noteWorkshop(gen.floor);
    this.state.nextEntityId = gen.nextId;
    // Carry living Dominated allies & Shadow Servants down to the next floor beside the hero!
    const carryAllies = this.state.enemies.filter((e) => e.hp > 0 && (e.dominatedByHero || e.summonedServant));
    this.state.floor = gen.floor;
    this.state.enemies = gen.enemies;
    this.state.groundItems = gen.items;
    h.x = gen.floor.spawnX;
    h.y = gen.floor.spawnY;
    if (fall) {
      const at = this.landSpot(fall.x, fall.y, fromW, fromH);
      h.x = at.x;
      h.y = at.y;
      gen.floor.holes = [{ x: at.x, y: at.y }];
    }
    h.timeHistory = [];
    this.lit = null;
    this.wellSeen = 0;
    if (stoneSent) this.landWellStone();
    this.settleFallen();
    for (const ally of carryAllies) {
      let placed = false;
      for (let rad = 1; rad <= 3 && !placed; rad++) {
        for (let dy = -rad; dy <= rad && !placed; dy++) {
          for (let dx = -rad; dx <= rad && !placed; dx++) {
            const ax = h.x + dx;
            const ay = h.y + dy;
            if (ax === h.x && ay === h.y) continue;
            const at = this.getTile(ax, ay);
            if (!isWalkableTile(at) || at === Tile.DoorClosed || this.getEnemyAt(ax, ay)) continue;
            ally.x = ax;
            ally.y = ay;
            ally.echoX = ax;
            ally.echoY = ay;
            this.state.enemies.push(ally);
            placed = true;
          }
        }
      }
    }

    this.placeClans();
    this.placeRare();

    // 7.7 Kat 25 Final Boss "Kendi Hatıran": mirrors the hero's weapon style & level!
    if (nextDepth === 25) {
      const mirror = this.state.enemies.find((e) => e.kind === 'memory_self');
      if (mirror) {
        const stH = this.getHeroStats();
        mirror.dmgType = stH.dmgType;
        mirror.dmg = Math.max(18, Math.round(stH.maxDmg * 0.7));
        mirror.prot = Math.max(3, Math.min(7, stH.prot));
        mirror.maxHp = Math.max(215, Math.round(h.maxHp * 1.5));
        mirror.hp = mirror.maxHp;
      }
    }

    if (this.ranked()) updateRecords({ depth: nextDepth });
    this.refreshVisionAndEchoes();
    this.emit({ type: 'stairs', phase: 'hero', x: h.x, y: h.y });
    const reg = getRegionInfo(nextDepth);
    this.addLog(`${nextDepth}. kata indin — ${reg.name}.`, 'memory');
    if (goingRichHard) {
      this.addLog('Tehlikeli merdivenden indin: canavarlar daha çetin ama katta seçkin ganimet var!', 'warn');
    }
    const layoutHint: Record<string, string> = {
      ring: 'Koridorlar geniş bir halka biçiminde dönüyor — her köşede ikinci bir kaçış yolu var.',
      river_split: 'Katı ortadan bölen yeraltı nehri uğulduyor; karşı yakaya üç geçit uzanıyor.',
      cavern: 'Dar, oymalı mağara tünelleri görüşü kesiyor — pusulara dikkat et.',
      courtyard: 'Ay ışığı alan geniş bir merkez avlu tüm odaları birbirine bağlıyor.',
      foundry_line: 'Uzun dökümhane hattı boyunca köz çatlakları düzenli aralıklarla nefes alıyor.',
      shifting: 'Sarayın duvarları sabit değil — arkanda bıraktığın odalar hatıra gibi değişebilir.',
    };
    if (gen.floor.layoutId && layoutHint[gen.floor.layoutId]) {
      this.addLog(layoutHint[gen.floor.layoutId], 'info');
    }
    if (getFloorStep(nextDepth) === 1) this.addLog(getBiome(nextDepth).intro, 'warn');
    const rule = this.floorRule();
    if (rule) {
      this.emit({ type: 'floor_rule', phase: 'hero', x: h.x, y: h.y, rule });
      const tip = rule === 'dark' ? 'rule_dark' : 'rule_flood';
      if (hasSeenTip(tip)) this.addLog(INFO_MARK + RULE_INFO[rule].hint, 'warn');
      else this.emitTipOnce(tip);
    }
    if (gen.floor.merchant) {
      this.addLog('Giriş odasında Gezgin Tüccar tezgâhını kurmuş! Altınını harcamak için yanına git.', 'good');
    }
    if (slip.xp > 0) {
      this.emit({ type: 'slip_past', phase: 'hero', x: h.x, y: h.y, value: slip.xp });
      this.addLog(slip.n === 1 ? `Bir canavarı fark ettirmeden geçtin (+${slip.xp} TP).` : `${slip.n} canavarı fark ettirmeden geçtin (+${slip.xp} TP).`, 'good');
      this.gainXp(slip.xp);
    }
    saveGame(this.state);
  }

  private triggerVictory(): void {
    this.state.victory = true;
    if (this.ranked()) updateRecords({ depth: 25, victory: true });
    clearSave();
    this.emit({ type: 'victory', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, text: 'ZAFER!' });
    this.addLog('25. Katı ve Kendi Hatıranı aştın — Zindan Hatıralarını fethettin!', 'memory');
  }

  private rechargeArtifacts(amount: number): void {
    for (const it of this.getEquippedItems()) {
      if (it.kind === 'artifact' && it.maxCharge) {
        const before = it.charge ?? 0;
        if (before < it.maxCharge) {
          it.charge = Math.min(it.maxCharge, before + amount);
          if (it.charge >= it.maxCharge) {
            this.addLog(`${it.name} tamamen doldu!`, 'memory');
          }
        }
      }
    }
  }

  /** Çok eski kayıtta zorluk yazmaz */
  private get diff(): DifficultySpec {
    return DIFFICULTY[this.state.difficulty] ?? DIFFICULTY.normal;
  }

  /** Tayf silaha gölgedir; sana dokunduğu an ete bürünür ve sonraki vuruşun işler */
  isPhased(enemy: Enemy): boolean {
    return !!enemy.requiresSurpriseForPhysical && (enemy.solidUntil ?? -1) < this.state.turn;
  }

  isSurpriseAttack(enemy: Enemy): boolean {
    if (enemy.immuneToSurprise) return false;
    const h = this.state.hero;
    if (enemy.kind === 'dummy') return h.invisibleTurns > 0 || !!h.cloakAmbushReady;
    return enemy.state === 'sleeping' || h.invisibleTurns > 0 || !!h.cloakAmbushReady || !enemy.sawHeroLastTurn;
  }

  /** Dondurma ve sersemletme tek kapıdan geçer: patronda 1 tur işler, sonra 6 tur bağışıklık verir. */
  private applyControl(enemy: Enemy, kind: 'frozen' | 'stun', turns: number): boolean {
    if (enemy.isBoss) {
      if ((enemy.controlGuard ?? -1) >= this.state.turn) return false;
      enemy.controlGuard = this.state.turn + 6;
      turns = 1;
    }
    if (kind === 'frozen') enemy.frozenTurns = Math.max(enemy.frozenTurns ?? 0, turns);
    else enemy.stunTurns = Math.max(enemy.stunTurns ?? 0, turns);
    enemy.charging = false;
    enemy.pendingSpell = undefined;
    return true;
  }

  /** Hasar yiyip sağ kalan düşmanın türüne özel tepkisi. */
  private onEnemyWounded(enemy: Enemy, dmg: DamageKind): void {
    if (enemy.hp <= 0) return;
    if (enemy.kind === 'memory_echo' && dmg !== 'poison') {
      enemy.rememberedHit = dmg;
      if (dmg === 'slash' || dmg === 'pierce' || dmg === 'crush') enemy.dmgType = dmg;
    }
    if (enemy.kind === 'marble_maiden') enemy.blinked = true;
    if (enemy.kind === 'lode_anvil' && dmg === 'fire') this.heatAnvil(enemy);
    if (enemy.kind === 'bellows_man' && enemy.charging && dmg === 'pierce') this.burstBellows(enemy);
    if (enemy.kind === 'cistern_crab' && !enemy.shellUsed && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.shellUsed = true;
      enemy.shellTurns = 2;
      enemy.prot += 4;
      this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'KABUĞUNA ÇEKİLDİ' });
      this.addLog(`${enemy.name} kabuğuna çekildi (2 tur) — ezen bir darbe kabuğu açar!`, 'warn');
    }
  }

  /** Uzaktan vurulan canavar o tur bir adım fazla koşar, sürüsünü de uyandırır. */
  private onHitFromAfar(enemy: Enemy): void {
    const h = this.state.hero;
    if (enemy.hp <= 0 || enemy.kind === 'dummy' || enemy.isBoss || this.isHeroAlly(enemy)) return;
    if (Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) <= 1) return;
    // Okçu ve tayf nereden geldiğini görmediği atışta siper arar; ötekiler koşar.
    if ((enemy.kind === 'crypt_archer' || enemy.kind === 'wraith') && !this.canEnemySeeHero(enemy) && Math.random() < 0.7) {
      const spots: Point[] = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = enemy.x + dx, ny = enemy.y + dy;
          if ((!dx && !dy) || !isWalkableTile(this.getTile(nx, ny)) || this.getEnemyAt(nx, ny) || (nx === h.x && ny === h.y)) continue;
          if (!hasLineOfSight(this.state.floor, h.x, h.y, nx, ny)) spots.push({ x: nx, y: ny });
        }
      }
      const spot = spots[Math.floor(Math.random() * spots.length)];
      if (spot) { enemy.x = spot.x; enemy.y = spot.y; }
    } else if (enemy.cowed) {
      enemy.retreatTurns = 3;
    } else {
      enemy.rushSteps = 1;
    }
    for (const mate of this.state.enemies) {
      if (mate.id === enemy.id || mate.hp <= 0 || mate.passiveUntilHit || mate.state === 'hunting' || this.isHeroAlly(mate)) continue;
      const pack = mate.kind === enemy.kind || KIND_SPECS[mate.kind].family === KIND_SPECS[enemy.kind].family;
      if (!pack || Math.hypot(mate.x - enemy.x, mate.y - enemy.y) > 5.2) continue;
      if (!hasLineOfSight(this.state.floor, enemy.x, enemy.y, mate.x, mate.y)) continue;
      mate.state = 'hunting';
      mate.lastSeenX = h.x;
      mate.lastSeenY = h.y;
      if (this.isVisible(mate.x, mate.y)) this.emit({ type: 'enemy_alert', phase: 'enemy', x: mate.x, y: mate.y, actorId: mate.id, enemyKind: mate.kind });
    }
  }

  /** Ezen darbe yengecin kabuğunu hasardan önce açar. */
  private crackShell(enemy: Enemy): void {
    if ((enemy.shellTurns ?? 0) <= 0) return;
    enemy.shellTurns = 0;
    enemy.prot = Math.max(0, enemy.prot + (enemy.sunderAmt ?? 0) - 4);
    enemy.sunderAmt = 0;
    enemy.sunderTurns = 0;
    this.applyControl(enemy, 'stun', 1);
    this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'KABUK AÇILDI!' });
    this.addLog(`${enemy.name} kabuğu darbeyle açıldı!`, 'good');
  }

  private isInMoonbeam(x: number, y: number): boolean {
    return (this.state.floor.moonShafts ?? []).some((m) => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1);
  }

  /** Sessiz Son: vuruştan önce kim habersizdi */
  private rememberCalm(target: Enemy): Array<{ e: Enemy; was: Partial<Enemy> }> | null {
    if (!this.hasTrait('hushkill')) return null;
    return this.state.enemies.filter((e) => e !== target && e.hp > 0 && e.state !== 'hunting').map((e) => ({
      e,
      was: {
        state: e.state, passiveUntilHit: e.passiveUntilHit, angryTurns: e.angryTurns, sawHeroLastTurn: e.sawHeroLastTurn,
        lastSeenX: e.lastSeenX, lastSeenY: e.lastSeenY, facing: e.facing,
      },
    }));
  }

  private hushedKill(dead: Enemy, calm: Array<{ e: Enemy; was: Partial<Enemy> }>): void {
    const h = this.state.hero;
    this.quietKill = false;
    for (const { e, was } of calm) Object.assign(e, was);
    if (dead.kind === 'dummy' || dead.kind === 'deer') return;
    // Biri dünya sırası başında düşer: düşmanların bir sırası boyunca görünmez kalır
    h.invisibleTurns = Math.max(h.invisibleTurns, 2);
    this.fireTrait('hushkill', { targetX: dead.x, targetY: dead.y });
  }

  private provokeEnemy(enemy: Enemy, surprise = this.isSurpriseAttack(enemy)): void {
    const h = this.state.hero;
    if (enemy.clanRole && enemy.firstBlood === undefined) enemy.firstBlood = surprise;
    if (enemy.passiveUntilHit) {
      enemy.passiveUntilHit = false;
      enemy.angryTurns = 0;
      enemy.state = 'hunting';
      enemy.lastSeenX = h.x;
      enemy.lastSeenY = h.y;
      enemy.sawHeroLastTurn = true;
      enemy.lookDx = Math.sign(h.x - enemy.x);
      enemy.lookDy = Math.sign(h.y - enemy.y);
      if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
      if (enemy.kind === 'duelist') {
        this.addLog(`${enemy.name} kılıcını çekti: "Düello kabul edildi!"`, 'danger');
      } else if (enemy.kind === 'duelist_archer') {
        this.addLog(`${enemy.name} yayını gerdi: "Bizi hafife alma!"`, 'danger');
      } else if (this.folkHere.some((n) => n.bodyId === enemy.id)) {
        this.angerFolk(enemy);
      } else if (this.isFolk(enemy)) {
        this.addLog(`${enemy.name} sana döndü!`, 'danger');
      } else {
        this.addLog(`${enemy.name} canlandı ve saldırıya geçti!`, 'danger');
      }
    }
    // 6.3 Interrupt Grave Priest resurrection ritual immediately upon taking any hit!
    if (enemy.kind === 'grave_priest' && (enemy.ritualTurns ?? 0) > 0) {
      enemy.ritualTurns = 0;
      enemy.ritualTargetX = undefined;
      enemy.ritualTargetY = undefined;
      this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'AYİN BOZULDU!' });
      this.addLog('Mezar Rahibine vurdun — iskelet diriltme ayini bozuldu!', 'good');
    }
    // 6.5 Boss Phase checks (Zincirli Gardiyan): <=60% Phase 2 (pillar snag), <=30% Phase 3 (chains snap, speed up, prot 3->1)!
    if (enemy.kind === 'chain_warden' && enemy.hp > 0) {
      const ratio = enemy.hp / Math.max(1, enemy.maxHp);
      if ((enemy.bossPhase ?? 1) === 1 && ratio <= 0.60) {
        enemy.bossPhase = 2;
        this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'BÖLÜM 2!' });
        this.addLog('Zincirli Gardiyan kükredi (Bölüm 2)! Artık zincirini taş sütunlara dolandırıp açık bırakabilirsin!', 'memory');
      }
      if ((enemy.bossPhase ?? 1) < 3 && ratio <= 0.30) {
        enemy.bossPhase = 3;
        enemy.bossSpinTurns = 0;
        enemy.bossWhipDx = undefined;
        enemy.bossWhipDy = undefined;
        enemy.prot = 1;
        this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZİNCİR KOPTU!' });
        this.addLog('Zincirli Gardiyan zincirlerini kopardı (Bölüm 3)! Hızlandı ama savunması 1’e düştü!', 'warn');
      }
    }
    // ALWAYS wake linked allies (e.g. Duelist <-> Duelist Archer) even if one was already provoked or loaded from an older save!
    const isDuelistPair = enemy.kind === 'duelist' || enemy.kind === 'duelist_archer';
    for (const ally of this.state.enemies) {
      if (ally.id === enemy.id || ally.hp <= 0) continue;
      const sameGroup =
        (enemy.allyGroup && ally.allyGroup === enemy.allyGroup) ||
        (isDuelistPair && (ally.kind === 'duelist' || ally.kind === 'duelist_archer'));
      if (!sameGroup) continue;
      if (ally.passiveUntilHit || ally.state !== 'hunting') {
        const wasPassive = !!ally.passiveUntilHit;
        ally.passiveUntilHit = false;
        ally.angryTurns = 0;
        ally.state = 'hunting';
        ally.lastSeenX = h.x;
        ally.lastSeenY = h.y;
        ally.sawHeroLastTurn = true;
        if (h.x !== ally.x) ally.facing = h.x > ally.x ? 1 : -1;
        if (wasPassive) {
          this.addLog(`${ally.name} dostunun yanında savaşa katıldı!`, 'danger');
        }
      }
    }
  }

  /** Taşan Güç: öldüren vuruşun artanı yanındaki en yaralı düşmana geçer. */
  private spillDamage(extra: number, dmgType: PhysDamageType): void {
    const h = this.state.hero;
    const next = this.state.enemies
      .filter((o) => o.hp > 0 && !o.passiveUntilHit && o.kind !== 'dummy' && !this.isHeroAlly(o) && !this.isPhased(o)
        && Math.max(Math.abs(o.x - h.x), Math.abs(o.y - h.y)) <= 1)
      .sort((a, b) => a.hp - b.hp)[0];
    const dmg = next ? Math.max(0, extra - next.prot) : 0;
    if (!next || dmg <= 0) return;
    next.hp -= dmg;
    next.hitFlash = 1;
    this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: next.x, y: next.y, actorId: next.id, enemyKind: next.kind, value: dmg, dmgType, text: `-${dmg}` });
    this.addLog(`Vuruşunun artan gücü ${next.name} hedefine geçti (-${dmg}).`, 'memory');
    if (next.hp <= 0) this.onEnemyKilled(next, 'physical');
  }

  private heroAttack(enemy: Enemy, isRangedShot: boolean): void {
    const h = this.state.hero;
    const st = this.getHeroStats();
    const w = this.getItemById(h.equipment.weapon);
    const wVis = w?.visual;
    const wGrip: '1h' | '2h' | undefined = w ? computeWeaponGrip(w.visual, w.weight ?? 6, w.ranged) : undefined;

    const isSurprise = this.isSurpriseAttack(enemy);
    if (h.invisibleTurns > 0) h.invisibleTurns = 0;
    if (h.cloakAmbushReady) h.cloakAmbushReady = false;

    // Spectral / special monsters that CANNOT take regular physical damage unless Surprised (or hit by Magic)!
    if (this.isPhased(enemy) && !isSurprise) {
      enemy.state = 'hunting';
      enemy.lastSeenX = h.x;
      enemy.lastSeenY = h.y;
      enemy.sawHeroLastTurn = true;
      if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
      this.emit({
        type: 'hero_attack', phase: 'hero',
        x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, targetX: enemy.x, targetY: enemy.y,
        actorId: enemy.id, enemyKind: enemy.kind, dmgType: st.dmgType, weaponVisual: wVis, weaponGrip: wGrip, ranged: isRangedShot,
        value: 0, physImmune: true, zeroReason: 'stopped', text: 'DURDURULDU!',
      });
      this.addLog(`${enemy.name} gölge gibi dağıldı. Sana vurduğu an ete bürünür, o zaman vur.`, 'warn');
      return;
    }

    // Awaken passive Forge Statues OR provoke the honorable Red Duelist (and his Archer friend!)
    const calm = isSurprise ? this.rememberCalm(enemy) : null;
    this.provokeEnemy(enemy, isSurprise);
    const hitX = enemy.x;
    const hitY = enemy.y;
    const rammed = !isRangedShot && !enemy.isBoss && this.isRamReady(Math.sign(hitX - h.x), Math.sign(hitY - h.y));
    h.run = undefined;
    // Zırhı vuruşu durdursa da koşunun ağırlığı onu savurur
    const ram = () => {
      this.fireTrait('ram', { targetX: hitX, targetY: hitY, fromX: h.x - Math.sign(hitX - h.x) * 2, fromY: h.y - Math.sign(hitY - h.y) * 2 });
      this.knockBack(enemy, 2);
    };

    // 1. Clean RF3 base attack = Weapon Damage + Scaling Stat (STR melee / DEX ranged / INT staff)
    enemy.state = 'hunting';
    enemy.lastSeenX = h.x;
    enemy.lastSeenY = h.y;
    enemy.sawHeroLastTurn = true;
    if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;

    // 2. RF3 Tactical Critical Hits:
    //  - Unaware / sleeping target (Surprise) = GUARANTEED CRIT!
    //  - Target standing on Unstable Terrain (Water / Frozen Water) = GUARANTEED CRIT!
    //  - Or random crit chance from rings/weapons!
    const enemyTile = this.getTile(enemy.x, enemy.y);
    const isUnstable = !isFlying(enemy.kind) && KIND_SPECS[enemy.kind].family !== 'deep'
      && (isWaterMaterial(enemyTile) || enemyTile === Tile.FrozenWater);
    if (st.dmgType === 'crush') this.crackShell(enemy);
    const countering = (h.counterUntil ?? -1) >= this.state.turn;
    h.counterUntil = undefined;
    const isCrit = isSurprise || isUnstable || countering || (Math.random() * 100 < st.critChance);
    const critExtra = (w?.weaponTrait === 'backstab' ? 50 : 0) + (isSurprise && hasMilestone(st, 'backstab') ? 50 : 0);
    let raw = randInt(st.minDmg, st.maxDmg);
    const golem = !!h.golemForm;
    const wClass = golem ? null : getWeaponClassFromVisual(wVis);
    // Kılıç: bu tur sana saldırana karşılık · Yay: uzaktan daha sert
    const riposte = wClass === 'sword' && h.lastAttackerId === enemy.id && h.lastAttackedTurn === this.state.turn;
    const longshot = isRangedShot && !golem && isBowVisual(wVis) && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) >= LONGSHOT_DIST;
    // Yumruk: aynı düşmana art arda her vuruş biraz daha sert
    h.comboHits = wClass === 'fist' && h.comboTargetId === enemy.id ? Math.min(FIST_COMBO_MAX, (h.comboHits ?? 0) + 1) : 0;
    h.comboTargetId = enemy.id;
    raw += h.comboHits;
    if (riposte) raw = Math.max(raw + 1, Math.round(raw * RIPOSTE_MUL));
    else if (longshot) raw = Math.max(raw + 1, Math.round(raw * LONGSHOT_MUL));
    if (isCrit) raw = Math.round(raw * (1 + (st.critDmgPct + critExtra) / 100));

    // Tür çarpanı (bestiary): zaaf / direnç, korumadan önce uygulanır.
    const aff = getAffinity(enemy, st.dmgType);
    this.recordDiscoveredAffinity(enemy.kind, st.dmgType, aff);
    const lensMul = enemy.lensMarked ? 1.5 : 1;
    if (enemy.lensMarked) enemy.lensMarked = false;
    raw = Math.round(raw * aff * lensMul * this.shieldMul(enemy, st.dmgType, isSurprise));

    // 7.7 Region 4 Moon Monk bonus protection when standing in a moonbeam!
    const inMoon = enemy.kind === 'moon_monk' && this.isInMoonbeam(enemy.x, enemy.y);
    const baseProt = enemy.prot + (inMoon ? 1 : 0);

    // 3. Fixed Protection mitigation (bypassed completely by Armor-Piercing weapons, reduced % by armorPenPct necklace!)
    const enemyDef = w?.weaponTrait === 'pierce_armor'
      ? 0
      : Math.max(0, baseProt - Math.round(baseProt * (st.armorPenPct / 100)));
    let dmg = Math.max(0, raw - enemyDef);

    if (dmg <= 0) {
      this.emit({
        type: 'hero_attack', phase: 'hero',
        x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, targetX: enemy.x, targetY: enemy.y,
        actorId: enemy.id, enemyKind: enemy.kind, dmgType: st.dmgType, weaponVisual: wVis, weaponGrip: wGrip, ranged: isRangedShot,
        value: 0, zeroReason: 'blocked', text: 'ENGELLENDİ!',
      });
      this.addLog(`${enemy.name} korumasıyla darbeni tamamen engelledi!`, 'warn');
      if (rammed) ram();
      return;
    }

    // 4. ICE SHATTER BONUS + ELECTRIC WEAPON IMBUE + RADIANT SANCTUM WEAPON GLOW!
    let shatterBonus = 0;
    if ((enemy.frozenTurns ?? 0) > 0) {
      enemy.frozenTurns = 0;
      shatterBonus = randInt(2, 4);
      dmg += shatterBonus;
      this.emit({
        type: 'ice_shatter', phase: 'hero',
        x: enemy.x, y: enemy.y, value: shatterBonus,
        text: `BUZ KIRILDI +${shatterBonus}!`,
      });
    }

    let electricBonus = 0;
    let electricStunned = false;
    if ((h.electricWeaponTurns ?? 0) > 0 && enemy.hp > 0) {
      const eAff = getAffinity(enemy, 'electric');
      this.recordDiscoveredAffinity(enemy.kind, 'electric', eAff);
      const waterBoost = isWaterMaterial(enemyTile) || (enemy.wetTurns ?? 0) > 0 ? 1.25 : 1;
      electricBonus = Math.max(0, Math.round(randInt(1, 5) * eAff * waterBoost));
      if (electricBonus > 0) {
        dmg += electricBonus;
        this.emit({
          type: 'chain_lightning', phase: 'hero',
          fromX: h.x, fromY: h.y, x: enemy.x, y: enemy.y, targetX: enemy.x, targetY: enemy.y,
          element: 'electric', value: electricBonus,
          chainPoints: [{ x: h.x, y: h.y }, { x: enemy.x, y: enemy.y }],
          text: `⚡ +${electricBonus}`,
        });
      }
      if (Math.random() < 0.05 && this.applyControl(enemy, 'stun', 1)) {
        electricStunned = true;
        this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ŞOK SERSEM!' });
      }
    }

    if (!golem) dmg += this.rollCoatBonus(enemy, w, dmg) + this.bladeBonus(enemy);

    let radiantBonus = 0;
    if (this.isHeroInLightZone() && enemy.hp > 0) {
      const lAff = getAffinity(enemy, 'light');
      this.recordDiscoveredAffinity(enemy.kind, 'light', lAff);
      radiantBonus = Math.max(0, Math.round(randInt(2, 4) * lAff));
      if (radiantBonus > 0) {
        dmg += radiantBonus;
        this.emit({
          type: 'spark', phase: 'hero', x: enemy.x, y: enemy.y,
          element: 'light', value: radiantBonus, text: `✦ +${radiantBonus}`,
        });
      }
    }

    enemy.hp -= dmg;
    enemy.hitFlash = 1;
    if (enemy.submerged) enemy.submerged = false;
    this.recordBestHit(dmg, w ? this.getItemDisplayName(w) : 'Yumruk');
    if (isSurprise) this.emitTipOnce('surprise');
    if (isUnstable) this.emitTipOnce('water_crit');
    if (enemy.kind === 'dummy' && enemy.hp <= 100) {
      enemy.hp = enemy.maxHp;
    }
    const killed = enemy.kind !== 'dummy' && enemy.hp <= 0;
    if (!golem) this.applyWeaponOil(enemy, w, dmg, killed);
    if (!killed && dmg > 0 && enemy.kind !== 'dummy') {
      this.emit({ type: 'enemy_hurt', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind });
    }

    const typeLabel = st.dmgType === 'slash' ? 'Kesme' : st.dmgType === 'pierce' ? 'Delme' : 'Ezme';
    const affText = affinityText(aff, dmg);
    const popText = affText
      ? affText
      : isSurprise
        ? `SÜRPRİZ KRİT -${dmg}!`
        : isUnstable
          ? `DENGESİZ KRİT -${dmg}!`
          : isCrit
            ? `KRİT -${dmg}!`
            : `-${dmg}`;
    this.emit({
      type: 'hero_attack', phase: 'hero',
      x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, targetX: enemy.x, targetY: enemy.y,
      actorId: enemy.id, enemyKind: enemy.kind, dmgType: st.dmgType, weaponVisual: wVis, weaponGrip: wGrip, ranged: isRangedShot,
      value: dmg, crit: isCrit, surprise: isSurprise, killed, affinity: aff,
      text: popText,
    });

    if (aff !== 1) this.emitTipOnce('affinity');
    this.onEnemyWounded(enemy, st.dmgType);
    if (isRangedShot) this.onHitFromAfar(enemy);

    // Auto-identification progress for weapon on every hit!
    this.advanceEquipmentIdentification('attack');

    // Weapon Curses triggered on attack (5% Disorient / 5% Random Blink / 5% Volatile Blast)!
    if (w?.cursed && w.curseId && this.state.alive) {
      if (w.curseId === 'disorient' && Math.random() < 0.05) {
        h.confusedTurns = 4;
        this.emit({ type: 'curse_bind', phase: 'hero', x: h.x, y: h.y, text: 'YÖN ŞAŞIRMA (4T)!' });
        this.addLog('Silahın laneti tetiklendi — 4 tur boyunca yönlerin karıştı!', 'danger');
      } else if (w.curseId === 'blink' && Math.random() < 0.05) {
        this.teleportHeroRandom('Silahın ışınlanma laneti seni rastgele bir yere fırlattı!', 'danger');
      } else if (w.curseId === 'volatile' && Math.random() < 0.05) {
        this.emit({ type: 'fire_burst', phase: 'hero', x: enemy.x, y: enemy.y, text: 'PATLAMA -3!' });
        if (enemy.hp > 0) {
          enemy.hp -= 3;
          enemy.hitFlash = 1;
          if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;
          if (enemy.kind !== 'dummy' && enemy.hp <= 0) this.onEnemyKilled(enemy, 'fire');
        }
        this.addLog('Silahın patlama laneti tetiklendi — rakibe ve sana 3 hasar vurdu!', 'danger');
        this.applyRawHpLoss(3, 'Patlama Laneti', true);
      }
    }

    // Staff Battlemage synergy: melee strikes with a Staff channel Mana back to the hero (capped by unsealed MP)!
    const effMpCap = this.getEffectiveMaxMp();
    if (!isRangedShot && st.manaOnHit > 0 && h.mp < effMpCap) {
      const beforeMp = h.mp;
      h.mp = Math.min(effMpCap, h.mp + st.manaOnHit);
      const mpGain = h.mp - beforeMp;
      if (mpGain > 0) {
        this.addLog(`Asa vuruşu +${mpGain} Mana kazandırdı.`, 'memory');
      }
    }

    // Niche Necklace: Lifesteal (Can Çalma) — heals +N HP per hit!
    if (st.lifesteal > 0 && h.hp < h.maxHp) {
      const beforeHp = h.hp;
      h.hp = Math.min(h.maxHp, h.hp + st.lifesteal);
      const gained = h.hp - beforeHp;
      if (gained > 0) {
        this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: gained, text: `+${gained} Can` });
      }
    }

    // Niche Necklace: Water Bath (Su Banyosu) — turns tiles under target into water in a growing square (1x1 -> 3x3 -> 5x5)!
    if (st.waterSplashLevel > 0) {
      const rad = st.waterSplashLevel - 1;
      const cx = enemy.x;
      const cy = enemy.y;
      for (let dy = -rad; dy <= rad; dy++) {
        for (let dx = -rad; dx <= rad; dx++) {
          const wx = cx + dx;
          const wy = cy + dy;
          const wt = this.getTile(wx, wy);
          if (wt === Tile.Floor || wt === Tile.Grass || wt === Tile.GrassTrampled || wt === Tile.ForgeFloor || wt === Tile.ArmoryFloor || wt === Tile.CarpetRed) {
            this.setTile(wx, wy, Tile.Water);
            this.cleanAshWithWater(wx, wy);
            if (this.state.floor.hazards) {
              this.state.floor.hazards = this.state.floor.hazards.filter((hz) => !(hz.x === wx && hz.y === wy && hz.kind === 'fire'));
            }
          }
        }
      }
    }

    if (killed) {
      const extra = -enemy.hp;
      this.quietKill = !!calm;
      this.onEnemyKilled(enemy, 'physical');
      if (calm) this.hushedKill(enemy, calm);
      if (extra > 0 && !isRangedShot && hasMilestone(st, 'overflow')) this.spillDamage(extra, st.dmgType);
    } else {
      const shatterNote =
        (shatterBonus > 0 ? ` (+${shatterBonus} Buz Kırılması!)` : '') +
        (electricBonus > 0 ? ` (+${electricBonus} Elektrik${electricStunned ? ' & Sersem!' : ''})` : '') +
        (radiantBonus > 0 ? ` (+${radiantBonus} Aydınlık)` : '');
      this.addLog(
        isSurprise
          ? `SÜRPRİZ KRİTİK (${typeLabel})! ${enemy.name} -${dmg} hasar aldı!${shatterNote}`
          : isUnstable
            ? `DENGESİZ ZEMİN KRİTİĞİ! ${enemy.name} -${dmg} hasar aldı!${shatterNote}`
            : isCrit
              ? `KRİTİK ${typeLabel}! ${enemy.name} -${dmg} hasar aldı!${shatterNote}`
              : `${enemy.name} -${dmg} ${typeLabel} hasarı aldı.${shatterNote}`,
        isCrit || shatterBonus > 0 ? 'memory' : 'info'
      );

      // İtme şansa bağlı; itilen düşman bir sonraki turu kullanabilsin diye art arda itilmez
      const pushPct = isRangedShot && w?.weaponTrait === 'knockback' ? 0 : st.pushPct;
      if (rammed) ram();
      else if (pushPct > 0 && this.state.turn - (enemy.pushedAt ?? -9) > 1 && Math.random() * 100 < pushPct) this.knockBack(enemy, 1);
    }
    if (!golem) this.releaseBlade(enemy, killed);

    // Mızrak: aynı hatta arkada duran düşmana da yarı hasar (ilk hedef itilmiş olsa bile hat aynıdır)
    if (!isRangedShot && wClass === 'spear') {
      const behind = this.getEnemiesAt(hitX + Math.sign(hitX - h.x), hitY + Math.sign(hitY - h.y))
        .find((o) => o.id !== enemy.id && o.hp > 0 && !o.passiveUntilHit && !this.isHeroAlly(o));
      if (behind) {
        const bSurprise = this.isSurpriseAttack(behind);
        this.provokeEnemy(behind);
        behind.state = 'hunting';
        behind.lastSeenX = h.x;
        behind.lastSeenY = h.y;
        const bAff = getAffinity(behind, st.dmgType);
        this.recordDiscoveredAffinity(behind.kind, st.dmgType, bAff);
        const bDef = w?.weaponTrait === 'pierce_armor' ? 0 : behind.prot;
        const stoppedB = this.isPhased(behind) && !bSurprise;
        const bDmg = stoppedB ? 0 : Math.max(0, Math.round(randInt(st.minDmg, st.maxDmg) * 0.5 * bAff) - bDef);
        if (bDmg > 0) {
          behind.hp -= bDmg;
          behind.hitFlash = 1;
        }
        this.emit({
          type: 'damage', phase: 'hero', target: 'enemy', x: behind.x, y: behind.y, actorId: behind.id, enemyKind: behind.kind,
          value: bDmg, dmgType: 'pierce', affinity: bAff,
          zeroReason: bDmg > 0 ? undefined : stoppedB ? 'stopped' : 'blocked',
          text: bDmg > 0 ? `-${bDmg}` : stoppedB ? 'DURDURULDU!' : 'ENGELLENDİ!',
        });
        if (bDmg > 0) {
          this.addLog(`Mızrak ${behind.name} hedefini de deldi (-${bDmg})!`, 'memory');
          this.onEnemyWounded(behind, st.dmgType);
          if (behind.kind === 'dummy' && behind.hp <= 100) behind.hp = behind.maxHp;
          if (behind.kind !== 'dummy' && behind.hp <= 0) this.onEnemyKilled(behind, 'physical');
        }
      }
    }

    // RF3 Weapon Trait: CLEAVE (Axes / Crescent Moonblade) — also strikes other enemies adjacent to hero & target!
    if (!isRangedShot && w?.weaponTrait === 'cleave') {
      const cleaveTargets = this.state.enemies.filter((other) => {
        if (other.id === enemy.id || other.hp <= 0 || other.passiveUntilHit) return false;
        const dHero = Math.max(Math.abs(other.x - h.x), Math.abs(other.y - h.y));
        const dMain = Math.max(Math.abs(other.x - enemy.x), Math.abs(other.y - enemy.y));
        return dHero <= 1 && dMain <= 1;
      });
      for (const other of cleaveTargets) {
        const cSurprise = this.isSurpriseAttack(other);
        this.provokeEnemy(other);
        other.state = 'hunting';
        other.lastSeenX = h.x;
        other.lastSeenY = h.y;
        if (this.isPhased(other) && !cSurprise) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: other.x, y: other.y, actorId: other.id, enemyKind: other.kind, value: 0, zeroReason: 'stopped', text: 'DURDURULDU!' });
          continue;
        }
        const cAff = getAffinity(other, st.dmgType);
        this.recordDiscoveredAffinity(other.kind, st.dmgType, cAff);
        const cDmg = Math.max(0, Math.round(randInt(st.minDmg, st.maxDmg) * cAff) - other.prot);
        if (cDmg <= 0) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: other.x, y: other.y, actorId: other.id, enemyKind: other.kind, value: 0, zeroReason: 'blocked', text: 'ENGELLENDİ!' });
          this.addLog(`${other.name} savurma darbesini zırhıyla engelledi.`, 'warn');
          continue;
        }
        other.hp -= cDmg;
        other.hitFlash = 1;
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: other.x, y: other.y, actorId: other.id, enemyKind: other.kind, value: cDmg, affinity: cAff, text: affinityText(cAff, cDmg) ?? `SAVURMA -${cDmg}` });
        this.onEnemyWounded(other, st.dmgType);
        if (other.hp <= 0) {
          this.addLog(`Savurma ${other.name} düşmanını da indirdi (-${cDmg})!`, 'good');
          this.onEnemyKilled(other, 'physical');
        } else {
          this.addLog(`Savurma ${other.name} hedefine de vurdu (-${cDmg})!`, 'memory');
        }
      }
    }
  }

  private onEnemyKilled(
    enemy: Enemy,
    cause: 'physical' | 'fire' | 'magic' | 'bleed' | 'trap' | 'wall' = 'physical'
  ): void {
    const h = this.state.hero;
    if (enemy.rare === 'harun' && this.harunFalls(enemy)) return;
    this.spillBelly(enemy);
    if (this.isHeroAlly(enemy)) {
      const freed = enemy.sealedMana ?? 0;
      this.state.enemies = this.state.enemies.filter((e) => e.id !== enemy.id);
      this.addLog(`${enemy.name} düştü!${freed > 0 ? ` (+${freed} mühürlü Mana açıldı)` : ''}`, 'warn');
      this.emit({
        type: 'enemy_death', phase: 'enemy',
        actorId: enemy.id, enemyKind: enemy.kind, facing: enemy.facing ?? 1,
        x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, deathCause: cause,
      });
      return;
    }
    h.kills++;
    if (enemy.rare) this.lore.rares[enemy.rare] = (this.lore.rares[enemy.rare] ?? 0) + 1;
    if (KIND_LORE[enemy.kind]) {
      this.lore.kills[enemy.kind] = (this.lore.kills[enemy.kind] ?? 0) + 1;
      this.persistLore();
    }
    this.state.enemies = this.state.enemies.filter((e) => e.id !== enemy.id);
    this.grieve(enemy);
    if (this.eventStage !== 'world' && (cause === 'magic' || cause === 'fire')) this.spellKilled = true;
    if (enemy.kind !== 'dummy' && this.hasTrait('harvest') && isWalkableTile(this.getTile(enemy.x, enemy.y)) && this.getTile(enemy.x, enemy.y) !== Tile.StairsDown) {
      const f = this.state.floor;
      // Ölümün kendi dünya sırası da sayılır
      f.breaths = [...(f.breaths ?? []).filter((b) => b.x !== enemy.x || b.y !== enemy.y), { x: enemy.x, y: enemy.y, turns: BREATH_TURNS + 1 }];
    }
    if ((cause === 'magic' || cause === 'fire') && this.hasPerk('soul_tide')) h.mp = Math.min(this.getEffectiveMaxMp(), h.mp + 4);
    const xp = (enemy.isBoss ? enemy.xpValue : Math.round(enemy.xpValue / XP_SCALE)) * (this.state.floor.awakened ? 2 : 1);
    this.addLog(`${enemy.name} yenildi (+${xp} TP).`, 'good');
    this.gainXp(xp);
    this.clanKill(enemy, cause);
    if (this.state.clans?.sworn === 'shadow' && this.state.clans.rank >= 2 && enemy.kind !== 'dummy' && enemy.kind !== 'deer' && this.state.turn - (this.state.clans.veiledAt ?? -99) >= VEIL_EVERY) {
      this.state.clans.veiledAt = this.state.turn;
      h.invisibleTurns = Math.max(h.invisibleTurns, 3);
      this.emit({ type: 'clan_veil', phase: 'hero', target: 'hero', x: h.x, y: h.y, value: 0 });
    }
    if (enemy.kind !== 'dummy') {
      this.rechargeArtifacts(1);
      const fam = KIND_SPECS[enemy.kind]?.family;
      if (!enemy.isBoss && !(enemy.allyTurns && enemy.allyTurns > 0) && fam !== 'undead' && fam !== 'construct') {
        this.state.hero.lastSlainAllyKind = enemy.kind;
      }
    }

    const burned = cause === 'fire' || (enemy.burnTurns ?? 0) > 0 || this.getHazardAt(enemy.x, enemy.y)?.kind === 'fire';
    const finalCause: 'physical' | 'fire' | 'magic' | 'bleed' | 'trap' | 'wall' = burned ? 'fire' : cause;
    let droppedItemId: number | undefined;

    if (enemy.kind === 'deer') {
      const meat = createFoodItem(this.state.nextEntityId++, burned ? 'cooked_meat' : 'raw_meat', 1, enemy.x, enemy.y);
      this.state.groundItems.push(meat);
      droppedItemId = meat.id;
      if (burned) {
        this.addLog('Orman Geyiği ateşte kızardı, eti pişmiş düştü.', 'good');
        this.learnRecipe('roast');
      } else {
        this.addLog('Orman Geyiği avlandı, çiğ eti düştü. Ateşte pişirebilirsin.', 'info');
      }
      this.emit({
        type: 'enemy_death',
        phase: finalCause === 'fire' || finalCause === 'trap' ? 'enemy' : 'hero',
        actorId: enemy.id,
        enemyKind: enemy.kind,
        facing: enemy.facing ?? (h.x >= enemy.x ? 1 : -1),
        x: enemy.x,
        y: enemy.y,
        fromX: h.x,
        fromY: h.y,
        deathCause: finalCause,
        droppedItemId,
      });
      return;
    }

    if (enemy.kind === 'skeleton' && !enemy.skullTurns) {
      if (!this.state.floor.fallenSkeletons) this.state.floor.fallenSkeletons = [];
      this.state.floor.fallenSkeletons.push({ x: enemy.x, y: enemy.y });
      if (this.state.floor.fallenSkeletons.length > 8) this.state.floor.fallenSkeletons.shift();
      if (Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) <= 1) {
        this.hurtOrigin = { x: enemy.x, y: enemy.y };
        this.applyPhysicalDamageToHero(3, 'pierce', 'İskelet Kemik Patlaması', true);
        this.hurtOrigin = null;
      }
    }

    // 6.2 Spore Sac bursts on death into a 2-turn 3x3 Poison Cloud (hurts BOTH Hero and Monsters!)
    if (enemy.kind === 'spore_sac') {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          this.addOrRefreshHazard(enemy.x + dx, enemy.y + dy, 'poison', 3);
        }
      }
      this.emit({ type: 'poison_burst', phase: 'hero', x: enemy.x, y: enemy.y, text: 'ZEHİR BULUTU!' });
      this.addLog('Spor Kesesi patladı — 3×3 alanda 2 turluk Zehir Bulutu yayıldı!', 'warn');
    }

    if (enemy.kind === 'chain_warden') {
      this.emit({ type: 'boss_roar', phase: 'hero', x: enemy.x, y: enemy.y, text: 'PATRON YENİLDİ!' });
      this.addLog('Zincirli Gardiyan devrildi! Unutulmuş Mahzen’in patronu yenildi — Artifakt ödülü düştü!', 'memory');
    } else if (enemy.kind === 'cistern_mother') {
      this.emit({ type: 'boss_roar', phase: 'hero', x: enemy.x, y: enemy.y, text: 'SARNIÇ ANASI YENİLDİ!' });
      this.addLog('Sarnıç Anası sulara gömüldü — Boğuk Sarnıç açıldı!', 'memory');
    } else if (enemy.kind === 'forge_master') {
      this.emit({ type: 'boss_roar', phase: 'hero', x: enemy.x, y: enemy.y, text: 'OCAK USTASI YENİLDİ!' });
      this.addLog('Ocak Ustası soğuyup devrildi — Köz Ocakları sustu!', 'memory');
    } else if (enemy.kind === 'eclipsed_priestess') {
      this.emit({ type: 'boss_roar', phase: 'hero', x: enemy.x, y: enemy.y, text: 'RAHİBE YENİLDİ!' });
      this.addLog('Tutulmuş Rahibe dağıldı — Ay Tapınağı aydınlandı!', 'memory');
    } else if (enemy.kind === 'memory_self') {
      this.emit({ type: 'boss_roar', phase: 'hero', x: enemy.x, y: enemy.y, text: 'HATIRA AŞILDI!' });
      this.triggerVictory();
    }

    // Guaranteed drop (e.g. hidden Whetstone from Living Statue, Quality item from Red Duelist, Gold hoard from Archer!)
    const stKill = this.getHeroStats();
    const effDepth = Math.max(1, this.state.floor.depth);
    if (enemy.purse) {
      const spot = this.areaAround(enemy.x, enemy.y, 1).filter((p) => isWalkableTile(this.getTile(p.x, p.y)) && !isWaterMaterial(this.getTile(p.x, p.y)) && !this.getItemAt(p.x, p.y) && !this.getEnemyAt(p.x, p.y) && (p.x !== h.x || p.y !== h.y) && (p.x !== enemy.x || p.y !== enemy.y)
        && !(this.state.floor.roomProps ?? []).some((q) => q.x === p.x && q.y === p.y && !q.used))[0] ?? enemy;
      const coins: Item = { id: this.state.nextEntityId++, kind: 'gold', visual: 'gold', name: 'Altın Kesesi', desc: 'Tüccarın kesesi.', power: enemy.purse, x: spot.x, y: spot.y };
      this.state.groundItems.push(coins);
      this.emit({ type: 'npc_spill', phase: 'hero', x: spot.x, y: spot.y, fromX: enemy.x, fromY: enemy.y, actorId: enemy.id, itemVisual: 'gold', droppedItemId: coins.id });
      this.addLog(`Tüccarın kesesi yırtıldı: ${enemy.purse} altın saçıldı.`, 'good');
    }
    if (enemy.guaranteedDrop) {
      const drop = enemy.guaranteedDrop;
      enemy.guaranteedDrop = undefined;
      enemy.carriesKey = undefined;
      drop.x = enemy.x;
      drop.y = enemy.y;
      this.state.groundItems.push(drop);
      droppedItemId = drop.id;
      if (drop.kind === 'gold') {
        this.addLog(`${enemy.name} yenildi — yerden ${drop.power} altın saçıldı!`, 'good');
      } else {
        this.addLog(`${enemy.name} yenildi — içinden ${this.getItemDisplayName(drop)} düştü!`, 'memory');
      }
    } else {
      // Depth- & Enemy-scaled monster drop (consumables, normal gear, AND randomly cursed unidentified gear!)
      const dropped = rollMonsterDrop(
        enemy.kind,
        effDepth,
        this.state.nextEntityId++,
        this.state.activePotionColors,
        this.state.activeScrollGlyphs ?? [],
        stKill.luckDropPct,
        stKill.luckHighTierPct,
        this.state.scrollTable
      );
      if (dropped) {
        dropped.x = enemy.x;
        dropped.y = enemy.y;
        this.state.groundItems.push(dropped);
        droppedItemId = dropped.id;
        this.addLog(`${enemy.name} içinden ${this.getItemDisplayName(dropped)} düştü!`, 'memory');
      } else if (Math.random() < (enemy.kind === 'spore_sac' ? SPORE_MUSHROOM_CHANCE : MEAT_CHANCE[enemy.kind] ?? 0)) {
        const food = createFoodItem(this.state.nextEntityId++, enemy.kind === 'spore_sac' ? 'mushroom' : burned ? 'roast' : 'raw_meat', 1, enemy.x, enemy.y);
        this.state.groundItems.push(food);
        droppedItemId = food.id;
      } else if (Math.random() < 0.55) {
        const gold = randInt(5, 14) * effDepth;
        const goldDrop: Item = {
          id: this.state.nextEntityId++,
          kind: 'gold', visual: 'gold', name: 'Altın Sikke', desc: 'Zindan altını.',
          x: enemy.x, y: enemy.y, power: gold,
        };
        this.state.groundItems.push(goldDrop);
        droppedItemId = goldDrop.id;
      }
    }

    const fell = droppedItemId === undefined ? undefined : this.state.groundItems.find((i) => i.id === droppedItemId);
    if (fell && this.dropOverPit(fell, enemy.x, enemy.y)) droppedItemId = undefined;

    this.emit({
      type: 'enemy_death',
      phase: finalCause === 'fire' || finalCause === 'trap' ? 'enemy' : 'hero',
      actorId: enemy.id,
      enemyKind: enemy.kind,
      facing: enemy.facing ?? (h.x >= enemy.x ? 1 : -1),
      x: enemy.x,
      y: enemy.y,
      fromX: h.x,
      fromY: h.y,
      deathCause: finalCause,
      droppedItemId,
    });
  }

  private gainXp(amount: number): void {
    const h = this.state.hero;
    h.xp += amount;
    let gained = 0;
    while (h.xp >= h.nextXp) {
      h.xp -= h.nextXp;
      h.level++;
      // İlk aşama hızlı öğretir (9. seviye); sonra her aşama 3-5 seviye kazandıracak kadar yavaş artar.
      h.nextXp = h.level < 9 ? Math.round(h.nextXp * 1.24 + 6) : Math.round(h.nextXp * 1.12);
      h.statPoints += 1; // Player spends +1 point in Stats sheet!
      this.recalcDerivedVitals(false);
      h.hp = Math.min(h.maxHp, h.hp + 6);
      h.mp = this.getEffectiveMaxMp();
      gained++;
    }
    if (gained > 0) {
      // Birden çok seviye tek yazıda: üst üste binip kahramanı kapatmasın
      this.emit({ type: 'levelup', phase: 'hero', x: h.x, y: h.y, text: `SV ${h.level}! (+${gained} Stat)` });
      this.addLog(`Seviye ${h.level}! +${gained} Stat Puanı (Portrene tıkla).`, 'memory');
      if (traitsDue(h.level, h.traits?.length ?? 0) > 0) this.addLog('Yeni bir huy seçebilirsin.', 'memory');
    }
  }

  /**
   * Physical incoming damage: Evade check -> Ranged Defense + Damage-Type Passive!
   */
  private applyPhysicalDamageToHero(
    rawDmg: number,
    dmgType: PhysDamageType,
    sourceName: string,
    emitDirect = true,
    attacker?: Enemy,
    isRanged = false
  ): boolean {
    const h = this.state.hero;
    const st = this.getHeroStats();
    if (attacker) rawDmg = Math.round(rawDmg * this.diff.hit);
    if (attacker?.mood === 'rage') rawDmg = Math.round(rawDmg * RAGE_HIT);
    if (attacker && !isRanged && this.floorRule() === 'flood' && !this.isFloating() && isWaterMaterial(this.getTile(h.x, h.y))) rawDmg = Math.ceil(rawDmg * WADE_HIT);
    if (attacker) {
      h.lastAttackerId = attacker.id;
      h.lastAttackedTurn = this.state.turn;
    }

    if (attacker && !isRanged && attacker.hp > 0 && this.guardReady('sword_parry') && Math.max(Math.abs(attacker.x - h.x), Math.abs(attacker.y - h.y)) <= 1) {
      this.counterStrike(attacker, 'sword_parry');
      return false;
    }

    if (attacker && isRanged && attacker.hp > 0 && (h.windWall ?? 0) > 0) {
      this.windReturn(attacker, rawDmg, sourceName);
      return false;
    }

    // 1. Evade check (complete dodge -> ISKALANDI!)
    if (attacker && Math.random() * 100 < st.evade) {
      this.emit({ type: 'evade', phase: 'enemy', x: h.x, y: h.y, fromX: attacker.x, fromY: attacker.y, actorId: attacker.id, ranged: isRanged, zeroReason: 'evaded', text: 'ISKALANDI!' });
      this.addLog(`${sourceName} saldırısı ıskalandı (Kaçınma)!`, 'good');
      if (hasMilestone(st, 'counter')) h.counterUntil = this.state.turn + 3;
      return false;
    }

    // 1b. Raw 0 roll without armor blocking -> ISKALADI!
    if (rawDmg <= 0) {
      if (attacker) {
        this.emit({
          type: 'enemy_attack', phase: 'enemy',
          x: h.x, y: h.y, fromX: attacker.x, fromY: attacker.y, targetX: h.x, targetY: h.y,
          actorId: attacker.id, enemyKind: attacker.kind, dmgType, ranged: isRanged,
          value: 0, zeroReason: 'miss', text: 'ISKALADI!',
        });
        this.addLog(`${sourceName} saldırısı ıskaladı!`, 'good');
      }
      return false;
    }

    // 2. Fixed Protection (flat st.prot) + Physical Passive (+ Ice Shatter bonus if Hero is frozen!)
    // Ghost/Spectral monsters (Gölge Tayfı & Ayna Tayfı) phase straight through physical armor — Protection CANNOT block them!
    const isGhostPierce = attacker?.kind === 'wraith' || attacker?.kind === 'mirror_wraith';
    const defRoll = isGhostPierce ? 0 : st.prot;
    const passiveRed = isGhostPierce ? 0 : (st.physPassive[dmgType] ?? 0);
    let finalDmg = Math.max(0, rawDmg - defRoll - passiveRed);
    if (attacker && !isRanged && h.braced && finalDmg > 0) {
      finalDmg = Math.ceil(finalDmg / 2);
      this.fireTrait('brace', { phase: 'enemy', fromX: attacker.x, fromY: attacker.y, actorId: attacker.id });
    }

    let heroShatter = 0;
    if (attacker && h.frozenTurns > 0) {
      h.frozenTurns = 0;
      const rawIce = randInt(2, 4);
      heroShatter = Math.max(1, Math.round(rawIce * (1 - st.resistWater / 100)));
      finalDmg += heroShatter;
      this.emit({ type: 'ice_shatter', phase: 'enemy', x: h.x, y: h.y, value: heroShatter, text: `BUZ KIRILDI +${heroShatter}!` });
    }

    if (attacker) {
      this.emit({
        type: 'enemy_attack', phase: 'enemy',
        x: h.x, y: h.y, fromX: attacker.x, fromY: attacker.y, targetX: h.x, targetY: h.y,
        actorId: attacker.id, enemyKind: attacker.kind, dmgType, ranged: isRanged,
        value: finalDmg, zeroReason: finalDmg === 0 ? 'blocked' : undefined,
        text: finalDmg === 0 ? 'ENGELLENDİ!' : `-${finalDmg}`,
      });
    }

    if (finalDmg > 0) {
      this.applyRawHpLoss(finalDmg, sourceName, emitDirect && !attacker);
      if (this.state.alive) {
        if (attacker) {
          const lbl = dmgType === 'slash' ? 'Kesme' : dmgType === 'pierce' ? 'Delme' : 'Ezme';
          const shNote = heroShatter > 0 ? ` · Buz kırıldı +${heroShatter}!` : '';
          const armorNote = isGhostPierce ? 'Zırh işlemez!' : `Zırh ${defRoll + passiveRed}`;
          this.addLog(`${sourceName} vurdu (-${finalDmg} ${lbl}, ${armorNote}${shNote}).`, 'danger');
        }
        this.advanceEquipmentIdentification('hit_taken');
        this.triggerOnDamageGearCurses();
      }
    } else if (attacker) {
      this.addLog(`Zırhın ${sourceName} darbesini tamamen engelledi!`, 'good');
    }
    if (finalDmg > 0 && attacker && !isRanged && this.state.alive && ((SHOVERS.has(attacker.kind) && Math.random() < SHOVE_CHANCE) || (attacker.kind === 'warden' && rawDmg >= attacker.dmg * 2))) this.shoveHero(attacker);
    return finalDmg > 0;
  }

  private triggerOnDamageGearCurses(): void {
    const h = this.state.hero;
    if (!this.state.alive) return;
    for (const it of this.getEquippedItems()) {
      if (it.kind === 'weapon' || !it.cursed || !it.curseId) continue;
      if (it.curseId === 'stagger' && !this.hasPerk('steady') && Math.random() < 0.02) {
        h.stunTurns = Math.max(h.stunTurns ?? 0, 1);
        this.emit({ type: 'stun', phase: 'enemy', x: h.x, y: h.y, text: 'SERSEM (1T)!' });
        this.addLog('Sersemletici Lanet tetiklendi — 1 tur Sersemledin!', 'danger');
      } else if (it.curseId === 'phase' && Math.random() < 0.02) {
        this.teleportHeroRandom('Dengesiz Işınlanma laneti hasar alınca seni başka bir yere savurdu!', 'danger');
      } else if (it.curseId === 'hemorrhage' && Math.random() < 0.02) {
        h.bleedTurns = Math.max(h.bleedTurns, 3);
        this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, text: 'KANAMA (3T)!' });
        this.addLog('Kanama Laneti tetiklendi — 3 tur boyunca kan kaybedeceksin (1-1-1)!', 'danger');
      }
    }
  }

  /**
   * Magic incoming damage: Defense DOES NOT help!
   * Uses Protection (% negate + low 40% damage efficacy when hit) + Elemental Resist (% full reduction)!
   */
  applyMagicDamageToHero(
    rawDmg: number,
    element: MagicElement,
    sourceName: string,
    attacker?: Enemy
  ): boolean {
    const h = this.state.hero;
    const st = this.getHeroStats();
    if (attacker) rawDmg = Math.round(rawDmg * this.diff.hit);

    if (attacker && attacker.hp > 0 && (h.windWall ?? 0) > 0) {
      this.windReturn(attacker, rawDmg, sourceName, element);
      return false;
    }
    const rod = element === 'electric' && this.state.floor.rods?.find((r) => Math.hypot(r.x - h.x, r.y - h.y) <= 6 && hasLineOfSight(this.state.floor, r.x, r.y, h.x, h.y));
    if (rod && attacker) {
      this.emit({ type: 'rod_strike', phase: 'enemy', x: rod.x, y: rod.y, element, chainPoints: [{ x: attacker.x, y: attacker.y }, { x: rod.x, y: rod.y }] });
      this.addLog(`Direk ${sourceName} yıldırımını üstüne çekti.`, 'good');
      return false;
    }

    // 9.9 Ay Aynası: reflects the next incoming enemy spell right back at the caster!
    if ((h.spellReflectTurns ?? 0) > 0 && attacker && attacker.hp > 0) {
      h.spellReflectTurns = 0;
      const bounceDmg = Math.max(2, Math.round(rawDmg));
      attacker.hp -= bounceDmg;
      attacker.hitFlash = 1;
      this.emit({ type: 'hero_spell', phase: 'hero', fromX: h.x, fromY: h.y, x: attacker.x, y: attacker.y, targetX: attacker.x, targetY: attacker.y, element, actorId: attacker.id, enemyKind: attacker.kind, value: bounceDmg, text: `YANSITTI -${bounceDmg}!` });
      this.addLog(`Ay Aynası ${sourceName} büyüsünü geri döndürdü (-${bounceDmg} hasar)!`, 'memory');
      if (attacker.hp <= 0) this.onEnemyKilled(attacker, 'magic');
      return false;
    }

    // 1. Protection hit-negation check -> DURDURULDU!
    if (st.protection > 0 && Math.random() * 100 < st.protection) {
      this.emit({
        type: 'resist', phase: 'enemy', x: h.x, y: h.y,
        fromX: attacker?.x, fromY: attacker?.y, element, zeroReason: 'stopped', text: 'DURDURULDU!',
      });
      this.addLog(`Büyü Koruması ${sourceName} büyüsünü durdurdu!`, 'memory');
      return false;
    }

    // 2. Low-efficiency protection damage mitigation (e.g. 50% protection -> 20% dmg reduction: 10 -> 8)
    let dmg = rawDmg * (1 - (st.protection / 100) * 0.4);
    // Islak olana elektrik daha çok işler; düşmana nasılsa sana da öyle
    if (element === 'electric' && ((h.wetTurns ?? 0) > 0 || (!this.isFloating() && isWaterMaterial(this.getTile(h.x, h.y))))) dmg *= 1.25;

    // 3. Elemental Resist (% full reduction on remaining damage — 7 Magic Elements!)
    const resistMap: Record<MagicElement, number> = {
      dark: st.resistDark,
      light: st.resistLight,
      fire: st.resistFire,
      water: st.resistWater,
      earth: st.resistEarth,
      air: st.resistAir,
      electric: st.resistElectric,
    };
    const elemResist = element === 'fire' && (h.emberWalk ?? 0) > 0 ? 100 : resistMap[element] ?? 0;
    dmg = dmg * (1 - elemResist / 100);

    const finalDmg = Math.max(0, Math.round(dmg));
    if (finalDmg <= 0) {
      this.emit({
        type: 'resist', phase: 'enemy', x: h.x, y: h.y,
        fromX: attacker?.x, fromY: attacker?.y, element, zeroReason: 'stopped', text: 'DURDURULDU!',
      });
      this.addLog(`Büyü direncin ${sourceName} büyüsünü tamamen durdurdu!`, 'memory');
      return false;
    }
    this.emit({
      type: 'enemy_spell', phase: 'enemy',
      x: h.x, y: h.y, fromX: attacker?.x ?? h.x, fromY: attacker?.y ?? h.y,
      actorId: attacker?.id, element, value: finalDmg, text: `-${finalDmg}`,
    });
    this.applyRawHpLoss(finalDmg, sourceName, false);
    if (this.state.alive) {
      const nameMap: Record<MagicElement, string> = {
        dark: 'Karanlık', light: 'Aydınlık', fire: 'Ateş',
        water: 'Su', earth: 'Toprak', air: 'Hava', electric: 'Elektrik',
      };
      this.addLog(`${sourceName} ${nameMap[element]} büyüsü attı (-${finalDmg} Can).`, 'danger');
      this.advanceEquipmentIdentification('hit_taken');
      this.triggerOnDamageGearCurses();
    }
    return true;
  }

  private applyRawHpLoss(amount: number, sourceName: string, emitDirect = true): void {
    const h = this.state.hero;
    const god = !!this.state.sandbox?.godMode;
    // Toprak 3 — Golem Dönüşümü: Golem formundayken ölürsek kaya zırhı parçalanır ve eski hâlimize döneriz!
    if (h.golemForm) {
      h.golemForm.golemHp = Math.max(0, h.golemForm.golemHp - amount);
      h.hp = h.golemForm.golemHp;
      h.hitFlash = 1;
      if (emitDirect) {
        this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, fromX: this.hurtOrigin?.x, fromY: this.hurtOrigin?.y, value: amount, text: `-${amount}` });
      }
      if (h.golemForm.golemHp <= 0) {
        const gf = h.golemForm;
        h.golemForm = undefined;
        h.maxHp = gf.savedMaxHp;
        h.hp = Math.max(1, Math.min(gf.savedMaxHp, gf.savedHp));
        this.recalcDerivedVitals(false);
        this.emit({ type: 'golem_shatter', phase: 'enemy', x: h.x, y: h.y, text: 'GOLEM ZIRHI PARÇALANDI!' });
        this.addLog('Golem zırhın parçalandı — eski hâline geri döndün!', 'warn');
      }
      return;
    }

    h.hp = Math.max(god ? 1 : 0, h.hp - amount);
    h.hitFlash = 1;
    if (emitDirect) {
      this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, fromX: this.hurtOrigin?.x, fromY: this.hurtOrigin?.y, value: amount, text: `-${amount}` });
    }
    const cl = this.state.clans;
    if (!god && h.hp <= 0 && cl?.sworn === 'warrior' && cl.rank >= 2 && cl.stoodAt !== this.state.floor.depth) {
      cl.stoodAt = this.state.floor.depth;
      h.hp = 1;
      this.emit({ type: 'clan_stand', phase: 'enemy', x: h.x, y: h.y, clan: 'warrior' });
      this.addLog('Son Kale: ayakta kaldın! Bu katta bir daha işlemez.', 'memory');
    }
    if (!god && h.hp <= 0) {
      h.casting = undefined;
      this.state.alive = false;
      this.state.deathCause = sourceName;
      this.emit({ type: 'death', phase: 'enemy', x: h.x, y: h.y });
      this.addLog(`${sourceName} seni alt etti. Kayıt silindi.`, 'danger');
      clearSave();
    }
  }

  private endHeroTurn(inCombat = false): void {
    if (this.folkCalm && this.folkInReach()) return this.withFolk(() => this.endHeroTurn(inCombat));
    const prev = this.eventStage;
    this.eventStage = 'world';
    try {
      this.runWorldTurn(inCombat);
      if (this.state.alive && this.isHunted(8)) {
        const move = this.getEscapeMoves()[0];
        if (move) this.emitTipOnce(move.kind === 'lock' ? 'lock_door' : 'pillar');
      }
      const g = this.state.hero.guard;
      if (g && --g.turnsRemaining <= 0) this.state.hero.guard = undefined;
    } finally {
      this.eventStage = prev;
      this.state.hero.braced = undefined;
    }
  }

  private runWorldTurn(inCombat: boolean): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    if (h.falling) { this.finishFall(); return; }
    this.state.turn++;
    this.shareSoulPain();
    if (!this.stayingStill) h.hidden = false;
    this.stayingStill = false;
    // Duruş yalnız beklerken sürer.
    if (h.guard && !h.guard.held) h.guard = undefined;
    if (h.guard) h.guard.held = false;
    if ((h.spellLockTurns ?? 0) > 0) h.spellLockTurns!--;
    if ((h.freeSpellTurns ?? 0) > 0 && --h.freeSpellTurns! === 0) this.addLog('Asandaki taşkın güç dağıldı.', 'info');

    // Balanced hunger drain (3.6): walking drains 0.16/turn, fighting drains 0.35/turn!
    const prevHunger = h.hunger;
    const drain = inCombat ? 0.35 : 0.16;
    h.hunger = Math.max(0, Math.round((h.hunger - drain) * 100) / 100);
    if (prevHunger >= 30 && h.hunger < 30) {
      this.addLog('Karnın acıktı! Yemek yiyene kadar Can ve Mana yenilenmez.', 'warn');
    }

    // Gentle Escalating Starvation at 0 Hunger:
    //  3x (every 4 turns: -1) -> 3x (every 3 turns: -1) -> 3x (every 2 turns: -1) -> 3x (every 1 turn: -1) -> capped at -2/turn!
    if (h.hunger <= 0) {
      h.starveTick = (h.starveTick ?? 0) + 1;
      const hits = h.starveHits ?? 0;
      const interval = hits < 3 ? 4 : hits < 6 ? 3 : hits < 9 ? 2 : 1;
      const starveDmg = hits < 12 ? 1 : 2;
      if (h.starveTick >= interval) {
        h.starveTick = 0;
        h.starveHits = hits + 1;
        this.addLog(`Çok acıktın! (-${starveDmg} Can)`, starveDmg >= 2 ? 'danger' : 'warn');
        this.applyRawHpLoss(starveDmg, 'Açlık', true);
        if (!this.state.alive) return;
      }
    } else {
      h.starveTick = 0;
      h.starveHits = 0;
    }

    if (h.meal && --h.meal.turns <= 0) {
      this.addLog(`${MEALS[h.meal.id].name} etkisini yitirdi.`, 'info');
      h.meal = undefined;
    }
    if (h.invisibleTurns > 0) h.invisibleTurns--;
    if (h.lanternBoostTurns > 0) h.lanternBoostTurns--;
    if ((h.spellReflectTurns ?? 0) > 0) h.spellReflectTurns!--;
    if ((h.anvilHeartTurns ?? 0) > 0) h.anvilHeartTurns!--;
    if ((h.electricWeaponTurns ?? 0) > 0) {
      h.electricWeaponTurns!--;
      if (h.electricWeaponTurns === 0) this.addLog('Silahındaki elektrik yükü söndü.', 'info');
    }
    if (h.spellCooldowns) {
      for (const k of Object.keys(h.spellCooldowns)) {
        if (h.spellCooldowns[k] > 0) h.spellCooldowns[k]--;
        if (h.spellCooldowns[k] <= 0) delete h.spellCooldowns[k];
      }
    }
    if (h.weaponSkillCooldowns) {
      for (const k of Object.keys(h.weaponSkillCooldowns)) {
        if (h.weaponSkillCooldowns[k] > 0) h.weaponSkillCooldowns[k]--;
        if (h.weaponSkillCooldowns[k] <= 0) delete h.weaponSkillCooldowns[k];
      }
    }
    if (h.golemForm) {
      h.golemForm.turnsRemaining--;
      if (h.golemForm.turnsRemaining <= 0) {
        const gf = h.golemForm;
        h.golemForm = undefined;
        h.maxHp = gf.savedMaxHp;
        h.hp = Math.max(1, Math.min(gf.savedMaxHp, gf.savedHp));
        this.recalcDerivedVitals(false);
        this.emit({ type: 'golem_shatter', phase: 'hero', x: h.x, y: h.y, text: 'GOLEM FORMU BİTTİ' });
        this.addLog('Golem zırhı dağıldı ve normal hâline döndün.', 'info');
      }
    }
    // Record 3-turn time history for Kırık Kum Saati!
    if (!h.timeHistory) h.timeHistory = [];
    h.timeHistory.unshift({ x: h.x, y: h.y, hp: h.hp, mp: h.mp });
    if (h.timeHistory.length > 4) h.timeHistory.length = 4;
    if ((h.confusedTurns ?? 0) > 0) {
      h.confusedTurns!--;
      if (h.confusedTurns === 0) this.addLog('Yön şaşırma etkisi geçti.', 'good');
    }
    if ((h.stunTurns ?? 0) > 0) {
      h.stunTurns!--;
      if (h.stunTurns === 0) this.addLog('Sersemlikten kurtuldun.', 'good');
    }
    if ((h.rootTurns ?? 0) > 0) {
      h.rootTurns!--;
      if (h.rootTurns === 0) { h.webbed = undefined; this.addLog('Ayağın kurtuldu!', 'good'); }
    }

    if (h.bleedTurns > 0) {
      h.bleedTurns--;
      this.applyRawHpLoss(1, 'Kanama', true);
      if (!this.state.alive) return;
    }

    // Usage-based auto-identification tick for equipped unidentified gear
    this.advanceEquipmentIdentification('turn');

    if ((h.acidTurns ?? 0) > 0 && --h.acidTurns! === 0) this.addLog('Asit kurudu, zırhın eski hâline döndü.', 'good');
    if ((h.floatTurns ?? 0) > 0) {
      h.floatTurns!--;
      if (h.floatTurns === 0) this.addLog('Süzülme bitti, yere indin.', 'info');
      else if (h.floatTurns! <= 2 && this.getTile(h.x, h.y) === Tile.Chasm) this.addLog('Süzülme bitmek üzere!', 'danger');
    }
    if (this.fallIfOverChasm()) return;

    // Process Fire Waves, Grass Ignition, Frost Storms, Burning & Freezing!
    this.processHazardsAndStatuses();
    if (!this.state.alive) return;
    this.tickMasteries();
    this.shareSoulPain();

    // Passive HP & Mana regeneration ONLY works when not hungry (hunger >= 30)!
    if (h.hunger >= 30) {
      h.regenCounter++;
      if (h.regenCounter >= 10) {
        h.regenCounter = 0;
        const adj = this.state.enemies.some((e) => e.hp > 0 && Math.max(Math.abs(e.x - h.x), Math.abs(e.y - h.y)) <= 1);
        if (!adj && h.hp < h.maxHp) h.hp++;
      }
      const effMaxMp = this.getEffectiveMaxMp();
      if (this.state.turn % (this.mealBuff() === 'mana' ? 2 : 4) === 0 && h.mp < effMaxMp) h.mp++;
    }
    // Ay Tapınağı: huzmenin altında her tur +1 Mana (karşılığı: canEnemySeeHero'da 3 kare uzaktan görülmek)
    if (getBiome(this.state.floor.depth).id === 'moon' && h.mp < this.getEffectiveMaxMp() && this.isInMoonbeam(h.x, h.y)) h.mp++;

    // Speed-Step regenerates every 6 turns
    h.speedRegenCounter++;
    if (h.speedRegenCounter >= 6) {
      h.speedRegenCounter = 0;
      if (h.speed < h.maxSpeed) h.speed++;
    }

    // 10. Aşama: Çöken Zemin sayaçları (0'a inince çöker; üstündeysen hasar verir!)
    for (const prop of this.state.floor.roomProps ?? []) {
      if (prop.kind !== 'crumble' || !prop.crumbleTimer || prop.crumbleTimer <= 0) continue;
      prop.crumbleTimer--;
      if (prop.crumbleTimer <= 0) this.collapseTile(prop.x, prop.y);
    }
    if (this.fallIfOverChasm()) return;

    // Shift 5-turn recent damage log (for Blood Chalice) — waiting no longer charges artifacts!
    if (!h.recentDmgLog || h.recentDmgLog.length < 5) h.recentDmgLog = [0, 0, 0, 0, 0];
    h.recentDmgLog.unshift(0);
    if (h.recentDmgLog.length > 5) h.recentDmgLog.length = 5;

    this.closeEmptyOpenDoors();
    this.tickClans();
    this.refreshVisionAndEchoes();
    if (h.bladeCharge && --h.bladeCharge.turns <= 0) h.bladeCharge = undefined;
    const fl = this.state.floor;
    if (fl.breaths?.length) fl.breaths = fl.breaths.filter((b) => --b.turns > 0);
    const before = this.hasTrait('keen') ? new Map(this.state.enemies.map((e) => [e.id, `${e.x},${e.y}`])) : null;
    this.processEnemies();
    if (this.state.alive && this.fallIfOverChasm()) return;
    this.shareSoulPain();
    this.processRespawns();
    this.closeEmptyOpenDoors();
    this.refreshVisionAndEchoes();
    if (before) this.listenThroughWalls(before);
    this.introduceNewKinds();
    this.updateTrials();
    saveGame(this.state);
  }

  /**
   * Resolves expanding Fire Potion waves, flammable Grass spread, Frost Storms,
   * Burning (5-8 fire dmg/turn, extinguishes in water or 2 turns off fire),
   * and Freezing (2 turns inside frost storm -> frozen 5-8 turns!).
   */
  /**
   * KÖZ ÇATLAKLARI: yalnız kahramanın yakınındakiler işler (uzakta canavarlar kendi kendine yanmasın).
   * timer 1'de çatlak kızarır; o turu orada bitirenin altında artı biçiminde ateş fışkırır.
   */
  private tickEmberVents(): void {
    const f = this.state.floor;
    const h = this.state.hero;
    if (!f.emberVents?.length) return;
    // Üstüne su gelen çatlak kalıcı söner
    f.emberVents = f.emberVents.filter((v) => !isWaterMaterial(this.getTile(v.x, v.y)));
    for (const v of f.emberVents) {
      const dist = Math.hypot(v.x - h.x, v.y - h.y);
      if (dist > 9) continue;
      v.timer--;
      if (v.timer > 0) continue;
      v.timer = randInt(7, 9);
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const t = this.getTile(v.x + dx, v.y + dy);
        if (isWalkableTile(t) && !isWaterMaterial(t) && t !== Tile.StairsDown && t !== Tile.DoorClosed) {
          this.addOrRefreshHazard(v.x + dx, v.y + dy, 'fire', 2);
        }
      }
      if (this.isVisible(v.x, v.y)) this.emit({ type: 'vent_burst', phase: 'enemy', x: v.x, y: v.y });
    }
  }

  private processHazardsAndStatuses(): void {
    const f = this.state.floor;
    const h = this.state.hero;
    if (!f.hazards) f.hazards = [];
    if (!f.fireWaves) f.fireWaves = [];

    // 1. Expand 1-tile circular Fire Potion waves (center extinguishes 1 turn before outer ring -> spreads out AND dies out from center!)
    this.tickEmberVents();
    const nextWaves: typeof f.fireWaves = [];
    for (const w of f.fireWaves) {
      if (w.stage === 0) {
        nextWaves.push({ cx: w.cx, cy: w.cy, stage: 1 });
      } else if (w.stage === 1) {
        this.applyFireRing(w.cx, w.cy, 0.5, 1.45, 5);
      }
    }
    f.fireWaves = nextWaves;

    // 2. Burning Flammable Materials (Grass, Trampled Grass, Wooden Bridges!) spread fire to adjacent flammable tiles!
    const newFlammableFires: Array<[number, number, boolean?]> = [];
    for (const hz of f.hazards) {
      if (hz.kind !== 'fire') continue;
      const ht = this.getTile(hz.x, hz.y);
      if (!isFlammableMaterial(ht)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = hz.x + dx;
        const ny = hz.y + dy;
        const nt = this.getTile(nx, ny);
        if (isFlammableMaterial(nt) && !this.getHazardAt(nx, ny)) {
          newFlammableFires.push([nx, ny, hz.hero]);
        }
      }
    }
    for (const [gx, gy, hero] of newFlammableFires) {
      const mat = getTileMaterial(this.getTile(gx, gy));
      this.addOrRefreshHazard(gx, gy, 'fire', mat.burnDuration ?? 3, { hero });
    }

    this.igniteOil();
    this.burnWebs();

    // 3. Hero hazard & elemental status resolution
    const floating = this.isFloating();
    const heroTile = floating ? Tile.Floor : this.getTile(h.x, h.y);
    const heroHazard = this.getHazardAt(h.x, h.y);
    if (!floating && this.filmAt(h.x, h.y, 'acid')) this.corrodeHero();
    let heroJustFroze = false;
    if (heroHazard && (heroHazard.kind === 'heal' || heroHazard.kind === 'mana')) {
      f.hazards = f.hazards.filter((hz) => hz !== heroHazard);
      this.applyPoolEffectToHero(heroHazard.kind, h.x, h.y);
    }
    if (isWaterMaterial(heroTile)) this.soakHero();
    else if ((h.wetTurns ?? 0) > 0) h.wetTurns!--;
    if (heroHazard?.kind === 'fire' && !isWaterMaterial(heroTile)) {
      this.igniteHero(2);
    } else if (heroHazard?.kind === 'frost') {
      h.burnTurns = 0;
      if (h.frozenTurns <= 0) {
        if (h.chillTurns >= 1 || (h.wetTurns ?? 0) > 0) {
          // Islak olan uyarı turu görmeden donar, ama buz incedir
          h.frozenTurns = h.chillTurns >= 1 ? randInt(5, 8) : 3;
          h.chillTurns = 0;
          h.wetTurns = 0;
          heroJustFroze = true;
          this.emit({ type: 'frost_burst', phase: 'enemy', x: h.x, y: h.y });
          this.addLog(`Buz tuttun! ${h.frozenTurns} tur hareket edemezsin!`, 'danger');
        } else {
          h.chillTurns = 1;
          this.addLog('Buz fırtınasının içindesin! Çıkmazsan donacaksın!', 'warn');
        }
      }
    } else {
      h.chillTurns = 0;
    }

    // Hero burning damage (2-4 fire dmg, reduced by Fire Resist; extinguishes 2 turns after leaving fire!)
    if ((heroTile === Tile.Lava || heroTile === Tile.LavaSteamed) && !this.state.sandbox?.godMode && !((h.emberWalk ?? 0) > 0)) {
      const stL = this.getHeroStats();
      const lavaDmg = Math.max(1, Math.round(randInt(5, 8) * (1 - stL.resistFire / 100)));
      h.wetTurns = 0;
      h.burnTurns = Math.max(h.burnTurns, 3);
      this.addLog(`Kızgın lav ayaklarını yakıyor! (-${lavaDmg} Ateş)`, 'danger');
      this.applyRawHpLoss(lavaDmg, 'Magma Lavı', true);
      if (!this.state.alive) return;
    }
    if (h.burnTurns > 0) {
      const st = this.getHeroStats();
      const rawFire = randInt(2, 4);
      const fireDmg = Math.max(1, Math.round(rawFire * (1 - st.resistFire / 100)));
      this.addLog(`Alevler seni yakıyor! (-${fireDmg} Ateş)`, 'danger');
      this.applyRawHpLoss(fireDmg, 'Alevler', true);
      if (!this.state.alive) return;
      if (heroHazard?.kind !== 'fire') {
        h.burnTurns--;
        if (h.burnTurns <= 0) this.addLog('Üzerindeki alevler söndü.', 'good');
      }
    }

    // 6.2 Hero standing in Poison Cloud (2 dmg/turn!)
    if (heroHazard?.kind === 'poison') {
      this.addLog('Zehir bulutu ciğerlerini yakıyor! (-2 Zehir)', 'danger');
      this.applyRawHpLoss(2, 'Zehir Bulutu', true);
      if (!this.state.alive) return;
    }

    // Hero frozen countdown (ticks down on turns AFTER the freeze turn!)
    if (!heroJustFroze && h.frozenTurns > 0) {
      h.frozenTurns--;
      if (h.frozenTurns === 0) this.addLog('Üzerindeki buz çözüldü!', 'good');
    }

    // 4. Enemy hazard & elemental status resolution
    const enemiesCopy = [...this.state.enemies];
    for (const enemy of enemiesCopy) {
      if (enemy.hp <= 0) continue;
      const eTile = this.getTile(enemy.x, enemy.y);
      const eHazard = this.getHazardAt(enemy.x, enemy.y);
      if (isWaterMaterial(eTile) && !isFlying(enemy.kind)) this.soak(enemy);
      if (this.filmAt(enemy.x, enemy.y, 'acid') && !isFlying(enemy.kind) && !this.isHeroAlly(enemy)) this.corrode(enemy);
      if (eHazard && (eHazard.kind === 'heal' || eHazard.kind === 'mana')) {
        f.hazards = f.hazards.filter((hz) => hz !== eHazard);
        this.applyPoolEffectToEnemy(eHazard.kind, enemy, enemy.x, enemy.y);
      }
      if (isWaterMaterial(eTile) && (enemy.burnTurns ?? 0) > 0) {
        enemy.burnTurns = 0;
      }
      if (eHazard?.kind === 'fire' && getAffinity(enemy, 'fire') <= 0) {
        enemy.burnTurns = 0; // kor türü alevin içinde yürür
      } else if ((eTile === Tile.Lava || eTile === Tile.LavaSteamed) && !isFlying(enemy.kind) && !enemy.magicImmune && getAffinity(enemy, 'fire') > 0) {
        this.provokeEnemy(enemy);
        const lavaAff = getAffinity(enemy, 'fire');
        const lDmg = Math.max(1, Math.round(randInt(4, 6) * lavaAff));
        enemy.hp -= lDmg;
        enemy.hitFlash = 1;
        this.igniteEnemy(enemy, 2, 2); // lavdan çıksa da bir tur daha yanar
        if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: lDmg, affinity: lavaAff, text: `LAV -${lDmg}!` });
        }
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} kızgın lavda eridi!`, 'good');
          this.onEnemyKilled(enemy, 'fire');
          continue;
        }
      } else if (enemy.magicImmune && eHazard?.spell) {
        enemy.chillTurns = 0; // büyü yemeyen muhafız büyü ateşinde de ayazında da durur
      } else if (eHazard?.kind === 'fire' && !isWaterMaterial(eTile)) {
        if (!(eHazard.litIds ?? []).includes(enemy.id)) {
          (eHazard.litIds ??= []).push(enemy.id);
          this.provokeEnemy(enemy);
          this.igniteEnemy(enemy, 2, eHazard.power);
          if (enemy.state === 'sleeping') enemy.state = 'hunting';
        }
      } else if (eHazard?.kind === 'frost' && eHazard.fresh) {
        // Büyünün bıraktığı ayaz aynı tur dondurmaz: hedefe çıkması için bir tur kalır.
      } else if (eHazard?.kind === 'frost') {
        this.provokeEnemy(enemy);
        enemy.burnTurns = 0;
        if ((enemy.frozenTurns ?? 0) <= 0) {
          if ((enemy.chillTurns ?? 0) >= 1 || (enemy.wetTurns ?? 0) > 0) {
            enemy.chillTurns = 0;
            enemy.wetTurns = 0;
            if (this.applyControl(enemy, 'frozen', eHazard.spell ? randInt(2, 3) : randInt(5, 8)) && this.isVisible(enemy.x, enemy.y)) {
              this.emit({ type: 'frost_burst', phase: 'hero', x: enemy.x, y: enemy.y });
              this.addLog(`${enemy.name} buz tuttu (${enemy.frozenTurns} tur)!`, 'memory');
            }
          } else {
            enemy.chillTurns = 1;
            if (enemy.state === 'sleeping') enemy.state = 'hunting';
          }
        }
      } else {
        enemy.chillTurns = Math.max(0, (enemy.chillTurns ?? 0) - 1);
      }

      if ((enemy.burnTurns ?? 0) > 0) {
        const burnAff = getAffinity(enemy, 'fire');
        this.recordDiscoveredAffinity(enemy.kind, 'fire', burnAff);
        const fireDmg = Math.max(1, Math.round((enemy.burnDmg ?? PLAIN_BURN_DMG) * burnAff));
        enemy.hp -= fireDmg;
        enemy.hitFlash = 1;
        if (enemy.kind === 'dummy' && enemy.hp <= 100) {
          enemy.hp = enemy.maxHp;
        }
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: fireDmg, affinity: burnAff, text: `YANMA -${fireDmg}` });
        }
        this.onEnemyWounded(enemy, 'fire');
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} alevlerde kül oldu!`, 'good');
          this.onEnemyKilled(enemy, 'fire');
          continue;
        }
        enemy.burnTurns = Math.max(0, (enemy.burnTurns ?? 1) - 1);
      }

      if ((enemy.bleedTurns ?? 0) > 0 && enemy.hp > 0) {
        const bleedDmg = 2 + Math.floor(Math.max(1, this.state.floor.depth) / 4);
        enemy.hp -= bleedDmg;
        enemy.hitFlash = 1;
        if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: bleedDmg, text: `KANAMA -${bleedDmg}` });
        }
        enemy.bleedTurns = Math.max(0, (enemy.bleedTurns ?? 1) - 1);
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} kan kaybından yere yığıldı!`, 'good');
          this.onEnemyKilled(enemy, 'bleed');
          continue;
        }
      }

      // 6.2 Poison Cloud damages monsters too (except Spore Sac itself)!
      const poisonAff = getAffinity(enemy, 'poison');
      if ((enemy.poisonTurns ?? 0) > 0 && enemy.hp > 0) {
        const vDmg = Math.max(1, Math.round((enemy.poisonDmg ?? 2) * poisonAff));
        enemy.hp -= vDmg;
        enemy.hitFlash = 1;
        enemy.poisonTurns = (enemy.poisonTurns ?? 1) - 1;
        if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: vDmg, affinity: poisonAff, text: `ZEHİR -${vDmg}` });
        }
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} zehirden yığıldı!`, 'good');
          this.onEnemyKilled(enemy, 'trap');
          continue;
        }
      }
      if (eHazard?.kind === 'poison' && enemy.hp > 0) this.recordDiscoveredAffinity(enemy.kind, 'poison', poisonAff);
      if (eHazard?.kind === 'poison' && poisonAff > 0 && enemy.hp > 0) {
        const pDmg = Math.max(1, Math.round(2 * poisonAff));
        enemy.hp -= pDmg;
        enemy.hitFlash = 1;
        this.provokeEnemy(enemy);
        if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: pDmg, text: `ZEHİR -${pDmg}` });
        }
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} zehir bulutunda devrildi!`, 'good');
          this.onEnemyKilled(enemy, 'trap');
          continue;
        }
      }

      // Su Hapsi: su baloncuğunda her tur 2 su hasarı!
      if ((enemy.waterPrisonTurns ?? 0) > 0 && enemy.hp > 0) {
        const wAff = getAffinity(enemy, 'water');
        const wetMul = (enemy.wetTurns ?? 0) > 0 ? 1.25 : 1;
        const wpDmg = Math.max(1, Math.round(2 * wAff * wetMul));
        enemy.hp -= wpDmg;
        enemy.hitFlash = 1;
        if (enemy.kind === 'dummy' && enemy.hp <= 100) enemy.hp = enemy.maxHp;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: wpDmg, text: `HAPS -${wpDmg}` });
        }
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} Su Hapsi içinde boğuldu!`, 'good');
          this.onEnemyKilled(enemy, 'magic');
          continue;
        }
      }

      // Islaklık sayacı
      if ((enemy.wetTurns ?? 0) > 0) {
        enemy.wetTurns!--;
      }
    }

    // 4b. Active Tsunami Waves (advance 1 tile forward per turn; lanes hitting walls stop permanently!)
    if (f.tsunamis && f.tsunamis.length > 0) {
      const nextWaves: TsunamiWave[] = [];
      for (const wv of f.tsunamis) {
        wv.turnsRemaining--;
        if (wv.turnsRemaining <= 0) continue;
        wv.frontX += wv.dirX;
        wv.frontY += wv.dirY;
        if (wv.frontX < 1 || wv.frontY < 1 || wv.frontX >= f.width - 1 || wv.frontY >= f.height - 1) continue;
        this.applyTsunamiBand(wv);
        if (wv.activeLanes && wv.activeLanes.some(Boolean)) {
          nextWaves.push(wv);
        }
      }
      f.tsunamis = nextWaves;
    }

    // 4c. Active Cyclone Vortices (pull enemies inward, slow outer ring, scatter on finish!)
    if (f.vortices && f.vortices.length > 0) {
      const nextVortices: VortexField[] = [];
      for (const vx of f.vortices) {
        vx.turnsRemaining--;
        if (vx.turnsRemaining <= 0) {
          this.scatterStackedEnemiesAt(vx.cx, vx.cy);
          this.addLog('Hortum dindi — toplanan düşmanlar etrafa dağıldı.', 'info');
          continue;
        }
        this.applyVortexPull(vx);
        nextVortices.push(vx);
      }
      f.vortices = nextVortices;
    }

    // 4d. Active Light Sanctum Zones (4×4 for 7 turns — burns undead/spirits 4-5 dmg/turn!)
    if (f.lightZones && f.lightZones.length > 0) {
      const nextZones: LightZone[] = [];
      for (const lz of f.lightZones) {
        lz.turnsRemaining--;
        if (lz.turnsRemaining <= 0) continue;
        for (const en of [...this.state.enemies]) {
          if (en.hp <= 0 || this.isHeroAlly(en) || !isUndeadOrSpirit(en.kind)) continue;
          if (en.x >= lz.cx - 1 && en.x <= lz.cx + 2 && en.y >= lz.cy - 1 && en.y <= lz.cy + 2 && hasLineOfSight(f, lz.cx, lz.cy, en.x, en.y)) {
            const rawL = randInt(4, 5);
            const res = this.applyElementalSpellDamage(en, rawL, 'light', 'Kutsal Aydınlık');
            if (res.landed && this.isVisible(en.x, en.y)) {
              this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, value: res.dmg, affinity: res.aff, text: `✦ -${res.dmg}` });
            }
          }
        }
        nextZones.push(lz);
      }
      f.lightZones = nextZones;
    }

    // 5. Yerdeki eşyalar ateşten ve ayazdan etkilenir, sonra ateş ve ayaz bir tur eskir
    this.reactGroundItems();
    this.tickFilms();
    this.tickCamps();
    const remaining: typeof f.hazards = [];
    for (const hz of f.hazards) {
      hz.fresh = undefined;
      hz.turns--;
      if (hz.turns <= 0) {
        const curT = this.getTile(hz.x, hz.y);
        if (hz.kind === 'fire') {
          const mat = getTileMaterial(curT);
          if (mat.flammable && mat.burnResult !== undefined) {
            if (curT === Tile.DoorClosed || curT === Tile.DoorLocked) this.emit({ type: 'door_burnt', phase: 'hero', x: hz.x, y: hz.y });
            this.setTile(hz.x, hz.y, mat.burnResult);
            if (mat.leavesAsh) this.setDecal(hz.x, hz.y, 'ash');
            if (mat.burnCompleteLog && this.isVisible(hz.x, hz.y)) {
              this.addLog(mat.burnCompleteLog, 'warn');
            }
          }
          if (this.isVisible(hz.x, hz.y)) {
            this.emit({ type: 'fire_extinguish', phase: 'hero', x: hz.x, y: hz.y });
          }
        } else if (hz.kind === 'frost') {
          this.pourWaterAt(hz.x, hz.y, Tile.Water);
        } else if (hz.kind === 'heal' || hz.kind === 'mana') {
          this.leaveColoredWater(hz.x, hz.y, hz.kind);
        }
      } else {
        remaining.push(hz);
      }
    }
    f.hazards = remaining;

    // 6. Active Armory Room-Wide Steel Spikes (2 turns · 10 + 10 = 20 total Piercing dmg!)
    //    - Trigger turn starts at turns=2 (1st 10 dmg already hit on trigger) -> end of trigger turn ticks 2 -> 1 (stays visible!)
    //    - Next turn (turns=1) deals 2nd 10 dmg to anyone still inside the spiked room, then retracts (turns -> 0)!
    if (f.armorySpikes && f.armorySpikes.length > 0) {
      const secondWaveKeys = new Set<string>();
      const nextSpikes: typeof f.armorySpikes = [];
      for (const sp of f.armorySpikes) {
        if (sp.turns === 1) {
          secondWaveKeys.add(`${sp.x},${sp.y}`);
        } else if (sp.turns > 1) {
          sp.turns--;
          nextSpikes.push(sp);
        }
      }
      if (secondWaveKeys.size > 0) {
        if (secondWaveKeys.has(`${h.x},${h.y}`)) {
          this.addLog('Zemindeki dikenler tekrar saplandı! (-10)', 'danger');
          this.emit({ type: 'trap', phase: 'enemy', x: h.x, y: h.y, value: 10 });
          this.applyRawHpLoss(10, 'Zırh Odası Dikenleri', true);
          if (!this.state.alive) {
            f.armorySpikes = nextSpikes;
            return;
          }
        }
        const enemiesCopy2 = [...this.state.enemies];
        for (const en of enemiesCopy2) {
          if (en.hp <= 0 || !secondWaveKeys.has(`${en.x},${en.y}`)) continue;
          en.hp -= 10;
          en.hitFlash = 1;
          if (this.isVisible(en.x, en.y)) {
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: en.id, enemyKind: en.kind, x: en.x, y: en.y, value: 10, text: '-10' });
          }
          if (en.hp <= 0) this.onEnemyKilled(en, 'trap');
        }
      }
      f.armorySpikes = nextSpikes;
    }
  }

  /**
   * Sound & Hearing System: loud noises (especially Loud Steps curse, combat, spells) carry far!
   * Monsters that hear the sound wake up IMMEDIATELY, enter hunting mode, and rush to attack the source!
   */
  emitNoise(nx: number, ny: number, noiseRadius: number): void {
    if (noiseRadius <= 0 || this.hushed(nx, ny)) return;
    const h = this.state.hero;
    // Kapıdan ya da molozdan gelen ses, onu çıkaranın yanına götürür.
    if (!isWalkableTile(this.getTile(nx, ny)) && Math.hypot(nx - h.x, ny - h.y) < 2) { nx = h.x; ny = h.y; }
    for (const e of this.state.enemies) {
      if (e.hp <= 0 || e.passiveUntilHit || e.kind === 'dummy' || (e.frozenTurns ?? 0) > 0 || this.isHeroAlly(e)) continue;
      const dist = Math.hypot(e.x - nx, e.y - ny);
      // Usta: üstünde patlayan darbenin sesi, kimin vurduğunu unutturmaz
      if (dist < 1 && e.state === 'hunting' && this.isFolk(e)) continue;
      const earBonus = Math.max(0, (e.hearingRange ?? 5) - 4);
      if (dist > noiseRadius + earBonus + 0.35) continue;
      // Duvar ve kapalı kapı sesi keser
      const effectiveHear = (noiseRadius + earBonus) * (hasLineOfSight(this.state.floor, nx, ny, e.x, e.y) ? 1 : WALL_MUFFLE);
      const hearCap = e.state === 'sleeping' ? Math.max(1, effectiveHear - 1) : effectiveHear;
      if (hearCap > 0 && dist <= hearCap + 0.35) {
        const wasSleeping = e.state === 'sleeping';
        const wasWandering = e.state === 'wandering';
        e.state = 'hunting';
        e.lastSeenX = nx;
        e.lastSeenY = ny;
        const dx = Math.sign(nx - e.x);
        const dy = Math.sign(ny - e.y);
        if (dx !== 0 || dy !== 0) {
          e.lookDx = dx;
          e.lookDy = dy;
          if (dx !== 0) e.facing = dx > 0 ? 1 : -1;
        }
        if ((wasSleeping || wasWandering) && this.isVisible(e.x, e.y)) {
          this.emit({ type: 'enemy_alert', phase: 'enemy', x: e.x, y: e.y, actorId: e.id, enemyKind: e.kind });
          if (wasSleeping) {
            this.emitTipOnce('noise');
            this.addLog(`${e.name} gürültüyü duyup saldırıya geçti!`, 'warn');
          }
        }
      }
    }
  }

  /**
   * Directional Front-Cone Vision Check:
   *  - Respects each monster's visionRange, facing direction cone (~±75° forward),
   *    and line-of-sight (blocked by walls, closed doors, pillars, and tall untrampled Grass!).
   */
  canEnemySeeHero(enemy: Enemy): boolean {
    const h = this.state.hero;
    if (h.invisibleTurns > 0) return false;
    if (h.hidden && Math.hypot(h.x - enemy.x, h.y - enemy.y) > 2.3) return false;
    if (Math.max(Math.abs(h.x - enemy.x), Math.abs(h.y - enemy.y)) > 1 && this.inCloud(h.x, h.y)) return false;
    const dx = h.x - enemy.x;
    const dy = h.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    const moonlit = getBiome(this.state.floor.depth).id === 'moon' && this.isInMoonbeam(h.x, h.y);
    const vRange = (enemy.visionRange ?? 5) + (moonlit ? 3 : 0);
    if (dist > vRange + 0.35 || (dist > DARK_ENEMY_SIGHT + 0.35 && this.inDark(h.x, h.y))) return false;

    // Directional front-facing cone check when not already actively engaged in hunting
    const ldx = enemy.lookDx ?? (enemy.facing ?? 1);
    const ldy = enemy.lookDy ?? 0;
    const lLen = Math.hypot(ldx, ldy) || 1;
    const dot = (dx / (dist || 1)) * (ldx / lLen) + (dy / (dist || 1)) * (ldy / lLen);
    if (enemy.state !== 'hunting' && dot < 0.22) {
      return false; // Hero is behind the monster's forward vision cone!
    }

    return hasLineOfSight(this.state.floor, enemy.x, enemy.y, h.x, h.y);
  }

  /**
   * Gradual Monster Respawning: keeps dungeon floors alive after clearing rooms,
   * spawning wandering monsters out of sight in combat rooms at controlled rates!
   */
  private processRespawns(): void {
    if (this.getGameMode() !== 'dungeon') return;
    const f = this.state.floor;
    const h = this.state.hero;
    const profile = getFloorProfile(f.depth);
    const activeCount = this.state.enemies.filter((e) => e.hp > 0 && !e.passiveUntilHit).length;
    if (activeCount >= profile.maxActiveEnemies) {
      f.respawnCounter = 0;
      return;
    }

    f.respawnCounter = (f.respawnCounter ?? 0) + 1;
    // Slightly faster respawn cadence when the entire floor has been cleared so it's never dead empty!
    const every = profile.respawnIntervalTurns * this.diff.respawn;
    const interval = Math.round(activeCount === 0 ? Math.max(12, every * 0.65) : every);
    if (f.respawnCounter < interval) return;
    f.respawnCounter = 0;

    if (Math.random() > profile.respawnChance) return;

    const candidates: Array<{ x: number; y: number }> = [];
    for (const rm of f.rooms ?? []) {
      const def = ROOM_REGISTRY[rm.roomType];
      if (!def || !def.allowEnemies) continue;
      for (let y = rm.y; y < rm.y + rm.h; y++) {
        for (let x = rm.x; x < rm.x + rm.w; x++) {
          if (this.isVisible(x, y)) continue;
          if (Math.hypot(x - h.x, y - h.y) < 6) continue;
          const t = this.getTile(x, y);
          if (t !== Tile.Floor && t !== Tile.Grass && t !== Tile.Bridge) continue;
          if (this.getEnemyAt(x, y)) continue;
          candidates.push({ x, y });
        }
      }
    }
    if (candidates.length === 0) return;

    const spot = candidates[Math.floor(Math.random() * candidates.length)];
    const kind = pickWeightedEnemy(profile);
    const spawned = createEnemyForDepth(kind, f.depth, this.state.nextEntityId++, spot.x, spot.y);
    spawned.state = 'wandering';
    this.state.enemies.push(spawned);
  }

  private processEnemies(): void {
    const h = this.state.hero;
    // Kopya üzerinde dönülür: bu tur doğan ya da dirilen canavar aynı tur vurmaz.
    for (const enemy of [...this.state.enemies]) {
      if (enemy.hp <= 0 || !this.state.alive) continue;
      // 9.6 Kemik Düdük (temporary ally) + Karanlık 2 (Domine Et) + Karanlık 3 (Gölge Hizmetkarı) Ally AI!
      if (this.isHeroAlly(enemy)) {
        if ((enemy.allyTurns ?? 0) > 0) {
          enemy.allyTurns!--;
          if (enemy.allyTurns! <= 0) {
            enemy.hp = 0;
            this.state.enemies = this.state.enemies.filter((x) => x.id !== enemy.id);
            this.addLog(`${enemy.name} süresi doldu ve dağıldı.`, 'info');
            continue;
          }
        }
        if ((enemy.stunTurns ?? 0) > 0) { enemy.stunTurns!--; continue; }
        if ((enemy.frozenTurns ?? 0) > 0) { enemy.frozenTurns!--; continue; }
        const foe = this.state.enemies
          .filter((o) => o.id !== enemy.id && o.hp > 0 && !this.isHeroAlly(o) && !o.passiveUntilHit && o.kind !== 'dummy' && o.kind !== 'deer')
          .sort((a, b) => Math.hypot(a.x - enemy.x, a.y - enemy.y) - Math.hypot(b.x - enemy.x, b.y - enemy.y))[0];
        if (foe && Math.hypot(foe.x - enemy.x, foe.y - enemy.y) <= 8) {
          const d = Math.max(Math.abs(foe.x - enemy.x), Math.abs(foe.y - enemy.y));
          if (d <= 1) {
            if (foe.x !== enemy.x) enemy.facing = foe.x > enemy.x ? 1 : -1;
            const admg = Math.max(1, enemy.dmg - foe.prot);
            foe.hp -= admg;
            foe.hitFlash = 1;
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: foe.x, y: foe.y, actorId: foe.id, enemyKind: foe.kind, value: admg, text: `DOST -${admg}` });
            if (foe.hp <= 0) this.onEnemyKilled(foe, 'physical');
          } else {
            this.moveEnemyOneStepToward(enemy, foe.x, foe.y);
          }
        } else if (Math.hypot(h.x - enemy.x, h.y - enemy.y) > 1.8) {
          // Follow hero closely when no enemy is nearby!
          this.moveEnemyOneStepToward(enemy, h.x, h.y);
        }
        continue;
      }
      if (enemy.kind === 'dummy') {
        enemy.state = 'hunting';
        enemy.sawHeroLastTurn = true;
        if ((enemy.frozenTurns ?? 0) > 0) enemy.frozenTurns!--;
        if ((enemy.stunTurns ?? 0) > 0) enemy.stunTurns!--;
        if ((enemy.waterPrisonTurns ?? 0) > 0) enemy.waterPrisonTurns!--;
        if ((enemy.confusedTurns ?? 0) > 0) enemy.confusedTurns!--;
        if ((enemy.blindTurns ?? 0) > 0) enemy.blindTurns!--;
        continue;
      }
      // Passive Forge Statues & Duelists stay harmless until provoked — EXCEPT angry Duelist counting down over a stolen key!
      const seat = enemy.passiveUntilHit ? this.folk?.find((s) => s.body === enemy) : undefined;
      if (seat && this.folkTouched(seat.n, enemy)) this.provokeEnemy(enemy, false);
      if (enemy.passiveUntilHit) {
        if (enemy.kind === 'duelist' && (enemy.angryTurns ?? 0) > 0) {
          if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
          enemy.angryTurns!--;
          if (enemy.angryTurns! <= 0) {
            enemy.angryTurns = 0;
            this.addLog('Kızıl Düellocu çıldırdı: "Yeter! O anahtarı cesedinden alacağım!"', 'danger');
            this.provokeEnemy(enemy);
            // Fall through so he begins advancing/attacking!
          } else {
            enemy.sawHeroLastTurn = false;
            continue;
          }
        } else {
          enemy.sawHeroLastTurn = false;
          continue;
        }
      }

      if (enemy.rare === 'dun' && this.dunTurn(enemy)) continue;
      if (enemy.skullTurns && !enemy.frozenTurns) { this.skullTurn(enemy); continue; }

      if (enemy.fireNerve && !enemy.cowed && this.heatAt(enemy.x, enemy.y) === 0) enemy.fireNerve--;
      enemy.cowed = enemy.stalking = undefined;

      // Frozen enemies are completely encased in solid ice and cannot move or attack!
      if ((enemy.frozenTurns ?? 0) > 0) {
        enemy.frozenTurns!--;
        enemy.charging = false;
        enemy.sawHeroLastTurn = false;
        continue;
      }

      // Stunned enemies (e.g. Earth spell Taş Kapanı) skip their turn!
      if ((enemy.stunTurns ?? 0) > 0) {
        enemy.stunTurns!--;
        if (enemy.floatTurns) {
          enemy.floatTurns = enemy.stunTurns;
          if (!enemy.floatTurns && this.pushIntoChasm(enemy, enemy.x, enemy.y)) continue;
        }
        enemy.charging = false;
        enemy.sawHeroLastTurn = false;
        continue;
      }

      // Su Hapsi: trapped floating inside a water bubble — cannot act or move!
      if ((enemy.waterPrisonTurns ?? 0) > 0) {
        enemy.waterPrisonTurns!--;
        enemy.charging = false;
        enemy.sawHeroLastTurn = false;
        continue;
      }

      // Yavaşlama (Hortum dış halkası): 1 turda atacağı adımı 2 turda atar!
      if ((enemy.slowedTurns ?? 0) > 0) {
        enemy.slowedTurns!--;
        enemy.slowParity = (enemy.slowParity ?? 0) ^ 1;
        if (enemy.slowParity === 1) {
          continue;
        }
      }

      // Körlük (Aydınlık 3 — Flaş Patlama): rastgele gezinir ve etrafındaki herkese (diğer canavarlara bile!) saldırır!
      if ((enemy.blindTurns ?? 0) > 0) {
        enemy.blindTurns!--;
        if (enemy.blindTurns === 0) this.startSearch(enemy);
        enemy.charging = false;
        enemy.sawHeroLastTurn = false;
        const adjEnemies = this.state.enemies.filter(
          (o) => o.id !== enemy.id && o.hp > 0 && o.kind !== 'dummy' && Math.max(Math.abs(o.x - enemy.x), Math.abs(o.y - enemy.y)) <= 1
        );
        const heroAdj = Math.max(Math.abs(h.x - enemy.x), Math.abs(h.y - enemy.y)) <= 1;
        const wildTargets: Array<{ kind: 'hero' } | { kind: 'enemy'; target: Enemy }> = [];
        if (heroAdj) wildTargets.push({ kind: 'hero' });
        for (const ae of adjEnemies) wildTargets.push({ kind: 'enemy', target: ae });

        if (wildTargets.length > 0 && Math.random() < 0.72) {
          const picked = wildTargets[Math.floor(Math.random() * wildTargets.length)];
          if (picked.kind === 'hero') {
            this.applyPhysicalDamageToHero(Math.max(1, enemy.dmg), enemy.dmgType, `${enemy.name} (Kör Saldırı)`, false, enemy);
          } else {
            const t = picked.target;
            const wdmg = Math.max(1, enemy.dmg - t.prot);
            t.hp -= wdmg;
            t.hitFlash = 1;
            if (this.isVisible(t.x, t.y)) {
              this.emit({ type: 'damage', phase: 'enemy', target: 'enemy', x: t.x, y: t.y, actorId: t.id, enemyKind: t.kind, value: wdmg, text: `KÖR -${wdmg}` });
              this.addLog(`Kör olan ${enemy.name} etrafa savrulup ${t.name} hedefine vurdu (-${wdmg})!`, 'memory');
            }
            if (t.hp <= 0) this.onEnemyKilled(t, 'physical');
          }
        } else {
          const rdx = randInt(-1, 1);
          const rdy = randInt(-1, 1);
          if (rdx !== 0 || rdy !== 0) this.tryMoveEnemy(enemy, enemy.x + rdx, enemy.y + rdy);
        }
        continue;
      }

      // Şaşkınlık (Hava 3 / Elektrik 3): hangi yöne gideceğini bilemez, rastgele adımlar atar!
      if ((enemy.confusedTurns ?? 0) > 0) {
        enemy.confusedTurns!--;
        enemy.charging = false;
        enemy.sawHeroLastTurn = false;
        const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
        const shuffled = dirs.sort(() => Math.random() - 0.5);
        for (const [cdx, cdy] of shuffled) {
          if (this.tryMoveEnemy(enemy, enemy.x + cdx, enemy.y + cdy)) break;
        }
        continue;
      }

      if (this.burnPanic(enemy)) continue;

      // If hostile enemy is adjacent to one of our dominated/summoned allies, it can fight that ally!
      const adjAlly = this.state.enemies.find(
        (a) => a.id !== enemy.id && a.hp > 0 && this.isHeroAlly(a) && Math.max(Math.abs(a.x - enemy.x), Math.abs(a.y - enemy.y)) <= 1
      );
      if (adjAlly && Math.max(Math.abs(h.x - enemy.x), Math.abs(h.y - enemy.y)) > 1) {
        const admg = Math.max(1, enemy.dmg - adjAlly.prot);
        adjAlly.hp -= admg;
        adjAlly.hitFlash = 1;
        if (this.isVisible(adjAlly.x, adjAlly.y)) {
          this.emit({ type: 'damage', phase: 'enemy', target: 'enemy', x: adjAlly.x, y: adjAlly.y, actorId: adjAlly.id, enemyKind: adjAlly.kind, value: admg, text: `-${admg}` });
        }
        if (adjAlly.hp <= 0) this.onEnemyKilled(adjAlly, 'physical');
        continue;
      }

      // Taşkabuk Yengeç kabuğundayken kıpırdamaz; süre dolunca koruması eski hâline döner.
      if ((enemy.shellTurns ?? 0) > 0) {
        enemy.shellTurns!--;
        if (enemy.shellTurns === 0) enemy.prot = Math.max(0, enemy.prot - 4);
        continue;
      }

      // Forest Deer AI: peaceful grazer that NEVER attacks — panics when hit/burning, bursts open closed doors, and runs freely across the entire dungeon floor!
      if (enemy.kind === 'deer') {
        if (enemy.state === 'hunting' || (enemy.burnTurns ?? 0) > 0) {
          const fleeOneStep = (): boolean => {
            let bestStep: [number, number] | null = null;
            let bestScore = -Infinity;
            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const nx = enemy.x + dx;
                const ny = enemy.y + dy;
                if (nx === h.x && ny === h.y) continue;
                const nt = this.getTile(nx, ny);
                // Deer CAN charge through closed doors to escape the Feast Room and roam the whole level!
                if (!isWalkableTile(nt) || nt === Tile.DoorFrozen) continue;
                if (this.getEnemyAt(nx, ny)) continue;
                if (dx !== 0 && dy !== 0 && !isWalkableTile(this.getTile(enemy.x + dx, enemy.y)) && !isWalkableTile(this.getTile(enemy.x, enemy.y + dy))) continue;
                const distFromHero = Math.hypot(nx - h.x, ny - h.y);
                const firePenalty = this.heatAt(nx, ny) > this.heatAt(enemy.x, enemy.y) ? -9 : 0;
                // Reward open exits, doorways & open neighbors so the deer runs OUT of rooms instead of cornering itself!
                let openNeighbors = 0;
                let nearDoorBonus = nt === Tile.DoorClosed || nt === Tile.DoorOpen ? 1.8 : 0;
                for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                  const adj = this.getTile(nx + ox, ny + oy);
                  if (isWalkableTile(adj) && adj !== Tile.DoorFrozen) openNeighbors++;
                  if (adj === Tile.DoorClosed || adj === Tile.DoorOpen) nearDoorBonus = Math.max(nearDoorBonus, 1.1);
                }
                const score = distFromHero * 1.15 + openNeighbors * 0.35 + nearDoorBonus + firePenalty + Math.random() * 0.25;
                if (score > bestScore) {
                  bestScore = score;
                  bestStep = [nx, ny];
                }
              }
            }
            return bestStep ? this.tryMoveEnemy(enemy, bestStep[0], bestStep[1]) : false;
          };
          fleeOneStep();
          // Swift stag burst: occasionally bounds a 2nd step to race down corridors across the floor!
          if (Math.hypot(enemy.x - h.x, enemy.y - h.y) <= 8 && Math.random() < 0.45) {
            fleeOneStep();
          }
        } else if (Math.random() < 0.42) {
          this.tryMoveEnemy(enemy, enemy.x + randInt(-1, 1), enemy.y + randInt(-1, 1));
        }
        enemy.sawHeroLastTurn = false;
        continue;
      }

      const distCheb = Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y));
      const distEuclid = Math.hypot(enemy.x - h.x, enemy.y - h.y);

      // SLEEPING MONSTERS: closed eyes! Wake up if hero's noise reaches them!
      if (enemy.state === 'sleeping') {
        const stHero = this.getHeroStats();
        const wakeDist = stHero.noiseRange <= 0
          ? 0
          : Math.max(Math.min(enemy.sleepNoticeDist ?? 2, stHero.noiseRange), stHero.noiseRange - 2);
        if (wakeDist > 0 && h.invisibleTurns <= 0 && distEuclid <= wakeDist + 0.35) {
          enemy.state = 'hunting';
          enemy.lastSeenX = h.x;
          enemy.lastSeenY = h.y;
          enemy.sawHeroLastTurn = true;
          enemy.lookDx = Math.sign(h.x - enemy.x);
          enemy.lookDy = Math.sign(h.y - enemy.y);
          if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
          if (this.isVisible(enemy.x, enemy.y)) {
            this.emit({ type: 'enemy_alert', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind });
            this.emitTipOnce('noise');
            this.addLog(`${enemy.name} sesini duyup saldırıya geçti!`, 'warn');
          }
          // Fall through so the woken enemy immediately acts / attacks this turn!
        } else {
          enemy.sawHeroLastTurn = false;
          continue;
        }
      }

      if (enemy.dullTurns) {
        // İzini kaybetti, sırtı dönük duruyor
        enemy.dullTurns--;
        if (enemy.state === 'wandering' && !this.canEnemySeeHero(enemy)) {
          enemy.sawHeroLastTurn = false;
          continue;
        }
        enemy.dullTurns = undefined;
      }

      if (this.moodStep(enemy) || this.shrinkFromFire(enemy) || this.lureByFlame(enemy) || this.lureByMeat(enemy) || this.lureByDecoy(enemy)) continue;

      const seesHero = this.canEnemySeeHero(enemy);

      if (seesHero) {
        enemy.searchTurns = undefined;
        enemy.stuckTurns = 0;
        if (enemy.state !== 'hunting' && this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'enemy_alert', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind });
        }
        enemy.state = 'hunting';
        enemy.lastSeenX = h.x;
        enemy.lastSeenY = h.y;
        enemy.sawHeroLastTurn = true;
        enemy.lookDx = Math.sign(h.x - enemy.x);
        enemy.lookDy = Math.sign(h.y - enemy.y);
        if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
      } else {
        enemy.sawHeroLastTurn = false;
      }

      if (enemy.rare === 'dipsiz' && this.gulpTurn(enemy, distCheb)) continue;
      if (enemy.kind === 'marble_maiden' && this.maidenTurn(enemy, distCheb)) continue;
      if (this.windRepel(enemy) || this.woundedRetreat(enemy, seesHero)) continue;
      if (enemy.kind === 'bellows_man' && this.bellowsTurn(enemy, seesHero, distCheb)) continue;
      if (enemy.kind === 'lode_anvil' && this.anvilTurn(enemy, seesHero, distCheb)) continue;
      if (enemy.kind === 'silver_weaver' && this.weaverTurn(enemy, seesHero, distCheb)) continue;

      // 7.7 Region 2–5 Monster & Boss Special Behaviors!
      // Patronun haber verdiği büyü: görüş kesildiyse (sütun arkası) boşa gider.
      if (enemy.pendingSpell) {
        const ps = enemy.pendingSpell;
        enemy.pendingSpell = undefined;
        enemy.charging = false;
        if (seesHero && h.invisibleTurns <= 0 && distCheb <= ps.range) {
          if (ps.floods && !isWaterMaterial(this.getTile(h.x, h.y))) this.setTile(h.x, h.y, Tile.Water);
          this.applyMagicDamageToHero(Math.round(enemy.dmg * 1.3), ps.element, ps.name, enemy);
        } else {
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'BOŞA GİTTİ' });
          this.addLog(`${ps.name} seni bulamadı!`, 'good');
        }
        if (ps.blinks && this.state.alive) {
          const free = (this.state.floor.moonShafts ?? []).filter((m) => !this.getEnemyAt(m.x, m.y) && !(m.x === h.x && m.y === h.y));
          if (free.length > 0 && Math.random() < 0.5) {
            const dst = free[Math.floor(Math.random() * free.length)];
            enemy.x = dst.x;
            enemy.y = dst.y;
            this.emit({ type: 'cloak', phase: 'enemy', x: enemy.x, y: enemy.y, text: 'IŞINLANDI!' });
          }
        }
        continue;
      }
      const announceSpell = (text: string, log: string, spell: NonNullable<Enemy['pendingSpell']>) => {
        enemy.pendingSpell = spell;
        enemy.charging = true;
        this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text });
        this.addLog(log, 'danger');
      };

      // Ember kin get soaked/doused if standing in Water!
      if (KIND_SPECS[enemy.kind].family === 'ember' && isWaterMaterial(this.getTile(enemy.x, enemy.y))) {
        if (!enemy.soaked) {
          enemy.soaked = true;
          if (enemy.kind === 'forge_master') enemy.prot = 1;
          if (this.isVisible(enemy.x, enemy.y)) {
            this.emit({ type: 'steam_hiss', phase: 'enemy', x: enemy.x, y: enemy.y, text: 'SÖNDÜ!' });
            this.addLog(`${enemy.name} suda söndü — hasarı ve zırhı zayıfladı!`, 'good');
          }
        }
      }

      // Region 2 — Sarnıç Avcısı (Cistern Stalker): hides in water, pulls hero 1 tile toward water from dist 2–3!
      if (enemy.kind === 'cistern_stalker') {
        const inWater = isWaterMaterial(this.getTile(enemy.x, enemy.y));
        if (inWater && distCheb > 2 && enemy.state !== 'hunting') enemy.submerged = true;
        // Zıpkın yalnız sudan atılır ve bir tur önceden belli olur: menzilden ya da görüşten çık, kurtul.
        if (enemy.skillCd) enemy.skillCd--;
        const canHook = inWater && !enemy.skillCd && seesHero && h.invisibleTurns <= 0 && distCheb >= 2 && distCheb <= 3;
        if (canHook && !enemy.charging) {
          enemy.charging = true;
          enemy.submerged = false;
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZIPKIN!' });
          this.addLog('Sarnıç Avcısı zıpkınını sana çevirdi — uzaklaş ya da araya bir şey al!', 'warn');
          continue;
        }
        const hooking = canHook && enemy.charging;
        if (enemy.charging) enemy.skillCd = HOOK_REST;
        enemy.charging = false;
        if (hooking && this.hasPerk('steady')) {
          this.emit({ type: 'telegraph', phase: 'enemy', x: h.x, y: h.y, text: 'SARSILMADIN' });
          this.addLog('Sarnıç Avcısı zıpkınını taktı ama seni yerinden oynatamadı.', 'good');
          continue;
        }
        if (hooking) {
          const pullX = h.x + Math.sign(enemy.x - h.x);
          const pullY = h.y + Math.sign(enemy.y - h.y);
          const pt = this.getTile(pullX, pullY);
          if (isWalkableTile(pt) && !this.getEnemyAt(pullX, pullY) && pt !== Tile.DoorClosed) {
            h.x = pullX; h.y = pullY;
            this.refreshVisionAndEchoes();
            this.emit({ type: 'chain_whip', phase: 'enemy', actorId: enemy.id, enemyKind: enemy.kind, fromX: enemy.x, fromY: enemy.y, targetX: h.x, targetY: h.y, x: h.x, y: h.y, text: 'ÇEKTİ!' });
            this.addLog('Sarnıç Avcısı kıyıdan seni suya doğru çekti!', 'warn');
            continue;
          }
        }
      }

      // Region 2 — Boğulmuş Çan Taşıyıcı (Drowned Bellman): rings bell every 3 turns to wake sleeping monsters!
      if (enemy.kind === 'drowned_bellman' && seesHero && h.invisibleTurns <= 0) {
        enemy.bellCooldown = (enemy.bellCooldown ?? 0) - 1;
        if (enemy.bellCooldown <= 0 && distCheb <= 6) {
          enemy.bellCooldown = 3;
          let woke = 0;
          for (const other of this.state.enemies) {
            if (other.id !== enemy.id && other.hp > 0 && other.state === 'sleeping' && !other.passiveUntilHit && Math.hypot(other.x - enemy.x, other.y - enemy.y) <= 8.5) {
              other.state = 'hunting';
              other.lastSeenX = h.x;
              other.lastSeenY = h.y;
              woke++;
            }
          }
          this.emit({ type: 'bell_ring', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ÇAN SESİ!' });
          this.addLog(woke > 0 ? `Boğulmuş Çan Taşıyıcı çanını çaldı — ${woke} canavar uyandı!` : 'Boğulmuş Çan Taşıyıcı derin bir çan çaldı!', 'warn');
          continue;
        }
      }

      // Region 4 — Ayna Tayfı (Mirror Wraith): mirrors Hero's last cast spell back after 1-turn charge!
      if (enemy.kind === 'mirror_wraith' && seesHero && h.invisibleTurns <= 0 && distCheb >= 2 && distCheb <= 5) {
        if (enemy.mirroredElement) {
          const el = enemy.mirroredElement;
          enemy.mirroredElement = undefined;
          this.applyMagicDamageToHero(enemy.dmg + 2, el, `${enemy.name} (Yansıma)`, enemy);
          continue;
        } else if (h.lastCastElement && Math.random() < 0.45) {
          enemy.mirroredElement = h.lastCastElement;
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'AYNA YANSIMA!' });
          this.addLog('Ayna Tayfı son büyünü aynasına çekti — gelecek tur geri yansıtacak!', 'warn');
          continue;
        }
      }

      // Region 2 Boss — Sarnıç Anası (Kat 10): Tidal surge spawns water + pushes hero; spawns slime at <=50% HP!
      if (enemy.kind === 'cistern_mother' && seesHero && h.invisibleTurns <= 0) {
        const ratio = enemy.hp / Math.max(1, enemy.maxHp);
        if ((enemy.bossPhase ?? 1) === 1 && ratio <= 0.50) {
          enemy.bossPhase = 2;
          this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'GELGİT!' });
          const spot = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]
            .map(([dx, dy]) => ({ x: enemy.x + dx, y: enemy.y + dy }))
            .find((p) => isWalkableTile(this.getTile(p.x, p.y)) && !this.getEnemyAt(p.x, p.y) && !(p.x === h.x && p.y === h.y));
          if (spot) {
            const sl = createEnemyForDepth('slime', this.state.floor.depth, this.state.nextEntityId++, spot.x, spot.y);
            sl.state = 'hunting';
            this.state.enemies.push(sl);
            this.addLog('Sarnıç Anası suları kabarttı ve bir balçık çıkardı!', 'warn');
          } else this.addLog('Sarnıç Anası suları kabarttı!', 'warn');
        }
        if (distCheb >= 2 && distCheb <= 5 && Math.random() < 0.5) {
          announceSpell('GELGİT GELİYOR!', 'Sarnıç Anası suyu topluyor — sütun arkasına geç!', { element: 'water', name: 'Sarnıç Anası Gelgiti', range: 5, floods: true });
          continue;
        }
      }

      // Region 3 Boss — Ocak Ustası (Kat 15): 1-turn heavy anvil-smash telegraph -> massive fire+crush smash!
      if (enemy.kind === 'forge_master' && seesHero && h.invisibleTurns <= 0) {
        if (enemy.charging) {
          enemy.charging = false;
          this.addOrRefreshHazard(h.x, h.y, 'fire', 2);
          if (distCheb <= 2) {
            const smashDmg = enemy.soaked ? enemy.dmg : enemy.dmg * 2;
            this.applyPhysicalDamageToHero(smashDmg, 'crush', 'Ocak Ustası Örs Darbesi', false, enemy);
            continue;
          }
        } else if (distCheb <= 2 && Math.random() < 0.45) {
          enemy.charging = true;
          this.emitTipOnce('heavy_attack');
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ÖRS DARBESİ!' });
          this.addLog('Ocak Ustası alevli çekicini kaldırdı — geri çekil veya suyla söndür!', 'danger');
          continue;
        }
      }

      // Region 4 Boss — Tutulmuş Rahibe (Kat 20): alternates Light/Dark spells & blinks between moonbeams!
      if (enemy.kind === 'eclipsed_priestess' && seesHero && h.invisibleTurns <= 0) {
        const ratio = enemy.hp / Math.max(1, enemy.maxHp);
        if ((enemy.bossPhase ?? 1) === 1 && ratio <= 0.50) {
          enemy.bossPhase = 2;
          enemy.magicElement = 'dark';
          this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'TUTULMA!' });
          this.addLog('Tutulmuş Rahibe Karanlık fazına geçti!', 'warn');
        }
        if (distCheb >= 2 && distCheb <= 6 && Math.random() < 0.55) {
          const el = enemy.magicElement ?? 'light';
          announceSpell(el === 'dark' ? 'KARANLIK TOPLANIYOR!' : 'IŞIK TOPLANIYOR!', 'Tutulmuş Rahibe büyüsünü topluyor — sütun arkasına geç!', { element: el, name: 'Tutulmuş Rahibe Büyüsü', range: 6, blinks: true });
          continue;
        }
      }

      // Region 5 Final Boss — Kendi Hatıran (Kat 25): Phase 2 at <=50% speeds up + dark echo burst!
      if (enemy.kind === 'memory_self' && seesHero && h.invisibleTurns <= 0) {
        const ratio = enemy.hp / Math.max(1, enemy.maxHp);
        if ((enemy.bossPhase ?? 1) === 1 && ratio <= 0.50) {
          enemy.bossPhase = 2;
          this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'HATIRA UYANDI!' });
          this.addLog('Kendi Hatıran tüm anılarını serbest bıraktı!', 'danger');
        }
        if (distCheb >= 2 && distCheb <= 5 && Math.random() < 0.45) {
          // Son attığın büyüyü hatırlar; hiç büyü atmadıysan karanlığı kullanır.
          announceSpell('HATIRLIYOR…', 'Kendi Hatıran son büyünü hatırlıyor — görüşünden çık!', { element: h.lastCastElement ?? 'dark', name: 'Hatıra Yankısı', range: 5 });
          continue;
        }
      }

      // 6.5 Boss Phase check at turn start as well (in case indirect damage crossed threshold)
      if (enemy.kind === 'chain_warden') {
        const ratio = enemy.hp / Math.max(1, enemy.maxHp);
        if ((enemy.bossPhase ?? 1) === 1 && ratio <= 0.60) {
          enemy.bossPhase = 2;
          this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'BÖLÜM 2!' });
          this.addLog('Zincirli Gardiyan kükredi (Bölüm 2)! Artık zincirini sütunlara dolandırabilirsin!', 'memory');
        }
        if ((enemy.bossPhase ?? 1) < 3 && ratio <= 0.30) {
          enemy.bossPhase = 3;
          enemy.bossSpinTurns = 0;
          enemy.bossWhipDx = undefined;
          enemy.bossWhipDy = undefined;
          enemy.prot = 1;
          this.emit({ type: 'boss_roar', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZİNCİR KOPTU!' });
          this.addLog('Zincirli Gardiyan zincirlerini kopardı (Bölüm 3)! Hızlandı ama savunması düştü!', 'warn');
        }

        // Phase 1 & 2: 2-turn spinning chain telegraph -> straight-line whip (blocked/snagged by Pillars!)
        if ((enemy.bossPhase ?? 1) < 3) {
          if ((enemy.bossSpinTurns ?? 0) > 0) {
            enemy.bossSpinTurns!--;
            if (enemy.bossSpinTurns! > 0) {
              // Refresh locked axis while spinning
              const ldx = Math.sign(h.x - enemy.x);
              const ldy = Math.sign(h.y - enemy.y);
              if (ldx !== 0 || ldy !== 0) {
                enemy.bossWhipDx = Math.abs(h.x - enemy.x) >= Math.abs(h.y - enemy.y) ? ldx : 0;
                enemy.bossWhipDy = Math.abs(h.y - enemy.y) > Math.abs(h.x - enemy.x) ? ldy : 0;
              }
              this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZİNCİR (1T)!' });
              continue;
            }
            // Unleash straight-line Chain Whip (range 5)!
            const wdx = enemy.bossWhipDx ?? (Math.abs(h.x - enemy.x) >= Math.abs(h.y - enemy.y) ? Math.sign(h.x - enemy.x) : 0);
            const wdy = enemy.bossWhipDy ?? (wdx === 0 ? Math.sign(h.y - enemy.y) : 0);
            enemy.bossWhipDx = undefined;
            enemy.bossWhipDy = undefined;
            let endX = enemy.x;
            let endY = enemy.y;
            let snaggedPillar = false;
            for (let step = 1; step <= 5; step++) {
              const cx = enemy.x + wdx * step;
              const cy = enemy.y + wdy * step;
              const ct = this.getTile(cx, cy);
              if (ct === Tile.Pillar) {
                endX = cx; endY = cy;
                if (enemy.bossPhase === 2) {
                  snaggedPillar = true;
                  enemy.stunTurns = 2; // Open & vulnerable for 1 full player turn!
                  this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZİNCİR DOLANDI!' });
                  this.addLog('Zincirli Gardiyanın zinciri taş sütuna dolandı — 1 tur tamamen açıkta!', 'good');
                } else {
                  this.addLog('Taş sütun Zincirli Gardiyanın ağır zincirini kesti!', 'good');
                }
                break;
              }
              if (ct === Tile.Wall || ct === Tile.Void || ct === Tile.DoorClosed || ct === Tile.DoorFrozen) break;
              endX = cx; endY = cy;
              if (cx === h.x && cy === h.y && h.invisibleTurns <= 0) {
                this.applyPhysicalDamageToHero(16, 'crush', 'Zincirli Gardiyan Zinciri', false, enemy);
              }
            }
            this.emit({
              type: 'chain_whip', phase: 'enemy', actorId: enemy.id, enemyKind: enemy.kind,
              fromX: enemy.x, fromY: enemy.y, targetX: endX, targetY: endY, x: endX, y: endY,
              text: snaggedPillar ? 'DOLANDI!' : undefined,
            });
            continue;
          }

          if (seesHero && h.invisibleTurns <= 0 && distCheb >= 2 && distCheb <= 5) {
            // Line up cardinal chain whip axis toward hero & spin for 2 turns!
            const adx = Math.abs(h.x - enemy.x);
            const ady = Math.abs(h.y - enemy.y);
            enemy.bossWhipDx = adx >= ady ? Math.sign(h.x - enemy.x) : 0;
            enemy.bossWhipDy = adx < ady ? Math.sign(h.y - enemy.y) : 0;
            enemy.bossSpinTurns = 2;
            this.emitTipOnce('heavy_attack');
            this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZİNCİR DÖNÜYOR!' });
            this.addLog('Zincirli Gardiyan zincirini döndürüyor (2 tur) — sütun arkasına geç!', 'warn');
            continue;
          }
        }
      }

      // 6.1 Crypt Archer AI: 1-turn visible aim line -> fires next turn (blocked by pillars/doors); retreats if hero closes in!
      if (enemy.kind === 'crypt_archer') {
        if (enemy.aimTargetX !== undefined && enemy.aimTargetY !== undefined) {
          const ax = enemy.aimTargetX;
          const ay = enemy.aimTargetY;
          enemy.aimTargetX = undefined;
          enemy.aimTargetY = undefined;
          const clear = this.hasClearShotTilePath(enemy.x, enemy.y, ax, ay);
          if (clear && h.invisibleTurns <= 0 && h.x === ax && h.y === ay) {
            if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
            this.applyPhysicalDamageToHero(enemy.dmg, 'pierce', enemy.name, false, enemy, true);
          } else {
            this.emit({
              type: 'enemy_attack', phase: 'enemy', x: ax, y: ay,
              fromX: enemy.x, fromY: enemy.y, targetX: ax, targetY: ay,
              actorId: enemy.id, enemyKind: enemy.kind, dmgType: 'pierce', ranged: true,
              value: 0, zeroReason: 'miss', text: clear ? 'ISKA' : 'ENGEL',
            });
            this.addLog(clear ? 'Mahzen Okçusunun oku boşa gitti!' : 'Mahzen Okçusunun oku sütun/kapıya saplandı!', 'good');
          }
          continue;
        }
        if (seesHero && h.invisibleTurns <= 0) {
          if (distEuclid <= 2.15) {
            // Retreat 1 tile away from hero!
            const stepAwayX = enemy.x + Math.sign(enemy.x - h.x);
            const stepAwayY = enemy.y + Math.sign(enemy.y - h.y);
            if (!this.tryMoveEnemy(enemy, stepAwayX, stepAwayY)) {
              if (!this.tryMoveEnemy(enemy, stepAwayX, enemy.y)) {
                this.tryMoveEnemy(enemy, enemy.x, stepAwayY);
              }
            }
            continue;
          }
          if (distEuclid <= (enemy.rangedRange ?? 5) + 0.35 && this.hasClearShotTilePath(enemy.x, enemy.y, h.x, h.y)) {
            enemy.aimTargetX = h.x;
            enemy.aimTargetY = h.y;
            if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
            this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'NİŞAN!' });
            this.addLog('Mahzen Okçusu sana nişan aldı — sütun arkasına geç veya yana çekil!', 'warn');
            continue;
          }
        }
      }

      // Spor Kesesi ve Rün Golemi ağırdır: iki turda bir adım atar (golemden kaçılabilir, menzille yıpratılabilir).
      if (enemy.kind === 'spore_sac' || enemy.kind === 'rune_golem') {
        enemy.moveCounter = (enemy.moveCounter ?? 0) + 1;
        if (distCheb > 1 && enemy.moveCounter % 2 === 1) {
          continue;
        }
      }

      // 6.3 Grave Priest AI: non-combatant support — channels 2-turn ritual to raise fallen skeletons; retreats when hero approaches!
      if (enemy.kind === 'grave_priest') {
        if ((enemy.ritualTurns ?? 0) > 0 && enemy.ritualTargetX !== undefined && enemy.ritualTargetY !== undefined) {
          enemy.ritualTurns!--;
          if (enemy.ritualTurns! <= 0) {
            const rx = enemy.ritualTargetX;
            const ry = enemy.ritualTargetY;
            enemy.ritualTargetX = undefined;
            enemy.ritualTargetY = undefined;
            // Remove fallen skeleton record & spawn resurrected Skeleton!
            if (this.state.floor.fallenSkeletons) {
              this.state.floor.fallenSkeletons = this.state.floor.fallenSkeletons.filter((sk) => !(sk.x === rx && sk.y === ry));
            }
            let spawnX = rx, spawnY = ry;
            if (this.getEnemyAt(spawnX, spawnY) || (spawnX === h.x && spawnY === h.y)) {
              for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = rx + dx, ny = ry + dy;
                if (isWalkableTile(this.getTile(nx, ny)) && !this.getEnemyAt(nx, ny) && !(nx === h.x && ny === h.y)) {
                  spawnX = nx; spawnY = ny; break;
                }
              }
            }
            if (!this.getEnemyAt(spawnX, spawnY) && !(spawnX === h.x && spawnY === h.y)) {
              const raised = createEnemyForDepth('skeleton', Math.max(1, this.state.floor.depth), this.state.nextEntityId++, spawnX, spawnY);
              raised.state = 'hunting';
              raised.lastSeenX = h.x;
              raised.lastSeenY = h.y;
              this.state.enemies.push(raised);
              this.emit({ type: 'telegraph', phase: 'enemy', x: spawnX, y: spawnY, text: 'DİRİLDİ!' });
              this.addLog('Mezar Rahibi düşmüş iskeleti yeniden kaldırdı!', 'danger');
            }
          }
          continue;
        }
        // Look for any fallen skeleton within 6 tiles to resurrect!
        const fallen = this.state.floor.fallenSkeletons ?? [];
        const nearbyBone = fallen.find((sk) => Math.hypot(sk.x - enemy.x, sk.y - enemy.y) <= 6.2);
        if (nearbyBone && (seesHero || Math.hypot(enemy.x - h.x, enemy.y - h.y) <= 8)) {
          enemy.ritualTargetX = nearbyBone.x;
          enemy.ritualTargetY = nearbyBone.y;
          enemy.ritualTurns = 2;
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'AYİN (2T)!' });
          this.addLog('Mezar Rahibi düşmüş iskeleti kaldırmak için ayin başlattı — vurup boz!', 'warn');
          continue;
        }
        if (seesHero && distEuclid <= 3.6) {
          const sx = enemy.x + Math.sign(enemy.x - h.x);
          const sy = enemy.y + Math.sign(enemy.y - h.y);
          if (!this.tryMoveEnemy(enemy, sx, sy)) this.tryMoveEnemy(enemy, sx, enemy.y);
        }
        continue;
      }

      // Mezar Yarasası: ısırır, kaçar, iki kare birden atılır; uçuşu düz değildir.
      if (enemy.kind === 'crypt_bat' && enemy.state === 'hunting') {
        if ((enemy.fleeTurns ?? 0) > 0) {
          enemy.fleeTurns!--;
          for (let i = 0; i < 2; i++) {
            this.tryMoveEnemy(enemy, enemy.x + (Math.sign(enemy.x - h.x) || randInt(-1, 1)), enemy.y + (Math.sign(enemy.y - h.y) || randInt(-1, 1)));
          }
          continue;
        }
        if (distCheb > 1) {
          for (let i = 0; i < 2 && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) > 1; i++) {
            if (Math.random() < 0.28) this.tryMoveEnemy(enemy, enemy.x + randInt(-1, 1), enemy.y + randInt(-1, 1));
            else this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
          }
          if (enemy.x === enemy.lastSeenX && enemy.y === enemy.lastSeenY && !seesHero) this.startSearch(enemy);
          continue;
        }
      }

      // Köz Tazısı: gerildiği tur kareni ezberler, sonraki tur oraya atılır.
      if (enemy.kind === 'cinder_hound') {
        if (enemy.charging && enemy.aimTargetX !== undefined && enemy.aimTargetY !== undefined) {
          const ax = enemy.aimTargetX, ay = enemy.aimTargetY;
          const sx = enemy.x, sy = enemy.y;
          enemy.charging = false;
          enemy.aimTargetX = undefined;
          enemy.aimTargetY = undefined;
          let hit = false;
          for (const pt of this.traceLineTiles(sx, sy, ax, ay)) {
            if (pt.x === h.x && pt.y === h.y) { hit = h.invisibleTurns <= 0; break; }
            const pt0 = this.getTile(pt.x, pt.y);
            if (!isWalkableTile(pt0) || pt0 === Tile.DoorClosed || this.getEnemyAt(pt.x, pt.y)) break;
            enemy.x = pt.x;
            enemy.y = pt.y;
          }
          if (enemy.x !== sx || enemy.y !== sy) this.addOrRefreshHazard(sx, sy, 'fire', 2);
          if (hit) {
            this.applyPhysicalDamageToHero(Math.round(enemy.dmg * (enemy.soaked ? 0.7 : 1.5)), 'pierce', 'Köz Tazısı Atılışı', false, enemy);
          } else {
            enemy.sawHeroLastTurn = false; // sırtı açık: sıradaki vuruş sürpriz kritik
            this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'BOŞA ATILDI' });
            this.addLog('Köz Tazısı boşa atıldı — sırtı açık, şimdi vur!', 'good');
          }
          continue;
        }
        enemy.charging = false;
        if (seesHero && this.packStalk(enemy)) continue;
        if (seesHero && h.invisibleTurns <= 0 && distCheb >= 2 && distCheb <= 4 && Math.random() < 0.75
          && this.hasClearShotTilePath(enemy.x, enemy.y, h.x, h.y)) {
          enemy.charging = true;
          enemy.aimTargetX = h.x;
          enemy.aimTargetY = h.y;
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'GERİLDİ!' });
          this.addLog('Köz Tazısı gerildi — durduğun kareden çekil!', 'warn');
          continue;
        }
      }

      // Ay Güvesi: üç adımdan birini yalpalayarak atar.
      if (enemy.kind === 'moon_moth' && enemy.state === 'hunting' && distCheb > 1 && Math.random() < 0.3) {
        this.tryMoveEnemy(enemy, enemy.x + randInt(-1, 1), enemy.y + randInt(-1, 1));
        continue;
      }

      if (enemy.clan && this.clanMove(enemy, seesHero, distCheb)) continue;
      if (enemy.kind === 'weapon_master' && this.masterMove(enemy, distCheb)) continue;
      if (enemy.kind === 'merchant' && this.merchantMove(enemy, seesHero, distCheb)) continue;
      if (enemy.kind === 'prisoner' && this.prisonerMove(enemy, seesHero, distCheb)) continue;

      // Void Warden heavy-axe telegraph resolution
      if (enemy.kind === 'warden' && enemy.charging) {
        enemy.charging = false;
        if (distCheb <= 1 && h.invisibleTurns <= 0) {
          if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
          const raw = enemy.dmg * 2;
          this.applyPhysicalDamageToHero(raw, enemy.dmgType, 'Boşluk Muhafızı Ağır Baltası', false, enemy);
        } else {
          this.addLog('Boşluk Muhafızının ağır darbesi boşa gitti!', 'good');
        }
        continue;
      }

      // Elemental magic spell cast at mid-range (2-4 tiles) for magical monsters!
      if (enemy.magicElement && seesHero && distCheb >= 2 && distCheb <= 4 && Math.random() < 0.28) {
        if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
        const spellDmg = enemy.dmg + 1;
        const spellLanded = this.applyMagicDamageToHero(spellDmg, enemy.magicElement, enemy.name, enemy);
        if (spellLanded && this.state.alive && enemy.kind === 'moon_moth') this.drainHeroMana(enemy);
        continue;
      }

      if (enemy.post && !seesHero && enemy.state === 'wandering') {
        // Nöbetçi yerinden ayrılmaz, yalnız çevresine bakar
        if (Math.hypot(enemy.x - enemy.post.x, enemy.y - enemy.post.y) > 1.5) this.moveEnemyOneStepToward(enemy, enemy.post.x, enemy.post.y);
        else if (Math.random() < 0.3) { [enemy.lookDx, enemy.lookDy] = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)[randInt(0, 3)]; if (enemy.lookDx) enemy.facing = enemy.lookDx > 0 ? 1 : -1; }
        continue;
      }

      // Okçu dibine sokulana sırtını duvara verene kadar yer açar.
      if (enemy.kind === 'duelist_archer' && seesHero && distEuclid <= 2.15 && Math.random() < 0.6 && this.stepAway(enemy)) continue;
      // Ranged physical shot (e.g. Duelist Archer firing arrows up to 4 tiles!)
      if (
        enemy.rangedRange &&
        seesHero &&
        h.invisibleTurns <= 0 &&
        distEuclid >= 1.5 &&
        distEuclid <= enemy.rangedRange + 0.35 &&
        this.hasClearShotTilePath(enemy.x, enemy.y, h.x, h.y)
      ) {
        if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
        this.applyPhysicalDamageToHero(enemy.dmg, enemy.dmgType, enemy.name, false, enemy, true);
        continue;
      }

      // Adjacent melee attack
      if (distCheb <= 1 && h.invisibleTurns <= 0) {
        if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
        if (enemy.kind === 'warden' && Math.random() < 0.42) {
          enemy.charging = true;
          this.emitTipOnce('heavy_attack');
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'AĞIR DARBE!' });
          this.addLog('Boşluk Muhafızı baltasını kaldırdı! Yana kaç!', 'warn');
          continue;
        }

        const inMoonAtk = enemy.kind === 'moon_monk' && this.isInMoonbeam(enemy.x, enemy.y);
        const effEnemyDmg = enemy.soaked
          ? Math.max(1, Math.round(enemy.dmg * 0.5))
          : enemy.dmg + (inMoonAtk ? 3 : 0);
        if (enemy.requiresSurpriseForPhysical) enemy.solidUntil = this.state.turn;
        const landed = this.applyPhysicalDamageToHero(effEnemyDmg, enemy.dmgType, enemy.name, false, enemy);
        if (landed && this.state.alive && enemy.kind === 'rat' && Math.random() < 0.25) {
          h.bleedTurns = 3;
          this.addLog(`${enemy.name} Kanama açtı!`, 'danger');
        }
        if (enemy.kind === 'crypt_bat') enemy.fleeTurns = 1;
        if (landed && this.state.alive && enemy.kind === 'moon_moth') this.drainHeroMana(enemy);
        if (landed && this.state.alive && enemy.kind === 'cistern_crab' && !this.hasPerk('steady') && Math.random() < 0.35) {
          h.rootTurns = Math.max(h.rootTurns ?? 0, 1);
          this.emit({ type: 'stun', phase: 'enemy', x: h.x, y: h.y, text: 'KISKAÇ!' });
          this.addLog('Yengeç kıskacıyla bacağını yakaladı — 1 tur yürüyemezsin, ama vurabilirsin!', 'danger');
        }
        // 6.4 Cursed Elite bonus affliction (25% bleed or brief confusion!)
        if (landed && this.state.alive && enemy.eliteMod === 'cursed' && Math.random() < 0.25) {
          if (Math.random() < 0.5) {
            h.bleedTurns = Math.max(h.bleedTurns, 2);
            this.addLog(`${enemy.name} lanetli darbesiyle Kanama açtı!`, 'danger');
          } else {
            h.confusedTurns = Math.max(h.confusedTurns ?? 0, 2);
            this.addLog(`${enemy.name} lanetli darbesiyle yönünü şaşırttı (2 tur)!`, 'danger');
          }
        }
        continue;
      }

      if (enemy.state === 'hunting') {
        if (enemy.x === enemy.lastSeenX && enemy.y === enemy.lastSeenY) {
          this.startSearch(enemy);
          continue;
        }
        const fromX = enemy.x, fromY = enemy.y;
        if (seesHero && this.packStalk(enemy)) continue;
        if (!(seesHero && this.stepToSurround(enemy))) this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
        if (enemy.cowed && this.waitOutFire(enemy, fromX, fromY)) continue;
        if (enemy.x !== fromX || enemy.y !== fromY || seesHero || enemy.bashTurn === this.state.turn) enemy.stuckTurns = 0;
        else if ((enemy.stuckTurns = (enemy.stuckTurns ?? 0) + 1) >= 3) {
          this.startSearch(enemy);
          continue;
        }
        if ((enemy.rushSteps ?? 0) > 0) {
          enemy.rushSteps = 0;
          if (enemy.hp > 0 && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) > 1) {
            this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
          }
        }
        // 6.4 Swift Elite & 6.5 Phase 3 Chain Warden extra chase step every 2nd turn!
        if (enemy.eliteMod === 'swift' || enemy.kind === 'weapon_master' || (enemy.kind === 'chain_warden' && enemy.bossPhase === 3) || (enemy.kind === 'memory_self' && enemy.bossPhase === 2)) {
          enemy.moveCounter = (enemy.moveCounter ?? 0) + 1;
          if (enemy.moveCounter % 2 === 1 && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) > 1) {
            this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
          }
        }
      } else if ((enemy.searchTurns ?? 0) > 0) {
        this.searchStep(enemy);
      } else if (enemy.state === 'wandering' && Math.random() < 0.45) {
        this.tryMoveEnemy(enemy, enemy.x + randInt(-1, 1), enemy.y + randInt(-1, 1));
      }
    }
    for (const enemy of this.state.enemies) {
      if ((enemy.pinTurns ?? 0) > 0 && --enemy.pinTurns! <= 0) enemy.webbed = undefined;
      if ((enemy.sunderTurns ?? 0) > 0 && --enemy.sunderTurns! <= 0) {
        enemy.prot += enemy.sunderAmt ?? 0;
        enemy.sunderAmt = 0;
      }
    }
  }

  private drainHeroMana(enemy: Enemy): void {
    const h = this.state.hero;
    const taken = Math.min(h.mp, 3);
    if (taken <= 0) return;
    h.mp -= taken;
    this.emit({ type: 'stun', phase: 'enemy', x: h.x, y: h.y, text: `MANA -${taken}` });
    this.addLog(`${enemy.name} kanat tozuyla ${taken} Mana götürdü!`, 'warn');
  }

  /** Son gördüğü yere vardı ama kimse yok: birkaç tur çevreyi arar, bulamazsa bırakır. */
  private startSearch(enemy: Enemy): void {
    const fam = KIND_SPECS[enemy.kind].family;
    enemy.state = 'wandering';
    enemy.sawHeroLastTurn = false;
    enemy.charging = false;
    enemy.stuckTurns = 0;
    enemy.searchTurns = fam === 'beast' || fam === 'human' ? 7 : 5;
    enemy.stalkTurns = enemy.stalkHp = undefined;
    enemy.searchGoal = undefined;
    if (this.hasTrait('fade') && !enemy.isBoss) {
      const h = this.state.hero;
      enemy.searchTurns = undefined;
      enemy.lookDx = -Math.sign(h.x - enemy.x);
      enemy.lookDy = -Math.sign(h.y - enemy.y);
      if (enemy.lookDx) enemy.facing = enemy.lookDx > 0 ? 1 : -1;
      enemy.dullTurns = 3;
      this.fireTrait('fade', { phase: 'enemy', x: enemy.lastSeenX, y: enemy.lastSeenY, actorId: enemy.id });
      return;
    }
    if (this.isVisible(enemy.x, enemy.y)) this.emitTipOnce('search');
  }

  private searchStep(enemy: Enemy): void {
    enemy.searchTurns!--;
    let g = enemy.searchGoal;
    if (!g || (g.x === enemy.x && g.y === enemy.y)) {
      g = undefined;
      for (let i = 0; i < 12 && !g; i++) {
        const x = enemy.lastSeenX + randInt(-4, 4), y = enemy.lastSeenY + randInt(-4, 4);
        if ((x !== enemy.x || y !== enemy.y) && isWalkableTile(this.getTile(x, y)) && !this.getEnemyAt(x, y) && hasLineOfSight(this.state.floor, enemy.x, enemy.y, x, y)) g = { x, y };
      }
      enemy.searchGoal = g;
    }
    const x = enemy.x, y = enemy.y;
    if (g) this.moveEnemyOneStepToward(enemy, g.x, g.y);
    if (enemy.x === x && enemy.y === y) {
      enemy.searchGoal = undefined;
      enemy.lookDx = randInt(-1, 1) || 1;
      enemy.lookDy = randInt(-1, 1);
      enemy.facing = enemy.lookDx > 0 ? 1 : -1;
    }
    if (enemy.searchTurns! > 0) return;
    enemy.searchTurns = undefined;
    enemy.searchGoal = undefined;
    if (this.isVisible(enemy.x, enemy.y)) this.addLog(`${enemy.name} izini kaybetti.`, 'good');
  }

  /** Et yiyen canavar bırakılan eti görünce ona gider ve yer; yerken sana sırtı dönüktür. */
  private lureByMeat(enemy: Enemy): boolean {
    if (!MEAT_EATERS.has(enemy.kind) || enemy.isBoss || enemy.refusesBait) return false;
    const dist = (it: Item) => Math.max(Math.abs(it.x! - enemy.x), Math.abs(it.y! - enemy.y));
    let meat = enemy.eating && this.state.groundItems.find((i) => i.id === enemy.eating!.id && i.x !== undefined);
    if (enemy.eating && enemy.hp < enemy.eating.hp) {
      enemy.eating = undefined;
      enemy.refusesBait = true;
      return false;
    }
    if (!meat) {
      enemy.eating = undefined;
      meat = this.state.groundItems
        .filter((i) => i.bait && i.x !== undefined && dist(i) <= 7 && hasLineOfSight(this.state.floor, enemy.x, enemy.y, i.x, i.y!))
        .sort((a, b) => dist(a) - dist(b))[0];
      if (!meat) return false;
      enemy.eating = { id: meat.id, hp: enemy.hp, turns: 4 };
      if (this.isVisible(enemy.x, enemy.y)) {
        this.addLog(`${enemy.name} ete yöneldi.`, 'good');
        this.emitTipOnce('bait');
      }
    }
    enemy.charging = false;
    enemy.sawHeroLastTurn = false;
    enemy.searchTurns = undefined;
    enemy.state = 'wandering';
    if (dist(meat) > 1) {
      const x = enemy.x, y = enemy.y;
      this.moveEnemyOneStepToward(enemy, meat.x!, meat.y!);
      if (enemy.x === x && enemy.y === y && (enemy.stuckTurns = (enemy.stuckTurns ?? 0) + 1) >= 3) {
        enemy.eating = undefined;
        enemy.refusesBait = true;
      }
      return true;
    }
    enemy.stuckTurns = 0;
    enemy.lookDx = Math.sign(meat.x! - enemy.x) || enemy.lookDx;
    enemy.lookDy = Math.sign(meat.y! - enemy.y);
    if (meat.x !== enemy.x) enemy.facing = meat.x! > enemy.x ? 1 : -1;
    const done = --enemy.eating!.turns <= 0;
    this.emit({ type: 'bait_eat', phase: 'enemy', x: meat.x!, y: meat.y!, actorId: enemy.id, enemyKind: enemy.kind, itemVisual: meat.visual, good: done });
    if (done) {
      enemy.eating = undefined;
      if ((meat.qty ?? 1) > 1) meat.qty!--;
      else this.state.groundItems = this.state.groundItems.filter((i) => i !== meat);
    }
    return true;
  }

  /** Ağır yaralı hayvan ve insanlar bir kez yardım çağırıp birkaç adım kaçar. */
  private woundedRetreat(enemy: Enemy, seesHero: boolean): boolean {
    const h = this.state.hero, fam = KIND_SPECS[enemy.kind].family;
    if (seesHero && !enemy.calledHelp && !enemy.isBoss && (fam === 'beast' || (fam === 'human' && !this.isFolk(enemy))) && enemy.hp <= enemy.maxHp * 0.35) {
      enemy.calledHelp = true;
      const mates = this.state.enemies
        .filter((o) => o.id !== enemy.id && o.hp > 0 && o.state !== 'hunting' && !o.passiveUntilHit && !o.isBoss && o.kind !== 'deer' && o.kind !== 'dummy' && !this.isHeroAlly(o) && Math.hypot(o.x - enemy.x, o.y - enemy.y) <= 11)
        .sort((a, b) => Math.hypot(a.x - enemy.x, a.y - enemy.y) - Math.hypot(b.x - enemy.x, b.y - enemy.y))
        .slice(0, 2);
      if (mates.length > 0) {
        enemy.retreatTurns = 4;
        for (const o of mates) { o.state = 'hunting'; o.lastSeenX = h.x; o.lastSeenY = h.y; o.eating = undefined; }
        this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'YARDIM!' });
        this.addLog(`${enemy.name} yardım çağırıp geri çekiliyor!`, 'warn');
      }
    }
    if ((enemy.retreatTurns ?? 0) <= 0) return false;
    enemy.retreatTurns!--;
    if (!this.stepAway(enemy)) { enemy.retreatTurns = 0; return false; }
    enemy.sawHeroLastTurn = false;
    return true;
  }

  /** Kahramandan uzaklaşan en iyi adım */
  private stepAway(enemy: Enemy): boolean {
    const h = this.state.hero, now = Math.hypot(enemy.x - h.x, enemy.y - h.y);
    const steps: Array<[number, number, number]> = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const d = Math.hypot(enemy.x + dx - h.x, enemy.y + dy - h.y);
      if (d > now + 0.1) steps.push([enemy.x + dx, enemy.y + dy, d]);
    }
    steps.sort((a, b) => b[2] - a[2]);
    return steps.some(([x, y]) => this.tryMoveEnemy(enemy, x, y));
  }

  /** Kahramanın yanında başka biri varsa arkasına ya da yanına dolanır. */
  private stepToSurround(enemy: Enemy): boolean {
    const h = this.state.hero;
    if (Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) > 4) return false;
    const reach = KIND_SPECS[enemy.kind].pack ? 3 : 1;
    const near = this.state.enemies.filter((o) => o.id !== enemy.id && o.hp > 0 && o.state === 'hunting' && !this.isHeroAlly(o) && Math.max(Math.abs(o.x - h.x), Math.abs(o.y - h.y)) <= (this.areMates(enemy, o) ? reach : 1));
    if (near.length === 0) return false;
    let best: { x: number; y: number } | null = null, bestScore = Infinity;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = h.x + dx, y = h.y + dy;
      if ((dx === 0 && dy === 0) || !isWalkableTile(this.getTile(x, y)) || this.getEnemyAt(x, y)) continue;
      const score = Math.hypot(x - enemy.x, y - enemy.y) + near.reduce((s, o) => s + 1.1 * (dx * Math.sign(o.x - h.x) + dy * Math.sign(o.y - h.y)), 0);
      if (score < bestScore) { bestScore = score; best = { x, y }; }
    }
    if (!best) return false;
    const path = findPath(this.state.floor, enemy.x, enemy.y, best.x, best.y, (x, y) => Math.max(Math.abs(x - h.x), Math.abs(y - h.y)) <= 1 || (!!this.getEnemyAt(x, y) && (x !== enemy.x || y !== enemy.y)), true);
    return path.length > 0 && path.length <= (reach > 1 ? 7 : 5) && this.tryMoveEnemy(enemy, path[0].x, path[0].y);
  }

  // =========================================================================
  // ADI OLAN NADİR DÜŞMANLAR (rares.ts)
  // =========================================================================
  /** Kata bir adlı düşman koyar: varsa seçkinin yerine geçer, sayıyı artırmaz. */
  private placeRare(): void {
    const f = this.state.floor, id = RARE_OF_BIOME[getBiome(f.depth).id], step = getFloorStep(f.depth);
    if (!id || step > 4 || f.depth < 3 || (this.state.rares ?? []).includes(id) || Math.random() >= RARE_CHANCE[step - 1]) return;
    const open = this.state.enemies.filter((e) => !e.isBoss && !e.passiveUntilHit && !e.clan && !e.carriesKey && !e.isMithrilCarrier && !e.isShrineLeader && !this.isHeroAlly(e) && !e.fallen
      && e.kind !== 'deer' && e.kind !== 'dummy' && e.kind !== 'statue' && (!e.guaranteedDrop || !!e.eliteMod));
    const old = open.find((e) => e.eliteMod) ?? open.find((e) => e.kind === RARES[id].kind) ?? open[Math.floor(Math.random() * open.length)];
    if (old) this.makeRare(id, old);
  }

  /** Bir canavarı adlı düşmana çevirir. */
  makeRare(id: RareId, old: Enemy): Enemy {
    const depth = this.state.floor.depth, en = createEnemyForDepth(RARES[id].kind, depth, this.state.nextEntityId++, old.x, old.y);
    en.rare = id;
    en.name = RARES[id].name;
    en.state = old.state;
    en.allyGroup = old.allyGroup;
    en.xpValue = Math.round(en.xpValue * 2);
    const prize = rollQualityEquipmentDrop(depth, this.state.nextEntityId++);
    if (id === 'dipsiz') en.swallowed = [prize];
    else en.guaranteedDrop = prize;
    this.state.enemies = this.state.enemies.map((e) => (e.id === old.id ? en : e));
    (this.state.rares ??= []).push(id);
    return en;
  }

  /** Harun ilk kez düşünce: gövde dağılır, kafatası yuvarlanıp kaçar. */
  private harunFalls(en: Enemy): boolean {
    if (en.rareSpent || this.isHeroAlly(en) || this.getTile(en.x, en.y) === Tile.Chasm) return false;
    const x = en.x, y = en.y;
    en.rareSpent = true;
    en.skullTurns = SKULL_TURNS + 1;
    en.hp = 1;
    en.prot = 0;
    en.state = 'hunting';
    en.charging = false;
    en.burnTurns = en.bleedTurns = en.poisonTurns = en.stunTurns = en.frozenTurns = en.pinTurns = en.blindTurns = 0;
    en.webbed = en.mood = undefined;
    for (let i = 0; i < 2; i++) this.stepAway(en); // hemen peşine düşen son anda yetişir
    this.emit({ type: 'harun_skull', phase: 'hero', x, y, targetX: en.x, targetY: en.y, actorId: en.id, facing: en.facing ?? 1 });
    this.addLog('Harun dağıldı ama kafatası yuvarlanıp kaçıyor! Toplanmadan ez.', 'warn');
    return true;
  }

  private skullTurn(en: Enemy): void {
    en.sawHeroLastTurn = false;
    // Bir tur yuvarlanır, bir tur sendeler: koşan yetişebilsin
    if (--en.skullTurns! > 0) { if (en.skullTurns! % 2) this.stepAway(en); return; }
    en.skullTurns = undefined;
    en.hp = Math.max(1, Math.round(en.maxHp * SKULL_BACK));
    en.lastSeenX = this.state.hero.x;
    en.lastSeenY = this.state.hero.y;
    this.emit({ type: 'harun_rise', phase: 'enemy', x: en.x, y: en.y, actorId: en.id });
    this.addLog('Harun\'un kemikleri yeniden toplandı! Bu, son canı.', 'danger');
  }

  /** Dipsiz: önce yerdeki eşya, sonra sen. Yutunca bir tur çiğner. */
  private gulpTurn(en: Enemy, d: number): boolean {
    if (en.skillCd) {
      en.skillCd--;
      en.sawHeroLastTurn = false;
      return true;
    }
    const food = (it: Item) => it.kind !== 'chest' && it.kind !== 'key' && it.x !== undefined && it.y !== undefined;
    const here = this.state.groundItems.find((it) => food(it) && it.x === en.x && it.y === en.y);
    if (here) {
      this.state.groundItems = this.state.groundItems.filter((it) => it.id !== here.id);
      (en.swallowed ??= []).push(here);
      en.skillCd = 1;
      en.sawHeroLastTurn = false;
      if (this.isVisible(en.x, en.y)) {
        this.emit({ type: 'dipsiz_gulp', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, itemVisual: here.visual, itemQuality: here.quality });
        this.addLog(`Dipsiz ${this.getItemDisplayName(here)} yuttu ve çiğniyor.`, 'warn');
      }
      return true;
    }
    const gap = (it: Item) => Math.max(Math.abs(it.x! - en.x), Math.abs(it.y! - en.y)), reach = d <= 1 ? 2 : 7;
    const bait = this.state.groundItems.filter((it) => food(it) && gap(it) <= reach && !this.getEnemyAt(it.x!, it.y!) && (it.x !== this.state.hero.x || it.y !== this.state.hero.y) && hasLineOfSight(this.state.floor, en.x, en.y, it.x!, it.y!))
      .sort((a, b) => gap(a) - gap(b))[0];
    if (!bait) return false;
    const x = en.x, y = en.y;
    this.moveEnemyOneStepToward(en, bait.x!, bait.y!);
    return en.x !== x || en.y !== y;
  }

  private spillBelly(en: Enemy): void {
    const load = en.swallowed ?? [];
    if (!load.length) return;
    en.swallowed = undefined;
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, 0]].map(([ox, oy]) => this.firmSpot(en.x + ox, en.y + oy))
      .filter((p, i, all) => (i === 8 || ((p.x !== this.state.hero.x || p.y !== this.state.hero.y) && isWalkableTile(this.getTile(p.x, p.y)) && this.getTile(p.x, p.y) !== Tile.DoorClosed)) && all.findIndex((q) => q.x === p.x && q.y === p.y) === i);
    load.forEach((it, i) => {
      it.x = en.x;
      it.y = en.y;
      this.state.groundItems.push(it);
      const p = spots[i % spots.length];
      this.flingItem(it, p.x, p.y, 'air', { id: en.id, how: 'belly' });
    });
    this.addLog(`Dipsiz'in karnından ${load.length} eşya saçıldı.`, 'good');
  }

  /** Kel Rıza'nın soluğu miğferi, yoksa zırhı söker; lanetli eşya yerinden oynamaz. */
  private blowOffGear(en: Enemy, dx: number, dy: number): void {
    const h = this.state.hero;
    for (const slot of ['head', 'body'] as const) {
      const id = h.equipment[slot], it = id === null ? null : this.getItemById(id);
      if (!it || it.cursed) continue;
      h.equipment[slot] = null;
      h.inventory = h.inventory.filter((q) => q.id !== it.id);
      it.x = h.x;
      it.y = h.y;
      this.state.groundItems.push(it);
      let x = h.x, y = h.y;
      for (let i = 0; i < 3 && this.canPassStep(x, y, x + dx, y + dy) && this.getTile(x + dx, y + dy) !== Tile.DoorClosed; i++) { x += dx; y += dy; }
      const spot = this.firmSpot(x, y);
      this.flingItem(it, spot.x, spot.y, 'air', { id: en.id, how: 'gust' });
      this.recalcDerivedVitals(false);
      this.addLog(`Kel Rıza'nın soluğu ${this.getItemDisplayName(it)} eşyanı üstünden uçurdu!`, 'danger');
      return;
    }
  }

  /** Suskun Derviş'in çevresi: söz de ses de yok. */
  hushed(x: number, y: number): boolean {
    return this.state.enemies.some((e) => e.rare === 'suskun' && e.hp > 0 && !this.isHeroAlly(e) && Math.max(Math.abs(e.x - x), Math.abs(e.y - y)) <= HUSH_RADIUS);
  }

  /** Dün: son üç turunu tutar; canı azalınca kendini ve kahramanı o ana döndürür. */
  private dunTurn(en: Enemy): boolean {
    const h = this.state.hero, past = (en.past ??= []), then = past[past.length - 1], mine = h.timeHistory?.[h.timeHistory.length - 1];
    if (!en.rareSpent && en.hp <= en.maxHp * 0.35 && past.length >= 3 && then && mine && this.isVisible(en.x, en.y) && !this.isHeroAlly(en)) {
      en.rareSpent = true;
      const fromX = en.x, fromY = en.y, hx = h.x, hy = h.y;
      en.hp = then.hp;
      const free = (x: number, y: number) => isWalkableTile(this.getTile(x, y)) && !this.state.enemies.some((o) => o.id !== en.id && o.hp > 0 && o.x === x && o.y === y);
      if (free(mine.x, mine.y) && !h.falling && (mine.x !== then.x || mine.y !== then.y)) { h.x = mine.x; h.y = mine.y; }
      if (free(then.x, then.y) && (then.x !== h.x || then.y !== h.y)) { en.x = then.x; en.y = then.y; }
      else if (en.x === h.x && en.y === h.y) { h.x = hx; h.y = hy; }
      h.hp = Math.max(1, Math.min(h.maxHp, mine.hp));
      h.mp = Math.min(this.getEffectiveMaxMp(), mine.mp);
      h.rootTurns = 0;
      h.webbed = undefined;
      en.burnTurns = en.bleedTurns = en.poisonTurns = 0;
      past.length = 0;
      this.refreshVisionAndEchoes();
      this.emit({ type: 'dun_rewind', phase: 'enemy', x: en.x, y: en.y, fromX, fromY, actorId: en.id, areaTiles: [{ x: hx, y: hy }, { x: h.x, y: h.y }] });
      this.addLog('Dün geri döndü: ikiniz de üç tur öncesine sarıldınız.', 'memory');
      return true;
    }
    past.unshift({ x: en.x, y: en.y, hp: en.hp });
    if (past.length > 3) past.length = 3;
    return false;
  }

  // =========================================================================
  // KÖRÜKÇÜ · MIKNATISLI ÖRS · GÜMÜŞ ÖRÜCÜ · MERMER BAKİRE
  // Hepsinde true: turunu harcadı.
  // =========================================================================
  private faceHero(en: Enemy): void {
    if (this.state.hero.x !== en.x) en.facing = this.state.hero.x > en.x ? 1 : -1;
  }

  /** Kahramanı bir yöne birkaç kare sürükler: duvara çarpar, boşluğa düşer, canavara gelince durur. Kaç kare gittiğini söyler. */
  private flingHero(by: Enemy, way: () => [number, number] | null, steps: number, slam: boolean): number {
    const h = this.state.hero, fromX = h.x, fromY = h.y;
    let into: 'wall' | 'pit' | undefined, n = 0, dx = 0, dy = 0;
    while (n < steps && !into) {
      const go = way();
      if (!go) break;
      [dx, dy] = go;
      const x = h.x + dx, y = h.y + dy;
      if (this.getEnemyAt(x, y) || this.getItemAt(x, y)?.kind === 'chest') break;
      if (this.getTile(x, y) === Tile.Chasm && !this.isFloating()) into = 'pit';
      else if (!this.canPassStep(h.x, h.y, x, y) || this.getTile(x, y) === Tile.DoorClosed) { if (slam) into = 'wall'; break; }
      h.x = x;
      h.y = y;
      n++;
      if (this.getTile(x, y) === Tile.Grass) this.setTile(x, y, Tile.GrassTrampled);
      if (this.webAt(x, y)) break;
    }
    if (!n && !into) return 0;
    if (n) h.rootTurns = 0;
    this.emit({
      type: 'hero_shoved', phase: 'enemy', x: into === 'wall' ? h.x + dx : h.x, y: into === 'wall' ? h.y + dy : h.y, fromX, fromY,
      targetX: h.x, targetY: h.y, actorId: by.id, enemyKind: by.kind, into, value: n,
    });
    if (n) this.refreshVisionAndEchoes();
    if (into !== 'pit' && this.webAt(h.x, h.y)) this.webHero(0);
    if (into === 'wall') {
      this.addLog(`Sırtın duvara çarptı (-${SLAM_DMG} Can).`, 'danger');
      this.applyRawHpLoss(SLAM_DMG, 'Çarpma', false);
    }
    return n;
  }

  /** İki nokta arasındaki sekiz yönden en yakını */
  private wayTo(ax: number, ay: number, bx: number, by: number): [number, number] {
    const a = Math.round(Math.atan2(by - ay, bx - ax) / (Math.PI / 4)) * (Math.PI / 4);
    return [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
  }

  /** Körükçü: bir tur şişirir, sonraki tur önündeki dört kareye alevli soluk. Yükü ağır olan az savrulur. */
  private bellowsTurn(en: Enemy, sees: boolean, d: number): boolean {
    const h = this.state.hero;
    if (en.skillCd) en.skillCd--;
    if (en.charging) {
      en.charging = false;
      en.skillCd = 3;
      this.faceHero(en);
      const hit = sees && d <= 4 && h.invisibleTurns <= 0 && this.hasClearShotTilePath(en.x, en.y, h.x, h.y);
      const goal = hit ? { x: h.x, y: h.y } : { x: en.x + (en.facing ?? 1) * 3, y: en.y };
      const [dx, dy] = this.wayTo(en.x, en.y, goal.x, goal.y), tiles: Point[] = [];
      for (let i = 1; i <= 4; i++) {
        const x = en.x + dx * i, y = en.y + dy * i;
        if (!this.canPassStep(x - dx, y - dy, x, y)) break;
        tiles.push({ x, y });
      }
      this.emit({ type: 'bellows_gust', phase: 'enemy', x: goal.x, y: goal.y, fromX: en.x, fromY: en.y, actorId: en.id, areaTiles: tiles });
      if (!hit) { this.addLog('Körükçü boşa üfledi.', 'good'); }
      else {
        this.applyMagicDamageToHero(en.dmg, 'fire', 'Körükçünün soluğu', en);
        if (this.state.alive) {
          const [px, py] = this.wayTo(en.x, en.y, h.x, h.y), load = this.getHeroStats().weight;
          const n = h.golemForm || this.hasPerk('steady') ? 0 : this.flingHero(en, () => [px, py], load >= 16 ? 1 : load >= 8 ? 2 : 3, true);
          this.addLog(n ? `Körükçü seni ${n} kare savurdu.` : 'Körükçünün soluğu seni yerinden oynatamadı.', n ? 'warn' : 'good');
          if (en.rare === 'kel_riza' && !h.golemForm) this.blowOffGear(en, px, py);
        }
      }
      // Soluğun önündeki canavarlar da geriye kayar
      for (const o of [...this.state.enemies]) if (o.id !== en.id && o.hp > 0 && !o.isBoss && tiles.some((p) => p.x === o.x && p.y === o.y)) this.shove(o, dx, dy, 1);
      for (const p of tiles.slice(0, 2)) if (!isWaterMaterial(this.getTile(p.x, p.y))) this.addOrRefreshHazard(p.x, p.y, 'fire', 2, { fresh: true });
      return true;
    }
    if (en.torn || !sees || h.invisibleTurns > 0 || en.skillCd || d > 3 || !this.hasClearShotTilePath(en.x, en.y, h.x, h.y)) return false;
    en.charging = true;
    this.faceHero(en);
    this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, text: '!' });
    this.addLog('Körükçü körüğünü şişiriyor. Del ya da arkana dikkat et!', 'warn');
    this.emitTipOnce('gust');
    return true;
  }

  private burstBellows(en: Enemy): void {
    en.charging = false;
    en.torn = true;
    this.applyControl(en, 'stun', 2);
    this.emit({ type: 'bellows_burst', phase: 'hero', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind });
    this.addLog('Körük patladı! Körükçü kendi alevinde sersemledi.', 'good');
    this.addOrRefreshHazard(en.x, en.y, 'fire', 3);
  }

  /** Kuşanılan metal zırhın ve silahın toplam yükü */
  private metalLoad(): number {
    return this.getEquippedItems().reduce((s, it) => s + metalWeight(it), 0);
  }

  private heatAnvil(en: Enemy): void {
    const cold = !(en.hotTurns ?? 0);
    en.hotTurns = HOT_TURNS;
    en.charging = false;
    if (!cold || !this.isVisible(en.x, en.y)) return;
    this.emit({ type: 'magnet_dead', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind });
    this.addLog('Örs kızdı: mıknatısı öldü, gövdesi yumuşadı.', 'good');
  }

  /** Mıknatıslı Örs: vınlar, sonraki tur üstündeki metale göre çeker. Yürüyüşü ağırdır. */
  private anvilTurn(en: Enemy, sees: boolean, d: number): boolean {
    const h = this.state.hero;
    if ((en.burnTurns ?? 0) > 0 || this.heatAt(en.x, en.y) === 2) this.heatAnvil(en);
    else if (en.hotTurns && --en.hotTurns <= 0 && this.isVisible(en.x, en.y)) this.addLog('Örs soğudu, yeniden vınlıyor.', 'warn');
    if (en.skillCd) en.skillCd--;
    const load = this.metalLoad(), n = MAGNET_STEPS.filter((w) => load >= w).length;
    const reach = !en.hotTurns && sees && h.invisibleTurns <= 0 && d >= 2 && d <= 4 && this.hasClearShotTilePath(en.x, en.y, h.x, h.y);
    if (en.charging) {
      en.charging = false;
      en.skillCd = 3;
      if (!reach || !n) return true;
      if (h.golemForm || this.hasPerk('steady')) {
        this.addLog('Örs seni çekmeye çalıştı ama yerinden oynatamadı.', 'good');
        return true;
      }
      this.emit({ type: 'magnet_pull', phase: 'enemy', x: h.x, y: h.y, fromX: en.x, fromY: en.y, actorId: en.id, value: n });
      const went = this.flingHero(en, () => (this.heroDist(en) > 1 ? this.wayTo(h.x, h.y, en.x, en.y) : null), n, false);
      this.addLog(went ? `Örs, üstündeki metalden tutup seni ${went} kare çekti.` : 'Örs seni çekti ama önün kapalıydı.', went ? 'danger' : 'good');
      return true;
    }
    if (reach && n && !en.skillCd) {
      en.charging = true;
      this.faceHero(en);
      this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, text: '!' });
      this.addLog('Örs vınlamaya başladı, üstündeki metal titriyor.', 'warn');
      this.emitTipOnce('magnet');
      return true;
    }
    en.moveCounter = (en.moveCounter ?? 0) + 1;
    return d > 1 && en.moveCounter % 2 === 1;
  }

  /** Atılan metal, hedefin üç kare yakınındaki örse döner. */
  private lodeFor(x: number, y: number, aimed?: Enemy): Enemy | undefined {
    const h = this.state.hero, gap = (e: Enemy) => Math.max(Math.abs(e.x - x), Math.abs(e.y - y));
    if (aimed?.kind === 'lode_anvil') return undefined;
    const lode = this.state.enemies
      .filter((e) => e.kind === 'lode_anvil' && e.hp > 0 && !e.hotTurns && !this.isHeroAlly(e) && gap(e) <= 3 && hasLineOfSight(this.state.floor, x, y, e.x, e.y) && hasLineOfSight(this.state.floor, h.x, h.y, e.x, e.y))
      .sort((a, b) => gap(a) - gap(b))[0];
    if (!lode) return undefined;
    this.emit({ type: 'magnet_catch', phase: 'hero', x: lode.x, y: lode.y, fromX: h.x, fromY: h.y, targetX: x, targetY: y, actorId: lode.id });
    this.addLog('Metal havada yön değiştirip örse yapıştı!', 'warn');
    return lode;
  }

  /** Kahramanın yüzü ona dönük mü? Resimde hangi yana bakıyorsa o yan; tam üstü ve altı da görülür. */
  private gazedAt(en: Enemy): boolean {
    const side = Math.sign(en.x - this.state.hero.x);
    return this.isVisible(en.x, en.y) && (side === 0 || side === (this.state.hero.facing ?? 1));
  }

  /** Mermer Bakire: bakılırken taş. Bakış dönünce ya da vuruşun kıymığı göz kırptırınca iki kare gelir ya da vurur. */
  private maidenTurn(en: Enemy, d: number): boolean {
    const h = this.state.hero, seen = this.gazedAt(en), blinked = !!en.blinked;
    en.blinked = undefined;
    if (seen && !blinked) {
      const first = !(en.stoneTurns ?? 0);
      en.stoneTurns = (en.stoneTurns ?? 0) + 1;
      if (first && en.state === 'hunting') {
        this.emit({ type: 'maiden_freeze', phase: 'enemy', x: en.x, y: en.y, actorId: en.id });
        this.emitTipOnce('gaze');
      }
      return true;
    }
    if (en.state !== 'hunting') { en.stoneTurns = 1; return true; } // avı yokken heykeldir
    en.stoneTurns = 0;
    if (h.invisibleTurns > 0) return false;
    if (d <= 1) {
      this.faceHero(en);
      this.applyPhysicalDamageToHero(Math.round(en.dmg * (seen ? 1 : 1.3)), en.dmgType, seen ? en.name : `${en.name} (Arkandan)`, false, en);
      return true;
    }
    if (en.x === en.lastSeenX && en.y === en.lastSeenY) return false;
    for (let i = 0; i < 2 && en.hp > 0 && this.heroDist(en) > 1; i++) this.moveEnemyOneStepToward(en, en.lastSeenX, en.lastSeenY);
    return true;
  }

  webAt(x: number, y: number): boolean {
    return (this.state.floor.webs ?? []).some((w) => w.x === x && w.y === y);
  }

  private dropWeb(x: number, y: number): void {
    this.state.floor.webs = (this.state.floor.webs ?? []).filter((w) => w.x !== x || w.y !== y);
  }

  /** Ağ suya, kapıya, merdivene ve aleve tutunmaz. */
  private webHolds(x: number, y: number): boolean {
    const t = this.getTile(x, y);
    return isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.StairsDown && t !== Tile.Lava && !isWaterMaterial(t) && this.getHazardAt(x, y)?.kind !== 'fire';
  }

  private spinWeb(x: number, y: number): boolean {
    const f = this.state.floor;
    if (!this.webHolds(x, y) || this.webAt(x, y)) return false;
    (f.webs ??= []).push({ x, y });
    if (f.webs.length > 16) f.webs.shift();
    return true;
  }

  /** Ağa takıldın. own: kendi adımınla (o tur da sayılır) */
  private webHero(own: 0 | 1): void {
    const h = this.state.hero;
    this.dropWeb(h.x, h.y);
    if (this.isFloating() || h.golemForm) return;
    const sharp = this.getHeroStats().dmgType === 'slash' && !!this.getItemById(h.equipment.weapon);
    h.rootTurns = Math.max(h.rootTurns ?? 0, (sharp ? 1 : 2) + own);
    h.webbed = true;
    this.emit({ type: 'web_catch', phase: own ? 'hero' : 'enemy', target: 'hero', x: h.x, y: h.y });
    this.addLog(sharp ? 'Ağa takıldın! Kesip bir turda çıkarsın.' : 'Ağa takıldın! İki tur yürüyemezsin.', 'danger');
    this.emitTipOnce('web');
    // Ağın titremesini örücüler duyar
    for (const o of this.state.enemies) {
      if (o.kind !== 'silver_weaver' || o.hp <= 0 || this.isHeroAlly(o) || Math.hypot(o.x - h.x, o.y - h.y) > 10) continue;
      o.state = 'hunting';
      o.moveCounter = 3; // üç tur boyunca avın üstüne gider
      o.lastSeenX = h.x;
      o.lastSeenY = h.y;
    }
  }

  private snagEnemy(en: Enemy): void {
    if (en.kind === 'silver_weaver' || !this.webAt(en.x, en.y)) return;
    this.dropWeb(en.x, en.y);
    if (en.isBoss || (en.str ?? KIND_SPECS[en.kind].str) >= 9) return; // iri olan yırtıp geçer
    en.pinTurns = Math.max(en.pinTurns ?? 0, 3);
    en.webbed = true;
    en.sawHeroLastTurn = false;
    if (!this.isVisible(en.x, en.y)) return;
    this.emit({ type: 'web_catch', phase: 'enemy', target: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind });
    this.addLog(`${en.name} ağa takıldı!`, 'good');
  }

  /** Ağın ucuna değen alev birbirine bağlı bütün ağı yakar. */
  private burnWebs(): void {
    const f = this.state.floor;
    if (!f.webs?.length) return;
    const lit: Point[] = [], hot = (p: Point) => this.heatAt(p.x, p.y) === 2 || f.hazards.some((z) => z.kind === 'fire' && Math.abs(z.x - p.x) + Math.abs(z.y - p.y) === 1);
    let edge: Point[] = f.webs.filter(hot);
    while (edge.length) {
      lit.push(...edge);
      f.webs = f.webs.filter((w) => !edge.includes(w));
      edge = f.webs.filter((w) => edge.some((p) => Math.max(Math.abs(p.x - w.x), Math.abs(p.y - w.y)) === 1));
    }
    if (!lit.length) return;
    for (const p of lit) this.addOrRefreshHazard(p.x, p.y, 'fire', 1);
    if (lit.some((p) => this.isVisible(p.x, p.y))) {
      this.emit({ type: 'web_burn', phase: 'enemy', x: lit[0].x, y: lit[0].y, areaTiles: lit });
      this.addLog('Ağ bir anda alev aldı!', 'good');
    }
  }

  /** Gümüş Örücü: durduğun kareye ağ atar, takılırsan koşup ısırır. Dibine girene ağ bırakıp sıçrar. */
  private weaverTurn(en: Enemy, sees: boolean, d: number): boolean {
    const h = this.state.hero, hidden = h.invisibleTurns > 0, stuck = (h.rootTurns ?? 0) > 0 || (en.moveCounter ?? 0) > 0;
    if (en.moveCounter) en.moveCounter--;
    if (en.skillCd) en.skillCd--;
    if (en.clanCd) en.clanCd--;
    if (en.charging && en.aimTargetX !== undefined && en.aimTargetY !== undefined) {
      const x = en.aimTargetX, y = en.aimTargetY;
      en.charging = false;
      en.aimTargetX = en.aimTargetY = undefined;
      en.skillCd = 3;
      if (!this.hasClearShotTilePath(en.x, en.y, x, y)) return true;
      const spun = this.webAt(x, y) || this.spinWeb(x, y);
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].sort(() => Math.random() - 0.5).map(([ox, oy]) => ({ x: x + ox, y: y + oy }))
        .find((p) => !this.getEnemyAt(p.x, p.y) && (p.x !== h.x || p.y !== h.y) && this.canPassStep(x, y, p.x, p.y) && this.spinWeb(p.x, p.y));
      this.emit({ type: 'web_shot', phase: 'enemy', x, y, fromX: en.x, fromY: en.y, actorId: en.id, areaTiles: side ? [{ x, y }, side] : [{ x, y }] });
      const foe = this.getEnemyAt(x, y);
      if (spun && h.x === x && h.y === y && !hidden) this.webHero(0);
      else if (spun && foe) this.snagEnemy(foe);
      return true;
    }
    en.charging = false;
    if (!sees || hidden || (!stuck && (!this.webHolds(h.x, h.y) || this.isFloating() || h.golemForm))) return false; // ağ işe yaramıyorsa düpedüz saldırır
    this.faceHero(en);
    if (stuck) {
      // Av takıldı: iki adım birden, sonra ısırık
      for (let i = 0; i < 2 && this.heroDist(en) > 1; i++) this.moveEnemyOneStepToward(en, h.x, h.y);
      const held = (h.rootTurns ?? 0) > 0;
      if (d <= 1) this.applyPhysicalDamageToHero(Math.round(en.dmg * (held ? 1.5 : 1)), en.dmgType, held ? `${en.name} (Ağda)` : en.name, false, en);
      return true;
    }
    if (d <= 1 && !en.clanCd && (en.pinTurns ?? 0) <= 0) {
      const x = en.x, y = en.y;
      if (this.stepAway(en)) {
        en.clanCd = 4;
        if (this.heroDist(en) < 3) this.stepAway(en);
        this.spinWeb(x, y);
        return true;
      }
    }
    if (d >= 2 && d <= 4 && !en.skillCd && this.hasClearShotTilePath(en.x, en.y, h.x, h.y)) {
      en.charging = true;
      en.aimTargetX = h.x;
      en.aimTargetY = h.y;
      this.emit({ type: 'telegraph', phase: 'enemy', x: en.x, y: en.y, actorId: en.id, enemyKind: en.kind, text: '!' });
      this.addLog('Gümüş Örücü ağını hazırladı. Kareni değiştir!', 'warn');
      return true;
    }
    return d === 2 || d === 3; // takılmanı bekler
  }

  private heroDist(p: Point): number {
    return Math.max(Math.abs(p.x - this.state.hero.x), Math.abs(p.y - this.state.hero.y));
  }

  /** Birbirini tanıyanlar: aynı tür, aynı oda, aynı klan ya da birlikte gezen türler */
  private areMates(a: Enemy, b: Enemy): boolean {
    const travel = (p: Enemy, q: Enemy) => !!ENEMY_PACKS[p.kind]?.some((g) => g.includes(q.kind));
    return a.kind === b.kind || (!!a.allyGroup && a.allyGroup === b.allyGroup) || (!!a.clan && a.clan === b.clan) || travel(a, b) || travel(b, a);
  }

  /** Ölümü gören arkadaşları korkar ya da öfkelenir; ölümsüz, taş ve balçık umursamaz. */
  private grieve(dead: Enemy): void {
    if (dead.kind === 'dummy' || this.quietKill) return;
    const h = this.state.hero;
    for (const m of this.state.enemies) {
      const mood = KIND_SPECS[m.kind].temper;
      if (!mood || m.grieved || m.hp <= 0 || m.isBoss || m.passiveUntilHit || m.state === 'sleeping' || this.isHeroAlly(m) || (m.frozenTurns ?? 0) > 0) continue;
      if (Math.hypot(m.x - dead.x, m.y - dead.y) > 6 || !this.areMates(dead, m) || !hasLineOfSight(this.state.floor, dead.x, dead.y, m.x, m.y)) continue;
      m.grieved = m.moodShock = true;
      m.mood = mood;
      m.moodTurns = mood === 'fear' ? 3 : 4;
      m.charging = false;
      m.aimTargetX = m.aimTargetY = m.eating = m.searchTurns = m.pendingSpell = undefined;
      m.retreatTurns = 0;
      if (h.invisibleTurns <= 0) {
        m.state = 'hunting';
        m.lastSeenX = h.x;
        m.lastSeenY = h.y;
      }
      if (mood === 'rage' && m.prot > 0) {
        // Kendini korumaz: koruması öfke bitince geri gelir
        m.sunderAmt = ((m.sunderTurns ?? 0) > 0 ? m.sunderAmt ?? 0 : 0) + m.prot;
        m.sunderTurns = 6;
        m.prot = 0;
      }
      if (!this.isVisible(m.x, m.y)) continue;
      this.emit({ type: 'enemy_mood', phase: 'enemy', x: m.x, y: m.y, targetX: dead.x, targetY: dead.y, actorId: m.id, enemyKind: m.kind, mood });
      this.addLog(mood === 'fear' ? `${m.name} arkadaşının ölümünü görüp korktu.` : `${m.name} arkadaşının ölümüyle öfkelendi!`, mood === 'fear' ? 'good' : 'danger');
      this.emitTipOnce('mood');
    }
  }

  /** İlk tur irkilir ya da böğürür. Sonra korkan kaçar, öfkeli bir adım fazla koşar. */
  private moodStep(enemy: Enemy): boolean {
    if (!enemy.mood) return false;
    const h = this.state.hero;
    if (enemy.moodShock) {
      enemy.moodShock = undefined;
      if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
      return true;
    }
    if ((enemy.moodTurns ?? 0) <= 0) { enemy.mood = undefined; return false; }
    enemy.moodTurns!--;
    if (enemy.mood === 'rage') { enemy.rushSteps = 1; return false; }
    enemy.charging = false;
    if (!this.stepAway(enemy)) { enemy.mood = undefined; return false; } // köşeye sıkışan ısırır
    if (enemy.kind === 'crypt_bat') this.stepAway(enemy);
    enemy.sawHeroLastTurn = false;
    for (const o of this.state.enemies) {
      if (o.state !== 'sleeping' || o.passiveUntilHit || o.kind === 'deer' || o.kind === 'dummy' || Math.hypot(o.x - enemy.x, o.y - enemy.y) > 2.3) continue;
      o.state = 'hunting';
      o.lastSeenX = h.x;
      o.lastSeenY = h.y;
      if (!this.isVisible(o.x, o.y)) continue;
      this.emit({ type: 'enemy_alert', phase: 'enemy', x: o.x, y: o.y, actorId: o.id, enemyKind: o.kind });
      this.addLog(`Kaçan ${enemy.name}, ${o.name} canavarını uyandırdı!`, 'warn');
    }
    return true;
  }

  /** Sürü avcısı bir adım ötede dolanıp arkadaşının yerini almasını bekler, sonra birlikte atılırlar. Vurulursa ya da dört tur geçerse beklemez. */
  private packStalk(enemy: Enemy): boolean {
    const h = this.state.hero, d = this.heroDist(enemy), ring = enemy.kind === 'cinder_hound' ? 4 : 2;
    if (!KIND_SPECS[enemy.kind].pack || enemy.mood || h.invisibleTurns > 0 || d < 2 || d > ring || (enemy.stalkTurns ?? 0) >= 4 || enemy.hp < (enemy.stalkHp ?? 0)) return false;
    const mates = this.state.enemies.filter((o) => o.id !== enemy.id && o.hp > 0 && o.state === 'hunting' && KIND_SPECS[o.kind].pack && o.mood !== 'fear' && !this.isHeroAlly(o) && this.areMates(enemy, o) && !((o.stunTurns ?? 0) > 0) && !((o.frozenTurns ?? 0) > 0));
    if (mates.some((o) => this.heroDist(o) <= 1) || !mates.some((o) => this.heroDist(o) > ring && this.heroDist(o) <= ring + 5)) return false;
    enemy.stalkTurns = (enemy.stalkTurns ?? 0) + 1;
    enemy.stalkHp = enemy.hp;
    enemy.stalking = true;
    // Aynı uzaklıkta, arkadaşlarının karşısına doğru kayar
    const away = (x: number, y: number) => mates.reduce((s, o) => s + (x - h.x) * Math.sign(o.x - h.x) + (y - h.y) * Math.sign(o.y - h.y), 0);
    const spots: Point[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const p = { x: enemy.x + dx, y: enemy.y + dy };
      if ((dx || dy) && this.heroDist(p) === d && away(p.x, p.y) < away(enemy.x, enemy.y) && hasLineOfSight(this.state.floor, p.x, p.y, h.x, h.y)) spots.push(p);
    }
    spots.sort((a, b) => away(a.x, a.y) - away(b.x, b.y)).some((p) => this.tryMoveEnemy(enemy, p.x, p.y));
    if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
    if (enemy.stalkTurns === 1 && this.isVisible(enemy.x, enemy.y)) {
      this.emit({ type: 'pack_stalk', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind });
      this.emitTipOnce('pack');
    }
    return true;
  }

  /** 2: alevin içi, 1: yanı, 0: uzağı. Yanan kamp ateşi de sayılır. */
  private heatAt(x: number, y: number): number {
    const f = this.state.floor;
    let k = 0;
    for (const z of f.hazards ?? []) {
      if (z.kind !== 'fire') continue;
      const d = Math.max(Math.abs(z.x - x), Math.abs(z.y - y));
      if (d === 0) return 2;
      if (d === 1) k = 1;
    }
    if (!k && (f.roomProps ?? []).some((p) => p.kind === 'campfire' && !p.used && Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) <= 1)) k = 1;
    return k;
  }

  /** Yanı başında ateş yanan hayvan vurmayı bırakıp uzaklaşır; çıkış yoksa ya da alıştıysa kalır. */
  private shrinkFromFire(enemy: Enemy): boolean {
    if (!dreadsFire(enemy.kind) || (enemy.fireNerve ?? 0) >= FIRE_NERVE) return false;
    const now = this.heatAt(enemy.x, enemy.y);
    if (now === 0) return false;
    const steps: Array<[number, number, number]> = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = enemy.x + dx, y = enemy.y + dy, heat = this.heatAt(x, y);
      if ((dx || dy) && heat < now) steps.push([x, y, heat * 10 + Math.hypot(x - this.state.hero.x, y - this.state.hero.y)]);
    }
    if (!steps.sort((a, b) => a[2] - b[2]).some(([x, y]) => this.tryMoveEnemy(enemy, x, y))) return false;
    this.dreadFire(enemy);
    return true;
  }

  private dreadFire(enemy: Enemy): void {
    const first = !enemy.fireNerve;
    enemy.fireNerve = (enemy.fireNerve ?? 0) + 1;
    enemy.cowed = true;
    enemy.charging = false;
    if (!first || !this.isVisible(enemy.x, enemy.y)) return;
    this.emit({ type: 'fire_dread', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind });
    this.addLog(`${enemy.name} ateşten çekindi.`, 'good');
    this.emitTipOnce('dread');
  }

  /** Ateş yolunu kestiyse karşısında dolanır. false: yanından geçip yaklaşabildi. */
  private waitOutFire(enemy: Enemy, fromX: number, fromY: number): boolean {
    if (this.heroDist(enemy) < this.heroDist({ x: fromX, y: fromY })) { enemy.cowed = undefined; return false; }
    const h = this.state.hero, spots: Point[] = [], moved = enemy.x !== fromX || enemy.y !== fromY;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const p = { x: enemy.x + dx, y: enemy.y + dy }, d = this.heroDist(p);
      if ((dx || dy) && d >= 2 && d <= 5 && this.heatAt(p.x, p.y) === 0) spots.push(p);
    }
    const to = spots[Math.floor(Math.random() * spots.length)];
    if (to && !moved && Math.random() < 0.7) this.tryMoveEnemy(enemy, to.x, to.y);
    if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
    enemy.stuckTurns = 0;
    this.dreadFire(enemy);
    return true;
  }

  /** Tutuşan hayvan can havliyle suya, su yoksa uzağa koşar; geçtiği çimeni de tutuşturabilir. Art arda tutuşmada yeniden paniklemez. */
  private burnPanic(enemy: Enemy): boolean {
    if ((enemy.burnTurns ?? 0) <= 0 || KIND_SPECS[enemy.kind].family !== 'beast') return false;
    const since = this.state.turn - (enemy.panicAt ?? -99), f = this.state.floor;
    if (since >= 2 && since < 14) return false;
    const pools: Point[] = [];
    for (let y = enemy.y - 6; y <= enemy.y + 6; y++) for (let x = enemy.x - 6; x <= enemy.x + 6; x++) {
      if (x >= 0 && y >= 0 && x < f.width && y < f.height && isWaterMaterial(this.getTile(x, y)) && isWalkableTile(this.getTile(x, y)) && !this.getEnemyAt(x, y)) pools.push({ x, y });
    }
    const gap = (p: Point) => Math.hypot(p.x - enemy.x, p.y - enemy.y);
    const pool = pools.sort((a, b) => gap(a) - gap(b)).slice(0, 4).find((p) => { const n = findPath(f, enemy.x, enemy.y, p.x, p.y, (x, y) => this.heroDist({ x, y }) === 0, true).length; return n > 0 && n <= 9; });
    if (!pool && enemy.kind === 'deer') return false; // geyik zaten kaçıyor
    const x0 = enemy.x, y0 = enemy.y;
    for (let i = 0; i < 2 && enemy.hp > 0; i++) {
      const x = enemy.x, y = enemy.y;
      if (pool) this.moveEnemyOneStepToward(enemy, pool.x, pool.y);
      else if (!this.stepAway(enemy)) this.tryMoveEnemy(enemy, x + randInt(-1, 1), y + randInt(-1, 1));
      if (enemy.x === x && enemy.y === y) break;
      if (isFlammableMaterial(this.getTile(x, y)) && Math.random() < 0.4) this.addOrRefreshHazard(x, y, 'fire', getTileMaterial(this.getTile(x, y)).burnDuration ?? 3);
      if (isWaterMaterial(this.getTile(enemy.x, enemy.y))) break;
    }
    if (enemy.x === x0 && enemy.y === y0) return false;
    if (since >= 14) {
      enemy.panicAt = this.state.turn;
      if (this.isVisible(x0, y0)) {
        this.emit({ type: 'enemy_mood', phase: 'enemy', x: x0, y: y0, actorId: enemy.id, enemyKind: enemy.kind, mood: 'fear' });
        this.addLog(pool ? `Tutuşan ${enemy.name} suya koşuyor.` : `Tutuşan ${enemy.name} can havliyle kaçıyor.`, 'good');
      }
    }
    enemy.cowed = true;
    enemy.charging = false;
    enemy.sawHeroLastTurn = false;
    if (enemy.hp > 0 && isWaterMaterial(this.getTile(enemy.x, enemy.y)) && !isFlying(enemy.kind)) {
      enemy.burnTurns = 0;
      if (this.isVisible(enemy.x, enemy.y)) this.emit({ type: 'steam_hiss', phase: 'enemy', x: enemy.x, y: enemy.y });
    }
    return true;
  }

  /** Güve ateşi görünce avını bırakır, çevresinde döner, arada bir içine dalar. */
  private lureByFlame(enemy: Enemy): boolean {
    if (enemy.kind !== 'moon_moth') return false;
    const f = this.state.floor, gap = (p: Point) => Math.max(Math.abs(p.x - enemy.x), Math.abs(p.y - enemy.y));
    const flames: Point[] = [...(f.hazards ?? []).filter((z) => z.kind === 'fire'), ...(f.roomProps ?? []).filter((p) => p.kind === 'campfire' && !p.used)];
    const goal = flames.filter((p) => gap(p) <= 6 && hasLineOfSight(f, enemy.x, enemy.y, p.x, p.y)).sort((a, b) => gap(a) - gap(b))[0];
    if (!goal) { enemy.drawn = undefined; return false; }
    if (!enemy.drawn) {
      enemy.drawn = true;
      if (this.isVisible(enemy.x, enemy.y)) this.addLog(`${enemy.name} ateşe kapıldı.`, 'good');
    }
    enemy.state = 'wandering';
    enemy.searchTurns = undefined;
    enemy.charging = false;
    enemy.sawHeroLastTurn = false;
    if (gap(goal) > 1) { this.moveEnemyOneStepToward(enemy, goal.x, goal.y); return true; }
    if (Math.random() < 0.25) enemy.state = 'hunting'; // aleve dalar
    const ring: Point[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const p = { x: goal.x + dx, y: goal.y + dy };
      if (gap(p) === 1 && (dx || dy)) ring.push(p);
    }
    if (enemy.state !== 'hunting' || !this.tryMoveEnemy(enemy, goal.x, goal.y)) ring.sort(() => Math.random() - 0.5).some((p) => this.tryMoveEnemy(enemy, p.x, p.y));
    enemy.state = 'wandering';
    return true;
  }

  private moveEnemyOneStepToward(enemy: Enemy, gx: number, gy: number): void {
    // Araya duvar girdiyse önce gerçek yolu bul: düz çizgide ilerlemek duvar önünde ileri geri takılıyordu.
    const dx = Math.sign(gx - enemy.x);
    const dy = Math.sign(gy - enemy.y);
    const barred = this.getTile(enemy.x + dx, enemy.y + dy) === Tile.Rubble;
    if ((barred || !hasLineOfSight(this.state.floor, enemy.x, enemy.y, gx, gy)) && this.stepAlongPath(enemy, gx, gy)) return;
    const candidates: Array<[number, number]> = [];
    if (dx !== 0 && dy !== 0) {
      candidates.push(
        [enemy.x + dx, enemy.y + dy],
        [enemy.x + dx, enemy.y],
        [enemy.x, enemy.y + dy],
        [enemy.x + dx, enemy.y - dy],
        [enemy.x - dx, enemy.y + dy],
      );
    } else if (dx !== 0) {
      // Straight horizontal blocked (e.g. ally/table in the way) -> flank diagonally around!
      candidates.push(
        [enemy.x + dx, enemy.y],
        [enemy.x + dx, enemy.y - 1],
        [enemy.x + dx, enemy.y + 1],
        [enemy.x, enemy.y - 1],
        [enemy.x, enemy.y + 1],
      );
    } else if (dy !== 0) {
      // Straight vertical blocked -> flank diagonally around!
      candidates.push(
        [enemy.x, enemy.y + dy],
        [enemy.x - 1, enemy.y + dy],
        [enemy.x + 1, enemy.y + dy],
        [enemy.x - 1, enemy.y],
        [enemy.x + 1, enemy.y],
      );
    }
    for (const [nx, ny] of candidates) {
      if (nx === enemy.x && ny === enemy.y) continue;
      if (this.tryMoveEnemy(enemy, nx, ny)) return;
    }

    this.stepAlongPath(enemy, gx, gy);
  }

  /** Engellerin çevresinden dolaşan yolun ilk adımı */
  private stepAlongPath(enemy: Enemy, gx: number, gy: number): boolean {
    const f = this.state.floor;
    const wary = dreadsFire(enemy.kind) && (enemy.fireNerve ?? 0) < FIRE_NERVE && this.heatAt(enemy.x, enemy.y) === 0;
    const busy = (x: number, y: number) => (x !== gx || y !== gy) && ((!!this.getEnemyAt(x, y) && (x !== enemy.x || y !== enemy.y)) || (wary && this.heatAt(x, y) > 0));
    const path = findPath(f, enemy.x, enemy.y, gx, gy, busy, true);
    if (enemy.state === 'hunting' && f.blocks?.length && (path.length === 0 || path.length > 12)) {
      const through = findPath(f, enemy.x, enemy.y, gx, gy, busy, true, true);
      if (through.length > 0 && (path.length === 0 || path.length > through.length + 10)) {
        const [step] = through;
        if (!this.blockAt(step.x, step.y)) return this.tryMoveEnemy(enemy, step.x, step.y);
        this.bashBlock(enemy, step.x, step.y);
        return true;
      }
    }
    return path.length > 0 && this.tryMoveEnemy(enemy, path[0].x, path[0].y);
  }

  private tryMoveEnemy(enemy: Enemy, nx: number, ny: number): boolean {
    const h = this.state.hero;
    if (nx === h.x && ny === h.y) return false;
    const tile = this.getTile(nx, ny);
    if (!isWalkableTile(tile) && !(tile === Tile.Chasm && isFlying(enemy.kind))) return false;
    if (this.getEnemyAt(nx, ny)) return false;
    // Avlanmayan canavar kendi isteğiyle ateşe girmez (kor türü hariç).
    if (enemy.state !== 'hunting' && enemy.kind !== 'silver_weaver' && this.webAt(nx, ny)) return false;
    if (enemy.state !== 'hunting' && this.getHazardAt(nx, ny)?.kind === 'fire' && getAffinity(enemy, 'fire') > 0) return false;
    if (dreadsFire(enemy.kind) && !this.isHeroAlly(enemy)) {
      const to = this.heatAt(nx, ny);
      if (to > this.heatAt(enemy.x, enemy.y) && (to === 2 || (enemy.fireNerve ?? 0) < FIRE_NERVE)) { enemy.cowed = true; return false; }
    }

    const dx = nx - enemy.x, dy = ny - enemy.y;
    if (dx !== 0 && dy !== 0) {
      if (!isWalkableTile(this.getTile(enemy.x + dx, enemy.y)) && !isWalkableTile(this.getTile(enemy.x, enemy.y + dy))) return false;
    }

    // Topallayan her üçüncü adımda duraksar
    if (isLimping(enemy)) {
      if ((enemy.limpSteps ?? 0) >= 2) {
        enemy.limpSteps = 0;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'limp_hitch', phase: 'enemy', x: enemy.x, y: enemy.y, targetX: nx, targetY: ny, actorId: enemy.id, enemyKind: enemy.kind });
          this.emitTipOnce('limp');
        }
        return true;
      }
      enemy.limpSteps = (enemy.limpSteps ?? 0) + 1;
    }

    if (tile === Tile.DoorClosed) {
      const lockedShortcut = (this.state.floor.oneWayDoors ?? []).some((d) => !d.unlocked && d.x === nx && d.y === ny);
      if (lockedShortcut) return false;
      this.setTile(nx, ny, Tile.DoorOpen);
      // Stepping through a closed door leaves the monster open to a classic doorway Surprise Attack on the next turn!
      enemy.sawHeroLastTurn = false;
      if (this.isVisible(nx, ny)) this.emit({ type: 'door', phase: 'enemy', x: nx, y: ny });
    }
    if ((enemy.pinTurns ?? 0) > 0) return false;
    if (enemy.state === 'hunting' && !this.isHeroAlly(enemy) && this.guardReady('spear_brace')
      && Math.max(Math.abs(nx - h.x), Math.abs(ny - h.y)) <= 1 && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) === 2
      && hasLineOfSight(this.state.floor, h.x, h.y, enemy.x, enemy.y)) {
      this.counterStrike(enemy, 'spear_brace');
      return true;
    }
    const flies = isFlying(enemy.kind);
    if (tile === Tile.Grass && !flies) {
      this.setTile(nx, ny, Tile.GrassTrampled);
    }
    const prevX = enemy.x, prevY = enemy.y;
    enemy.lookDx = dx;
    enemy.lookDy = dy;
    if (nx !== enemy.x) enemy.facing = nx > enemy.x ? 1 : -1;
    enemy.x = nx;
    enemy.y = ny;

    // 8.8 New Biome Elite Trail Modifiers (Alev İzli leaves fire, Islak drips shallow water!)
    if (enemy.eliteMod === 'flame_trail') {
      const pTile = this.getTile(prevX, prevY);
      if (!isWaterMaterial(pTile) && pTile !== Tile.StairsDown) {
        const ex = this.getHazardAt(prevX, prevY);
        if (ex && ex.kind === 'fire') ex.turns = Math.max(ex.turns, 2);
        else if (!ex) (this.state.floor.hazards ??= []).push({ x: prevX, y: prevY, kind: 'fire', turns: 2 });
      }
    } else if (enemy.eliteMod === 'soaked_aura') {
      enemy.soaked = true;
      if (this.getTile(prevX, prevY) === Tile.Floor) {
        this.setTile(prevX, prevY, Tile.Water);
      }
    }

    this.snagEnemy(enemy);
    if (!flies) this.crackTile(nx, ny, (enemy.str ?? 0) >= 9 ? 1 : 2);

    // Enemies stepping onto traps trigger them too (great tactical synergy with kiting & knockback!)
    if (!flies && this.springTrap(enemy)) return true;

    // Frozen water is slippery for enemies too (35% chance to slide 1 extra tile)!
    const oily = !flies && !!this.filmAt(nx, ny, 'oil');
    const slip = Math.random();
    if (oily && slip >= 0.35 && slip < 0.6 && this.applyControl(enemy, 'stun', 1)) {
      if (this.isVisible(nx, ny)) this.emit({ type: 'stun', phase: 'enemy', x: nx, y: ny, actorId: enemy.id, text: 'DÜŞTÜ' });
    } else if (((!flies && tile === Tile.FrozenWater) || oily) && slip < 0.35) {
      const sx = nx + dx, sy = ny + dy;
      const stTile = this.getTile(sx, sy);
      if (this.pushIntoChasm(enemy, sx, sy)) return true;
      if (
        isWalkableTile(stTile) && stTile !== Tile.DoorClosed &&
        !this.getEnemyAt(sx, sy) && !(sx === h.x && sy === h.y)
      ) {
        enemy.x = sx;
        enemy.y = sy;
        if (this.isVisible(sx, sy)) {
          this.emit({ type: 'ice_slide', phase: 'enemy', fromX: nx, fromY: ny, x: sx, y: sy, film: oily ? 'oil' : undefined, text: 'KAYDI!' });
        }
      }
    }

    // If enemy steps directly onto an active Heal or Mana potion pool, it absorbs the effect immediately!
    const steppedPool = this.getHazardAt(enemy.x, enemy.y);
    if (steppedPool && (steppedPool.kind === 'heal' || steppedPool.kind === 'mana')) {
      this.state.floor.hazards = (this.state.floor.hazards ?? []).filter((hz) => hz !== steppedPool);
      this.applyPoolEffectToEnemy(steppedPool.kind, enemy, enemy.x, enemy.y);
    }
    return true;
  }
}
