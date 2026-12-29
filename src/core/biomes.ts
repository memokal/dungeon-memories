import { respawnCap, respawnEvery } from './balance';
import { KIND_SPECS } from './bestiary';
import type { FloorGenerationProfile, RoomQuotaRule } from './rooms';
import { EnemyKind, RoomTypeId } from './types';

/**
 * BİOMLAR
 *
 * 25 kat beş bioma bölünür; her biom 4 kat + patrondur ve her birinin dört katı farklı bir iş görür:
 *   1. kat tanıtım  – biomun iki üç temel canavarı, düşük tehdit (patrondan sonra nefes)
 *   2. kat birleşim – yeni canavarlar eklenir, birbirini tamamlayan ikililer
 *   3. kat baskı    – bütün kadro, tüccar
 *   4. kat zirve    – en yüksek tehdit, seçkin düşman garantili, ardından patron
 *
 * Zaaf dengesi: her biomda bir fiziksel hasar türü öne çıkar, biri geride kalır; beş biomun ortalaması
 * eşittir. scripts/check-balance.mjs bunu ölçer.
 */
export type BiomeId = 'crypt' | 'cistern' | 'ember' | 'moon' | 'palace';
export type FloorRole = 'intro' | 'mix' | 'press' | 'peak' | 'boss';

/** Biomun 1.–4. katındaki doğma ağırlığı (0 = o katta yok) */
type RosterRow = [kind: EnemyKind, w1: number, w2: number, w3: number, w4: number];

export interface BiomeTerrain {
  /** Koridorda su birikintisi olasılığı */
  corridorWater: number;
  /** Düz odada kuzey duvarından su sızma olasılığı */
  roomSeep: number;
  /** Düz odada çimen olasılığı (kare başına) */
  grass: number;
  /** Oda başına ay huzmesi olasılığı */
  moonShaft: number;
  /** Kat başına köz çatlağı sayısı [en az, en çok] */
  vents: [number, number];
}

/** Taşın renge çevrilmesi: parlaklık × çarpan (çizim tarafı kullanır; null = özgün lacivert taş) */
export type StoneTone = [r: number, g: number, b: number] | null;

export interface BiomeDef {
  id: BiomeId;
  index: 1 | 2 | 3 | 4 | 5;
  name: string;
  subtitle: string;
  accent: string;
  boss: EnemyKind;
  bossName: string;
  /** Merdiven odasını bekleyen canavar */
  exitGuard: EnemyKind;
  /** Bioma ilk inişte günlüğe düşen tek satır */
  intro: string;
  roster: RosterRow[];
  quotas: RoomQuotaRule[];
  optionalPool: RoomTypeId[];
  terrain: BiomeTerrain;
  stone: StoneTone;
  /** Oda dışındaki kaya zeminin rengi */
  void: string;
}

const COMMON_QUOTAS: RoomQuotaRule[] = [
  { roomType: 'feast_grove', minCount: 0, maxCount: 1, chance: 0.6 },
  { roomType: 'duelist_hall', minCount: 0, maxCount: 1, chance: 0.5 },
];

export const BIOMES: BiomeDef[] = [
  {
    id: 'crypt',
    index: 1,
    name: 'Unutulmuş Mahzen',
    subtitle: 'Kat 1–5 · Eski Taş Mezarlar',
    accent: '#c99342',
    boss: 'chain_warden',
    bossName: 'Zincirli Gardiyan',
    exitGuard: 'warden',
    intro: 'Kemikler burada kalkıyor. Ezen silahlar ve ışık işe yarar; oklar kemiğin arasından geçer.',
    roster: [
      ['rat', 44, 14, 8, 0],
      ['crypt_bat', 18, 14, 12, 12],
      ['slime', 28, 18, 16, 14],
      ['skeleton', 0, 15, 24, 26],
      ['wraith', 0, 4, 12, 13],
      ['crypt_archer', 0, 13, 16, 14],
      ['grave_priest', 0, 0, 12, 11],
      ['warden', 0, 0, 0, 10],
    ],
    quotas: [
      ...COMMON_QUOTAS,
      { roomType: 'overgrown_grove', minCount: 0, maxCount: 1, chance: 0.5 },
      { roomType: 'submerged_chamber', minCount: 0, maxCount: 1, chance: 0.4 },
    ],
    optionalPool: ['sarcophagus_crypt', 'silent_library', 'prison_cell', 'scales_chamber', 'crumbling_floor', 'pillar_arena', 'trap_vault', 'key_vault', 'overgrown_grove', 'flooded_bridge', 'duelist_hall'],
    terrain: { corridorWater: 0.06, roomSeep: 0.25, grass: 0.14, moonShaft: 0.35, vents: [0, 0] },
    stone: null,
    void: '#06080f',
  },
  {
    id: 'cistern',
    index: 2,
    name: 'Boğuk Sarnıç',
    subtitle: 'Kat 6–10 · Sular Altındaki Kemerler',
    accent: '#4eb8e6',
    boss: 'cistern_mother',
    bossName: 'Sarnıç Anası',
    exitGuard: 'cistern_crab',
    intro: 'Her yer su: ateş tutmaz, soğuk anında dondurur, suya basan ses çıkarır. Delen ve kesen silahlar öne geçer.',
    roster: [
      ['cistern_stalker', 30, 28, 26, 26],
      ['slime', 30, 18, 14, 10],
      ['spore_sac', 26, 20, 20, 20],
      ['cistern_crab', 14, 16, 18, 22],
      ['drowned_bellman', 0, 18, 22, 22],
    ],
    quotas: [
      { roomType: 'submerged_chamber', minCount: 2, maxCount: 3, chance: 0.5 },
      { roomType: 'flooded_bridge', minCount: 1, maxCount: 1 },
      ...COMMON_QUOTAS,
    ],
    optionalPool: ['silent_library', 'prison_cell', 'scales_chamber', 'crumbling_floor', 'submerged_chamber', 'overgrown_grove', 'pillar_arena', 'trap_vault', 'key_vault'],
    terrain: { corridorWater: 0.17, roomSeep: 0.75, grass: 0.12, moonShaft: 0.2, vents: [0, 0] },
    stone: [0.66, 1.1, 1.12],
    void: '#040b0d',
  },
  {
    id: 'ember',
    index: 3,
    name: 'Köz Ocakları',
    subtitle: 'Kat 11–15 · Sönmeyen Demir Atölyeleri',
    accent: '#f07c3e',
    boss: 'forge_master',
    bossName: 'Ocak Ustası',
    exitGuard: 'rune_golem',
    intro: 'Yerdeki çatlak kızarıyorsa çekil, ateş fışkıracak. Su ve ezen silahlar buranın düzenini bozar.',
    roster: [
      ['ember_beetle', 38, 26, 22, 20],
      ['cinder_hound', 34, 28, 26, 26],
      ['bellows_man', 28, 24, 22, 22],
      ['lode_anvil', 0, 16, 20, 20],
      ['rune_golem', 0, 10, 12, 14],
      ['warden', 10, 6, 8, 8],
    ],
    quotas: [
      { roomType: 'pillar_arena', minCount: 0, maxCount: 1, chance: 0.5 },
      { roomType: 'submerged_chamber', minCount: 1, maxCount: 1 }, // soğutma havuzu: kor türüne karşı cephane
      { roomType: 'feast_grove', minCount: 0, maxCount: 1, chance: 0.45 },
      { roomType: 'duelist_hall', minCount: 0, maxCount: 1, chance: 0.5 },
    ],
    optionalPool: ['smelter_room', 'silent_library', 'prison_cell', 'scales_chamber', 'crumbling_floor', 'pillar_arena', 'trap_vault', 'key_vault', 'duelist_hall'],
    terrain: { corridorWater: 0, roomSeep: 0, grass: 0.02, moonShaft: 0, vents: [9, 13] },
    stone: [1.34, 0.94, 0.84],
    void: '#0c0605',
  },
  {
    id: 'moon',
    index: 4,
    name: 'Ay Tapınağı',
    subtitle: 'Kat 16–20 · Gümüş Işık & Aynalar',
    accent: '#a89cf5',
    boss: 'eclipsed_priestess',
    bossName: 'Tutulmuş Rahibe',
    exitGuard: 'moon_monk',
    intro: 'Ay huzmesi manayı doldurur ama seni uzaktan gösterir, keşişleri de güçlendirir. Işık burada zayıf; karanlık ve delme işler.',
    roster: [
      ['moon_monk', 28, 24, 22, 24],
      ['moon_moth', 34, 24, 20, 18],
      ['mirror_wraith', 20, 18, 18, 18],
      ['silver_weaver', 26, 24, 20, 20],
      ['marble_maiden', 0, 18, 22, 22],
      ['rune_golem', 0, 5, 7, 7],
    ],
    quotas: [
      { roomType: 'pillar_arena', minCount: 0, maxCount: 1, chance: 0.5 },
      { roomType: 'key_vault', minCount: 0, maxCount: 1, chance: 0.5 },
      ...COMMON_QUOTAS,
    ],
    optionalPool: ['mirror_corridor', 'silent_library', 'prison_cell', 'scales_chamber', 'crumbling_floor', 'pillar_arena', 'trap_vault', 'key_vault', 'overgrown_grove', 'duelist_hall'],
    terrain: { corridorWater: 0.02, roomSeep: 0.1, grass: 0.06, moonShaft: 0.9, vents: [0, 0] },
    stone: [1.16, 1.04, 1.36],
    void: '#0a0814',
  },
  {
    id: 'palace',
    index: 5,
    name: 'Hatıra Sarayı',
    subtitle: 'Kat 21–25 · Kendi Gölgenin Yurdu',
    accent: '#6be4ff',
    boss: 'memory_self',
    bossName: 'Kendi Hatıran',
    exitGuard: 'memory_echo',
    intro: 'Saray geçtiğin yerleri hatırlıyor. Yankılar son yediği vuruşa direnir: silahını, büyünü değiştir.',
    // Sarayın yerlileri; kadronun kalanı o katın hatırladığı biomdan gelir (getFloorRoster)
    roster: [
      ['memory_echo', 26, 28, 28, 30],
      ['mirror_wraith', 10, 10, 10, 6],
    ],
    quotas: [
      { roomType: 'pillar_arena', minCount: 0, maxCount: 1, chance: 0.5 },
      ...COMMON_QUOTAS,
    ],
    optionalPool: ['memory_chamber', 'silent_library', 'prison_cell', 'scales_chamber', 'crumbling_floor', 'pillar_arena', 'trap_vault', 'key_vault', 'duelist_hall', 'overgrown_grove', 'submerged_chamber', 'flooded_bridge'],
    terrain: { corridorWater: 0.03, roomSeep: 0.15, grass: 0.08, moonShaft: 0.35, vents: [0, 0] },
    stone: [1.22, 1.24, 1.34], // soluk mermer
    void: '#05090d',
  },
];

export function getBiome(depth: number): BiomeDef {
  return BIOMES[Math.min(4, Math.max(0, Math.ceil(depth / 5) - 1))];
}

/** Biom içindeki sıra: 1–4 normal kat, 5 patron */
export function getFloorStep(depth: number): 1 | 2 | 3 | 4 | 5 {
  return (((Math.max(1, Math.min(25, depth)) - 1) % 5) + 1) as 1 | 2 | 3 | 4 | 5;
}

export function getFloorRole(depth: number): FloorRole {
  return (['intro', 'mix', 'press', 'peak', 'boss'] as const)[getFloorStep(depth) - 1];
}

/** Hatıra Sarayı 21–24. katlarda sırayla ilk dört biomu hatırlar. */
export function getRecalledBiome(depth: number): BiomeDef | null {
  return depth >= 21 && depth <= 24 ? BIOMES[depth - 21] : null;
}

/** Merdiveni bekleyen canavar: 1. katta yok, 2. katta balçık (delen silahla başlayan da geçebilsin), sonra biomun kendi bekçisi. */
export function getExitGuard(depth: number): EnemyKind | null {
  if (depth <= 1) return null;
  return depth === 2 ? 'slime' : getBiome(depth).exitGuard;
}

/** Katın zemin kuralları: saray, hatırladığı biomunkini kullanır. */
export function getFloorTerrain(depth: number): BiomeTerrain {
  const recalled = getRecalledBiome(depth);
  return (recalled ?? getBiome(depth)).terrain;
}

/** Katın taş tonu: saray kendi tonuyla hatırladığı biomunkini yarı yarıya karıştırır. */
export function getFloorStone(depth: number): StoneTone {
  const own = getBiome(depth).stone;
  const recalled = getRecalledBiome(depth)?.stone;
  if (!own || !recalled) return own;
  return [(own[0] + recalled[0]) / 2, (own[1] + recalled[1]) / 2, (own[2] + recalled[2]) / 2];
}

export function getFloorRoster(depth: number): Array<{ kind: EnemyKind; weight: number }> {
  const biome = getBiome(depth);
  const step = getFloorStep(depth);
  if (step === 5) return [{ kind: biome.roster[0][0], weight: 1 }];
  const out = new Map<EnemyKind, number>();
  const add = (kind: EnemyKind, w: number) => { if (w > 0) out.set(kind, (out.get(kind) ?? 0) + w); };
  for (const row of biome.roster) add(row[0], row[step] as number);
  const recalled = getRecalledBiome(depth);
  if (recalled) {
    const total = recalled.roster.reduce((s, r) => s + r[4], 0);
    for (const row of recalled.roster) add(row[0], (row[4] / total) * 62);
  }
  return [...out].map(([kind, weight]) => ({ kind, weight }));
}

/** Kat küçüldükçe canavar da azalır; her biri o ölçüde çok deneyim verir ki aşama sonu seviyesi değişmesin. */
export const FLOOR_SCALE = 0.56;
export const XP_SCALE = 0.48;

/** Tehdit bütçesi [en az, en çok]: biom içinde tırmanır, yeni bioma girerken düşer. */
const THREAT: Record<1 | 2 | 3 | 4 | 5, Array<[number, number]>> = {
  1: [[6, 8], [9, 12], [12, 15], [15, 18]],
  2: [[12, 15], [14, 17], [15, 18], [16, 19]],
  3: [[14, 17], [16, 19], [17, 20], [18, 21]],
  4: [[14, 17], [16, 19], [17, 20], [18, 21]],
  5: [[16, 19], [17, 20], [18, 21], [19, 22]],
};

function buildProfile(depth: number): FloorGenerationProfile {
  const biome = getBiome(depth);
  const step = getFloorStep(depth);
  const boss = step === 5;
  const [tMin, tMax] = boss ? [0, 0] : THREAT[biome.index][step - 1];
  const first = depth === 1;
  return {
    id: `${biome.id}_${getFloorRole(depth)}`,
    minDepth: depth,
    maxDepth: depth === 25 ? 99 : depth,
    // Küçük kat: gezilen her odanın bir işi olsun. Eksilen odaların yerini sınav odaları tutar.
    mapWidth: boss ? 30 : 38,
    mapHeight: boss ? 28 : 38,
    roomCountMin: boss ? 3 : first ? 6 : 7,
    roomCountMax: boss ? 3 : first ? 6 : step >= 3 ? 8 : 7,
    maxSpecialRooms: boss ? 1 : step === 4 ? 5 : 4,
    threatMin: tMin * FLOOR_SCALE,
    threatMax: tMax * FLOOR_SCALE,
    maxActiveEnemies: boss ? 5 : respawnCap(first, step),
    respawnIntervalTurns: boss ? 9999 : respawnEvery(first, step),
    respawnChance: boss ? 0 : 0.6,
    quotas: boss ? [] : first
      ? [
          { roomType: 'feast_grove', minCount: 0, maxCount: 1, chance: 0.5 },
          ...biome.quotas.filter((q) => q.roomType !== 'feast_grove'),
        ]
      : biome.quotas,
    optionalPool: boss ? [] : biome.optionalPool,
    enemyWeights: getFloorRoster(depth),
  };
}

export const FLOOR_PROFILES: FloorGenerationProfile[] = Array.from({ length: 25 }, (_, i) => buildProfile(i + 1));

/** Birlikte anlamlı olan canavarlar: ilki seçilince ötekiler aynı odaya gelir (kadroda ve bütçede yer varsa). */
export const ENEMY_PACKS: Partial<Record<EnemyKind, EnemyKind[][]>> = {
  rat: [['rat'], ['rat', 'rat']],
  crypt_bat: [['crypt_bat']],
  skeleton: [['crypt_archer'], ['skeleton']],
  crypt_archer: [['skeleton']],
  grave_priest: [['skeleton', 'skeleton'], ['skeleton']],
  cistern_crab: [['drowned_bellman'], ['spore_sac']],
  drowned_bellman: [['cistern_stalker']],
  spore_sac: [['slime']],
  ember_beetle: [['ember_beetle', 'ember_beetle'], ['ember_beetle']],
  cinder_hound: [['cinder_hound'], ['ember_beetle']],
  rune_golem: [['ember_beetle', 'ember_beetle']],
  bellows_man: [['ember_beetle'], ['cinder_hound']],
  lode_anvil: [['bellows_man'], ['cinder_hound']],
  moon_monk: [['moon_moth'], ['silver_weaver']],
  silver_weaver: [['moon_moth']],
  marble_maiden: [['moon_moth'], ['silver_weaver'], ['marble_maiden']],
  mirror_wraith: [['moon_monk']],
  memory_echo: [['memory_echo']],
};

/** Kalan bütçeye sığan canavarı ağırlıkla seçer; hiçbiri sığmıyorsa null. */
export function pickEnemyWithin(profile: FloorGenerationProfile, budget: number): EnemyKind | null {
  const fit = profile.enemyWeights.filter((e) => KIND_SPECS[e.kind].threat <= budget + 0.35);
  const total = fit.reduce((s, e) => s + e.weight, 0);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const e of fit) {
    r -= e.weight;
    if (r <= 0) return e.kind;
  }
  return fit[0].kind;
}
