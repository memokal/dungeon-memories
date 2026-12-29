import { ItemMaterialId, ItemQuality, MagicElement, Tile } from './types';

export interface ItemMaterialSpec {
  id: ItemMaterialId;
  name: string;
  desc: string;
  quality?: ItemQuality; // -3..+3 for standard 7-tier progression
  tier: number;          // 1..7 for standard materials, 8 for relic artifacts
  isSpecial?: boolean;
  craftGroup: 'metal' | 'gem' | 'cloth' | 'relic';
  /** High-contrast visual shader palette used by weapon/armor renderers (no colored frame needed!) */
  hi: string;
  mid: string;
  dk: string;
  trim: string;
  edge: string;       // Crisp cutting-edge / specular highlight color
  hilt: string;       // Evolving grip / shaft / bow-limb material tone (replaces static brown wood!)
  hiltHi: string;     // Grip wrap / highlight accent along shafts & handles
  tassel: string;     // Material-matched pennant / tassel / fletching accent
  slotBg: string;     // Subtle radial wash color behind icons in inventory & report slots
  badgeColor: string;
}

export const MATERIAL_TIERS: ItemQuality[] = [-3, -2, -1, 0, 1, 2, 3];

/**
 * Centralized 7-Tier Item Material Registry (Future Craft-Ready!):
 *  -3 Bronz · -2 Demir · -1 Çelik · 0 Mitril · +1 Ay Çeliği · +2 Adamantium · +3 Yeşimtaşı
 * Each tier has an unmistakable, high-contrast metallic + hilt finish and subtle slot background wash!
 */
export const ITEM_MATERIALS: Record<ItemMaterialId, ItemMaterialSpec> = {
  bronze: {
    id: 'bronze',
    name: 'Bronz',
    desc: 'Kaba dökülmüş bakır-bronz alaşımı; çabuk körelir.',
    quality: -3,
    tier: 1,
    craftGroup: 'metal',
    hi: '#e8aa6b',
    mid: '#a8632d',
    dk: '#52290e',
    trim: '#6e4526',
    edge: '#ffd4a3',
    hilt: '#87542d',
    hiltHi: '#b07442',
    tassel: '#9e3b2e',
    slotBg: 'rgba(218, 138, 68, 0.16)',
    badgeColor: '#e09a5c',
  },
  iron: {
    id: 'iron',
    name: 'Demir',
    desc: 'Mat koyu dövme demir; dayanıklı ama ağırdır.',
    quality: -2,
    tier: 2,
    craftGroup: 'metal',
    hi: '#858a96',
    mid: '#525661',
    dk: '#272930',
    trim: '#69533a',
    edge: '#aeb4c2',
    hilt: '#543b2c',
    hiltHi: '#785a47',
    tassel: '#8a2b36',
    slotBg: 'rgba(148, 160, 184, 0.16)',
    badgeColor: '#98a0b3',
  },
  steel: {
    id: 'steel',
    name: 'Çelik',
    desc: 'Temiz işlenmiş parlak zindan çeliği.',
    quality: -1,
    tier: 3,
    craftGroup: 'metal',
    hi: '#f2f6ff',
    mid: '#9aa8c4',
    dk: '#4c5770',
    trim: '#d9aa4e',
    edge: '#ffffff',
    hilt: '#3f4759',
    hiltHi: '#74829e',
    tassel: '#c92e4b',
    slotBg: 'rgba(196, 214, 245, 0.18)',
    badgeColor: '#d7e2f7',
  },
  mithril: {
    id: 'mithril',
    name: 'Mitril',
    desc: 'Parlak buz-mavisi gümüş ışıltılı, son derece keskin seçkin maden.',
    quality: 0,
    tier: 4,
    craftGroup: 'metal',
    hi: '#e3fbff',
    mid: '#4cc4f5',
    dk: '#166099',
    trim: '#eef7ff',
    edge: '#ffffff',
    hilt: '#214d73',
    hiltHi: '#59c7f7',
    tassel: '#45d4ff',
    slotBg: 'rgba(76, 206, 255, 0.24)',
    badgeColor: '#66e0ff',
  },
  moonsteel: {
    id: 'moonsteel',
    name: 'Ay Çeliği',
    desc: 'Ay ışığında soğutulmuş derin mor-gümüş kadim alaşım.',
    quality: 1,
    tier: 5,
    craftGroup: 'metal',
    hi: '#f2e0ff',
    mid: '#9b5ef5',
    dk: '#421c8a',
    trim: '#f5cc66',
    edge: '#ffffff',
    hilt: '#3b2166',
    hiltHi: '#9e6bff',
    tassel: '#d99bff',
    slotBg: 'rgba(166, 104, 255, 0.25)',
    badgeColor: '#c394ff',
  },
  adamantium: {
    id: 'adamantium',
    name: 'Adamantium',
    desc: 'Koyu kızıl parıltılı, neredeyse kırılmaz efsanevi maden.',
    quality: 2,
    tier: 6,
    craftGroup: 'metal',
    hi: '#ffc2d1',
    mid: '#d9264e',
    dk: '#540b20',
    trim: '#ffcf5c',
    edge: '#fff0f4',
    hilt: '#521425',
    hiltHi: '#e83862',
    tassel: '#ff5c7c',
    slotBg: 'rgba(242, 62, 104, 0.26)',
    badgeColor: '#ff6b8b',
  },
  jade: {
    id: 'jade',
    name: 'Yeşimtaşı',
    desc: 'Zümrüt-yeşim ışıklı, kusursuz yontulmuş imparatorluk taşı.',
    quality: 3,
    tier: 7,
    craftGroup: 'gem',
    hi: '#c9ffe4',
    mid: '#22c973',
    dk: '#0a5934',
    trim: '#ffe066',
    edge: '#f0fff7',
    hilt: '#144d34',
    hiltHi: '#39db87',
    tassel: '#ffe066',
    slotBg: 'rgba(54, 224, 134, 0.26)',
    badgeColor: '#5ef2a4',
  },
  shadowweave: {
    id: 'shadowweave',
    name: 'Gölge Dokuması',
    desc: 'Işığı emen sessiz karanlık dokuma.',
    tier: 8,
    isSpecial: true,
    craftGroup: 'cloth',
    hi: '#7a68a8',
    mid: '#3e2d6b',
    dk: '#1a122e',
    trim: '#6be4ff',
    edge: '#c4b0ff',
    hilt: '#2a1d4a',
    hiltHi: '#7a5cc4',
    tassel: '#6be4ff',
    slotBg: 'rgba(148, 104, 232, 0.24)',
    badgeColor: '#b68cff',
  },
  blood_gold: {
    id: 'blood_gold',
    name: 'Kan Altını',
    desc: 'Kızıl damarlı kadim altın alaşımı.',
    tier: 8,
    isSpecial: true,
    craftGroup: 'relic',
    hi: '#ffe48a',
    mid: '#d99834',
    dk: '#7a2520',
    trim: '#ff5c78',
    edge: '#fff4c4',
    hilt: '#5c1820',
    hiltHi: '#d9534f',
    tassel: '#ffbe66',
    slotBg: 'rgba(235, 138, 60, 0.24)',
    badgeColor: '#ffbe66',
  },
  sun_brass: {
    id: 'sun_brass',
    name: 'Güneş Pirinci',
    desc: 'Karanlığı yaran parlak dövme pirinç alaşımı.',
    tier: 8,
    isSpecial: true,
    craftGroup: 'relic',
    hi: '#fff5bd',
    mid: '#f0b13a',
    dk: '#875314',
    trim: '#ff9e33',
    edge: '#ffffff',
    hilt: '#734c18',
    hiltHi: '#f0b840',
    tassel: '#fff2a6',
    slotBg: 'rgba(245, 198, 72, 0.24)',
    badgeColor: '#ffe078',
  },
};

export function getQualityMaterial(quality: ItemQuality): ItemMaterialId {
  switch (quality) {
    case -3: return 'bronze';
    case -2: return 'iron';
    case -1: return 'steel';
    case 0: return 'mithril';
    case 1: return 'moonsteel';
    case 2: return 'adamantium';
    case 3: return 'jade';
  }
}

export function getQualityLabel(quality: ItemQuality): string {
  return ITEM_MATERIALS[getQualityMaterial(quality)].name;
}

export function getItemMaterialSpec(material?: ItemMaterialId, quality: ItemQuality = -1): ItemMaterialSpec {
  if (material && ITEM_MATERIALS[material]) return ITEM_MATERIALS[material];
  return ITEM_MATERIALS[getQualityMaterial(quality)];
}

/** Returns a subtle material-tinted radial background wash for item slots (never a harsh loud border!). */
export function getMaterialSlotBg(material?: ItemMaterialId, quality: ItemQuality = -1): string {
  const spec = getItemMaterialSpec(material, quality);
  return `radial-gradient(circle at 50% 48%, ${spec.slotBg} 0%, rgba(10, 13, 21, 0) 80%), linear-gradient(180deg, #0a0d15 0%, #141926 100%)`;
}

export interface RobeElementStyle {
  element: MagicElement;
  name: string;
  headName: string;
  bootsName: string;
  label: string;
  hi: string;
  mid: string;
  dk: string;
  trim: string;
  gem: string;
  stoleDk: string;
  cloakHi: string;
  cloakDk: string;
  glove: string;
  slotBg: string;
  badgeColor: string;
}

export const ROBE_ELEMENTS: MagicElement[] = ['fire', 'water', 'earth', 'air', 'electric', 'light', 'dark'];

export function isRobeSetVisual(visual: string | null | undefined): boolean {
  return visual === 'head_robe' || visual === 'robe' || visual === 'crimson';
}

export const ROBE_ELEMENT_STYLES: Record<MagicElement, RobeElementStyle> = {
  fire: {
    element: 'fire',
    name: 'Kızıl Alev Cübbesi',
    headName: 'Kızıl Alev Başlığı',
    bootsName: 'Kızıl Alev Çizmesi',
    label: 'Ateş',
    hi: '#f04f69',
    mid: '#a61b34',
    dk: '#5e0e1d',
    trim: '#f2be54',
    gem: '#ff982e',
    stoleDk: '#5c1421',
    cloakHi: '#a61c34',
    cloakDk: '#4f0d19',
    glove: '#8c1d32',
    slotBg: 'rgba(240, 79, 105, 0.24)',
    badgeColor: '#ff784f',
  },
  water: {
    element: 'water',
    name: 'Safir Buzul Cübbesi',
    headName: 'Safir Buzul Başlığı',
    bootsName: 'Safir Buzul Çizmesi',
    label: 'Su',
    hi: '#5cc8ff',
    mid: '#1b6ec2',
    dk: '#0c2f63',
    trim: '#c2f4ff',
    gem: '#7ef4ff',
    stoleDk: '#0c2d5e',
    cloakHi: '#1b64b0',
    cloakDk: '#0a2752',
    glove: '#1a5a9e',
    slotBg: 'rgba(77, 200, 255, 0.24)',
    badgeColor: '#4dc8ff',
  },
  earth: {
    element: 'earth',
    name: 'Kehribar Toprak Cübbesi',
    headName: 'Kehribar Toprak Başlığı',
    bootsName: 'Kehribar Toprak Çizmesi',
    label: 'Toprak',
    hi: '#e0a955',
    mid: '#8f5a20',
    dk: '#472a0b',
    trim: '#ffe082',
    gem: '#ffb84d',
    stoleDk: '#4a2b0c',
    cloakHi: '#8a551e',
    cloakDk: '#3d2208',
    glove: '#7a4b1a',
    slotBg: 'rgba(201, 156, 91, 0.24)',
    badgeColor: '#c99c5b',
  },
  air: {
    element: 'air',
    name: 'Turkuaz Fırtına Cübbesi',
    headName: 'Turkuaz Fırtına Başlığı',
    bootsName: 'Turkuaz Fırtına Çizmesi',
    label: 'Hava',
    hi: '#7ef2dc',
    mid: '#1e9987',
    dk: '#0d4a44',
    trim: '#e3fff9',
    gem: '#b5fff0',
    stoleDk: '#0d4741',
    cloakHi: '#1e8c7d',
    cloakDk: '#0b3d38',
    glove: '#19786b',
    slotBg: 'rgba(126, 242, 220, 0.22)',
    badgeColor: '#9bf5d8',
  },
  electric: {
    element: 'electric',
    name: 'Yıldırım Fırtına Cübbesi',
    headName: 'Yıldırım Fırtına Başlığı',
    bootsName: 'Yıldırım Fırtına Çizmesi',
    label: 'Elektrik',
    hi: '#7de6ff',
    mid: '#2358c8',
    dk: '#10205c',
    trim: '#ffe866',
    gem: '#b5f6ff',
    stoleDk: '#0e1d52',
    cloakHi: '#1f4eb5',
    cloakDk: '#0d1a4a',
    glove: '#1c449e',
    slotBg: 'rgba(107, 214, 255, 0.25)',
    badgeColor: '#6be8ff',
  },
  light: {
    element: 'light',
    name: 'Altın Şafak Cübbesi',
    headName: 'Altın Şafak Başlığı',
    bootsName: 'Altın Şafak Çizmesi',
    label: 'Aydınlık',
    hi: '#fff4b8',
    mid: '#d9a42e',
    dk: '#78520d',
    trim: '#fffaf0',
    gem: '#ffffff',
    stoleDk: '#6e4909',
    cloakHi: '#cf9a27',
    cloakDk: '#634108',
    glove: '#b5841d',
    slotBg: 'rgba(255, 231, 135, 0.24)',
    badgeColor: '#ffe787',
  },
  dark: {
    element: 'dark',
    name: 'Ametist Gölge Cübbesi',
    headName: 'Ametist Gölge Başlığı',
    bootsName: 'Ametist Gölge Çizmesi',
    label: 'Karanlık',
    hi: '#b878ff',
    mid: '#6226a8',
    dk: '#280c4d',
    trim: '#e5c4ff',
    gem: '#df9eff',
    stoleDk: '#260b47',
    cloakHi: '#5c229e',
    cloakDk: '#230a42',
    glove: '#511e8c',
    slotBg: 'rgba(182, 120, 255, 0.24)',
    badgeColor: '#b678ff',
  },
};

export function getRobeElementSlotBg(elem: MagicElement): string {
  const spec = ROBE_ELEMENT_STYLES[elem] ?? ROBE_ELEMENT_STYLES.fire;
  return `radial-gradient(circle at 50% 48%, ${spec.slotBg} 0%, rgba(10, 13, 21, 0) 80%), linear-gradient(180deg, #0a0d15 0%, #141926 100%)`;
}

export interface TileMaterialSpec {
  /** Whether fire can ignite and consume this material */
  flammable?: boolean;
  /** What tile remains once this flammable material finishes burning */
  burnResult?: Tile;
  /** How many full turns it burns before turning into burnResult (before initial tick -> +1) */
  burnDuration?: number;
  /** Whether burning leaves dirty charred ash decal on the resulting tile */
  leavesAsh?: boolean;
  /** True for water-like tiles (extinguishes fire, cleans ash, splashes, freezes with frost) */
  isWater?: boolean;
  /** Tile produced when hit by Frost */
  freezesTo?: Tile;
  /** Tile produced when hit by Fire (melting) */
  meltsTo?: Tile;
  /** Optional log text when this material finishes burning */
  burnCompleteLog?: string;
}

/**
 * Centralized Tile Material Registry:
 * Every elemental interaction (fire burning, ash residue, water cleaning, frost freezing, melting)
 * reads from this single table so new tiles & mechanics automatically behave consistently!
 */
export const TILE_MATERIALS: Partial<Record<Tile, TileMaterialSpec>> = {
  [Tile.Water]: {
    isWater: true,
    freezesTo: Tile.FrozenWater,
  },
  [Tile.WaterHeal]: {
    isWater: true,
    freezesTo: Tile.FrozenWater,
  },
  [Tile.WaterMana]: {
    isWater: true,
    freezesTo: Tile.FrozenWater,
  },
  [Tile.FrozenWater]: {
    meltsTo: Tile.Water,
  },
  [Tile.DeepWater]: {
    freezesTo: Tile.FrozenWater,
  },
  [Tile.Grass]: {
    flammable: true,
    burnResult: Tile.Floor,
    burnDuration: 3, // 2 full burning turns
    leavesAsh: true,
  },
  [Tile.GrassTrampled]: {
    flammable: true,
    burnResult: Tile.Floor,
    burnDuration: 3,
    leavesAsh: true,
  },
  [Tile.DoorClosed]: {
    flammable: true,
    burnResult: Tile.Floor,
    burnDuration: 3,
    leavesAsh: true,
    freezesTo: Tile.DoorFrozen,
    burnCompleteLog: 'Ahşap kapı yanıp kül oldu!',
  },
  [Tile.DoorLocked]: {
    flammable: true,
    burnResult: Tile.Floor,
    burnDuration: 3,
    leavesAsh: true,
    burnCompleteLog: 'Kilitli kapı yanıp kül oldu!',
  },
  [Tile.DoorOpen]: {
    flammable: true,
    burnResult: Tile.Floor,
    burnDuration: 3,
    leavesAsh: true,
    freezesTo: Tile.DoorFrozen,
    burnCompleteLog: 'Ahşap kapı yanıp kül oldu!',
  },
  [Tile.DoorFrozen]: {
    meltsTo: Tile.DoorClosed,
  },
  [Tile.Bridge]: {
    flammable: true,
    burnResult: Tile.Water, // Wooden bridge burns away revealing water underneath with floating charred ash!
    burnDuration: 3,
    leavesAsh: true,
    burnCompleteLog: 'Ahşap köprü yanıp suya çöktü!',
  },
};

export function getTileMaterial(tile: Tile): TileMaterialSpec {
  return TILE_MATERIALS[tile] ?? {};
}

export function isWaterMaterial(tile: Tile): boolean {
  return !!TILE_MATERIALS[tile]?.isWater;
}

export function isFlammableMaterial(tile: Tile): boolean {
  return !!TILE_MATERIALS[tile]?.flammable;
}
