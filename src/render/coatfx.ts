import { WeaponOilId } from '../core/types';
import { rnd, SceneFx } from './spellfx';

// Kaplama odalarının görünüşü: nesneler, silahın üstündeki iz ve vuruştaki küçük etki.

const INK = '#0b0d14';
const TAU = Math.PI * 2;
const c01 = (u: number) => Math.max(0, Math.min(1, u));
const sm = (u: number) => { const c = c01(u); return c * c * (3 - 2 * c); };
const eo = (u: number) => { const c = c01(u); return 1 - (1 - c) * (1 - c); };

type Ctx = CanvasRenderingContext2D;

function shape(ctx: Ctx, pts: Array<[number, number]>, fill: string, stroke = true): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) ctx.stroke();
}

function oval(ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, stroke = false): void {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) ctx.stroke();
}

/** Kalp atışı: iki kısa vuruş, sonra durgunluk */
const heartbeat = (t: number) => {
  const u = (t * 0.8) % 1;
  return Math.exp(-Math.pow((u - 0.12) / 0.06, 2)) + 0.6 * Math.exp(-Math.pow((u - 0.30) / 0.07, 2));
};

/**
 * Karenin içine çizilir (48×48 birim). level: dolu → boş (1..0) · stir: batırma dalgası (0..1, yoksa -1)
 */
export function drawCoatBasin(ctx: Ctx, x: number, y: number, ts: number, oil: WeaponOilId, level: number, stir: number, t: number): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(ts / 48, ts / 48);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  oval(ctx, 24, 42.5, 18, 4.6, 'rgba(4, 6, 10, 0.5)');
  const a0 = ctx.globalAlpha;

  if (oil === 'venom') {
    for (const lx of [12, 24, 36]) { ctx.fillStyle = '#20242f'; ctx.beginPath(); ctx.roundRect(lx - 2, 38, 4, 6, 1.5); ctx.fill(); ctx.stroke(); }
    const g = ctx.createLinearGradient(6, 20, 42, 40);
    g.addColorStop(0, '#5a6277'); g.addColorStop(0.45, '#3a4153'); g.addColorStop(1, '#1c202b');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(8, 19); ctx.bezierCurveTo(1, 32, 9, 42, 24, 42); ctx.bezierCurveTo(39, 42, 47, 32, 40, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(164, 178, 205, 0.55)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(8.6, 25); ctx.quadraticCurveTo(8, 32, 13, 36.5); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(24 + s * 19.5, 26, 3, 0, TAU); ctx.stroke(); }
    oval(ctx, 24, 18.5, 18, 6.4, '#6a7389', true);
    oval(ctx, 24, 19, 14.6, 4.8, '#12160f', true);
    if (level > 0.03) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(24, 19, 13.8, 4.2, 0, 0, TAU); ctx.clip();
      const ly = 19 + (1 - level) * 5;
      oval(ctx, 24, ly, 13.8, 4.2, '#4f8f24');
      oval(ctx, 21, ly - 0.6, 9, 2.4, '#7cc93c');
      oval(ctx, 18.5, ly - 1, 4.4, 1.1, '#b6f06a');
      if (stir >= 0) { ctx.globalAlpha = a0 * (1 - stir); ctx.strokeStyle = '#d9ff9c'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(24, ly, 3 + stir * 12, 1 + stir * 3.6, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
      ctx.strokeStyle = '#2c5512'; ctx.lineWidth = 0.9;
      for (let i = 0; i < 4; i++) {
        const u = (t * (0.55 + 0.12 * i) + i * 0.29) % 1;
        const bx = 15 + i * 6 + rnd(3, i) * 2, r = 0.6 + 2.2 * sm(u / 0.8);
        ctx.globalAlpha = a0 * level * (u > 0.86 ? 1 - (u - 0.86) / 0.14 : 1);
        oval(ctx, bx, 18.8 - r * 0.5, r, r * 0.86, '#a6e858', true);
        oval(ctx, bx - r * 0.3, 18.2 - r * 0.7, r * 0.28, r * 0.25, '#f0ffd2');
      }
      for (let i = 0; i < 3; i++) {
        const u = (t * 0.26 + i / 3) % 1;
        ctx.globalAlpha = a0 * level * 0.22 * Math.sin(u * Math.PI);
        oval(ctx, 18 + i * 6 + Math.sin(t * 1.3 + i * 2) * 2.5, 15 - u * 17, 3.4 + u * 3, 2.6 + u * 2.4, '#a8dc6a');
      }
    }
  } else if (oil === 'ember') {
    shape(ctx, [[4, 26], [44, 26], [41, 43], [7, 43]], '#4a4650');
    shape(ctx, [[4, 26], [44, 26], [43.2, 30.5], [4.8, 30.5]], '#5d5864', false);
    ctx.strokeStyle = 'rgba(16, 15, 20, 0.7)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(17, 30.5); ctx.lineTo(16.4, 43); ctx.moveTo(31, 30.5); ctx.lineTo(31.6, 43); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
    shape(ctx, [[2, 16], [46, 16], [44, 27], [4, 27]], '#7b7583');
    shape(ctx, [[6, 18], [42, 18], [40.6, 25], [7.4, 25]], '#17100e');
    for (let i = 0; i < 13; i++) {
      const ex = 9.5 + (i % 7) * 4.9 + (i > 6 ? 2.2 : 0), ey = i > 6 ? 23.4 : 20.6;
      const hot = 0.5 + 0.5 * Math.sin(t * (1.6 + rnd(5, i)) + i * 1.9);
      const r = 2.1 + rnd(9, i) * 0.8;
      oval(ctx, ex, ey, r, r * 0.78, level < 0.05 ? (i % 2 ? '#4b4643' : '#5e5854') : `rgb(${Math.round(90 + 165 * level)}, ${Math.round(66 + (44 + 90 * hot) * level)}, ${Math.round(58 - 26 * level)})`);
    }
    if (level > 0.03) {
      for (let i = 0; i < 5; i++) {
        const h = (6.5 + 3.4 * Math.sin(t * 7.3 + i * 2.4) + 2 * Math.sin(t * 12.1 + i)) * level * (stir >= 0 ? 1 + 0.7 * Math.sin(stir * Math.PI) : 1);
        const fx = 11 + i * 6.5, sway = Math.sin(t * 5 + i * 1.7) * 1.6;
        for (const [k, col] of [[1, 'rgba(255, 108, 30, 0.88)'], [0.55, 'rgba(255, 214, 110, 0.95)']] as Array<[number, string]>) {
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.moveTo(fx - 2.7 * k, 22.5); ctx.quadraticCurveTo(fx - 2.4 * k + sway * 0.4, 22.5 - h * k * 0.6, fx + sway * k, 22.5 - h * k);
          ctx.quadraticCurveTo(fx + 2.6 * k + sway * 0.3, 22.5 - h * k * 0.5, fx + 2.7 * k, 22.5); ctx.closePath(); ctx.fill();
        }
      }
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.5 + i * 0.25) % 1;
        ctx.globalAlpha = a0 * level * (1 - u);
        ctx.fillStyle = '#ffd27a'; ctx.fillRect(11 + i * 8 + Math.sin(t * 3 + i) * 3, 16 - u * 17, 1.4, 1.4);
      }
    }
  } else if (oil === 'moon') {
    shape(ctx, [[18, 31], [30, 31], [34, 43], [14, 43]], '#8f9bb8');
    shape(ctx, [[18, 31], [22, 31], [20, 43], [14, 43]], '#b4c0da', false);
    const g = ctx.createLinearGradient(6, 18, 42, 36);
    g.addColorStop(0, '#e6edfb'); g.addColorStop(0.5, '#aebad6'); g.addColorStop(1, '#6f7c9c');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(5, 19); ctx.quadraticCurveTo(8, 34, 24, 34); ctx.quadraticCurveTo(40, 34, 43, 19); ctx.closePath(); ctx.fill(); ctx.stroke();
    oval(ctx, 24, 18.5, 19.4, 6.8, '#dfe7f7', true);
    oval(ctx, 24, 19, 15.8, 5, '#1b2847', true);
    if (level > 0.03) {
      ctx.save();
      ctx.beginPath(); ctx.ellipse(24, 19, 15, 4.4, 0, 0, TAU); ctx.clip();
      const ly = 19 + (1 - level) * 5;
      oval(ctx, 24, ly, 15, 4.4, '#5f8fd0');
      oval(ctx, 24, ly - 0.5, 11, 2.9, '#9cc6f2');
      // Hilalin suya düşen yansıması
      const mx = 24 + Math.sin(t * 0.7) * 1.2;
      oval(ctx, mx, ly - 0.4, 4.8, 2.3, '#f6fbff'); oval(ctx, mx + 2.1, ly - 0.9, 4.2, 1.9, '#9cc6f2');
      const rp = stir >= 0 ? stir : (t * 0.34) % 1;
      ctx.globalAlpha = a0 * (1 - rp) * (stir >= 0 ? 0.95 : 0.5); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.ellipse(24, ly, 2 + rp * 13, 0.7 + rp * 3.7, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      for (let i = 0; i < 4; i++) {
        const u = (t * 0.22 + i * 0.25) % 1;
        ctx.globalAlpha = a0 * level * 0.75 * Math.sin(u * Math.PI);
        oval(ctx, 13 + i * 7.4 + Math.sin(t + i * 2) * 2, 15 - u * 13, 0.9, 0.9, '#eaf5ff');
      }
    }
  } else {
    const beat = level * heartbeat(t);
    oval(ctx, 24, 40, 14.5, 4, '#2a1218', true);
    if (level > 0.03) oval(ctx, 24, 40, 11.5 * level, 2.7 * level, '#8f1428');
    const live = (a: string, b: string) => (level > 0.5 ? a : b);
    shape(ctx, [[14, 39], [10.5, 22], [16, 8], [26, 4], [36, 12], [38, 28], [34, 39]], live('#4a1421', '#3f373b'));
    shape(ctx, [[14, 39], [10.5, 22], [16, 8], [20, 20], [19, 39]], live('#6d2133', '#574d52'), false);
    shape(ctx, [[36, 12], [38, 28], [34, 39], [29, 39], [31, 22]], live('#2c0a13', '#2b2529'), false);
    ctx.beginPath(); ctx.moveTo(16, 8); ctx.lineTo(26, 4); ctx.lineTo(36, 12); ctx.stroke();
    const vein: Array<[number, number]> = [[25, 11], [23.4, 17], [26, 22], [24, 28], [25, 37]];
    ctx.strokeStyle = '#17060b'; ctx.lineWidth = 4;
    ctx.beginPath(); vein.forEach(([vx, vy], i) => (i ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy))); ctx.stroke();
    if (level > 0.03) {
      ctx.globalAlpha = a0 * level;
      ctx.strokeStyle = `rgb(${Math.round(178 + 70 * Math.min(1, beat))}, ${Math.round(24 + 50 * Math.min(1, beat))}, ${Math.round(44 + 34 * Math.min(1, beat))})`;
      ctx.lineWidth = 2 + 0.8 * Math.min(1, beat);
      ctx.beginPath(); vein.forEach(([vx, vy], i) => (i ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy))); ctx.stroke();
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(23.4, 17); ctx.lineTo(18, 21); ctx.lineTo(17, 26); ctx.moveTo(26, 22); ctx.lineTo(31, 25); ctx.lineTo(32, 31); ctx.stroke();
      const u = (t * 0.5) % 1;
      oval(ctx, 25, 28 + u * u * 11, 1.3, 1.9, '#ff5468');
      if (stir >= 0) { ctx.globalAlpha = a0 * (1 - stir); ctx.strokeStyle = '#ff8b98'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.ellipse(24, 40, 3 + stir * 10, 1 + stir * 2.6, 0, 0, TAU); ctx.stroke(); }
    } else {
      ctx.strokeStyle = '#17110f'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(17, 14); ctx.lineTo(21, 21); ctx.lineTo(18, 28); ctx.moveTo(33, 16); ctx.lineTo(29, 24); ctx.stroke();
    }
  }
  ctx.restore();
}

/** Nesnenin odaya verdiği ışık: [renk, yarıçap (kare)] */
export const BASIN_GLOW: Record<WeaponOilId, [string, number]> = {
  venom: ['rgba(140, 230, 70, 0.16)', 1.5],
  ember: ['rgba(255, 128, 40, 0.34)', 2.4],
  moon: ['rgba(150, 200, 255, 0.26)', 2.0],
  blood: ['rgba(255, 50, 76, 0.20)', 1.6],
};

/** Silahın üstündeki kaplama. at(0)=kabza, at(1)=uç; silah dik dururken x=82 çevresinde çizilir. */
export function drawOilAura(ctx: Ctx, oil: WeaponOilId, at: (u: number) => number, t: number, out: boolean): void {
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (oil === 'venom') {
    ctx.strokeStyle = '#8fdc42'; ctx.lineWidth = 2.6; ctx.globalAlpha = a0 * 0.85;
    ctx.beginPath(); ctx.moveTo(85.6, at(0.12)); ctx.quadraticCurveTo(88, at(0.5), 84, at(0.96)); ctx.stroke();
    ctx.strokeStyle = '#dcffa4'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(86, at(0.45)); ctx.lineTo(85.4, at(0.72)); ctx.stroke();
    for (let i = 0; i < 2; i++) {
      const u = (t * 0.55 + i * 0.5) % 1, hang = Math.min(1, u / 0.45), fall = Math.max(0, (u - 0.45) / 0.55);
      ctx.globalAlpha = a0 * (1 - fall);
      oval(ctx, 87 - i * 2.4, at(0.36 + i * 0.4) + fall * fall * 17, 1.7 * hang, 2.5 * hang, '#a6ee55');
    }
  } else if (oil === 'ember') {
    if (out) {
      for (let i = 0; i < 2; i++) {
        const u = (t * 0.45 + i * 0.5) % 1;
        ctx.globalAlpha = a0 * 0.3 * Math.sin(u * Math.PI);
        oval(ctx, 84 + Math.sin(t * 2 + i * 3) * 2, at(0.5 + u * 0.5) - u * 8, 2.4 + u * 2.6, 2 + u * 2, '#a8adb8');
      }
    } else {
      ctx.strokeStyle = '#ff7a2c'; ctx.lineWidth = 2.6; ctx.globalAlpha = a0 * (0.75 + 0.2 * Math.sin(t * 9));
      ctx.beginPath(); ctx.moveTo(82, at(0.16)); ctx.lineTo(82, at(0.95)); ctx.stroke();
      const len = Math.abs(at(1) - at(0));
      for (let i = 0; i < 5; i++) {
        const y = at(0.22 + i * 0.17), h = Math.min(9, len * 0.2) * (0.7 + 0.35 * Math.sin(t * 10 + i * 2.1));
        const s = i % 2 ? 1 : -1;
        ctx.globalAlpha = a0 * 0.9;
        shape(ctx, [[82 + s * 3, y + 2.5], [82 + s * (4.6 + Math.sin(t * 8 + i)), y - h], [82, y - 1.5]], i % 2 ? '#ffc65a' : '#ff8a32', false);
      }
    }
  } else if (oil === 'moon') {
    ctx.strokeStyle = '#cfe6ff'; ctx.lineWidth = 2.2; ctx.globalAlpha = a0 * 0.62;
    ctx.beginPath(); ctx.moveTo(82, at(0.1)); ctx.lineTo(82, at(0.96)); ctx.stroke();
    const u = (t * 0.55) % 1.35;
    if (u < 1) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.2; ctx.globalAlpha = a0 * Math.sin(u * Math.PI);
      ctx.beginPath(); ctx.moveTo(82, at(Math.max(0.1, u - 0.09))); ctx.lineTo(82, at(Math.min(0.96, u + 0.09))); ctx.stroke();
    }
  } else {
    const b = Math.min(1, heartbeat(t));
    ctx.strokeStyle = '#a3172c'; ctx.lineWidth = 2; ctx.globalAlpha = a0 * 0.9;
    const pts: Array<[number, number]> = [[82, 0.1], [84, 0.28], [80.4, 0.44], [83.8, 0.62], [81, 0.78], [82.4, 0.94]];
    const line = () => { ctx.beginPath(); pts.forEach(([x, u], i) => (i ? ctx.lineTo(x, at(u)) : ctx.moveTo(x, at(u)))); ctx.stroke(); };
    line();
    ctx.strokeStyle = '#ff6b7c'; ctx.lineWidth = 1.2; ctx.globalAlpha = a0 * (0.25 + 0.75 * b);
    line();
  }
  ctx.restore();
}

/** Kaplamanın vuruştaki küçük izi */
export function fxOilHit(oil: WeaponOilId, x: number, y: number, dirX: number): SceneFx {
  const seed = x * 5.3 + y * 9.1;
  const dur = oil === 'moon' ? 0.36 : 0.42;
  return {
    age: 0, dur, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      ctx.save();
      if (oil === 'moon') {
        // Yaranın içinden sızan soluk ışık
        const w = Math.sin(p * Math.PI) * ts * 0.07;
        ctx.globalAlpha = 1 - p * p;
        shape(ctx, [[px - ts * 0.18, py + ts * 0.26], [px + w, py - w], [px + ts * 0.18, py - ts * 0.26], [px - w, py + w]], '#eef7ff', false);
        for (let i = 0; i < 5; i++) oval(ctx, px + (rnd(seed, i) - 0.5) * ts * 0.6, py - p * ts * (0.25 + 0.3 * rnd(seed, i + 9)), ts * 0.022, ts * 0.022, '#cfe6ff');
      } else {
        const cols = oil === 'venom' ? ['#a6ee55', '#6fb52f'] : ['#ffcf6a', '#ff7c2a'];
        for (let i = 0; i < 7; i++) {
          const vx = (dirX || 0.2) * (0.25 + rnd(seed, i) * 0.55) + (rnd(seed, i + 20) - 0.5) * 0.4;
          const up = oil === 'venom' ? 0.36 + rnd(seed, i + 10) * 0.3 : 0.5 + rnd(seed, i + 10) * 0.4;
          const gy = oil === 'venom' ? 0.95 : 0.35;
          const r = ts * (0.034 + 0.03 * rnd(seed, i + 30)) * (1 - p * 0.5);
          ctx.globalAlpha = 1 - p * p;
          oval(ctx, px + vx * eo(p) * ts, py - up * p * ts + gy * p * p * ts, r, r * (oil === 'venom' ? 1.25 : 1), cols[i % 2]);
        }
      }
      ctx.restore();
    },
  };
}

/** Kan Taşı: ölen düşmandan kahramana akan kan */
export function fxBloodDraw(x1: number, y1: number, x2: number, y2: number): SceneFx {
  return {
    age: 0, dur: 0.46, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [ax, ay] = css(x1, y1), [bx, by] = css(x2, y2);
      const mx = (ax + bx) / 2 + (by - ay) * 0.22, my = (ay + by) / 2 - ts * 0.4;
      ctx.save();
      for (let i = 0; i < 7; i++) {
        const u = sm((p * 1.5 - i * 0.07));
        if (u <= 0 || u >= 1) continue;
        const v = 1 - u, r = ts * (0.075 - i * 0.007);
        ctx.globalAlpha = 0.95 - i * 0.08;
        oval(ctx, v * v * ax + 2 * v * u * mx + u * u * bx, v * v * ay + 2 * v * u * my + u * u * by, r, r, i % 2 ? '#ff5b70' : '#b3172e');
      }
      ctx.restore();
    },
  };
}

/** Zehirlenen düşmanın üstünde yükselen baloncuklar */
export function drawPoisonOverlay(ctx: Ctx, ex: number, ey: number, ts: number, t: number, seed: number): void {
  ctx.save();
  ctx.strokeStyle = '#2f5c14'; ctx.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.7 + i * 0.25 + seed * 0.13) % 1;
    const r = ts * (0.028 + 0.03 * rnd(seed, i)) * (0.6 + u * 0.6);
    ctx.globalAlpha = Math.sin(u * Math.PI);
    oval(ctx, ex + ts * (0.24 + 0.17 * i) + Math.sin(t * 3 + i * 2) * ts * 0.03, ey + ts * (0.78 - u * 0.62), r, r, '#a4e852', true);
  }
  ctx.restore();
}
