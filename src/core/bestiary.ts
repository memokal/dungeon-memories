import { Enemy, EnemyKind, MagicElement, PhysDamageType } from './types';

/**
 * CANAVAR TÜRLERİ (aile sistemi)
 *
 * Her canavar bir aileye bağlıdır; hangi hasarın işlediğini aile belirler. Canavarın bedeni ailesinden
 * ayrılıyorsa (ör. Boğulmuş Çan Taşıyıcı ölümsüzdür ama iskelet değildir) KIND_SPECS içinde yalnız o
 * değer ezilir. Bütün hasar yolları (vuruş, savurma, fırlatma, büyü, yanma, zehir) çarpanı buradan alır;
 * başka yere `kind === 'x' ? 2 : 1` yazılmaz.
 *
 * Çarpanlar yalnız beş değer alır: 2 (ağır zaaf) · 1.5 (zaaf) · 1 · 0.5 (direnç) · 0 (bağışık).
 */
export type DamageKind = PhysDamageType | MagicElement | 'poison';
export type Affinity = 0 | 0.5 | 1 | 1.5 | 2;
export type AffinityMap = Partial<Record<DamageKind, Affinity>>;

export type FamilyId =
  | 'undead'
  | 'beast'
  | 'ooze'
  | 'spirit'
  | 'construct'
  | 'human'
  | 'ember'
  | 'fungus'
  | 'deep';

export interface FamilySpec {
  name: string;
  /** Oyuncuya gösterilebilecek tek cümlelik özet */
  hint: string;
  affinity: AffinityMap; // yazılmayan her hasar 1×
}

export const FAMILIES: Record<FamilyId, FamilySpec> = {
  undead: {
    name: 'Ölümsüz',
    hint: 'Kemik ezilince dağılır, oklar aralarından geçer. Zehir işlemez.',
    affinity: { crush: 2, pierce: 0.5, light: 1.5, dark: 0.5, poison: 0 },
  },
  beast: {
    name: 'Hayvan',
    hint: 'Kürk ve et: delinir, yanar, zehirlenir.',
    affinity: { pierce: 1.5, fire: 1.5, poison: 1.5 },
  },
  ooze: {
    name: 'Balçık',
    hint: 'Ezildikçe toparlanır; kesince bölünür, soğukta katılaşır.',
    affinity: { slash: 1.5, crush: 0.5, water: 1.5, light: 1.5, dark: 0.5, poison: 0 },
  },
  spirit: {
    name: 'Hayalet',
    hint: 'Silah gölgesinden geçer; ışık dağıtır.',
    affinity: { pierce: 0.5, crush: 0.5, light: 2, air: 1.5, earth: 0.5, dark: 0.5, poison: 0 },
  },
  construct: {
    name: 'Yapı',
    hint: 'Taş ve metal: ağır darbeyle kırılır, bıçak ve ok sıyırır.',
    affinity: { crush: 2, slash: 0.5, pierce: 0.5, earth: 1.5, fire: 0.5, dark: 0.5, poison: 0 },
  },
  human: {
    name: 'İnsan',
    hint: 'Etten kemikten: kesik ve zehir işler.',
    affinity: { slash: 1.5, poison: 1.5 },
  },
  ember: {
    name: 'Kor',
    hint: 'Ateş onu besler; su söndürür.',
    affinity: { water: 2, fire: 0, earth: 1.5, air: 0.5, poison: 0.5 },
  },
  fungus: {
    name: 'Mantar',
    hint: 'Kuru dokusu tutuşur, gövdesi kesilir. Kendi zehrine bağışık.',
    affinity: { fire: 2, slash: 1.5, water: 0.5, earth: 0.5, poison: 0 },
  },
  deep: {
    name: 'Derin Su',
    hint: 'Islak ve kaygan: zıpkın gibi delen işler, ateş tutmaz.',
    affinity: { pierce: 1.5, air: 2, earth: 1.5, crush: 0.5, water: 0.5, fire: 0.5 },
  },
};

/**
 * Kata göre güç çarpanı. İlk altı katta dik, sonra yatık: derin biomların canavarları zaten daha yüksek
 * taban değerle gelir, iki kere büyümesinler. (Eski düz 0,16 eğimle 19. katın keşişi patrondan sert vuruyordu.)
 */
export function getEnemyScale(depth: number): number {
  return 1 + Math.min(depth - 1, 5) * 0.16 + Math.max(0, depth - 6) * 0.06;
}

export interface KindSpec {
  family: FamilyId | null; // null: kukla
  /** Kat tehdit bütçesinden kaç puan yer. 1 = tek başına bir sıçan. */
  threat: number;
  /** Aileden ayrılan değerler */
  affinity?: AffinityMap;
  /** Uçar: tuzağa basmaz, çimen ezmez, suda dengesi bozulmaz */
  flying?: boolean;
}

export const KIND_SPECS: Record<EnemyKind, KindSpec> = {
  // --- Unutulmuş Mahzen ---
  rat: { family: 'beast', threat: 1 },
  crypt_bat: { family: 'beast', threat: 1, affinity: { crush: 0.5, air: 2 }, flying: true },
  slime: { family: 'ooze', threat: 1.2 },
  skeleton: { family: 'undead', threat: 2 },
  crypt_archer: { family: 'undead', threat: 1.8 },
  wraith: { family: 'spirit', threat: 1.6 },
  grave_priest: { family: 'human', threat: 1.6, affinity: { light: 1.5, dark: 0.5 } },
  warden: { family: 'construct', threat: 2.6, affinity: { slash: 1, pierce: 1, crush: 1.5, water: 2, light: 2, earth: 1 } },
  chain_warden: { family: 'construct', threat: 10 },
  // --- Boğuk Sarnıç ---
  cistern_stalker: { family: 'deep', threat: 2 },
  drowned_bellman: { family: 'undead', threat: 2, affinity: { slash: 1.5, pierce: 1, crush: 0.5, fire: 0.5, water: 0.5 } },
  cistern_crab: { family: 'deep', threat: 2.2, affinity: { crush: 1.5, pierce: 1, slash: 0.5 } },
  spore_sac: { family: 'fungus', threat: 1.2 },
  cistern_mother: { family: 'deep', threat: 12, affinity: { crush: 1 } }, // yavruları zaten ezmeye dirençli
  // --- Köz Ocakları ---
  ember_beetle: { family: 'ember', threat: 1.3, affinity: { crush: 1.5 } },
  cinder_hound: { family: 'ember', threat: 1.9, affinity: { slash: 1.5, pierce: 1.5, crush: 0.5 } },
  rune_golem: { family: 'construct', threat: 3 },
  forge_master: { family: 'ember', threat: 14, affinity: { crush: 0.5 } },
  // --- Ay Tapınağı ---
  moon_monk: { family: 'human', threat: 2.4, affinity: { slash: 1.5, pierce: 1.5, crush: 0.5, light: 0.5, dark: 2 } },
  mirror_wraith: { family: 'spirit', threat: 2.2, affinity: { crush: 2, pierce: 1, slash: 1, light: 0.5, dark: 1.5, earth: 1.5, air: 1 } },
  moon_moth: { family: 'beast', threat: 1.5, affinity: { fire: 2, crush: 0.5, light: 0.5, dark: 1.5 }, flying: true },
  eclipsed_priestess: { family: 'human', threat: 16 }, // ışık/karanlık direnci evresine göre: getAffinity
  // --- Hatıra Sarayı ---
  memory_echo: { family: 'spirit', threat: 2, affinity: { pierce: 1, crush: 1, light: 1, air: 1, earth: 1, dark: 1 } }, // son yediği vuruşa direnir
  memory_self: { family: 'spirit', threat: 18, affinity: { pierce: 1, crush: 1, light: 1.5, air: 1, earth: 1 } },
  // --- Özel odalar ---
  statue: { family: 'construct', threat: 2.6 },
  duelist: { family: 'human', threat: 3.6, affinity: { slash: 1, fire: 2, water: 2, earth: 2, air: 2, light: 2, dark: 2 } },
  duelist_archer: { family: 'human', threat: 1.8 },
  deer: { family: 'beast', threat: 0 },
  dummy: { family: null, threat: 0 },
};

/** Patronda çarpan yumuşar: tek bir silah dövüşü bitirmesin, hiçbir silah da boşa düşmesin. */
function softenForBoss(m: number): number {
  return m > 1 ? 1 + (m - 1) * 0.5 : 1 - (1 - m) * 0.5;
}

/** Tür tablosundaki ham değer (anlık durumdan bağımsız). */
export function getBaseAffinity(kind: EnemyKind, dmg: DamageKind): number {
  const spec = KIND_SPECS[kind];
  if (!spec?.family) return 1;
  return spec.affinity?.[dmg] ?? FAMILIES[spec.family].affinity[dmg] ?? 1;
}

/** Bu hasar bu düşmana şu anda kaç katı işler? */
export function getAffinity(enemy: Enemy, dmg: DamageKind): number {
  // Unutulmuş Yankı: hatırladığı vuruşa direnir, değiştirince savunmasız kalır.
  if (enemy.kind === 'memory_echo' && dmg !== 'poison' && enemy.rememberedHit) {
    return enemy.rememberedHit === dmg ? 0.5 : 1.5;
  }
  // Tutulmuş Rahibe: aydınlık evrede karanlık, tutulma evresinde ışık işler.
  if (enemy.kind === 'eclipsed_priestess' && (dmg === 'light' || dmg === 'dark')) {
    const own: DamageKind = enemy.bossPhase === 2 ? 'dark' : 'light';
    return dmg === own ? 0.5 : 1.5;
  }
  const base = getBaseAffinity(enemy.kind, dmg);
  return enemy.isBoss ? softenForBoss(base) : base;
}

export function isFlying(kind: EnemyKind): boolean {
  return !!KIND_SPECS[kind]?.flying;
}

/** "ZAAF 2× -12!" / "DİRENÇ -3" / null (düz vuruş) */
export function affinityText(mult: number, dmg: number): string | null {
  if (mult > 1) return `ZAAF ${String(mult).replace('.', ',')}× -${dmg}!`;
  if (mult < 1) return `DİRENÇ -${dmg}`;
  return null;
}
