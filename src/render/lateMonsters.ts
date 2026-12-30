import type { DungeonFloor, EnemyKind, MagicElement } from '../core/types';
import type { BiomeMonsterPose } from './biomeMonsters';
import { drawBaldHead, drawBeltHelms } from './rarefx';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Körükçü, Mıknatıslı Örs, Gümüş Örücü, Mermer Bakire: çizimleri, ölümleri, efektleri ve örücünün ağı.
// 100×100 alan, ayaklar y=90, sağa bakar.

type Ctx = CanvasRenderingContext2D;
type P = [number, number];

/** Türe özel hâller, hepsi 0-1 ve yumuşak geçer */
export interface LateView {
  /** Körüğün şişkinliği, örsün vınlaması, örücünün ağ hazırlığı */
  charge: number;
  /** Körük patladı */
  torn: number;
  /** Örs kızgın */
  hot: number;
  /** Bakire taş */
  stone: number;
  /** Hamlenin kendisi: 1'den 0'a söner */
  act: number;
  /** Ağa takılı */
  web: number;
  /** Olayın sırası gelene kadar yeni hâl görünmez */
  wait: number;
  /** Kel Rıza */
  bald?: boolean;
  /** Savaşçı Usta: dövüş duruşu, dönüşü (-1..1) ve sopasının elden düşmesi */
  guard?: number;
  turn?: number;
  bare?: boolean;
  /** Dövüşe geçiş süresi, tüccarın elindeki şişe, zinciri uzakta */
  pace?: number;
  el?: MagicElement;
  far?: boolean;
}
export const makeLateView = (): LateView => ({ charge: 0, torn: 0, hot: 0, stone: 0, act: 0, web: 0, wait: 0 });

export function easeLate(v: LateView, want: { charge: boolean; torn: boolean; hot: boolean; stone: boolean; web: boolean; guard?: number }, dt: number): void {
  v.act = Math.max(0, v.act - dt / 0.42);
  if (v.wait > 0) { v.wait -= dt; return; }
  const go = (k: 'charge' | 'torn' | 'hot' | 'stone' | 'web', up: number, down: number) => { v[k] = c01(v[k] + (want[k] ? dt / up : -dt / down)); };
  go('charge', 0.38, 0.13);
  go('torn', 0.12, 0.3);
  go('hot', 0.5, 0.7);
  if (want.guard !== undefined) {
    v.guard = Math.min(1, (v.guard ?? 1) + dt / (v.pace ?? 0.3));
    v.turn = Math.max(-1, Math.min(1, (v.turn ?? want.guard) + want.guard * dt / 0.06));
  }
  go('stone', 0.2, 0.26);
  go('web', 0.18, 0.24);
}

/** Haritada ve kartta: geçişsiz, şu anki hâl */
export const lateStill = (e: { rare?: string; kind?: EnemyKind; passiveUntilHit?: boolean; charging?: boolean; torn?: boolean; hotTurns?: number; stoneTurns?: number; flask?: MagicElement }): LateView =>
  ({ ...makeLateView(), charge: e.charging ? 1 : 0, torn: e.torn ? 1 : 0, hot: e.hotTurns ? 1 : 0, stone: e.stoneTurns ? 1 : 0, bald: e.rare === 'kel_riza', guard: e.passiveUntilHit ? 0 : 1, el: e.flask });

const LATE = new Set<EnemyKind>(['bellows_man', 'lode_anvil', 'silver_weaver', 'marble_maiden']);
export const isLateMonster = (k: EnemyKind): boolean => LATE.has(k);

function mix(a: string, b: string, k: number): string {
  const u = c01(k), n = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return `rgb(${[0, 1, 2].map((i) => Math.round(n(a, i) + (n(b, i) - n(a, i)) * u)).join(',')})`;
}
const lp = (a: number, b: number, k: number) => a + (b - a) * k;
function vg(c: Ctx, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g;
}
function fill(c: Ctx, f: string | CanvasGradient, w = 3.4): void {
  c.fillStyle = f; c.fill();
  if (w) { c.lineWidth = w; c.stroke(); }
}
function poly(c: Ctx, pts: P[], f: string | CanvasGradient, w = 3.4): void {
  c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); fill(c, f, w);
}
function limb(c: Ctx, pts: P[], w: number, col: string, ink: string): void {
  for (const [s, lw] of [[ink, w + 4.4], [col, w]] as const) {
    c.strokeStyle = s; c.lineWidth = lw;
    c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  }
  c.strokeStyle = ink;
}

export function drawLateMonster(c: Ctx, kind: EnemyKind, t: number, p: BiomeMonsterPose, v: LateView): void {
  c.strokeStyle = p.ink;
  if (kind === 'bellows_man') drawBellowsMan(c, t, p, v);
  else if (kind === 'lode_anvil') drawAnvil(c, t, p, v);
  else if (kind === 'silver_weaver') drawWeaver(c, t, p, v);
  else drawMaiden(c, t, p, v);
}

// ---------------------------------------------------------------------------------------------
// Körükçü: göğsünde koca bir körük. Şişince körük kabarır, soluk verirken bir anda kapanır.
// ---------------------------------------------------------------------------------------------
function drawBellowsMan(c: Ctx, t: number, p: BiomeMonsterPose, v: LateView): void {
  const ink = p.ink, puff = sm(v.charge) * (1 - v.torn), breath = Math.sin(t * 2.3) * (p.sleeping ? 1.3 : 0.9), act = Math.sin(c01(v.act) * Math.PI) * v.act;
  const st = Math.sin(p.wp * TAU) * 6, sit = p.sleeping ? 9 : 0;
  // Bacaklar
  if (p.sleeping) {
    limb(c, [[44, 80], [62, 78], [76, 86]], 8, '#33302f', ink);
    limb(c, [[40, 82], [54, 84], [70, 88]], 8, '#403a37', ink);
  } else {
    limb(c, [[42, 68], [40 - st, 79], [38 - st, 87]], 8, '#33302f', ink);
    limb(c, [[57, 68], [60 + st, 79], [60 + st, 87]], 8, '#403a37', ink);
    for (const x of [40 - st, 63 + st]) { c.beginPath(); c.ellipse(x, 88, 8, 3.8, 0, 0, TAU); fill(c, '#231d1c', 3); }
  }
  c.save();
  c.translate(50, 88); c.rotate(-0.10 * puff + 0.17 * act + p.coil * 0.10); c.translate(-50, -88 + sit + breath * 0.5 + puff * 1.5);
  // Fıçı gövde ve deri önlük
  c.beginPath(); c.moveTo(33, 41); c.quadraticCurveTo(50, 34, 67, 41); c.quadraticCurveTo(76, 58, 69, 74); c.quadraticCurveTo(50, 81, 31, 74); c.quadraticCurveTo(24, 58, 33, 41); c.closePath();
  fill(c, vg(c, 36, 78, '#c9b594', '#7a6753'), 3.8);
  c.beginPath(); c.moveTo(42, 40); c.lineTo(63, 40); c.quadraticCurveTo(70, 58, 64, 76); c.quadraticCurveTo(52, 80, 39, 76); c.quadraticCurveTo(35, 58, 42, 40); c.closePath();
  fill(c, vg(c, 40, 78, '#8f5530', '#5d351c'), 2.6);
  if (v.bald) drawBeltHelms(c, Math.sin(t * 2.1) * 0.1 + st * 0.03);
  // Baş: kurumlu yüz, deri başlık, bakır gözlük
  const nod = p.sleeping ? 5 : 0;
  c.save();
  c.translate(51 + p.coil * 3, 27 + nod - puff * 1.5); c.rotate(p.sleeping ? 0.28 : -puff * 0.12 + act * 0.16);
  if (v.bald) drawBaldHead(c, puff);
  else {
  c.beginPath(); c.arc(0, 0, 13, 0, TAU); fill(c, '#b87a56', 3.6);
  c.beginPath(); c.moveTo(-13, 3); c.quadraticCurveTo(-11, 17, 2, 19); c.quadraticCurveTo(13, 17, 13, 5); c.quadraticCurveTo(5, 9, -2, 5); c.quadraticCurveTo(-8, 2, -13, 3); c.closePath(); fill(c, '#2c2626', 2.6);
  c.beginPath(); c.moveTo(-14, 1); c.quadraticCurveTo(-15, -16, 1, -16); c.quadraticCurveTo(14, -15, 14, -3); c.quadraticCurveTo(0, -7, -14, 1); c.closePath(); fill(c, vg(c, -16, 0, '#6d4326', '#472a17'), 3);
  // Şişirirken yanakları da şişer
  oval(c, 9, 5, 3 + puff * 2.4, 2.6 + puff * 2.2, '#d08a62');
  for (const x of [1.5, 9.5]) {
    c.beginPath(); c.arc(x, -2, 4.1, 0, TAU); fill(c, p.sleeping ? '#2a2522' : mix('#ffb347', '#fff0b0', puff), 2.8);
    c.strokeStyle = '#c68a3a'; c.lineWidth = 1.7; c.beginPath(); c.arc(x, -2, 4.1, 0, TAU); c.stroke(); c.strokeStyle = ink;
  }
  }
  c.restore();
  // Körük
  const open = lp(10, 27, puff) - act * 4 - v.torn * 3.5 + (p.sleeping ? breath * 1.2 : breath * 0.8), hx = 27;
  c.save();
  c.translate(49 + p.coil * 9, 59 + (p.sleeping ? 4 : 0)); c.rotate(p.coil * 0.42 + (p.sleeping ? 0.34 : v.torn * 0.28) - act * 0.05);
  const top: P = [-22, -open], bot: P = [-22, open];
  c.beginPath(); c.moveTo(hx, 0); c.lineTo(...top); c.quadraticCurveTo(-31 - puff * 7, -open * 0.45, -26 - puff * 4, 0); c.quadraticCurveTo(-31 - puff * 7, open * 0.45, ...bot); c.closePath();
  const skin = c.createLinearGradient(-28, 0, hx, 0); skin.addColorStop(0, mix('#b0432a', '#d0562c', puff)); skin.addColorStop(1, mix('#dd7440', '#ffbe62', puff));
  fill(c, skin, 3.4);
  c.lineWidth = 2; c.globalAlpha *= 0.7;
  for (const k of [-0.55, -0.18, 0.18, 0.55]) { c.beginPath(); c.moveTo(hx - 6, 0); c.quadraticCurveTo(0, open * k * 0.8, -26 - puff * 4, open * k); c.stroke(); }
  c.globalAlpha /= 0.7;
  if (v.torn > 0) {
    c.save(); c.translate(-9, -1); c.scale(v.torn, v.torn);
    poly(c, [[-9, -5], [-3, -3], [1, -8], [5, -2], [10, -3], [6, 3], [9, 7], [1, 5], [-4, 8], [-5, 2]], '#150d0b', 1.8);
    c.restore();
  }
  for (const [x, y] of [top, bot]) {
    limb(c, [[hx - 2, y > 0 ? 2 : -2], [x, y], [x - 9, y * 1.12]], 4.4, '#c99a5c', ink);
  }
  poly(c, [[hx - 4, -6], [hx + 5, -4], [hx + 17, -3], [hx + 17, 3], [hx + 5, 4], [hx - 4, 6]], vg(c, -6, 6, '#f0c465', '#9a6420'), 2.8);
  if (!p.sleeping && v.torn < 0.5) {
    const f = 3.2 + puff * 3 + Math.sin(t * 17) * 0.8;
    oval(c, hx + 19 + f * 0.4, 0, f * 1.25, f * 0.72, '#ff7a2a'); oval(c, hx + 18.5, 0, f * 0.62, f * 0.4, '#ffe08a');
  }
  // Eller kulplarda
  c.restore();
  const hand = (y: number): P => { const a = p.coil * 0.42 + v.torn * 0.28, x0 = -29; return [49 + p.coil * 9 + x0 * Math.cos(a) - y * Math.sin(a), 59 + x0 * Math.sin(a) + y * Math.cos(a)]; };
  if (!p.sleeping) {
    const a = hand(-open * 1.1), b = hand(open * 1.1);
    limb(c, [[36, 43], [21, 44 - puff * 6], a], 6.4, '#c98a62', ink);
    limb(c, [[31, 52], [16, 64 + puff * 5], b], 6.4, '#b87a56', ink);
    for (const q of [a, b]) { c.beginPath(); c.arc(q[0], q[1], 4.6, 0, TAU); fill(c, '#c98a62', 2.6); }
  }
  c.restore();
}

// ---------------------------------------------------------------------------------------------
// Mıknatıslı Örs: boynuzu at nalı mıknatıs. Vınlarken uçları arasında kıvılcım dolaşır; kızınca kor olur.
// ---------------------------------------------------------------------------------------------
function drawAnvil(c: Ctx, t: number, p: BiomeMonsterPose, v: LateView): void {
  const ink = p.ink, hot = sm(v.hot), hum = sm(v.charge) * (1 - hot), pull = v.act, sw2 = Math.sin(p.wp * TAU), jit = Math.sin(t * 70) * 1.1 * hum;
  const hi = mix('#8d98a8', '#ffb35c', hot), mid = mix('#5a6472', '#d8512a', hot), lo = mix('#2e343e', '#6e1d14', hot);
  c.save();
  c.translate(50 + jit, 88); c.rotate(p.coil * 0.24 + sw2 * 0.07 - pull * 0.16); c.translate(-50 + p.coil * 6, -88 + (p.sleeping ? 2 : 0));
  // Pençeli ayaklar
  for (const [i, x] of [[0, 28], [1, 50], [2, 72]] as const) {
    const up = p.wp > 0 ? Math.max(0, Math.sin(p.wp * TAU + i * 2.1)) * 5 : 0;
    poly(c, [[x - 7, 78], [x + 7, 78], [x + 9, 89 - up], [x + 3, 86 - up], [x, 90 - up], [x - 3, 86 - up], [x - 9, 89 - up]], lo, 3);
  }
  poly(c, [[25, 81], [75, 81], [67, 69], [33, 69]], vg(c, 69, 82, mid, lo), 3.8);
  poly(c, [[38, 70], [62, 70], [57, 55], [43, 55]], vg(c, 55, 70, mid, lo), 3.4);
  // Üst tabla ve sivri burun
  c.beginPath(); c.moveTo(14, 36); c.lineTo(74, 36); c.quadraticCurveTo(92, 37, 99, 43); c.quadraticCurveTo(88, 52, 72, 53); c.lineTo(64, 57); c.lineTo(36, 57); c.lineTo(28, 49); c.lineTo(14, 47); c.closePath();
  fill(c, vg(c, 35, 57, hi, mid), 4);
  c.strokeStyle = mix('#c6d0de', '#ffe9a6', hot); c.lineWidth = 2.2; c.beginPath(); c.moveTo(18, 39.4); c.lineTo(72, 39.4); c.quadraticCurveTo(85, 40, 92, 42.5); c.stroke(); c.strokeStyle = ink;
  // Yüz: öfkeli iki yarık ve gövdedeki çatlak ağız
  if (p.sleeping) { c.lineWidth = 2.6; c.beginPath(); c.moveTo(46, 48); c.lineTo(54, 49); c.moveTo(61, 49); c.lineTo(69, 48); c.stroke(); }
  else {
    const eye = mix(hum > 0.02 ? '#d6f6ff' : '#7fd0ff', '#fff3b8', hot);
    poly(c, [[44, 44], [54, 48], [53, 51], [45, 49]], eye, 2); poly(c, [[71, 44], [61, 48], [62, 51], [70, 49]], eye, 2);
    c.lineWidth = 2.4; c.beginPath(); c.moveTo(43, 63); c.lineTo(47, 61); c.lineTo(50, 64); c.lineTo(54, 61); c.lineTo(58, 63.5); c.stroke();
  }
  // Gövdeye yapışmış çiviler: kızınca düşer
  c.save(); c.globalAlpha *= 1 - hot;
  for (let i = 0; i < 7; i++) {
    const x = 20 + rnd(3, i) * 52, y = 50 + rnd(5, i) * 26 + hot * 24, a = rnd(7, i) * TAU + (hum + pull) * Math.sin(t * 38 + i) * 0.35;
    c.lineWidth = 3.4; c.strokeStyle = ink; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 8, y + Math.sin(a) * 8); c.stroke();
    c.lineWidth = 1.6; c.strokeStyle = '#c9b18c'; c.stroke();
  }
  c.restore();
  c.strokeStyle = ink;
  // Nal mıknatıs: uçları yukarı
  const mx = 40, my = 27, open = lp(0, 0.42, hot);
  const arm = (s: 1 | -1): P[] => [[mx, my + 8], [mx + s * 8, my + 6], [mx + s * 13, my - 3], [mx + s * (13 + open * 13), my - 19 + open * 9]];
  poly(c, [[mx - 8, 37], [mx + 8, 37], [mx + 6, 29], [mx - 6, 29]], lo, 3);
  for (const s of [-1, 1] as const) limb(c, arm(s), 8, mix('#c83232', '#7d2a20', hot), ink);
  for (const s of [-1, 1] as const) { const a = arm(s); limb(c, [[lp(a[2][0], a[3][0], 0.62), lp(a[2][1], a[3][1], 0.62)], a[3]], 8, mix('#e8edf5', '#b9705a', hot), ink); }
  if (hum + pull > 0.02) {
    const k = Math.max(hum, pull);
    c.strokeStyle = '#bfefff'; c.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const u = (t * 2.6 + i / 3) % 1;
      c.globalAlpha = k * Math.sin(u * Math.PI) * 0.95;
      c.beginPath(); c.moveTo(mx - 13, my - 19); c.quadraticCurveTo(mx + Math.sin(t * 40 + i) * 3, my - 24 - (1 - u) * 15, mx + 13, my - 19); c.stroke();
    }
    c.globalAlpha = 1;
  }
  c.restore();
  if (hot > 0.02) for (let i = 0; i < 4; i++) {
    const u = (t * 0.6 + i * 0.25) % 1;
    c.fillStyle = `rgba(255, ${150 + i * 20}, 80, ${(hot * (1 - u) * 0.85).toFixed(2)})`;
    c.fillRect(26 + i * 15 + Math.sin(u * 6 + i) * 3, 36 - u * 26, 2.6, 2.6);
  }
}

// ---------------------------------------------------------------------------------------------
// Gümüş Örücü: tüylü, ay işaretli örümcek. Ağ atmadan önce iki ön bacağını kaldırıp ipeği yumak yapar.
// ---------------------------------------------------------------------------------------------
function drawWeaver(c: Ctx, t: number, p: BiomeMonsterPose, v: LateView): void {
  const ink = p.ink, wind = sm(v.charge), cast = Math.sin(c01(v.act) * Math.PI), low = p.sleeping ? 17 : 0, by = Math.sin(t * 2.7) * 1.2 + low, fx = p.coil * 9 - wind * 3 + cast * 5;
  const leg = (x0: number, foot: number, back: boolean, i: number) => {
    const ph = p.wp > 0 ? Math.sin(p.wp * TAU + (i % 2) * Math.PI) : 0, out = foot - 50, fold = p.sleeping ? 0.62 : 1;
    const fX = 50 + out * fold + ph * 5, fY = 89 - Math.max(0, ph) * 6 - (back ? 4 : 0);
    const knee: P = [lp(x0 + fx, fX, 0.72), lp(back ? 33 : 40, 58, p.sleeping ? 1 : 0) + by * 0.6 - Math.abs(ph) * 2];
    limb(c, [[x0 + fx, 63 + by], knee, [fX, fY]], back ? 2.4 : 3.2, back ? '#5b6486' : '#c3cbe0', ink);
  };
  // İpek ipi arkasında sürünür
  if (!p.sleeping) { c.strokeStyle = 'rgba(226, 236, 255, 0.65)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(14 + fx, 58 + by); c.quadraticCurveTo(5, 66, 1, 87); c.stroke(); c.strokeStyle = ink; }
  ([[46, 15], [48, 34], [56, 70], [58, 88]] as const).forEach(([a, b], i) => leg(a, b, true, i));
  const near = [[46, 4], [50, 25]] as const;
  if (!p.sleeping) near.forEach(([a, b], i) => leg(a, b, false, i + 1));
  // Karın
  c.save(); c.translate(34 + fx, 57 + by); c.rotate(-0.2 - wind * 0.18);
  c.beginPath();
  for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU, r = i % 2 ? 1 : 1.09; c.lineTo(Math.cos(a) * 23 * r, Math.sin(a) * 18.5 * r); }
  c.closePath(); fill(c, vg(c, -19, 19, '#ffffff', '#7480a8'), 3.6);
  c.fillStyle = '#34407a'; c.beginPath(); c.arc(-1, -1, 11, TAU * 0.12, TAU * 0.88); c.arc(4.4, -1, 8.6, TAU * 0.84, TAU * 0.16, true); c.closePath(); c.fill();
  c.restore();
  if (p.sleeping) near.forEach(([a, b], i) => leg(a, b, false, i + 1)); // bacaklarını önüne toplar
  if (wind + cast < 0.05) ([[58, 80], [62, 97]] as const).forEach(([a, b], i) => leg(a, b, false, i + 1));
  // Baş ve gözler
  c.save(); c.translate(62 + fx + Math.max(0, p.coil) * 5, 62 + by); c.rotate(p.coil * 0.24 - wind * 0.2);
  for (const [y, a] of [[7, 0.2], [9, 0.55]]) { c.save(); c.translate(8, y); c.rotate(a - Math.max(0, -p.coil) * 0.7); c.beginPath(); c.moveTo(-2, -2); c.quadraticCurveTo(7, 0, 4, 10); c.quadraticCurveTo(1, 4, -3, 2); c.closePath(); fill(c, '#2b3252', 2.2); c.restore(); }
  c.beginPath(); c.ellipse(0, 0, 12.5, 11, 0, 0, TAU); fill(c, vg(c, -11, 11, '#e4eaf8', '#8f99ba'), 3.4);
  if (p.sleeping) { c.lineWidth = 2; c.beginPath(); c.arc(2, 0, 3, 0.2, 2.9); c.moveTo(12, 0); c.arc(9, 0, 3, 0.2, 2.9); c.stroke(); }
  else for (const [x, y, r] of [[1.5, -1, 3.6], [8.6, -0.6, 3.2], [-3, -6, 1.9], [5.5, -7, 1.9]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); fill(c, mix('#7ae6ff', '#f2fdff', wind), 2); }
  c.restore();
  if (wind + cast > 0.05) {
    // Ön bacaklar: yumağı sarar, atınca öne savrulur
    const k = Math.max(wind, cast), out = cast * 12, spin = Math.sin(t * 15) * 2.4 * wind;
    limb(c, [[58 + fx, 60 + by], [lp(70, 78, k) + out, lp(40, 34, k)], [lp(70, 80, k) + out, lp(88, 19 + spin, k)]], 3.8, '#c3cbe0', ink);
    limb(c, [[62 + fx, 62 + by], [lp(78, 92, k) + out * 0.4, lp(44, 44, k)], [lp(90, 90, k) + out, lp(88, 27 - spin, k)]], 3.8, '#dfe5f3', ink);
    if (wind > 0.05 && cast < 0.05) {
      const r = 7.5 * wind;
      c.beginPath(); c.arc(85, 22, r, 0, TAU); fill(c, '#eef3ff', 2.4);
      c.strokeStyle = '#9fb0da'; c.lineWidth = 1.4; for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(85, 22, r * 0.85, r * 0.34, t * 6 + i * 1.05, 0, TAU); c.stroke(); }
      c.strokeStyle = ink;
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Mermer Bakire: bakılırken yüzünü elleriyle kapatmış heykel. Bakış dönünce kolları açılır, gözleri yanar.
// ---------------------------------------------------------------------------------------------
function drawMaiden(c: Ctx, t: number, p: BiomeMonsterPose, v: LateView): void {
  const ink = p.ink, s = p.sleeping ? 1 : sm(v.stone), live = 1 - s, sway = Math.sin(t * 2.1) * 2 * live, up = Math.max(0, p.coil), back = Math.max(0, -p.coil);
  const hi = mix('#dfe8ff', '#fbf8f0', s), lo = mix('#6f7ba6', '#a4a6b0', s), fold = mix('#5a668f', '#8d909c', s);
  c.save();
  c.translate(50, 90); c.rotate(live * 0.07 + p.coil * 0.13 + Math.sin(p.wp * Math.PI) * 0.12); c.translate(-50, -90);
  // Arkaya savrulan duvak
  c.beginPath(); c.moveTo(48, 11); c.quadraticCurveTo(28, 14, 30, 38); c.quadraticCurveTo(27 - live * 9 - sway, 58, 22 - live * 10 - sway * 1.6, 78); c.lineTo(42, 72); c.lineTo(58, 34); c.closePath(); fill(c, vg(c, 10, 80, mix('#b9c6ea', '#e2dfd8', s), mix('#5a668f', '#92949e', s)), 3.2);
  // Etek ve gövde
  c.beginPath(); c.moveTo(37, 39); c.quadraticCurveTo(50, 34, 63, 39); c.quadraticCurveTo(61, 50, 59, 56); c.quadraticCurveTo(66, 74, 76 + sway * 0.5, 90); c.quadraticCurveTo(63, 86, 51, 90); c.quadraticCurveTo(38, 86, 25 + sway * 0.8, 90); c.quadraticCurveTo(35, 72, 41, 56); c.quadraticCurveTo(38, 48, 37, 39); c.closePath();
  fill(c, vg(c, 36, 90, hi, lo), 3.8);
  c.strokeStyle = fold; c.lineWidth = 2.2;
  c.beginPath(); c.moveTo(45, 58); c.quadraticCurveTo(41, 74, 35, 86); c.moveTo(51, 58); c.quadraticCurveTo(52, 74, 50, 87); c.moveTo(56, 58); c.quadraticCurveTo(62, 74, 66, 86); c.stroke();
  c.lineWidth = 3; c.beginPath(); c.moveTo(41, 56); c.quadraticCurveTo(50, 60, 59, 56); c.stroke();
  // Mermer damarları ve çatlak
  c.lineWidth = 1.4; c.globalAlpha *= 0.8; c.beginPath(); c.moveTo(58, 42); c.lineTo(54, 47); c.lineTo(56, 52); c.moveTo(40, 66); c.lineTo(46, 71); c.lineTo(44, 78); c.stroke(); c.globalAlpha /= 0.8;
  c.strokeStyle = ink;
  // Baş
  const hx = 51 + live * 3 + p.coil * 3, hy = 25 + s * 2.5 + (p.sleeping ? 2 : 0);
  c.beginPath(); c.ellipse(hx, hy, 11, 13, 0, 0, TAU); fill(c, vg(c, hy - 13, hy + 13, hi, lo), 3.4);
  if (live > 0.02) {
    c.save(); c.globalAlpha *= live;
    oval(c, hx + 2.5, hy + 1.5, 7.6, 9.6, '#10142a');
    const g = 0.8 + 0.2 * Math.sin(t * 9);
    for (const x of [-1, 6]) { oval(c, hx + x, hy, 2.5, 1.9 * g, '#ffd97a'); oval(c, hx + x, hy, 1.2, 0.9, '#fffbe6'); }
    c.strokeStyle = '#ffd97a'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(hx - 1, hy + 6 + up * 2); c.lineTo(hx + 2, hy + 7.4 + up * 3); c.lineTo(hx + 6, hy + 6 + up * 2); c.stroke();
    c.restore();
  }
  // Duvağın ön kıvrımı
  c.beginPath(); c.moveTo(hx - 12, hy + 7); c.quadraticCurveTo(hx - 15, hy - 16, hx + 1, hy - 15); c.quadraticCurveTo(hx + 13, hy - 14, hx + 11, hy - 3); c.quadraticCurveTo(hx + 3, hy - 9, hx - 5, hy - 4); c.quadraticCurveTo(hx - 9, hy + 1, hx - 12, hy + 7); c.closePath(); fill(c, vg(c, hy - 15, hy + 7, hi, mix('#8f9cc6', '#bdbcbc', s)), 3);
  // Kollar: taşken yüzün önünde kenetli, canlıyken uzanmış
  const at = (a: P, b: P): P => [lp(b[0], a[0], s), lp(b[1], a[1], s)], reach = up * 9 - back * 13, drop = up * 12 - back * 16;
  const arm = (sh: P, el: P, ha: P, el2: P, ha2: P, col: string) => {
    const e = at(el, [el2[0] + reach * 0.5, el2[1] + drop * 0.4]), h = at(ha, [ha2[0] + reach, ha2[1] + drop]);
    limb(c, [sh, e, h], 5.8, col, ink);
    c.save(); c.translate(...h); c.rotate(lp(Math.atan2(h[1] - e[1], h[0] - e[0]), -1.35, s));
    for (const a of [-0.42, 0, 0.42]) limb(c, [[0, 0], [lp(9, 5.5, s) * Math.cos(a), lp(9, 5.5, s) * Math.sin(a)]], 2.2, col, ink);
    c.restore();
  };
  arm([40, 43], [35, 55], [46, 32 + (p.sleeping ? 3 : 0)], [58, 41 + sway * 0.4], [77, 34 + sway], mix('#b4c1e6', '#dcd9d2', s));
  arm([61, 43], [66, 56], [58, 33 + (p.sleeping ? 3 : 0)], [72, 53], [87, 48 - sway], hi);
  c.restore();
}

// ---------------------------------------------------------------------------------------------
// Ölümler ve kalan izler
// ---------------------------------------------------------------------------------------------
const REST: BiomeMonsterPose = { wp: 0, coil: 0, atk: 0, cast: 0, sleeping: false, poised: false, soaked: false, shell: false, ink: '#0a0b12' };

export function drawLateDeath(c: Ctx, kind: EnemyKind, p: number, facing: 1 | -1, bald = false): void {
  const fade = p > 0.74 ? 1 - (p - 0.74) / 0.26 : 1;
  const body = (v: Partial<LateView>, pose: Partial<BiomeMonsterPose> = {}) => { c.save(); if (facing === -1) { c.translate(100, 0); c.scale(-1, 1); } c.lineJoin = c.lineCap = 'round'; drawLateMonster(c, kind, p * 1.2, { ...REST, ...pose }, { ...makeLateView(), bald, ...v }); c.restore(); };
  c.save();
  c.lineJoin = c.lineCap = 'round';
  if (kind === 'bellows_man') {
    // Körük son bir kez söner, adam sırtüstü devrilir
    const sag = eo(p / 0.3), fall = sm((p - 0.16) / 0.4), hop = p > 0.56 ? Math.sin(c01((p - 0.56) / 0.16) * Math.PI) * 3 : 0;
    c.save(); c.globalAlpha = fade; c.translate(50 - facing * fall * 12, 89 - hop); c.rotate(-facing * fall * 1.42); c.scale(1, 1 - fall * 0.16); c.translate(-50, -89);
    body({ charge: 0.6 * (1 - sag), torn: sag });
    c.restore();
    for (let i = 0; i < 7; i++) { const u = c01(p * 1.5 - i * 0.07); if (u <= 0 || u >= 1) continue; oval(c, 50 + facing * (30 + u * 16) + Math.sin(i * 2.4) * 6, 58 - u * 26 - i, 3 + u * 6, 2.6 + u * 5, `rgba(92, 84, 82, ${(0.5 * (1 - u)).toFixed(2)})`); }
  } else if (kind === 'lode_anvil') {
    // Burnunun üstüne çakılır; mıknatıs kopar, çiviler dökülür
    const tip = eo(p / 0.3), drop = p > 0.3 ? Math.sin(c01((p - 0.3) / 0.14) * Math.PI) * 4 : 0;
    c.save(); c.globalAlpha = fade; c.translate(50 + facing * tip * 9, 88 - drop); c.rotate(facing * tip * 0.95); c.translate(-50, -88 + tip * 10); body({ hot: 0 }); c.restore();
    for (let i = 0; i < 11; i++) {
      const u = c01((p - 0.28) / 0.5), a = -0.4 - rnd(9, i) * 2.4, d = u * (16 + rnd(4, i) * 26), x = 50 + facing * 14 + Math.cos(a) * d, y = Math.min(90, 64 + Math.sin(a) * d + u * u * 46);
      if (u <= 0) break;
      c.globalAlpha = fade; c.strokeStyle = INK; c.lineWidth = 3.6; const r = rnd(6, i) * 6 + u * 9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(r) * 7, y + Math.sin(r) * 4); c.stroke(); c.strokeStyle = '#c9b18c'; c.lineWidth = 1.7; c.stroke();
    }
  } else if (kind === 'silver_weaver') {
    // Sırtüstü döner, bacakları içine kıvrılır
    const up = Math.sin(c01(p / 0.34) * Math.PI) * 16, turn = sm(p / 0.34), curl = sm((p - 0.3) / 0.36);
    c.save(); c.globalAlpha = fade; c.translate(50, 70 - up + turn * 6); c.rotate(-facing * turn * Math.PI); c.scale(1 - curl * 0.14, 1 - curl * 0.1); c.translate(-50, -66); body({}, { sleeping: curl > 0.5, wp: curl < 0.5 ? (p * 5) % 1 : 0 }); c.restore();
  } else {
    // Taşa döner, çatlar, dilim dilim yere yığılır
    const set = sm(p / 0.18), crack = c01((p - 0.1) / 0.18), go = c01((p - 0.28) / 0.6);
    const cuts = [0, 24, 42, 58, 74, 102];
    for (let i = 0; i < 5; i++) {
      const u = c01((go - (4 - i) * 0.07) / 0.6), fallY = Math.min(90 - (cuts[i] + cuts[i + 1]) / 2 - 4 + (4 - i), u * u * 84);
      c.save(); c.globalAlpha = fade; c.translate((rnd(2, i) - 0.5) * 34 * u, fallY); c.translate(50, (cuts[i] + cuts[i + 1]) / 2); c.rotate((rnd(8, i) - 0.5) * 1.5 * u); c.translate(-50, -(cuts[i] + cuts[i + 1]) / 2);
      c.beginPath(); c.moveTo(-20, cuts[i] + 4); c.lineTo(40, cuts[i] - 2); c.lineTo(58, cuts[i] + 5); c.lineTo(120, cuts[i]); c.lineTo(120, cuts[i + 1]); c.lineTo(58, cuts[i + 1] + 5); c.lineTo(40, cuts[i + 1] - 2); c.lineTo(-20, cuts[i + 1] + 4); c.closePath(); c.clip();
      body({ stone: set }); c.restore();
    }
    if (go <= 0) { c.strokeStyle = '#4a4d59'; c.lineWidth = 2.2; for (const y of cuts.slice(1, 5)) { c.beginPath(); c.moveTo(34, y + 2); c.lineTo(34 + 14 * crack, y - 2 * crack); c.lineTo(34 + 32 * crack, y + 4 * crack); c.stroke(); } }
    else for (let i = 0; i < 9; i++) { const u = c01(go * 1.3 - i * 0.04); oval(c, 50 + (rnd(5, i) - 0.5) * (30 + u * 52), 88 - Math.sin(u * Math.PI) * 9, 4 + u * 6, 3 + u * 3, `rgba(214, 212, 206, ${(0.5 * (1 - u)).toFixed(2)})`); }
  }
  c.restore();
}

/** Karenin ortasına göre çizilir */
export function drawLateRemnant(c: Ctx, kind: EnemyKind, burned: boolean): void {
  c.lineJoin = 'round'; c.strokeStyle = '#15121a'; c.lineWidth = 1.3;
  if (kind === 'bellows_man') {
    c.fillStyle = burned ? '#1f1816' : '#7a3a20'; c.beginPath(); c.moveTo(-12, 4); c.quadraticCurveTo(-8, -4, 1, -1); c.lineTo(5, 3); c.quadraticCurveTo(-2, 8, -12, 4); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = '#d9a645'; c.beginPath(); c.moveTo(7, 1); c.lineTo(14, 3); c.lineTo(13, 6); c.lineTo(6, 5); c.closePath(); c.fill(); c.stroke();
  } else if (kind === 'lode_anvil') {
    c.lineCap = 'round';
    for (const [s, w] of [['#15121a', 6], ['#b03030', 3.4]] as const) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); c.arc(-4, 3, 6, 0.3, 3.6); c.stroke(); }
    c.strokeStyle = '#a8957a'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(6, 0); c.lineTo(11, 2); c.moveTo(8, 6); c.lineTo(12, 4); c.moveTo(-1, 9); c.lineTo(4, 8); c.stroke();
  } else if (kind === 'silver_weaver') {
    c.fillStyle = burned ? '#2a2526' : '#9aa4c4'; c.beginPath(); c.ellipse(0, 4, 8, 4.6, 0, 0, TAU); c.fill(); c.stroke();
    c.lineWidth = 1.7; c.beginPath(); for (const x of [-7, -3, 3, 7]) { c.moveTo(x * 0.7, 2); c.quadraticCurveTo(x * 1.5, -7, x * 0.5, -5); } c.stroke();
  } else {
    c.fillStyle = '#dcdad4';
    for (const [x, y, r] of [[-9, 4, 4.6], [-1, 6, 3.6], [9, 3, 5]]) { c.beginPath(); c.moveTo(x - r, y + r * 0.5); c.lineTo(x - r * 0.4, y - r * 0.7); c.lineTo(x + r * 0.7, y - r * 0.4); c.lineTo(x + r, y + r * 0.5); c.closePath(); c.fill(); c.stroke(); }
    c.beginPath(); c.ellipse(1, -1, 3, 4, 0.7, 0, TAU); c.fill(); c.stroke();
  }
}

// ---------------------------------------------------------------------------------------------
// Örücünün ağı: yerdeki ağ, bacağa dolanan ağ
// ---------------------------------------------------------------------------------------------
/** Karenin sol üstü (x, y). k: 0 yok, 1 gergin */
export function drawWeb(c: Ctx, x: number, y: number, s: number, seed: number, k: number, t: number): void {
  if (k <= 0.01) return;
  const n = 7, cx = x + s * (0.5 + (rnd(seed, 1) - 0.5) * 0.14), cy = y + s * (0.52 + (rnd(seed, 2) - 0.5) * 0.12), e = eo(k);
  const pts: P[] = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + rnd(seed, 3) * 1.2, r = s * (0.44 + rnd(seed, 10 + i) * 0.14) * e; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.94]); }
  const wob = Math.sin(t * 1.6 + seed) * s * 0.008;
  const trace = () => {
    c.beginPath();
    for (const [px, py] of pts) { c.moveTo(cx, cy); c.lineTo(px, py); }
    for (const u of [0.32, 0.6, 0.86]) for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n], ax = lp(cx, a[0], u), ay = lp(cy, a[1], u), bx = lp(cx, b[0], u), byy = lp(cy, b[1], u), mx = lp((ax + bx) / 2, cx, 0.17) + wob, my = lp((ay + byy) / 2, cy, 0.17) + wob;
      c.moveTo(ax, ay); c.quadraticCurveTo(mx, my, bx, byy);
    }
    c.stroke();
  };
  c.save(); c.lineCap = 'round'; c.globalAlpha *= c01(k * 1.6);
  c.strokeStyle = 'rgba(12, 16, 34, 0.55)'; c.lineWidth = Math.max(2, s * 0.055); trace();
  c.strokeStyle = 'rgba(226, 236, 255, 0.92)'; c.lineWidth = Math.max(1, s * 0.024); trace();
  // Çiy taneleri ipin üstünde parlar
  for (let i = 0; i < 4; i++) { const q = pts[(i * 2) % n], u = 0.45 + rnd(seed, 20 + i) * 0.4, g = 0.55 + 0.45 * Math.sin(t * 2 + i * 1.8 + seed); oval(c, lp(cx, q[0], u), lp(cy, q[1], u), s * 0.022 * (0.7 + g * 0.6), s * 0.022 * (0.7 + g * 0.6), `rgba(255, 255, 255, ${(0.55 + 0.45 * g).toFixed(2)})`); }
  c.restore();
}

/** Ağa dolanmış bacaklar (varlığın sol üstü) */
export function drawWebWrap(c: Ctx, x: number, y: number, s: number, k: number, t: number): void {
  if (k <= 0.01) return;
  c.save(); c.lineCap = 'round'; c.globalAlpha *= c01(k * 1.4);
  const e = eo(k), pull = Math.sin(t * 9) * s * 0.008;
  const lines: Array<[P, P, P]> = [
    [[0.12, 0.94], [0.45, 0.66], [0.84, 0.80]], [[0.88, 0.95], [0.52, 0.62], [0.20, 0.74]], [[0.18, 0.62], [0.52, 0.80], [0.80, 0.60]], [[0.08, 0.84], [0.50, 0.98], [0.93, 0.86]],
    [[0.26, 0.92], [0.40, 0.72], [0.34, 0.54]], [[0.74, 0.93], [0.60, 0.74], [0.68, 0.52]],
  ];
  for (const [col, w] of [['rgba(12, 16, 34, 0.55)', 0.05], ['rgba(232, 240, 255, 0.94)', 0.024]] as const) {
    c.strokeStyle = col; c.lineWidth = Math.max(1.2, s * w);
    c.beginPath();
    for (const [a, m, b] of lines) { const f = (p: P): P => [x + s * lp(0.5, p[0], e), y + s * lp(0.86, p[1], e) + pull]; c.moveTo(...f(a)); c.quadraticCurveTo(...f(m), ...f(b)); }
    c.stroke();
  }
  c.restore();
}

/** Yerdeki ağların geliş ve gidişi */
export class WebLayer {
  private view = new Map<string, { x: number; y: number; k: number; wait: number; snap?: boolean }>();
  private late = new Map<string, number>();

  reset(): void { this.view.clear(); this.late.clear(); }

  /** Yeni ağ, ipek yere varınca açılır. */
  hold(tiles: Array<{ x: number; y: number }>, delay: number): void { for (const q of tiles) this.late.set(`${q.x},${q.y}`, delay); }
  /** Kalkan ağ, olayın sırası gelene kadar yerinde durur. */
  linger(tiles: Array<{ x: number; y: number }>, delay: number, snap = false): void { for (const q of tiles) { const v = this.view.get(`${q.x},${q.y}`); if (v) { v.wait = delay; v.snap = snap; } } }

  step(f: DungeonFloor, dt: number, fresh: boolean): void {
    const now = new Set<string>();
    for (const w of f.webs ?? []) {
      const key = `${w.x},${w.y}`;
      now.add(key);
      if (!this.view.has(key)) this.view.set(key, { x: w.x, y: w.y, k: fresh ? 1 : 0, wait: fresh ? 0 : this.late.get(key) ?? 0 });
    }
    this.late.clear();
    for (const [key, v] of this.view) {
      if (v.wait > 0) { v.wait -= dt; continue; }
      if (v.snap && !now.has(key)) { this.view.delete(key); continue; } // gerisini kendi efekti çizer
      v.snap = undefined;
      v.k = c01(v.k + (now.has(key) ? dt / 0.3 : -dt / 0.22));
      if (v.k <= 0 && !now.has(key)) this.view.delete(key);
    }
  }

  draw(c: Ctx, css: (x: number, y: number) => [number, number], ts: number, t: number, seen: (x: number, y: number) => boolean): void {
    for (const v of this.view.values()) {
      if (!seen(v.x, v.y)) continue;
      const [x, y] = css(v.x, v.y);
      drawWeb(c, x, y, ts, v.x * 7.3 + v.y * 3.1, v.k, t);
    }
  }
}

// ---------------------------------------------------------------------------------------------
// Hamle efektleri
// ---------------------------------------------------------------------------------------------
/** Körüğün soluğu: ağızdan çıkan sıcak hava dilleri kareler boyunca akıp dağılır. */
export function fxGust(x: number, y: number, dx: number, dy: number, len: number): SceneFx {
  const a = Math.atan2(dy, dx), L = Math.max(1, len) * Math.hypot(dx, dy), nx = -Math.sin(a), ny = Math.cos(a), seed = x * 3.3 + y;
  return {
    age: 0, dur: 0.62, layer: 'top',
    draw: (c, css, ts, p) => {
      c.save(); c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const off = (rnd(seed, i) - 0.5), st = rnd(seed, 20 + i) * 0.22, u = c01((p - st) / 0.66);
        if (u <= 0 || u >= 1) continue;
        const head = eo(u) * L, tail = Math.max(0, head - L * 0.42 * (1 - u * 0.5)), wide = (d: number) => off * (0.25 + (d / L) * 1.15);
        const at = (d: number, w: number): P => css(x + 0.5 + Math.cos(a) * (0.45 + d) + nx * w, y + 0.55 + Math.sin(a) * (0.45 + d) + ny * w);
        const A = at(tail, wide(tail)), M = at((head + tail) / 2, wide((head + tail) / 2) + Math.sin(u * 9 + i) * 0.10), B = at(head, wide(head));
        const hot = i % 3 !== 2, al = Math.sin(u * Math.PI);
        c.lineWidth = ts * (hot ? 0.13 : 0.085) * (0.6 + 0.5 * u);
        c.strokeStyle = hot ? `rgba(255, ${Math.round(150 - u * 70)}, 52, ${(al * 0.62).toFixed(2)})` : `rgba(222, 208, 196, ${(al * 0.5).toFixed(2)})`;
        c.beginPath(); c.moveTo(...A); c.quadraticCurveTo(...M, ...B); c.stroke();
        if (hot) { c.lineWidth *= 0.4; c.strokeStyle = `rgba(255, 232, 160, ${(al * 0.8).toFixed(2)})`; c.stroke(); }
      }
      for (let i = 0; i < 12; i++) {
        const u = c01((p - rnd(seed, 40 + i) * 0.3) / 0.7); if (u <= 0 || u >= 1) continue;
        const d = eo(u) * L * (0.5 + rnd(seed, 60 + i) * 0.6), w = (rnd(seed, 80 + i) - 0.5) * (0.3 + d * 0.3), [px, py] = css(x + 0.5 + Math.cos(a) * (0.4 + d) + nx * w, y + 0.5 + Math.sin(a) * (0.4 + d) + ny * w - u * 0.18), r = ts * 0.026 * (1 - u * 0.6);
        oval(c, px, py, r, r, i % 2 ? '#ffd27a' : '#ff8a3a');
      }
      c.restore();
    },
  };
}

/** Körük patlar: deri parçaları savrulur, kendi alevi içinde kalır. */
export function fxBellowsBurst(x: number, y: number): SceneFx {
  const seed = x * 5.1 + y * 2.3;
  return {
    age: 0, dur: 0.78, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.56);
      c.save(); c.lineJoin = 'round';
      for (let i = 0; i < 7; i++) { const a = rnd(seed, i) * TAU, d = ts * eo(p) * (0.2 + rnd(seed, 10 + i) * 0.55), r = ts * (0.10 + 0.16 * eo(p)); oval(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.7 - p * ts * 0.3, r, r * 0.86, `rgba(${i % 2 ? '74, 62, 58' : '214, 104, 44'}, ${(0.6 * (1 - p)).toFixed(2)})`); }
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI * (0.05 + 0.9 * rnd(seed, 30 + i)), sp = 0.5 + rnd(seed, 40 + i) * 0.7, px = cx + Math.cos(a) * sp * ts * eo(p) * 1.1, py = cy + Math.sin(a) * sp * ts * p * 1.5 + p * p * ts * 1.25;
        c.save(); c.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1; c.translate(px, py); c.rotate(p * 9 * (i % 2 ? 1 : -1) + i); c.scale(ts / 100, ts / 100);
        c.beginPath(); c.moveTo(-9, -4); c.lineTo(3, -8); c.lineTo(10, 1); c.lineTo(-1, 8); c.closePath(); c.fillStyle = i % 2 ? '#a8502a' : '#7a3a20'; c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.restore();
      }
      c.restore();
    },
  };
}

/** Çekim: kahramandan örse doğru bükülen çizgiler ve üstlerinde akan demir tozu. */
export function fxMagnetPull(fx: number, fy: number, x: number, y: number, dur = 0.55): SceneFx {
  return {
    age: 0, dur, layer: 'top',
    draw: (c, css, ts, p, _age, t) => {
      const [ax, ay] = css(fx + 0.5, fy + 0.5), [bx, by] = css(x + 0.5, y + 0.4), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, k = Math.sin(c01(p) * Math.PI);
      c.save(); c.lineCap = 'round';
      for (let i = -2; i <= 2; i++) {
        const w = i * ts * 0.26, mx = (ax + bx) / 2 + nx * w * 1.7, my = (ay + by) / 2 + ny * w * 1.7;
        c.strokeStyle = `rgba(150, 214, 255, ${(0.42 * k).toFixed(2)})`; c.lineWidth = ts * 0.032;
        c.beginPath(); c.moveTo(ax + nx * w * 0.5, ay + ny * w * 0.5); c.quadraticCurveTo(mx, my, bx + nx * w * 0.22, by + ny * w * 0.22); c.stroke();
        for (let j = 0; j < 3; j++) {
          const u = (t * 2.2 + j / 3 + i * 0.17) % 1, v = 1 - u, px = v * v * (ax + nx * w * 0.5) + 2 * u * v * mx + u * u * bx, py = v * v * (ay + ny * w * 0.5) + 2 * u * v * my + u * u * by;
          c.strokeStyle = `rgba(220, 232, 246, ${(0.95 * k).toFixed(2)})`; c.lineWidth = ts * 0.036;
          c.beginPath(); c.moveTo(px, py); c.lineTo(px + (dx / L) * ts * 0.11, py + (dy / L) * ts * 0.11); c.stroke();
        }
      }
      c.restore();
    },
  };
}

/** Mıknatıs ölür: tutunan çiviler dökülür, gövdeden buhar çıkar. */
export function fxMagnetDead(x: number, y: number): SceneFx {
  const seed = x * 2.9 + y * 7.1;
  return {
    age: 0, dur: 0.72, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.6);
      c.save(); c.lineCap = 'round';
      for (let i = 0; i < 9; i++) {
        const o = (rnd(seed, i) - 0.5) * ts * (0.5 + 0.5 * p), px = cx + o, py = Math.min(cy + ts * 0.3, cy - ts * 0.2 + p * p * ts * 1.4 - Math.sin(p * Math.PI) * ts * 0.1), a = rnd(seed, 10 + i) * 6 + p * 7;
        c.globalAlpha = p > 0.75 ? (1 - p) / 0.25 : 1; c.strokeStyle = INK; c.lineWidth = ts * 0.05; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * ts * 0.09, py + Math.sin(a) * ts * 0.09); c.stroke(); c.strokeStyle = '#d6bd94'; c.lineWidth = ts * 0.024; c.stroke();
      }
      c.globalAlpha = 1;
      for (let i = 0; i < 5; i++) { const u = c01(p * 1.3 - i * 0.07), r = ts * (0.06 + 0.13 * u); if (u > 0 && u < 1) oval(c, cx + (i - 2) * ts * 0.14, cy - ts * (0.1 + 0.6 * u), r, r, `rgba(232, 214, 204, ${(0.4 * (1 - u)).toFixed(2)})`); }
      c.restore();
    },
  };
}

/** Havadaki metal yolundan sapar: hedeflenen yerden örse kıvrılan iz. */
export function fxMagnetCatch(fromX: number, fromY: number, aimX: number, aimY: number, x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.44, layer: 'top',
    draw: (c, css, ts, p) => {
      const [ax, ay] = css(fromX + 0.5, fromY + 0.5), [mx, my] = css(aimX + 0.5, aimY + 0.5), [bx, by] = css(x + 0.5, y + 0.46);
      const at = (u: number): P => [(1 - u) * (1 - u) * ax + 2 * u * (1 - u) * mx + u * u * bx, (1 - u) * (1 - u) * ay + 2 * u * (1 - u) * my + u * u * by];
      c.save(); c.lineCap = 'round';
      const h = eo(p / 0.5), tl = eo((p - 0.3) / 0.7);
      for (let i = 0; i < 12; i++) { const u = lp(tl, h, i / 12), v = lp(tl, h, (i + 1) / 12); c.strokeStyle = `rgba(190, 230, 255, ${(0.75 * (i / 12) * (1 - p * 0.6)).toFixed(2)})`; c.lineWidth = ts * 0.05; c.beginPath(); c.moveTo(...at(u)); c.lineTo(...at(v)); c.stroke(); }
      if (p > 0.45) for (let i = 0; i < 6; i++) { const u = (p - 0.45) / 0.55, a = i * 1.05 + 0.4, r0 = ts * 0.12 * eo(u), r1 = ts * (0.14 + 0.24 * eo(u)); c.strokeStyle = `rgba(255, 240, 190, ${(1 - u).toFixed(2)})`; c.lineWidth = ts * 0.035; c.beginPath(); c.moveTo(bx + Math.cos(a) * r0, by + Math.sin(a) * r0); c.lineTo(bx + Math.cos(a) * r1, by + Math.sin(a) * r1); c.stroke(); }
      c.restore();
    },
  };
}

/** Bakire taş kesilir: ayaklarının dibine mermer tozu dökülür. */
export function fxMarbleDust(x: number, y: number): SceneFx {
  const seed = x * 4.7 + y;
  return {
    age: 0, dur: 0.6, layer: 'top',
    draw: (c, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.5);
      for (let i = 0; i < 12; i++) { const u = c01(p * 1.25 - rnd(seed, i) * 0.25), px = cx + (rnd(seed, 20 + i) - 0.5) * ts * 0.62, py = cy - ts * 0.3 + rnd(seed, 40 + i) * ts * 0.4 + u * u * ts * 0.5, r = ts * (0.018 + rnd(seed, 60 + i) * 0.022); if (u > 0 && u < 1) oval(c, px, py, r, r, `rgba(244, 241, 232, ${(0.95 * (1 - u)).toFixed(2)})`); }
      for (const s of [-1, 1]) { const r = ts * (0.10 + 0.14 * eo(p)); oval(c, cx + s * ts * (0.12 + 0.26 * eo(p)), cy + ts * 0.38, r, r * 0.5, `rgba(216, 214, 208, ${(0.42 * (1 - p)).toFixed(2)})`); }
    },
  };
}

/** Uçan ipek yumağı; arkasında gergin ip, varınca açılır. */
export function fxWebShot(fromX: number, fromY: number, x: number, y: number, flight: number): SceneFx {
  return {
    age: 0, dur: flight + 0.3, layer: 'top',
    draw: (c, css, ts, _p, age, t) => {
      const u = c01(age / flight), out = c01((age - flight) / 0.3), [ax, ay] = css(fromX + 0.5, fromY + 0.34), [bx, by] = css(x + 0.5, y + 0.55), k = u, px = lp(ax, bx, k), py = lp(ay, by, k) - Math.sin(k * Math.PI) * ts * 0.35;
      c.save(); c.lineCap = 'round'; c.globalAlpha = 1 - out;
      for (const [col, w] of [['rgba(12, 16, 34, 0.6)', 0.06], ['rgba(230, 238, 255, 0.95)', 0.03]] as const) { c.strokeStyle = col; c.lineWidth = ts * w; c.beginPath(); c.moveTo(ax, ay); c.quadraticCurveTo((ax + px) / 2, (ay + py) / 2 - ts * 0.16 * (1 - out), px, py); c.stroke(); }
      if (u < 1) { c.strokeStyle = INK; c.lineWidth = ts * 0.035; oval(c, px, py, ts * 0.13, ts * 0.12, '#eef3ff', true); c.strokeStyle = '#9fb0da'; c.lineWidth = ts * 0.02; c.beginPath(); c.ellipse(px, py, ts * 0.11, ts * 0.05, t * 16, 0, TAU); c.stroke(); }
      else for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, r = ts * (0.12 + 0.4 * eo(out)); c.strokeStyle = 'rgba(236, 243, 255, 0.95)'; c.lineWidth = ts * 0.03; c.beginPath(); c.moveTo(bx + Math.cos(a) * r * 0.4, by + Math.sin(a) * r * 0.36); c.lineTo(bx + Math.cos(a) * r, by + Math.sin(a) * r * 0.9); c.stroke(); }
      c.restore();
    },
  };
}

/** Kesilen ağ: ipler iki yana çekilip yere düşer. */
export function fxWebCut(x: number, y: number): SceneFx {
  const seed = x * 7.3 + y * 3.1;
  return {
    age: 0, dur: 0.5, layer: 'top',
    draw: (c, css, ts, p) => {
      const [x0, y0] = css(x, y), cut = c01(p / 0.28), fall = sm((p - 0.2) / 0.8);
      for (const s of [-1, 1]) {
        c.save(); c.globalAlpha = 1 - fall;
        c.beginPath(); c.rect(s < 0 ? x0 - ts : x0 + ts * 0.5, y0 - ts, ts * 1.5, ts * 3); c.clip();
        c.translate(x0 + ts * 0.5 + s * fall * ts * 0.34, y0 + ts * 0.5 + fall * ts * 0.12); c.rotate(s * fall * 0.4); c.scale(1 - fall * 0.4, 1 - fall * 0.2); c.translate(-x0 - ts * 0.5, -y0 - ts * 0.5);
        drawWeb(c, x0, y0, ts, seed, 1, 0);
        c.restore();
      }
      if (cut < 1) { c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(255, 255, 255, 0.9)'; c.lineWidth = ts * 0.05 * (1 - cut); c.beginPath(); c.moveTo(x0 + ts * 0.62, y0 + ts * 0.04); c.lineTo(x0 + ts * lp(0.62, 0.38, cut), y0 + ts * lp(0.04, 0.96, cut)); c.stroke(); c.restore(); }
    },
  };
}

/** Tutuşan ağ: alev iplerin üstünde ilk kareden uca koşar. */
export function fxWebBurn(tiles: Array<{ x: number; y: number }>): SceneFx {
  const x0 = tiles[0].x, y0 = tiles[0].y, far = Math.max(1, ...tiles.map((q) => Math.hypot(q.x - x0, q.y - y0)));
  return {
    age: 0, dur: 0.45 + far * 0.07, layer: 'top',
    draw: (c, css, ts, _p, age) => {
      for (const q of tiles) {
        const u = c01((age - Math.hypot(q.x - x0, q.y - y0) * 0.07) / 0.4), [px, py] = css(q.x, q.y), seed = q.x * 7.3 + q.y * 3.1;
        if (u >= 1) continue;
        c.save(); c.globalAlpha = 1 - sm((u - 0.4) / 0.6); drawWeb(c, px, py, ts, seed, 1 - u * 0.35, 0); c.restore();
        if (u <= 0) continue;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + seed, r = ts * 0.44 * eo(u) * (0.7 + rnd(seed, i) * 0.4), z = ts * 0.075 * Math.sin(u * Math.PI); oval(c, px + ts * 0.5 + Math.cos(a) * r, py + ts * 0.52 + Math.sin(a) * r * 0.94 - z, z, z * 1.5, i % 2 ? '#ff8a34' : '#ffcf6a'); }
      }
    },
  };
}
