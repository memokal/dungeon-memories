import { EnemyKind } from '../core/types';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Canavarın hâli: topallama, korku, öfke, pusu, ateşten çekinme. Gövde 100'lük uzayda, ayaklar y=90'da.

type Ctx = CanvasRenderingContext2D;
export type MoodPart = 'limp' | 'fear' | 'rage' | 'stalk' | 'cower';

/** Her hâlin ne kadar yerleştiği (0-1) ve bir kerelik tepki */
export interface MoodView {
  k: Record<MoodPart, number>;
  /** Olayın sırası gelene kadar yeni hâl görünmez */
  wait: number;
  beat: { kind: MoodBeat; age: number; dur: number; dir: number } | null;
}
export type MoodBeat = 'flinch' | 'roar' | 'hitch' | 'buckle';

export const BEAT_DUR: Record<MoodBeat, number> = { flinch: 0.42, roar: 0.62, hitch: 0.46, buckle: 0.5 };
/** Böğürürken ayağını yere vurduğu an */
export const ROAR_STOMP = 0.34;

export function makeMoodView(): MoodView {
  return { k: { limp: 0, fear: 0, rage: 0, stalk: 0, cower: 0 }, wait: 0, beat: null };
}

/** Geliş 0,22 sn, gidiş 0,3 sn: hiçbir duruş aniden belirmez. */
export function easeMood(v: MoodView, want: Record<MoodPart, boolean>, dt: number): void {
  if (v.beat && (v.beat.age += dt) >= v.beat.dur) v.beat = null;
  if (v.wait > 0) { v.wait -= dt; return; }
  for (const p of Object.keys(v.k) as MoodPart[]) v.k[p] = c01(v.k[p] + (want[p] ? dt / 0.22 : -dt / 0.3));
}

export function startBeat(v: MoodView, kind: MoodBeat, dir: number): void {
  v.beat = { kind, age: 0, dur: BEAT_DUR[kind], dir: dir >= 0 ? 1 : -1 };
}

/** Gövdeyi hâline göre eğer. walk: adımın neresinde (0 = duruyor) */
export function poseMood(c: Ctx, v: MoodView, t: number, id: number, facing: number, walk: number): void {
  const { limp, fear, rage, stalk, cower } = v.k;
  const L = sm(limp), S = sm(stalk) * (1 - sm(rage)), F = Math.max(sm(fear), sm(cower) * 0.75), R = sm(rage);
  if (L + S + F + R <= 0.001 && !v.beat) return;
  const seed = id * 1.7;
  c.translate(50, 90);
  if (L > 0) {
    // Ağırlığı sağlam bacağa verir; adımda aksayan yana çöker
    const dip = Math.sin(walk * Math.PI), rest = 0.5 + 0.5 * Math.sin(t * 1.9 + seed);
    c.rotate(facing * L * (0.055 + 0.02 * rest + 0.13 * dip));
    c.translate(-facing * 2.2 * L, 0);
    c.scale(1 + 0.03 * L * dip, 1 - L * (0.035 + 0.015 * rest + 0.09 * dip));
  }
  if (S > 0) {
    // Yere yakın, sinsi: gövde alçalır, omuzlar ağır ağır salınır
    c.translate(Math.sin(t * 2.6 + seed) * 1.8 * S, 0);
    c.rotate(facing * 0.07 * S);
    c.scale(1 + 0.07 * S, 1 - S * (0.15 + 0.015 * Math.sin(t * 2.6 + seed + 1)));
  }
  if (F > 0) {
    // Büzülür, geriye yaslanır, ince ince titrer
    c.translate(Math.sin(t * 36 + seed) * 0.8 * F, 0);
    c.rotate(-facing * 0.10 * F * (walk > 0 ? -0.8 : 1));
    c.scale(1 - 0.03 * F, 1 - 0.10 * F);
  }
  if (R > 0) {
    // Öne yüklenir, göğsü körük gibi iner kalkar
    const br = Math.sin(t * 8.4 + seed);
    c.rotate(facing * 0.085 * R);
    c.scale(1 + R * (0.05 + 0.022 * br), 1 + R * (0.03 + 0.035 * br));
  }
  const b = v.beat;
  if (b) {
    const p = c01(b.age / b.dur);
    if (b.kind === 'flinch') {
      // Yerinden sıçrar, geri çekilip büzülür
      const up = Math.sin(c01(p / 0.42) * Math.PI), back = eo(p / 0.42) * (1 - sm((p - 0.6) / 0.4));
      c.translate(-b.dir * 7 * back, -9 * up);
      c.rotate(-b.dir * 0.16 * back);
      c.scale(1 - 0.05 * up, 1 + 0.07 * up - 0.05 * back);
    } else if (b.kind === 'roar') {
      // Geriye gerilip şişer, sonra öne inip yere basar
      const rear = b.age < 0.24 ? sm(b.age / 0.24) : 1 - sm((b.age - 0.24) / 0.10), slam = b.age < ROAR_STOMP - 0.06 ? 0 : sm((b.age - ROAR_STOMP + 0.06) / 0.08) * (1 - sm((b.age - ROAR_STOMP - 0.04) / 0.22));
      c.rotate(b.dir * (-0.20 * rear + 0.13 * slam));
      c.translate(b.dir * (-3 * rear + 5 * slam), 0);
      c.scale(1 + 0.02 * rear + 0.08 * slam, 1 + 0.13 * rear - 0.10 * slam);
    } else {
      // Aksama: öne hamle eder, bacağı tutmaz, çöküp doğrulur. buckle: ilk kez çöktüğü an, daha derin
      const deep = b.kind === 'buckle' ? 1.35 : 1, go = Math.sin(c01(p / 0.36) * Math.PI / 2) * (1 - sm((p - 0.36) / 0.64)), sink = Math.sin(c01((p - 0.14) / 0.86) * Math.PI);
      c.translate(b.dir * (b.kind === 'buckle' ? -2 : 7) * go, 0);
      c.rotate(b.dir * (0.17 * go + 0.06 * sink) * deep);
      c.scale(1 + 0.05 * sink * deep, 1 - 0.13 * sink * deep);
    }
  }
  c.translate(-50, -90);
}

/** Korkanın başından savrulan ter, öfkelinin burnundan çıkan buğu. (x, y): karenin sol üstü */
export function drawMoodSigns(ctx: Ctx, v: MoodView, x: number, y: number, ts: number, t: number, id: number, facing: number, low: boolean): void {
  const F = Math.max(sm(v.k.fear), sm(v.k.cower) * 0.8), R = sm(v.k.rage), head = y + ts * (low ? 0.42 : 0.16);
  if (F > 0.02) {
    ctx.save();
    ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const p = (t * 1.35 + i / 3 + rnd(id, i)) % 1, s = i === 1 ? -1 : 1, a = F * Math.min(1, p / 0.15) * (1 - sm((p - 0.55) / 0.45));
      if (a <= 0.02) continue;
      const dx = x + ts * (0.5 + s * (0.20 + 0.20 * eo(p))), dy = head - ts * (0.10 * Math.sin(p * Math.PI) - 0.16 * p * p), r = ts * 0.062;
      ctx.globalAlpha = a;
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(s * (0.9 - 0.5 * p));
      ctx.beginPath(); ctx.moveTo(0, -r * 1.9); ctx.quadraticCurveTo(r * 1.15, -r * 0.2, 0, r); ctx.quadraticCurveTo(-r * 1.15, -r * 0.2, 0, -r * 1.9); ctx.closePath();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = '#a9dcff'; ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  if (R > 0.02) {
    ctx.save();
    // Soluk verdikçe iki yana buğu; gövdenin nefesiyle aynı tempoda
    const cyc = (t * 8.4 + id * 1.7) / TAU;
    for (let i = 0; i < 2; i++) {
      const p = (cyc + i * 0.5) % 1, a = R * 0.55 * Math.min(1, p / 0.12) * (1 - sm((p - 0.25) / 0.75));
      if (a <= 0.02) continue;
      const d = i ? -1 : 1, dx = x + ts * (0.5 + facing * 0.24 + d * 0.05 + facing * 0.30 * eo(p)), dy = head + ts * (0.13 - 0.12 * p + (i ? 0.03 : 0));
      ctx.globalAlpha = a;
      oval(ctx, dx, dy, ts * (0.05 + 0.09 * p), ts * (0.04 + 0.065 * p), '#e9e2dc');
    }
    // Alnındaki öfke çizgileri
    ctx.globalAlpha = R; ctx.lineCap = 'round';
    const mx = x + ts * 0.86, my = y + ts * 0.10, beat = 1 + 0.12 * Math.sin(t * 8.4 + id * 1.7), u = ts * 0.085 * beat;
    for (const [col, w] of [[INK, 5], ['#ff5a4e', 2.4]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { ctx.moveTo(mx + sx * u * 0.35, my + sy * u * 1.25); ctx.quadraticCurveTo(mx + sx * u * 0.4, my + sy * u * 0.4, mx + sx * u * 1.25, my + sy * u * 0.35); }
      ctx.stroke();
    }
    ctx.restore();
  }
}

/** Böğürürken bastığı yerden kalkan toz ve küçük taşlar */
export function fxStomp(x: number, y: number): SceneFx {
  const seed = x * 3.7 + y * 6.1;
  return {
    age: 0, dur: 0.5, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x + 0.5, y + 0.88);
      for (let i = 0; i < 9; i++) {
        const s = i % 2 ? 1 : -1, d = ts * (0.16 + 0.42 * rnd(seed, i)) * eo(p), dx = px + s * d, up = ts * 0.12 * Math.sin(p * Math.PI) * rnd(seed, i + 20);
        if (i % 3) oval(ctx, dx, py - up, ts * (0.06 + 0.09 * p), ts * (0.04 + 0.05 * p), `rgba(176, 164, 146, ${(0.42 * (1 - p)).toFixed(2)})`);
        else { ctx.save(); ctx.globalAlpha = 1 - sm((p - 0.6) / 0.4); ctx.translate(dx, py - up * 2.2); ctx.rotate(p * 5 * s); ctx.fillStyle = '#7584a8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.rect(-ts * 0.03, -ts * 0.025, ts * 0.06, ts * 0.05); ctx.fill(); ctx.stroke(); ctx.restore(); }
      }
    },
  };
}

/** Başı yere yakın olanlar: işaret biraz aşağıda durur */
export const LOW_HEAD: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['rat', 'crypt_bat', 'cinder_hound', 'ember_beetle', 'cistern_crab', 'cistern_stalker', 'moon_moth']);
