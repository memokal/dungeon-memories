/**
 * Golem Formu: ayrı ayrı kayalardan kurulu gövde. Her kaya kendi ağırlığıyla gecikir;
 * yürüyüşte ayak kalkar, gövde basan bacağın üstüne yaslanır, taban yere vurunca bütün beden çöker.
 */
import { TAU, eo, rnd, sm } from './spellfx';

const INK_G = '#0a0b12';
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const c01 = (u: number) => Math.max(0, Math.min(1, u));
type Pt = [number, number];

export const GOLEM_STEP_DUR = 0.23;
/** Tabanın yere vurduğu an (adımın oranı) */
export const GOLEM_FOOTFALL = 0.80;

export interface GolemPose {
  t: number;
  /** Adımın içindeki yer 0..1 */
  u: number;
  /** Bu adımda kalkan ayak: 1 öndeki (yakın), -1 arkadaki */
  foot: 1 | -1;
  /** Yürüyüş duruşunun gücü: dururken 0'a iner */
  amp: number;
  /** Yanlara yürürken 1, yukarı aşağı yürürken küçük */
  side: number;
  /** Son taban vuruşundan beri geçen saniye */
  sinceFall: number;
  attack: number;
  /** 0 sağlam, 1 dağılmak üzere */
  hurt: number;
  /** Form bitmek üzere: taşlar gevşer */
  loose: boolean;
  flash: boolean;
}

/** Adım boyunca gövdenin aldığı yol: önce yüklenir, sonra düşerek ilerler. */
export function golemTravel(u: number): number {
  return u >= GOLEM_FOOTFALL ? 1 : sm(Math.pow(u / GOLEM_FOOTFALL, 1.25));
}

export function drawGolem(ctx: CanvasRenderingContext2D, p: GolemPose): void {
  const { t, u, foot, amp } = p;
  const pulse = 0.5 + 0.5 * Math.sin(t * 2.4);
  const breath = Math.sin(t * 1.9);

  // Tabanın vuruşu: hızlı çöküş, ağır toparlanma
  const f = p.sinceFall;
  const slam = f < 0 || f > 0.42 ? 0 : f < 0.05 ? f / 0.05 : Math.pow(1 - (f - 0.05) / 0.37, 2);
  const shudder = slam * Math.sin(f * 52);

  // Vuruş: kol omzun üstüne kalkar, bütün gövdeyle iner, ağır ağır toplanır
  const a = p.attack;
  const wind = a <= 0 ? 0 : a < 0.30 ? sm(a / 0.30) : 1 - sm((a - 0.30) / 0.14);
  const smash = a <= 0.30 ? 0 : a < 0.48 ? Math.pow(sm((a - 0.30) / 0.18), 1.4) : 1 - sm((a - 0.64) / 0.36);

  const lift = Math.sin(Math.PI * c01(u / GOLEM_FOOTFALL));
  const swing = mix(-1, 1, sm(c01(u / GOLEM_FOOTFALL)));
  const stance = mix(1, -1, c01(u / GOLEM_FOOTFALL));
  const reach = 9.5 * (0.30 + 0.70 * p.side);
  const nearX = (foot === 1 ? swing : stance) * reach * amp, farX = (foot === 1 ? stance : swing) * reach * amp;
  const nearY = foot === 1 ? lift * 13 * amp : 0, farY = foot === 1 ? 0 : lift * 13 * amp;
  // Gövde: kalkan ayak yüzünden basan bacağa yaslanır, tabanla birlikte düşer
  const lean = foot * lift * amp;
  const sway = -lean * 3.4;
  const bob = -lift * 3.6 * amp + slam * 4.2 + breath * 0.9 * (1 - amp) + smash * 3 - wind * 2;
  const roll = -lean * 0.075 + shudder * 0.012 + (amp * 0.05 * p.side) + smash * 0.26 - wind * 0.17;

  const light = p.flash ? '#fff4dc' : '', wash = (c: string) => light || c;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  const stone = (pts: Pt[], hi: string, lo: string, lw = 2.8) => {
    let y0 = 1e9, y1 = -1e9; for (const q of pts) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, wash(hi)); g.addColorStop(1, wash(lo));
    ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK_G; ctx.lineWidth = lw; ctx.stroke();
    // Üst kenara vuran ışık
    ctx.strokeStyle = 'rgba(255, 244, 220, 0.24)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(pts[0][0] * 0.86 + pts[1][0] * 0.14, pts[0][1] + 2.2); ctx.lineTo(pts[1][0] * 0.86 + pts[0][0] * 0.14, pts[1][1] + 2.2); ctx.stroke();
  };
  /** İki eklem arasında köşeleri kırık kaya */
  const limb = (x1: number, y1: number, x2: number, y2: number, w1: number, w2: number, hi: string, lo: string) => {
    const an = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(an), ny = Math.cos(an), ex = Math.cos(an), ey = Math.sin(an);
    stone([
      [x1 + nx * w1 - ex, y1 + ny * w1 - ey], [x1 - nx * w1 * 0.86 - ex * 2, y1 - ny * w1 * 0.86 - ey * 2], [mix(x1, x2, 0.6) - nx * w1, mix(y1, y2, 0.6) - ny * w1],
      [x2 - nx * w2 + ex, y2 - ny * w2 + ey], [x2 + nx * w2 * 0.9 + ex * 2, y2 + ny * w2 * 0.9 + ey * 2], [mix(x1, x2, 0.45) + nx * w1 * 1.06, mix(y1, y2, 0.45) + ny * w1 * 1.06],
    ], hi, lo, 2.6);
  };
  const joint = (x: number, y: number, r: number, k = 1) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255, 208, 104, ${(0.85 * k).toFixed(2)})`); g.addColorStop(0.5, `rgba(240, 142, 44, ${(0.5 * k).toFixed(2)})`); g.addColorStop(1, 'rgba(180, 80, 20, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  };

  // Yer gölgesi: beden yükselince daralır
  const shR = 31 - lift * amp * 3 + slam * 3;
  const sh = ctx.createRadialGradient(50, 91, 5, 50, 91, shR);
  sh.addColorStop(0, 'rgba(3,4,10,0.80)'); sh.addColorStop(1, 'rgba(3,4,10,0)');
  ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(50, 91, shR, 8.5, 0, 0, TAU); ctx.fill();

  const hipY = 70 + bob * 0.7, hipX = 50 + sway;
  const leg = (hx: number, fx: number, fy: number, up: number, hi: string, lo: string) => {
    const kx = (hx + fx) / 2 + 2.5 + up * 0.35, ky = (hipY + fy) / 2 - 1 - up * 0.25;
    joint(hx, hipY + 1, 7, 0.7);
    limb(hx, hipY, kx, ky + 1, 7.4, 6.6, hi, lo);
    // Taban: havadayken burnu yukarı bakar
    ctx.save(); ctx.translate(fx, fy); ctx.rotate(-up * 0.022);
    stone([[-8, -12], [6.5, -12.5], [10.5, -4], [11, 1.5], [-9.5, 1.5], [-10, -5]], hi, lo, 2.8);
    ctx.restore();
  };
  leg(hipX - 8.5, 38.5 + farX, 89.5 - farY, farY, '#7a6e5e', '#352e27');
  leg(hipX + 8.5, 61.5 + nearX, 90.5 - nearY, nearY, '#988b78', '#443c33');

  ctx.save();
  ctx.translate(hipX, 74 + bob); ctx.rotate(roll); ctx.translate(-50, -74);
  ctx.translate(smash * 6 - wind * 4, 0);

  // Kollar bacakların tersine sallanır; ağır oldukları için geriden gelir
  const lag = Math.sin(Math.PI * (c01(u / GOLEM_FOOTFALL) - 0.62)) * amp;
  const nearSw = -foot * lag * 9 * (0.4 + 0.6 * p.side), farSw = -nearSw;
  const hang = slam * 3.2;

  // Uzak kol
  const fEx = 21 + farSw * 0.45 - smash * 6, fEy = 56 + hang * 0.5;
  const fFx = 19 + farSw + wind * 9 - smash * 9, fFy = 73 + hang - Math.abs(farSw) * 0.25 - wind * 8 - smash * 4;
  limb(27, 44, fEx, fEy, 6, 5.4, '#75695a', '#3a332a');
  joint(fEx, fEy + 2, 5.5, 0.7);
  stone([[fFx - 8, fFy - 11], [fFx + 7, fFy - 11.5], [fFx + 9.5, fFy - 2], [fFx + 6, fFy + 8], [fFx - 6, fFy + 8.5], [fFx - 10, fFy]], '#7d7161', '#38312a');

  // Bel ve göğüs
  joint(50, 71, 12, 0.7);
  stone([[38, 66], [62, 66], [65, 73], [58, 79], [42, 79], [35, 73]], '#7c705f', '#3b342b');
  const puff = breath * 0.7 * (1 - amp);
  stone([[33 - puff, 35], [66 + puff, 34.5], [77 + puff, 46], [73, 60], [61, 69], [39, 69], [27, 60], [23 - puff, 47]], '#b0a491', '#4a4137', 3.2);
  // Göğüs yüzeyinde levha çizgileri
  ctx.strokeStyle = 'rgba(20, 16, 12, 0.55)'; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(35, 38); ctx.lineTo(40, 46); ctx.lineTo(33, 57); ctx.moveTo(66, 38); ctx.lineTo(61, 45); ctx.lineTo(67, 58); ctx.stroke();

  // Kehribar çekirdek: tabanla ve vuruşla parlar
  const glow = Math.min(1, 0.55 + pulse * 0.22 + slam * 0.35 + wind * 0.35) * (1 - p.hurt * 0.25);
  joint(50, 52, 17, glow * 0.6);
  ctx.beginPath(); ctx.moveTo(50, 42.5); ctx.lineTo(57, 51.5); ctx.lineTo(50, 62.5); ctx.lineTo(43, 51.5); ctx.closePath();
  ctx.fillStyle = `rgba(255, 212, 116, ${(0.35 + glow * 0.6).toFixed(2)})`; ctx.fill();
  ctx.strokeStyle = '#2a2018'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = `rgba(255, 184, 78, ${(0.4 + glow * 0.5).toFixed(2)})`; ctx.lineWidth = 1.9;
  ctx.beginPath(); ctx.moveTo(43, 51.5); ctx.lineTo(36, 48); ctx.lineTo(31, 50); ctx.moveTo(57, 51.5); ctx.lineTo(64, 48.5); ctx.lineTo(70, 51); ctx.stroke();

  // Aldığı hasar gövdede çatlak olarak büyür
  if (p.hurt > 0.2) {
    const k = c01((p.hurt - 0.2) / 0.7);
    const cracks: Pt[][] = [[[70, 38], [63, 44], [66, 50], [60, 57], [62, 66]], [[30, 42], [37, 47], [34, 55], [41, 62]], [[45, 35], [47, 41], [42, 45]], [[56, 69], [54, 64], [58, 60]]];
    ctx.strokeStyle = 'rgba(14, 10, 8, 0.92)'; ctx.lineWidth = 2.3;
    cracks.forEach((c, i) => {
      const n = c01(k * 1.7 - i * 0.28) * (c.length - 1);
      if (n <= 0) return;
      ctx.beginPath(); ctx.moveTo(c[0][0], c[0][1]);
      for (let j = 1; j <= Math.ceil(n); j++) { const q = Math.min(1, n - (j - 1)); ctx.lineTo(mix(c[j - 1][0], c[j][0], q), mix(c[j - 1][1], c[j][1], q)); }
      ctx.stroke();
    });
  }

  // Kafa gövdeyi yarım adım geriden izler; dururken ağır ağır çevreye bakar
  const look = (1 - amp) * Math.sin(t * 0.55) * Math.min(1, Math.abs(Math.sin(t * 0.55)) * 1.6);
  const hx = 50 + lean * 1.6 + look * 2.2 + smash * 5 - wind * 2, hy = slam * 2.6 + breath * 0.5 * (1 - amp) + smash * 4;
  ctx.save(); ctx.translate(hx, 27 + hy); ctx.rotate(slam * 0.05 + smash * 0.16 - wind * 0.10);
  joint(0, 7, 9, 0.6);
  stone([[-10, -12], [9, -13], [13.5, -4], [12, 7], [5, 10], [-7, 10], [-13, 6], [-13.5, -5]], '#b8ac99', '#50473c');
  stone([[-13.5, -6], [13.5, -7], [12, -1.5], [-12, -1]], '#8f8371', '#5d5346', 2);
  ctx.fillStyle = '#15100c'; ctx.fillRect(-9.5 + look * 1.6, -0.5, 19, 5.6);
  const eye = 0.72 + pulse * 0.18 + wind * 0.3;
  ctx.fillStyle = `rgba(255, 207, 92, ${Math.min(1, eye).toFixed(2)})`;
  ctx.fillRect(-7 + look * 2.4, 0.9, 5.2, 2.8); ctx.fillRect(3 + look * 2.4, 0.9, 5.2, 2.8);
  ctx.restore();

  // Omuz kayaları: vuruşta yerlerinden oynar, sonra oturur
  const sJ = slam * -3 + shudder * 1.2, looseJ = p.loose ? Math.sin(t * 31) * 0.9 : 0;
  const shoulder = (cx: number, cy: number, r: number, hi: string, lo: string) =>
    stone([[cx - r * 0.7, cy - r * 0.8], [cx + r * 0.55, cy - r * 0.95], [cx + r * 1.12, cy - r * 0.1], [cx + r * 0.75, cy + r * 0.82], [cx - r * 0.6, cy + r * 0.86], [cx - r * 1.1, cy + r * 0.1]], hi, lo, 3);
  shoulder(27 - looseJ, 39 + sJ - breath * 0.6 * (1 - amp), 10.5, '#a59987', '#4c4339');

  // Yakın kol: yürürken sallanır, vururken başın üstünden iner
  const idleFx = 81 + nearSw, idleFy = 74 + hang - Math.abs(nearSw) * 0.25;
  let nFx = idleFx, nFy = idleFy, nEx = 80 + nearSw * 0.45, nEy = 57 + hang * 0.5;
  if (a > 0) {
    const topX = 72, topY = 8, hitX = 99, hitY = 74;
    if (a < 0.30) { const w = sm(a / 0.30); nFx = mix(idleFx, topX, w) + Math.sin(w * Math.PI) * 9; nFy = mix(idleFy, topY, w); }
    else if (a < 0.48) { const w = Math.pow((a - 0.30) / 0.18, 1.7), q = 1 - w; nFx = q * q * topX + 2 * q * w * 108 + w * w * hitX; nFy = q * q * topY + 2 * q * w * 20 + w * w * hitY; }
    else { const w = sm((a - 0.64) / 0.36); nFx = mix(hitX, idleFx, w); nFy = mix(hitY, idleFy, w) - Math.sin(w * Math.PI) * 7; }
    nEx = mix(74, nFx, 0.52) + (a < 0.48 ? 6 : 3); nEy = mix(42, nFy, 0.50) - (a < 0.40 ? 2 : 0);
  }
  joint(74, 44, 8, 0.6);
  limb(74, 43, nEx, nEy, 6.8, 6, '#948774', '#463d34');
  joint(nEx, nEy + 2, 6, 0.75);
  shoulder(75 + looseJ, 38 + sJ * 0.9 - breath * 0.6 * (1 - amp), 11.5, '#bbaf9b', '#574d42');
  ctx.save(); ctx.translate(nFx, nFy); ctx.rotate(Math.atan2(nFy - nEy, nFx - nEx) - Math.PI / 2);
  stone([[-9.5, -10], [8.5, -11], [11.5, -1], [8, 10], [-7, 10.5], [-11.5, 1]], '#c0b4a0', '#544b41', 3);
  ctx.strokeStyle = 'rgba(20,16,12,0.6)'; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(-4.5, 2); ctx.lineTo(-4, 9); ctx.moveTo(1.5, 1.5); ctx.lineTo(2, 9); ctx.stroke();
  ctx.strokeStyle = `rgba(255, 196, 90, ${(0.45 + glow * 0.45).toFixed(2)})`; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.moveTo(-6, -4.5); ctx.lineTo(-1, -1.5); ctx.lineTo(6, -5); ctx.stroke();
  ctx.restore();
  ctx.restore();

  // Dökülen kırıntı: her tabanda biraz, form biterken sürekli
  const crumbs = (age: number, n: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      const w = c01(age / (0.30 + rnd(seed, i) * 0.16));
      if (w >= 1) continue;
      const cx = 24 + rnd(seed, 10 + i) * 54, cy = mix(46 + rnd(seed, 20 + i) * 18, 91, w * w), r = 1.5 + rnd(seed, 30 + i) * 1.5;
      ctx.fillStyle = i % 2 ? '#8b7f6d' : '#5b5145';
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  };
  if (f >= 0 && f < 0.46) crumbs(f, 3 + Math.round(p.hurt * 4), 11 + foot);
  if (p.loose) { const c = (t * 1.7) % 1; crumbs(c * 0.6, 4, Math.floor(t * 1.7) % 97); }
}

/** Dururken yürüyüş duruşu kaybolur: önce tutar, sonra ağırca iner. */
export function golemSettle(idle: number): number {
  return idle < 0.05 ? 1 : 1 - eo((idle - 0.05) / 0.30);
}
