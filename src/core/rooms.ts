import type { FloorRule } from './links';
import { BiomeTerrain, FLOOR_PROFILES, getBiome } from './biomes';
import { BIOME_TRIALS, FloorChestPlan } from './trials';
import { EnemyKind, PotionColorId, RoomTypeId, Tile } from './types';

export interface RoomRect {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  cx: number;
  cy: number;
  roomType: RoomTypeId;
  entered?: boolean;
}

export interface RoomDefinition {
  id: RoomTypeId;
  name: string;
  category: 'core' | 'utility' | 'hazard' | 'tactical' | 'treasure';
  minWidth: number;
  minHeight: number;
  minDepth: number;
  maxDepth: number;
  weight: number;
  maxPerFloor: number;
  allowEnemies: boolean;
  enemyBonus: number;
  entryLog?: string;
  entryTone?: 'info' | 'good' | 'warn' | 'memory';
}

export interface RoomQuotaRule {
  roomType: RoomTypeId;
  minCount: number; // Guaranteed minimum on floors matching this profile
  maxCount: number; // Hard cap on floors matching this profile
  chance?: number;  // Probability (0..1) for each extra roll between minCount and maxCount
}

export interface FloorGenerationProfile {
  id: string;
  minDepth: number;
  maxDepth: number;
  mapWidth: number;
  mapHeight: number;
  roomCountMin: number;
  roomCountMax: number;
  maxSpecialRooms: number;
  threatMin: number;             // Tehdit bütçesi (canavar başına maliyet: bestiary KIND_SPECS.threat)
  threatMax: number;
  maxActiveEnemies: number;      // Respawn cap so floors stay lively without overflowing
  respawnIntervalTurns: number;  // Turns between gradual respawn checks
  respawnChance: number;         // Probability (0..1) per check to spawn a wandering enemy
  quotas: RoomQuotaRule[];
  optionalPool: RoomTypeId[];
  enemyWeights: Array<{ kind: EnemyKind; weight: number }>;
}

/**
 * Central Room Mechanics Registry.
 * Adding a new room mechanic later is as simple as registering a RoomDefinition here
 * and adding its decorator case in decorateRoom() + tuning its quota in FLOOR_PROFILES!
 */
export const ROOM_REGISTRY: Record<RoomTypeId, RoomDefinition> = {
  start: {
    id: 'start',
    name: 'Başlangıç Odası',
    category: 'core',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 0,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
  },
  exit: {
    id: 'exit',
    name: 'Merdiven Salonu',
    category: 'core',
    minWidth: 4,
    minHeight: 4,
    minDepth: 1,
    maxDepth: 99,
    weight: 0,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 1,
  },
  standard: {
    id: 'standard',
    name: 'Zindan Odası',
    category: 'core',
    minWidth: 4,
    minHeight: 4,
    minDepth: 1,
    maxDepth: 99,
    weight: 10,
    maxPerFloor: 20,
    allowEnemies: true,
    enemyBonus: 0,
  },
  forge: {
    id: 'forge',
    name: 'Bileme Odası',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Bileme Odasına girdin. Örs üzerinde yalnızca yakın silahlarını keskinleştirebilirsin.',
    entryTone: 'memory',
  },
  armory: {
    id: 'armory',
    name: 'Sağlamlaştırma Odası',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Sağlamlaştırma Odasına girdin. Tezgâhta zırhlarını güçlendirebilirsin; askılara dokunmadan önce ara!',
    entryTone: 'memory',
  },
  duelist_hall: {
    id: 'duelist_hall',
    name: 'Düellocu Salonu',
    category: 'tactical',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Kızıl halılı Düellocu Salonuna girdin. İçerdeki düellocu sen vurmadıkça saldırmayacak...',
    entryTone: 'warn',
  },
  key_vault: {
    id: 'key_vault',
    name: 'Anahtar Odası',
    category: 'treasure',
    minWidth: 4,
    minHeight: 4,
    minDepth: 1,
    maxDepth: 99,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Kilitli sandıkların anahtarlarının saklandığı küçük bir Anahtar Odasına girdin!',
    entryTone: 'memory',
  },
  trap_vault: {
    id: 'trap_vault',
    name: 'Tuzak Mahzeni',
    category: 'hazard',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 4,
    maxPerFloor: 2,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Dikkat! Tuzak Mahzenine girdin — adım atmadan önce ara!',
    entryTone: 'warn',
  },
  flooded_bridge: {
    id: 'flooded_bridge',
    name: 'Su Geçidi',
    category: 'tactical',
    minWidth: 7,
    minHeight: 6,
    minDepth: 1,
    maxDepth: 99,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
  },
  pillar_arena: {
    id: 'pillar_arena',
    name: 'Sütunlu Salon',
    category: 'tactical',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 5,
    maxPerFloor: 2,
    allowEnemies: true,
    enemyBonus: 1,
  },
  overgrown_grove: {
    id: 'overgrown_grove',
    name: 'Sık Çimenlik',
    category: 'tactical',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 7,
    maxPerFloor: 2,
    allowEnemies: true,
    enemyBonus: 1,
    entryLog: 'Sık ve yüksek çimenlerle kaplı bir odaya girdin — görüş kısıtlı ama pusu kurabilirsin.',
    entryTone: 'info',
  },
  submerged_chamber: {
    id: 'submerged_chamber',
    name: 'Su Baskını Salonu',
    category: 'tactical',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 99,
    weight: 7,
    maxPerFloor: 2,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Diz boyu suyla dolmuş bir salon — alevleri söndürür, buzla donabilir.',
    entryTone: 'info',
  },
  feast_grove: {
    id: 'feast_grove',
    name: 'Av Korusu (Geyik Odası)',
    category: 'treasure',
    minWidth: 7,
    minHeight: 7,
    minDepth: 1,
    maxDepth: 99,
    weight: 6,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Yeşil çayır zeminli geniş bir Av Korusuna girdin — içeride geyikler, seyrek uzun çimenler ve korunan bir erzak sandığı var!',
    entryTone: 'good',
  },
  boss_arena: {
    id: 'boss_arena',
    name: 'Patron Arenası',
    category: 'tactical',
    minWidth: 11,
    minHeight: 9,
    minDepth: 5,
    maxDepth: 25,
    weight: 0,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Ağır bir sessizlik arenaya çöktü — bölgenin Patronu seni bekliyor!',
    entryTone: 'warn',
  },
  sarcophagus_crypt: {
    id: 'sarcophagus_crypt',
    name: 'Lahit Odası',
    category: 'treasure',
    minWidth: 6,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 5,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Beş kapalı taşın dizildiği bir Lahit Odasına girdin. Işık büyüsü hangisinde ganimet olduğunu gösterebilir.',
    entryTone: 'memory',
  },
  valve_chamber: {
    id: 'valve_chamber',
    name: 'Vana Odası',
    category: 'tactical',
    minWidth: 5,
    minHeight: 5,
    minDepth: 6,
    maxDepth: 10,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Suyun ortasında paslı bir vana. Çevirirsen sular çekilir, suda saklananlar da ortaya çıkar.',
    entryTone: 'memory',
  },
  smelter_room: {
    id: 'smelter_room',
    name: 'Eritme Ocağı',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 11,
    maxDepth: 15,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Kızgın bir Eritme Ocağı. Metali eritip başka bir işe yarar hâle getirebilirsin.',
    entryTone: 'good',
  },
  mirror_corridor: {
    id: 'mirror_corridor',
    name: 'Ayna Koridoru',
    category: 'tactical',
    minWidth: 6,
    minHeight: 5,
    minDepth: 16,
    maxDepth: 20,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 1,
    entryLog: 'Zeminin ortasından gümüş bir çizgi geçiyor. Büyüler köşedeki aynalardan seker.',
    entryTone: 'memory',
  },
  memory_chamber: {
    id: 'memory_chamber',
    name: 'Anı Odası',
    category: 'tactical',
    minWidth: 6,
    minHeight: 6,
    minDepth: 21,
    maxDepth: 24,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Ortada bir Anı Sunağı parlıyor. Dokunursan sana bir şey hatırlatacak.',
    entryTone: 'memory',
  },
  silent_library: {
    id: 'silent_library',
    name: 'Sessiz Kütüphane',
    category: 'treasure',
    minWidth: 6,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Sessiz Kütüphaneye girdin! Üç kürsüden yalnız birini seçebilirsin — gürültün yüksekse bekçiler uyanır!',
    entryTone: 'memory',
  },
  prison_cell: {
    id: 'prison_cell',
    name: 'Zindan Hücresi',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Demir parmaklıkların ardında bir gölge yardım istiyor... Ama her esir göründüğü gibi değildir.',
    entryTone: 'warn',
  },
  scales_chamber: {
    id: 'scales_chamber',
    name: 'Terazi Odası',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Kader Terazisi odasına girdin. Çantandaki bir eşyayı kefeye koyup aynı değerde rastgele bir başkasıyla takas edebilirsin.',
    entryTone: 'memory',
  },
  crumbling_floor: {
    id: 'crumbling_floor',
    name: 'Çöken Zemin',
    category: 'hazard',
    minWidth: 6,
    minHeight: 6,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Zemin çatırdayarak sallanıyor! Bastığın çatlak taşlar kısa sürede çöker — yükün ağırsa daha da çabuk!',
    entryTone: 'warn',
  },
  monster_sanctuary: {
    id: 'monster_sanctuary',
    name: 'Canavar Mabedi',
    category: 'tactical',
    minWidth: 7,
    minHeight: 7,
    minDepth: 1,
    maxDepth: 25,
    weight: 5,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Geniş, sütunlu bir Canavar Mabedine girdin — bu biomun yaratıkları burada toplanmış, uyuyor ve devriye geziyor!',
    entryTone: 'warn',
  },
  spell_shrine: {
    id: 'spell_shrine',
    name: 'Büyü Mabedi',
    category: 'treasure',
    minWidth: 6,
    minHeight: 6,
    minDepth: 1,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Kadim bir Büyü Mabedine girdin! Büyüye ve sürpriz saldırıya dirençli muhafızlar ile liderleri ortadaki kadim sandığı koruyor!',
    entryTone: 'memory',
  },
  master_hut: {
    id: 'master_hut',
    name: 'Savaşçı Usta Kulübesi',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 1,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Ahşap zeminli sıcak bir kulübeye girdin — içeride yaşlı bir Savaşçı Usta seni bekliyor.',
    entryTone: 'good',
  },
  venom_vat: {
    id: 'venom_vat',
    name: 'Zehir Kazanı',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Keskin bir koku genzini yaktı: ortada fokurdayan bir Zehir Kazanı var. Silahını bir kez batırabilirsin.',
    entryTone: 'good',
  },
  ember_trough: {
    id: 'ember_trough',
    name: 'Köz Yalağı',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Taş yalağın içinde közler hâlâ canlı. Silahını bir kez bu ateşe yatırabilirsin.',
    entryTone: 'good',
  },
  moon_basin: {
    id: 'moon_basin',
    name: 'Ay Suyu Havuzu',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Ay ışığı durgun bir havuza dökülüyor. Silahını bir kez Ay Suyuna daldırabilirsin.',
    entryTone: 'good',
  },
  blood_altar: {
    id: 'blood_altar',
    name: 'Kan Taşı',
    category: 'utility',
    minWidth: 5,
    minHeight: 5,
    minDepth: 2,
    maxDepth: 25,
    weight: 4,
    maxPerFloor: 1,
    allowEnemies: true,
    enemyBonus: 0,
    entryLog: 'Oyuğundan kan sızan bir taş, kalp gibi atıyor. Silahını bir kez ona sürtebilirsin; bedeli var.',
    entryTone: 'good',
  },
  trial_vault: {
    id: 'trial_vault',
    name: 'Sınav Odası',
    category: 'treasure',
    minWidth: 3,
    minHeight: 3,
    minDepth: 1,
    maxDepth: 25,
    weight: 0,
    maxPerFloor: 3,
    allowEnemies: false,
    enemyBonus: 0,
    entryLog: 'Sınavı geçtin.',
    entryTone: 'good',
  },
};

export interface RegionInfo {
  index: 1 | 2 | 3 | 4 | 5;
  name: string;
  subtitle: string;
  accent: string;
  bossName: string;
}

export function getRegionInfo(depth: number): RegionInfo {
  return getBiome(depth);
}

export { FLOOR_PROFILES };

export function getFloorProfile(depth: number): FloorGenerationProfile {
  return FLOOR_PROFILES[Math.min(25, Math.max(1, depth)) - 1];
}

export function pickWeightedEnemy(profile: FloorGenerationProfile): EnemyKind {
  const total = profile.enemyWeights.reduce((s, e) => s + e.weight, 0);
  let r = Math.random() * total;
  for (const e of profile.enemyWeights) {
    r -= e.weight;
    if (r <= 0) return e.kind;
  }
  return profile.enemyWeights[0].kind;
}

/**
 * Controlled-Random Room Assignment Planner:
 * Takes raw carved candidate rooms (with start & exit already locked) and assigns
 * mechanic room types strictly obeying FloorGenerationProfile quotas, maxSpecialRooms,
 * minDepth/maxDepth, maxPerFloor, and room geometry constraints!
 */
/** Oyundan oyuna değişen odalar: her oyunda bunlardan RUN_ROOM_COUNT tanesi çıkabilir. */
export const RUN_ROOM_POOL: RoomTypeId[] = [
  'feast_grove', 'duelist_hall', 'spell_shrine', 'master_hut', 'overgrown_grove',
  'submerged_chamber', 'sarcophagus_crypt', 'silent_library', 'prison_cell', 'scales_chamber',
  'crumbling_floor', 'pillar_arena', 'trap_vault', 'key_vault', 'flooded_bridge',
];
export const RUN_ROOM_COUNT = 8;
/** Kaplama odaları: her oyunda dördünden ikisi. */
export const COAT_ROOMS: RoomTypeId[] = ['venom_vat', 'ember_trough', 'moon_basin', 'blood_altar'];
const COAT_ROOM_CHANCE = 0.30;

export const rollCoatRooms = (): RoomTypeId[] => shuffle(COAT_ROOMS).slice(0, 2);

function shuffle<T>(list: readonly T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function rollRunRooms(): RoomTypeId[] {
  const shuffled = shuffle(RUN_ROOM_POOL).slice(0, RUN_ROOM_COUNT);
  // Oyunun gidişini değiştiren iki odadan biri hep olsun: Büyü Mabedi ya da Savaşçı Usta.
  if (!shuffled.includes('spell_shrine') && !shuffled.includes('master_hut')) {
    shuffled[shuffled.length - 1] = Math.random() < 0.5 ? 'spell_shrine' : 'master_hut';
  }
  return [...shuffled, ...rollCoatRooms()];
}

/**
 * Hedef odalar: katın oda bütçesinin dışındadır, yoksa bölgenin zorunlu odaları yerlerini kapar.
 * Kat başına en çok biri çıkar. Canavar Mabedi her bölgede olur; öteki ikisi oyunun havuzuna bağlıdır.
 */
const SIGNATURE_ROOMS: Array<[RoomTypeId, number]> = [['monster_sanctuary', 0.30], ['spell_shrine', 0.32], ['master_hut', 0.32]];

/** Sandığını kendi tehlikesiyle koruyan odalar: her biri katın sandık payından bir tane harcar. */
const CHEST_ROOMS: ReadonlySet<RoomTypeId> = new Set(['spell_shrine', 'monster_sanctuary', 'trap_vault', 'crumbling_floor', 'feast_grove']);

export interface RunFloorPlan {
  /** Bu oyunda çıkabilen odalar; verilmezse hepsi */
  rooms?: RoomTypeId[];
  /** Bu kattaki atölye; verilmezse zar atılır */
  workshop?: 'forge' | 'armory' | null;
  /** Bu katın sandıkları ve engelleri; verilmezse aşama planı baştan atılır */
  chestPlan?: FloorChestPlan;
  /** Bu katta kamp ateşi var */
  camp?: boolean;
  /** Bu katta kuyu var */
  well?: boolean;
  /** Üst katta kuyu vardı: kapısı burada. true: taş düşürüldü */
  wellGate?: { done: boolean };
  rule?: FloorRule;
  /** Sınavı çözen iksirlerin bu oyundaki renkleri */
  fireColor?: PotionColorId;
  /** Tüccarın sattığı Can İksiri */
  healColor?: PotionColorId;
  frostColor?: PotionColorId;
  floatColor?: PotionColorId;
  smokeColor?: PotionColorId;
}

export function assignControlledRoomMechanics(
  rooms: RoomRect[],
  depth: number,
  profile: FloorGenerationProfile,
  plan: RunFloorPlan = {},
  /** Oda bu dikdörtgene büyüyebilir mi (başka odaya, nehre ya da hole taşmadan) */
  canGrow?: (room: RoomRect, x: number, y: number, w: number, h: number) => boolean
): void {
  let chestRoomsLeft = plan.chestPlan ? plan.chestPlan.chests.filter((c) => c.tier === 'normal').length : 9;
  const needsKey = !plan.chestPlan || plan.chestPlan.chests.some((c) => c.tier === 'gold');
  const allowed = (rt: RoomTypeId) => (rt !== 'key_vault' || needsKey) && (!CHEST_ROOMS.has(rt) || chestRoomsLeft > 0);
  const inRun = (rt: RoomTypeId) => !plan.rooms || !(RUN_ROOM_POOL.includes(rt) || COAT_ROOMS.includes(rt)) || plan.rooms.includes(rt);
  const counts: Partial<Record<RoomTypeId, number>> = {};
  let specialUsed = 0;

  const available = () => rooms.filter((r) => r.roomType === 'standard');

  /** Kat dar odalıysa hedef odaya yer aç: sıradan bir odayı gereken boya büyüt. */
  const growRoom = (w: number, h: number): RoomRect | null => {
    if (!canGrow) return null;
    for (const r of shuffle(available())) {
      const nw = Math.max(w, r.w), nh = Math.max(h, r.h);
      for (let ox = 0; ox <= nw - r.w; ox++) {
        for (let oy = 0; oy <= nh - r.h; oy++) {
          if (!canGrow(r, r.x - ox, r.y - oy, nw, nh)) continue;
          r.x -= ox; r.y -= oy; r.w = nw; r.h = nh;
          r.cx = r.x + ((nw / 2) | 0); r.cy = r.y + ((nh / 2) | 0);
          return r;
        }
      }
    }
    return null;
  };

  const tryPlace = (roomType: RoomTypeId, extra = false): boolean => {
    const def = ROOM_REGISTRY[roomType];
    if (!def || !allowed(roomType) || depth < def.minDepth || depth > def.maxDepth) return false;
    const cur = counts[roomType] ?? 0;
    if (cur >= def.maxPerFloor) return false;
    if (!extra && specialUsed >= profile.maxSpecialRooms) return false;

    const candidates = available().filter((r) => r.w >= def.minWidth && r.h >= def.minHeight);
    if (candidates.length === 0) {
      const grown = extra ? growRoom(def.minWidth, def.minHeight) : null;
      if (!grown) return false;
      candidates.push(grown);
    }

    // Fit tightly: prefer smaller qualifying rooms first so small rooms don't steal 7x7 halls needed by Feast Grove / Flooded Bridge!
    candidates.sort((a, b) => a.w * a.h - b.w * b.h);
    const poolSize = Math.min(candidates.length, 2);
    const chosen = candidates[Math.floor(Math.random() * poolSize)];
    chosen.roomType = roomType;
    counts[roomType] = cur + 1;
    if (!extra) specialUsed++;
    if (CHEST_ROOMS.has(roomType)) chestRoomsLeft--;
    return true;
  };

  // Bölgenin kendi sınavının odası her şeyden önce yer alır.
  if (plan.chestPlan?.sign) tryPlace(BIOME_TRIALS[getBiome(depth).index - 1].room, true);

  // Pass 0: hedef oda. Patron katında ve ilk katta yok.
  if (depth > 1 && profile.optionalPool.length > 0) {
    for (const [rt, chance] of shuffle(SIGNATURE_ROOMS)) {
      if (inRun(rt) && Math.random() < chance && tryPlace(rt, true)) break;
    }
  }

  // Pass 0b: Atölye aşama planından gelir; plan yoksa zar atılır.
  const shop = plan.workshop !== undefined ? plan.workshop : Math.random() < 0.42 ? (Math.random() < 0.55 ? 'forge' : 'armory') : null;
  if (shop && !tryPlace(shop)) tryPlace(shop, true);

  // Pass 1: Guaranteed minimum quotas FIRST, sorted largest-footprint first so Feast Grove reserves its 7x7 hall!
  const sortedQuotas = [...profile.quotas].sort((a, b) => {
    const da = ROOM_REGISTRY[a.roomType];
    const db = ROOM_REGISTRY[b.roomType];
    return (db.minWidth * db.minHeight) - (da.minWidth * da.minHeight);
  });
  for (const q of sortedQuotas) {
    for (let i = 0; i < q.minCount; i++) {
      tryPlace(q.roomType);
    }
  }

  // Pass 1c: Kaplama odası, kat başına en çok bir tane.
  if (depth > 1 && profile.optionalPool.length > 0 && Math.random() < COAT_ROOM_CHANCE) {
    for (const rt of shuffle(COAT_ROOMS)) {
      if (inRun(rt) && (tryPlace(rt) || tryPlace(rt, true))) break;
    }
  }

  // Pass 2: Probabilistic extra quotas up to maxCount
  for (const q of sortedQuotas) {
    const extraMax = Math.max(0, q.maxCount - (counts[q.roomType] ?? 0));
    // İlk katta Av Korusu havuza bakmadan çıkabilir.
    if (depth > 1 && !inRun(q.roomType)) continue;
    const chance = q.chance ?? 1;
    for (let i = 0; i < extraMax; i++) {
      if (Math.random() < chance) tryPlace(q.roomType);
    }
  }

  // Pass 3: Fill remaining special room budget from weighted optionalPool (keep at least 1 standard room!)
  let safety = 12;
  while (specialUsed < profile.maxSpecialRooms && available().length > 1 && safety-- > 0) {
    const eligible = profile.optionalPool.filter((rt) => {
      const def = ROOM_REGISTRY[rt];
      if (!def || !inRun(rt) || !allowed(rt) || depth < def.minDepth || depth > def.maxDepth) return false;
      if ((counts[rt] ?? 0) >= def.maxPerFloor) return false;
      return available().some((r) => r.w >= def.minWidth && r.h >= def.minHeight);
    });
    if (eligible.length === 0) break;

    const totalW = eligible.reduce((s, rt) => s + ROOM_REGISTRY[rt].weight, 0);
    let roll = Math.random() * totalW;
    let picked = eligible[0];
    for (const rt of eligible) {
      roll -= ROOM_REGISTRY[rt].weight;
      if (roll <= 0) { picked = rt; break; }
    }
    if (!tryPlace(picked)) break;
  }
}

/**
 * Tile-level Room Mechanic Decorator:
 * Applies each RoomTypeId's unique tile layout (Forge Anvil, Shrine Rune, Trap Vault,
 * Flooded Bridge, Pillar Arena, or Standard organic moss/grass).
 */
export function decorateRoomTiles(
  room: RoomRect,
  getTile: (x: number, y: number) => Tile,
  setTile: (x: number, y: number, t: Tile) => void,
  sewerDrains?: Array<{ x: number; y: number }>,
  terrain?: BiomeTerrain
): void {
  const r = room;

  // Helper: place an authentic iron sewer grate on a solid North wall tile & pour an organic asymmetric water spill from it!
  const pourFromSewerDrain = (maxTiles: number, spreadAlongEdge: boolean) => {
    const candidates: number[] = [];
    for (let x = r.x; x < r.x + r.w; x++) {
      if (getTile(x, r.y - 1) === Tile.Wall) candidates.push(x);
    }
    if (candidates.length === 0) return;
    const drainX = candidates[Math.floor(Math.random() * candidates.length)];
    if (sewerDrains) sewerDrains.push({ x: drainX, y: r.y - 1 });

    // Organic random-walk flood flowing out from the grate along edges & corners (never symmetrical!)
    let wx = drainX;
    let wy = r.y;
    setTile(wx, wy, Tile.Water);
    let placed = 1;
    const biasDir = Math.random() < 0.5 ? -1 : 1;
    for (let step = 0; step < maxTiles * 3 && placed < maxTiles; step++) {
      const roll = Math.random();
      let nx = wx;
      let ny = wy;
      if (spreadAlongEdge && roll < 0.48) {
        nx += Math.random() < 0.72 ? biasDir : -biasDir;
      } else if (roll < 0.78) {
        ny += Math.random() < 0.7 ? 1 : -1;
      } else {
        nx += Math.random() < 0.5 ? 1 : -1;
      }
      if (nx < r.x || nx >= r.x + r.w || ny < r.y || ny >= r.y + r.h) {
        wx = drainX;
        wy = r.y;
        continue;
      }
      wx = nx;
      wy = ny;
      if (getTile(wx, wy) === Tile.Floor) {
        setTile(wx, wy, Tile.Water);
        placed++;
      }
    }
  };

  if (r.roomType === 'forge') {
    // Distinct volcanic obsidian-iron blacksmith floor across the entire room + central Forge Anvil!
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, Tile.ForgeFloor);
      }
    }
    setTile(r.cx, r.cy, Tile.ForgeAnvil);
  } else if (r.roomType === 'armory') {
    // Cool steel-slate Armorer Workshop floor + central Armor Reinforcement Bench!
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, Tile.ArmoryFloor);
      }
    }
    setTile(r.cx, r.cy, Tile.ArmorBench);
  } else if (r.roomType === 'duelist_hall') {
    // Inviting Grand Duelist Hall: royal crimson velvet carpet + Banquet Table + Ornate Velvet Chair!
    const isHoriz = r.w >= r.h;
    if (isHoriz) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, r.cy, Tile.CarpetRed);
        if (r.h >= 5 && r.cy - 1 > r.y) setTile(x, r.cy - 1, Tile.CarpetRed);
        if (r.h >= 6 && r.cy + 1 < r.y + r.h - 1) setTile(x, r.cy + 1, Tile.CarpetRed);
      }
      // Grand Banquet Table (2 tiles wide) + Ornate Chair at its head on the upper/right side!
      const tblY = r.y + 1;
      const tblX = Math.max(r.x + 1, r.cx - 1);
      if (tblY < r.y + r.h - 1 && tblX + 1 < r.x + r.w - 1) {
        setTile(tblX, tblY, Tile.BanquetTable);
        setTile(tblX + 1, tblY, Tile.BanquetTable);
        if (tblX + 2 < r.x + r.w) setTile(tblX + 2, tblY, Tile.OrnateChair);
      }
    } else {
      for (let y = r.y; y < r.y + r.h; y++) {
        setTile(r.cx, y, Tile.CarpetRed);
        if (r.w >= 5 && r.cx - 1 > r.x) setTile(r.cx - 1, y, Tile.CarpetRed);
        if (r.w >= 6 && r.cx + 1 < r.x + r.w - 1) setTile(r.cx + 1, y, Tile.CarpetRed);
      }
      // Vertical Banquet Table (2 tiles tall) + Ornate Chair at its north head!
      const tblX = r.x + 1;
      const tblY = Math.max(r.y + 2, r.cy - 1);
      if (tblX < r.x + r.w - 1 && tblY + 1 < r.y + r.h - 1) {
        setTile(tblX, tblY - 1, Tile.OrnateChair);
        setTile(tblX, tblY, Tile.BanquetTable);
        setTile(tblX, tblY + 1, Tile.BanquetTable);
      }
    }
  } else if (r.roomType === 'key_vault') {
    // Small ceremonial vault with a central carpet pad for the floor's special key!
    setTile(r.cx, r.cy, Tile.CarpetRed);
  } else if (r.roomType === 'pillar_arena') {
    setTile(r.x + 1, r.y + 1, Tile.Pillar);
    setTile(r.x + r.w - 2, r.y + 1, Tile.Pillar);
    setTile(r.x + 1, r.y + r.h - 2, Tile.Pillar);
    setTile(r.x + r.w - 2, r.y + r.h - 2, Tile.Pillar);
  } else if (r.roomType === 'flooded_bridge') {
    // Only appears in GRAND rooms (>= 7x6): wide canal fed by a wall sewer grate + flammable wooden bridge across!
    const horizCanal = Math.random() < 0.5;
    if (horizCanal) {
      const canalY = r.cy;
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, canalY, Tile.Water);
        if (canalY - 1 >= r.y + 1 && Math.random() < 0.65) setTile(x, canalY - 1, Tile.Water);
        if (canalY + 1 < r.y + r.h - 1 && Math.random() < 0.55) setTile(x, canalY + 1, Tile.Water);
      }
      const bridgeX = r.x + 1 + Math.floor(Math.random() * Math.max(1, r.w - 2));
      for (let y = canalY - 1; y <= canalY + 1; y++) {
        if (y >= r.y && y < r.y + r.h && getTile(bridgeX, y) === Tile.Water) {
          setTile(bridgeX, y, Tile.Bridge);
        }
      }
    } else {
      const canalX = r.cx;
      if (getTile(canalX, r.y - 1) === Tile.Wall && sewerDrains) {
        sewerDrains.push({ x: canalX, y: r.y - 1 });
      }
      for (let y = r.y; y < r.y + r.h; y++) {
        setTile(canalX, y, Tile.Water);
        if (canalX - 1 >= r.x + 1 && Math.random() < 0.6) setTile(canalX - 1, y, Tile.Water);
        if (canalX + 1 < r.x + r.w - 1 && Math.random() < 0.5) setTile(canalX + 1, y, Tile.Water);
      }
      const bridgeY = r.y + 1 + Math.floor(Math.random() * Math.max(1, r.h - 2));
      for (let x = canalX - 1; x <= canalX + 1; x++) {
        if (x >= r.x && x < r.x + r.w && getTile(x, bridgeY) === Tile.Water) {
          setTile(x, bridgeY, Tile.Bridge);
        }
      }
    }
  } else if (r.roomType === 'overgrown_grove') {
    // Dense tall grass & asymmetric edge water seepage — rich stealth ambush & fire-spread arena!
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (x === r.cx && y === r.cy) continue;
        if (Math.random() < 0.64) setTile(x, y, Tile.Grass);
      }
    }
    if (Math.random() < 0.55) pourFromSewerDrain(Math.max(3, Math.floor((r.w * r.h) * 0.2)), true);
  } else if (r.roomType === 'submerged_chamber') {
    // Asymmetric sewer-fed flooded chamber: water pours from a wall drain grate into edges & pool!
    const targetWater = Math.max(8, Math.floor(r.w * r.h * 0.56));
    pourFromSewerDrain(targetWater, true);
    // Optional second smaller puddle & damp grass tufts along dry edges
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (getTile(x, y) === Tile.Floor && Math.random() < 0.16) setTile(x, y, Tile.Grass);
      }
    }
  } else if (r.roomType === 'feast_grove') {
    // Spacious Hunt / Deer Room (Av Korusu): Carpeted with flat green Meadow ground (Tile.Meadow),
    // with only sparse decorative clumps of tall searchable/flammable Grass (Tile.Grass) so tall grass isn't everywhere!
    const canPlacePillar = (px: number, py: number): boolean => {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = px + dx;
        const ny = py + dy;
        const nt = getTile(nx, ny);
        if (nt === Tile.DoorClosed || nt === Tile.DoorOpen) return false;
        const outside = nx < r.x || nx >= r.x + r.w || ny < r.y || ny >= r.y + r.h;
        if (outside && nt !== Tile.Wall && nt !== Tile.Void) return false;
      }
      return true;
    };
    const placePillarSafe = (px: number, py: number) => {
      if (canPlacePillar(px, py)) setTile(px, py, Tile.Pillar);
    };

    // Base lush green meadow floor across the entire room!
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, Tile.Meadow);
      }
    }

    const variant = Math.floor(Math.random() * 4);
    if (variant === 0) {
      // Variant A: Open green meadow with sparse tall-grass bushes, 2 boulders & corner dew spring
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (Math.random() < 0.22) setTile(x, y, Tile.Grass);
        }
      }
      placePillarSafe(r.x + 1, r.y + 1);
      placePillarSafe(r.x + r.w - 2, r.y + r.h - 2);
      setTile(r.x + r.w - 2, r.y + 1, Tile.Water);
      setTile(r.x + r.w - 1, r.y + 1, Tile.Water);
    } else if (variant === 1) {
      // Variant B: a clear hunter's trail through the meadow with sparse tall grass along the borders
      const horizPath = r.w >= r.h;
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const onTrail = horizPath
            ? y === r.cy + ((x % 3 === 0) ? 0 : (x % 3 === 1 ? -1 : 0))
            : x === r.cx + ((y % 3 === 0) ? 0 : (y % 3 === 1 ? -1 : 0));
          if (!onTrail && Math.random() < 0.24) setTile(x, y, Tile.Grass);
        }
      }
      placePillarSafe(r.x + 1, r.y + r.h - 2);
      placePillarSafe(r.x + r.w - 2, r.y + 1);
    } else if (variant === 2) {
      // Variant C: open meadow clearing ringed by taller brush in the corners
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const nx = (x - r.cx) / (r.w * 0.52);
          const ny = (y - r.cy) / (r.h * 0.52);
          const d2 = nx * nx + ny * ny;
          if (d2 > 1.08 ? Math.random() < 0.55 : Math.random() < 0.14) setTile(x, y, Tile.Grass);
        }
      }
      placePillarSafe(r.x, r.y);
      placePillarSafe(r.x + r.w - 1, r.y);
      placePillarSafe(r.x, r.y + r.h - 1);
      placePillarSafe(r.x + r.w - 1, r.y + r.h - 1);
    } else {
      // Variant D: 4-Pillar Garden Pavilion — lush meadow floor with 4 inner pillars & scattered bushes
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          if (Math.random() < 0.22) setTile(x, y, Tile.Grass);
        }
      }
      placePillarSafe(r.x + 2, r.y + 2);
      placePillarSafe(r.x + r.w - 3, r.y + 2);
      placePillarSafe(r.x + 2, r.y + r.h - 3);
      placePillarSafe(r.x + r.w - 3, r.y + r.h - 3);
    }
    // Always keep the room center clean walkable Meadow so the chest/deer have clear visibility!
    setTile(r.cx, r.cy, Tile.Meadow);
  } else if (r.roomType === 'trap_vault') {
    // Ring of hidden traps around the center treasure chest!
    const ring: Array<[number, number]> = [
      [r.cx - 1, r.cy - 1], [r.cx + 1, r.cy - 1],
      [r.cx - 1, r.cy + 1], [r.cx + 1, r.cy + 1],
    ];
    for (const [tx, ty] of ring) {
      if (tx >= r.x && ty >= r.y && tx < r.x + r.w && ty < r.y + r.h && getTile(tx, ty) === Tile.Floor) {
        if (Math.random() < 0.78) setTile(tx, ty, Tile.TrapHidden);
      }
    }
  } else if (r.roomType === 'valve_chamber') {
    // Flood most of the valve chamber so turning the valve dramatically drains it!
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        if (x !== r.cx || y !== r.cy) setTile(x, y, Tile.Water);
      }
    }
  } else if (r.roomType === 'smelter_room') {
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (getTile(x, y) === Tile.Floor) setTile(x, y, Tile.ForgeFloor);
      }
    }
  } else if (r.roomType === 'silent_library' || r.roomType === 'scales_chamber') {
    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      if (getTile(x, r.cy) === Tile.Floor) setTile(x, r.cy, Tile.CarpetRed);
    }
  } else if (COAT_ROOMS.includes(r.roomType)) {
    const near = (x: number, y: number) => Math.max(Math.abs(x - r.cx), Math.abs(y - r.cy));
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (getTile(x, y) !== Tile.Floor) continue;
        const d = near(x, y);
        if (r.roomType === 'ember_trough') setTile(x, y, Tile.ForgeFloor);
        else if (r.roomType === 'moon_basin' && d <= 1) setTile(x, y, Tile.ShrineFloor);
        else if (r.roomType === 'venom_vat' && d > 1 && Math.random() < 0.26) setTile(x, y, Tile.Grass);
      }
    }
    setTile(r.cx, r.cy, Tile.CoatBasin);
  } else if (r.roomType === 'monster_sanctuary') {
    // Wide grand pillared Monster Sanctuary tailored to the biome's atmosphere!
    const safePillar = (px: number, py: number) => {
      if (px <= r.x || px >= r.x + r.w - 1 || py <= r.y || py >= r.y + r.h - 1) return;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nt = getTile(px + dx, py + dy);
        if (nt === Tile.DoorClosed || nt === Tile.DoorOpen) return;
      }
      setTile(px, py, Tile.Pillar);
    };
    // Symmetrical colonnade rows of pillars along the hall
    const colXs = r.w >= 9 ? [r.x + 2, r.cx, r.x + r.w - 3] : [r.x + 1, r.x + r.w - 2];
    const colYs = r.h >= 9 ? [r.y + 2, r.cy, r.y + r.h - 3] : [r.y + 1, r.y + r.h - 2];
    for (const px of colXs) {
      for (const py of colYs) {
        if (px === r.cx && py === r.cy) continue;
        safePillar(px, py);
      }
    }
    // Biome-flavored floor detail
    if ((terrain?.roomSeep ?? 0) >= 0.6) {
      pourFromSewerDrain(Math.max(4, Math.floor(r.w * r.h * 0.22)), true);
    } else if ((terrain?.vents?.[1] ?? 0) > 0) {
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) {
        for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
          if (getTile(x, y) === Tile.Floor && Math.random() < 0.45) setTile(x, y, Tile.ForgeFloor);
        }
      }
    } else {
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        if (getTile(x, r.cy) === Tile.Floor) setTile(x, r.cy, Tile.CarpetRed);
      }
    }
  } else if (r.roomType === 'spell_shrine') {
    // Arcane Spell Shrine: paved with inlaid ShrineFloor + 4 symmetrical sanctuary pillars!
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, Tile.ShrineFloor);
      }
    }
    const corners: Array<[number, number]> = [
      [r.x + 1, r.y + 1],
      [r.x + r.w - 2, r.y + 1],
      [r.x + 1, r.y + r.h - 2],
      [r.x + r.w - 2, r.y + r.h - 2],
    ];
    for (const [px, py] of corners) {
      if (px !== r.cx || py !== r.cy) setTile(px, py, Tile.Pillar);
    }
    setTile(r.cx, r.cy, Tile.ShrineFloor);
  } else if (r.roomType === 'master_hut') {
    // Weapon Master's Cabin: warm timber floor with cozy corner rug!
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        setTile(x, y, Tile.HutFloor);
      }
    }
    setTile(r.cx, r.cy, Tile.CarpetRed);
  } else if (r.roomType === 'standard') {
    // Asymmetric edge sewer trickle + organic grass (how much depends on the biome) & hidden traps!
    if (Math.random() < (terrain?.roomSeep ?? 0.35)) {
      pourFromSewerDrain(3 + Math.floor(Math.random() * 4), true);
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (getTile(x, y) === Tile.Floor && Math.random() < (terrain?.grass ?? 0.14)) setTile(x, y, Tile.Grass);
      }
    }
    if (Math.random() < 0.42) {
      const tx = r.x + 1 + Math.floor(Math.random() * Math.max(1, r.w - 2));
      const ty = r.y + 1 + Math.floor(Math.random() * Math.max(1, r.h - 2));
      if (getTile(tx, ty) === Tile.Floor) setTile(tx, ty, Tile.TrapHidden);
    }
  }
}
