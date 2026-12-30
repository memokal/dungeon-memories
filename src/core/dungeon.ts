import { isWalkableTile } from './fov';
import { getQualityMaterial, isWaterMaterial, ROBE_ELEMENTS, ROBE_ELEMENT_STYLES } from './materials';
import { MEALS } from './cooking';
import { getEnemyDamageMul, getEnemyScale, KIND_SPECS } from './bestiary';
import { ENEMY_PACKS, getExitGuard, getBiome, getFloorStep, getFloorTerrain, pickEnemyWithin } from './biomes';
import {
  assignControlledRoomMechanics,
  decorateRoomTiles,
  getFloorProfile,
  ROOM_REGISTRY,
  RoomRect,
  pickWeightedEnemy,
  RunFloorPlan,
  COAT_ROOMS,
} from './rooms';
import { WEAPON_OIL_IDS, WEAPON_OILS } from './oils';
import { DIFFICULTY, HEAL_STOCK, healPrice } from './balance';
import { applyFloorRule, placeWell } from './links';
import { bounceDir, carveTrialVault, DIRS, BIOME_TRIALS, FloorChestPlan, FloorTrial, mirrorOf, plateNeed, rollStagePlan, RUNE_COUNT, RUNE_NAMES, solveTwin, TRIAL_GATE, TRIAL_POTION } from './trials';
import {
  ChestTier,
  DungeonFloor,
  EliteMod,
  Enemy,
  EnemyKind,
  FloorLayoutId,
  FloorMerchant,
  FloorRaidSchedule,
  FloorRoomProp,
  FloorWeaponMaster,
  GameDifficulty,
  GearCurseId,
  Item,
  LearnedSpell,
  ItemCurseId,
  ItemQuality,
  MagicElement,
  MealId,
  MerchantOffer,
  OneWayDoor,
  PotionBottleShape,
  PotionColorId,
  PotionEffectId,
  RoomPlacementMeta,
  TrialId,
  TrialRewardId,
  ScrollEffectId,
  ScrollGlyphId,
  SpellBookTier,
  StarterChoice,
  StarterItemId,
  Tile,
  TrinketPassiveId,
  VisualStyleId,
  WeaponCurseId,
  WeaponTraitId,
} from './types';

export const WEAPON_CURSES: WeaponCurseId[] = ['disorient', 'dull', 'blink', 'volatile', 'loud_steps'];
export const GEAR_CURSES: GearCurseId[] = ['brittle', 'stagger', 'vines', 'phase', 'hemorrhage'];

export const CURSE_INFO: Record<ItemCurseId, { name: string; kind: 'weapon' | 'gear'; desc: string }> = {
  // 5 Silah Laneti
  disorient:  { name: 'Yön Şaşırtma Laneti',    kind: 'weapon', desc: 'Her vuruşta %5 ihtimalle 4 tur boyunca bastığın yönün aksine rastgele yönlere gidersin.' },
  dull:       { name: 'Körelme Laneti',         kind: 'weapon', desc: 'Taban ve tavan hasarını -1 düşürür.' },
  blink:      { name: 'Rastgele Işınlanma',     kind: 'weapon', desc: 'Her vuruşta %5 ihtimalle katta rastgele bir kareye ışınlanırsın.' },
  volatile:   { name: 'Rastgele Patlama',       kind: 'weapon', desc: 'Her vuruşta %5 ihtimalle küçük patlama olur; hem rakibe hem sana 3 hasar vurur.' },
  loud_steps: { name: 'Gürültülü Adımlar',      kind: 'weapon', desc: 'Adımlarına +3 Gürültü ekler; canavarlar seni çok daha uzaktan duyar.' },
  // 5 Zırh / Takı Eşya Laneti
  brittle:    { name: 'Yarı Savunma Laneti',    kind: 'gear',   desc: 'Tüm savunma, kaçınma, büyü koruması ve direnç değerlerini yarıya düşürür.' },
  stagger:    { name: 'Sersemletici Lanet',     kind: 'gear',   desc: 'Her hasar yediğinde %2 ihtimalle 1 tur Sersem (Stun) yersin.' },
  vines:      { name: 'Sarmaşık Laneti',        kind: 'gear',   desc: 'Yürürken %1 ihtimalle sarmaşıklara takılıp 1 tur sabitlenirsin (Root).' },
  phase:      { name: 'Dengesiz Işınlanma',     kind: 'gear',   desc: 'Hasar yediğinde %2 ihtimalle katta rastgele bir noktaya ışınlanırsın.' },
  hemorrhage: { name: 'Kanama Laneti',          kind: 'gear',   desc: 'Hasar yediğinde %2 ihtimalle 3 tur boyunca kanama (1-1-1 hasar) yersin.' },
};

export function isEquippableCurseable(item: Item): boolean {
  return (
    item.kind === 'weapon' ||
    item.kind === 'head' ||
    item.kind === 'body' ||
    item.kind === 'boots' ||
    item.kind === 'trinket'
  );
}

/** Bir atölyenin kaç iş göreceği */
export const WORKSHOP_USES = 2;
/** Çıkan ekipmanın bilinmeyen gelme payı */
export const UNKNOWN_GEAR_SHARE = 0.4;

export function applyUnidentifiedAndCurse(item: Item, curseChance = 0.20, forcedCurse?: ItemCurseId): Item {
  if (!isEquippableCurseable(item)) return item;
  item.identified = false;
  item.idXp = 0;
  if (forcedCurse) {
    item.cursed = true;
    item.cursedKnown = false;
    item.curseId = forcedCurse;
  } else if (Math.random() >= UNKNOWN_GEAR_SHARE) {
    // Tanınmış çıkan eşya temizdir: lanet riski yalnız bilinmeyenlerde.
    item.identified = true;
    item.cursed = false;
    item.cursedKnown = false;
  } else if (Math.random() < Math.min(0.5, curseChance * 1.5)) {
    item.cursed = true;
    item.cursedKnown = false;
    item.curseId = item.kind === 'weapon' ? pick(WEAPON_CURSES) : pick(GEAR_CURSES);
  } else {
    item.cursed = false;
    item.cursedKnown = false;
  }
  return item;
}

export const SCROLL_GLYPHS: ScrollGlyphId[] = ['kael', 'vorn', 'syr', 'thul', 'oth', 'nyx', 'mor', 'zeth', 'ild', 'runa'];
/** Her oyunda bulunan parşömenler; kalan yerleri RUN_SCROLLS'tan beşi doldurur. */
const CORE_SCROLLS: ScrollEffectId[] = ['identify', 'teleport', 'remove_curse'];
const RUN_SCROLLS: ScrollEffectId[] = ['upgrade_trinket', 'invisibility', 'blood_curse', 'discovery', 'transmute', 'awakening', 'flash'];
const RUN_SCROLL_COUNT = 5;

export const SCROLL_GLYPH_LABELS: Record<ScrollGlyphId, string> = {
  kael: 'KAEL Parşömeni',
  vorn: 'VORN Parşömeni',
  syr:  'SYR Parşömeni',
  thul: 'THUL Parşömeni',
  oth:  'OTH Parşömeni',
  nyx:  'NYX Parşömeni',
  mor:  'MOR Parşömeni',
  zeth: 'ZETH Parşömeni',
  ild:  'ILD Parşömeni',
  runa: 'RUNA Parşömeni',
};

export const SCROLL_DROP_WEIGHTS: Record<ScrollEffectId, number> = {
  remove_curse:    26, // Lanet Kaldırma — en yüksek düşme oranı!
  identify:        20, // Tanıma Parşömeni
  upgrade_trinket: 16, // Takı Güçlendirme
  invisibility:    14, // Görünmezlik
  teleport:        14, // Işınlanma
  blood_curse:     10, // Kan Mührü (Lanetli)
  discovery:       14,
  transmute:       14,
  awakening:       10,
  flash:           14,
};

export function pickWeightedScrollGlyph(
  activeScrollGlyphs: ScrollGlyphId[],
  scrollTable?: Partial<Record<ScrollGlyphId, ScrollEffectId>>
): ScrollGlyphId {
  if (!scrollTable || activeScrollGlyphs.length === 0) return pick(activeScrollGlyphs);
  const weighted = activeScrollGlyphs.map((g) => {
    const eff = scrollTable[g];
    const w = eff ? (SCROLL_DROP_WEIGHTS[eff] ?? 14) : 14;
    return [g, w] as [ScrollGlyphId, number];
  });
  const total = weighted.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [g, w] of weighted) {
    r -= w;
    if (r <= 0) return g;
  }
  return weighted[weighted.length - 1][0];
}

export const SCROLL_EFFECT_INFO: Record<ScrollEffectId, { name: string; good: boolean; desc: string }> = {
  identify:        { name: 'Tanıma Parşömeni',           good: true,  desc: 'Çantandaki bilinmeyen bir ekipman, iksir veya parşömeni seçerek tüm statlarını ve lanet durumunu ortaya çıkarır.' },
  upgrade_trinket: { name: 'Takı Güçlendirme Parşömeni', good: true,  desc: 'Seçtiğin bir yüzük veya kolyeyi +1 güçlendirir (en fazla +2).' },
  invisibility:    { name: 'Görünmezlik Parşömeni',      good: true,  desc: 'Büyü gücü gerekmeden anında 10 tur Görünmezlik sağlar.' },
  teleport:        { name: 'Işınlanma Parşömeni',        good: true,  desc: 'Seni bulunduğun kattaki rastgele güvenli bir noktaya anında ışınlar.' },
  blood_curse:     { name: 'Kan Mührü Parşömeni',        good: false, desc: 'Kendini lanetlersin: 10 Maks. Canın kalıcı olarak mühürlenir; karşılığında +%10 Kritik Şansı ve +%10 Kritik Hasarı kazanırsın. Lanet Kaldırma ile silinebilir.' },
  remove_curse:    { name: 'Lanet Kaldırma Parşömeni',   good: true,  desc: 'Seçtiğin lanetli bir eşyayı normal eşyaya çevirir veya üzerindeki Kan Mührü lanetini kaldırır.' },
  discovery:       { name: 'Keşif Parşömeni',            good: true,  desc: 'Bu katın bütün haritası açılır: odalar, sandıklar, gizli kapılar, sınavlar ve çözümleri.' },
  transmute:       { name: 'Dönüştürme Parşömeni',       good: true,  desc: 'Seçtiğin eşyayı aynı kalitede başka bir eşyaya çevirir. Silah başka sınıftan silaha, kitap başka elementten kitaba döner.' },
  awakening:       { name: 'Uyanış Parşömeni',           good: false, desc: 'Bu kattaki bütün canavarlar uyanıp sana koşar. Kattan ayrılana kadar kazandığın tecrübe iki katına çıkar.' },
  flash:           { name: 'Işık Patlaması Parşömeni',   good: true,  desc: 'Seni gören bütün düşmanlar 3 tur kör olur ve izini kaybeder. Ölümsüz ve hayaletlerde 5 tur sürer.' },
};

export function createShuffledScrollSession(all = false): {
  scrollTable: Partial<Record<ScrollGlyphId, ScrollEffectId>>;
  activeScrollGlyphs: ScrollGlyphId[];
} {
  const shuffled = [...SCROLL_GLYPHS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const extra = [...RUN_SCROLLS].sort(() => Math.random() - 0.5).slice(0, all ? RUN_SCROLLS.length : RUN_SCROLL_COUNT);
  const effects = [...CORE_SCROLLS, ...extra];
  const activeScrollGlyphs = shuffled.slice(0, effects.length);
  const scrollTable: Partial<Record<ScrollGlyphId, ScrollEffectId>> = {};
  effects.forEach((eff, idx) => {
    scrollTable[activeScrollGlyphs[idx]] = eff;
  });
  return { scrollTable, activeScrollGlyphs };
}

export function createScrollItem(id: number, glyph: ScrollGlyphId, qty = 1, x?: number, y?: number): Item {
  const vis = (`scroll_${glyph}`) as VisualStyleId;
  const it: Item = {
    id,
    kind: 'scroll',
    visual: vis,
    scrollGlyph: glyph,
    name: SCROLL_GLYPH_LABELS[glyph],
    desc: 'Üzerinde kadim bir sembol yazılı bilinmeyen parşömen. Ne olduğunu öğrenmek için okuman gerekir.',
    power: 1,
    qty,
    rarity: 'rare',
  };
  if (x !== undefined && y !== undefined) { it.x = x; it.y = y; }
  return it;
}

export const POTION_COLORS: PotionColorId[] = ['red', 'green', 'blue', 'amber', 'violet', 'silver', 'teal', 'onyx', 'rose'];
export const POTION_SHAPES: PotionBottleShape[] = ['round', 'diamond', 'teardrop', 'square', 'tall', 'gourd'];

/** Her oyunda bulunan iksirler; yanlarına RUN_POTIONS'tan üçü katılır. */
export const CORE_POTIONS: PotionEffectId[] = ['heal', 'mana', 'fire', 'frost'];
export const RUN_POTIONS: PotionEffectId[] = ['levitate', 'smoke', 'rain', 'oil', 'acid'];
const RUN_POTION_COUNT = 3;
/** Düşme ağırlıkları, etkin renk sırasıyla: can, mana, ateş, buz, sonra bu oyunun üç iksiri */
const POTION_WEIGHTS = [28, 18, 14, 14];

export function pickPotionColor(active: PotionColorId[]): PotionColorId {
  const w = active.map((_, i) => POTION_WEIGHTS[i] ?? 11);
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < active.length; i++) if ((r -= w[i]) <= 0) return active[i];
  return active[0];
}

export const POTION_COLOR_LABELS: Record<PotionColorId, string> = {
  red: 'Kızıl İksir',
  green: 'Zümrüt İksir',
  blue: 'Safir İksir',
  amber: 'Kehribar İksir',
  violet: 'Mor İksir',
  silver: 'Gümüş İksir',
  teal: 'Turkuaz İksir',
  onyx: 'Kara İksir',
  rose: 'Gül İksir',
};

export const POTION_EFFECT_INFO: Record<PotionEffectId, { name: string; good: boolean; desc: string }> = {
  heal: { name: 'Can İksiri', good: true, desc: 'Canının üçte birini yeniler, kanamayı durdurur.' },
  mana: { name: 'Mana İksiri', good: true, desc: '+10 Mana yeniler.' },
  fire: { name: 'Ateş İksiri', good: false, desc: 'Atıldığı karede ve 2 karelik dairesel alanda yavaşça yayılan alev çıkarır; çimenleri tutuşturur.' },
  frost: { name: 'Buz İksiri', good: false, desc: 'Atıldığı karenin etrafında buz fırtınası oluşturur; 2 tur çıkan olmazsa 5–8 tur dondurur.' },
  levitate: { name: 'Süzülme İksiri', good: true, desc: 'İçince 12 tur yerden yükselirsin: uçurumu, tuzağı, suyu, yağı ve lavı aşarsın. Düşmana atarsan 3 tur havada çaresiz kalır.' },
  smoke: { name: 'Duman İksiri', good: false, desc: 'Geniş bir duman perdesi yayar. İçinden ötesi görünmez; kovalayan izini kaybeder.' },
  rain: { name: 'Yağmur İksiri', good: false, desc: '8 tur yağmur yağdırır: ateşi söndürür, lavı soğutur, herkesi ıslatır. Islak olan tutuşmaz ama çabuk donar ve elektrikten çok yanar.' },
  oil: { name: 'Yağ İksiri', good: false, desc: 'Yere kaygan yağ döker. Basan kayar ya da düşer; bir kıvılcım bütün yağı tutuşturur.' },
  acid: { name: 'Asit İksiri', good: false, desc: 'Çevreye asit sıçratır: korumayı 3 düşürür. Demir parmaklığı da eritir.' },
};

export function createShuffledPotionSession(all = false): {
  potionTable: Partial<Record<PotionColorId, PotionEffectId>>;
  potionShapes: Partial<Record<PotionColorId, PotionBottleShape>>;
  activePotionColors: PotionColorId[];
} {
  const shuffledColors = [...POTION_COLORS];
  for (let i = shuffledColors.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledColors[i], shuffledColors[j]] = [shuffledColors[j], shuffledColors[i]];
  }
  const shuffledShapes = [...POTION_SHAPES];
  for (let i = shuffledShapes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffledShapes[i], shuffledShapes[j]] = [shuffledShapes[j], shuffledShapes[i]];
  }
  const extra = [...RUN_POTIONS].sort(() => Math.random() - 0.5).slice(0, all ? RUN_POTIONS.length : RUN_POTION_COUNT);
  const effects = [...CORE_POTIONS, ...extra];
  const activePotionColors = shuffledColors.slice(0, effects.length);
  const potionTable: Partial<Record<PotionColorId, PotionEffectId>> = {};
  const potionShapes: Partial<Record<PotionColorId, PotionBottleShape>> = {};
  POTION_COLORS.forEach((col, idx) => {
    potionShapes[col] = shuffledShapes[idx % shuffledShapes.length];
  });
  effects.forEach((eff, idx) => {
    potionTable[activePotionColors[idx]] = eff;
  });
  return { potionTable, potionShapes, activePotionColors };
}

export function createEnemyForDepth(kind: EnemyKind, depth: number, id: number, x: number, y: number): Enemy {
  const e = buildEnemyForDepth(kind, depth, id, x, y);
  if (kind !== 'shadow_servant' && kind !== 'dummy' && !e.isBoss) e.dmg = Math.round(e.dmg * getEnemyDamageMul(depth));
  const spec = KIND_SPECS[kind];
  if (spec) {
    e.str = e.str ?? spec.str;
    e.int = e.int ?? spec.int;
    e.agi = e.agi ?? spec.agi;
  }
  return e;
}

function buildEnemyForDepth(kind: EnemyKind, depth: number, id: number, x: number, y: number): Enemy {
  const scale = getEnemyScale(depth);
  const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [lookDx, lookDy] = dirs[Math.floor(Math.random() * dirs.length)];
  const facing: 1 | -1 = lookDx < 0 ? -1 : 1;

  if (kind === 'shadow_servant') {
    const hp = Math.round(28 + depth * 2);
    return {
      id, kind, name: 'Gölge Hizmetkarı', x, y, hp, maxHp: hp,
      dmg: Math.round(8 + depth * 0.55), dmgType: 'slash', magicElement: 'dark',
      prot: 2, xpValue: 0, state: 'hunting',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: true,
      summonedServant: true,
      visionRange: 7, sleepNoticeDist: 3, hearingRange: 6, lookDx, lookDy, facing,
    };
  }

  if (kind === 'rat') {
    const hp = Math.round(9 * scale);
    return {
      id, kind, name: 'Kül Sıçanı', x, y, hp, maxHp: hp, dmg: Math.round(4 * scale), dmgType: 'pierce', prot: 0, xpValue: 4,
      state: Math.random() < 0.65 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 4, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'slime') {
    const hp = Math.round(15 * scale);
    return {
      id, kind, name: 'Gölge Balçığı', x, y, hp, maxHp: hp, dmg: Math.round(5 * scale), dmgType: 'crush', prot: 0, xpValue: 6,
      state: Math.random() < 0.45 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 4, sleepNoticeDist: 2, hearingRange: 3, lookDx, lookDy, facing,
    };
  }
  if (kind === 'skeleton') {
    const hp = Math.round(23 * scale);
    return {
      id, kind, name: 'Kalkanlı İskelet', x, y, hp, maxHp: hp, dmg: Math.round(5 * scale), dmgType: 'pierce', prot: 0, xpValue: 9,
      state: Math.random() < 0.65 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'wraith') {
    const hp = Math.round(8 * scale);
    return {
      id, kind, name: 'Gölge Tayfı', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'slash', magicElement: 'dark',
      prot: 0, xpValue: 10, state: Math.random() < 0.35 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      requiresSurpriseForPhysical: true,
      visionRange: 6, sleepNoticeDist: 3, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'statue') {
    const hp = Math.round(24 * scale);
    return {
      id, kind, name: 'Taş Heykel Muhafızı', x, y, hp, maxHp: hp,
      dmg: Math.round(8 * scale), dmgType: 'crush',
      prot: 2, xpValue: 14, state: 'sleeping',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      passiveUntilHit: true,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  if (kind === 'duelist') {
    // Fearless, honorable Red Duelist: 45 HP, 2x vulnerable to ALL 6 magic elements!
    const hp = Math.round(45 * scale);
    return {
      id, kind, name: 'Kızıl Düellocu', x, y, hp, maxHp: hp,
      dmg: Math.round(9 * scale), dmgType: 'pierce',
      prot: 3, xpValue: 22, state: 'sleeping',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      passiveUntilHit: true,
      allyGroup: 'duelist_hall',
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  if (kind === 'duelist_archer') {
    // Red Duelist's Archer Companion: calm until either duelist is provoked, fires arrows up to 4 tiles, drops rich Gold hoard!
    const hp = Math.round(20 * scale);
    return {
      id, kind, name: 'Düellocu Nişancısı', x, y, hp, maxHp: hp,
      dmg: Math.round(7 * scale), dmgType: 'pierce',
      prot: 1, xpValue: 16, state: 'sleeping',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      passiveUntilHit: true,
      allyGroup: 'duelist_hall',
      rangedRange: 4,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  if (kind === 'weapon_master') {
    const hp = Math.round(56 * scale);
    return {
      id, kind, name: 'Savaşçı Usta', x, y, hp, maxHp: hp,
      dmg: Math.round(9 * scale), dmgType: 'crush',
      prot: 3, xpValue: 26, state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      passiveUntilHit: true, immuneToSurprise: true,
      visionRange: 7, sleepNoticeDist: 3, hearingRange: 7, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  if (kind === 'merchant' || kind === 'prisoner') {
    const seller = kind === 'merchant', hp = Math.round((seller ? 64 : 46) * scale);
    return {
      id, kind, name: seller ? 'Gezgin Tüccar' : 'Zincirli Esir', x, y, hp, maxHp: hp,
      dmg: Math.round((seller ? 10 : 11) * scale), dmgType: 'crush',
      prot: seller ? 2 : 0, xpValue: seller ? 22 : 16, state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      passiveUntilHit: true, immuneToSurprise: true, flask: seller ? 'fire' : undefined,
      visionRange: 7, sleepNoticeDist: 3, hearingRange: 7, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  if (kind === 'dummy') {
    return {
      id, kind, name: 'Eğitim Kuklası', x, y, hp: 999, maxHp: 999,
      dmg: 0, dmgType: 'crush', prot: 0, xpValue: 0,
      state: 'hunting',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: true,
      visionRange: 0, sleepNoticeDist: 0, hearingRange: 0, lookDx: -1, lookDy: 0, facing: -1,
    };
  }
  if (kind === 'deer') {
    // Orman Geyiği (Forest Stag): peaceful meadow grazer that flees when attacked!
    // Dies normally -> Çiğ Geyik Eti (+35 Tokluk); dies while BURNING -> Pişmiş Geyik Eti (+75 Tokluk & +8 Can)!
    const hp = Math.round(12 * scale);
    return {
      id, kind, name: 'Orman Geyiği', x, y, hp, maxHp: hp,
      dmg: 0, dmgType: 'crush', prot: 0, xpValue: 5,
      state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'crypt_archer') {
    // 6.1 Mahzen Okçusu (Kat 2+): shows 1-turn aim line before firing; pillars/doors block shot; retreats if hero gets close!
    const hp = Math.round(14 * scale);
    return {
      id, kind, name: 'Mahzen Okçusu', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'pierce', prot: 1, xpValue: 11,
      state: Math.random() < 0.55 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      rangedRange: 5,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'spore_sac') {
    // 6.2 Spor Kesesi (Kat 2+): slow & fragile; bursts on death into a 2-turn 3x3 poison cloud that hurts monsters too!
    const hp = Math.round(13 * scale);
    return {
      id, kind, name: 'Spor Kesesi', x, y, hp, maxHp: hp,
      dmg: Math.round(3 * scale), dmgType: 'crush', prot: 0, xpValue: 9,
      state: Math.random() < 0.50 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      moveCounter: 0,
      visionRange: 4, sleepNoticeDist: 2, hearingRange: 3, lookDx, lookDy, facing,
    };
  }
  if (kind === 'grave_priest') {
    // 6.3 Mezar Rahibi (Kat 4+): non-combatant support; channels 2-turn visible purple tether to raise fallen skeletons; hitting interrupts!
    const hp = Math.round(18 * scale);
    return {
      id, kind, name: 'Mezar Rahibi', x, y, hp, maxHp: hp,
      dmg: 0, dmgType: 'crush', prot: 1, xpValue: 15,
      state: Math.random() < 0.45 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'crypt_bat') {
    // Mezar Yarasası: uçar (tuzağa basmaz, suda dengesi bozulmaz), iki kare atılır, ısırınca kaçar.
    const hp = Math.round(7 * scale);
    return {
      id, kind, name: 'Mezar Yarasası', x, y, hp, maxHp: hp,
      dmg: Math.round(3 * scale), dmgType: 'pierce', prot: 0, xpValue: 5,
      state: Math.random() < 0.55 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false, moveCounter: 0,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 7, lookDx, lookDy, facing,
    };
  }
  if (kind === 'cistern_crab') {
    // Taşkabuk Yengeç: kıskacı yerine kilitler; yarı canda kabuğuna çekilir, kabuğu yalnız ezen silah açar.
    const hp = Math.round(24 * scale);
    return {
      id, kind, name: 'Taşkabuk Yengeç', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'crush', prot: 1, xpValue: 21,
      state: Math.random() < 0.55 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'clan_guard' || kind === 'clan_adept' || kind === 'clan_shade') {
    const [name, hpBase, dmg, prot] = kind === 'clan_guard' ? ['Sancak Eri', 23, 7, 2] as const : kind === 'clan_adept' ? ['Meclis Büyücüsü', 15, 7, 0] as const : ['Gece Eli Fedaisi', 17, 7, 1] as const;
    const hp = Math.round(hpBase * scale);
    return {
      id, kind, name, x, y, hp, maxHp: hp, dmg: Math.round(dmg * scale), dmgType: kind === 'clan_guard' ? 'slash' : kind === 'clan_adept' ? 'crush' : 'pierce',
      magicElement: kind === 'clan_adept' ? pick(['fire', 'electric', 'water'] as MagicElement[]) : undefined,
      clan: kind === 'clan_guard' ? 'warrior' : kind === 'clan_adept' ? 'mage' : 'shadow',
      prot, xpValue: 16, state: 'wandering', guardUp: kind === 'clan_guard' || undefined,
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
      refusesBait: true, visionRange: 6, sleepNoticeDist: 2, hearingRange: 6, lookDx, lookDy, facing,
    };
  }
  if (kind === 'cinder_hound') {
    // Köz Tazısı: bir tur gerilir, sonra durduğun kareye atılır. Yer değiştirirsen boşa düşer ve sırtı açık kalır.
    const hp = Math.round(18 * scale);
    return {
      id, kind, name: 'Köz Tazısı', x, y, hp, maxHp: hp,
      dmg: Math.round(7 * scale), dmgType: 'pierce', prot: 0, xpValue: 19,
      state: Math.random() < 0.4 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 7, sleepNoticeDist: 3, hearingRange: 7, lookDx, lookDy, facing,
    };
  }
  if (kind === 'moon_moth') {
    // Ay Güvesi: uçar, yalpalar; ışık tozu değerse mana da götürür.
    const hp = Math.round(16 * scale);
    return {
      id, kind, name: 'Ay Güvesi', x, y, hp, maxHp: hp,
      dmg: Math.round(5 * scale), dmgType: 'slash', magicElement: 'light', prot: 0, xpValue: 22,
      state: Math.random() < 0.45 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false, moveCounter: 0,
      visionRange: 7, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'memory_echo') {
    // Unutulmuş Yankı: son yediği hasar türünü hatırlar; ona direnir, başkasına savunmasızdır, aynısıyla karşılık verir.
    const hp = Math.round(20 * scale);
    return {
      id, kind, name: 'Unutulmuş Yankı', x, y, hp, maxHp: hp,
      dmg: Math.round(7 * scale), dmgType: 'slash', prot: 1, xpValue: 34,
      state: Math.random() < 0.4 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 7, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'chain_warden') {
    // 6.5 Unutulmuş Mahzen Patronu (Kat 5): 3-phase Chain Boss in a 4-pillar arena!
    //  Phase 1 (>60%): spins chain 2 turns, then whips straight line (pillars block)
    //  Phase 2 (<=60%): whipping into a Pillar snags chain & stuns Boss open for 1 turn!
    //  Phase 3 (<=30%): snaps chains, speeds up, defense drops (prot 3 -> 1)!
    const hp = Math.round(90 + Math.max(0, depth - 5) * 14);
    return {
      id, kind, name: 'Zincirli Gardiyan', x, y, hp, maxHp: hp,
      dmg: 11, dmgType: 'crush', prot: 2, xpValue: 90,
      state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      bossPhase: 1, bossSpinTurns: 0, isBoss: true, moveCounter: 0,
      visionRange: 9, sleepNoticeDist: 5, hearingRange: 9, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  // 7.7 Region 2: Boğuk Sarnıç (Kat 6–10)
  if (kind === 'cistern_stalker') {
    const hp = Math.round(24 * scale);
    return {
      id, kind, name: 'Sarnıç Avcısı', x, y, hp, maxHp: hp,
      dmg: Math.round(7 * scale), dmgType: 'pierce', prot: 1, xpValue: 18,
      state: Math.random() < 0.40 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      submerged: true,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'drowned_bellman') {
    const hp = Math.round(26 * scale);
    return {
      id, kind, name: 'Boğulmuş Çan Taşıyıcı', x, y, hp, maxHp: hp,
      dmg: Math.round(8 * scale), dmgType: 'crush', prot: 1, xpValue: 20,
      state: Math.random() < 0.45 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      bellCooldown: 0,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 6, lookDx, lookDy, facing,
    };
  }
  if (kind === 'cistern_mother') {
    const hp = Math.round(120 + Math.max(0, depth - 10) * 16);
    return {
      id, kind, name: 'Sarnıç Anası', x, y, hp, maxHp: hp,
      dmg: 14, dmgType: 'crush', magicElement: 'water', prot: 3, xpValue: 150,
      state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      bossPhase: 1, bossSpinTurns: 0, isBoss: true, moveCounter: 0,
      visionRange: 9, sleepNoticeDist: 5, hearingRange: 9, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  // 7.7 Region 3: Köz Ocakları (Kat 11–15)
  if (kind === 'ember_beetle') {
    const hp = Math.round(14 * scale);
    return {
      id, kind, name: 'Köz Böceği', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'pierce', magicElement: 'fire', prot: 1, xpValue: 14,
      state: Math.random() < 0.35 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      soaked: false,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'rune_golem') {
    const hp = Math.round(23 * scale);
    return {
      id, kind, name: 'Rün Golemi', x, y, hp, maxHp: hp,
      dmg: Math.round(8 * scale), dmgType: 'crush', prot: 1, magicProt: 40, xpValue: 26,
      state: Math.random() < 0.55 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'bellows_man') {
    // Körükçü: şişirir, savurur. Körüğü delinirse elinde yalnız demir çubuk kalır.
    const hp = Math.round(19 * scale);
    return {
      id, kind, name: 'Körükçü', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'crush', prot: 0, xpValue: 20,
      state: Math.random() < 0.4 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'lode_anvil') {
    // Mıknatıslı Örs: iki turda bir adım atar ama metali kendine çeker.
    const hp = Math.round(22 * scale);
    return {
      id, kind, name: 'Mıknatıslı Örs', x, y, hp, maxHp: hp,
      dmg: Math.round(8 * scale), dmgType: 'crush', prot: 1, xpValue: 25,
      state: Math.random() < 0.5 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false, moveCounter: 0,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'silver_weaver') {
    // Gümüş Örücü: ağa takılmayana pek yaklaşmaz, takılana koşar.
    const hp = Math.round(16 * scale);
    return {
      id, kind, name: 'Gümüş Örücü', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'pierce', prot: 0, xpValue: 27,
      state: Math.random() < 0.5 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 7, lookDx, lookDy, facing,
    };
  }
  if (kind === 'marble_maiden') {
    // Mermer Bakire: bakılınca taş, bakılmayınca iki kare birden.
    const hp = Math.round(20 * scale);
    return {
      id, kind, name: 'Mermer Bakire', x, y, hp, maxHp: hp,
      dmg: Math.round(7 * scale), dmgType: 'slash', prot: 1, xpValue: 30,
      state: Math.random() < 0.6 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false, stoneTurns: 1,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 6, lookDx, lookDy, facing,
    };
  }
  if (kind === 'forge_master') {
    const hp = Math.round(135 + Math.max(0, depth - 15) * 18);
    return {
      id, kind, name: 'Ocak Ustası', x, y, hp, maxHp: hp,
      dmg: 14, dmgType: 'crush', magicElement: 'fire', prot: 4, xpValue: 220,
      state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      bossPhase: 1, bossSpinTurns: 0, isBoss: true, moveCounter: 0, soaked: false,
      visionRange: 9, sleepNoticeDist: 5, hearingRange: 9, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  // 7.7 Region 4: Ay Tapınağı (Kat 16–20)
  if (kind === 'moon_monk') {
    const hp = Math.round(21 * scale);
    return {
      id, kind, name: 'Ay Keşişi', x, y, hp, maxHp: hp,
      dmg: Math.round(6 * scale), dmgType: 'crush', magicElement: 'light', prot: 1, xpValue: 28,
      state: Math.random() < 0.45 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'mirror_wraith') {
    const hp = Math.round(16 * scale);
    return {
      id, kind, name: 'Ayna Tayfı', x, y, hp, maxHp: hp,
      dmg: Math.round(4 * scale), dmgType: 'slash', magicElement: 'dark', prot: 0, magicProt: 25, xpValue: 30,
      state: Math.random() < 0.35 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 7, sleepNoticeDist: 3, hearingRange: 5, lookDx, lookDy, facing,
    };
  }
  if (kind === 'eclipsed_priestess') {
    const hp = Math.round(195 + Math.max(0, depth - 20) * 18);
    return {
      id, kind, name: 'Tutulmuş Rahibe', x, y, hp, maxHp: hp,
      dmg: 20, dmgType: 'slash', magicElement: 'light', prot: 3, magicProt: 30, xpValue: 300,
      state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      bossPhase: 1, bossSpinTurns: 0, isBoss: true, moveCounter: 0,
      visionRange: 10, sleepNoticeDist: 6, hearingRange: 10, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  // 7.7 Region 5: Hatıra Sarayı Final Patronu (Kat 25 — Kendi Hatıran)
  if (kind === 'memory_self') {
    const hp = 215;
    return {
      id, kind, name: 'Kendi Hatıran', x, y, hp, maxHp: hp,
      dmg: 15, dmgType: 'slash', magicElement: 'dark', prot: 4, xpValue: 500,
      state: 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      bossPhase: 1, bossSpinTurns: 0, isBoss: true, moveCounter: 0,
      visionRange: 10, sleepNoticeDist: 6, hearingRange: 10, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  const hp = Math.round(22 * scale);
  return {
    id, kind, name: 'Boşluk Muhafızı', x, y, hp, maxHp: hp, dmg: Math.round(7 * scale), dmgType: 'slash', magicElement: 'fire', prot: 2, xpValue: 16,
    state: Math.random() < 0.65 ? 'sleeping' : 'wandering',
    lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
    visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
  };
}

const MEAL_DESC: Record<MealId, string> = {
  roast: 'Ateşte ağır ağır kızarmış av eti.',
  ember_mushroom: 'Közde büzüşmüş, isli mantar. Yiyenin adımı hafifler.',
  brew: 'Kaynar suda demlenmiş acı otlar. Yaraya iyi gelir.',
  stew: 'Et ve mantar, koyu suyunda uzun uzun pişmiş. Kolunu güçlendirir.',
  herb_roast: 'Otlara bulanıp kızartılmış et. Derini sertleştirir.',
  soup: 'Mantarın suyu, otun kokusu. Zihnini açar.',
  feast: 'Avdan, topraktan, çimenden: zindanda bundan iyisi yok.',
};

export function createFoodItem(
  id: number,
  kind: 'ration' | 'apple' | 'raw_meat' | 'cooked_meat' | 'mushroom' | 'herb' | MealId,
  qty = 1,
  x?: number,
  y?: number
): Item {
  let item: Item;
  const meal = MEALS[(kind === 'cooked_meat' ? 'roast' : kind) as MealId];
  if (meal) {
    item = {
      id, kind: 'food', visual: meal.visual, name: meal.name, desc: MEAL_DESC[meal.id],
      power: meal.food, qty, rarity: meal.needs.length > 1 ? 'rare' : 'common',
    };
  } else if (kind === 'mushroom') {
    item = { id, kind: 'food', visual: 'food_mushroom', name: 'Zindan Mantarı', desc: 'Loşlukta büyümüş, etli bir mantar. Çiğ de yenir ama pişince değerlenir.', power: 10, qty, rarity: 'common' };
  } else if (kind === 'herb') {
    item = { id, kind: 'food', visual: 'food_herb', name: 'Şifalı Ot', desc: 'Keskin kokulu taze yapraklar. Çiğnersen yaranı biraz kapatır.', power: 2, qty, rarity: 'common' };
  } else if (kind === 'raw_meat') {
    item = {
      id, kind: 'food', visual: 'food_raw_meat', name: 'Çiğ Et',
      desc: 'Taze av eti. Çiğ de yenir ama ateşte iki kat doyurur.',
      power: 35, qty, rarity: 'common',
    };
  } else if (kind === 'apple') {
    item = {
      id, kind: 'food', visual: 'food_apple', name: 'Zindan Elması',
      desc: 'Taze meyve. +25 Tokluk ve +2 Can verir.',
      power: 25, qty, rarity: 'common',
    };
  } else {
    item = {
      id, kind: 'food', visual: 'food_ration', name: 'Kuru Tayın',
      desc: 'Yolculuk erzağı. +45 Tokluk verir.',
      power: 45, qty, rarity: 'common',
    };
  }
  if (x !== undefined && y !== undefined) { item.x = x; item.y = y; }
  return item;
}

export function createPotionItem(id: number, color: PotionColorId, qty = 1, x?: number, y?: number): Item {
  const vis = (`potion_${color}`) as VisualStyleId;
  const it: Item = {
    id,
    kind: 'potion',
    visual: vis,
    potionColor: color,
    name: POTION_COLOR_LABELS[color],
    desc: 'Bilinmeyen iksir. Ne olduğunu öğrenmek için içmen gerekir.',
    power: 1,
    qty,
    rarity: 'common',
  };
  if (x !== undefined && y !== undefined) { it.x = x; it.y = y; }
  return it;
}

export interface DepthLootBand {
  id: string;
  label: string;
  minDepth: number;
  maxDepth: number;
  materialWeights: Record<ItemQuality, number>;
  curseChance: number;       // Equipment curse probability (0..1)
  metalArmorRatio: number;   // Share of armor drops that are Metal vs Theme sets
  ringRatio: number;         // Share of trinket drops that are Rings vs Rare Necklaces
  monsterItemChance: number; // Base chance a slain monster drops an item (before enemy mult & Luck)
  consumableShare: number;   // Share of monster drops that are Consumables (potion/scroll/food) vs Equipment
  artifactWeight: number;    // Relative weight of Artifacts inside equipment pool
  spellbookWeight: number;   // Relative weight of Spellbooks inside equipment pool
  trinketWeight: number;     // Relative weight of Trinkets inside equipment pool
  weaponWeight: number;      // Relative weight of Weapons inside equipment pool
  armorWeight: number;       // Relative weight of Armor (head/body/boots) inside equipment pool
}

export const DEPTH_LOOT_BANDS: DepthLootBand[] = [
  {
    id: 'tier1', label: 'Kat 1–3 · Erken Zindan', minDepth: 1, maxDepth: 3,
    materialWeights: { [-3]: 48, [-2]: 36, [-1]: 14, [0]: 2, [1]: 0, [2]: 0, [3]: 0 },
    curseChance: 0.12, metalArmorRatio: 0.82, ringRatio: 0.85,
    monsterItemChance: 0.22, consumableShare: 0.84,
    weaponWeight: 34, armorWeight: 42, trinketWeight: 12, spellbookWeight: 9, artifactWeight: 3,
  },
  {
    id: 'tier2', label: 'Kat 4–6 · Gelişme', minDepth: 4, maxDepth: 6,
    materialWeights: { [-3]: 18, [-2]: 38, [-1]: 30, [0]: 12, [1]: 2, [2]: 0, [3]: 0 },
    curseChance: 0.16, metalArmorRatio: 0.70, ringRatio: 0.78,
    monsterItemChance: 0.22, consumableShare: 0.84,
    weaponWeight: 32, armorWeight: 39, trinketWeight: 14, spellbookWeight: 10, artifactWeight: 5,
  },
  {
    id: 'tier3', label: 'Kat 7–10 · Orta Katlar', minDepth: 7, maxDepth: 10,
    materialWeights: { [-3]: 4, [-2]: 16, [-1]: 34, [0]: 30, [1]: 13, [2]: 3, [3]: 0 },
    curseChance: 0.20, metalArmorRatio: 0.58, ringRatio: 0.72,
    monsterItemChance: 0.22, consumableShare: 0.84,
    weaponWeight: 30, armorWeight: 37, trinketWeight: 16, spellbookWeight: 10, artifactWeight: 7,
  },
  {
    id: 'tier4', label: 'Kat 11–15 · Derin Katlar', minDepth: 11, maxDepth: 15,
    materialWeights: { [-3]: 0, [-2]: 4, [-1]: 16, [0]: 34, [1]: 28, [2]: 15, [3]: 3 },
    curseChance: 0.24, metalArmorRatio: 0.48, ringRatio: 0.66,
    monsterItemChance: 0.22, consumableShare: 0.84,
    weaponWeight: 29, armorWeight: 36, trinketWeight: 17, spellbookWeight: 10, artifactWeight: 8,
  },
  {
    id: 'tier5', label: 'Kat 16+ · Zirve Derinlik', minDepth: 16, maxDepth: 99,
    materialWeights: { [-3]: 0, [-2]: 0, [-1]: 5, [0]: 20, [1]: 32, [2]: 28, [3]: 15 },
    curseChance: 0.28, metalArmorRatio: 0.42, ringRatio: 0.60,
    monsterItemChance: 0.23, consumableShare: 0.84,
    weaponWeight: 28, armorWeight: 35, trinketWeight: 18, spellbookWeight: 10, artifactWeight: 9,
  },
];

export function getDepthLootBand(depth: number): DepthLootBand {
  const d = Math.max(1, depth);
  return DEPTH_LOOT_BANDS.find((b) => d >= b.minDepth && d <= b.maxDepth) ?? DEPTH_LOOT_BANDS[DEPTH_LOOT_BANDS.length - 1];
}

export function rollItemQuality(depth = 1, minQ: ItemQuality = -3, luckHighTierPct = 0): ItemQuality {
  const band = getDepthLootBand(depth);
  const tiers: ItemQuality[] = [-3, -2, -1, 0, 1, 2, 3];
  const weights = tiers
    .filter((q) => q >= minQ)
    .map((q) => [q, band.materialWeights[q]] as [ItemQuality, number])
    .filter(([, w]) => w > 0);

  if (weights.length === 0) return minQ;
  const total = weights.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  let rolled: ItemQuality = weights[weights.length - 1][0];
  for (const [q, w] of weights) {
    r -= w;
    if (r <= 0) { rolled = q; break; }
  }
  // Luck Necklace high-tier upgrade roll (+1 material tier!)
  if (luckHighTierPct > 0 && rolled < 3 && Math.random() * 100 < luckHighTierPct) {
    rolled = (rolled + 1) as ItemQuality;
  }
  return rolled;
}

const METAL_ARMOR_VISUALS = new Set<VisualStyleId>([
  'helm_chain', 'body_chain', 'boots_chain',
  'helm_scale', 'body_scale', 'boots_scale',
  'helm', 'plate', 'steel',
  'helm_bastion', 'body_bastion', 'boots_bastion',
]);

/** Zırh parçasının malzeme payı: Bronz 0, her kademede +1 (Yeşimtaşı +6). Silahla aynı kural, her parça kendi başına. */
export function getArmorMaterialBonus(quality: ItemQuality): number {
  return Math.max(0, quality + 3);
}

/** Eski kural payı üç parçaya bölüyordu: Çelik ile Mitril gövde aynı korumayı veriyordu. */
function getSplitArmorBonus(kind: Item['kind'], quality: ItemQuality): number {
  return Math.floor((Math.max(0, quality + 3) + (kind === 'body' ? 2 : kind === 'head' ? 1 : 0)) / 3);
}

/** Eski kayıttaki bütün metal zırhları (çanta, yer, sandık, tüccar, canavar üstü) yeni malzeme payına geçirir. */
export function regradeArmor(node: unknown): void {
  if (!node || typeof node !== 'object') return;
  const it = node as Partial<Item>;
  if (it.visual && it.quality !== undefined && it.prot !== undefined && METAL_ARMOR_VISUALS.has(it.visual)) {
    it.prot += getArmorMaterialBonus(it.quality) - getSplitArmorBonus(it.kind!, it.quality);
    return;
  }
  for (const v of Object.values(node)) regradeArmor(v);
}

/**
 * Material quality weight bonus for weapons:
 *  -3 Bronz .. 0 Mitril => +0 weight
 *  +1 Ay Çeliği => +1 weight, +2 Adamantium => +2 weight, +3 Yeşimtaşı => +3 weight
 */
export function getMaterialWeightBonus(quality: ItemQuality): number {
  return Math.max(0, quality);
}

export function getWeaponEffectiveWeight(baseWeight: number, quality: ItemQuality): number {
  return baseWeight + getMaterialWeightBonus(quality);
}

/**
 * Applies 7-tier Material & Quality (-3 Bronz .. +3 Yeşimtaşı) onto:
 *  - ALL Weapons (+1/+1 min–max damage per material step from Bronz -3, plus +1 weight per tier at +1/+2/+3!)
 *  - ALL 4 Warrior Metal Armor Sets (+1 Koruma per material step on EVERY piece)
 *  - Non-metal themed sets (Gezgin, Yıldız, Cübbe, Gece, Gündüz) & Trinkets stay independent!
 */
export function applyQualityToItem(item: Item, q: ItemQuality): Item {
  const usesMetalChain = item.kind === 'weapon' || METAL_ARMOR_VISUALS.has(item.visual);
  if (!usesMetalChain) {
    return item;
  }
  const clampedQ = Math.max(q, item.minQuality ?? -3) as ItemQuality;
  item.quality = clampedQ;
  item.material = getQualityMaterial(clampedQ);
  const step = clampedQ + 3; // 0 (Bronz) .. 6 (Yeşimtaşı)

  if (item.kind === 'weapon') {
    if (step > 0) {
      if (item.minDmg !== undefined && item.maxDmg !== undefined) {
        item.minDmg = Math.max(1, item.minDmg + step);
        item.maxDmg = Math.max(item.minDmg, item.maxDmg + step);
        item.dmg = item.maxDmg;
        item.power = item.maxDmg;
      } else if (item.dmg !== undefined) {
        item.dmg = Math.max(1, item.dmg + step);
        item.power = item.dmg;
      }
    }
    const wtBonus = getMaterialWeightBonus(clampedQ);
    if (wtBonus > 0 && item.weight !== undefined) {
      item.weight += wtBonus;
    }
    if (item.weight !== undefined) {
      item.grip = computeWeaponGrip(item.visual, item.weight, item.ranged);
    }
    return item;
  }

  if (step === 0) return item;
  if (item.prot !== undefined && (item.kind === 'head' || item.kind === 'body' || item.kind === 'boots')) {
    item.prot += getArmorMaterialBonus(clampedQ);
  }
  return item;
}

function randInt(min: number, max: number): number {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function isSpearVisual(visual: VisualStyleId | null | undefined): boolean {
  return visual === 'spear' || visual === 'trident' || visual === 'halberd' || visual === 'dragon_lance';
}

export function isDaggerVisual(visual: VisualStyleId | null | undefined): boolean {
  return visual === 'dagger' || visual === 'dagger_stiletto' || visual === 'dagger_assassin' || visual === 'dagger_kris';
}

/**
 * Universal 1H vs 2H grip rule:
 *  - Daggers: ALWAYS One-Handed ('1h') regardless of material weight bonus
 *  - Spears (2-tile reach adds handling leverage): weight >= 4 => Two-Handed ('2h'), < 4 => One-Handed ('1h')
 *  - All other melee weapons: weight >= 8 => Two-Handed ('2h'), < 8 => One-Handed ('1h')
 *  - Ranged bows/crossbows use their own dedicated bow-draw animation ('2h')
 */
export function computeWeaponGrip(visual: VisualStyleId | null | undefined, weight: number, ranged?: boolean): '1h' | '2h' {
  if (ranged) return '2h';
  if (isDaggerVisual(visual)) return '1h';
  if (isSpearVisual(visual)) return weight >= 4 ? '2h' : '1h';
  return weight >= 8 ? '2h' : '1h';
}

/**
 * Returns natural loot drop probabilities for 0K / 1K / 2K Quality Weight
 * driven primarily by Material Tier (-3 Bronz -> +3 Yeşimtaşı) plus a gentle depth shift.
 * Crafting can later raise Quality Weight up to 4K in-game!
 */
export function getNaturalQualityOdds(
  materialQuality: ItemQuality,
  depth = 1
): { p0: number; p1: number; p2: number } {
  const table: Record<ItemQuality, [number, number]> = {
    [-3]: [0.105, 0.015], // Bronz: nadir 1K, çok nadir 2K
    [-2]: [0.18,  0.04],  // Demir
    [-1]: [0.26,  0.08],  // Çelik
    [0]:  [0.33,  0.14],  // Mitril
    [1]:  [0.38,  0.22],  // Ay Çeliği
    [2]:  [0.41,  0.31],  // Adamantium
    [3]:  [0.42,  0.40],  // Yeşimtaşı
  };
  const [base1, base2] = table[materialQuality] ?? table[-3];
  const d = Math.max(0, Math.min(8, depth - 1));
  const p2 = Math.min(0.50, base2 + d * 0.015);
  const p1 = Math.min(0.95 - p2, base1 + d * 0.012);
  const p0 = Math.max(0.05, 1 - p1 - p2);
  return { p0, p1, p2 };
}

/**
 * Natural loot Quality Weight is capped at MAX 2K (crafting raises up to 4K in-game!).
 * ANY weapon can roll 0K, 1K, or 2K (capped by its rolled weight), with odds scaling by Material & Depth.
 */
export function rollNaturalQualityWeight(
  weight: number,
  depth: number,
  materialQuality: ItemQuality = -3
): number {
  const maxNat = Math.min(2, weight);
  if (maxNat <= 0) return 0;
  const { p1, p2 } = getNaturalQualityOdds(materialQuality, depth);
  const r = Math.random();
  if (maxNat >= 2 && r < p2) return 2;
  if (maxNat >= 1 && r < p2 + p1) return 1;
  return 0;
}

export interface WeaponBlueprint {
  visual: VisualStyleId;
  name: string;
  desc: string;
  dmgType: 'slash' | 'pierce' | 'crush';
  minDmg: number;
  maxDmg: number;
  weight: number;
  minQuality: ItemQuality;
  weaponTrait?: WeaponTraitId;
  ranged?: boolean;
  range?: number;
  isSpecial?: boolean;
  bonusInt?: number;
  bonusStealth?: number;
  bonusCritChance?: number;
  manaOnHit?: number;
  bonusMagicPowerPct?: number;
  spellMpDiscount?: number;
  rarity: 'common' | 'rare' | 'memory';
}

export interface SpellbookBlueprint {
  visual: VisualStyleId;
  spellId: string;
  bookTier: SpellBookTier;
  intReq: number;
  spellElement: MagicElement;
  name: string;
  spellName: string;
  desc: string;
  dmg: number;
  mpCost: number;
  range: number;
  castTurns?: number;
  cooldown?: number;
  selfCast?: boolean;
  sealedMp?: number;
  isBlankBook?: boolean;
  rarity: 'common' | 'rare' | 'memory';
}

export const BOOK_TIER_LABELS: Record<SpellBookTier, string> = {
  1: 'Tip 1 · Çırak Defteri',
  2: 'Tip 2 · Usta Cildi',
  3: 'Tip 3 · Kadim Mühür',
  4: 'Ustalık',
};

export const SPELLBOOK_CATALOG: SpellbookBlueprint[] = [
  // ==================== ATEŞ (FIRE) ====================
  {
    visual: 'tome_fire',
    spellId: 'fire_bolt',
    bookTier: 1,
    intReq: 2,
    spellElement: 'fire',
    name: 'Köz Kitabı',
    spellName: 'Alev Oku',
    desc: 'Ateş büyüsü fırlatır; çim/ahşap kapıyı tutuşturur, buzu eritip buhar çıkarır ve hedefi yakar.',
    dmg: 6, mpCost: 4, range: 5, castTurns: 0, rarity: 'common',
  },
  {
    visual: 'tome_fire',
    spellId: 'fireball',
    bookTier: 2,
    intReq: 5,
    spellElement: 'fire',
    name: 'Alev Topu Cildi',
    spellName: 'Alev Topu',
    desc: 'Seçilen kare ve etrafındaki 1 karede (3×3) şiddetli patlama oluşturur; yüksek ateş hasarı verir ve vurulanları tutuşturur.',
    dmg: 12, mpCost: 8, range: 5, castTurns: 0, rarity: 'rare',
  },
  {
    visual: 'tome_fire',
    spellId: 'magma_ground',
    bookTier: 3,
    intReq: 9,
    spellElement: 'fire',
    name: 'Magma Mührü',
    spellName: 'Magma Zemin',
    desc: '2 tur yoğunlaşarak 3×3 alanı kızgın lava dönüştürür. Lav üstündekiler ağır ateş hasarı alır ve yanar; su ilk temasta buharlaşır, ikinci temasta lav soğuyup kara taşa döner.',
    dmg: 10, mpCost: 12, range: 5, castTurns: 2, cooldown: 5, rarity: 'memory',
  },

  // ==================== SU (WATER) ====================
  {
    visual: 'tome_water',
    spellId: 'frost_needle',
    bookTier: 1,
    intReq: 2,
    spellElement: 'water',
    name: 'Buzul Kitabı',
    spellName: 'Ayaz İğnesi',
    desc: 'Hedefi üşütür; sudaki veya üşümüş hedefi dondurur. Suyu/kapıyı dondurur, ateşi söndürür.',
    dmg: 6, mpCost: 4, range: 5, castTurns: 0, rarity: 'common',
  },
  {
    visual: 'tome_water',
    spellId: 'water_prison',
    bookTier: 2,
    intReq: 5,
    spellElement: 'water',
    name: 'Su Hapsi Cildi',
    spellName: 'Su Hapsi',
    desc: 'Su zemininde 1 tur yoğunlaşır; rakip o karede kalırsa 3 tur (+1/5 Zeka) su baloncuğunda hapsedip her tur 2 hasar verir (dışarıdan vurulabilir). Su yoksa anında ıslatıp Su hasarına +%25 zayıflatır.',
    dmg: 2, mpCost: 7, range: 5, castTurns: 1, rarity: 'rare',
  },
  {
    visual: 'tome_water',
    spellId: 'tsunami',
    bookTier: 3,
    intReq: 9,
    spellElement: 'water',
    name: 'Tsunami Mührü',
    spellName: 'Tsunami',
    desc: '1 tur yoğunlaşır; önündeki 5 karelik dik hattan 2 kare derinliğinde dev dalga çıkarır ve her tur 1 kare ilerler. Çarptıklarına ağır su hasarı ve 1 tur sersemletme verir.',
    dmg: 14, mpCost: 13, range: 6, castTurns: 1, cooldown: 6, rarity: 'memory',
  },

  // ==================== TOPRAK (EARTH) ====================
  {
    visual: 'tome_earth',
    spellId: 'stone_snare',
    bookTier: 1,
    intReq: 2,
    spellElement: 'earth',
    name: 'Kaya Kitabı',
    spellName: 'Taş Kapanı',
    desc: 'Yerden sivri kaya fışkırtır; hedefi 1 tur sersemletir, ağır şarjı bozar ve buz kapıyı tek vuruşta kırar.',
    dmg: 7, mpCost: 5, range: 4, castTurns: 0, rarity: 'rare',
  },
  {
    visual: 'tome_earth',
    spellId: 'boulder_kick',
    bookTier: 2,
    intReq: 5,
    spellElement: 'earth',
    name: 'Kaya Tekmesi Cildi',
    spellName: 'Kaya Tekmesi',
    desc: '1 tur yoğunlaşıp yerden dev kaya çıkarır ve rakibe tekmeleyip fırlatır. Ezme+Toprak saf hasarı vurur (zırh yok sayar), 2 kare geri iter ve kayayı parçalar.',
    dmg: 11, mpCost: 7, range: 5, castTurns: 1, rarity: 'rare',
  },
  {
    visual: 'tome_earth',
    spellId: 'golem_form',
    bookTier: 3,
    intReq: 9,
    spellElement: 'earth',
    name: 'Golem Mührü',
    spellName: 'Golem Dönüşümü',
    desc: '2 tur yoğunlaşıp bedeni kayadan zırhla kaplar: 7 Koruma, 8 Güç, 45 Golem Canı ve ağır ezme vuruşları (12 tur). Golem canı biterse zırh parçalanır ve eski hâline dönersin.',
    dmg: 11, mpCost: 14, range: 0, castTurns: 2, cooldown: 10, selfCast: true, rarity: 'memory',
  },

  // ==================== HAVA (AIR) ====================
  {
    visual: 'tome_air',
    spellId: 'wind_blast',
    bookTier: 1,
    intReq: 2,
    spellElement: 'air',
    name: 'Rüzgar Kitabı',
    spellName: 'Hava Darbesi',
    desc: 'Düşük mana ile hedefi 2 kare geriye savurur; duvara çarparsa +3 hasar alır, tuzak ve alevleri tetikler.',
    dmg: 5, mpCost: 3, range: 5, castTurns: 0, rarity: 'common',
  },
  {
    visual: 'tome_air',
    spellId: 'cyclone_vortex',
    bookTier: 2,
    intReq: 5,
    spellElement: 'air',
    name: 'Hortum Cildi',
    spellName: 'Hortum',
    desc: '2 tur yoğunlaşıp 4×4 alanda 5 tur süren çekici hortum açar. Merkeze yaklaştıkça herkesi ortaya toplar (üst üste binebilirler); 4. karedeki rakipler 2 turda 1 adım atacak kadar yavaşlar.',
    dmg: 0, mpCost: 9, range: 5, castTurns: 2, cooldown: 5, rarity: 'rare',
  },
  {
    visual: 'tome_air',
    spellId: 'gale_force',
    bookTier: 3,
    intReq: 9,
    spellElement: 'air',
    name: 'Fırtına Mührü',
    spellName: 'Güçlü İttirme',
    desc: '7 kare menzilden bir düşmanı, dostunu veya kendini dilediğin yöne 4 kare iter. Hasarı itildiği yerde vurur; engele/düşmana çarparsa ağır Ezme hasarı ve 2 tur Şaşkınlık verir (dostlar hasar almaz, kendini itip düşmana çarparsan hasar alırsın).',
    dmg: 6, mpCost: 10, range: 7, castTurns: 0, cooldown: 3, rarity: 'memory',
  },

  // ==================== ELEKTRİK (ELECTRIC) ====================
  {
    visual: 'tome_electric',
    spellId: 'chain_lightning',
    bookTier: 1,
    intReq: 2,
    spellElement: 'electric',
    name: 'Kıvılcım Kitabı',
    spellName: 'Zincir Yıldırım',
    desc: 'Rakipler arasında 2–3 kez sıçrayan zincirleme yıldırım atar. Tekli hasarı düşüktür ama kalabalıklara çok etkilidir; sudaki hedefler ağır hasar alır.',
    dmg: 5, mpCost: 4, range: 5, castTurns: 0, rarity: 'common',
  },
  {
    visual: 'tome_electric',
    spellId: 'shock_imbue',
    bookTier: 2,
    intReq: 5,
    spellElement: 'electric',
    name: 'Yıldırım Yükleme Cildi',
    spellName: 'Yıldırım Yüklemesi',
    desc: 'Silahını 10 tur boyunca elektrikle doldurur: her silah vuruşuna +1–5 Elektrik hasarı ve %5 ihtimalle 1 tur Sersemletme ekler.',
    dmg: 5, mpCost: 6, range: 0, castTurns: 0, selfCast: true, rarity: 'rare',
  },
  {
    visual: 'tome_electric',
    spellId: 'thunder_dash',
    bookTier: 3,
    intReq: 9,
    spellElement: 'electric',
    name: 'Yıldırım Atılışı Mührü',
    spellName: 'Yıldırım Atılışı',
    desc: '1 tur yoğunlaşıp seçilen yöne 4 kare boyunca düşmanların içinden yıldırımla atılır. Yolundaki herkese yüksek elektrik hasarı, %5 1t Sersemletme ve %5 3t Şaşkınlık verir. Düşük mana ve bekleme süresi.',
    dmg: 11, mpCost: 7, range: 4, castTurns: 1, cooldown: 3, rarity: 'memory',
  },

  // ==================== AYDINLIK (LIGHT) ====================
  {
    visual: 'tome_light',
    spellId: 'dawn_seal',
    bookTier: 1,
    intReq: 2,
    spellElement: 'light',
    name: 'Işık Kitabı',
    spellName: 'Şafak Mührü',
    desc: 'Ölümsüzlere ve hayaletlere ağır işler; 3×3 alanı aydınlatarak gizli tuzak ve kapıları açığa çıkarır.',
    dmg: 5, mpCost: 5, range: 4, castTurns: 0, rarity: 'rare',
  },
  {
    visual: 'tome_light',
    spellId: 'radiant_sanctum',
    bookTier: 2,
    intReq: 5,
    spellElement: 'light',
    name: 'Kutsal Aydınlık Cildi',
    spellName: 'Kutsal Aydınlık',
    desc: '2 tur yoğunlaşıp 4×4 alanı 7 tur boyunca kutsal ışıkla aydınlatır. İçerideki ölümsüz/hayaletler her tur 4–5 ışık hasarı alır; bu alandayken silahın parlar ve +2–4 Aydınlık hasarı vurur.',
    dmg: 5, mpCost: 9, range: 4, castTurns: 2, cooldown: 6, rarity: 'rare',
  },
  {
    visual: 'tome_light',
    spellId: 'solar_flash',
    bookTier: 3,
    intReq: 9,
    spellElement: 'light',
    name: 'Flaş Patlama Mührü',
    spellName: 'Flaş Patlama',
    desc: '1 tur yoğunlaşıp baktığın yönde 4 karelik fener konisinde göz kamaştıran patlama yapar. Ağır ışık hasarı vurur; hortlak/hayaletleri 5 tur, diğerlerini 3 tur Kör eder (rastgele gezip birbirlerine saldırırlar), dostları arındırır.',
    dmg: 12, mpCost: 11, range: 4, castTurns: 1, cooldown: 5, rarity: 'memory',
  },

  // ==================== KARANLIK (DARK) ====================
  {
    visual: 'tome_dark',
    spellId: 'soul_drain',
    bookTier: 1,
    intReq: 2,
    spellElement: 'dark',
    name: 'Gölge Kitabı',
    spellName: 'Ruh Sömürüsü',
    desc: 'Karanlık büyüyle hedefi yıpratır ve verilen hasarın %50\'sini (en az +2) Can olarak emer.',
    dmg: 6, mpCost: 6, range: 4, castTurns: 0, rarity: 'memory',
  },
  {
    visual: 'tome_dark',
    spellId: 'dominate',
    bookTier: 2,
    intReq: 5,
    spellElement: 'dark',
    name: 'Domine Cildi',
    spellName: 'Domine Et',
    desc: '1 tur yoğunlaşıp bir canavarı kalıcı dostun yapar (en fazla 3; patron, yüksek zekalı ve çok güçlüler hariç). Dost yaşarken mananın bir kısmını mühürler; 4. domine ilkini, kendi dominene kullanmak onu serbest bırakır.',
    dmg: 0, mpCost: 5, range: 5, castTurns: 1, sealedMp: 6, rarity: 'rare',
  },
  {
    visual: 'tome_dark',
    spellId: 'summon_servants',
    bookTier: 3,
    intReq: 9,
    spellElement: 'dark',
    name: 'Hizmetkar Mührü',
    spellName: 'Hizmetkar Çağır',
    desc: '1 tur yoğunlaşıp senin için savaşan ve seni takip eden 2 güçlü Gölge Hizmetkarı çağırır (aynı anda en fazla 2). Mana harcar ve hizmetkar başına 6 Mana mühürler.',
    dmg: 0, mpCost: 10, range: 3, castTurns: 1, cooldown: 4, sealedMp: 6, rarity: 'memory',
  },
];

/** 4. seviye: elementin üç büyüsünü de bilene kendiliğinden açılır. Hasardan çok iş görürler. */
export const MASTERY_SPELLS: Array<Omit<LearnedSpell, 'id'>> = [
  { spellId: 'ember_walk', name: 'Köz Yürüyüşü', spellElement: 'fire', bookTier: 4, visual: 'tome_fire', dmg: 3, mpCost: 10, range: 0, cooldown: 18, selfCast: true,
    desc: '8 tur ateş ve lav sana işlemez. Bastığın her yer arkanda tutuşur, peşinden gelen yanar.' },
  { spellId: 'deep_freeze', name: 'Büyük Ayaz', spellElement: 'water', bookTier: 4, visual: 'tome_water', dmg: 5, mpCost: 12, range: 0, cooldown: 16, selfCast: true,
    desc: '7 kare içinde gördüğün bütün su donar, alev söner, lav taşa döner. Islak ya da sudaki düşman 4 tur donar, ötekiler yavaşlar.' },
  { spellId: 'stone_rampart', name: 'Taş Sur', spellElement: 'earth', bookTier: 4, visual: 'tome_earth', dmg: 7, mpCost: 9, range: 4, cooldown: 12,
    desc: 'Seçtiğin yerde 3 karelik duvar yükseltir. 12 tur yolu ve görüşü kapatır, üstündeki düşmanı geriye atar. Kırılabilir.' },
  { spellId: 'wind_wall', name: 'Rüzgâr Kalkanı', spellElement: 'air', bookTier: 4, visual: 'tome_air', dmg: 0, mpCost: 12, range: 0, cooldown: 20, selfCast: true,
    desc: '6 tur oklar ve büyüler atana geri döner, dibine gelen düşman 2 kare savrulur. Patronlar ve sırtı dayalı olanlar savrulmaz.' },
  { spellId: 'storm_rod', name: 'Yıldırım Direği', spellElement: 'electric', bookTier: 4, visual: 'tome_electric', dmg: 4, mpCost: 11, range: 5, cooldown: 14,
    desc: 'Yere bir direk diker. 8 tur boyunca 3 kare içindeki en yakın düşmanı çarpar, ıslak olanlara sıçrar. Sana atılan yıldırımı da çeker.' },
  { spellId: 'light_decoy', name: 'Işık Sureti', spellElement: 'light', bookTier: 4, visual: 'tome_light', dmg: 6, mpCost: 10, range: 6, cooldown: 16,
    desc: 'Seçtiğin kareye ışıktan bir kopyanı koyar. 8 tur ya da 3 vuruş dayanır. Düşmanlar ona saldırır, Gözcü Kapı ona bakar. Dağılınca yanındakileri yakar ve kör eder. Patronlar kanmaz.' },
  { spellId: 'soul_bind', name: 'Ruh Bağı', spellElement: 'dark', bookTier: 4, visual: 'tome_dark', dmg: 0, mpCost: 11, range: 6, cooldown: 14, selfCast: true,
    desc: '6 kare içinde gördüğün en yakın 4 düşmanı 8 tur birbirine bağlar. Birinin yediği hasarın yarısı ötekilere de geçer. En az iki düşman ister.' },
];

/** Oyuncunun üçüncü kitabını beklediği element: kitaplar ona biraz daha sık çıkar */
let wantedBook: { element: MagicElement; tier: SpellBookTier } | undefined;
export function setWantedBook(w: typeof wantedBook): void {
  wantedBook = w;
}
/** Bu seviyeden bir kitap çıkacakken beklenen kitap olsun mu */
export function pickWantedBook(tier: SpellBookTier): MagicElement | undefined {
  return wantedBook?.tier === tier && Math.random() < 0.4 ? wantedBook.element : undefined;
}

export function createSpellbookItem(id: number, element: SpellbookBlueprint['spellElement'], bookTier: SpellBookTier = 1): Item {
  const bp =
    SPELLBOOK_CATALOG.find((s) => s.spellElement === element && s.bookTier === bookTier) ??
    SPELLBOOK_CATALOG.find((s) => s.spellElement === element) ??
    SPELLBOOK_CATALOG[0];
  return {
    id,
    kind: 'spellbook',
    visual: bp.visual,
    spellId: bp.spellId,
    bookTier: bp.bookTier,
    intReq: bp.intReq,
    name: bp.name,
    spellName: bp.spellName,
    spellElement: bp.spellElement,
    desc: bp.desc,
    power: bp.mpCost,
    dmg: bp.dmg,
    mpCost: bp.mpCost,
    range: bp.range,
    castTurns: bp.castTurns,
    cooldown: bp.cooldown,
    selfCast: bp.selfCast,
    sealedMp: bp.sealedMp,
    rarity: bp.rarity,
  };
}

/** Vuruşta itme şansı (%). Ağır silah daha sık iter, Darbe Kolyesi her yükseltmede artar. */
export function itemPushPct(it: Item): number {
  return (it.kind === 'weapon' && it.weaponTrait === 'knockback' ? Math.round((5 + 3 * (it.weight ?? 5)) / 5) * 5 : 0) + (it.onHitKnockback ? 10 + 10 * it.onHitKnockback : 0);
}
/** Silah ve kolye birlikte en çok bu kadar iter */
export const PUSH_CAP = 60;

export const WEAPON_CATALOG: WeaponBlueprint[] = [
  // Kılıçlar (Bronz Tavan: 8 · Kesme · Odak: Denge · Ters: Tavan · >=8 Yük Çift El)
  { visual: 'runeblade', name: 'Kısa Kılıç', desc: 'Hafif ve dengeli tek el kesme kılıcı.', dmgType: 'slash', minDmg: 3, maxDmg: 6, weight: 4, minQuality: -3, rarity: 'common' },
  { visual: 'sword_curved', name: 'Eğri Kılıç', desc: 'Kılıç felsefesine aykırı: geniş aralıkla erken 7 kesme tavanı ve +%10 kritik şansı.', dmgType: 'slash', minDmg: 2, maxDmg: 7, weight: 5, bonusCritChance: 10, minQuality: -3, rarity: 'common' },
  { visual: 'greatsword', name: 'Şövalye Kılıcı', desc: 'Çelik ve üzeri dövülen güçlü taban-tavan dengeli şövalye kılıcı.', dmgType: 'slash', minDmg: 4, maxDmg: 7, weight: 7, minQuality: -1, rarity: 'rare' },
  { visual: 'sword_special', name: 'Ay Hilali Kılıcı', desc: 'Geniş savuran çift el hilal kılıç. Güç ve Zeka ile güçlenir.', dmgType: 'slash', minDmg: 5, maxDmg: 8, weight: 8, weaponTrait: 'cleave', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Mızraklar (Bronz Tavan: 6 · Delme · Menzil 2 · Odak: Tavan · Ters: Sabit · >=4 Yük Çift El)
  { visual: 'spear', name: 'Avcı Mızrağı', desc: 'Hafif ve tek elle seri dürten 2 kare delme mızrağı.', dmgType: 'pierce', minDmg: 2, maxDmg: 5, weight: 3, range: 2, minQuality: -3, rarity: 'common' },
  { visual: 'trident', name: 'Üç Dişli Zıpkın', desc: '2 kareden her vuruşta aynı hasarı verir. Güç ve Çeviklik ile güçlenir.', dmgType: 'pierce', minDmg: 3, maxDmg: 3, weight: 4, range: 2, minQuality: -2, rarity: 'rare' },
  { visual: 'halberd', name: 'Savaş Kargısı', desc: 'Çelik ve üzeri 2 kare menzilli yüksek tavanlı çift el kargı.', dmgType: 'pierce', minDmg: 2, maxDmg: 6, weight: 5, range: 2, minQuality: -1, rarity: 'rare' },
  { visual: 'dragon_lance', name: 'Ejder Mızrağı', desc: 'Ay Çeliği ve üzeri 2 kare menzilli, zırh delen seçkin turnuva mızrağı.', dmgType: 'pierce', minDmg: 3, maxDmg: 6, weight: 6, range: 2, weaponTrait: 'pierce_armor', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Baltalar (Bronz Tavan: 12 · Kesme · Savurma · Odak: Tavan · Ters: Yakın Denge · >=8 Yük Çift El)
  { visual: 'axe', name: 'Savaş Baltası', desc: 'Tek elde taşınabilen geniş tavanlı savurma baltası.', dmgType: 'slash', minDmg: 1, maxDmg: 9, weight: 6, weaponTrait: 'cleave', minQuality: -3, rarity: 'rare' },
  { visual: 'cleaver_axe', name: 'Ağır Nacak', desc: 'Balta felsefesine aykırı: tavan kumarı yerine yakın ve tutarlı kesme hasarı.', dmgType: 'slash', minDmg: 4, maxDmg: 6, weight: 7, weaponTrait: 'cleave', minQuality: -2, rarity: 'rare' },
  { visual: 'battleaxe_double', name: 'Çift Ağızlı Balta', desc: 'Çelik ve üzeri iki yüzü keskin devasa çift el savaş baltası.', dmgType: 'slash', minDmg: 2, maxDmg: 11, weight: 10, weaponTrait: 'cleave', minQuality: -1, rarity: 'rare' },
  { visual: 'executioner_axe', name: 'Cellat Baltası', desc: 'Ay Çeliği ve üzeri oyunun en yüksek tavanlı dev çift el baltası.', dmgType: 'slash', minDmg: 3, maxDmg: 12, weight: 12, weaponTrait: 'cleave', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Topuzlar & Balyozlar (Bronz Tavan: 10 · Ezme · Geri İtme · Odak: Yüksek Taban · Ters: Tavan · >=8 Yük Çift El)
  { visual: 'mace', name: 'Savaş Topuzu', desc: 'Tutarlı ve güvenilir tek el ezme topuzu; arada hedefi geri iter.', dmgType: 'crush', minDmg: 3, maxDmg: 5, weight: 5, weaponTrait: 'knockback', minQuality: -3, rarity: 'rare' },
  { visual: 'spiked_maul', name: 'Dikenli Balyoz', desc: 'Balyoz felsefesine aykırı: geniş aralıkla erken 10 ezme tavanı kovalayan çift el balyoz.', dmgType: 'crush', minDmg: 1, maxDmg: 10, weight: 8, weaponTrait: 'knockback', minQuality: -2, rarity: 'rare' },
  { visual: 'flail', name: 'Zincirli Gürz', desc: 'Çelik ve üzeri yüksek tabanlı tek el zincirli gürz.', dmgType: 'crush', minDmg: 4, maxDmg: 7, weight: 7, weaponTrait: 'knockback', minQuality: -1, rarity: 'rare' },
  { visual: 'warhammer', name: 'Savaş Çekici', desc: 'Ay Çeliği ve üzeri hem yüksek taban hem 10 tavanlı ağır çift el savaş çekici.', dmgType: 'crush', minDmg: 5, maxDmg: 10, weight: 10, weaponTrait: 'knockback', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Bıçaklar (Bronz Tavan: 7 · Delme · Her Zaman Tek El · Odak: Tavan · Ters: Dar Denge)
  { visual: 'dagger', name: 'Avcı Hançeri', desc: '2 Yük ile en hafif silah; -1 Gürültü ve suikast kritik bonusu.', dmgType: 'pierce', minDmg: 2, maxDmg: 6, weight: 2, weaponTrait: 'backstab', bonusStealth: 1, minQuality: -3, rarity: 'common' },
  { visual: 'dagger_stiletto', name: 'Stiletto', desc: 'Bıçak felsefesine aykırı: dar ve tutarlı aralıkla zırh delen ince kama.', dmgType: 'pierce', minDmg: 3, maxDmg: 4, weight: 3, weaponTrait: 'pierce_armor', minQuality: -2, rarity: 'rare' },
  { visual: 'dagger_assassin', name: 'Suikastçı Hançeri', desc: 'Çelik ve üzeri çentikli yüksek tavanlı delme hançeri (-1 Gürültü).', dmgType: 'pierce', minDmg: 2, maxDmg: 7, weight: 4, weaponTrait: 'backstab', bonusStealth: 1, minQuality: -1, rarity: 'rare' },
  { visual: 'dagger_kris', name: 'Kıvrık Kris', desc: 'Dalgalı tören hançeri, adımını sessizleştirir. Çeviklik ve Zeka ile güçlenir.', dmgType: 'pierce', minDmg: 3, maxDmg: 7, weight: 5, weaponTrait: 'backstab', bonusStealth: 2, minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Yumruk Silahları (Bronz Tavan: 9 · Ezme · Odak: İstikrarlı Denge · Ters: Tavan · >=8 Yük İki Ele Takılır)
  { visual: 'fist_knuckle', name: 'Savaş Muştası', desc: 'Hafif ve istikrarlı tek el zırh delen dövüş muştası.', dmgType: 'crush', minDmg: 3, maxDmg: 5, weight: 4, weaponTrait: 'pierce_armor', minQuality: -3, rarity: 'common' },
  { visual: 'fist_claw', name: 'Dikenli Pençe', desc: 'Yumruk felsefesine aykırı: iki elde üçlü pençeyle 9 tavan ve +%10 kritik şansı.', dmgType: 'crush', minDmg: 1, maxDmg: 9, weight: 8, weaponTrait: 'pierce_armor', bonusCritChance: 10, minQuality: -2, rarity: 'rare' },
  { visual: 'fist_cestus', name: 'Zırhlı Cestus', desc: 'Çelik ve üzeri perçinli ağır tek el dövüş eldiveni.', dmgType: 'crush', minDmg: 4, maxDmg: 7, weight: 7, weaponTrait: 'pierce_armor', minQuality: -1, rarity: 'rare' },
  { visual: 'fist_titan', name: 'Titan Yumruğu', desc: 'Ay Çeliği ve üzeri iki ele takılan, oyunun en yüksek tabanlı zırhlı savaş yumruğu.', dmgType: 'crush', minDmg: 6, maxDmg: 8, weight: 9, weaponTrait: 'knockback', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Yaylar & Arbaletler (Bronz Tavan: 4 · Delme · Menzilli · ÇEV ölçekler · Odak: Denge · Ters: Tavan)
  { visual: 'bow', name: 'Avcı Yayı', desc: 'Dengeli menzilli av yayı (Çeviklikle ölçeklenir).', dmgType: 'pierce', minDmg: 2, maxDmg: 3, weight: 3, ranged: true, range: 4, minQuality: -3, rarity: 'rare' },
  { visual: 'bone_bow', name: 'Kemik Yay', desc: 'Ok felsefesine aykırı: erken 4 tavan kovalayan keskin kemik yay.', dmgType: 'pierce', minDmg: 1, maxDmg: 4, weight: 3, ranged: true, range: 4, minQuality: -2, rarity: 'rare' },
  { visual: 'longbow', name: 'Uzun Yay', desc: 'Çelik ve üzeri 5 kare uzun menzilli dengeli savaş yayı.', dmgType: 'pierce', minDmg: 2, maxDmg: 4, weight: 4, ranged: true, range: 5, minQuality: -1, rarity: 'rare' },
  { visual: 'crossbow', name: 'Arbalet', desc: 'Ay Çeliği ve üzeri sabit hasarlı, zırh delen mekanik tatar yayı.', dmgType: 'pierce', minDmg: 4, maxDmg: 4, weight: 5, ranged: true, range: 4, weaponTrait: 'pierce_armor', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Asalar (Bronz Tavan: 5 · Ezme · ZEKA ölçekler · Yakın vuruşta +Mana)
  { visual: 'staff', name: 'Çırak Asası', desc: 'Zeka ile hasar vurur, +%5 Büyü Gücü verir. Yakın vuruşta +1 Mana yeniler.', dmgType: 'crush', minDmg: 2, maxDmg: 5, weight: 3, weaponTrait: 'staff_int', minQuality: -3, bonusInt: 1, bonusMagicPowerPct: 5, manaOnHit: 1, rarity: 'common' },
  { visual: 'staff_rune', name: 'Rünlü Asa', desc: 'Zeka ile hasar vurur, büyü gücünü +%10 artırır. Yakında +2 Mana.', dmgType: 'crush', minDmg: 3, maxDmg: 5, weight: 4, weaponTrait: 'staff_int', minQuality: -1, bonusInt: 2, bonusMagicPowerPct: 10, manaOnHit: 2, rarity: 'rare' },
  { visual: 'staff_astral', name: 'Yıldız Asası', desc: 'Zeka ile hasar vurur, +%15 Büyü Gücü ve -1 Mana bedeli sağlar. Yakında +2 Mana.', dmgType: 'crush', minDmg: 4, maxDmg: 6, weight: 4, weaponTrait: 'staff_int', minQuality: 1, isSpecial: true, bonusInt: 3, bonusMagicPowerPct: 15, manaOnHit: 2, spellMpDiscount: 1, rarity: 'memory' },
];

export interface MetalArmorBlueprint {
  setId: 'chain' | 'scale' | 'plate' | 'bastion';
  kind: 'head' | 'body' | 'boots';
  visual: VisualStyleId;
  name: string;
  desc: string;
  prot: number;
  weight: number;
  minQuality: ItemQuality;
  isSpecial?: boolean;
  rarity: 'common' | 'rare' | 'memory';
}

export const METAL_ARMOR_CATALOG: MetalArmorBlueprint[] = [
  // Hafif 1: Örme Zincir Seti (Bronz+ · 3 Sabit Koruma · 9 Yük · Hafif opsiyonun hafifi)
  { setId: 'chain', kind: 'head', visual: 'helm_chain', name: 'Zincir Miğfer', desc: 'Hafif Örme Zincir başlığı.', prot: 1, weight: 2, minQuality: -3, rarity: 'common' },
  { setId: 'chain', kind: 'body', visual: 'body_chain', name: 'Zincir Zırh', desc: 'Hafif ve dengeli Örme Zincir gövdesi.', prot: 1, weight: 5, minQuality: -3, rarity: 'common' },
  { setId: 'chain', kind: 'boots', visual: 'boots_chain', name: 'Zincir Çizme', desc: 'Hafif Örme Zincir çizmesi.', prot: 1, weight: 2, minQuality: -3, rarity: 'common' },
  // Hafif 2: Pullu Öncü Seti (Çelik+ · 4 Sabit Koruma · 11 Yük · Hafif opsiyonun ağırı)
  { setId: 'scale', kind: 'head', visual: 'helm_scale', name: 'Pullu Öncü Miğferi', desc: 'Hafif ve dayanıklı pullu başlık.', prot: 1, weight: 3, minQuality: -1, rarity: 'rare' },
  { setId: 'scale', kind: 'body', visual: 'body_scale', name: 'Pullu Brigandin', desc: 'Sağlam pullu öncü gövde zırhı.', prot: 2, weight: 5, minQuality: -1, rarity: 'rare' },
  { setId: 'scale', kind: 'boots', visual: 'boots_scale', name: 'Pullu Öncü Çizmesi', desc: 'Hafif ve dayanıklı pullu çizme.', prot: 1, weight: 3, minQuality: -1, rarity: 'rare' },
  // Ağır 1: Şövalye Plaka Seti (Demir+ · 6 Sabit Koruma · 16 Yük · Ağır opsiyonun hafifi)
  { setId: 'plate', kind: 'head', visual: 'helm', name: 'Şövalye Miğferi', desc: 'Tam kapalı dengeli ağır şövalye miğferi.', prot: 2, weight: 4, minQuality: -2, rarity: 'rare' },
  { setId: 'plate', kind: 'body', visual: 'plate', name: 'Şövalye Plakası', desc: 'Yüksek korumalı klasik ağır plaka zırh.', prot: 3, weight: 8, minQuality: -2, rarity: 'rare' },
  { setId: 'plate', kind: 'boots', visual: 'steel', name: 'Şövalye Çizmesi', desc: 'Zırhlı şövalye sabaton çizmesi.', prot: 1, weight: 4, minQuality: -2, rarity: 'rare' },
  // Ağır 2: Kale Muhafızı Seti (Ay Çeliği+ · 8 Sabit Koruma · 21 Yük · Ağır opsiyonun en ağırı)
  { setId: 'bastion', kind: 'head', visual: 'helm_bastion', name: 'Kale Muhafızı Miğferi', desc: 'En ağır ve en kalın burç miğferi.', prot: 2, weight: 6, minQuality: 1, isSpecial: true, rarity: 'memory' },
  { setId: 'bastion', kind: 'body', visual: 'body_bastion', name: 'Kale Burç Zırhı', desc: 'Aşılmaz kale duvarı kalınlığında ağır gövde zırhı.', prot: 4, weight: 9, minQuality: 1, isSpecial: true, rarity: 'memory' },
  { setId: 'bastion', kind: 'boots', visual: 'boots_bastion', name: 'Kale Muhafızı Çizmesi', desc: 'Ağır zırhlı kale muhafızı çizmesi.', prot: 2, weight: 6, minQuality: 1, isSpecial: true, rarity: 'memory' },
];

/** Ağırlık Kapısı'nın istediği yük: bu katta sık çıkan malzemeden yapılabilen en ağır dört eşyanın en hafifi */
export function plateWeightFor(depth: number): number {
  const mats = getDepthLootBand(depth).materialWeights;
  const top = Math.max(...([-3, -2, -1, 0, 1, 2, 3] as ItemQuality[]).filter((q) => mats[q] >= 10)) as ItemQuality;
  return [
    ...WEAPON_CATALOG.filter((w) => w.minQuality <= top).map((w) => getWeaponEffectiveWeight(w.weight, top)),
    ...METAL_ARMOR_CATALOG.filter((a) => a.minQuality <= top).map((a) => a.weight),
  ].sort((a, b) => b - a)[3];
}

export const THEME_ARMOR_CATALOG: Array<Omit<Item, 'id'>> = [
  // Gezgin Seti (12 Yük · 5 Koruma · +%15 Kaçınma — Koruma gövdede, Kaçınma ayakkabıda yoğun!)
  { kind: 'head', visual: 'hood', name: 'Gezgin Kapüşonu', desc: 'Hafif keşifçi başlığı.', power: 1, prot: 1, weight: 3, bonusEvade: 4, rarity: 'common' },
  { kind: 'body', visual: 'tunic', name: 'Gezgin Pelerini', desc: 'Dayanıklı deri-kumaş yolculuk pelerini.', power: 2, prot: 3, weight: 6, bonusEvade: 3, rarity: 'common' },
  { kind: 'boots', visual: 'leather', name: 'Gezgin Çizmesi', desc: 'Çok çevik esnek keşifçi çizmesi.', power: 2, prot: 1, weight: 3, bonusEvade: 8, rarity: 'common' },

  // Yıldız Seti (6 Yük · 2 Koruma · +5 Zeka · +%15 Büyü Gücü — Zeka şapkada, Büyü Gücü gövdede yoğun!)
  { kind: 'head', visual: 'wizard', name: 'Yıldız Şapkası', desc: 'Zihni keskinleştiren takımyıldız işlemeli şapka.', power: 2, prot: 0, weight: 1, bonusInt: 3, rarity: 'rare' },
  { kind: 'body', visual: 'body_star', name: 'Yıldız Pelerini', desc: 'Büyü gücünü katlayan kozmik büyücü pelerini.', power: 2, prot: 2, weight: 4, bonusInt: 1, bonusMagicPowerPct: 10, rarity: 'rare' },
  { kind: 'boots', visual: 'boots_star', name: 'Yıldız Çizmesi', desc: 'Altın yıldız tokalı kadife büyücü çizmesi.', power: 1, prot: 0, weight: 1, bonusInt: 1, bonusMagicPowerPct: 5, rarity: 'rare' },

  // Kızıl Cübbe Seti (7 Yük · 3 Koruma · +%25 Büyü Koruması · +%25 Tüm Elementler · 6 Element Rengiyle +%5/+%15/+%5 = +%25 Element Hasarı!)
  {
    kind: 'head', visual: 'head_robe', name: 'Kızıl Alev Başlığı', desc: 'Rastgele element rengiyle düşer; kendi element büyülerine +%5 hasar verir.',
    power: 2, prot: 0, weight: 2, bonusProtection: 15,
    bonusElement: 'fire', bonusElementDmgPct: 5,
    resistFire: 5, resistWater: 5, resistEarth: 5, resistAir: 5, resistElectric: 5, resistDark: 5, resistLight: 5, rarity: 'rare',
  },
  {
    kind: 'body', visual: 'robe', name: 'Kızıl Alev Cübbesi', desc: 'Rastgele element rengiyle düşer; kendi element büyülerine +%15 hasar verir.',
    power: 2, prot: 2, weight: 3, bonusProtection: 5,
    bonusElement: 'fire', bonusElementDmgPct: 15,
    resistFire: 15, resistWater: 15, resistEarth: 15, resistAir: 15, resistElectric: 15, resistDark: 15, resistLight: 15, rarity: 'rare',
  },
  {
    kind: 'boots', visual: 'crimson', name: 'Kızıl Alev Çizmesi', desc: 'Rastgele element rengiyle düşer; kendi element büyülerine +%5 hasar verir.',
    power: 1, prot: 1, weight: 2, bonusProtection: 5,
    bonusElement: 'fire', bonusElementDmgPct: 5,
    resistFire: 5, resistWater: 5, resistEarth: 5, resistAir: 5, resistElectric: 5, resistDark: 5, resistLight: 5, rarity: 'rare',
  },

  // Gece Seti (9 Yük · 4 Koruma · +%25 Krit Şansı · +%25 Krit Hasarı · -4 Gürültü — Krit Şans kafada, Krit Hasar gövdede, Sessizlik ayakkabıda!)
  { kind: 'head', visual: 'crown', name: 'Gece Maskesi', desc: 'Zayıf noktaları seçen koyu hilalli suikastçı maskesi.', power: 2, prot: 1, weight: 2, bonusCritChance: 15, bonusCritDmg: 5, bonusStealth: 1, isSpecial: true, rarity: 'memory' },
  { kind: 'body', visual: 'shadow', name: 'Gece Zırhı', desc: 'Kritik darbeleri ölümcül kılan gölge derisi zırh.', power: 2, prot: 2, weight: 5, bonusCritChance: 5, bonusCritDmg: 15, bonusStealth: 1, isSpecial: true, rarity: 'memory' },
  { kind: 'boots', visual: 'rune', name: 'Gece Çizmesi', desc: 'Adım sesini büyük ölçüde susturan gölge çizmesi.', power: 2, prot: 1, weight: 2, bonusCritChance: 5, bonusCritDmg: 5, bonusStealth: 2, isSpecial: true, rarity: 'memory' },

  // Gündüz Seti (13 Yük · 7 Koruma · +%50 Büyü Koruması · +%25 Tüm Elementler · Kafa +%10 Krit Şans · Ayak +%5 Kaçınma!)
  {
    kind: 'head', visual: 'head_day', name: 'Gündüz Tacı', desc: 'Büyü saptıran ve keskin nişan veren şafak tacı.',
    power: 2, prot: 2, weight: 3, bonusProtection: 20, bonusCritChance: 10,
    resistFire: 5, resistWater: 5, resistEarth: 5, resistAir: 5, resistElectric: 5, resistDark: 5, resistLight: 5, isSpecial: true, rarity: 'memory',
  },
  {
    kind: 'body', visual: 'body_day', name: 'Gündüz Zırhı', desc: 'Yüksek koruma ve elemental dirençli güneş zırhı.',
    power: 3, prot: 4, weight: 7, bonusProtection: 20,
    resistFire: 15, resistWater: 15, resistEarth: 15, resistAir: 15, resistElectric: 15, resistDark: 15, resistLight: 15, isSpecial: true, rarity: 'memory',
  },
  {
    kind: 'boots', visual: 'boots_day', name: 'Gündüz Çizmesi', desc: 'Çevik adımlar ve büyü koruması veren kanatlı çizme.',
    power: 2, prot: 1, weight: 3, bonusProtection: 10, bonusEvade: 5,
    resistFire: 5, resistWater: 5, resistEarth: 5, resistAir: 5, resistElectric: 5, resistDark: 5, resistLight: 5, isSpecial: true, rarity: 'memory',
  },
];

export const RING_VISUALS: VisualStyleId[] = [
  'ring_atk',
  'ring_crit',
  'ring_hp',
  'ring_sight',
  'ring_obsidian',
  'ring_ivory',
];

export const NECKLACE_VISUALS: VisualStyleId[] = [
  'amulet_def',
  'amulet_fire',
  'amulet_crescent',
  'amulet_fang',
  'amulet_medallion',
];

export const RING_VISUAL_LABELS: Record<string, string> = {
  ring_atk: 'Yakut Mühür Yüzüğü',
  ring_crit: 'Altın Taşlı Yüzük',
  ring_hp: 'Safir Halka',
  ring_sight: 'Zümrüt Yüzük',
  ring_obsidian: 'Obsidyen Halka',
  ring_ivory: 'Aytaşı Yüzüğü',
};

export const NECKLACE_VISUAL_LABELS: Record<string, string> = {
  amulet_def: 'Kalkan Madalyonu',
  amulet_fire: 'Yakut Damla Kolye',
  amulet_crescent: 'Hilal Muska Kolye',
  amulet_fang: 'Diş Tılsımı Kolye',
  amulet_medallion: 'Güneş Madalyonu',
};

const ELEM_TR_NAME: Record<MagicElement, string> = {
  fire: 'Ateş',
  water: 'Su',
  earth: 'Toprak',
  air: 'Hava',
  electric: 'Elektrik',
  light: 'Aydınlık',
  dark: 'Karanlık',
};

export interface TrinketBlueprint {
  passive: TrinketPassiveId;
  trinketType: 'ring' | 'necklace';
  name: string;
  desc: string;
  baseLabel: string;
  upgradeLabel: string;
  defaultVisual: VisualStyleId;
  rarity: 'rare' | 'memory';
}

export const RING_PASSIVE_CATALOG: TrinketBlueprint[] = [
  { passive: 'ring_str',         trinketType: 'ring', name: 'Güç Yüzüğü',            desc: 'Güç statını artırır.',                                      baseLabel: '+1 Güç',               upgradeLabel: '+1 / +1',     defaultVisual: 'ring_atk',      rarity: 'rare' },
  { passive: 'ring_agi',         trinketType: 'ring', name: 'Çeviklik Yüzüğü',       desc: 'Çeviklik statını artırır.',                                  baseLabel: '+1 Çeviklik',          upgradeLabel: '+1 / +1',     defaultVisual: 'ring_sight',    rarity: 'rare' },
  { passive: 'ring_int',         trinketType: 'ring', name: 'Zeka Yüzüğü',           desc: 'Zeka statını artırır.',                                      baseLabel: '+1 Zeka',              upgradeLabel: '+1 / +1',     defaultVisual: 'ring_hp',       rarity: 'rare' },
  { passive: 'ring_crit_chance', trinketType: 'ring', name: 'Keskinlik Yüzüğü',      desc: 'Kritik vuruş ihtimalini artırır.',                           baseLabel: '+%10 Krit Şansı',      upgradeLabel: '+%5 / +%5',   defaultVisual: 'ring_crit',     rarity: 'rare' },
  { passive: 'ring_crit_dmg',    trinketType: 'ring', name: 'Vahşet Yüzüğü',         desc: 'Kritik vuruş hasarını artırır.',                             baseLabel: '+%10 Krit Hasarı',     upgradeLabel: '+%5 / +%5',   defaultVisual: 'ring_obsidian', rarity: 'rare' },
  { passive: 'ring_noise',       trinketType: 'ring', name: 'Sessizlik Yüzüğü',      desc: 'Adım gürültünü azaltır.',                                    baseLabel: '-1 Gürültü',           upgradeLabel: '-1 / -1',     defaultVisual: 'ring_obsidian', rarity: 'rare' },
  { passive: 'ring_elem_res',    trinketType: 'ring', name: 'Element Direnç Yüzüğü', desc: 'Rastgele bir büyü elementine direnç sağlar.',                baseLabel: '+%10 Element Direnci', upgradeLabel: '+%5 / +%5',   defaultVisual: 'ring_ivory',    rarity: 'rare' },
  { passive: 'ring_elem_dmg',    trinketType: 'ring', name: 'Element Gücü Yüzüğü',   desc: 'Rastgele bir büyü elementinin hasarını artırır.',            baseLabel: '+%10 Element Hasarı',  upgradeLabel: '+%5 / +%5',   defaultVisual: 'ring_atk',      rarity: 'rare' },
  { passive: 'ring_min_dmg',     trinketType: 'ring', name: 'İstikrar Yüzüğü',       desc: 'Silah taban hasarını güçlendirmeyle artırır.',               baseLabel: '+0 Taban Hasar',       upgradeLabel: '+1 / +1',     defaultVisual: 'ring_ivory',    rarity: 'rare' },
  { passive: 'ring_max_dmg',     trinketType: 'ring', name: 'Yıkım Yüzüğü',          desc: 'Silah tavan hasarını güçlendirmeyle artırır.',               baseLabel: '+0 Tavan Hasar',       upgradeLabel: '+1 / +1',     defaultVisual: 'ring_crit',     rarity: 'rare' },
  { passive: 'ring_weight',      trinketType: 'ring', name: 'Hamal Yüzüğü',          desc: 'Taşıma yük kapasitesini artırır.',                           baseLabel: '+2 Yük Kapasitesi',    upgradeLabel: '+1 / +1',     defaultVisual: 'ring_atk',      rarity: 'rare' },
  { passive: 'ring_mp',          trinketType: 'ring', name: 'Mana Yüzüğü',           desc: 'Maksimum Mana havuzunu genişletir.',                         baseLabel: '+5 Mana',              upgradeLabel: '+5 / +5',     defaultVisual: 'ring_hp',       rarity: 'rare' },
  { passive: 'ring_hp',          trinketType: 'ring', name: 'Yaşam Yüzüğü',          desc: 'Maksimum Can havuzunu artırır.',                             baseLabel: '+5 Can',               upgradeLabel: '+5 / +5',     defaultVisual: 'ring_sight',    rarity: 'rare' },
  { passive: 'ring_speed',       trinketType: 'ring', name: 'Rüzgar Yüzüğü',         desc: 'Maksimum Hız puanını artırır.',                              baseLabel: '+1 Hız',               upgradeLabel: '+1 / +1',     defaultVisual: 'ring_ivory',    rarity: 'rare' },
  { passive: 'ring_magic_prot',  trinketType: 'ring', name: 'Büyü Kalkanı Yüzüğü',   desc: 'Gelen büyüyü durdurma şansını artırır.',                     baseLabel: '+%10 Büyü Koruması',   upgradeLabel: '+%5 / +%5',   defaultVisual: 'ring_hp',       rarity: 'rare' },
];

export const NECKLACE_PASSIVE_CATALOG: TrinketBlueprint[] = [
  { passive: 'neck_lifesteal',  trinketType: 'necklace', name: 'Vampir Kolyesi',       desc: 'Her başarılı fiziksel vuruşta can çalar.',                                  baseLabel: '1 Can Çalma',                 upgradeLabel: '+1 / +1',         defaultVisual: 'amulet_fire',      rarity: 'memory' },
  { passive: 'neck_knockback',  trinketType: 'necklace', name: 'Darbe Kolyesi',        desc: 'Vuruşların arada düşmanı geriye iter (duvara çarparsa ek hasar ve sersem).',      baseLabel: '%20 İtme Şansı',             upgradeLabel: '+%10 / +%10',         defaultVisual: 'amulet_fang',      rarity: 'memory' },
  { passive: 'neck_water_bath', trinketType: 'necklace', name: 'Su Banyosu Kolyesi',   desc: 'Vurduğunda rakibin altındaki alanı kare şeklinde suya çevirir.',            baseLabel: '1×1 Su Banyosu (+1)',         upgradeLabel: '3×3 → 5×5',       defaultVisual: 'amulet_crescent',  rarity: 'memory' },
  { passive: 'neck_armor_pen',  trinketType: 'necklace', name: 'Zırh Kıran Kolye',     desc: 'Düşmanın fiziksel Koruma değerinin yüzdesel kısmını yok sayar.',            baseLabel: '%20 Zırh Delme',              upgradeLabel: '+%10 / +%10',     defaultVisual: 'amulet_fang',      rarity: 'memory' },
  { passive: 'neck_elem_res',   trinketType: 'necklace', name: 'Element Muskası',      desc: 'Rastgele bir büyü elementine yüksek direnç sağlar.',                        baseLabel: '+%15 Element Direnci',        upgradeLabel: '+%5 / +%5',       defaultVisual: 'amulet_medallion', rarity: 'memory' },
  { passive: 'neck_magic_prot', trinketType: 'necklace', name: 'Sıyrılma Kolyesi',     desc: 'Geliştirildikçe hızla büyüyen büyü koruması sağlar.',                       baseLabel: '+%5 Büyü Koruması',           upgradeLabel: '+%10 / +%10',     defaultVisual: 'amulet_def',       rarity: 'memory' },
  { passive: 'neck_magic_pen',  trinketType: 'necklace', name: 'Mühür Kıran Kolye',    desc: 'Düşmanın büyü koruması ihtimalinin tesirini yüzdesel olarak düşürür.',      baseLabel: '%20 Büyü Koruması Kırma',     upgradeLabel: '+%5 / +%5',       defaultVisual: 'amulet_crescent',  rarity: 'memory' },
  { passive: 'neck_luck',       trinketType: 'necklace', name: 'Talih Madalyonu',      desc: 'Eşya düşme oranını ve yüksek kalite eşya şansını artırır.',                 baseLabel: '+%10 Eşya · +%1 Yüksek',      upgradeLabel: '+%5 / +%1',       defaultVisual: 'amulet_medallion', rarity: 'memory' },
];

function assignElemResist(item: Item, elem: MagicElement, pct: number): void {
  if (elem === 'fire') item.resistFire = pct;
  else if (elem === 'water') item.resistWater = pct;
  else if (elem === 'earth') item.resistEarth = pct;
  else if (elem === 'air') item.resistAir = pct;
  else if (elem === 'electric') item.resistElectric = pct;
  else if (elem === 'light') item.resistLight = pct;
  else item.resistDark = pct;
}

export function createTrinketItem(
  id: number,
  passive: TrinketPassiveId,
  visualOverride?: VisualStyleId,
  elemOverride?: MagicElement
): Item {
  const all = [...RING_PASSIVE_CATALOG, ...NECKLACE_PASSIVE_CATALOG];
  const bp = all.find((b) => b.passive === passive) ?? RING_PASSIVE_CATALOG[0];
  const isRing = bp.trinketType === 'ring';
  const visual = visualOverride ?? (isRing ? pick(RING_VISUALS) : pick(NECKLACE_VISUALS));
  const elem: MagicElement = elemOverride ?? pick(ROBE_ELEMENTS);

  const item: Item = {
    id,
    kind: 'trinket',
    visual,
    trinketType: bp.trinketType,
    trinketPassive: bp.passive,
    name: bp.name,
    desc: bp.desc,
    power: 1,
    isSpecial: !isRing,
    rarity: bp.rarity,
  };

  switch (passive) {
    case 'ring_str': item.bonusStr = 1; break;
    case 'ring_agi': item.bonusAgi = 1; break;
    case 'ring_int': item.bonusInt = 1; break;
    case 'ring_crit_chance': item.bonusCritChance = 10; break;
    case 'ring_crit_dmg': item.bonusCritDmg = 10; break;
    case 'ring_noise': item.bonusStealth = 1; break;
    case 'ring_elem_res':
      item.name = `${ELEM_TR_NAME[elem]} Direnç Yüzüğü`;
      item.desc = `${ELEM_TR_NAME[elem]} büyülerine karşı direnç verir.`;
      assignElemResist(item, elem, 10);
      break;
    case 'ring_elem_dmg':
      item.name = `${ELEM_TR_NAME[elem]} Gücü Yüzüğü`;
      item.desc = `${ELEM_TR_NAME[elem]} büyülerinin hasarını artırır.`;
      item.bonusElement = elem;
      item.bonusElementDmgPct = 10;
      break;
    case 'ring_min_dmg': item.bonusMinDmg = 0; break;
    case 'ring_max_dmg': item.bonusMaxDmg = 0; break;
    case 'ring_weight': item.bonusMaxWeight = 2; break;
    case 'ring_mp': item.bonusMp = 5; break;
    case 'ring_hp': item.bonusHp = 5; break;
    case 'ring_speed': item.bonusMaxSpeed = 1; break;
    case 'ring_magic_prot': item.bonusProtection = 10; break;

    // Rare Niche Necklaces
    case 'neck_lifesteal': item.lifesteal = 1; break;
    case 'neck_knockback': item.onHitKnockback = 1; break;
    case 'neck_water_bath': item.waterSplashLevel = 1; break;
    case 'neck_armor_pen': item.armorPenPct = 20; break;
    case 'neck_elem_res':
      item.name = `${ELEM_TR_NAME[elem]} Muskası`;
      item.desc = `${ELEM_TR_NAME[elem]} büyülerine karşı yüksek direnç verir.`;
      assignElemResist(item, elem, 15);
      break;
    case 'neck_magic_prot': item.bonusProtection = 5; break;
    case 'neck_magic_pen': item.magicPenPct = 20; break;
    case 'neck_luck':
      item.luckDropPct = 10;
      item.luckHighTierPct = 1;
      break;
  }

  return item;
}

export function rollRandomTrinket(id: number, depth = 1): Item {
  const band = getDepthLootBand(depth);
  if (Math.random() < band.ringRatio) {
    const bp = pick(RING_PASSIVE_CATALOG);
    return createTrinketItem(id, bp.passive, pick(RING_VISUALS), pick(ROBE_ELEMENTS));
  }
  // 7.2 Gate Mühür Kıran Kolye (neck_magic_pen) until Kat 11+ where Rün Golemi (magicProt) arrives!
  const neckPool = depth >= 11
    ? NECKLACE_PASSIVE_CATALOG
    : NECKLACE_PASSIVE_CATALOG.filter((n) => n.passive !== 'neck_magic_pen');
  const bp = pick(neckPool.length ? neckPool : NECKLACE_PASSIVE_CATALOG);
  return createTrinketItem(id, bp.passive, pick(NECKLACE_VISUALS), pick(ROBE_ELEMENTS));
}

export const TRINKET_CATALOG: Array<Omit<Item, 'id'>> = [
  ...RING_PASSIVE_CATALOG.map((bp, idx) => {
    const { id: _ignored, ...rest } = createTrinketItem(0, bp.passive, bp.defaultVisual, ROBE_ELEMENTS[idx % ROBE_ELEMENTS.length]);
    return rest;
  }),
  ...NECKLACE_PASSIVE_CATALOG.map((bp, idx) => {
    const { id: _ignored, ...rest } = createTrinketItem(0, bp.passive, bp.defaultVisual, ROBE_ELEMENTS[idx % ROBE_ELEMENTS.length]);
    return rest;
  }),
];

export function applyElementToRobe(item: Item, elem: MagicElement): Item {
  const st = ROBE_ELEMENT_STYLES[elem] ?? ROBE_ELEMENT_STYLES.fire;
  const pct = item.visual === 'robe' ? 15 : 5;
  item.bonusElement = elem;
  item.bonusElementDmgPct = pct;
  item.name = item.visual === 'head_robe' ? st.headName : item.visual === 'crimson' ? st.bootsName : st.name;
  item.desc = `Element uyumlu cübbe parçası; ${st.label} büyülerinin hasarını +%${pct} artırır ve tüm elementlere direnç verir.`;
  return item;
}

export interface StarterOptionSpec {
  id: StarterItemId;
  element?: MagicElement;
  label: string;
  sub: string;
  visual: VisualStyleId;
  quality: ItemQuality;
}

export const STARTER_OPTIONS: StarterOptionSpec[] = [
  // Silahlar (Bronz -3)
  { id: 'sword',          label: 'Kısa Kılıç',     sub: 'Dengeli, her işe yarar',                 visual: 'runeblade',    quality: -3 },
  { id: 'spear',          label: 'Avcı Mızrağı',   sub: 'İki kare öteden deler',      visual: 'spear',        quality: -3 },
  { id: 'axe',            label: 'Savaş Baltası',  sub: 'Yandakilere de değer',       visual: 'axe',          quality: -3 },
  { id: 'mace',           label: 'Savaş Topuzu',   sub: 'Ezer, arada geri iter',      visual: 'mace',         quality: -3 },
  { id: 'dagger',         label: 'Avcı Hançeri',   sub: 'Sessiz, uyuyana ölümcül',    visual: 'dagger',       quality: -3 },
  { id: 'fist',           label: 'Savaş Muştası',  sub: 'Zırhı hiçe sayar',     visual: 'fist_knuckle', quality: -3 },
  { id: 'bow',            label: 'Avcı Yayı',      sub: 'Uzaktan vurur',      visual: 'bow',          quality: -3 },
  { id: 'staff',          label: 'Çırak Asası',    sub: 'Büyüyü güçlendirir',  visual: 'staff',        quality: -3 },
  // Büyü kitapları
  { id: 'spellbook', element: 'fire', label: 'Ateş Kitabı', sub: 'Yakar, çimeni tutuşturur', visual: 'tome_fire', quality: -1 },
  { id: 'spellbook', element: 'water', label: 'Su Kitabı', sub: 'Üşütür ve dondurur', visual: 'tome_water', quality: -1 },
  { id: 'spellbook', element: 'earth', label: 'Toprak Kitabı', sub: 'Olduğu yere mıhlar', visual: 'tome_earth', quality: -1 },
  { id: 'spellbook', element: 'air', label: 'Hava Kitabı', sub: 'Düşmanı savurur', visual: 'tome_air', quality: -1 },
  { id: 'spellbook', element: 'electric', label: 'Elektrik Kitabı', sub: 'Düşmandan düşmana sıçrar', visual: 'tome_electric', quality: -1 },
  { id: 'spellbook', element: 'light', label: 'Aydınlık Kitabı', sub: 'Gizleneni gösterir', visual: 'tome_light', quality: -1 },
  { id: 'spellbook', element: 'dark', label: 'Karanlık Kitabı', sub: 'Vurdukça can emer', visual: 'tome_dark', quality: -1 },
];

export function createStarterItem(choice: StarterChoice, id: number): Item {
  if (choice.id === 'spellbook') {
    return createSpellbookItem(id, choice.element ?? 'fire', 1);
  }
  const weaponVisMap: Partial<Record<StarterItemId, VisualStyleId>> = {
    sword: 'runeblade',
    spear: 'spear',
    axe: 'axe',
    mace: 'mace',
    dagger: 'dagger',
    fist: 'fist_knuckle',
    bow: 'bow',
    staff: 'staff',
  };
  const wVis = weaponVisMap[choice.id];
  if (wVis) {
    const bp = WEAPON_CATALOG.find((w) => w.visual === wVis) ?? WEAPON_CATALOG[0];
    return applyQualityToItem({
      id,
      kind: 'weapon',
      visual: bp.visual,
      name: bp.name,
      desc: bp.desc,
      power: bp.maxDmg,
      minDmg: bp.minDmg,
      maxDmg: bp.maxDmg,
      dmg: bp.maxDmg,
      dmgType: bp.dmgType,
      weaponTrait: bp.weaponTrait,
      grip: computeWeaponGrip(bp.visual, bp.weight, bp.ranged),
      ranged: bp.ranged,
      range: bp.range,
      weight: bp.weight,
      minQuality: bp.minQuality,
      bonusInt: bp.bonusInt,
      bonusStealth: bp.bonusStealth,
      bonusCritChance: bp.bonusCritChance,
      manaOnHit: bp.manaOnHit,
      bonusMagicPowerPct: bp.bonusMagicPowerPct,
      spellMpDiscount: bp.spellMpDiscount,
      rarity: bp.rarity,
      identified: true,
    }, -3);
  }
  const metalVisMap: Partial<Record<StarterItemId, VisualStyleId>> = {
    chain_body: 'body_chain',
    chain_helm: 'helm_chain',
    chain_boots: 'boots_chain',
  };
  const mVis = metalVisMap[choice.id];
  if (mVis) {
    const bp = METAL_ARMOR_CATALOG.find((a) => a.visual === mVis) ?? METAL_ARMOR_CATALOG[0];
    return applyQualityToItem({
      id,
      kind: bp.kind,
      visual: bp.visual,
      name: bp.name,
      desc: bp.desc,
      power: bp.prot,
      prot: bp.prot,
      weight: bp.weight,
      minQuality: bp.minQuality,
      rarity: bp.rarity,
      identified: true,
    }, -3);
  }
  const themeVis: VisualStyleId = choice.id === 'traveler_boots' ? 'leather' : 'tunic';
  const tbp = THEME_ARMOR_CATALOG.find((a) => a.visual === themeVis) ?? THEME_ARMOR_CATALOG[0];
  return { id, ...tbp, identified: true };
}

export const ARTIFACT_CATALOG: Array<Omit<Item, 'id'>> = [
  { kind: 'artifact', visual: 'art_cloak', name: 'Gölge Pelerini', desc: 'Aktif (5 dolum): 3 tur görünmezlik. Çıkarken yapılan ilk vuruş Sürpriz Kritik sayılır.', power: 3, charge: 5, maxCharge: 5, material: 'shadowweave', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_chalice', name: 'Kan Kadehi', desc: 'Aktif (6 dolum): Son 5 turda verdiğin hasarın yarısını Can olarak geri verir.', power: 50, charge: 6, maxCharge: 6, material: 'blood_gold', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_lantern', name: 'Parlak Fener', desc: 'Aktif (3 dolum): 14 tur +3 Görüş, yakındaki tuzak/gizli kapıları açığa çıkarır ve hayaletleri 1 tur yavaşlatır.', power: 14, charge: 3, maxCharge: 3, material: 'sun_brass', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_whistle', name: 'Kemik Düdük', desc: 'Aktif (5 dolum): Son öldürdüğün canavar 8 tur yanında dost olarak savaşır (Ölümsüz ve Yapı hariç).', power: 8, charge: 5, maxCharge: 5, material: 'mithril', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_bell', name: 'Çan Dili', desc: 'Aktif (4 dolum): Baktığın yönde çan çalar; 6 kare içindeki canavarlar oraya koşar.', power: 6, charge: 4, maxCharge: 4, material: 'sun_brass', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_brazier', name: 'Köz Mangalı', desc: 'Aktif (5 dolum): Önündeki 3 kareye kızgın köz çatlağı ve ateş açar (üstünde kalırsan sen de yanarsın).', power: 3, charge: 5, maxCharge: 5, material: 'blood_gold', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_mirror', name: 'Ay Aynası', desc: 'Aktif (4 dolum): Sana gelen bir sonraki düşman büyüsünü sahibine geri döndürür.', power: 6, charge: 4, maxCharge: 4, material: 'moonsteel', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_anvil_heart', name: 'Örs Kalbi', desc: 'Aktif (5 dolum): 3 tur yerinden kıpırdayamazsın; +6 Koruma kazanırsın ve tüm vuruşların Ezme sayılır.', power: 3, charge: 5, maxCharge: 5, material: 'adamantium', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_lens', name: 'Tür Merceği', desc: 'Aktif (3 dolum): En yakındaki canavarın tüm zaaflarını açığa çıkarır ve ona ilk vuruşun 1,5× işler.', power: 1, charge: 3, maxCharge: 3, material: 'jade', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_hourglass', name: 'Kırık Kum Saati', desc: 'Aktif (6 dolum · Katta 1 kez): 3 tur önceki konumuna ve canına geri dönersin.', power: 3, charge: 6, maxCharge: 6, material: 'sun_brass', isSpecial: true, rarity: 'memory' },
  { kind: 'artifact', visual: 'art_lockpick', name: 'Hırsız Anahtarlığı', desc: 'Aktif (4 dolum): Yanındaki kilitli sandığı anahtarsız açar (lanetli çıkma şansı 2× olur).', power: 1, charge: 4, maxCharge: 4, material: 'steel', isSpecial: true, rarity: 'memory' },
];

export function rollArtifact(id: number): Item {
  return { id, ...pick(ARTIFACT_CATALOG) };
}

export function rollRandomLoot(
  depth: number,
  id: number,
  forcedQuality?: ItemQuality,
  luckHighTierPct = 0
): Item {
  const band = getDepthLootBand(depth);
  const q = forcedQuality ?? rollItemQuality(depth, -3, luckHighTierPct);
  const totalW = band.weaponWeight + band.armorWeight + band.trinketWeight + band.spellbookWeight + band.artifactWeight;
  let roll = Math.random() * totalW;

  // Weapons — Range-based (min >= 1, zero self-miss!) + tactical weapon traits!
  if (roll < band.weaponWeight) {
    const eligible = WEAPON_CATALOG.filter((it) => it.minQuality <= q);
    const bp = pick(eligible.length ? eligible : WEAPON_CATALOG);
    const effQ = Math.max(q, bp.minQuality) as ItemQuality;
    const item: Item = {
      id,
      kind: 'weapon',
      visual: bp.visual,
      name: bp.name,
      desc: bp.desc,
      power: bp.maxDmg,
      minDmg: bp.minDmg,
      maxDmg: bp.maxDmg,
      dmg: bp.maxDmg,
      dmgType: bp.dmgType,
      weaponTrait: bp.weaponTrait,
      grip: computeWeaponGrip(bp.visual, bp.weight, bp.ranged),
      ranged: bp.ranged,
      range: bp.range,
      weight: bp.weight,
      minQuality: bp.minQuality,
      isSpecial: bp.isSpecial,
      bonusInt: bp.bonusInt,
      bonusStealth: bp.bonusStealth,
      bonusCritChance: bp.bonusCritChance,
      manaOnHit: bp.manaOnHit,
      bonusMagicPowerPct: bp.bonusMagicPowerPct,
      spellMpDiscount: bp.spellMpDiscount,
      rarity: bp.rarity,
    };
    return applyUnidentifiedAndCurse(applyQualityToItem(item, effQ), band.curseChance);
  }
  roll -= band.weaponWeight;

  const buildMetalArmorPiece = (bp: MetalArmorBlueprint): Item => {
    const effQ = Math.max(q, bp.minQuality) as ItemQuality;
    return applyUnidentifiedAndCurse(applyQualityToItem({
      id,
      kind: bp.kind,
      visual: bp.visual,
      name: bp.name,
      desc: bp.desc,
      power: bp.prot,
      prot: bp.prot,
      weight: bp.weight,
      minQuality: bp.minQuality,
      isSpecial: bp.isSpecial,
      rarity: bp.rarity,
    }, effQ), band.curseChance);
  };

  // Armor (Head / Body / Boots): Depth-scaled Metal vs Theme set ratio!
  if (roll < band.armorWeight) {
    const slotKind = pick(['head', 'body', 'boots'] as const);
    if (Math.random() < band.metalArmorRatio) {
      const metalSlot = METAL_ARMOR_CATALOG.filter((m) => m.kind === slotKind);
      const elig = metalSlot.filter((m) => m.minQuality <= q);
      return buildMetalArmorPiece(pick(elig.length ? elig : metalSlot));
    }
    const themeSlot = THEME_ARMOR_CATALOG.filter((t) => t.kind === slotKind);
    const chosen: Item = { id, ...pick(themeSlot) };
    if (chosen.visual === 'head_robe' || chosen.visual === 'robe' || chosen.visual === 'crimson') {
      return applyUnidentifiedAndCurse(applyElementToRobe(chosen, pick(ROBE_ELEMENTS)), band.curseChance);
    }
    return applyUnidentifiedAndCurse(chosen, band.curseChance);
  }
  roll -= band.armorWeight;

  // Trinkets (0 weight: Rings common + Rare Niche Necklaces scaling with depth!)
  if (roll < band.trinketWeight) {
    return applyUnidentifiedAndCurse(rollRandomTrinket(id, depth), band.curseChance);
  }
  roll -= band.trinketWeight;

  // Elemental Spellbooks (Tier 1 Kat 1+, Tier 2 Kat 3+, Tier 3 Kat 6+)
  if (roll < band.spellbookWeight) {
    let tier: SpellBookTier = 1;
    const tRoll = Math.random();
    if (depth >= 6 && tRoll < 0.25) tier = 3;
    else if (depth >= 3 && tRoll < 0.62) tier = 2;
    const pool = SPELLBOOK_CATALOG.filter((s) => s.bookTier === tier);
    const bp = pick(pool.length ? pool : SPELLBOOK_CATALOG);
    return createSpellbookItem(id, pickWantedBook(tier) ?? bp.spellElement, bp.bookTier);
  }

  // Artifacts (pure active ability only — unique relic materials!)
  return rollArtifact(id);
}

export const ENEMY_DROP_MULTIPLIER: Record<EnemyKind, number> = {
  rat: 0.85,
  slime: 1.0,
  skeleton: 1.15,
  wraith: 1.25,
  warden: 1.45,
  crypt_archer: 1.15,
  spore_sac: 1.0,
  grave_priest: 1.35,
  chain_warden: 1.0,
  crypt_bat: 0.75,
  cistern_crab: 1.25,
  clan_guard: 1.6,
  clan_adept: 1.6,
  clan_shade: 1.6,
  cinder_hound: 1.10,
  moon_moth: 0.95,
  memory_echo: 1.30,
  cistern_stalker: 1.20,
  drowned_bellman: 1.25,
  cistern_mother: 1.0,
  ember_beetle: 0.90,
  rune_golem: 1.45,
  bellows_man: 1.20,
  lode_anvil: 1.40,
  silver_weaver: 1.15,
  marble_maiden: 1.35,
  forge_master: 1.0,
  moon_monk: 1.30,
  mirror_wraith: 1.35,
  eclipsed_priestess: 1.0,
  memory_self: 1.0,
  statue: 1.0,
  duelist: 1.0,
  duelist_archer: 1.0,
  weapon_master: 1.0,
  merchant: 1.0,
  prisoner: 1.0,
  deer: 0,
  shadow_servant: 0,
  dummy: 0,
};

/** 7.1 Builds a Traveling Merchant with Food, Potion, Identify Scroll, and 1 pre-identified Quality Equipment piece! */
function buildFloorMerchant(
  depth: number,
  x: number,
  y: number,
  allocId: () => number,
  activePotionColors: PotionColorId[],
  activeScrollGlyphs: ScrollGlyphId[],
  healColor?: PotionColorId
): FloorMerchant {
  const foodKind = depth >= 5 ? 'cooked_meat' : 'ration';
  const foodItem = createFoodItem(allocId(), foodKind, 1);
  let potColor = activePotionColors.length > 0 ? pickPotionColor(activePotionColors) : 'red';
  // Can İksiri zaten satılıyor; ikinci iksir başka bir tür olsun
  for (let i = 0; i < 40 && potColor === healColor; i++) potColor = pickPotionColor(activePotionColors);
  const potItem = createPotionItem(allocId(), potColor, 1);
  const scrollGlyph = activeScrollGlyphs.length > 0 ? pick(activeScrollGlyphs) : 'kael';
  const scrollItem = createScrollItem(allocId(), scrollGlyph, 1);
  const qualityGear = rollQualityEquipmentDrop(depth, allocId());
  // Merchant's showcase gear is always cleanly inspected & uncursed so gold feels rewarding!
  qualityGear.identified = true;
  qualityGear.cursed = false;
  qualityGear.cursedKnown = false;
  qualityGear.curseId = undefined;

  // Rebalanced prices alongside the new Merchant Sell economy so selling loot feels meaningful!
  const offers: MerchantOffer[] = [
    ...(healColor ? [{ id: 'heal', price: healPrice(depth), sold: false, left: HEAL_STOCK, item: createPotionItem(allocId(), healColor, 1) }] : []),
    { id: 'food', price: foodKind === 'cooked_meat' ? 68 : 44, sold: false, item: foodItem },
    { id: 'potion', price: 54 + Math.min(36, depth * 3), sold: false, item: potItem },
    { id: 'scroll', price: 50 + Math.min(32, depth * 3), sold: false, item: scrollItem },
    { id: 'gear', price: 145 + depth * 18, sold: false, item: qualityGear },
  ];
  return { x, y, offers, identifyCost: 35 };
}

/** 6.4 + 8.8 Promotes one standard monster on Kat 3+ into an Elite (6 mods: armored / swift / cursed / flame_trail / soaked_aura / reflecting)! */
export function applyEliteModifier(enemy: Enemy, mod: EliteMod, depth: number, dropId: number): Enemy {
  enemy.eliteMod = mod;
  if (mod === 'armored') {
    enemy.name = `Zırhlı ${enemy.name}`;
    enemy.prot += 2;
    enemy.maxHp = Math.round(enemy.maxHp * 1.3);
    enemy.hp = enemy.maxHp;
  } else if (mod === 'swift') {
    enemy.name = `Hızlı ${enemy.name}`;
    enemy.moveCounter = 0;
  } else if (mod === 'flame_trail') {
    enemy.name = `Alev İzli ${enemy.name}`;
    enemy.maxHp = Math.round(enemy.maxHp * 1.18);
    enemy.hp = enemy.maxHp;
  } else if (mod === 'soaked_aura') {
    enemy.name = `Islak ${enemy.name}`;
    enemy.soaked = true;
    enemy.maxHp = Math.round(enemy.maxHp * 1.2);
    enemy.hp = enemy.maxHp;
  } else if (mod === 'reflecting') {
    enemy.name = `Yansıtan ${enemy.name}`;
    enemy.maxHp = Math.round(enemy.maxHp * 1.15);
    enemy.hp = enemy.maxHp;
  } else {
    enemy.name = `Lanetli ${enemy.name}`;
    enemy.maxHp = Math.round(enemy.maxHp * 1.15);
    enemy.hp = enemy.maxHp;
  }
  enemy.xpValue = Math.round(enemy.xpValue * 1.6);
  enemy.guaranteedDrop = rollQualityEquipmentDrop(depth, dropId);
  return enemy;
}

/**
 * Monster Loot Drop Generator (replaces loose floor spawns!):
 *  - Drop rate scales by Depth Band × Enemy Type Multiplier + Hero Luck (%).
 *  - Drops Consumables (Potions, Scrolls, Food) OR Equipment (Weapons, Armor, Rings, Necklaces, Spellbooks, Artifacts).
 *  - All equipment drops naturally roll unidentified + depth-scaled random curse chance!
 */
export function rollMonsterDrop(
  enemyKind: EnemyKind,
  depth: number,
  id: number,
  activePotionColors: PotionColorId[],
  activeScrollGlyphs: ScrollGlyphId[],
  luckDropPct = 0,
  luckHighTierPct = 0,
  scrollTable?: Partial<Record<ScrollGlyphId, ScrollEffectId>>
): Item | null {
  if (enemyKind === 'dummy') return null;
  const band = getDepthLootBand(depth);
  const mult = ENEMY_DROP_MULTIPLIER[enemyKind] ?? 1.0;
  const effectiveChance = Math.min(0.95, band.monsterItemChance * mult + luckDropPct / 100);
  if (Math.random() >= effectiveChance) return null;

  // Enemy-type affinity nudges consumables vs gear slightly while keeping full pool accessible
  let consShare = band.consumableShare;
  if (enemyKind === 'rat' || enemyKind === 'slime') consShare = Math.min(0.95, consShare + 0.10);
  else if (enemyKind === 'skeleton' || enemyKind === 'warden') consShare = Math.max(0.25, consShare - 0.12);

  if (Math.random() < consShare) {
    const cr = Math.random();
    // 38% Ancient Scroll (weighted so Remove Curse drops most often!), 38% Potion, 24% Food
    if (cr < 0.38 && activeScrollGlyphs.length > 0) {
      return createScrollItem(id, pickWeightedScrollGlyph(activeScrollGlyphs, scrollTable), 1);
    }
    if (cr < 0.76 && activePotionColors.length > 0) {
      return createPotionItem(id, pickPotionColor(activePotionColors), 1);
    }
    const isRation = Math.random() < 0.58;
    return isRation
      ? { id, kind: 'food', visual: 'food_ration', name: 'Kuru Tayın', desc: 'Yolculuk erzağı. +45 Tokluk verir.', power: 45, qty: 1, rarity: 'common' }
      : { id, kind: 'food', visual: 'food_apple', name: 'Zindan Elması', desc: 'Taze meyve. +25 Tokluk ve +2 Can verir.', power: 25, qty: 1, rarity: 'common' };
  }

  // Equipment drop: Wardens roll +1 effective depth quality bonus!
  const effectiveDepth = enemyKind === 'warden' ? depth + 1 : depth;
  return rollRandomLoot(effectiveDepth, id, undefined, luckHighTierPct);
}

export interface GeneratedFloorData {
  floor: DungeonFloor;
  enemies: Enemy[];
  items: Item[];
  nextId: number;
}

export function rollQualityEquipmentDrop(depth: number, id: number): Item {
  // Guaranteed Çelik (-1) or higher (Mitril / Ay Çeliği / Adamantium / Yeşimtaşı) equipment drop!
  const q = rollItemQuality(depth + 1, -1);
  for (let tries = 0; tries < 24; tries++) {
    const candidate = rollRandomLoot(depth, id, q);
    if (
      candidate.kind === 'weapon' || candidate.kind === 'head' ||
      candidate.kind === 'body' || candidate.kind === 'boots' ||
      candidate.kind === 'trinket' || candidate.kind === 'artifact'
    ) {
      return candidate;
    }
  }
  return applyQualityToItem({
    id, kind: 'weapon', visual: 'greatsword', name: 'Şövalye Kılıcı',
    desc: 'Güçlü ve keskin şövalye kılıcı.',
    power: 6, dmg: 6, dmgType: 'slash', grip: '1h',
    weight: 6, minQuality: -1, rarity: 'rare',
  }, q);
}

export function createQuestMithrilSword(id: number): Item {
  return applyQualityToItem({
    id,
    kind: 'weapon',
    visual: 'sword_special',
    name: "Usta'nın Mitril Kılıcı",
    desc: 'Savaşçı Usta’nın kaybettiği kadim Mitril kılıcı. Kulübesine geri götürerek silah sanatları öğrenebilirsin.',
    power: 10,
    minDmg: 4,
    maxDmg: 8,
    dmg: 8,
    dmgType: 'slash',
    grip: '1h',
    weight: 5,
    minQuality: 0,
    identified: true,
    cursed: false,
    isSpecial: true,
    isQuestMithrilSword: true,
    rarity: 'memory',
  }, 0);
}

export function createKeyItem(id: number, tier: 'gold' | 'diamond', x?: number, y?: number): Item {
  const isDia = tier === 'diamond';
  const it: Item = {
    id,
    kind: 'key',
    visual: isDia ? 'key_diamond' : 'key_gold',
    chestTier: tier,
    name: isDia ? 'Elmas Anahtar' : 'Altın Anahtar',
    desc: isDia ? 'Kilitli Elmas Sandıkları açar.' : 'Kilitli Altın Sandıkları açar.',
    power: isDia ? 2 : 1,
    qty: 1,
    rarity: isDia ? 'memory' : 'rare',
  };
  if (x !== undefined && y !== undefined) { it.x = x; it.y = y; }
  return it;
}

/** Sandık açmaz, yalnız kapı kilitler. */
export function createRustyKey(id: number, x?: number, y?: number): Item {
  return {
    id, kind: 'key', visual: 'key_rusty', name: 'Paslı Anahtar', rarity: 'common', power: 0, qty: 1, x, y,
    desc: 'Sandıklara uymaz ama kapıları kilitler.',
  };
}

export function createChestItem(
  id: number,
  tier: ChestTier,
  x: number,
  y: number,
  depth: number
): Item {
  if (tier === 'food') {
    return {
      id, kind: 'chest', visual: 'chest_food', chestTier: 'food',
      name: 'Yemek Sandığı',
      desc: 'Bol erzak ve yiyecek dolu korunan sandık — anahtar gerekmez, nöbetçileri aş yeter.',
      x, y, power: depth, rarity: 'rare',
    };
  }
  if (tier === 'diamond') {
    return {
      id, kind: 'chest', visual: 'chest_diamond', chestTier: 'diamond',
      name: 'Elmas Sandık',
      desc: 'Elmas Anahtar ile açılır. Çok değerli ganimet barındırır.',
      x, y, power: depth + 2, rarity: 'memory',
    };
  }
  if (tier === 'gold') {
    return {
      id, kind: 'chest', visual: 'chest_gold', chestTier: 'gold',
      name: 'Altın Sandık',
      desc: 'Altın Anahtar ile açılır. Değerli ganimet barındırır.',
      x, y, power: depth + 1, rarity: 'rare',
    };
  }
  return {
    id, kind: 'chest', visual: 'chest', chestTier: 'normal',
    name: 'Demir Sandık',
    desc: 'İçinde ekipman veya ganimet var.',
    x, y, power: depth, rarity: 'common',
  };
}

export const isKeyShard = (it: Item): boolean => it.visual === 'key_shard_1' || it.visual === 'key_shard_2';

/** Elmas Anahtar'ın üçte biri. İkinci parça alınca birleşir, üçüncüsüyle anahtar tamamlanır. */
export function createKeyShard(id: number, x?: number, y?: number): Item {
  return {
    id, kind: 'stone', visual: 'key_shard_1', name: 'Kırık Elmas Anahtar', rarity: 'memory', power: 0, qty: 1, x, y,
    desc: 'Üçe bölünmüş bir anahtar. Kopan yerleri öteki parçalara tam uyar.',
  };
}

/** En az verilen malzemede ekipman ya da artifakt: kilitli sandıkların içi */
export function rollGuaranteedQualityOrArtifact(depth: number, id: number, minQuality: ItemQuality = 0): Item {
  if (Math.random() < 0.35) {
    return applyQualityToItem({ id, ...pick(ARTIFACT_CATALOG) }, 0);
  }
  const q = rollItemQuality(depth + 2, minQuality);
  for (let tries = 0; tries < 24; tries++) {
    const candidate = rollRandomLoot(depth, id, q);
    if (
      candidate.kind === 'weapon' || candidate.kind === 'head' ||
      candidate.kind === 'body' || candidate.kind === 'boots' ||
      candidate.kind === 'trinket' || candidate.kind === 'artifact'
    ) {
      return candidate;
    }
  }
  return applyQualityToItem({
    id, kind: 'weapon', visual: 'sword_special', name: 'Ay Hilali Kılıcı',
    desc: 'Geniş savurmalı çift el hilal kılıç; yanındaki düşmanlara da vurur.',
    power: 8, dmg: 8, dmgType: 'slash', weaponTrait: 'cleave', grip: '2h',
    weight: 8, minQuality: 1, isSpecial: true, rarity: 'memory',
  }, Math.max(q, 1) as ItemQuality);
}

function pickFloorLayout(depth: number, biomeId: string): FloorLayoutId {
  const r = Math.random();
  if (depth === 1) return r < 0.35 ? 'cavern' : 'standard';
  if (biomeId === 'crypt') return r < 0.42 ? 'cavern' : r < 0.68 ? 'ring' : 'standard';
  if (biomeId === 'cistern') return r < 0.48 ? 'river_split' : r < 0.70 ? 'ring' : 'standard';
  if (biomeId === 'ember') return r < 0.48 ? 'foundry_line' : r < 0.70 ? 'ring' : 'standard';
  if (biomeId === 'moon') return r < 0.48 ? 'courtyard' : r < 0.70 ? 'ring' : 'standard';
  if (biomeId === 'palace') return r < 0.52 ? 'shifting' : r < 0.72 ? 'ring' : 'standard';
  return r < 0.25 ? 'ring' : 'standard';
}

/** Sınav odasının içinde ne var */
type VaultPrize = { kind: 'chest'; tier: 'normal' | 'diamond'; reward?: TrialRewardId } | { kind: 'key'; tier: 'gold' | 'diamond' };

/** Boşluklu kat ihtimali (ilk katta ve patrondan önceki katta olmaz) */
const PIT_CHANCE = 0.55;
/** Boşluk açılabilen odalar */
const PIT_ROOMS: ReadonlySet<string> = new Set(['standard', 'pillar_arena', 'monster_sanctuary', 'exit']);

export function generateFloor(
  depth: number,
  startEntityId: number,
  activePotionColors: PotionColorId[] = ['red', 'blue'],
  difficulty: GameDifficulty = 'normal',
  activeScrollGlyphs: ScrollGlyphId[] = ['kael', 'vorn', 'syr', 'thul', 'oth', 'nyx'],
  richHardMode = false,
  plan: RunFloorPlan = {}
): GeneratedFloorData {
  // 6.5 & 7.7 Dedicated Boss Floors at every 5th floor (Kat 5, 10, 15, 20, 25)!
  if (depth === 5 || depth === 10 || depth === 15 || depth === 20 || depth === 25) {
    return generateBossFloor(depth, startEntityId, difficulty, activePotionColors, activeScrollGlyphs, plan.healColor);
  }
  const profile = getFloorProfile(depth);
  const biome = getBiome(depth);
  const terrain = getFloorTerrain(depth);
  const layoutId: FloorLayoutId = pickFloorLayout(depth, biome.id);
  const width = profile.mapWidth;
  const height = profile.mapHeight;
  const tiles = new Array<number>(width * height).fill(Tile.Void);
  const explored = new Array<number>(width * height).fill(0);
  const visible = new Array<number>(width * height).fill(0);

  const setTile = (x: number, y: number, t: Tile) => {
    if (x >= 0 && y >= 0 && x < width && y < height) tiles[y * width + x] = t;
  };
  const getTile = (x: number, y: number): Tile => {
    if (x < 0 || y < 0 || x >= width || y >= height) return Tile.Void;
    return tiles[y * width + x] as Tile;
  };

  const targetRooms = randInt(profile.roomCountMin, profile.roomCountMax);
  const rooms: RoomRect[] = [];
  const midX = (width / 2) | 0;
  const midY = (height / 2) | 0;
  const riverX = midX - 1; // 2-tile vertical river at riverX and riverX + 1 for 'river_split'
  let ringOuterCount = 0;
  let riverGuardSpot: { x: number; y: number } | null = null;
  let foundryHallRect: { x: number; y: number; w: number; h: number } | null = null;
  let courtyardRoomIdx = -1;

  const canPlaceRoom = (rx: number, ry: number, rw: number, rh: number, pad = 2): boolean => {
    if (rx < 3 || ry < 3 || rx + rw > width - 3 || ry + rh > height - 3) return false;
    for (const r of rooms) {
      if (rx <= r.x + r.w + pad && rx + rw + pad >= r.x && ry <= r.y + r.h + pad && ry + rh + pad >= r.y) {
        return false;
      }
    }
    return true;
  };

  if (layoutId === 'ring') {
    // #23 Halka kat: Merkezde çıkış odası, etrafında 6–8 odalık iki yönlü dış halka!
    const ringSlots = Math.max(6, Math.min(8, targetRooms));
    const radX = Math.max(8, Math.floor(width * 0.33));
    const radY = Math.max(7, Math.floor(height * 0.32));
    for (let i = 0; i < ringSlots; i++) {
      const ang = (i / ringSlots) * Math.PI * 2 - Math.PI * 0.5;
      const rw = i === 0 ? 6 : randInt(5, 7);
      const rh = i === 0 ? 6 : randInt(5, 7);
      const cx = Math.round(midX + Math.cos(ang) * radX);
      const cy = Math.round(midY + Math.sin(ang) * radY);
      const rx = Math.max(3, Math.min(width - rw - 3, cx - ((rw / 2) | 0)));
      const ry = Math.max(3, Math.min(height - rh - 3, cy - ((rh / 2) | 0)));
      if (canPlaceRoom(rx, ry, rw, rh, 1)) {
        rooms.push({
          id: rooms.length + 1, x: rx, y: ry, w: rw, h: rh,
          cx: rx + ((rw / 2) | 0), cy: ry + ((rh / 2) | 0),
          roomType: 'standard', entered: false,
        });
      }
    }
    ringOuterCount = rooms.length;
    // Central exit sanctum
    const cw = 6, ch = 6;
    const crx = midX - 3, cry = midY - 3;
    if (canPlaceRoom(crx, cry, cw, ch, 1)) {
      rooms.push({
        id: rooms.length + 1, x: crx, y: cry, w: cw, h: ch,
        cx: midX, cy: midY, roomType: 'exit', entered: false,
      });
    }
  } else if (layoutId === 'courtyard') {
    // #26 Merkez avlu (Tapınak): Geniş ay ışıklı merkez avlu + etrafında avluya açılan çevre odaları!
    const cw = Math.min(12, Math.max(9, width - 22));
    const ch = Math.min(10, Math.max(8, height - 18));
    const crx = midX - ((cw / 2) | 0);
    const cry = midY - ((ch / 2) | 0);
    // Start room at south/west perimeter first so rooms[0] stays start
    const perimSpecs: Array<[number, number, number, number]> = [
      [midX - 3, Math.min(height - 9, cry + ch + 2), 6, 5],
      [midX - 3, Math.max(3, cry - 7), 6, 5],
      [Math.max(3, crx - 8), midY - 3, 6, 6],
      [Math.min(width - 9, crx + cw + 2), midY - 3, 6, 6],
      [Math.max(3, crx - 7), Math.max(3, cry - 6), 5, 5],
      [Math.min(width - 8, crx + cw + 2), Math.max(3, cry - 6), 5, 5],
      [Math.max(3, crx - 7), Math.min(height - 8, cry + ch + 1), 5, 5],
      [Math.min(width - 8, crx + cw + 2), Math.min(height - 8, cry + ch + 1), 5, 5],
    ];
    for (const [px, py, pw, ph] of perimSpecs) {
      if (canPlaceRoom(px, py, pw, ph, 1)) {
        rooms.push({
          id: rooms.length + 1, x: px, y: py, w: pw, h: ph,
          cx: px + ((pw / 2) | 0), cy: py + ((ph / 2) | 0),
          roomType: 'standard', entered: false,
        });
      }
    }
    courtyardRoomIdx = rooms.length;
    rooms.push({
      id: rooms.length + 1, x: crx, y: cry, w: cw, h: ch,
      cx: midX, cy: midY, roomType: 'standard', entered: false,
    });
  } else if (layoutId === 'river_split') {
    // #24 Nehirle bölünen kat (Sarnıç): Sol yaka (başlangıç) & sağ yaka (çıkış) arasında 2 karelik nehir!
    const halfTarget = Math.max(3, Math.ceil(targetRooms / 2));
    for (let side = 0; side < 2; side++) {
      let placed = 0;
      for (let tries = 0; tries < 280 && placed < halfTarget; tries++) {
        const rw = randInt(5, 7);
        const rh = randInt(5, 7);
        const minX = side === 0 ? 3 : riverX + 4;
        const maxX = side === 0 ? riverX - rw - 2 : width - rw - 3;
        if (maxX < minX) break;
        const rx = randInt(minX, maxX);
        const ry = randInt(3, height - rh - 3);
        if (canPlaceRoom(rx, ry, rw, rh, 1)) {
          rooms.push({
            id: rooms.length + 1, x: rx, y: ry, w: rw, h: rh,
            cx: rx + ((rw / 2) | 0), cy: ry + ((rh / 2) | 0),
            roomType: 'standard', entered: false,
          });
          placed++;
        }
      }
    }
  } else if (layoutId === 'foundry_line') {
    // #27 Atölye hattı (Köz): Ortada uzun dökümhane holü + kuzey/güney yan odaları + paralel servis koridoru!
    const hallY = midY - 2;
    const hallH = 5;
    foundryHallRect = { x: 4, y: hallY, w: width - 8, h: hallH };
    // Start room at west end, Exit room at east end, side bays north & south
    const baySpecs: Array<[number, number, number, number]> = [
      [3, hallY, 6, 5],
      [width - 9, hallY, 6, 5],
    ];
    for (let bx = 9; bx <= width - 16; bx += 8) {
      if (hallY - 8 >= 3) baySpecs.push([bx, hallY - 7, 6, 5]);
      if (hallY + hallH + 7 <= height - 3) baySpecs.push([bx + 1, hallY + hallH + 2, 6, 5]);
    }
    for (const [rx, ry, rw, rh] of baySpecs) {
      if (rooms.length >= targetRooms + 1) break;
      if (canPlaceRoom(rx, ry, rw, rh, 1)) {
        rooms.push({
          id: rooms.length + 1, x: rx, y: ry, w: rw, h: rh,
          cx: rx + ((rw / 2) | 0), cy: ry + ((rh / 2) | 0),
          roomType: 'standard', entered: false,
        });
      }
    }
  }

  // Standard / Cavern / Shifting placement (also fills fallback if a specialized layout placed < 4 rooms)
  if (rooms.length < 4) {
    for (let tries = 0; tries < 640 && rooms.length < targetRooms; tries++) {
      let rw: number, rh: number;
      const shapeMode = rooms.length % 4;
      if (rooms.length === 0) {
        rw = randInt(6, 7); rh = randInt(5, 7);
      } else if (rooms.length === 1 || rooms.length === 2) {
        rw = randInt(8, 10); rh = randInt(7, 9);
      } else if (shapeMode === 1) {
        rw = randInt(8, 11); rh = randInt(5, 7);
      } else if (shapeMode === 2) {
        rw = randInt(5, 7); rh = randInt(8, 10);
      } else {
        rw = randInt(6, 9); rh = randInt(6, 8);
      }
      const rx = randInt(3, width - rw - 4);
      const ry = randInt(3, height - rh - 4);
      if (canPlaceRoom(rx, ry, rw, rh, 2)) {
        rooms.push({
          id: rooms.length + 1,
          x: rx, y: ry, w: rw, h: rh,
          cx: rx + ((rw / 2) | 0), cy: ry + ((rh / 2) | 0),
          roomType: 'standard',
          entered: false,
        });
      }
    }
  }

  if (rooms.length < 2) {
    rooms.push({ id: 1, x: 3, y: 3, w: 6, h: 6, cx: 6, cy: 6, roomType: 'start', entered: true });
    rooms.push({ id: 2, x: 18, y: 18, w: 7, h: 7, cx: 21, cy: 21, roomType: 'exit', entered: false });
  }

  rooms[0].roomType = 'start';
  rooms[0].entered = true;
  let exitIdx = rooms.length - 1;
  if (layoutId === 'ring' && rooms[rooms.length - 1].roomType === 'exit') {
    exitIdx = rooms.length - 1;
  } else if (layoutId === 'foundry_line' && rooms.length >= 2) {
    exitIdx = 1; // East end of the foundry line!
  } else {
    let bestDist = -1;
    for (let i = 1; i < rooms.length; i++) {
      if (i === courtyardRoomIdx) continue; // Keep central courtyard as grand open hub, not exit!
      if (layoutId === 'river_split' && rooms[i].cx < riverX) continue; // Put exit on opposite river bank!
      const d = Math.hypot(rooms[i].cx - rooms[0].cx, rooms[i].cy - rooms[0].cy);
      if (d > bestDist) { bestDist = d; exitIdx = i; }
    }
    if (bestDist < 0) exitIdx = rooms.length - 1;
  }
  rooms[exitIdx].roomType = 'exit';

  // Controlled-Random Room Assignment Planner (enforces depth quotas & caps!)
  const chestPlan: FloorChestPlan = plan.chestPlan
    ?? rollStagePlan(getBiome(depth).index).floors[getFloorStep(depth) - 1] ?? { chests: [], trials: [] };
  assignControlledRoomMechanics(rooms, depth, profile, { ...plan, chestPlan }, (room, x, y, w, h) => {
    if (x < 3 || y < 3 || x + w > width - 3 || y + h > height - 3) return false;
    if (layoutId === 'river_split' && x <= riverX + 3 && x + w >= riverX - 1) return false;
    const blocks = rooms.filter((r) => r !== room) as Array<{ x: number; y: number; w: number; h: number }>;
    if (foundryHallRect) blocks.push(foundryHallRect);
    return blocks.every((b) => x > b.x + b.w || x + w < b.x || y > b.y + b.h || y + h < b.y);
  });

  // Carve rooms with natural architectural diversity:
  //  - Cavern layout (#25): rounded irregular cave chambers with eroded rocky edges
  //  - Structured rooms keep crisp walls; organic chambers get beveled corners or L-wings!
  const structuredTypes = new Set(['forge', 'armory', 'duelist_hall', 'key_vault', 'trap_vault', 'flooded_bridge', 'mirror_hall', 'crumbling_floor', 'prison_cell', 'spell_shrine', 'master_hut', 'monster_sanctuary', ...COAT_ROOMS]);
  const organicTypes = new Set(['standard', 'overgrown_grove', 'submerged_chamber', 'feast_grove']);
  for (let ri = 0; ri < rooms.length; ri++) {
    const r = rooms[ri];
    const isCavernRoom = layoutId === 'cavern' && !structuredTypes.has(r.roomType) && r.w >= 5 && r.h >= 5;
    const isOrganic = !isCavernRoom && organicTypes.has(r.roomType) && r.w >= 6 && r.h >= 6 && ri !== courtyardRoomIdx;
    const bevelCorners = isOrganic && Math.random() < 0.45;
    const rxRad = r.w * 0.52;
    const ryRad = r.h * 0.52;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (isCavernRoom) {
          const nx = (x + 0.5 - (r.x + r.w / 2)) / rxRad;
          const ny = (y + 0.5 - (r.y + r.h / 2)) / ryRad;
          const dist2 = nx * nx + ny * ny;
          if (dist2 > 1.05 || (dist2 > 0.82 && Math.random() < 0.45)) continue;
        } else if (bevelCorners) {
          const onCorner =
            (x === r.x && y === r.y) ||
            (x === r.x + r.w - 1 && y === r.y) ||
            (x === r.x && y === r.y + r.h - 1) ||
            (x === r.x + r.w - 1 && y === r.y + r.h - 1);
          if (onCorner) continue;
        }
        setTile(x, y, Tile.Floor);
      }
    }
    // Always ensure room center 3x3 is open Floor in cavern rooms
    if (isCavernRoom) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          setTile(r.cx + dx, r.cy + dy, Tile.Floor);
        }
      }
    }
    // Natural open side-alcove / L-wing extension (~40% on organic rooms)
    if (isOrganic && layoutId !== 'river_split' && layoutId !== 'courtyard' && Math.random() < 0.42) {
      const wingW = randInt(3, 4);
      const wingH = randInt(3, 4);
      const side = randInt(0, 3);
      let wx = r.cx - 1;
      let wy = r.cy - 1;
      if (side === 0) { wx = r.x + r.w; wy = r.y + randInt(1, Math.max(1, r.h - wingH - 1)); }
      else if (side === 1) { wx = r.x - wingW; wy = r.y + randInt(1, Math.max(1, r.h - wingH - 1)); }
      else if (side === 2) { wx = r.x + randInt(1, Math.max(1, r.w - wingW - 1)); wy = r.y + r.h; }
      else { wx = r.x + randInt(1, Math.max(1, r.w - wingW - 1)); wy = r.y - wingH; }
      if (wx >= 2 && wy >= 2 && wx + wingW < width - 2 && wy + wingH < height - 2) {
        for (let y = wy; y < wy + wingH; y++) {
          for (let x = wx; x < wx + wingW; x++) {
            if (getTile(x, y) === Tile.Void) setTile(x, y, Tile.Floor);
          }
        }
      }
    }
  }

  // Wider & more organic corridors (~60% 2-tile wide; Cavern uses narrow 1-tile winding tunnels!)
  const carveTileIfVoid = (cx: number, cy: number) => {
    if (cx >= 2 && cy >= 2 && cx < width - 2 && cy < height - 2 && getTile(cx, cy) === Tile.Void) {
      setTile(cx, cy, Tile.Floor);
    }
  };
  const carveCorridor = (ax: number, ay: number, bx: number, by: number, wide = layoutId !== 'cavern' && Math.random() < 0.62) => {
    let x = ax, y = ay;
    const stepX = () => {
      carveTileIfVoid(x, y);
      if (wide) carveTileIfVoid(x, y + 1);
    };
    const stepY = () => {
      carveTileIfVoid(x, y);
      if (wide) carveTileIfVoid(x + 1, y);
    };
    if (Math.random() < 0.5) {
      while (x !== bx) { stepX(); x += x < bx ? 1 : -1; }
      if (wide) {
        carveTileIfVoid(x, y); carveTileIfVoid(x + 1, y); carveTileIfVoid(x, y + 1); carveTileIfVoid(x + 1, y + 1);
      }
      while (y !== by) { stepY(); y += y < by ? 1 : -1; }
    } else {
      while (y !== by) { stepY(); y += y < by ? 1 : -1; }
      if (wide) {
        carveTileIfVoid(x, y); carveTileIfVoid(x + 1, y); carveTileIfVoid(x, y + 1); carveTileIfVoid(x + 1, y + 1);
      }
      while (x !== bx) { stepX(); x += x < bx ? 1 : -1; }
    }
    carveTileIfVoid(bx, by);
  };

  const edges = new Set<string>();
  const linkRooms = (a: number, b: number, wide?: boolean) => {
    const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
    if (edges.has(key)) return;
    edges.add(key);
    carveCorridor(rooms[a].cx, rooms[a].cy, rooms[b].cx, rooms[b].cy, wide);
  };

  if (layoutId === 'ring' && ringOuterCount >= 4) {
    // Full outer bidirectional loop
    for (let i = 0; i < ringOuterCount; i++) {
      linkRooms(i, (i + 1) % ringOuterCount, true);
    }
    // Two opposite spokes into the central exit sanctum (far from start!)
    const spokeA = Math.floor(ringOuterCount * 0.35);
    const spokeB = Math.floor(ringOuterCount * 0.72);
    if (exitIdx >= ringOuterCount) {
      linkRooms(spokeA, exitIdx, true);
      linkRooms(spokeB, exitIdx, true);
    }
  } else if (layoutId === 'courtyard' && courtyardRoomIdx >= 0) {
    // Every perimeter chamber opens directly onto the grand moonlit central courtyard!
    for (let i = 0; i < rooms.length; i++) {
      if (i === courtyardRoomIdx) continue;
      linkRooms(i, courtyardRoomIdx, true);
    }
    // Plus 2 outer perimeter loops for flanking
    if (rooms.length >= 5) {
      linkRooms(0, 2, false);
      linkRooms(1, 3, false);
    }
  } else if (layoutId === 'foundry_line' && foundryHallRect) {
    // Carve main horizontal foundry hall + parallel service corridor 3 tiles south (or north)!
    for (let y = foundryHallRect.y; y < foundryHallRect.y + foundryHallRect.h; y++) {
      for (let x = foundryHallRect.x; x < foundryHallRect.x + foundryHallRect.w; x++) {
        setTile(x, y, Tile.ForgeFloor);
      }
    }
    const servY = foundryHallRect.y + foundryHallRect.h + 1 < height - 4
      ? foundryHallRect.y + foundryHallRect.h + 2
      : Math.max(3, foundryHallRect.y - 3);
    for (let x = foundryHallRect.x + 2; x < foundryHallRect.x + foundryHallRect.w - 2; x++) {
      carveTileIfVoid(x, servY);
    }
    // 3 cross-passages linking main hall and parallel service corridor
    for (const cx of [foundryHallRect.x + 4, midX, foundryHallRect.x + foundryHallRect.w - 5]) {
      const yMin = Math.min(foundryHallRect.y + 2, servY);
      const yMax = Math.max(foundryHallRect.y + 2, servY);
      for (let y = yMin; y <= yMax; y++) carveTileIfVoid(cx, y);
    }
    // Link every side bay vertically to the main foundry hall!
    for (let i = 0; i < rooms.length; i++) {
      carveCorridor(rooms[i].cx, rooms[i].cy, rooms[i].cx, foundryHallRect.y + 2, true);
    }
  } else if (layoutId === 'river_split') {
    // Connect each bank separately with MST so the river genuinely divides the floor!
    const leftIdxs = rooms.map((_, i) => i).filter((i) => rooms[i].cx < riverX);
    const rightIdxs = rooms.map((_, i) => i).filter((i) => rooms[i].cx >= riverX);
    const connectGroup = (grp: number[]) => {
      if (grp.length <= 1) return;
      const vis = new Set<number>([grp[0]]);
      while (vis.size < grp.length) {
        let ba = -1, bb = -1, bd = Infinity;
        for (const a of vis) {
          for (const b of grp) {
            if (vis.has(b)) continue;
            const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cy - rooms[b].cy);
            if (d < bd) { bd = d; ba = a; bb = b; }
          }
        }
        if (ba < 0 || bb < 0) break;
        vis.add(bb);
        linkRooms(ba, bb, true);
      }
    };
    connectGroup(leftIdxs);
    connectGroup(rightIdxs);

    // Carve the continuous vertical river down the middle (2 tiles wide)
    for (let y = 3; y < height - 3; y++) {
      setTile(riverX, y, Tile.Water);
      setTile(riverX + 1, y, Tile.Water);
    }

    // 3 Distinct Crossings:
    //  1) Upper wooden bridge (Tile.Bridge)
    //  2) Center narrow shallow ford (1 tile Water freezeable/wadeable + 1 stone step)
    //  3) Lower stone causeway guarded by a cistern sentry!
    const yBridge = Math.max(5, Math.min(height - 6, Math.floor(height * 0.25)));
    const yFord = Math.max(7, Math.min(height - 7, midY));
    const yGuard = Math.max(6, Math.min(height - 5, Math.floor(height * 0.76)));

    const connectToCrossing = (cy: number) => {
      const nearL = leftIdxs.slice().sort((a, b) => Math.abs(rooms[a].cy - cy) - Math.abs(rooms[b].cy - cy))[0];
      const nearR = rightIdxs.slice().sort((a, b) => Math.abs(rooms[a].cy - cy) - Math.abs(rooms[b].cy - cy))[0];
      if (nearL !== undefined) carveCorridor(rooms[nearL].cx, rooms[nearL].cy, riverX - 1, cy, false);
      if (nearR !== undefined) carveCorridor(riverX + 2, cy, rooms[nearR].cx, rooms[nearR].cy, false);
      setTile(riverX - 1, cy, Tile.Floor);
      setTile(riverX + 2, cy, Tile.Floor);
    };

    connectToCrossing(yBridge);
    setTile(riverX, yBridge, Tile.Bridge);
    setTile(riverX + 1, yBridge, Tile.Bridge);

    connectToCrossing(yFord);
    setTile(riverX, yFord, Tile.Water);      // Narrow ford: wade & get soaked or freeze with ice!
    setTile(riverX + 1, yFord, Tile.Floor);

    connectToCrossing(yGuard);
    setTile(riverX, yGuard, Tile.Floor);
    setTile(riverX + 1, yGuard, Tile.Floor);
    riverGuardSpot = { x: riverX + 1, y: yGuard };
  } else {
    // Prim's Minimum Spanning Tree connects nearest neighbor rooms cleanly
    const connected = new Set<number>([0]);
    while (connected.size < rooms.length) {
      let bestA = -1, bestB = -1, bestD = Infinity;
      for (const a of connected) {
        for (let b = 0; b < rooms.length; b++) {
          if (connected.has(b)) continue;
          const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cy - rooms[b].cy);
          if (d < bestD) { bestD = d; bestA = a; bestB = b; }
        }
      }
      if (bestA === -1 || bestB === -1) break;
      connected.add(bestB);
      linkRooms(bestA, bestB);
    }

    // Add 2–3 natural looping passages between nearby rooms so exploration flows freely
    if (rooms.length >= 4) {
      const loopPairs: Array<{ a: number; b: number; d: number }> = [];
      for (let a = 0; a < rooms.length; a++) {
        for (let b = a + 1; b < rooms.length; b++) {
          if (edges.has(`${a}-${b}`)) continue;
          const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cy - rooms[b].cy);
          if (d <= 22) loopPairs.push({ a, b, d });
        }
      }
      loopPairs.sort((p, q) => p.d - q.d);
      const maxLoops = Math.min(3, loopPairs.length);
      for (let li = 0; li < maxLoops; li++) {
        const lp = loopPairs[li];
        linkRooms(lp.a, lp.b, layoutId !== 'cavern');
      }
    }
  }

  // Eliminate awkward 1-tile jutting Void teeth surrounded on 3+ orthogonal sides by open floor
  // (e.g. from cavern erosion or beveled corners) so walls never form confusing doorway-like stubs!
  const isOpenCarved = (t: Tile) => t === Tile.Floor || t === Tile.Water || t === Tile.Bridge || t === Tile.ForgeFloor;
  for (let pass = 0; pass < 2; pass++) {
    const toCarve: Array<[number, number]> = [];
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        if (getTile(x, y) !== Tile.Void) continue;
        let openSides = 0;
        if (isOpenCarved(getTile(x - 1, y))) openSides++;
        if (isOpenCarved(getTile(x + 1, y))) openSides++;
        if (isOpenCarved(getTile(x, y - 1))) openSides++;
        if (isOpenCarved(getTile(x, y + 1))) openSides++;
        if (openSides >= 3) toCarve.push([x, y]);
      }
    }
    if (toCarve.length === 0) break;
    for (const [cx, cy] of toCarve) setTile(cx, cy, Tile.Floor);
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (getTile(x, y) === Tile.Void) {
        let touches = false;
        for (let dy = -1; dy <= 1 && !touches; dy++) {
          for (let dx = -1; dx <= 1 && !touches; dx++) {
            if (isOpenCarved(getTile(x + dx, y + dy))) touches = true;
          }
        }
        if (touches) setTile(x, y, Tile.Wall);
      }
    }
  }

  // SANDIKLAR: hepsi bir sınavın arkasında. Sandığını kendi koruyan odalar payını önce alır, kalanlara oda oyulur.
  const trials: FloorTrial[] = [];
  /** Kasaların içindekiler, trials ile aynı sırada */
  const prizes: VaultPrize[] = [];
  const gates = [...chestPlan.trials];
  const carve = (prize: VaultPrize, hut = false): boolean => {
    const id = hut ? 'barricade' : gates.shift() ?? 'flame';
    const t = carveTrialVault({ width, height, get: getTile, set: setTile }, id, rooms, trials, hut);
    if (!t) return false;
    trials.push(t);
    prizes.push(prize);
    return true;
  };
  const looseRewards = chestPlan.chests.filter((c) => c.tier === 'normal').map((c) => c.reward ?? 'gear');
  // Bölgenin kendi sınavı ilk sandığı alır.
  const own = BIOME_TRIALS[biome.index - 1], ownRoom = chestPlan.sign ? rooms.find((r) => r.roomType === own.room) : undefined;
  if (ownRoom && looseRewards.length) {
    gates.unshift(own.id);
    if (carve({ kind: 'chest', tier: 'normal', reward: looseRewards[0] })) looseRewards.shift();
  }
  // Kuyu Kapısı üst katın devamıdır: yeri her şeyden önce ayrılır.
  if (plan.wellGate) {
    gates.unshift('well');
    if (looseRewards.length && carve({ kind: 'chest', tier: 'normal', reward: looseRewards[0] })) looseRewards.shift();
  }
  /** Kendi odasında duran sandıklar */
  const roomChests = new Map<number, TrialRewardId>();
  if (rooms.some((r) => r.roomType === 'spell_shrine')) {
    // Büyü Mabedi'nin sandığı kitap verir; katın en az eksikliği duyulacak ödülünün yerine geçer.
    const drop = (['book', 'trinket', 'gear', 'kit'] as const).find((r) => looseRewards.includes(r));
    if (drop) looseRewards.splice(looseRewards.indexOf(drop), 1);
  }
  for (const r of rooms) {
    if (r.roomType !== 'monster_sanctuary' && r.roomType !== 'trap_vault' && r.roomType !== 'crumbling_floor') continue;
    const rw = looseRewards.shift();
    if (rw) roomChests.set(r.id, rw);
  }
  if (rooms.some((r) => r.roomType === 'feast_grove') && looseRewards.length && carve({ kind: 'chest', tier: 'normal', reward: looseRewards[0] }, true)) looseRewards.shift();
  /** Yer bulunamayan ya da açıkta duran sandıklar: başlarında bir bekçi uyur */
  const guardedChests: Array<{ tier: ChestTier; reward?: TrialRewardId }> = [];
  for (const reward of looseRewards) if (!carve({ kind: 'chest', tier: 'normal', reward })) guardedChests.push({ tier: 'normal', reward });
  let chainCarrier = false;
  const openLocked: Array<{ tier: 'gold' | 'diamond'; key: 'room' | 'vault' | 'carrier' | 'guard' | 'none' }> = [];
  for (const c of chestPlan.chests) {
    if (c.tier === 'gold') {
      const inRoom = rooms.some((r) => r.roomType === 'key_vault' || r.roomType === 'duelist_hall');
      openLocked.push({ tier: 'gold', key: inRoom ? 'room' : Math.random() < 0.5 && carve({ kind: 'key', tier: 'gold' }) ? 'vault' : 'carrier' });
    } else if (c.tier === 'diamond' && c.quest === 'chain') {
      const key = carve({ kind: 'key', tier: 'diamond' }) ? 'vault' as const : 'carrier' as const;
      if (!carve({ kind: 'chest', tier: 'diamond' })) openLocked.push({ tier: 'diamond', key });
      else if (key === 'carrier') chainCarrier = true;
    } else if (c.tier === 'diamond') {
      openLocked.push({ tier: 'diamond', key: c.quest === 'guard' ? 'guard' : 'none' });
    }
  }
  const bloodChest = chestPlan.chests.some((c) => c.quest === 'price');
  if (richHardMode) openLocked.push({ tier: 'gold', key: 'carrier' });

  // Natural Door Placement: wide 2-tile passages stay open stone archways; even 1-tile thresholds only place doors selectively!
  const hasNearbyDoor = (dx0: number, dy0: number): boolean => {
    for (let oy = -2; oy <= 2; oy++) {
      for (let ox = -2; ox <= 2; ox++) {
        if (Math.abs(ox) + Math.abs(oy) > 2) continue;
        if (getTile(dx0 + ox, dy0 + oy) === Tile.DoorClosed) return true;
      }
    }
    return false;
  };
  const tryPlaceDoor = (x: number, y: number, horiz: boolean, chance: number) => {
    if (getTile(x, y) !== Tile.Floor) return;
    if (hasNearbyDoor(x, y)) return;
    if (Math.random() > chance) return;
    if (horiz) {
      if (
        getTile(x - 1, y) === Tile.Wall &&
        getTile(x + 1, y) === Tile.Wall &&
        getTile(x, y - 1) === Tile.Floor &&
        getTile(x, y + 1) === Tile.Floor
      ) {
        setTile(x, y, Tile.DoorClosed);
      }
    } else {
      if (
        getTile(x, y - 1) === Tile.Wall &&
        getTile(x, y + 1) === Tile.Wall &&
        getTile(x - 1, y) === Tile.Floor &&
        getTile(x + 1, y) === Tile.Floor
      ) {
        setTile(x, y, Tile.DoorClosed);
      }
    }
  };

  const doorHeavyRooms = new Set(['forge', 'armory', 'duelist_hall', 'key_vault', 'trap_vault', 'start', 'exit', 'master_hut', 'spell_shrine']);
  for (const r of rooms) {
    // Structured workshops/vaults get doors ~72% on narrow thresholds; natural halls stay open archways ~58% of the time!
    const doorChance = doorHeavyRooms.has(r.roomType) ? 0.72 : 0.42;
    for (let x = r.x; x < r.x + r.w; x++) {
      tryPlaceDoor(x, r.y - 1, true, doorChance);
      tryPlaceDoor(x, r.y + r.h, true, doorChance);
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      tryPlaceDoor(r.x - 1, y, false, doorChance);
      tryPlaceDoor(r.x + r.w, y, false, doorChance);
    }
  }

  const torches: { x: number; y: number }[] = [];
  const moonShafts: { x: number; y: number }[] = [];
  const sewerDrains: { x: number; y: number }[] = [];

  for (const r of rooms) {
    const tx1 = r.x + 1, tx2 = r.x + r.w - 2;
    if (getTile(tx1, r.y - 1) === Tile.Wall) torches.push({ x: tx1, y: r.y - 1 });
    if (r.w >= 5 && tx2 !== tx1 && getTile(tx2, r.y - 1) === Tile.Wall) torches.push({ x: tx2, y: r.y - 1 });
    // Ay huzmesi: tapınakta neredeyse her odada, ocaklarda hiç yok. Keşişin beklediği merdiven hep aydınlık.
    const isMoonGate = (biome.id === 'moon' && r.roomType === 'exit') || r.roomType === 'moon_basin';
    if (isMoonGate || Math.random() < (r.roomType === 'start' && terrain.moonShaft > 0 ? 1 : terrain.moonShaft)) {
      moonShafts.push({ x: r.cx, y: r.cy });
      if (biome.id === 'moon' && r.w >= 7 && Math.random() < 0.45) {
        moonShafts.push({ x: r.x + (Math.random() < 0.5 ? 1 : r.w - 2), y: r.y + randInt(1, r.h - 2) });
      }
    }
    decorateRoomTiles(r, getTile, setTile, sewerDrains, terrain);
  }
  // Remove any torch placed on the exact same wall tile as a sewer drain grate!
  const drainSet = new Set(sewerDrains.map((d) => `${d.x},${d.y}`));
  for (let i = torches.length - 1; i >= 0; i--) {
    if (drainSet.has(`${torches[i].x},${torches[i].y}`)) torches.splice(i, 1);
  }

  // Corridor water seepage & damp moss streaks between rooms!
  const isInsideAnyRoom = (x: number, y: number): boolean =>
    rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);

  for (let y = 2; y < height - 2; y++) {
    for (let x = 2; x < width - 2; x++) {
      if (getTile(x, y) !== Tile.Floor || isInsideAnyRoom(x, y)) continue;
      // Start small water seepage pools inside corridors (amount depends on the biome: none in the forges!)
      if (Math.random() < terrain.corridorWater) {
        setTile(x, y, Tile.Water);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (getTile(nx, ny) === Tile.Floor && !isInsideAnyRoom(nx, ny) && Math.random() < 0.55) {
            setTile(nx, ny, Tile.Water);
          }
        }
      } else if (Math.random() < terrain.grass * 0.45) {
        setTile(x, y, Tile.Grass);
      }
    }
  }

  const startRoom = rooms[0];
  const exitRoom = rooms[exitIdx];
  const spawnX = startRoom.cx, spawnY = startRoom.cy;
  const stairsX = exitRoom.cx, stairsY = exitRoom.cy;
  setTile(stairsX, stairsY, Tile.StairsDown);

  // #26 Merkez avlu (Tapınak): 4 zarif avlu sütunu + bol ay huzmesi!
  if (layoutId === 'courtyard' && courtyardRoomIdx >= 0) {
    const cr = rooms[courtyardRoomIdx];
    const pillarSpots = [
      [cr.x + 2, cr.y + 2],
      [cr.x + cr.w - 3, cr.y + 2],
      [cr.x + 2, cr.y + cr.h - 3],
      [cr.x + cr.w - 3, cr.y + cr.h - 3],
    ];
    for (const [px, py] of pillarSpots) {
      if (getTile(px, py) === Tile.Floor) setTile(px, py, Tile.Pillar);
    }
    moonShafts.push(
      { x: cr.cx, y: cr.cy },
      { x: cr.cx - 2, y: cr.cy },
      { x: cr.cx + 2, y: cr.cy },
      { x: cr.cx, y: cr.cy - 2 },
      { x: cr.cx, y: cr.cy + 2 }
    );
  }

  let nextId = startEntityId;
  const enemies: Enemy[] = [];
  const items: Item[] = [];
  const occupied = new Set<string>([`${spawnX},${spawnY}`, `${stairsX},${stairsY}`]);

  // #29 İki merdiven: Patron öncesi olmayan katlarda (Kat 2,3,6,7,8...) %50 şansla 2. zor/zengin merdiven!
  let altStairs: { x: number; y: number } | undefined;
  if (depth >= 2 && depth % 5 !== 4 && depth % 5 !== 0 && rooms.length >= 4 && Math.random() < 0.50) {
    const altCand = rooms
      .filter((r, idx) => idx !== 0 && idx !== exitIdx && idx !== courtyardRoomIdx && (r.roomType === 'standard' || r.roomType === 'duelist_hall' || r.roomType === 'overgrown_grove'))
      .sort((a, b) => Math.hypot(b.cx - spawnX, b.cy - spawnY) - Math.hypot(a.cx - spawnX, a.cy - spawnY))[0];
    if (altCand && isWalkableTile(getTile(altCand.cx, altCand.cy))) {
      altStairs = { x: altCand.cx, y: altCand.cy };
      setTile(altStairs.x, altStairs.y, Tile.StairsDown);
      occupied.add(`${altStairs.x},${altStairs.y}`);
    }
  }

  const trialProps: FloorRoomProp[] = [];
  /** Ulaşılabilir kalması gereken kareler: engellerin önü, çözümlerin yanı */
  const trialGoals: Array<{ x: number; y: number }> = [];
  const inRoom = (r: RoomRect, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  /** Sekiz yanı açık kare: buraya konan taş hiçbir yolu kapatmaz. */
  const stoneSpot = (r: RoomRect, from?: { x: number; y: number }): { x: number; y: number } | null => {
    const spots: Array<{ x: number; y: number; d: number }> = [];
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (occupied.has(`${x},${y}`) || getTile(x, y) !== Tile.Floor) continue;
        let open = true;
        for (let oy = -1; oy <= 1 && open; oy++) {
          for (let ox = -1; ox <= 1 && open; ox++) {
            const t = getTile(x + ox, y + oy);
            if (!isWalkableTile(t) || t === Tile.StairsDown || t === Tile.DoorClosed) open = false;
          }
        }
        const d = from ? Math.hypot(x - from.x, y - from.y) : Math.random() * 9;
        if (open && (!from || d >= 2)) spots.push({ x, y, d });
      }
    }
    spots.sort((a, b) => a.d - b.d);
    const sp = spots[0];
    if (!sp) return null;
    occupied.add(`${sp.x},${sp.y}`);
    trialGoals.push({ x: sp.x, y: sp.y + 1 });
    return { x: sp.x, y: sp.y };
  };
  const placeTrialProps = (t: FloorTrial, ti: number): boolean => {
    const front = { x: t.x - t.dx, y: t.y - t.dy };
    const host = rooms.find((r) => inRoom(r, front.x, front.y));
    const far = rooms
      .filter((r) => r !== host && r.roomType !== 'start' && r.roomType !== 'duelist_hall' && r.roomType !== 'master_hut')
      .sort((a, b) => Math.hypot(b.cx - t.x, b.cy - t.y) - Math.hypot(a.cx - t.x, a.cy - t.y));
    const add = (kind: FloorRoomProp['kind'], at: { x: number; y: number }, rune?: number) => {
      if (kind !== 'trial_plate') setTile(at.x, at.y, Tile.TrialStone);
      trialProps.push({ id: nextId++, kind, x: at.x, y: at.y, roomId: host?.id ?? 0, trial: ti, rune });
    };
    if (t.id === 'lever') {
      for (const r of far) {
        const sp = stoneSpot(r);
        if (sp) { add('trial_lever', sp); return true; }
      }
      return false;
    }
    if (t.id === 'plate' || t.id === 'well') {
      let sp = host && stoneSpot(host, front);
      // Kuyunun altı katın herhangi bir yeri olabilir
      if (t.id === 'well') for (const r of far) if (!sp) sp = stoneSpot(r) ?? undefined;
      if (sp) add('trial_plate', sp);
      t.need = plateWeightFor(depth);
      return !!sp;
    }
    if (t.id === 'runes') {
      if (!host) return false;
      const picks = RUNE_NAMES.map((_, i) => i).sort(() => Math.random() - 0.5).slice(0, RUNE_COUNT);
      const stones = picks.map(() => stoneSpot(host, front));
      const tablet = far.map((r) => ({ r, sp: null as { x: number; y: number } | null }))
        .find((c) => (c.sp = stoneSpot(c.r)) !== null)?.sp;
      if (!tablet || stones.some((s) => !s)) return false;
      picks.forEach((rune, i) => add('trial_rune', stones[i]!, rune));
      add('trial_tablet', tablet);
      t.order = [...picks].sort(() => Math.random() - 0.5);
      t.progress = 0;
      return true;
    }
    if (t.id === 'eye') return !!plan.smokeColor;
    if (t.id === 'chasm') {
      if (!plan.floatColor) return false;
      // Uçurum: eşik ile odanın ilk sırası boşluk
      const v = t.vault;
      if (t.dy) for (let x = v.x; x < v.x + v.w; x++) setTile(x, t.y + t.dy, Tile.Chasm);
      else for (let y = v.y; y < v.y + v.h; y++) setTile(t.x + t.dx, y, Tile.Chasm);
      return true;
    }
    if (t.id === 'mirror') return !!host && placeMirrors(t, host, front, add);
    if (t.id === own.id) {
      if (!ownRoom) return false;
      t.room = ownRoom.id;
      if (t.id === 'flood') {
        // Eşik ile odanın ilk sırası su altında
        const v = t.vault;
        if (t.dy) for (let x = v.x; x < v.x + v.w; x++) setTile(x, t.y + t.dy, Tile.DeepWater);
        else for (let y = v.y; y < v.y + v.h; y++) setTile(t.x + t.dx, y, Tile.DeepWater);
      }
      const r = ownRoom, whole = t.id === 'twin' || t.id === 'memory';
      const placed = t.id === 'twin' ? placeTwin(r, ti) : t.id === 'memory' ? placeMemoryPath(t, r) : true;
      // Odanın işi için gereken kareye sandık ya da başka sınavın taşı gelmesin.
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const near = Math.max(Math.abs(x - r.cx), Math.abs(y - r.cy));
        if (whole || near === 0 || (t.id === 'tomb' && near <= 2 && Math.abs(y - r.cy) === 1)) occupied.add(`${x},${y}`);
      }
      if (whole) return placed;
      trialGoals.push({ x: ownRoom.cx, y: ownRoom.cy });
      return true;
    }
    return true;
  };
  /** Aynalı oda: iki levha ve yansımayla kahramanın arasını açan bir iki sütun. Yalnız çözülebilen dizilim kalır. */
  const placeTwin = (r: RoomRect, ti: number): boolean => {
    const cells: Array<{ x: number; y: number }> = [];
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (getTile(x, y) === Tile.Floor && !occupied.has(`${x},${y}`)) cells.push({ x, y });
    const doors = cells.filter((c) => [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([dx, dy]) => !inRoom(r, c.x + dx, c.y + dy) && isWalkableTile(getTile(c.x + dx, c.y + dy))));
    const roomy = cells.filter((c) => [-1, 0, 1].every((oy) => [-1, 0, 1].every((ox) => isWalkableTile(getTile(c.x + ox, c.y + oy)) && getTile(c.x + ox, c.y + oy) !== Tile.DoorClosed)));
    if (!doors.length || !roomy.length) return false;
    let best: { pillars: typeof cells; plates: typeof cells; score: number } | null = null;
    for (let n = 0; n < 90; n++) {
      const pillars: typeof cells = [];
      for (const c of [...roomy].sort(() => Math.random() - 0.5)) {
        if (pillars.length >= 1 + (n % 2)) break;
        if (pillars.every((p) => Math.max(Math.abs(p.x - c.x), Math.abs(p.y - c.y)) >= 3)) pillars.push(c);
      }
      const free = (x: number, y: number) => inRoom(r, x, y) && getTile(x, y) === Tile.Floor && !pillars.some((p) => p.x === x && p.y === y);
      const spots = cells.filter((c) => free(c.x, c.y) && !doors.includes(c));
      const a = pick(spots.filter((c) => 2 * (c.x - r.x) < r.w - 1)), b = pick(spots.filter((c) => 2 * (c.x - r.x) > r.w - 1));
      if (!a || !b) continue;
      const m = mirrorOf(r, a.x, a.y);
      if (m.x === b.x && m.y === b.y) continue;
      const way = solveTwin(r, doors[0], [a, b], free);
      if (!way || way.length < 4 || way.length > 15) continue;
      const score = Math.min(way.length, 9) + Math.random() * 2;
      if (!best || score > best.score) best = { pillars, plates: [a, b], score };
    }
    if (!best) return false;
    for (const p of best.pillars) { setTile(p.x, p.y, Tile.Pillar); occupied.add(`${p.x},${p.y}`); }
    for (const p of best.plates) {
      occupied.add(`${p.x},${p.y}`);
      trialGoals.push(p);
      trialProps.push({ id: nextId++, kind: 'trial_twin', x: p.x, y: p.y, roomId: r.id, trial: ti });
    }
    return true;
  };
  /** Anı yolu: sunağın çevresinde kendini kesmeyen, köşe dönen bir yürüyüş */
  const placeMemoryPath = (t: FloorTrial, r: RoomRect): boolean => {
    const ok = (x: number, y: number) => inRoom(r, x, y) && getTile(x, y) === Tile.Floor && !occupied.has(`${x},${y}`) && (x !== r.cx || y !== r.cy);
    let best: Array<{ x: number; y: number }> = [];
    for (let n = 0; n < 80 && best.length < 8; n++) {
      const at = { x: randInt(r.x, r.x + r.w - 1), y: randInt(r.y, r.y + r.h - 1) };
      if (!ok(at.x, at.y)) continue;
      const path = [at];
      while (path.length < 8) {
        const c = path[path.length - 1];
        const next = [[0, -1], [0, 1], [-1, 0], [1, 0]].map(([dx, dy]) => ({ x: c.x + dx, y: c.y + dy }))
          // Eski kareye değmesin ki hangi adım sırada, hep belli olsun.
          .filter((p) => ok(p.x, p.y) && path.slice(0, -1).every((q) => Math.abs(q.x - p.x) + Math.abs(q.y - p.y) > 1));
        if (!next.length) break;
        path.push(pick(next));
      }
      const bends = path.filter((p, i) => i > 1 && (p.x - path[i - 1].x !== path[i - 1].x - path[i - 2].x)).length;
      if (bends >= 2 && path.length > best.length) best = path;
    }
    if (best.length < 6) return false;
    t.path = best;
    t.progress = 0;
    for (const p of best) occupied.add(`${p.x},${p.y}`);
    trialGoals.push(best[0], best[best.length - 1]);
    return true;
  };
  /** Işık yolu: lamba, bir ya da iki ayna, kapının kristali. Taşların sekiz yanı açık kalır, yolun üstü boş durur. */
  const placeMirrors = (
    t: FloorTrial, host: RoomRect, front: { x: number; y: number },
    add: (kind: FloorRoomProp['kind'], at: { x: number; y: number }, rune?: number) => void
  ): boolean => {
    type P = { x: number; y: number };
    const clear = (x: number, y: number) => inRoom(host, x, y) && getTile(x, y) === Tile.Floor && (!occupied.has(`${x},${y}`) || (x === front.x && y === front.y));
    const roomy = (p: P) => {
      if (!clear(p.x, p.y) || (p.x === front.x && p.y === front.y)) return false;
      for (let oy = -1; oy <= 1; oy++) for (let ox = -1; ox <= 1; ox++) {
        const q = getTile(p.x + ox, p.y + oy);
        if (!isWalkableTile(q) || q === Tile.StairsDown || q === Tile.DoorClosed) return false;
      }
      return true;
    };
    const at = (p: P, d: [number, number], n: number): P => ({ x: p.x + d[0] * n, y: p.y + d[1] * n });
    const leg = (p: P, d: [number, number], n: number) => Array.from({ length: n }, (_, i) => at(p, d, i + 1));
    const apart = (a: P, b: P) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) >= 2;
    const back = (d: [number, number]): [number, number] => [-d[0] || 0, -d[1] || 0];
    const lean = (into: [number, number], out: [number, number]) => { const b = bounceDir(into[0], into[1], 0); return b[0] === out[0] && b[1] === out[1] ? 0 : 1; };
    const plans: Array<{ lamp: P; aim: [number, number]; mirrors: Array<P & { lean: number }>; path: P[]; score: number }> = [];
    const out: [number, number] = [-t.dx || 0, -t.dy || 0];
    for (let k = 2; k <= 7; k++) {
      const m1 = at(t, out, k), p1 = leg(t, out, k);
      if (!p1.every((p) => clear(p.x, p.y))) break;
      if (!roomy(m1)) continue;
      for (const side of [1, -1]) {
        const s: [number, number] = [out[1] * side || 0, out[0] * side || 0];
        for (let m = 2; m <= 6; m++) {
          const m2 = at(m1, s, m), p2 = leg(m1, s, m);
          if (!p2.every((p) => clear(p.x, p.y))) break;
          if (!roomy(m2)) continue;
          const l1 = lean(back(s), back(out));
          plans.push({ lamp: m2, aim: back(s), mirrors: [{ ...m1, lean: l1 }], path: [...p1, ...p2], score: Math.random() });
          for (const q of [out, back(out)]) for (let n = 2; n <= 5; n++) {
            const lamp = at(m2, q, n), p3 = leg(m2, q, n);
            if (!p3.every((p) => clear(p.x, p.y))) break;
            if (!roomy(lamp) || !apart(lamp, m1) || !apart(lamp, front)) continue;
            plans.push({ lamp, aim: back(q), mirrors: [{ ...m1, lean: l1 }, { ...m2, lean: lean(back(q), back(s)) }], path: [...p1, ...p2, ...p3], score: 2 + Math.random() });
          }
        }
      }
    }
    const best = plans.sort((a, b) => b.score - a.score)[0];
    if (!best) return false;
    for (const p of best.path) occupied.add(`${p.x},${p.y}`);
    add('trial_lamp', best.lamp, DIRS.findIndex((d) => d[0] === best.aim[0] && d[1] === best.aim[1]));
    // En az bir ayna yanlış durur.
    const wrong = Math.floor(Math.random() * best.mirrors.length);
    best.mirrors.forEach((m, i) => {
      add('trial_mirror', m, i === wrong || Math.random() < 0.5 ? 1 - m.lean : m.lean);
      trialGoals.push({ x: m.x, y: m.y + 1 });
    });
    return true;
  };
  trials.forEach((t, ti) => {
    const front = { x: t.x - t.dx, y: t.y - t.dy };
    setTile(front.x, front.y, t.hut ? Tile.Meadow : Tile.Floor);
    occupied.add(`${front.x},${front.y}`);
    trialGoals.push(front);
    if (placeTrialProps(t, ti)) return;
    // Oda dar geldi: yer istemeyen, katta olmayan bir engele çevir.
    for (const id of [...(['flame', 'eye', 'chasm'] as const)].sort(() => Math.random() - 0.5).concat('flame')) {
      if (id !== 'flame' && trials.some((q) => q.id === id)) continue;
      t.id = id;
      setTile(t.x, t.y, TRIAL_GATE[id]);
      if (placeTrialProps(t, ti)) break;
    }
  });

  const freeSpotInRoom = (r: RoomRect): { x: number; y: number } | null => {
    for (let tries = 0; tries < 25; tries++) {
      const x = randInt(r.x, r.x + r.w - 1);
      const y = randInt(r.y, r.y + r.h - 1);
      const t = getTile(x, y);
      const key = `${x},${y}`;
      if (!occupied.has(key) && (t === Tile.Floor || t === Tile.ForgeFloor || t === Tile.CarpetRed || t === Tile.Grass || t === Tile.Meadow || t === Tile.HutFloor || t === Tile.ShrineFloor || t === Tile.Bridge)) {
        occupied.add(key);
        return { x, y };
      }
    }
    return null;
  };

  const createEnemy = (kind: EnemyKind, x: number, y: number): Enemy =>
    createEnemyForDepth(kind, depth, nextId++, x, y);
  /** Sarnıç Avcısı pusuya suda yatar; odada boş su karesi varsa oraya konur. */
  const waterSpotInRoom = (r: RoomRect): { x: number; y: number } | null => {
    const spots: Array<{ x: number; y: number }> = [];
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (getTile(x, y) === Tile.Water && !occupied.has(`${x},${y}`)) spots.push({ x, y });
      }
    }
    if (spots.length === 0) return null;
    const sp = pick(spots);
    occupied.add(`${sp.x},${sp.y}`);
    return sp;
  };
  const spawnInRoom = (kind: EnemyKind, r: RoomRect): boolean => {
    const spot = (kind === 'cistern_stalker' ? waterSpotInRoom(r) : null) ?? freeSpotInRoom(r);
    if (!spot) return false;
    enemies.push(createEnemy(kind, spot.x, spot.y));
    return true;
  };

  let shardPlaced = false;
  // Sınavların çözümleri ve sandıkları. Çözüm, engelin olduğu odada durmaz.
  trials.forEach((t, ti) => {
    const v = t.vault, prize = prizes[ti];
    const mid = { x: v.x + (v.w >> 1), y: v.y + (v.h >> 1) };
    if (prize.kind === 'key') items.push(createKeyItem(nextId++, prize.tier, mid.x, mid.y));
    else {
      const chest = createChestItem(nextId++, prize.tier, mid.x, mid.y, depth);
      if (prize.tier === 'normal') chest.trialReward = prize.reward ?? 'gear';
      items.push(chest);
      if (!shardPlaced && chestPlan.shard && getFloorStep(depth) === 1) {
        items.push(createKeyShard(nextId++, getTile(mid.x - 1, mid.y) !== Tile.Floor ? mid.x + 1 : mid.x - 1, mid.y));
        shardPlaced = true;
      }
    }
    if (t.hut) {
      // Kiler: kapı yanarsa çiğ et pişer.
      const shelf: Array<[string, number]> = [['raw_meat', difficulty === 'hard' ? 1 : 2], ['ration', difficulty === 'easy' ? 2 : 1], ['apple', 1]];
      const spots: Array<{ x: number; y: number }> = [];
      for (let y = v.y; y < v.y + v.h; y++) for (let x = v.x; x < v.x + v.w; x++) {
        if ((x !== mid.x || y !== mid.y) && (x !== t.x + t.dx || y !== t.y + t.dy)) spots.push({ x, y });
      }
      spots.sort(() => Math.random() - 0.5);
      for (const [food, n] of shelf) {
        const sp = spots.pop();
        if (sp) items.push(createFoodItem(nextId++, food as Parameters<typeof createFoodItem>[1], n, sp.x, sp.y));
      }
    }
    if (t.hut) {
      // İki yol da açık: koruda bir balta, başka odada bir Ateş İksiri
      const grove = rooms.find((r) => inRoom(r, t.x - t.dx, t.y - t.dy));
      const sp = grove && freeSpotInRoom(grove);
      if (sp) items.push(Object.assign(createStarterItem({ id: 'axe' }, nextId++), { x: sp.x, y: sp.y, inStump: true }));
    }
    if (getTile(mid.x, v.y - 1) === Tile.Wall && !t.hut) torches.push({ x: mid.x, y: v.y - 1 });
    if (t.id === 'well' && plan.wellGate?.done) return;
    if (t.id !== 'plate' && t.id !== 'well' && t.id !== 'cast' && !TRIAL_POTION[t.id]) return;
    const away = rooms.filter((r) => !inRoom(r, t.x - t.dx, t.y - t.dy) && r.roomType !== 'duelist_hall' && r.roomType !== 'feast_grove' && r !== ownRoom);
    for (const r of [...away.sort(() => Math.random() - 0.5), startRoom]) {
      const sp = freeSpotInRoom(r);
      if (!sp) continue;
      const clue: Item = t.id === 'cast'
        ? {
            id: nextId++, kind: 'stone', visual: 'scrap_iron', name: 'Hurda Demir', x: sp.x, y: sp.y,
            desc: 'Kırık kılıçlardan bir yığın. Ocakta erir.', power: 0, weight: 5, rarity: 'common',
          }
        : t.id === 'plate' || t.id === 'well'
        ? {
            id: nextId++, kind: 'stone', visual: 'weight_stone', name: 'Ağırlık Taşı', x: sp.x, y: sp.y,
            desc: 'Kulplu bir taş. Bu kattaki levhayı basılı tutacak kadar ağır.', power: 0, weight: plateNeed(t), rarity: 'common',
          }
        : createPotionItem(nextId++, { barricade: plan.fireColor, flame: plan.frostColor, chasm: plan.floatColor, eye: plan.smokeColor }[t.id as string] ?? activePotionColors[0], 1, sp.x, sp.y);
      clue.trialClue = true;
      items.push(clue);
      trialGoals.push(sp);
      break;
    }
  });

  const diffEnemyMult = DIFFICULTY[difficulty].foes * (richHardMode ? 1.25 : 1.0);
  let threatLeft = (profile.threatMin + Math.random() * (profile.threatMax - profile.threatMin)) * diffEnemyMult;
  // #24 Nehir alt taş geçidindeki sarnıç nöbetçisi!
  if (riverGuardSpot) {
    const guardKind: EnemyKind = biome.id === 'cistern' ? (Math.random() < 0.5 ? 'cistern_crab' : 'drowned_bellman') : 'warden';
    enemies.push(createEnemy(guardKind, riverGuardSpot.x, riverGuardSpot.y));
    occupied.add(`${riverGuardSpot.x},${riverGuardSpot.y}`);
    threatLeft = Math.max(1, threatLeft - KIND_SPECS[guardKind].threat * 0.6);
  }
  // Yemek Odası muhafızları da aynı bütçeden: o oda çıktı diye kat kendiliğinden zorlaşmaz.
  const feastReserve = rooms.some((r) => r.roomType === 'feast_grove') ? Math.min(6, threatLeft * 0.34) : 0;
  threatLeft -= feastReserve;
  // Merdiveni biomun kendi bekçisi tutar.
  const guard = getExitGuard(depth);
  if (guard && spawnInRoom(guard, rooms[exitIdx])) {
    threatLeft -= KIND_SPECS[guard].threat;
  }
  // Kalan tehdit savaş odalarına sırayla dağıtılır; ilk odalar dolup sonrakiler boş kalmaz.
  const combatRooms = rooms.filter((r, i) => i > 0 && r.roomType !== 'feast_grove' && ROOM_REGISTRY[r.roomType].allowEnemies);
  const roomLoad = new Map<number, number>(combatRooms.map((r) => [r.id, r.roomType === 'exit' && depth >= 2 ? 1 : 0]));
  const roomKinds = new Map<number, Set<EnemyKind>>();
  // Bir odada en çok üç düşman: dörtlü kuşatmadan ustalıkla çıkılmıyor. Arkadaşlar da bu sınıra uyar.
  const roomCap = (r: RoomRect) => Math.min(3, Math.max(2, Math.floor((r.w * r.h) / 13)));
  for (let safety = 80; safety > 0 && threatLeft >= 0.8 && combatRooms.length > 0; safety--) {
    const kind = pickEnemyWithin(profile, threatLeft);
    if (!kind) break;
    const open = combatRooms.filter((r) => (roomLoad.get(r.id) ?? 0) < roomCap(r));
    if (open.length === 0) break;
    // Mezar Rahibi iskeletin olduğu odaya düşer; yoksa ayini boşa gider.
    const withBones = kind === 'grave_priest' ? open.filter((r) => roomKinds.get(r.id)?.has('skeleton')) : [];
    const pool = withBones.length > 0 ? withBones : open;
    const score = (r: RoomRect) => (roomLoad.get(r.id) ?? 0) / (1 + ROOM_REGISTRY[r.roomType].enemyBonus) + Math.random() * 0.6;
    const room = pool.map((r) => ({ r, s: score(r) })).sort((p, q) => p.s - q.s)[0].r;
    roomLoad.set(room.id, (roomLoad.get(room.id) ?? 0) + 1);
    if (!spawnInRoom(kind, room)) continue;
    threatLeft -= KIND_SPECS[kind].threat;
    if (!roomKinds.has(room.id)) roomKinds.set(room.id, new Set());
    roomKinds.get(room.id)!.add(kind);
    // Grup: yalnız kadroda olan ve kalan bütçeye sığan arkadaşlar gelir.
    const packs = ENEMY_PACKS[kind];
    if (packs && Math.random() < 0.6) {
      for (const mate of pick(packs)) {
        if (!profile.enemyWeights.some((w) => w.kind === mate) || KIND_SPECS[mate].threat > threatLeft + 0.35) break;
        if ((roomLoad.get(room.id) ?? 0) >= roomCap(room)) break;
        if (!spawnInRoom(mate, room)) break;
        threatLeft -= KIND_SPECS[mate].threat;
        roomLoad.set(room.id, (roomLoad.get(room.id) ?? 0) + 1);
        roomKinds.get(room.id)!.add(mate);
      }
    }
  }

  // Tuzak Mahzeni: sandık odanın ortasında, sınavı çevresindeki tuzaklar.
  for (const r of rooms) {
    const reward = r.roomType === 'trap_vault' ? roomChests.get(r.id) : undefined;
    if (!reward) continue;
    occupied.add(`${r.cx},${r.cy}`);
    items.push({ ...createChestItem(nextId++, 'normal', r.cx, r.cy, depth), trialReward: reward });
  }

  const forgeRooms = rooms.filter((r) => r.roomType === 'forge');
  const forgeCount = forgeRooms.length;
  // Determine Forge Quality (1 = Simple/Rough Forge, 2 = Master Ornate Forge)
  const forgeQuality: 1 | 2 = Math.random() < (depth === 1 ? 0.5 : 0.45 + Math.min(0.3, depth * 0.06)) ? 2 : 1;

  // Decorate each Forge Room with its 2 flanking Statues + Optional Secret Alcove + 30% Whetstone Mystery!
  for (const fr of forgeRooms) {
    const makeWhetstone = (): Item => ({
      id: nextId++, kind: 'whetstone', visual: 'whetstone_fine', name: 'Bileme Taşı',
      desc: 'Bir silahın hasarını +1 artırır (en fazla +2).',
      power: 1, qty: 1, rarity: 'rare',
    });

    // 1. Try carving a 1-tile Secret Hidden Alcove behind a SecretDoor on one of the Forge Room's outer walls!
    let secretSpot: { x: number; y: number } | null = null;
    const wallCandidates: Array<{ doorX: number; doorY: number; alcX: number; alcY: number }> = [];
    for (let x = fr.x + 1; x < fr.x + fr.w - 1; x++) {
      // North wall alcove
      if (fr.y - 3 >= 1 && getTile(x, fr.y - 1) === Tile.Wall && getTile(x, fr.y - 2) === Tile.Void) {
        wallCandidates.push({ doorX: x, doorY: fr.y - 1, alcX: x, alcY: fr.y - 2 });
      }
      // South wall alcove
      if (fr.y + fr.h + 2 < height - 1 && getTile(x, fr.y + fr.h) === Tile.Wall && getTile(x, fr.y + fr.h + 1) === Tile.Void) {
        wallCandidates.push({ doorX: x, doorY: fr.y + fr.h, alcX: x, alcY: fr.y + fr.h + 1 });
      }
    }
    for (let y = fr.y + 1; y < fr.y + fr.h - 1; y++) {
      // West wall alcove
      if (fr.x - 3 >= 1 && getTile(fr.x - 1, y) === Tile.Wall && getTile(fr.x - 2, y) === Tile.Void) {
        wallCandidates.push({ doorX: fr.x - 1, doorY: y, alcX: fr.x - 2, alcY: y });
      }
      // East wall alcove
      if (fr.x + fr.w + 2 < width - 1 && getTile(fr.x + fr.w, y) === Tile.Wall && getTile(fr.x + fr.w + 1, y) === Tile.Void) {
        wallCandidates.push({ doorX: fr.x + fr.w, doorY: y, alcX: fr.x + fr.w + 1, alcY: y });
      }
    }

    // 2. Roll the 30% Whetstone chance (either dropped by the Living Statue or hidden inside the Secret Alcove — never loose on the floor!)
    const hasWhetstone = Math.random() < 0.30;
    let whetstoneMode: 'none' | 'secret' | 'statue' = 'none';
    if (hasWhetstone) {
      if (Math.random() < 0.45 && wallCandidates.length > 0) whetstoneMode = 'secret';
      else whetstoneMode = 'statue';
    }

    // Carve Secret Alcove when secret mode OR ~35% decoy secret room even without whetstone!
    if (wallCandidates.length > 0 && (whetstoneMode === 'secret' || Math.random() < 0.35)) {
      const c = pick(wallCandidates);
      setTile(c.doorX, c.doorY, Tile.SecretDoor);
      setTile(c.alcX, c.alcY, Tile.ForgeFloor);
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          if (getTile(c.alcX + ox, c.alcY + oy) === Tile.Void) {
            setTile(c.alcX + ox, c.alcY + oy, Tile.Wall);
          }
        }
      }
      secretSpot = { x: c.alcX, y: c.alcY };
      occupied.add(`${c.alcX},${c.alcY}`);
    }

    // 3. ALWAYS place 2 identical-looking Statues flanking the Forge Anvil!
    // One of them can be a strong dormant Living Statue (always when whetstoneMode==='statue', or 65% chance even without a whetstone!)
    const statuePos: Array<[number, number]> = [
      [fr.cx - 1, fr.cy - 1],
      [fr.cx + 1, fr.cy - 1],
    ];
    const hasLivingStatue = whetstoneMode === 'statue' || Math.random() < 0.65;
    const livingIdx = Math.random() < 0.5 ? 0 : 1;

    statuePos.forEach(([sx, sy], idx) => {
      occupied.add(`${sx},${sy}`);
      if (hasLivingStatue && idx === livingIdx) {
        const stEnemy = createEnemy('statue', sx, sy);
        if (whetstoneMode === 'statue') {
          stEnemy.guaranteedDrop = makeWhetstone();
        }
        enemies.push(stEnemy);
      } else {
        setTile(sx, sy, Tile.StatueInert);
      }
    });

    // 4. Place secret-alcove Whetstone if rolled (never loose on open Forge floor!)
    if (whetstoneMode === 'secret' && secretSpot) {
      const ws = makeWhetstone();
      ws.x = secretSpot.x;
      ws.y = secretSpot.y;
      items.push(ws);
    }
  }

  // ARMORY ROOMS (Sağlamlaştırma Odası): Decorated with thematic clickable props (Racks, Crates, Shield Stands)!
  //  - 30% chance one prop hides a portable Armor Reinforcement Kit (Sağlamlaştırma Seti)
  //  - Room-wide Spike Trap trigger (2 turns, 10+10=20 dmg!) is hidden EITHER on one of the props OR on a pressure plate 1 tile next to them!
  const armoryRooms = rooms.filter((r) => r.roomType === 'armory');
  const armoryCharges = armoryRooms.length * WORKSHOP_USES;
  const armoryQuality: 1 | 2 = Math.random() < (depth === 1 ? 0.5 : 0.45 + Math.min(0.3, depth * 0.06)) ? 2 : 1;
  const trappedRacks: string[] = [];
  const armoryTriggerPlates: string[] = [];
  let rackKitPos: string | null = null;

  for (const ar of armoryRooms) {
    // All 4 clickable props MUST look identical (ArmorRack) so the hidden Armor Kit / Spike Trap is never visually given away!
    const propCandidates: Array<[number, number, Tile]> = [
      [ar.x + 1, ar.y + 1, Tile.ArmorRack],
      [ar.x + ar.w - 2, ar.y + 1, Tile.ArmorRack],
      [ar.x + 1, ar.y + ar.h - 2, Tile.ArmorRack],
      [ar.x + ar.w - 2, ar.y + ar.h - 2, Tile.ArmorRack],
    ];
    const validProps: Array<{ x: number; y: number; key: string }> = [];
    for (const [px, py, pTile] of propCandidates) {
      if (px === ar.cx && py === ar.cy) continue;
      if (getTile(px, py) !== Tile.ArmoryFloor) continue;
      setTile(px, py, pTile);
      const k = `${px},${py}`;
      occupied.add(k);
      validProps.push({ x: px, y: py, key: k });
    }
    if (validProps.length > 0) {
      if (Math.random() < 0.30) {
        const kitProp = pick(validProps);
        rackKitPos = kitProp.key;
      }
      // 50% trigger hidden directly on one of the props; 50% hidden on an adjacent floor pressure plate 1 tile next to a prop!
      const chosenProp = pick(validProps);
      if (Math.random() < 0.5) {
        trappedRacks.push(chosenProp.key);
      } else {
        const plateSpots: Array<[number, number]> = [];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const tx = chosenProp.x + dx, ty = chosenProp.y + dy;
          if (tx >= ar.x && tx < ar.x + ar.w && ty >= ar.y && ty < ar.y + ar.h && getTile(tx, ty) === Tile.ArmoryFloor) {
            plateSpots.push([tx, ty]);
          }
        }
        if (plateSpots.length > 0) {
          const [plX, plY] = pick(plateSpots);
          armoryTriggerPlates.push(`${plX},${plY}`);
        } else {
          trappedRacks.push(chosenProp.key);
        }
      }
    }
  }

  // FEAST GROVES (Yemek Odası / Av Korusu): Lush flammable meadow with fleeing Forest Deer + Food Chest guarded by >= 3 monsters!
  const feastRooms = rooms.filter((r) => r.roomType === 'feast_grove');
  for (const fr of feastRooms) {
    // 1. Spawn 1–2 graceful Forest Deer grazing in the flammable tall grass!
    const deerCount = Math.random() < 0.45 ? 2 : 1;
    for (let d = 0; d < deerCount; d++) {
      const ds = freeSpotInRoom(fr);
      if (ds) {
        enemies.push(createEnemy('deer', ds.x, ds.y));
      }
    }

    // 2. Ev kapısının önünde (ev sığmadıysa ortada duran erzağın çevresinde) en az 3 bekçi!
    {
      const hut = trials.find((t) => t.hut);
      const centerT = getTile(fr.cx, fr.cy);
      const chestSpot = hut ? { x: hut.x - hut.dx, y: hut.y - hut.dy } : !occupied.has(`${fr.cx},${fr.cy}`) && (centerT === Tile.Meadow || centerT === Tile.Grass || centerT === Tile.Floor)
        ? { x: fr.cx, y: fr.cy }
        : freeSpotInRoom(fr);
      if (chestSpot) {
        occupied.add(`${chestSpot.x},${chestSpot.y}`);
        if (!hut) items.push(createFoodItem(nextId++, 'ration', 2, chestSpot.x, chestSpot.y));

        // Gather walkable tiles around the Food Chest sorted by closeness so >= 3 guards stand watch!
        const guardTiles: Array<{ x: number; y: number; dist: number }> = [];
        for (let y = fr.y; y < fr.y + fr.h; y++) {
          for (let x = fr.x; x < fr.x + fr.w; x++) {
            const k = `${x},${y}`;
            const t = getTile(x, y);
            if (!occupied.has(k) && (t === Tile.Meadow || t === Tile.Grass || t === Tile.Floor)) {
              guardTiles.push({ x, y, dist: Math.hypot(x - chestSpot.x, y - chestSpot.y) });
            }
          }
        }
        guardTiles.sort((a, b) => a.dist - b.dist);
        const baseGuards = difficulty === 'hard' ? 4 : (Math.random() < 0.35 ? 4 : 3);
        const guardCount = Math.min(guardTiles.length, Math.max(3, baseGuards));
        let guardThreat = feastReserve / feastRooms.length;
        for (let g = 0; g < guardCount; g++) {
          const gt = guardTiles[g];
          occupied.add(`${gt.x},${gt.y}`);
          // Kalan payı kalan muhafızlara böl; en ucuz canavar her zaman sığar.
          const share = Math.max(1.2, guardThreat - (guardCount - g - 1) * 1.2);
          const guardKind = pickEnemyWithin(profile, share) ?? biome.roster[0][0];
          guardThreat -= KIND_SPECS[guardKind].threat;
          enemies.push(createEnemy(guardKind, gt.x, gt.y));
        }
      }
    }
  }

  /** Kamp ateşinin yeri: dört yanı açık, yolu kapatmayan bir kare */
  const campSpot = (r: RoomRect, grove: boolean): { x: number; y: number } | null => {
    if (!grove) return stoneSpot(r);
    const out: Array<{ x: number; y: number }> = [];
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        if (occupied.has(`${x},${y}`) || (getTile(x, y) !== Tile.Meadow && getTile(x, y) !== Tile.Floor)) continue;
        let open = true;
        for (let oy = -1; oy <= 1 && open; oy++) for (let ox = -1; ox <= 1 && open; ox++) {
          const t = getTile(x + ox, y + oy);
          if (!isWalkableTile(t) || t === Tile.StairsDown || t === Tile.DoorClosed || isWaterMaterial(t)) open = false;
        }
        if (open) out.push({ x, y });
      }
    }
    const sp = out.length ? pick(out) : null;
    if (sp) occupied.add(`${sp.x},${sp.y}`);
    return sp;
  };
  const cornerSpot = (r: RoomRect): { x: number; y: number } | null => {
    const spots = [[r.x, r.y], [r.x + r.w - 1, r.y], [r.x, r.y + r.h - 1], [r.x + r.w - 1, r.y + r.h - 1]]
      .map(([x, y]) => ({ x, y })).filter((p) => !occupied.has(`${p.x},${p.y}`) && getTile(p.x, p.y) === Tile.Floor);
    const sp = spots.length ? pick(spots) : freeSpotInRoom(r);
    if (sp) occupied.add(`${sp.x},${sp.y}`);
    return sp;
  };

  // GUARANTEED FLOOR FOOD (3.6 + 3.8):
  // Tayın aşamanın 1. ve 3. katında kesin, ötekilerde yarı yarıya; gerisini av, mantar ve ot tamamlar.
  const baseFloorFood = feastRooms.length === 0 && (getFloorStep(depth) === 1 || getFloorStep(depth) === 3 || Math.random() < 0.5) ? 1 : 0;
  const diffFoodDelta = difficulty === 'easy' ? 1 : difficulty === 'hard' ? -1 : 0;
  // Kamp ateşi: aşamada bir kez, bir de her Av Korusu'nda. Kampın erzağı o katın tayınının yerine geçer.
  const camping = plan.camp ?? Math.random() < 0.25;
  const campRooms = rooms.filter((r) => r.roomType === 'feast_grove').concat(camping
    ? [...rooms.filter((r, i) => i > 0 && i !== exitIdx && r.roomType === 'standard')].sort(() => Math.random() - 0.5) : []);
  let campHasFood = false;
  for (const r of campRooms) {
    const grove = r.roomType === 'feast_grove';
    if (!grove && campHasFood) break;
    const sp = campSpot(r, grove);
    if (!sp) continue;
    setTile(sp.x, sp.y, Tile.TrialStone);
    trialProps.push({ id: nextId++, kind: 'campfire', x: sp.x, y: sp.y, roomId: r.id });
    if (grove) continue;
    const near = [[1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1]].sort(() => Math.random() - 0.5);
    for (const food of (['raw_meat', 'mushroom', 'herb'] as const).slice().sort(() => Math.random() - 0.5).slice(0, 2)) {
      const at = near.map(([ox, oy]) => ({ x: sp.x + ox, y: sp.y + oy })).find((p) => !occupied.has(`${p.x},${p.y}`) && isWalkableTile(getTile(p.x, p.y)));
      if (!at) break;
      occupied.add(`${at.x},${at.y}`);
      items.push(createFoodItem(nextId++, food, 1, at.x, at.y));
      campHasFood = true;
    }
  }
  // Mantar loş köşede biter; ilk iki bölge nemlidir, orada daha sık çıkar.
  if (Math.random() < (getBiome(depth).index <= 2 ? 0.35 : 0.25)) {
    const damp = rooms.filter((r, i) => i > 0 && (r.roomType === 'standard' || r.roomType === 'submerged_chamber' || r.roomType === 'overgrown_grove'));
    const corner = damp.length ? cornerSpot(pick(damp)) : null;
    if (corner) items.push(createFoodItem(nextId++, 'mushroom', 1, corner.x, corner.y));
  }
  const floorFoodCount = Math.max(0, baseFloorFood + diffFoodDelta - (campHasFood ? 1 : 0));
  const foodRooms = rooms.filter((r) => r.roomType !== 'start' && r.roomType !== 'forge' && r.roomType !== 'armory');
  for (let fi = 0; fi < floorFoodCount; fi++) {
    const fRoom = foodRooms.length > 0 ? pick(foodRooms) : rooms[0];
    const fSpot = freeSpotInRoom(fRoom);
    if (fSpot) {
      items.push(createFoodItem(nextId++, 'ration', 1, fSpot.x, fSpot.y));
    }
  }

  // Kovalanırken kapı kilitlemek için
  if (Math.random() < 0.5) {
    const kRooms = foodRooms.filter((r) => r.roomType !== 'duelist_hall');
    const kSpot = kRooms.length > 0 ? freeSpotInRoom(pick(kRooms)) : null;
    if (kSpot) items.push(createRustyKey(nextId++, kSpot.x, kSpot.y));
  }

  // HIDDEN FLOOR TRAPS (3.3): Guarantee 2–4 hidden traps per floor, NEVER at doorways or mandatory choke points!
  let existingHiddenTraps = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === Tile.TrapHidden) existingHiddenTraps++;
  }
  const targetHiddenTraps = randInt(2, 4);
  if (existingHiddenTraps < targetHiddenTraps) {
    const trapCandidates: Array<{ x: number; y: number }> = [];
    for (const r of rooms) {
      if (r.roomType === 'start' || r.roomType === 'forge' || r.roomType === 'armory' || r.roomType === 'duelist_hall') continue;
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const k = `${x},${y}`;
          if (occupied.has(k) || getTile(x, y) !== Tile.Floor) continue;
          // Never adjacent (even diagonally) to a door or corridor opening!
          let touchesEntrance = false;
          for (let oy = -1; oy <= 1 && !touchesEntrance; oy++) {
            for (let ox = -1; ox <= 1 && !touchesEntrance; ox++) {
              if (ox === 0 && oy === 0) continue;
              const nx = x + ox;
              const ny = y + oy;
              const nt = getTile(nx, ny);
              if (nt === Tile.DoorClosed || nt === Tile.DoorOpen) touchesEntrance = true;
              const outside = nx < r.x || nx >= r.x + r.w || ny < r.y || ny >= r.y + r.h;
              if (outside && isWalkableTile(nt)) touchesEntrance = true;
            }
          }
          if (touchesEntrance) continue;
          // Ensure at least 3 of 4 orthogonal neighbors are walkable (never a 1-tile bottleneck!)
          let openAdj = 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            if (isWalkableTile(getTile(x + dx, y + dy))) openAdj++;
          }
          if (openAdj >= 3) trapCandidates.push({ x, y });
        }
      }
    }
    // Shuffle trapCandidates and place until targetHiddenTraps is reached (keeping traps spaced apart!)
    for (let i = trapCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = trapCandidates[i]; trapCandidates[i] = trapCandidates[j]; trapCandidates[j] = tmp;
    }
    for (const spot of trapCandidates) {
      if (existingHiddenTraps >= targetHiddenTraps) break;
      let nearTrap = false;
      for (let oy = -2; oy <= 2 && !nearTrap; oy++) {
        for (let ox = -2; ox <= 2 && !nearTrap; ox++) {
          if (getTile(spot.x + ox, spot.y + oy) === Tile.TrapHidden) nearTrap = true;
        }
      }
      if (nearTrap) continue;
      setTile(spot.x, spot.y, Tile.TrapHidden);
      existingHiddenTraps++;
    }
  }

  // DUELIST HALLS (Düellocu Salonu): Fearless Red Duelist standing at carpet end or banquet head + optional Archer friend!
  const duelistRooms = rooms.filter((r) => r.roomType === 'duelist_hall');
  for (const dr of duelistRooms) {
    const findDuelistSpot = (): { x: number; y: number } | null => {
      const carpetSpots: Array<{ x: number; y: number }> = [];
      for (let y = dr.y; y < dr.y + dr.h; y++) {
        for (let x = dr.x; x < dr.x + dr.w; x++) {
          const t = getTile(x, y);
          const k = `${x},${y}`;
          if (!occupied.has(k) && (t === Tile.CarpetRed || t === Tile.Floor)) {
            carpetSpots.push({ x, y });
          }
        }
      }
      if (carpetSpots.length === 0) return null;
      carpetSpots.sort((a, b) => Math.hypot(a.x - dr.cx, a.y - dr.cy) - Math.hypot(b.x - dr.cx, b.y - dr.cy));
      const picked = carpetSpots[0];
      occupied.add(`${picked.x},${picked.y}`);
      return picked;
    };

    const dSpot = findDuelistSpot();
    if (dSpot) {
      const duelist = createEnemy('duelist', dSpot.x, dSpot.y);
      duelist.guaranteedDrop = rollQualityEquipmentDrop(depth, nextId++);
      enemies.push(duelist);
    }

    // ~55% chance the Red Duelist has his Archer Companion in the hall (drops a large Gold hoard!)
    if (Math.random() < 0.55) {
      const aSpot = findDuelistSpot();
      if (aSpot) {
        const archer = createEnemy('duelist_archer', aSpot.x, aSpot.y);
        archer.guaranteedDrop = {
          id: nextId++, kind: 'gold', visual: 'gold', name: 'Düellocu Altın Kesesi',
          desc: 'Ağır altın sikke kesesi.', power: randInt(55, 95) * depth,
        };
        enemies.push(archer);
      }
    }
  }

  // KİLİTLİ SANDIKLAR VE ANAHTARLARI: anahtar bir odada bekçili durur, bir canavarın üstündedir ya da sınavın arkasındadır.
  const plainRooms = rooms.filter((r, i) => i > 0 && i !== exitIdx && (r.roomType === 'standard' || r.roomType === 'overgrown_grove' || r.roomType === 'submerged_chamber' || r.roomType === 'pillar_arena'));
  /** Yol kapatmayan bir yer: önce sıradan odalar, sonra başlangıç dışındaki her yer */
  const chestSpot = (): { x: number; y: number; room: RoomRect } | null => {
    const others = rooms.filter((r, i) => i > 0 && !plainRooms.includes(r) && r.roomType !== 'feast_grove' && r.roomType !== 'master_hut' && r.roomType !== 'spell_shrine');
    for (const r of [...[...plainRooms].sort(() => Math.random() - 0.5), ...others.sort(() => Math.random() - 0.5)]) {
      const sp = stoneSpot(r);
      if (sp) return { ...sp, room: r };
    }
    const r = plainRooms[0] ?? exitRoom, sp = freeSpotInRoom(r);
    return sp ? { ...sp, room: r } : null;
  };
  /** Eşyanın başında uyuyan bekçi: eşya alınınca uyanır. */
  const addGuard = (at: { x: number; y: number }, strong: boolean): Enemy | null => {
    const around: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
    const side = around.map(([ox, oy]) => ({ x: at.x + ox, y: at.y + oy }))
      .find((p) => isWalkableTile(getTile(p.x, p.y)) && !occupied.has(`${p.x},${p.y}`));
    if (!side) return null;
    occupied.add(`${side.x},${side.y}`);
    const tough = [...profile.enemyWeights].sort((a, b) => KIND_SPECS[b.kind].threat - KIND_SPECS[a.kind].threat)[0].kind;
    const g = createEnemy(strong ? tough : pickEnemyWithin(profile, 2.5) ?? pickWeightedEnemy(profile), side.x, side.y);
    g.maxHp = g.hp = Math.round(g.maxHp * (strong ? 2.1 : 1.35));
    g.dmg = Math.round(g.dmg * (strong ? 1.35 : 1.1));
    if (strong) g.prot += 1;
    g.xpValue = Math.round(g.xpValue * (strong ? 2.4 : 1.4));
    g.name = strong ? `Elmas Bekçisi ${g.name}` : `Bekçi ${g.name}`;
    g.state = 'sleeping';
    enemies.push(g);
    return g;
  };
  /** Anahtarı katta gezen bir canavarın üstüne verir; anahtar belinde asılı görünür. */
  const giveToCarrier = (what: 'gold' | 'diamond' | 'shard'): void => {
    const fits = (en: Enemy) => en.hp > 0 && !en.isBoss && !en.passiveUntilHit && !en.guaranteedDrop && en.kind !== 'deer' && en.kind !== 'dummy' && en.kind !== 'statue' && en.kind !== 'spore_sac'
      && !en.submerged && !en.name.startsWith('Bekçi') && !en.name.startsWith('Elmas Bekçisi');
    let who = pick(enemies.filter(fits));
    if (!who) {
      const r = plainRooms[0] ?? exitRoom, sp = freeSpotInRoom(r) ?? { x: r.cx, y: r.cy };
      who = createEnemy(pickWeightedEnemy(profile), sp.x, sp.y);
      enemies.push(who);
    }
    who.carriesKey = what;
    who.guaranteedDrop = what === 'shard' ? createKeyShard(nextId++) : createKeyItem(nextId++, what);
    who.maxHp = who.hp = Math.round(who.maxHp * 1.4);
    who.dmg = Math.round(who.dmg * 1.15);
    who.xpValue = Math.round(who.xpValue * 1.5);
    who.state = 'wandering';
  };
  for (const gc of guardedChests) {
    const sp = chestSpot();
    if (!sp) continue;
    const g = addGuard(sp, false);
    items.push({ ...createChestItem(nextId++, 'normal', sp.x, sp.y, depth), trialReward: gc.reward, guardedBy: g?.id });
  }
  const keyVault = rooms.find((r) => r.roomType === 'key_vault');
  for (const lc of openLocked) {
    const sp = chestSpot();
    if (!sp) continue;
    const chest = createChestItem(nextId++, lc.tier, sp.x, sp.y, depth);
    if (lc.tier === 'diamond' && bloodChest) {
      chest.priceLock = true;
      chest.name = 'Kan Mühürlü Sandık';
      chest.desc = 'Kilidi yok. Açılmak için senden bir şey ister.';
    }
    items.push(chest);
    if (lc.key === 'guard') {
      // Anahtar bekçinin öteki yanında durur: uyandırmadan almak da, uyandırıp uzağa çekmek de olur.
      const g = addGuard(sp, true);
      const beside = g && [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([ox, oy]) => ({ x: g.x + ox, y: g.y + oy }))
        .filter((p) => isWalkableTile(getTile(p.x, p.y)) && !occupied.has(`${p.x},${p.y}`))
        .sort((a, b) => Math.hypot(b.x - sp.x, b.y - sp.y) - Math.hypot(a.x - sp.x, a.y - sp.y))[0];
      if (g && beside) {
        occupied.add(`${beside.x},${beside.y}`);
        items.push({ ...createKeyItem(nextId++, 'diamond', beside.x, beside.y), guardedBy: g.id });
      } else giveToCarrier('diamond');
    } else if (lc.key === 'room' && keyVault) {
      const ks = !occupied.has(`${keyVault.cx},${keyVault.cy}`) ? { x: keyVault.cx, y: keyVault.cy } : freeSpotInRoom(keyVault);
      if (!ks) { giveToCarrier('gold'); continue; }
      occupied.add(`${ks.x},${ks.y}`);
      items.push({ ...createKeyItem(nextId++, 'gold', ks.x, ks.y), guardedBy: addGuard(ks, false)?.id });
    } else if (lc.key === 'room') {
      const ds = duelistRooms.length > 0 ? freeSpotInRoom(duelistRooms[0]) : null;
      if (ds) items.push({ ...createKeyItem(nextId++, 'gold', ds.x, ds.y), belongsToDuelist: true });
      else giveToCarrier('gold');
    } else if (lc.key === 'carrier') giveToCarrier(lc.tier);
  }
  // Zincirin sandığı kasada, anahtarı gezen canavarda olabilir.
  if (chainCarrier) giveToCarrier('diamond');
  if (chestPlan.shard && !shardPlaced) giveToCarrier('shard');

  // 6.4 ELITE MONSTER (Kat 3+): Promote at most ONE standard monster per floor (armored / swift / cursed) with guaranteed drop!
  if (depth >= 3) {
    const eliteEligible = enemies.filter(
      (e) =>
        !e.passiveUntilHit &&
        !e.isBoss &&
        e.kind !== 'deer' &&
        e.kind !== 'dummy' &&
        !e.guaranteedDrop
    );
    // Biomun 4. katı (zirve) seçkin düşmansız olmaz; biomuna uygun seçkin çeşidi seçilir!
    if (eliteEligible.length > 0 && (getFloorStep(depth) === 4 || Math.random() < 0.7)) {
      const chosenElite = pick(eliteEligible);
      const bId = getBiome(depth).id;
      const pool: EliteMod[] =
        bId === 'cistern' ? ['soaked_aura', 'soaked_aura', 'armored', 'swift'] :
        bId === 'ember'   ? ['flame_trail', 'flame_trail', 'armored', 'cursed'] :
        bId === 'moon'    ? ['reflecting', 'reflecting', 'swift', 'cursed'] :
        bId === 'palace'  ? ['armored', 'swift', 'cursed', 'flame_trail', 'soaked_aura', 'reflecting'] :
        ['armored', 'swift', 'cursed'];
      const mod: EliteMod = pick(pool);
      applyEliteModifier(chosenElite, mod, depth, nextId++);
    }
  }

  // 10. Aşama: 9 Yeni Oda Türü Etkileşimli Nesneleri & Muhafızları!
  const roomProps: FloorRoomProp[] = [...trialProps];
  const ownTrial = (id: TrialId): number | undefined => { const i = trials.findIndex((t) => t.id === id); return i < 0 ? undefined : i; };
  for (const r of rooms) {
    if (r.roomType === 'sarcophagus_crypt') {
      // 5 closed stone sarcophagi (2-3 treasure, 2-3 skeleton)
      const offsets: Array<[number, number]> = [[-2, -1], [0, -1], [2, -1], [-1, 1], [1, 1]];
      let placedS = 0;
      const lids = RUNE_NAMES.map((_, i) => i).sort(() => Math.random() - 0.5), ti = trials.findIndex((t) => t.id === 'tomb');
      for (const [ox, oy] of offsets) {
        const sx = Math.max(r.x + 1, Math.min(r.x + r.w - 2, r.cx + ox));
        const sy = Math.max(r.y + 1, Math.min(r.y + r.h - 2, r.cy + oy));
        if (roomProps.some((p) => p.x === sx && p.y === sy)) continue;
        roomProps.push({
          id: nextId++, kind: 'sarcophagus', x: sx, y: sy, roomId: r.id, rune: lids[placedS],
          hasReward: placedS % 2 === 0 ? Math.random() < 0.72 : Math.random() < 0.35,
        });
        placedS++;
      }
      if (ti >= 0) {
        const lid = pick(roomProps.filter((p) => p.kind === 'sarcophagus' && p.roomId === r.id));
        lid.trial = ti;
        lid.hasReward = true;
        trials[ti].order = [lid.rune!];
      }
    } else if (r.roomType === 'valve_chamber') {
      roomProps.push({ id: nextId++, kind: 'valve', x: r.cx, y: r.cy, roomId: r.id, trial: ownTrial('flood') });
    } else if (COAT_ROOMS.includes(r.roomType)) {
      const oil = WEAPON_OIL_IDS.find((id) => WEAPON_OILS[id].roomType === r.roomType);
      if (getTile(r.cx, r.cy) === Tile.CoatBasin) roomProps.push({ id: nextId++, kind: 'coat_basin', x: r.cx, y: r.cy, roomId: r.id, oil });
    } else if (r.roomType === 'smelter_room') {
      roomProps.push({ id: nextId++, kind: 'smelter', x: r.cx, y: r.cy, roomId: r.id, trial: ownTrial('cast') });
    } else if (r.roomType === 'mirror_corridor') {
      const mSpots: Array<[number, number]> = [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]];
      for (const [mx, my] of mSpots) {
        if (getTile(mx, my) !== Tile.Floor || roomProps.some((p) => p.x === mx && p.y === my)) continue;
        roomProps.push({ id: nextId++, kind: 'mirror_panel', x: mx, y: my, roomId: r.id });
      }
    } else if (r.roomType === 'memory_chamber') {
      roomProps.push({ id: nextId++, kind: 'memory_altar', x: r.cx, y: r.cy, roomId: r.id, trial: ownTrial('memory') });
    } else if (r.roomType === 'silent_library') {
      const elems: Array<'fire' | 'water' | 'earth' | 'air' | 'light' | 'dark'> = ['fire', 'water', 'earth', 'air', 'light', 'dark'];
      const chosenElems = [pick(elems), pick(elems), pick(elems)];
      const lxOffsets = [-2, 0, 2];
      for (let i = 0; i < 3; i++) {
        const lx = Math.max(r.x + 1, Math.min(r.x + r.w - 2, r.cx + lxOffsets[i]));
        if (roomProps.some((p) => p.x === lx && p.y === r.cy)) continue;
        roomProps.push({ id: nextId++, kind: 'lectern', x: lx, y: r.cy, roomId: r.id, element: chosenElems[i] });
      }
      // 2 sleeping librarian guardians!
      for (const gy of [r.y + 1, r.y + r.h - 2]) {
        const g = createEnemyForDepth(depth >= 4 ? 'warden' : 'skeleton', depth, nextId++, r.cx, gy);
        g.state = 'sleeping';
        enemies.push(g);
      }
    } else if (r.roomType === 'prison_cell') {
      roomProps.push({ id: nextId++, kind: 'prisoner', x: r.cx, y: r.cy, roomId: r.id, hasReward: Math.random() < 0.70 });
    } else if (r.roomType === 'scales_chamber') {
      roomProps.push({ id: nextId++, kind: 'scales', x: r.cx, y: r.cy, roomId: r.id });
    } else if (r.roomType === 'crumbling_floor') {
      // Rich chest at center surrounded by fragile crumbling flagstones (safe outer perimeter ring!)
      items.push({ ...createChestItem(nextId++, 'normal', r.cx, r.cy, depth), trialReward: roomChests.get(r.id) ?? 'gear' });
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
        for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
          if (x === r.cx && y === r.cy) continue;
          roomProps.push({ id: nextId++, kind: 'crumble', x, y, roomId: r.id, crumbleTimer: 0 });
        }
      }
    }
  }

  // Final reachability safeguard: ensure stairs and every key are always reachable from spawn.
  // If any room pillar/obstacle blocks a path, carve the minimum blocking pillar(s) back into Floor.
  /** Yol açarken sınav odasına ve duvarına dokunulmaz. */
  const inVault = (x: number, y: number) => trials.some((t) =>
    (x === t.x && y === t.y) || (x >= t.vault.x - 1 && x <= t.vault.x + t.vault.w && y >= t.vault.y - 1 && y <= t.vault.y + t.vault.h));
  const computeVisited = (): Uint8Array => {
    const vis = new Uint8Array(width * height);
    const startIdx = spawnY * width + spawnX;
    vis[startIdx] = 1;
    const q: number[] = [startIdx];
    let head = 0;
    while (head < q.length) {
      const cur = q[head++];
      const cx = cur % width;
      const cy = (cur / width) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const nIdx = ny * width + nx;
        if (vis[nIdx]) continue;
        if (!isWalkableTile(tiles[nIdx] as Tile)) continue;
        vis[nIdx] = 1;
        q.push(nIdx);
      }
    }
    return vis;
  };
  const reachableFromSpawn = (x: number, y: number) => computeVisited()[y * width + x] === 1;
  const ensureReachable = () => {
    const targets: Array<{ x: number; y: number }> = [{ x: stairsX, y: stairsY }];
    if (altStairs) targets.push({ x: altStairs.x, y: altStairs.y });
    for (const it of items) {
      if ((it.kind === 'key' || it.visual === 'key_shard_1' || it.kind === 'chest') && it.x !== undefined && it.y !== undefined && !inVault(it.x, it.y)) {
        targets.push({ x: it.x, y: it.y });
      }
    }
    // Canavar da ulaşılır yerde dursun: üstünde anahtar olabilir.
    for (const en of enemies) if (en.kind !== 'statue') targets.push({ x: en.x, y: en.y });
    targets.push(...trialGoals);

    let vis = computeVisited();
    for (const tgt of targets) {
      const tIdx = tgt.y * width + tgt.x;
      if (vis[tIdx]) continue;

      // Minimum-obstacle path (prefer clearing Pillars first, then room props, Wall only as last resort)
      const dist = new Int32Array(width * height).fill(1e9);
      const parent = new Int32Array(width * height).fill(-1);
      const startIdx = spawnY * width + spawnX;
      dist[startIdx] = 0;
      const open: number[] = [startIdx];

      while (open.length > 0) {
        let bestPos = 0;
        for (let i = 1; i < open.length; i++) {
          if (dist[open[i]] < dist[open[bestPos]]) bestPos = i;
        }
        const cur = open.splice(bestPos, 1)[0];
        if (cur === tIdx) break;
        const cx = cur % width;
        const cy = (cur / width) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
          const nIdx = ny * width + nx;
          const nt = tiles[nIdx] as Tile;
          if (nt === Tile.Void || inVault(nx, ny) || trials.some((q) => q.x === nx && q.y === ny)) continue;
          let stepCost = 0;
          if (!isWalkableTile(nt)) {
            if (nt === Tile.Pillar) stepCost = 1;
            else if (
              nt === Tile.BanquetTable ||
              nt === Tile.OrnateChair ||
              nt === Tile.StatueInert ||
              nt === Tile.ArmorRack ||
              nt === Tile.ArmorRackEmpty ||
              nt === Tile.ArmoryCrate ||
              nt === Tile.ArmoryShields
            ) {
              stepCost = 5;
            } else {
              stepCost = 50;
            }
          }
          const nd = dist[cur] + stepCost;
          if (nd < dist[nIdx]) {
            dist[nIdx] = nd;
            parent[nIdx] = cur;
            open.push(nIdx);
          }
        }
      }

      // Clear any blocking tiles along the recovered path
      let trace = tIdx;
      while (trace !== -1 && trace !== startIdx) {
        if (!isWalkableTile(tiles[trace] as Tile)) {
          tiles[trace] = Tile.Floor;
        }
        trace = parent[trace];
      }
      vis = computeVisited();
    }
  };
  // Süsleme adımları sınav odasının duvarını ya da kapısını delmiş olabilir; son hâli burada kesinleşir.
  for (const t of trials) {
    const v = t.vault;
    for (let y = v.y - 1; y <= v.y + v.h; y++) {
      for (let x = v.x - 1; x <= v.x + v.w; x++) {
        const inside = x >= v.x && x < v.x + v.w && y >= v.y && y < v.y + v.h;
        if (inside) setTile(x, y, t.hut ? Tile.HutFloor : (t.id === 'chasm' || t.id === 'flood') && (t.dy ? y === t.y + t.dy : x === t.x + t.dx) ? TRIAL_GATE[t.id] : Tile.Floor);
        else if (isWalkableTile(getTile(x, y))) setTile(x, y, Tile.Wall);
      }
    }
    setTile(t.x, t.y, TRIAL_GATE[t.id]);
  }
  ensureReachable();
  // İki kasa birbirine değerse biri öbürünün duvarını açabiliyor (binlerce katta bir): kat baştan kurulur.
  // Kasa duvarına gömülen anahtar ya da başka kasanın içine açılan kapı da aynı şekilde baştan kurulur.
  const sealed = (x: number, y: number) => trials.some((t) => x >= t.vault.x && x < t.vault.x + t.vault.w && y >= t.vault.y && y < t.vault.y + t.vault.h);
  const lost = [
    ...trials.map((t) => ({ x: t.x - t.dx, y: t.y - t.dy })),
    ...items.filter((it) => (it.kind === 'key' || it.kind === 'chest' || it.visual === 'key_shard_1') && it.x !== undefined && !sealed(it.x, it.y!)).map((it) => ({ x: it.x!, y: it.y! })),
  ].some((p) => !reachableFromSpawn(p.x, p.y));
  if (lost || trials.some((t) => reachableFromSpawn(t.vault.x + (t.vault.w >> 1), t.vault.y + (t.vault.h >> 1)))) {
    return generateFloor(depth, startEntityId, activePotionColors, difficulty, activeScrollGlyphs, richHardMode, plan);
  }

  const roomMetas: RoomPlacementMeta[] = rooms.map((r) => ({
    id: r.id,
    roomType: r.roomType,
    x: r.x,
    y: r.y,
    w: r.w,
    h: r.h,
    entered: !!r.entered,
  }));
  for (const t of trials) roomMetas.push({ id: roomMetas.length + 1, roomType: 'trial_vault', ...t.vault, entered: false });

  // KÖZ ÇATLAKLARI: her biri kendi saatinde kızarıp fışkırır. Kapı ağzına, merdivene, başlangıca konmaz.
  const emberVents: Array<{ x: number; y: number; timer: number }> = [];
  if (layoutId === 'foundry_line' && foundryHallRect) {
    // #27 Atölye hattı: ana dökümhane holü boyunca sıralı periyodik köz çatlakları!
    let seq = 0;
    for (let vx = foundryHallRect.x + 3; vx < foundryHallRect.x + foundryHallRect.w - 3; vx += 4) {
      const vy = foundryHallRect.y + (seq % 2 === 0 ? 1 : 3);
      if ((getTile(vx, vy) === Tile.ForgeFloor || getTile(vx, vy) === Tile.Floor) && !occupied.has(`${vx},${vy}`)) {
        emberVents.push({ x: vx, y: vy, timer: 2 + (seq % 4) * 2 });
        seq++;
      }
    }
  }
  if (terrain.vents[1] > 0) {
    const want = randInt(terrain.vents[0], terrain.vents[1]);
    for (let tries = 0; tries < 400 && emberVents.length < want; tries++) {
      const r = pick(rooms);
      if (r.roomType === 'start' || r.roomType === 'armory' || r.roomType === 'forge') continue;
      const x = randInt(r.x + 1, r.x + r.w - 2);
      const y = randInt(r.y + 1, r.y + r.h - 2);
      if (getTile(x, y) !== Tile.Floor || occupied.has(`${x},${y}`)) continue;
      if (emberVents.some((v) => Math.abs(v.x - x) <= 1 && Math.abs(v.y - y) <= 1)) continue;
      emberVents.push({ x, y, timer: randInt(2, 7) });
    }
  }

  // #30 Kestirme kapılar (One-Way Shortcut Doors): yalnızca kilitliyken bile tüm katın ulaşılabilir kaldığı
  // döngüsel geçit kapılarından en fazla 2 tanesi arkadan sürgülü kestirme olur!
  const oneWayDoors: OneWayDoor[] = [];
  if (rooms.length >= 5) {
    const bfsFromStart = (blockedSet: Set<number>): Int32Array => {
      const dist = new Int32Array(width * height).fill(-1);
      const sIdx = spawnY * width + spawnX;
      dist[sIdx] = 0;
      const q: number[] = [sIdx];
      let head = 0;
      while (head < q.length) {
        const cur = q[head++];
        const cx = cur % width;
        const cy = (cur / width) | 0;
        const cd = dist[cur];
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const nIdx = ny * width + nx;
          if (dist[nIdx] !== -1 || blockedSet.has(nIdx)) continue;
          if (!isWalkableTile(tiles[nIdx] as Tile)) continue;
          dist[nIdx] = cd + 1;
          q.push(nIdx);
        }
      }
      return dist;
    };

    const reqTargets: number[] = [stairsY * width + stairsX];
    if (altStairs) reqTargets.push(altStairs.y * width + altStairs.x);
    for (const it of items) {
      if ((it.kind === 'key' || it.kind === 'chest') && it.x !== undefined && it.y !== undefined && !inVault(it.x, it.y)) reqTargets.push(it.y * width + it.x);
    }

    for (const g of trialGoals) reqTargets.push(g.y * width + g.x);

    const baseDist = bfsFromStart(new Set());
    const doorCands: Array<{ x: number; y: number; dx: number; dy: number; score: number }> = [];
    for (let y = 2; y < height - 2; y++) {
      for (let x = 2; x < width - 2; x++) {
        if (getTile(x, y) !== Tile.DoorClosed) continue;
        const horiz = getTile(x - 1, y) === Tile.Wall && getTile(x + 1, y) === Tile.Wall;
        const [aX, aY, bX, bY] = horiz ? [x, y - 1, x, y + 1] : [x - 1, y, x + 1, y];
        const dA = baseDist[aY * width + aX];
        const dB = baseDist[bY * width + bX];
        if (dA < 0 || dB < 0) continue;
        // Prefer doors near the start/early zone that lead back from a deeper branch!
        const minD = Math.min(dA, dB);
        if (minD < 3 || minD > 20) continue;
        const openToB = dB >= dA;
        doorCands.push({
          x, y,
          dx: openToB ? bX - x : aX - x,
          dy: openToB ? bY - y : aY - y,
          score: Math.abs(dA - dB) + (20 - minD) * 0.4 + Math.random() * 2,
        });
      }
    }
    doorCands.sort((p, q) => q.score - p.score);
    const blockedDoors = new Set<number>();
    for (const c of doorCands) {
      if (oneWayDoors.length >= 2) break;
      if (oneWayDoors.some((d) => Math.abs(d.x - c.x) + Math.abs(d.y - c.y) <= 5)) continue;
      const idx = c.y * width + c.x;
      blockedDoors.add(idx);
      const testDist = bfsFromStart(blockedDoors);
      // Verify all key targets AND the back side of this door itself remain reachable via the long loop!
      const backIdx = (c.y + c.dy) * width + (c.x + c.dx);
      // İki kapısı da içeriden açılan oda kapanıp kalırdı: hiçbir kare yolsuz kalmasın.
      const allReachable = testDist[backIdx] >= 0 && reqTargets.every((ti) => testDist[ti] >= 0)
        && baseDist.every((d, i) => d < 0 || testDist[i] >= 0 || blockedDoors.has(i));
      if (allReachable && testDist[backIdx] > baseDist[backIdx] + 4) {
        oneWayDoors.push({ x: c.x, y: c.y, openDx: c.dx, openDy: c.dy, unlocked: false });
      } else {
        blockedDoors.delete(idx);
      }
    }
  }

  // 7.1 Gezgin Tüccar her biomda 1., 3. ve patron katında (ilk kat hariç)
  let merchant: FloorMerchant | undefined;
  if (depth >= 3 && (getFloorStep(depth) === 1 || getFloorStep(depth) === 3)) {
    const candSpots = [
      { x: spawnX + 1, y: spawnY },
      { x: spawnX - 1, y: spawnY },
      { x: spawnX, y: spawnY - 1 },
      { x: spawnX, y: spawnY + 1 },
    ];
    const mPos = candSpots.find((p) => {
      const t = getTile(p.x, p.y);
      return isWalkableTile(t) && t !== Tile.DoorClosed && !occupied.has(`${p.x},${p.y}`);
    }) ?? freeSpotInRoom(startRoom);
    if (mPos) {
      occupied.add(`${mPos.x},${mPos.y}`);
      merchant = buildFloorMerchant(depth, mPos.x, mPos.y, () => nextId++, activePotionColors, activeScrollGlyphs, plan.healColor);
    }
  }

  /** Bu odalar yollar kesinleştikten sonra dolar: yalnız ulaşılan kareye konur. */
  const finalReach = computeVisited();
  const reachSpot = (r: RoomRect): { x: number; y: number } | null => {
    for (let i = 0; i < 12; i++) {
      const s = freeSpotInRoom(r);
      if (!s || finalReach[s.y * width + s.x] === 1) return s;
    }
    return null;
  };

  // NEW ROOM 1: CANAVAR MABEDİ (Monster Sanctuary) — densely populated biome congregation hall!
  const sanctuaryRooms = rooms.filter((r) => r.roomType === 'monster_sanctuary');
  for (const sr of sanctuaryRooms) {
    // Küçük kata göre: çoğu uyur, sessizce girip tek tek eksiltmek mümkün olsun.
    const count = randInt(4, 5);
    for (let i = 0; i < count; i++) {
      const spot = reachSpot(sr);
      if (!spot) break;
      const kind = pickWeightedEnemy(profile);
      const e = createEnemy(kind, spot.x, spot.y);
      e.state = Math.random() < 0.75 ? 'sleeping' : 'wandering';
      enemies.push(e);
    }
    const reward = roomChests.get(sr.id), cSpot = reward && reachSpot(sr);
    if (cSpot) items.push({ ...createChestItem(nextId++, 'normal', cSpot.x, cSpot.y, depth), trialReward: reward });
  }

  // NEW ROOM 2: BÜYÜ MABEDİ (Spell Shrine) — surprise/magic-immune guardians + Leader + central Tier 2+ Spellbook Chest!
  const shrineRooms = rooms.filter((r) => r.roomType === 'spell_shrine');
  for (const sh of shrineRooms) {
    const chestPos = !occupied.has(`${sh.cx},${sh.cy}`)
      ? { x: sh.cx, y: sh.cy }
      : reachSpot(sh);
    if (chestPos) {
      occupied.add(`${chestPos.x},${chestPos.y}`);
      const shrineChest: Item = {
        id: nextId++,
        kind: 'chest',
        visual: 'chest_gold',
        chestTier: 'normal', // Unlocked ornate arcane chest — guarded by the Shrine Leader & Wardens!
        isSpellShrineChest: true,
        name: 'Büyü Mabedi Sandığı',
        desc: 'Kadim rünlerle mühürlü sandık — içinden en az 2. seviye büyü kitabı çıkar!',
        x: chestPos.x,
        y: chestPos.y,
        power: depth + 2,
        rarity: 'memory',
      };
      items.push(shrineChest);
    }

    // Spawn 1 strong Shrine Leader (both immune to surprise & magic!) + 2 Shrine Guardians
    const leaderSpot = reachSpot(sh);
    if (leaderSpot) {
      const leaderKind = getExitGuard(Math.max(3, depth)) ?? pickWeightedEnemy(profile);
      const leader = createEnemy(leaderKind, leaderSpot.x, leaderSpot.y);
      leader.name = `Mabet Lideri ${leader.name}`;
      leader.maxHp = Math.round(leader.maxHp * 1.3);
      leader.hp = leader.maxHp;
      leader.dmg = Math.round(leader.dmg * 1.25);
      leader.prot += 1;
      leader.xpValue = Math.round(leader.xpValue * 1.8);
      leader.isShrineLeader = true;
      leader.immuneToSurprise = true;
      leader.magicImmune = true;
      leader.state = 'wandering';
      leader.allyGroup = `spell_shrine_${sh.id}`;
      enemies.push(leader);
    }
    for (let g = 0; g < 2; g++) {
      const gSpot = reachSpot(sh);
      if (!gSpot) break;
      const gKind = pickWeightedEnemy(profile);
      const guard = createEnemy(gKind, gSpot.x, gSpot.y);
      if (g % 2 === 0) {
        guard.magicImmune = true;
        guard.name = `Büyükesen ${guard.name}`;
      } else {
        guard.immuneToSurprise = true;
        guard.name = `Tetikte ${guard.name}`;
      }
      guard.state = 'wandering';
      guard.allyGroup = `spell_shrine_${sh.id}`;
      enemies.push(guard);
    }
  }

  // NEW ROOM 3: SAVAŞÇI USTA KULÜBESİ (Weapon Master Hut) — NPC + 2x empowered wandering Mithril Sword carrier!
  let weaponMaster: FloorWeaponMaster | undefined;
  const hutRoom = rooms.find((r) => r.roomType === 'master_hut');
  if (hutRoom) {
    occupied.add(`${hutRoom.cx},${hutRoom.cy}`);
    const questSword = createQuestMithrilSword(nextId++);
    // Pick ANY eligible monster on the floor (including Duelists in Duelist Hall!) to be the 2x empowered carrier!
    const eligibleCarriers = enemies.filter(
      (e) => e.hp > 0 && !e.isBoss && !e.isShrineLeader && !e.carriesKey && e.kind !== 'deer' && e.kind !== 'dummy' && e.kind !== 'statue'
    );
    let carrier: Enemy | undefined = eligibleCarriers.length > 0 ? pick(eligibleCarriers) : undefined;
    if (!carrier) {
      const fallbackRoom = rooms.find((r) => r.id !== hutRoom.id && r.roomType !== 'start') ?? rooms[0];
      const spot = reachSpot(fallbackRoom);
      if (spot) {
        carrier = createEnemy(pickWeightedEnemy(profile), spot.x, spot.y);
        enemies.push(carrier);
      }
    }
    if (carrier) {
      carrier.maxHp = Math.round(carrier.maxHp * 2);
      carrier.hp = carrier.maxHp;
      carrier.dmg = Math.round(carrier.dmg * 1.45);
      carrier.prot += 1;
      carrier.xpValue = Math.round(carrier.xpValue * 2);
      carrier.isMithrilCarrier = true;
      carrier.name = `Kılıç Hırsızı ${carrier.name}`;
      if (carrier.kind !== 'duelist' && carrier.kind !== 'duelist_archer') {
        carrier.passiveUntilHit = false;
        carrier.state = 'wandering';
      }
      carrier.guaranteedDrop = questSword;
    }
    weaponMaster = {
      x: hutRoom.cx,
      y: hutRoom.cy,
      roomId: hutRoom.id,
      questAccepted: false,
      questCompleted: false,
      carrierEnemyId: carrier?.id,
      swordItemId: questSword.id,
    };
  }

  // BASKIN (RAID) SCHEDULE: 5% chance per floor; if present, 25% chance for 2 raids at random exploration %!
  let raidSchedule: FloorRaidSchedule | undefined;
  if (Math.random() < 0.05) {
    const raidCount = Math.random() < 0.25 ? 2 : 1;
    const thresholds: number[] = [];
    for (let i = 0; i < raidCount; i++) {
      thresholds.push(Number((0.22 + Math.random() * 0.64).toFixed(2)));
    }
    thresholds.sort((a, b) => a - b);
    raidSchedule = { thresholds, triggeredCount: 0 };
  }

  // Boşluklar en son açılır: çevresinde bir kare sağlam zemin kalır, yani hiçbir yol kesilmez.
  if (depth > 1 && getFloorStep(depth) !== 4 && Math.random() < PIT_CHANCE) {
    const near = (list: Array<{ x?: number; y?: number }> | undefined, x: number, y: number, d = 0) =>
      (list ?? []).some((o) => o.x !== undefined && o.y !== undefined && Math.abs(o.x - x) <= d && Math.abs(o.y - y) <= d);
    const soft = new Set<Tile>([Tile.Floor, Tile.Grass, Tile.GrassTrampled, Tile.Water]);
    const clear = (x: number, y: number) => soft.has(getTile(x, y)) && !near(roomProps, x, y) && !near(emberVents, x, y) && !near(moonShafts, x, y)
      && !near(items, x, y) && !near(enemies, x, y) && !(x === spawnX && y === spawnY) && !(altStairs && altStairs.x === x && altStairs.y === y)
      && !(merchant && merchant.x === x && merchant.y === y);
    // Kenar karesi: basılabilir olsun yeter, üstünde canavar ya da eşya durabilir
    const rim = (x: number, y: number) => soft.has(getTile(x, y)) && !near(roomProps, x, y);
    let left = Math.random() < 0.25 ? 2 : 1;
    for (const r of [...rooms].sort(() => Math.random() - 0.5)) {
      if (left <= 0) break;
      if (!PIT_ROOMS.has(r.roomType) || near(trials, r.cx, r.cy, 0) || roomProps.some((p) => p.trial !== undefined && p.x >= r.x - 1 && p.x <= r.x + r.w && p.y >= r.y - 1 && p.y <= r.y + r.h)) continue;
      const spots: Array<{ x: number; y: number; w: number; h: number; s: number }> = [];
      for (const [w, h] of [[5, 3], [3, 4], [4, 3], [4, 2], [3, 3], [3, 2], [2, 3], [2, 2]]) {
        for (let y = r.y + 1; y + h < r.y + r.h; y++) for (let x = r.x + 1; x + w < r.x + r.w; x++) {
          let ok = true;
          for (let cy = y - 1; cy <= y + h && ok; cy++) for (let cx = x - 1; cx <= x + w && ok; cx++) {
            const inside = cx >= x && cx < x + w && cy >= y && cy < y + h;
            ok = inside ? clear(cx, cy) : rim(cx, cy);
          }
          if (ok) spots.push({ x, y, w, h, s: w * h + Math.random() * 5 });
        }
      }
      const p = spots.sort((a, b) => b.s - a.s)[0];
      if (!p) continue;
      left--;
      // Geniş boşluğun üstünden dar bir köprü geçer; ötekilerin köşesi kırıktır
      const span = p.w >= 4 && Math.random() < 0.55 ? p.x + 1 + randInt(0, p.w - 3) : -1;
      const nick = p.w * p.h >= 6 && span < 0 ? randInt(0, 3) : -1;
      for (let y = p.y; y < p.y + p.h; y++) for (let x = p.x; x < p.x + p.w; x++) {
        const corner = (x === p.x || x === p.x + p.w - 1) && (y === p.y || y === p.y + p.h - 1) ? (x === p.x ? 0 : 1) + (y === p.y ? 0 : 2) : -1;
        setTile(x, y, x === span ? Tile.Bridge : corner === nick && nick >= 0 ? Tile.Floor : Tile.Chasm);
      }
    }
  }

  // Gümüş Örücü yuvasını önceden örer: önce dar geçitler, sonra çevresi
  const webs: Array<{ x: number; y: number }> = [];
  const quiet = rooms.filter((r) => trials.some((q) => (q.id === 'twin' || q.id === 'memory') && q.room === r.id));
  for (const en of enemies) {
    if (en.kind !== 'silver_weaver') continue;
    const near: Array<{ x: number; y: number; s: number }> = [];
    for (let y = en.y - 4; y <= en.y + 4; y++) for (let x = en.x - 4; x <= en.x + 4; x++) {
      const d = Math.hypot(x - en.x, y - en.y);
      if (d < 1 || d > 4.3 || getTile(x, y) !== Tile.Floor || Math.hypot(x - spawnX, y - spawnY) < 4 || roomProps.some((p) => p.x === x && p.y === y) || emberVents.some((v) => v.x === x && v.y === y)
        || quiet.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) || enemies.some((o) => o.x === x && o.y === y)) continue;
      const walls = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([ox, oy]) => !isWalkableTile(getTile(x + ox, y + oy))).length;
      near.push({ x, y, s: walls * 1.6 + Math.random() * 2.5 });
    }
    near.sort((a, b) => b.s - a.s).slice(0, randInt(3, 5)).forEach(({ x, y }) => { if (!webs.some((w) => w.x === x && w.y === y)) webs.push({ x, y }); });
  }

  const out: GeneratedFloorData = {
    floor: {
      depth, width, height, tiles, explored, visible, webs,
      torches, moonShafts, stairsX, stairsY, spawnX, spawnY,
      forgeCharges: forgeCount * WORKSHOP_USES,
      forgeQuality,
      armoryCharges,
      armoryQuality,
      trappedRacks,
      armoryTriggerPlates,
      revealedRacks: [],
      rackKitPos,
      armorySpikes: [],
      grassHiddenKeys: {},
      profileId: profile.id,
      respawnCounter: 0,
      rooms: roomMetas,
      hazards: [],
      fireWaves: [],
      doorHp: {},
      decals: {},
      sewerDrains,
      fallenSkeletons: [],
      emberVents,
      roomProps,
      trials,
      layoutId,
      altStairs,
      oneWayDoors,
      richHardMode,
      lastRoomId: startRoom.id,
      merchant,
      weaponMaster,
      raidSchedule,
    },
    enemies,
    items,
    nextId,
  };
  if (plan.well) placeWell(out);
  if (plan.rule) applyFloorRule(out, plan.rule);
  return out;
}

/**
 * 6.5 & 7.7 Region Boss Floors (Kat 5, 10, 15, 20, 25):
 * Entry Prep Room (with Traveling Merchant!) -> Bespoke Boss Arena -> North Exit Sanctuary!
 */
function generateBossFloor(
  depth: number,
  startEntityId: number,
  difficulty: GameDifficulty,
  activePotionColors: PotionColorId[],
  activeScrollGlyphs: ScrollGlyphId[],
  healColor?: PotionColorId
): GeneratedFloorData {
  const width = 30;
  const height = 28;
  const tiles = new Array<number>(width * height).fill(Tile.Void);
  const explored = new Array<number>(width * height).fill(0);
  const visible = new Array<number>(width * height).fill(0);
  const setTile = (x: number, y: number, t: Tile) => {
    if (x >= 0 && y >= 0 && x < width && y < height) tiles[y * width + x] = t;
  };
  const getTile = (x: number, y: number): Tile =>
    x < 0 || y < 0 || x >= width || y >= height ? Tile.Void : (tiles[y * width + x] as Tile);

  const carveRect = (rx: number, ry: number, rw: number, rh: number, fill: Tile = Tile.Floor) => {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) setTile(x, y, fill);
    }
  };

  // 1. South Entry Prep Room (x:11..18, y:20..24)
  const startRoom: RoomPlacementMeta = { id: 1, roomType: 'start', x: 11, y: 20, w: 8, h: 5, entered: true };
  // 2. Center Boss Arena — 5 Distinct Tactical Floor Plans tailored to each Boss's rules!
  const arenaRoom: RoomPlacementMeta = depth === 10 || depth === 15
    ? { id: 2, roomType: 'boss_arena', x: 8, y: 8, w: 14, h: 10, entered: false }
    : depth === 20
      ? { id: 2, roomType: 'boss_arena', x: 9, y: 7, w: 12, h: 12, entered: false }
      : { id: 2, roomType: 'boss_arena', x: 9, y: 8, w: 12, h: 10, entered: false };
  // 3. North Exit Sanctuary (x:12..17, y:2..5)
  const exitRoom: RoomPlacementMeta = { id: 3, roomType: 'exit', x: 12, y: 2, w: 6, h: 4, entered: false };

  carveRect(startRoom.x, startRoom.y, startRoom.w, startRoom.h);
  carveRect(arenaRoom.x, arenaRoom.y, arenaRoom.w, arenaRoom.h);
  carveRect(exitRoom.x, exitRoom.y, exitRoom.w, exitRoom.h);

  // Connecting ceremonial corridors (2 tiles wide for clean movement!)
  carveRect(14, arenaRoom.y + arenaRoom.h, 2, Math.max(1, startRoom.y - (arenaRoom.y + arenaRoom.h))); // Start -> Arena
  carveRect(14, 6, 2, Math.max(1, arenaRoom.y - 6));  // Arena -> Exit

  // Kat 20 Octagonal Lunar Sanctuary: bevel 4 corners into alcoves!
  if (depth === 20) {
    for (const [cx, cy] of [[9, 7], [10, 7], [9, 8], [20, 7], [19, 7], [20, 8], [9, 18], [10, 18], [9, 17], [20, 18], [19, 18], [20, 17]]) {
      setTile(cx, cy, Tile.Void);
    }
  }
  // Kat 25 Mirrored Twin-Chamber Hall: symmetrical side mirror alcoves!
  if (depth === 25) {
    for (const [wx, wy] of [[9, 12], [9, 13], [20, 12], [20, 13]]) setTile(wx, wy, Tile.Void);
  }

  // Surround carved space with solid stone walls
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (getTile(x, y) === Tile.Void) {
        let touches = false;
        for (let dy = -1; dy <= 1 && !touches; dy++) {
          for (let dx = -1; dx <= 1 && !touches; dx++) {
            if (getTile(x + dx, y + dy) === Tile.Floor) touches = true;
          }
        }
        if (touches) setTile(x, y, Tile.Wall);
      }
    }
  }

  // Region-specific Boss Arena Terrain & Tactical Cover!
  if (depth === 10) {
    // Kat 10 Boğuk Sarnıç: Flooded Moat surrounding a Dry Central Island + 4 Wooden Bridges!
    for (let y = 8; y <= 17; y++) {
      for (let x = 8; x <= 21; x++) {
        const onIsland = x >= 11 && x <= 18 && y >= 10 && y <= 15;
        if (!onIsland) setTile(x, y, Tile.Water);
      }
    }
    // 4 tactical wooden bridges across the water moat
    for (const [bx, by] of [[14, 8], [15, 8], [14, 9], [15, 9], [14, 16], [15, 16], [14, 17], [15, 17], [9, 12], [10, 12], [9, 13], [10, 13], [19, 12], [20, 12], [19, 13], [20, 13]]) {
      setTile(bx, by, Tile.Bridge);
    }
    setTile(12, 11, Tile.Pillar);
    setTile(17, 14, Tile.Pillar);
  } else if (depth === 15) {
    // Kat 15 Köz Ocakları: Foundry Floor + 4 Cross Ember Vents + 2 Recessed Corner Cooling Basins!
    for (let y = 8; y <= 17; y++) {
      for (let x = 8; x <= 21; x++) setTile(x, y, Tile.ForgeFloor);
    }
    // Twin corner cooling basins to lure & quench the Forge Master!
    for (const [wx, wy] of [[9, 9], [10, 9], [9, 10], [10, 10], [19, 15], [20, 15], [19, 16], [20, 16]]) {
      setTile(wx, wy, Tile.Water);
    }
    setTile(12, 15, Tile.Pillar);
    setTile(17, 10, Tile.Pillar);
  } else if (depth === 20) {
    // Kat 20 Ay Tapınağı: Octagonal Lunar Colonnade (6 shadow cover pillars framing bright central eclipse floor!)
    for (let y = 9; y <= 16; y++) {
      setTile(14, y, Tile.CarpetRed);
      setTile(15, y, Tile.CarpetRed);
    }
    for (const [px, py] of [[11, 10], [18, 10], [11, 13], [18, 13], [11, 15], [18, 15]]) {
      setTile(px, py, Tile.Pillar);
    }
  } else if (depth === 25) {
    // Kat 25 Hatıra Sarayı: Symmetrical Mirrored Duel Sanctuary (twin central mirror pillars + pale runner)
    for (let y = 8; y <= 17; y++) {
      setTile(14, y, Tile.CarpetRed);
      setTile(15, y, Tile.CarpetRed);
    }
    setTile(12, 12, Tile.Pillar);
    setTile(17, 12, Tile.Pillar);
  } else {
    // Kat 5 Unutulmuş Mahzen: Classic 4-Pillar Chain-Snag Arena!
    for (let y = 8; y <= 17; y++) {
      setTile(14, y, Tile.CarpetRed);
      setTile(15, y, Tile.CarpetRed);
    }
    setTile(11, 10, Tile.Pillar);
    setTile(18, 10, Tile.Pillar);
    setTile(11, 15, Tile.Pillar);
    setTile(18, 15, Tile.Pillar);
  }

  const spawnX = 15, spawnY = 22;
  const stairsX = 15, stairsY = 3;
  setTile(stairsX, stairsY, Tile.StairsDown);

  const torches = [
    { x: 12, y: 19 }, { x: 17, y: 19 },
    { x: 10, y: 7 }, { x: 13, y: 7 }, { x: 16, y: 7 }, { x: 19, y: 7 },
    { x: 13, y: 1 }, { x: 16, y: 1 },
  ];
  const moonShafts = depth === 20
    ? [{ x: 12, y: 11 }, { x: 17, y: 11 }, { x: 12, y: 14 }, { x: 17, y: 14 }, { x: 15, y: 3 }]
    : [{ x: 15, y: 12 }, { x: 15, y: 3 }];

  let nextId = startEntityId;
  const bossKind: EnemyKind =
    depth === 10 ? 'cistern_mother' :
    depth === 15 ? 'forge_master' :
    depth === 20 ? 'eclipsed_priestess' :
    depth === 25 ? 'memory_self' :
    'chain_warden';
  const boss = createEnemyForDepth(bossKind, depth, nextId++, 15, 11);
  boss.guaranteedDrop = depth === 25 ? rollQualityEquipmentDrop(25, nextId++) : rollArtifact(nextId++);
  const enemies: Enemy[] = [boss];

  const items: Item[] = [];
  // Helpful pre-boss ration in entry room (2 on Easy, 1 on Normal, 0 on Hard)
  if (difficulty !== 'hard') {
    items.push(createFoodItem(nextId++, 'ration', 1, 12, 22));
  }
  if (difficulty === 'easy') {
    items.push(createFoodItem(nextId++, 'cooked_meat', 1, 17, 22));
  }

  // 7.1 Every Boss Floor also features the Traveling Merchant in the entry prep room!
  const merchant: FloorMerchant = buildFloorMerchant(depth, 17, 21, () => nextId++, activePotionColors, activeScrollGlyphs, healColor);
  // Kat 15 arenası: ustanın ocağı da nefes alır.
  const emberVents = depth === 15
    ? [[12, 12, 3], [17, 12, 6], [14, 15, 5], [16, 9, 4], [13, 9, 7], [16, 16, 2]].map(([x, y, timer]) => ({ x, y, timer }))
    : [];

  return {
    floor: {
      depth, width, height, tiles, explored, visible,
      torches, moonShafts, stairsX, stairsY, spawnX, spawnY,
      forgeCharges: 0, forgeQuality: 1,
      armoryCharges: 0, armoryQuality: 1,
      trappedRacks: [], armoryTriggerPlates: [], revealedRacks: [], rackKitPos: null,
      armorySpikes: [], grassHiddenKeys: {},
      profileId: `depth_${depth}_boss`,
      respawnCounter: 0,
      rooms: [startRoom, arenaRoom, exitRoom],
      hazards: [], fireWaves: [], doorHp: {}, decals: {}, sewerDrains: [],
      fallenSkeletons: [],
      emberVents,
      roomProps: [],
      merchant,
    },
    enemies,
    items,
    nextId,
  };
}
