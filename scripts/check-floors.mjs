import { build } from 'esbuild';
import { resolve } from 'node:path';

const root = process.cwd();

const entryCode = `
import { generateFloor } from './src/core/dungeon.ts';
import { isWalkableTile } from './src/core/fov.ts';
import { Tile } from './src/core/types.ts';

function getReachable(floor) {
  const { width, height, tiles, spawnX, spawnY } = floor;
  const visited = new Uint8Array(width * height);
  const queue = [spawnY * width + spawnX];
  visited[spawnY * width + spawnX] = 1;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const cx = cur % width;
    const cy = (cur / width) | 0;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (let i = 0; i < 4; i++) {
      const nx = cx + dirs[i][0];
      const ny = cy + dirs[i][1];
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const nIdx = ny * width + nx;
      if (visited[nIdx]) continue;
      if (!isWalkableTile(tiles[nIdx])) continue;
      visited[nIdx] = 1;
      queue.push(nIdx);
    }
  }
  return visited;
}

const RUNS_PER_DEPTH = 1000;
const DEPTHS = [1, 2, 3, 4, 5, 6, 10, 11, 15, 16, 20, 21, 25];
let totalUnreachableStairs = 0;
let totalUnreachableKeys = 0;

for (const depth of DEPTHS) {
  let badStairs = 0;
  let badKeys = 0;
  let sumRooms = 0;
  let sumTraps = 0;
  let merchantCount = 0;
  const roomSeen = {};
  for (let i = 0; i < RUNS_PER_DEPTH; i++) {
    const gen = generateFloor(depth, 100);
    const { floor, items } = gen;
    const vis = getReachable(floor);

    sumRooms += floor.rooms.length;
    if (floor.merchant) merchantCount++;
    const uniq = new Set(floor.rooms.map((r) => r.roomType));
    for (const rt of uniq) roomSeen[rt] = (roomSeen[rt] || 0) + 1;
    for (let t = 0; t < floor.tiles.length; t++) {
      if (floor.tiles[t] === Tile.TrapHidden) sumTraps++;
    }

    if (!vis[floor.stairsY * floor.width + floor.stairsX]) {
      badStairs++;
    }

    const inVault = (it) => (floor.trials ?? []).some((t) => it.x >= t.vault.x && it.x < t.vault.x + t.vault.w && it.y >= t.vault.y && it.y < t.vault.y + t.vault.h);
    for (const t of floor.trials ?? []) if (!vis[(t.y - t.dy) * floor.width + t.x - t.dx]) badKeys++;
    for (const it of items) {
      if ((it.kind === 'key' || it.kind === 'chest') && inVault(it)) continue;
      if (it.kind === 'chest' && !vis[it.y * floor.width + it.x]) badKeys++;
      if (it.kind === 'key' && it.x !== undefined && it.y !== undefined) {
        if (!vis[it.y * floor.width + it.x]) badKeys++;
      }
    }
  }
  totalUnreachableStairs += badStairs;
  totalUnreachableKeys += badKeys;
  const pct = (k) => (((roomSeen[k] || 0) / RUNS_PER_DEPTH) * 100).toFixed(1) + '%';
  console.log(\`Kat \${String(depth).padStart(2,' ')}: \${RUNS_PER_DEPTH} kat | Hata: \${badStairs}/\${badKeys} | Oda: \${(sumRooms/RUNS_PER_DEPTH).toFixed(2)} | Tuzak: \${(sumTraps/RUNS_PER_DEPTH).toFixed(2)} | Tuccar:\${((merchantCount/RUNS_PER_DEPTH)*100).toFixed(0)}% | Yemek:\${pct('feast_grove')}\`);
}

console.log(\`TOPLAM (\${RUNS_PER_DEPTH * DEPTHS.length} kat, 5 bolge / 25 kat): Ulasilamayan merdiven = \${totalUnreachableStairs}, Ulasilamayan anahtar = \${totalUnreachableKeys}\`);
if (totalUnreachableStairs > 0 || totalUnreachableKeys > 0) {
  process.exit(1);
}
`;

const bundled = await build({
  stdin: { contents: entryCode, resolveDir: root, loader: 'ts' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: ['node18'],
  write: false,
});

const fn = new Function('require', 'process', 'console', bundled.outputFiles[0].text);
fn(null, process, console);
