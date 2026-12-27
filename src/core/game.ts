import {
  applyQualityToItem,
  computeWeaponGrip,
  createChestItem,
  createEnemyForDepth,
  createFoodItem,
  createKeyItem,
  createPotionItem,
  createScrollItem,
  createShuffledPotionSession,
  createShuffledScrollSession,
  createSpellbookItem,
  createStarterItem,
  CURSE_INFO,
  isEquippableCurseable,
  generateFloor,
  NECKLACE_VISUAL_LABELS,
  POTION_COLOR_LABELS,
  POTION_EFFECT_INFO,
  RING_VISUAL_LABELS,
  rollGuaranteedQualityOrArtifact,
  rollMonsterDrop,
  rollQualityEquipmentDrop,
  rollRandomLoot,
  SCROLL_EFFECT_INFO,
  SCROLL_GLYPH_LABELS,
  SCROLL_GLYPHS,
} from './dungeon';
import { computeFOV, findPath, hasLineOfSight, isWalkableTile, Point } from './fov';
import { getTileMaterial, isFlammableMaterial, isWaterMaterial } from './materials';
import { affinityText, DamageKind, getAffinity, getBaseAffinity, isFlying, KIND_SPECS } from './bestiary';
import { getBiome, getFloorStep } from './biomes';
import { getFloorProfile, getRegionInfo, pickWeightedEnemy, ROOM_REGISTRY } from './rooms';
import { clearSave, hasSeenTip, loadGame, markTipSeen, saveGame, updateRecords } from './save';
import { buildAllShowcaseItems, generateDummyRoom, generateTestArena, TEST_MONSTER_CELLS } from './testArena';
import {
  AdjustableStatKey,
  Enemy,
  EnemyKind,
  EquipSlotKey,
  FloorRoomProp,
  GameDifficulty,
  GameEvent,
  GameMode,
  GameState,
  HeroStatsSummary,
  Item,
  ItemQuality,
  LearnedSpell,
  LogEntry,
  MagicElement,
  PhysDamageType,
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
} from './types';

export const MAX_ENCHANT = 2;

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

  constructor(existingState?: GameState | null) {
    if (existingState && existingState.alive) {
      this.state = existingState;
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

  createNewRun(difficultyOverride?: GameDifficulty, mode: GameMode = 'dungeon', startDepth = 1, starter?: StarterChoice): GameState {
    clearSave();
    const difficulty: GameDifficulty = difficultyOverride ?? getSavedDifficulty();
    savePreferredDifficulty(difficulty);
    const { potionTable, potionShapes, activePotionColors } = createShuffledPotionSession();
    const { scrollTable, activeScrollGlyphs } = createShuffledScrollSession();
    const isTestMode = mode === 'test';
    const isDummyMode = mode === 'dummy';
    const isSandboxFloor = isTestMode || isDummyMode;
    const defaultItemQuality: ItemQuality = -1;
    const gen = isDummyMode
      ? generateDummyRoom(100)
      : isTestMode
        ? generateTestArena(100, potionTable, activePotionColors, defaultItemQuality, activeScrollGlyphs)
        : generateFloor(startDepth, 100, activePotionColors, difficulty, activeScrollGlyphs);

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
      if (this.getGameMode() === 'dungeon') updateRecords({ hitDmg: dmg });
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

  // 7.5 First-Time Contextual Tip Emitter (shown at most once across sessions!)
  private emitTipOnce(tipId: TipId): void {
    if (this.getGameMode() !== 'dungeon') return;
    if (hasSeenTip(tipId)) return;
    markTipSeen(tipId);
    const msgs: Record<TipId, string> = {
      affinity: 'Zaaf ve Direnç: Her canavar türü başka bir hasara dayanıksızdır. İskeleti ez, hayvanı del, balçığı kes, koru söndür.',
      surprise: 'Sürpriz Saldırı: Seni görmeyen veya uyuyan düşmana ilk vuruşun her zaman kritik vurur.',
      noise: 'Gürültü: Ağır adımlar ve su sıçramaları yakındaki düşmanları uyandırır; çimenler sesini kısar.',
      water_crit: 'Suda Kritik: Su veya buz üstünde dengesini kaybeden hedeflere her vuruş garanti kritik olur.',
      heavy_attack: 'Ağır Darbe: Kırmızı uyarılı saldırı bir sonraki tur çok sert iner — geri çekil veya siper al.',
    };
    this.emit({ type: 'tip', phase: 'hero', x: this.state.hero.x, y: this.state.hero.y, tipId, text: msgs[tipId] });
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
    offer.sold = true;
    const bought = { ...offer.item, id: this.state.nextEntityId++ };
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

  getGameMode(): GameMode {
    if (this.state?.sandbox?.mode) return this.state.sandbox.mode;
    return this.state?.sandbox?.isTestMode ? 'test' : 'dungeon';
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
        ? `Zorluk: ${label} (+%20 düşman · -1 yemek · anahtar garantisiz, ödül garantili Kaliteli/Artifakt!)`
        : diff === 'easy'
          ? `Zorluk: ${label} (-%20 düşman · +1 yemek · sandık anahtarı aynı katta garanti.)`
          : `Zorluk: ${label} (Dengeli düşman & yemek · sandık anahtarı aynı katta garanti.)`,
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
    let bonusMp = 0;
    let bonusMaxWeight = 0;
    let bonusMaxSpeed = 0;
    let bonusMinDmg = 0;
    let bonusMaxDmg = 0;
    let lifesteal = 0;
    let onHitKnockback = 0;
    let waterSplashLevel = 0;
    let armorPenPct = 0;
    let magicPenPct = 0;
    let luckDropPct = 0;
    let luckHighTierPct = 0;
    const physPassive: Record<PhysDamageType, number> = { slash: 0, pierce: 0, crush: 0 };
    const elementDmgBonus: Record<MagicElement, number> = { fire: 0, water: 0, earth: 0, air: 0, light: 0, dark: 0 };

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
      if (it.bonusElement && it.bonusElementDmgPct) {
        elementDmgBonus[it.bonusElement] = (elementDmgBonus[it.bonusElement] ?? 0) + it.bonusElementDmgPct;
      }
      if (it.spellMpDiscount) spellMpDiscount += it.spellMpDiscount;
      if (it.manaOnHit) manaOnHit += it.manaOnHit;
      if (it.bonusMp) bonusMp += it.bonusMp;
      if (it.bonusMaxWeight) bonusMaxWeight += it.bonusMaxWeight;
      if (it.bonusMaxSpeed) bonusMaxSpeed += it.bonusMaxSpeed;
      if (it.bonusMinDmg) bonusMinDmg += it.bonusMinDmg;
      if (it.bonusMaxDmg) bonusMaxDmg += it.bonusMaxDmg;
      if (it.lifesteal) lifesteal += it.lifesteal;
      if (it.onHitKnockback) onHitKnockback += it.onHitKnockback;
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

    // Overweight penalty (3.7): never touches Damage or Defense! Every 2 overweight adds +1 Noise and -3% Evade!
    const weightSteps = Math.floor(overweight / 2);
    const weightNoisePen = weightSteps;
    const weightEvadePen = weightSteps * 3;

    // Noise Range (Gürültü — kaç kare öteden adım sesinin duyulduğu; taban 4 kare, +3 if Loud Steps curse, +1 per 2 overweight!)
    const stealth = Math.max(0, rawStealth + (off.stealth ?? 0));
    const noiseRange = Math.max(0, 4 - stealth + weightNoisePen + (hasLoudStepsCurse ? 3 : 0) + (off.noise ?? 0));
    const critChance = Math.max(0, Math.min(100, Math.round((gearCritChance + bloodCurseStacks * 10 + (off.critChance ?? 0)) * 10) / 10));
    // Critical Damage: base +50% (+ gear + blood curse + offset)
    const critDmgPct = Math.max(0, 50 + gearCritDmgPct + bloodCurseStacks * 10 + (off.critDmgPct ?? 0));
    // Core Attributes (every single point counts directly!):
    //  - Güç:      +5 Can, +1 Tavan Hasar, +2 Yük
    //  - Çeviklik: +%5 Kaçınma, +1 Taban Hasar, +1 Hız
    //  - Zeka:     +%5 Büyü Gücü, +5 Mana, +%5 Büyü Koruması
    const halfIfBrittle = (v: number) => (hasBrittleCurse ? Math.floor(v / 2) : v);
    const totalEvade = halfIfBrittle(Math.max(0, Math.min(95, agi * 5 + rawEvade - weightEvadePen + (off.evade ?? 0))));
    const totalProtection = halfIfBrittle(Math.max(0, Math.min(95, int * 5 + protection + (off.protection ?? 0))));

    // Weapon Damage Range from hero's perspective (min >= 1, zero random weapon miss):
    //  - Çeviklik adds +1 Taban Hasar (minDmg) + ring bonusMinDmg
    //  - Güç adds +1 Tavan Hasar (maxDmg) + ring bonusMaxDmg
    //  - Dull weapon curse: -1 Taban & -1 Tavan!
    const isRanged = !!w?.ranged;
    const range = w?.range ?? (w?.ranged ? 4 : 1);
    const dmgType: PhysDamageType = (h.anvilHeartTurns ?? 0) > 0 ? 'crush' : (w?.dmgType ?? 'crush');
    const anvilProt = (h.anvilHeartTurns ?? 0) > 0 ? 6 : 0;
    const baseMin = w ? (w.minDmg ?? w.dmg ?? 1) : 1;
    const baseMax = w ? (w.maxDmg ?? w.dmg ?? 2) : 2;
    const dullPen = hasDullCurse ? 1 : 0;
    const minDmg = Math.max(1, baseMin + agi + bonusMinDmg - dullPen + (off.dmg ?? 0));
    const maxDmg = Math.max(minDmg, baseMax + str + bonusMaxDmg - dullPen + (off.dmg ?? 0));
    // Spell Power Bonus %: +5% per INT + gear - overweight * 10%
    const magicPowerPct = Math.max(-90, int * 5 + bonusMagicPowerPct - overweight * 10 + (off.magicPowerPct ?? 0));

    return {
      str, int, agi,
      weight, maxWeight, overweight, encumbered,
      minDmg,
      maxDmg,
      dmg: maxDmg,
      dmgType,
      weaponTrait: w?.weaponTrait,
      isRanged, range,
      magicPowerPct,
      elementDmgBonus,
      spellMpDiscount,
      manaOnHit,
      critChance,
      critDmgPct,
      prot: halfIfBrittle(Math.max(0, prot + anvilProt + (off.prot ?? 0))),
      physPassive,
      protection: totalProtection,
      evade: totalEvade,
      resistDark: halfIfBrittle(Math.max(0, Math.min(100, resistDark + (off.resistDark ?? 0)))),
      resistLight: halfIfBrittle(Math.max(0, Math.min(100, resistLight + (off.resistLight ?? 0)))),
      resistFire: halfIfBrittle(Math.max(0, Math.min(100, resistFire + (off.resistFire ?? 0)))),
      resistWater: halfIfBrittle(Math.max(0, Math.min(100, resistWater + (off.resistWater ?? 0)))),
      resistEarth: halfIfBrittle(Math.max(0, Math.min(100, resistEarth + (off.resistEarth ?? 0)))),
      resistAir: halfIfBrittle(Math.max(0, Math.min(100, resistAir + (off.resistAir ?? 0)))),
      sight: Math.max(1, Math.min(20, sight + (off.sight ?? 0))),
      maxSpeed: Math.max(1, agi + bonusMaxSpeed + (off.maxSpeed ?? 0)),
      noiseRange,
      stealth,
      bonusMp,
      bonusMaxWeight,
      bonusMaxSpeed,
      bonusMinDmg,
      bonusMaxDmg,
      lifesteal,
      onHitKnockback,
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
   * (+1 Taban per Çeviklik + ring bonusMinDmg, +1 Tavan per Güç + ring bonusMaxDmg, minus Dull curse if known).
   */
  getEffectiveWeaponDamage(item: Item, extraEnchant = 0): { min: number; max: number } {
    const st = this.getHeroStats();
    const off: SandboxStatOffsets = this.state.hero.statOffsets ?? {};
    const dullPen = item.cursed && item.cursedKnown && item.curseId === 'dull' ? 1 : 0;
    const baseMin = (item.minDmg ?? item.dmg ?? 1) + extraEnchant;
    const baseMax = (item.maxDmg ?? item.dmg ?? baseMin) + extraEnchant;
    const min = Math.max(1, baseMin + st.agi + st.bonusMinDmg - dullPen + (off.dmg ?? 0));
    const max = Math.max(min, baseMax + st.str + st.bonusMaxDmg - dullPen + (off.dmg ?? 0));
    return { min, max };
  }

  allocateStat(attr: 'str' | 'int' | 'agi'): boolean {
    const h = this.state.hero;
    if (!this.state.alive || h.statPoints <= 0) return false;
    h.statPoints--;
    h[attr]++;
    this.recalcDerivedVitals(false);
    const label = attr === 'str' ? 'Güç' : attr === 'int' ? 'Zeka' : 'Çeviklik';
    this.addLog(`${label} +1 artırıldı!`, 'good');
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
      h.mp = Math.max(0, Math.min(h.maxMp, h.mp + delta));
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
    sb.mode = 'dungeon';
    sb.isTestMode = false;
    sb.revealAll = false;
    const gen = generateFloor(depth, this.state.nextEntityId, this.state.activePotionColors, this.state.difficulty, this.state.activeScrollGlyphs ?? []);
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
    let bonusHp = 0;
    for (const it of this.getEquippedItems()) {
      if (it.bonusHp) bonusHp += it.bonusHp;
    }
    const nextMaxHp = Math.max(1, 20 + (h.level - 1) * 4 + st.str * 5 + bonusHp - st.bloodCurseStacks * 10 + (off.maxHp ?? 0));
    const hpDiff = nextMaxHp - h.maxHp;
    h.maxHp = nextMaxHp;
    if (fill) h.hp = nextMaxHp;
    else if (hpDiff > 0) h.hp = Math.min(h.maxHp, h.hp + hpDiff);
    else if (h.hp > h.maxHp) h.hp = h.maxHp;

    const nextMaxMp = Math.max(0, 5 + st.int * 5 + st.bonusMp + (off.maxMp ?? 0));
    const mpDiff = nextMaxMp - h.maxMp;
    h.maxMp = nextMaxMp;
    if (fill) h.mp = nextMaxMp;
    else if (mpDiff > 0) h.mp = Math.min(h.maxMp, h.mp + mpDiff);
    else if (h.mp > h.maxMp) h.mp = h.maxMp;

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

    if (currentSlot) eq[currentSlot] = null;
    eq[targetSlot] = itemId;
    item.lastEquipSlot = targetSlot;
    this.recalcDerivedVitals(false);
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
    this.endHeroTurn();
    return true;
  }

  unequipSlot(slot: EquipSlotKey): boolean {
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
      let healGain = 0;
      if (item.visual === 'food_apple' && h.hp < h.maxHp) {
        const prev = h.hp;
        h.hp = Math.min(h.maxHp, h.hp + 2);
        healGain = h.hp - prev;
      } else if (item.visual === 'food_cooked_meat' && h.hp < h.maxHp) {
        const prev = h.hp;
        h.hp = Math.min(h.maxHp, h.hp + 8);
        healGain = h.hp - prev;
      }
      this.consumeStackable(idx);
      const popLbl = healGain > 0 ? `+${gained} Tokluk · +${healGain} Can` : `+${gained} Tokluk`;
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: Math.max(gained, 1), itemVisual: item.visual, text: popLbl });
      this.addLog(`${item.name} yedin (${popLbl}).`, 'good');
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
    if (this.getEquippedSlotOf(itemId) && orig.cursed) {
      orig.cursedKnown = true;
      this.emit({ type: 'curse_bind', phase: 'hero', x: h.x, y: h.y, text: 'LANETLİ!' });
      this.addLog(`${this.getItemDisplayName(orig)} lanetli — fırlatılamaz!`, 'danger');
      saveGame(this.state);
      return false;
    }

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
      const isSurprise = this.isSurpriseAttack(hitEnemy); // uyandırmadan önce bakılır
      this.provokeEnemy(hitEnemy);
      hitEnemy.state = 'hunting';
      hitEnemy.lastSeenX = h.x;
      hitEnemy.lastSeenY = h.y;
      hitEnemy.hitFlash = 1;

      if (hitEnemy.requiresSurpriseForPhysical && !isSurprise) {
        this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: hitEnemy.id, enemyKind: hitEnemy.kind, x: hitEnemy.x, y: hitEnemy.y, value: 0, zeroReason: 'stopped', text: 'DURDURULDU!' });
        this.addLog(`Fırlattığın ${thrown.name} ${hitEnemy.name} içinden geçti!`, 'warn');
      } else {
        let baseRaw = 1;
        if (thrown.kind === 'weapon' && thrown.dmg !== undefined) {
          baseRaw = Math.max(1, Math.round(thrown.dmg * 0.6));
        }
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

  private addOrRefreshHazard(x: number, y: number, kind: 'fire' | 'frost' | 'heal' | 'mana' | 'poison', turns: number): boolean {
    const f = this.state.floor;
    if (x < 0 || y < 0 || x >= f.width || y >= f.height) return false;
    const t = this.getTile(x, y);
    if (!isWalkableTile(t) && t !== Tile.DoorClosed && t !== Tile.DoorFrozen) return false;

    if (!f.hazards) f.hazards = [];
    if (!f.doorHp) f.doorHp = {};
    if (!f.decals) f.decals = {};
    const mat = getTileMaterial(t);

    if (kind === 'poison') {
      if (t === Tile.DoorClosed || t === Tile.DoorFrozen) return false;
      const existing = f.hazards.find((hz) => hz.x === x && hz.y === y && hz.kind === 'poison');
      if (existing) existing.turns = Math.max(existing.turns, turns);
      else f.hazards.push({ x, y, kind: 'poison', turns });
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

  private getHazardAt(x: number, y: number): { x: number; y: number; kind: 'fire' | 'frost' | 'heal' | 'mana' | 'poison'; turns: number } | undefined {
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

  recordDiscoveredAffinity(kind: EnemyKind, dmg: DamageKind, mult: number): void {
    if (!this.state.discoveredAffinities) this.state.discoveredAffinities = {};
    const entry = this.state.discoveredAffinities[kind] ?? {};
    entry[dmg] = mult;
    this.state.discoveredAffinities[kind] = entry;
  }

  revealAllAffinitiesForKind(kind: EnemyKind): void {
    const allKinds: DamageKind[] = ['slash', 'pierce', 'crush', 'fire', 'water', 'earth', 'air', 'light', 'dark', 'poison'];
    if (!this.state.discoveredAffinities) this.state.discoveredAffinities = {};
    const entry = this.state.discoveredAffinities[kind] ?? {};
    const live = this.state.enemies.find((e) => e.kind === kind && e.hp > 0);
    for (const dk of allKinds) {
      entry[dk] = live ? getAffinity(live, dk) : getBaseAffinity(kind, dk);
    }
    this.state.discoveredAffinities[kind] = entry;
  }

  private recordRecentHeroDmg(dmg: number): void {
    if (dmg <= 0) return;
    const h = this.state.hero;
    if (!h.recentDmgLog || h.recentDmgLog.length === 0) h.recentDmgLog = [0, 0, 0, 0, 0];
    h.recentDmgLog[0] = (h.recentDmgLog[0] ?? 0) + dmg;
  }

  private activateArtifact(art: Item): boolean {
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
        h.mp = Math.min(h.maxMp, snap.mp);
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

  stepToward(tx: number, ty: number, useSpeedStep = false): { acted: boolean; stopAutoWalk: boolean; openedForge?: boolean; openedArmory?: boolean; openedMerchant?: boolean } {
    if (!this.state.alive) return { acted: false, stopAutoWalk: true };
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Hareket edemiyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { acted: true, stopAutoWalk: true };
    }
    if ((h.stunTurns ?? 0) > 0) {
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

    const targetEnemy = this.getEnemyAt(nx, ny);
    if (targetEnemy) {
      this.heroAttack(targetEnemy, false);
      this.endHeroTurn(true);
      return { acted: true, stopAutoWalk: true };
    }

    // 7.1 Stepping onto / tapping the Traveling Merchant opens the Shop!
    const merch = this.state.floor.merchant;
    if (merch && merch.x === nx && merch.y === ny) {
      return { acted: true, stopAutoWalk: true, openedMerchant: true };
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
    const propAtTarget = (this.state.floor.roomProps ?? []).find(
      (p) => !p.used && p.kind !== 'crumble' && p.kind !== 'mirror_panel' && p.x === nx && p.y === ny
    );
    if (propAtTarget) {
      const interacted = this.interactRoomProp(propAtTarget);
      if (interacted) {
        this.endHeroTurn();
        return { acted: true, stopAutoWalk: true };
      }
      return { acted: false, stopAutoWalk: true };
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
    if (!isWalkableTile(tile)) return { acted: false, stopAutoWalk: true };
    if (dx !== 0 && dy !== 0) {
      if (!isWalkableTile(this.getTile(h.x + dx, h.y)) && !isWalkableTile(this.getTile(h.x, h.y + dy))) {
        return { acted: false, stopAutoWalk: true };
      }
    }

    const hadEnemyVisibleBefore = this.hasVisibleEnemy();

    // #30 Kestirme kapı (One-Way Shortcut Door): yalnızca arka tarafından açılır!
    const owd = (this.state.floor.oneWayDoors ?? []).find((d) => !d.unlocked && d.x === nx && d.y === ny);
    if (owd) {
      if (h.x === owd.x + owd.openDx && h.y === owd.y + owd.openDy) {
        owd.unlocked = true;
        this.emit({ type: 'spark', phase: 'hero', x: nx, y: ny, text: 'KESTİRME AÇILDI!' });
        this.addLog('Kestirme kapının demir sürgüsünü çektin — kalıcı kısayol açıldı!', 'good');
      } else {
        this.emit({ type: 'door_locked', phase: 'hero', x: h.x, y: h.y, targetX: nx, targetY: ny, text: 'Tıkanmış olmalı...' });
        this.addLog('Kapı kıpırdamadı — arkadan sürgülenmiş olmalı!', 'warn');
        return { acted: false, stopAutoWalk: true };
      }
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

    const stStep = this.getHeroStats();
    const surface = isWaterMaterial(tile) ? 'water' : (tile === Tile.Grass || tile === Tile.GrassTrampled) ? 'grass' : 'stone';
    this.emit({
      type: 'hero_step', phase: 'hero', x: h.x, y: h.y, fromX: prevX, fromY: prevY,
      surface, speedStep: didSpeedStep, loudStep: stStep.hasLoudStepsCurse,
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

    // Çöken Zemin: sağlam çatlak taşa basınca çökme sayacı başlar (ağır yükte 1 tur, normalde 2 tur)!
    const crumbleHere = (this.state.floor.roomProps ?? []).find((p) => p.kind === 'crumble' && p.x === h.x && p.y === h.y);
    if (crumbleHere && crumbleHere.crumbleTimer === 0) {
      const heavy = this.getHeroStats().encumbered || this.getHeroStats().weight >= 14;
      crumbleHere.crumbleTimer = heavy ? 1 : 2;
      this.addLog(`Altındaki çatlak taş sarsıldı — ${crumbleHere.crumbleTimer} tur sonra çökecek!`, 'warn');
    }

    // Footstep noise emission (matches hero's Gürültü stat in tiles: Stone +0, Water +1, Grass -1, +3 if Loud Steps curse!)
    if (h.invisibleTurns <= 0) {
      const stNow = this.getHeroStats();
      const tileMod = isWaterMaterial(tile) ? 1 : (tile === Tile.Grass || tile === Tile.GrassTrampled) ? -1 : 0;
      const rawStepNoise = Math.max(0, 4 + tileMod - stNow.stealth + (stNow.hasLoudStepsCurse ? 3 : 0) + (h.statOffsets?.noise ?? 0));
      const noiseRadius = didSpeedStep ? Math.min(1, rawStepNoise) : rawStepNoise;
      if (noiseRadius > 0) this.emitNoise(h.x, h.y, noiseRadius);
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
    this.endHeroTurn();
    return true;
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
  readScroll(itemId: number): { acted: boolean; needsModal?: 'trinket' | 'identify' | 'remove_curse'; scrollId?: number; wasUnidentified?: boolean } {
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
    const rawMp = 'mpCost' in spell && spell.mpCost !== undefined ? spell.mpCost : ('power' in spell ? spell.power : 4);
    return Math.max(1, rawMp - st.spellMpDiscount);
  }

  /**
   * 6-Element Spellcasting Engine (casts from hero.learnedSpells!):
   */
  castSpellAtTile(spellIdOrItemId: number, gx: number, gy: number): { cast: boolean; hitEnemyId: number | null } {
    if (!this.state.alive) return { cast: false, hitEnemyId: null };
    const h = this.state.hero;
    if (h.frozenTurns > 0) {
      this.addLog(`Donmuş haldesin! Büyü yapamıyorsun (${h.frozenTurns} tur).`, 'warn');
      this.endHeroTurn(false);
      return { cast: true, hitEnemyId: null };
    }
    const learned = this.getLearnedSpellById(spellIdOrItemId);
    const spell: { name: string; spellElement: MagicElement; dmg: number; mpCost: number; range: number } | null = learned
      ? learned
      : (() => {
          const it = this.getItemById(spellIdOrItemId);
          if (!it || it.kind !== 'spellbook' || !it.spellElement || it.isBlankBook) return null;
          return { name: it.spellName ?? it.name, spellElement: it.spellElement, dmg: it.dmg ?? 4, mpCost: it.mpCost ?? it.power ?? 4, range: it.range ?? 4 };
        })();
    if (!spell) return { cast: false, hitEnemyId: null };

    const mpCost = this.getSpellEffectiveMpCost(learned ?? this.getItemById(spellIdOrItemId)!);
    if (h.mp < mpCost) {
      this.addLog(`Yetersiz Mana! ${spell.name} için ${mpCost} Mana gerekli (Mevcut: ${h.mp}).`, 'warn');
      return { cast: false, hitEnemyId: null };
    }

    const elem = spell.spellElement;
    const maxR = spell.range ?? 4;
    if (gx === h.x && gy === h.y && elem !== 'light') {
      this.addLog('Bu büyüyü kendi üzerine atamazsın — bir hedef kare seç!', 'warn');
      return { cast: false, hitEnemyId: null };
    }
    if (Math.hypot(gx - h.x, gy - h.y) > maxR + 0.5) {
      this.addLog(`Menzil dışı! (${spell.name} menzili: ${maxR} kare)`, 'warn');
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
    h.mp = Math.max(0, h.mp - mpCost);
    if (landX !== h.x) h.facing = landX > h.x ? 1 : -1;

    let dmg = hitEnemy ? this.getSpellScaledDmg(learned ?? this.getItemById(spellIdOrItemId)!) : 0;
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
        if (hitEnemy && !isWaterMaterial(landTile) && getAffinity(hitEnemy, 'fire') > 0) {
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
          hitEnemy.chillTurns = 0;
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
      dmg = Math.round(dmg * spellAff);
      if (spellAff > 1) extraNote += ` (Zaaf ${String(spellAff).replace('.', ',')}×!)`;
      else if (spellAff < 1 && spellAff > 0) extraNote += ' (Direndi)';
      if (elem === 'water' && KIND_SPECS[hitEnemy.kind].family === 'ember' && !hitEnemy.soaked) {
        hitEnemy.soaked = true;
        if (hitEnemy.kind === 'forge_master') hitEnemy.prot = 1;
        extraNote += ' (Söndürüldü!)';
      }
      // 8.8 Reflecting Elite: bounces 35% of magical spell damage back at the caster!
      if (hitEnemy.eliteMod === 'reflecting' && dmg > 0 && spellAff > 0) {
        const refDmg = Math.max(1, Math.round(dmg * 0.35));
        h.hp = Math.max(1, h.hp - refDmg);
        this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, value: refDmg, text: `YANSITTI -${refDmg}!` });
        this.addLog(`${hitEnemy.name} büyünün bir kısmını sana yansıttı (-${refDmg} Can)!`, 'warn');
      }
    }

    // 2. Apply spell hit to enemy (respecting enemy magicProt reduced by hero's magicPenPct!)
    let survivedId: number | null = null;
    if (hitEnemy) {
      const stCast = this.getHeroStats();
      const rawEnemyMProt = hitEnemy.magicProt ?? 0;
      const effEnemyMProt = rawEnemyMProt > 0
        ? Math.max(0, Math.round(rawEnemyMProt * (1 - stCast.magicPenPct / 100)))
        : 0;
      const immune = spellAff === 0;
      if (immune || (effEnemyMProt > 0 && Math.random() * 100 < effEnemyMProt)) {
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
      if (elem === 'air' && hitEnemy.hp > 0 && hitEnemy.kind !== 'dummy' && !hitEnemy.isBoss) {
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

  private interactRoomProp(prop: FloorRoomProp): boolean {
    const h = this.state.hero;
    const f = this.state.floor;
    const depth = Math.max(1, f.depth);

    if (prop.kind === 'sarcophagus') {
      prop.used = true;
      if (prop.hasReward) {
        const loot = rollQualityEquipmentDrop(depth, this.state.nextEntityId++);
        loot.x = prop.x; loot.y = prop.y;
        this.state.groundItems.push(loot);
        this.emit({ type: 'chest', phase: 'hero', x: prop.x, y: prop.y, fromX: h.x, fromY: h.y, chestTier: 'normal', itemVisual: loot.visual, itemQuality: loot.quality });
        this.addLog(`Lahiti açtın — içinden ${this.getItemDisplayName(loot)} çıktı!`, 'good');
      } else {
        const sk = createEnemyForDepth('skeleton', depth, this.state.nextEntityId++, prop.x, prop.y);
        sk.state = 'hunting'; sk.lastSeenX = h.x; sk.lastSeenY = h.y;
        this.state.enemies.push(sk);
        this.emit({ type: 'spark', phase: 'enemy', x: prop.x, y: prop.y, text: 'İSKELET UYANDI!' });
        this.addLog('Lahit kapağı gıcırdadı — içinden bir Kalkanlı İskelet fırladı!', 'danger');
      }
      return true;
    }

    if (prop.kind === 'valve') {
      prop.used = true;
      let drained = 0;
      for (let y = Math.max(1, prop.y - 10); y < Math.min(f.height - 1, prop.y + 11); y++) {
        for (let x = Math.max(1, prop.x - 10); x < Math.min(f.width - 1, prop.x + 11); x++) {
          if (this.getTile(x, y) === Tile.Water) {
            this.setTile(x, y, Tile.Floor);
            drained++;
          }
        }
      }
      const ch = createChestItem(this.state.nextEntityId++, 'gold', prop.x, prop.y, depth + 1);
      this.state.groundItems.push(ch);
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
      this.emit({ type: 'spark', phase: 'hero', x: prop.x, y: prop.y, text: 'SULAR ÇEKİLDİ!' });
      this.addLog(`Vanayı çevirdin! ${drained} kare su çekildi, Altın Sandık açığa çıktı ve ${spawned} Sarnıç Avcısı fırladı!`, 'memory');
      return true;
    }

    if (prop.kind === 'smelter') {
      const eqW = this.getItemById(h.equipment.weapon);
      if (!eqW || eqW.kind !== 'weapon') {
        this.addLog('Eritme Ocağı için elinde bir silah kuşanılmış olmalı!', 'warn');
        return false;
      }
      const curQ = eqW.quality ?? -3;
      if (curQ >= 3) {
        this.addLog(`${this.getItemDisplayName(eqW)} zaten en üst malzeme kademesinde (Yeşimtaşı +3)!`, 'warn');
        return false;
      }
      const spares = h.inventory
        .filter((it) => it.kind === 'weapon' && it.id !== eqW.id)
        .sort((a, b) => (a.quality ?? -3) - (b.quality ?? -3));
      if (spares.length === 0) {
        this.addLog('Eritme Ocağı için çantanda eritecek yedek bir silahın daha olmalı!', 'warn');
        return false;
      }
      const sac = spares[0];
      const sacIdx = h.inventory.findIndex((i) => i.id === sac.id);
      if (sacIdx !== -1) h.inventory.splice(sacIdx, 1);
      const nextQ = (curQ + 1) as ItemQuality;
      eqW.quality = nextQ;
      eqW.minDmg = (eqW.minDmg ?? eqW.dmg ?? 1) + 1;
      eqW.maxDmg = (eqW.maxDmg ?? eqW.dmg ?? 2) + 1;
      eqW.dmg = eqW.maxDmg;
      eqW.power = eqW.maxDmg;
      prop.used = true;
      this.emit({ type: 'spark', phase: 'hero', x: prop.x, y: prop.y, text: 'MALZEME YÜKSELDİ!' });
      this.addLog(`Eritme Ocağı ${this.getItemDisplayName(sac)} silahını eritti — ${this.getItemDisplayName(eqW)} bir üst malzemeye yükseldi!`, 'good');
      return true;
    }

    if (prop.kind === 'memory_altar') {
      prop.used = true;
      const recalledKinds: EnemyKind[] = ['skeleton', 'cistern_stalker', 'ember_beetle', 'moon_monk'];
      const chosen = recalledKinds[(depth + prop.id) % recalledKinds.length];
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
        this.emit({ type: 'spark', phase: 'hero', x: prop.x, y: prop.y, text: '%30 İNDİRİM!' });
        this.addLog('Kurtardığın esir minnetle fısıldadı: "Gezgin Tüccara selamımı söyle, sana %30 indirim yapacak!"', 'good');
      } else {
        const amb = createEnemyForDepth(depth >= 6 ? 'mirror_wraith' : 'wraith', depth, this.state.nextEntityId++, prop.x, prop.y);
        amb.name = `Kılık Değiştirmiş ${amb.name}`;
        amb.state = 'hunting'; amb.lastSeenX = h.x; amb.lastSeenY = h.y;
        this.state.enemies.push(amb);
        this.emit({ type: 'spark', phase: 'enemy', x: prop.x, y: prop.y, text: 'PUSU!' });
        this.addLog('Hücredeki esir bir hayaletmiş — üstüne atıldı!', 'danger');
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
    if (!viaLockpick && (tier === 'gold' || tier === 'diamond')) {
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

    if (tier === 'diamond') {
      const loot = maybeDoubleCurse(rollQualityEquipmentDrop(depth + 1, this.state.nextEntityId++));
      loot.x = cx;
      loot.y = cy;
      this.state.groundItems.push(loot);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: loot.visual, itemQuality: loot.quality });
      return true;
    }

    if (tier === 'gold') {
      const loot = maybeDoubleCurse(rollQualityEquipmentDrop(depth, this.state.nextEntityId++));
      loot.x = cx;
      loot.y = cy;
      this.state.groundItems.push(loot);
      this.emit({ type: 'chest', phase: 'hero', x: cx, y: cy, fromX: h.x, fromY: h.y, chestTier: tier, itemVisual: loot.visual, itemQuality: loot.quality });
      return true;
    }

    const stChest = this.getHeroStats();
    const normalItemChance = Math.min(0.98, 0.80 + stChest.luckDropPct / 100);
    if (Math.random() < normalItemChance) {
      const loot = Math.random() * 100 < stChest.luckHighTierPct
        ? rollQualityEquipmentDrop(depth, this.state.nextEntityId++)
        : rollRandomLoot(depth, this.state.nextEntityId++, undefined, stChest.luckHighTierPct);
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
    if (item.kind === 'potion' || item.kind === 'scroll' || item.kind === 'food' || item.kind === 'whetstone' || item.kind === 'armorkit' || item.kind === 'key') {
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

  waitTurn(): void {
    if (!this.state.alive) return;
    const h = this.state.hero;
    const dangerNear = this.state.enemies.some((e) => e.hp > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= 2);
    const onSpikes = (this.state.floor.armorySpikes ?? []).some((s) => s.x === h.x && s.y === h.y);
    const onHazard = !!this.getHazardAt(h.x, h.y);
    if (!dangerNear && !onSpikes && !onHazard && h.hunger >= 30 && h.hp < h.maxHp) {
      h.hp = Math.min(h.maxHp, h.hp + 1);
      this.emit({ type: 'heal', phase: 'hero', x: h.x, y: h.y, value: 1, subtle: true });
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

    const nextDepth = Math.max(1, this.state.floor.depth + 1);
    const prevFloor = this.state.floor;
    const goingRichHard = !!(prevFloor.altStairs && h.x === prevFloor.altStairs.x && h.y === prevFloor.altStairs.y);
    if (this.state.sandbox) {
      this.state.sandbox.mode = 'dungeon';
      this.state.sandbox.isTestMode = false;
    }
    const gen = generateFloor(nextDepth, this.state.nextEntityId, this.state.activePotionColors, this.state.difficulty, this.state.activeScrollGlyphs ?? [], goingRichHard);
    this.state.nextEntityId = gen.nextId;
    this.state.floor = gen.floor;
    this.state.enemies = gen.enemies;
    this.state.groundItems = gen.items;
    h.x = gen.floor.spawnX;
    h.y = gen.floor.spawnY;

    // 7.7 Kat 25 Final Boss "Kendi Hatıran": mirrors the hero's weapon style & level!
    if (nextDepth === 25) {
      const mirror = this.state.enemies.find((e) => e.kind === 'memory_self');
      if (mirror) {
        const stH = this.getHeroStats();
        mirror.dmgType = stH.dmgType;
        mirror.dmg = Math.max(20, Math.round(stH.maxDmg * 0.8));
        mirror.prot = Math.max(3, Math.min(7, stH.prot));
        mirror.maxHp = Math.max(240, Math.round(h.maxHp * 2.8));
        mirror.hp = mirror.maxHp;
      }
    }

    updateRecords({ depth: nextDepth });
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
    if (gen.floor.merchant) {
      this.addLog('Giriş odasında Gezgin Tüccar tezgâhını kurmuş! Altınını harcamak için yanına git.', 'good');
    }
    saveGame(this.state);
  }

  private triggerVictory(): void {
    this.state.victory = true;
    updateRecords({ depth: 25, victory: true });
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

  isSurpriseAttack(enemy: Enemy): boolean {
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
    if (enemy.kind === 'cistern_crab' && !enemy.shellUsed && enemy.hp <= enemy.maxHp * 0.5) {
      enemy.shellUsed = true;
      enemy.shellTurns = 2;
      enemy.prot += 4;
      this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'KABUĞUNA ÇEKİLDİ' });
      this.addLog(`${enemy.name} kabuğuna çekildi (2 tur) — ezen bir darbe kabuğu açar!`, 'warn');
    }
  }

  /** Ezen darbe yengecin kabuğunu hasardan önce açar. */
  private crackShell(enemy: Enemy): void {
    if ((enemy.shellTurns ?? 0) <= 0) return;
    enemy.shellTurns = 0;
    enemy.prot = Math.max(0, enemy.prot - 4);
    this.applyControl(enemy, 'stun', 1);
    this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'KABUK AÇILDI!' });
    this.addLog(`${enemy.name} kabuğu darbeyle açıldı!`, 'good');
  }

  private isInMoonbeam(x: number, y: number): boolean {
    return (this.state.floor.moonShafts ?? []).some((m) => Math.max(Math.abs(m.x - x), Math.abs(m.y - y)) <= 1);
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
    const isUnstable = !isFlying(enemy.kind) && KIND_SPECS[enemy.kind].family !== 'deep'
      && (isWaterMaterial(enemyTile) || enemyTile === Tile.FrozenWater);
    if (st.dmgType === 'crush') this.crackShell(enemy);
    const isCrit = isSurprise || isUnstable || (Math.random() * 100 < st.critChance);
    const critExtra = w?.weaponTrait === 'backstab' ? 50 : 0;
    let raw = randInt(st.minDmg, st.maxDmg);
    if (isCrit) raw = Math.round(raw * (1 + (st.critDmgPct + critExtra) / 100));

    // Tür çarpanı (bestiary): zaaf / direnç, korumadan önce uygulanır.
    const aff = getAffinity(enemy, st.dmgType);
    this.recordDiscoveredAffinity(enemy.kind, st.dmgType, aff);
    const lensMul = enemy.lensMarked ? 1.5 : 1;
    if (enemy.lensMarked) enemy.lensMarked = false;
    raw = Math.round(raw * aff * lensMul);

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
    if (enemy.submerged) enemy.submerged = false;
    this.recordBestHit(dmg, w ? this.getItemDisplayName(w) : 'Yumruk');
    if (isSurprise) this.emitTipOnce('surprise');
    if (isUnstable) this.emitTipOnce('water_crit');
    if (enemy.kind === 'dummy' && enemy.hp <= 100) {
      enemy.hp = enemy.maxHp;
    }
    const killed = enemy.kind !== 'dummy' && enemy.hp <= 0;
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

    // Staff Battlemage synergy: melee strikes with a Staff channel Mana back to the hero!
    if (!isRangedShot && st.manaOnHit > 0 && h.mp < h.maxMp) {
      const beforeMp = h.mp;
      h.mp = Math.min(h.maxMp, h.mp + st.manaOnHit);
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
      this.onEnemyKilled(enemy, 'physical');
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

      // Weapon Trait KNOCKBACK + Niche Necklace İttirme (pushes target 1..N tiles; wall slam = +3 dmg & 1t STUN!)
      const kbSteps = (!isRangedShot && w?.weaponTrait === 'knockback' ? 1 : 0) + st.onHitKnockback;
      if (kbSteps > 0 && enemy.hp > 0 && enemy.kind !== 'dummy' && !enemy.isBoss) {
        const kdx = Math.sign(enemy.x - h.x);
        const kdy = Math.sign(enemy.y - h.y);
        const startX = enemy.x;
        const startY = enemy.y;
        let slammed = false;
        for (let step = 0; step < kbSteps; step++) {
          const kx = enemy.x + kdx;
          const ky = enemy.y + kdy;
          const kt = this.getTile(kx, ky);
          const blocked = !isWalkableTile(kt) || kt === Tile.DoorClosed || kt === Tile.DoorFrozen || !!this.getEnemyAt(kx, ky);
          if (!blocked) {
            enemy.x = kx;
            enemy.y = ky;
            enemy.charging = false;
          } else {
            slammed = true;
            const slamDmg = 3;
            enemy.hp -= slamDmg;
            enemy.stunTurns = Math.max(enemy.stunTurns ?? 0, 1);
            enemy.charging = false;
            this.emit({ type: 'stun', phase: 'hero', x: enemy.x, y: enemy.y, actorId: enemy.id, value: slamDmg, text: `DUVAR -${slamDmg} · SERSEM!` });
            this.addLog(`${enemy.name} duvara çarptı (-${slamDmg} & 1 tur Sersemledi)!`, 'memory');
            if (enemy.hp <= 0) this.onEnemyKilled(enemy, 'wall');
            break;
          }
        }
        if (enemy.x !== startX || enemy.y !== startY) {
          this.emit({ type: 'knockback', phase: 'hero', fromX: startX, fromY: startY, x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'GERİ İTİLDİ!' });
          if (!slammed) this.addLog(`${enemy.name} geriye savruldu!`, 'memory');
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
        if (other.requiresSurpriseForPhysical && !cSurprise) {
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
    h.kills++;
    this.state.enemies = this.state.enemies.filter((e) => e.id !== enemy.id);
    this.addLog(`${enemy.name} yenildi (+${enemy.xpValue} TP).`, 'good');
    this.gainXp(enemy.xpValue);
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
        this.addLog('Orman Geyiği ateşte kızardı — nefis Pişmiş Geyik Eti düştü (+75 Tokluk, +8 Can)!', 'good');
      } else {
        this.addLog('Orman Geyiği avlandı — Çiğ Geyik Eti düştü (ateşte pişirilebilir).', 'info');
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

    if (enemy.kind === 'skeleton') {
      if (!this.state.floor.fallenSkeletons) this.state.floor.fallenSkeletons = [];
      this.state.floor.fallenSkeletons.push({ x: enemy.x, y: enemy.y });
      if (this.state.floor.fallenSkeletons.length > 8) this.state.floor.fallenSkeletons.shift();
      if (Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) <= 1) {
        this.applyPhysicalDamageToHero(3, 'pierce', 'İskelet Kemik Patlaması', true);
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
    if (enemy.guaranteedDrop) {
      const drop = enemy.guaranteedDrop;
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
      // Smoothed XP curve (1.24x + 6): steady level progression all the way through Kat 25!
      h.nextXp = Math.round(h.nextXp * 1.24 + 6);
      h.statPoints += 1; // Player spends +1 point in Stats sheet!
      this.recalcDerivedVitals(false);
      h.hp = Math.min(h.maxHp, h.hp + 6);
      h.mp = h.maxMp;
      gained++;
    }
    if (gained > 0) {
      // Birden çok seviye tek yazıda: üst üste binip kahramanı kapatmasın
      this.emit({ type: 'levelup', phase: 'hero', x: h.x, y: h.y, text: `SV ${h.level}! (+${gained} Stat)` });
      this.addLog(`Seviye ${h.level}! +${gained} Stat Puanı (Portrene tıkla).`, 'memory');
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

    // 2. Fixed Protection (flat st.prot) + Physical Passive (+ Ice Shatter bonus if Hero is frozen!)
    // Ghost/Spectral monsters (Gölge Tayfı & Ayna Tayfı) phase straight through physical armor — Protection CANNOT block them!
    const isGhostPierce = attacker?.kind === 'wraith' || attacker?.kind === 'mirror_wraith';
    const defRoll = isGhostPierce ? 0 : st.prot;
    const passiveRed = isGhostPierce ? 0 : (st.physPassive[dmgType] ?? 0);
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
    return finalDmg > 0;
  }

  private triggerOnDamageGearCurses(): void {
    const h = this.state.hero;
    if (!this.state.alive) return;
    for (const it of this.getEquippedItems()) {
      if (it.kind === 'weapon' || !it.cursed || !it.curseId) continue;
      if (it.curseId === 'stagger' && Math.random() < 0.02) {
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
      this.advanceEquipmentIdentification('hit_taken');
      this.triggerOnDamageGearCurses();
    }
    return true;
  }

  private applyRawHpLoss(amount: number, sourceName: string, emitDirect = true): void {
    const h = this.state.hero;
    const god = !!this.state.sandbox?.godMode;
    h.hp = Math.max(god ? 1 : 0, h.hp - amount);
    h.hitFlash = 1;
    if (emitDirect) {
      this.emit({ type: 'damage', phase: 'enemy', target: 'hero', x: h.x, y: h.y, value: amount, text: `-${amount}` });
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

    if (h.invisibleTurns > 0) h.invisibleTurns--;
    if (h.lanternBoostTurns > 0) h.lanternBoostTurns--;
    if ((h.spellReflectTurns ?? 0) > 0) h.spellReflectTurns!--;
    if ((h.anvilHeartTurns ?? 0) > 0) h.anvilHeartTurns!--;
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
      if (h.rootTurns === 0) this.addLog('Ayağın kurtuldu!', 'good');
    }

    if (h.bleedTurns > 0) {
      h.bleedTurns--;
      this.applyRawHpLoss(1, 'Kanama', true);
      if (!this.state.alive) return;
    }

    // Usage-based auto-identification tick for equipped unidentified gear
    this.advanceEquipmentIdentification('turn');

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
    // Ay Tapınağı: huzmenin altında her tur +1 Mana (karşılığı: canEnemySeeHero'da 3 kare uzaktan görülmek)
    if (getBiome(this.state.floor.depth).id === 'moon' && h.mp < h.maxMp && this.isInMoonbeam(h.x, h.y)) h.mp++;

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
      if (prop.crumbleTimer <= 0) {
        prop.crumbleTimer = -1;
        this.emit({ type: 'trap', phase: 'enemy', x: prop.x, y: prop.y, text: 'ÇÖKTÜ!' });
        if (h.x === prop.x && h.y === prop.y) {
          const fallDmg = randInt(4, 7);
          this.applyRawHpLoss(fallDmg, 'Çöken Zemin', false);
          this.addLog(`Altındaki zemin çöktü (-${fallDmg} Can)!`, 'danger');
        }
      }
    }

    // Shift 5-turn recent damage log (for Blood Chalice) — waiting no longer charges artifacts!
    if (!h.recentDmgLog || h.recentDmgLog.length < 5) h.recentDmgLog = [0, 0, 0, 0, 0];
    h.recentDmgLog.unshift(0);
    if (h.recentDmgLog.length > 5) h.recentDmgLog.length = 5;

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

    // Hero burning damage (2-4 fire dmg, reduced by Fire Resist; extinguishes 2 turns after leaving fire!)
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
      if (eHazard && (eHazard.kind === 'heal' || eHazard.kind === 'mana')) {
        f.hazards = f.hazards.filter((hz) => hz !== eHazard);
        this.applyPoolEffectToEnemy(eHazard.kind, enemy, enemy.x, enemy.y);
      }
      if (isWaterMaterial(eTile) && (enemy.burnTurns ?? 0) > 0) {
        enemy.burnTurns = 0;
      }
      if (eHazard?.kind === 'fire' && getAffinity(enemy, 'fire') <= 0) {
        enemy.burnTurns = 0; // kor türü alevin içinde yürür
      } else if (eHazard?.kind === 'fire' && !isWaterMaterial(eTile)) {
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
            if (this.applyControl(enemy, 'frozen', randInt(5, 8)) && this.isVisible(enemy.x, enemy.y)) {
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
        const burnAff = getAffinity(enemy, 'fire');
        this.recordDiscoveredAffinity(enemy.kind, 'fire', burnAff);
        const fireDmg = Math.max(1, Math.round(randInt(5, 8) * burnAff));
        enemy.hp -= fireDmg;
        enemy.hitFlash = 1;
        if (enemy.kind === 'dummy' && enemy.hp <= 100) {
          enemy.hp = enemy.maxHp;
        }
        if (this.isVisible(enemy.x, enemy.y)) {
          this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, enemyKind: enemy.kind, value: fireDmg, affinity: burnAff, text: `-${fireDmg}` });
        }
        this.onEnemyWounded(enemy, 'fire');
        if (enemy.kind !== 'dummy' && enemy.hp <= 0) {
          this.addLog(`${enemy.name} alevlerde kül oldu!`, 'good');
          this.onEnemyKilled(enemy, 'fire');
          continue;
        }
        if (eHazard?.kind !== 'fire') {
          enemy.burnTurns = Math.max(0, (enemy.burnTurns ?? 1) - 1);
        }
      }

      // 6.2 Poison Cloud damages monsters too (except Spore Sac itself)!
      const poisonAff = getAffinity(enemy, 'poison');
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
    }

    // 5. Material-Driven Hazard Decay (+ cook any Raw Venison sitting on a Fire tile!)
    for (const gi of this.state.groundItems) {
      if (gi.visual === 'food_raw_meat' && gi.x !== undefined && gi.y !== undefined) {
        if (this.getHazardAt(gi.x, gi.y)?.kind === 'fire') {
          gi.visual = 'food_cooked_meat';
          gi.name = 'Pişmiş Geyik Eti';
          gi.desc = 'Ateşte güzelce kızarmış nefis geyik eti. +75 Tokluk ve +8 Can yeniler.';
          gi.power = 75;
          gi.rarity = 'rare';
          if (this.isVisible(gi.x, gi.y)) {
            this.addLog('Yerdeki Çiğ Geyik Eti ateşte kızarıp Pişmiş Geyik Etine dönüştü!', 'good');
          }
        }
      }
    }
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
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', actorId: en.id, enemyKind: en.kind, x: en.x, y: en.y, value: 10, text: '-10' });
          }
          if (en.hp <= 0) this.onEnemyKilled(en, 'trap');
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
      if (e.hp <= 0 || e.passiveUntilHit || e.kind === 'dummy' || (e.frozenTurns ?? 0) > 0) continue;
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
          this.emit({ type: 'enemy_alert', phase: 'enemy', x: e.x, y: e.y, actorId: e.id, enemyKind: e.kind });
          this.emitTipOnce('noise');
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
    const moonlit = getBiome(this.state.floor.depth).id === 'moon' && this.isInMoonbeam(h.x, h.y);
    const vRange = (enemy.visionRange ?? 5) + (moonlit ? 3 : 0);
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
    // Kopya üzerinde dönülür: bu tur doğan ya da dirilen canavar aynı tur vurmaz.
    for (const enemy of [...this.state.enemies]) {
      if (enemy.hp <= 0 || !this.state.alive) continue;
      // 9.6 Kemik Düdük summoned temporary ally fights nearest enemy for 8 turns!
      if ((enemy.allyTurns ?? 0) > 0) {
        enemy.allyTurns!--;
        if (enemy.allyTurns! <= 0) {
          enemy.hp = 0;
          this.state.enemies = this.state.enemies.filter((x) => x.id !== enemy.id);
          this.addLog(`${enemy.name} süresi doldu ve dağıldı.`, 'info');
          continue;
        }
        const foe = this.state.enemies
          .filter((o) => o.id !== enemy.id && o.hp > 0 && !(o.allyTurns && o.allyTurns > 0) && o.kind !== 'dummy' && o.kind !== 'deer')
          .sort((a, b) => Math.hypot(a.x - enemy.x, a.y - enemy.y) - Math.hypot(b.x - enemy.x, b.y - enemy.y))[0];
        if (foe) {
          const d = Math.max(Math.abs(foe.x - enemy.x), Math.abs(foe.y - enemy.y));
          if (d <= 1) {
            const admg = Math.max(1, enemy.dmg - foe.prot);
            foe.hp -= admg;
            foe.hitFlash = 1;
            this.emit({ type: 'damage', phase: 'hero', target: 'enemy', x: foe.x, y: foe.y, actorId: foe.id, enemyKind: foe.kind, value: admg, text: `DOST -${admg}` });
            if (foe.hp <= 0) this.onEnemyKilled(foe, 'physical');
          } else {
            this.moveEnemyOneStepToward(enemy, foe.x, foe.y);
          }
        }
        continue;
      }
      if (enemy.kind === 'dummy') {
        enemy.state = 'hunting';
        enemy.sawHeroLastTurn = true;
        if ((enemy.frozenTurns ?? 0) > 0) enemy.frozenTurns!--;
        if ((enemy.stunTurns ?? 0) > 0) enemy.stunTurns!--;
        continue;
      }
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
                const firePenalty = this.getHazardAt(nx, ny)?.kind === 'fire' ? -2.2 : 0;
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

      // SLEEPING MONSTERS: closed eyes! Only wake up if hero's noise reaches their sleep notice distance!
      if (enemy.state === 'sleeping') {
        const stHero = this.getHeroStats();
        const noticeDist = stHero.noiseRange <= 0 ? 0 : Math.min(enemy.sleepNoticeDist ?? 2, stHero.noiseRange);
        if (noticeDist > 0 && h.invisibleTurns <= 0 && distEuclid <= noticeDist + 0.25 && hasLineOfSight(this.state.floor, enemy.x, enemy.y, h.x, h.y)) {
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
            this.addLog(`${enemy.name} seni fark edip uyandı!`, 'warn');
          }
        } else {
          enemy.sawHeroLastTurn = false;
        }
        continue;
      }

      const seesHero = this.canEnemySeeHero(enemy);

      if (seesHero) {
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
        const canHook = inWater && seesHero && h.invisibleTurns <= 0 && distCheb >= 2 && distCheb <= 3;
        if (canHook && !enemy.charging) {
          enemy.charging = true;
          enemy.submerged = false;
          this.emit({ type: 'telegraph', phase: 'enemy', x: enemy.x, y: enemy.y, actorId: enemy.id, text: 'ZIPKIN!' });
          this.addLog('Sarnıç Avcısı zıpkınını sana çevirdi — uzaklaş ya da araya bir şey al!', 'warn');
          continue;
        }
        const hooking = canHook && enemy.charging;
        enemy.charging = false;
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
          const sl = createEnemyForDepth('slime', this.state.floor.depth, this.state.nextEntityId++, Math.min(this.state.floor.width - 2, enemy.x + 1), enemy.y);
          sl.state = 'hunting';
          if (!this.getEnemyAt(sl.x, sl.y) && !(sl.x === h.x && sl.y === h.y)) this.state.enemies.push(sl);
          this.addLog('Sarnıç Anası suları kabarttı ve bir balçık çıkardı!', 'warn');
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
          if (enemy.x === enemy.lastSeenX && enemy.y === enemy.lastSeenY && !seesHero) enemy.state = 'wandering';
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
        const landed = this.applyPhysicalDamageToHero(effEnemyDmg, enemy.dmgType, enemy.name, false, enemy);
        if (landed && this.state.alive && enemy.kind === 'rat' && Math.random() < 0.25) {
          h.bleedTurns = 3;
          this.addLog(`${enemy.name} Kanama açtı!`, 'danger');
        }
        if (enemy.kind === 'crypt_bat') enemy.fleeTurns = 1;
        if (landed && this.state.alive && enemy.kind === 'moon_moth') this.drainHeroMana(enemy);
        if (landed && this.state.alive && enemy.kind === 'cistern_crab' && Math.random() < 0.35) {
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
          enemy.state = 'wandering';
          continue;
        }
        this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
        // 6.4 Swift Elite & 6.5 Phase 3 Chain Warden extra chase step every 2nd turn!
        if (enemy.eliteMod === 'swift' || (enemy.kind === 'chain_warden' && enemy.bossPhase === 3) || (enemy.kind === 'memory_self' && enemy.bossPhase === 2)) {
          enemy.moveCounter = (enemy.moveCounter ?? 0) + 1;
          if (enemy.moveCounter % 2 === 1 && Math.max(Math.abs(enemy.x - h.x), Math.abs(enemy.y - h.y)) > 1) {
            this.moveEnemyOneStepToward(enemy, enemy.lastSeenX, enemy.lastSeenY);
          }
        }
      } else if (enemy.state === 'wandering' && Math.random() < 0.45) {
        this.tryMoveEnemy(enemy, enemy.x + randInt(-1, 1), enemy.y + randInt(-1, 1));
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
    // Avlanmayan canavar kendi isteğiyle ateşe girmez (kor türü hariç).
    if (enemy.state !== 'hunting' && this.getHazardAt(nx, ny)?.kind === 'fire' && getAffinity(enemy, 'fire') > 0) return false;

    const dx = nx - enemy.x, dy = ny - enemy.y;
    if (dx !== 0 && dy !== 0) {
      if (!isWalkableTile(this.getTile(enemy.x + dx, enemy.y)) && !isWalkableTile(this.getTile(enemy.x, enemy.y + dy))) return false;
    }

    if (tile === Tile.DoorClosed) {
      const lockedShortcut = (this.state.floor.oneWayDoors ?? []).some((d) => !d.unlocked && d.x === nx && d.y === ny);
      if (lockedShortcut) return false;
      this.setTile(nx, ny, Tile.DoorOpen);
      // Stepping through a closed door leaves the monster open to a classic doorway Surprise Attack on the next turn!
      enemy.sawHeroLastTurn = false;
      if (this.isVisible(nx, ny)) this.emit({ type: 'door', phase: 'enemy', x: nx, y: ny });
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

    // Enemies stepping onto traps trigger them too (great tactical synergy with kiting & knockback!)
    if (!flies && (tile === Tile.TrapHidden || tile === Tile.TrapRevealed)) {
      this.setTile(nx, ny, Tile.TrapTriggered);
      const trapDmg = randInt(2, 4) + this.state.floor.depth;
      enemy.hp -= trapDmg;
      enemy.hitFlash = 1;
      if (this.isVisible(nx, ny)) {
        this.emit({ type: 'trap', phase: 'enemy', x: nx, y: ny, value: trapDmg, text: `TUZAK -${trapDmg}!` });
        this.addLog(`${enemy.name} diken tuzağına bastı (-${trapDmg})!`, 'memory');
      }
      if (enemy.hp <= 0) {
        this.onEnemyKilled(enemy, 'trap');
        return true;
      }
    }

    // Frozen water is slippery for enemies too (35% chance to slide 1 extra tile)!
    if (!flies && tile === Tile.FrozenWater && Math.random() < 0.35) {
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
