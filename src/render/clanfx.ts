import { CLANS } from '../core/clans';
import type { ClanId, EnemyKind, MagicElement } from '../core/types';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Klanların görünüşü: üyeler, elçiler, sancaklar, görev nesneleri ve efektleri.

type Ctx = CanvasRenderingContext2D;
type P = [number, number];
const lp = (a: number, b: number, k: number) => a + (b - a) * k;

const TINT: Record<MagicElement, [string, string]> = {
  fire: ['#ff8a3d', '#ffe0a0'], water: ['#58b4f0', '#e2f6ff'], earth: ['#b98a4c', '#f0dcb0'], air: ['#8ff0cf', '#f2fff9'],
  electric: ['#ffd84a', '#fffbe0'], light: ['#ffe9a0', '#ffffff'], dark: ['#9a5fe0', '#e6d0ff'],
};

export function unit(ctx: Ctx, x: number, y: number, s: number, box: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s / box, s / box);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  draw();
  ctx.restore();
}
export function poly(ctx: Ctx, pts: P[], fill: string | CanvasGradient, w = 3.4): void {
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (w) { ctx.lineWidth = w; ctx.stroke(); }
}
export function vg(ctx: Ctx, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g;
}
export function limb(ctx: Ctx, pts: P[], w: number, col: string): void {
  for (const [c, lw] of [[INK, w + 4.6], [col, w]] as const) {
    ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
  ctx.strokeStyle = INK;
}

/** 24×24 kutuda klan işareti */
export function drawClanEmblem(ctx: Ctx, clan: ClanId, x: number, y: number, s: number, col?: string): void {
  unit(ctx, x, y, s, 24, () => {
    const c = col ?? CLANS[clan].light;
    ctx.fillStyle = c; ctx.strokeStyle = c;
    if (clan === 'warrior') {
      // Dik kılıç, iki yanında kalkan yarıları
      ctx.beginPath(); ctx.moveTo(12, 1.5); ctx.lineTo(14, 5); ctx.lineTo(14, 15); ctx.lineTo(10, 15); ctx.lineTo(10, 5); ctx.closePath(); ctx.fill();
      ctx.fillRect(6.5, 15.6, 11, 2.4); ctx.fillRect(10.8, 18, 2.4, 4.4);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(7.6, 4); ctx.lineTo(3, 5.4); ctx.quadraticCurveTo(2.6, 12, 6.6, 13.4); ctx.moveTo(16.4, 4); ctx.lineTo(21, 5.4); ctx.quadraticCurveTo(21.4, 12, 17.4, 13.4); ctx.stroke();
    } else if (clan === 'mage') {
      // Sekiz köşeli yıldızın içinde göz
      ctx.lineWidth = 1.7; ctx.beginPath();
      for (let i = 0; i < 16; i++) { const a = -TAU / 4 + (i * TAU) / 16, r = i % 2 ? 7.4 : i % 4 ? 9 : 11; ctx[i ? 'lineTo' : 'moveTo'](12 + Math.cos(a) * r, 12 + Math.sin(a) * r); }
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(6.6, 12); ctx.quadraticCurveTo(12, 6.8, 17.4, 12); ctx.quadraticCurveTo(12, 17.2, 6.6, 12); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(12, 12, 2.2, 0, TAU); ctx.fill();
    } else {
      // Hilal, içinden geçen ince hançer
      ctx.beginPath(); ctx.arc(11, 12, 9.4, TAU * 0.13, TAU * 0.87); ctx.arc(14.6, 12, 7, TAU * 0.82, TAU * 0.18, true); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(15.4, 3.4); ctx.lineTo(17, 8); ctx.lineTo(17, 14.4); ctx.lineTo(13.8, 14.4); ctx.lineTo(13.8, 8); ctx.closePath(); ctx.fill();
      ctx.fillRect(12, 15, 6.8, 1.7); ctx.fillRect(14.5, 16.7, 1.8, 4);
    }
  });
}

/** Direkte asılı sancak (100'lük kutu, dibi 50,90). k: 0 sarılı, 1 açık */
export function drawClanBanner(ctx: Ctx, clan: ClanId, t: number, k = 1, h = 84): void {
  const c = CLANS[clan], top = 90 - h, w = 34, len = (h - 26) * Math.max(0.10, k);
  limb(ctx, [[50, 90], [50, top]], 3.6, '#7a5a38');
  limb(ctx, [[50 - w / 2 - 3, top + 5], [50 + w / 2 + 3, top + 5]], 3, '#8d6a42');
  poly(ctx, [[50, top - 8], [54, top - 1], [50, top + 3], [46, top - 1]], '#d8b45a', 2.4);
  const sway = (u: number) => Math.sin(t * 1.9 + u * 2.6) * 3 * u * k;
  ctx.beginPath(); ctx.moveTo(50 - w / 2, top + 6); ctx.lineTo(50 + w / 2, top + 6);
  for (let i = 1; i <= 4; i++) ctx.lineTo(50 + w / 2 + sway(i / 4), top + 6 + (len * i) / 4);
  ctx.lineTo(50 + sway(1), top + 6 + len - 9 * k);
  for (let i = 4; i >= 1; i--) ctx.lineTo(50 - w / 2 + sway(i / 4), top + 6 + (len * i) / 4);
  ctx.closePath(); ctx.fillStyle = vg(ctx, top, top + len, c.color, c.dark); ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  if (k > 0.45) { ctx.save(); ctx.globalAlpha *= c01((k - 0.45) / 0.4); drawClanEmblem(ctx, clan, 38 + sway(0.45), top + 12, 24); ctx.restore(); }
}

export interface ClanPose {
  wp: number; coil: number; atk: number; cast: number;
  sleeping: boolean; poised: boolean;
  /** Kalkanı önde */
  guard: boolean;
  /** Avcı ya da lider: pelerin ve sorguç */
  lead: boolean;
  /** Elçi: silahsız, elleri görünür */
  envoy: boolean;
  /** Kızan elçi silahını çekiyor 0..1 */
  arm?: number;
}
const armed = (p: ClanPose): number => (p.envoy ? 0 : c01(p.arm ?? 1));
/** Konuşurken ara sıra elini kaldırır */
const gesture = (t: number): number => { const q = (t * 0.17) % 1; return q < 0.34 ? sm(q / 0.07) * (1 - sm((q - 0.27) / 0.07)) : 0; };
export const CALM: ClanPose = { wp: 0, coil: 0, atk: 0, cast: 0, sleeping: false, poised: false, guard: false, lead: false, envoy: false };

const KINDS: Partial<Record<EnemyKind, ClanId>> = { clan_guard: 'warrior', clan_adept: 'mage', clan_shade: 'shadow' };
export const clanOfKind = (k: EnemyKind): ClanId | undefined => KINDS[k];

/** 100×100 kutu, ayaklar y=90, sağa bakar */
export function drawClanFigure(ctx: Ctx, clan: ClanId, t: number, p: ClanPose): void {
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
  if (p.sleeping) { ctx.translate(0, 8); ctx.translate(50, 88); ctx.scale(1.04, 0.86 + 0.012 * Math.sin(t * 1.8)); ctx.translate(-50, -88); }
  if (clan === 'warrior') guard(ctx, t, p); else if (clan === 'mage') adept(ctx, t, p); else shade(ctx, t, p);
  ctx.restore();
}

function legs(ctx: Ctx, p: ClanPose, hip: number, x0: number, x1: number, col: string, boot: string, w: number): void {
  const s = p.wp > 0 ? Math.sin(p.wp * TAU) : 0, wide = Math.max(0, p.coil) * 5;
  for (const [x, d] of [[x0, -1], [x1, 1]] as const) {
    const fx = x + s * 8 * d + wide * d, fy = 88 - Math.max(0, s * d) * 5;
    limb(ctx, [[x, hip], [(x + fx) / 2 + 1.5, (hip + fy) / 2], [fx, fy]], w, col);
    limb(ctx, [[fx, fy], [fx + 5, fy + 0.6]], w - 1, boot);
  }
}

function guard(ctx: Ctx, t: number, p: ClanPose): void {
  const br = Math.sin(t * 2.4) * 0.9, hit = Math.max(0, p.coil), back = Math.max(0, -p.coil), x = hit * 6 - back * 3, red = CLANS.warrior;
  if (p.lead) poly(ctx, [[36 + x, 40 + br], [22 + x - hit * 6, 62], [20 + x - hit * 8 + Math.sin(t * 2) * 2, 86], [40 + x, 82], [50 + x, 44 + br]], vg(ctx, 40, 86, red.color, red.dark));
  legs(ctx, p, 68, 42, 57, '#5b6478', '#2c313f', 8);
  ctx.save(); ctx.translate(x, 0); ctx.translate(50, 74); ctx.rotate(hit * 0.14 - back * 0.10); ctx.translate(-50, -74);
  // Kılıç kolu arkada: geriliş omuz üstü, darbe önde
  const k = armed(p), draw = sm((k - 0.3) / 0.45), away = 1 - sm(k), reach = Math.sin(c01(k / 0.6) * Math.PI);
  const a = lp(-0.9 - back * 1.1 + hit * 2.7 + (p.sleeping ? 1.6 : 0), 1.35, away) + reach * 1.1, hx = 36 + Math.cos(a) * 13, hy = 48 + br + Math.sin(a) * 13;
  if (draw > 0) {
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a + 0.35); ctx.scale(0.15 + 0.85 * draw, 1);
    poly(ctx, [[2, -3], [30, -3.4], [36, 0], [30, 3.4], [2, 3]], '#cfd8e6', 2.8);
    ctx.fillStyle = '#8f9cb4'; ctx.fillRect(4, -0.7, 26, 1.6);
    poly(ctx, [[-1, -7], [3, -7], [3, 7], [-1, 7]], '#c79a44', 2.4);
    ctx.restore();
  }
  // Zincir gömlek, üstünde kırmızı önlük
  poly(ctx, [[32, 42 + br], [68, 42 + br], [70, 72], [30, 72]], vg(ctx, 42, 72, '#8e99ae', '#4a5266'));
  poly(ctx, [[39, 43 + br], [61, 43 + br], [63, 78], [50, 82], [37, 78]], vg(ctx, 42, 82, red.color, red.dark), 2.8);
  drawClanEmblem(ctx, 'warrior', 43, 49 + br, 15, '#f7d9a8');
  ctx.fillStyle = '#3a2718'; ctx.fillRect(33, 64, 34, 4.6);
  limb(ctx, [[36, 46 + br], [hx, hy]], 7.4, '#7d889e');
  // Başlık: geniş kenarlı demir, burunluk
  poly(ctx, [[38, 40 + br], [38, 26 + br], [62, 26 + br], [62, 40 + br], [50, 44 + br]], '#d9a888', 3);
  ctx.fillStyle = '#1b1d2b'; ctx.fillRect(52, 31 + br, 4.4, p.sleeping ? 1.6 : 4); ctx.fillRect(43, 31 + br, 4.4, p.sleeping ? 1.6 : 4);
  poly(ctx, [[40, 38 + br], [60, 38 + br], [56, 46 + br], [44, 46 + br]], '#5b3a22', 2.4);
  ctx.beginPath(); ctx.moveTo(34, 27 + br); ctx.quadraticCurveTo(36, 10 + br, 50, 9 + br); ctx.quadraticCurveTo(64, 10 + br, 66, 27 + br); ctx.closePath(); ctx.fillStyle = vg(ctx, 9, 28, '#b9c4d8', '#66718a'); ctx.fill(); ctx.lineWidth = 3.2; ctx.stroke();
  poly(ctx, [[29, 25 + br], [71, 25 + br], [69, 30 + br], [31, 30 + br]], '#7f8aa2', 2.8);
  poly(ctx, [[48.4, 28 + br], [51.6, 28 + br], [51.6, 37 + br], [48.4, 37 + br]], '#8d98b0', 2);
  if (p.lead) { const f = Math.sin(t * 2.2) * 2; ctx.beginPath(); ctx.moveTo(50, 10 + br); ctx.quadraticCurveTo(42, -6 + br, 26 + f, 0 + br); ctx.quadraticCurveTo(36, 4 + br, 44, 14 + br); ctx.closePath(); ctx.fillStyle = red.color; ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke(); }
  // Kalkan: önde kapalı, açıkken yana iner
  const g = p.guard ? 1 : 0, sx = 62 + g * 8 + hit * 3, sy = 58 - g * 5 + (p.sleeping ? 8 : 0);
  const lift = sm((k - 0.35) / 0.55);
  if (lift < 1) { const w = p.envoy ? gesture(t) : 0, wx = lp(lp(66, 80, w), sx, lift), wy = lp(lp(66, 46 + Math.sin(t * 6) * 1.6, w), sy, lift); limb(ctx, [[64, 47 + br], [lp(71, 76, w), lp(57, 56, w)], [wx, wy]], 7.4, '#7d889e'); }
  if (lift > 0) {
    ctx.save(); ctx.translate(lp(38, sx, lift), lp(56, sy, lift)); ctx.rotate((g ? 0 : 0.5) - (1 - lift) * 1.2); ctx.scale(0.2 + 0.8 * lift, 1);
    ctx.beginPath(); ctx.moveTo(-10, -20); ctx.quadraticCurveTo(1, -24, 12, -20); ctx.lineTo(12, 8); ctx.quadraticCurveTo(10, 20, 1, 25); ctx.quadraticCurveTo(-8, 20, -10, 8); ctx.closePath();
    ctx.fillStyle = vg(ctx, -22, 25, '#d2574c', '#6e2026'); ctx.fill(); ctx.lineWidth = 5.6; ctx.stroke(); ctx.strokeStyle = '#c9d2e2'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.strokeStyle = INK;
    drawClanEmblem(ctx, 'warrior', -8, -12, 18, '#f7d9a8');
    ctx.restore();
  }
  ctx.restore();
}

function adept(ctx: Ctx, t: number, p: ClanPose): void {
  const m = CLANS.mage, k = armed(p), hov = p.sleeping ? 0 : Math.sin(t * 2.1) * 1.6, cast = p.poised ? 1 : Math.max(0, p.coil, Math.sin(p.cast * Math.PI), k < 1 ? Math.sin(k * Math.PI) : 0), sw = p.wp > 0 ? Math.sin(p.wp * TAU) * 3 : 0;
  ctx.save(); ctx.translate(0, hov * 0.5);
  // Cübbe: yerde açılan etek
  ctx.beginPath(); ctx.moveTo(38, 42); ctx.quadraticCurveTo(28, 66, 24 - sw, 89); ctx.quadraticCurveTo(38, 93, 50 + sw, 89); ctx.quadraticCurveTo(64, 93, 77 - sw, 88); ctx.quadraticCurveTo(70, 64, 62, 42); ctx.closePath();
  ctx.fillStyle = vg(ctx, 40, 92, p.lead ? '#8d7cf2' : m.color, m.dark); ctx.fill(); ctx.lineWidth = 3.4; ctx.stroke();
  poly(ctx, [[46, 44], [55, 44], [58, 90], [43, 90]], '#ddd6f8', 2.4);
  ctx.fillStyle = '#d8b45a'; for (const y of [54, 64, 74]) { ctx.beginPath(); ctx.arc(50.5, y, 1.8, 0, TAU); ctx.fill(); }
  poly(ctx, [[34, 60], [67, 60], [68, 65], [33, 65]], '#d8b45a', 2.2);
  // Omuzluk
  ctx.beginPath(); ctx.moveTo(30, 50); ctx.quadraticCurveTo(50, 34, 70, 50); ctx.quadraticCurveTo(60, 56, 50, 54); ctx.quadraticCurveTo(40, 56, 30, 50); ctx.closePath(); ctx.fillStyle = p.lead ? '#d8b45a' : '#4a3fa0'; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
  // Baş: gölgede yüz, sivri kukuleta
  ctx.beginPath(); ctx.moveTo(34, 42); ctx.quadraticCurveTo(32, 22, 44, 13); ctx.quadraticCurveTo(50, 6, 40 - cast * 3, -1); ctx.quadraticCurveTo(58, 1, 64, 17); ctx.quadraticCurveTo(70, 30, 66, 42); ctx.quadraticCurveTo(50, 49, 34, 42); ctx.closePath();
  ctx.fillStyle = vg(ctx, 0, 46, p.lead ? '#9b8cf6' : '#8474e6', '#352c78'); ctx.fill(); ctx.lineWidth = 3.4; ctx.stroke();
  oval(ctx, 53, 31, 10, 10.4, '#17132e');
  ctx.fillStyle = '#e9e2ff'; if (p.sleeping) { ctx.fillRect(48, 32, 4, 1.4); ctx.fillRect(56, 32, 4, 1.4); } else { ctx.beginPath(); ctx.arc(50, 31, 1.9 + cast * 0.5, 0, TAU); ctx.arc(58, 31, 1.9 + cast * 0.5, 0, TAU); ctx.fill(); }
  if (p.lead) for (let i = 0; i < 5; i++) { const a = t * 0.9 + (i * TAU) / 5; ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(50 + Math.cos(a) * 26, 12 + Math.sin(a) * 7, 2, 0, TAU); ctx.fill(); }
  // Ön el: açık kitap · arka el: büyü toplarken kalkar
  const up = cast * 22;
  limb(ctx, [[34, 50], [25, 62 - up * 0.6], [24 - cast * 3, 68 - up * 1.7]], 7, '#5f52c2');
  ctx.lineWidth = 2.4; oval(ctx, 24 - cast * 3, 68 - up * 1.7, 3.8, 3.8, '#e4bfa4', true);
  if (cast > 0.02) {
    const r = 5 + cast * 3 + Math.sin(t * 16), gx = 21, gy = 60 - up * 1.75;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 2.6); g.addColorStop(0, `rgba(226, 212, 255, ${(0.9 * cast).toFixed(2)})`); g.addColorStop(1, 'rgba(160, 130, 255, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r * 2.6, 0, TAU); ctx.fill();
  }
  limb(ctx, [[66, 50], [73, 60], [77, 62]], 7, '#5f52c2');
  const by = 57 + hov;
  poly(ctx, [[70, by], [80, by + 3], [80, by + 14], [70, by + 10]], '#f3ecd6', 2.6); poly(ctx, [[80, by + 3], [91, by - 1], [91, by + 10], [80, by + 14]], '#e2d8ba', 2.6);
  ctx.strokeStyle = '#7a6be0'; ctx.lineWidth = 1.2; ctx.beginPath(); for (let i = 0; i < 3; i++) { ctx.moveTo(72, by + 3.4 + i * 2.6); ctx.lineTo(78, by + 5.2 + i * 2.6); ctx.moveTo(82.4, by + 5 + i * 2.6); ctx.lineTo(89, by + 2.6 + i * 2.6); } ctx.stroke(); ctx.strokeStyle = INK;
  // Sayfa çevirir
  const pg = c01(((t * 0.21) % 1) / 0.13);
  if (p.envoy && pg > 0 && pg < 1) { const w = Math.cos(pg * Math.PI) * 10, up = Math.sin(pg * Math.PI) * 6; poly(ctx, [[80, by + 3], [80 + w, by - 1 - up], [80 + w, by + 9 - up], [80, by + 14]], '#fff8e4', 2); }
  ctx.restore();
}

function shade(ctx: Ctx, t: number, p: ClanPose): void {
  const g = CLANS.shadow, hit = Math.max(0, p.coil), back = Math.max(0, -p.coil), x = hit * 11 - back * 5, k = armed(p), low = (5 + back * 4) * sm(k), draw = sm((k - 0.35) / 0.45), reach = Math.sin(c01(k / 0.6) * Math.PI), br = Math.sin(t * 2.8) * 0.8;
  const f = Math.sin(t * 3.1) * 3;
  // Boyun atkısı geride
  ctx.beginPath(); ctx.moveTo(40 + x, 40 + low); ctx.quadraticCurveTo(24 + x - hit * 8, 38 + low + f, 10 + x - hit * 12, 48 + low - f); ctx.quadraticCurveTo(24 + x, 48 + low + f, 40 + x, 47 + low); ctx.closePath(); ctx.fillStyle = p.lead ? '#b9f5e0' : g.color; ctx.fill(); ctx.lineWidth = 2.8; ctx.stroke();
  legs(ctx, p, 66 + low * 0.5, 44 + x * 0.4, 56 + x * 0.6, '#24363a', '#10191c', 6.6);
  ctx.save(); ctx.translate(x, low); ctx.translate(50, 70); ctx.rotate(0.14 * sm(k) + hit * 0.18 - back * 0.12); ctx.translate(-50, -70);
  const arm = (sx: number, sy: number, a: number, near: boolean) => {
    const hx = sx + Math.cos(a) * 17, hy = sy + Math.sin(a) * 17;
    limb(ctx, [[sx, sy], [(sx + hx) / 2 - 2, (sy + hy) / 2 + 3], [hx, hy]], 5.6, near ? '#2f464b' : '#1c2b2f');
    if (draw < 1) { ctx.lineWidth = 2.4; oval(ctx, hx, hy, 3.4, 3.4, '#c9a58c', true); }
    if (draw <= 0) return;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(a - 0.25); ctx.scale(0.2 + 0.8 * draw, 1);
    poly(ctx, [[1, -2.4], [15, -2], [20, 0.6], [15, 2.6], [1, 2.4]], '#dfe9ee', 2.4); poly(ctx, [[-1, -4.6], [2, -4.6], [2, 4.6], [-1, 4.6]], g.color, 1.8);
    ctx.restore();
  };
  const rest = lp(1.3, 0.75, sm(k)) + reach * 1.3, wave = p.envoy ? gesture(t) : 0;
  arm(42, 50 + br, rest + 0.5 - hit * 0.9 + back * 1.2, false);
  // Gövde: dar deri ceket, çapraz kuşak
  poly(ctx, [[37, 43 + br], [62, 43 + br], [60, 70], [40, 70]], vg(ctx, 42, 72, '#36525a', '#172327'));
  ctx.strokeStyle = g.color; ctx.lineWidth = 3.2; ctx.beginPath(); ctx.moveTo(39, 46 + br); ctx.lineTo(60, 65); ctx.stroke(); ctx.strokeStyle = INK;
  poly(ctx, [[39, 64], [61, 64], [61, 68.6], [39, 68.6]], '#0f181b', 1.6);
  // Kukuleta ve maske
  ctx.beginPath(); ctx.moveTo(35, 43 + br); ctx.quadraticCurveTo(32, 20 + br, 48, 15 + br); ctx.quadraticCurveTo(66, 16 + br, 67, 33 + br); ctx.quadraticCurveTo(67, 41 + br, 60, 46 + br); ctx.quadraticCurveTo(46, 50 + br, 35, 43 + br); ctx.closePath(); ctx.fillStyle = vg(ctx, 14, 48, p.lead ? '#2f7a68' : '#31494f', '#141f22'); ctx.fill(); ctx.lineWidth = 3.4; ctx.stroke();
  poly(ctx, [[46, 28 + br], [65, 28 + br], [65, 34 + br], [46, 35 + br]], '#0b1113', 0);
  poly(ctx, [[45, 35 + br], [65, 34 + br], [61, 44 + br], [48, 44 + br]], p.lead ? '#b9f5e0' : '#4c6a70', 2.2);
  ctx.fillStyle = '#c4ffe9'; if (p.sleeping) { ctx.fillRect(50, 31 + br, 4, 1.2); ctx.fillRect(58, 31 + br, 4, 1.2); } else { poly(ctx, [[49, 29.6 + br], [54.6, 31.4 + br], [50, 33.4 + br]], '#c4ffe9', 0); poly(ctx, [[63.4, 29.6 + br], [58, 31.4 + br], [62.6, 33.4 + br]], '#c4ffe9', 0); }
  if (p.lead) drawClanEmblem(ctx, 'shadow', 44, 16 + br, 12, '#d8fff0');
  arm(59, 50 + br, rest - 0.45 - hit * 0.55 + back * 1.5 - wave * (1.35 + 0.12 * Math.sin(t * 6)), true);
  ctx.restore();
}

/** Ölüm: savaşçı diz çöküp kalkanına düşer, büyücü cübbesine yığılır, fedai dumana karışır */
export function drawClanDeath(ctx: Ctx, kind: EnemyKind, p: number, facing: 1 | -1, body: () => void): void {
  const a = p > 0.72 ? 1 - (p - 0.72) / 0.28 : 1, u = sm(p / 0.55);
  ctx.save();
  if (kind === 'clan_adept') {
    ctx.globalAlpha *= a; ctx.translate(50, 90); ctx.scale(1 + u * 0.28, 1 - u * 0.74); ctx.translate(-50, -90); body();
  } else if (kind === 'clan_shade') {
    ctx.globalAlpha *= 1 - sm((p - 0.25) / 0.55); ctx.translate(50, 90); ctx.rotate(-facing * u * 0.5); ctx.scale(1, 1 - u * 0.35); ctx.translate(-50, -90); body(); ctx.restore(); ctx.save();
    for (let i = 0; i < 9; i++) { const v = c01((p - 0.12 - i * 0.03) / 0.7); if (v > 0 && v < 1) oval(ctx, 50 + (rnd(3, i) - 0.5) * 56 * (0.5 + v), 84 - 46 * eo(v) * rnd(7, i), 6 + 9 * v, 5 + 7 * v, `rgba(34, 58, 58, ${(0.75 * (1 - v)).toFixed(2)})`); }
  } else {
    const kneel = sm(p / 0.3), fall = sm((p - 0.3) / 0.35);
    ctx.globalAlpha *= a; ctx.translate(50, 90 + kneel * 3); ctx.rotate(-facing * fall * 1.42); ctx.scale(1, 1 - kneel * 0.14); ctx.translate(-50, -90); body();
  }
  ctx.restore();
}
export function drawClanRemnant(ctx: Ctx, kind: EnemyKind, burned: boolean): void {
  const c = CLANS[KINDS[kind]!];
  ctx.fillStyle = burned ? '#1f1816' : c.dark; ctx.strokeStyle = 'rgba(10, 12, 20, 0.8)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(-13, 4); ctx.quadraticCurveTo(-6, -4, 2, -1); ctx.quadraticCurveTo(10, -3, 13, 5); ctx.quadraticCurveTo(0, 9, -13, 4); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!burned) drawClanEmblem(ctx, KINDS[kind]!, -6, -3, 11, c.color);
}

// ---- Görev nesneleri -----------------------------------------------------------------------
export function drawEnvoy(ctx: Ctx, x: number, y: number, ts: number, clan: ClanId, t: number, face: 1 | -1, turn: number = face, side: 1 | -1 = face): void {
  drawEnvoyFlag(ctx, x, y, ts, clan, t, side);
  unit(ctx, x - ts * 0.09, y - ts * 0.16, ts * 1.18, 100, () => {
    oval(ctx, 50, 90, 27, 7, 'rgba(3, 4, 10, 0.55)');
    ctx.translate(50, 0); ctx.scale((turn < 0 ? -1 : 1) * (0.3 + 0.7 * Math.abs(turn)), 1); ctx.translate(-50, 0);
    drawClanFigure(ctx, clan, t, { ...CALM, envoy: true, lead: true });
  });
}
/** Elçinin yanına diktiği sancak; elçi kızsa da yerinde kalır */
export function drawEnvoyFlag(ctx: Ctx, x: number, y: number, ts: number, clan: ClanId, t: number, side: 1 | -1): void {
  unit(ctx, x - ts * 0.09, y - ts * 0.16, ts * 1.18, 100, () => {
    oval(ctx, 50 - side * 27, 88, 8, 2.8, 'rgba(3, 4, 10, 0.5)');
    ctx.translate(-side * 27, -7); drawClanBanner(ctx, clan, t, 1, 92);
  });
}

/** Kaide. k: sancak dikili mi · left: kalan tur payı (1 → 0) */
export function drawPlinth(ctx: Ctx, x: number, y: number, ts: number, clan: ClanId, t: number, k: number, left: number): void {
  unit(ctx, x, y, ts, 100, () => {
    oval(ctx, 50, 86, 36, 11, 'rgba(3, 4, 10, 0.5)');
    if (k > 0) {
      // Çevresindeki halka kalan süre kadar yanar
      ctx.strokeStyle = 'rgba(242, 160, 138, 0.22)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.ellipse(50, 84, 44, 15, 0, 0, TAU); ctx.stroke();
      if (left > 0) { ctx.strokeStyle = `rgba(255, 178, 140, ${(0.7 + 0.2 * Math.sin(t * 5)).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(50, 84, 44, 15, 0, -TAU / 4, -TAU / 4 + TAU * left); ctx.stroke(); }
      ctx.strokeStyle = INK;
      ctx.save(); ctx.translate(0, -16 - (1 - eo(k)) * 40); ctx.globalAlpha *= c01(k * 3); drawClanBanner(ctx, clan, t, sm((k - 0.35) / 0.65), 88); ctx.restore();
    }
    poly(ctx, [[24, 88], [28, 78], [72, 78], [76, 88]], vg(ctx, 78, 88, '#7d879e', '#454d61'));
    poly(ctx, [[32, 78], [35, 66], [65, 66], [68, 78]], vg(ctx, 66, 78, '#949fb6', '#5b657c'));
    oval(ctx, 50, 67, 8, 3.2, k > 0 ? '#3a2718' : '#0b0d14', true);
    ctx.strokeStyle = 'rgba(20, 24, 36, 0.6)'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(39, 70); ctx.lineTo(43, 75); ctx.lineTo(41, 78); ctx.stroke();
  });
}

export function drawSealStone(ctx: Ctx, x: number, y: number, ts: number, t: number, k: number, seed: number): void {
  unit(ctx, x, y, ts, 100, () => {
    oval(ctx, 50, 87, 28, 9, 'rgba(3, 4, 10, 0.5)');
    if (k > 0) { const g = ctx.createRadialGradient(50, 50, 4, 50, 50, 52); g.addColorStop(0, `rgba(150, 128, 255, ${(0.34 * k).toFixed(2)})`); g.addColorStop(1, 'rgba(150, 128, 255, 0)'); ctx.fillStyle = g; ctx.fillRect(-4, -4, 108, 108); }
    poly(ctx, [[30, 88], [33, 34], [43, 17], [58, 15], [68, 32], [71, 88]], vg(ctx, 15, 88, '#6f7994', '#383f55'), 4);
    poly(ctx, [[33, 34], [43, 17], [47, 34], [42, 86], [31, 86]], 'rgba(190, 202, 230, 0.16)', 0);
    ctx.save(); ctx.globalAlpha *= 0.55 + 0.45 * k; drawClanEmblem(ctx, 'mage', 36, 34, 30, k > 0.05 ? '#d9ceff' : '#20253a'); ctx.restore();
    for (let i = 0; i < 4; i++) { const u = (t * 0.35 + rnd(seed, i)) % 1; if (k > 0.3) { ctx.fillStyle = `rgba(217, 206, 255, ${(k * 0.8 * Math.sin(u * Math.PI)).toFixed(2)})`; ctx.beginPath(); ctx.arc(30 + 40 * rnd(seed + 4, i), 80 - 62 * u, 1.9, 0, TAU); ctx.fill(); } }
  });
}

export function drawClanBox(ctx: Ctx, x: number, y: number, ts: number, clan: ClanId, k: number): void {
  const c = CLANS[clan];
  unit(ctx, x, y, ts, 100, () => {
    oval(ctx, 50, 86, 36, 10, 'rgba(3, 4, 10, 0.5)');
    ctx.save(); ctx.translate(50, 54); ctx.scale(1, 1 - 1.7 * k); ctx.translate(-50, -54);
    ctx.beginPath(); ctx.moveTo(20, 54); ctx.quadraticCurveTo(22, 32, 50, 31); ctx.quadraticCurveTo(78, 32, 80, 54); ctx.closePath(); ctx.fillStyle = vg(ctx, 30, 54, '#565f76', '#2d3344'); ctx.fill(); ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    if (k > 0.4) oval(ctx, 50, 54, 28, 6, '#0b0d14', true);
    poly(ctx, [[19, 54], [81, 54], [78, 86], [22, 86]], vg(ctx, 54, 86, '#4b546a', '#242938'), 4);
    for (const bx of [29, 65]) { ctx.fillStyle = c.color; ctx.fillRect(bx, 54, 6, 32); ctx.lineWidth = 2; ctx.strokeRect(bx, 54, 6, 32); }
    ctx.beginPath(); ctx.roundRect(39, 57, 22, 23, 4); ctx.fillStyle = c.dark; ctx.fill(); ctx.lineWidth = 3; ctx.stroke();
    drawClanEmblem(ctx, clan, 42, 60, 16);
  });
}

// ---- Efektler ------------------------------------------------------------------------------
/** Yemin: işaret yere iner, halkası açılır, yavaşça söner */
export function fxClanMark(x: number, y: number, clan: ClanId, big: boolean): SceneFx {
  const c = CLANS[clan];
  return {
    age: 0, dur: big ? 1.7 : 1.2, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.5), k = eo(p / 0.24), out = 1 - sm((p - 0.70) / 0.30), s = ts * (big ? 1.2 : 0.95) * (1.5 - 0.5 * k);
      ctx.globalAlpha *= Math.min(1, p / 0.12) * out;
      ctx.strokeStyle = c.light; ctx.lineWidth = Math.max(1.5, ts * 0.05);
      ctx.beginPath(); ctx.arc(cx, cy - ts * 0.9, s * 0.72, -TAU / 4, -TAU / 4 + TAU * sm(p / 0.4)); ctx.stroke();
      ctx.fillStyle = c.dark; ctx.globalAlpha *= 0.82; ctx.beginPath(); ctx.arc(cx, cy - ts * 0.9, s * 0.66, 0, TAU); ctx.fill(); ctx.globalAlpha /= 0.82;
      drawClanEmblem(ctx, clan, cx - s / 2, cy - ts * 0.9 - s / 2, s);
      for (let i = 0; i < 10; i++) {
        const u = c01((p - 0.2 - 0.02 * i) / 0.6), a = (i * TAU) / 10 + 0.3;
        if (u <= 0 || u >= 1) continue;
        ctx.fillStyle = i % 2 ? c.color : c.light; ctx.globalAlpha = (1 - u) * out;
        ctx.fillRect(cx + Math.cos(a) * s * (0.7 + 0.5 * eo(u)) - 1.5, cy - ts * 0.9 + Math.sin(a) * s * (0.7 + 0.5 * eo(u)) + ts * 0.3 * u * u, 3, 3);
      }
    },
  };
}

/** Öteki elçi: sancağını indirir, kendi rengindeki dumanda kaybolur */
export function fxEnvoyLeave(x: number, y: number, clan: ClanId, face: 1 | -1): SceneFx {
  const c = CLANS[clan];
  return {
    // İlk an yerinde durur: nesnesi kalktığında boşluk görünmesin
    age: 0, dur: 1.9, layer: 'top',
    draw: (ctx, css, ts, q, _a, t) => {
      const p = c01((q - 0.28) / 0.72), [px, py] = css(x, y), away = sm((p - 0.30) / 0.45);
      ctx.save(); ctx.globalAlpha *= 1 - away; drawEnvoy(ctx, px + face * -ts * 0.25 * away, py, ts, clan, t, p > 0.2 ? (-face as 1 | -1) : face); ctx.restore();
      for (let i = 0; i < 12; i++) {
        const u = c01((p - 0.24 - 0.025 * i) / 0.45);
        if (u <= 0 || u >= 1) continue;
        ctx.globalAlpha = 0.62 * (1 - u);
        oval(ctx, px + ts * (0.1 + 0.8 * rnd(x, i)), py + ts * (0.95 - 0.95 * eo(u) * rnd(y + 2, i)), ts * (0.09 + 0.15 * u), ts * (0.08 + 0.12 * u), i % 3 ? c.dark : c.color);
      }
    },
  };
}

export function fxSealWake(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.8, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.5), a = 1 - sm((p - 0.35) / 0.65), up = eo(p / 0.4);
      const g = ctx.createLinearGradient(0, cy - ts * 1.9 * up, 0, cy + ts * 0.3); g.addColorStop(0, 'rgba(200, 186, 255, 0)'); g.addColorStop(1, `rgba(200, 186, 255, ${(0.62 * a).toFixed(2)})`);
      ctx.fillStyle = g; ctx.fillRect(cx - ts * 0.13, cy - ts * 1.9 * up, ts * 0.26, ts * (1.9 * up + 0.3));
      ctx.strokeStyle = `rgba(217, 206, 255, ${(0.85 * a).toFixed(2)})`; ctx.lineWidth = Math.max(1.2, ts * 0.05 * a);
      ctx.beginPath(); ctx.ellipse(cx, cy + ts * 0.34, ts * (0.3 + 0.75 * eo(p)), ts * (0.12 + 0.30 * eo(p)), 0, 0, TAU); ctx.stroke();
    },
  };
}

/** Büyücünün işaretlediği kare patlar */
export function fxClanBlast(x: number, y: number, element: MagicElement, wide: boolean): SceneFx {
  const [mid, hi] = TINT[element];
  return {
    age: 0, dur: 0.55, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const tiles: P[] = wide ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]];
      tiles.forEach(([dx, dy], n) => {
        const u = c01((p - (n ? 0.12 : 0)) / 0.88), [cx, cy] = css(x + dx + 0.5, y + dy + 0.5);
        if (u <= 0) return;
        ctx.globalAlpha = 1 - sm((u - 0.4) / 0.6);
        ctx.fillStyle = mid; ctx.beginPath(); ctx.ellipse(cx, cy + ts * 0.25, ts * 0.46 * eo(u * 1.6), ts * 0.2 * eo(u * 1.6), 0, 0, TAU); ctx.fill();
        for (let i = 0; i < 7; i++) {
          const a = -TAU / 4 + (i - 3) * 0.38, r = ts * (0.25 + 0.55 * rnd(x + y, i + n)) * Math.sin(Math.min(1, u * 1.5) * Math.PI * 0.62), bx = cx + (i - 3) * ts * 0.09;
          ctx.fillStyle = i % 2 ? mid : hi; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.8, ts * 0.025);
          ctx.beginPath(); ctx.moveTo(bx - ts * 0.07, cy + ts * 0.27); ctx.lineTo(bx + Math.cos(a) * r, cy + ts * 0.27 + Math.sin(a) * r * 1.35); ctx.lineTo(bx + ts * 0.07, cy + ts * 0.27); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      });
    },
  };
}
/** Büyücünün işareti: patlayacak kare */
export function drawAimSeal(ctx: Ctx, cx: number, cy: number, ts: number, t: number, element: MagicElement, k: number, wide: boolean): void {
  const [mid, hi] = TINT[element];
  ctx.save();
  for (const [dx, dy] of (wide ? [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] : [[0, 0]]) as P[]) {
    const x = cx + dx * ts, y = cy + dy * ts, main = !dx && !dy;
    ctx.globalAlpha = k * (main ? 0.26 : 0.16) * (0.8 + 0.2 * Math.sin(t * 9)); ctx.fillStyle = mid; ctx.fillRect(x - ts / 2 + 2, y - ts / 2 + 2, ts - 4, ts - 4);
    ctx.globalAlpha = k * (main ? 0.95 : 0.5); ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1.3, ts * 0.045);
    ctx.beginPath(); ctx.arc(x, y, ts * 0.36, t * 1.7, t * 1.7 + TAU * 0.8 * k); ctx.stroke();
    if (main) { ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = -t * 1.3 + (i * TAU) / 4; ctx.moveTo(x + Math.cos(a) * ts * 0.12, y + Math.sin(a) * ts * 0.12); ctx.lineTo(x + Math.cos(a) * ts * 0.28, y + Math.sin(a) * ts * 0.28); } ctx.stroke(); }
  }
  ctx.restore();
}

export function fxClanBlink(x: number, y: number, opening: boolean): SceneFx {
  return {
    age: 0, dur: 0.42, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.4), u = opening ? eo(p) : 1 - sm(p), a = opening ? 1 - sm((p - 0.3) / 0.7) : 1 - p * 0.6;
      ctx.globalAlpha *= a; ctx.strokeStyle = '#d9ceff'; ctx.lineWidth = Math.max(1.2, ts * 0.05);
      ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.42 * u, ts * 0.52 * u, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#b3a2ff'; for (let i = 0; i < 8; i++) { const q = (i * TAU) / 8 + p * 2; ctx.beginPath(); ctx.arc(cx + Math.cos(q) * ts * 0.55 * u, cy + Math.sin(q) * ts * 0.6 * u, ts * 0.035, 0, TAU); ctx.fill(); }
    },
  };
}

/** Fedai görünür ya da kaybolur */
export function fxVeil(x: number, y: number, appear: boolean): SceneFx {
  return {
    age: 0, dur: 0.55, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      for (let i = 0; i < 9; i++) {
        const u = c01((p - 0.03 * i) / 0.75); if (u <= 0 || u >= 1) continue;
        const a = (i * TAU) / 9, r = appear ? 0.12 + 0.42 * eo(u) : 0.5 - 0.36 * sm(u);
        oval(ctx, px + ts * (0.5 + Math.cos(a) * r), py + ts * (0.62 + Math.sin(a) * r * 0.7 - 0.2 * u), ts * (0.09 + 0.09 * u), ts * (0.08 + 0.07 * u), `rgba(38, 74, 70, ${(0.7 * Math.sin(u * Math.PI)).toFixed(2)})`);
      }
    },
  };
}
/** Gizlenmiş fedainin yerini ele veren titreşim */
export function drawVeilRipple(ctx: Ctx, x: number, y: number, ts: number, t: number, near: number): void {
  ctx.save(); ctx.strokeStyle = '#8fe6cc'; ctx.lineWidth = Math.max(1, ts * 0.03);
  for (let i = 0; i < 2; i++) { const u = (t * 0.55 + i * 0.5) % 1; ctx.globalAlpha = near * 0.5 * Math.sin(u * Math.PI); ctx.beginPath(); ctx.ellipse(x + ts * 0.5, y + ts * 0.84, ts * (0.10 + 0.26 * u), ts * (0.04 + 0.09 * u), 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

/** Son Kale: dört kalkan parçası kapanır, bir an tutar, dağılır */
export function fxStandFast(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.95, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.45), shut = eo(p / 0.22), go = sm((p - 0.6) / 0.4);
      ctx.globalAlpha *= Math.min(1, p / 0.08) * (1 - go);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const d = ts * (0.7 * (1 - shut) + 0.25 * go);
        unit(ctx, cx + sx * d - ts * 0.75, cy + sy * d * 0.6 - ts * 0.75, ts * 1.5, 100, () => {
          ctx.beginPath(); ctx.moveTo(50, 50); ctx.lineTo(50, sy < 0 ? 10 : 94);
          if (sy < 0) { ctx.quadraticCurveTo(50 + sx * 20, 12, 50 + sx * 34, 18); ctx.lineTo(50 + sx * 34, 50); } else { ctx.quadraticCurveTo(50 + sx * 30, 80, 50 + sx * 34, 50); }
          ctx.closePath(); ctx.fillStyle = 'rgba(194, 69, 63, 0.34)'; ctx.fill(); ctx.strokeStyle = '#f7d9a8'; ctx.lineWidth = 4; ctx.stroke();
        });
      }
    },
  };
}
export function fxShieldClang(x: number, y: number, dx: number): SceneFx {
  return {
    age: 0, dur: 0.26, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5 - dx * 0.32, y + 0.48); ctx.strokeStyle = '#ffe9c0'; ctx.lineWidth = Math.max(1.2, ts * 0.05 * (1 - p)); ctx.globalAlpha *= 1 - p;
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 5 - 0.5) * 2.4 + (dx > 0 ? Math.PI : 0), r0 = ts * (0.08 + 0.2 * p), r1 = ts * (0.18 + 0.36 * eo(p)); ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); } ctx.stroke();
    },
  };
}

/** Penceredeki sahne: elçi, iki sancak, kamp ateşinin ışığı (600×264) */
export function drawClanScene(ctx: Ctx, clan: ClanId, t: number): void {
  const c = CLANS[clan];
  ctx.save();
  ctx.fillStyle = vg(ctx, 0, 264, '#10131f', '#1a1f30'); ctx.fillRect(0, 0, 600, 264);
  // Taş duvar ve yer
  ctx.strokeStyle = 'rgba(120, 134, 170, 0.10)'; ctx.lineWidth = 2; ctx.beginPath();
  for (let r = 0; r < 5; r++) { ctx.moveTo(0, r * 40); ctx.lineTo(600, r * 40); for (let i = 0; i < 9; i++) { const x = i * 80 + (r % 2) * 40; ctx.moveTo(x, r * 40); ctx.lineTo(x, r * 40 + 40); } }
  ctx.stroke();
  ctx.fillStyle = vg(ctx, 196, 264, '#262d42', '#141826'); ctx.fillRect(0, 196, 600, 68);
  const fl = 0.86 + 0.08 * Math.sin(t * 7.3) + 0.06 * Math.sin(t * 12.1);
  const g = ctx.createRadialGradient(300, 250, 10, 300, 230, 330); g.addColorStop(0, `rgba(255, 164, 82, ${(0.42 * fl).toFixed(3)})`); g.addColorStop(1, 'rgba(255, 140, 60, 0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 600, 264);
  for (const x of [72, 380]) { ctx.save(); ctx.translate(x, 36); ctx.scale(1.6, 1.9); ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = INK; drawClanBanner(ctx, clan, t + x, 1, 86); ctx.restore(); }
  oval(ctx, 300, 246, 74, 13, 'rgba(3, 4, 10, 0.55)');
  ctx.save(); ctx.translate(184, 20); ctx.scale(2.32, 2.5); drawClanFigure(ctx, clan, t, { ...CALM, envoy: true, lead: true }); ctx.restore();
  for (let i = 0; i < 14; i++) { const u = (t * (0.10 + 0.08 * rnd(i, 1)) + rnd(i, 2)) % 1; ctx.fillStyle = `rgba(255, ${170 + Math.round(60 * rnd(i, 3))}, 110, ${(0.75 * Math.sin(u * Math.PI)).toFixed(2)})`; ctx.beginPath(); ctx.arc(600 * rnd(i, 4) + Math.sin(t + i) * 9, 262 - 230 * u, 1.6 + rnd(i, 5) * 1.4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = c.color; ctx.fillRect(0, 260, 600, 4);
  ctx.restore();
}
