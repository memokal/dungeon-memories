import { CLANS } from '../core/clans';
import { DungeonFloor, Tile, TrialId } from '../core/types';
import { drawClanBox, drawClanEmblem, drawPlinth, drawSealStone } from './clanfx';
import { DIRS } from '../core/trials';
import { drawGateSign, drawLidRune, drawMemoryAltar, drawSmelter, drawTwinPlate, drawValve, paintDeepWater } from './biomefx';
import { drawItemIcon } from './art';
import { fxBridge } from './filmfx';
import { drawFloorPlug, drawGreatBrazier, drawWell, drawWellStone } from './linkfx';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Sınav odalarının görünüşü: üç engel, dört nesne ve engellerin açılışı.

type Ctx = CanvasRenderingContext2D;

function unit(ctx: Ctx, x: number, y: number, ts: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(ts / 48, ts / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  draw();
  ctx.restore();
}

const PLANKS = ['#8a5a30', '#7a4d27', '#936238', '#80522b', '#8d5d33'];

/** Kapının bir tahtası; char: 0 sağlam, 1 kömür */
function plank(ctx: Ctx, i: number, dx = 0, dy = 0, turn = 0, char = 0, len = 1): void {
  const w = 7.6, h = 40 * len;
  ctx.save();
  ctx.translate(5 + i * w + w / 2 + dx, 4 + h / 2 + dy); ctx.rotate(turn);
  ctx.fillStyle = char > 0.5 ? '#2a201b' : PLANKS[i];
  ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, 1.5); ctx.fill();
  ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = char > 0.5 ? 'rgba(10, 6, 5, 0.7)' : 'rgba(48, 27, 11, 0.55)'; ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(-w * 0.12, -h * 0.42); ctx.lineTo(-w * 0.2, h * 0.2); ctx.moveTo(w * 0.22, -h * 0.1); ctx.lineTo(w * 0.14, h * 0.42); ctx.stroke();
  ctx.restore();
}

function hinges(ctx: Ctx): void {
  for (const by of [11, 34]) {
    ctx.fillStyle = '#4a5266'; ctx.beginPath(); ctx.roundRect(4, by, 40, 4.4, 1.4); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = '#9aa5bd'; for (const nx of [9, 24, 39]) { ctx.beginPath(); ctx.arc(nx, by + 2.2, 1.1, 0, TAU); ctx.fill(); }
  }
}

/** Av evinin odun kapısı. hit: kaç darbe yediği */
export function drawWoodDoor(ctx: Ctx, x: number, y: number, ts: number, hit = 0): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#1a100a'; ctx.beginPath(); ctx.roundRect(2, 1, 44, 46, 2); ctx.fill();
    for (let i = 0; i < 5; i++) if (!(hit > 1 && i === 2)) plank(ctx, i);
    if (hit > 1) { plank(ctx, 2, 0, 0, 0, 0, 0.36); plank(ctx, 2, 0, 30, 0.08, 0, 0.26); }
    hinges(ctx);
    ctx.strokeStyle = '#d3b071'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(37, 25, 3.4, 0, TAU); ctx.stroke();
    if (hit > 0) {
      ctx.strokeStyle = '#e0b983'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(11, 19); ctx.lineTo(20, 28); ctx.moveTo(14, 18); ctx.lineTo(18, 22); ctx.stroke();
      ctx.strokeStyle = '#26160b'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(12, 21); ctx.lineTo(19, 27.5); ctx.stroke();
    }
  });
}

/** Evin kütük duvarı: arka plana 24 piksellik karede çizilir. face: önü açık (yüzü görünen) duvar */
export function paintLogWall(ctx: Ctx, x: number, y: number, ts: number, face: boolean): void {
  ctx.fillStyle = '#23150c'; ctx.fillRect(x, y, ts, ts);
  if (!face) {
    ctx.fillStyle = '#5a3b22'; ctx.fillRect(x + 1, y + 1, ts - 2, ts - 2);
    ctx.fillStyle = '#6e4a2b'; ctx.fillRect(x + 1, y + 1, ts - 2, 3);
    return;
  }
  for (let i = 0; i < 4; i++) {
    const ly = y + i * 6;
    ctx.fillStyle = i % 2 ? '#6b4627' : '#75502e'; ctx.fillRect(x, ly, ts, 5);
    ctx.fillStyle = '#946a40'; ctx.fillRect(x, ly, ts, 1);
    ctx.fillStyle = '#4b2f19'; ctx.fillRect(x, ly + 4, ts, 1);
    ctx.fillStyle = 'rgba(40, 23, 10, 0.55)'; ctx.fillRect(x + (i % 2 ? 4 : 13), ly + 2, 6, 1);
  }
}

/**
 * Evin çatısı: kapı açılana kadar içeriyi örter. (x0, y0, w, h) CSS pikseli, k: 1 kapalı, 0 yok.
 * Işık sol üstten gelir; üst yamaç açık, alt yamaç koyu.
 */
export function drawHutRoof(ctx: Ctx, x: number, y: number, w: number, h: number, ts: number, k: number, door: { x: number; y: number; dy: number }): void {
  // Çatı bir kez çizilir, sonra resim olarak basılır.
  const key = `${Math.round(w)}|${Math.round(h)}|${Math.round(door.x - x)}|${door.dy}`, pad = Math.ceil(ts * 0.6), dpr = 2;
  if (roofCache?.key !== key) {
    const cv = document.createElement('canvas');
    cv.width = Math.ceil((w + pad * 2) * dpr); cv.height = Math.ceil((h + pad * 2) * dpr);
    const c = cv.getContext('2d')!;
    c.scale(dpr, dpr);
    paintRoof(c, pad, pad, w, h, ts, { x: door.x - x + pad, dy: door.dy });
    roofCache = { key, cv };
  }
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.drawImage(roofCache.cv, x - pad, y - pad, w + pad * 2, h + pad * 2);
  ctx.restore();
}

let roofCache: { key: string; cv: HTMLCanvasElement } | null = null;

function paintRoof(ctx: Ctx, x0: number, y0: number, w: number, h: number, ts: number, door: { x: number; dy: number }): void {
  ctx.save();
  const o = ts * 0.14, L = x0 - o, Rr = x0 + w + o, top = y0 - o, bot = y0 + h + o * 0.6, ridge = top + (bot - top) * 0.42;
  ctx.fillStyle = 'rgba(4, 6, 8, 0.45)'; ctx.beginPath(); ctx.roundRect(L + 2, top + 5, Rr - L, bot - top + 3, 4); ctx.fill();
  const row = ts * 0.27, tone = ['#7c5a34', '#87633a', '#74522e', '#815d36'], low = ['#5f4326', '#694b2b', '#583d22', '#634728'];
  const slope = (a: number, b: number, cols: string[]) => {
    const n = Math.max(1, Math.round((b - a) / row)), rh = (b - a) / n;
    // Alttan yukarı: her sıra altındakinin üstüne biner, uçları yuvarlak.
    for (let r = n - 1; r >= 0; r--) {
      const sw = ts * 0.34;
      for (let i = -1; L + i * sw < Rr; i++) {
        const sx = Math.max(L, L + (i + (r % 2) * 0.5) * sw), ex = Math.min(Rr, L + (i + 1 + (r % 2) * 0.5) * sw);
        if (ex <= sx) continue;
        ctx.fillStyle = cols[Math.floor(rnd(r * 7.3 + a, i + 3) * cols.length)];
        ctx.beginPath(); ctx.roundRect(sx, a + r * rh, ex - sx, rh * 1.3, [0, 0, sw * 0.38, sw * 0.38]); ctx.fill();
        ctx.strokeStyle = 'rgba(22, 12, 5, 0.62)'; ctx.lineWidth = 1.1; ctx.stroke();
      }
    }
  };
  slope(top, ridge, tone); slope(ridge, bot, low);
  ctx.fillStyle = '#a27a49'; ctx.fillRect(L, ridge - ts * 0.05, Rr - L, ts * 0.1);
  ctx.fillStyle = 'rgba(24, 13, 6, 0.6)'; ctx.fillRect(L, ridge + ts * 0.05, Rr - L, 1.6);
  // Yosun: evin ne zamandır burada durduğu
  for (let i = 0; i < 7; i++) {
    const mx = L + (Rr - L) * rnd(x0, i + 1), my = top + (bot - top) * (0.1 + 0.85 * rnd(y0, i + 5));
    ctx.fillStyle = i % 2 ? 'rgba(74, 122, 66, 0.55)' : 'rgba(52, 96, 58, 0.55)';
    ctx.beginPath(); ctx.ellipse(mx, my, ts * (0.09 + 0.1 * rnd(x0, i)), ts * 0.05, 0, 0, TAU); ctx.fill();
  }
  const cx = Rr - ts * 0.75, cy = top + ts * 0.12;
  ctx.fillStyle = '#596177'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, ts * 0.035);
  ctx.beginPath(); ctx.roundRect(cx, cy, ts * 0.4, ts * 0.42, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#171a24'; ctx.fillRect(cx + ts * 0.08, cy + ts * 0.07, ts * 0.24, ts * 0.13);
  ctx.beginPath(); ctx.rect(L, top, Rr - L, bot - top); ctx.stroke();
  // Kapının üstünde geyik boynuzu
  if (door.dy < 0) {
    const ax = door.x + ts / 2, ay = bot - ts * 0.1;
    for (const s of [-1, 1]) {
      for (const [col, lw] of [[INK, 0.1], ['#e4d5b4', 0.055]] as const) {
        ctx.strokeStyle = col; ctx.lineWidth = ts * lw; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ax + s * ts * 0.05, ay);
        ctx.quadraticCurveTo(ax + s * ts * 0.32, ay - ts * 0.02, ax + s * ts * 0.34, ay - ts * 0.34);
        ctx.moveTo(ax + s * ts * 0.24, ay - ts * 0.05); ctx.lineTo(ax + s * ts * 0.19, ay - ts * 0.25);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#c9a877'; ctx.beginPath(); ctx.ellipse(ax, ay, ts * 0.09, ts * 0.11, 0, 0, TAU); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

export function flame(ctx: Ctx, x: number, base: number, h: number, w: number, sway: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x - w, base);
  ctx.quadraticCurveTo(x - w * 1.1, base - h * 0.45, x + sway * 0.4, base - h * 0.7);
  ctx.quadraticCurveTo(x + sway * 0.6, base - h * 0.85, x + sway, base - h);
  ctx.quadraticCurveTo(x + w * 0.7 + sway * 0.4, base - h * 0.6, x + w, base);
  ctx.closePath(); ctx.fill();
}

/** Taşla çevrili kamp ateşi. k: 1 yanıyor, 0 sönmüş */
export function drawCampfire(ctx: Ctx, x: number, y: number, ts: number, t: number, k = 1): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = 'rgba(12, 10, 12, 0.55)'; ctx.beginPath(); ctx.ellipse(24, 36, 19, 8.6, 0, 0, TAU); ctx.fill();
    const stone = (a: number, i: number) => {
      const sx = 24 + Math.cos(a) * 17, sy = 36 + Math.sin(a) * 7.4, r = 4 + 1.2 * rnd(i, 5);
      ctx.fillStyle = ['#6d7488', '#5c6377', '#7b8296'][i % 3];
      ctx.beginPath(); ctx.ellipse(sx, sy, r, r * 0.78, rnd(i, 2), 0, TAU); ctx.fill(); ctx.stroke();
      if (k > 0.05) { ctx.fillStyle = `rgba(255, 170, 90, ${(0.30 * k).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(sx + (24 - sx) * 0.10, sy - 1.2, r * 0.6, r * 0.36, 0, 0, TAU); ctx.fill(); }
    };
    // Arka taşlar, odun, alev, ön taşlar
    for (let i = 0; i < 4; i++) stone(Math.PI + (i + 0.5) * Math.PI / 4, i);
    for (const [x0, y0, x1, y1] of [[13, 39, 33, 30], [35, 39, 15, 30], [24, 41, 24, 29]]) {
      ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 7.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = k > 0.5 ? '#6b3d1e' : '#2e2a2c'; ctx.lineWidth = 4.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.fillStyle = k > 0.05 ? '#d98a45' : '#4a4446'; ctx.beginPath(); ctx.arc(x0, y0, 2, 0, TAU); ctx.fill();
    }
    if (k > 0.02) {
      for (let i = 0; i < 3; i++) {
        const px = [17, 31, 24][i], w = Math.sin(t * (5.6 + i * 1.3) + i * 2.1), h = ([20, 19, 29][i] + 3 * w) * k;
        flame(ctx, px, 37, h, [6, 6, 8][i], w * 2.6, '#c8401c');
        flame(ctx, px, 37, h * 0.70, [4.2, 4.2, 5.8][i], w * 2, '#f08a2c');
        flame(ctx, px, 37, h * 0.40, [2.4, 2.4, 3.6][i], w * 1.2, '#ffd98a');
      }
      for (let i = 0; i < 4; i++) {
        const u = (t * (0.42 + 0.12 * rnd(i, 4)) + rnd(i, 6)) % 1;
        ctx.fillStyle = `rgba(255, 186, 96, ${((1 - u) * 0.85 * k).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(16 + 16 * rnd(i, 1) + Math.sin(t * 2 + i * 2) * 3, 24 - u * 26, 1.2 * (1 - u * 0.5), 0, TAU); ctx.fill();
      }
    }
    for (let i = 0; i < 5; i++) stone((i + 0.5) * Math.PI / 5, i + 4);
    if (k < 0.98) {
      // Sönmüş ateşten ince duman
      ctx.strokeStyle = `rgba(170, 178, 196, ${(0.28 * (1 - k)).toFixed(2)})`; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(24, 30);
      for (let i = 1; i <= 5; i++) ctx.lineTo(24 + Math.sin(t * 1.3 + i * 0.9) * i * 0.9, 30 - i * 5.4);
      ctx.stroke();
    }
  });
}

/** Taş yarıktan çıkan, hiç sönmeyen alev. k: 1 yanıyor, 0 söndü */
export function drawFlameGate(ctx: Ctx, x: number, y: number, ts: number, t: number, k = 1): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#1a1c26'; ctx.beginPath(); ctx.roundRect(3, 34, 42, 11, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k > 0.05 ? '#7a2a10' : '#0d0e14'; ctx.beginPath(); ctx.roundRect(7, 37, 34, 5, 2); ctx.fill();
    if (k <= 0.02) return;
    for (let i = 0; i < 5; i++) {
      const px = 9 + i * 7.5, w = Math.sin(t * (6.2 + rnd(i, 3) * 3) + i * 1.9);
      const h = (25 + 9 * rnd(i, 1) + 4 * w) * k;
      flame(ctx, px, 41, h, 6.4, w * 2.6, '#c8401c');
      flame(ctx, px, 41, h * 0.70, 4.6, w * 2, '#f08a2c');
      flame(ctx, px, 41, h * 0.40, 2.8, w * 1.2, '#ffd98a');
    }
  });
}

/** Demir parmaklık. up: 0 kapalı, 1 kalkmış */
export function drawIronGate(ctx: Ctx, x: number, y: number, ts: number, up = 0): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#10131c'; ctx.fillRect(2, 41, 44, 4);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, -2, 48, 48); ctx.clip();
    const top = -up * 40;
    for (let i = 0; i < 5; i++) {
      const bx = 6 + i * 9;
      ctx.fillStyle = '#56607a'; ctx.fillRect(bx - 1.9, top, 3.8, 41);
      ctx.fillStyle = '#97a3c0'; ctx.fillRect(bx - 1.9, top, 1.2, 41);
      ctx.fillStyle = '#394158'; ctx.beginPath(); ctx.moveTo(bx - 2.6, top + 40); ctx.lineTo(bx + 2.6, top + 40); ctx.lineTo(bx, top + 46); ctx.closePath(); ctx.fill();
    }
    for (const by of [9, 25]) {
      ctx.fillStyle = '#434c64'; ctx.fillRect(2, top + by, 44, 4.6);
      ctx.fillStyle = '#8894b2'; ctx.fillRect(2, top + by, 44, 1.2);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = '#c2a468'; ctx.fillRect(5 + i * 9, top + by + 1.4, 2, 2); }
    }
    ctx.restore();
    ctx.fillStyle = '#2a3145'; ctx.fillRect(0, -2, 48, 4);
  });
}

export function drawRune(ctx: Ctx, rune: number, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  if (rune === 0) { ctx.arc(cx, cy, r, 0.75 * Math.PI, 2.05 * Math.PI); ctx.quadraticCurveTo(cx + r * 0.05, cy + r * 0.25, cx - r * 0.7, cy + r * 0.7); }
  else if (rune === 1) { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r * 1.12; ctx.lineTo(cx + Math.cos(a) * q, cy + r * 0.08 + Math.sin(a) * q); } ctx.closePath(); }
  else if (rune === 2) { ctx.moveTo(cx, cy - r); ctx.quadraticCurveTo(cx + r * 1.1, cy + r * 0.2, cx, cy + r); ctx.quadraticCurveTo(cx - r * 1.1, cy + r * 0.2, cx, cy - r); ctx.moveTo(cx, cy + r * 0.6); ctx.lineTo(cx, cy); }
  else if (rune === 3) { ctx.moveTo(cx, cy + r); ctx.lineTo(cx, cy - r); ctx.moveTo(cx, cy + r * 0.3); ctx.lineTo(cx - r * 0.8, cy - r * 0.4); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.8, cy - r * 0.7); }
  else { for (const o of [-0.45, 0.45]) { ctx.moveTo(cx - r, cy + o * r); ctx.quadraticCurveTo(cx - r * 0.5, cy + o * r - r * 0.7, cx, cy + o * r); ctx.quadraticCurveTo(cx + r * 0.5, cy + o * r + r * 0.7, cx + r, cy + o * r); } }
  ctx.stroke();
}

const RUNE_LIT = '#8fe9ff';

/** Rün taşı. lit: 0 sönük, 1 yanıyor · shake: yanlış basış */
export function drawRuneStone(ctx: Ctx, x: number, y: number, ts: number, rune: number, lit: number, shake = 0): void {
  unit(ctx, x + shake * ts * 0.05, y, ts, () => {
    oval(ctx, 24, 43, 15, 4, 'rgba(4, 6, 10, 0.55)');
    const g = ctx.createLinearGradient(10, 0, 38, 0);
    g.addColorStop(0, '#7d88a2'); g.addColorStop(0.5, '#5b657e'); g.addColorStop(1, '#383f53');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(11, 42); ctx.lineTo(13, 14); ctx.quadraticCurveTo(24, 3, 35, 14); ctx.lineTo(37, 42); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#232938'; ctx.beginPath(); ctx.arc(24, 24, 10.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8b95ad'; ctx.lineWidth = 2.4; drawRune(ctx, rune, 24, 24, 6.4);
    if (lit > 0) { ctx.globalAlpha *= lit; ctx.strokeStyle = RUNE_LIT; ctx.lineWidth = 3; drawRune(ctx, rune, 24, 24, 6.4); }
  });
}

/** Yanlış taşın çarpmasının kahramana vardığı an */
export const RUNE_SHOCK_AT = 0.34;
/** Yanlış taş: rün kızarır, boşalan akım kahramana atlar, taş tüterek soğur. hard: 0-1, kaçıncı yanlışsa o kadar sert */
export function fxRuneShock(x0: number, y0: number, x1: number, y1: number, rune: number, hard: number): SceneFx {
  const seed = x0 * 5.3 + y0 * 2.9, hit = RUNE_SHOCK_AT, end = 0.98;
  return {
    age: 0, dur: end, layer: 'top',
    draw: (ctx, css, ts, _p, age, t) => {
      const [sx, sy] = css(x0 + 0.5, y0 + 0.5), [hx, hy] = css(x1 + 0.5, y1 + 0.45), flick = Math.floor(t * 28);
      const heat = sm(age / (hit - 0.06)) * (1 - sm((age - hit - 0.10) / 0.42));
      const arc = (ax: number, ay: number, bx: number, by: number, n: number, sway: number, key: number) => {
        ctx.beginPath(); ctx.moveTo(ax, ay);
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        for (let k = 1; k <= n; k++) { const q = k / n, j = k === n ? 0 : (rnd(flick + key, k) - 0.5) * sway; ctx.lineTo(ax + dx * q - (dy / len) * j, ay + dy * q + (dx / len) * j); }
      };
      ctx.save();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (heat > 0.01) {
        ctx.save();
        ctx.globalAlpha = heat; ctx.translate(sx, sy); ctx.scale(ts / 48, ts / 48);
        ctx.strokeStyle = 'rgba(230, 74, 34, 0.42)'; ctx.lineWidth = 6.4; drawRune(ctx, rune, 0, 0, 6.4);
        ctx.strokeStyle = '#ffb466'; ctx.lineWidth = 2.8; drawRune(ctx, rune, 0, 0, 6.4);
        ctx.restore();
        // Akım boşalmadan önce taşın yüzünde gezinir
        for (let i = 0; i < 2 + Math.round(hard * 2); i++) {
          const a = rnd(seed + flick, i) * TAU, r = ts * (0.20 + 0.10 * rnd(flick, i + 5));
          ctx.strokeStyle = `rgba(255, 206, 150, ${(0.8 * heat).toFixed(2)})`; ctx.lineWidth = 1.2;
          arc(sx + Math.cos(a) * r, sy + Math.sin(a) * r, sx + Math.cos(a + 0.9) * r, sy + Math.sin(a + 0.9) * r, 3, ts * 0.10, i * 7); ctx.stroke();
        }
      }
      const reach = c01((age - hit + 0.05) / 0.05), fade = 1 - c01((age - hit - 0.03) / 0.17);
      if (reach > 0 && fade > 0) {
        for (let i = 0; i < (hard > 0.45 ? 2 : 1); i++) {
          const ex = sx + (hx - sx) * reach, ey = sy + (hy - sy) * reach, w = (i ? 0.6 : 1) * (1 + 0.7 * hard);
          ctx.strokeStyle = `rgba(232, 92, 44, ${(0.46 * fade).toFixed(2)})`; ctx.lineWidth = 5.4 * w; arc(sx, sy, ex, ey, 6, ts * 0.30, i * 31); ctx.stroke();
          ctx.strokeStyle = `rgba(255, 238, 214, ${(0.95 * fade).toFixed(2)})`; ctx.lineWidth = 1.8 * w; arc(sx, sy, ex, ey, 6, ts * 0.30, i * 31); ctx.stroke();
        }
      }
      // Akım kahramanın üstünde sönerek dolaşır
      const linger = c01((age - hit) / 0.04) * (1 - sm((age - hit - 0.08) / 0.36));
      if (linger > 0.02) for (let i = 0; i < 3 + Math.round(hard * 3); i++) {
        const ox = (rnd(seed, i) - 0.5) * ts * 0.44, oy = (rnd(seed, i + 9) - 0.6) * ts * 0.62;
        ctx.strokeStyle = `rgba(255, 196, 132, ${(0.85 * linger).toFixed(2)})`; ctx.lineWidth = 1.4;
        arc(hx + ox, hy + oy, hx + ox + (rnd(flick, i) - 0.5) * ts * 0.36, hy + oy + ts * (0.10 + 0.14 * rnd(flick, i + 3)), 3, ts * 0.12, i * 13); ctx.stroke();
      }
      // Soğuyan taşın dumanı
      const smoke = c01((age - hit - 0.02) / (end - hit - 0.02));
      if (smoke > 0) for (let i = 0; i < 4; i++) {
        const u = c01(smoke * 1.25 - i * 0.08);
        if (u <= 0 || u >= 1) continue;
        ctx.fillStyle = `rgba(150, 146, 150, ${(0.34 * Math.sin(u * Math.PI)).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(sx + (rnd(seed, i + 20) - 0.5) * ts * 0.34 + Math.sin(u * 4 + i) * ts * 0.04, sy - ts * (0.16 + 0.52 * u), ts * (0.05 + 0.09 * u), 0, TAU); ctx.fill();
      }
      ctx.restore();
    },
  };
}

/** Kitabe: rünler okunacak sırayla alt alta */
export function drawTablet(ctx: Ctx, x: number, y: number, ts: number, order: number[]): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 44, 17, 4, 'rgba(4, 6, 10, 0.55)');
    const g = ctx.createLinearGradient(0, 2, 0, 44);
    g.addColorStop(0, '#9a917c'); g.addColorStop(1, '#5d5648');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(9, 43); ctx.lineTo(9, 8); ctx.quadraticCurveTo(24, -2, 39, 8); ctx.lineTo(39, 43); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#373227'; ctx.beginPath(); ctx.roundRect(13, 8, 22, 32, 2); ctx.fill();
    const many = order.length > 3, gap = many ? 7.7 : 10.4;
    ctx.strokeStyle = '#f0ddb0'; ctx.lineWidth = many ? 1.6 : 2;
    order.forEach((r, i) => drawRune(ctx, r, 24, 24 + (i - (order.length - 1) / 2) * gap, many ? 2.9 : 3.9));
  });
}

/** Duvar kolu. pull: 0 yukarıda, 1 inik */
export function drawLever(ctx: Ctx, x: number, y: number, ts: number, pull: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 43, 15, 4, 'rgba(4, 6, 10, 0.55)');
    ctx.fillStyle = '#4a546c'; ctx.beginPath(); ctx.roundRect(10, 30, 28, 13, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7683a0'; ctx.fillRect(12, 31.5, 24, 2);
    ctx.fillStyle = '#151924'; ctx.beginPath(); ctx.roundRect(17, 34, 14, 5, 2); ctx.fill();
    const a = -0.75 + pull * 1.5, ex = 24 + Math.sin(a) * 25, ey = 36 - Math.cos(a) * 25;
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(24, 36); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#a3afc9'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(24, 36); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.fillStyle = '#b4392f'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e88a78'; ctx.beginPath(); ctx.arc(ex - 1.5, ey - 1.7, 1.4, 0, TAU); ctx.fill();
  });
}

/** Lahit. open: 0 kapalı, 1 kapağı yana kaymış */
export function drawSarcophagus(ctx: Ctx, x: number, y: number, ts: number, open: number, glow?: string): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#4a5469'; ctx.beginPath(); ctx.roundRect(8, 5, 32, 39, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#67738f'; ctx.fillRect(10, 6.2, 28, 2.6);
    ctx.fillStyle = '#0b0d15'; ctx.beginPath(); ctx.roundRect(12.5, 10.5, 23, 28.5, 2); ctx.fill();
    ctx.fillStyle = '#1b2030'; ctx.fillRect(12.5, 10.5, 23, 4.5);
    const s = sm(open);
    ctx.save();
    ctx.translate(24 + 19 * s, 24 + 4 * s); ctx.rotate(0.2 * s);
    ctx.fillStyle = '#7a86a3'; ctx.beginPath(); ctx.roundRect(-14, -17, 28, 33, 3.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8f9bb8'; ctx.beginPath(); ctx.roundRect(-10.5, -13.5, 21, 26, 2.5); ctx.fill();
    // Kapakta kollarını kavuşturmuş ölü
    ctx.strokeStyle = '#56617c'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.arc(0, -7, 3.6, 0, TAU);
    ctx.moveTo(-6, 9.5); ctx.lineTo(-5, -1); ctx.quadraticCurveTo(0, -4, 5, -1); ctx.lineTo(6, 9.5);
    ctx.moveTo(-4.6, 1.6); ctx.lineTo(3.4, 5.6); ctx.moveTo(4.6, 1.6); ctx.lineTo(-3.4, 5.6); ctx.stroke();
    if (glow && s < 1) {
      ctx.globalAlpha *= 1 - s; ctx.strokeStyle = glow; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-12.4, -15.4, 24.8, 29.8, 3); ctx.stroke();
    }
    ctx.restore();
  });
}

/** Ağırlık levhası. down: 0 kalkık, 1 çökmüş */
export function drawPlate(ctx: Ctx, x: number, y: number, ts: number, down: number): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#12151e'; ctx.beginPath(); ctx.roundRect(5, 11, 38, 31, 4); ctx.fill();
    const lift = 4 * (1 - down);
    ctx.fillStyle = '#3a4257'; ctx.beginPath(); ctx.roundRect(8, 14, 32, 25, 3); ctx.fill();
    ctx.fillStyle = down > 0.5 ? '#6b7690' : '#8491af'; ctx.beginPath(); ctx.roundRect(8, 14 - lift, 32, 24, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = down > 0.5 ? '#ffd98a' : '#c2a468'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(13, 18.5 - lift, 22, 15, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, 21 - lift); ctx.lineTo(24, 30 - lift); ctx.moveTo(20, 27 - lift); ctx.lineTo(24, 31 - lift); ctx.lineTo(28, 27 - lift); ctx.stroke();
  });
}

/** Uçurumun karosu: uzak kenarda aşağı inen kaya yüzü, gerisi karanlık. Komşular da boşluksa kenar çizilmez. */
export function paintChasm(ctx: Ctx, x: number, y: number, ts: number, open: { n: boolean; s: boolean; w: boolean; e: boolean }): void {
  const u = ts / 24, R = (col: string, a: number, b: number, w: number, h: number) => { ctx.fillStyle = col; ctx.fillRect(x + a * u, y + b * u, w * u, h * u); };
  R('#04050a', 0, 0, 24, 24);
  if (!open.n) {
    R('#6f7b99', 0, 0, 24, 1); R('#39425c', 0, 1, 24, 4); R('#262d42', 0, 5, 24, 5); R('#171c2b', 0, 10, 24, 4); R('#0c0f19', 0, 14, 24, 4);
    R('#161b29', 0, 5, 24, 1); R('#161b29', 9, 1, 1, 4); R('#161b29', 17, 5, 1, 5); R('#10141f', 5, 5, 1, 5); R('#0c0f19', 12, 10, 1, 4);
  }
  if (!open.w) { R('#4a5470', 0, 0, 1, 24); R('#1f2536', 1, 0, 2, 24); R('#10141f', 3, 0, 1, 24); }
  if (!open.e) { R('#4a5470', 23, 0, 1, 24); R('#1f2536', 21, 0, 2, 24); R('#10141f', 20, 0, 1, 24); }
  if (!open.s) { R('#2a3146', 0, 22, 24, 1); R('#7885a4', 0, 23, 24, 1); }
}

/** Gözcü Kapı. up: 0 kapalı, 1 kalkmış · lid: göz kapağı, 1 kapalı · (lx, ly): baktığı yön */
export function drawEyeGate(ctx: Ctx, x: number, y: number, ts: number, up: number, lid: number, lx: number, ly: number, t: number): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#10131c'; ctx.fillRect(1, 41, 46, 5);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, -2, 48, 48); ctx.clip();
    ctx.translate(0, -up * 44);
    const g = ctx.createLinearGradient(0, 0, 0, 44);
    g.addColorStop(0, '#69748f'); g.addColorStop(1, '#3b4359');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(3, 1, 42, 43, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(16, 19, 30, 0.7)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(4, 11); ctx.lineTo(44, 11); ctx.moveTo(4, 35); ctx.lineTo(44, 35); ctx.moveTo(24, 1); ctx.lineTo(24, 11); ctx.moveTo(24, 35); ctx.lineTo(24, 44); ctx.stroke();
    ctx.fillStyle = '#c2a468'; for (const [bx, by] of [[8, 6], [40, 6], [8, 39.5], [40, 39.5]]) { ctx.beginPath(); ctx.arc(bx, by, 1.6, 0, TAU); ctx.fill(); }
    // Göz: yuva, ak, bebek, taş kapaklar
    const eye = (w: number, h: number) => { ctx.beginPath(); ctx.moveTo(24 - w, 23); ctx.quadraticCurveTo(24, 23 - h * 2, 24 + w, 23); ctx.quadraticCurveTo(24, 23 + h * 2, 24 - w, 23); ctx.closePath(); };
    ctx.fillStyle = '#1a1e2b'; eye(18, 11); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    eye(15.5, 8.6); ctx.fillStyle = '#ded3b4'; ctx.fill();
    ctx.save(); ctx.clip();
    const ix = 24 + lx * 6, iy = 23 + ly * 3.4;
    ctx.fillStyle = '#b8671f'; ctx.beginPath(); ctx.arc(ix, iy, 6.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e9a03c'; ctx.beginPath(); ctx.arc(ix, iy, 4.6, 0, TAU); ctx.fill();
    ctx.fillStyle = '#150d08'; ctx.beginPath(); ctx.ellipse(ix, iy, 1.7 + 0.3 * Math.sin(t * 2.1), 4.6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255, 250, 236, 0.9)'; ctx.beginPath(); ctx.arc(ix - 2.2, iy - 2.6, 1.3, 0, TAU); ctx.fill();
    ctx.fillStyle = '#58627c'; const c = 10 * c01(lid);
    ctx.fillRect(6, 11, 36, 3 + c); ctx.fillRect(6, 35 - 3 - c, 36, 4 + c);
    ctx.fillStyle = '#262c3d'; ctx.fillRect(6, 13 + c, 36, 1.4); ctx.fillRect(6, 31.6 - c, 36, 1.4);
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#2a3145'; ctx.fillRect(0, -2, 48, 4);
  });
}

/** Ayna Odası'nın kapı üstündeki kristali. lit: 0 sönük, 1 ışık vuruyor */
export function drawCrystal(ctx: Ctx, x: number, y: number, ts: number, lit: number, t: number): void {
  unit(ctx, x, y, ts, () => {
    const gem = () => { ctx.beginPath(); ctx.moveTo(24, -9); ctx.lineTo(31, -2); ctx.lineTo(28, 8); ctx.lineTo(20, 8); ctx.lineTo(17, -2); ctx.closePath(); };
    if (lit > 0.02) {
      const g = ctx.createRadialGradient(24, 0, 1, 24, 0, 21 + Math.sin(t * 3) * 1.2);
      g.addColorStop(0, `rgba(255, 238, 178, ${(0.6 * lit).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 226, 140, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(24, 0, 23, 0, TAU); ctx.fill();
    }
    ctx.fillStyle = '#c2a468'; ctx.beginPath(); ctx.roundRect(17, 6, 14, 5, 1.5); ctx.fill(); ctx.stroke();
    gem(); ctx.fillStyle = '#5a7390'; ctx.fill();
    if (lit > 0.02) { ctx.save(); ctx.globalAlpha *= lit; ctx.fillStyle = '#ffe9ad'; gem(); ctx.fill(); ctx.restore(); }
    gem(); ctx.stroke();
    ctx.strokeStyle = lit > 0.5 ? '#fffbe8' : '#9fb9d2'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(20, -2); ctx.lineTo(28, -2); ctx.moveTo(24, -7); ctx.lineTo(22, -2); ctx.lineTo(24, 6); ctx.stroke();
  });
}

/** Işığın çıktığı taş fener; (dx, dy) ağzının baktığı yön */
export function drawLamp(ctx: Ctx, x: number, y: number, ts: number, dx: number, dy: number, t: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 43, 15, 4, 'rgba(4, 6, 10, 0.55)');
    ctx.fillStyle = '#4a546c'; ctx.beginPath(); ctx.roundRect(13, 32, 22, 11, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7683a0'; ctx.fillRect(15, 33.5, 18, 2);
    ctx.fillStyle = '#3a4358'; ctx.beginPath(); ctx.roundRect(11, 8, 26, 25, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c2a468'; ctx.fillRect(12, 12, 24, 2); ctx.fillRect(12, 27.5, 24, 2);
    const w = 0.85 + 0.15 * Math.sin(t * 5.3), mx = 24 + dx * 9, my = 20.5 + dy * 8;
    const g = ctx.createRadialGradient(mx, my, 1, mx, my, 15 * w);
    g.addColorStop(0, 'rgba(255, 240, 190, 0.95)'); g.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = '#ffe9ad'; ctx.beginPath(); ctx.ellipse(mx, my, dx ? 4 : 7.5, dy ? 4 : 7, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 15, 0, TAU); ctx.fill();
  });
}

/** Döner ayna. turn: 0 eğik (/), 1 öbür yana eğik (\\); arası dönerken */
export function drawMirror(ctx: Ctx, x: number, y: number, ts: number, turn: number, lit: boolean): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 42, 17, 5, 'rgba(4, 6, 10, 0.55)');
    ctx.fillStyle = '#3f485d'; ctx.beginPath(); ctx.ellipse(24, 36, 16, 8, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6d7996'; ctx.beginPath(); ctx.ellipse(24, 33.5, 14, 6.4, 0, 0, TAU); ctx.fill(); ctx.stroke();
    // Taban çizgisi dönerken levha da yatay kısalır, yüzü hep görünür.
    const a = -Math.PI / 4 + sm(turn) * Math.PI / 2, cx = Math.cos(a) * 14, cy = Math.sin(a) * 9, H = 21, by = 31;
    const slab = (g: number) => { ctx.beginPath(); ctx.moveTo(24 - cx - g, by - cy + g); ctx.lineTo(24 + cx + g, by + cy + g); ctx.lineTo(24 + cx + g, by + cy - H - g); ctx.lineTo(24 - cx - g, by - cy - H - g); ctx.closePath(); };
    ctx.fillStyle = '#c2a468'; slab(2); ctx.fill(); ctx.stroke();
    const g = ctx.createLinearGradient(24 - cx, by - H, 24 + cx, by);
    g.addColorStop(0, lit ? '#fff6d8' : '#dcecf6'); g.addColorStop(0.5, lit ? '#ffdf94' : '#8fb0c6'); g.addColorStop(1, lit ? '#d9a24c' : '#4d6a84');
    ctx.fillStyle = g; slab(-0.6); ctx.fill(); ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(24 - cx * 0.6, by - cy * 0.6 - H * 0.35); ctx.lineTo(24 - cx * 0.1, by - cy * 0.1 - H * 0.85); ctx.stroke();
  });
}

/** Fenerden aynalara giden ışık; len: şu an ulaştığı uzunluk (kare) */
export function drawBeam(ctx: Ctx, css: (x: number, y: number) => [number, number], ts: number, pts: Array<{ x: number; y: number }>, len: number, t: number): void {
  if (pts.length < 2 || len <= 0) return;
  const at: Array<[number, number]> = [];
  let left = len;
  for (let i = 1; i < pts.length && left > 0; i++) {
    const a = pts[i - 1], b = pts[i], d = Math.abs(b.x - a.x) + Math.abs(b.y - a.y), u = Math.min(1, left / d);
    if (i === 1) at.push(css(a.x + 0.5, a.y + 0.43));
    at.push(css(a.x + (b.x - a.x) * u + 0.5, a.y + (b.y - a.y) * u + 0.43));
    left -= d;
  }
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const w = 1 + 0.06 * Math.sin(t * 4);
  for (const [lw, col] of [[0.30, 'rgba(255, 220, 130, 0.13)'], [0.15, 'rgba(255, 230, 150, 0.28)'], [0.05, 'rgba(255, 246, 214, 0.85)']] as const) {
    ctx.strokeStyle = col; ctx.lineWidth = ts * lw * w;
    ctx.beginPath(); at.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
  // Işığın içinde yüzen toz
  for (let i = 1; i < at.length; i++) {
    const [ax, ay] = at[i - 1], [bx, by] = at[i], n = Math.ceil(Math.hypot(bx - ax, by - ay) / ts);
    for (let j = 0; j < n; j++) {
      const u = (rnd(i, j) + t * 0.05) % 1, o = Math.sin(t * 0.9 + j * 2.1 + i) * ts * 0.09;
      oval(ctx, ax + (bx - ax) * u + (by === ay ? 0 : o), ay + (by - ay) * u + (by === ay ? o : 0), 1.1, 1.1, `rgba(255, 250, 230, ${(0.8 * Math.sin(u * Math.PI)).toFixed(2)})`);
    }
  }
  ctx.restore();
}

/** Asit demir parmaklığı yer: çubuklar alttan yukarı erir, ucundan damlar */
function meltBars(ctx: Ctx, x: number, y: number, ts: number, p: number): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#10131c'; ctx.fillRect(2, 41, 44, 4);
    ctx.fillStyle = `rgba(150, 190, 50, ${(0.8 * sm(p / 0.3) * (1 - sm((p - 0.75) / 0.25))).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(24, 43, 21 * sm(p / 0.5), 3.4, 0, 0, TAU); ctx.fill();
    for (const [i, by] of [[0, 9], [1, 25]] as const) {
      const k = 1 - sm((p - 0.12 - (1 - i) * 0.25) / 0.4);
      if (k > 0) { ctx.globalAlpha = k; ctx.fillStyle = '#5a6540'; ctx.fillRect(2, by + (1 - k) * 4, 44, 4.6 * k); ctx.globalAlpha = 1; }
    }
    for (let i = 0; i < 5; i++) {
      const bx = 6 + i * 9, u = sm((p - 0.06 * ((i * 3) % 5)) / 0.62), h = 41 * (1 - u);
      if (h < 1) continue;
      ctx.fillStyle = '#56607a'; ctx.fillRect(bx - 1.9, 0, 3.8, h);
      ctx.fillStyle = '#97a3c0'; ctx.fillRect(bx - 1.9, 0, 1.2, h);
      if (u > 0) {
        ctx.fillStyle = '#b9dc4c'; ctx.beginPath(); ctx.ellipse(bx, h, 2.8, 3.8, 0, 0, TAU); ctx.fill();
        const d = (p * 5 + i * 0.37) % 1; ctx.beginPath(); ctx.ellipse(bx, h + (43 - h) * d * d, 1.5, 2.2, 0, 0, TAU); ctx.fill();
      }
    }
    ctx.fillStyle = '#2a3145'; ctx.fillRect(0, -2, 48, 4);
  });
}

/** Haritadaki işaret: engel, kol, rün taşı ya da kitabe */
export function drawTrialMarker(ctx: Ctx, f: DungeonFloor, gx: number, gy: number, x: number, y: number, ts: number): void {
  const tl = f.tiles[gy * f.width + gx] as Tile;
  if (tl === Tile.Barricade) drawWoodDoor(ctx, x, y, ts);
  else if (tl === Tile.FlameGate) drawFlameGate(ctx, x, y, ts, 0.5);
  else if (tl === Tile.IronGate) {
    drawIronGate(ctx, x, y, ts);
    const tr = f.trials?.find((q) => q.x === gx && q.y === gy);
    if (tr?.id === 'mirror') drawCrystal(ctx, x, y, ts, 0, 0);
    else if (tr) drawGateSign(ctx, x, y, ts, tr.id, 0, 0, tr.order?.[0]);
  } else if (tl === Tile.EyeGate) drawEyeGate(ctx, x, y, ts, 0, 0, 0, 0, 0);
  else if (tl === Tile.Chasm) {
    if ((f.roomProps ?? []).some((q) => q.kind === 'well' && q.x === gx && q.y === gy)) drawWell(ctx, x, y, ts, 0, f.well?.done ? 1 : 0);
    else paintChasm(ctx, x, y, ts, { n: false, s: false, w: false, e: false });
  }
  else if (tl === Tile.DeepWater) paintDeepWater(ctx, x, y, ts, { n: false, s: false, w: false, e: false });
  else {
    const p = (f.roomProps ?? []).find((q) => q.x === gx && q.y === gy);
    if (p?.kind === 'valve') drawValve(ctx, x, y, ts, p.used ? 1 : 0);
    else if (p?.kind === 'smelter') drawSmelter(ctx, x, y, ts, 0.5, p.used ? 0 : 1);
    else if (p?.kind === 'memory_altar') drawMemoryAltar(ctx, x, y, ts, 0, p.used ? 0 : 1);
    else if (p?.kind === 'trial_twin') { const r = f.rooms.find((q) => q.id === p.roomId); drawTwinPlate(ctx, x, y, ts, !!r && 2 * (p.x - r.x) > r.w - 1, f.trials?.[p.trial ?? -1]?.open ? 1 : 0); }
    else if (p?.kind === 'sarcophagus') { drawSarcophagus(ctx, x, y, ts, p.used ? 1 : 0); if (p.rune !== undefined) drawLidRune(ctx, x, y, ts, p.rune, p.used ? 1 : 0); }
    else if (p?.kind === 'campfire') drawCampfire(ctx, x, y, ts, 0.5, p.used ? 0 : 1);
    else if (p?.kind === 'well_stone') drawWellStone(ctx, x, y, ts, []);
    else if (p?.kind === 'great_brazier') drawGreatBrazier(ctx, x, y, ts, 0.5, p.used ? 1 : 0);
    else if (p?.kind === 'floor_plug') drawFloorPlug(ctx, x, y, ts, 0, p.used ? 1 : 0, 0);
    else if (p?.clan && p.kind === 'clan_envoy') { ctx.fillStyle = CLANS[p.clan].dark; ctx.beginPath(); ctx.arc(x + ts / 2, y + ts / 2, ts * 0.5, 0, TAU); ctx.fill(); drawClanEmblem(ctx, p.clan, x + ts * 0.12, y + ts * 0.12, ts * 0.76); }
    else if (p?.kind === 'clan_plinth') drawPlinth(ctx, x, y, ts, p.clan!, 0.5, p.used ? 1 : 0, 0);
    else if (p?.kind === 'clan_seal') drawSealStone(ctx, x, y, ts, 0.5, p.used ? 1 : 0, p.id);
    else if (p?.kind === 'clan_box') drawClanBox(ctx, x, y, ts, p.clan!, p.used ? 1 : 0);
    else if (p?.kind === 'trial_lever') drawLever(ctx, x, y, ts, p.used ? 1 : 0);
    else if (p?.kind === 'trial_rune') drawRuneStone(ctx, x, y, ts, p.rune ?? 0, p.used ? 1 : 0);
    else if (p?.kind === 'trial_tablet') drawTablet(ctx, x, y, ts, f.trials?.[p.trial ?? -1]?.order ?? []);
    else if (p?.kind === 'trial_mirror') drawMirror(ctx, x, y, ts, p.rune ?? 0, false);
    else if (p?.kind === 'trial_lamp') drawLamp(ctx, x, y, ts, ...DIRS[p.rune ?? 0], 0);
  }
}

/** Kan bedeli: damlalar kahramandan sandığın kilidine akar, mühür çatlar. */
export function fxBloodPrice(x0: number, y0: number, x1: number, y1: number): SceneFx {
  return {
    age: 0, dur: 0.62, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [ax, ay] = css(x0 + 0.5, y0 + 0.5), [bx, by] = css(x1 + 0.5, y1 + 0.42);
      for (let i = 0; i < 9; i++) {
        const q = c01((p - i * 0.045) / 0.5);
        if (q <= 0 || q >= 1) continue;
        const u = q * q, r = ts * (0.045 + 0.03 * rnd(i, 2)) * (1 - 0.3 * u);
        oval(ctx, ax + (bx - ax) * u + (rnd(i, 4) - 0.5) * ts * 0.3 * (1 - u), ay + (by - ay) * u - Math.sin(q * Math.PI) * ts * 0.42, r, r * 1.25, '#a3172b');
      }
      drawBloodSeal(ctx, bx, by, ts, 1 - sm((p - 0.62) / 0.3), sm((p - 0.4) / 0.25));
    },
  };
}

/** Kilidin üstündeki kan mührü. crack: 0 sağlam, 1 çatlak */
export function drawBloodSeal(ctx: Ctx, cx: number, cy: number, ts: number, alpha = 1, crack = 0): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.translate(cx, cy); ctx.scale(ts / 48, ts / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.fillStyle = '#7d1022'; ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, r = i % 2 ? 9.4 : 11; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c42b40'; ctx.beginPath(); ctx.moveTo(0, -6.5); ctx.quadraticCurveTo(5.4, 0.6, 3.6, 3.6); ctx.arc(0, 2.2, 3.9, 0.35, Math.PI - 0.35); ctx.quadraticCurveTo(-5.4, 0.6, 0, -6.5); ctx.fill();
  if (crack > 0) {
    ctx.strokeStyle = '#ffd6c4'; ctx.lineWidth = 1.8 * crack;
    ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-2, -1); ctx.lineTo(1, 3); ctx.lineTo(8, 6); ctx.stroke();
  }
  ctx.restore();
}

/** Kırık anahtarın parçaları kahramanın üstünde birleşir. whole: üçüncü parça */
export function fxShardJoin(x: number, y: number, whole: boolean): SceneFx {
  const icon = (v: 'key_shard_1' | 'key_shard_2' | 'key_diamond') => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 96;
    drawItemIcon(cv.getContext('2d')!, v, 96);
    return cv;
  };
  const from = icon(whole ? 'key_shard_2' : 'key_shard_1'), to = icon(whole ? 'key_diamond' : 'key_shard_2');
  return {
    age: 0, dur: whole ? 1.5 : 1.15, layer: 'top',
    draw: (ctx, css, ts, p, age) => {
      const [px, py] = css(x + 0.5, y - 0.55), s = ts * 0.95, meet = eo(age / 0.32), out = 1 - sm((p - 0.78) / 0.22);
      ctx.save();
      ctx.globalAlpha = Math.min(1, age / 0.1) * out;
      const lift = -ts * 0.12 * eo(age / 0.5);
      if (age < 0.32) {
        const gap = (1 - meet) * ts * 0.45;
        ctx.drawImage(from, px - s / 2 + gap, py - s / 2 - gap + lift, s, s);
        ctx.globalAlpha *= 0.85;
        ctx.drawImage(from, px - s / 2 - gap, py - s / 2 + gap + lift, s, s);
      } else {
        ctx.drawImage(to, px - s / 2, py - s / 2 + lift, s, s);
        const g = c01((age - 0.32) / 0.28);
        ctx.globalAlpha = (1 - g) * out;
        ctx.strokeStyle = '#d8fbff'; ctx.lineWidth = 2 * (1 - g) + 0.4;
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4, r0 = s * (0.3 + 0.2 * g), r1 = s * (0.36 + 0.36 * g); ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * r0, py + lift + Math.sin(a) * r0); ctx.lineTo(px + Math.cos(a) * r1, py + lift + Math.sin(a) * r1); ctx.stroke(); }
      }
      ctx.restore();
    },
  };
}

/** Engelin açılışı. hold: çözüm yerine varana kadar engel kapalı görünür */
export function fxGate(x: number, y: number, id: TrialId, hold: number, broken = false, dx = 0, dy = 0, rune = 0): SceneFx {
  if (id === 'chasm') {
    const fx = fxBridge(x, y, dx, dy), draw = fx.draw, dur = fx.dur;
    return { ...fx, dur: dur + hold, draw: (ctx, css, ts, _p, age, t) => draw(ctx, css, ts, c01((age - hold) / dur), Math.max(0, age - hold), t) };
  }
  const melt = broken && id !== 'barricade' && id !== 'flame' && id !== 'eye';
  const dur = broken && id === 'barricade' ? 0.62 : id === 'barricade' ? 1.15 : id === 'flame' ? 0.9 : melt ? 1.3 : id === 'eye' ? 0.7 : 0.6;
  const seed = x * 3.7 + y * 8.3;
  return {
    age: 0, dur: dur + hold, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const p = c01((age - hold) / dur);
      const [px, py] = css(x, y);
      if (id === 'barricade') {
        // Yanan kapı kararıp çöker, kırılan kapının tahtaları içeri savrulur.
        ctx.save();
        ctx.globalAlpha = 1 - sm((p - 0.6) / 0.4);
        unit(ctx, px, py, ts, () => {
          for (let i = 0; i < 5; i++) {
            const f = broken ? eo((p - 0.02 * i) / 0.6) : eo((p - 0.42 - i * 0.04) / 0.4);
            const far = (rnd(seed, i) - 0.5) * (broken ? 44 : 12);
            plank(ctx, i, far * f, (broken ? -14 : 20) * f + 26 * f * f * (broken ? 1 : 0.3), (rnd(seed, i + 9) - 0.5) * (broken ? 3.2 : 1.2) * f, broken ? 0 : sm((p - i * 0.03) / 0.4), 1 - 0.4 * f);
          }
        });
        ctx.restore();
        if (broken) return;
        const heat = sm(p / 0.18) * (1 - sm((p - 0.72) / 0.28));
        if (heat > 0.02) unit(ctx, px, py, ts, () => {
          for (let i = 0; i < 6; i++) {
            const w = Math.sin(age * (9 + rnd(seed, i) * 4) + i * 2.2);
            flame(ctx, 6 + i * 7.4, 45, (30 + 12 * rnd(seed, i + 4) + 5 * w) * heat, 6, w * 3, '#d2461c');
            flame(ctx, 6 + i * 7.4, 45, (18 + 8 * rnd(seed, i + 4) + 3 * w) * heat, 3.8, w * 2, '#ffc163');
          }
        });
      } else if (id === 'flame') {
        drawFlameGate(ctx, px, py, ts, age, 1 - sm(p / 0.35));
        for (let i = 0; i < 7; i++) {
          const q = c01((p - i * 0.05) / 0.7);
          if (q <= 0 || q >= 1) continue;
          oval(ctx, px + ts * (0.15 + 0.7 * rnd(seed, i)) + Math.sin(q * 4 + i) * ts * 0.05, py + ts * (0.7 - q * 1.0), ts * (0.08 + 0.12 * q), ts * (0.06 + 0.09 * q), `rgba(214, 228, 240, ${(0.5 * (1 - q)).toFixed(2)})`);
        }
      } else if (melt) {
        meltBars(ctx, px, py, ts, p);
      } else if (id === 'eye') {
        // Göz kapağı iner, sonra taş kapı kalkar.
        drawEyeGate(ctx, px, py, ts, eo((p - 0.30) / 0.70), sm(p / 0.28), 0, 0, 0);
      } else {
        drawIronGate(ctx, px, py, ts, eo(p));
        drawGateSign(ctx, px, py, ts, id, eo(p), 0, rune);
        if (p < 0.9) for (let i = 0; i < 5; i++) {
          const q = c01(p * 1.3 - i * 0.05);
          oval(ctx, px + ts * (0.12 + 0.19 * i), py + ts * (0.10 + q * 0.75), 1.6, 1.6, `rgba(170, 178, 198, ${(0.7 * (1 - q)).toFixed(2)})`);
        }
      }
    },
  };
}
