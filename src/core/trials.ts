/**
 * SINAV ODALARI: tek girişli hazine odaları. Girişi bir engel kapatır, çözümü aynı katta durur.
 * Sandıklar aşama planından gelir; böylece her aşama (iki patron arası dört kat) aynı gelişim payını verir.
 */
import type { FloorRule } from './links';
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
  /** Kaç yanlış taşa basıldığı: her yanlış bir öncekinden sert çarpar */
  missed?: number;
  /** Gözcü Kapı: göz kamaştı, kaç tur göremez */
  blind?: number;
  /** Ağırlık Kapısı: levhanın istediği yük (eski kayıtlarda yok) */
  need?: number;
  /** Bölge sınavının odası */
  room?: number;
  /** Anı Kapısı: yürünecek yol, gösterildi mi, kaç yankı uyandı */
  path?: Array<{ x: number; y: number }>;
  shown?: boolean;
  echoes?: number;
  /** Yansıma Kapısı: yansımanın ve kahramanın son yeri */
  twin?: { x: number; y: number };
  last?: { x: number; y: number };
}

/** Taş odaların engelleri. Odun kapı yalnız Av Korusu'ndaki evde olur. */
export const VAULT_TRIALS: TrialId[] = ['flame', 'plate', 'lever', 'runes', 'chasm', 'eye', 'mirror'];

/** Her bölgenin kendi sınavı ve onu taşıyan oda. Aşamada bir kez, kesin çıkar. */
export const BIOME_TRIALS: ReadonlyArray<{ id: TrialId; room: RoomTypeId }> = [
  { id: 'tomb', room: 'sarcophagus_crypt' },
  { id: 'flood', room: 'valve_chamber' },
  { id: 'cast', room: 'smelter_room' },
  { id: 'twin', room: 'mirror_corridor' },
  { id: 'memory', room: 'memory_chamber' },
];

/** Çözümü iksirde olan sınavlar: o iksir bu oyunda yoksa sınav da çıkmaz. */
export const TRIAL_POTION: Partial<Record<TrialId, PotionEffectId>> = { barricade: 'fire', flame: 'frost', chasm: 'levitate', eye: 'smoke' };

export const TRIAL_GATE: Record<TrialId, Tile> = {
  barricade: Tile.Barricade, flame: Tile.FlameGate, plate: Tile.IronGate, lever: Tile.IronGate, runes: Tile.IronGate,
  chasm: Tile.Chasm, eye: Tile.EyeGate, mirror: Tile.IronGate,
  tomb: Tile.IronGate, flood: Tile.DeepWater, cast: Tile.IronGate, twin: Tile.IronGate, memory: Tile.IronGate, well: Tile.IronGate,
};

/** Levhayı basılı tutan en az yük */
export const plateNeed = (t: FloorTrial): number => t.need ?? 6;

export const RUNE_NAMES = ['Ay', 'Yıldız', 'Alev', 'Dal', 'Dalga'];
/** Rün Kapısı'nda basılacak taş sayısı: dört taşın yirmi dört sırası var, deneyerek bulmak pahalı */
export const RUNE_COUNT = 4;

export const TRIAL_INFO: Record<TrialId, { name: string; hint: string; solved: string }> = {
  barricade: { name: 'Av Kulübesi', hint: 'Av Kulübesi: Kapısı odun. Ateş yakar, balta kırar. Korudaki kütükte bir balta, katın başka bir yerinde bir Ateş İksiri var.', solved: 'Kulübenin kapısı yandı.' },
  flame: { name: 'Sönmez Alev', hint: 'Sönmez Alev: Buz ya da su söndürür. Bu katta bir Buz İksiri var.', solved: 'Alev söndü, yol açık.' },
  plate: { name: 'Ağırlık Kapısı', hint: 'Ağırlık Kapısı: Yerdeki levhaya basınca kalkar, inince kapanır. Üstüne ağır bir silah ya da zırh bırak.', solved: 'Levha basılı kaldı, kapı açık.' },
  lever: { name: 'Kollu Kapı', hint: 'Kollu Kapı: Bu kapıyı açan kol katın başka bir odasında.', solved: 'Uzakta bir kapı gıcırdayarak kalktı.' },
  runes: { name: 'Rün Kapısı', hint: 'Rün Kapısı: Rün taşlarına doğru sırayla dokun. Sıra bu kattaki bir kitabede yazılı. Yanlış taş çarpar, her seferinde daha sert.', solved: 'Rünler sırayla yandı, kapı açık.' },
  chasm: { name: 'Uçurum', hint: 'Uçurum: Yalnız süzülerek geçilir. Karşıya varınca bir köprü yükselir. Bu katta bir Süzülme İksiri var.', solved: 'Derinden bir taş köprü yükseldi.' },
  eye: { name: 'Gözcü Kapı', hint: 'Gözcü Kapı: Göz seni gördükçe kapanır, görmeyince açılır. Bu katta bir Duman İksiri var.', solved: 'Göz seni kaybetti, kapı aralandı.' },
  mirror: { name: 'Ayna Odası', hint: 'Ayna Odası: Dokununca ayna döner. Işığı kapının üstündeki kristale düşür.', solved: 'Kristal parladı, kapı açıldı.' },
  tomb: { name: 'Mezar Kapısı', hint: 'Mezar Kapısı: Üstünde bir işaret var. Kapının kolu, aynı işareti taşıyan lahitin içinde.', solved: 'Lahitin içindeki kolu çektin, uzakta bir kapı kalktı.' },
  flood: { name: 'Batık Kapı', hint: 'Batık Kapı: Su geçilmeyecek kadar derin. Bu kattaki vana suyu çeker, buz da üstünden geçirir.', solved: 'Su çekildi, batık odanın yolu açıldı.' },
  cast: { name: 'Döküm Kapısı', hint: "Döküm Kapısı: Kilidi var, anahtarı yok. Bu kattaki Eritme Ocağı'nda bir metal eşyayı anahtara dök.", solved: 'Döktüğün anahtar kilide oturdu.' },
  twin: { name: 'Yansıma Kapısı', hint: 'Yansıma Kapısı: Aynalı odada yansıman da seninle yürür. İkiniz aynı anda birer levhaya basın.', solved: 'Yansıman da levhaya bastı, kapı açıldı.' },
  memory: { name: 'Anı Kapısı', hint: 'Anı Kapısı: Bu kattaki Anı Sunağı bir yol gösterir. O yolu aynı sırayla yürü.', solved: 'Yolu hatırladın, uzakta bir kapı açıldı.' },
  well: { name: 'Kuyu Kapısı', hint: 'Kuyu Kapısı: Levhası üst kattaki kuyunun tam altında.', solved: 'Levha çöktü, kapı kalktı.' },
};

export const trialHint = (t: FloorTrial): string =>
  t.id === 'plate' ? `${TRIAL_INFO.plate.hint} En az ${plateNeed(t)} yük ister. Bu katta o ağırlıkta bir taş da var.`
    : t.id === 'well' ? (t.open ? 'Kuyu Kapısı: Yukarıdan düşürdüğün taş levhaya oturmuş, kapı açık.' : `Kuyu Kapısı: Levhası üst kattaki kuyunun tam altında, ama taş düşmemiş. En az ${plateNeed(t)} yük de basılı tutar. Bu katta o ağırlıkta bir taş var.`)
    : t.id === 'tomb' && t.order ? `Mezar Kapısı: Üstünde ${RUNE_NAMES[t.order[0]]} işareti var. Kapının kolu, aynı işareti taşıyan lahitin içinde.`
    : TRIAL_INFO[t.id].hint;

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
  /** Bölgenin kendi sınavı bu katta */
  sign?: boolean;
}

export interface StagePlan {
  stage: number;
  floors: FloorChestPlan[];
  /** Kamp ateşi yanan kat (0-3); eski planlarda yok */
  camp?: number;
  /** Bölge sınavının katı (0-3); eski planlarda yok */
  sign?: number;
  /** Kuyunun katı (0-2), kapısı bir alttadır; kurallı kat (1-3). Eski planlarda yok */
  well?: number;
  rule?: { step: number; id: FloorRule };
  /** Hangi katta hangi atölye var */
  workshops: Array<'forge' | 'armory' | null>;
}

const WELL_CHANCE = 0.75;
const RULE_CHANCE = 0.55;
/** Bölgeye yakışan kural: ocakları su basmaz, sarnıç daha çok taşar */
const STAGE_RULES: FloorRule[][] = [['dark'], ['flood', 'flood', 'dark'], ['dark'], ['dark', 'flood'], ['dark', 'flood']];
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
  // Oyunun ilk katı sade kalsın.
  const sign = i === 0 ? 1 + Math.floor(Math.random() * 3) : Math.floor(Math.random() * 4);
  // Kuyunun kapısı bölge sınavıyla aynı kata düşmez; kurallı kat da ikisinden uzak durur.
  const well = Math.random() < WELL_CHANCE ? shuffled([0, 1, 2].filter((s) => (i > 0 || s > 0) && s + 1 !== sign))[0] : undefined;
  const ruleStep = Math.random() < RULE_CHANCE ? shuffled([1, 2, 3].filter((s) => s !== sign && s !== well))[0] : undefined;
  const rule = ruleStep === undefined ? undefined : { step: ruleStep, id: shuffled(STAGE_RULES[i])[0] };
  return { stage, well, rule, camp: Math.floor(Math.random() * 4), sign, floors, workshops: Math.random() < 0.5 ? [null, first, null, second] : [null, first, second, null] };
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
/** Yansıma: aynanın öbür yarısında, sağı solu ters yürür. Önü kapalıysa yerinde kalır. */
export interface MirrorHall { x: number; y: number; w: number; h: number }
export const mirrorSide = (r: MirrorHall, x: number): number => Math.sign(2 * (x - r.x) - (r.w - 1));
export const mirrorOf = (r: MirrorHall, x: number, y: number): { x: number; y: number } => ({ x: r.x + r.w - 1 - (x - r.x), y });
export function stepTwin(r: MirrorHall, twin: { x: number; y: number }, dx: number, dy: number, free: (x: number, y: number) => boolean): { x: number; y: number } {
  const x = twin.x - dx, y = twin.y + dy;
  const inside = x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  return inside && mirrorSide(r, x) === mirrorSide(r, twin.x) && free(x, y) ? { x, y } : twin;
}
/** Düz adımlarla en kısa çözüm; yoksa null. start: odaya girilen kare */
export function solveTwin(r: MirrorHall, start: { x: number; y: number }, plates: Array<{ x: number; y: number }>, free: (x: number, y: number) => boolean): Array<[number, number]> | null {
  type S = { x: number; y: number; twin?: { x: number; y: number }; from: number; step: [number, number] };
  const on = (p: { x: number; y: number } | undefined, q: { x: number; y: number }) => !!p && p.x === q.x && p.y === q.y;
  const enter = (x: number, y: number) => { const m = mirrorOf(r, x, y); return mirrorSide(r, x) !== 0 && free(m.x, m.y) ? m : undefined; };
  const key = (s: S) => `${s.x},${s.y},${s.twin?.x ?? -1},${s.twin?.y ?? -1}`;
  const list: S[] = [{ ...start, twin: enter(start.x, start.y), from: -1, step: [0, 0] }], seen = new Set([key(list[0])]);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if ((on(s, plates[0]) && on(s.twin, plates[1])) || (on(s, plates[1]) && on(s.twin, plates[0]))) {
      const out: Array<[number, number]> = [];
      for (let k = i; list[k].from >= 0; k = list[k].from) out.unshift(list[k].step);
      return out;
    }
    for (const [dx, dy] of DIRS) {
      const x = s.x + dx, y = s.y + dy;
      if (x < r.x || y < r.y || x >= r.x + r.w || y >= r.y + r.h || !free(x, y)) continue;
      const same = s.twin && mirrorSide(r, x) === mirrorSide(r, s.x);
      const n: S = { x, y, twin: same ? stepTwin(r, s.twin!, dx, dy, free) : enter(x, y), from: i, step: [dx, dy] };
      if (seen.has(key(n))) continue;
      seen.add(key(n));
      list.push(n);
    }
  }
  return null;
}

const NO_HOST: ReadonlySet<RoomTypeId> = new Set(['mirror_corridor', 'memory_chamber', 'start', 'duelist_hall', 'spell_shrine', 'monster_sanctuary', 'master_hut', 'armory', 'forge', 'key_vault', 'crumbling_floor', 'prison_cell', 'boss_arena']);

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
