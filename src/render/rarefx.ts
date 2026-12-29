import type { ItemQuality, RareId, VisualStyleId } from '../core/types';
import { c01, eo, INK, oval, rnd, SceneFx, shape, sm, TAU } from './spellfx';

// Adı olan nadir düşmanlar: üstlerindeki tanıtıcı eşya, Harun'un kafatası, Dipsiz'in karnı, Suskun'un sessizliği, Dün'ün geri sarması.

type Ctx = CanvasRenderingContext2D;
type P = [number, number];
type ItemArt = (c: Ctx, v: VisualStyleId, s: number, q?: ItemQuality) => void;

const line = (c: Ctx, pts: P[], w: number, col: string) => { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); };
const rope = (c: Ctx, pts: P[], w: number, col: string) => { line(c, pts, w + 4, INK); line(c, pts, w, col); };

/** Gövdenin üstüne çizilir (100'lük kutu, sağa bakar) */
export function drawRareMark(c: Ctx, id: RareId, t: number, walk: number): void {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  c.strokeStyle = INK; c.lineWidth = 3;
  const sway = Math.sin(t * 2.2) * 2 + Math.sin(walk * Math.PI) * 6;
  if (id === 'harun') {
    // Yırtık kızıl atkı ve miğferine saplanıp kalmış balta
    shape(c, [[34, 39], [66, 39], [67, 46], [52, 49], [33, 46]], '#c23a34');
    shape(c, [[36, 41], [20 - sway * 0.4, 50 + sway], [7 - sway, 62 + sway], [13 - sway, 62 + sway], [10 - sway, 72 + sway], [24 - sway * 0.4, 60 + sway], [40, 47]], '#a32c2a');
    rope(c, [[14, 2], [36, 12]], 4, '#8a6238');
    c.strokeStyle = INK; c.lineWidth = 2.8;
    c.beginPath(); c.moveTo(32, 3); c.quadraticCurveTo(48, 0, 52, 13); c.quadraticCurveTo(44, 21, 35, 18); c.closePath(); c.fillStyle = '#c6d0dc'; c.fill(); c.stroke();
    line(c, [[49, 5], [51, 13], [45, 18]], 2, '#f3f8ff');
    line(c, [[50, 16], [55, 23], [52, 29]], 2.4, INK);
  } else if (id === 'dipsiz') {
    // Karnı kadar geniş, dişli ağız
    const open = 5 + Math.sin(t * 1.7) * 1.6;
    c.beginPath(); c.moveTo(24, 74); c.quadraticCurveTo(50, 70 - open * 0.3, 76, 74); c.quadraticCurveTo(66, 80 + open, 50, 81 + open); c.quadraticCurveTo(34, 80 + open, 24, 74); c.closePath(); c.fillStyle = '#1a0a24'; c.fill(); c.stroke();
    for (let i = 0; i < 6; i++) { const x = 29 + i * 8.4; shape(c, [[x - 3, 73.4], [x + 3, 73], [x, 79]], '#f6efe0', false); }
    for (let i = 0; i < 5; i++) { const x = 34 + i * 8; shape(c, [[x - 2.6, 80 + open * 0.8], [x + 2.6, 80 + open * 0.8], [x, 75.4 + open * 0.5]], '#e4d9c4', false); }
  } else if (id === 'suskun') {
    // Ağzını örten ak kuşak, omuzda ak şal, dilsiz çan
    shape(c, [[33, 39], [67, 39], [76, 57], [58, 51], [50, 60], [42, 51], [25, 57]], '#eef1f8');
    shape(c, [[37, 30], [63, 30], [61, 39], [50, 42], [39, 39]], '#f7f8fc');
    line(c, [[41, 33.6], [59, 33.6]], 1.6, '#a7b0c9');
    const a = Math.sin(t * 1.9) * 0.14 + walk * 0.2;
    c.save(); c.translate(84, 36); c.rotate(a);
    line(c, [[0, -4], [0, 3]], 3, INK);
    c.beginPath(); c.moveTo(-3, 3); c.quadraticCurveTo(-8, 6, -9, 17); c.lineTo(9, 17); c.quadraticCurveTo(8, 6, 3, 3); c.closePath(); c.fillStyle = '#b9c3dc'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.8; c.stroke();
    line(c, [[-4, 8], [4, 14]], 2.4, '#5a6488'); line(c, [[4, 8], [-4, 14]], 2.4, '#5a6488');
    c.restore();
  } else if (id === 'dun') {
    // Başının ardında geri işleyen saat, göğsünde kum saati
    c.save(); c.translate(50, 26);
    for (let i = 0; i < 12; i++) { const q = (i / 12) * TAU, r0 = i % 3 ? 22 : 20, r1 = 26; line(c, [[Math.cos(q) * r0, Math.sin(q) * r0], [Math.cos(q) * r1, Math.sin(q) * r1]], 5, INK); line(c, [[Math.cos(q) * r0, Math.sin(q) * r0], [Math.cos(q) * r1, Math.sin(q) * r1]], 2.4, i % 3 ? '#c99c48' : '#ffe08a'); }
    const q = -t * 1.6; line(c, [[Math.cos(q) * 17, Math.sin(q) * 17], [Math.cos(q) * 25, Math.sin(q) * 25]], 6.4, INK); line(c, [[Math.cos(q) * 17, Math.sin(q) * 17], [Math.cos(q) * 25, Math.sin(q) * 25]], 3.2, '#fff4c8');
    c.restore();
    c.strokeStyle = INK; c.lineWidth = 2.6;
    shape(c, [[42, 50], [58, 50], [51, 59], [58, 68], [42, 68], [49, 59]], '#e8f8ff');
    const u = (t * 0.35) % 1;
    shape(c, [[45, 52], [55, 52], [50, 58]], '#e0b04c', false);
    shape(c, [[50 - 6 * (1 - u), 67], [50 + 6 * (1 - u), 67], [50, 67 - 7 * (1 - u)]], '#e0b04c', false);
    line(c, [[50, 65], [50, 55]], 1.4, '#ffe9a6'); // kum yukarı akar
    for (const y of [50, 68]) { line(c, [[40, y], [60, y]], 5.4, INK); line(c, [[40, y], [60, y]], 2.6, '#c99c48'); }
  }
  c.restore();
}

/** Dipsiz'in karnında süzülen eşyalar; ağzının arkasında kalır */
export function drawBelly(c: Ctx, items: VisualStyleId[], t: number, art: ItemArt): void {
  const seat: P[] = [[50, 58], [33, 64], [67, 63]];
  items.slice(-3).forEach((v, i) => {
    const [x, y] = seat[i], s = items.length > 1 ? 25 : 31;
    c.save(); c.globalAlpha *= 0.82; c.translate(x + Math.sin(t * 1.4 + i * 2) * 2, y - 6 + Math.cos(t * 1.1 + i * 1.7) * 2); c.rotate(Math.sin(t * 0.9 + i * 2.6) * 0.5); c.translate(-s / 2, -s / 2); art(c, v, s); c.restore();
  });
}

/** Harun'un yuvarlanan kafatası. roll: kaç radyan döndü */
export function drawHarunSkull(c: Ctx, t: number, roll: number, hop: number): void {
  c.save();
  c.lineJoin = c.lineCap = 'round';
  oval(c, 50, 90, 15 - hop * 0.3, 4.4, 'rgba(3, 4, 10, 0.55)');
  c.translate(50, 74 - hop); c.rotate(roll);
  c.strokeStyle = INK; c.lineWidth = 4;
  c.beginPath(); c.arc(0, -2, 15.5, Math.PI * 0.86, Math.PI * 2.14); c.quadraticCurveTo(13, 8, 9, 10); c.lineTo(9, 16); c.lineTo(-7, 16); c.lineTo(-8, 10); c.quadraticCurveTo(-14, 9, -14, 4); c.closePath(); c.fillStyle = '#efe5cd'; c.fill(); c.stroke();
  for (const x of [-3.6, 7]) { c.beginPath(); c.ellipse(x, 1.6, 4.3, 5, 0, 0, TAU); c.fillStyle = '#16080c'; c.fill(); const g = 0.7 + 0.3 * Math.sin(t * 13); oval(c, x + 0.6, 1.8, 2.1 * g, 2.1 * g, '#ff4a5a'); }
  line(c, [[-3, 11.4], [-3, 15]], 1.8, INK); line(c, [[1.4, 11.4], [1.4, 15]], 1.8, INK); line(c, [[5.4, 11.4], [5.4, 15]], 1.8, INK);
  line(c, [[-6, -15], [-2, -9], [-6, -5]], 2.2, INK);
  shape(c, [[-13, -8], [14, -11], [15, -6], [-14, -2]], '#c23a34');
  c.restore();
}

/** Kel Rıza: kel kafa, burma bıyık, kemerde iki miğfer. Körükçünün çizimi içinden çağrılır. */
export function drawBaldHead(c: Ctx, glow: number): void {
  c.strokeStyle = INK; c.lineWidth = 3.4;
  c.beginPath(); c.ellipse(0, -2, 13.6, 14.6, 0, 0, TAU); c.fillStyle = '#d99a70'; c.fill(); c.stroke();
  oval(c, -4, -11, 5, 2.6, '#f8d2ae');
  line(c, [[-9, -4], [-2, -6]], 2.6, '#2c2020'); line(c, [[3, -6], [11, -4]], 2.6, '#2c2020');
  for (const x of [-3, 7]) { oval(c, x, -0.6, 2.4, 2, '#fff6e0'); oval(c, x + 0.8, -0.4, 1.2, 1.4, '#2c1414'); }
  c.strokeStyle = INK; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(3, 5); c.quadraticCurveTo(-7, 3, -12, 10); c.quadraticCurveTo(-17, 13, -17, 6); c.quadraticCurveTo(-20, 16, -11, 17); c.quadraticCurveTo(-2, 17, 3, 10); c.quadraticCurveTo(8, 17, 14, 16); c.quadraticCurveTo(22, 14, 19, 5); c.quadraticCurveTo(18, 12, 13, 9.6); c.quadraticCurveTo(9, 4, 3, 5); c.closePath(); c.fillStyle = '#3a2a26'; c.fill(); c.stroke();
  if (glow > 0) { oval(c, 9, 4, 3 * glow, 2.4 * glow, '#e8a075'); }
}
export function drawBeltHelms(c: Ctx, sway: number): void {
  for (const [x, col, hi] of [[32, '#8f9db2', '#dfe8f4'], [66, '#b98242', '#f2cc8c']] as const) {
    c.save(); c.translate(x, 70); c.rotate(sway); c.strokeStyle = INK; c.lineWidth = 2.6;
    line(c, [[0, -5], [0, 0]], 2.4, INK);
    c.beginPath(); c.arc(0, 8, 8, Math.PI, 0); c.lineTo(8, 13); c.lineTo(3, 13); c.lineTo(2, 9); c.lineTo(-2, 9); c.lineTo(-3, 13); c.lineTo(-8, 13); c.closePath(); c.fillStyle = col; c.fill(); c.stroke();
    line(c, [[-4, 4], [-1, 2.4]], 2, hi);
    c.restore();
  }
}

/** Suskun'un çevresi: yerde soluk halka, içinde dağılıp giden ses dalgaları. k: 0-1 */
export function drawHush(c: Ctx, cx: number, cy: number, ts: number, t: number, k: number, inside: number): void {
  const R = ts * 2.5 * eo(k);
  c.save();
  c.fillStyle = `rgba(196, 206, 232, ${(0.055 * k + 0.05 * inside).toFixed(3)})`;
  c.beginPath(); c.roundRect(cx - R, cy - R, R * 2, R * 2, ts * 0.7); c.fill();
  c.strokeStyle = `rgba(222, 230, 250, ${((0.30 + 0.05 * Math.sin(t * 1.4)) * k).toFixed(3)})`;
  c.lineWidth = Math.max(1.4, ts * 0.045); c.setLineDash([ts * 0.22, ts * 0.2]); c.lineDashOffset = -t * ts * 0.10;
  c.beginPath(); c.roundRect(cx - R, cy - R, R * 2, R * 2, ts * 0.7); c.stroke(); c.setLineDash([]);
  // Dışarıdan gelen ses halkaya varınca ezilip söner
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.5, u = (t * 0.32 + i * 0.27) % 1, d = R * (1 - 0.34 * u), amp = ts * 0.12 * (1 - u) * (1 - u);
    c.strokeStyle = `rgba(222, 230, 250, ${(0.34 * k * Math.sin(u * Math.PI)).toFixed(3)})`; c.lineWidth = Math.max(1.2, ts * 0.035);
    c.beginPath();
    for (let j = -6; j <= 6; j++) { const w = (j / 6) * ts * 0.42, r = d + Math.sin(j * 1.6 + t * 9) * amp, x = cx + Math.cos(a) * r - Math.sin(a) * w, y = cy + Math.sin(a) * r + Math.cos(a) * w; if (j === -6) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
}

/** Ağzından çıkmayan büyü: hece kıvrımları boğazda düğümlenip dökülür. */
export function fxHushed(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.7, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.3), up = eo(p / 0.35), fall = sm((p - 0.4) / 0.6);
      c.save(); c.lineCap = 'round'; c.globalAlpha = 1 - fall;
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI / 2 + (i - 1) * 0.6, d = ts * 0.32 * up, px = cx + Math.cos(a) * d, py = cy + Math.sin(a) * d + fall * ts * (0.5 + i * 0.08);
        for (const [w, col] of [[0.1, INK], [0.05, '#dfe6fa']] as const) { c.strokeStyle = col; c.lineWidth = ts * w; c.beginPath(); c.arc(px, py, ts * 0.075, 0.4 + i + fall * 3, 4.6 + i + fall * 3); c.stroke(); }
      }
      c.restore();
    },
  };
}

/** Eşya, kendini yutan ağza doğru küçülerek kayar. */
export function fxGulp(x: number, y: number, v: VisualStyleId, q: ItemQuality | undefined, art: ItemArt): SceneFx {
  return {
    age: 0, dur: 0.34, layer: 'top',
    draw: (c, css, ts, p) => {
      const [px, py] = css(x + 0.5, y + 0.5), k = 1 - eo(p) * 0.72, s = ts * 0.9 * k;
      c.translate(px, py + ts * (0.18 - 0.3 * Math.sin(p * Math.PI))); c.rotate(p * 4); c.globalAlpha = p > 0.8 ? (1 - p) / 0.2 : 1; c.translate(-s / 2, -s / 2); art(c, v, s, q);
    },
  };
}

const BONES = Array.from({ length: 12 }, (_, i) => ({ a: (i / 12) * TAU + rnd(3, i), d: 0.3 + rnd(5, i) * 0.55, s: 0.7 + rnd(7, i) * 0.6, r: rnd(9, i) * 6 }));
/** back: kemikler yerden kalkıp kafatasının altında birleşir; değilse gövde dağılır. */
export function fxBones(x: number, y: number, back: boolean): SceneFx {
  return {
    age: 0, dur: back ? 0.62 : 0.9, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.7), u = back ? 1 - sm(p / 0.85) : eo(p / 0.4);
      c.save(); c.lineCap = 'round'; c.globalAlpha = back ? c01(p / 0.2) * (p > 0.85 ? (1 - p) / 0.15 : 1) : p > 0.6 ? (1 - p) / 0.4 : 1;
      BONES.forEach((b, i) => {
        const lift = back ? Math.sin(c01(p / 0.85) * Math.PI) * ts * 0.35 : Math.sin(c01(p / 0.4) * Math.PI) * ts * 0.4 * b.s;
        const px = cx + Math.cos(b.a) * b.d * ts * u, py = cy + Math.sin(b.a) * b.d * ts * 0.55 * u - lift - (back ? (1 - u) * ts * (i % 4) * 0.13 : 0), r = b.r + u * 5, l = ts * 0.09 * b.s;
        for (const [w, col] of [[0.115, INK], [0.06, '#efe5cd']] as const) { c.strokeStyle = col; c.lineWidth = ts * w; c.beginPath(); c.moveTo(px - Math.cos(r) * l, py - Math.sin(r) * l); c.lineTo(px + Math.cos(r) * l, py + Math.sin(r) * l); c.stroke(); }
      });
      c.restore();
    },
  };
}

/** Geri sarma: iki kişinin de geçtiği yolda saat yönünün tersine dönen kollar ve gölgeler. */
export function fxRewind(paths: Array<[number, number, number, number]>): SceneFx {
  return {
    age: 0, dur: 0.85, layer: 'top',
    draw: (c, css, ts, p) => {
      c.save(); c.lineCap = 'round';
      const k = Math.sin(c01(p) * Math.PI);
      paths.forEach(([x0, y0, x1, y1], n) => {
        const [ax, ay] = css(x0 + 0.5, y0 + 0.5), [bx, by] = css(x1 + 0.5, y1 + 0.5), R = ts * (0.62 - 0.12 * p);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU - p * 5.4, on = c01(p * 16 - i) * k, r0 = R * (i % 3 ? 0.84 : 0.72);
          line(c, [[bx + Math.cos(a) * r0, by + Math.sin(a) * r0], [bx + Math.cos(a) * R, by + Math.sin(a) * R]], ts * 0.05, `rgba(255, 224, 138, ${(0.9 * on).toFixed(2)})`);
        }
        line(c, [[bx, by], [bx + Math.cos(-p * 11 + n) * R * 0.62, by + Math.sin(-p * 11 + n) * R * 0.62]], ts * 0.055, `rgba(255, 246, 210, ${(0.85 * k).toFixed(2)})`);
        const L = Math.hypot(bx - ax, by - ay);
        if (L > 4) for (let i = 0; i < 7; i++) { const u = c01(p * 1.8 - i * 0.07), w = Math.sin(u * Math.PI); oval(c, ax + (bx - ax) * u, ay + (by - ay) * u + (i - 3) * ts * 0.07, ts * 0.05 * w, ts * 0.05 * w, `rgba(255, 224, 138, ${(0.8 * w).toFixed(2)})`); }
      });
      c.restore();
    },
  };
}
