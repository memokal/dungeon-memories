import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Katlar arası düşme: çatlayan taş, kopan zemin, boşluğa giden eşya ve tavandaki delikten sızan ışık.

type Ctx = CanvasRenderingContext2D;

/** Karenin beş parçaya bölünmüş hâli (0..1) */
const SHARDS: Array<Array<[number, number]>> = [
  [[0, 0], [0.55, 0], [0.42, 0.40], [0, 0.46]],
  [[0.55, 0], [1, 0], [1, 0.38], [0.66, 0.46], [0.42, 0.40]],
  [[0, 0.46], [0.42, 0.40], [0.50, 0.64], [0.30, 1], [0, 1]],
  [[0.42, 0.40], [0.66, 0.46], [0.50, 0.64]],
  [[0.66, 0.46], [1, 0.38], [1, 1], [0.30, 1], [0.50, 0.64]],
];

/** Sarsılan taş: çatlak kenardan kenara yürür, incecik toz kalkar */
export function fxFloorCrack(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.42, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y), k = eo(p / 0.6), a = 1 - sm((p - 0.6) / 0.4);
      ctx.strokeStyle = `rgba(8, 10, 18, ${(0.9 * a).toFixed(2)})`; ctx.lineWidth = Math.max(1.4, ts * 0.045); ctx.lineJoin = 'round';
      for (const line of [[[0, 0.46], [0.42, 0.40], [0.66, 0.46], [1, 0.38]], [[0.42, 0.40], [0.50, 0.64], [0.30, 1]]]) {
        ctx.beginPath(); ctx.moveTo(px + line[0][0] * ts, py + line[0][1] * ts);
        const n = (line.length - 1) * k;
        for (let i = 1; i < line.length && i - 1 < n; i++) {
          const u = Math.min(1, n - (i - 1)), [x0, y0] = line[i - 1], [x1, y1] = line[i];
          ctx.lineTo(px + (x0 + (x1 - x0) * u) * ts, py + (y0 + (y1 - y0) * u) * ts);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 4; i++) oval(ctx, px + ts * (0.2 + 0.2 * i), py + ts * (0.5 - 0.28 * p * rnd(x + y, i)), ts * 0.05 * (1 + p), ts * 0.035 * (1 + p), `rgba(170, 178, 198, ${(0.42 * (1 - p)).toFixed(2)})`);
    },
  };
}

/** Kopan zemin: taş önce yerinde durur, sonra parça parça karanlığa iner. hold: kaç saniye bekleyecek */
export function fxFloorCollapse(x: number, y: number, hold: number): SceneFx {
  return {
    age: 0, dur: hold + 0.78, layer: 'floor',
    draw: (ctx, css, ts, _p, age) => {
      const [px, py] = css(x, y), a = age - hold;
      ctx.save();
      ctx.beginPath(); ctx.rect(px, py, ts, ts); ctx.clip();
      for (let i = 0; i < SHARDS.length; i++) {
        const u = c01((a - 0.05 * i) / 0.52), q = u * u, sh = SHARDS[i];
        if (u >= 1) continue;
        const cx = sh.reduce((s, v) => s + v[0], 0) / sh.length, cy = sh.reduce((s, v) => s + v[1], 0) / sh.length;
        ctx.save();
        ctx.translate(px + (cx + (0.5 - cx) * 0.35 * q) * ts, py + (cy + (0.5 - cy) * 0.2 * q + 0.10 * q) * ts);
        ctx.rotate((rnd(x * 3 + y, i) - 0.5) * 1.5 * q); ctx.scale(1 - 0.72 * q, 1 - 0.72 * q);
        const v = 1 - q;
        ctx.fillStyle = `rgb(${Math.round(6 + 38 * v)}, ${Math.round(8 + 42 * v)}, ${Math.round(14 + 58 * v)})`;
        ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, ts * 0.035);
        ctx.beginPath(); sh.forEach(([sx, sy], k) => (k ? ctx.lineTo((sx - cx) * ts, (sy - cy) * ts) : ctx.moveTo((sx - cx) * ts, (sy - cy) * ts))); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      if (a <= 0) return;
      // Boşluktan geri tüten toz
      for (let i = 0; i < 7; i++) {
        const u = c01((a - 0.12 - i * 0.02) / 0.6);
        if (u <= 0 || u >= 1) continue;
        oval(ctx, px + ts * (0.14 + 0.12 * i), py + ts * (0.72 - 0.62 * eo(u) * (0.5 + 0.5 * rnd(y, i))), ts * (0.06 + 0.11 * u), ts * (0.05 + 0.08 * u), `rgba(150, 158, 178, ${(0.46 * (1 - u)).toFixed(2)})`);
      }
    },
  };
}

/** Boşluğa giden eşya: dönerek küçülür */
export function fxItemPlunge(x: number, y: number, icon: (ctx: Ctx, size: number) => void): SceneFx {
  return {
    age: 0, dur: 0.6, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [cx, cy] = css(x + 0.5, y + 0.5), q = p * p, s = ts * 0.62 * (1 - 0.8 * q);
      ctx.save();
      ctx.globalAlpha *= 1 - q * q; ctx.translate(cx, cy + ts * 0.2 * q); ctx.rotate(2.4 * q); ctx.translate(-s / 2, -s / 2);
      icon(ctx, s);
      ctx.restore();
    },
  };
}

/** Tavandaki delik: yerde soluk ışık, birkaç moloz parçası, ağır ağır inen toz */
export function drawHoleLight(ctx: Ctx, x: number, y: number, ts: number, t: number, seed: number): void {
  const cx = x + ts * 0.5, cy = y + ts * 0.62;
  ctx.save();
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, ts * 0.85);
  g.addColorStop(0, 'rgba(206, 218, 244, 0.20)'); g.addColorStop(1, 'rgba(206, 218, 244, 0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.85, ts * 0.5, 0, 0, TAU); ctx.fill();
  const c = ctx.createLinearGradient(0, cy - ts * 2.1, 0, cy);
  c.addColorStop(0, 'rgba(206, 218, 244, 0)'); c.addColorStop(1, 'rgba(206, 218, 244, 0.13)');
  ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(cx - ts * 0.16, cy - ts * 2.1); ctx.lineTo(cx + ts * 0.16, cy - ts * 2.1); ctx.lineTo(cx + ts * 0.44, cy); ctx.lineTo(cx - ts * 0.44, cy); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 6; i++) {
    const a = rnd(seed, i) * TAU, d = ts * (0.24 + 0.24 * rnd(seed + 3, i)), w = ts * (0.05 + 0.05 * rnd(seed + 7, i));
    ctx.fillStyle = i % 2 ? '#5b647d' : '#78829d'; ctx.strokeStyle = INK; ctx.lineWidth = Math.max(0.8, ts * 0.022);
    ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.55, w, w * 0.72, a, 0, TAU); ctx.fill(); ctx.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const u = (t * 0.16 + rnd(seed + 11, i)) % 1;
    ctx.fillStyle = `rgba(226, 234, 252, ${(0.55 * Math.sin(u * Math.PI)).toFixed(2)})`;
    ctx.beginPath(); ctx.arc(cx + ts * (rnd(seed + 5, i) - 0.5) * 0.5 + Math.sin(t * 0.8 + i) * ts * 0.04, cy - ts * 1.9 * (1 - u), Math.max(0.7, ts * 0.018), 0, TAU); ctx.fill();
  }
  ctx.restore();
}
