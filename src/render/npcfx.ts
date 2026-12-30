import type { EnemyKind, MagicElement } from '../core/types';
import { limb, poly, unit, vg } from './clanfx';
import { c01, eo, INK, oval as disc, rnd, type SceneFx, sm, TAU } from './spellfx';

// Kat sakinleri: Gezgin Tüccar ve kafesteki esir. Sakin, kızan, dövüşen ve düşen hâlleri; tezgâhı, kafesi, şişesi, zinciri.

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

export interface NpcPose {
  wp: number;
  /** Sakinlikten kavgaya 0..1 */
  mad: number;
  /** Silahı havada 0..1 */
  up: number;
  /** Yakın vuruş 0..1 */
  hit: number;
  /** Fırlatış 0..1 */
  cast: number;
  /** Kahraman yakında 0..1 */
  near: number;
  /** Eli boş: silahı düştü */
  bare: boolean;
  el: MagicElement;
  /** Esir dostça ayağa kalkar 0..1 */
  rise?: number;
  /** Şapkası düştü */
  hatless?: boolean;
  /** Zincirinin ucu uzakta: elinde sarkmaz */
  far?: boolean;
}
/** Kat sakinleri: kızınca kendi geçişiyle dövüşe girer */
export const isFolkKind = (k: EnemyKind): boolean => k === 'merchant' || k === 'prisoner';
export const NPC_CALM: NpcPose = { wp: 0, mad: 0, up: 0, hit: 0, cast: 0, near: 0, bare: false, el: 'fire' };

const oval = (ctx: Ctx, x: number, y: number, rx: number, ry: number, fill: string, line = false): void => { ctx.lineWidth = 2.4; disc(ctx, x, y, rx, ry, fill, line); };
const lp = (a: number, b: number, k: number) => a + (b - a) * k;
const lq = (a: P, b: P, k: number): P => [lp(a[0], b[0], k), lp(a[1], b[1], k)];
/** Gerilme ve iniş: [havada, inmiş] */
function swing(raise: number, p: number): [number, number] {
  const off = p <= 0.30 ? 1 : 1 - sm((p - 0.30) / 0.13);
  const up = Math.max(sm(raise) * off, p <= 0 ? 0 : p < 0.30 ? sm(p / 0.30) : off);
  return [up, p <= 0.30 ? 0 : p < 0.43 ? sm((p - 0.30) / 0.13) : p < 0.62 ? 1 : 1 - sm((p - 0.62) / 0.38)];
}
/** Dinlenme → hazır; kaldırma ve iniş üstüne biner */
function between(rest: P, ready: P, high: P, low: P, m: number, up: number, down: number): P {
  const w = Math.max(0, 1 - up - down), n = w + up + down, b = lq(rest, ready, m);
  return [(b[0] * w + high[0] * up + low[0] * down) / n, (b[1] * w + high[1] * up + low[1] * down) / n];
}
/** Dirsekli kol: omuzdan ele, dirsek dışa kırılır */
function arm(ctx: Ctx, s: P, h: P, w: number, col: string, bend: number, skin: string, cuff?: string): void {
  const dx = h[0] - s[0], dy = h[1] - s[1], len = Math.hypot(dx, dy) || 1, k = bend * Math.max(0, 1 - len / 34);
  const e: P = [(s[0] + h[0]) / 2 - (dy / len) * k, (s[1] + h[1]) / 2 + (dx / len) * k];
  limb(ctx, [s, e, h], w, col);
  if (cuff) { const a = Math.atan2(h[1] - e[1], h[0] - e[0]); ctx.save(); ctx.translate(h[0] - Math.cos(a) * 3.4, h[1] - Math.sin(a) * 3.4); ctx.rotate(a); poly(ctx, [[-2.2, -w / 2 - 0.8], [1.6, -w / 2 - 0.8], [1.6, w / 2 + 0.8], [-2.2, w / 2 + 0.8]], cuff, 1.8); ctx.restore(); }
  oval(ctx, h[0], h[1], 4, 4, skin, true);
}

// ---- Tüccar --------------------------------------------------------------------------------
const FLASK: Partial<Record<MagicElement, [string, string]>> = { fire: ['#ff7a2e', '#ffe0a0'], water: ['#5cc8f2', '#effcff'] };

/** Kulpsuz cam şişe; (0,0) boynu tutan el */
export function drawFlask(ctx: Ctx, el: MagicElement, t: number, glow: number): void {
  const [c, hi] = FLASK[el] ?? FLASK.fire!;
  ctx.save();
  if (glow > 0) {
    const g = ctx.createRadialGradient(0, 8, 0, 0, 8, 20); g.addColorStop(0, hi); g.addColorStop(0.35, c); g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save(); ctx.globalAlpha *= 0.55 * glow * (0.85 + 0.15 * Math.sin(t * 11)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 8, 20, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.lineWidth = 2.4;
  const glass = () => { ctx.beginPath(); ctx.moveTo(-2.4, -3); ctx.lineTo(-2.4, 2); ctx.quadraticCurveTo(-8, 5, -7.4, 10); ctx.quadraticCurveTo(-6, 16, 0, 16); ctx.quadraticCurveTo(6, 16, 7.4, 10); ctx.quadraticCurveTo(8, 5, 2.4, 2); ctx.lineTo(2.4, -3); ctx.closePath(); };
  glass();
  ctx.fillStyle = '#cfe2ea'; ctx.fill();
  ctx.save(); ctx.clip(); const w = Math.sin(t * 5) * 1.1;
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-9, 7 + w); ctx.quadraticCurveTo(0, 6 - w, 9, 7 - w); ctx.lineTo(9, 18); ctx.lineTo(-9, 18); ctx.closePath(); ctx.fill();
  ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(2.5, 11.5, 1.3, 0, TAU); ctx.arc(-2, 13, 0.9, 0, TAU); ctx.fill(); ctx.restore();
  glass(); ctx.stroke();
  ctx.fillStyle = '#ffffff'; ctx.globalAlpha *= 0.8; ctx.fillRect(-4.8, 6, 1.7, 4.4); ctx.globalAlpha /= 0.8;
  poly(ctx, [[-2.8, -6.4], [2.8, -6.4], [2.4, -2.6], [-2.4, -2.6]], '#a9713f', 1.8);
  ctx.restore();
}

function lantern(ctx: Ctx, x: number, y: number, a: number, t: number, lit = 1): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  const f = lit * (0.92 + 0.08 * Math.sin(t * 9) * Math.sin(t * 5.3));
  if (f > 0) {
    const g = ctx.createRadialGradient(0, 12, 1, 0, 12, 27); g.addColorStop(0, `rgba(255, 226, 130, ${(0.62 * f).toFixed(3)})`); g.addColorStop(0.45, `rgba(255, 168, 62, ${(0.22 * f).toFixed(3)})`); g.addColorStop(1, 'rgba(255, 140, 30, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 12, 27, 0, TAU); ctx.fill();
  }
  ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 3, 3.4, Math.PI, TAU); ctx.stroke();
  poly(ctx, [[-4.6, 7], [4.6, 7], [2.4, 3], [-2.4, 3]], '#c08a3a', 2.2);
  poly(ctx, [[-5, 7], [5, 7], [5, 17], [-5, 17]], lit > 0.2 ? '#ffdf7e' : '#5b5347', 2.4);
  if (lit > 0.2) { ctx.fillStyle = '#fff8dc'; ctx.beginPath(); ctx.ellipse(0, 12.6, 1.8, 3.4 + Math.sin(t * 9) * 0.5, 0, 0, TAU); ctx.fill(); }
  ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 7); ctx.lineTo(0, 17); ctx.globalAlpha *= 0.55; ctx.stroke(); ctx.globalAlpha /= 0.55;
  poly(ctx, [[-6.2, 17], [6.2, 17], [5.2, 20.4], [-5.2, 20.4]], '#a87430', 2.2);
  ctx.restore();
}

/** Tezgâh halısı ve üstündeki mallar. left: tüccar gitti, mallar devrik */
export function drawStallRug(ctx: Ctx, t: number, left: number): void {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  poly(ctx, [[12, 79], [88, 79], [96, 96], [4, 96]], vg(ctx, 79, 96, '#8a2c40', '#5a1a2c'), 3);
  ctx.strokeStyle = '#e0b45e'; ctx.lineWidth = 1.7; ctx.beginPath(); ctx.moveTo(16, 82); ctx.lineTo(84, 82); ctx.lineTo(90, 93); ctx.lineTo(10, 93); ctx.closePath(); ctx.stroke();
  ctx.fillStyle = '#e0b45e'; for (const x of [22, 36, 50, 64, 78]) { ctx.beginPath(); ctx.moveTo(x, 84.6); ctx.lineTo(x + 3, 87.6); ctx.lineTo(x, 90.6); ctx.lineTo(x - 3, 87.6); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = '#e0b45e'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 9; i++) { ctx.moveTo(4.6 + i * 0.94, 95 - i * 1.9); ctx.lineTo(1.4 + i * 0.94, 95.6 - i * 1.9); ctx.moveTo(95.4 - i * 0.94, 95 - i * 1.9); ctx.lineTo(98.6 - i * 0.94, 95.6 - i * 1.9); } ctx.stroke();
  ctx.strokeStyle = INK;
  const tip = sm(left);
  // Küçük şişeler ve bir çömlek
  for (const [x, c, d] of [[14, '#e2574c', -1], [87, '#58b4f0', 1]] as const) {
    ctx.save(); ctx.translate(x, 92); ctx.rotate(d * tip * 1.45); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-1.6, -12); ctx.lineTo(-1.6, -9); ctx.quadraticCurveTo(-5, -7, -4.6, -3); ctx.quadraticCurveTo(-3.6, 0, 0, 0); ctx.quadraticCurveTo(3.6, 0, 4.6, -3); ctx.quadraticCurveTo(5, -7, 1.6, -9); ctx.lineTo(1.6, -12); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.globalAlpha *= 0.55 + 0.25 * Math.sin(t * 2 + x); ctx.fillRect(-3, -6.4, 1.4, 2.8); ctx.restore();
  }
  ctx.restore();
}

/** Geniş kenarlı, tüylü şapka; (0,0) alnın ortası */
function hat(ctx: Ctx, t: number, down: number): void {
  ctx.save(); ctx.translate(-51, -21);
  const fl = Math.sin(t * 2.6) * 2 - down * 5;
  ctx.beginPath(); ctx.moveTo(41, 17); ctx.quadraticCurveTo(26, 10, 16 + fl, -3); ctx.quadraticCurveTo(32, -4 - fl * 0.4, 45, 11); ctx.closePath(); ctx.fillStyle = '#e8533f'; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
  ctx.strokeStyle = '#ffd27a'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(42, 15); ctx.quadraticCurveTo(30, 7, 21 + fl, -0.5); ctx.stroke(); ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.moveTo(37.6, 21); ctx.quadraticCurveTo(36, 8, 44, 3); ctx.quadraticCurveTo(48, -3, 58, -2); ctx.quadraticCurveTo(55, 1, 59, 5); ctx.quadraticCurveTo(66, 10, 65.4, 21); ctx.closePath(); ctx.fillStyle = vg(ctx, 2, 22, '#a7693a', '#6d3f20'); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  poly(ctx, [[38, 15.6], [65, 15.6], [65, 20.4], [38, 20.4]], '#e8bd5c', 1.8);
  ctx.beginPath(); ctx.moveTo(26, 19); ctx.quadraticCurveTo(38, 25, 52, 24.4); ctx.quadraticCurveTo(68, 24.4, 79, 18); ctx.quadraticCurveTo(70, 18.6, 64, 19); ctx.quadraticCurveTo(51, 21, 38, 19); ctx.quadraticCurveTo(32, 18.4, 26, 19); ctx.closePath(); ctx.fillStyle = '#8d552c'; ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  ctx.restore();
}

/** 100×100 kutu, ayaklar y=90, sağa bakar */
export function drawMerchantFigure(ctx: Ctx, t: number, p: NpcPose): void {
  const m = sm(p.mad), br = Math.sin(t * 2.2) * 0.9, st = p.wp > 0 ? Math.sin(p.wp * TAU) : 0, hop = p.wp > 0 ? Math.abs(st) * 1.6 : 0;
  const [tu, td] = swing(p.up, p.cast), [lu, ld] = swing(0, p.hit), up = Math.max(tu, lu * 0.6), down = Math.max(td, ld);
  const blink = p.mad < 0.5 && (t * 0.31) % 1 > 0.965 ? 0.15 : 1, skin = '#e2ae88', coat = '#2f7d6b';
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  ctx.translate(0, -hop);
  // Bacaklar: bol şalvar, kalın çizme
  for (const [x, d] of [[43, -1], [57, 1]] as const) {
    const fx = x + st * 7 * d + (m * 3 + down * 4) * d, fy = 87 - Math.max(0, st * d) * 5 + hop;
    limb(ctx, [[x, 72], [(x + fx) / 2 + 1, 80], [fx, fy - 3]], 9, '#5a4632');
    limb(ctx, [[fx - 0.5, fy - 1], [fx + 5, fy]], 7, '#3a2417');
  }
  ctx.translate(50, 86); ctx.rotate(0.13 * down - 0.09 * up + st * 0.03); ctx.translate(-50 + 5 * down - 3 * up, -86);

  // Sırt çantası: rulo battaniye, parşömenler, sallanan tava
  const lag = Math.sin(t * 2.2 - 0.7) * 0.7 - down * 3 + hop;
  ctx.save(); ctx.translate(27, 55 + lag); ctx.rotate(-0.05 + st * 0.04 + Math.sin(t * 1.6) * 0.012);
  ctx.save(); ctx.rotate(-0.34); for (const [x, y, c] of [[-9, -34, '#efe3c2'], [-3, -38, '#d9c79c']] as const) { ctx.beginPath(); ctx.roundRect(x, y, 6.4, 20, 2); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = '#b8433f'; ctx.fillRect(x + 1.2, y + 7, 4, 2.4); } ctx.restore();
  ctx.beginPath(); ctx.moveTo(-13, -19); ctx.quadraticCurveTo(-20, 2, -16, 21); ctx.quadraticCurveTo(-2, 27, 15, 22); ctx.lineTo(15, -19); ctx.closePath(); ctx.fillStyle = vg(ctx, -20, 26, '#b0763f', '#5a3619'); ctx.fill(); ctx.lineWidth = 3.4; ctx.stroke();
  poly(ctx, [[-15, -19], [16, -20], [16, -5], [2, 0], [-16, -6]], '#7d4d27', 2.8);
  poly(ctx, [[-3.4, -5], [2.6, -5], [2.6, 5], [-3.4, 5]], '#d9aa4a', 2);
  ctx.beginPath(); ctx.roundRect(-13, 8, 15, 11, 3); ctx.fillStyle = '#94602f'; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke();
  ctx.beginPath(); ctx.roundRect(-19, -31, 34, 12.6, 6.3); ctx.fillStyle = vg(ctx, -31, -18, '#c14b52', '#7b2434'); ctx.fill(); ctx.lineWidth = 3.2; ctx.stroke();
  ctx.fillStyle = '#e9bf66'; ctx.fillRect(-8, -30, 3.2, 10.4); ctx.fillRect(4, -30, 3.2, 10.4);
  ctx.lineWidth = 1.7; ctx.beginPath(); ctx.arc(-12.6, -24.7, 3.2, 0.4, TAU * 0.92); ctx.stroke();
  ctx.save(); ctx.translate(-16, 2); ctx.rotate(Math.sin(t * 2.2 - 1.2) * 0.12 + st * 0.3 - down * 0.5); poly(ctx, [[-1.4, 0], [1.4, 0], [1.4, 9], [-1.4, 9]], '#4a4f5e', 1.8); oval(ctx, 0, 14, 6, 6, '#b06a3a', true); oval(ctx, -0.6, 13.6, 3.4, 3.4, '#d98f55'); ctx.restore();
  ctx.restore();

  // Palto: göbekli, etekleri açılan
  const sw = Math.sin(t * 1.9) * 0.8 - st * 3 - down * 4;
  ctx.beginPath(); ctx.moveTo(35, 46 + br); ctx.quadraticCurveTo(27, 60, 25 + sw * 0.6, 80); ctx.quadraticCurveTo(38, 85, 49, 82); ctx.quadraticCurveTo(62, 86, 76 + sw * 0.6, 80); ctx.quadraticCurveTo(74, 60, 66, 46 + br); ctx.quadraticCurveTo(50, 39 + br, 35, 46 + br); ctx.closePath();
  ctx.fillStyle = vg(ctx, 42, 85, '#3a937e', '#16423a'); ctx.fill(); ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = '#dcae4e'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(27.6 + sw * 0.6, 77.4); ctx.quadraticCurveTo(38, 81.6, 48.6, 78.8); ctx.moveTo(51.6, 78.8); ctx.quadraticCurveTo(62, 82.4, 73.4 + sw * 0.6, 77.4); ctx.stroke(); ctx.strokeStyle = INK;
  poly(ctx, [[45, 45 + br], [58, 45 + br], [56, 63], [47, 63]], '#efe0bf', 2.2);
  ctx.strokeStyle = '#dcae4e'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(43.6, 47 + br); ctx.lineTo(46, 62); ctx.moveTo(59.4, 47 + br); ctx.lineTo(57, 62); ctx.stroke(); ctx.strokeStyle = INK;
  ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(50.6, 69); ctx.lineTo(50, 82); ctx.stroke();
  // Kuşak, kese, kemerde minik şişeler
  poly(ctx, [[28, 61.6], [73, 61.6], [74, 68.6], [27, 68.6]], vg(ctx, 61, 69, '#c9504b', '#84272f'), 2.6);
  poly(ctx, [[48, 60.6], [55, 60.6], [55, 69.6], [48, 69.6]], '#e8bd5c', 2);
  ctx.save(); ctx.translate(66, 68); ctx.rotate(Math.sin(t * 2.4) * 0.05 + st * 0.12); ctx.beginPath(); ctx.moveTo(-2.4, 0); ctx.quadraticCurveTo(-8, 5, -6, 10); ctx.quadraticCurveTo(0, 14, 6, 10); ctx.quadraticCurveTo(8, 5, 2.4, 0); ctx.closePath(); ctx.fillStyle = '#c08f45'; ctx.fill(); ctx.lineWidth = 2.4; ctx.stroke(); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-3, 2.4); ctx.lineTo(3, 2.4); ctx.stroke(); ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.arc(0, 7.6, 1.9, 0, TAU); ctx.fill(); ctx.restore();
  for (const [x, c] of [[34, '#e2574c'], [40.6, '#6fc6f0']] as const) { ctx.beginPath(); ctx.roundRect(x - 2.4, 67, 4.8, 7.6, 1.8); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 1.9; ctx.stroke(); poly(ctx, [[x - 1.5, 65], [x + 1.5, 65], [x + 1.5, 67.4], [x - 1.5, 67.4]], '#a9713f', 1.2); }
  // Atkı
  ctx.beginPath(); ctx.moveTo(33, 45 + br); ctx.quadraticCurveTo(50, 56 + br, 68, 45 + br); ctx.quadraticCurveTo(66, 38 + br, 50, 39 + br); ctx.quadraticCurveTo(35, 38 + br, 33, 45 + br); ctx.closePath(); ctx.fillStyle = vg(ctx, 39, 52, '#e9bd5e', '#b27a2c'); ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(41, 48.6 + br); ctx.lineTo(43, 44 + br); ctx.moveTo(59, 48.4 + br); ctx.lineTo(57, 44 + br); ctx.stroke();

  // Baş
  const nod = -up * 1.4 + down * 2 + m * 0.8, hy = br + nod;
  ctx.save(); ctx.translate(51, 38 + hy); ctx.rotate(0.05 * down - 0.05 * up + (1 - m) * Math.sin(t * 0.9) * 0.03); ctx.translate(-51, -38);
  oval(ctx, 40.4, 31, 3, 3.8, '#cf9874', true);
  ctx.beginPath(); ctx.moveTo(40, 24); ctx.quadraticCurveTo(39, 41, 51, 43); ctx.quadraticCurveTo(64, 42, 63.4, 24); ctx.closePath(); ctx.fillStyle = vg(ctx, 22, 43, '#edbd97', skin); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  // Gözler: gülümser, kızınca kısılır
  ctx.fillStyle = '#1b1420';
  for (const x of [48.4, 58.4]) {
    ctx.beginPath(); ctx.ellipse(x, 28.6, 1.9, 2.5 * blink * (1 - 0.32 * m), 0, 0, TAU); ctx.fill();
    if (blink === 1) { ctx.fillStyle = '#fff'; ctx.fillRect(x + 0.2, 27.2, 1.1, 1.1); ctx.fillStyle = '#1b1420'; }
  }
  ctx.strokeStyle = '#5a3720'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(45, lp(24.4, 23.6, m)); ctx.lineTo(51, lp(24, 26.6, m)); ctx.moveTo(62, lp(24.4, 23.6, m)); ctx.lineTo(56, lp(24, 26.6, m)); ctx.stroke(); ctx.strokeStyle = INK;
  // Ağız ve burma bıyık, keçi sakal
  if (m > 0.3) { ctx.save(); ctx.globalAlpha *= c01((m - 0.3) * 3); poly(ctx, [[48, 37.4], [58.6, 37.4], [57, 40.6], [49.6, 40.6]], '#fff3dc', 1.6); ctx.restore(); }
  const tw = Math.sin(t * 2.7) * 0.5 * (1 - m) + m * 1.4;
  for (const d of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(53.4, 33.4); ctx.quadraticCurveTo(53.4 + d * 7, 33.4, 53.4 + d * 10, 37 - tw); ctx.quadraticCurveTo(53.4 + d * 13.4, 37 - tw, 53.4 + d * 13, 31.4 - tw); ctx.quadraticCurveTo(53.4 + d * 15.4, 40 - tw, 53.4 + d * 8.4, 40); ctx.quadraticCurveTo(53.4 + d * 3, 40, 53.4, 36.4); ctx.closePath();
    ctx.fillStyle = '#6b4226'; ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(49.6, 41); ctx.quadraticCurveTo(53.6, 51, 57.4, 41); ctx.closePath(); ctx.fillStyle = '#6b4226'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke();
  oval(ctx, 54.2, 32, 3.5, 3.1, '#dc9875', true);
  // Geniş kenarlı şapka: kızınca bir an havalanır, sonra öne iner
  const jump = Math.sin(c01(p.mad * 1.5) * Math.PI) * 4 * (p.mad < 1 ? 1 : 0);
  if (p.hatless) {
    // Şapkanın altı: tepesi açık, yanlarda kır saç
    ctx.beginPath(); ctx.moveTo(40, 25); ctx.quadraticCurveTo(40, 15.4, 51.4, 15); ctx.quadraticCurveTo(63, 15.4, 63.4, 25); ctx.closePath(); ctx.fillStyle = '#f0c3a0'; ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
    for (const x of [40.4, 63]) { ctx.beginPath(); ctx.ellipse(x, 25, 3.2, 5, 0, 0, TAU); ctx.fillStyle = '#6b4226'; ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  } else { ctx.save(); ctx.translate(51, 21 - jump); ctx.rotate(-0.10 + 0.17 * m); hat(ctx, t, down); ctx.restore(); }
  ctx.restore();

  // Fener kolu: kancalı değnek, dövüşte gürz gibi savrulur
  if (!p.bare) {
    const h = between([75, 60], [74, 57], [60, 26], [79, 57], m, lu, ld), w = Math.max(0, 1 - lu - ld), a = (lp(-1.25, -1.05, m) * w - 2.3 * lu + 0.42 * ld) / (w + lu + ld);
    const ex = h[0] + Math.cos(a) * 22, ey = h[1] + Math.sin(a) * 22;
    limb(ctx, [[h[0] - Math.cos(a) * 8, h[1] - Math.sin(a) * 8], [ex, ey]], 3, '#9e6b3b');
    ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(ex + 2.4, ey + 1, 3.4, Math.PI, TAU + 0.6); ctx.stroke(); ctx.strokeStyle = '#8d99b0'; ctx.lineWidth = 2; ctx.stroke(); ctx.strokeStyle = INK;
    lantern(ctx, ex + 5.6, ey + 1.4, Math.sin(t * 2.4) * 0.10 * (1 - ld) + st * 0.3 + lu * 0.9 - ld * 0.35, t);
    arm(ctx, [65, 50 + br], h, 7.4, coat, -7, skin, '#dcae4e');
  } else arm(ctx, [65, 50 + br], [72, 66], 7.4, coat, -7, skin, '#dcae4e');

  // Öteki kol: sakinken para çevirir; kızınca çantadan şişe çeker
  const dig: P = [28, 40 + br], g = p.cast > 0.62 ? sm((p.cast - 0.62) / 0.38) : p.mad < 1 ? p.mad : 1, pull = g < 0.5 ? sm(g / 0.5) : 1 - sm((g - 0.5) / 0.5);
  const base = p.bare ? ([27, 68] as P) : between([24, 61], [23, 60], [20, 14], [66, 43], m, tu, p.cast > 0.62 ? 0 : td), hand = p.bare ? base : lq(p.cast > 0.62 ? ([23, 60] as P) : base, dig, pull);
  const has = !p.bare && (p.cast > 0 ? p.cast < 0.40 || p.cast > 0.81 : p.mad > 0.5);
  if (has) { ctx.save(); ctx.translate(hand[0] - 1, hand[1] - 3); ctx.rotate(tu * 0.5 + td * 0.8 + Math.sin(t * 3) * 0.04); drawFlask(ctx, p.el, t, tu); ctx.restore(); }
  arm(ctx, [36, 50 + br], hand, 7.4, coat, 8, skin, '#dcae4e');
  if (!p.bare && p.mad <= 0) {
    // Para: ara sıra havaya atar, düşerken yakalar
    const q = ((t * 0.26) % 1) / 0.24, fly = q < 1 && p.near < 0.5;
    const cy = fly ? 56 - 4 * q * (1 - q) * 22 : 56.4, sx = fly ? Math.cos(q * 22) : 1;
    ctx.save(); ctx.translate(23.6, cy); ctx.scale(Math.max(0.16, Math.abs(sx)), fly ? 1 : 0.5); oval(ctx, 0, 0, 3.5, 3.5, '#ffd45a', true); ctx.fillStyle = '#b98524'; ctx.fillRect(-0.8, -1.8, 1.6, 3.6); ctx.restore();
  }
  ctx.restore();
}

// ---- Esir -----------------------------------------------------------------------------------
/** Zincir baklaları: noktalar arasını eşit aralıkla doldurur */
export function drawChain(ctx: Ctx, pts: P[], size = 1, col = '#a9b5c9'): void {
  let left = 0, i = 0;
  ctx.save(); ctx.strokeStyle = INK;
  const links: Array<[number, number, number]> = [];
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], len = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    let d = left;
    for (; d < len; d += 4.7 * size) links.push([x0 + ((x1 - x0) * d) / len, y0 + ((y1 - y0) * d) / len, a]);
    left = d - len;
  }
  for (const pass of [0, 1]) {
    i = 0;
    for (const [x, y, a] of links) {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath();
      if (i++ % 2) { ctx.moveTo(-2.4 * size, 0); ctx.lineTo(2.4 * size, 0); } else ctx.ellipse(0, 0, 3 * size, 2 * size, 0, 0, TAU);
      ctx.strokeStyle = pass ? col : INK; ctx.lineWidth = (pass ? 1.7 : 4.2) * size; ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();
}
const curve = (a: P, c: P, b: P, n = 10): P[] => Array.from({ length: n + 1 }, (_, i) => { const u = i / n, v = 1 - u; return [v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1]] as P; });

/** Kafesin tabanı: esir gidince de yerde kalır. wreck: kırık çubuklar */
export function drawCageBase(ctx: Ctx, wreck: number): void {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  poly(ctx, [[14, 80], [86, 80], [94, 95], [6, 95]], vg(ctx, 80, 95, '#59637a', '#353c4e'), 3);
  ctx.strokeStyle = '#7f8aa2'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(17, 82.6); ctx.lineTo(83, 82.6); ctx.stroke(); ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(38, 81); ctx.lineTo(34, 94); ctx.moveTo(62, 81); ctx.lineTo(66, 94); ctx.globalAlpha *= 0.5; ctx.stroke(); ctx.globalAlpha /= 0.5;
  ctx.lineWidth = 4.4; ctx.beginPath(); ctx.ellipse(24, 87, 4.4, 2.8, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#a9b5c9'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.strokeStyle = INK;
  if (wreck > 0) {
    ctx.globalAlpha *= wreck;
    limb(ctx, [[30, 92], [44, 87], [60, 88]], 2.8, '#8d99b0'); limb(ctx, [[58, 93], [74, 90], [82, 84]], 2.8, '#7f8aa2'); limb(ctx, [[12, 84], [22, 81], [36, 83]], 2.6, '#7f8aa2');
    drawChain(ctx, curve([24, 88], [34, 94], [46, 91]), 0.8);
  }
  ctx.restore();
}
/** Kafes: arka ve ön çubuklar ayrı çizilir, esir arasında oturur. lift: tavana çekilir */
export function drawCage(ctx: Ctx, front: boolean, shake = 0): void {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.translate(shake, 0);
  const bar = (x0: number, x1: number, y0: number, y1: number, w: number, c: string, hi: string) => { limb(ctx, [[x0, y0], [x1, y1]], w, c); ctx.strokeStyle = hi; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0 - 0.7, y0 + 2); ctx.lineTo(x1 - 0.7, y1 - 2); ctx.stroke(); ctx.strokeStyle = INK; };
  if (!front) {
    ctx.fillStyle = 'rgba(8, 10, 18, 0.42)'; ctx.beginPath(); ctx.moveTo(20, 8); ctx.lineTo(80, 8); ctx.lineTo(86, 82); ctx.lineTo(14, 82); ctx.closePath(); ctx.fill();
    for (const x of [24, 41, 59, 76]) bar(lp(50, x, 0.92), x, 8, 80, 2.4, '#4d576b', '#69748b');
  } else {
    for (const x of [11, 34, 66, 89]) bar(lp(50, x, 0.84), x, 9, 91, 3.4, '#8d99b0', '#d5deec');
    limb(ctx, [[13.4, 66], [86.6, 66]], 2.8, '#76829a');
    // Kilit
    ctx.save(); ctx.translate(15.6, 16);
    ctx.lineWidth = 4.2; ctx.beginPath(); ctx.arc(50, 50, 4.6, Math.PI, TAU); ctx.stroke(); ctx.strokeStyle = '#c3cddd'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.strokeStyle = INK;
    poly(ctx, [[43.6, 50], [56.4, 50], [55.4, 61], [44.6, 61]], vg(ctx, 50, 61, '#e0b04c', '#97682a'), 2.6); oval(ctx, 50, 54.6, 1.7, 1.7, '#1b1420'); ctx.fillStyle = '#1b1420'; ctx.fillRect(49.2, 55, 1.6, 3.4); ctx.restore();
    // Tepe halkası, tavana giden zincir
    poly(ctx, [[14, 10], [86, 10], [80, 3], [20, 3]], vg(ctx, 3, 10, '#8d99b0', '#4b5468'), 3);
    drawChain(ctx, [[50, 1], [50, -12]], 1.1); ctx.globalAlpha *= 0.5; drawChain(ctx, [[50, -14], [50, -22]], 1.1); ctx.globalAlpha *= 0.4; drawChain(ctx, [[50, -24], [50, -32]], 1.1);
  }
  ctx.restore();
}

/** Esir. mad 0: kafeste oturur · 1: ayakta, zinciri silah */
export function drawPrisonerFigure(ctx: Ctx, t: number, p: NpcPose, chained = true): void {
  const m = sm(p.mad), stand = sm(Math.max(p.mad * 1.25, p.rise ?? 0)), br = Math.sin(t * 1.9) * 0.9, wk = p.wp > 0 ? Math.sin(p.wp * TAU) : 0, [up, down] = swing(p.up, p.hit), skin = '#d8a684';
  const look = p.near * (1 - m), x = down * 6 - up * 3;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  const hip = lq([45, 82], [49 + x * 0.4, 68], stand), ch: P = lq([46 + look, 61 + br], [51 + x, 48 + br], stand), hd: P = lq([49 + look * 2, 41 + br - look * 2], [54 + x * 1.3 + down * 2, 29 + br + down * 2], stand);
  // Bacaklar: bağdaş → ayakta, çıplak ayak
  for (const [k0, f0, kx, d] of [[[62, 68], [67, 87], 43, -1], [[68, 73], [78, 88], 57, 1]] as Array<[P, P, number, number]>) {
    const f1: P = [kx + wk * 9 * d + down * 5 * d + d * 2, 88 - Math.max(0, wk * d) * 5], f = lq(f0, f1, stand), kn = lq(k0, [(kx + f1[0]) / 2 + 2.5, 78], stand);
    limb(ctx, [hip, kn, f], 6.4, d < 0 ? '#c4936f' : skin); limb(ctx, [f, [f[0] + 5, f[1] + 0.6]], 5, d < 0 ? '#c4936f' : skin);
    ctx.lineWidth = 6.4; ctx.beginPath(); const c = lq(kn, f, 0.72); ctx.moveTo(c[0] - 1.4, c[1]); ctx.lineTo(c[0] + 1.4, c[1]); ctx.stroke(); ctx.strokeStyle = '#7d889e'; ctx.lineWidth = 3.4; ctx.stroke(); ctx.strokeStyle = INK;
  }
  // Uzun saç arkada
  const hs = Math.sin(t * 1.7) * 1.2 - wk * 2 - down * 5;
  ctx.beginPath(); ctx.moveTo(hd[0] - 10, hd[1] - 6); ctx.quadraticCurveTo(hd[0] - 18, hd[1] + 10, hd[0] - 17 + hs, hd[1] + 27); ctx.lineTo(hd[0] - 12 + hs, hd[1] + 22); ctx.lineTo(hd[0] - 9 + hs * 0.6, hd[1] + 28); ctx.quadraticCurveTo(hd[0] + 2, hd[1] + 14, hd[0] + 6, hd[1]); ctx.closePath(); ctx.fillStyle = '#5a5049'; ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  // Çuval gömlek: yırtık etek, yamalar
  const a = Math.atan2(ch[1] - hip[1], ch[0] - hip[0]) + Math.PI / 2, len = Math.hypot(ch[0] - hip[0], ch[1] - hip[1]);
  ctx.save(); ctx.translate(hip[0], hip[1]); ctx.rotate(a);
  const hem = lp(3, 11, stand), fl = Math.sin(t * 2) * 0.8 - wk * 3;
  poly(ctx, [[-14, -len - 3], [14, -len - 3], [15, -4], [14 + fl, hem], [9 + fl, hem - 4], [5 + fl, hem + 2], [0 + fl, hem - 3], [-5 + fl, hem + 2], [-9 + fl, hem - 3], [-14 + fl, hem], [-15, -4]], vg(ctx, -len, hem, '#cbb488', '#7d6644'), 3);
  poly(ctx, [[-10, -len + 9], [-3, -len + 8], [-3.6, -len + 15], [-9.4, -len + 15]], '#8f6b52', 1.6);
  ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(-9 + i * 2.6, -len + 7); ctx.lineTo(-8.4 + i * 2.6, -len + 10.4); } ctx.moveTo(8, -len + 6); ctx.lineTo(5, -len + 13); ctx.moveTo(10, -7); ctx.lineTo(7, -1); ctx.stroke();
  ctx.strokeStyle = '#6e5533'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-14.4, -5); ctx.quadraticCurveTo(0, -2.6, 14.6, -5); ctx.stroke(); ctx.strokeStyle = INK;
  ctx.restore();
  // Baş: çökük yüz, dağınık saç, uzun sakal, demir tasma
  ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(hd[0] - 5, hd[1] + 12.6); ctx.lineTo(hd[0] + 5, hd[1] + 12.6); ctx.stroke(); ctx.strokeStyle = '#7d889e'; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = INK;
  ctx.save(); ctx.translate(hd[0], hd[1] + 10); ctx.rotate(lp(0.16 - look * 0.24, 0.02 + down * 0.12 - up * 0.08, stand) + (1 - m) * Math.sin(t * 0.8) * 0.03); ctx.translate(-51, -41);
  ctx.beginPath(); ctx.moveTo(41, 24); ctx.quadraticCurveTo(40, 40, 51, 42); ctx.quadraticCurveTo(62, 41, 62, 24); ctx.closePath(); ctx.fillStyle = vg(ctx, 22, 42, '#e3b593', '#bd8a68'); ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  const blink = (t * 0.27) % 1 > 0.95 ? 0.15 : 1;
  for (const ex of [48.6, 57.6]) { oval(ctx, ex, 30, 3.2, 3, 'rgba(92, 58, 52, 0.5)'); ctx.fillStyle = '#fff6e4'; ctx.beginPath(); ctx.ellipse(ex, 29.8, 2.3, 2.1 * blink, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#1b1420'; ctx.beginPath(); ctx.arc(ex + 0.6, 29.8 + (1 - m) * (1 - look) * 0.8, 1.25 * blink, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#4b423c'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(45, lp(26, 24.6, m)); ctx.lineTo(51, lp(24.4, 27.2, m)); ctx.moveTo(61.4, lp(26, 24.6, m)); ctx.lineTo(55.4, lp(24.4, 27.2, m)); ctx.stroke(); ctx.strokeStyle = INK;
  oval(ctx, 53.6, 33.4, 2.3, 2.7, '#c98d69'); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(52.8, 30); ctx.quadraticCurveTo(57.4, 34.4, 52.6, 36); ctx.stroke();
  const bd = Math.sin(t * 1.9 - 0.5) * 0.9 - hs * 0.15;
  ctx.beginPath(); ctx.moveTo(40.6, 32); ctx.quadraticCurveTo(44, 37.6, 52, 36.4); ctx.quadraticCurveTo(60, 37.6, 62.6, 32); ctx.quadraticCurveTo(65, 44, 58 + bd, 56); ctx.lineTo(55 + bd, 52); ctx.lineTo(51 + bd, 60); ctx.lineTo(47.6 + bd, 53); ctx.lineTo(45 + bd, 56); ctx.quadraticCurveTo(38, 44, 40.6, 32); ctx.closePath(); ctx.fillStyle = vg(ctx, 32, 58, '#867a70', '#5a5049'); ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke();
  if (m > 0.3) { ctx.save(); ctx.globalAlpha *= c01((m - 0.3) * 3); poly(ctx, [[48, 38.6], [57, 38.6], [55.6, 42.6], [49.4, 42.6]], '#3a1c1c', 1.6); ctx.fillStyle = '#fff3dc'; ctx.fillRect(49.4, 38.8, 6.2, 1.5); ctx.restore(); }
  ctx.beginPath(); ctx.moveTo(39, 32); ctx.quadraticCurveTo(35, 14, 47, 13); ctx.lineTo(45, 9); ctx.quadraticCurveTo(52, 9, 54, 13); ctx.lineTo(58, 10); ctx.quadraticCurveTo(68, 18, 63.6, 31); ctx.quadraticCurveTo(62, 25, 58, 22); ctx.lineTo(55, 25); ctx.lineTo(51, 21.4); ctx.lineTo(46, 25); ctx.quadraticCurveTo(42, 27, 39, 32); ctx.closePath(); ctx.fillStyle = vg(ctx, 9, 32, '#8d8177', '#5a5049'); ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  ctx.restore();
  // Kollar: sakinken biri dizinde, biri çubukta; dövüşte ikisi de zincirde
  const s1: P = [ch[0] - 11, ch[1] + 1], s2: P = [ch[0] + 11, ch[1] + 1], tug = p.near > 0.2 ? Math.sin(t * 5) * 0.5 * p.near : 0;
  const h1 = between([lp(60, 34, look), lp(70, 54, look)], [34, 62], [35, 57], [60, 60], stand, up, down), h2 = between([66 + tug, 53], [72, 56], [73, 13], [80, 52], stand, up, down);
  if (p.bare) { h1[0] = 36; h1[1] = 68; h2[0] = 68; h2[1] = 68; }
  const cuffs = (h: P) => { oval(ctx, h[0], h[1], 3.9, 3.9, skin, true); };
  arm(ctx, s1, h1, 5.8, skin, 8, skin, '#7d889e');
  if (!p.bare && stand > 0.02) {
    // Zincir: önde sarkar, kaldırınca başın üstünde döner, inince öne uzanır
    const sp = t * 15, hang: P[] = curve(h2, [h2[0] + 9, h2[1] + 20], [h2[0] + 3 + Math.sin(t * 2.4) * 2.4 - wk * 3, 89]), whirl: P[] = curve(h2, [h2[0] + Math.cos(sp) * 13, h2[1] - 8 + Math.sin(sp) * 4], [h2[0] + Math.cos(sp + 1) * 32, h2[1] - 10 + Math.sin(sp + 1) * 8]), lash: P[] = curve(h2, [h2[0] + 24, h2[1] - 13], [h2[0] + 50, h2[1] + 5]);
    const w = Math.max(0, 1 - up - down), n = w + up + down;
    ctx.save(); ctx.globalAlpha *= c01(stand * 1.6);
    drawChain(ctx, curve(h1, [(h1[0] + h2[0]) / 2, Math.max(h1[1], h2[1]) + 9], h2, 6));
    if (!p.far) drawChain(ctx, hang.map((q, i) => [(q[0] * w + whirl[i][0] * up + lash[i][0] * down) / n, (q[1] * w + whirl[i][1] * up + lash[i][1] * down) / n] as P));
    ctx.restore();
  }
  arm(ctx, s2, h2, 5.8, skin, stand > 0.5 ? -7 : 6, skin, '#7d889e');
  if (chained && stand < 0.35) { ctx.save(); ctx.globalAlpha *= 1 - stand / 0.35; drawChain(ctx, curve([h1[0] - 3, h1[1] + 3], [30, 92], [24, 86]), 0.85); ctx.restore(); }
  cuffs(h2);
  ctx.restore();
}

/** Kafes, içinde esir. t kendi sallanışı için */
export function drawCagedPrisoner(ctx: Ctx, t: number, near: number, turn = 1): void {
  const rattle = near > 0.2 && (t * 0.45) % 1 < 0.14 ? Math.sin(t * 46) * 0.8 * near : 0;
  drawCageBase(ctx, 0); drawCage(ctx, false, rattle * 0.5);
  ctx.save(); ctx.translate(50, 0); ctx.scale((turn < 0 ? -1 : 1) * (0.3 + 0.7 * Math.abs(turn)), 1); ctx.translate(-50, 0); drawPrisonerFigure(ctx, t, { ...NPC_CALM, near }); ctx.restore();
  drawCage(ctx, true, rattle);
}

// ---- Savaşçı Usta ---------------------------------------------------------------------------
/** Ustanın bedeni; (0,0) göğsü, ayaklar y=32. Sopa ve kollar duruşa göre art.ts'te */
export function drawMasterBody(ctx: Ctx, t: number, p: { bob: number; gd: number; up: number; down: number; hit: number; wind: number; stroke: boolean }): void {
  const { gd, down, up } = p, act = Math.max(down, p.hit), fl = Math.sin(t * 2.1) * 1.4 - act * 7 + Math.max(up, p.wind) * 3, wide = gd * 3 + act * 3;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  oval(ctx, 0, 32 - p.bob, 22, 6.4, 'rgba(3, 4, 10, 0.5)');
  // Pelerin
  ctx.beginPath(); ctx.moveTo(-15, -11); ctx.quadraticCurveTo(-24 + fl * 0.4, 6, -25 + fl, 25); ctx.quadraticCurveTo(-14 + fl, 29, -3 + fl * 0.6, 25); ctx.lineTo(16 + fl * 0.4, 25); ctx.quadraticCurveTo(21, 6, 15, -11); ctx.closePath(); ctx.fillStyle = vg(ctx, -10, 28, '#9c2a36', '#4d1219'); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  // Bacaklar ve çizmeler
  for (const d of [-1, 1]) { limb(ctx, [[d * 6, 14], [d * (7 + wide * 0.6), 22], [d * (7 + wide), 28]], 7.6, '#2e374a'); limb(ctx, [[d * (7 + wide), 29 - p.bob * 0.5], [d * (7 + wide) + 4, 29.6 - p.bob * 0.5]], 6.4, '#4a3222'); ctx.strokeStyle = '#7a4a2a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(d * (7 + wide) - 4, 24.6); ctx.lineTo(d * (7 + wide) + 4, 24.6); ctx.stroke(); ctx.strokeStyle = INK; }
  // Dövüş kaftanı: çapraz yaka, iki yana açılan etek
  ctx.beginPath(); ctx.moveTo(-15, -10); ctx.quadraticCurveTo(-17, 4, -18 + fl * 0.3, 20); ctx.lineTo(-2, 22); ctx.lineTo(0, 13); ctx.lineTo(2, 22); ctx.lineTo(18 + fl * 0.3, 20); ctx.quadraticCurveTo(17, 4, 15, -10); ctx.closePath(); ctx.fillStyle = vg(ctx, -12, 22, '#50607e', '#262e40'); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  poly(ctx, [[-7, -11], [7, -11], [1, 3]], '#e9e2d0', 1.8);
  ctx.strokeStyle = '#d9a441'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-8, -11); ctx.lineTo(2, 6); ctx.moveTo(8, -11); ctx.lineTo(1.6, 0); ctx.moveTo(-16.4 + fl * 0.3, 17.6); ctx.lineTo(-2.4, 19); ctx.moveTo(16.4 + fl * 0.3, 17.6); ctx.lineTo(2.4, 19); ctx.stroke(); ctx.strokeStyle = INK;
  // Altın kuşak, yanda uçuşan uçları
  for (const [k, l] of [[0, 13], [3.4, 10]]) { ctx.beginPath(); ctx.moveTo(-10 + k, 9); ctx.quadraticCurveTo(-12 + k + fl * 0.4, 9 + l * 0.6, -12 + k + fl * 0.9, 9 + l); ctx.lineTo(-8.4 + k + fl * 0.9, 9 + l + 1); ctx.quadraticCurveTo(-8 + k, 9 + l * 0.5, -6.4 + k, 9); ctx.closePath(); ctx.fillStyle = '#c48f33'; ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke(); }
  poly(ctx, [[-16.4, 5], [16.4, 5], [16.8, 11], [-16.8, 11]], vg(ctx, 5, 11, '#f0c25e', '#b57d2a'), 2.4); poly(ctx, [[-11, 4], [-5, 4], [-5, 12], [-11, 12]], '#e0ab44', 1.8);
  // Omuzluklar
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(d * 8, -11); ctx.quadraticCurveTo(d * 20, -15, d * 21.6, -1); ctx.quadraticCurveTo(d * 14, 1, d * 9, -3); ctx.closePath(); ctx.fillStyle = vg(ctx, -14, 1, '#c3cee0', '#6d7a94'); ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#eef4ff'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(d * 11, -10.4); ctx.quadraticCurveTo(d * 17, -11.6, d * 18.4, -5); ctx.stroke(); ctx.strokeStyle = INK; }
  // Alın bağının uçları geride savrulur
  ctx.save(); ctx.translate(-10, -26); const rb = Math.sin(t * 3) * 2;
  for (const y of [0, 3]) { ctx.beginPath(); ctx.moveTo(1, y - 1.6); ctx.quadraticCurveTo(-7, y - 3 + rb, -14 - act * 5, y + 2 - rb + y); ctx.lineTo(-12 - act * 5, y + 5 - rb + y); ctx.quadraticCurveTo(-6, y + 1 + rb, 1, y + 2); ctx.closePath(); ctx.fillStyle = y ? '#8f1d2b' : '#c12f40'; ctx.fill(); ctx.lineWidth = 1.8; ctx.stroke(); }
  ctx.restore();
  // Baş: topuz, yüz, kalın kaşlar, uzun ak sakal
  ctx.beginPath(); ctx.arc(-2, -37, 4.6, 0, TAU); ctx.fillStyle = '#e4ebf6'; ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke(); ctx.strokeStyle = '#c12f40'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-5, -33); ctx.lineTo(1, -33); ctx.stroke(); ctx.strokeStyle = INK;
  ctx.beginPath(); ctx.moveTo(-11.6, -26); ctx.quadraticCurveTo(-12, -10, 0, -8.6); ctx.quadraticCurveTo(12, -10, 11.6, -26); ctx.quadraticCurveTo(10, -33, 0, -33); ctx.quadraticCurveTo(-10, -33, -11.6, -26); ctx.closePath(); ctx.fillStyle = vg(ctx, -32, -9, '#efc3a0', '#d29d78'); ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-12.6, -24); ctx.quadraticCurveTo(-13.6, -35, 0, -35.4); ctx.quadraticCurveTo(13.6, -35, 12.6, -24); ctx.quadraticCurveTo(10.6, -28, 8, -29); ctx.lineTo(-8, -29); ctx.quadraticCurveTo(-10.6, -28, -12.6, -24); ctx.closePath(); ctx.fillStyle = vg(ctx, -36, -24, '#f1f5fc', '#aebace'); ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke();
  poly(ctx, [[-12.4, -28.6], [12.4, -28.6], [12.4, -24.6], [-12.4, -24.6]], '#c12f40', 1.8); oval(ctx, 0, -26.6, 1.8, 1.8, '#f0c25e');
  const blink = p.stroke && (t * 0.23) % 1 > 0.96 ? 0.2 : 1;
  ctx.fillStyle = '#171522'; for (const x of [-4.6, 5]) { ctx.beginPath(); ctx.ellipse(x, -20.4, 1.7, 2 * blink * (1 - 0.25 * gd), 0, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#e9eef8'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-8.6, -23.4 - gd * 0.4); ctx.quadraticCurveTo(-5, -25, -1.8, -22.8 + gd * 1.6); ctx.moveTo(9, -23.4 - gd * 0.4); ctx.quadraticCurveTo(5.4, -25, 2.2, -22.8 + gd * 1.6); ctx.stroke();
  ctx.strokeStyle = 'rgba(150, 70, 60, 0.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(7.6, -23); ctx.lineTo(8.8, -17); ctx.stroke(); ctx.strokeStyle = INK;
  const bd = Math.sin(t * 1.9) * 0.7 - fl * 0.2;
  ctx.beginPath(); ctx.moveTo(-10.6, -18); ctx.quadraticCurveTo(-5, -14.6, 0, -16.4); ctx.quadraticCurveTo(5, -14.6, 10.6, -18); ctx.quadraticCurveTo(12, -8, 6 + bd * 0.5, -1); ctx.quadraticCurveTo(3 + bd, 4, bd, 7); ctx.quadraticCurveTo(-3 + bd, 4, -6 + bd * 0.5, -1); ctx.quadraticCurveTo(-12, -8, -10.6, -18); ctx.closePath(); ctx.fillStyle = vg(ctx, -18, 7, '#f6f9ff', '#b9c4d8'); ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke();
  ctx.lineWidth = 1.1; ctx.globalAlpha *= 0.4; ctx.beginPath(); ctx.moveTo(-3.6, -10); ctx.quadraticCurveTo(-2 + bd, -4, -1 + bd, 1); ctx.moveTo(3.6, -10); ctx.quadraticCurveTo(2 + bd, -5, 1.6 + bd, -1); ctx.stroke(); ctx.globalAlpha /= 0.4;
  for (const d of [-1, 1]) { ctx.beginPath(); ctx.moveTo(0, -17.6); ctx.quadraticCurveTo(d * 5, -18, d * 9.4, -12.6); ctx.quadraticCurveTo(d * 4, -12, 0, -14.6); ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.lineWidth = 1.7; ctx.stroke(); }
  oval(ctx, 0.3, -18.4, 2.4, 2, '#d99c79', true);
  ctx.restore();
}


// ---- Düşüş ---------------------------------------------------------------------------------
/** Tüccar çantasının üstüne devrilir, şapkası uçar, feneri söner; esir diz çöküp yüzüstü düşer, zinciri yığılır */
export function drawFolkDeath(ctx: Ctx, kind: EnemyKind, p: number, facing: 1 | -1, t: number, body: () => void): void {
  const a = p > 0.8 ? 1 - (p - 0.8) / 0.2 : 1, f = facing;
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.globalAlpha *= a;
  if (kind === 'merchant') {
    const back = sm(p / 0.16), fall = sm((p - 0.10) / 0.34), bump = p > 0.44 ? Math.sin(c01((p - 0.44) / 0.18) * Math.PI) * 0.07 : 0;
    ctx.save(); ctx.translate(50 - f * back * 5, 90); ctx.rotate(-f * (fall * 1.36 - bump)); ctx.scale(1, 1 - fall * 0.08); ctx.translate(-50, -90); body(); ctx.restore();
    // Şapka
    const h = c01(p / 0.56), hx = 50 + f * (1 + h * 34), hy = 21 - Math.sin(h * Math.PI * 0.86) * 26 + h * h * 64;
    ctx.save(); ctx.translate(hx, Math.min(84, hy)); ctx.scale(f, 1); ctx.rotate(h < 1 ? h * 5.9 : 5.9); ctx.scale(0.92, 0.92); hat(ctx, t, 0); ctx.restore();
    // Fener yere düşer, ışığı söner
    const l = c01((p - 0.06) / 0.34), ly = 52 + l * l * 32;
    ctx.save(); ctx.translate(50 + f * (24 + l * 6), ly); ctx.rotate(f * l * 1.4); lantern(ctx, 0, -10, 0, t, 1 - sm((p - 0.36) / 0.2)); ctx.restore();
    for (let i = 0; i < 7; i++) {
      const u = c01((p - 0.14 - i * 0.018) / 0.42); if (u <= 0) continue;
      const cx = 50 + f * 6 + (rnd(5, i) - 0.5) * 74 * u, cy = 66 - Math.sin(u * Math.PI) * (16 + 14 * rnd(9, i)) + u * u * (20 + 8 * rnd(2, i)), s = u < 1 ? Math.max(0.2, Math.abs(Math.cos(u * 14 + i))) : 1;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(s, u < 1 ? 1 : 0.55); oval(ctx, 0, 0, 3.2, 3.2, '#ffd45a', true); ctx.restore();
    }
  } else {
    const kneel = sm(p / 0.28), fall = sm((p - 0.30) / 0.30);
    ctx.save(); ctx.translate(50, 90 + kneel * 5); ctx.rotate(f * (kneel * 0.12 + fall * 1.32)); ctx.scale(1, 1 - kneel * 0.16); ctx.translate(-50, -90); body(); ctx.restore();
    const u = c01(p / 0.4), y = 60 + u * u * 27, w = 9 + u * 13;
    ctx.save(); ctx.translate(50 + f * 16, 0); drawChain(ctx, [[-w, y - (1 - u) * 6], [-w * 0.4, y + 3 * u], [w * 0.1, y - 5 * (1 - u) + 1], [w * 0.5, y + 4 * u], [w, y - (1 - u) * 14]]); ctx.restore();
  }
  ctx.restore();
}
export function drawFolkRemnant(ctx: Ctx, kind: EnemyKind, burned: boolean): void {
  ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(10, 12, 20, 0.8)';
  if (kind === 'merchant') {
    ctx.save(); ctx.translate(-2, 1); ctx.scale(0.26, 0.26); if (burned) ctx.filter = 'brightness(0.3)'; hat(ctx, 0, 0); ctx.restore();
    ctx.lineWidth = 0.8; for (const [x, y] of [[8, 4], [11, 1], [-10, 5]]) { ctx.beginPath(); ctx.ellipse(x, y, 1.8, 1.1, 0, 0, TAU); ctx.fillStyle = '#ffd45a'; ctx.fill(); ctx.stroke(); }
  } else drawChain(ctx, [[-11, 3], [-5, 0], [1, 4], [6, 1], [11, 4]], 0.62, burned ? '#4b4540' : '#a9b5c9');
}

// ---- Olaylar -------------------------------------------------------------------------------
/** Tüccarın attığı şişe: elinden çıkar, döner, işaretli kareye iner */
export function fxFlaskToss(x1: number, y1: number, x2: number, y2: number, el: MagicElement, dur: number): SceneFx {
  const d = Math.sign(x2 - x1) || 1, c = (FLASK[el] ?? FLASK.fire!)[1];
  return {
    age: 0, dur, layer: 'top',
    draw: (ctx, css, ts, p, _a, t) => {
      const at = (u: number): P => { const [x, y] = css(lp(x1 + 0.5 + d * 0.24, x2 + 0.5, u), lp(y1 + 0.26, y2 + 0.52, u)); return [x, y - Math.sin(u * Math.PI) * ts * 0.62]; };
      const [sx, sy] = css(lp(x1 + 0.5, x2 + 0.5, p), lp(y1 + 0.9, y2 + 0.72, p));
      oval(ctx, sx, sy, ts * 0.13, ts * 0.05, 'rgba(3, 4, 10, 0.4)');
      for (let i = 5; i > 0; i--) { const u = p - i * 0.045; if (u <= 0) continue; const [x, y] = at(u); ctx.save(); ctx.globalAlpha *= 0.5 * (1 - i / 6); oval(ctx, x, y, ts * 0.05, ts * 0.05, c); ctx.restore(); }
      const [x, y] = at(p); ctx.save(); ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.translate(x, y); ctx.scale((ts * 1.18) / 100, (ts * 1.18) / 100); ctx.rotate(d * p * 9.4); ctx.translate(0, -6); drawFlask(ctx, el, t, 0.7); ctx.restore();
    },
  };
}
/** Şişenin ineceği yer: ortada halka daralır, alevin yalayacağı kareler soluk yanar */
export function drawFlaskAim(ctx: Ctx, px: number, py: number, ts: number, el: MagicElement, t: number, k: number, arms: Array<[number, number]>): void {
  const [c, hi] = FLASK[el] ?? FLASK.fire!, u = eo(k), pulse = 0.5 + 0.5 * Math.sin(t * 9), cx = px + ts / 2, cy = py + ts / 2;
  ctx.save(); ctx.lineCap = 'round'; ctx.globalAlpha *= c01(k * 2);
  for (const [dx, dy] of arms) { ctx.save(); ctx.globalAlpha *= 0.16 + 0.07 * pulse; ctx.fillStyle = c; ctx.fillRect(px + dx * ts + ts * 0.06, py + dy * ts + ts * 0.06, ts * 0.88, ts * 0.88); ctx.restore(); }
  ctx.save(); ctx.globalAlpha *= 0.26 + 0.1 * pulse; ctx.fillStyle = c; ctx.fillRect(px + ts * 0.04, py + ts * 0.04, ts * 0.92, ts * 0.92); ctx.restore();
  for (const [r, w, col, spin] of [[0.40 + 0.5 * (1 - u), 0.06, c, 0.8], [0.24 + 0.3 * (1 - u), 0.045, hi, -1.3]] as const) {
    ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.6, ts * w); ctx.setLineDash([ts * 0.2, ts * 0.13]); ctx.lineDashOffset = t * ts * spin;
    ctx.beginPath(); ctx.arc(cx, cy, ts * r, 0, TAU); ctx.stroke();
  }
  ctx.setLineDash([]); ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(cx, cy, ts * (0.05 + 0.02 * pulse), 0, TAU); ctx.fill();
  ctx.restore();
}
/** Zincir savruluşu: elden çıkar, gerilir, geri toplanır */
export function fxChainLash(x1: number, y1: number, x2: number, y2: number): SceneFx {
  const d = Math.sign(x2 - x1) || 1;
  return {
    age: 0, dur: 0.42, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const out = p < 0.36 ? eo(p / 0.36) : p < 0.56 ? 1 : 1 - sm((p - 0.56) / 0.44), [ax, ay] = css(x1 + 0.5 + d * 0.32, y1 + 0.46), [bx, by] = css(x2 + 0.5 - d * 0.06, y2 + 0.5), s = (ts * 1.18) / 100, wave = Math.sin(p * 13) * (1 - out) * ts * 0.5 - Math.sin(out * Math.PI) * ts * 0.3;
      const ex = lp(ax, bx, out), ey = lp(ay, by, out), nx = -(by - ay), ny = bx - ax, n = Math.hypot(nx, ny) || 1;
      ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha *= c01(p * 12) * c01((1 - p) * 8);
      drawChain(ctx, curve([ax, ay], [(ax + ex) / 2 + (nx / n) * wave * d, (ay + ey) / 2 + (ny / n) * wave * d], [ex, ey], 14), s * 1.12);
      ctx.lineWidth = 2.2 * s; oval(ctx, ex, ey, 4.4 * s, 4.4 * s, '#8d99b0', true);
      ctx.restore();
    },
  };
}

const BARS: Array<[number, number, number, number]> = [[11, -34, -0.9, 0.5], [34, -16, -1.5, 0.75], [66, 18, 1.55, 0.7], [89, 36, 1.1, 0.48]];
/** Kafes patlar: önce sağlam durur (wait), sonra çubuklar savrulup yere düşer. Arka ve ön ayrı katmanda. */
export function fxCageBurst(x: number, y: number, wait: number, front: boolean): SceneFx {
  const go = 0.62;
  return {
    age: 0, dur: wait + go, layer: front ? 'top' : 'floor',
    draw: (ctx, css, ts, _p, a, t) => {
      const [px, py] = css(x, y), u = c01((a - wait) / go), s = ts * 1.18, pre = a < wait ? sm(1 - (wait - a) / 0.12) : 0;
      unit(ctx, px - ts * 0.09, py - ts * 0.16, s, 100, () => {
        if (u <= 0) { if (!front) drawCageBase(ctx, 0); drawCage(ctx, front, Math.sin(t * 70) * 1.2 * pre); return; }
        ctx.save(); ctx.globalAlpha *= 1 - sm((u - 0.72) / 0.28);
        if (!front) {
          ctx.save(); ctx.globalAlpha *= 1 - sm(u / 0.5); drawCage(ctx, false, 0); ctx.restore();
        } else {
          BARS.forEach(([bx, vx, rot, h], i) => {
            const k = eo(u), fx = bx + vx * k, fy = 50 - Math.sin(c01(u / 0.8) * Math.PI) * 30 * h + sm(u / 0.8) * 36;
            ctx.save(); ctx.translate(fx, Math.min(88, fy)); ctx.rotate(rot * k * 1.1); const L = 40 - 12 * k;
            limb(ctx, [[0, -L], [(i % 2 ? 5 : -5) * k, 0], [0, L]], 3.4, '#8d99b0'); ctx.restore();
          });
          // Tepesi yukarı sıçrar, zinciri salınır; kilit fırlar
          ctx.save(); ctx.translate(50, 8 - Math.sin(u * Math.PI * 0.6) * 26); ctx.rotate(Math.sin(u * 7) * 0.12 * (1 - u)); poly(ctx, [[-36, 2], [36, 2], [30, -5], [-30, -5]], vg(ctx, -5, 2, '#8d99b0', '#4b5468'), 3); drawChain(ctx, [[0, -7], [0, -34]], 1.1); ctx.restore();
          ctx.save(); ctx.translate(66 + 30 * u, 70 - Math.sin(u * Math.PI) * 26 + u * 18); ctx.rotate(u * 8); poly(ctx, [[-6, -5], [6, -5], [5, 6], [-5, 6]], '#c4903a', 2.6); ctx.restore();
          for (let i = 0; i < 9; i++) { const v = c01(u * 1.5 - 0.03 * i); if (v <= 0 || v >= 1) continue; const an = rnd(4, i) * TAU, r = 16 + 40 * eo(v) * (0.5 + rnd(6, i) * 0.6); ctx.strokeStyle = `rgba(255, 226, 150, ${(1 - v).toFixed(2)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(50 + Math.cos(an) * r, 52 + Math.sin(an) * r); ctx.lineTo(50 + Math.cos(an) * (r + 6 * (1 - v)), 52 + Math.sin(an) * (r + 6 * (1 - v))); ctx.stroke(); }
        }
        ctx.restore();
      });
    },
  };
}
/** Kurtulan esir: kafes tavana çekilir, ayağa kalkar, selam verip karanlığa koşar */
export const FREE_RUN = 2.3;
export function fxPrisonerFree(x: number, y: number, face: 1 | -1, near: number): SceneFx {
  return {
    age: 0, dur: FREE_RUN, layer: 'top',
    draw: (ctx, css, ts, _p, a, t) => {
      const [px, py] = css(x, y), lift = sm((a - 0.12) / 0.75), rise = sm((a - 0.5) / 0.45), bow = Math.sin(c01((a - 1.0) / 0.55) * Math.PI), run = c01((a - 1.5) / 0.8), away = sm((run - 0.45) / 0.55), s = ts * 1.18;
      const cage = (front: boolean) => { if (lift >= 1) return; ctx.save(); ctx.translate(0, -lift * 88); ctx.globalAlpha *= 1 - sm((lift - 0.55) / 0.45); drawCage(ctx, front, a < 0.2 ? Math.sin(t * 60) * 0.7 : 0); ctx.restore(); };
      unit(ctx, px - ts * 0.09, py - ts * 0.16, s, 100, () => {
        cage(false);
        ctx.save(); ctx.globalAlpha *= 1 - away;
        const turn = sm((a - 1.42) / 0.16), dir = lp(face, -face, turn);
        ctx.translate(50 - face * 96 * run * run, 90 - Math.abs(Math.sin(run * 15)) * 3 * (run > 0 ? 1 : 0)); ctx.scale(Math.sign(dir || 1) * (0.3 + 0.7 * Math.abs(dir)), 1); ctx.rotate(bow * 0.30 + (run > 0 ? 0.12 : 0)); ctx.translate(-50, -90);
        drawPrisonerFigure(ctx, t, { ...NPC_CALM, near: near * (1 - rise), rise, bare: rise > 0.5, wp: run > 0 ? (run * 3.2) % 1 : 0 }, rise < 0.05);
        ctx.restore();
        // Bileğindeki zincir çözülüp yere düşer
        const fall = c01((a - 0.72) / 0.24);
        if (rise > 0.5) { const y = lp(66, 88, fall * fall), w = lp(9, 14, fall); ctx.save(); ctx.globalAlpha *= 1 - sm((a - 1.7) / 0.5); drawChain(ctx, [[50 + face * 12 - w, y], [50 + face * 12 - w * 0.3, y + 5 * (1 - fall) + 1.5], [50 + face * 12 + w * 0.4, y - 1], [50 + face * 12 + w, y + 1.5]]); ctx.restore(); }
        cage(true);
        for (let i = 0; i < 5; i++) { const v = c01((run - i * 0.13) / 0.4); if (v > 0 && v < 1) oval(ctx, 50 - face * (12 + 13 * i), 88 - 9 * v, 4 + 5 * v, 3 + 4 * v, `rgba(150, 150, 165, ${(0.4 * (1 - v)).toFixed(2)})`); }
      });
    },
  };
}
/** Sahte esir: gölgesi büyür, bedeni dumana döner; hayalet bunun içinden yükselir */
export function fxGhostReveal(x: number, y: number, face: 1 | -1, wait: number): SceneFx {
  const go = 0.7;
  return {
    age: 0, dur: wait + go, layer: 'top',
    draw: (ctx, css, ts, _p, a, t) => {
      const [px, py] = css(x, y), u = c01((a - wait) / go);
      unit(ctx, px - ts * 0.09, py - ts * 0.16, ts * 1.18, 100, () => {
        const v = c01(u / 0.45);
        if (v < 1) { ctx.save(); ctx.globalAlpha *= 1 - sm(v); ctx.translate(50, 90); ctx.scale(face * (1 - 0.3 * v), 1 + 0.45 * v); ctx.translate(-50 + Math.sin(t * 40) * 1.4 * v, -90); drawPrisonerFigure(ctx, t, NPC_CALM); ctx.restore(); }
        if (u > 0) for (let i = 0; i < 14; i++) { const w = c01((u - 0.03 * i) / 0.55); if (w <= 0 || w >= 1) continue; oval(ctx, 50 + (rnd(3, i) - 0.5) * 60 * (0.5 + w), 86 - 72 * eo(w) * rnd(7, i), 7 + 11 * w, 6 + 9 * w, i % 3 ? `rgba(30, 24, 52, ${(0.8 * (1 - w)).toFixed(2)})` : `rgba(122, 92, 190, ${(0.6 * (1 - w)).toFixed(2)})`); }
      });
    },
  };
}
