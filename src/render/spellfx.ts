/**
 * Beceri ve büyü efektleri. Hepsi "geliş → sabit → bitiş" düzeninde çalışır; renderer yalnız listeyi ilerletir.
 */
export type ToCss = (x: number, y: number) => [number, number];

export interface SceneFx {
  age: number;
  /** Eksi yaşla bekletilir: age < 0 iken çizilmez */
  dur: number;
  layer: 'floor' | 'top';
  draw: (ctx: CanvasRenderingContext2D, css: ToCss, ts: number, p: number, age: number, t: number) => void;
}

export const INK = '#0b0d14';
export const TAU = Math.PI * 2;
export const c01 = (u: number) => Math.max(0, Math.min(1, u));
export const sm = (u: number) => { const c = c01(u); return c * c * (3 - 2 * c); };
export const eo = (u: number) => { const c = c01(u); return 1 - (1 - c) * (1 - c); };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
export function shape(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>, fill: string, stroke = true): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) ctx.stroke();
}

export function oval(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = false): void {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), 0, 0, TAU);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) ctx.stroke();
}

/** Aynı kare hep aynı izi versin diye sabit gürültü. */
export function rnd(seed: number, i: number): number {
  const v = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
  return v - Math.floor(v);
}

// ---------------------------------------------------------------------------
// Zemin izleri: yanık, ıslak, çatlak, kan
// ---------------------------------------------------------------------------
export type GroundMarkKind = 'scorch' | 'wet' | 'crack' | 'blood';
export interface GroundMark {
  x: number; y: number;
  kind: GroundMarkKind;
  turn: number;
  /** Kaç tur sonra tamamen silinir */
  life: number;
  age: number;
  size: number;
  seed: number;
}

export function drawGroundMark(ctx: CanvasRenderingContext2D, m: GroundMark, px: number, py: number, ts: number, alpha: number): void {
  const grow = eo(m.age / 0.22);
  const cx = px + ts * (0.5 + (rnd(m.seed, 1) - 0.5) * 0.12);
  const cy = py + ts * (0.60 + (rnd(m.seed, 2) - 0.5) * 0.10);
  ctx.save();
  ctx.globalAlpha = alpha * c01(m.age / 0.16);
  if (m.kind === 'scorch') {
    const R = ts * 0.50 * m.size * (0.6 + 0.4 * grow);
    ctx.fillStyle = 'rgba(14, 10, 9, 0.50)';
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * TAU, q = R * (0.72 + 0.34 * rnd(m.seed, 10 + (i % 12)));
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.72); else ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.72);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(6, 4, 4, 0.55)';
    for (let i = 0; i < 6; i++) {
      const a = rnd(m.seed, 30 + i) * TAU, q = R * (0.2 + rnd(m.seed, 40 + i) * 0.9);
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.7, 1.4 + rnd(m.seed, 50 + i) * 2.4, 1 + rnd(m.seed, 60 + i) * 1.4, a, 0, TAU); ctx.fill();
    }
  } else if (m.kind === 'wet') {
    ctx.fillStyle = 'rgba(28, 66, 98, 0.42)';
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * TAU, q = ts * 0.46 * m.size * grow * (0.70 + 0.40 * rnd(m.seed, 10 + (i % 14)));
      if (i === 0) ctx.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.62); else ctx.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.62);
    }
    ctx.closePath(); ctx.fill();
    if (rnd(m.seed, 3) > 0.45) {
      ctx.strokeStyle = 'rgba(186, 232, 255, 0.45)'; ctx.lineWidth = 1.2; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(cx - ts * 0.05, cy - ts * 0.02, ts * 0.17 * grow, ts * 0.07 * grow, 0, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
    }
  } else if (m.kind === 'crack') {
    const n = 5;
    for (let pass = 0; pass < 2; pass++) {
      ctx.strokeStyle = pass === 0 ? 'rgba(6, 6, 10, 0.80)' : 'rgba(210, 204, 190, 0.20)';
      ctx.lineWidth = pass === 0 ? 2.1 : 0.9;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + rnd(m.seed, 5 + i) * 0.8;
        const L = ts * (0.26 + rnd(m.seed, 15 + i) * 0.30) * m.size * grow;
        const mx = cx + Math.cos(a + 0.3) * L * 0.5, my = cy + Math.sin(a + 0.3) * L * 0.34 + (pass ? 1.1 : 0);
        ctx.moveTo(cx, cy + (pass ? 1.1 : 0)); ctx.lineTo(mx, my); ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L * 0.68 + (pass ? 1.1 : 0));
      }
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = 'rgba(122, 14, 30, 0.72)';
    const n = Math.round(3 + 4 * m.size);
    for (let i = 0; i < n; i++) {
      const a = rnd(m.seed, 5 + i) * TAU, q = ts * 0.34 * rnd(m.seed, 15 + i);
      const r = (1.3 + rnd(m.seed, 25 + i) * 2.8) * m.size * grow;
      ctx.beginPath(); ctx.ellipse(cx + Math.cos(a) * q, cy + Math.sin(a) * q * 0.66, r * 1.25, r * 0.8, 0, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Tek seferlik efektler
// ---------------------------------------------------------------------------

/** Kaya gövdesi: tekme, golem ve hazırlıkta aynı taş. */
export function drawBoulder(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.lineJoin = 'round';
  const g = ctx.createLinearGradient(-r * 0.6, -r, r * 0.5, r);
  g.addColorStop(0, '#b3a48d'); g.addColorStop(0.5, '#85765f'); g.addColorStop(1, '#4e4437');
  ctx.fillStyle = g; ctx.strokeStyle = '#0d0b0a'; ctx.lineWidth = Math.max(1.6, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(-r, r * 0.12); ctx.lineTo(-r * 0.72, -r * 0.72); ctx.lineTo(-r * 0.05, -r); ctx.lineTo(r * 0.74, -r * 0.66);
  ctx.lineTo(r, r * 0.04); ctx.lineTo(r * 0.62, r * 0.80); ctx.lineTo(-r * 0.30, r * 0.94); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(30, 24, 18, 0.6)'; ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.5); ctx.lineTo(-r * 0.05, -r * 0.05); ctx.lineTo(-r * 0.3, r * 0.4); ctx.moveTo(-r * 0.05, -r * 0.05); ctx.lineTo(r * 0.5, r * 0.1); ctx.stroke();
  ctx.restore();
}

export function fxBoulderShot(x1: number, y1: number, x2: number, y2: number, dur: number): SceneFx {
  return {
    age: 0, dur, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [ax, ay] = css(x1, y1), [bx, by] = css(x2, y2);
      const dirS = bx >= ax ? 1 : -1;
      const x = mix(ax, bx, p), y = mix(ay, by, p);
      const hop = Math.abs(Math.sin(p * Math.PI)) * ts * 0.16;
      ctx.fillStyle = 'rgba(4, 4, 8, 0.38)';
      ctx.beginPath(); ctx.ellipse(x, y + ts * 0.26, ts * 0.32, ts * 0.11, 0, 0, TAU); ctx.fill();
      for (let k = 1; k <= 3; k++) {
        const q = c01(p - k * 0.10);
        if (q <= 0) continue;
        ctx.fillStyle = `rgba(178, 164, 140, ${(0.26 - k * 0.06).toFixed(2)})`;
        ctx.beginPath(); ctx.arc(mix(ax, bx, q), mix(ay, by, q) + ts * 0.18, ts * (0.10 + k * 0.05), 0, TAU); ctx.fill();
      }
      drawBoulder(ctx, x, y - hop, ts * 0.34, p * 9 * dirS);
    },
  };
}

/** Alev Topu patlaması: ortadan dışa, her kare kendi boyunda ve gecikmesinde. */
export function fxBlast(cx: number, cy: number, tiles: Array<{ x: number; y: number }>): SceneFx {
  return {
    age: 0, dur: 0.60, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [px, py] = css(cx + 0.5, cy + 0.5);
      // Alev duvardan taşmaz: yalnız büyünün kareleri (üstte biraz yükselme payı)
      ctx.beginPath();
      for (const pt of tiles) { const [x, y] = css(pt.x, pt.y); ctx.rect(x - 1, y - ts * 0.30, ts + 2, ts * 1.30 + 1); }
      ctx.clip();
      const grow = eo(age / 0.20), die = sm((age - 0.14) / 0.44);
      const rise = ts * 0.24 * sm(age / 0.6);
      const mass = (r: number, seed: number, rough: number, fill: string) => {
        if (r < 1) return;
        ctx.fillStyle = fill;
        ctx.beginPath();
        const n = 22;
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU, j = i % n;
          const q = r * (1 - rough * 0.5 + rough * rnd(seed + j, 3) + rough * 0.35 * Math.sin(age * 26 + j * 2.1));
          const x = px + Math.cos(a) * q, y = py - rise + Math.sin(a) * q * 0.86 - Math.max(0, -Math.sin(a)) * q * 0.10;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath(); ctx.fill();
      };
      const R = ts * (0.30 + 1.52 * grow);
      mass(R * 1.04, 11, 0.34, `rgba(74, 40, 34, ${(0.72 * (1 - die)).toFixed(2)})`);
      mass(R * (0.94 - 0.22 * die), 37, 0.36, `rgba(204, 72, 22, ${(0.92 * (1 - die)).toFixed(2)})`);
      mass(R * (0.76 - 0.42 * die), 59, 0.40, `rgba(255, 150, 46, ${(0.94 * (1 - die * 0.9)).toFixed(2)})`);
      mass(R * (0.50 - 0.62 * sm(age / 0.34)), 83, 0.30, 'rgba(255, 240, 182, 0.96)');
      // Kenardan kopan alev dilleri
      for (let k = 0; k < 10; k++) {
        const a = rnd(k, 5) * TAU, u = c01((age - 0.05 - rnd(k, 6) * 0.10) / 0.40);
        if (u <= 0 || u >= 1) continue;
        const d = R * (0.62 + 0.42 * u), r = ts * (0.15 + rnd(k, 7) * 0.12) * (1 - u);
        const x = px + Math.cos(a) * d, y = py + Math.sin(a) * d * 0.8 - rise - ts * 0.42 * u;
        ctx.fillStyle = u < 0.4 ? 'rgba(255, 206, 96, 0.92)' : 'rgba(228, 92, 26, 0.80)';
        ctx.beginPath(); ctx.moveTo(x, y - r * 1.9); ctx.quadraticCurveTo(x + r, y, x, y + r); ctx.quadraticCurveTo(x - r, y, x, y - r * 1.9); ctx.fill();
      }
    },
  };
}

/** Magma: çatlaklardan sıçrayan erimiş damlalar. */
export function fxMoltenSpit(tiles: Array<{ x: number; y: number }>, cx: number, cy: number): SceneFx {
  return {
    age: 0, dur: 0.75, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      for (const pt of tiles) {
        const seed = pt.x * 13 + pt.y * 41;
        for (let k = 0; k < 2; k++) {
          const st = Math.hypot(pt.x - cx, pt.y - cy) * 0.08 + rnd(seed, k) * 0.12;
          const u = (age - st) / (0.34 + rnd(seed, 3 + k) * 0.18);
          if (u <= 0 || u >= 1) continue;
          const [px, py] = css(pt.x + 0.5 + (rnd(seed, 6 + k) - 0.5) * 0.7 * (0.4 + u), pt.y + 0.62);
          const y = py - Math.sin(u * Math.PI) * ts * (0.42 + rnd(seed, 9 + k) * 0.42);
          const r = ts * 0.055 * (1 + rnd(seed, 12 + k)) * (1 - u * 0.4);
          ctx.fillStyle = '#c93a10'; ctx.beginPath(); ctx.arc(px, y, r * 1.5, 0, TAU); ctx.fill();
          ctx.fillStyle = '#ffd35c'; ctx.beginPath(); ctx.arc(px, y, r * 0.8, 0, TAU); ctx.fill();
        }
      }
    },
  };
}

/** Golem'e giden taşlar: ayak, gövde, kol, baş sırasıyla yapışır. Dönen değer çizim için hero uzayında. */
export const GOLEM_PIECES: Array<{ x: number; y: number; at: number; r: number }> = [
  { x: 0.40, y: 0.92, at: 0.18, r: 0.13 }, { x: 0.62, y: 0.92, at: 0.24, r: 0.13 },
  { x: 0.50, y: 0.66, at: 0.34, r: 0.18 }, { x: 0.38, y: 0.52, at: 0.41, r: 0.15 }, { x: 0.62, y: 0.52, at: 0.46, r: 0.15 },
  { x: 0.16, y: 0.56, at: 0.54, r: 0.13 }, { x: 0.84, y: 0.56, at: 0.60, r: 0.13 }, { x: 0.50, y: 0.20, at: 0.72, r: 0.14 },
];
export const GOLEM_ASSEMBLE = 0.86;
/** Golem gövdesinin görünen alt kısmı (100'lük uzayda kesme çizgisi). */
export function golemRevealY(age: number): number {
  return age < 0.24 ? mix(100, 72, eo((age - 0.16) / 0.10)) : age < 0.46 ? mix(72, 44, eo((age - 0.32) / 0.14)) : age < 0.62 ? mix(44, 32, eo((age - 0.52) / 0.10)) : mix(32, -30, eo((age - 0.70) / 0.12));
}
export function fxGolemGather(x: number, y: number): SceneFx {
  return {
    age: 0, dur: GOLEM_ASSEMBLE, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [hx, hy] = css(x, y);
      GOLEM_PIECES.forEach((g, i) => {
        const start = g.at - 0.26;
        const lift = c01((age - Math.max(0, start - 0.14)) / 0.14);
        const u = c01((age - start) / 0.26);
        if (age >= g.at || lift <= 0) return;
        const a = i * 2.4 + 0.6;
        const sx = hx + ts * 0.5 + Math.cos(a) * ts * 0.95, sy = hy + ts * 0.62 + Math.sin(a) * ts * 0.55;
        const e = u * u;
        const px = mix(sx, hx + ts * g.x, e), py = mix(sy - lift * ts * 0.16, hy + ts * (g.y - 0.08), e);
        ctx.fillStyle = `rgba(4, 4, 8, ${(0.32 * (1 - e)).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(sx, sy + ts * 0.10, ts * 0.12, ts * 0.045, 0, 0, TAU); ctx.fill();
        drawBoulder(ctx, px, py, ts * g.r * (0.7 + 0.3 * lift), i + u * 5);
      });
    },
  };
}
export function fxGolemFall(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.78, layer: 'top',
    draw: (ctx, css, ts, p, age) => {
      const [hx, hy] = css(x, y);
      ctx.globalAlpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      GOLEM_PIECES.forEach((g, i) => {
        const u = c01((age - (0.72 - g.at) * 0.18) / 0.30);
        const side = g.x < 0.5 ? -1 : 1;
        const px = hx + ts * g.x + side * ts * (0.20 + rnd(i, 3) * 0.34) * eo(u);
        const gy = hy + ts * (0.86 + rnd(i, 4) * 0.12);
        const py = mix(hy + ts * (g.y - 0.08), gy, u * u) - (u >= 1 ? Math.abs(Math.sin(c01((age - 0.30) / 0.16) * Math.PI)) * ts * 0.05 : 0);
        drawBoulder(ctx, px, py, ts * g.r * 0.9, i + side * u * 2.2);
      });
    },
  };
}

/** Hizmetkar: yerde biriken gölge; kıyısı dalgalı, sonunda bedene çekilir. */
export function fxShadowPool(x: number, y: number, delay: number): SceneFx {
  return {
    age: -delay, dur: 0.95, layer: 'floor',
    draw: (ctx, css, ts, p, age, t) => {
      const [px, py] = css(x + 0.5, y + 0.80);
      const k = p < 0.28 ? eo(p / 0.28) : p < 0.62 ? 1 : 1 - sm((p - 0.62) / 0.38);
      ctx.fillStyle = 'rgba(9, 4, 18, 0.88)';
      ctx.beginPath();
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * TAU, q = k * ts * (0.46 + 0.05 * Math.sin(a * 3 + t * 6));
        if (i === 0) ctx.moveTo(px + Math.cos(a) * q, py + Math.sin(a) * q * 0.40); else ctx.lineTo(px + Math.cos(a) * q, py + Math.sin(a) * q * 0.40);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(146, 92, 214, ${(0.55 * k).toFixed(2)})`; ctx.lineWidth = 1.6; ctx.stroke();
      // Önce el çıkar: gölgeden yukarı uzanan dört parmak.
      const h = c01((age - 0.14) / 0.12) * (1 - c01((age - 0.34) / 0.14));
      if (h > 0.02) {
        ctx.strokeStyle = '#120822'; ctx.lineWidth = ts * 0.10; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + ts * 0.02, py - ts * 0.30 * h); ctx.stroke();
        ctx.lineWidth = ts * 0.045;
        for (let f = -1.5; f <= 1.5; f++) {
          ctx.beginPath(); ctx.moveTo(px + ts * 0.02, py - ts * 0.28 * h); ctx.lineTo(px + f * ts * 0.075, py - ts * (0.44 - Math.abs(f) * 0.03) * h); ctx.stroke();
        }
      }
    },
  };
}

/** Kutsal Aydınlık inişi: yukarıdan inen ışık sütunu. */
export function fxLightShaft(x: number, y: number, dur = 0.7): SceneFx {
  return {
    age: 0, dur, layer: 'top',
    draw: (ctx, css, ts, p, _age, t) => {
      const [px, py] = css(x, y);
      const come = eo(p / 0.30), fade = p < 0.45 ? 1 : 1 - sm((p - 0.45) / 0.55);
      const top = py - ts * 3.4, bot = mix(top, py + ts * 0.10, come);
      const w = ts * mix(0.26, 0.62, come);
      const g = ctx.createLinearGradient(0, top, 0, bot);
      g.addColorStop(0, 'rgba(255, 240, 176, 0)'); g.addColorStop(0.72, `rgba(255, 238, 164, ${(0.44 * fade).toFixed(2)})`); g.addColorStop(1, `rgba(255, 238, 164, ${(0.30 * fade * come).toFixed(2)})`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(px - w * 0.45, top); ctx.lineTo(px + w * 0.45, top); ctx.lineTo(px + w, bot); ctx.lineTo(px - w, bot); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255, 252, 226, ${(0.8 * fade).toFixed(2)})`;
      for (let i = 0; i < 6; i++) {
        const u = (t * 0.9 + i * 0.17) % 1;
        ctx.fillRect(px + (rnd(i, 1) - 0.5) * w * 1.4, mix(bot, top, u * 0.6), 2, 2);
      }
    },
  };
}

/** Flaş Patlama: elden koni biçiminde açılan, kenarı yumuşak ışık. */
export function fxFlashCone(fx: number, fy: number, ang: number, tiles: Array<{ x: number; y: number }>): SceneFx {
  return {
    age: 0, dur: 0.56, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const open = eo(age / 0.17);
      const fade = age < 0.18 ? 1 : 1 - sm((age - 0.18) / 0.38);
      const [ox, oy] = css(fx, fy);
      const R = ts * 4.7 * open;
      ctx.beginPath();
      for (const pt of tiles) { const [px, py] = css(pt.x, pt.y); ctx.rect(px - 1, py - ts * 0.25, ts + 2, ts * 1.25 + 1); }
      ctx.rect(ox - ts * 0.6, oy - ts * 0.7, ts * 1.2, ts * 1.4);
      ctx.clip();
      for (let k = 0; k < 3; k++) {
        const half = 0.62 - k * 0.17;
        const g = ctx.createRadialGradient(ox, oy, 2, ox, oy, Math.max(4, R));
        const a = (0.26 + k * 0.10) * fade;
        g.addColorStop(0, `rgba(255, 255, 240, ${Math.min(0.95, a * 1.7).toFixed(2)})`);
        g.addColorStop(0.55, `rgba(255, 240, 170, ${a.toFixed(2)})`);
        g.addColorStop(1, 'rgba(255, 224, 120, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.arc(ox, oy, Math.max(4, R), ang - half, ang + half); ctx.closePath(); ctx.fill();
      }
    },
  };
}

/** Zincir Yıldırım: sıçramalar sırayla uzar. */
export const BOLT_HOP = 0.06;
export function fxChainBolt(points: Array<{ x: number; y: number }>, thin = false): SceneFx {
  const segs = points.length - 1;
  return {
    age: 0, dur: segs * BOLT_HOP + 0.26, layer: 'top',
    draw: (ctx, css, _ts, _p, age, t) => {
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const flick = Math.floor(t * 30);
      for (let s = 0; s < segs; s++) {
        const u = c01((age - s * BOLT_HOP) / BOLT_HOP);
        const fade = 1 - c01((age - (s + 1) * BOLT_HOP) / 0.22);
        if (u <= 0 || fade <= 0) continue;
        const [ax, ay] = css(points[s].x + 0.5, points[s].y + 0.42), [bx, by] = css(points[s + 1].x + 0.5, points[s + 1].y + 0.42);
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        const n = Math.max(4, Math.round(len / 13));
        const pts: Array<[number, number]> = [];
        for (let k = 0; k <= n; k++) {
          const q = k / n;
          if (q > u + 0.001) break;
          const j = k === 0 || k === n ? 0 : (rnd(flick + s * 9, k) - 0.5) * 17;
          pts.push([ax + dx * q - (dy / len) * j, ay + dy * q + (dx / len) * j]);
        }
        if (pts.length < 2) continue;
        const path = () => { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
        ctx.strokeStyle = `rgba(74, 200, 255, ${(0.40 * fade).toFixed(2)})`; ctx.lineWidth = thin ? 4 : 6.5; path(); ctx.stroke();
        ctx.strokeStyle = `rgba(244, 253, 255, ${(0.95 * fade).toFixed(2)})`; ctx.lineWidth = thin ? 1.3 : 2; path(); ctx.stroke();
        if (!thin && pts.length > 3) {
          const [mx, my] = pts[Math.floor(pts.length / 2)];
          const a = rnd(flick, s + 3) * TAU;
          ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a) * 9, my + Math.sin(a) * 9); ctx.lineTo(mx + Math.cos(a + 0.4) * 16, my + Math.sin(a + 0.4) * 16); ctx.stroke();
        }
      }
    },
  };
}

/** İnce toz bulutu: vuruşun kalktığı ya da ayağın sürüdüğü yer. */
export function fxDust(x: number, y: number, dirX: number, dirY: number, n = 5, size = 1): SceneFx {
  const seed = x * 7.7 + y * 3.1 + n;
  return {
    age: 0, dur: 0.46, layer: 'floor',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y);
      for (let i = 0; i < n; i++) {
        const a = Math.hypot(dirX, dirY) > 0.05 ? Math.atan2(dirY, dirX) + (rnd(seed, i) - 0.5) * 1.8 : rnd(seed, i) * TAU;
        const d = ts * (0.12 + 0.42 * rnd(seed, 10 + i)) * eo(p) * size;
        const r = ts * (0.07 + 0.10 * eo(p)) * size * (0.7 + rnd(seed, 20 + i) * 0.6);
        ctx.fillStyle = `rgba(176, 164, 146, ${(0.36 * (1 - p)).toFixed(2)})`;
        ctx.beginPath(); ctx.ellipse(px + Math.cos(a) * d, py + Math.sin(a) * d * 0.55 - p * ts * 0.07, r, r * 0.72, 0, 0, TAU); ctx.fill();
      }
    },
  };
}

/** Yıldırım Atılışı: çizgi kahramanın arkasında uzar, sonra çözülür. */
export function fxDashStreak(x1: number, y1: number, x2: number, y2: number, run: number): SceneFx {
  return {
    age: 0, dur: run + 0.26, layer: 'top',
    draw: (ctx, css, _ts, _p, age, t) => {
      const head = eo(age / run), tail = sm((age - run * 0.55) / 0.26);
      if (head <= tail) return;
      const [ax, ay] = css(x1, y1), [bx, by] = css(x2, y2);
      const len = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / len, ny = (bx - ax) / len;
      const n = 10, flick = Math.floor(t * 28);
      for (const [w, col] of [[8, 'rgba(82, 206, 255, 0.30)'], [2.2, 'rgba(240, 252, 255, 0.92)']] as Array<[number, string]>) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const q = mix(tail, head, k / n);
          const j = k === n ? 0 : (rnd(flick, k) - 0.5) * 11;
          const x = mix(ax, bx, q) + nx * j, y = mix(ay, by, q) + ny * j;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
  };
}

// ---------------------------------------------------------------------------
// Kasırga: kılıcın geçtiği yer
// ---------------------------------------------------------------------------
export function drawWhirlSweep(ctx: CanvasRenderingContext2D, cx: number, cy: number, ts: number, phi: number, speed: number, front: boolean, mirror: 1 | -1): void {
  const span = 0.35 + speed * 1.75;
  const n = 14;
  const R = ts * 1.02, r = ts * 0.46;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const a0 = phi - span * (1 - i / n), a1 = phi - span * (1 - (i + 1) / n);
    if ((Math.sin((a0 + a1) / 2) > 0) !== front) continue;
    ctx.fillStyle = `rgba(226, 238, 252, ${((0.05 + 0.34 * speed) * ((i + 1) / n) ** 1.6).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(cx + mirror * Math.cos(a0) * R, cy + Math.sin(a0) * R * 0.42);
    ctx.lineTo(cx + mirror * Math.cos(a1) * R, cy + Math.sin(a1) * R * 0.42);
    ctx.lineTo(cx + mirror * Math.cos(a1) * r, cy + Math.sin(a1) * r * 0.42);
    ctx.lineTo(cx + mirror * Math.cos(a0) * r, cy + Math.sin(a0) * r * 0.42);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Süren alanlar
// ---------------------------------------------------------------------------

export function drawTsunamiWave(
  ctx: CanvasRenderingContext2D, css: ToCss, ts: number, t: number,
  w: { x: number; y: number; dirX: number; dirY: number; lanes: boolean[] },
  rise: number, alpha: number
): void {
  if (alpha <= 0.01) return;
  const [cx, cy] = css(w.x + 0.5, w.y + 0.5);
  const dx = w.dirX, dy = w.dirY, px = -dy, py = dx;
  const groups: Array<[number, number]> = [];
  for (let i = 0; i < 5; i++) {
    if (!w.lanes[i]) continue;
    if (i > 0 && w.lanes[i - 1]) groups[groups.length - 1][1] = i - 2; else groups.push([i - 2, i - 2]);
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const [a, b] of groups) {
    const v0 = a - 0.5, v1 = b + 0.5, n = Math.max(4, Math.round((v1 - v0) * 5));
    const crest: Array<[number, number]> = [], foot: Array<[number, number]> = [], rear: Array<[number, number]> = [];
    for (let i = 0; i <= n; i++) {
      const v = mix(v0, v1, i / n);
      const edge = 0.62 + 0.38 * sm(Math.min(v - v0, v1 - v) / 0.55);
      const h = rise * ts * (0.70 + 0.10 * Math.sin(v * 3.1 + t * 6)) * edge;
      const lead = 0.34 + 0.09 * Math.sin(v * 2.3 + t * 5) + rise * 0.10;
      const at = (d: number): [number, number] => [cx + (dx * d + px * v) * ts, cy + (dy * d + py * v) * ts];
      const c = at(lead); crest.push([c[0], c[1] - h]);
      foot.push(at(lead + 0.10 + 0.05 * Math.sin(v * 4 + t * 7)));
      rear.push(at(-1.42 - 0.10 * Math.sin(v * 2.7 + 1)));
    }
    const poly = (p: Array<[number, number]>, q: Array<[number, number]>) => {
      ctx.beginPath();
      p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      for (let i = q.length - 1; i >= 0; i--) ctx.lineTo(q[i][0], q[i][1]);
      ctx.closePath();
    };
    const face = () => {
      poly(crest, foot);
      const g = ctx.createLinearGradient(0, cy - ts * 0.6 + dy * ts * 0.4, 0, cy + ts * 0.4 + dy * ts * 0.4);
      g.addColorStop(0, 'rgba(94, 190, 236, 0.92)'); g.addColorStop(1, 'rgba(14, 66, 128, 0.94)');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(190, 236, 255, 0.40)'; ctx.lineWidth = 1.3;
      for (let i = 1; i < n; i += 2) {
        ctx.beginPath(); ctx.moveTo(mix(crest[i][0], foot[i][0], 0.18), mix(crest[i][1], foot[i][1], 0.18));
        ctx.lineTo(mix(crest[i][0], foot[i][0], 0.72), mix(crest[i][1], foot[i][1], 0.72)); ctx.stroke();
      }
    };
    const back = () => {
      poly(crest, rear);
      const g = ctx.createLinearGradient(cx - dx * ts * 1.4, cy - dy * ts * 1.4, cx + dx * ts * 0.4, cy + dy * ts * 0.4);
      g.addColorStop(0, 'rgba(70, 150, 204, 0.10)'); g.addColorStop(0.45, 'rgba(42, 130, 196, 0.62)'); g.addColorStop(1, 'rgba(40, 138, 206, 0.88)');
      ctx.fillStyle = g; ctx.fill();
      ctx.strokeStyle = 'rgba(206, 242, 255, 0.34)'; ctx.lineWidth = 1.2;
      for (const q of [0.35, 0.62]) {
        ctx.beginPath();
        crest.forEach(([x, y], i) => { const X = mix(rear[i][0], x, q), Y = mix(rear[i][1], y, q) + Math.sin(i * 1.3 + t * 5) * 1.6; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); });
        ctx.stroke();
      }
    };
    if (dy < 0) { face(); back(); } else { back(); face(); }
    // Köpük yalnız ilerleyen kenarda: tepe çizgisi boyunca düzensiz öbekler.
    ctx.fillStyle = 'rgba(244, 252, 255, 0.94)';
    crest.forEach(([x, y], i) => {
      const r = ts * (0.055 + 0.045 * rnd(i + a * 7, 1) + 0.015 * Math.sin(t * 9 + i * 2)) * (0.5 + 0.5 * rise);
      ctx.beginPath(); ctx.ellipse(x + dx * ts * 0.03, y, r * 1.35, r, 0, 0, TAU); ctx.fill();
    });
    ctx.fillStyle = 'rgba(224, 246, 255, 0.72)';
    crest.forEach(([x, y], i) => {
      const u = (t * 2.1 + rnd(i, 5)) % 1;
      if (i % 2) return;
      ctx.fillRect(x + dx * ts * 0.24 * u + (rnd(i, 6) - 0.5) * 5, y - Math.sin(u * Math.PI) * ts * 0.20 * rise, 2.2, 2.2);
    });
    ctx.strokeStyle = 'rgba(232, 248, 255, 0.60)'; ctx.lineWidth = 2;
    ctx.beginPath(); foot.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
  }
  ctx.restore();
}

/** Hortumun yerdeki kısmı: içeri çekilen toz ve kırıntı. */
export function drawVortexFloor(ctx: CanvasRenderingContext2D, css: ToCss, ts: number, t: number, cx: number, cy: number, k: number): void {
  const [x0, y0] = css(cx + 0.5, cy + 0.72);
  ctx.save();
  ctx.fillStyle = `rgba(8, 12, 14, ${(0.34 * k).toFixed(2)})`;
  ctx.beginPath(); ctx.ellipse(x0, y0, ts * 0.52 * k, ts * 0.22 * k, 0, 0, TAU); ctx.fill();
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const u = (t * (0.42 + rnd(i, 1) * 0.30) + rnd(i, 2)) % 1;
    const r = ts * mix(2.15, 0.20, u * u);
    const a = rnd(i, 3) * TAU + u * u * 9 + t * 1.6;
    const x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r * 0.56;
    const al = Math.sin(u * Math.PI) * k;
    if (i % 3 === 0) {
      ctx.strokeStyle = `rgba(198, 214, 204, ${(0.40 * al).toFixed(2)})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(x0, y0, r, r * 0.56, 0, a - 0.55, a); ctx.stroke();
    } else {
      ctx.fillStyle = i % 3 === 1 ? `rgba(164, 150, 128, ${(0.85 * al).toFixed(2)})` : `rgba(112, 158, 96, ${(0.80 * al).toFixed(2)})`;
      ctx.fillRect(x, y - u * ts * 0.08, 2 + rnd(i, 4) * 2.2, 1.6 + rnd(i, 5) * 1.4);
    }
  }
  ctx.restore();
}

/** Hortumun sütunu: yukarı genişleyen, dönen toz halkaları. */
export function drawVortexColumn(ctx: CanvasRenderingContext2D, css: ToCss, ts: number, t: number, cx: number, cy: number, k: number): void {
  const [x0, y0] = css(cx + 0.5, cy + 0.74);
  const H = ts * 2.0 * k, n = 11;
  ctx.save();
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const r = ts * (0.13 + 0.52 * Math.pow(u, 1.35)) * k;
    const x = x0 + Math.sin(t * 3.1 + u * 3.2) * ts * 0.10 * u, y = y0 - u * H;
    const a = t * (13 - u * 6) + i * 1.9;
    const al = (0.62 - 0.30 * u) * k;
    ctx.fillStyle = `rgba(150, 158, 148, ${(0.13 * al).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(214, 228, 218, ${al.toFixed(2)})`; ctx.lineWidth = 2.6 - u;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, a, a + 1.9); ctx.stroke();
    ctx.strokeStyle = `rgba(118, 132, 122, ${(al * 0.8).toFixed(2)})`; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x, y + 2, r * 0.92, r * 0.30, 0, a + 2.6, a + 4.3); ctx.stroke();
  }
  for (let i = 0; i < 9; i++) {
    const u = (t * 0.8 + rnd(i, 7)) % 1, r = ts * (0.16 + 0.52 * u) * k, a = t * 9 + i * 2.2;
    ctx.fillStyle = i % 2 ? `rgba(150, 134, 108, ${(0.9 * k * (1 - u)).toFixed(2)})` : `rgba(104, 150, 88, ${(0.9 * k * (1 - u)).toFixed(2)})`;
    ctx.fillRect(x0 + Math.cos(a) * r, y0 - u * H + Math.sin(a) * r * 0.32, 3, 2.2);
  }
  ctx.restore();
}

/** Kutsal Aydınlık: tek parça mühür, ortadan yayılır. */
export function drawLightSanctum(ctx: CanvasRenderingContext2D, css: ToCss, ts: number, t: number, cx: number, cy: number, tiles: Array<{ x: number; y: number }>, open: number, alpha: number): void {
  if (tiles.length === 0 || alpha <= 0.01) return;
  const [x0, y0] = css(cx + 1, cy + 1);
  ctx.save();
  ctx.beginPath();
  for (const p of tiles) { const [px, py] = css(p.x, p.y); ctx.rect(px - 0.5, py - 0.5, ts + 1, ts + 1); }
  ctx.clip();
  ctx.globalAlpha = alpha;
  const R = ts * 2.35 * eo(open), pulse = 0.88 + 0.12 * Math.sin(t * 2.6);
  const g = ctx.createRadialGradient(x0, y0, 3, x0, y0, Math.max(6, R));
  g.addColorStop(0, `rgba(255, 246, 196, ${(0.40 * pulse).toFixed(2)})`); g.addColorStop(0.62, `rgba(255, 224, 122, ${(0.21 * pulse).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 210, 90, 0)');
  ctx.fillStyle = g; ctx.fillRect(x0 - R, y0 - R, R * 2, R * 2);
  ctx.translate(x0, y0); ctx.scale(1, 0.80); ctx.rotate(t * 0.12);
  const r1 = ts * 1.66 * eo(open), r2 = ts * 1.06 * eo(open);
  ctx.strokeStyle = `rgba(255, 238, 168, ${(0.72 * pulse).toFixed(2)})`; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, r1, 0, TAU); ctx.stroke();
  ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, 0, r1 * 0.91, 0, TAU); ctx.moveTo(r2, 0); ctx.arc(0, 0, r2, 0, TAU); ctx.stroke();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU, long = i % 2 === 0;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * r2 * 0.34, Math.sin(a) * r2 * 0.34);
    ctx.lineTo(Math.cos(a + 0.10) * r2, Math.sin(a + 0.10) * r2); ctx.lineTo(Math.cos(a) * (long ? r1 * 0.90 : r2 * 1.16), Math.sin(a) * (long ? r1 * 0.90 : r2 * 1.16));
    ctx.lineTo(Math.cos(a - 0.10) * r2, Math.sin(a - 0.10) * r2); ctx.closePath();
    ctx.fillStyle = `rgba(255, 236, 160, ${(long ? 0.30 : 0.16).toFixed(2)})`; ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  ctx.save();
  for (let i = 0; i < Math.min(12, tiles.length); i++) {
    const p = tiles[i], u = (t * 0.32 + rnd(i, 3)) % 1, [px, py] = css(p.x + rnd(i, 4), p.y + 0.9);
    ctx.fillStyle = `rgba(255, 246, 200, ${(Math.sin(u * Math.PI) * 0.8 * alpha).toFixed(2)})`;
    ctx.fillRect(px + Math.sin(t * 2 + i) * 3, py - u * ts * 0.9, 2, 2);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Yoğunlaşma: çevre adım adım değişir; büyünün nereye ineceği ince bir çerçeveyle okunur
// ---------------------------------------------------------------------------
const ELEM_LINE: Record<string, string> = {
  fire: '255, 150, 70', water: '120, 214, 255', earth: '222, 184, 120', air: '168, 240, 214', electric: '120, 226, 255', light: '255, 232, 140', dark: '196, 148, 255',
};

export interface CastPrep {
  spellId: string;
  element: string;
  tiles: Array<{ x: number; y: number }>;
  hx: number; hy: number;
  tx: number; ty: number;
  dirX: number; dirY: number;
  /** 0..1 yoğunlaşma ilerlemesi */
  prog: number;
}

export function drawCastPrep(ctx: CanvasRenderingContext2D, css: ToCss, ts: number, t: number, c: CastPrep): void {
  const line = ELEM_LINE[c.element] ?? ELEM_LINE.fire;
  const k = sm(c.prog);
  const has = new Set(c.tiles.map((p) => `${p.x},${p.y}`));
  ctx.save();
  // Alan çerçevesi: yalnız dış kenar, ince ve kesik.
  ctx.strokeStyle = `rgba(${line}, ${(0.42 + 0.25 * k).toFixed(2)})`;
  ctx.lineWidth = 1.5; ctx.setLineDash([5, 5]); ctx.lineDashOffset = -t * 14;
  ctx.beginPath();
  for (const p of c.spellId === 'golem_form' ? [] : c.tiles) {
    const [x, y] = css(p.x, p.y);
    if (!has.has(`${p.x},${p.y - 1}`)) { ctx.moveTo(x, y); ctx.lineTo(x + ts, y); }
    if (!has.has(`${p.x},${p.y + 1}`)) { ctx.moveTo(x, y + ts); ctx.lineTo(x + ts, y + ts); }
    if (!has.has(`${p.x - 1},${p.y}`)) { ctx.moveTo(x, y); ctx.lineTo(x, y + ts); }
    if (!has.has(`${p.x + 1},${p.y}`)) { ctx.moveTo(x + ts, y); ctx.lineTo(x + ts, y + ts); }
  }
  ctx.stroke(); ctx.setLineDash([]);

  const [hx, hy] = css(c.hx + 0.5, c.hy + 0.5);
  const [tx, ty] = css(c.tx + 0.5, c.ty + 0.5);
  const id = c.spellId;
  if (id === 'magma_ground') {
    for (const p of c.tiles) {
      const [px, py] = css(p.x, p.y), seed = p.x * 17 + p.y * 29;
      const d = Math.hypot(p.x - c.tx, p.y - c.ty);
      const g = c01(k * 1.5 - d * 0.22);
      if (g <= 0) continue;
      const jx = 0, jy = Math.sin(t * 31 + seed) * 0.9 * g;
      const cx = px + ts * (0.4 + rnd(seed, 1) * 0.2) + jx, cy = py + ts * (0.45 + rnd(seed, 2) * 0.2) + jy;
      const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, ts * 0.62);
      glow.addColorStop(0, `rgba(255, 96, 24, ${(0.40 * g * g).toFixed(2)})`); glow.addColorStop(1, 'rgba(255, 70, 10, 0)');
      ctx.fillStyle = glow; ctx.fillRect(px - ts * 0.1, py - ts * 0.1, ts * 1.2, ts * 1.2);
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass === 0 ? 'rgba(12, 7, 6, 0.86)' : `rgba(255, ${Math.round(120 + 110 * g)}, ${Math.round(40 + 40 * g)}, ${(0.95 * g).toFixed(2)})`;
        ctx.lineWidth = pass === 0 ? 4.2 : 1.8 * g + 0.3;
        ctx.beginPath();
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU + rnd(seed, 4 + i), L = ts * (0.30 + rnd(seed, 9 + i) * 0.30) * g;
          ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a + 0.35) * L * 0.55, cy + Math.sin(a + 0.35) * L * 0.55); ctx.lineTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
        }
        ctx.stroke();
      }
      if (g > 0.55) {
        for (let i = 0; i < 2; i++) {
          const bob = Math.abs(Math.sin(t * 13 + i * 2 + seed)) * ts * 0.07 * (g - 0.4);
          drawBoulder(ctx, px + ts * (0.22 + 0.56 * rnd(seed, 20 + i)), py + ts * (0.28 + 0.5 * rnd(seed, 24 + i)) - bob, ts * 0.075, seed + i);
        }
      }
    }
  } else if (id === 'tsunami') {
    // Çevredeki su kahramanın ayağına çekilir, önünde sırt kabarır.
    ctx.fillStyle = `rgba(40, 118, 178, ${(0.50 * k).toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(hx, hy + ts * 0.36, ts * (0.35 + 0.75 * k), ts * (0.14 + 0.28 * k), 0, 0, TAU); ctx.fill();
    ctx.lineCap = 'round';
    for (let i = 0; i < 20; i++) {
      const u = (t * (0.9 + rnd(i, 1) * 0.6) + rnd(i, 2)) % 1, a = rnd(i, 3) * TAU, r = ts * 2.7 * (1 - u * u);
      const x = hx + Math.cos(a) * r, y = hy + ts * 0.34 + Math.sin(a) * r * 0.62;
      ctx.strokeStyle = `rgba(158, 226, 255, ${(0.80 * Math.sin(u * Math.PI) * (0.4 + 0.6 * k)).toFixed(2)})`; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * ts * 0.16, y + Math.sin(a) * ts * 0.10); ctx.stroke();
    }
    drawTsunamiWave(ctx, css, ts, t, { x: c.hx + c.dirX * 0.7, y: c.hy + c.dirY * 0.7, dirX: c.dirX, dirY: c.dirY, lanes: [false, true, true, true, false] }, 0.10 + 0.22 * k, 0.62 * k);
  } else if (id === 'golem_form') {
    const g = c01(k * 1.3);
    drawGroundMark(ctx, { x: 0, y: 0, kind: 'crack', turn: 0, life: 1, age: g * 0.22, size: 1.4, seed: c.hx * 3 + c.hy }, hx - ts * 0.5, hy - ts * 0.30, ts, 0.9);
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4 + 0.6, up = ts * 0.20 * g * (0.6 + 0.4 * Math.sin(t * 5 + i * 1.7));
      drawBoulder(ctx, hx + Math.cos(a) * ts * 0.95, hy + ts * 0.14 + Math.sin(a) * ts * 0.55 - up, ts * (0.06 + 0.055 * g), i + t * 0.4);
    }
  } else if (id === 'boulder_kick') {
    const dir = Math.sign(c.tx - c.hx) || 1;
    const bx = hx + dir * ts * 0.52, gy = hy + ts * 0.46, r = ts * 0.32;
    ctx.fillStyle = 'rgba(10, 8, 8, 0.55)'; ctx.beginPath(); ctx.ellipse(bx, gy, r * 1.15, r * 0.40, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.rect(bx - ts, gy - ts * 2, ts * 2, ts * 2 + r * 0.16); ctx.clip();
    drawBoulder(ctx, bx, mix(gy + r * 1.1, gy - r * 0.74, k) + Math.sin(t * 38) * (1 - k) * 1.4, r, 0.2); ctx.restore();
  } else if (id === 'cyclone_vortex') {
    drawVortexFloor(ctx, css, ts, t * 0.6, c.tx, c.ty, 0.25 + 0.45 * k);
  } else if (id === 'water_prison') {
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.8 + i / 3) % 1;
      ctx.strokeStyle = `rgba(170, 236, 255, ${(0.62 * (1 - u)).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(tx, ty + ts * 0.32, ts * (0.50 - 0.34 * u), ts * (0.20 - 0.13 * u), 0, 0, TAU); ctx.stroke();
    }
    for (let i = 0; i < 8; i++) {
      const u = (t * 1.1 + rnd(i, 1)) % 1;
      ctx.fillStyle = `rgba(190, 240, 255, ${(0.85 * Math.sin(u * Math.PI)).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(tx + (rnd(i, 2) - 0.5) * ts * 0.8 * (1 - u * 0.5), ty + ts * 0.34 - u * ts * 0.7 * (0.5 + 0.5 * k), 1.8, 0, TAU); ctx.fill();
    }
  } else if (id === 'thunder_dash') {
    const flick = Math.floor(t * 16);
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const a = rnd(flick, i) * TAU;
      ctx.strokeStyle = 'rgba(150, 236, 255, 0.85)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(hx + Math.cos(a) * ts * 0.18, hy + ts * 0.42); ctx.lineTo(hx + Math.cos(a) * ts * 0.36, hy + ts * 0.36 + Math.sin(a) * 6); ctx.lineTo(hx + Math.cos(a + 0.3) * ts * 0.52, hy + ts * 0.44 + Math.sin(a) * 9); ctx.stroke();
    }
    c.tiles.forEach((p, i) => {
      if (rnd(flick, i + 9) > 0.45 + 0.4 * k) return;
      const [px, py] = css(p.x + 0.2 + rnd(flick, i) * 0.5, p.y + 0.6);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 6, py - 5); ctx.lineTo(px + 9, py + 1); ctx.lineTo(px + 15, py - 4); ctx.stroke();
    });
  } else if (id === 'solar_flash' || id === 'radiant_sanctum') {
    const [gx, gy] = id === 'solar_flash' ? [hx + Math.sign(c.tx - c.hx || 1) * ts * 0.16, hy - ts * 0.02] : css(c.tx + 1, c.ty + 1);
    for (let i = 0; i < 12; i++) {
      const u = (t * 0.9 + rnd(i, 1)) % 1, a = rnd(i, 2) * TAU, r = ts * (id === 'solar_flash' ? 1.3 : 1.9) * (1 - u);
      ctx.fillStyle = `rgba(255, 244, 190, ${(0.85 * Math.sin(u * Math.PI)).toFixed(2)})`;
      ctx.fillRect(gx + Math.cos(a) * r, gy + Math.sin(a) * r * 0.7, 2.2, 2.2);
    }
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, ts * (0.25 + 0.45 * k));
    g.addColorStop(0, `rgba(255, 250, 214, ${(0.62 * k).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 226, 120, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, ts * (0.25 + 0.45 * k), 0, TAU); ctx.fill();
  } else if (id === 'summon_servants') {
    for (const [ox, oy, s] of [[0, 0, 1], [0.7, 0.3, 0.62], [-0.6, 0.35, 0.55]] as Array<[number, number, number]>) {
      ctx.fillStyle = `rgba(9, 4, 18, ${(0.72 * k).toFixed(2)})`;
      ctx.beginPath(); ctx.ellipse(tx + ox * ts, ty + (0.30 + oy) * ts, ts * 0.42 * s * k, ts * 0.17 * s * k, 0, 0, TAU); ctx.fill();
    }
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + Math.sin(t * 1.3 + i), h = ts * 0.30 * k * (0.6 + 0.4 * Math.sin(t * 4 + i * 2));
      ctx.strokeStyle = 'rgba(64, 30, 104, 0.80)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(tx + Math.cos(a) * ts * 0.32, ty + ts * 0.32 + Math.sin(a) * ts * 0.12);
      ctx.quadraticCurveTo(tx + Math.cos(a) * ts * 0.44, ty + ts * 0.10 - h * 0.5, tx + Math.cos(a + 0.5) * ts * 0.26, ty + ts * 0.22 - h); ctx.stroke();
    }
  } else if (id === 'dominate') {
    ctx.lineCap = 'round';
    for (let i = 0; i < 2; i++) {
      const w = Math.sin(t * 6 + i * 2.4) * ts * 0.16;
      ctx.strokeStyle = `rgba(150, 88, 224, ${(0.30 + 0.35 * k).toFixed(2)})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx, hy - ts * 0.04); ctx.quadraticCurveTo((hx + tx) / 2 + w, (hy + ty) / 2 - w, mix(hx, tx, 0.3 + 0.7 * k), mix(hy, ty, 0.3 + 0.7 * k)); ctx.stroke();
    }
  }
  ctx.restore();
}
