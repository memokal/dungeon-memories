import { DungeonFloor, FilmKind, VisualStyleId } from '../core/types';
import { drawItemIcon } from './art';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU, ToCss } from './spellfx';

// Yağ, asit, duman, buhar, yağmur ve süzülme: yavaşça gelir, durur, yavaşça gider.

type Ctx = CanvasRenderingContext2D;
interface FilmVis { x: number; y: number; kind: FilmKind; a: number; wait: number; hang: number; live: boolean; seed: number }
interface RainVis { cx: number; cy: number; r: number; a: number; wait: number; live: boolean }

const RISE: Record<FilmKind, number> = { oil: 0.38, acid: 0.30, smoke: 0.50, steam: 0.30 };
const FADE: Record<FilmKind, number> = { oil: 0.45, acid: 0.60, smoke: 0.80, steam: 0.70 };

/** Yumuşak kenarlı duman topağı; bir kez çizilir, sonra resim olarak basılır. */
const puffs = new Map<string, HTMLCanvasElement>();
function puff(kind: 'smoke' | 'steam', v: number): HTMLCanvasElement {
  const key = kind + v;
  let cv = puffs.get(key);
  if (cv) return cv;
  cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const c = cv.getContext('2d')!;
  const [hi, lo] = kind === 'smoke' ? ['150, 157, 176', '62, 67, 84'] : ['244, 249, 255', '186, 204, 222'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + v, d = i ? 15 + 11 * rnd(v + 3, i) : 0, r = 17 + 11 * rnd(v + 7, i);
    const x = 48 + Math.cos(a) * d, y = 48 + Math.sin(a) * d * 0.82;
    const g = c.createRadialGradient(x - r * 0.25, y - r * 0.35, 1, x, y, r);
    const low = y > 52 ? lo : hi;
    g.addColorStop(0, `rgba(${low}, 0.62)`); g.addColorStop(0.55, `rgba(${low}, 0.40)`); g.addColorStop(1, `rgba(${low}, 0)`);
    c.fillStyle = g; c.fillRect(0, 0, 96, 96);
  }
  puffs.set(key, cv);
  return cv;
}

export class FilmLayer {
  private films = new Map<string, FilmVis>();
  private rains: RainVis[] = [];
  private pending = new Map<string, number>();
  private lifts = new Map<number, { k: number; wait: number }>();

  reset(): void {
    this.films.clear(); this.rains = []; this.pending.clear(); this.lifts.clear();
    this.fresh = true;
  }
  private fresh = true;

  /** Şişe kırılana kadar bekler, sonra ortadan dışa yayılır. */
  hold(tiles: Array<{ x: number; y: number }>, kind: FilmKind, cx: number, cy: number, at: number): void {
    for (const p of tiles) this.pending.set(`${p.x},${p.y},${kind}`, at + Math.hypot(p.x - cx, p.y - cy) * (kind === 'smoke' ? 0.09 : 0.06));
  }
  holdRain(cx: number, cy: number, at: number): void { this.pending.set(`r${cx},${cy}`, at); }
  holdLift(id: number, at: number): void { this.lifts.set(id, { k: this.lifts.get(id)?.k ?? 0, wait: at }); }

  /** Kuraldan silinen tabaka, onu silen esinti ya da su varana kadar görünür. */
  linger(at: number): void { for (const v of this.films.values()) v.hang = at; }

  /** Süzülmenin 0-1 arası yüksekliği. Kahramanın kimliği -1. */
  lift(id: number, on: boolean, dt: number): number {
    let l = this.lifts.get(id);
    if (!l) { if (!on) return 0; this.lifts.set(id, l = { k: this.fresh ? 1 : 0, wait: 0 }); }
    if (l.wait > 0) l.wait -= dt;
    else l.k = c01(l.k + (on ? dt / 0.55 : -dt / 0.32));
    if (!on && l.k <= 0 && l.wait <= 0) this.lifts.delete(id);
    return sm(l.k);
  }

  step(f: DungeonFloor, dt: number): void {
    for (const z of this.films.values()) z.live = false;
    for (const z of f.films ?? []) {
      const key = `${z.x},${z.y},${z.kind}`;
      const v = this.films.get(key);
      if (v) v.live = true;
      else this.films.set(key, { x: z.x, y: z.y, kind: z.kind, a: this.fresh ? 1 : 0, wait: this.pending.get(key) ?? 0, hang: 0, live: true, seed: z.x * 3.7 + z.y * 9.1 });
      this.pending.delete(key);
    }
    for (const [key, v] of this.films) {
      if (v.wait > 0) { v.wait -= dt; if (v.live) continue; }
      if (v.hang > 0) { v.hang -= dt; if (!v.live) continue; }
      v.a = c01(v.a + (v.live ? dt / RISE[v.kind] : -dt / FADE[v.kind]));
      if (!v.live && v.a <= 0) this.films.delete(key);
    }
    for (const r of this.rains) r.live = false;
    for (const r of f.rains ?? []) {
      const v = this.rains.find((q) => q.cx === r.cx && q.cy === r.cy);
      if (v) v.live = true;
      else this.rains.push({ cx: r.cx, cy: r.cy, r: r.r, a: this.fresh ? 1 : 0, wait: this.pending.get(`r${r.cx},${r.cy}`) ?? 0, live: true });
      this.pending.delete(`r${r.cx},${r.cy}`);
    }
    for (const v of this.rains) {
      if (v.wait > 0) v.wait -= dt;
      else v.a = c01(v.a + (v.live ? dt / 0.6 : -dt / 0.9));
    }
    this.rains = this.rains.filter((v) => v.live || v.a > 0);
    this.fresh = false;
  }

  /** Yağmurun kahramana göre duyulurluğu: 0-1 */
  rainNear(x: number, y: number): number {
    return Math.max(0, ...this.rains.map((r) => r.a * c01(1.6 - Math.hypot(r.cx - x, r.cy - y) / (r.r + 3))));
  }

  private at(x: number, y: number, kind: FilmKind): FilmVis | undefined { return this.films.get(`${x},${y},${kind}`); }

  /** Yere yapışık olanlar: yağ ve asit */
  drawFloor(ctx: Ctx, f: DungeonFloor, css: ToCss, ts: number, t: number): void {
    for (const kind of ['oil', 'acid'] as const) {
      const list = [...this.films.values()].filter((z) => z.kind === kind && z.a > 0 && f.visible[z.y * f.width + z.x] === 1);
      if (!list.length) continue;
      const pool = (grow: number, fill: string) => {
        ctx.beginPath();
        for (const z of list) {
          const k = eo(z.a), [px, py] = css(z.x, z.y), cx = px + ts * 0.5, cy = py + ts * 0.55, g = grow * ts * k;
          const blob = (ox: number, oy: number, rx: number, ry: number) => {
            ctx.moveTo(cx + ox * ts + rx * ts * k + g, cy + oy * ts);
            ctx.ellipse(cx + ox * ts, cy + oy * ts, Math.max(0.1, rx * ts * k + g), Math.max(0.1, ry * ts * k + g), 0, 0, TAU);
          };
          blob(0, 0, 0.40 + 0.05 * rnd(z.seed, 1), 0.33 + 0.05 * rnd(z.seed, 2));
          for (let i = 0; i < 3; i++) { const a = rnd(z.seed, i + 3) * TAU; blob(Math.cos(a) * 0.32, Math.sin(a) * 0.26, 0.13 + 0.06 * rnd(z.seed, i + 6), 0.11); }
          const e = this.at(z.x + 1, z.y, kind), s = this.at(z.x, z.y + 1, kind);
          if (e && e.a > 0) { const m = Math.min(k, eo(e.a)); ctx.rect(cx, cy - ts * 0.24 * m - g, ts, ts * 0.48 * m + g * 2); }
          if (s && s.a > 0) { const m = Math.min(k, eo(s.a)); ctx.rect(cx - ts * 0.30 * m - g, cy, ts * 0.60 * m + g * 2, ts); }
          const d = this.at(z.x + 1, z.y + 1, kind);
          if (e && s && d && Math.min(e.a, s.a, d.a) > 0) { const m = eo(Math.min(z.a, e.a, s.a, d.a) * 1.3); ctx.rect(cx + ts * 0.5 * (1 - m), cy + ts * 0.5 * (1 - m), ts * m, ts * m); }
        }
        ctx.fillStyle = fill; ctx.fill();
      };
      ctx.save();
      if (kind === 'oil') {
        pool(0.03, 'rgba(6, 7, 13, 0.72)'); pool(-0.01, 'rgba(20, 21, 33, 0.94)');
        ctx.lineCap = 'round';
        for (const z of list) {
          const [px, py] = css(z.x, z.y), k = eo(z.a);
          // Yağın yüzünde gezen ince renk
          for (let i = 0; i < 2; i++) {
            const d = Math.sin(t * 0.7 + z.seed + i * 2.4) * 0.05, y = py + ts * (0.45 + i * 0.17);
            ctx.strokeStyle = i ? 'rgba(96, 160, 166, 0.34)' : 'rgba(168, 124, 190, 0.34)'; ctx.lineWidth = ts * 0.035 * k;
            ctx.beginPath(); ctx.moveTo(px + ts * (0.24 + d), y); ctx.quadraticCurveTo(px + ts * (0.48 + d), y - ts * 0.10, px + ts * (0.74 + d), y + ts * 0.03); ctx.stroke();
          }
          oval(ctx, px + ts * 0.36, py + ts * 0.42, ts * 0.07 * k, ts * 0.025 * k, 'rgba(226, 222, 240, 0.42)');
        }
      } else {
        pool(0.03, 'rgba(26, 36, 10, 0.70)'); pool(-0.015, 'rgba(92, 122, 32, 0.88)'); pool(-0.09, 'rgba(138, 172, 54, 0.50)');
        for (const z of list) {
          const [px, py] = css(z.x, z.y);
          for (let i = 0; i < 4; i++) {
            const u = (t * (0.75 + 0.5 * rnd(z.seed, i)) + rnd(z.seed, i + 5)) % 1, n = Math.floor(t * (0.75 + 0.5 * rnd(z.seed, i)) + rnd(z.seed, i + 5));
            const bx = px + ts * (0.2 + 0.6 * rnd(n + z.seed, i + 9)), by = py + ts * (0.34 + 0.40 * rnd(n + z.seed, i + 14)), r = ts * 0.07 * z.a;
            if (u < 0.78) { oval(ctx, bx, by, r * eo(u), r * 0.8 * eo(u), 'rgba(224, 246, 140, 0.75)'); }
            else { ctx.strokeStyle = `rgba(232, 250, 160, ${(1 - (u - 0.78) / 0.22).toFixed(2)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(bx, by, r * (1 + (u - 0.78) * 4), r * 0.7 * (1 + (u - 0.78) * 4), 0, 0, TAU); ctx.stroke(); }
          }
        }
      }
      ctx.restore();
    }
  }

  /** Varlıkların üstü: duman, buhar, yağmur. Kahramanın çevresi seyrek çizilir ki yerini kaybetmesin. */
  drawTop(ctx: Ctx, f: DungeonFloor, css: ToCss, ts: number, t: number, hx: number, hy: number): void {
    // Bulut kendi arkasını kapatır; önü görünüyorsa gövdesi de çizilir.
    const clouds = [...this.films.values()].filter((z) => (z.kind === 'smoke' || z.kind === 'steam') && z.a > 0);
    const front = clouds.filter((z) => f.visible[z.y * f.width + z.x] === 1);
    for (const z of clouds) {
      if (f.explored[z.y * f.width + z.x] !== 1 || !front.some((q) => Math.abs(q.x - z.x) <= 4 && Math.abs(q.y - z.y) <= 4)) continue;
      const [px, py] = css(z.x, z.y), near = c01(Math.hypot(z.x - hx, z.y - hy) / 1.5), dim = 0.34 + 0.66 * near, k = sm(z.a);
      for (let i = 0; i < 2; i++) {
        const sp = puff(z.kind === 'smoke' ? 'smoke' : 'steam', i + 1);
        if (z.kind === 'smoke') {
          const s = ts * ((i ? 1.6 : 2.2) + 0.5 * rnd(z.seed, i + 20)) * (0.5 + 0.5 * k) * (z.live ? 1 : 1 + 0.35 * (1 - k));
          const dx = Math.sin(t * 0.55 + z.seed + i * 2.1) * 0.13 + (rnd(z.seed, i + 30) - 0.5) * 0.7, dy = Math.cos(t * 0.45 + z.seed * 1.3 + i) * 0.09 - i * 0.16 + (rnd(z.seed, i + 40) - 0.5) * 0.7;
          ctx.globalAlpha = k * dim * (i ? 0.55 : 0.72);
          ctx.drawImage(sp, px + ts * (0.5 + dx) - s / 2, py + ts * (0.46 + dy) - s / 2, s, s);
        } else {
          const u = (t * 0.55 + rnd(z.seed, i) + i * 0.5) % 1, s = ts * (0.7 + 0.8 * u);
          ctx.globalAlpha = k * dim * 0.72 * Math.sin(u * Math.PI);
          ctx.drawImage(sp, px + ts * (0.5 + 0.12 * Math.sin(u * 5 + z.seed)) - s / 2, py + ts * (0.70 - 0.62 * u) - s / 2, s, s);
        }
      }
    }
    ctx.globalAlpha = 1;
    for (const r of this.rains) if (r.a > 0) this.drawRain(ctx, f, css, ts, t, r);
  }

  private drawRain(ctx: Ctx, f: DungeonFloor, css: ToCss, ts: number, t: number, r: RainVis): void {
    const k = sm(r.a);
    ctx.save();
    ctx.lineCap = 'round';
    const drops: Array<[number, number, number]> = [];
    for (let i = 0; i < 84; i++) {
      const q = t * (1.5 + 0.5 * rnd(i, 1)) + rnd(i, 2), n = Math.floor(q), u = q - n;
      const a = rnd(n * 1.7 + i, 3) * TAU, d = Math.sqrt(rnd(n * 2.3 + i, 4)) * (r.r + 0.4);
      const x = r.cx + 0.5 + Math.cos(a) * d, y = r.cy + 0.5 + Math.sin(a) * d;
      const gx = Math.floor(x), gy = Math.floor(y);
      if (rnd(i, 7) > k || gx < 0 || gy < 0 || gx >= f.width || gy >= f.height || f.visible[gy * f.width + gx] !== 1) continue;
      drops.push([x, y, u]);
    }
    ctx.strokeStyle = 'rgba(182, 218, 244, 0.72)'; ctx.lineWidth = Math.max(1, ts * 0.032);
    ctx.beginPath();
    for (const [x, y, u] of drops) {
      if (u > 0.62) continue;
      const [px, py] = css(x, y), h = (1 - u / 0.62) * ts * 2.4, l = ts * 0.42;
      ctx.moveTo(px + h * 0.16 + l * 0.16, py - h - l); ctx.lineTo(px + h * 0.16, py - h);
    }
    ctx.stroke();
    ctx.lineWidth = 1.1;
    for (const [x, y, u] of drops) {
      if (u <= 0.62) continue;
      const [px, py] = css(x, y), p = (u - 0.62) / 0.38;
      ctx.strokeStyle = `rgba(206, 234, 252, ${(0.7 * (1 - p)).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(px, py, ts * (0.03 + 0.13 * eo(p)), ts * (0.015 + 0.06 * eo(p)), 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }
}

/** Süzülmenin kare cinsinden yüksekliği; son turlarda sendeler. */
export function liftOffset(k: number, t: number, seed: number, ending = false): number {
  return k * (0.27 + 0.035 * Math.sin(t * 2.4 + seed) + (ending ? 0.05 * Math.sin(t * 11 + seed) : 0));
}

/** Ayakların altındaki hava: iki ince, dönen kıvrım */
export function drawUpdraft(ctx: Ctx, cx: number, cy: number, ts: number, t: number, k: number): void {
  if (k <= 0.02) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < 2; i++) {
    const a = t * (3.2 - i * 0.9) + i * 2.2;
    ctx.strokeStyle = `rgba(206, 236, 244, ${(0.62 * k * (1 - i * 0.25)).toFixed(2)})`; ctx.lineWidth = Math.max(1.1, ts * 0.04);
    ctx.beginPath(); ctx.ellipse(cx, cy - ts * 0.09 * i, ts * (0.30 - i * 0.10), ts * (0.095 - i * 0.03), 0, a, a + Math.PI * 1.15); ctx.stroke();
  }
  ctx.restore();
}

/** Üstünden su damlayan varlık */
export function drawDrips(ctx: Ctx, x: number, y: number, ts: number, t: number, seed: number): void {
  ctx.save();
  ctx.fillStyle = 'rgba(134, 206, 240, 0.95)';
  for (let i = 0; i < 4; i++) {
    const u = (t * 1.35 + rnd(seed, i)) % 1, px = x + ts * (0.27 + i * 0.155), py = y + ts * (0.34 + 0.52 * u * u);
    ctx.globalAlpha = Math.min(1, u / 0.15, (1 - u) / 0.2);
    const r = ts * 0.032;
    ctx.beginPath(); ctx.moveTo(px, py - r * 2.4); ctx.quadraticCurveTo(px + r * 1.4, py, px, py + r); ctx.quadraticCurveTo(px - r * 1.4, py, px, py - r * 2.4); ctx.fill();
  }
  ctx.restore();
}

/** Asidin yediği zırh: oyuk oyuk lekeler, üstünde ince tütsü */
export function drawCorrosion(ctx: Ctx, x: number, y: number, ts: number, t: number, seed: number): void {
  ctx.save();
  for (let i = 0; i < 3; i++) {
    const px = x + ts * (0.36 + 0.14 * i), py = y + ts * (0.50 + 0.12 * rnd(seed, i));
    oval(ctx, px, py, ts * 0.045, ts * 0.035, 'rgba(28, 38, 8, 0.85)');
    oval(ctx, px, py, ts * 0.027, ts * 0.02, 'rgba(190, 226, 74, 0.95)');
    const u = (t * 0.7 + i * 0.33) % 1;
    ctx.strokeStyle = `rgba(200, 224, 120, ${(0.5 * Math.sin(u * Math.PI)).toFixed(2)})`; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(px, py - ts * 0.3 * u); ctx.quadraticCurveTo(px + ts * 0.05, py - ts * (0.3 * u + 0.06), px, py - ts * (0.3 * u + 0.13)); ctx.stroke();
  }
  ctx.restore();
}

/** Rüzgârın sudan kaldırdığı serpinti */
export function fxSpray(x: number, y: number, tiles: Array<{ x: number; y: number }>): SceneFx {
  const far = Math.max(1, ...tiles.map((p) => Math.hypot(p.x - x, p.y - y)));
  return {
    age: 0, dur: 0.72, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [sx, sy] = css(x + 0.5, y + 0.6);
      tiles.forEach((q, i) => {
        for (let j = 0; j < 3; j++) {
          const seed = i * 5 + j, start = 0.10 * rnd(seed, 1), run = 0.20 + 0.16 * (Math.hypot(q.x - x, q.y - y) / far), u = c01((age - start) / run);
          const [ex, ey] = css(q.x + 0.18 + 0.64 * rnd(seed, 2), q.y + 0.30 + 0.5 * rnd(seed, 3));
          if (u > 0 && u < 1) {
            const px = sx + (ex - sx) * u, py = sy + (ey - sy) * u - Math.sin(u * Math.PI) * ts * 0.5;
            oval(ctx, px, py, ts * 0.045, ts * 0.06, 'rgba(142, 212, 244, 0.95)');
          } else if (u >= 1) {
            const w = c01((age - start - run) / 0.24);
            if (w >= 1) continue;
            ctx.strokeStyle = `rgba(198, 236, 252, ${(0.8 * (1 - w)).toFixed(2)})`; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.ellipse(ex, ey, ts * (0.04 + 0.14 * eo(w)), ts * (0.02 + 0.06 * eo(w)), 0, 0, TAU); ctx.stroke();
          }
        }
      });
    },
  };
}

/** Dumanı sürükleyen esinti */
export function fxWindSweep(x0: number, y0: number, x1: number, y1: number): SceneFx {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, ux = (x1 - x0) / len, uy = (y1 - y0) / len;
  return {
    age: 0, dur: 0.55, layer: 'top',
    draw: (ctx, css, ts, p) => {
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const off = (i - 2.5) * 0.36, u = c01(p * 1.5 - 0.08 * rnd(i, 1) - i * 0.03), a = Math.sin(c01(u) * Math.PI) * 0.6;
        if (a <= 0.02) continue;
        const h = -0.4 + (len + 1.1) * eo(u), l = 0.9;
        const pt = (d: number, o: number) => css(x0 + 0.5 + ux * d - uy * (off + o), y0 + 0.5 + uy * d + ux * (off + o));
        const [ax, ay] = pt(h - l, 0), [bx, by] = pt(h - l * 0.4, 0.14 * (i % 2 ? 1 : -1)), [cx, cy] = pt(h, 0);
        ctx.strokeStyle = `rgba(214, 236, 240, ${a.toFixed(2)})`; ctx.lineWidth = ts * 0.04;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(bx, by, cx, cy); ctx.stroke();
      }
    },
  };
}

/** Yerden kesilme: toz dışa kaçar, hava yukarı kıvrılır */
export function fxLiftOff(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.70, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.84);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.3, d = eo(p / 0.7) * ts * (0.34 + 0.22 * rnd(i, x + y));
        oval(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.42 - ts * 0.10 * p, ts * 0.07 * (1 + p), ts * 0.045 * (1 + p), `rgba(176, 184, 202, ${(0.55 * (1 - p)).toFixed(2)})`);
      }
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const u = c01((p - i * 0.10) / 0.7);
        if (u <= 0 || u >= 1) continue;
        ctx.strokeStyle = `rgba(214, 238, 246, ${(0.7 * Math.sin(u * Math.PI)).toFixed(2)})`; ctx.lineWidth = ts * 0.04;
        const px = cx + (i - 1) * ts * 0.26, py = cy - u * ts * 0.75;
        ctx.beginPath(); ctx.moveTo(px, py + ts * 0.30); ctx.quadraticCurveTo(px + ts * 0.14 * (i % 2 ? -1 : 1), py + ts * 0.12, px, py); ctx.stroke();
      }
    },
  };
}

/** Asidin değdiği an: köpük, eriyip düşen zırh parçaları */
export function fxCorrode(x: number, y: number, ate: boolean): SceneFx {
  return {
    age: 0, dur: 0.95, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.55), out = 1 - sm((p - 0.6) / 0.4);
      for (let i = 0; i < 9; i++) {
        const u = c01((p - 0.04 * i) / 0.45);
        if (u <= 0 || u >= 1) continue;
        oval(ctx, cx + (rnd(i, x) - 0.5) * ts * 0.62, cy + (rnd(i, y + 3) - 0.5) * ts * 0.6 - u * ts * 0.12, ts * 0.075 * Math.sin(u * Math.PI), ts * 0.065 * Math.sin(u * Math.PI), 'rgba(212, 240, 118, 0.88)');
      }
      if (ate) for (let i = 0; i < 6; i++) {
        const u = c01((p - 0.16 - i * 0.05) / 0.5);
        if (u <= 0) continue;
        const px = cx + (rnd(i, 21) - 0.5) * ts * (0.5 + 0.4 * u), py = cy - ts * 0.12 + u * u * ts * 0.46, s = ts * 0.10 * (1 - 0.7 * u);
        ctx.save(); ctx.globalAlpha = out; ctx.translate(px, py); ctx.rotate(u * 3 * (i % 2 ? 1 : -1));
        ctx.fillStyle = u < 0.4 ? '#8d97ad' : '#93ab4a'; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(-s, -s * 0.5); ctx.lineTo(s * 0.7, -s * 0.8); ctx.lineTo(s, s * 0.5); ctx.lineTo(-s * 0.4, s * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const u = c01((p - 0.2 - i * 0.1) / 0.6);
        if (u <= 0 || u >= 1) continue;
        ctx.strokeStyle = `rgba(206, 228, 140, ${(0.55 * Math.sin(u * Math.PI)).toFixed(2)})`; ctx.lineWidth = ts * 0.05;
        const px = cx + (i - 1) * ts * 0.18, py = cy - ts * (0.2 + 0.5 * u);
        ctx.beginPath(); ctx.moveTo(px, py + ts * 0.2); ctx.quadraticCurveTo(px + ts * 0.10, py + ts * 0.08, px, py); ctx.stroke();
      }
    },
  };
}

/** Işığın buzdan ikinci düşmana sekişi */
export function fxLightBounce(x0: number, y0: number, x1: number, y1: number): SceneFx {
  return {
    age: 0, dur: 0.46, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [ax, ay] = css(x0 + 0.5, y0 + 0.42), [bx, by] = css(x1 + 0.5, y1 + 0.42);
      const u = eo(age / 0.09), w = 1 - sm((age - 0.16) / 0.30), ex = ax + (bx - ax) * u, ey = ay + (by - ay) * u;
      ctx.lineCap = 'round';
      for (const [lw, col] of [[0.20, 'rgba(255, 226, 140, 0.30)'], [0.09, 'rgba(255, 240, 190, 0.75)'], [0.035, '#fffdf0']] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = Math.max(0.2, ts * lw * w); ctx.globalAlpha = w;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ex, ey); ctx.stroke();
      }
      const g = sm(age / 0.06) * (1 - sm((age - 0.12) / 0.26)), r = ts * 0.30 * g;
      ctx.globalAlpha = g; ctx.fillStyle = '#eafcff';
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? r * 0.26 : r; ctx.lineTo(ax + Math.cos(a) * q, ay + Math.sin(a) * q); } ctx.closePath(); ctx.fill();
    },
  };
}

/** Işık Patlaması: çevreye vuran ışık halkası; ekranı kaplamaz, dört kareden öteye sönerek gider */
export function fxFlashBurst(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.80, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [cx, cy] = css(x + 0.5, y + 0.4), u = eo(age / 0.18), out = 1 - sm((age - 0.16) / 0.6), R = ts * 3.8 * (0.25 + 0.75 * u);
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, R);
      g.addColorStop(0, `rgba(255, 250, 226, ${(0.62 * out).toFixed(2)})`); g.addColorStop(0.35, `rgba(255, 236, 170, ${(0.30 * out).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 230, 150, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(255, 246, 208, ${(0.55 * out).toFixed(2)})`;
      for (let i = 0; i < 11; i++) {
        const a = i / 11 * TAU + 0.2, l = R * (0.55 + 0.4 * rnd(i, 3)), w = 0.035 + 0.03 * rnd(i, 5), s = R * (0.16 + 0.5 * c01((age - 0.1) / 0.4));
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - w) * s, cy + Math.sin(a - w) * s); ctx.lineTo(cx + Math.cos(a) * l, cy + Math.sin(a) * l); ctx.lineTo(cx + Math.cos(a + w) * s, cy + Math.sin(a + w) * s); ctx.closePath(); ctx.fill();
      }
    },
  };
}

/** Uyanış: yerden dalga dalga yayılan titreşim */
export function fxAwaken(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 1.25, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.8);
      for (let i = 0; i < 4; i++) {
        const u = c01((p - i * 0.14) / 0.58);
        if (u <= 0 || u >= 1) continue;
        ctx.strokeStyle = `rgba(214, 132, 92, ${(0.62 * (1 - u)).toFixed(2)})`; ctx.lineWidth = ts * 0.07 * (1 - u) + 0.6;
        ctx.beginPath(); ctx.ellipse(cx, cy, ts * (0.3 + 5 * eo(u)), ts * (0.16 + 3 * eo(u)), 0, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < 14; i++) {
        const u = c01((p - 0.3 * rnd(i, 1)) / 0.5), a = rnd(i, 2) * TAU, d = ts * (0.6 + 2.6 * rnd(i, 3));
        if (u > 0 && u < 1) oval(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.62 - Math.sin(u * Math.PI) * ts * 0.2, ts * 0.035, ts * 0.03, `rgba(170, 160, 156, ${(0.9 * (1 - u)).toFixed(2)})`);
      }
    },
  };
}

/** Keşif: yerde açılan pusula, çizgileri katın içine uzar */
export function fxMapReveal(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 1.35, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.78), k = eo(p / 0.35), out = 1 - sm((p - 0.62) / 0.38);
      ctx.globalAlpha = out; ctx.lineCap = 'round';
      ctx.strokeStyle = '#e8cd8c'; ctx.lineWidth = Math.max(1.2, ts * 0.04);
      for (const r of [0.55, 0.85]) { ctx.beginPath(); ctx.ellipse(cx, cy, ts * r * k, ts * r * 0.55 * k, 0, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke(); }
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * TAU, big = i % 2 === 0, u = eo((p - 0.18) / 0.5), r0 = ts * 0.95, r1 = r0 + ts * (big ? 3.4 : 1.6) * u;
        if (u <= 0) continue;
        ctx.lineWidth = Math.max(1, ts * (big ? 0.035 : 0.022)); ctx.setLineDash([ts * 0.16, ts * 0.12]);
        ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.55); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.55); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = '#e8cd8c'; ctx.beginPath(); ctx.moveTo(cx, cy - ts * 0.30 * k); ctx.lineTo(cx + ts * 0.09, cy); ctx.lineTo(cx, cy + ts * 0.30 * k); ctx.lineTo(cx - ts * 0.09, cy); ctx.closePath(); ctx.fill();
    },
  };
}

/** Dönüşüm: eşya kahramanın üstünde başka bir eşyaya döner */
export function fxMorph(x: number, y: number, visual: VisualStyleId): SceneFx {
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  drawItemIcon(cv.getContext('2d')!, visual, 96);
  return {
    age: 0, dur: 1.35, layer: 'top',
    draw: (ctx, css, ts, p, age) => {
      const [cx, cy] = css(x + 0.5, y - 0.45), out = 1 - sm((p - 0.78) / 0.22), k = eo((age - 0.30) / 0.28), s = ts * 0.9;
      for (let i = 0; i < 10; i++) {
        const u = c01((age - 0.02 * i) / 0.36);
        if (u <= 0 || u >= 1) continue;
        const a = i / 10 * TAU + u * 3.4, d = ts * 0.75 * (1 - u * u);
        oval(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.8, ts * 0.045 * (1 - 0.4 * u), ts * 0.045 * (1 - 0.4 * u), i % 2 ? '#c9a6ee' : '#9fe0d6');
      }
      if (k <= 0) return;
      ctx.globalAlpha = Math.min(1, k * 1.4) * out;
      ctx.drawImage(cv, cx - s * k / 2, cy - s * k / 2 - ts * 0.08 * Math.sin(p * 3), s * k, s * k);
    },
  };
}

/** Pişirme: malzemeler ateşe uçar, cızırtıyla buhar kalkar, hazır yemek kahramana döner. */
export function fxCook(x: number, y: number, hx: number, hy: number, visual: VisualStyleId, parts: VisualStyleId[]): SceneFx {
  const icon = (v: VisualStyleId) => { const cv = document.createElement('canvas'); cv.width = cv.height = 96; drawItemIcon(cv.getContext('2d')!, v, 96); return cv; };
  const raw = parts.map(icon), done = icon(visual);
  return {
    age: 0, dur: 1.75, layer: 'top',
    draw: (ctx, css, ts, p, age) => {
      const [fx, fy] = css(x + 0.5, y + 0.30), [px, py] = css(hx + 0.5, hy + 0.25);
      const put = (cv: HTMLCanvasElement, cx: number, cy: number, s: number, a: number) => { ctx.globalAlpha = a; ctx.drawImage(cv, cx - s / 2, cy - s / 2, s, s); };
      raw.forEach((cv, i) => {
        const u = c01((age - i * 0.09) / 0.34);
        if (u <= 0 || age > 0.62 + i * 0.09) return;
        const gone = c01((age - 0.40 - i * 0.09) / 0.20);
        put(cv, px + (fx - px) * u + (i - (raw.length - 1) / 2) * ts * 0.20 * u, py + (fy - py) * u - Math.sin(u * Math.PI) * ts * 0.42, ts * 0.42 * (1 - 0.35 * gone), Math.min(1, u * 4) * (1 - gone));
      });
      for (let i = 0; i < 9; i++) {
        const u = c01((age - 0.42 - i * 0.055) / 0.62);
        if (u <= 0 || u >= 1) continue;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.34;
        const r = ts * (0.10 + 0.17 * u);
        oval(ctx, fx + (rnd(i, 3) - 0.5) * ts * 0.62, fy - ts * 0.10 - u * ts * 0.85, r, r * 0.82, '#e9edf4');
      }
      const k = eo((age - 0.78) / 0.24), back = sm((age - 1.16) / 0.42);
      if (k > 0) put(done, fx + (px - fx) * back, fy - ts * 0.52 + (py - fy + ts * 0.40) * back - Math.sin(back * Math.PI) * ts * 0.18, ts * 0.72 * k * (1 - 0.45 * back), Math.min(1, k * 1.4) * (1 - sm((p - 0.88) / 0.12)));
      ctx.globalAlpha = 1;
    },
  };
}

/** Köprünün yükselişi: karanlık çekilir, taş eşik oturur, toz iner */
export function fxBridge(x: number, y: number, dx: number, dy: number): SceneFx {
  return {
    age: 0, dur: 1.05, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      for (let i = 0; i < 2; i++) {
        const [px, py] = css(x + dx * i, y + dy * i), u = eo((p - i * 0.14) / 0.62);
        ctx.fillStyle = `rgba(4, 5, 10, ${(1 - u).toFixed(3)})`; ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        if (u > 0 && u < 1) {
          // Yükselen taşın ön yüzü
          const h = ts * 0.42 * (1 - u);
          ctx.fillStyle = `rgba(84, 95, 122, ${(0.9 * (1 - u)).toFixed(2)})`; ctx.fillRect(px + 1, py + ts - h, ts - 2, h);
          ctx.fillStyle = `rgba(150, 162, 190, ${(0.9 * (1 - u * 0.6)).toFixed(2)})`; ctx.fillRect(px + 1, py + ts - h, ts - 2, Math.max(1, ts * 0.05));
        }
        const d = c01((p - 0.52 - i * 0.1) / 0.36);
        if (d > 0 && d < 1) for (let j = 0; j < 5; j++) oval(ctx, px + ts * (0.1 + 0.2 * j), py + ts * (0.86 - 0.22 * d), ts * (0.05 + 0.08 * d), ts * (0.03 + 0.05 * d), `rgba(172, 180, 200, ${(0.45 * (1 - d)).toFixed(2)})`);
      }
    },
  };
}
