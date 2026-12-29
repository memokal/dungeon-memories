/** 4. seviye büyülerin görüntüsü. Süren etkiler k (0-1) ile açılıp kapanır, tek seferlikler SceneFx olarak oynar. */
import { MagicElement } from '../core/types';
import { c01, eo, INK, oval, rnd, SceneFx, shape, sm, TAU } from './spellfx';

type Ctx = CanvasRenderingContext2D;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

function tongue(ctx: Ctx, x: number, y: number, w: number, h: number, sway: number): void {
  for (const [q, c] of [[1, '#e2481c'], [0.68, '#ff9a2e'], [0.36, '#ffe88a']] as const) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(x - w * q, y);
    ctx.quadraticCurveTo(x - w * q * 0.9, y - h * q * 0.5, x + sway * q, y - h * q);
    ctx.quadraticCurveTo(x + w * q * 0.9, y - h * q * 0.45, x + w * q, y);
    ctx.quadraticCurveTo(x, y + w * q * 0.5, x - w * q, y);
    ctx.fill();
  }
}

/** Köz Yürüyüşü: ayakların çevresindeki alev. (x, y): karenin sol üstü; front: bedenin önündekiler */
export function drawEmberFeet(ctx: Ctx, x: number, y: number, ts: number, t: number, k: number, front: boolean): void {
  if (k <= 0) return;
  const cx = x + ts * 0.5, cy = y + ts * 0.88;
  ctx.save();
  ctx.globalAlpha *= Math.min(1, k * 1.6);
  if (!front) {
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, ts * 0.5);
    g.addColorStop(0, 'rgba(255, 140, 48, 0.42)'); g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.5, ts * 0.2, 0, 0, TAU); ctx.fill();
  }
  const list = front ? [-0.24, 0.02, 0.26] : [-0.33, -0.1, 0.14, 0.34];
  list.forEach((ox, i) => {
    const s = i * 2.1 + (front ? 0.7 : 0), beat = 0.78 + 0.22 * Math.sin(t * 11 + s * 3);
    tongue(ctx, cx + ox * ts, cy + (front ? 0.07 : -0.05) * ts, ts * 0.075, ts * (front ? 0.2 : 0.27) * beat * k, Math.sin(t * 7 + s) * ts * 0.045);
  });
  if (front) {
    ctx.fillStyle = '#ffc766';
    for (let i = 0; i < 4; i++) {
      const u = (t * 0.8 + i * 0.27) % 1;
      ctx.globalAlpha = k * (1 - u);
      ctx.fillRect(cx + (rnd(i, 4) - 0.5) * ts * 0.7 + Math.sin(t * 5 + i) * 2, cy - u * ts * 0.6, 2, 2);
    }
  }
  ctx.restore();
}

/** Köz Yürüyüşü başlangıcı: yerden ayaklara toplanan alev halkası */
export function fxEmberGather(x: number, y: number, dur: number): SceneFx {
  return {
    age: 0, dur: dur + 0.3, layer: 'floor',
    draw: (ctx, css, ts, _p, age) => {
      const [cx, cy] = css(x + 0.5, y + 0.86), u = sm(age / dur), out = 1 - sm((age - dur) / 0.3);
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU + u * 1.6, r = ts * mix(1.05, 0.3, u);
        ctx.globalAlpha = Math.min(1, age / 0.1) * out;
        tongue(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.5, ts * 0.06, ts * mix(0.12, 0.24, u), 0);
      }
    },
  };
}

/** Büyük Ayaz: buz, ortadan dışa kare kare yayılır; her karede kristaller büyür ve erir. */
export const FREEZE_SPREAD = 0.055;
export function fxFrostSpread(cx: number, cy: number, tiles: Array<{ x: number; y: number }>): SceneFx {
  const list = tiles.map((p) => ({ ...p, at: Math.hypot(p.x - cx, p.y - cy) * FREEZE_SPREAD, s: p.x * 3.7 + p.y * 9.1 }));
  const last = Math.max(0, ...list.map((p) => p.at));
  return {
    age: 0, dur: last + 0.62, layer: 'floor',
    draw: (ctx, css, ts, _p, age) => {
      ctx.lineCap = 'round';
      for (const q of list) {
        const a = age - q.at;
        if (a <= 0 || a >= 0.62) continue;
        const grow = eo(a / 0.16), out = 1 - sm((a - 0.16) / 0.44), [px, py] = css(q.x, q.y);
        ctx.fillStyle = `rgba(186, 236, 255, ${(0.20 * out * grow).toFixed(2)})`;
        ctx.fillRect(px, py, ts + 0.5, ts + 0.5);
        for (let i = 0; i < 3; i++) {
          if (rnd(q.s, i + 17) < 0.62) continue;
          const bx = px + ts * (0.18 + 0.3 * i + 0.08 * rnd(q.s, i)), by = py + ts * (0.45 + 0.45 * rnd(q.s, i + 5)), h = ts * (0.16 + 0.16 * rnd(q.s, i + 9)) * grow, w = h * 0.3, lean = (rnd(q.s, i + 13) - 0.5) * h * 0.7;
          ctx.globalAlpha = out;
          ctx.strokeStyle = '#3b7fa6'; ctx.lineWidth = 1;
          shape(ctx, [[bx - w, by], [bx + lean, by - h], [bx + w, by], [bx, by + w * 0.6]], '#c9f2ff');
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.moveTo(bx - w * 0.2, by); ctx.lineTo(bx + lean, by - h); ctx.lineTo(bx + w * 0.3, by); ctx.fill();
          ctx.globalAlpha = 1;
        }
      }
    },
  };
}

/** Taş Sur'un bir bölümü. k: yerden ne kadar çıktığı, left: kalan dayanım, old: dağılmak üzere */
export function drawRampart(ctx: Ctx, x: number, y: number, ts: number, k: number, left: number, seed: number, old: boolean): void {
  if (k <= 0) return;
  const s = ts / 48;
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  oval(ctx, 24, 44, 25, 6, 'rgba(4, 6, 12, 0.5)');
  ctx.save();
  ctx.beginPath(); ctx.rect(-6, -30, 60, 76); ctx.clip();
  ctx.translate(0, (1 - k) * 62);
  // Örülmüş kaya: altta geniş, üstte sivri ve düzensiz taşlar
  const j = (i: number, a: number) => (rnd(seed, i) - 0.5) * a;
  const m1 = 24 + j(1, 12), a1 = 15 + j(2, 6), b1 = 33 + j(3, 6), t1 = 22 + j(4, 14), y1 = 29 + j(5, 5), y2 = 11 + j(6, 6);
  const rocks: Array<[Array<[number, number]>, string]> = [
    [[[a1 - 12, y2 + 3], [a1 - 9, -8 + j(7, 5)], [t1 - 7, -14 + j(8, 5)], [t1, -5], [t1 + 1, y2 + 3]], '#8f8a80'],
    [[[t1, y2 + 3], [t1 + 1, -3 + j(9, 5)], [t1 + 9, -11 + j(10, 6)], [44, -6 + j(11, 5)], [47.5, y2 + 3]], '#a39c8c'],
    [[[0, y1 + 2], [0.5, y2], [a1, y2 - 1.5], [a1 + 1, y1 + 1]], '#a8a192'],
    [[[a1 + 1, y1 + 1], [a1, y2 - 1.5], [b1, y2 + 1], [b1 - 1, y1 - 1]], '#7f7a72'],
    [[[b1 - 1, y1 - 1], [b1, y2 + 1], [48, y2 - 0.5], [47.5, y1 + 2]], '#968f82'],
    [[[-1, 47], [-0.5, y1 + 1], [m1, y1 - 1], [m1 + 1, 47]], '#847e74'],
    [[[m1 + 1, 47], [m1, y1 - 1], [48.5, y1 + 1], [49, 47]], '#6f6a62'],
  ];
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
  for (const [p, c] of rocks) shape(ctx, p, c);
  ctx.lineWidth = 1.6;
  for (const [p] of rocks) {
    ctx.strokeStyle = 'rgba(236, 228, 206, 0.55)';
    ctx.beginPath(); ctx.moveTo(p[0][0] + 2.6, p[0][1] - 4); ctx.lineTo(p[1][0] + 2.4, p[1][1] + 2.8); ctx.lineTo((p[1][0] + p[2][0]) / 2, (p[1][1] + p[2][1]) / 2 + 2.8); ctx.stroke();
    ctx.fillStyle = 'rgba(24, 20, 16, 0.22)';
    const q = p[p.length - 1], r = p[p.length - 2];
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(r[0] - 4.5, r[1] + 4); ctx.lineTo(q[0] - 4.5, q[1] - 4.5); ctx.lineTo(p[0][0] + 2, p[0][1] - 3.4); ctx.closePath(); ctx.fill();
  }
  const cracks = (left <= 0.34 ? 3 : left <= 0.67 ? 2 : left < 1 ? 1 : 0) + (old ? 1 : 0);
  for (let i = 0; i < Math.min(3, cracks); i++) {
    const cx = [30, 13, 40][i], cy = [8, 18, 22][i];
    ctx.strokeStyle = '#17110b'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy - 12); ctx.lineTo(cx - 4, cy - 3); ctx.lineTo(cx + 3, cy + 5); ctx.lineTo(cx - 2, cy + 15); ctx.moveTo(cx + 3, cy + 5); ctx.lineTo(cx + 9, cy + 9); ctx.stroke();
  }
  ctx.restore();
  // Dibinde kabaran toprak
  ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
  for (let i = 0; i < 5; i++) shape(ctx, [[i * 10 - 2, 47], [i * 10 + 1, 41 - 3 * rnd(seed, i + 20)], [i * 10 + 7, 42 - 2 * rnd(seed, i + 25)], [i * 10 + 10, 47]], i % 2 ? '#5f5a53' : '#7b756b');
  ctx.restore();
}

/** Süresi dolan sur sarsılır, yere gömülür. */
export function fxRampartSink(x: number, y: number, seed: number): SceneFx {
  return {
    age: 0, dur: 0.6, layer: 'floor',
    draw: (ctx, css, ts, p, age) => {
      const [px, py] = css(x, y);
      ctx.globalAlpha = 1 - sm((p - 0.8) / 0.2);
      drawRampart(ctx, px + Math.sin(age * 70) * ts * 0.02 * (1 - p), py, ts, Math.max(0.001, 1 - p * p), 0.3, seed, true);
    },
  };
}

/** Rüzgâr Kalkanı: bedenin çevresinde dönen hava çizgileri. front: önden geçen yarı. (cx, cy): bedenin ortası */
export function drawWindWall(ctx: Ctx, cx: number, cy: number, ts: number, t: number, k: number, front: boolean): void {
  if (k <= 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  const grow = mix(0.45, 1, k);
  for (let i = 0; i < 5; i++) {
    const h = (i - 2) * 0.19, rx = ts * (0.62 + 0.09 * Math.sin(i * 2.4)) * grow, ry = rx * 0.30, y = cy + h * ts + Math.sin(t * 2.2 + i) * ts * 0.02;
    const head = t * (4.6 + i * 0.5) + i * 1.9;
    for (let j = 0; j < 9; j++) {
      const a = head - j * 0.17, mid = a - 0.085;
      if ((Math.sin(mid) > 0) !== front) continue;
      const fade = 1 - j / 9;
      ctx.strokeStyle = `rgba(${i % 2 ? '222, 255, 244' : '146, 236, 206'}, ${(0.88 * fade * k).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.2, ts * 0.075 * fade);
      ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, a - 0.19, a); ctx.stroke();
    }
  }
  ctx.fillStyle = '#d9e8b8';
  for (let i = 0; i < 4; i++) {
    const a = t * 3.6 + i * 1.7;
    if ((Math.sin(a) > 0) !== front) continue;
    ctx.globalAlpha = 0.7 * k;
    ctx.fillRect(cx + Math.cos(a) * ts * 0.7 * grow, cy + Math.sin(a) * ts * 0.2 + (rnd(i, 2) - 0.5) * ts * 0.8, 2.4, 1.6);
  }
  ctx.restore();
}

const ELEM_HEX: Record<MagicElement, string> = { fire: '#ff8a3d', water: '#6be4ff', earth: '#d4a359', air: '#8ef5d4', electric: '#5ee6ff', light: '#ffe885', dark: '#b678ff' };

/** Kalkana gelen atış yarım tur döner, geldiği yere gider. Ok ok kalır, büyü kendi renginde parlar. */
export const WIND_IN = 0.13, WIND_TURN = 0.10, WIND_OUT = 0.14;
export function fxWindReturn(ax: number, ay: number, hx: number, hy: number, element?: MagicElement): SceneFx {
  const dx = ax - hx, dy = ay - hy, d = Math.hypot(dx, dy) || 1, a0 = Math.atan2(dy, dx), r = Math.min(0.62, d * 0.5);
  const at = (age: number): [number, number, number] => {
    if (age < WIND_IN) { const q = mix(d, r, age / WIND_IN); return [hx + Math.cos(a0) * q, hy + Math.sin(a0) * q, a0 + Math.PI]; }
    if (age < WIND_IN + WIND_TURN) { const a = a0 + (age - WIND_IN) / WIND_TURN * TAU; return [hx + Math.cos(a) * r, hy + Math.sin(a) * r * 0.5, a + Math.PI / 2]; }
    const q = mix(r, d, c01((age - WIND_IN - WIND_TURN) / WIND_OUT)); return [hx + Math.cos(a0) * q, hy + Math.sin(a0) * q, a0];
  };
  return {
    age: 0, dur: WIND_IN + WIND_TURN + WIND_OUT, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [x, y, rot] = at(age), [px, py] = css(x + 0.5, y + 0.45);
      if (age > WIND_IN) {
        ctx.strokeStyle = 'rgba(190, 250, 228, 0.6)'; ctx.lineWidth = ts * 0.05; ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) { const [qx, qy] = at(Math.max(WIND_IN, age - i * 0.012)), [sx, sy] = css(qx + 0.5, qy + 0.45); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy); }
        ctx.stroke();
      }
      ctx.translate(px, py); ctx.rotate(rot);
      if (element) {
        oval(ctx, 0, 0, ts * 0.17, ts * 0.12, ELEM_HEX[element]);
        oval(ctx, ts * 0.03, 0, ts * 0.09, ts * 0.06, '#ffffff');
        return;
      }
      ctx.strokeStyle = INK; ctx.lineWidth = ts * 0.09; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-ts * 0.24, 0); ctx.lineTo(ts * 0.18, 0); ctx.stroke();
      ctx.strokeStyle = '#c99a5b'; ctx.lineWidth = ts * 0.045; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4;
      shape(ctx, [[ts * 0.28, 0], [ts * 0.15, -ts * 0.07], [ts * 0.15, ts * 0.07]], '#dfe8f4');
    },
  };
}

/** Yıldırım Direği. k: 0 gökte, 1 saplanmış; gone: kapanırken 0-1 */
export function drawStormRod(ctx: Ctx, x: number, y: number, ts: number, t: number, k: number, gone: number): void {
  const s = ts / 48, fall = 1 - Math.pow(c01(k), 3);
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.globalAlpha *= (1 - gone) * Math.min(1, k * 4);
  oval(ctx, 24, 42, 13 - 5 * fall, 4.4 - 1.6 * fall, 'rgba(4, 6, 12, 0.5)');
  const set = c01((k - 0.98) / 0.02);
  if (set > 0) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    for (const [px, r] of [[14, 3.4], [33, 4], [24, 3]] as const) shape(ctx, [[px - r, 44], [px - r * 0.4, 44 - r * 1.3], [px + r * 0.7, 44 - r], [px + r, 44]], '#6b7a9f');
  }
  ctx.save();
  ctx.beginPath(); ctx.rect(-20, -140, 90, 183); ctx.clip();
  ctx.translate(24, 42 - fall * 92 + gone * 26);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
  shape(ctx, [[-3, -2], [-2.2, -48], [2.2, -48], [3, -2], [0, 8]], '#7f8ba8');
  ctx.strokeStyle = 'rgba(232, 242, 255, 0.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-0.9, -6); ctx.lineTo(-0.7, -44); ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const cy = -40 + i * 7;
    ctx.strokeStyle = INK; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(-5.4, cy + 1.6); ctx.lineTo(5.4, cy - 1.6); ctx.stroke();
    ctx.strokeStyle = '#d98a4a'; ctx.lineWidth = 2.4; ctx.stroke();
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  oval(ctx, 0, -53, 9 + 2 * pulse, 9 + 2 * pulse, `rgba(94, 230, 255, ${(0.20 + 0.14 * pulse).toFixed(2)})`);
  oval(ctx, 0, -53, 5.4, 5.4, '#8fefff', true);
  oval(ctx, -1.4, -54.6, 1.9, 1.5, '#ffffff');
  // Tepeden sarkan küçük kıvılcımlar
  if (set > 0 && gone === 0) {
    const f = Math.floor(t * 9);
    for (let i = 0; i < 2; i++) {
      if (rnd(f, i + 3) < 0.45) continue;
      const a = rnd(f, i) * TAU;
      ctx.strokeStyle = 'rgba(214, 250, 255, 0.95)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 5, -53 + Math.sin(a) * 5); ctx.lineTo(Math.cos(a + 0.5) * 10, -53 + Math.sin(a + 0.5) * 10); ctx.lineTo(Math.cos(a + 0.1) * 15, -53 + Math.sin(a + 0.1) * 15); ctx.stroke();
    }
  }
  ctx.restore();
  ctx.restore();
}

/** Işık Sureti: hazır kahraman resmini ışıkla gösterir. art: her yanında çeyrek beden boş pay olan resim; hit: son vuruştan beri geçen süre */
export function drawLightDecoy(ctx: Ctx, art: HTMLCanvasElement, x: number, y: number, ts: number, t: number, k: number, hit: number, hitDx: number): void {
  if (k <= 0) return;
  const cx = x + ts * 0.5, base = y + ts * 0.88, jolt = hit < 0.3 ? Math.sin(hit * 40) * Math.exp(-hit * 11) : 0;
  ctx.save();
  const g = ctx.createRadialGradient(cx, base, 1, cx, base, ts * 0.62);
  g.addColorStop(0, `rgba(255, 238, 168, ${(0.5 * k).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 238, 168, 0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, base, ts * 0.62, ts * 0.24, 0, 0, TAU); ctx.fill();
  const sz = ts * 1.18 * 1.5, left = x - ts * 0.385, top = y - ts * 0.455, shown = sm(k), flick = hit < 0.22 ? 0.55 : 1;
  ctx.globalAlpha = (0.80 + 0.08 * Math.sin(t * 3.1)) * flick * Math.min(1, k * 1.5);
  ctx.translate(jolt * ts * 0.10 + hitDx * ts * 0.05 * (hit < 0.3 ? 1 - hit / 0.3 : 0), 0);
  // Ayaktan başa doğru belirir
  const cut = Math.round(art.height * (1 - shown));
  if (cut < art.height) ctx.drawImage(art, 0, cut, art.width, art.height - cut, left, top + sz * (cut / art.height), sz, sz * (1 - cut / art.height));
  ctx.fillStyle = '#fff6cf';
  for (let i = 0; i < 6; i++) {
    const u = (t * 0.45 + i / 6) % 1;
    ctx.globalAlpha = k * Math.sin(u * Math.PI) * 0.9;
    ctx.fillRect(cx + (rnd(i, 6) - 0.5) * ts * 0.8, base - u * ts * 1.05, 2, 2);
  }
  ctx.restore();
}

/** Suret dağılır: ışık parçalara ayrılır, bir kare çevreyi aydınlatır. */
export function fxDecoyBurst(x: number, y: number): SceneFx {
  return {
    age: 0, dur: 0.6, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [cx, cy] = css(x + 0.5, y + 0.45), u = eo(age / 0.2), out = 1 - sm((age - 0.12) / 0.48), R = ts * 1.6 * (0.3 + 0.7 * u);
      const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, R);
      g.addColorStop(0, `rgba(255, 250, 220, ${(0.6 * out).toFixed(2)})`); g.addColorStop(0.5, `rgba(255, 234, 158, ${(0.28 * out).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 230, 150, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(150, 104, 28, ${(0.8 * out).toFixed(2)})`; ctx.lineWidth = 1.3;
      ctx.globalAlpha = out;
      for (let i = 0; i < 12; i++) {
        const a = i / 12 * TAU + rnd(i, 1) * 0.5, d = ts * (0.2 + (0.7 + 0.8 * rnd(i, 2)) * eo(age / 0.45)), r = ts * (0.05 + 0.05 * rnd(i, 3)), q = a + age * 9 * (i % 2 ? 1 : -1), sx = cx + Math.cos(a) * d, sy = cy + Math.sin(a) * d * 0.8;
        shape(ctx, [[sx + Math.cos(q) * r * 1.8, sy + Math.sin(q) * r * 1.8], [sx + Math.cos(q + 2.2) * r, sy + Math.sin(q + 2.2) * r], [sx + Math.cos(q + 4) * r, sy + Math.sin(q + 4) * r]], '#fff0b4');
      }
    },
  };
}

/** Ruh Bağı: iki düşman arasında sarkan bağ */
export function drawSoulThread(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, ts: number, t: number, k: number): void {
  if (k <= 0) return;
  const len = Math.hypot(x2 - x1, y2 - y1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + Math.min(ts * 0.42, len * 0.16) + Math.sin(t * 2.1 + x1) * ts * 0.05;
  const at = (u: number): [number, number] => { const v = 1 - u; return [v * v * x1 + 2 * v * u * mx + u * u * x2, v * v * y1 + 2 * v * u * my + u * u * y2]; };
  const n = 14, end = Math.max(1, Math.round(n * k));
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [c, w] of [['rgba(28, 8, 52, 0.75)', 0.10], ['rgba(150, 84, 232, 0.85)', 0.055], ['rgba(232, 204, 255, 0.9)', 0.018]] as const) {
    ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, ts * w);
    ctx.beginPath();
    for (let i = 0; i <= end; i++) { const [x, y] = at(i / n); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.stroke();
  }
  if (k >= 1) for (let i = 0; i < 2; i++) { const [x, y] = at((t * 0.35 + i * 0.5) % 1); oval(ctx, x, y, ts * 0.045, ts * 0.045, '#eedcff'); }
  ctx.restore();
}

/** Bağlının ayağındaki halka. (x, y): karenin sol üstü */
export function drawSoulRing(ctx: Ctx, x: number, y: number, ts: number, t: number, k: number): void {
  if (k <= 0) return;
  const cx = x + ts * 0.5, cy = y + ts * 0.86;
  ctx.save();
  ctx.globalAlpha *= k;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const a = t * 1.3 + i * TAU / 3;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.ellipse(cx, cy, ts * 0.38, ts * 0.15, 0, a, a + 1.4); ctx.stroke();
    ctx.strokeStyle = '#a865f2'; ctx.lineWidth = 2; ctx.stroke();
  }
  ctx.restore();
}

/** Acının bağdan geçişi */
export const PAIN_RUN = 0.16;
export function fxSoulPain(x1: number, y1: number, x2: number, y2: number): SceneFx {
  return {
    age: 0, dur: PAIN_RUN + 0.2, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [ax, ay] = css(x1 + 0.5, y1 + 0.5), [bx, by] = css(x2 + 0.5, y2 + 0.5), u = c01(age / PAIN_RUN), out = 1 - sm((age - PAIN_RUN) / 0.2);
      for (let i = 0; i < 6; i++) {
        const q = c01(u - i * 0.07);
        if (q <= 0 || (u >= 1 && i > 0)) continue;
        const r = ts * (0.13 - i * 0.016) * (u >= 1 ? 1 + (1 - out) * 1.4 : 1);
        ctx.globalAlpha = (1 - i / 7) * out;
        oval(ctx, mix(ax, bx, q), mix(ay, by, q) + Math.sin(q * Math.PI) * ts * 0.12, r, r, i ? '#8a48d8' : '#f0dcff');
      }
    },
  };
}

/** Ustalık: elementin üç büyüsü başın üstünde birleşir, dördüncüsü belirir ve kahramana iner. */
export const MASTERY_MERGE = 0.72;
export function fxMasteryOpen(x: number, y: number, element: MagicElement, icon: HTMLCanvasElement): SceneFx {
  const hex = ELEM_HEX[element];
  return {
    age: 0, dur: 1.75, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [cx, cy] = css(x + 0.5, y - 0.55);
      if (age < MASTERY_MERGE) {
        const u = sm(age / MASTERY_MERGE);
        for (let i = 0; i < 3; i++) {
          const a = i * TAU / 3 + u * 5.2, r = ts * 1.0 * (1 - u * u), px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r * 0.6 + (1 - u) * ts * 0.7;
          ctx.globalAlpha = Math.min(1, age / 0.14);
          ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
          oval(ctx, px, py, ts * 0.10, ts * 0.10, hex, true);
          oval(ctx, px - ts * 0.03, py - ts * 0.03, ts * 0.035, ts * 0.035, '#ffffff');
        }
        return;
      }
      const a = age - MASTERY_MERGE, pop = a < 0.18 ? eo(a / 0.18) * 1.14 : mix(1.14, 1, sm((a - 0.18) / 0.12)), sink = sm((a - 0.62) / 0.36), sz = ts * 0.92 * pop * (1 - 0.7 * sink);
      ctx.strokeStyle = hex; ctx.lineWidth = Math.max(1, ts * 0.05 * (1 - c01(a / 0.4)));
      if (a < 0.4) { ctx.globalAlpha = 1 - a / 0.4; ctx.beginPath(); ctx.arc(cx, cy, ts * (0.4 + 0.5 * eo(a / 0.4)), 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = 1 - sm((sink - 0.6) / 0.4);
      ctx.drawImage(icon, cx - sz / 2, cy - sz / 2 + sink * ts * 0.95, sz, sz);
    },
  };
}
