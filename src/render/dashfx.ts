import { DashCell } from '../core/types';

type Ctx = CanvasRenderingContext2D;
type Css = (x: number, y: number) => [number, number];
const c01 = (v: number) => Math.max(0, Math.min(1, v));
const sm = (v: number) => { const k = c01(v); return k * k * (3 - 2 * k); };

export interface DashPlan {
  cells: DashCell[];
  /** Fare bir kareyi gösteriyorsa oraya giden yol */
  path: Array<{ x: number; y: number }>;
  speed: number;
}

interface Lit { x: number; y: number; d: number; k: number; wait: number }

/** Hız Adımı göstergesi: alan ayak dibinden dışa açılır, koşarken kare kare kayar, bırakınca toplanır */
export class DashCue {
  private plan: DashPlan | null = null;
  private on = false;
  private readonly lit = new Map<string, Lit>();
  private pathK = 0;
  private pathKey = '';

  set(plan: DashPlan | null): void {
    if (plan) {
      const key = plan.path.map((p) => `${p.x},${p.y}`).join(), wave = !this.on;
      if (key !== this.pathKey) { this.pathKey = key; this.pathK = 0; }
      for (const c of plan.cells) {
        const id = `${c.x},${c.y}`, was = this.lit.get(id);
        if (was) was.d = c.d; else this.lit.set(id, { x: c.x, y: c.y, d: c.d, k: 0, wait: wave ? (c.d - 1) * 0.035 : 0 });
      }
      this.plan = plan;
    }
    this.on = !!plan;
  }

  draw(ctx: Ctx, css: Css, ts: number, t: number, dt: number, hx: number, hy: number): void {
    this.pathK = c01(this.pathK + (this.on ? dt / 0.10 : -dt / 0.14));
    const plan = this.plan;
    if (!plan) return;
    const here = `${hx},${hy}`, now = new Set(this.on ? plan.cells.map((c) => `${c.x},${c.y}`) : []);
    if (this.on) { now.add(here); if (!this.lit.has(here)) this.lit.set(here, { x: hx, y: hy, d: 0, k: 0, wait: 0 }); }
    for (const [id, c] of this.lit) {
      if (!now.has(id)) c.k -= dt / 0.17; else if ((c.wait -= dt) <= 0) c.k = Math.min(1, c.k + dt / 0.13);
      if (c.k <= 0 && !now.has(id)) this.lit.delete(id);
    }
    if (this.lit.size === 0) { this.plan = null; return; }
    const far = Math.max(1, plan.speed), breath = 0.9 + 0.1 * Math.sin(t * 2.4);
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const c of this.lit.values()) {
      const a = sm(c.k), [x, y] = css(c.x, c.y), g = ts * 0.15 * (1 - a);
      ctx.fillStyle = `rgba(107, 228, 255, ${(a * (0.17 - 0.07 * Math.min(1, c.d / far)) * breath).toFixed(3)})`;
      ctx.fillRect(x + g, y + g, ts - 2 * g, ts - 2 * g);
    }
    // Sınır yalnız alanın dış kenarında
    const edge = this.on ? now : new Set(this.lit.keys());
    ctx.lineWidth = Math.max(1.4, ts * 0.04);
    for (const [id, c] of this.lit) {
      if (!edge.has(id)) continue;
      const [x, y] = css(c.x, c.y), open = (dx: number, dy: number) => !edge.has(`${c.x + dx},${c.y + dy}`);
      ctx.strokeStyle = `rgba(126, 238, 255, ${(sm(c.k) * 0.62 * breath).toFixed(3)})`;
      ctx.beginPath();
      if (open(0, -1)) { ctx.moveTo(x, y); ctx.lineTo(x + ts, y); }
      if (open(0, 1)) { ctx.moveTo(x, y + ts); ctx.lineTo(x + ts, y + ts); }
      if (open(-1, 0)) { ctx.moveTo(x, y); ctx.lineTo(x, y + ts); }
      if (open(1, 0)) { ctx.moveTo(x + ts, y); ctx.lineTo(x + ts, y + ts); }
      ctx.stroke();
    }
    if (plan.path.length) this.drawPath(ctx, css, ts, t, hx, hy, plan);
    ctx.restore();
  }

  private drawPath(ctx: Ctx, css: Css, ts: number, t: number, hx: number, hy: number, plan: DashPlan): void {
    const a = sm(this.pathK), end = plan.path[plan.path.length - 1];
    if (a <= 0) return;
    const pts = [{ x: hx, y: hy }, ...plan.path].map((p) => css(p.x + 0.5, p.y + 0.62));
    const [ex, ey] = pts[pts.length - 1];
    ctx.globalAlpha *= a;
    for (const [w, col] of [[ts * 0.15, 'rgba(6, 12, 22, 0.55)'], [ts * 0.075, '#a8f3ff']] as Array<[number, string]>) {
      ctx.strokeStyle = col; ctx.lineWidth = w;
      ctx.setLineDash([ts * 0.02, ts * 0.24]); ctx.lineDashOffset = -t * ts * 0.9;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
    ctx.setLineDash([]);
    // Varılacak yer: ayak basılacak halka
    const r = ts * (0.30 + 0.02 * Math.sin(t * 5)) * (1.25 - 0.25 * a);
    ctx.lineWidth = ts * 0.10; ctx.strokeStyle = 'rgba(6, 12, 22, 0.6)'; ctx.beginPath(); ctx.ellipse(ex, ey + ts * 0.14, r, r * 0.52, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = ts * 0.05; ctx.strokeStyle = '#c9f8ff'; ctx.stroke();
    ctx.fillStyle = 'rgba(126, 238, 255, 0.22)'; ctx.fill();
    // Hız puanları: dolu olanlar harcanacak
    const n = Math.max(plan.speed, plan.path.length), gap = Math.min(ts * 0.19, (ts * 1.5) / n), [cx, top] = css(end.x + 0.5, end.y + 0.02), py = Math.max(ts * 0.2, top);
    for (let i = 0; i < n; i++) {
      const x = cx + (i - (n - 1) / 2) * gap, spend = i < plan.path.length, s = gap * 0.42;
      ctx.beginPath(); ctx.moveTo(x, py - s * 1.25); ctx.lineTo(x + s, py); ctx.lineTo(x, py + s * 1.25); ctx.lineTo(x - s, py); ctx.closePath();
      ctx.lineWidth = Math.max(2.4, ts * 0.06); ctx.strokeStyle = '#070d18'; ctx.stroke();
      ctx.fillStyle = spend ? '#7eeeff' : '#33506a'; ctx.fill();
    }
  }
}
