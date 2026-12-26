import {
  applyQualityToItem,
  computeWeaponGrip,
  createEnemyForDepth,
  createKeyItem,
  createPotionItem,
  createShuffledPotionSession,
  createSpellbookItem,
  generateFloor,
  POTION_COLOR_LABELS,
  POTION_EFFECT_INFO,
  rollGuaranteedQualityOrArtifact,
  rollQualityEquipmentDrop,
  rollRandomLoot,
} from './dungeon';
import { computeFOV, findPath, hasLineOfSight, isWalkableTile, Point } from './fov';
import { getTileMaterial, isFlammableMaterial, isWaterMaterial } from './materials';
import { getFloorProfile, pickWeightedEnemy, ROOM_REGISTRY } from './rooms';
import { clearSave, loadGame, saveGame } from './save';
import { buildAllShowcaseItems, generateTestArena, TEST_MONSTER_CELLS } from './testArena';
import {
  AdjustableStatKey,
  Enemy,
  EnemyKind,
  EquipSlotKey,
  GameDifficulty,
  GameEvent,
  GameState,
  HeroStatsSummary,
  Item,
  ItemQuality,
  LogEntry,
  MagicElement,
  PhysDamageType,
  PotionColorId,
  PotionEffectId,
  QuickBeltPage,
  QuickBeltPageIndex,
  SandboxStatOffsets,
  Tile,
  TileDecal,
} from './types';

export const MAX_ENCHANT = 5;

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
  return item.kind === 'weapon' && item.dmg !== undefined;
}

export function canReinforceArmor(item: Item): boolean {
  if ((item.enchant ?? 0) >= MAX_ENCHANT) return false;
  if (item.kind !== 'head' && item.kind !== 'body' && item.kind !== 'boots') return false;
  return item.prot !== undefined;
}

export class GameEngine {
  state: GameState;
  events: GameEvent[] = [];

  constructor(existingState?: GameState | null) {
    if (existingState && existingState.alive) {
      this.state = existingState;
      this.recalcDerivedVitals(false);
      this.refreshVisionAndEchoes();
    } else {
      this.state = this.createNewRun();
    }
  }

  static boot(): GameEngine {
    const saved = loadGame();
    return new GameEngine(saved);
  }

  createNewRun(difficultyOverride?: GameDifficulty, mode: 'test' | 'dungeon' = 'test', startDepth = 1): GameState {
    clearSave();
    const difficulty: GameDifficulty = difficultyOverride ?? getSavedDifficulty();
    savePreferredDifficulty(difficulty);
    const { potionTable, potionShapes, activePotionColors } = createShuffledPotionSession();
    const isTestMode = mode === 'test';
    const defaultItemQuality: ItemQuality = -1;
    const gen = isTestMode
      ? generateTestArena(100, potionTable, activePotionColors, defaultItemQuality)
      : generateFloor(startDepth, 100, activePotionColors, difficulty);

    const healColor = activePotionColors.find((c) => potionTable[c] === 'heal') ?? activePotionColors[0];
    const manaColor = activePotionColors.find((c) => potionTable[c] === 'mana') ?? activePotionColors[1];
    const fireColor = activePotionColors.find((c) => potionTable[c] === 'fire') ?? activePotionColors[2];
    const frostColor = activePotionColors.find((c) => potionTable[c] === 'frost') ?? activePotionColors[3];

    const starterItems: Item[] = [
      applyQualityToItem({
        id: 1, kind: 'weapon', visual: 'runeblade', name: 'Kısa Kılıç',
        desc: 'Hafif ve dengeli tek el kılıç.',
        power: 4, dmg: 4, dmgType: 'slash', grip: '1h', weight: 4, minQuality: -3, rarity: 'common',
      }, -3),
      {
        id: 2, kind: 'head', visual: 'hood', name: 'Gezgin Kapüşonu',
        desc: 'Hafif keşifçi başlığı.',
        power: 1, prot: 1, weight: 1, bonusEvade: 4, rarity: 'common',
      },
      {
        id: 3, kind: 'body', visual: 'tunic', name: 'Gezgin Pelerini',
        desc: 'Hafif deri-kumaş yolculuk pelerini.',
        power: 2, prot: 2, weight: 2, bonusEvade: 6, rarity: 'common',
      },
      {
        id: 4, kind: 'boots', visual: 'leather', name: 'Gezgin Çizmesi',
        desc: 'Hafif yumuşak deri çizme.',
        power: 1, prot: 1, weight: 1, bonusEvade: 4, rarity: 'common',
      },
      {
        id: 5, kind: 'artifact', visual: 'art_cloak', name: 'Gölge Pelerini',
        desc: 'Aktif: 3 tur görünmezlik (düşmanlar seni görmez).',
        power: 3, charge: 1, maxCharge: 1, material: 'shadowweave', isSpecial: true, rarity: 'memory',
      },
      createPotionItem(6, healColor, 2),
      createPotionItem(9, manaColor, 2),
      createPotionItem(11, fireColor, 1),
      createPotionItem(12, frostColor, 1),
      {
        id: 10, kind: 'food', visual: 'food_ration', name: 'Kuru Tayın',
        desc: 'Yolculuk erzağı. +45 Tokluk verir.',
        power: 45, qty: 1, rarity: 'common',
      },
      createSpellbookItem(13, 'fire'),
      applyQualityToItem({
        id: 7, kind: 'weapon', visual: 'spear', name: 'Avcı Mızrağı',
        desc: '2 kare menzilli hafif mızrak.',
        power: 4, dmg: 4, dmgType: 'pierce', grip: '1h', range: 2, weight: 3, minQuality: -3, rarity: 'common',
      }, -3),
      applyQualityToItem({
        id: 8, kind: 'weapon', visual: 'bow', name: 'Avcı Yayı',
        desc: 'Çeviklikle güçlenen menzilli yay.',
        power: 4, dmg: 4, dmgType: 'pierce', grip: '2h', ranged: true, range: 4, weight: 3, minQuality: -3, rarity: 'rare',
      }, -3),
    ];

    const state: GameState = {
      version: 22,
      difficulty,
      turn: 1,
      alive: true,
      deathCause: '',
      nextEntityId: gen.nextId,
      hero: {
        x: gen.floor.spawnX,
        y: gen.floor.spawnY,
        hp: 28,
        maxHp: 28,
        mp: 18,
        maxMp: 18,
        level: 1,
        xp: 0,
        nextXp: 12,
        str: 3,
        int: 3,
        agi: 3,
        statPoints: 0,
        statOffsets: {},
        speed: 3,
        maxSpeed: 3,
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
        inventory: starterItems,
        equipment: {
          weapon: 1,
          head: 2,
          body: 3,
          boots: 4,
          trinket1: null,
          trinket2: null,
          artifact1: 5,
          artifact2: null,
        },
        quickPages: [
          [6, 9, 13, 5],
          [8, 7, 1, 10],
          [11, 12, null, null],
        ],
        activeQuickPage: 0,
        facing: 1,
        hitFlash: 0,
      },
      floor: gen.floor,
      enemies: gen.enemies,
      groundItems: gen.items,
      logs: [
        isTestMode
          ? { text: 'Test Odası hazır! Kuzeyde tüm eşyalar, güneyde tüm canavarlar ve odalar. Statlar (P) · Test Paneli (T).', tone: 'memory', turn: 1 }
          : { text: `Kat ${startDepth} · Zindana indin! Habersiz veya sudaki düşmanlara vuruşların garanti KRİTİK!`, tone: 'memory', turn: 1 },
      ],
      potionTable,
      potionShapes,
      activePotionColors,
      identifiedPotions: isTestMode ? [...activePotionColors] : [],
      sandbox: {
        isTestMode,
        revealAll: isTestMode,
        godMode: false,
        itemQuality: defaultItemQuality,
      },
    };

    this.state = state;
    this.recalcDerivedVitals(true);
    this.refreshVisionAndEchoes();
    saveGame(state);
    return state;
  }

  restart(difficultyOverride?: GameDifficulty, mode?: 'test' | 'dungeon', startDepth = 1): void {
    this.events = [];
    const targetMode = mode ?? (this.state?.sandbox?.isTestMode ? 'test' : 'dungeon');
    this.state = this.createNewRun(difficultyOverride ?? this.state?.difficulty, targetMode, startDepth);
  }

  setDifficulty(diff: GameDifficulty): void {
    this.state.difficulty = diff;
    savePreferredDifficulty(diff);
    const label = diff === 'easy' ? 'Kolay' : diff === 'hard' ? 'Zor' : 'Normal';
    this.addLog(
      diff === 'hard'
        ? `Zorluk: ${label} (Sandık anahtarları aynı katta olmayabilir; ödül garantili Kaliteli/Artifakt!)`
        : `Zorluk: ${label} (Altın/Elmas sandık anahtarı aynı katta garanti.)`,
      'memory'
    );
    saveGame(this.state);
  }

  consumeEvents(): GameEvent[] {
    const copy = this.events;
    this.events = [];
    return copy;
  }

  private emit(ev: GameEvent): void {
    this.events.push(ev);
  }

  addLog(text: string, tone: LogEntry['tone'] = 'info'): void {
    this.state.logs.push({ text, tone, turn: this.state.turn });
    if (this.state.logs.length > 40) this.state.logs.shift();
  }

  isPotionIdentified(color: PotionColorId): boolean {
    return this.state.identifiedPotions.includes(color);
  }

  getIdentifiedPotionEffect(item: Item): PotionEffectId | null {
    if (item.kind !== 'potion' || !item.potionColor) return null;
    if (!this.isPotionIdentified(item.potionColor)) return null;
    return this.state.potionTable[item.potionColor] ?? null;
  }

  getItemDisplayName(item: Item): string {
    if (item.kind === 'potion' && item.potionColor) {
      const eff = this.getIdentifiedPotionEffect(item);
      if (eff) return POTION_EFFECT_INFO[eff].name;
      return POTION_COLOR_LABELS[item.potionColor];
    }
    return (item.enchant ?? 0) > 0 ? `${item.name} +${item.enchant}` : item.name;
  }

  getItemDisplayDesc(item: Item): string {
    if (item.kind === 'potion' && item.potionColor) {
      const eff = this.getIdentifiedPotionEffect(item);
      if (eff) return `${POTION_COLOR_LABELS[item.potionColor]} · ${POTION_EFFECT_INFO[eff].desc}`;
      return 'Bilinmeyen iksir. Etkisini öğrenmek için içmen gerekir.';
    }
    return item.desc;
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
      if (!isWalkableTile(t) || t === Tile.DoorClosed) return false;
    }
    return true;
  }

  findNearestVisibleEnemyInRange(maxRange: number): Enemy | null {
    const h = this.state.hero;
    let best: Enemy | null = null;
    let bestDist = Infinity;
    for (const e of this.state.enemies) {
      if (e.hp <= 0 || e.passiveUntilHit) continue;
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
    let sight = 7;
    let rawStealth = 0;
    let bonusMagicPowerPct = 0;
    let spellMpDiscount = 0;
    let manaOnHit = 0;
    const physPassive: Record<PhysDamageType, number> = { slash: 0, pierce: 0, crush: 0 };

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
      if (it.bonusSight) sight += it.bonusSight;
      if (it.bonusStealth) rawStealth += it.bonusStealth;
      if (it.bonusMagicPowerPct) bonusMagicPowerPct += it.bonusMagicPowerPct;
      if (it.spellMpDiscount) spellMpDiscount += it.spellMpDiscount;
      if (it.manaOnHit) manaOnHit += it.manaOnHit;
      if (it.physPassive) {
        if (it.physPassive.slash) physPassive.slash += it.physPassive.slash;
        if (it.physPassive.pierce) physPassive.pierce += it.physPassive.pierce;
        if (it.physPassive.crush) physPassive.crush += it.physPassive.crush;
      }
    }

    if (h.lanternBoostTurns > 0) sight += 3;

    const off: SandboxStatOffsets = h.statOffsets ?? {};

    // Encumbrance:
    //  - Load limit = 6 + STR * 2 (+ sandbox offset)
    //  - When overweight: Speed Points (SP) are LOCKED + Spell Power drops -10% per overweight point!
    const maxWeight = Math.max(1, 6 + str * 2 + (off.maxWeight ?? 0));
    const overweight = Math.max(0, weight - maxWeight);
    const encumbered = overweight > 0;

    const stealth = Math.max(0, agi + rawStealth + (off.stealth ?? 0));
    const critChance = Math.max(0, Math.min(100, Math.round((gearCritChance + (off.critChance ?? 0)) * 10) / 10));
    // Critical Damage: base 1.5x (+50%) + 5% per Stealth point + gear + offset!
    const critDmgPct = Math.max(0, 50 + stealth * 5 + gearCritDmgPct + (off.critDmgPct ?? 0));
    const totalEvade = Math.max(0, Math.min(95, agi * 5 + rawEvade + (off.evade ?? 0)));

    // Weapon Damage:
    //  - Melee scales +1/STR, Ranged Bows scale +1/DEX, Staves scale +1/INT!
    const w = this.getItemById(h.equipment.weapon);
    const isRanged = !!w?.ranged;
    const range = w?.range ?? (w?.ranged ? 4 : 1);
    const dmgType: PhysDamageType = w?.dmgType ?? 'crush';
    const baseDmg = w ? (w.dmg ?? 2) : 2;
    const statBonus = isRanged ? agi : w?.weaponTrait === 'staff_int' ? int : str;
    const magicPowerPct = Math.max(10, 100 + int * 5 + bonusMagicPowerPct - overweight * 10 + (off.magicPowerPct ?? 0));

    return {
      str, int, agi,
      weight, maxWeight, overweight, encumbered,
      dmg: Math.max(1, baseDmg + statBonus + (off.dmg ?? 0)),
      dmgType,
      weaponTrait: w?.weaponTrait,
      isRanged, range,
      magicPowerPct,
      spellMpDiscount,
      manaOnHit,
      critChance,
      critDmgPct,
      prot: Math.max(0, prot + (off.prot ?? 0)),
      physPassive,
      protection: Math.max(0, Math.min(95, protection + (off.protection ?? 0))),
      evade: totalEvade,
      resistDark: Math.max(0, Math.min(100, resistDark + (off.resistDark ?? 0))),
      resistLight: Math.max(0, Math.min(100, resistLight + (off.resistLight ?? 0))),
      resistFire: Math.max(0, Math.min(100, resistFire + (off.resistFire ?? 0))),
      resistWater: Math.max(0, Math.min(100, resistWater + (off.resistWater ?? 0))),
      resistEarth: Math.max(0, Math.min(100, resistEarth + (off.resistEarth ?? 0))),
      resistAir: Math.max(0, Math.min(100, resistAir + (off.resistAir ?? 0))),
      sight: Math.max(1, Math.min(20, sight + (off.sight ?? 0))),
      maxSpeed: Math.max(1, agi + (off.maxSpeed ?? 0)),
      stealth,
    };
  }

  allocateStat(attr: 'str' | 'int' | 'agi'): boolean {
    const h = this.state.hero;
    if (!this.state.alive || h.statPoints <= 0) return false;
    h.statPoints--;
    h[attr]++;
    this.recalcDerivedVitals(false);
    if (attr === 'agi') h.speed = Math.min(h.maxSpeed, h.speed + 1);
    if (attr === 'int') h.mp = Math.min(h.maxMp, h.mp + 4);
    if (attr === 'str') h.hp = Math.min(h.maxHp, h.hp + 4);
    const label = attr === 'str' ? 'Güç' : attr === 'int' ? 'Zeka' : 'Çeviklik';
    this.addLog(`${label} +1 artırıldı!`, 'good');
    saveGame(this.state);
    return true;
  }

  /**
   * Sandbox / Test Mode: Directly increase or decrease ANY stat in the game!
   */
  adjustStat(key: AdjustableStatKey, delta: number): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    if (!h.statOffsets) h.statOffsets = {};
    const off = h.statOffsets;

    if (key === 'str' || key === 'int' || key === 'agi') {
      h[key] = Math.max(0, Math.min(99, h[key] + delta));
      this.recalcDerivedVitals(false);
      if (key === 'str' && delta > 0) h.hp = Math.min(h.maxHp, h.hp + delta * 4);
      if (key === 'int' && delta > 0) h.mp = Math.min(h.maxMp, h.mp + delta * 4);
      if (key === 'agi' && delta > 0) h.speed = Math.min(h.maxSpeed, h.speed + delta);
    } else if (key === 'level') {
      h.level = Math.max(1, Math.min(99, h.level + delta));
      this.recalcDerivedVitals(false);
    } else if (key === 'hp') {
      h.hp = Math.max(1, Math.min(h.maxHp, h.hp + delta));
    } else if (key === 'mp') {
      h.mp = Math.max(0, Math.min(h.maxMp, h.mp + delta));
    } else if (key === 'speed') {
      h.speed = Math.max(0, Math.min(h.maxSpeed, h.speed + delta));
    } else if (key === 'hunger') {
      h.hunger = Math.max(0, Math.min(h.maxHunger, Math.round(h.hunger + delta)));
    } else if (key === 'gold') {
      h.gold = Math.max(0, h.gold + delta);
    } else {
      off[key] = (off[key] ?? 0) + delta;
      // Prevent offsets from drifting far below zero when the final stat is already floored
      if (key === 'maxHp' || key === 'maxMp' || key === 'maxSpeed') {
        this.recalcDerivedVitals(false);
        if (key === 'maxHp' && delta > 0) h.hp = Math.min(h.maxHp, h.hp + delta);
        if (key === 'maxMp' && delta > 0) h.mp = Math.min(h.maxMp, h.mp + delta);
        if (key === 'maxSpeed' && delta > 0) h.speed = Math.min(h.maxSpeed, h.speed + delta);
      } else if (key === 'sight') {
        this.refreshVisionAndEchoes();
      }
    }
    saveGame(this.state);
  }

  resetAllStats(): void {
    const h = this.state.hero;
    h.str = 3;
    h.int = 3;
    h.agi = 3;
    h.level = 1;
    h.xp = 0;
    h.nextXp = 12;
    h.statPoints = 0;
    h.statOffsets = {};
    h.hunger = h.maxHunger;
    this.recalcDerivedVitals(true);
    this.refreshVisionAndEchoes();
    this.addLog('Tüm karakter statları varsayılan değerlere sıfırlandı.', 'memory');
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
    for (const it of h.inventory) {
      if (it.kind === 'artifact' && it.maxCharge) it.charge = it.maxCharge;
    }
    this.addLog('Can, Mana, Hız, Tokluk ve Artifakt şarjları tamamen yenilendi!', 'good');
    saveGame(this.state);
  }

  private ensureSandbox(): NonNullable<GameState['sandbox']> {
    if (!this.state.sandbox) {
      this.state.sandbox = { isTestMode: false, revealAll: false, godMode: false, itemQuality: -1 };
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
    const allIdentified = this.state.activePotionColors.every((c) => this.state.identifiedPotions.includes(c));
    if (allIdentified) {
      this.state.identifiedPotions = [];
      this.addLog('Tüm iksirlerin kimliği gizlendi (tekrar deneyebilirsin).', 'info');
      saveGame(this.state);
      return false;
    }
    this.state.identifiedPotions = [...this.state.activePotionColors];
    this.addLog('Tüm iksirler tanındı!', 'good');
    saveGame(this.state);
    return true;
  }

  clearUnequippedBag(): number {
    const equippedIds = new Set(ALL_EQUIP_SLOTS.map((s) => this.state.hero.equipment[s]).filter((v): v is number => v !== null));
    const before = this.state.hero.inventory.length;
    this.state.hero.inventory = this.state.hero.inventory.filter((it) => equippedIds.has(it.id));
    // Clean stale quick-belt references
    const validIds = new Set(this.state.hero.inventory.map((i) => i.id));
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

  resetTestArenaMap(keepHero = true): void {
    if (!keepHero) {
      this.restart(this.state.difficulty, 'test');
      return;
    }
    const sb = this.ensureSandbox();
    sb.isTestMode = true;
    const gen = generateTestArena(
      this.state.nextEntityId,
      this.state.potionTable,
      this.state.activePotionColors,
      sb.itemQuality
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
    sb.isTestMode = false;
    const gen = generateFloor(depth, this.state.nextEntityId, this.state.activePotionColors, this.state.difficulty);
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
    this.addLog(`Level Generator · Rastgele Kat ${depth} üretildi!`, 'memory');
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

  spawnTestEnemyNearHero(kind: EnemyKind): boolean {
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
          const e = createEnemyForDepth(kind, depth, this.state.nextEntityId++, nx, ny);
          this.state.enemies.push(e);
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
        this.state.activePotionColors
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
    let bonusHp = 0;
    for (const it of this.getEquippedItems()) {
      if (it.bonusHp) bonusHp += it.bonusHp;
    }
    const nextMaxHp = Math.max(1, 16 + (h.level - 1) * 4 + st.str * 4 + bonusHp + (off.maxHp ?? 0));
    const hpDiff = nextMaxHp - h.maxHp;
    h.maxHp = nextMaxHp;
    if (fill) h.hp = nextMaxHp;
    else if (hpDiff > 0) h.hp = Math.min(h.maxHp, h.hp + hpDiff);
    else if (h.hp > h.maxHp) h.hp = h.maxHp;

    const nextMaxMp = Math.max(0, 6 + st.int * 4 + (off.maxMp ?? 0));
    h.maxMp = nextMaxMp;
    if (fill) h.mp = nextMaxMp;
    else if (h.mp > h.maxMp) h.mp = h.maxMp;

    h.maxSpeed = st.maxSpeed;
    if (fill) h.speed = h.maxSpeed;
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
      computeFOV(f, h.x, h.y, this.getHeroStats().sight);
    }

    for (const e of this.state.enemies) {
      if (e.hp <= 0) continue;
      if (f.visible[e.y * f.width + e.x] === 1) {
        e.echoX = e.x;
        e.echoY = e.y;
      } else if (e.echoX !== null && e.echoY !== null && f.visible[e.echoY * f.width + e.echoX] === 1) {
        e.echoX = null;
        e.echoY = null;
      }
    }
  }

  getTile(x: number, y: number): Tile {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return Tile.Void;
    return f.tiles[y * f.width + x] as Tile;
  }

  setTile(x: number, y: number, tile: Tile): void {
    const f = this.state.floor;
    if (x >= 0 && y >= 0 && x < f.width && y < f.height) f.tiles[y * f.width + x] = tile;
  }

  isVisible(x: number, y: number): boolean {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return false;
    return f.visible[y * f.width + x] === 1;
  }

  getEnemyAt(x: number, y: number): Enemy | undefined {
    return this.state.enemies.find((e) => e.hp > 0 && e.x === x && e.y === y);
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

  computeHeroPath(gx: number, gy: number): Point[] {
    const h = this.state.hero;
    return findPath(this.state.floor, h.x, h.y, gx, gy, (x, y) => {
      if (!this.isVisible(x, y)) return false;
      const enemy = this.getEnemyAt(x, y);
      return !!enemy && !(x === gx && y === gy);
    });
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
      t === Tile.ArmorRack ||
      t === Tile.ArmoryCrate ||
      t === Tile.ArmoryShields ||
      t === Tile.StatueInert ||
      t === Tile.DoorFrozen
    ) {
      return true;
    }
    const g = this.getItemAt(x, y);
    if (g && g.kind === 'chest') return true;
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
   * RF3 Weapon Upgrade (+1 Damage, max +5) via Floor Forge Anvil or portable Whetstone!
   */
  sharpenTarget(targetId: number, whetstoneId?: number, useFloorForge = false): boolean {
    if (!this.state.alive) return false;
    const item = this.getItemById(targetId);
    if (!item || !canSharpenWeapon(item) || item.dmg === undefined) return false;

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

    item.dmg += 1;
    item.enchant = (item.enchant ?? 0) + 1;
    this.addLog(`${this.getItemDisplayName(item)} güçlendirildi → ${item.dmg} Hasar!`, 'memory');

    this.emit({
      type: 'sharpen', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y,
      itemVisual: item.visual, text: `+1 HASAR!`,
    });
    saveGame(this.state);
    return true;
  }

  /**
   * RF3 Armor Upgrade (+1 Protection, max +5) via Floor Armory Bench or portable Armor Kit!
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

  equipItem(itemId: number, preferredSlot?: EquipSlotKey, fromBelt = false): boolean {
    if (!this.state.alive) return false;
    const item = this.getItemById(itemId);
    if (!item) return false;

    const eq = this.state.hero.equipment;
    const currentSlot = this.getEquippedSlotOf(itemId);
    if (currentSlot && (!preferredSlot || preferredSlot === currentSlot)) return false;

    let targetSlot: EquipSlotKey | null = null;
    if (preferredSlot && canEquipInSlot(item, preferredSlot)) {
      targetSlot = preferredSlot;
    } else {
      const legal = ALL_EQUIP_SLOTS.filter((s) => canEquipInSlot(item, s));
      if (legal.length === 0) return false;
      const remembered = item.lastEquipSlot && legal.includes(item.lastEquipSlot) ? item.lastEquipSlot : null;
      if (fromBelt) {
        // Quick-Belt equip rule: if previously worn in a slot, return to THAT slot; otherwise always prefer the FIRST legal slot!
        targetSlot = remembered ?? legal[0];
      } else {
        // Bag "Tak/Kuşan": use remembered slot if empty, else first empty legal slot, else remembered or first legal slot
        if (remembered && eq[remembered] === null) targetSlot = remembered;
        else targetSlot = legal.find((s) => eq[s] === null) ?? remembered ?? legal[0];
      }
    }

    if (currentSlot) eq[currentSlot] = null;
    eq[targetSlot] = itemId;
    item.lastEquipSlot = targetSlot;
    this.recalcDerivedVitals(false);
    this.refreshVisionAndEchoes();
    this.emit({ type: 'equip', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, itemVisual: item.visual });
    this.addLog(`${item.name} kuşandın.`, 'good');
    this.endHeroTurn();
    return true;
  }

  unequipSlot(slot: EquipSlotKey): boolean {
    if (!this.state.alive) return false;
    const eq = this.state.hero.equipment;
    const id = eq[slot];
    if (id === null) return false;
    const item = this.getItemById(id);
    eq[slot] = null;
    this.recalcDerivedVitals(false);
    this.refreshVisionAndEchoes();
    if (item) this.addLog(`${item.name} çıkarıldı (1 tur).`, 'info');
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

  dropItem(itemId: number): boolean {
    if (!this.state.alive) return false;
    const h = this.state.hero;
    const idx = h.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return false;
    const orig = h.inventory[idx];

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
    dropped.droppedByHero = true; // Dropped items stay on ground and show in the pickup square above Bag!
    this.state.groundItems.push(dropped);
    this.recalcDerivedVitals(false);
    this.addLog(`${dropped.name} yere bırakıldı.`, 'info');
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
        h.hp = Math.min(h.maxHp, h.hp + 16);
        const gained = h.hp - before;
        h.bleedTurns = 0;
        this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: gained > 0 ? `+${gained} Can` : 'Tam Can!' });
        this.addLog(gained > 0 ? `${prefix} (+${gained} Can)` : `${prefix} (Canın zaten tamdı!)`, 'good');
      } else if (eff === 'mana') {
        const before = h.mp;
        h.mp = Math.min(h.maxMp, h.mp + 10);
        const gained = h.mp - before;
        this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: gained > 0 ? `+${gained} Mana` : 'Tam Mana!' });
        this.addLog(`${prefix} (+${gained} Mana)`, 'memory');
      } else if (eff === 'fire' || eff === 'frost') {
        // Drinking a hazard potion acts just like shattering it right on yourself!
        this.addLog(`${prefix} Yanlışlıkla kendi üzerine patlattın!`, 'danger');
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
      if (item.visual === 'food_apple' && h.hp < h.maxHp) {
        h.hp = Math.min(h.maxHp, h.hp + 2);
      }
      this.consumeStackable(idx);
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: `+${gained} Tokluk` });
      this.addLog(`${item.name} yedin (+${gained} Tokluk).`, 'good');
      this.endHeroTurn();
      return true;
    }

    return false;
  }

  /**
   * Throws ANY inventory item toward (gx, gy).
   *  - Potions shatter on impact (shatter SFX + delayed effect SFX) and trigger their tile/area effect!
   *  - Weapons hitting a monster deal HALF their damage range and drop at impact tile!
   *  - Any item landing on a trap triggers it safely!
   */
  throwItem(itemId: number, gx: number, gy: number): boolean {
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

    const dist = Math.hypot(gx - h.x, gy - h.y);
    if (dist > 7.5) {
      this.addLog('O kadar uzağa fırlatamazsın (en fazla 7 kare).', 'warn');
      return false;
    }

    let impactX = h.x;
    let impactY = h.y;
    let hitEnemy: Enemy | undefined;

    if (gx !== h.x || gy !== h.y) {
      const line = this.traceLineTiles(h.x, h.y, gx, gy);
      let prevX = h.x;
      let prevY = h.y;
      for (const pt of line) {
        const t = this.getTile(pt.x, pt.y);
        if (!isWalkableTile(t) || t === Tile.DoorClosed) {
          // Thrown potions shatter directly ON closed/frozen doors so Fire burns doors & Frost freezes doors!
          if (orig.kind === 'potion' && (t === Tile.DoorClosed || t === Tile.DoorFrozen)) {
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
      this.provokeEnemy(hitEnemy);
      hitEnemy.state = 'hunting';
      hitEnemy.lastSeenX = h.x;
      hitEnemy.lastSeenY = h.y;
      hitEnemy.hitFlash = 1;

      const isSurprise = this.isSurpriseAttack(hitEnemy);
      if (hitEnemy.requiresSurpriseForPhysical && !isSurprise) {
        this.emit({ type: 'damage', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, value: 0, text: 'İŞLEMEZ!' });
        this.addLog(`Fırlattığın ${thrown.name} ${hitEnemy.name} içinden geçti!`, 'warn');
      } else {
        let baseRaw = 1;
        if (thrown.kind === 'weapon' && thrown.dmg !== undefined) {
          baseRaw = Math.max(1, Math.round(thrown.dmg * 0.6));
        }
        let dmg = Math.max(1, baseRaw - randInt(0, hitEnemy.prot));
        let shattered = 0;
        if ((hitEnemy.frozenTurns ?? 0) > 0) {
          hitEnemy.frozenTurns = 0;
          shattered = randInt(2, 4);
          dmg += shattered;
          this.emit({ type: 'ice_shatter', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, value: shattered, text: `BUZ KIRILDI +${shattered}!` });
        }
        hitEnemy.hp -= dmg;
        this.emit({ type: 'damage', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, value: dmg, text: `-${dmg}` });
        if (hitEnemy.hp <= 0) {
          this.addLog(`Fırlattığın ${thrown.name} ${hitEnemy.name} düşmanını indirdi (-${dmg})!`, 'good');
          this.onEnemyKilled(hitEnemy);
        } else {
          this.addLog(
            shattered > 0
              ? `Fırlattığın ${thrown.name} buzu kırdı ve ${hitEnemy.name} -${dmg} hasar aldı!`
              : `Fırlattığın ${thrown.name} ${hitEnemy.name} hedefine çarptı (-${dmg} hasar).`,
            'info'
          );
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
    this.state.groundItems.push(thrown);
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
    const t = this.getTile(x, y);
    if (t === Tile.Floor || t === Tile.GrassTrampled) {
      this.setTile(x, y, waterTile);
    }
    // Pouring water onto any dirty/ash tile (floor OR ash floating on water!) cleans the ash cleanly!
    this.cleanAshWithWater(x, y);
  }

  private addOrRefreshHazard(x: number, y: number, kind: 'fire' | 'frost' | 'heal' | 'mana', turns: number): boolean {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return false;
    const t = this.getTile(x, y);
    if (!isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.DoorFrozen) return false;

    if (!f.hazards) f.hazards = [];
    if (!f.doorHp) f.doorHp = {};
    if (!f.decals) f.decals = {};
    const mat = getTileMaterial(t);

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
        const melted = mat.meltsTo;
        this.setTile(x, y, melted);
        delete f.doorHp[`${x},${y}`];
        this.emit({ type: 'steam_hiss', phase: 'hero', x, y });
        if (isWaterMaterial(melted)) {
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
        this.emit({ type: 'steam_hiss', phase: 'hero', x, y });
        f.hazards.push({ x, y, kind: 'fire', turns: 2 });
        return true;
      }
      const dur = mat.flammable && mat.burnDuration ? mat.burnDuration : turns;
      const existing = f.hazards.find((hz) => hz.x === x && hz.y === y && hz.kind === 'fire');
      if (existing) existing.turns = Math.max(existing.turns, dur);
      else f.hazards.push({ x, y, kind: 'fire', turns: dur });
      return true;
    }

    // kind === 'frost' — Material-driven freezing (Water -> FrozenWater, Doors -> DoorFrozen)!
    if (mat.freezesTo !== undefined) {
      this.setTile(x, y, mat.freezesTo);
      if (mat.freezesTo === Tile.DoorFrozen) {
        f.doorHp[`${x},${y}`] = Math.max(12, 10 + f.depth * 2); // 2-3 hits to smash open!
      }
    }
    const hadFire = f.hazards.some((hz) => hz.x === x && hz.y === y && hz.kind === 'fire');
    if (hadFire) {
      f.hazards = f.hazards.filter((hz) => !(hz.x === x && hz.y === y && hz.kind === 'fire'));
      this.emit({ type: 'steam_hiss', phase: 'hero', x, y });
    }
    const existing = f.hazards.find((hz) => hz.x === x && hz.y === y && hz.kind === 'frost');
    if (existing) existing.turns = Math.max(existing.turns, turns);
    else f.hazards.push({ x, y, kind: 'frost', turns });
    return true;
  }

  private getHazardAt(x: number, y: number): { x: number; y: number; kind: 'fire' | 'frost' | 'heal' | 'mana'; turns: number } | undefined {
    return (this.state.floor.hazards ?? []).find((hz) => hz.x === x && hz.y === y);
  }

  private leaveColoredWater(x: number, y: number, kind: 'heal' | 'mana'): void {
    this.pourWaterAt(x, y, kind === 'heal' ? Tile.WaterHeal : Tile.WaterMana);
  }

  private applyPoolEffectToHero(kind: 'heal' | 'mana', x: number, y: number): void {
    const h = this.state.hero;
    if (kind === 'heal') {
      const gain = Math.min(h.maxHp - h.hp, 14);
      h.hp += gain;
      h.bleedTurns = 0;
      this.emit({ type: 'heal_burst', phase: 'hero', x, y, value: gain, text: gain > 0 ? `+${gain}` : undefined });
      this.addLog(gain > 0 ? `Şifa iksirinden yararlandın (+${gain} Can).` : 'Şifa iksiri üzerine dağıldı (Canın zaten tam).', 'good');
    } else {
      const gain = Math.min(h.maxMp - h.mp, 10);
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

  private applyFireRing(cx: number, cy: number, minDist: number, maxDist: number, turns: number): void {
    const h = this.state.hero;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const d = Math.hypot(dx, dy);
        if (d < minDist || d > maxDist) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (d > 0.5 && !this.hasClearShotTilePath(cx, cy, tx, ty)) continue;
        if (this.addOrRefreshHazard(tx, ty, 'fire', turns)) {
          if (h.x === tx && h.y === ty && !isWaterMaterial(this.getTile(tx, ty))) {
            h.burnTurns = 2;
            h.frozenTurns = 0;
            h.chillTurns = 0;
          }
          const en = this.getEnemyAt(tx, ty);
          if (en && !isWaterMaterial(this.getTile(tx, ty))) {
            en.burnTurns = 2;
            en.frozenTurns = 0;
            en.chillTurns = 0;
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

  private activateArtifact(art: Item): boolean {
    const h = this.state.hero;
    if ((art.charge ?? 0) <= 0) {
      const left = Math.max(1, 12 - (h.chargeCounter ?? 0));
      this.addLog(`${art.name} henüz dolmadı (${left} tur kaldı).`, 'warn');
      return false;
    }
    art.charge = (art.charge ?? 1) - 1;
    h.chargeCounter = 0;

    if (art.visual === 'art_cloak') {
      // +1 compensates for endHeroTurn() decrementing at end of activation turn -> gives 3 FULL turns of invisibility!
      h.invisibleTurns = art.power + 1;
      this.emit({ type: 'cloak', phase: 'hero', x: h.x, y: h.y, text: 'Gölge (3 Tur)!' });
      this.addLog(`Gölge Pelerini aktif! ${art.power} tam tur görünmezsin.`, 'memory');
      this.endHeroTurn();
      return true;
    }
    if (art.visual === 'art_chalice') {
      const before = h.hp;
      h.hp = Math.min(h.maxHp, h.hp + art.power);
      const gained = h.hp - before;
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1) });
      this.addLog(`Kan Kadehi can yeniledi (+${gained} Can).`, 'good');
      this.endHeroTurn();
      return true;
    }
    if (art.visual === 'art_lantern') {
      h.lanternBoostTurns = art.power + 1;
      this.refreshVisionAndEchoes();
      this.emit({ type: 'spark', phase: 'hero', x: h.x, y: h.y, text: '+3 Görüş!' });
      this.addLog(`Parlak Fener yandı! ${art.power} tur boyunca görüşün genişledi.`, 'memory');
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

  stepToward(tx: number, ty: number, useSpeedStep = false): { acted: boolean; stopAutoWalk: boolean; openedForge?: boolean; openedArmory?: boolean } {
    if (!this.state.alive) return { acted: false, stopAutoWalk: true };
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }
    const dx = Math.sign(tx - h.x);
    const dy = Math.sign(ty - h.y);
    if (dx === 0 && dy === 0) {
      this.waitTurn();
      return { acted: true, stopAutoWalk: true };
    }

    const nx = h.x + dx;
    const ny = h.y + dy;
    if (dx !== 0) h.facing = dx > 0 ? 1 : -1;

    const targetEnemy = this.getEnemyAt(nx, ny);
    if (targetEnemy) {
      this.heroAttack(targetEnemy, false);
      this.endHeroTurn(true);
      return { acted: true, stopAutoWalk: true };
    }

    const groundItem = this.getItemAt(nx, ny);
    if (groundItem && groundItem.kind === 'chest') {
      const opened = this.openChest(groundItem);
      if (!opened) return { acted: false, stopAutoWalk: true };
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
    // Solid Forge Anvil: interact when adjacent (NEVER walkable, even after its charges are spent!)
    if (tile === Tile.ForgeAnvil) {
      if (this.state.floor.forgeCharges > 0) {
        return { acted: true, stopAutoWalk: true, openedForge: true };
      }
      this.addLog('Bu bileme örsünün enerjisi tükendi.', 'info');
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
          desc: 'Bir zırhın korumasını +1 artırır (en fazla +5).',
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
    if (!isWalkableTile(tile)) return { acted: false, stopAutoWalk: true };
    if (dx !== 0 && dy !== 0) {
      if (!isWalkableTile(this.getTile(h.x + dx, h.y)) && !isWalkableTile(this.getTile(h.x, h.y + dy))) {
        return { acted: false, stopAutoWalk: true };
      }
    }

    const hadEnemyVisibleBefore = this.hasVisibleEnemy();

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
      const hiddenTier = f.grassHiddenKeys?.[gk];
      if (hiddenTier) {
        delete f.grassHiddenKeys[gk];
        const keyItem = createKeyItem(this.state.nextEntityId++, hiddenTier);
        this.addLog(`Çimenlerin arasından ${keyItem.name} çıktı!`, 'memory');
        this.emit({ type: 'pickup', phase: 'hero', x: h.x, y: h.y, itemVisual: keyItem.visual, text: keyItem.name });
        this.addToInventoryOrDrop(keyItem, h.x, h.y);
        foundGrassKey = true;
      } else if (Math.random() < 0.04) {
        const bonusTier: 'gold' | 'diamond' = Math.random() < 0.75 ? 'gold' : 'diamond';
        const keyItem = createKeyItem(this.state.nextEntityId++, bonusTier);
        this.addLog(`Çimenlerin arasından şans eseri ${keyItem.name} buldun!`, 'memory');
        this.emit({ type: 'pickup', phase: 'hero', x: h.x, y: h.y, itemVisual: keyItem.visual, text: keyItem.name });
        this.addToInventoryOrDrop(keyItem, h.x, h.y);
        foundGrassKey = true;
      }
    }

    // Automatically close any open door the hero just stepped off!
    this.closeEmptyOpenDoors();
    const isEncumberedNow = this.getHeroStats().encumbered;
    const didSpeedStep = useSpeedStep && h.speed > 0 && !isEncumberedNow;
    if (useSpeedStep && h.speed > 0 && isEncumberedNow) {
      this.addLog('Aşırı yük! Hız Adımı (SP) kilitli — yükünü azalt veya Güç artır.', 'warn');
    }
    if (didSpeedStep) h.speed--;

    const surface = isWaterMaterial(tile) ? 'water' : (tile === Tile.Grass || tile === Tile.GrassTrampled) ? 'grass' : 'stone';
    this.emit({ type: 'hero_step', phase: 'hero', x: h.x, y: h.y, fromX: prevX, fromY: prevY, surface, speedStep: didSpeedStep });

    let stopAutoWalk = foundGrassKey;
    let openedForge = false;

    // SLIPPERY FROZEN WATER: stepping on frozen water builds iceStreak & increasing chance to slide uncontrollably!
    if (tile === Tile.FrozenWater) {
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

    // Footstep noise emission (monsters can hear nearby footsteps even if facing away!)
    if (h.invisibleTurns <= 0) {
      const stNow = this.getHeroStats();
      const baseNoise = isWaterMaterial(tile) ? 4 : (tile === Tile.Grass || tile === Tile.GrassTrampled) ? 2 : 3;
      const noiseRadius = didSpeedStep ? 1 : Math.max(1, baseNoise - stNow.stealth);
      this.emitNoise(h.x, h.y, noiseRadius);
    }

    const steppedTile = this.getTile(h.x, h.y);
    if (steppedTile === Tile.TrapHidden || steppedTile === Tile.TrapRevealed) {
      this.setTile(h.x, h.y, Tile.TrapTriggered);
      const dmg = randInt(2, 4) + this.state.floor.depth;
      this.applyPhysicalDamageToHero(dmg, 'pierce', 'Gizli Diken Tuzağı', true);
      this.emit({ type: 'trap', phase: 'hero', x: h.x, y: h.y, value: dmg });
      stopAutoWalk = true;
    }

    // Armory hidden floor pressure plate -> covers ENTIRE Armory room in animated steel spikes (2 turns · 10+10 = 20 dmg)!
    const stepKey = `${h.x},${h.y}`;
    const plateIdx = (this.state.floor.armoryTriggerPlates ?? []).indexOf(stepKey);
    if (plateIdx !== -1 && this.state.alive) {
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

    // Room-entry discovery hook for special mechanic rooms!
    for (const rm of this.state.floor.rooms ?? []) {
      if (!rm.entered && h.x >= rm.x && h.x < rm.x + rm.w && h.y >= rm.y && h.y < rm.y + rm.h) {
        rm.entered = true;
        const rdef = ROOM_REGISTRY[rm.roomType];
        if (rdef?.entryLog) {
          this.addLog(rdef.entryLog, rdef.entryTone ?? 'memory');
          stopAutoWalk = true;
        }
      }
    }

    if (steppedTile === Tile.StairsDown) {
      this.addLog('Alt kata inen merdiven! İnmek için düğmeye dokun.', 'good');
      stopAutoWalk = true;
    }

    // Speed-step does NOT advance enemy turn! (RF3: normal movement is always 1 turn; Encumbrance locks SP & penalizes Spell Power!)
    if (didSpeedStep) {
      this.refreshVisionAndEchoes();
      saveGame(this.state);
      this.addLog(`Hız Adımı! (Kalan Hız: ${h.speed}/${h.maxSpeed})`, 'memory');
    } else {
      this.endHeroTurn(false);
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

  /** Returns the hero's INT-scaled single spell damage (RF3 clean number). */
  getSpellScaledDmg(spell: Item): number {
    const st = this.getHeroStats();
    return Math.max(1, Math.round((spell.dmg ?? 4) * (st.magicPowerPct / 100)));
  }

  /** Returns effective MP cost after staff discount (minimum 1 MP). */
  getSpellEffectiveMpCost(spell: Item): number {
    const st = this.getHeroStats();
    return Math.max(1, (spell.mpCost ?? spell.power ?? 4) - st.spellMpDiscount);
  }

  /**
   * 6-Element Spellcasting Engine:
   *  - Scales with INT (magicPowerPct), spends MP, bypasses physical immunity (Wraiths!),
   *    and interacts directly with TILE_MATERIALS (Fire ignites/melts, Water freezes/snuffs,
   *    Earth stuns & shatters frozen doors, Air knocks back 2 tiles into walls/traps/hazards,
   *    Light deals +50% to undead/shadow & reveals 3x3 traps/secret doors, Dark drains 50% HP)!
   */
  castSpellAtTile(spellItemId: number, gx: number, gy: number): { cast: boolean; hitEnemyId: number | null } {
    if (!this.state.alive) return { cast: false, hitEnemyId: null };
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Büyü yapamıyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { cast: true, hitEnemyId: null };
    }
    const spell = this.getItemById(spellItemId);
    if (!spell || spell.kind !== 'spellbook' || !spell.spellElement) return { cast: false, hitEnemyId: null };

    const mpCost = this.getSpellEffectiveMpCost(spell);
    if (h.mp < mpCost) {
      this.addLog(`Yetersiz Mana! ${spell.spellName ?? spell.name} için ${mpCost} Mana gerekli (Mevcut: ${h.mp}).`, 'warn');
      return { cast: false, hitEnemyId: null };
    }

    const elem = spell.spellElement;
    const maxR = spell.range ?? 4;
    if (gx === h.x && gy === h.y && elem !== 'light') {
      this.addLog('Bu büyüyü kendi üzerine atamazsın — bir hedef kare seç!', 'warn');
      return { cast: false, hitEnemyId: null };
    }
    if (Math.hypot(gx - h.x, gy - h.y) > maxR + 0.5) {
      this.addLog(`Menzil dışı! (${spell.spellName ?? spell.name} menzili: ${maxR} kare)`, 'warn');
      return { cast: false, hitEnemyId: null };
    }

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
        if (t === Tile.DoorClosed || t === Tile.DoorFrozen) {
          landX = pt.x;
          landY = pt.y;
          break;
        }
        if (!isWalkableTile(t)) {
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
    }

    if (elem === 'dark' && !hitEnemy) {
      this.addLog('Ruh Sömürüsü için menzilde bir düşman hedeflemelisin!', 'warn');
      return { cast: false, hitEnemyId: null };
    }

    // Spend MP & orient hero
    h.mp = Math.max(0, h.mp - mpCost);
    if (landX !== h.x) h.facing = landX > h.x ? 1 : -1;

    let dmg = hitEnemy ? this.getSpellScaledDmg(spell) : 0;
    let extraNote = '';
    const landTile = this.getTile(landX, landY);

    // 1. Element-specific damage modifiers & world interactions!
    if (elem === 'fire') {
      if (hitEnemy && isWaterMaterial(landTile)) {
        dmg = Math.max(1, Math.round(dmg * 0.75));
        this.emit({ type: 'steam_hiss', phase: 'hero', x: landX, y: landY });
        extraNote = ' (Su buharlaştırdı!)';
      } else {
        this.addOrRefreshHazard(landX, landY, 'fire', 3);
        if (hitEnemy && !isWaterMaterial(landTile)) {
          hitEnemy.burnTurns = Math.max(hitEnemy.burnTurns ?? 0, 2);
          hitEnemy.frozenTurns = 0;
          hitEnemy.chillTurns = 0;
          extraNote = ' (Yandı!)';
        }
      }
    } else if (elem === 'water') {
      this.addOrRefreshHazard(landX, landY, 'frost', 3);
      if (hitEnemy) {
        hitEnemy.burnTurns = 0;
        if (isWaterMaterial(landTile) || landTile === Tile.FrozenWater || (hitEnemy.chillTurns ?? 0) > 0) {
          hitEnemy.frozenTurns = Math.max(hitEnemy.frozenTurns ?? 0, 3);
          hitEnemy.chillTurns = 0;
          hitEnemy.charging = false;
          extraNote = ' (DONDU!)';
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
        hitEnemy.stunTurns = Math.max(hitEnemy.stunTurns ?? 0, 1);
        const brokeCharge = hitEnemy.charging;
        hitEnemy.charging = false;
        extraNote = brokeCharge ? ' (ŞARJ BOZULDU & SERSEM!)' : ' (Sersemledi!)';
      }
    } else if (elem === 'light') {
      if (hitEnemy && (hitEnemy.kind === 'skeleton' || hitEnemy.kind === 'wraith' || hitEnemy.kind === 'slime')) {
        dmg = Math.round(dmg * 1.5);
        extraNote = ' (Kutsal +%50!)';
      }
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
      if (revealedCount > 0) extraNote += ` (${revealedCount} gizli unsur açığa çıktı!)`;
    }

    // 2. Apply spell hit to enemy (always bypasses physical immunity like Gölge Tayfı!)
    let survivedId: number | null = null;
    if (hitEnemy) {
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
        const drain = Math.max(2, Math.floor(dmg * 0.5));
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
      if (elem === 'air' && hitEnemy.hp > 0) {
        const kdx = Math.sign(hitEnemy.x - h.x);
        const kdy = Math.sign(hitEnemy.y - h.y);
        for (let step = 0; step < 2; step++) {
          const nx = hitEnemy.x + kdx;
          const ny = hitEnemy.y + kdy;
          const nt = this.getTile(nx, ny);
          const blocked =
            !isWalkableTile(nt) || nt === Tile.DoorClosed ||
            !!this.getEnemyAt(nx, ny) || (nx === h.x && ny === h.y);
          if (blocked) {
            kbWallBonus = 3;
            hitEnemy.hp -= kbWallBonus;
            extraNote = ` (Duvara çarptı +${kbWallBonus}!)`;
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
            hitEnemy.burnTurns = Math.max(hitEnemy.burnTurns ?? 0, 2);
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

      const killed = hitEnemy.hp <= 0;
      const totalShown = dmg;
      this.emit({
        type: 'hero_spell', phase: 'hero',
        fromX: h.x, fromY: h.y, x: landX, y: landY, targetX: landX, targetY: landY,
        element: elem, actorId: hitEnemy.id, enemyKind: hitEnemy.kind,
        value: totalShown, killed,
        text: `-${totalShown}`,
      });
      if (elem === 'earth' && !killed) {
        this.emit({ type: 'stun', phase: 'hero', x: hitEnemy.x, y: hitEnemy.y, text: 'SERSEM!' });
      }

      if (killed) {
        this.addLog(`${spell.spellName ?? spell.name} ${hitEnemy.name} hedefine -${totalShown} vurdu${extraNote}!`, 'good');
        this.onEnemyKilled(hitEnemy);
      } else {
        survivedId = hitEnemy.id;
        this.addLog(`${spell.spellName ?? spell.name} → ${hitEnemy.name} -${totalShown}${extraNote}`, 'memory');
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
          ? `${spell.spellName ?? spell.name} engele çarptı.${extraNote}`
          : `${spell.spellName ?? spell.name} hedef kareye uygulandı.${extraNote}`,
        'memory'
      );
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
        this.emit({ type: 'damage', phase: 'hero', x: en.x, y: en.y, value: 10, text: '-10' });
      }
      if (en.hp <= 0) this.onEnemyKilled(en);
    }
  }

  private openChest(chest: Item): boolean {
    const h = this.state.hero;
    const cx = chest.x!, cy = chest.y!;
    if (cx !== h.x) h.facing = cx > h.x ? 1 : -1;

    const tier = chest.chestTier ?? 'normal';
    if (tier === 'gold' || tier === 'diamond') {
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
    }

    this.state.groundItems = this.state.groundItems.filter((i) => i.id !== chest.id);

    const depth = Math.max(1, this.state.floor.depth);
    // Drop revealed loot ON THE GROUND at the chest's tile so the player sees it & walks onto it!
    if (chest.keyGuaranteedQuality) {
      // Hard difficulty without key on same floor: GUARANTEED Quality (+1) item OR Artifact!
      const loot = rollGuaranteedQualityOrArtifact(depth, this.state.nextEntityId++);
      loot.x = cx;
      loot.y = cy;
      this.state.groundItems.push(loot);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: loot.visual, itemQuality: loot.quality });
      return true;
    }

    if (tier === 'diamond') {
      const loot = rollQualityEquipmentDrop(depth + 1, this.state.nextEntityId++);
      loot.x = cx;
      loot.y = cy;
      this.state.groundItems.push(loot);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: loot.visual, itemQuality: loot.quality });
      return true;
    }

    if (tier === 'gold') {
      const loot = rollQualityEquipmentDrop(depth, this.state.nextEntityId++);
      loot.x = cx;
      loot.y = cy;
      this.state.groundItems.push(loot);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: loot.visual, itemQuality: loot.quality });
      return true;
    }

    if (Math.random() < 0.80) {
      const loot = rollRandomLoot(depth, this.state.nextEntityId++);
      loot.x = cx;
      loot.y = cy;
      this.state.groundItems.push(loot);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: loot.visual, itemQuality: loot.quality });
    } else {
      const gold = randInt(20, 42) * depth;
      const goldItem: Item = {
        id: this.state.nextEntityId++,
        kind: 'gold', visual: 'gold', name: 'Altın Sikke', desc: 'Zindan altını.',
        x: cx, y: cy, power: gold,
      };
      this.state.groundItems.push(goldItem);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: 'gold', isGold: true });
    }
    return true;
  }

  private pickupItem(item: Item): void {
    const px = item.x ?? this.state.hero.x;
    const py = item.y ?? this.state.hero.y;
    const stolenFromDuelist = item.kind === 'key' && (item.belongsToDuelist || this.isTileInDuelistHall(px, py));
    this.state.groundItems = this.state.groundItems.filter((i) => i.id !== item.id);
    delete item.droppedByHero;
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
    if (item.kind === 'potion' || item.kind === 'food' || item.kind === 'whetstone' || item.kind === 'armorkit' || item.kind === 'key') {
      const existing = h.inventory.find((i) => i.kind === item.kind && i.visual === item.visual && i.potionColor === item.potionColor && i.chestTier === item.chestTier);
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
    this.addLog(`${this.getItemDisplayName(item)} çantaya alındı.`, 'good');
  }

  waitTurn(): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    const dangerNear = this.state.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= 2);
    const onSpikes = (this.state.floor.armorySpikes ?? []).some((s) => s.x === h.x && s.y === h.y);
    const onHazard = !!this.getHazardAt(h.x, h.y);
    if (!dangerNear && !onSpikes && !onHazard && h.hunger >= 30 && h.hp < h.maxHp) {
      h.hp = Math.min(h.maxHp, h.hp + 1);
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: 1 });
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

    const nextDepth = Math.max(1, this.state.floor.depth + 1);
    if (this.state.sandbox) this.state.sandbox.isTestMode = false;
    const gen = generateFloor(nextDepth, this.state.nextEntityId, this.state.activePotionColors, this.state.difficulty);
    this.state.nextEntityId = gen.nextId;
    this.state.floor = gen.floor;
    this.state.enemies = gen.enemies;
    this.state.groundItems = gen.items;
    h.x = gen.floor.spawnX;
    h.y = gen.floor.spawnY;

    this.refreshVisionAndEchoes();
    this.emit({ type: 'stairs', phase: 'hero', x: h.x, y: h.y });
    this.addLog(`Kat ${nextDepth} · Level Generator zindanına indin.`, 'memory');
    saveGame(this.state);
  }

  private rechargeArtifacts(amount: number): void {
    for (const it of this.getEquippedItems()) {
      if (it.kind === 'artifact' && it.maxCharge) {
        it.charge = Math.min(it.maxCharge, (it.charge ?? 0) + amount);
      }
    }
  }

  isSurpriseAttack(enemy: Enemy): boolean {
    const h = this.state.hero;
    return enemy.state === 'sleeping' || h.invisibleTurns > 0 || !enemy.sawHeroLastTurn;
  }

  private provokeEnemy(enemy: Enemy): void {
    const h = this.state.hero;
    if (enemy.passiveUntilHit) {
      enemy.passiveUntilHit = false;
      enemy.angryTurns = 0;
      enemy.state = 'hunting';
      enemy.lastSeenX = h.x;
      enemy.lastSeenY = h.y;
      enemy.sawHeroLastTurn = true;
      if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
      if (enemy.kind === 'duelist') {
        this.addLog(`${enemy.name} kılıcını çekti: "Düello kabul edildi!"`, 'danger');
      } else if (enemy.kind === 'duelist_archer') {
        this.addLog(`${enemy.name} yayını gerdi: "Bizi hafife alma!"`, 'danger');
      } else {
        this.addLog(`${enemy.name} canlandı ve saldırıya geçti!`, 'danger');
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

  private heroAttack(enemy: Enemy, isRangedShot: boolean): void {
    const h = this.state.hero;
    const st = this.getHeroStats();
    const w = this.getItemById(h.equipment.weapon);
    const wVis = w?.visual;
    const wGrip: '1h' | '2h' | undefined = w ? computeWeaponGrip(w.visual, w.weight ?? 6, w.ranged) : undefined;

    const isSurprise = this.isSurpriseAttack(enemy);
    if (h.invisibleTurns > 0) h.invisibleTurns = 0;

    // Spectral / special monsters that CANNOT take regular physical damage unless Surprised (or hit by Magic)!
    if (enemy.requiresSurpriseForPhysical && !isSurprise) {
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
      this.addLog(`${enemy.name} fiziksel saldırıyı durdurdu! Sürpriz saldırı veya büyü kullan!`, 'warn');
      return;
    }

    // Awaken passive Forge Statues OR provoke the honorable Red Duelist (and his Archer friend!)
    this.provokeEnemy(enemy);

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
    const isUnstable = isWaterMaterial(enemyTile) || enemyTile === Tile.FrozenWater;
    const isCrit = isSurprise || isUnstable || (Math.random() * 100 < st.critChance);
    const critExtra = w?.weaponTrait === 'backstab' ? 50 : 0;
    let raw = st.dmg;
    if (isCrit) raw = Math.round(raw * (1 + (st.critDmgPct + critExtra) / 100));

    // 3. RF3 Protection roll: 0..enemy.prot (bypassed completely by Armor-Piercing weapons!)
    const enemyDef = w?.weaponTrait === 'pierce_armor' ? 0 : randInt(0, enemy.prot);
    let dmg = Math.max(0, raw - enemyDef);

    if (dmg <= 0) {
      this.emit({
        type: 'hero_attack', phase: 'hero',
        x: enemy.x, y: enemy.y, fromX: h.x, fromY: h.y, targetX: enemy.x, targetY: enemy.y,
        actorId: enemy.id, enemyKind: enemy.kind, dmgType: st.dmgType, weaponVisual: wVis, weaponGrip: wGrip, ranged: isRangedShot,
        value: 0, zeroReason: 'blocked', text: 'ENGELLENDİ!',
      });
      this.addLog(`${enemy.name} korumasıyla darbeni tamamen engelledi!`, 'warn');
      return;
    }

    // 4. ICE SHATTER BONUS: Striking a frozen enemy breaks the ice for +2..4 bonus ice damage!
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

    enemy.hp -= dmg;
    enemy.hitFlash = 1;
    const killed = enemy.hp <= 0;

    const typeLabel = st.dmgType === 'slash' ? 'Kesme' : st.dmgType === 'pierce' ? 'Delme' : 'Ezme';
    const popText = isSurprise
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
      value: dmg, crit: isCrit, surprise: isSurprise, killed,
      text: popText,
    });

    // Staff Battlemage synergy: melee strikes with a Staff channel Mana back to the hero!
    if (!isRangedShot && st.manaOnHit > 0 && h.mp < h.maxMp) {
      const beforeMp = h.mp;
      h.mp = Math.min(h.maxMp, h.mp + st.manaOnHit);
      const mpGain = h.mp - beforeMp;
      if (mpGain > 0) {
        this.addLog(`Asa vuruşu +${mpGain} Mana kazandırdı.`, 'memory');
      }
    }

    if (killed) {
      this.onEnemyKilled(enemy);
    } else {
      const shatterNote = shatterBonus > 0 ? ` (+${shatterBonus} Buz Kırılması!)` : '';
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

      // RF3 Weapon Trait: KNOCKBACK (Maces / Hammers / Titan Fist) — pushes target 1 tile; wall slam = +3 dmg & 1t STUN!
      if (!isRangedShot && w?.weaponTrait === 'knockback' && enemy.hp > 0) {
        const kdx = Math.sign(enemy.x - h.x);
        const kdy = Math.sign(enemy.y - h.y);
        const kx = enemy.x + kdx;
        const ky = enemy.y + kdy;
        const kt = this.getTile(kx, ky);
        const blocked = !isWalkableTile(kt) || kt === Tile.DoorClosed || kt === Tile.DoorFrozen || !!this.getEnemyAt(kx, ky);
        if (!blocked) {
          const ox = enemy.x;
          const oy = enemy.y;
          enemy.x = kx;
          enemy.y = ky;
          enemy.charging = false;
          this.emit({ type: 'knockback', phase: 'hero', fromX: ox, fromY: oy, x: kx, y: ky, actorId: enemy.id, text: 'GERİ İTİLDİ!' });
          this.addLog(`${enemy.name} geriye savruldu!`, 'memory');
        } else {
          const slamDmg = 3;
          enemy.hp -= slamDmg;
          enemy.stunTurns = Math.max(enemy.stunTurns ?? 0, 1);
          enemy.charging = false;
          this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, value: slamDmg, text: `DUVAR -${slamDmg} · SERSEM!` });
          this.addLog(`${enemy.name} duvara çarptı (-${slamDmg} & 1 tur Sersemledi)!`, 'memory');
          if (enemy.hp <= 0) this.onEnemyKilled(enemy);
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
        const cProt = randInt(0, other.prot);
        const cDmg = Math.max(1, st.dmg - cProt);
        other.hp -= cDmg;
        other.hitFlash = 1;
        other.state = 'hunting';
        other.lastSeenX = h.x;
        other.lastSeenY = h.y;
        this.emit({ type: 'damage', phase: 'hero', x: other.x, y: other.y, actorId: other.id, value: cDmg, text: `SAVURMA -${cDmg}` });
        if (other.hp <= 0) {
          this.addLog(`Savurma ${other.name} düşmanını da indirdi (-${cDmg})!`, 'good');
          this.onEnemyKilled(other);
        } else {
          this.addLog(`Savurma ${other.name} hedefine de vurdu (-${cDmg})!`, 'memory');
        }
      }
    }
  }

  private onEnemyKilled(enemy: Enemy): void {
    const h = this.state.hero;
    h.kills++;
    this.state.enemies = this.state.enemies.filter((e) => e.id !== enemy.id);
    this.addLog(`${enemy.name} yenildi (+${enemy.xpValue} TP).`, 'good');
    this.gainXp(enemy.xpValue);

    if (enemy.kind === 'skeleton' && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) <= 1) {
      this.applyPhysicalDamageToHero(3, 'pierce', 'İskelet Kemik Patlaması', true);
    }

    // Guaranteed drop (e.g. hidden Whetstone from Living Statue, Quality item from Red Duelist, Gold hoard from Archer!)
    if (enemy.guaranteedDrop) {
      const drop = enemy.guaranteedDrop;
      drop.x = enemy.x;
      drop.y = enemy.y;
      this.state.groundItems.push(drop);
      if (drop.kind === 'gold') {
        this.addLog(`${enemy.name} yenildi — yerden ${drop.power} altın saçıldı!`, 'good');
      } else {
        this.addLog(`${enemy.name} yenildi — içinden ${drop.name} düştü!`, 'memory');
      }
    } else if (Math.random() < 0.55) {
      const gold = randInt(5, 14) * this.state.floor.depth;
      this.state.groundItems.push({
        id: this.state.nextEntityId++,
        kind: 'gold', visual: 'gold', name: 'Altın Sikke', desc: 'Zindan altını.',
        x: enemy.x, y: enemy.y, power: gold,
      });
    }
  }

  private gainXp(amount: number): void {
    const h = this.state.hero;
    h.xp += amount;
    while (h.xp >= h.nextXp) {
      h.xp -= h.nextXp;
      h.level++;
      h.nextXp = Math.round(h.nextXp * 1.55);
      h.statPoints += 1; // Player spends +1 point in Stats sheet!
      this.recalcDerivedVitals(false);
      h.hp = Math.min(h.maxHp, h.hp + 6);
      h.mp = h.maxMp;
      this.emit({ type: 'levelup', phase: 'hero', x: h.x, y: h.y, text: `SV ${h.level}! (+1 Stat)` });
      this.addLog(`Seviye ${h.level}! +1 Stat Puanı (Portrene tıkla).`, 'memory');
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

    // 1. Evade check (complete dodge -> ISKALANDI!)
    if (attacker && Math.random() * 100 < st.evade) {
      this.emit({ type: 'evade', phase: 'enemy', x: h.x, y: h.y, fromX: attacker.x, fromY: attacker.y, actorId: attacker.id, ranged: isRanged, zeroReason: 'evaded', text: 'ISKALANDI!' });
      this.addLog(`${sourceName} saldırısı ıskalandı (Kaçınma)!`, 'good');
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

    // 2. RF3 Protection Roll (0 .. st.prot) + Physical Passive (+ Ice Shatter bonus if Hero is frozen!)
    const defRoll = randInt(0, st.prot);
    const passiveRed = st.physPassive[dmgType] ?? 0;
    let finalDmg = Math.max(0, rawDmg - defRoll - passiveRed);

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
      if (this.state.alive && attacker) {
        const lbl = dmgType === 'slash' ? 'Kesme' : dmgType === 'pierce' ? 'Delme' : 'Ezme';
        const shNote = heroShatter > 0 ? ` · Buz kırıldı +${heroShatter}!` : '';
        this.addLog(`${sourceName} vurdu (-${finalDmg} ${lbl}, Zırh ${defRoll + passiveRed}${shNote}).`, 'danger');
      }
    } else if (attacker) {
      this.addLog(`Zırhın ${sourceName} darbesini tamamen engelledi!`, 'good');
    }
    return finalDmg > 0;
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

    // 3. Elemental Resist (% full reduction on remaining damage — 6 Magic Elements!)
    const resistMap: Record<MagicElement, number> = {
      dark: st.resistDark,
      light: st.resistLight,
      fire: st.resistFire,
      water: st.resistWater,
      earth: st.resistEarth,
      air: st.resistAir,
    };
    const elemResist = resistMap[element] ?? 0;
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
        water: 'Su', earth: 'Toprak', air: 'Hava',
      };
      this.addLog(`${sourceName} ${nameMap[element]} büyüsü attı (-${finalDmg} Can).`, 'danger');
    }
    return true;
  }

  private applyRawHpLoss(amount: number, sourceName: string, emitDirect = true): void {
    const h = this.state.hero;
    const god = !!this.state.sandbox?.godMode;
    h.hp = Math.max(god ? 1 : 0, h.hp - amount);
    h.hitFlash = 1;
    if (emitDirect) {
      this.emit({ type: 'damage', phase: 'enemy', x: h.x, y: h.y, value: amount, text: `-${amount}` });
    }
    if (!god && h.hp <= 0) {
      this.state.alive = false;
      this.state.deathCause = sourceName;
      this.emit({ type: 'death', phase: 'enemy', x: h.x, y: h.y });
      this.addLog(`${sourceName} seni alt etti. Kayıt silindi.`, 'danger');
      clearSave();
    }
  }

  private endHeroTurn(inCombat = false): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    this.state.turn++;

    // Slower, gentler hunger drain: walking drains 0.25/turn (400 steps!), fighting drains 0.6/turn!
    const prevHunger = h.hunger;
    const drain = inCombat ? 0.6 : 0.25;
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

    if (h.invisibleTurns > 0) h.invisibleTurns--;
    if (h.lanternBoostTurns > 0) h.lanternBoostTurns--;

    if (h.bleedTurns > 0) {
      h.bleedTurns--;
      this.applyRawHpLoss(1, 'Veba Kanaması', true);
      if (!this.state.alive) return;
    }

    // Process Fire Waves, Grass Ignition, Frost Storms, Burning & Freezing!
    this.processHazardsAndStatuses();
    if (!this.state.alive) return;

    // Passive HP & Mana regeneration ONLY works when not hungry (hunger >= 30)!
    if (h.hunger >= 30) {
      h.regenCounter++;
      if (h.regenCounter >= 10) {
        h.regenCounter = 0;
        const adj = this.state.enemies.some((e) => e.hp > 0 && Math.max(Math.abs(e.x - h.x), Math.abs(e.y - h.y)) <= 1);
        if (!adj && h.hp < h.maxHp) h.hp++;
      }
      if (this.state.turn % 4 === 0 && h.mp < h.maxMp) h.mp++;
    }

    // Speed-Step regenerates every 6 turns
    h.speedRegenCounter++;
    if (h.speedRegenCounter >= 6) {
      h.speedRegenCounter = 0;
      if (h.speed < h.maxSpeed) h.speed++;
    }

    // Artifact Recharge Clock: +1 charge every 12 turns!
    const needsCharge = this.getEquippedItems().some(
      (it) => it.kind === 'artifact' && it.maxCharge && (it.charge ?? 0) < it.maxCharge
    );
    if (needsCharge) {
      h.chargeCounter = (h.chargeCounter ?? 0) + 1;
      if (h.chargeCounter >= 12) {
        h.chargeCounter = 0;
        this.rechargeArtifacts(1);
        this.addLog('Artifakt şarjı doldu!', 'memory');
      }
    } else {
      h.chargeCounter = 0;
    }

    this.closeEmptyOpenDoors();
    this.refreshVisionAndEchoes();
    this.processEnemies();
    this.processRespawns();
    this.closeEmptyOpenDoors();
    this.refreshVisionAndEchoes();
    saveGame(this.state);
  }

  /**
   * Resolves expanding Fire Potion waves, flammable Grass spread, Frost Storms,
   * Burning (5-8 fire dmg/turn, extinguishes in water or 2 turns off fire),
   * and Freezing (2 turns inside frost storm -> frozen 5-8 turns!).
   */
  private processHazardsAndStatuses(): void {
    const f = this.state.floor;
    const h = this.state.hero;
    if (!f.hazards) f.hazards = [];
    if (!f.fireWaves) f.fireWaves = [];

    // 1. Expand 1-tile circular Fire Potion waves (center extinguishes 1 turn before outer ring -> spreads out AND dies out from center!)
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
    const newFlammableFires: Array<[number, number]> = [];
    for (const hz of f.hazards) {
      if (hz.kind !== 'fire') continue;
      const ht = this.getTile(hz.x, hz.y);
      if (!isFlammableMaterial(ht)) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = hz.x + dx;
        const ny = hz.y + dy;
        const nt = this.getTile(nx, ny);
        if (isFlammableMaterial(nt) && !this.getHazardAt(nx, ny)) {
          newFlammableFires.push([nx, ny]);
        }
      }
    }
    for (const [gx, gy] of newFlammableFires) {
      const mat = getTileMaterial(this.getTile(gx, gy));
      this.addOrRefreshHazard(gx, gy, 'fire', mat.burnDuration ?? 3);
    }

    // 3. Hero hazard & elemental status resolution
    const heroTile = this.getTile(h.x, h.y);
    const heroHazard = this.getHazardAt(h.x, h.y);
    let heroJustFroze = false;
    if (heroHazard && (heroHazard.kind === 'heal' || heroHazard.kind === 'mana')) {
      f.hazards = f.hazards.filter((hz) => hz !== heroHazard);
      this.applyPoolEffectToHero(heroHazard.kind, h.x, h.y);
    }
    if (isWaterMaterial(heroTile) && h.burnTurns > 0) {
      h.burnTurns = 0;
      this.addLog('Su üzerindeki alevleri söndürdü!', 'good');
    }
    if (heroHazard?.kind === 'fire' && !isWaterMaterial(heroTile)) {
      h.burnTurns = 2;
      h.chillTurns = 0;
      h.frozenTurns = 0;
    } else if (heroHazard?.kind === 'frost') {
      h.burnTurns = 0;
      if (h.frozenTurns <= 0) {
        if (h.chillTurns >= 1) {
          h.chillTurns = 0;
          h.frozenTurns = randInt(5, 8);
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

    // Hero burning damage (5-8 fire dmg, reduced by Fire Resist; extinguishes 2 turns after leaving fire!)
    if (h.burnTurns > 0) {
      const st = this.getHeroStats();
      const rawFire = randInt(5, 8);
      const fireDmg = Math.max(1, Math.round(rawFire * (1 - st.resistFire / 100)));
      this.addLog(`Alevler seni yakıyor! (-${fireDmg} Ateş)`, 'danger');
      this.applyRawHpLoss(fireDmg, 'Alevler', true);
      if (!this.state.alive) return;
      if (heroHazard?.kind !== 'fire') {
        h.burnTurns--;
        if (h.burnTurns <= 0) this.addLog('Üzerindeki alevler söndü.', 'good');
      }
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
      if (eHazard && (eHazard.kind === 'heal' || eHazard.kind === 'mana')) {
        f.hazards = f.hazards.filter((hz) => hz !== eHazard);
        this.applyPoolEffectToEnemy(eHazard.kind, enemy, enemy.x, enemy.y);
      }
      if (isWaterMaterial(eTile) && (enemy.burnTurns ?? 0) > 0) {
        enemy.burnTurns = 0;
      }
      if (eHazard?.kind === 'fire' && !isWaterMaterial(eTile)) {
        this.provokeEnemy(enemy);
        enemy.burnTurns = 2;
        enemy.chillTurns = 0;
        enemy.frozenTurns = 0;
        if (enemy.state === 'sleeping') enemy.state = 'hunting';
      } else if (eHazard?.kind === 'frost') {
        this.provokeEnemy(enemy);
        enemy.burnTurns = 0;
        if ((enemy.frozenTurns ?? 0) <= 0) {
          if ((enemy.chillTurns ?? 0) >= 1) {
            enemy.chillTurns = 0;
            enemy.frozenTurns = randInt(5, 8);
            if (this.isVisible(enemy.x, enemy.y)) {
              this.emit({ type: 'frost_burst', phase: 'hero', x: enemy.x, y: enemy.y });
              this.addLog(`${enemy.name} buz tuttu (${enemy.frozenTurns} tur)!`, 'memory');
            }
          } else {
            enemy.chillTurns = 1;
            if (enemy.state === 'sleeping') enemy.state = 'hunting';
          }
        }
      } else {
        enemy.chillTurns = 0;
      }

      if ((enemy.burnTurns ?? 0) > 0) {
        const fireDmg = randInt(5, 8);
        enemy.hp -= fireDmg;
        enemy.hitFlash = 1;
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', x: enemy.x, y: enemy.y, value: fireDmg, text: `-${fireDmg}` });
        }
        if (enemy.hp <= 0) {
          this.addLog(`${enemy.name} alevlerde kül oldu!`, 'good');
          this.onEnemyKilled(enemy);
          continue;
        }
        if (eHazard?.kind !== 'fire') {
          enemy.burnTurns = Math.max(0, (enemy.burnTurns ?? 1) - 1);
        }
      }
    }

    // 5. Material-Driven Hazard Decay:
    //  - Expiring Fire converts ANY flammable tile (Grass, Door, Wooden Bridge) -> burnResult + leaves 'ash' decal!
    //  - Expiring Frost pours Water & cleans any dirty 'ash' decal!
    //  - Expiring Heal/Mana pools pour Colored Water & clean any dirty 'ash' decal!
    const remaining: typeof f.hazards = [];
    for (const hz of f.hazards) {
      hz.turns--;
      if (hz.turns <= 0) {
        const curT = this.getTile(hz.x, hz.y);
        if (hz.kind === 'fire') {
          const mat = getTileMaterial(curT);
          if (mat.flammable && mat.burnResult !== undefined) {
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
            this.emit({ type: 'damage', phase: 'hero', x: en.x, y: en.y, value: 10, text: '-10' });
          }
          if (en.hp <= 0) this.onEnemyKilled(en);
        }
      }
      f.armorySpikes = nextSpikes;
    }
  }

  /**
   * Sound & Hearing System: alerts monsters within their hearingRange & noise radius
   * so they investigate where the sound came from even if they weren't looking your way!
   */
  emitNoise(nx: number, ny: number, noiseRadius: number): void {
    if (noiseRadius <= 0) return;
    for (const e of this.state.enemies) {
      if (e.hp <= 0 || e.passiveUntilHit || (e.frozenTurns ?? 0) > 0) continue;
      const dist = Math.hypot(e.x - nx, e.y - ny);
      const baseCap = Math.min(e.hearingRange ?? 4, noiseRadius);
      // Sleeping monsters require louder or closer sounds to wake (reduced hearing while asleep!)
      const hearCap = e.state === 'sleeping' ? Math.max(0, baseCap - 2) : baseCap;
      if (hearCap > 0 && dist <= hearCap + 0.35) {
        const wasSleeping = e.state === 'sleeping';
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
        if (wasSleeping && this.isVisible(e.x, e.y)) {
          this.addLog(`${e.name} sesi duyup uyandı!`, 'warn');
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
    const dx = h.x - enemy.x;
    const dy = h.y - enemy.y;
    const dist = Math.hypot(dx, dy);
    const vRange = enemy.visionRange ?? 5;
    if (dist > vRange + 0.35) return false;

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
    if (this.state.sandbox?.isTestMode) return;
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
    const interval = activeCount === 0 ? Math.max(12, Math.round(profile.respawnIntervalTurns * 0.65)) : profile.respawnIntervalTurns;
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
    for (const enemy of this.state.enemies) {
      if (enemy.hp <= 0 || !this.state.alive) continue;
      // Passive Forge Statues & Duelists stay harmless until provoked — EXCEPT angry Duelist counting down over a stolen key!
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
        enemy.charging = false;
        enemy.sawHeroLastTurn = false;
        continue;
      }

      const distCheb = Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y));
      const distEuclid = Math.hypot(enemy.x - h.x, enemy.y - h.y);

      // SLEEPING MONSTERS: closed eyes! Only wake up if hero comes inside their sleepNoticeDist (reduced by Stealth!) or makes noise!
      if (enemy.state === 'sleeping') {
        const stHero = this.getHeroStats();
        const noticeDist = Math.max(1, (enemy.sleepNoticeDist ?? 3) - stHero.stealth);
        if (h.invisibleTurns <= 0 && distEuclid <= noticeDist + 0.25 && hasLineOfSight(this.state.floor, enemy.x, enemy.y, h.x, h.y)) {
          enemy.state = 'hunting';
          enemy.lastSeenX = h.x;
          enemy.lastSeenY = h.y;
          enemy.sawHeroLastTurn = true;
          enemy.lookDx = Math.sign(h.x - enemy.x);
          enemy.lookDy = Math.sign(h.y - enemy.y);
          if (h.x !== enemy.x) enemy.facing = h.x > enemy.x ? 1 : -1;
          if (this.isVisible(enemy.x, enemy.y)) this.addLog(`${enemy.name} seni fark edip uyandı!`, 'warn');
        } else {
          enemy.sawHeroLastTurn = false;
        }
        continue;
      }

      const seesHero = this.canEnemySeeHero(enemy);

      if (seesHero) {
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
        this.applyMagicDamageToHero(spellDmg, enemy.magicElement, enemy.name, enemy);
        continue;
      }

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
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'AĞIR DARBE!' });
          this.addLog('Boşluk Muhafızı baltasını kaldırdı! Yana kaç!', 'warn');
          continue;
        }

        const landed = this.applyPhysicalDamageToHero(enemy.dmg, enemy.dmgType, enemy.name, false, enemy);
        if (landed && this.state.alive && enemy.kind === 'rat' && Math.random() < 0.25) {
          h.bleedTurns = 3;
          this.addLog(`${enemy.name} Kanama açtı!`, 'danger');
        }
        continue;
      }

      if (enemy.state === 'hunting') {
        if (enemy.x === enemy.lastSeenX && enemy.y === enemy.lastSeenY) {
          enemy.state = 'wandering';
          continue;
        }
        this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
      } else if (enemy.state === 'wandering' && Math.random() < 0.45) {
        this.tryMoveEnemy(enemy, enemy.x + randInt(-1, 1), enemy.y + randInt(-1, 1));
      }
    }
  }

  private moveEnemyOneStepToward(enemy: Enemy, gx: number, gy: number): void {
    const dx = Math.sign(gx - enemy.x);
    const dy = Math.sign(gy - enemy.y);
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

    // Smart A* fallback when blocked by pillars, banquet tables, or concave corners!
    const path = findPath(
      this.state.floor,
      enemy.x,
      enemy.y,
      gx,
      gy,
      (x, y) => {
        if (x === gx && y === gy) return false;
        const other = this.getEnemyAt(x, y);
        return !!other && other.id !== enemy.id;
      },
      true
    );
    if (path.length > 0) {
      this.tryMoveEnemy(enemy, path[0].x, path[0].y);
    }
  }

  private tryMoveEnemy(enemy: Enemy, nx: number, ny: number): boolean {
    const h = this.state.hero;
    if (nx === h.x && ny === h.y) return false;
    const tile = this.getTile(nx, ny);
    if (!isWalkableTile(tile)) return false;
    if (this.getEnemyAt(nx, ny)) return false;

    const dx = nx - enemy.x, dy = ny - enemy.y;
    if (dx !== 0 && dy !== 0) {
      if (!isWalkableTile(this.getTile(enemy.x + dx, enemy.y)) && !isWalkableTile(this.getTile(enemy.x, enemy.y + dy))) return false;
    }

    if (tile === Tile.DoorClosed) {
      this.setTile(nx, ny, Tile.DoorOpen);
      // Stepping through a closed door leaves the monster open to a classic doorway Surprise Attack on the next turn!
      enemy.sawHeroLastTurn = false;
      if (this.isVisible(nx, ny)) this.emit({ type: 'door', phase: 'enemy', x: nx, y: ny });
    }
    if (tile === Tile.Grass) {
      this.setTile(nx, ny, Tile.GrassTrampled);
    }
    enemy.lookDx = dx;
    enemy.lookDy = dy;
    if (nx !== enemy.x) enemy.facing = nx > enemy.x ? 1 : -1;
    enemy.x = nx;
    enemy.y = ny;

    // Enemies stepping onto traps trigger them too (great tactical synergy with kiting & knockback!)
    if (tile === Tile.TrapHidden || tile === Tile.TrapRevealed) {
      this.setTile(nx, ny, Tile.TrapTriggered);
      const trapDmg = randInt(2, 4) + this.state.floor.depth;
      enemy.hp -= trapDmg;
      enemy.hitFlash = 1;
      if (this.isVisible(nx, ny)) {
        this.emit({ type: 'trap', phase: 'enemy', x: nx, y: ny, value: trapDmg, text: `TUZAK -${trapDmg}!` });
        this.addLog(`${enemy.name} diken tuzağına bastı (-${trapDmg})!`, 'memory');
      }
      if (enemy.hp <= 0) {
        this.onEnemyKilled(enemy);
        return true;
      }
    }

    // Frozen water is slippery for enemies too (35% chance to slide 1 extra tile)!
    if (tile === Tile.FrozenWater && Math.random() < 0.35) {
      const sx = nx + dx, sy = ny + dy;
      const stTile = this.getTile(sx, sy);
      if (
        isWalkableTile(stTile) && stTile !== Tile.DoorClosed &&
        !this.getEnemyAt(sx, sy) && !(sx === h.x && sy === h.y)
      ) {
        enemy.x = sx;
        enemy.y = sy;
        if (this.isVisible(sx, sy)) {
          this.emit({ type: 'ice_slide', phase: 'enemy', fromX: nx, fromY: ny, x: sx, y: sy, text: 'KAYDI!' });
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
