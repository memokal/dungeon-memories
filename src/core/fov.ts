import { DungeonFloor, Tile } from './types';

// Note: Tile.Meadow is flat walkable green meadow ground and does NOT block sight (unlike tall Tile.Grass).
export function isOpaque(tile: Tile): boolean {
  return (
    tile === Tile.Void ||
    tile === Tile.Wall ||
    tile === Tile.DoorClosed ||
    tile === Tile.DoorFrozen ||
    tile === Tile.DoorLocked ||
    tile === Tile.SecretDoor ||
    tile === Tile.Pillar ||
    tile === Tile.EyeGate ||
    tile === Tile.Grass
  );
}

/** Duman, buhar ve Taş Sur uzun çimen gibi davranır: kendisi görünür, ötesi görünmez. */
function cloudTiles(floor: DungeonFloor): Set<number> | null {
  let out: Set<number> | null = null;
  for (const z of floor.films ?? []) if (z.kind === 'smoke' || z.kind === 'steam') (out ??= new Set()).add(z.y * floor.width + z.x);
  for (const b of floor.blocks ?? []) if (b.turns !== undefined) (out ??= new Set()).add(b.y * floor.width + b.x);
  return out;
}

/**
 * Checks whether a clear visual line of sight exists from (x0, y0) to (x1, y1),
 * blocked by walls, closed doors, pillars, and tall untrampled Grass!
 */
export function hasLineOfSight(floor: DungeonFloor, x0: number, y0: number, x1: number, y1: number): boolean {
  let x = x0;
  let y = y0;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  const cloud = cloudTiles(floor);
  while (x !== x1 || y !== y1) {
    const e2 = err * 2;
    if (e2 > -dy) { err -= dy; x += sx; }
    if (e2 < dx) { err += dx; y += sy; }
    if (x === x1 && y === y1) return true;
    if (x < 0 || y < 0 || x >= floor.width || y >= floor.height) return false;
    if (isOpaque(floor.tiles[y * floor.width + x] as Tile) || cloud?.has(y * floor.width + x)) return false;
  }
  return true;
}

export function isWalkableTile(tile: Tile): boolean {
  return (
    tile !== Tile.Void &&
    tile !== Tile.Wall &&
    tile !== Tile.DoorFrozen &&
    tile !== Tile.DoorLocked &&
    tile !== Tile.Rubble &&
    tile !== Tile.SecretDoor &&
    tile !== Tile.Pillar &&
    tile !== Tile.ForgeAnvil &&
    tile !== Tile.ArmorBench &&
    tile !== Tile.CoatBasin &&
    tile !== Tile.Barricade &&
    tile !== Tile.FlameGate &&
    tile !== Tile.IronGate &&
    tile !== Tile.TrialStone &&
    tile !== Tile.Chasm &&
    tile !== Tile.DeepWater &&
    tile !== Tile.EyeGate &&
    tile !== Tile.ArmorRack &&
    tile !== Tile.ArmorRackEmpty &&
    tile !== Tile.ArmoryCrate &&
    tile !== Tile.ArmoryShields &&
    tile !== Tile.BanquetTable &&
    tile !== Tile.OrnateChair &&
    tile !== Tile.StatueInert
  );
}

/** dark: karanlık katta near uzaklığından ötesi yalnız ışık varsa görünür */
export function computeFOV(floor: DungeonFloor, ox: number, oy: number, radius = 7, dark?: { near: number; lit: Uint8Array }): void {
  const { width, height, tiles, visible, explored } = floor;
  visible.fill(0);

  const setVis = (x: number, y: number) => {
    const idx = y * width + x;
    visible[idx] = 1;
    explored[idx] = 1;
  };

  setVis(ox, oy);

  const cloud = cloudTiles(floor);
  const rays = 220;
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * Math.PI * 2;
    const dx = Math.cos(ang) * 0.45;
    const dy = Math.sin(ang) * 0.45;
    let x = ox + 0.5;
    let y = oy + 0.5;
    const maxSteps = Math.ceil(radius / 0.45);

    for (let s = 0; s < maxSteps; s++) {
      x += dx;
      y += dy;
      const ix = x | 0;
      const iy = y | 0;
      if (ix < 0 || iy < 0 || ix >= width || iy >= height) break;
      const distSq = (ix - ox) * (ix - ox) + (iy - oy) * (iy - oy);
      if (distSq > radius * radius + 1) break;

      if (!dark || distSq <= dark.near * dark.near + 1 || dark.lit[iy * width + ix]) setVis(ix, iy);
      if ((ix !== ox || iy !== oy) && (isOpaque(tiles[iy * width + ix] as Tile) || cloud?.has(iy * width + ix))) break;
    }
  }
}

export interface Point {
  x: number;
  y: number;
}

/**
 * 8-directional A* pathfinding (no corner cutting past solid walls/pillars).
 */
export function findPath(
  floor: DungeonFloor,
  sx: number,
  sy: number,
  gx: number,
  gy: number,
  isBlocked?: (x: number, y: number) => boolean,
  ignoreExplored = false,
  /** Kilitli kapı ve molozdan da geçir: canavar kıra kıra gelir */
  throughBlocks = false,
  /** Süzülürken uçurumun üstünden */
  overChasm = false
): Point[] {
  const { width, height, tiles, explored } = floor;
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return [];
  if (sx === gx && sy === gy) return [];

  const goalTile = tiles[gy * width + gx] as Tile;
  if (!isWalkableTile(goalTile) && !(overChasm && (goalTile === Tile.Chasm || goalTile === Tile.DeepWater))) return [];

  const size = width * height;
  const gScore = new Float32Array(size);
  gScore.fill(1e9);
  const cameFrom = new Int32Array(size);
  cameFrom.fill(-1);
  const closed = new Uint8Array(size);

  const startIdx = sy * width + sx;
  const goalIdx = gy * width + gx;
  gScore[startIdx] = 0;

  const open: Array<[number, number]> = [[Math.hypot(gx - sx, gy - sy), startIdx]];
  const dirs = [
    [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
    [1, 1, 1.41], [-1, 1, 1.41], [1, -1, 1.41], [-1, -1, 1.41],
  ];

  while (open.length > 0) {
    let best = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i][0] < open[best][0]) best = i;
    }
    const cur = open[best][1];
    open[best] = open[open.length - 1];
    open.pop();

    if (cur === goalIdx) {
      const path: Point[] = [];
      let p = cur;
      while (p !== startIdx && p !== -1) {
        path.push({ x: p % width, y: (p / width) | 0 });
        p = cameFrom[p];
      }
      path.reverse();
      return path;
    }

    if (closed[cur]) continue;
    closed[cur] = 1;

    const cx = cur % width;
    const cy = (cur / width) | 0;

    for (const [dx, dy, cost] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

      const nIdx = ny * width + nx;
      if (closed[nIdx]) continue;

      const nTile = tiles[nIdx] as Tile;
      const bar = nTile === Tile.DoorLocked || nTile === Tile.Rubble;
      if (!isWalkableTile(nTile) && !(throughBlocks && bar && (dx === 0 || dy === 0)) && !(overChasm && (nTile === Tile.Chasm || nTile === Tile.DeepWater))) continue;
      // Don't path through unexplored void unless it's the direct goal or AI pathfinding
      if (!ignoreExplored && nIdx !== goalIdx && !explored[nIdx]) continue;
      if (nIdx !== goalIdx && isBlocked && isBlocked(nx, ny)) continue;

      // Prevent squeezing diagonally between TWO solid walls/pillars,
      // while allowing smooth SPD-style diagonal movement around a single doorway corner
      if (dx !== 0 && dy !== 0) {
        const t1 = tiles[cy * width + nx] as Tile;
        const t2 = tiles[ny * width + cx] as Tile;
        if (!isWalkableTile(t1) && !isWalkableTile(t2)) continue;
      }

      // Slight avoidance of revealed traps & water
      let penalty = bar ? 4 : 0;
      if (nTile === Tile.TrapRevealed && nIdx !== goalIdx) penalty += 6;
      if (nTile === Tile.Water) penalty += 0.25;

      const tentativeG = gScore[cur] + cost + penalty;
      if (tentativeG < gScore[nIdx]) {
        gScore[nIdx] = tentativeG;
        cameFrom[nIdx] = cur;
        open.push([tentativeG + Math.hypot(gx - nx, gy - ny), nIdx]);
      }
    }
  }

  return [];
}
