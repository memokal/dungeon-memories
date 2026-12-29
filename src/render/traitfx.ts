import type { TraitFamily, TraitId } from '../core/traits';
import type { MagicElement } from '../core/types';
import { TRAITS } from '../core/traits';
import { c01, eo, INK, oval, rnd, SceneFx, shape, sm, TAU } from './spellfx';

// Seviye huyları: simgeler, huyun işlediği andaki efektler ve kazanma animasyonu.

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

export const FAMILY_COLOR: Record<TraitFamily, [string, string]> = {
  war: ['#d9793f', '#ffc48a'], stealth: ['#6f86bd', '#c3d2f6'], magic: ['#8f6fd8', '#d9c6ff'], sense: ['#4fa58c', '#b4f0dc'],
};
export const ELEMENT_COLOR: Record<MagicElement, [string, string]> = {
  fire: ['#ff8a3a', '#ffe08a'], water: ['#4fb4ea', '#d2f3ff'], earth: ['#a8804c', '#e4c78e'], air: ['#7fd9c0', '#e6fff6'],
  electric: ['#58c8ff', '#f2ffff'], light: ['#f2c94c', '#fffbe0'], dark: ['#8a4fd0', '#d8b0ff'],
};

const path = (c: Ctx, pts: P[]) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); };
/** Koyu kenarlı çizgi */
const rope = (c: Ctx, pts: P[], w: number, col: string, ink = 2.6) => { path(c, pts); c.strokeStyle = INK; c.lineWidth = w + ink; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
const arc = (c: Ctx, x: number, y: number, r: number, a: number, b: number, w: number, col: string, ink = 2.6) => {
  c.beginPath(); c.arc(x, y, Math.max(0.1, r), a, b); c.strokeStyle = INK; c.lineWidth = w + ink; if (ink) c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke();
};
const print = (c: Ctx, x: number, y: number, a: number, s: number, fill: string, line = true) => {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.strokeStyle = INK; c.lineWidth = 2;
  c.beginPath(); c.ellipse(0, -3.2, 3, 4.4, 0, 0, TAU); c.fillStyle = fill; if (line) c.stroke(); c.fill();
  c.beginPath(); c.ellipse(0, 4.6, 2.3, 2.5, 0, 0, TAU); if (line) c.stroke(); c.fill(); c.restore();
};
const flame = (c: Ctx, r: number) => {
  c.beginPath(); c.moveTo(-r * 0.1, -r); c.quadraticCurveTo(r, -r * 0.1, r * 0.62, r * 0.6); c.quadraticCurveTo(0, r * 1.15, -r * 0.62, r * 0.6);
  c.quadraticCurveTo(-r * 0.95, r * 0.05, -r * 0.42, -r * 0.3); c.quadraticCurveTo(-r * 0.12, -r * 0.1, -r * 0.1, -r); c.closePath();
};
const drop = (c: Ctx, r: number) => { c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.95, 0, r * 0.62, r * 0.52); c.arc(0, r * 0.36, r * 0.66, 0.24, Math.PI - 0.24); c.quadraticCurveTo(-r * 0.95, 0, 0, -r); c.closePath(); };

/** Huyun simgesi; merkezi (x, y), kenarı s */
export function drawTraitIcon(c: Ctx, id: TraitId, x: number, y: number, s: number): void {
  const [col, hi] = FAMILY_COLOR[TRAITS[id].family];
  c.save(); c.translate(x, y); c.scale(s / 40, s / 40);
  c.lineJoin = c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 2.6;
  if (id === 'ram') {
    for (const k of [-1, 1]) { c.save(); c.scale(k, 1); c.beginPath(); c.moveTo(5, -10); c.bezierCurveTo(16, -18, 21, -4, 15, 4); c.bezierCurveTo(11, 9, 5, 5, 8, 0); rope2(c, 5, hi); c.restore(); }
    shape(c, [[-8, -11], [8, -11], [9, -2], [4, 14], [-4, 14], [-9, -2]], col);
    shape(c, [[-3, 8], [3, 8], [2, 13], [-2, 13]], '#3a2016', false);
    for (const k of [-4.4, 4.4]) oval(c, k, -2, 1.7, 2.1, INK);
  } else if (id === 'brace') {
    shape(c, [[0, -17], [13, -12], [12, 2], [0, 12], [-12, 2], [-13, -12]], col); shape(c, [[0, -13], [0, 8], [-9, 0], [-9.6, -9.6]], hi, false);
    rope(c, [[-17, 16], [17, 16]], 3, hi); rope(c, [[-6, 16], [-9, 20]], 1.6, hi, 2); rope(c, [[6, 16], [9, 20]], 1.6, hi, 2);
  } else if (id === 'harvest') {
    c.beginPath(); c.moveTo(-2, -18); c.bezierCurveTo(14, -10, 2, -3, 11, 4); c.bezierCurveTo(16, 14, 2, 20, -7, 15); c.bezierCurveTo(-17, 9, -10, -1, -7, -4); c.bezierCurveTo(-3, -8, -6, -13, -2, -18); c.closePath();
    c.fillStyle = '#dff7e6'; c.stroke(); c.fill();
    c.beginPath(); c.moveTo(0, 13); c.bezierCurveTo(-10, 6, -6, -1, 0, 4); c.bezierCurveTo(6, -1, 10, 6, 0, 13); c.closePath(); c.fillStyle = '#e8566a'; c.fill();
  } else if (id === 'quickhands') {
    for (const k of [-1, 1]) { c.save(); c.scale(k, 1); c.rotate(0.78); shape(c, [[-2.8, 8], [-2.8, -15], [0, -20], [2.8, -15], [2.8, 8]], k > 0 ? '#dfe8f4' : hi); shape(c, [[-6, 8], [6, 8], [6, 11], [-6, 11]], col); rope(c, [[0, 12], [0, 17]], 2.6, '#6a4526', 2.4); c.restore(); }
  } else if (id === 'wallwalk') {
    c.fillStyle = col; c.beginPath(); c.rect(-17, -17, 34, 14); c.fill(); c.stroke();
    c.lineWidth = 1.8; c.beginPath(); c.moveTo(-17, -10); c.lineTo(17, -10); c.moveTo(-6, -17); c.lineTo(-6, -10); c.moveTo(7, -17); c.lineTo(7, -10); c.moveTo(0, -10); c.lineTo(0, -3); c.stroke();
    print(c, -7, 9, 1.35, 1.05, hi); print(c, 9, 13, 1.75, 1.05, hi);
  } else if (id === 'fade') {
    [[-13, 9, 0.62, 1], [1, 9, 0.62, 0.78], [-4, -8, 0.62, 0.46], [11, -8, 0.62, 0.22]].forEach(([px, py, r, a]) => { c.globalAlpha = a; print(c, px, py, r, 1.0, hi); }); c.globalAlpha = 1;
  } else if (id === 'trapfoot') {
    for (const k of [-13, -4.5, 4.5, 13]) shape(c, [[k - 4, 17], [k, 5], [k + 4, 17]], '#c9d3e2');
    shape(c, [[-9, -17], [1, -17], [2, -6], [13, -3], [14, 3], [-9, 3]], col); shape(c, [[-9, 0], [14, 0], [14, 3], [-9, 3]], hi, false);
  } else if (id === 'hushkill') {
    shape(c, [[-3, -18], [0.6, -14], [2, 4], [-7, 4], [-6, -13]], '#dfe8f4'); shape(c, [[-10, 4], [5, 4], [5, 8], [-10, 8]], col); rope(c, [[-2.6, 8], [-2.6, 16]], 3.4, '#4a3a2a');
    arc(c, 4, -4, 7, -0.9, 0.9, 2, hi); arc(c, 4, -4, 13, -0.9, 0.9, 2, hi); rope(c, [[6, 9], [19, -15]], 2.4, '#e8566a');
  } else if (id === 'rekindle') {
    c.save(); c.translate(0, 1); flame(c, 10); c.fillStyle = '#ff9a3c'; c.stroke(); c.fill(); c.translate(0, 3); flame(c, 5); c.fillStyle = '#ffe89a'; c.fill(); c.restore();
    arc(c, 0, 0, 16, -0.9, 3.9, 2.6, hi); shape(c, [[4, -18], [14, -15], [6.5, -8]], hi);
  } else if (id === 'spellblade') {
    c.save(); c.rotate(0.7); shape(c, [[-3.4, 7], [-3.4, -14], [0, -20], [3.4, -14], [3.4, 7]], '#dfe8f4'); shape(c, [[-8, 7], [8, 7], [8, 10.4], [-8, 10.4]], col); rope(c, [[0, 11], [0, 17]], 3, '#6a4526'); c.restore();
    shape(c, [[-7, -17], [-13, -5], [-7, -6], [-12, 6], [0, -9], [-6, -9], [-2, -17]], '#8fe4ff');
  } else if (id === 'bloodcast') {
    drop(c, 17); c.fillStyle = '#5a9cf2'; c.stroke(); c.fill(); c.save(); c.clip(); c.fillStyle = '#e0435c'; c.fillRect(-20, -20, 20, 44); c.restore();
    rope(c, [[0, -14], [0, 15]], 1.2, INK, 0); c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(-5.6, 4, 1.8, 3.8, 0.3, 0, TAU); c.fill();
  } else {
    c.beginPath(); c.moveTo(-4, 16); c.bezierCurveTo(-10, 12, -5, 6, -11, 0); c.bezierCurveTo(-17, -11, -3, -21, 4, -12); c.bezierCurveTo(9, -4, 1, 0, 2, 6); c.bezierCurveTo(3, 12, 1, 18, -4, 16); c.closePath(); c.fillStyle = '#e9b48c'; c.stroke(); c.fill();
    c.beginPath(); c.moveTo(-7, -4); c.bezierCurveTo(-8, -12, 1, -13, 0, -6); c.bezierCurveTo(-1, -2, -5, -2, -3, 4); c.lineWidth = 2; c.stroke();
    arc(c, 3, -2, 9, -0.75, 0.75, 2, hi); arc(c, 3, -2, 15, -0.75, 0.75, 2, hi);
  }
  c.restore();
}
/** Açık yolu koyu kenarla çizer (yol önceden kurulu) */
function rope2(c: Ctx, w: number, col: string): void { c.strokeStyle = INK; c.lineWidth = w + 2.8; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); c.strokeStyle = INK; c.lineWidth = 2.6; }

/** Kazanma: simge yerden yükselir, başının üstünde durur, göğsüne iner */
export function fxTraitGain(x: number, y: number, id: TraitId): SceneFx {
  const [col, hi] = FAMILY_COLOR[TRAITS[id].family];
  return {
    age: 0, dur: 1.7, layer: 'top',
    draw: (c, css, ts, p, _a, t) => {
      const [cx, cy] = css(x + 0.5, y + 0.5), up = eo(p / 0.22), into = sm((p - 0.62) / 0.20), out = sm((p - 0.82) / 0.18);
      const iy = cy + ts * (0.35 - 1.12 * up + 0.86 * into), s = ts * 0.86 * (0.4 + 0.6 * up) * (1 - 0.72 * into);
      // Arkasında yavaş dönen kısa ışınlar: yalnız dururken
      const hold = up * (1 - into);
      if (hold > 0.02) for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + t * 0.5, r0 = ts * 0.52, r1 = ts * (0.60 + (i % 2) * 0.07);
        c.strokeStyle = i % 2 ? hi : col; c.globalAlpha = hold * 0.8; c.lineWidth = Math.max(1.5, ts * 0.045); c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, iy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * r1, iy + Math.sin(a) * r1); c.stroke();
      }
      c.globalAlpha = 1 - sm((p - 0.76) / 0.08);
      if (c.globalAlpha > 0) drawTraitIcon(c, id, cx, iy, s);
      // Göğse girince içten dışa tek halka
      if (p > 0.78) { const q = c01((p - 0.78) / 0.22); c.globalAlpha = (1 - out) * 0.85; c.strokeStyle = hi; c.lineWidth = ts * 0.07 * (1 - q); c.beginPath(); c.ellipse(cx, cy + ts * 0.06, ts * (0.12 + 0.36 * eo(q)), ts * (0.14 + 0.38 * eo(q)), 0, 0, TAU); c.stroke(); }
    },
  };
}

/** Huy işledi: omuz hizasında kısa simge */
export function fxTraitPop(x: number, y: number, id: TraitId): SceneFx {
  return {
    age: 0, dur: 0.85, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y - 0.12), a = eo(p / 0.18), z = sm((p - 0.68) / 0.32);
      c.globalAlpha = a * (1 - z);
      drawTraitIcon(c, id, cx, cy - ts * (0.10 * a + 0.16 * z), ts * 0.42 * (0.55 + 0.45 * a));
    },
  };
}

/** Koçbaşı: koşu yolundaki toz ve kayma izleri */
export function fxRamRun(x0: number, y0: number, x1: number, y1: number): SceneFx {
  const seed = x0 * 7 + y0 * 3 + x1;
  return {
    age: 0, dur: 0.62, layer: 'floor',
    draw: (c, css, ts, p) => {
      const [ax, ay] = css(x0 + 0.5, y0 + 0.86), [bx, by] = css(x1 + 0.5, y1 + 0.86), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
      c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const u = (i + 0.5) / 9, k = c01((p - u * 0.28) / 0.62), o = (rnd(seed, i) - 0.5) * ts * 0.34, px = ax + dx * u + nx * o, py = ay + dy * u + ny * o;
        if (k <= 0 || k >= 1) continue;
        const r = ts * (0.05 + 0.13 * eo(k)) * (0.7 + 0.6 * rnd(seed, i + 20));
        oval(c, px - dx / L * ts * 0.12 * k, py - ts * 0.16 * eo(k), r, r * 0.72, `rgba(196, 180, 154, ${(0.62 * (1 - k)).toFixed(3)})`);
      }
      const s = c01(p / 0.3), z = 1 - sm((p - 0.5) / 0.5);
      for (const k of [-0.09, 0.09]) { c.strokeStyle = `rgba(20, 16, 14, ${(0.5 * z).toFixed(3)})`; c.lineWidth = ts * 0.05; c.beginPath(); c.moveTo(bx + nx * ts * k - dx / L * ts * 0.42 * s, by + ny * ts * k - dy / L * ts * 0.42 * s); c.lineTo(bx + nx * ts * k, by + ny * ts * k); c.stroke(); }
    },
  };
}
/** Koçbaşı: omuz darbesinin önünde açılan yarım yay ve sıçrayan parçalar */
export function fxRamHit(x: number, y: number, dx: number, dy: number): SceneFx {
  const a0 = Math.atan2(dy, dx), seed = x * 5 + y;
  return {
    age: 0, dur: 0.36, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5 - dx * 0.34, y + 0.54 - dy * 0.34), k = eo(p), z = 1 - sm((p - 0.4) / 0.6);
      c.lineCap = 'round'; c.globalAlpha = z;
      for (const [r, w, col] of [[0.52, 0.10, '#fff1dc'], [0.36, 0.06, '#ffc48a']] as const) { c.strokeStyle = INK; c.lineWidth = ts * w * z + 2; c.beginPath(); c.arc(cx, cy, ts * r * (0.4 + 0.6 * k), a0 - 0.72, a0 + 0.72); c.stroke(); c.strokeStyle = col; c.lineWidth = ts * w * z; c.stroke(); }
      c.lineWidth = 1.6; c.strokeStyle = INK;
      for (let i = 0; i < 6; i++) { const a = a0 + (rnd(seed, i) - 0.5) * 1.9, d = ts * (0.24 + 0.62 * rnd(seed, i + 9)) * k, s = ts * 0.05 * (0.7 + rnd(seed, i + 4)); shape(c, [[cx + Math.cos(a) * d - s, cy + Math.sin(a) * d], [cx + Math.cos(a) * d, cy + Math.sin(a) * d - s], [cx + Math.cos(a) * d + s, cy + Math.sin(a) * d + s * 0.7]], '#cdbb9c'); }
    },
  };
}

/** Sağlam Duruş: darbenin geldiği yanda taş bir yay belirir, darbeyi tutar, ufalanıp düşer */
export function fxBrace(x: number, y: number, dx: number, dy: number): SceneFx {
  const a0 = Math.atan2(dy, dx), seed = x * 3 + y * 11;
  return {
    age: 0, dur: 0.62, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.52), inn = eo(p / 0.14), br = c01((p - 0.42) / 0.58), hit = p < 0.42 ? Math.sin(c01(p / 0.42) * Math.PI) * ts * 0.05 : 0;
      c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round';
      for (let i = 0; i < 5; i++) {
        const a = a0 + (i - 2) * 0.36, r = ts * (0.62 - 0.14 * inn) - hit, fall = br * br * ts * (0.5 + 0.35 * rnd(seed, i)), px = cx + Math.cos(a) * r + (rnd(seed, i + 5) - 0.5) * ts * 0.3 * br, py = cy + Math.sin(a) * r + fall;
        c.save(); c.translate(px, py); c.rotate(a + br * (rnd(seed, i + 8) - 0.5) * 3); c.globalAlpha = inn * (1 - sm((br - 0.45) / 0.55));
        const w = ts * 0.085, h = ts * 0.105; shape(c, [[-w * 0.7, -h], [w, -h * 0.8], [w, h * 0.8], [-w * 0.7, h]], i % 2 ? '#a9a08f' : '#c4baa6'); shape(c, [[w * 0.3, -h * 0.7], [w * 0.8, -h * 0.6], [w * 0.8, h * 0.5], [w * 0.3, h * 0.6]], '#e8e0cd', false);
        c.restore();
      }
    },
  };
}
/** Bekleyince ayaklar yere basar: iki kısa çatlak ve biraz toz */
export function fxPlant(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.7, layer: 'floor',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.9), k = eo(p / 0.2), z = 1 - sm((p - 0.55) / 0.45);
      c.lineCap = 'round'; c.strokeStyle = `rgba(8, 8, 12, ${(0.75 * z).toFixed(3)})`; c.lineWidth = ts * 0.035;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * ts * 0.12, cy); c.lineTo(cx + s * ts * (0.12 + 0.16 * k), cy + ts * 0.05 * k); c.lineTo(cx + s * ts * (0.12 + 0.26 * k), cy - ts * 0.02 * k); c.stroke(); const r = ts * (0.04 + 0.08 * eo(p)); oval(c, cx + s * ts * (0.2 + 0.2 * eo(p)), cy - ts * 0.05 * eo(p), r, r * 0.6, `rgba(190, 178, 156, ${(0.55 * (1 - p)).toFixed(3)})`); }
    },
  };
}

/** Son Nefes: karede salınan soluk. k: belirme, left: kalan ömür 0-1 */
export function drawBreath(c: Ctx, cx: number, cy: number, ts: number, t: number, k: number, left: number): void {
  if (k <= 0.01) return;
  const s = ts * (0.62 + 0.38 * left) * sm(k), bob = Math.sin(t * 2.1) * ts * 0.03;
  c.save(); c.translate(cx, cy + ts * 0.22 * (1 - k) + bob); c.globalAlpha *= k * (0.55 + 0.45 * left); c.lineCap = 'round';
  oval(c, 0, ts * 0.32 - bob, s * 0.22, s * 0.07, 'rgba(120, 220, 160, 0.22)');
  for (let i = 0; i < 3; i++) {
    const w = [0.15, 0.10, 0.06][i], col = ['rgba(12, 28, 22, 0.75)', '#8fe0b2', '#eafff1'][i];
    c.strokeStyle = col; c.lineWidth = s * w; c.beginPath();
    for (let j = 0; j <= 10; j++) { const u = j / 10, y = s * (0.30 - 0.62 * u), x = Math.sin(u * 4.2 - t * 2.6) * s * 0.13 * (0.3 + u); if (j) c.lineTo(x, y); else c.moveTo(x, y); }
    c.stroke();
  }
  const hs = s * 0.12 * (1 + 0.10 * Math.sin(t * 5)); c.translate(0, s * 0.2); c.strokeStyle = INK; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(0, hs); c.bezierCurveTo(-hs * 1.7, -hs * 0.1, -hs * 0.9, -hs * 1.3, 0, -hs * 0.4); c.bezierCurveTo(hs * 0.9, -hs * 1.3, hs * 1.7, -hs * 0.1, 0, hs); c.closePath(); c.stroke(); c.fillStyle = '#f0647a'; c.fill();
  c.restore();
}
/** Soluk döne döne göğse çekilir */
export function fxBreathIn(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.75, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.5);
      c.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const k = c01((p - i * 0.07) / 0.66); if (k <= 0 || k >= 1) continue;
        for (const [w, col] of [[0.085, 'rgba(12, 28, 22, 0.6)'], [0.05, i ? '#8fe0b2' : '#eafff1']] as const) {
          c.strokeStyle = col; c.lineWidth = ts * w * (1 - 0.5 * k); c.globalAlpha = Math.min(1, (1 - k) * 3); c.beginPath();
          for (let j = 0; j <= 7; j++) { const q = c01(k - j * 0.035), a = i * 2.1 + q * 6.2, r = ts * 0.52 * (1 - q) + ts * 0.03, px = cx + Math.cos(a) * r, py = cy + ts * 0.34 * (1 - q) + Math.sin(a) * r * 0.42; if (j) c.lineTo(px, py); else c.moveTo(px, py); }
          c.stroke();
        }
      }
      if (p > 0.55) { const q = c01((p - 0.55) / 0.45); c.globalAlpha = Math.sin(q * Math.PI) * 0.7; oval(c, cx, cy + ts * 0.04, ts * (0.10 + 0.10 * q), ts * (0.12 + 0.12 * q), '#d8ffe4'); }
    },
  };
}

/** El Çabukluğu: iki silahın yer değiştirdiği iki ince yay */
export function fxSwap(x: number, y: number, face: 1 | -1): SceneFx {
  return {
    age: 0, dur: 0.42, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5 + face * 0.12, y + 0.55), k = eo(p / 0.6), z = 1 - sm((p - 0.45) / 0.55);
      c.lineCap = 'round'; c.globalAlpha = z;
      for (const [s, col] of [[0, '#fff3dc'], [Math.PI, '#ffc48a']] as const) { const a1 = s - 2.4 + k * 3.6, a0 = a1 - 1.7 * Math.sin(c01(p / 0.8) * Math.PI) - 0.1; c.strokeStyle = INK; c.lineWidth = ts * 0.075; c.beginPath(); c.ellipse(cx, cy, ts * 0.42, ts * 0.30, 0, a0, a1); c.stroke(); c.strokeStyle = col; c.lineWidth = ts * 0.04; c.stroke(); }
    },
  };
}

/** Duvar Dibi: adımın halkası açılamadan söner */
export function fxHushStep(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.5, layer: 'floor',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.9), r = ts * 0.40 * Math.sin(Math.min(1, p * 1.25) * Math.PI);
      c.strokeStyle = `rgba(178, 196, 240, ${(0.95 * (1 - p * p)).toFixed(3)})`; c.lineWidth = Math.max(1, ts * 0.05); c.setLineDash([ts * 0.08, ts * 0.07]);
      c.beginPath(); c.ellipse(cx, cy, r, r * 0.42, 0, 0, TAU); c.stroke(); c.setLineDash([]);
    },
  };
}

/** İz Silen: son görülen yerdeki ayak izleri sırayla toza karışır */
export function fxTracks(x: number, y: number, dx: number, dy: number): SceneFx {
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, a = Math.atan2(uy, ux) + Math.PI / 2;
  return {
    age: 0, dur: 1.15, layer: 'floor',
    draw: (c, css, ts, p) => {
      for (let i = 0; i < 4; i++) {
        const s = i % 2 ? 1 : -1, d = -0.30 + i * 0.24, [px, py] = css(x + 0.5 + ux * d - uy * 0.10 * s, y + 0.62 + uy * d + ux * 0.10 * s), show = eo(c01((p - i * 0.03) / 0.10)), go = c01((p - 0.26 - i * 0.12) / 0.3);
        c.globalAlpha = show * (1 - go) * 0.9; print(c, px, py, a, ts / 74, '#c3d2f6');
        if (go > 0 && go < 1) for (let j = 0; j < 4; j++) { const r = ts * 0.03 * (1 - go); c.globalAlpha = 0.6 * (1 - go); oval(c, px + (rnd(i, j) - 0.5) * ts * 0.36 * go, py - ts * 0.18 * go * rnd(j, i + 3), r, r, '#aebde4'); }
      }
    },
  };
}
/** Düşmanın aklındaki soru belirir, dağılır */
export function fxForget(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 1.0, layer: 'top',
    draw: (c, css, ts, p, _a, t) => {
      const [cx, cy] = css(x + 0.5, y - 0.02), a = eo(p / 0.16), z = c01((p - 0.5) / 0.5);
      c.font = `700 ${Math.round(ts * 0.42)}px Georgia, "Times New Roman", serif`; c.textAlign = 'center'; c.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        c.save(); c.translate(cx + (i - 1) * ts * 0.16 * z, cy - ts * 0.08 * a + ts * (0.10 + 0.10 * i) * z * z); c.rotate(Math.sin(t * 2.6) * 0.1 + (i - 1) * 0.5 * z); c.globalAlpha = a * (1 - z);
        c.beginPath(); c.rect(-ts, -ts * 0.5 + i * ts * 0.17 + (i ? 0 : -ts), ts * 2, i ? ts * 0.17 + (i === 2 ? ts : 0) : ts * 1.17); c.clip();
        c.strokeStyle = INK; c.lineWidth = 4; c.strokeText('?', 0, 0); c.fillStyle = '#c3d2f6'; c.fillText('?', 0, 0); c.restore();
      }
    },
  };
}

/** Tuzak Dili: dikenler ayağın önünden ve yanlarından yarım çıkıp geri iner */
export function fxTickle(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.65, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.72), k = Math.sin(eo(p) * Math.PI); c.strokeStyle = INK; c.lineWidth = Math.max(1.2, ts * 0.032); c.lineJoin = 'round';
      for (let i = 0; i < 6; i++) { const a = -0.25 + (i / 5) * (Math.PI + 0.5), px = cx + Math.cos(a) * ts * 0.42, py = cy + Math.sin(a) * ts * 0.24, h = ts * (0.27 - 0.05 * (i % 2)) * k; if (h > 1) shape(c, [[px - ts * 0.045, py], [px, py - h], [px + ts * 0.045, py]], '#cdd6e4'); }
    },
  };
}

/** Sessiz Son: ses halkaları dışarı çıkamadan karanlığa kapanır */
export function fxHushKill(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.95, layer: 'top',
    draw: (c, css, ts, p, _a, t) => {
      const [cx, cy] = css(x + 0.5, y + 0.52), k = eo(p / 0.34), z = sm((p - 0.62) / 0.38), R = ts * (0.92 - 0.42 * k);
      // Kapanan pelerin dilimleri
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + t * 0.25, r = R * (1 + 0.5 * z), s = ts * (0.13 + 0.09 * k) * (1 - 0.6 * z);
        c.globalAlpha = 0.82 * k * (1 - z); c.save(); c.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.86); c.rotate(a + 0.9);
        c.beginPath(); c.moveTo(-s * 1.5, 0); c.quadraticCurveTo(0, -s * 1.15, s * 1.5, 0); c.quadraticCurveTo(0, s * 0.5, -s * 1.5, 0); c.closePath(); c.fillStyle = i % 2 ? '#141a2e' : '#1e2742'; c.fill(); c.strokeStyle = 'rgba(152, 172, 226, 0.55)'; c.lineWidth = 1.2; c.stroke(); c.restore();
      }
      for (let i = 0; i < 2; i++) { const q = c01((p - i * 0.10) / 0.42); if (q > 0 && q < 1) { c.globalAlpha = 0.75 * (1 - q); c.strokeStyle = '#c3d2f6'; c.lineWidth = ts * 0.04; c.beginPath(); const r = ts * 0.46 * Math.sin(q * Math.PI * 0.86); c.ellipse(cx, cy, r, r * 0.86, 0, 0, TAU); c.stroke(); } }
    },
  };
}

/** Yeniden Tutuş: elin çevresindeki halka geriye sarar, köz avuca döner */
export function fxRekindle(x: number, y: number, tx: number, ty: number, el: MagicElement): SceneFx {
  const [col, hi] = ELEMENT_COLOR[el];
  return {
    age: 0, dur: 0.85, layer: 'top',
    draw: (c, css, ts, p) => {
      const [hx, hy] = css(x + 0.66, y + 0.5), [sx, sy] = css(tx + 0.5, ty + 0.5), fly = sm(p / 0.45); c.lineCap = 'round';
      if (fly < 1) for (let i = 0; i < 4; i++) { const q = c01(fly - i * 0.09), px = sx + (hx - sx) * q, py = sy + (hy - sy) * q - Math.sin(q * Math.PI) * ts * 0.42, r = ts * (0.10 - i * 0.02); c.globalAlpha = (1 - i * 0.2) * Math.min(1, fly * 6); if (!i) { c.strokeStyle = INK; c.lineWidth = 2; } oval(c, px, py, r, r, i ? col : hi, !i); }
      const k = c01((p - 0.38) / 0.62); if (k <= 0) return;
      const z = 1 - sm((k - 0.6) / 0.4), a1 = -Math.PI / 2 - TAU * eo(k / 0.65); c.globalAlpha = z;
      c.strokeStyle = INK; c.lineWidth = ts * 0.095; c.beginPath(); c.arc(hx, hy, ts * 0.25, a1, -Math.PI / 2); c.stroke(); c.strokeStyle = hi; c.lineWidth = ts * 0.05; c.stroke();
      const ex = hx + Math.cos(a1) * ts * 0.25, ey = hy + Math.sin(a1) * ts * 0.25; c.strokeStyle = INK; c.lineWidth = 2; c.save(); c.translate(ex, ey); c.rotate(a1); shape(c, [[-ts * 0.075, 0], [ts * 0.075, 0], [0, -ts * 0.12]], hi); c.restore();
      const g = eo(c01(k / 0.4)) * (1 - sm((k - 0.7) / 0.3)); oval(c, hx, hy, ts * 0.09 * g, ts * 0.09 * g, col); oval(c, hx, hy, ts * 0.045 * g, ts * 0.045 * g, hi);
    },
  };
}

/** Büyülü Çelik: silahtaki element vurduğu yerde kendi hâliyle boşalır */
export function fxBladeBurst(el: MagicElement, x: number, y: number, dx: number, dy: number): SceneFx {
  const [col, hi] = ELEMENT_COLOR[el], a0 = Math.atan2(dy, dx), seed = x * 9 + y * 5;
  return {
    age: 0, dur: el === 'dark' ? 0.7 : 0.52, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.52), k = eo(p), z = 1 - sm((p - 0.45) / 0.55); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = z;
      if (el === 'fire') for (let i = 0; i < 6; i++) { const a = a0 + (rnd(seed, i) - 0.5) * 2.4, d = ts * (0.18 + 0.36 * rnd(seed, i + 7)) * k; c.save(); c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d - ts * 0.20 * p); c.strokeStyle = INK; c.lineWidth = 2; flame(c, ts * (0.10 + 0.07 * rnd(seed, i + 3)) * (1 - 0.6 * p)); c.stroke(); c.fillStyle = i % 2 ? hi : col; c.fill(); c.restore(); }
      else if (el === 'water') for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + (i - 3.5) * 0.36, d = ts * (0.34 + 0.16 * rnd(seed, i)) * k; c.save(); c.translate(cx + Math.cos(a) * d, cy + ts * 0.14 + Math.sin(a) * d + ts * 0.55 * p * p); c.strokeStyle = INK; c.lineWidth = 1.8; drop(c, ts * 0.075); c.stroke(); c.fillStyle = i % 2 ? hi : col; c.fill(); c.restore(); }
      else if (el === 'electric') for (let i = 0; i < 3; i++) { const b = a0 + (i - 1) * 1.25 + Math.floor(p * 9) * 0.4, pts: P[] = []; for (let j = 0; j <= 4; j++) { const q = b + (j / 4) * 1.7, r = ts * (0.36 + (j % 2 ? 0.10 : -0.03) + 0.05 * rnd(seed + Math.floor(p * 9), i * 5 + j)); pts.push([cx + Math.cos(q) * r, cy + Math.sin(q) * r]); } rope(c, pts, ts * 0.045, i % 2 ? hi : col, 2.4); }
      else if (el === 'earth') { c.strokeStyle = INK; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = a0 + (rnd(seed, i) - 0.5) * 2.6, d = ts * (0.2 + 0.42 * rnd(seed, i + 6)) * k, s = ts * (0.05 + 0.05 * rnd(seed, i + 2)); c.save(); c.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d + ts * 0.5 * p * p); c.rotate(p * 5 * (rnd(seed, i) - 0.5)); shape(c, [[-s, s * 0.6], [-s * 0.5, -s], [s, -s * 0.5], [s * 0.7, s]], i % 2 ? hi : col); c.restore(); } }
      else if (el === 'air') for (let i = 0; i < 3; i++) { const o = (i - 1) * ts * 0.20, s = ts * (0.1 + 0.62 * k), q = Math.min(s, ts * 0.42), ux = Math.cos(a0), uy = Math.sin(a0), bx = cx + ux * (s - ts * 0.3) - uy * o, by = cy + uy * (s - ts * 0.3) + ux * o; rope(c, [[bx - ux * q, by - uy * q], [bx, by], [bx - ux * ts * 0.08 - uy * ts * 0.09, by - uy * ts * 0.08 + ux * ts * 0.09]], ts * 0.04, i === 1 ? hi : col, 2.2); }
      else if (el === 'light') for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, r0 = ts * (0.10 + 0.22 * k), r1 = ts * (0.18 + (i % 2 ? 0.30 : 0.40) * k); rope(c, [[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1]], ts * 0.05 * z + 0.6, i % 2 ? col : hi, 2); }
      else for (let i = 0; i < 4; i++) { const q = c01((p - i * 0.06) / 0.8), px = cx - Math.cos(a0) * ts * q, py = cy - Math.sin(a0) * ts * q + Math.sin(q * Math.PI * 2 + i) * ts * 0.13; if (q > 0 && q < 1) { c.globalAlpha = Math.sin(q * Math.PI); c.strokeStyle = INK; c.lineWidth = 2; oval(c, px, py, ts * 0.075, ts * 0.075, i % 2 ? hi : col, true); } }
    },
  };
}

/** Kan Bedeli: damlalar göğüsten ele akar, yolda maviye döner */
export function fxBloodPay(x: number, y: number, face: 1 | -1, n: number): SceneFx {
  const count = Math.max(3, Math.min(7, n + 1));
  return {
    age: 0, dur: 0.8, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.56), hx = cx + face * ts * 0.36, hy = cy - ts * 0.18;
      for (let i = 0; i < count; i++) {
        const q = c01((p - (i / count) * 0.42) / 0.5); if (q <= 0 || q >= 1) continue;
        const u = sm(q), px = cx + (hx - cx) * u, py = cy + (hy - cy) * u + Math.sin(u * Math.PI) * ts * 0.22, m = sm((q - 0.45) / 0.3);
        c.save(); c.translate(px, py); c.globalAlpha = Math.min(1, q * 7, (1 - q) * 7); c.strokeStyle = INK; c.lineWidth = 2; drop(c, ts * 0.085); c.stroke();
        c.fillStyle = `rgb(${Math.round(226 - 136 * m)}, ${Math.round(62 + 100 * m)}, ${Math.round(86 + 160 * m)})`; c.fill(); c.restore();
      }
      const g = Math.sin(c01((p - 0.35) / 0.65) * Math.PI); c.globalAlpha = g * 0.8; oval(c, hx, hy, ts * 0.10 * g, ts * 0.10 * g, '#8fc0ff'); oval(c, hx, hy, ts * 0.05 * g, ts * 0.05 * g, '#eef6ff');
    },
  };
}

/** Keskin Kulak: ayak sesi duvarın ardından kahramana doğru üç yay hâlinde gelir */
export function fxHear(x: number, y: number, hx: number, hy: number): SceneFx {
  const a0 = Math.atan2(hy - y, hx - x);
  return {
    age: 0, dur: 1.0, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.62); c.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const q = c01((p - i * 0.15) / 0.62); if (q <= 0 || q >= 1) continue; c.globalAlpha = Math.sin(q * Math.PI) * 0.9; const r = ts * (0.18 + 0.66 * eo(q)); c.strokeStyle = 'rgba(8, 20, 18, 0.7)'; c.lineWidth = ts * 0.085; c.beginPath(); c.arc(cx, cy, r, a0 - 0.62, a0 + 0.62); c.stroke(); c.strokeStyle = '#b4f0dc'; c.lineWidth = ts * 0.045; c.stroke(); }
      const s = Math.sin(c01(p / 0.8) * Math.PI); c.globalAlpha = s; print(c, cx - ts * 0.08, cy + ts * 0.04, a0 + Math.PI / 2, ts / 86, '#b4f0dc'); c.globalAlpha = Math.sin(c01((p - 0.18) / 0.8) * Math.PI); print(c, cx + ts * 0.10, cy - ts * 0.06, a0 + Math.PI / 2, ts / 86, '#b4f0dc');
    },
  };
}

/** Büyülü Çelik: silahtan yükselen küçük element taneleri. face: silahın eli */
export function drawBladeCharge(c: Ctx, cx: number, cy: number, ts: number, t: number, k: number, el: MagicElement, face: number): void {
  if (k <= 0.01) return;
  const [col, hi] = ELEMENT_COLOR[el];
  c.save();
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.9 + i * 0.25) % 1, r = ts * (0.055 - 0.025 * u) * k, x = cx + face * ts * (0.33 + 0.07 * Math.sin(i * 2.3 + u * 5)), y = cy + ts * (0.10 - 0.62 * u);
    c.globalAlpha = k * Math.min(1, u * 6) * (1 - u * u);
    c.beginPath(); c.moveTo(x, y - r * 1.5); c.lineTo(x + r, y); c.lineTo(x, y + r * 1.2); c.lineTo(x - r, y); c.closePath();
    c.strokeStyle = 'rgba(8, 10, 18, 0.85)'; c.lineWidth = ts * 0.035; c.stroke(); c.fillStyle = i % 2 ? hi : col; c.fill();
  }
  c.restore();
}

/** Koçbaşı hazır: ayakların arkasında kısa hız çizgileri. dx, dy: koşu yönü */
export function drawRamReady(c: Ctx, cx: number, cy: number, ts: number, t: number, k: number, dx: number, dy: number): void {
  if (k <= 0.01) return;
  const L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L;
  c.save(); c.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const o = (i - 1.5) * ts * 0.17, u = (t * 2.4 + i * 0.37) % 1, d0 = ts * (0.26 + 0.20 * u), len = ts * 0.20 * Math.sin(u * Math.PI), bx = cx - ux * d0 - uy * o, by = cy + ts * 0.26 - uy * d0 + ux * o * 0.7;
    c.globalAlpha = k * Math.sin(u * Math.PI);
    for (const [w, col] of [[0.085, 'rgba(10, 10, 16, 0.7)'], [0.045, i % 2 ? '#ffc48a' : '#fff1dc']] as const) { c.strokeStyle = col; c.lineWidth = ts * w; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx - ux * len, by - uy * len); c.stroke(); }
  }
  c.restore();
}
