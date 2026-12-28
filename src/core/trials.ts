/**
 * SINAV ODALARI: tek girişli hazine odaları. Girişi bir engel kapatır, çözümü aynı katta durur.
 * Ödüller aşama planından gelir; böylece her aşama (iki patron arası dört kat) aynı gelişim payını verir.
 */
import { RoomTypeId, Tile, TrialId, TrialRewardId } from './types';

export interface FloorTrial {
  id: TrialId;
  /** Engelin karesi */
  x: number;
  y: number;
  /** Engelden içeri doğru yön */
  dx: number;
  dy: number;
  vault: { x: number; y: number; w: number; h: number };
  open?: boolean;
  /** İçeri girildi: engel bir daha kapanmaz */
  solved?: boolean;
  seen?: boolean;
  /** Rün sınavı: basılacak sıra ve kaçının doğru basıldığı */
  order?: number[];
  progress?: number;
}

export const TRIAL_IDS: TrialId[] = ['barricade', 'flame', 'plate', 'lever', 'runes'];

export const TRIAL_GATE: Record<TrialId, Tile> = {
  barricade: Tile.Barricade, flame: Tile.FlameGate, plate: Tile.IronGate, lever: Tile.IronGate, runes: Tile.IronGate,
};

/** Levhayı basılı tutan en az ağırlık */
export const PLATE_WEIGHT = 6;

export const RUNE_NAMES = ['Ay', 'Göz', 'Alev', 'Dal', 'Dalga'];

export const TRIAL_INFO: Record<TrialId, { name: string; hint: string; solved: string }> = {
  barricade: { name: 'Kütük Barikat', hint: 'Kütük Barikat: Ateş yakar, balta parçalar. Bu katta bir Ateş İksiri var.', solved: 'Barikat yandı, yol açık.' },
  flame: { name: 'Sönmez Alev', hint: 'Sönmez Alev: Buz ya da su söndürür. Bu katta bir Buz İksiri var.', solved: 'Alev söndü, yol açık.' },
  plate: { name: 'Ağırlık Kapısı', hint: `Ağırlık Kapısı: Yerdeki levhaya basınca kalkar, inince kapanır. Levhaya en az ${PLATE_WEIGHT} yüklük eşya bırak. Bu katta bir Ağırlık Taşı var.`, solved: 'Levha basılı kaldı, kapı açık.' },
  lever: { name: 'Kollu Kapı', hint: 'Kollu Kapı: Bu kapıyı açan kol katın başka bir odasında.', solved: 'Uzakta bir kapı gıcırdayarak kalktı.' },
  runes: { name: 'Rün Kapısı', hint: 'Rün Kapısı: Üç rün taşına doğru sırayla dokun. Sıra bu kattaki bir kitabede yazılı.', solved: 'Rünler sırayla yandı, kapı açık.' },
};

export const TRIAL_REWARD_NAMES: Record<TrialRewardId, string> = {
  gear: 'Ekipman', book: 'Büyü Kitabı', trinket: 'Takı', kit: 'Usta İşi',
};

/** Bir aşamanın dört katına düşen sınav sayısı */
export const TRIALS_PER_STEP = [1, 2, 1, 2];

export interface StagePlan {
  stage: number;
  trials: TrialId[];
  rewards: TrialRewardId[];
  /** Hangi katta hangi atölye var */
  workshops: Array<'forge' | 'armory' | null>;
}

function shuffled<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Aşama planı: her sınav türü en az bir kez, ödüllerin toplamı hep aynı, bir bileme ve bir sağlamlaştırma. */
export function rollStagePlan(stage: number): StagePlan {
  const extra = TRIAL_IDS[Math.floor(Math.random() * TRIAL_IDS.length)];
  const trials = [...shuffled(TRIAL_IDS), extra];
  // Aynı katın iki sınavı farklı olsun.
  if (trials[4] === trials[5]) [trials[3], trials[4]] = [trials[4], trials[3]];
  const [first, second] = shuffled(['forge', 'armory'] as const);
  return {
    stage, trials,
    rewards: shuffled<TrialRewardId>(['gear', 'gear', 'kit', 'kit', 'book', 'trinket']),
    workshops: Math.random() < 0.5 ? [null, first, null, second] : [null, first, second, null],
  };
}

interface GridApi {
  width: number;
  height: number;
  get(x: number, y: number): Tile;
  set(x: number, y: number, t: Tile): void;
}

const DIRS: Array<[number, number]> = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const NO_HOST: ReadonlySet<RoomTypeId> = new Set(['start', 'duelist_hall', 'spell_shrine', 'monster_sanctuary', 'master_hut', 'armory', 'forge', 'key_vault', 'crumbling_floor', 'prison_cell', 'boss_arena']);

/**
 * Katın boş kayasına tek kapılı küçük bir oda oyar. Çevresindeki bir karelik şerit kaya kalır,
 * bu yüzden odanın kapıdan başka girişi olamaz.
 */
export function carveTrialVault(
  g: GridApi,
  id: TrialId,
  rooms: ReadonlyArray<{ x: number; y: number; w: number; h: number; roomType: RoomTypeId }>,
  taken: readonly FloorTrial[]
): FloorTrial | null {
  const solid = (x: number, y: number) => { const t = g.get(x, y); return t === Tile.Void || t === Tile.Wall; };
  const spots: Array<{ x: number; y: number; dx: number; dy: number; score: number }> = [];
  for (let y = 3; y < g.height - 3; y++) {
    for (let x = 3; x < g.width - 3; x++) {
      if (g.get(x, y) !== Tile.Wall) continue;
      for (const [dx, dy] of DIRS) {
        if (g.get(x - dx, y - dy) !== Tile.Floor || g.get(x + dx, y + dy) !== Tile.Void) continue;
        // Kapının iki yanı duvar olsun ki kapı duvarın içinde dursun.
        if (g.get(x + dy, y + dx) !== Tile.Wall || g.get(x - dy, y - dx) !== Tile.Wall) continue;
        const host = rooms.find((r) => x - dx >= r.x && x - dx < r.x + r.w && y - dy >= r.y && y - dy < r.y + r.h);
        if (host && NO_HOST.has(host.roomType)) continue;
        // Rün taşları ile levha kapının önünde, bir odanın içinde durmalı.
        if (!host && (id === 'runes' || id === 'plate')) continue;
        if (taken.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 6)) continue;
        spots.push({ x, y, dx, dy, score: (host?.roomType === 'standard' ? 2 : host ? 1 : 0) + Math.random() * 2 });
      }
    }
  }
  spots.sort((a, b) => b.score - a.score);
  for (const s of spots) {
    for (const [w, h] of [[5, 4], [4, 4], [4, 3], [3, 3]]) {
      for (const shift of shuffled(Array.from({ length: s.dx ? h : w }, (_, i) => i))) {
        const vx = s.dx > 0 ? s.x + 1 : s.dx < 0 ? s.x - w : s.x - shift;
        const vy = s.dy > 0 ? s.y + 1 : s.dy < 0 ? s.y - h : s.y - shift;
        if (vx < 2 || vy < 2 || vx + w > g.width - 2 || vy + h > g.height - 2) continue;
        // Mağara odalarının oyulmamış köşeleri de odaya sayılır; oraya girilirse eşya kasanın içine düşer.
        if (rooms.some((r) => vx < r.x + r.w && vx + w > r.x && vy < r.y + r.h && vy + h > r.y)) continue;
        let free = true;
        for (let y = vy - 1; y <= vy + h && free; y++) {
          for (let x = vx - 1; x <= vx + w && free; x++) if (!solid(x, y)) free = false;
        }
        if (!free) continue;
        for (let y = vy - 1; y <= vy + h; y++) {
          for (let x = vx - 1; x <= vx + w; x++) {
            const inside = x >= vx && x < vx + w && y >= vy && y < vy + h;
            g.set(x, y, inside ? Tile.Floor : Tile.Wall);
          }
        }
        g.set(s.x, s.y, TRIAL_GATE[id]);
        return { id, x: s.x, y: s.y, dx: s.dx, dy: s.dy, vault: { x: vx, y: vy, w, h } };
      }
    }
  }
  return null;
}

export function isInsideVault(t: FloorTrial, x: number, y: number): boolean {
  return x >= t.vault.x && x < t.vault.x + t.vault.w && y >= t.vault.y && y < t.vault.y + t.vault.h;
}
