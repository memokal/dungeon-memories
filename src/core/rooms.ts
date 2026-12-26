import { EnemyKind, RoomTypeId, Tile } from './types';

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
  guaranteedChest?: boolean;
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
  enemyBudgetMin: number;
  enemyBudgetMax: number;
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
    guaranteedChest: true,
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
};

/**
 * Controlled-Random Depth Profiles:
 * Each depth band specifies EXACT floor size, room counts, guaranteed & optional room quotas,
 * enemy budgets, and enemy weights. Easy to tune later without touching dungeon generator logic!
 */
export const FLOOR_PROFILES: FloorGenerationProfile[] = [
  {
    id: 'depth_1_intro',
    minDepth: 1,
    maxDepth: 1,
    mapWidth: 34,
    mapHeight: 34,
    roomCountMin: 8,
    roomCountMax: 10,
    maxSpecialRooms: 7,
    enemyBudgetMin: 6,
    enemyBudgetMax: 8,
    maxActiveEnemies: 6,
    respawnIntervalTurns: 28,
    respawnChance: 0.55,
    quotas: [
      { roomType: 'forge', minCount: 1, maxCount: 1 },
      { roomType: 'armory', minCount: 1, maxCount: 1 },
      { roomType: 'duelist_hall', minCount: 1, maxCount: 1 },
      { roomType: 'key_vault', minCount: 0, maxCount: 1, chance: 0.65 },
      { roomType: 'overgrown_grove', minCount: 1, maxCount: 1 },
      { roomType: 'submerged_chamber', minCount: 1, maxCount: 1 },
    ],
    optionalPool: ['flooded_bridge', 'pillar_arena', 'trap_vault', 'key_vault', 'overgrown_grove', 'submerged_chamber'],
    enemyWeights: [
      { kind: 'rat', weight: 52 },
      { kind: 'slime', weight: 32 },
      { kind: 'wraith', weight: 16 },
    ],
  },
  {
    id: 'depth_2_3_upper',
    minDepth: 2,
    maxDepth: 3,
    mapWidth: 34,
    mapHeight: 34,
    roomCountMin: 9,
    roomCountMax: 11,
    maxSpecialRooms: 7,
    enemyBudgetMin: 8,
    enemyBudgetMax: 11,
    maxActiveEnemies: 8,
    respawnIntervalTurns: 24,
    respawnChance: 0.60,
    quotas: [
      { roomType: 'forge', minCount: 0, maxCount: 1, chance: 0.65 },
      { roomType: 'armory', minCount: 0, maxCount: 1, chance: 0.7 },
      { roomType: 'duelist_hall', minCount: 0, maxCount: 1, chance: 0.65 },
      { roomType: 'overgrown_grove', minCount: 1, maxCount: 2, chance: 0.45 },
      { roomType: 'submerged_chamber', minCount: 1, maxCount: 2, chance: 0.45 },
    ],
    optionalPool: ['flooded_bridge', 'pillar_arena', 'trap_vault', 'key_vault', 'overgrown_grove', 'submerged_chamber', 'armory', 'duelist_hall'],
    enemyWeights: [
      { kind: 'rat', weight: 22 },
      { kind: 'slime', weight: 28 },
      { kind: 'skeleton', weight: 30 },
      { kind: 'wraith', weight: 20 },
    ],
  },
  {
    id: 'depth_4_plus_deep',
    minDepth: 4,
    maxDepth: 99,
    mapWidth: 36,
    mapHeight: 36,
    roomCountMin: 10,
    roomCountMax: 12,
    maxSpecialRooms: 8,
    enemyBudgetMin: 10,
    enemyBudgetMax: 14,
    maxActiveEnemies: 10,
    respawnIntervalTurns: 20,
    respawnChance: 0.65,
    quotas: [
      { roomType: 'forge', minCount: 1, maxCount: 1 },
      { roomType: 'armory', minCount: 1, maxCount: 1 },
      { roomType: 'duelist_hall', minCount: 0, maxCount: 1, chance: 0.7 },
      { roomType: 'overgrown_grove', minCount: 1, maxCount: 2, chance: 0.45 },
      { roomType: 'submerged_chamber', minCount: 1, maxCount: 2, chance: 0.45 },
    ],
    optionalPool: ['pillar_arena', 'flooded_bridge', 'trap_vault', 'key_vault', 'overgrown_grove', 'submerged_chamber', 'duelist_hall'],
    enemyWeights: [
      { kind: 'slime', weight: 18 },
      { kind: 'skeleton', weight: 32 },
      { kind: 'wraith', weight: 22 },
      { kind: 'warden', weight: 28 },
    ],
  },
];

export function getFloorProfile(depth: number): FloorGenerationProfile {
  return (
    FLOOR_PROFILES.find((p) => depth >= p.minDepth && depth <= p.maxDepth) ??
    FLOOR_PROFILES[FLOOR_PROFILES.length - 1]
  );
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
export function assignControlledRoomMechanics(
  rooms: RoomRect[],
  depth: number,
  profile: FloorGenerationProfile
): void {
  const counts: Partial<Record<RoomTypeId, number>> = {};
  let specialUsed = 0;

  const available = () => rooms.filter((r) => r.roomType === 'standard');

  const tryPlace = (roomType: RoomTypeId): boolean => {
    const def = ROOM_REGISTRY[roomType];
    if (!def || depth < def.minDepth || depth > def.maxDepth) return false;
    const cur = counts[roomType] ?? 0;
    if (cur >= def.maxPerFloor) return false;
    if (specialUsed >= profile.maxSpecialRooms) return false;

    const candidates = available().filter((r) => r.w >= def.minWidth && r.h >= def.minHeight);
    if (candidates.length === 0) return false;

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    chosen.roomType = roomType;
    counts[roomType] = cur + 1;
    specialUsed++;
    return true;
  };

  // Pass 1: Guaranteed minimum quotas first (every floor obeys its guaranteed room rules!)
  for (const q of profile.quotas) {
    for (let i = 0; i < q.minCount; i++) {
      tryPlace(q.roomType);
    }
  }

  // Pass 2: Probabilistic extra quotas up to maxCount
  for (const q of profile.quotas) {
    const extraMax = Math.max(0, q.maxCount - (counts[q.roomType] ?? 0));
    const chance = q.chance ?? 1;
    for (let i = 0; i < extraMax; i++) {
      if (Math.random() < chance) tryPlace(q.roomType);
    }
  }

  // Pass 3: Fill remaining special room budget from weighted optionalPool
  let safety = 12;
  while (specialUsed < profile.maxSpecialRooms && available().length > 1 && safety-- > 0) {
    const eligible = profile.optionalPool.filter((rt) => {
      const def = ROOM_REGISTRY[rt];
      if (!def || depth < def.minDepth || depth > def.maxDepth) return false;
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
  sewerDrains?: Array<{ x: number; y: number }>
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
  } else if (r.roomType === 'standard') {
    // Asymmetric edge sewer trickle in ~35% of standard rooms + organic grass & hidden traps!
    if (Math.random() < 0.35) {
      pourFromSewerDrain(3 + Math.floor(Math.random() * 4), true);
    }
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        if (getTile(x, y) === Tile.Floor && Math.random() < 0.14) setTile(x, y, Tile.Grass);
      }
    }
    if (Math.random() < 0.42) {
      const tx = r.x + 1 + Math.floor(Math.random() * Math.max(1, r.w - 2));
      const ty = r.y + 1 + Math.floor(Math.random() * Math.max(1, r.h - 2));
      if (getTile(tx, ty) === Tile.Floor) setTile(tx, ty, Tile.TrapHidden);
    }
  }
}
