import { eo, INK, oval, rnd, SceneFx, shape, TAU } from './spellfx';

// Usta becerilerinin efektleri, düşmandaki izleri ve simgeleri.

type Ctx = CanvasRenderingContext2D;
type Pt = [number, number];

/** İki silahın çarpıştığı an: kısa kıvılcım çizgileri, dışa savrulur. */
export function fxClash(x: number, y: number, dirX: number, dirY: number): SceneFx {
  const seed = x * 6.1 + y * 3.7, base = Math.atan2(dirY, dirX);
  return {
    age: 0, dur: 0.26, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      ctx.lineCap = 'round';
      for (let i = 0; i < 10; i++) {
        const a = base + (i % 2 ? Math.PI / 2 : -Math.PI / 2) + (rnd(seed, i) - 0.5) * 1.9;
        const r0 = ts * (0.05 + 0.34 * eo(p) * (0.5 + rnd(seed, i + 9))), r1 = r0 + ts * 0.15 * (1 - p);
        ctx.strokeStyle = i % 3 ? '#ffe6a0' : '#ffffff'; ctx.lineWidth = 2.2 * (1 - p) + 0.4;
        ctx.beginPath(); ctx.moveTo(px + Math.cos(a) * r0, py + Math.sin(a) * r0); ctx.lineTo(px + Math.cos(a) * r1, py + Math.sin(a) * r1); ctx.stroke();
      }
    },
  };
}

/** Yer Sarsma: darbe noktasından karelere yürüyen çatlak (floor), sıçrayan taş ve toz (top). */
export function fxQuake(x: number, y: number, tiles: Array<{ x: number; y: number }>, layer: 'floor' | 'top'): SceneFx {
  return {
    age: 0, dur: 0.62, layer,
    draw: (ctx, css, ts, _p, age) => {
      const [ox, oy] = css(x, y);
      tiles.forEach((tl, k) => {
        const u = (age - 0.015 * k) / 0.55;
        if (u <= 0 || u >= 1) return;
        const [cx, cy] = css(tl.x + 0.5, tl.y + 0.66), seed = tl.x * 9.3 + tl.y * 4.9;
        const run = eo(Math.min(1, u * 4));
        ctx.globalAlpha = 1 - u * u;
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        if (layer === 'floor') for (const [col, w, off] of [['#8d879d', 5.4, 1.3], ['#07070c', 4, 0]] as Array<[string, number, number]>) {
          ctx.strokeStyle = col; ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(ox, oy + off);
          for (let i = 1; i <= 5; i++) {
            const q = (i / 5) * run, j = i === 5 ? 0 : (rnd(seed, i) - 0.5) * ts * 0.22;
            ctx.lineTo(ox + (cx - ox) * q + j, oy + off + (cy - oy) * q + j * 0.6);
          }
          ctx.stroke();
        }
        if (layer === 'floor') return;
        for (let i = 0; i < 8; i++) {
          const a = rnd(seed, i + 10) * TAU, d = ts * 0.34 * eo(u * 1.4) * (0.5 + rnd(seed, i + 20));
          const up = ts * (0.40 + 0.5 * rnd(seed, i + 30)) * Math.sin(Math.min(1, u * 1.25) * Math.PI);
          const r = ts * (0.05 + 0.06 * rnd(seed, i + 40));
          ctx.save(); ctx.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55 - up); ctx.rotate(u * 7 + i);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
          shape(ctx, [[-r, -r * 0.6], [r * 0.3, -r], [r, r * 0.2], [-r * 0.2, r]], i % 2 ? '#b3abbf' : '#878093');
          ctx.restore();
        }
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + seed, d = ts * 0.4 * eo(u);
          ctx.globalAlpha = 0.5 * (1 - u);
          oval(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.5 - u * ts * 0.12, ts * (0.10 + 0.13 * u), ts * (0.07 + 0.10 * u), '#b0a492');
        }
      });
    },
  };
}

/** Kapı ikiye yarılır: iki kanat yana devrilir, kıymıklar uçar. */
export function fxDoorSplit(x: number, y: number, dirX: number, dirY: number): SceneFx {
  const seed = x * 3.3 + y * 8.1;
  return {
    age: 0, dur: 0.6, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      const fade = p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45;
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        const u = eo(p);
        ctx.save(); ctx.globalAlpha = fade;
        ctx.translate(px + s * ts * (0.17 + 0.20 * u) + dirX * ts * 0.32 * u, py + dirY * ts * 0.3 * u + ts * 0.10 * u);
        ctx.rotate(s * 1.25 * u); ctx.scale(1, 1 - 0.42 * u);
        ctx.fillStyle = '#7a4a24'; ctx.beginPath(); ctx.rect(-ts * 0.15, -ts * 0.40, ts * 0.30, ts * 0.80); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#9a6433'; ctx.fillRect(-ts * 0.11, -ts * 0.36, ts * 0.08, ts * 0.72);
        ctx.fillStyle = '#3c4250'; ctx.fillRect(-ts * 0.15, -ts * 0.24, ts * 0.30, ts * 0.07);
        ctx.restore();
      }
      for (let i = 0; i < 12; i++) {
        const a = Math.atan2(dirY, dirX || 0.001) + (rnd(seed, i) - 0.5) * 2.6, d = ts * (0.3 + 0.8 * rnd(seed, i + 20)) * eo(p);
        ctx.save(); ctx.globalAlpha = 1 - p;
        ctx.translate(px + Math.cos(a) * d, py + Math.sin(a) * d - Math.sin(p * Math.PI) * ts * 0.3 * rnd(seed, i + 40)); ctx.rotate(p * 9 * (i % 2 ? 1 : -1) + i);
        ctx.fillStyle = i % 2 ? '#c08a4c' : '#7a4a24'; ctx.fillRect(-ts * 0.06, -1.4, ts * 0.12, 2.8);
        ctx.restore();
      }
    },
  };
}

/** Kalkan Ezme: göçen zırhtan kopan plakalar */
export function fxArmorChips(x: number, y: number, dirX: number, n: number): SceneFx {
  const seed = x * 4.7 + y * 6.3;
  return {
    age: 0, dur: 0.5, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      for (let i = 0; i < n; i++) {
        const vx = (dirX || 0.3) * (0.3 + 0.7 * rnd(seed, i)) + (rnd(seed, i + 7) - 0.5) * 0.7;
        const r = ts * (0.06 + 0.05 * rnd(seed, i + 14));
        ctx.save(); ctx.globalAlpha = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
        ctx.translate(px + vx * eo(p) * ts, py - (0.5 + 0.4 * rnd(seed, i + 21)) * p * ts + 1.15 * p * p * ts); ctx.rotate(p * 8 + i * 1.7);
        shape(ctx, [[-r, -r * 0.7], [r * 0.8, -r], [r, r * 0.4], [-r * 0.3, r]], i % 2 ? '#a9b8cf' : '#6d7a92');
        ctx.restore();
      }
    },
  };
}

/** Taşma: asanın dibinden yere yayılan ışık ve yukarı süzülen damlalar */
export function fxOverflow(x: number, y: number): SceneFx {
  const seed = x * 2.9 + y * 5.1;
  return {
    age: 0, dur: 0.7, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      for (let k = 0; k < 2; k++) {
        const u = p * 1.3 - k * 0.3;
        if (u <= 0 || u >= 1) continue;
        ctx.globalAlpha = 0.75 * (1 - u); ctx.strokeStyle = k ? '#c8f4ff' : '#5ec8ff'; ctx.lineWidth = 2.6 * (1 - u) + 0.6;
        ctx.beginPath(); ctx.ellipse(px, py, ts * 0.85 * eo(u), ts * 0.42 * eo(u), 0, 0, TAU); ctx.stroke();
      }
      for (let i = 0; i < 9; i++) {
        const u = p * 1.25 - rnd(seed, i) * 0.25;
        if (u <= 0 || u >= 1) continue;
        ctx.globalAlpha = Math.sin(u * Math.PI);
        const a = rnd(seed, i + 9) * TAU, d = ts * 0.42 * rnd(seed, i + 18);
        oval(ctx, px + Math.cos(a) * d, py + Math.sin(a) * d * 0.5 - u * ts * 0.75, ts * 0.028, ts * 0.045, '#a8ecff');
      }
    },
  };
}

/** Çivileme: ayağından yere mıhlayan ok */
export function drawPinnedFoot(ctx: Ctx, ex: number, ey: number, ts: number, t: number): void {
  ctx.save();
  ctx.translate(ex + ts * 0.60, ey + ts * 0.90); ctx.rotate(-0.52 + Math.sin(t * 9) * 0.025);
  oval(ctx, 0, 0, ts * 0.09, ts * 0.04, '#0a0a10');
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -ts * 0.44); ctx.stroke();
  ctx.strokeStyle = '#c79a5c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -ts * 0.44); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 1;
  for (const s of [-1, 1]) shape(ctx, [[0, -ts * 0.44], [s * ts * 0.07, -ts * 0.50], [s * ts * 0.07, -ts * 0.38], [0, -ts * 0.31]], '#e7eefc');
  ctx.restore();
}

/** Kalkan Ezme sürerken düşmanın köşesinde yarık kalkan */
export function drawBrokenShield(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = INK; ctx.lineWidth = 0.28; ctx.lineJoin = 'round';
  ctx.save(); ctx.translate(-0.10, 0.04); ctx.rotate(-0.16);
  shape(ctx, [[-0.8, -0.8], [0.02, -0.9], [-0.22, -0.3], [0.08, 0.1], [-0.12, 1], [-0.7, 0.3]], '#aebcd4'); ctx.restore();
  ctx.save(); ctx.translate(0.14, 0.04); ctx.rotate(0.18);
  shape(ctx, [[0.8, -0.8], [0.02, -0.9], [-0.18, -0.3], [0.12, 0.1], [-0.08, 1], [0.7, 0.3]], '#75839d'); ctx.restore();
  ctx.restore();
}

/** Taşma hazırken asanın başından taşan güç. (cx, cy): asanın başı */
export function drawOverflowAura(ctx: Ctx, cx: number, cy: number, t: number): void {
  const a0 = ctx.globalAlpha;
  ctx.save();
  ctx.strokeStyle = '#8fe6ff'; ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = t * 3.4 + (i / 3) * TAU;
    ctx.globalAlpha = a0 * (0.55 + 0.35 * Math.sin(t * 7 + i)); ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cx, cy, 11.5, a, a + 0.95); ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    const u = (t * 0.7 + i * 0.25) % 1;
    ctx.globalAlpha = a0 * (1 - u);
    oval(ctx, cx + Math.sin(i * 2.4) * 9, cy + 6 + u * u * 26, 1.5, 2.5, '#bdf3ff');
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Simgeler: 48×48, zemini drawWeaponSkillIcon çizer
// ---------------------------------------------------------------------------

function bar(ctx: Ctx, pts: Pt[], col: string, w: number, ink = 2.6): void {
  for (const [c, lw] of [[INK, w + ink], [col, w]] as Array<[string, number]>) {
    ctx.strokeStyle = c; ctx.lineWidth = lw;
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
}

function fill(ctx: Ctx, pts: Pt[], col: string): void {
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  shape(ctx, pts, col);
}

function arrowIcon(ctx: Ctx, x: number, y: number, a: number, len: number): void {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  bar(ctx, [[-len, 0], [0, 0]], '#c79a5c', 1.8, 2.2);
  fill(ctx, [[6, 0], [-2, -3.6], [-2, 3.6]], '#e8f2ff');
  fill(ctx, [[-len - 3, -3], [-len + 3, 0], [-len - 3, 3]], '#d8dff0');
  ctx.restore();
}

const ICONS: Record<string, (ctx: Ctx) => void> = {
  sword_parry: (ctx) => {
    bar(ctx, [[9, 30], [37, 13]], '#dce8ff', 3.4); bar(ctx, [[12, 23], [17, 33]], '#e6b85c', 2.8);
    bar(ctx, [[30, 38], [25, 24]], '#b04a4a', 3);
    ctx.strokeStyle = '#ffe6a0'; ctx.lineWidth = 2.2;
    for (const a of [-2.5, -1.7, -0.3, 0.5]) { ctx.beginPath(); ctx.moveTo(25 + Math.cos(a) * 6, 21 + Math.sin(a) * 6); ctx.lineTo(25 + Math.cos(a) * 11, 21 + Math.sin(a) * 11); ctx.stroke(); }
  },
  spear_brace: (ctx) => {
    ctx.strokeStyle = '#8a7a62'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(7, 39); ctx.lineTo(41, 39); ctx.stroke();
    bar(ctx, [[10, 38], [30, 19]], '#b57b42', 3); fill(ctx, [[39, 10], [34, 23], [26, 15]], '#e2f0ff');
    ctx.strokeStyle = '#ff8a7a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.moveTo(41, 21); ctx.lineTo(34, 28); ctx.lineTo(41, 35); ctx.stroke();
  },
  fist_flurry: (ctx) => {
    for (const [x, y, s, c] of [[13, 32, 0.62, '#8a6a3e'], [21, 20, 0.80, '#b58a4c'], [32, 27, 1.12, '#e0b066']] as Array<[number, number, number, string]>) {
      ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = c; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.roundRect(-8, -7.5, 16, 15, 4.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe9bd'; for (const k of [-5, -0.8, 3.4]) ctx.fillRect(3.4, k, 3, 3);
      ctx.restore();
    }
  },
  axe_split: (ctx) => {
    fill(ctx, [[8, 28], [22, 25], [21, 41], [10, 41]], '#7a4a24'); fill(ctx, [[27, 25], [41, 28], [39, 41], [27, 41]], '#8c5a2c');
    bar(ctx, [[24, 6], [24, 20]], '#b57b42', 3); fill(ctx, [[15, 13], [33, 13], [29, 27], [24, 31], [19, 27]], '#d4deee');
  },
  dagger_throw: (ctx) => {
    ctx.save(); ctx.translate(27, 23); ctx.rotate(-0.5);
    fill(ctx, [[14, 0], [2, -4], [-5, -3], [-5, 3], [2, 4]], '#e8f4ff'); bar(ctx, [[-6, -6], [-6, 6]], '#f2be54', 2.4); bar(ctx, [[-7, 0], [-14, 0]], '#6a4426', 3);
    ctx.restore();
    ctx.strokeStyle = 'rgba(214, 232, 255, 0.75)'; ctx.lineWidth = 1.8;
    for (const [y, l] of [[24, 7], [32, 11], [38, 8]] as Pt[]) { ctx.beginPath(); ctx.moveTo(8, y + 3); ctx.lineTo(8 + l, y); ctx.stroke(); }
  },
  mace_quake: (ctx) => {
    bar(ctx, [[30, 7], [24, 24]], '#9c6638', 3); ctx.fillStyle = '#c8d4e8'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(23, 26, 7, 0, TAU); ctx.fill(); ctx.stroke();
    bar(ctx, [[23, 35], [14, 38], [8, 35]], '#ffb45c', 1.8, 2); bar(ctx, [[23, 35], [25, 42]], '#ffb45c', 1.8, 2); bar(ctx, [[23, 35], [33, 38], [40, 34]], '#ffb45c', 1.8, 2);
  },
  mace_sunder: (ctx) => {
    drawBrokenShield(ctx, 21, 26, 13.5);
    bar(ctx, [[42, 8], [32, 18]], '#9c6638', 3); ctx.fillStyle = '#e0b066'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(30, 19, 5.6, 0, TAU); ctx.fill(); ctx.stroke();
  },
  bow_pin: (ctx) => {
    ctx.strokeStyle = '#8a7a62'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(6, 40); ctx.lineTo(42, 40); ctx.stroke();
    fill(ctx, [[14, 20], [23, 20], [24, 31], [36, 33], [37, 39], [14, 39]], '#8a5a34'); arrowIcon(ctx, 25, 36, 1.12, 25);
  },
  bow_volley: (ctx) => { for (const [x, y, a] of [[33, 11, -0.42], [38, 24, 0], [33, 37, 0.42]] as Array<[number, number, number]>) arrowIcon(ctx, x, y, a, 21); },
  staff_drain: (ctx) => {
    bar(ctx, [[8, 40], [25, 20]], '#8a5a34', 3); ctx.fillStyle = '#5ec8ff'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(28, 17, 6.4, 0, TAU); ctx.fill(); ctx.stroke();
    oval(ctx, 26.4, 15, 2, 1.6, '#e6fbff');
    for (const [x, y, r] of [[40, 30, 3.2], [35, 25, 2.4], [41, 21, 1.8]] as Array<[number, number, number]>) { ctx.lineWidth = 1.4; oval(ctx, x, y, r, r, '#a8ecff', true); }
  },
  staff_overflow: (ctx) => {
    bar(ctx, [[24, 42], [24, 24]], '#8a5a34', 3); ctx.fillStyle = '#8fe6ff'; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(24, 18, 7.4, 0, TAU); ctx.fill(); ctx.stroke();
    oval(ctx, 22, 15.4, 2.4, 1.9, '#ffffff');
    ctx.strokeStyle = '#5ec8ff'; ctx.lineWidth = 2.4;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(24 + s * 8, 13); ctx.bezierCurveTo(24 + s * 17, 11, 24 + s * 16, 24, 24 + s * 14, 33); ctx.stroke(); }
  },
};

export function drawSkillGlyph(ctx: Ctx, id: string): boolean {
  const f = ICONS[id];
  if (f) f(ctx);
  return !!f;
}
