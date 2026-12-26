import { getQualityMaterial } from './materials';
import {
  assignControlledRoomMechanics,
  decorateRoomTiles,
  getFloorProfile,
  pickWeightedEnemy,
  ROOM_REGISTRY,
  RoomRect,
} from './rooms';
import {
  ChestTier,
  DungeonFloor,
  Enemy,
  EnemyKind,
  GameDifficulty,
  Item,
  ItemQuality,
  PotionBottleShape,
  PotionColorId,
  PotionEffectId,
  RoomPlacementMeta,
  Tile,
  VisualStyleId,
  WeaponTraitId,
} from './types';

export const POTION_COLORS: PotionColorId[] = ['red', 'green', 'blue', 'amber', 'violet', 'silver'];
export const POTION_SHAPES: PotionBottleShape[] = ['round', 'diamond', 'teardrop', 'square', 'tall', 'gourd'];

/** Active potion types in this build (easy to extend by adding new PotionEffectIds here!) */
export const ACTIVE_POTION_EFFECTS: PotionEffectId[] = ['heal', 'mana', 'fire', 'frost'];

export const POTION_COLOR_LABELS: Record<PotionColorId, string> = {
  red: 'Kızıl İksir',
  green: 'Zümrüt İksir',
  blue: 'Safir İksir',
  amber: 'Kehribar İksir',
  violet: 'Mor İksir',
  silver: 'Gümüş İksir',
};

export const POTION_EFFECT_INFO: Record<PotionEffectId, { name: string; good: boolean; desc: string }> = {
  heal: { name: 'Can İksiri', good: true, desc: '+16 Can yeniler, kanamayı durdurur.' },
  mana: { name: 'Mana İksiri', good: true, desc: '+10 Mana yeniler.' },
  fire: { name: 'Ateş İksiri', good: false, desc: 'Atıldığı karede ve 2 karelik dairesel alanda yavaşça yayılan alev çıkarır; çimenleri tutuşturur.' },
  frost: { name: 'Buz İksiri', good: false, desc: 'Atıldığı karenin etrafında buz fırtınası oluşturur; 2 tur çıkan olmazsa 5–8 tur dondurur.' },
};

export function createShuffledPotionSession(): {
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
  const activePotionColors = shuffledColors.slice(0, ACTIVE_POTION_EFFECTS.length);
  const potionTable: Partial<Record<PotionColorId, PotionEffectId>> = {};
  const potionShapes: Partial<Record<PotionColorId, PotionBottleShape>> = {};
  POTION_COLORS.forEach((col, idx) => {
    potionShapes[col] = shuffledShapes[idx % shuffledShapes.length];
  });
  ACTIVE_POTION_EFFECTS.forEach((eff, idx) => {
    potionTable[activePotionColors[idx]] = eff;
  });
  return { potionTable, potionShapes, activePotionColors };
}

export function createEnemyForDepth(kind: EnemyKind, depth: number, id: number, x: number, y: number): Enemy {
  const scale = 1 + (depth - 1) * 0.22;
  const dirs: Array<[number, number]> = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const [lookDx, lookDy] = dirs[Math.floor(Math.random() * dirs.length)];
  const facing: 1 | -1 = lookDx < 0 ? -1 : 1;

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
    const hp = Math.round(13 * scale);
    return {
      id, kind, name: 'Gölge Balçığı', x, y, hp, maxHp: hp, dmg: Math.round(5 * scale), dmgType: 'crush', magicElement: 'dark', prot: 1, xpValue: 6,
      state: Math.random() < 0.45 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 4, sleepNoticeDist: 2, hearingRange: 3, lookDx, lookDy, facing,
    };
  }
  if (kind === 'skeleton') {
    const hp = Math.round(16 * scale);
    return {
      id, kind, name: 'Kalkanlı İskelet', x, y, hp, maxHp: hp, dmg: Math.round(6 * scale), dmgType: 'pierce', prot: 2, xpValue: 9,
      state: Math.random() < 0.65 ? 'sleeping' : 'wandering',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx, lookDy, facing,
    };
  }
  if (kind === 'wraith') {
    const hp = Math.round(11 * scale);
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
      prot: 3, xpValue: 14, state: 'sleeping',
      lastSeenX: x, lastSeenY: y, echoX: null, echoY: null,
      charging: false, hitFlash: 0, sawHeroLastTurn: false,
      passiveUntilHit: true,
      visionRange: 5, sleepNoticeDist: 2, hearingRange: 4, lookDx: 0, lookDy: 1, facing: 1,
    };
  }
  if (kind === 'duelist') {
    // Fearless, honorable Red Duelist: stands calmly in Duelist Hall, NEVER attacks first — ONLY strikes back when provoked!
    const hp = Math.round(30 * scale);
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
  const hp = Math.round(25 * scale);
  return {
    id, kind, name: 'Boşluk Muhafızı', x, y, hp, maxHp: hp, dmg: Math.round(9 * scale), dmgType: 'slash', magicElement: 'fire', prot: 3, xpValue: 16,
    state: Math.random() < 0.65 ? 'sleeping' : 'wandering',
    lastSeenX: x, lastSeenY: y, echoX: null, echoY: null, charging: false, hitFlash: 0, sawHeroLastTurn: false,
    visionRange: 6, sleepNoticeDist: 2, hearingRange: 5, lookDx, lookDy, facing,
  };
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

export function rollItemQuality(depth = 1, minQ: ItemQuality = -3): ItemQuality {
  // 7-tier material roll: -3 Bronz, -2 Demir, -1 Çelik, 0 Mitril, +1 Ay Çeliği, +2 Adamantium, +3 Yeşimtaşı
  // Deeper floors slightly shift material rarity odds (WITHOUT inflating item base stats!)
  const d = Math.max(0, Math.min(6, depth - 1));
  const weights: Array<[ItemQuality, number]> = [
    [-3, Math.max(6, 32 - d * 5)],
    [-2, Math.max(10, 30 - d * 3)],
    [-1, 22 + d * 1],
    [0,  11 + d * 3],
    [1,  3.5 + d * 2.5],
    [2,  1.2 + d * 1.4],
    [3,  0.3 + d * 0.6],
  ].filter(([q]) => q >= minQ) as Array<[ItemQuality, number]>;
  const total = weights.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [q, w] of weights) {
    r -= w;
    if (r <= 0) return q;
  }
  return weights[weights.length - 1][0];
}

const METAL_ARMOR_VISUALS = new Set<VisualStyleId>([
  'helm_chain', 'body_chain', 'boots_chain',
  'helm_scale', 'body_scale', 'boots_scale',
  'helm', 'plate', 'steel',
  'helm_bastion', 'body_bastion', 'boots_bastion',
]);

/**
 * Distributes the Set-level +1/+1 per material tier cleanly across the 3 armor slots:
 *   Body (+1 at Demir & Ay Çeliği), Head (+1 at Çelik & Adamantium), Boots (+1 at Mitril & Yeşimtaşı).
 *   -> Full 3-piece set ALWAYS scales by EXACTLY +1/+1 per tier (+0/+0 Bronz .. +6/+6 Yeşimtaşı), matching weapons 1-to-1!
 */
export function getArmorPieceMaterialBonus(kind: 'head' | 'body' | 'boots', quality: ItemQuality): number {
  const step = Math.max(0, quality + 3);
  const slotOffset = kind === 'body' ? 2 : kind === 'head' ? 1 : 0;
  return Math.floor((step + slotOffset) / 3);
}

/**
 * Applies 7-tier Material & Quality (-3 Bronz .. +3 Yeşimtaşı) onto:
 *  - ALL Weapons (+1/+1 damage per material step from Bronz -3)
 *  - ALL 4 Warrior Metal Armor Sets (+1/+1 SET TOTAL per material step distributed Body -> Head -> Boots!)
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
  if (step === 0) return item;
  if (item.dmg !== undefined) {
    item.dmg = Math.max(1, item.dmg + Math.floor(step / 2));
  }
  if (item.prot !== undefined && (item.kind === 'head' || item.kind === 'body' || item.kind === 'boots')) {
    const bonus = getArmorPieceMaterialBonus(item.kind, clampedQ);
    item.prot = Math.max(0, item.prot + bonus);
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

/**
 * Universal 1H vs 2H grip rule:
 *  - Spears (2-tile reach adds handling leverage): weight >= 4 => Two-Handed ('2h'), < 4 => One-Handed ('1h')
 *  - All other melee weapons: weight >= 8 => Two-Handed ('2h'), < 8 => One-Handed ('1h')
 *  - Ranged bows/crossbows use their own dedicated bow-draw animation ('1h' flag not used for melee)
 */
export function computeWeaponGrip(visual: VisualStyleId | null | undefined, weight: number, ranged?: boolean): '1h' | '2h' {
  if (ranged) return '2h';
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
  dmg: number;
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
  spellElement: 'fire' | 'water' | 'earth' | 'air' | 'light' | 'dark';
  name: string;
  spellName: string;
  desc: string;
  dmg: number;
  mpCost: number;
  range: number;
  rarity: 'common' | 'rare' | 'memory';
}

export const SPELLBOOK_CATALOG: SpellbookBlueprint[] = [
  {
    visual: 'tome_fire',
    spellElement: 'fire',
    name: 'Köz Kitabı',
    spellName: 'Alev Oku',
    desc: 'Ateş büyüsü fırlatır; çim/ahşap kapıyı tutuşturur, buzu eritip buhar çıkarır ve hedefi yakar.',
    dmg: 6, mpCost: 4, range: 5, rarity: 'common',
  },
  {
    visual: 'tome_water',
    spellElement: 'water',
    name: 'Buzul Kitabı',
    spellName: 'Ayaz İğnesi',
    desc: 'Hedefi üşütür; sudaki veya üşümüş hedefi dondurur. Suyu/kapıyı dondurur, ateşi söndürür.',
    dmg: 5, mpCost: 4, range: 5, rarity: 'common',
  },
  {
    visual: 'tome_earth',
    spellElement: 'earth',
    name: 'Kaya Kitabı',
    spellName: 'Taş Kapanı',
    desc: 'Yerden sivri kaya fışkırtır; hedefi 1 tur sersemletir, ağır şarjı bozar ve buz kapıyı tek vuruşta kırar.',
    dmg: 7, mpCost: 5, range: 4, rarity: 'rare',
  },
  {
    visual: 'tome_air',
    spellElement: 'air',
    name: 'Rüzgar Kitabı',
    spellName: 'Hava Darbesi',
    desc: 'Düşük mana ile hedefi 2 kare geriye savurur; duvara çarparsa +3 hasar alır, tuzak ve alevleri tetikler.',
    dmg: 4, mpCost: 3, range: 5, rarity: 'common',
  },
  {
    visual: 'tome_light',
    spellElement: 'light',
    name: 'Işık Kitabı',
    spellName: 'Şafak Mühürü',
    desc: 'Ölümsüz ve gölge düşmanlara +%50 hasar verir; 3×3 alanı aydınlatarak gizli tuzak ve kapıları açığa çıkarır.',
    dmg: 5, mpCost: 5, range: 4, rarity: 'rare',
  },
  {
    visual: 'tome_dark',
    spellElement: 'dark',
    name: 'Gölge Kitabı',
    spellName: 'Ruh Sömürüsü',
    desc: 'Karanlık büyüyle hedefi yıpratır ve verilen hasarın %50\'sini (en az +2) Can olarak emer.',
    dmg: 6, mpCost: 6, range: 4, rarity: 'memory',
  },
];

export function createSpellbookItem(id: number, element: SpellbookBlueprint['spellElement']): Item {
  const bp = SPELLBOOK_CATALOG.find((s) => s.spellElement === element) ?? SPELLBOOK_CATALOG[0];
  return {
    id,
    kind: 'spellbook',
    visual: bp.visual,
    name: bp.name,
    spellName: bp.spellName,
    spellElement: bp.spellElement,
    desc: bp.desc,
    power: bp.mpCost,
    dmg: bp.dmg,
    mpCost: bp.mpCost,
    range: bp.range,
    rarity: bp.rarity,
  };
}

export const WEAPON_CATALOG: WeaponBlueprint[] = [
  // Kılıçlar — Dengeli ve güvenilir
  { visual: 'runeblade', name: 'Kısa Kılıç', desc: 'Hafif ve dengeli tek el kılıç.', dmgType: 'slash', dmg: 4, weight: 4, minQuality: -3, rarity: 'common' },
  { visual: 'sword_curved', name: 'Eğri Kılıç', desc: 'Yüksek kritik şanslı kavisli tek el kılıç.', dmgType: 'slash', dmg: 5, weight: 4, bonusCritChance: 10, minQuality: -3, rarity: 'common' },
  { visual: 'greatsword', name: 'Şövalye Kılıcı', desc: 'Güçlü ve keskin şövalye kılıcı.', dmgType: 'slash', dmg: 6, weight: 6, minQuality: -1, rarity: 'rare' },
  { visual: 'sword_special', name: 'Ay Hilali Kılıcı', desc: 'Geniş savurmalı çift el hilal kılıç; yanındaki düşmanlara da vurur.', dmgType: 'slash', dmg: 8, weight: 8, weaponTrait: 'cleave', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Mızraklar — 2 kare menzil (RF3 Polearm!)
  { visual: 'spear', name: 'Avcı Mızrağı', desc: '2 kare menzilli hafif mızrak.', dmgType: 'pierce', dmg: 4, weight: 3, range: 2, minQuality: -3, rarity: 'common' },
  { visual: 'trident', name: 'Üç Dişli Zıpkın', desc: '2 kare menzilli sağlam zıpkın.', dmgType: 'pierce', dmg: 5, weight: 4, range: 2, minQuality: -2, rarity: 'rare' },
  { visual: 'halberd', name: 'Savaş Kargısı', desc: '2 kare menzilli ağır çift el kargı.', dmgType: 'pierce', dmg: 6, weight: 5, range: 2, minQuality: -1, rarity: 'rare' },
  { visual: 'dragon_lance', name: 'Ejder Mızrağı', desc: '2 kare menzilli ve zırh delen seçkin mızrak.', dmgType: 'pierce', dmg: 7, weight: 6, range: 2, weaponTrait: 'pierce_armor', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Baltalar — Savurma (Cleave): yanındaki düşmanlara da hasar verir!
  { visual: 'axe', name: 'Savaş Baltası', desc: 'Savurma: vurduğunda bitişik düşmanlara da hasar verir.', dmgType: 'slash', dmg: 5, weight: 5, weaponTrait: 'cleave', minQuality: -3, rarity: 'rare' },
  { visual: 'cleaver_axe', name: 'Ağır Nacak', desc: 'Savurma: ağır ve güvenilir kesme baltası.', dmgType: 'slash', dmg: 6, weight: 6, weaponTrait: 'cleave', minQuality: -2, rarity: 'rare' },
  { visual: 'battleaxe_double', name: 'Çift Ağızlı Balta', desc: 'Savurma: iki yüzü keskin dev çift el savaş baltası.', dmgType: 'slash', dmg: 8, weight: 9, weaponTrait: 'cleave', minQuality: -1, rarity: 'rare' },
  { visual: 'executioner_axe', name: 'Cellat Baltası', desc: 'Savurma: oyunun en ağır ve yıkıcı çift el baltası.', dmgType: 'slash', dmg: 10, weight: 11, weaponTrait: 'cleave', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Topuzlar & Çekiçler — Geri İtme (Knockback): duvara çarparsa +3 hasar & Sersemletme!
  { visual: 'mace', name: 'Savaş Topuzu', desc: 'Geri İtme: düşmanı savurur; duvara çarparsa +3 hasar ve sersemletme.', dmgType: 'crush', dmg: 5, weight: 5, weaponTrait: 'knockback', minQuality: -3, rarity: 'rare' },
  { visual: 'spiked_maul', name: 'Dikenli Balyoz', desc: 'Geri İtme: ağır çift el balyoz; duvara çarpa çarpa ezer.', dmgType: 'crush', dmg: 7, weight: 8, weaponTrait: 'knockback', minQuality: -2, rarity: 'rare' },
  { visual: 'flail', name: 'Zincirli Gürz', desc: 'Geri İtme: güçlü tek el zincirli gürz.', dmgType: 'crush', dmg: 7, weight: 7, weaponTrait: 'knockback', minQuality: -1, rarity: 'rare' },
  { visual: 'warhammer', name: 'Savaş Çekici', desc: 'Geri İtme: zırh kıran dev çift el savaş çekici.', dmgType: 'crush', dmg: 9, weight: 10, weaponTrait: 'knockback', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Bıçaklar — Suikast (Backstab): +Gizlilik & kritiklere +%50 ekstra hasar!
  { visual: 'dagger', name: 'Avcı Hançeri', desc: 'Suikast: +1 Gizlilik ve kritik vuruşlarda +%50 ek hasar.', dmgType: 'pierce', dmg: 3, weight: 2, weaponTrait: 'backstab', bonusStealth: 1, minQuality: -3, rarity: 'common' },
  { visual: 'dagger_stiletto', name: 'Stiletto', desc: 'Zırh Delme: düşmanın Koruma değerini tamamen yok sayar.', dmgType: 'pierce', dmg: 4, weight: 2, weaponTrait: 'pierce_armor', minQuality: -2, rarity: 'rare' },
  { visual: 'dagger_assassin', name: 'Suikastçı Hançeri', desc: 'Suikast: +1 Gizlilik ve yıkıcı sürpriz/dengesiz zemin kritikleri.', dmgType: 'pierce', dmg: 5, weight: 3, weaponTrait: 'backstab', bonusStealth: 1, minQuality: -1, rarity: 'rare' },
  { visual: 'dagger_kris', name: 'Kıvrık Kris', desc: 'Suikast: +2 Gizlilik ve ölümcül kritik bonusu.', dmgType: 'pierce', dmg: 6, weight: 4, weaponTrait: 'backstab', bonusStealth: 2, minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Yumruk Silahları — Zırh Delme (Armor Piercing) & Hafif Dövüş
  { visual: 'fist_knuckle', name: 'Savaş Muştası', desc: 'Zırh Delme: düşmanın Korumasını yok sayan hafif muşta.', dmgType: 'crush', dmg: 4, weight: 3, weaponTrait: 'pierce_armor', minQuality: -3, rarity: 'common' },
  { visual: 'fist_claw', name: 'Dikenli Pençe', desc: 'Zırh Delme: iki elde yüksek kritik şanslı keskin pençe.', dmgType: 'crush', dmg: 6, weight: 8, weaponTrait: 'pierce_armor', bonusCritChance: 10, minQuality: -2, rarity: 'rare' },
  { visual: 'fist_cestus', name: 'Zırhlı Cestus', desc: 'Zırh Delme: perçinli ağır savaş eldiveni.', dmgType: 'crush', dmg: 6, weight: 6, weaponTrait: 'pierce_armor', minQuality: -1, rarity: 'rare' },
  { visual: 'fist_titan', name: 'Titan Yumruğu', desc: 'Geri İtme: iki ele takılan dev zırhlı savaş yumruğu.', dmgType: 'crush', dmg: 8, weight: 9, weaponTrait: 'knockback', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Yaylar & Arbaletler — DEX (Çeviklik) ile ölçeklenir
  { visual: 'bow', name: 'Avcı Yayı', desc: 'Çeviklikle güçlenen menzilli yay.', dmgType: 'pierce', dmg: 4, weight: 3, ranged: true, range: 4, minQuality: -3, rarity: 'rare' },
  { visual: 'bone_bow', name: 'Kemik Yay', desc: 'Çeviklikle güçlenen keskin kemik yay.', dmgType: 'pierce', dmg: 5, weight: 3, ranged: true, range: 4, minQuality: -2, rarity: 'rare' },
  { visual: 'longbow', name: 'Uzun Yay', desc: '5 kare uzun menzilli savaş yayı.', dmgType: 'pierce', dmg: 6, weight: 4, ranged: true, range: 5, minQuality: -1, rarity: 'rare' },
  { visual: 'crossbow', name: 'Arbalet', desc: 'Zırh Delme: düşman korumasını delen mekanik arbalet.', dmgType: 'pierce', dmg: 7, weight: 5, ranged: true, range: 4, weaponTrait: 'pierce_armor', minQuality: 1, isSpecial: true, rarity: 'memory' },
  // Asalar — INT (Zeka) ile ölçeklenir + Yakında +Mana yeniler!
  { visual: 'staff', name: 'Çırak Asası', desc: 'Zeka ile hasar vurur. Yakın vuruşta +1 Mana yeniler.', dmgType: 'crush', dmg: 3, weight: 3, weaponTrait: 'staff_int', minQuality: -3, bonusInt: 1, manaOnHit: 1, rarity: 'common' },
  { visual: 'staff_rune', name: 'Rünlü Asa', desc: 'Zeka ile hasar vurur, büyü gücünü artırır. Yakında +2 Mana.', dmgType: 'crush', dmg: 4, weight: 4, weaponTrait: 'staff_int', minQuality: -1, bonusInt: 2, bonusMagicPowerPct: 10, manaOnHit: 2, rarity: 'rare' },
  { visual: 'staff_astral', name: 'Yıldız Asası', desc: 'Zeka ile hasar vurur ve büyülerin Mana bedelini -1 azaltır.', dmgType: 'crush', dmg: 5, weight: 4, weaponTrait: 'staff_int', minQuality: 1, isSpecial: true, bonusInt: 3, bonusMagicPowerPct: 15, manaOnHit: 2, spellMpDiscount: 1, rarity: 'memory' },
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
  // Hafif 1: Örme Zincir Seti (Toplam 5 Koruma · 8 Yük)
  { setId: 'chain', kind: 'head', visual: 'helm_chain', name: 'Zincir Miğfer', desc: 'Hafif Örme Zincir başlığı.', prot: 1, weight: 2, minQuality: -3, rarity: 'common' },
  { setId: 'chain', kind: 'body', visual: 'body_chain', name: 'Zincir Zırh', desc: 'Hafif ve dengeli Örme Zincir gövdesi.', prot: 3, weight: 4, minQuality: -3, rarity: 'common' },
  { setId: 'chain', kind: 'boots', visual: 'boots_chain', name: 'Zincir Çizme', desc: 'Hafif Örme Zincir çizmesi.', prot: 1, weight: 2, minQuality: -3, rarity: 'common' },
  // Hafif 2: Pullu Öncü Seti (Toplam 6 Koruma · 7 Yük)
  { setId: 'scale', kind: 'head', visual: 'helm_scale', name: 'Pullu Öncü Miğferi', desc: 'Çok hafif ve dayanıklı pullu başlık.', prot: 2, weight: 1, minQuality: -1, rarity: 'rare' },
  { setId: 'scale', kind: 'body', visual: 'body_scale', name: 'Pullu Brigandin', desc: 'Hafif yükte sağlam pullu gövde zırhı.', prot: 3, weight: 5, minQuality: -1, rarity: 'rare' },
  { setId: 'scale', kind: 'boots', visual: 'boots_scale', name: 'Pullu Öncü Çizmesi', desc: 'Çok hafif pullu çizme.', prot: 1, weight: 1, minQuality: -1, rarity: 'rare' },
  // Ağır 1: Şövalye Plaka Seti (Toplam 9 Koruma · 14 Yük)
  { setId: 'plate', kind: 'head', visual: 'helm', name: 'Şövalye Miğferi', desc: 'Ağır tam kapalı şövalye miğferi.', prot: 2, weight: 4, minQuality: -2, rarity: 'rare' },
  { setId: 'plate', kind: 'body', visual: 'plate', name: 'Şövalye Plakası', desc: 'Yüksek korumalı klasik ağır plaka zırh.', prot: 5, weight: 6, minQuality: -2, rarity: 'rare' },
  { setId: 'plate', kind: 'boots', visual: 'steel', name: 'Şövalye Çizmesi', desc: 'Ağır zırhlı sabaton çizme.', prot: 2, weight: 4, minQuality: -2, rarity: 'rare' },
  // Ağır 2: Kale Muhafızı Seti (Toplam 11 Koruma · 10 Yük)
  { setId: 'bastion', kind: 'head', visual: 'helm_bastion', name: 'Kale Muhafızı Miğferi', desc: 'Seçkin ağır burç miğferi.', prot: 3, weight: 3, minQuality: 1, isSpecial: true, rarity: 'memory' },
  { setId: 'bastion', kind: 'body', visual: 'body_bastion', name: 'Kale Burç Zırhı', desc: 'Kompakt ama aşılmaz kale gövde zırhı.', prot: 5, weight: 4, minQuality: 1, isSpecial: true, rarity: 'memory' },
  { setId: 'bastion', kind: 'boots', visual: 'boots_bastion', name: 'Kale Muhafızı Çizmesi', desc: 'Seçkin kale çizmesi.', prot: 3, weight: 3, minQuality: 1, isSpecial: true, rarity: 'memory' },
];

export const THEME_ARMOR_CATALOG: Array<Omit<Item, 'id'>> = [
  // Gezgin Seti (Hafif · % Kaçınma · Toplam 4 Yük)
  { kind: 'head', visual: 'hood', name: 'Gezgin Kapüşonu', desc: 'Hafif keşifçi başlığı.', power: 1, prot: 1, weight: 1, bonusEvade: 4, rarity: 'common' },
  { kind: 'body', visual: 'tunic', name: 'Gezgin Pelerini', desc: 'Hafif deri-kumaş yolculuk pelerini.', power: 1, prot: 2, weight: 2, bonusEvade: 6, rarity: 'common' },
  { kind: 'boots', visual: 'leather', name: 'Gezgin Çizmesi', desc: 'Hafif yumuşak deri çizme.', power: 1, prot: 1, weight: 1, bonusEvade: 4, rarity: 'common' },
  // Yıldız Seti (Büyücü · +Zeka -> +4 Mana & +%5 Büyü Gücü · Toplam 4 Yük)
  { kind: 'head', visual: 'wizard', name: 'Yıldız Şapkası', desc: 'Takımyıldız işlemeli sivri büyücü şapkası.', power: 1, prot: 1, weight: 1, bonusInt: 1, rarity: 'rare' },
  { kind: 'body', visual: 'body_star', name: 'Yıldız Pelerini', desc: 'Derin lacivert kozmik büyücü pelerini.', power: 2, prot: 1, weight: 2, bonusInt: 2, bonusMagicPowerPct: 10, rarity: 'rare' },
  { kind: 'boots', visual: 'boots_star', name: 'Yıldız Çizmesi', desc: 'Altın yıldız tokalı kadife çizme.', power: 1, prot: 1, weight: 1, bonusInt: 1, rarity: 'rare' },
  // Kızıl Cübbe Seti (Elemental Direnç · Toplam 5 Yük)
  { kind: 'head', visual: 'head_robe', name: 'Alev Başlığı', desc: 'Altın nakışlı kızıl tören başlığı.', power: 1, prot: 1, weight: 1, resistFire: 20, rarity: 'rare' },
  { kind: 'body', visual: 'robe', name: 'Kızıl Alev Cübbesi', desc: 'Yakut kırmızısı altın şeritli elemental cübbe.', power: 2, prot: 2, weight: 2, resistFire: 25, resistWater: 20, rarity: 'rare' },
  { kind: 'boots', visual: 'crimson', name: 'Kızıl Cübbe Çizmesi', desc: 'Altın kenarlı kızıl koruma çizmesi.', power: 1, prot: 1, weight: 2, resistEarth: 20, resistAir: 20, rarity: 'rare' },
  // Gece Seti (Suikastçı / Sürpriz Saldırı · +Gizlilik · Toplam 5 Yük)
  { kind: 'head', visual: 'crown', name: 'Gece Maskesi', desc: 'Koyu hilalli sessiz gölge başlığı.', power: 2, prot: 1, weight: 1, bonusStealth: 1, isSpecial: true, rarity: 'memory' },
  { kind: 'body', visual: 'shadow', name: 'Gece Zırhı', desc: 'Koyu mor gölge derisi sessiz suikastçı zırhı.', power: 2, prot: 2, weight: 3, bonusStealth: 2, isSpecial: true, rarity: 'memory' },
  { kind: 'boots', visual: 'rune', name: 'Gece Çizmesi', desc: 'Gümüş tokalı sessiz gölge çizmesi.', power: 2, prot: 1, weight: 1, bonusStealth: 1, isSpecial: true, rarity: 'memory' },
  // Gündüz Seti (Büyü Koruması / Melez · +% Büyü Koruması · Toplam 7 Yük)
  { kind: 'head', visual: 'head_day', name: 'Gündüz Tacı', desc: 'Fildişi ve güneş altını şafak tacı.', power: 2, prot: 2, weight: 2, bonusProtection: 12, isSpecial: true, rarity: 'memory' },
  { kind: 'body', visual: 'body_day', name: 'Gündüz Zırhı', desc: 'Fildişi ve parlak güneş işlemeli şafak zırhı.', power: 2, prot: 3, weight: 3, bonusProtection: 18, isSpecial: true, rarity: 'memory' },
  { kind: 'boots', visual: 'boots_day', name: 'Gündüz Çizmesi', desc: 'Kanatlı altın şafak çizmesi.', power: 2, prot: 2, weight: 2, bonusProtection: 12, isSpecial: true, rarity: 'memory' },
];

export const TRINKET_CATALOG: Array<Omit<Item, 'id'>> = [
  { kind: 'trinket', visual: 'ring_atk', name: 'Güç Yüzüğü', desc: 'Taşıma kapasitesi, can ve yakın hasarı artırır.', power: 1, bonusStr: 1, rarity: 'rare' },
  { kind: 'trinket', visual: 'amulet_def', name: 'Koruma Kolyesi', desc: 'Büyü saldırılarının tutma ihtimalini azaltır.', power: 1, bonusProtection: 15, rarity: 'rare' },
  { kind: 'trinket', visual: 'ring_crit', name: 'Keskinlik Yüzüğü', desc: 'Kritik vuruş ihtimalini artırır.', power: 1, bonusCritChance: 10, isSpecial: true, rarity: 'memory' },
  { kind: 'trinket', visual: 'amulet_fire', name: 'Ateş Tılsımı', desc: 'Ateş büyülerine ve yanmaya karşı güçlü koruma.', power: 1, resistFire: 25, rarity: 'rare' },
  { kind: 'trinket', visual: 'ring_hp', name: 'Akıntı Yüzüğü', desc: 'Çevik sıyrılma ve kaçınma şansı verir.', power: 1, bonusEvade: 8, rarity: 'rare' },
];

export function rollRandomLoot(depth: number, id: number, forcedQuality?: ItemQuality): Item {
  const roll = Math.random();
  const q = forcedQuality ?? rollItemQuality(depth);

  // Weapons — Clean RF3 single damage + tactical weapon traits!
  if (roll < 0.30) {
    const eligible = WEAPON_CATALOG.filter((it) => it.minQuality <= q);
    const bp = pick(eligible.length ? eligible : WEAPON_CATALOG);
    const effQ = Math.max(q, bp.minQuality) as ItemQuality;
    const item: Item = {
      id,
      kind: 'weapon',
      visual: bp.visual,
      name: bp.name,
      desc: bp.desc,
      power: bp.dmg,
      dmg: bp.dmg,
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
    return applyQualityToItem(item, effQ);
  }

  const buildMetalArmorPiece = (bp: MetalArmorBlueprint): Item => {
    const effQ = Math.max(q, bp.minQuality) as ItemQuality;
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
      isSpecial: bp.isSpecial,
      rarity: bp.rarity,
    }, effQ);
  };

  // Headgear: 4 Metal Warrior sets + 5 Original Theme sets
  if (roll < 0.45) {
    if (Math.random() < 0.56) {
      const metalHeads = METAL_ARMOR_CATALOG.filter((m) => m.kind === 'head');
      const elig = metalHeads.filter((m) => m.minQuality <= q);
      return buildMetalArmorPiece(pick(elig.length ? elig : metalHeads));
    }
    const themeHeads = THEME_ARMOR_CATALOG.filter((t) => t.kind === 'head');
    return { id, ...pick(themeHeads) };
  }

  // Body armor: 4 Metal Warrior sets + 5 Original Theme sets
  if (roll < 0.60) {
    if (Math.random() < 0.56) {
      const metalBodies = METAL_ARMOR_CATALOG.filter((m) => m.kind === 'body');
      const elig = metalBodies.filter((m) => m.minQuality <= q);
      return buildMetalArmorPiece(pick(elig.length ? elig : metalBodies));
    }
    const themeBodies = THEME_ARMOR_CATALOG.filter((t) => t.kind === 'body');
    return { id, ...pick(themeBodies) };
  }

  // Boots: 4 Metal Warrior sets + 5 Original Theme sets
  if (roll < 0.75) {
    if (Math.random() < 0.56) {
      const metalBoots = METAL_ARMOR_CATALOG.filter((m) => m.kind === 'boots');
      const elig = metalBoots.filter((m) => m.minQuality <= q);
      return buildMetalArmorPiece(pick(elig.length ? elig : metalBoots));
    }
    const themeBoots = THEME_ARMOR_CATALOG.filter((t) => t.kind === 'boots');
    return { id, ...pick(themeBoots) };
  }

  // Note: Whetstones NEVER drop from general loot — ONLY inside Forge Rooms!

  // Trinkets (build-shaping spice: 0 weight, fits Trinket or Artifact slots!)
  if (roll < 0.84) {
    return { id, ...pick(TRINKET_CATALOG) };
  }

  // Elemental Spellbooks (6 Elements: permanent reusable grimoires scaling with INT!)
  if (roll < 0.93) {
    const bp = pick(SPELLBOOK_CATALOG);
    return createSpellbookItem(id, bp.spellElement);
  }

  // Artifacts (pure active ability only — unique relic materials!)
  const artifacts: Array<Omit<Item, 'id'>> = [
    { kind: 'artifact', visual: 'art_cloak', name: 'Gölge Pelerini', desc: 'Aktif: 3 tur görünmezlik (düşmanlar görmez).', power: 3, charge: 1, maxCharge: 1, material: 'shadowweave', isSpecial: true, rarity: 'memory' },
    { kind: 'artifact', visual: 'art_chalice', name: 'Kan Kadehi', desc: 'Aktif: Anında +14 Can yeniler.', power: 14, charge: 1, maxCharge: 1, material: 'blood_gold', isSpecial: true, rarity: 'memory' },
    { kind: 'artifact', visual: 'art_lantern', name: 'Parlak Fener', desc: 'Aktif: 14 tur boyunca +3 Görüş menzili verir.', power: 14, charge: 1, maxCharge: 1, material: 'sun_brass', isSpecial: true, rarity: 'memory' },
  ];
  return { id, ...pick(artifacts) };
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

export function createChestItem(
  id: number,
  tier: ChestTier,
  x: number,
  y: number,
  depth: number,
  keyGuaranteedQuality = false
): Item {
  if (tier === 'diamond') {
    return {
      id, kind: 'chest', visual: 'chest_diamond', chestTier: 'diamond',
      name: 'Elmas Sandık',
      desc: 'Elmas Anahtar ile açılır. Çok değerli ganimet barındırır.',
      x, y, power: depth + 2, keyGuaranteedQuality, rarity: 'memory',
    };
  }
  if (tier === 'gold') {
    return {
      id, kind: 'chest', visual: 'chest_gold', chestTier: 'gold',
      name: 'Altın Sandık',
      desc: 'Altın Anahtar ile açılır. Değerli ganimet barındırır.',
      x, y, power: depth + 1, keyGuaranteedQuality, rarity: 'rare',
    };
  }
  return {
    id, kind: 'chest', visual: 'chest', chestTier: 'normal',
    name: 'Demir Sandık',
    desc: 'İçinde ekipman veya ganimet var.',
    x, y, power: depth, rarity: 'common',
  };
}

export function rollGuaranteedQualityOrArtifact(depth: number, id: number): Item {
  // Hard-difficulty absent-key chests: GUARANTEED Mitril (0) or higher (+1..+3) gear OR Artifact!
  if (Math.random() < 0.35) {
    const arts: Array<Omit<Item, 'id'>> = [
      { kind: 'artifact', visual: 'art_cloak', name: 'Gölge Pelerini', desc: 'Aktif: 3 tur görünmezlik (düşmanlar görmez).', power: 3, charge: 1, maxCharge: 1, material: 'shadowweave', isSpecial: true, rarity: 'memory' },
      { kind: 'artifact', visual: 'art_lantern', name: 'Parlak Fener', desc: 'Aktif: 14 tur boyunca +3 Görüş menzili verir.', power: 14, charge: 1, maxCharge: 1, material: 'sun_brass', isSpecial: true, rarity: 'memory' },
      { kind: 'artifact', visual: 'art_chalice', name: 'Kan Kadehi', desc: 'Aktif: Anında +14 Can yeniler.', power: 14, charge: 1, maxCharge: 1, material: 'blood_gold', isSpecial: true, rarity: 'memory' },
    ];
    return applyQualityToItem({ id, ...pick(arts) }, 0);
  }
  const q = rollItemQuality(depth + 2, 0); // Guaranteed Mitril (0) .. Yeşimtaşı (+3)!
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

export function generateFloor(
  depth: number,
  startEntityId: number,
  activePotionColors: PotionColorId[] = ['red', 'blue'],
  difficulty: GameDifficulty = 'normal'
): GeneratedFloorData {
  const profile = getFloorProfile(depth);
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
  for (let tries = 0; tries < 360 && rooms.length < targetRooms; tries++) {
    // Rich architectural variety: wide horizontal halls, tall vertical chambers, & balanced rectangles (no repetitive squares!)
    let rw: number, rh: number;
    const shapeMode = rooms.length % 3;
    if (rooms.length === 0) {
      rw = randInt(5, 6); rh = randInt(5, 6);
    } else if (shapeMode === 1) {
      // Wide horizontal hall
      rw = randInt(7, 9); rh = randInt(5, 6);
    } else if (shapeMode === 2) {
      // Tall vertical hall
      rw = randInt(5, 6); rh = randInt(7, 9);
    } else {
      // Varied medium rectangle
      rw = randInt(5, 7); rh = randInt(5, 7);
    }
    const rx = randInt(2, width - rw - 3);
    const ry = randInt(2, height - rh - 3);

    // Generous 3-tile spacing between room interiors prevents cramped double-door sandwiches!
    let overlaps = false;
    for (const r of rooms) {
      if (rx <= r.x + r.w + 2 && rx + rw + 2 >= r.x && ry <= r.y + r.h + 2 && ry + rh + 2 >= r.y) {
        overlaps = true;
        break;
      }
    }
    if (!overlaps) {
      rooms.push({
        id: rooms.length + 1,
        x: rx, y: ry, w: rw, h: rh,
        cx: rx + ((rw / 2) | 0), cy: ry + ((rh / 2) | 0),
        roomType: 'standard',
        entered: false,
      });
    }
  }

  if (rooms.length < 2) {
    rooms.push({ id: 1, x: 3, y: 3, w: 6, h: 6, cx: 6, cy: 6, roomType: 'start', entered: true });
    rooms.push({ id: 2, x: 16, y: 16, w: 6, h: 6, cx: 19, cy: 19, roomType: 'exit', entered: false });
  }

  rooms[0].roomType = 'start';
  rooms[0].entered = true;
  let exitIdx = rooms.length - 1;
  let bestDist = -1;
  for (let i = 1; i < rooms.length; i++) {
    const d = Math.hypot(rooms[i].cx - rooms[0].cx, rooms[i].cy - rooms[0].cy);
    if (d > bestDist) { bestDist = d; exitIdx = i; }
  }
  rooms[exitIdx].roomType = 'exit';

  // Controlled-Random Room Assignment Planner (enforces depth quotas & caps!)
  assignControlledRoomMechanics(rooms, depth, profile);

  for (const r of rooms) {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) setTile(x, y, Tile.Floor);
    }
  }

  const carveCorridor = (ax: number, ay: number, bx: number, by: number) => {
    let x = ax, y = ay;
    if (Math.random() < 0.5) {
      while (x !== bx) { if (getTile(x, y) === Tile.Void) setTile(x, y, Tile.Floor); x += x < bx ? 1 : -1; }
      while (y !== by) { if (getTile(x, y) === Tile.Void) setTile(x, y, Tile.Floor); y += y < by ? 1 : -1; }
    } else {
      while (y !== by) { if (getTile(x, y) === Tile.Void) setTile(x, y, Tile.Floor); y += y < by ? 1 : -1; }
      while (x !== bx) { if (getTile(x, y) === Tile.Void) setTile(x, y, Tile.Floor); x += x < bx ? 1 : -1; }
    }
  };

  // Prim's Minimum Spanning Tree connects nearest neighbor rooms cleanly (no tangled parallel double corridors!)
  const connected = new Set<number>([0]);
  const edges = new Set<string>();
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
    edges.add(`${Math.min(bestA, bestB)}-${Math.max(bestA, bestB)}`);
    carveCorridor(rooms[bestA].cx, rooms[bestA].cy, rooms[bestB].cx, rooms[bestB].cy);
  }

  // Add at most 1 clean tactical loop between the closest unconnected room pair (avoids dead-end tedium)
  if (rooms.length >= 4) {
    let loopA = -1, loopB = -1, loopD = Infinity;
    for (let a = 0; a < rooms.length; a++) {
      for (let b = a + 1; b < rooms.length; b++) {
        if (edges.has(`${a}-${b}`)) continue;
        const d = Math.abs(rooms[a].cx - rooms[b].cx) + Math.abs(rooms[a].cy - rooms[b].cy);
        if (d < loopD && d <= 16) { loopD = d; loopA = a; loopB = b; }
      }
    }
    if (loopA !== -1 && loopB !== -1) {
      carveCorridor(rooms[loopA].cx, rooms[loopA].cy, rooms[loopB].cx, rooms[loopB].cy);
    }
  }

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

  // Strict Anti-Double-Door placement: never place doors adjacent OR within 2 tiles of another door!
  const hasNearbyDoor = (dx0: number, dy0: number): boolean => {
    for (let oy = -2; oy <= 2; oy++) {
      for (let ox = -2; ox <= 2; ox++) {
        if (Math.abs(ox) + Math.abs(oy) > 2) continue;
        if (getTile(dx0 + ox, dy0 + oy) === Tile.DoorClosed) return true;
      }
    }
    return false;
  };
  const tryPlaceDoor = (x: number, y: number, horiz: boolean) => {
    if (getTile(x, y) !== Tile.Floor) return;
    if (hasNearbyDoor(x, y)) return;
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

  for (const r of rooms) {
    for (let x = r.x; x < r.x + r.w; x++) {
      tryPlaceDoor(x, r.y - 1, true);
      tryPlaceDoor(x, r.y + r.h, true);
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      tryPlaceDoor(r.x - 1, y, false);
      tryPlaceDoor(r.x + r.w, y, false);
    }
  }

  const torches: { x: number; y: number }[] = [];
  const moonShafts: { x: number; y: number }[] = [];
  const sewerDrains: { x: number; y: number }[] = [];

  for (const r of rooms) {
    const tx1 = r.x + 1, tx2 = r.x + r.w - 2;
    if (getTile(tx1, r.y - 1) === Tile.Wall) torches.push({ x: tx1, y: r.y - 1 });
    if (r.w >= 5 && tx2 !== tx1 && getTile(tx2, r.y - 1) === Tile.Wall) torches.push({ x: tx2, y: r.y - 1 });
    if (r.roomType === 'start' || r.roomType === 'forge' || Math.random() < 0.35) {
      moonShafts.push({ x: r.cx, y: r.cy });
    }
    decorateRoomTiles(r, getTile, setTile, sewerDrains);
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
      // Start small water seepage pools inside corridors (~14% seed spreading 1-2 tiles along corridor!)
      if (Math.random() < 0.14) {
        setTile(x, y, Tile.Water);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy;
          if (getTile(nx, ny) === Tile.Floor && !isInsideAnyRoom(nx, ny) && Math.random() < 0.55) {
            setTile(nx, ny, Tile.Water);
          }
        }
      } else if (Math.random() < 0.06) {
        setTile(x, y, Tile.Grass);
      }
    }
  }

  const startRoom = rooms[0];
  const exitRoom = rooms[exitIdx];
  const spawnX = startRoom.cx, spawnY = startRoom.cy;
  const stairsX = exitRoom.cx, stairsY = exitRoom.cy;
  setTile(stairsX, stairsY, Tile.StairsDown);

  let nextId = startEntityId;
  const enemies: Enemy[] = [];
  const items: Item[] = [];
  const occupied = new Set<string>([`${spawnX},${spawnY}`, `${stairsX},${stairsY}`]);

  const freeSpotInRoom = (r: RoomRect): { x: number; y: number } | null => {
    for (let tries = 0; tries < 25; tries++) {
      const x = randInt(r.x, r.x + r.w - 1);
      const y = randInt(r.y, r.y + r.h - 1);
      const t = getTile(x, y);
      const key = `${x},${y}`;
      if (!occupied.has(key) && (t === Tile.Floor || t === Tile.ForgeFloor || t === Tile.CarpetRed || t === Tile.Grass || t === Tile.Bridge)) {
        occupied.add(key);
        return { x, y };
      }
    }
    return null;
  };

  // Starter room chest on Floor 1
  if (depth === 1) {
    const s1 = freeSpotInRoom(startRoom);
    if (s1) {
      items.push(createChestItem(nextId++, 'normal', s1.x, s1.y, 1));
    }
  }

  const createEnemy = (kind: EnemyKind, x: number, y: number): Enemy =>
    createEnemyForDepth(kind, depth, nextId++, x, y);

  const lockedChestsOnFloor: Item[] = [];

  // Controlled-Random Enemy Budget across combat-eligible rooms!
  let enemyBudget = randInt(profile.enemyBudgetMin, profile.enemyBudgetMax);
  for (let i = 1; i < rooms.length; i++) {
    const r = rooms[i];
    const def = ROOM_REGISTRY[r.roomType];

    // Room-specific guaranteed center chest (e.g. Trap Vault -> Gold or Diamond locked chest!)
    if (def.guaranteedChest) {
      const key = `${r.cx},${r.cy}`;
      if (!occupied.has(key) && getTile(r.cx, r.cy) === Tile.Floor) {
        occupied.add(key);
        const tier: ChestTier = Math.random() < 0.35 ? 'diamond' : 'gold';
        const ch = createChestItem(nextId++, tier, r.cx, r.cy, depth);
        items.push(ch);
        lockedChestsOnFloor.push(ch);
      }
    }

    if (def.allowEnemies && enemyBudget > 0) {
      const count = Math.min(enemyBudget, 1 + def.enemyBonus);
      for (let e = 0; e < count; e++) {
        const spot = freeSpotInRoom(r);
        if (spot) {
          const kind = r.roomType === 'exit' && e === 0 && depth >= 2 ? 'warden' : pickWeightedEnemy(profile);
          enemies.push(createEnemy(kind, spot.x, spot.y));
          enemyBudget--;
        }
      }
    }

    if (r.roomType === 'forge' || r.roomType === 'armory' || r.roomType === 'duelist_hall' || r.roomType === 'key_vault' || def.guaranteedChest) continue;

    const lootSpot = freeSpotInRoom(r);
    if (lootSpot) {
      const roll = Math.random();
      if (roll < 0.24) {
        const tier: ChestTier = roll < 0.06 ? 'diamond' : roll < 0.14 ? 'gold' : 'normal';
        const ch = createChestItem(nextId++, tier, lootSpot.x, lootSpot.y, depth);
        items.push(ch);
        if (tier !== 'normal') lockedChestsOnFloor.push(ch);
      } else if (roll < 0.44) {
        items.push(createPotionItem(nextId++, pick(activePotionColors), 1, lootSpot.x, lootSpot.y));
      } else if (roll < 0.62) {
        const isRation = Math.random() < 0.58;
        items.push(
          isRation
            ? { id: nextId++, kind: 'food', visual: 'food_ration', name: 'Kuru Tayın', desc: 'Yolculuk erzağı. +45 Tokluk verir.', x: lootSpot.x, y: lootSpot.y, power: 45, qty: 1, rarity: 'common' }
            : { id: nextId++, kind: 'food', visual: 'food_apple', name: 'Zindan Elması', desc: 'Taze meyve. +25 Tokluk ve +2 Can verir.', x: lootSpot.x, y: lootSpot.y, power: 25, qty: 1, rarity: 'common' }
        );
      } else if (roll < 0.76) {
        items.push({ id: nextId++, kind: 'gold', visual: 'gold', name: 'Altın Sikke', desc: 'Zindan altını.', x: lootSpot.x, y: lootSpot.y, power: randInt(10, 24) * depth });
      } else {
        const eq = rollRandomLoot(depth, nextId++);
        eq.x = lootSpot.x;
        eq.y = lootSpot.y;
        items.push(eq);
      }
    }
  }

  const forgeRooms = rooms.filter((r) => r.roomType === 'forge');
  const forgeCount = forgeRooms.length;
  // Determine Forge Quality (1 = Simple/Rough Forge, 2 = Master Ornate Forge)
  const forgeQuality: 1 | 2 = Math.random() < (depth === 1 ? 0.5 : 0.45 + Math.min(0.3, depth * 0.06)) ? 2 : 1;

  // Decorate each Forge Room with its 2 flanking Statues + Optional Secret Alcove + 30% Whetstone Mystery!
  for (const fr of forgeRooms) {
    const makeWhetstone = (): Item => ({
      id: nextId++, kind: 'whetstone', visual: 'whetstone_fine', name: 'Bileme Taşı',
      desc: 'Bir silahın hasarını +1 artırır (en fazla +5).',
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

    // 2. Roll the 30% Whetstone chance & which of the 3 mystery sources holds it!
    const hasWhetstone = Math.random() < 0.30;
    let whetstoneMode: 'none' | 'floor' | 'secret' | 'statue' = 'none';
    if (hasWhetstone) {
      const r = Math.random();
      if (r < 0.34) whetstoneMode = 'floor';
      else if (r < 0.67 && wallCandidates.length > 0) whetstoneMode = 'secret';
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

    // 4. Place floor or secret-alcove Whetstone if rolled!
    if (whetstoneMode === 'secret' && secretSpot) {
      const ws = makeWhetstone();
      ws.x = secretSpot.x;
      ws.y = secretSpot.y;
      items.push(ws);
    } else if (whetstoneMode === 'floor') {
      const fs = freeSpotInRoom(fr);
      if (fs) {
        const ws = makeWhetstone();
        ws.x = fs.x;
        ws.y = fs.y;
        items.push(ws);
      }
    }
  }

  // ARMORY ROOMS (Sağlamlaştırma Odası): Decorated with thematic clickable props (Racks, Crates, Shield Stands)!
  //  - 30% chance one prop hides a portable Armor Reinforcement Kit (Sağlamlaştırma Seti)
  //  - Room-wide Spike Trap trigger (2 turns, 10+10=20 dmg!) is hidden EITHER on one of the props OR on a pressure plate 1 tile next to them!
  const armoryRooms = rooms.filter((r) => r.roomType === 'armory');
  const armoryCharges = armoryRooms.length;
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

  // 3-TIER CHEST & DIFFICULTY-AWARE KEY PLACEMENT!
  if (lockedChestsOnFloor.length === 0) {
    const candidateRoom = rooms.find((r) => r.roomType === 'standard' || r.roomType === 'overgrown_grove' || r.roomType === 'submerged_chamber');
    const spot = candidateRoom ? freeSpotInRoom(candidateRoom) : null;
    if (spot) {
      const tier: ChestTier = Math.random() < 0.35 ? 'diamond' : 'gold';
      const ch = createChestItem(nextId++, tier, spot.x, spot.y, depth);
      items.push(ch);
      lockedChestsOnFloor.push(ch);
    }
  }

  const grassHiddenKeys: Record<string, 'gold' | 'diamond'> = {};
  const allGrassSpots: Array<{ x: number; y: number }> = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (getTile(x, y) === Tile.Grass) allGrassSpots.push({ x, y });
    }
  }

  const keyVaultRooms = rooms.filter((r) => r.roomType === 'key_vault');
  for (const ch of lockedChestsOnFloor) {
    const tier = (ch.chestTier === 'diamond' ? 'diamond' : 'gold') as 'gold' | 'diamond';
    // Easy/Normal: ALWAYS spawn matching key on this floor!
    // Hard: 45% chance NO matching key spawns on this floor -> chest upgrades to GUARANTEED Quality (+1) or Artifact!
    const shouldPlaceKeyOnFloor = difficulty !== 'hard' || Math.random() < 0.55;
    if (!shouldPlaceKeyOnFloor) {
      ch.keyGuaranteedQuality = true;
      continue;
    }

    let placed = false;
    if (keyVaultRooms.length > 0) {
      const kv = keyVaultRooms[0];
      const ks = !occupied.has(`${kv.cx},${kv.cy}`) ? { x: kv.cx, y: kv.cy } : freeSpotInRoom(kv);
      if (ks) {
        occupied.add(`${ks.x},${ks.y}`);
        items.push(createKeyItem(nextId++, tier, ks.x, ks.y));
        placed = true;
      }
    }
    if (!placed && duelistRooms.length > 0 && Math.random() < 0.5) {
      const ds = freeSpotInRoom(duelistRooms[0]);
      if (ds) {
        const dk = createKeyItem(nextId++, tier, ds.x, ds.y);
        dk.belongsToDuelist = true;
        items.push(dk);
        placed = true;
      }
    }
    if (!placed && allGrassSpots.length > 0 && Math.random() < 0.35) {
      const gs = pick(allGrassSpots);
      grassHiddenKeys[`${gs.x},${gs.y}`] = tier;
      placed = true;
    }
    if (!placed) {
      const fallbackRoom = rooms.find((r) => r.roomType === 'standard' || r.roomType === 'duelist_hall' || r.roomType === 'overgrown_grove') ?? rooms[1] ?? rooms[0];
      const fs = freeSpotInRoom(fallbackRoom);
      if (fs) {
        const fk = createKeyItem(nextId++, tier, fs.x, fs.y);
        if (fallbackRoom.roomType === 'duelist_hall') fk.belongsToDuelist = true;
        items.push(fk);
      } else {
        items.push(createKeyItem(nextId++, tier, spawnX, spawnY));
      }
    }
  }

  // Guarantee at least 1 extra elemental Spellbook (water/earth/air/light/dark) on Floor 1 so players can explore element combos early!
  if (depth === 1) {
    const spellRoom = rooms.find((r) => r.roomType === 'standard' || r.roomType === 'pillar_arena' || r.roomType === 'overgrown_grove') ?? rooms[1];
    const sSpot = spellRoom ? freeSpotInRoom(spellRoom) : null;
    if (sSpot) {
      const extraElem = pick(['water', 'earth', 'air', 'light', 'dark'] as const);
      const book = createSpellbookItem(nextId++, extraElem);
      book.x = sSpot.x;
      book.y = sSpot.y;
      items.push(book);
    }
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

  return {
    floor: {
      depth, width, height, tiles, explored, visible,
      torches, moonShafts, stairsX, stairsY, spawnX, spawnY,
      forgeCharges: forgeCount,
      forgeQuality,
      armoryCharges,
      armoryQuality,
      trappedRacks,
      armoryTriggerPlates,
      revealedRacks: [],
      rackKitPos,
      armorySpikes: [],
      grassHiddenKeys,
      profileId: profile.id,
      respawnCounter: 0,
      rooms: roomMetas,
      hazards: [],
      fireWaves: [],
      doorHp: {},
      decals: {},
      sewerDrains,
    },
    enemies,
    items,
    nextId,
  };
}
