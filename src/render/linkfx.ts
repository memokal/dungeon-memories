import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';
import { flame } from './trialfx';

// Bağlı katlar: kuyu, oluğunda yuvarlanan taş, karanlık katın Ulu Ocağı ve su basmış katın tıkacı.

type Ctx = CanvasRenderingContext2D;
interface Pt { x: number; y: number }

function unit(ctx: Ctx, x: number, y: number, ts: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(ts / 48, ts / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  draw();
  ctx.restore();
}

/** Zemine oyulmuş oluk. Kare kare kırpılır: görülmeyen parçası soluk kalır, keşfedilmeyeni çizilmez. */
export function drawWellRail(ctx: Ctx, css: (x: number, y: number) => [number, number], ts: number, path: Pt[], alpha: (x: number, y: number) => number): void {
  const line = () => {
    ctx.beginPath();
    path.forEach((p, i) => { const [x, y] = css(p.x + 0.5, p.y + 0.56); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  };
  for (const p of path) {
    const a = alpha(p.x, p.y);
    if (a <= 0) continue;
    const [px, py] = css(p.x, p.y);
    ctx.save();
    ctx.globalAlpha *= a;
    ctx.beginPath(); ctx.rect(px, py, ts, ts); ctx.clip();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [w, col] of [[0.66, 'rgba(8, 10, 18, 0.75)'], [0.58, '#5d6880'], [0.47, '#0d111d'], [0.40, '#1b2233']] as const) { ctx.strokeStyle = col; ctx.lineWidth = ts * w; line(); ctx.stroke(); }
    // Taşın yıllarca sürtündüğü orta çizgi
    ctx.strokeStyle = 'rgba(138, 152, 184, 0.30)'; ctx.lineWidth = Math.max(1, ts * 0.05); ctx.setLineDash([ts * 0.16, ts * 0.12]); line(); ctx.stroke();
    ctx.restore();
  }
}

/** İtilecek kare: zemine kazınmış iki ok. hint: 0-1, yanlış yerden itilince parlar */
export function drawPushMark(ctx: Ctx, x: number, y: number, ts: number, dx: number, dy: number, t: number, hint: number): void {
  const cx = x + ts * 0.5, cy = y + ts * 0.5;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx));
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const u = (t * 0.7 + i * 0.5) % 1, o = ts * (-0.22 + 0.30 * u + 0.06 * hint), a = Math.sin(u * Math.PI) * (0.55 + 0.45 * hint);
    for (const [w, col] of [[0.13, `rgba(8, 10, 18, ${(0.7 * a).toFixed(2)})`], [0.07, `rgba(240, 208, 138, ${a.toFixed(2)})`]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = ts * w;
      ctx.beginPath(); ctx.moveTo(o - ts * 0.08, -ts * 0.17); ctx.lineTo(o + ts * 0.09, 0); ctx.lineTo(o - ts * 0.08, ts * 0.17); ctx.stroke();
    }
  }
  ctx.restore();
}

/** Kuyunun ağzı: karanlık dip, içeri bakan taş sırası ve çevresindeki iri taşlar */
export function drawWell(ctx: Ctx, x: number, y: number, ts: number, t: number, fed: number): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = 'rgba(6, 8, 14, 0.5)'; ctx.beginPath(); ctx.ellipse(24, 27, 23.5, 20.5, 0, 0, TAU); ctx.fill();
    const stones = (from: number, to: number) => {
      for (let i = from; i < to; i++) {
        const a = (i + 0.5) / 12 * TAU, sx = 24 + Math.cos(a) * 19.2, sy = 26 + Math.sin(a) * 16;
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(Math.sin(a) * 16, Math.cos(a) * 19.2) + Math.PI / 2);
        ctx.fillStyle = ['#7d879f', '#687289', '#737d95'][i % 3];
        ctx.beginPath(); ctx.roundRect(-5.2, -3.7, 10.4, 7.4, 2.2); ctx.fill(); ctx.lineWidth = 1.7; ctx.stroke();
        ctx.fillStyle = 'rgba(214, 224, 246, 0.35)'; ctx.fillRect(-3.4, -2.6, 6.8, 1.3);
        ctx.restore();
      }
    };
    stones(6, 12);
    ctx.fillStyle = '#03040a'; ctx.beginPath(); ctx.ellipse(24, 27, 15.4, 12.4, 0, 0, TAU); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(24, 27, 15.4, 12.4, 0, 0, TAU); ctx.clip();
    // Aydınlıkta kalan iç duvar
    for (let r = 0; r < 3; r++) for (let i = 0; i < 7; i++) {
      ctx.fillStyle = `rgba(92, 104, 132, ${(0.62 - r * 0.2).toFixed(2)})`;
      ctx.fillRect(7 + i * 5.6 + (r % 2) * 2.8 - 2.8, 14.4 + r * 3.7 + Math.abs(i - 3) * 0.7, 4.9, 3);
    }
    // Taş düşünce dipten aşağının ışığı görünür
    if (fed > 0) { const g = ctx.createRadialGradient(24, 32, 0, 24, 32, 9); g.addColorStop(0, `rgba(196, 210, 244, ${(0.42 * fed * (0.9 + 0.1 * Math.sin(t * 1.7))).toFixed(2)})`); g.addColorStop(1, 'rgba(196, 210, 244, 0)'); ctx.fillStyle = g; ctx.fillRect(8, 20, 32, 22); }
    ctx.restore();
    stones(0, 6);
  });
}

const DENTS: Array<[number, number, number]> = Array.from({ length: 11 }, (_, i) => {
  const z = 1 - (2 * (i + 0.5)) / 11, a = i * 2.4, r = Math.sqrt(1 - z * z);
  return [Math.cos(a) * r, Math.sin(a) * r, z];
});

/** Oluktaki yuvarlak taş. rolls: sırayla her karedeki yön ve ne kadarının alındığı (0-1) */
export function drawWellStone(ctx: Ctx, x: number, y: number, ts: number, rolls: Array<[number, number, number]>, size = 1, dim = 0): void {
  const cx = x + ts * 0.5, cy = y + ts * 0.44, r = ts * 0.40 * size;
  if (size === 1) oval(ctx, cx, y + ts * 0.80, r * 1.02, r * 0.36, 'rgba(4, 6, 12, 0.55)');
  ctx.save();
  ctx.translate(cx, cy);
  const g = ctx.createRadialGradient(-r * 0.36, -r * 0.42, r * 0.1, 0, 0, r * 1.06);
  g.addColorStop(0, '#b4bdd2'); g.addColorStop(0.5, '#7f89a2'); g.addColorStop(1, '#444d64');
  ctx.fillStyle = g; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, ts * 0.045);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.save(); ctx.clip();
  const turn = (v: [number, number, number]): [number, number, number] => {
    let [vx, vy, vz] = v;
    for (const [dx, dy, u] of rolls) {
      const a = u * 2.5, c = Math.cos(a), s = Math.sin(a);
      if (dx) [vx, vz] = [vx * c + vz * s * dx, vz * c - vx * s * dx];
      if (dy) [vy, vz] = [vy * c + vz * s * dy, vz * c - vy * s * dy];
    }
    return [vx, vy, vz];
  };
  // Taşı saran demir kuşak yuvarlandıkça döner
  const band: Array<[number, number, number]> = Array.from({ length: 33 }, (_, i) => turn([Math.cos(i / 32 * TAU), 0.12, Math.sin(i / 32 * TAU)]));
  for (const [col, w] of [[INK, 0.30], ['#8a6a3a', 0.20], ['#c79b58', 0.07]] as const) {
    ctx.strokeStyle = col; ctx.lineWidth = r * w; ctx.beginPath();
    let on = false;
    for (const [bx, by, bz] of band) { if (bz < -0.05) { on = false; continue; } if (on) ctx.lineTo(bx * r, by * r); else ctx.moveTo(bx * r, by * r); on = true; }
    ctx.stroke();
  }
  DENTS.forEach((d, i) => {
    const [vx, vy, vz] = turn(d);
    if (vz < 0.12) return;
    ctx.fillStyle = `rgba(38, 44, 62, ${(0.55 * vz).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(vx * r, vy * r, r * (0.07 + 0.05 * rnd(i, 3)), r * 0.07 * (0.5 + 0.5 * vz), Math.atan2(vy, vx), 0, TAU); ctx.fill();
  });
  if (dim > 0) { ctx.fillStyle = `rgba(3, 4, 10, ${dim.toFixed(2)})`; ctx.fillRect(-r, -r, r * 2, r * 2); }
  ctx.restore();
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1.5, ts * 0.045); ctx.stroke();
  ctx.restore();
}

export const WELL_ROLL = 0.22;
/** Taşın ağza varıp dibe inmesi */
export const WELL_DROP = 0.30, WELL_BOOM = 0.98;

/** Taş kuyunun ağzına yuvarlanır, kenarda bir an asılır, karanlığa iner; sonra toz tüter. */
export function fxWellDrop(x0: number, y0: number, x1: number, y1: number, rolls: Array<[number, number, number]>): SceneFx {
  const dx = x1 - x0, dy = y1 - y0;
  return {
    age: 0, dur: WELL_BOOM + 0.62, layer: 'floor',
    draw: (ctx, css, ts, _p, age) => {
      const u = sm(age / WELL_DROP), f = c01((age - WELL_DROP - 0.05) / 0.42);
      if (f < 1) {
        const q = f * f, [px, py] = css(x0 + dx * u, y0 + dy * u);
        ctx.save();
        if (f > 0) { const [wx, wy] = css(x1, y1); ctx.beginPath(); ctx.rect(wx - ts, wy - ts, ts * 3, ts * 1.56); ctx.ellipse(wx + ts * 0.5, wy + ts * 0.5625, ts * 0.32, ts * 0.258, 0, 0, Math.PI); ctx.clip(); }
        drawWellStone(ctx, px, py + ts * 0.22 * q, ts, [...rolls, [dx, dy, u + 0.5 * f]], 1 - 0.60 * q, 0.9 * q);
        ctx.restore();
      }
      const b = age - WELL_BOOM;
      if (b < 0) return;
      const [wx, wy] = css(x1, y1);
      for (let i = 0; i < 8; i++) {
        const v = c01((b - 0.02 * i) / 0.55);
        if (v <= 0 || v >= 1) continue;
        oval(ctx, wx + ts * (0.26 + 0.07 * i + (rnd(i, 4) - 0.5) * 0.2 * v), wy + ts * (0.56 - (0.35 + 0.45 * rnd(i, 2)) * eo(v)), ts * (0.05 + 0.10 * v), ts * (0.045 + 0.08 * v), `rgba(170, 178, 200, ${(0.42 * (1 - v)).toFixed(2)})`);
      }
    },
  };
}

/** Ulu Ocak: üç ayaklı dev mangal. k: 0 sönük, 1 yanıyor */
export function drawGreatBrazier(ctx: Ctx, x: number, y: number, ts: number, t: number, k: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 42.5, 20, 5.2, 'rgba(4, 6, 12, 0.55)');
    // Taş kaide ve ayaklar
    ctx.fillStyle = '#59637a'; ctx.beginPath(); ctx.roundRect(9, 36, 30, 8, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8791a9'; ctx.fillRect(11, 37.2, 26, 1.8);
    for (const [a, b] of [[15, 12], [33, 36], [24, 24]]) {
      ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(a, 24); ctx.lineTo(b, 37); ctx.stroke();
      ctx.strokeStyle = '#6a4a2c'; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(a, 24); ctx.lineTo(b, 37); ctx.stroke();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    // Çanağın içi: soğuk kömür ya da kor
    ctx.fillStyle = '#2a1c14'; ctx.beginPath(); ctx.ellipse(24, 16, 19, 6.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    for (let i = 0; i < 9; i++) {
      const cx = 10.5 + i * 3.4, cy = 15.2 + 2.2 * Math.sin(i * 2.3), hot = k * (0.75 + 0.25 * Math.sin(t * 3 + i * 1.7));
      ctx.fillStyle = `rgb(${Math.round(38 + 208 * hot)}, ${Math.round(36 + 92 * hot)}, ${Math.round(40 - 6 * hot)})`;
      ctx.beginPath(); ctx.ellipse(cx, cy, 2.7, 2, i, 0, TAU); ctx.fill();
    }
    if (k > 0.02) {
      for (let i = 0; i < 4; i++) {
        const px = [13, 34, 19, 27][i], w = Math.sin(t * (5.2 + i * 1.1) + i * 2.3), h = ([22, 21, 34, 38][i] + 3.5 * w) * k;
        flame(ctx, px, 17, h, [6, 6, 8, 8.6][i], w * 3, '#c8401c');
        flame(ctx, px, 17, h * 0.70, [4.2, 4.2, 5.8, 6.2][i], w * 2.2, '#f08a2c');
        flame(ctx, px, 17, h * 0.40, [2.4, 2.4, 3.6, 4][i], w * 1.3, '#ffd98a');
      }
      for (let i = 0; i < 6; i++) {
        const u = (t * (0.40 + 0.14 * rnd(i, 4)) + rnd(i, 6)) % 1;
        ctx.fillStyle = `rgba(255, 192, 104, ${((1 - u) * 0.9 * k).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(12 + 24 * rnd(i, 1) + Math.sin(t * 2 + i * 2) * 3.4, 6 - u * 34, 1.5 * (1 - u * 0.5), 0, TAU); ctx.fill();
      }
    }
    // Çanağın önü alevin dibini örter
    ctx.fillStyle = '#a8743c'; ctx.beginPath(); ctx.moveTo(5, 16); ctx.bezierCurveTo(8, 33, 40, 33, 43, 16); ctx.bezierCurveTo(38, 23.6, 10, 23.6, 5, 16); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#e0ab66'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(9, 20.4); ctx.bezierCurveTo(14, 25.4, 34, 25.4, 39, 20.4); ctx.stroke();
    ctx.fillStyle = '#5c3c1e'; for (const bx of [15, 24, 33]) { ctx.beginPath(); ctx.arc(bx, 26 - Math.abs(bx - 24) * 0.14, 1.4, 0, TAU); ctx.fill(); }
  });
}

/** Tıkaç: zemindeki tunç kapak, halkası ve zinciri. k: 0 yerinde, 1 çekilmiş */
export function drawFloorPlug(ctx: Ctx, x: number, y: number, ts: number, t: number, k: number, flow: number): void {
  unit(ctx, x, y, ts, () => {
    // Giderin ağzı
    ctx.fillStyle = '#4c566d'; ctx.beginPath(); ctx.ellipse(24, 28, 22, 17, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7c879f'; ctx.beginPath(); ctx.ellipse(24, 27, 20, 15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#04060c'; ctx.beginPath(); ctx.ellipse(24, 28, 16.6, 12.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (flow > 0) {
      ctx.save(); ctx.beginPath(); ctx.ellipse(24, 28, 16.6, 12.4, 0, 0, TAU); ctx.clip();
      ctx.fillStyle = `rgba(48, 132, 176, ${(0.85 * flow).toFixed(2)})`; ctx.fillRect(6, 14, 36, 28);
      for (let i = 0; i < 4; i++) {
        const r = 16 * (1 - ((t * 0.9 + i / 4) % 1)), a = t * 7 + i * 1.7;
        ctx.strokeStyle = `rgba(196, 240, 252, ${(0.75 * flow).toFixed(2)})`; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.ellipse(24, 28, r, r * 0.74, 0, a, a + 2.4); ctx.stroke();
      }
      ctx.restore();
    }
    // Kapak: önce kalkar, sonra yana yatar
    const lift = eo(c01(k / 0.45)), lay = sm((k - 0.35) / 0.65);
    ctx.save();
    ctx.translate(24 + 13 * lay, 27 - 9 * lift + 1 * lay); ctx.rotate(0.55 * lay); ctx.scale(1, 1 - 0.18 * lay);
    if (lift > 0.02) { ctx.fillStyle = '#5a3d1e'; ctx.beginPath(); ctx.ellipse(0, 3.4, 15.8, 11.6, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = '#a9783f'; ctx.beginPath(); ctx.ellipse(0, 0, 15.8, 11.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#d6a869'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(0, -0.6, 12.6, 8.8, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#6d4a24'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(11, 0); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
    // Halka çekilince dikleşir
    const up = 1 - 0.55 * (1 - lift);
    for (const [col, w] of [[INK, 5], ['#c9d3e6', 2.4]] as const) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(0, -5.4 * up, 5.8, 6.4 * up, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = '#7f8aa3'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.roundRect(-3, -1.6, 6, 3.6, 1.4); ctx.fill(); ctx.stroke();
    ctx.restore();
  });
}

/** Sönen meşale: cızırdayan buhar */
export function fxTorchSteam(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.8, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x + 0.5, y + 0.42);
      for (let i = 0; i < 6; i++) {
        const u = c01((p - 0.06 * i) / 0.7);
        if (u <= 0 || u >= 1) continue;
        oval(ctx, px + ts * ((rnd(i, 3) - 0.5) * 0.34 + Math.sin(u * 4 + i) * 0.05), py - ts * 0.72 * eo(u), ts * (0.06 + 0.11 * u), ts * (0.05 + 0.09 * u), `rgba(196, 206, 226, ${(0.5 * Math.sin(u * Math.PI)).toFixed(2)})`);
      }
    },
  };
}

/** Kitapçık ve harita için karanlık katın alameti: ışık halkası içinde küçük bir alev */
export function drawDarkSign(ctx: Ctx, s: number): void {
  ctx.fillStyle = '#070911'; ctx.beginPath(); ctx.roundRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88, s * 0.12); ctx.fill();
  const g = ctx.createRadialGradient(s * 0.5, s * 0.58, 0, s * 0.5, s * 0.58, s * 0.40);
  g.addColorStop(0, 'rgba(255, 190, 104, 0.75)'); g.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88, s * 0.12); ctx.fill();
  unit(ctx, 0, 0, s, () => {
    ctx.fillStyle = '#6e7b99'; ctx.beginPath(); ctx.roundRect(20, 33, 8, 7, 2); ctx.fill(); ctx.stroke();
    flame(ctx, 24, 34, 19, 6.4, 1.4, '#e2622b'); flame(ctx, 24, 34, 12.6, 4.4, 1, '#ffb04a'); flame(ctx, 24, 34, 7, 2.6, 0.5, '#fff0bd');
  });
}
export function drawFloodSign(ctx: Ctx, s: number): void {
  unit(ctx, 0, 0, s, () => {
    ctx.fillStyle = '#12344e'; ctx.beginPath(); ctx.roundRect(3, 3, 42, 42, 6); ctx.fill();
    // Kuru tümsek ve çevresindeki su
    ctx.fillStyle = '#2f79a8'; ctx.fillRect(3, 25, 42, 12); ctx.beginPath(); ctx.roundRect(3, 32, 42, 13, [0, 0, 6, 6]); ctx.fill();
    ctx.fillStyle = '#6f7a92'; ctx.beginPath(); ctx.moveTo(13, 30); ctx.quadraticCurveTo(24, 12, 35, 30); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#a9e2f5'; ctx.lineWidth = 2.2;
    for (const [a, b] of [[7, 33], [24, 36], [12, 41], [30, 41]]) { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(a + 4, b - 3.4, a + 8, b); ctx.stroke(); }
  });
}
