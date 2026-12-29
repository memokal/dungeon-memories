/**
 * BAĞLI KATLAR
 * Kuyu: üst katta oluktan itilen taş, alt kattaki Kuyu Kapısı'nın levhasına oturur.
 * Kurallı kat: arada bir kat karanlıktır ya da su altındadır; kuralı bozan tek nesne o katta durur.
 */
import { hasLineOfSight, isWalkableTile, Point } from './fov';
import { DungeonFloor, Enemy, Item, RoomPlacementMeta, Tile } from './types';

export type FloorRule = 'dark' | 'flood';

/** Karanlık katta ışıksız görüş, ışıkta duranın görülebildiği uzaklık ve canavarın karanlıktaki görüşü */
export const DARK_SIGHT = 3;
export const DARK_REACH = 9;
export const DARK_ENEMY_SIGHT = 2.6;
export const TORCH_REACH = 4.6;
/** Su basmış katta suda durana inen yakın darbe */
export const WADE_HIT = 1.3;

export const RULE_INFO: Record<FloorRule, { name: string; hint: string; done: string }> = {
  dark: { name: 'Karanlık Kat', hint: 'Karanlık Kat: Meşaleler sönmüş. Sen az görürsün, karanlıkta onlar da seni. Dokunduğun meşale yanar. Ulu Ocak bütün katı aydınlatır.', done: 'Ulu Ocak tutuştu, meşaleler sırayla yandı.' },
  flood: { name: 'Su Basmış Kat', hint: 'Su Basmış Kat: Suda duran darbeyi ağır yer; sen de, onlar da. Kuru tümsekte dövüş. Ateş suda tutmaz. Tıkacı çekersen kat boşalır.', done: 'Tıkaç çıktı, bütün katın suyu çekildi.' },
};
export const WELL_HINT = 'Kuyu: Taşı oluğu boyunca iterek kuyuya düşür. Alt kattaki bir kapının levhasına oturur.';

type Rnd = () => number;
const near8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
const near4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];

interface Gen { floor: DungeonFloor; enemies: Enemy[]; items: Item[]; nextId: number }

const at = (f: DungeonFloor, x: number, y: number): Tile => (x < 0 || y < 0 || x >= f.width || y >= f.height ? Tile.Void : (f.tiles[y * f.width + x] as Tile));
const put = (f: DungeonFloor, x: number, y: number, t: Tile): void => { f.tiles[y * f.width + x] = t; };

/** Üstünde ya da yanında işi olan kareler */
function busyCells(g: Gen): Set<string> {
  const f = g.floor, out = new Set<string>(), add = (p: { x?: number; y?: number } | undefined) => { if (p?.x !== undefined && p.y !== undefined) out.add(`${p.x},${p.y}`); };
  add({ x: f.spawnX, y: f.spawnY }); add({ x: f.stairsX, y: f.stairsY }); add(f.altStairs); add(f.merchant); add(f.weaponMaster);
  for (const l of [f.roomProps, f.emberVents, f.webs, g.items, g.enemies]) for (const p of l ?? []) add(p);
  for (const t of f.trials ?? []) { add(t); add({ x: t.x - t.dx, y: t.y - t.dy }); for (const p of t.path ?? []) add(p); }
  return out;
}

/** Sekiz yanı da basılabilir düz kare: buraya konan taş hiçbir yolu kapatmaz. */
function roomy(f: DungeonFloor, busy: Set<string>, x: number, y: number): boolean {
  const here = at(f, x, y);
  if ((here !== Tile.Floor && here !== Tile.Grass && here !== Tile.GrassTrampled && here !== Tile.Water) || busy.has(`${x},${y}`)) return false;
  return near8.every(([dx, dy]) => { const t = at(f, x + dx, y + dy); return isWalkableTile(t) && t !== Tile.StairsDown && t !== Tile.DoorClosed; });
}

/** Girişten kapı açmadan yürünebilen kareler: kuralı bozan nesne sınavın ardına düşmez */
function openCells(f: DungeonFloor): Uint8Array {
  const seen = new Uint8Array(f.tiles.length), q = [f.spawnY * f.width + f.spawnX];
  seen[q[0]] = 1;
  while (q.length) {
    const c = q.pop()!;
    for (const o of [1, -1, f.width, -f.width]) if (!seen[c + o] && isWalkableTile(f.tiles[c + o] as Tile)) { seen[c + o] = 1; q.push(c + o); }
  }
  return seen;
}

const PLAIN_ROOMS = new Set(['standard', 'pillar_arena', 'monster_sanctuary', 'exit', 'overgrown_grove', 'submerged_chamber']);
/** Kendi işi olan odalar: ocak ve tıkaç buraya konmaz */
const BUSY_ROOMS = new Set(['forge', 'armory', 'master_hut', 'spell_shrine', 'smelter_room', 'feast_grove', 'crumbling_floor', 'mirror_corridor', 'memory_chamber']);
/** Sınavı odanın kendisi olan yerler; Ayna Odası'nın ışığı da önüne taş ya da kuyu istemez */
const ruledRoom = (f: DungeonFloor, r: RoomPlacementMeta): boolean => (f.trials ?? []).some((t) => t.room === r.id)
  || (f.roomProps ?? []).some((p) => (p.kind === 'trial_lamp' || p.kind === 'trial_mirror') && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h);

/**
 * Kuyuyu kurar: taş, bir dönüşlü oluk ve sonunda kuyu. Taşın her durağında arkasına geçilebilir,
 * bu yüzden sıkışıp kalmaz.
 */
export function placeWell(g: Gen, rnd: Rnd = Math.random): boolean {
  const f = g.floor, busy = busyCells(g);
  const plans: Array<{ path: Point[]; room: number; s: number }> = [];
  for (const r of f.rooms) {
    if (!PLAIN_ROOMS.has(r.roomType) || ruledRoom(f, r)) continue;
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      if (!roomy(f, busy, x, y)) continue;
      for (const [dx, dy] of near4) for (const side of [-1, 1]) for (let a = 1; a <= 3; a++) for (let b = 1; b <= 3; b++) {
        const path = [{ x, y }];
        for (let i = 1; i <= a; i++) path.push({ x: x + dx * i, y: y + dy * i });
        const c = path[a], ex = dy * side, ey = dx * side;
        for (let i = 1; i <= b; i++) path.push({ x: c.x + ex * i, y: c.y + ey * i });
        if (a + b < 3 || !path.every((p) => roomy(f, busy, p.x, p.y))) continue;
        // İtecek yer: taşın ve dönüşün arkası, başka işi olmayan bir kare
        if ([{ x: x - dx, y: y - dy }, { x: c.x - ex, y: c.y - ey }].some((p) => !isWalkableTile(at(f, p.x, p.y)) || at(f, p.x, p.y) === Tile.TrapHidden || busy.has(`${p.x},${p.y}`))) continue;
        plans.push({ path, room: r.id, s: Math.min(a + b, 5) + rnd() * 2.5 });
      }
    }
  }
  const best = plans.sort((p, q) => q.s - p.s)[0];
  if (!best) return false;
  const stone = best.path[0], hole = best.path[best.path.length - 1];
  put(f, stone.x, stone.y, Tile.TrialStone);
  put(f, hole.x, hole.y, Tile.Chasm);
  (f.roomProps ??= []).push(
    { id: g.nextId++, kind: 'well', x: hole.x, y: hole.y, roomId: best.room },
    { id: g.nextId++, kind: 'well_stone', x: stone.x, y: stone.y, roomId: best.room },
  );
  f.well = { path: best.path, at: 0 };
  return true;
}

/** Taşı bir adım ilerletmek için durulacak kare */
export function pushSpot(w: { path: Point[]; at: number }): Point {
  const a = w.path[w.at], b = w.path[w.at + 1];
  return { x: 2 * a.x - b.x, y: 2 * a.y - b.y };
}

/** Kuyunun boş kalması gereken kareleri: oluk ve itme yerleri */
export function wellCells(w: { path: Point[]; at: number } | undefined): Point[] {
  return w ? [...w.path, ...w.path.slice(0, -1).map((_, at) => pushSpot({ path: w.path, at }))] : [];
}

/** Kuralı bozan nesne: girişten uzak bir odada, çevresi açık */
function placeSwitch(g: Gen, kind: 'great_brazier' | 'floor_plug', rnd: Rnd): boolean {
  const f = g.floor, busy = busyCells(g), open = openCells(f);
  for (const p of wellCells(f.well)) busy.add(`${p.x},${p.y}`);
  const spots: Array<{ x: number; y: number; room: number; s: number }> = [];
  for (const r of f.rooms) {
    if (r.roomType === 'start' || BUSY_ROOMS.has(r.roomType) || ruledRoom(f, r)) continue;
    const spare = PLAIN_ROOMS.has(r.roomType) && r.roomType !== 'exit' ? 0 : -14;
    for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      if (!open[y * f.width + x] || !roomy(f, busy, x, y)) continue;
      const mid = Math.hypot(x - (r.x + r.w / 2), y - (r.y + r.h / 2));
      spots.push({ x, y, room: r.id, s: Math.min(18, Math.hypot(x - f.spawnX, y - f.spawnY)) - mid * 1.2 + rnd() * 6 + spare });
    }
  }
  const best = spots.sort((a, b) => b.s - a.s)[0];
  if (!best) return false;
  put(f, best.x, best.y, Tile.TrialStone);
  (f.roomProps ??= []).push({ id: g.nextId++, kind, x: best.x, y: best.y, roomId: best.room });
  return true;
}

/** Katı kurala sokar. Nesneye yer yoksa kural da gelmez. */
export function applyFloorRule(g: Gen, rule: FloorRule, rnd: Rnd = Math.random): boolean {
  const f = g.floor;
  if (!placeSwitch(g, rule === 'dark' ? 'great_brazier' : 'floor_plug', rnd)) return false;
  f.rule = rule;
  if (rule === 'dark') {
    // Giriş odasının meşaleleri yanık kalır: ışığın ne işe yaradığını o oda öğretir.
    const home = f.rooms.find((r) => r.roomType === 'start');
    for (const t of f.torches) t.out = !(home && t.x >= home.x && t.x < home.x + home.w && t.y >= home.y - 1 && t.y <= home.y + home.h);
    return true;
  }
  const busy = busyCells(g), dry = new Set<string>(busy);
  for (const p of wellCells(f.well)) dry.add(`${p.x},${p.y}`);
  // Su altında kalmayan tümsekler: her odada bir iki tane
  const mounds: Array<Point & { r: number }> = [{ x: f.spawnX, y: f.spawnY, r: 1.5 }, { x: f.stairsX, y: f.stairsY, r: 1.5 }];
  for (const r of f.rooms) for (let i = 0; i < 1 + Math.floor((r.w * r.h) / 34); i++) mounds.push({ x: r.x + rnd() * r.w, y: r.y + rnd() * r.h, r: 0.9 + rnd() * 0.9 });
  const skip = f.rooms.filter((r) => ruledRoom(f, r) || ['forge', 'armory', 'master_hut', 'spell_shrine', 'smelter_room'].includes(r.roomType));
  const inside = (r: { x: number; y: number; w: number; h: number }, x: number, y: number) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  const wet: number[] = [];
  for (let y = 1; y < f.height - 1; y++) for (let x = 1; x < f.width - 1; x++) {
    if (at(f, x, y) !== Tile.Floor || dry.has(`${x},${y}`)) continue;
    if (skip.some((r) => inside(r, x, y)) || (f.trials ?? []).some((t) => inside(t.vault, x, y))) continue;
    if (mounds.some((m) => Math.hypot(m.x - x, m.y - y) <= m.r)) continue;
    put(f, x, y, Tile.Water);
    wet.push(y * f.width + x);
  }
  // Suyun altında kalanlar tıkaç çekilince ortaya çıkar
  const open = openCells(f), far = wet.filter((i) => open[i] && Math.hypot((i % f.width) - f.spawnX, Math.floor(i / f.width) - f.spawnY) > 6);
  f.sunk = [0, 1, 2].map(() => far[Math.floor(rnd() * far.length)]).filter((i): i is number => i !== undefined);
  f.emberVents = [];
  return true;
}

/** Karanlık katta aydınlık kareler */
export function lightMap(f: DungeonFloor, enemies: readonly Enemy[]): Uint8Array {
  const lit = new Uint8Array(f.width * f.height);
  const glow = (x: number, y: number, r: number, wall = false) => {
    // Duvardaki meşalenin ışığı önündeki kareden yayılır
    const oy = wall ? y + 1 : y;
    lit[y * f.width + x] = 1;
    for (let cy = Math.max(0, Math.floor(oy - r)); cy <= Math.min(f.height - 1, Math.ceil(oy + r)); cy++) for (let cx = Math.max(0, Math.floor(x - r)); cx <= Math.min(f.width - 1, Math.ceil(x + r)); cx++) {
      if (!lit[cy * f.width + cx] && Math.hypot(cx - x, cy - oy) <= r && hasLineOfSight(f, x, oy, cx, cy)) lit[cy * f.width + cx] = 1;
    }
  };
  for (const t of f.torches) if (!t.out) glow(t.x, t.y, TORCH_REACH, true);
  for (const p of f.roomProps ?? []) if ((p.kind === 'campfire' && !p.used) || p.kind === 'smelter' || p.kind === 'memory_altar') glow(p.x, p.y, 2.6);
  for (const z of f.hazards ?? []) if (z.kind === 'fire') glow(z.x, z.y, 2.2);
  for (const s of f.moonShafts) glow(s.x, s.y, 1.6);
  for (const z of f.lightZones ?? []) glow(z.cx, z.cy, 3);
  for (const t of f.trials ?? []) if (at(f, t.x, t.y) === Tile.FlameGate) glow(t.x, t.y, 2.2);
  if (f.merchant) glow(f.merchant.x, f.merchant.y, 2.8);
  for (const e of enemies) if (e.hp > 0 && (e.burnTurns ?? 0) > 0) glow(e.x, e.y, 2);
  return lit;
}
