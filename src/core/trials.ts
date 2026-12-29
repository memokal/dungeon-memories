/**
 * SINAV ODALARI: tek girişli hazine odaları. Girişi bir engel kapatır, çözümü aynı katta durur.
 * Sandıklar aşama planından gelir; böylece her aşama (iki patron arası dört kat) aynı gelişim payını verir.
 */
import { DiamondQuestId, FloorRoomProp, PotionEffectId, RoomTypeId, Tile, TrialId, TrialRewardId } from './types';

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
  /** Av Korusu'ndaki ev: kapısı odun, çatısı kapı açılana kadar kapalı */
  hut?: boolean;
  /** Rün sınavı: basılacak sıra ve kaçının doğru basıldığı */
  order?: number[];
  progress?: number;
  /** Gözcü Kapı: göz kamaştı, kaç tur göremez */
  blind?: number;
  /** Ağırlık Kapısı: levhanın istediği yük (eski kayıtlarda yok) */
  need?: number;
}

/** Taş odaların engelleri. Odun kapı yalnız Av Korusu'ndaki evde olur. */
export const VAULT_TRIALS: TrialId[] = ['flame', 'plate', 'lever', 'runes', 'chasm', 'eye', 'mirror'];

/** Çözümü iksirde olan sınavlar: o iksir bu oyunda yoksa sınav da çıkmaz. */
export const TRIAL_POTION: Partial<Record<TrialId, PotionEffectId>> = { barricade: 'fire', flame: 'frost', chasm: 'levitate', eye: 'smoke' };

export const TRIAL_GATE: Record<TrialId, Tile> = {
  barricade: Tile.Barricade, flame: Tile.FlameGate, plate: Tile.IronGate, lever: Tile.IronGate, runes: Tile.IronGate,
  chasm: Tile.Chasm, eye: Tile.EyeGate, mirror: Tile.IronGate,
};

/** Levhayı basılı tutan en az yük */
export const plateNeed = (t: FloorTrial): number => t.need ?? 6;

export const RUNE_NAMES = ['Ay', 'Göz', 'Alev', 'Dal', 'Dalga'];

export const TRIAL_INFO: Record<TrialId, { name: string; hint: string; solved: string }> = {
  barricade: { name: 'Av Kulübesi', hint: 'Av Kulübesi: Kapısı odun. Ateş yakar, balta kırar. Korudaki kütükte bir balta, katın başka bir yerinde bir Ateş İksiri var.', solved: 'Kulübenin kapısı yandı.' },
  flame: { name: 'Sönmez Alev', hint: 'Sönmez Alev: Buz ya da su söndürür. Bu katta bir Buz İksiri var.', solved: 'Alev söndü, yol açık.' },
  plate: { name: 'Ağırlık Kapısı', hint: 'Ağırlık Kapısı: Yerdeki levhaya basınca kalkar, inince kapanır. Üstüne ağır bir silah ya da zırh bırak.', solved: 'Levha basılı kaldı, kapı açık.' },
  lever: { name: 'Kollu Kapı', hint: 'Kollu Kapı: Bu kapıyı açan kol katın başka bir odasında.', solved: 'Uzakta bir kapı gıcırdayarak kalktı.' },
  runes: { name: 'Rün Kapısı', hint: 'Rün Kapısı: Üç rün taşına doğru sırayla dokun. Sıra bu kattaki bir kitabede yazılı.', solved: 'Rünler sırayla yandı, kapı açık.' },
  chasm: { name: 'Uçurum', hint: 'Uçurum: Yalnız süzülerek geçilir. Karşıya varınca bir köprü yükselir. Bu katta bir Süzülme İksiri var.', solved: 'Derinden bir taş köprü yükseldi.' },
  eye: { name: 'Gözcü Kapı', hint: 'Gözcü Kapı: Göz seni gördükçe kapanır, görmeyince açılır. Bu katta bir Duman İksiri var.', solved: 'Göz seni kaybetti, kapı aralandı.' },
  mirror: { name: 'Ayna Odası', hint: 'Ayna Odası: Dokununca ayna döner. Işığı kapının üstündeki kristale düşür.', solved: 'Kristal parladı, kapı açıldı.' },
};

export const trialHint = (t: FloorTrial): string =>
  t.id === 'plate' ? `${TRIAL_INFO.plate.hint} En az ${plateNeed(t)} yük ister. Bu katta o ağırlıkta bir taş da var.` : TRIAL_INFO[t.id].hint;

export interface ChestSlot {
  tier: 'normal' | 'gold' | 'diamond';
  /** Anahtarsız sandığın içi */
  reward?: TrialRewardId;
  quest?: DiamondQuestId;
}

/** Bir katın sandıkları ve sırayla kullanılacak engeller */
export interface FloorChestPlan {
  chests: ChestSlot[];
  trials: TrialId[];
  /** Bu katta Elmas Anahtar'ın üç parçasından biri var */
  shard?: boolean;
}

export interface StagePlan {
  stage: number;
  floors: FloorChestPlan[];
  /** Kamp ateşi yanan kat (0-3); eski planlarda yok */
  camp?: number;
  /** Hangi katta hangi atölye var */
  workshops: Array<'forge' | 'armory' | null>;
}

const CHESTS_PER_FLOOR = 2;
/** Aşama başına altın sandık sayısı ve elmas sandık ihtimali */
const GOLD_PER_STAGE = [1, 2, 2, 3, 3];
const DIAMOND_CHANCE = [0.10, 0.25, 0.50, 0.75, 1];
const DIAMOND_QUESTS: DiamondQuestId[] = ['guard', 'chain', 'shards', 'price'];
/** Anahtarsız sandıklar bu sırayla dolar: bileme ve sağlamlaştırma payı her aşamada sabit. */
const REWARD_ORDER: TrialRewardId[] = ['kit', 'kit', 'gear', 'book', 'trinket', 'gear', 'gear'];

function shuffled<T>(list: readonly T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Aşama planı: dört katta sekiz sandık. Kat başına en çok biri kilitli; ilk kattakiler anahtarsız. */
export function rollStagePlan(stage: number, forced?: DiamondQuestId, effects?: ReadonlyArray<PotionEffectId | undefined>): StagePlan {
  const i = Math.max(0, Math.min(4, stage - 1));
  const steps = shuffled(i === 0 ? [1, 2, 3] : [0, 1, 2, 3]);
  const quest = forced ?? (Math.random() < DIAMOND_CHANCE[i] ? shuffled(DIAMOND_QUESTS)[0] : undefined);
  const diamondStep = !quest ? -1 : quest === 'shards' ? 3 : steps[0];
  const goldSteps = steps.filter((s) => s !== diamondStep).slice(0, GOLD_PER_STAGE[i]);

  const loose = 4 * CHESTS_PER_FLOOR - goldSteps.length - (quest ? 1 : 0);
  const rewards = REWARD_ORDER.slice(0, loose);
  const rest = shuffled(rewards.slice(2));
  // İki usta işi aynı kata düşmesin; oyunun ilk sandığı ekipman versin.
  const firsts = i === 0
    ? ['gear' as const, ...shuffled<TrialRewardId>(['kit', 'kit', rest.splice(rest.findIndex((r) => r !== 'gear'), 1)[0]])]
    : shuffled<TrialRewardId>(['kit', 'kit', ...rest.splice(0, 2)]);
  if (i === 0) rest.splice(rest.indexOf('gear'), 1);

  const order = shuffled(VAULT_TRIALS.filter((t) => !effects || !TRIAL_POTION[t] || effects.includes(TRIAL_POTION[t])));
  const floors = [0, 1, 2, 3].map((f): FloorChestPlan => {
    const second: ChestSlot = f === diamondStep ? { tier: 'diamond', quest }
      : goldSteps.includes(f) ? { tier: 'gold' }
      : { tier: 'normal', reward: rest.shift() ?? 'gear' };
    return {
      chests: [{ tier: 'normal', reward: firsts[f] }, second],
      trials: order.map((_, k) => order[(f * 2 + k) % order.length]),
      shard: quest === 'shards' && f < 3 ? true : undefined,
    };
  });
  const [first, second] = shuffled(['forge', 'armory'] as const);
  return { stage, camp: Math.floor(Math.random() * 4), floors, workshops: Math.random() < 0.5 ? [null, first, null, second] : [null, first, second, null] };
}

interface GridApi {
  width: number;
  height: number;
  get(x: number, y: number): Tile;
  set(x: number, y: number, t: Tile): void;
}

export const DIRS: Array<[number, number]> = [[0, -1], [0, 1], [-1, 0], [1, 0]];

/** Aynadan sekme. lean 0: /, 1: \\ */
export function bounceDir(dx: number, dy: number, lean: number): [number, number] {
  return lean === 0 ? [-dy || 0, -dx || 0] : [dy, dx];
}

/** Lambadan çıkan ışığın izlediği yol; kapının kristaline vardıysa hit */
export function traceBeam(
  f: { width: number; tiles: ArrayLike<number>; roomProps?: FloorRoomProp[]; films?: Array<{ x: number; y: number; kind: string }> },
  gate: { x: number; y: number },
  trial: number,
  walkable: (t: Tile) => boolean
): { pts: Array<{ x: number; y: number }>; hit: boolean } {
  const props = (f.roomProps ?? []).filter((p) => p.trial === trial);
  const lamp = props.find((p) => p.kind === 'trial_lamp');
  if (!lamp) return { pts: [], hit: false };
  let { x, y } = lamp, [dx, dy] = DIRS[lamp.rune ?? 0];
  const pts = [{ x, y }];
  for (let i = 0; i < 40; i++) {
    const nx = x + dx, ny = y + dy;
    if (nx === gate.x && ny === gate.y) return { pts: [...pts, { x: nx, y: ny }], hit: true };
    const m = props.find((p) => p.kind === 'trial_mirror' && p.x === nx && p.y === ny);
    if (!m && !walkable(f.tiles[ny * f.width + nx] as Tile)) break;
    x = nx; y = ny;
    if ((f.films ?? []).some((z) => z.x === x && z.y === y && (z.kind === 'smoke' || z.kind === 'steam'))) break;
    if (m) { pts.push({ x, y }); [dx, dy] = bounceDir(dx, dy, m.rune ?? 0); }
  }
  return { pts: [...pts, { x, y }], hit: false };
}
const NO_HOST: ReadonlySet<RoomTypeId> = new Set(['start', 'duelist_hall', 'spell_shrine', 'monster_sanctuary', 'master_hut', 'armory', 'forge', 'key_vault', 'crumbling_floor', 'prison_cell', 'boss_arena']);

/**
 * Katın boş kayasına tek kapılı küçük bir oda oyar. Çevresindeki bir karelik şerit kaya kalır,
 * bu yüzden odanın kapıdan başka girişi olamaz.
 */
export function carveTrialVault(
  g: GridApi,
  id: TrialId,
  rooms: ReadonlyArray<{ x: number; y: number; w: number; h: number; roomType: RoomTypeId }>,
  taken: readonly FloorTrial[],
  /** Av Korusu'na bitişik ev */
  hut = false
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
        if (hut ? host?.roomType !== 'feast_grove' : host && (NO_HOST.has(host.roomType) || host.roomType === 'feast_grove')) continue;
        // Rün taşları ile levha kapının önünde, bir odanın içinde durmalı.
        if (!host && (id === 'runes' || id === 'plate' || id === 'mirror')) continue;
        if (taken.some((t) => Math.abs(t.x - x) + Math.abs(t.y - y) < 6)) continue;
        spots.push({ x, y, dx, dy, score: (hut ? (dy < 0 ? 4 : dy > 0 ? 0 : 2) : host?.roomType === 'standard' ? 2 : host ? 1 : 0) + Math.random() * 2 });
      }
    }
  }
  spots.sort((a, b) => b.score - a.score);
  for (const s of spots) {
    for (const [w, h] of [[5, 4], [4, 4], [4, 3], [3, 3]]) {
      const span = s.dx ? h : w, shifts = shuffled(Array.from({ length: span }, (_, i) => i));
      // Evin kapısı ortaya yakın dursun.
      if (hut) shifts.sort((a, b) => Math.abs(a - (span - 1) / 2) - Math.abs(b - (span - 1) / 2));
      for (const shift of shifts) {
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
            g.set(x, y, inside ? (hut ? Tile.HutFloor : Tile.Floor) : Tile.Wall);
          }
        }
        g.set(s.x, s.y, TRIAL_GATE[id]);
        return { id, x: s.x, y: s.y, dx: s.dx, dy: s.dy, vault: { x: vx, y: vy, w, h }, hut: hut || undefined };
      }
    }
  }
  return null;
}

export function isInsideVault(t: FloorTrial, x: number, y: number): boolean {
  return x >= t.vault.x && x < t.vault.x + t.vault.w && y >= t.vault.y && y < t.vault.y + t.vault.h;
}
