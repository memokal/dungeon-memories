import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Kaçışın görünüşü: kilitteki anahtar, vurulan kapı, devrilen sütun, moloz, arayan canavar, çimende saklanma.

type Ctx = CanvasRenderingContext2D;

const KEY_COLORS: Record<string, [string, string]> = {
  key_gold: ['#f2be54', '#fff0b0'], key_diamond: ['#9cf5ff', '#ffffff'], key_rusty: ['#a8673c', '#d9a077'],
};

function unit(ctx: Ctx, x: number, y: number, ts: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(ts / 48, ts / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  draw();
  ctx.restore();
}

/** Kilide girmiş anahtar. k: 0 kahramanın elinde, 1 kilitte ve çevrilmiş */
export function drawLockKey(ctx: Ctx, x: number, y: number, ts: number, visual: string, k: number): void {
  const [base, hi] = KEY_COLORS[visual] ?? KEY_COLORS.key_rusty;
  const into = eo(k / 0.55), turn = sm((k - 0.55) / 0.45);
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#2b3346'; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.roundRect(17, 19, 14, 15, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7d8aa8'; ctx.fillRect(18.5, 20.2, 11, 1.4);
    ctx.globalAlpha *= c01(k * 4);
    ctx.translate(24, 27 + (1 - into) * 11); ctx.rotate(turn * Math.PI / 2);
    for (const [c, w] of [[INK, 5.4], [base, 2.8]] as const) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, 5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 9, 3.8, 0, TAU); ctx.stroke();
    }
    ctx.strokeStyle = hi; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(0, 9, 3.8, 3.4, 4.8); ctx.stroke();
  });
}

/** Kapıdaki yarıklar. left: kalan dayanım 1-0 */
export function drawDoorCracks(ctx: Ctx, x: number, y: number, ts: number, left: number): void {
  if (left >= 0.99) return;
  unit(ctx, x, y, ts, () => {
    const cuts: Array<[number, number, number, number, number, number]> = [[13, 11, 19, 20, 15, 27], [35, 14, 29, 23, 34, 35], [20, 33, 27, 38, 22, 44]];
    cuts.slice(0, left < 0.35 ? 3 : left < 0.7 ? 2 : 1).forEach(([x0, y0, x1, y1, x2, y2]) => {
      for (const [c, w, o] of [['#e0b983', 1.4, 1.1], ['#1c0f07', 2.4, 0]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(x0 + o, y0); ctx.lineTo(x1 + o, y1); ctx.lineTo(x2 + o, y2); ctx.stroke();
      }
    });
  });
}

/** Kapı karosunda ahşap kanadın yeri (24'lük karede); gerisi taş çerçeve */
export const doorLeaf = (side: boolean): { x: number; y: number; w: number; h: number } => side ? { x: 8, y: 3, w: 8, h: 18 } : { x: 4, y: 5, w: 16, h: 18 };

/** Baltanın kapıda açtığı yarıklar. n: vuruş, k: son yarığın açılışı (0-1), side: yandan görünen dar kapı */
export function drawDoorGashes(ctx: Ctx, x: number, y: number, ts: number, n: number, k: number, side: boolean): void {
  const cuts: Array<[number, number, number, number]> = side ? [[24, 17, 11, 0.9], [23, 30, 12, -0.7], [25, 24, 13, 0.5]] : [[18, 21, 15, 0.75], [30, 30, 16, -0.65], [23, 27, 17, 0.35]];
  unit(ctx, x, y, ts, () => {
    cuts.slice(0, n).forEach(([cx, cy, len, a], i) => {
      const u = i === n - 1 ? k : 1, l = len * (0.35 + 0.65 * u), w = (side ? 3.4 : 5) * u;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      // Açık renk taze odun, ortasında baltanın izi
      for (const [col, s] of [['#170c06', 1.25], ['#e2b473', 1]] as const) {
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(-l / 2 * s, 0); ctx.quadraticCurveTo(-l * 0.1, -w * s, l / 2 * s, -w * 0.12); ctx.quadraticCurveTo(l * 0.1, w * 0.9 * s, -l / 2 * s, 0); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#170c06'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(-l * 0.36, 0); ctx.lineTo(l * 0.34, -w * 0.06); ctx.stroke();
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(l * 0.5, 0); ctx.lineTo(l * (0.5 + 0.28 * u), side ? 2 : 3.5); ctx.moveTo(-l * 0.5, 0); ctx.lineTo(-l * (0.5 + 0.2 * u), -3); ctx.stroke();
      ctx.restore();
    });
  });
}

/** Yıkık sütun parçaları. k: 0 yok, 1 yerleşmiş; left: kalan dayanım */
export function drawRubble(ctx: Ctx, x: number, y: number, ts: number, k: number, left: number, seed: number): void {
  if (k <= 0) return;
  const n = left > 0.67 ? 7 : left > 0.34 ? 5 : 3;
  unit(ctx, x, y, ts, () => {
    ctx.globalAlpha *= k;
    oval(ctx, 24, 38, 21, 8, 'rgba(4, 6, 12, 0.5)');
    for (let i = 0; i < n; i++) {
      const r = 6 + 5 * rnd(seed, i), px = 9 + ((i * 11.3) % 31), py = 38 - (i % 3) * 8 - rnd(seed, i + 9) * 3 - (1 - k) * 8;
      ctx.save(); ctx.translate(px, py); ctx.rotate((rnd(seed, i + 20) - 0.5) * 1.6);
      ctx.fillStyle = i % 2 ? '#53628a' : '#6b7a9f'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r, r * 0.5); ctx.lineTo(-r * 0.7, -r * 0.6); ctx.lineTo(r * 0.3, -r * 0.8); ctx.lineTo(r, -r * 0.1); ctx.lineTo(r * 0.7, r * 0.6); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(210, 220, 242, 0.55)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-r * 0.6, -r * 0.4); ctx.lineTo(r * 0.25, -r * 0.58); ctx.stroke();
      ctx.restore();
    }
    if (left > 0.67) { ctx.fillStyle = '#b8324f'; ctx.save(); ctx.translate(27, 25); ctx.rotate(0.5); ctx.fillRect(-5, -2, 10, 4); ctx.restore(); }
  });
}

/** Bir kez itilmiş sütunun dibindeki çatlak */
export function drawPillarCrack(ctx: Ctx, x: number, y: number, ts: number): void {
  unit(ctx, x, y, ts, () => {
    for (const [c, w, o] of [['rgba(214, 224, 246, 0.8)', 1.2, -1], [INK, 2.2, 0]] as const) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(8, 35 + o); ctx.lineTo(16, 32 + o); ctx.lineTo(22, 36 + o); ctx.lineTo(31, 31 + o); ctx.lineTo(40, 34 + o); ctx.stroke();
    }
  });
}

export const PILLAR_FALL_HIT = 0.36;
/** Sütun dibinden kopar, itilen yöne ağırlaşarak devrilir, yere vurunca dağılır. (x, y): karenin sol üstü */
export function fxPillarFall(x: number, y: number, dx: number, dy: number, len: number): SceneFx {
  const seed = x * 5.1 + y * 2.3;
  return {
    age: 0, dur: 0.82, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [px, py] = css(x + 0.5, y + 0.82);
      const u = c01(age / PILLAR_FALL_HIT), fall = u * u * u, gone = sm((age - PILLAR_FALL_HIT) / 0.14);
      if (gone < 1) {
        const full = ts * 1.0, reach = ts * (0.4 + 0.75 * Math.max(1, len));
        // Tepe noktası dikten yere iner; gövde tabanla tepe arasında çizilir.
        const tx = px + dx * reach * fall, ty = py - full * (1 - fall) + dy * reach * fall;
        const vx = tx - px, vy = ty - py, l = Math.hypot(vx, vy) || 1, nx = -vy / l * ts * 0.33, ny = vx / l * ts * 0.33;
        ctx.save(); ctx.globalAlpha = 1 - gone;
        oval(ctx, px + vx * 0.5 * fall, py + ts * 0.08 + dy * reach * fall * 0.5, ts * (0.4 + 0.5 * fall), ts * 0.15, 'rgba(4, 6, 12, 0.5)');
        const quad = (a: number, b: number, w: number, fill: string, line = false) => {
          ctx.beginPath();
          ctx.moveTo(px + vx * a + nx * w, py + vy * a + ny * w); ctx.lineTo(px + vx * b + nx * w, py + vy * b + ny * w);
          ctx.lineTo(px + vx * b - nx * w, py + vy * b - ny * w); ctx.lineTo(px + vx * a - nx * w, py + vy * a - ny * w);
          ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
          if (line) { ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke(); }
        };
        quad(0, 1, 1, '#53628a', true);
        quad(0.14, 0.62, 0.72, '#7d2036'); quad(0.18, 0.58, 0.58, '#b8324f');
        quad(0.80, 0.94, 0.74, '#0a0c14');
        ctx.restore();
      }
      if (age < PILLAR_FALL_HIT) return;
      const q = c01((age - PILLAR_FALL_HIT) / 0.44);
      for (let i = 0; i < 14; i++) {
        const at = (i % 5) / 5 * len, a = rnd(seed, i) * TAU, d = ts * (0.15 + 0.6 * rnd(seed, i + 30)) * eo(q);
        const bx = px + dx * at * ts + Math.cos(a) * d, by = py + dy * at * ts + Math.sin(a) * d * 0.55;
        if (i % 2) oval(ctx, bx, by - ts * 0.22 * q, ts * (0.10 + 0.16 * q), ts * (0.07 + 0.11 * q), `rgba(150, 160, 186, ${(0.42 * (1 - q)).toFixed(2)})`);
        else {
          ctx.save(); ctx.globalAlpha = 1 - q; ctx.translate(bx, by - Math.sin(q * Math.PI) * ts * 0.42 * rnd(seed, i + 50)); ctx.rotate(q * 7 + i);
          ctx.fillStyle = '#6b7a9f'; ctx.fillRect(-2.6, -2, 5.2, 4); ctx.restore();
        }
      }
    },
  };
}

/** Moloz dağılır: parçalar yana yuvarlanıp söner */
export function fxRubbleBurst(x: number, y: number, dx: number, dy: number, n: number): SceneFx {
  const seed = x * 2.9 + y * 7.7 + n;
  return {
    age: 0, dur: 0.5, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x + 0.5, y + 0.6);
      for (let i = 0; i < n; i++) {
        const a = Math.atan2(dy, dx || 0.001) + (rnd(seed, i) - 0.5) * 3, d = ts * (0.2 + 0.55 * rnd(seed, i + 12)) * eo(p);
        ctx.save(); ctx.globalAlpha = 1 - sm((p - 0.5) / 0.5);
        ctx.translate(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.6 - Math.sin(Math.min(1, p * 1.4) * Math.PI) * ts * 0.25 * rnd(seed, i + 24)); ctx.rotate(p * 6 * (i % 2 ? 1 : -1));
        const r = ts * (0.05 + 0.06 * rnd(seed, i + 40));
        ctx.fillStyle = i % 2 ? '#53628a' : '#7584a8'; ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.rect(-r, -r * 0.8, r * 2, r * 1.6); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    },
  };
}

/** Arayan canavarın soru işareti. k: belirme 0-1 */
export function drawSearchMark(ctx: Ctx, x: number, y: number, k: number, t: number): void {
  if (k <= 0) return;
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.translate(x, y - 3 + (1 - k) * 5); ctx.rotate(Math.sin(t * 2.6) * 0.14);
  ctx.font = '700 15px Georgia, "Times New Roman", serif'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.strokeText('?', 0, 0);
  ctx.fillStyle = '#f2c46d'; ctx.fillText('?', 0, 0);
  ctx.restore();
}

/** Çimende saklanan kahramanın önüne kapanan otlar. k: 0 açık, 1 kapanmış */
export function drawHideGrass(ctx: Ctx, x: number, y: number, ts: number, k: number, t: number): void {
  if (k <= 0) return;
  ctx.save(); ctx.lineCap = 'round';
  for (let i = 0; i < 9; i++) {
    const side = i % 2 ? 1 : -1, lean = side * (1 - k) * 0.5 + Math.sin(t * 1.5 + i * 1.7) * 0.05;
    const bx = x + ts * (0.06 + 0.11 * i), h = ts * (0.50 + 0.18 * rnd(3.3, i)) * (0.35 + 0.65 * k);
    for (const [c, w] of [['#12301d', 5], [i % 3 ? '#3f8a50' : '#2f6d40', 2.8]] as const) {
      ctx.globalAlpha = Math.min(1, k * 1.6); ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(bx, y + ts * 1.0); ctx.quadraticCurveTo(bx + lean * ts * 0.2, y + ts - h * 0.6, bx + lean * ts * 0.6, y + ts - h); ctx.stroke();
    }
  }
  ctx.restore();
}

/** Avcının baltasının saplı durduğu kütük; simgenin kendi alanına çizilir */
export function drawStump(ctx: Ctx, size: number): void {
  const u = size / 48;
  ctx.save(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2 * u;
  ctx.fillStyle = '#5a3b22'; ctx.beginPath(); ctx.moveTo(8 * u, 36 * u); ctx.lineTo(6 * u, 50 * u); ctx.quadraticCurveTo(24 * u, 58 * u, 42 * u, 50 * u); ctx.lineTo(40 * u, 36 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#b98a55'; ctx.beginPath(); ctx.ellipse(24 * u, 36 * u, 16 * u, 6.5 * u, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#8a5f34'; ctx.lineWidth = 1.3 * u;
  for (const r of [0.66, 0.34]) { ctx.beginPath(); ctx.ellipse(24 * u, 36 * u, 16 * u * r, 6.5 * u * r, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}
