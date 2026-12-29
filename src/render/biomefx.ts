import { TrialId } from '../core/types';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';
import { drawRune } from './trialfx';

// Bölgelerin kendi sınavları: Mezar, Batık, Döküm, Yansıma ve Anı Kapısı'nın görünüşü.

type Ctx = CanvasRenderingContext2D;

function unit(ctx: Ctx, x: number, y: number, ts: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(ts / 48, ts / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  draw();
  ctx.restore();
}

/** Bir ayak izi çifti; (dx, dy) yürünen yön */
function prints(ctx: Ctx, cx: number, cy: number, s: number, dx: number, dy: number): void {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2); ctx.scale(s, s);
  for (const [ox, oy] of [[-4, 2], [4, -3]]) {
    ctx.beginPath(); ctx.ellipse(ox, oy - 2, 2.3, 3.6, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(ox, oy + 4.2, 1.7, 1.9, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

/** Parmaklığın ortasındaki alamet: kapının neyle açıldığını söyler. up: kapıyla birlikte kalkar */
export function drawGateSign(ctx: Ctx, x: number, y: number, ts: number, id: TrialId, up: number, t: number, rune = 0): void {
  if (id !== 'tomb' && id !== 'cast' && id !== 'twin' && id !== 'memory' && id !== 'well') return;
  unit(ctx, x, y, ts, () => {
    ctx.beginPath(); ctx.rect(0, 0, 48, 46); ctx.clip();
    ctx.translate(0, -up * 42);
    if (id === 'tomb') {
      ctx.fillStyle = '#8f9bb8'; ctx.beginPath(); ctx.moveTo(12, 36); ctx.lineTo(12, 17); ctx.quadraticCurveTo(24, 5, 36, 17); ctx.lineTo(36, 36); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5b667f'; ctx.beginPath(); ctx.moveTo(15, 33.5); ctx.lineTo(15, 18.5); ctx.quadraticCurveTo(24, 9.5, 33, 18.5); ctx.lineTo(33, 33.5); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#f0ddb0'; ctx.lineWidth = 2.6; drawRune(ctx, rune, 24, 23, 6.6);
    } else if (id === 'cast') {
      ctx.fillStyle = '#a5672f'; ctx.beginPath(); ctx.roundRect(11, 11, 26, 26, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d99a52'; ctx.fillRect(13.5, 13, 21, 2.4);
      ctx.fillStyle = '#6b3f1c'; for (const [bx, by] of [[15, 18], [33, 18], [15, 33], [33, 33]]) { ctx.beginPath(); ctx.arc(bx, by, 1.5, 0, TAU); ctx.fill(); }
      ctx.fillStyle = '#140c08'; ctx.beginPath(); ctx.arc(24, 21.5, 4.2, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(22.4, 23); ctx.lineTo(25.6, 23); ctx.lineTo(27, 32.5); ctx.lineTo(21, 32.5); ctx.closePath(); ctx.fill();
    } else if (id === 'well') {
      // Kuyudan inen taş, altında levha
      ctx.fillStyle = '#4c566d'; ctx.beginPath(); ctx.roundRect(11, 9, 26, 29, 4); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#0a0d17'; ctx.beginPath(); ctx.roundRect(14, 12, 20, 23, 2.5); ctx.fill();
      ctx.fillStyle = '#a4aec6'; ctx.beginPath(); ctx.arc(24, 19.5, 5.6, 0, TAU); ctx.fill(); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = '#c79b58'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(19, 20.6); ctx.quadraticCurveTo(24, 22.8, 29, 20.6); ctx.stroke();
      ctx.strokeStyle = 'rgba(214, 224, 246, 0.6)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (const lx of [19.4, 24, 28.6]) { ctx.moveTo(lx, 26.4); ctx.lineTo(lx, 29); } ctx.stroke();
      ctx.fillStyle = '#d9a443'; ctx.fillRect(16.5, 31, 15, 2.6);
    } else if (id === 'twin') {
      ctx.fillStyle = '#6f7e9c'; ctx.beginPath(); ctx.arc(24, 23, 14, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#dbe8f7'; ctx.beginPath(); ctx.arc(24, 23, 10.8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#9fb6d4'; ctx.beginPath(); ctx.arc(24, 23, 10.8, -Math.PI / 2, Math.PI / 2); ctx.fill();
      // Sırt sırta iki gölge
      for (const s of [-1, 1]) {
        ctx.fillStyle = s < 0 ? '#39465f' : '#eef6ff';
        ctx.beginPath(); ctx.arc(24 + s * 4.6, 19.4, 2.4, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.moveTo(24 + s * 1.6, 29.6); ctx.quadraticCurveTo(24 + s * 2, 22.6, 24 + s * 4.6, 22.6); ctx.quadraticCurveTo(24 + s * 7.4, 22.6, 24 + s * 7.6, 28.4); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = '#4b5a76'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(24, 12.4); ctx.lineTo(24, 33.6); ctx.stroke();
    } else {
      ctx.fillStyle = '#4a3a66'; ctx.beginPath(); ctx.roundRect(11, 10, 26, 27, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6f5a94'; ctx.fillRect(13.5, 12, 21, 2);
      ctx.fillStyle = `rgba(216, 190, 255, ${(0.78 + 0.2 * Math.sin(t * 2.2)).toFixed(2)})`;
      prints(ctx, 24, 25, 1.15, 0, -1);
    }
  });
}

/** Lahit kapağındaki işaret; kapakla birlikte kayar */
export function drawLidRune(ctx: Ctx, x: number, y: number, ts: number, rune: number, open: number): void {
  const s = sm(open);
  unit(ctx, x, y, ts, () => {
    ctx.translate(24 + 19 * s, 24 + 4 * s); ctx.rotate(0.2 * s);
    ctx.fillStyle = '#4e5972'; ctx.beginPath(); ctx.arc(0, 1.5, 8.6, 0, TAU); ctx.fill(); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.strokeStyle = '#f0ddb0'; ctx.lineWidth = 2.4; drawRune(ctx, rune, 0, 1.5, 5.4);
  });
}

/** Açılan lahitin dibindeki kol. k: çekilme */
export function drawLidLever(ctx: Ctx, x: number, y: number, ts: number, k: number): void {
  if (k <= 0) return;
  unit(ctx, x, y, ts, () => {
    ctx.globalAlpha *= c01(k * 3);
    ctx.beginPath(); ctx.rect(12.5, 10.5, 23, 28.5); ctx.clip();
    ctx.fillStyle = '#59647f'; ctx.beginPath(); ctx.roundRect(15, 23, 11, 6, 2); ctx.fill();
    const a = -0.9 + 1.7 * sm((k - 0.3) / 0.7), ex = 20.5 + Math.sin(a) * 11, ey = 25 - Math.cos(a) * 11;
    ctx.strokeStyle = '#c2a468'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(20.5, 25); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.fillStyle = '#e0685a'; ctx.beginPath(); ctx.arc(ex, ey, 2.7, 0, TAU); ctx.fill();
  });
}

/** Derin suyun karosu: zemin önbelleğine çizilir */
export function paintDeepWater(ctx: Ctx, x: number, y: number, ts: number, wet: { n: boolean; s: boolean; w: boolean; e: boolean }): void {
  const u = ts / 24, R = (col: string, a: number, b: number, w: number, h: number) => { ctx.fillStyle = col; ctx.fillRect(x + a * u, y + b * u, w * u, h * u); };
  R('#0a2c40', 0, 0, 24, 24);
  R('#0d374f', 0, 6, 24, 18);
  R('#0b3046', 3, 9, 8, 2); R('#0b3046', 14, 16, 7, 2); R('#124862', 6, 19, 6, 1); R('#124862', 15, 7, 5, 1);
  if (!wet.n) { R('#56617c', 0, 0, 24, 2); R('#343d54', 0, 2, 24, 3); R('#06202f', 0, 5, 24, 2); }
  if (!wet.s) { R('#2f8aa0', 0, 21, 24, 1); R('#7885a4', 0, 22, 24, 2); }
  if (!wet.w) { R('#414b64', 0, 0, 2, 24); R('#06202f', 2, 0, 1, 24); }
  if (!wet.e) { R('#414b64', 22, 0, 2, 24); R('#06202f', 21, 0, 1, 24); }
}

/** Derin suyun kıpırtısı: ağır salınan parlak çizgiler ve arada bir kabarcık */
export function drawDeepSwell(ctx: Ctx, x: number, y: number, ts: number, t: number, seed: number): void {
  unit(ctx, x, y, ts, () => {
    ctx.beginPath(); ctx.rect(3, 6, 42, 37); ctx.clip();
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.16 + rnd(seed, i)) % 1, wy = 12 + i * 11 + Math.sin(t * 0.9 + i * 2 + seed) * 2, wx = -10 + u * 58, a = Math.sin(u * Math.PI);
      ctx.strokeStyle = `rgba(120, 214, 232, ${(0.42 * a).toFixed(2)})`; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 6, wy - 3.4, wx + 12, wy); ctx.quadraticCurveTo(wx + 17, wy + 2.4, wx + 21, wy); ctx.stroke();
    }
    const b = (t * 0.38 + rnd(seed, 8)) % 1;
    if (b < 0.5) { ctx.strokeStyle = `rgba(178, 236, 246, ${(0.6 * Math.sin(b * TAU)).toFixed(2)})`; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(12 + rnd(seed, 9) * 24, 36 - b * 24, 1.6 + b * 1.6, 0, TAU); ctx.stroke(); }
  });
}

/** Vana: borunun üstünde pirinç çark. turn: 0 kapalı, 1 çevrilmiş */
export function drawValve(ctx: Ctx, x: number, y: number, ts: number, turn: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 43.5, 17, 4, 'rgba(4, 6, 10, 0.55)');
    // Yerden çıkan boru
    ctx.fillStyle = '#3f5a5c'; ctx.beginPath(); ctx.roundRect(17, 24, 14, 20, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6d9391'; ctx.fillRect(19, 25, 3, 18);
    ctx.fillStyle = '#54777a'; ctx.beginPath(); ctx.roundRect(13, 37, 22, 7, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#93b8b2'; ctx.fillRect(15, 38.2, 18, 1.6);
    ctx.fillStyle = '#29393f'; for (const bx of [16.5, 24, 31.5]) { ctx.beginPath(); ctx.arc(bx, 41.6, 1.1, 0, TAU); ctx.fill(); }
    ctx.fillStyle = 'rgba(94, 158, 104, 0.55)'; ctx.fillRect(27, 27, 3, 6); ctx.fillRect(29, 34, 2, 3);
    // Çark
    ctx.save();
    ctx.translate(24, 18); ctx.rotate(turn * TAU * 1.25);
    for (const [col, w] of [[INK, 7.4], ['#b9542f', 3.6]] as const) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU);
      for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI; ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.lineTo(-Math.cos(a) * 12, -Math.sin(a) * 12); }
      ctx.stroke();
    }
    ctx.restore();
    ctx.strokeStyle = '#ee9a6a'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(24, 18, 14, 3.5, 5.2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.fillStyle = '#d9a443'; ctx.beginPath(); ctx.arc(24, 18, 4.2, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe6a6'; ctx.beginPath(); ctx.arc(22.8, 16.8, 1.2, 0, TAU); ctx.fill();
  });
}

/** Eritme Ocağı. heat: 1 kızgın, 0 sönmüş · pour: dökülürken 0..1 */
export function drawSmelter(ctx: Ctx, x: number, y: number, ts: number, t: number, heat: number, pour = 0): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 44, 20, 4, 'rgba(4, 6, 10, 0.6)');
    if (heat > 0.02) {
      const g = ctx.createRadialGradient(24, 30, 2, 24, 30, 27 + Math.sin(t * 3.1) * 1.2);
      g.addColorStop(0, `rgba(255, 140, 50, ${(0.34 * heat + 0.3 * pour).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 110, 30, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(24, 30, 28, 0, TAU); ctx.fill();
    }
    // Baca ve gövde
    ctx.fillStyle = '#4b3a3c'; ctx.beginPath(); ctx.moveTo(16, 14); ctx.lineTo(18, -5); ctx.lineTo(30, -5); ctx.lineTo(32, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b5353'; ctx.beginPath(); ctx.roundRect(15.5, -8, 17, 5, 1.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a4648'; ctx.beginPath(); ctx.moveTo(6, 43); ctx.lineTo(8, 19); ctx.quadraticCurveTo(24, 5, 40, 19); ctx.lineTo(42, 43); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(22, 14, 16, 0.55)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(8, 27); ctx.lineTo(13, 27); ctx.moveTo(35, 27); ctx.lineTo(40.6, 27); ctx.moveTo(7, 35); ctx.lineTo(12, 35); ctx.moveTo(36, 35); ctx.lineTo(41.4, 35); ctx.moveTo(18, 13.5); ctx.lineTo(18, 18); ctx.moveTo(30, 13.5); ctx.lineTo(30, 18); ctx.stroke();
    ctx.fillStyle = '#7c6261'; ctx.beginPath(); ctx.arc(24, 29, 12.6, Math.PI, 0); ctx.lineTo(36.6, 40); ctx.lineTo(11.4, 40); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke();
    // Ağız
    ctx.save();
    ctx.beginPath(); ctx.arc(24, 30, 9.4, Math.PI, 0); ctx.lineTo(33.4, 40); ctx.lineTo(14.6, 40); ctx.closePath();
    ctx.fillStyle = '#170d0e'; ctx.fill(); ctx.stroke(); ctx.clip();
    if (heat > 0.02) {
      ctx.globalAlpha *= heat;
      ctx.fillStyle = '#c23c12'; ctx.fillRect(13, 28 - 3 * pour, 22, 14);
      for (let i = 0; i < 5; i++) {
        const h = 9 + 4 * Math.sin(t * (5 + i) + i * 2) + 6 * pour, fx = 15 + i * 4.5;
        ctx.fillStyle = i % 2 ? '#ff8a2c' : '#f2641c'; ctx.beginPath(); ctx.moveTo(fx - 3.4, 40); ctx.quadraticCurveTo(fx - 2, 40 - h * 0.6, fx + Math.sin(t * 6 + i) * 1.4, 40 - h); ctx.quadraticCurveTo(fx + 2.6, 40 - h * 0.5, fx + 3.4, 40); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.ellipse(24, 40, 8, 3 + 1.2 * pour, 0, 0, TAU); ctx.fill();
    } else {
      ctx.fillStyle = '#4d464a'; for (const [ax, ay, r] of [[19, 39, 3.4], [25, 38.4, 4], [30, 39.4, 3]]) { ctx.beginPath(); ctx.arc(ax, ay, r, 0, TAU); ctx.fill(); }
    }
    ctx.restore();
    // Bacadan ince kıvılcım
    if (heat > 0.3) for (let i = 0; i < 3; i++) {
      const u = (t * (0.5 + 0.7 * pour) + i / 3) % 1;
      ctx.fillStyle = `rgba(255, 178, 92, ${(0.8 * heat * (1 - u)).toFixed(2)})`; ctx.fillRect(23 + Math.sin(u * 5 + i * 2) * 3.4, -8 - u * 13, 1.7, 1.7);
    }
  });
}

/** Ocağın penceresindeki sahne: tuğla duvar, kızgın ocak, kalıp ve kıvılcımlar */
export function drawSmelterScene(ctx: Ctx, t: number): void {
  const W = 600, H = 220;
  ctx.fillStyle = '#1a1214'; ctx.fillRect(0, 0, W, H);
  for (let r = 0; r < 7; r++) for (let i = -1; i < 9; i++) {
    const v = rnd(r * 9 + i, 3);
    ctx.fillStyle = v > 0.66 ? '#33262a' : v > 0.33 ? '#2c2024' : '#271c20'; ctx.fillRect(i * 74 + (r % 2) * 37 + 2, r * 26 + 2, 70, 22);
  }
  ctx.fillStyle = '#120c0e'; ctx.fillRect(0, 182, W, 38);
  const g = ctx.createRadialGradient(300, 140, 10, 300, 140, 270 + 8 * Math.sin(t * 3));
  g.addColorStop(0, 'rgba(255, 138, 50, 0.52)'); g.addColorStop(1, 'rgba(255, 110, 30, 0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  drawSmelter(ctx, 222, 42, 156, t, 1, 0.25 + 0.15 * Math.sin(t * 1.3));
  // Kalıp ve maşa
  ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 4;
  ctx.fillStyle = '#4c4044'; ctx.beginPath(); ctx.roundRect(424, 168, 96, 28, 5); ctx.fill(); ctx.stroke();
  ctx.fillStyle = `rgba(255, ${Math.round(150 + 24 * Math.sin(t * 2))}, 60, 0.95)`; ctx.beginPath(); ctx.roundRect(438, 175, 44, 8, 4); ctx.fill(); ctx.beginPath(); ctx.arc(490, 179, 8, 0, TAU); ctx.fill();
  ctx.lineCap = 'round';
  for (const [c, w] of [[INK, 11], ['#7f889c', 5]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(96, 196); ctx.lineTo(150, 74); ctx.moveTo(122, 198); ctx.lineTo(140, 72); ctx.stroke(); }
  for (let i = 0; i < 14; i++) {
    const u = (t * (0.18 + 0.12 * rnd(i, 1)) + rnd(i, 2)) % 1;
    ctx.fillStyle = `rgba(255, ${160 + Math.round(70 * rnd(i, 4))}, 90, ${(0.9 * Math.sin(u * Math.PI)).toFixed(2)})`;
    ctx.fillRect(230 + rnd(i, 5) * 140 + Math.sin(u * 7 + i) * 14, 178 - u * 170, 3, 3);
  }
}

/** Ayaklı gümüş ayna (Ayna Koridoru'nun köşeleri) */
export function drawSilverMirror(ctx: Ctx, x: number, y: number, ts: number, t: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 44, 12, 3.4, 'rgba(4, 6, 10, 0.5)');
    ctx.fillStyle = '#7c88a6'; ctx.beginPath(); ctx.moveTo(15, 44); ctx.lineTo(20, 36); ctx.lineTo(28, 36); ctx.lineTo(33, 44); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c3cede'; ctx.beginPath(); ctx.ellipse(24, 20, 13, 18, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.save(); ctx.beginPath(); ctx.ellipse(24, 20, 9.6, 14.4, 0, 0, TAU); ctx.fillStyle = '#5f83a8'; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#86aacb'; ctx.fillRect(12, 4, 24, 13);
    const s = ((t * 0.22) % 1) * 70 - 20;
    ctx.fillStyle = 'rgba(240, 250, 255, 0.55)'; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(s + 7, 0); ctx.lineTo(s - 7, 40); ctx.lineTo(s - 14, 40); ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(24, 20, 9.6, 14.4, 0, 0, TAU); ctx.stroke();
  });
}

/** Odayı ikiye bölen gümüş çizgi */
export function drawSilverLine(ctx: Ctx, x: number, y0: number, y1: number, ts: number, t: number): void {
  const w = ts * 0.07;
  ctx.fillStyle = 'rgba(14, 18, 28, 0.7)'; ctx.fillRect(x - w, y0, w * 2, y1 - y0);
  ctx.fillStyle = 'rgba(176, 200, 230, 0.75)'; ctx.fillRect(x - w * 0.5, y0, w, y1 - y0);
  const len = ts * 1.3, s = y0 - len + ((t * 0.17) % 1) * (y1 - y0 + len * 2), g = ctx.createLinearGradient(0, s, 0, s + len);
  g.addColorStop(0, 'rgba(255, 255, 255, 0)'); g.addColorStop(0.5, 'rgba(255, 255, 255, 0.95)'); g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  const a = Math.max(y0, s), b = Math.min(y1, s + len);
  if (b > a) { ctx.fillStyle = g; ctx.fillRect(x - w * 0.5, a, w, b - a); }
}

/** Yansıma levhası: yarım ay. right: aynanın sağ yarısında · down: 0 kalkık, 1 basılı */
export function drawTwinPlate(ctx: Ctx, x: number, y: number, ts: number, right: boolean, down: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 28, 19, 15, '#12151e');
    const lift = 4 * (1 - down);
    oval(ctx, 24, 28, 16.5, 12.5, '#3d4861');
    ctx.lineWidth = 2; oval(ctx, 24, 28 - lift, 16.5, 12.5, down > 0.5 ? '#aebfd8' : '#7f8eab', true);
    ctx.save(); ctx.beginPath(); ctx.ellipse(24, 28 - lift, 12.4, 9, 0, 0, TAU); ctx.fillStyle = '#48546e'; ctx.fill(); ctx.clip();
    ctx.fillStyle = down > 0.5 ? '#ffffff' : '#cfdcee'; ctx.fillRect(right ? 24 : 11, 14, 13, 28);
    ctx.restore();
    if (down > 0) { ctx.strokeStyle = `rgba(214, 236, 255, ${(0.9 * down).toFixed(2)})`; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.ellipse(24, 28 - lift, 18.5, 14.4, 0, 0, TAU); ctx.stroke(); }
  });
}

/** Anı Sunağı. wake: 1 uyanık, 0 sönmüş */
export function drawMemoryAltar(ctx: Ctx, x: number, y: number, ts: number, t: number, wake: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 44, 17, 4, 'rgba(4, 6, 10, 0.55)');
    ctx.fillStyle = '#57486f'; ctx.beginPath(); ctx.roundRect(9, 36, 30, 8, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#463a5c'; ctx.beginPath(); ctx.moveTo(15, 36); ctx.lineTo(17, 24); ctx.lineTo(31, 24); ctx.lineTo(33, 36); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7c69a0'; ctx.beginPath(); ctx.roundRect(11, 19, 26, 6.5, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a894cd'; ctx.fillRect(13, 20, 22, 1.6);
    const by = 7 + Math.sin(t * 1.7) * 1.5 * wake + 6 * (1 - wake);
    if (wake > 0.02) {
      const g = ctx.createRadialGradient(24, by, 1, 24, by, 18);
      g.addColorStop(0, `rgba(222, 190, 255, ${(0.55 * wake).toFixed(2)})`); g.addColorStop(1, 'rgba(180, 130, 255, 0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(24, by, 18, 0, TAU); ctx.fill();
    }
    // İçinde bir an dönüp duran kum saati biçimli taş
    ctx.fillStyle = wake > 0.4 ? '#c79bff' : '#5b5470';
    ctx.beginPath(); ctx.moveTo(18, by - 9); ctx.lineTo(30, by - 9); ctx.lineTo(25, by); ctx.lineTo(30, by + 9); ctx.lineTo(18, by + 9); ctx.lineTo(23, by); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = wake > 0.4 ? '#f1e2ff' : '#8a83a0'; ctx.beginPath(); ctx.moveTo(20, by - 7.4); ctx.lineTo(25, by - 7.4); ctx.lineTo(23.4, by - 1.4); ctx.closePath(); ctx.fill();
  });
}

/** Anı yolunda yanan iz. k: 0 yok, 1 tam */
export function drawMemoryPrint(ctx: Ctx, x: number, y: number, ts: number, dx: number, dy: number, k: number, t: number): void {
  if (k <= 0) return;
  unit(ctx, x, y, ts, () => {
    ctx.globalAlpha *= c01(k);
    const g = ctx.createRadialGradient(24, 26, 2, 24, 26, 21);
    g.addColorStop(0, `rgba(196, 150, 255, ${(0.42 + 0.08 * Math.sin(t * 3)).toFixed(2)})`); g.addColorStop(1, 'rgba(170, 120, 255, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(24, 26, 21, 17, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#ecdcff'; prints(ctx, 24, 26, 1.35 * (0.8 + 0.2 * eo(k)), dx, dy);
  });
}

type Pt = { x: number; y: number };
export const MEMORY_STEP = 0.30;
/** Sunağın gösterdiği an: biri yolu yürür, ardında kısa süre iz kalır. */
export function fxMemoryWalk(path: Pt[], art: HTMLCanvasElement): SceneFx {
  const walk = MEMORY_STEP * (path.length - 1), dur = 0.35 + walk + 0.9;
  return {
    age: 0, dur, layer: 'top',
    draw: (ctx, css, ts, _p, age, t) => {
      const u = c01((age - 0.35) / walk) * (path.length - 1), out = 1 - sm((age - dur + 0.7) / 0.7);
      path.forEach((q, i) => {
        if (i > u + 0.02) return;
        const n = path[i + 1] ?? q, b = path[i + 1] ? q : path[i - 1];
        const [px, py] = css(q.x, q.y);
        drawMemoryPrint(ctx, px, py, ts, n.x - b.x, n.y - b.y, Math.min(c01((u - i) * 3 + 0.2), out * 1.4), t);
      });
      const i = Math.min(path.length - 2, Math.floor(u)), f = u - i, a = path[i], b = path[i + 1];
      const vx = a.x + (b.x - a.x) * f, vy = a.y + (b.y - a.y) * f, [px, py] = css(vx, vy);
      const show = Math.min(sm(age / 0.35), 1 - sm((age - 0.35 - walk) / 0.45));
      if (show <= 0) return;
      ctx.save();
      ctx.globalAlpha *= 0.82 * show;
      const sz = ts * 1.77, left = px - ts * 0.385, hop = Math.abs(Math.sin(f * Math.PI)) * ts * 0.05;
      if (b.x < a.x) { ctx.translate(px + ts * 0.5, 0); ctx.scale(-1, 1); ctx.translate(-(px + ts * 0.5), 0); }
      ctx.drawImage(art, left, py - ts * 0.455 - hop, sz, sz);
      ctx.restore();
    },
  };
}

/** Yanlış adım: yanan izler parçalanıp uçar */
export function fxMemoryBreak(path: Pt[]): SceneFx {
  return {
    age: 0, dur: 0.6, layer: 'top',
    draw: (ctx, css, ts, p) => {
      path.forEach((q, n) => {
        const [px, py] = css(q.x, q.y), a = 1 - sm(p);
        ctx.fillStyle = `rgba(214, 178, 255, ${(0.9 * a).toFixed(2)})`;
        for (let i = 0; i < 7; i++) {
          const an = rnd(q.x * 5 + q.y, i) * TAU, r = eo(p) * ts * (0.2 + 0.3 * rnd(n, i + 4)), s = ts * 0.06 * a;
          ctx.fillRect(px + ts * 0.5 + Math.cos(an) * r - s / 2, py + ts * 0.54 + Math.sin(an) * r * 0.7 - eo(p) * ts * 0.14 - s / 2, s, s);
        }
      });
    },
  };
}

/** Yansıma aynadan çıkar (on) ya da cam gibi dağılır */
export function fxTwinGlass(x: number, y: number, on: boolean): SceneFx {
  return {
    age: 0, dur: 0.5, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y), u = on ? 1 - eo(p) : eo(p), a = on ? Math.sin(p * Math.PI) : 1 - sm(p);
      for (let i = 0; i < 9; i++) {
        const an = i / 9 * TAU + rnd(i, 2), r = ts * (0.12 + 0.5 * u * (0.6 + rnd(i, 5) * 0.6)), s = ts * (0.05 + 0.05 * rnd(i, 8));
        ctx.save();
        ctx.translate(px + ts * 0.5 + Math.cos(an) * r, py + ts * 0.42 + Math.sin(an) * r * 1.1); ctx.rotate(an + p * 3);
        ctx.fillStyle = `rgba(214, 234, 255, ${(0.85 * a).toFixed(2)})`;
        ctx.beginPath(); ctx.moveTo(-s, s * 0.7); ctx.lineTo(0, -s); ctx.lineTo(s, s * 0.5); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    },
  };
}

export const CAST_RISE = 0.85;
/** Döküm: maden kalıba akar, buhar çıkar, dökülen eşya sahibine uçar */
export function fxCasting(x: number, y: number, hx: number, hy: number, icon: (c: Ctx, s: number) => void): SceneFx {
  const art = document.createElement('canvas'); art.width = art.height = 96;
  icon(art.getContext('2d')!, 96);
  const hot = document.createElement('canvas'); hot.width = hot.height = 96;
  const hc = hot.getContext('2d')!;
  hc.drawImage(art, 0, 0); hc.globalCompositeOperation = 'source-atop'; hc.fillStyle = 'rgba(255, 150, 48, 0.92)'; hc.fillRect(0, 0, 96, 96);
  return {
    age: 0, dur: 1.75, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const [px, py] = css(x, y), [qx, qy] = css(hx, hy), cx = px + ts * 0.5, mold = py + ts * 1.02;
      const flow = c01(age / 0.5), fall = c01((age - 0.45) / 0.25), hold = 1 - sm((age - 1.15) / 0.35);
      ctx.globalAlpha = hold;
      ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.fillStyle = '#3a3034'; ctx.beginPath(); ctx.roundRect(cx - ts * 0.27, mold - ts * 0.08, ts * 0.54, ts * 0.17, ts * 0.04); ctx.fill(); ctx.stroke();
      if (age < 0.75) {
        const top = py + ts * 0.80 + fall * ts * 0.18, len = (mold - py - ts * 0.80) * flow;
        ctx.fillStyle = '#ffb347'; ctx.fillRect(cx - ts * 0.05, top, ts * 0.10, Math.max(0, py + ts * 0.80 + len - top));
      }
      const cool = sm((age - 0.75) / 0.35);
      ctx.fillStyle = `rgba(255, ${Math.round(190 - 90 * cool)}, 80, ${(flow * (1 - cool)).toFixed(2)})`; ctx.beginPath(); ctx.ellipse(cx, mold - ts * 0.02, ts * 0.21 * flow, ts * 0.05, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const u = c01((age - 0.55 - i * 0.05) / 0.7);
        if (u > 0 && u < 1) oval(ctx, cx + (rnd(i, 3) - 0.5) * ts * 0.5, mold - u * ts * 0.75, ts * (0.07 + 0.10 * u), ts * (0.05 + 0.08 * u), `rgba(226, 226, 232, ${(0.4 * (1 - u)).toFixed(2)})`);
      }
      const rise = eo((age - CAST_RISE) / 0.35), fly = sm((age - 1.35) / 0.38);
      if (rise <= 0) return;
      const ex = cx + (qx + ts * 0.5 - cx) * fly, ey = mold - rise * ts * 0.62 + (qy + ts * 0.45 - mold + rise * ts * 0.62) * fly, s = ts * 0.62 * (0.7 + 0.3 * rise) * (1 - 0.55 * fly);
      ctx.globalAlpha = 1 - sm((age - 1.62) / 0.13);
      ctx.drawImage(art, ex - s / 2, ey - s / 2, s, s);
      ctx.globalAlpha *= 1 - sm((age - CAST_RISE - 0.05) / 0.45);
      ctx.drawImage(hot, ex - s / 2, ey - s / 2, s, s);
    },
  };
}

/** Anahtar kilitte döner; ardından kapı kalkar */
export function fxKeyInLock(x: number, y: number, hold: number, icon: (c: Ctx, s: number) => void): SceneFx {
  const art = document.createElement('canvas'); art.width = art.height = 96;
  icon(art.getContext('2d')!, 96);
  return {
    age: 0, dur: hold + 0.05, layer: 'top',
    draw: (ctx, css, ts, p) => {
      const [px, py] = css(x, y), s = ts * 0.5;
      ctx.translate(px + ts * 0.5, py + ts * 0.52);
      ctx.globalAlpha = sm(p / 0.2);
      ctx.rotate(-Math.PI / 4 + sm((p - 0.4) / 0.5) * Math.PI / 2);
      ctx.drawImage(art, -s * 0.2, -s * 0.82, s, s);
    },
  };
}

/** Vana çevrilince suyun çekildiği yerde dönen girdap */
export function fxDrainSwirl(x: number, y: number, r: number): SceneFx {
  return {
    age: 0, dur: 1.0, layer: 'floor',
    draw: (ctx, css, ts, p, age) => {
      const [px, py] = css(x, y), a = Math.sin(p * Math.PI);
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const rr = ts * r * (1 - 0.7 * p) * (0.5 + i * 0.28), s = age * 7 + i * 2.1;
        ctx.strokeStyle = `rgba(150, 226, 240, ${(0.7 * a).toFixed(2)})`; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.ellipse(px + ts * 0.5, py + ts * 0.55, rr, rr * 0.7, 0, s, s + 2.3); ctx.stroke();
      }
    },
  };
}
