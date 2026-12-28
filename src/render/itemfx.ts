/**
 * Yerdeki eşyaların çevreyle etkileşimi: yanan kâğıt, donan şişe, rüzgârda uçan eşya.
 */
import { drawItemIcon } from './art';
import { INK, TAU, eo, rnd, sm, type SceneFx } from './spellfx';
import type { VisualStyleId } from '../core/types';

/** Rüzgâr ya da su bir eşyayı taşırken eşya bu yolda çizilir; yere inince kendi karesinde durur. */
export interface ItemFlight { x0: number; y0: number; x1: number; y1: number; delay: number; age: number; dur: number; slide: boolean; turns: number }

export interface FlightPose { x: number; y: number; lift: number; rot: number }

export function flightPose(f: ItemFlight): FlightPose {
  if (f.delay > 0) return { x: f.x0, y: f.y0, lift: 0, rot: 0 };
  const u = Math.min(1, f.age / f.dur);
  if (f.slide) {
    // Su: dalgayla kalkar, üstünde sallanır, bırakılır
    return { x: f.x0 + (f.x1 - f.x0) * sm(u), y: f.y0 + (f.y1 - f.y0) * sm(u), lift: 0.12 * Math.sin(u * Math.PI), rot: 0.28 * Math.sin(u * Math.PI * 2) };
  }
  // Rüzgâr: yerden kopar, yay çizer, iner ve küçük bir sekme yapar
  const air = Math.min(1, u / 0.82);
  const hop = u > 0.82 ? Math.sin(((u - 0.82) / 0.18) * Math.PI) * 0.09 : 0;
  return {
    x: f.x0 + (f.x1 - f.x0) * eo(air), y: f.y0 + (f.y1 - f.y0) * eo(air),
    lift: Math.sin(air * Math.PI) * 0.85 + hop,
    rot: f.turns * TAU * eo(air),
  };
}

/** Kâğıt yanar: kenardan kararır, alttan yukarı yenir, kıvılcım kalkar, kül kalır. */
/** `hold`: sırası gelene dek eşya olduğu gibi görünür */
export function fxPaperBurn(x: number, y: number, visual: VisualStyleId, hold = 0): SceneFx {
  const seed = x * 5.3 + y * 9.1;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 100;
  drawItemIcon(cv.getContext('2d')!, visual, 100);
  const work = document.createElement('canvas');
  work.width = work.height = 100;
  return {
    age: 0, dur: 1.05 + hold, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const p = Math.max(0, age - hold) / 1.05;
      const [px, py] = css(x + 0.5, y + 0.5);
      const eat = sm((p - 0.12) / 0.62);
      const line = (i: number) => 92 - eat * 88 + (rnd(seed, i) - 0.5) * 16;
      if (eat < 1) {
        const w = work.getContext('2d')!;
        w.globalCompositeOperation = 'source-over';
        w.clearRect(0, 0, 100, 100);
        w.drawImage(cv, 0, 0);
        w.globalCompositeOperation = 'source-atop';
        w.fillStyle = `rgba(28, 16, 10, ${(sm(p / 0.5) * 0.62).toFixed(2)})`;
        w.fillRect(0, 0, 100, 100);
        // Yenen kenarda kor çizgisi: yalnız kâğıdın üstünde
        w.beginPath();
        for (let i = 0; i <= 10; i++) w.lineTo(i * 10, line(i));
        w.strokeStyle = `rgba(255, 150, 48, ${(0.95 * sm(p / 0.2)).toFixed(2)})`; w.lineWidth = 11; w.lineJoin = 'round'; w.stroke();
        w.strokeStyle = `rgba(255, 226, 140, ${(0.9 * sm(p / 0.2)).toFixed(2)})`; w.lineWidth = 5; w.stroke();
        w.globalCompositeOperation = 'destination-out';
        w.beginPath(); w.moveTo(0, 101);
        for (let i = 0; i <= 10; i++) w.lineTo(i * 10, line(i));
        w.lineTo(100, 101); w.closePath(); w.fill();
        const s = ts * 1.06;
        ctx.save();
        ctx.translate(px, py - p * ts * 0.06);
        ctx.rotate(Math.sin(p * 9 + seed) * 0.05 * eat);
        ctx.drawImage(work, -s / 2, -s / 2, s, s);
        ctx.restore();
      }
      for (let i = 0; i < 9; i++) {
        const born = 0.12 + rnd(seed, 30 + i) * 0.5, u = (p - born) / 0.4;
        if (u <= 0 || u >= 1) continue;
        const ex = px + (rnd(seed, 40 + i) - 0.5) * ts * 0.6 + Math.sin(u * 5 + i) * ts * 0.07;
        const ey = py + ts * 0.2 - u * ts * (0.5 + rnd(seed, 50 + i) * 0.5);
        ctx.fillStyle = i % 3 ? `rgba(255, ${150 + (i * 13) % 70}, 70, ${(1 - u).toFixed(2)})` : `rgba(54, 48, 46, ${(0.8 * (1 - u)).toFixed(2)})`;
        const r = ts * (i % 3 ? 0.028 : 0.05) * (1 - u * 0.4);
        ctx.fillRect(ex - r, ey - r, r * 2, r * 2);
      }
    },
  };
}

export const BOTTLE_FREEZE_BREAK = 0.42;

/** Şişe donar: alttan buz tırmanır, çatlak yürür, sonra kırılır (parça ve içerik ayrı olayda). */
export function fxBottleFreeze(x: number, y: number, visual: VisualStyleId, hold = 0): SceneFx {
  const seed = x * 3.7 + y * 6.1;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 100;
  const c0 = cv.getContext('2d')!;
  drawItemIcon(c0, visual, 100);
  const ice = document.createElement('canvas');
  ice.width = ice.height = 100;
  const ic = ice.getContext('2d')!;
  ic.drawImage(cv, 0, 0);
  ic.globalCompositeOperation = 'source-atop';
  ic.fillStyle = 'rgba(196, 240, 255, 0.72)'; ic.fillRect(0, 0, 100, 100);
  return {
    age: 0, dur: BOTTLE_FREEZE_BREAK + 0.34 + hold, layer: 'top',
    draw: (ctx, css, ts, _p, age0) => {
      const age = Math.max(0, age0 - hold);
      const [px, py] = css(x + 0.5, y + 0.5);
      const s = ts * 1.06;
      if (age < BOTTLE_FREEZE_BREAK) {
        const u = age / BOTTLE_FREEZE_BREAK, climb = sm(u / 0.6);
        const jit = u > 0.7 ? Math.sin(age * 120) * ts * 0.018 : 0;
        ctx.drawImage(cv, px - s / 2 + jit, py - s / 2, s, s);
        const h = Math.max(1, 100 * climb);
        ctx.drawImage(ice, 0, 100 - h, 100, h, px - s / 2 + jit, py + s / 2 - s * climb, s, s * climb);
        const cr = sm((u - 0.5) / 0.4);
        if (cr > 0) {
          ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(1, ts * 0.025);
          ctx.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = -1.9 + k * 0.9 + rnd(seed, k) * 0.4;
            ctx.moveTo(px + jit, py + ts * 0.1);
            ctx.lineTo(px + jit + Math.cos(a) * ts * 0.13 * cr, py + ts * 0.1 + Math.sin(a) * ts * 0.13 * cr);
            ctx.lineTo(px + jit + Math.cos(a + 0.4) * ts * 0.26 * cr, py + ts * 0.1 + Math.sin(a + 0.4) * ts * 0.26 * cr);
          }
          ctx.stroke();
        }
        return;
      }
      const u = (age - BOTTLE_FREEZE_BREAK) / 0.34;
      ctx.lineWidth = Math.max(1, ts * 0.02); ctx.strokeStyle = INK;
      for (let i = 0; i < 8; i++) {
        const a = rnd(seed, 60 + i) * TAU, d = ts * (0.15 + 0.38 * rnd(seed, 70 + i)) * eo(u);
        const gx = px + Math.cos(a) * d, gy = py + ts * 0.12 + Math.sin(a) * d * 0.6 - Math.sin(u * Math.PI) * ts * 0.22;
        const r = ts * 0.055 * (1 - u * 0.6);
        ctx.fillStyle = `rgba(206, 243, 255, ${(1 - u * u).toFixed(2)})`;
        ctx.beginPath(); ctx.moveTo(gx - r, gy + r * 0.6); ctx.lineTo(gx + r * 0.2, gy - r); ctx.lineTo(gx + r, gy + r * 0.5); ctx.closePath(); ctx.fill();
      }
    },
  };
}
