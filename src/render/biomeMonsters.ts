import { EnemyKind } from '../core/types';

/**
 * BİOM CANAVARLARI — Mezar Yarasası, Taşkabuk Yengeç, Köz Tazısı, Ay Güvesi, Unutulmuş Yankı
 *
 * 100×100 alan, ayaklar y=90, sağa bakar (yön çevirme dışarıda yapılır).
 * Her canavarın dört ayrı hareketi var: bekleme, yürüyüş (wp 0..1), vuruş (atk 0..1: geriliş → darbe →
 * toparlanma) ve ölüm (drawBiomeMonsterDeath). Vuruşta gövde değil uzuvlar oynar; ayak yerinden kaymaz.
 */
export interface BiomeMonsterPose {
  /** Yürüyüş ilerlemesi 0..1 (0 = duruyor) */
  wp: number;
  /** Vuruş eğrisi: -1 geriliş, +1 darbe, 0 dinlenme */
  coil: number;
  /** Vuruşun ham ilerlemesi 0..1 */
  atk: number;
  /** Büyü ilerlemesi 0..1 */
  cast: number;
  sleeping: boolean;
  /** Atılmaya hazırlanıyor */
  poised: boolean;
  soaked: boolean;
  /** Kabuğuna çekilmiş */
  shell: boolean;
  /** Yankının hatırladığı hasar türü */
  remembered?: string;
  ink: string;
}

const BIOME_KINDS = new Set<EnemyKind>(['crypt_bat', 'cistern_crab', 'cinder_hound', 'moon_moth', 'memory_echo']);

export function isBiomeMonster(kind: EnemyKind): boolean {
  return BIOME_KINDS.has(kind);
}

/** Yankının gövde rengi son yediği vuruştan gelir: oyuncu neye direndiğini renginden okur. */
export const ECHO_TINT: Record<string, [light: string, mid: string]> = {
  slash: ['#ffd9a0', '#c9853f'],
  pierce: ['#d8f7a4', '#7da83c'],
  crush: ['#f3b7ff', '#9a57b8'],
  fire: ['#ffc08a', '#d9542b'],
  water: ['#a8e6ff', '#2f86c4'],
  earth: ['#dcc49a', '#8a6638'],
  air: ['#e2fff4', '#63b89c'],
  light: ['#fff6cf', '#d8b04a'],
  dark: ['#c9a8ff', '#5b3a96'],
};
const ECHO_BASE: [string, string] = ['#d9fbff', '#4c93ab'];

type C = CanvasRenderingContext2D;

function fillInk(ctx: C, fill: string | CanvasGradient, w = 3.6): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = w;
  ctx.stroke();
}

function vGrad(ctx: C, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

export function drawBiomeMonster(ctx: C, kind: EnemyKind, t: number, p: BiomeMonsterPose): void {
  ctx.strokeStyle = p.ink;
  if (kind === 'crypt_bat') drawBat(ctx, t, p);
  else if (kind === 'cistern_crab') drawCrab(ctx, t, p);
  else if (kind === 'cinder_hound') drawHound(ctx, t, p);
  else if (kind === 'moon_moth') drawMoth(ctx, t, p);
  else if (kind === 'memory_echo') drawEcho(ctx, t, p);
}

// ---------------------------------------------------------------------------------------------
// Mezar Yarasası: uyurken tavandan baş aşağı sarkar; uyanıkken kanat çırpar, vururken dalıp ısırır.
// ---------------------------------------------------------------------------------------------
function drawBat(ctx: C, t: number, p: BiomeMonsterPose): void {
  if (p.sleeping) {
    ctx.save();
    ctx.translate(50, 12);
    ctx.rotate(Math.sin(t * 1.3) * 0.06);
    ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(-3, 10); ctx.moveTo(4, 0); ctx.lineTo(3, 10); ctx.lineWidth = 3; ctx.stroke();
    // Kanatlarını pelerin gibi sarmış gövde
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.quadraticCurveTo(17, 14, 13, 38);
    ctx.quadraticCurveTo(8, 52, 0, 54);
    ctx.quadraticCurveTo(-8, 52, -13, 38);
    ctx.quadraticCurveTo(-17, 14, 0, 7);
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, 7, 54, '#4d3a4c', '#2a1f30'));
    ctx.beginPath(); ctx.moveTo(1, 10); ctx.quadraticCurveTo(7, 30, 1, 50); ctx.lineWidth = 2; ctx.stroke();
    // Baş aşağıda, kulaklar yere bakar
    ctx.beginPath(); ctx.ellipse(0, 57, 8, 7, 0, 0, Math.PI * 2); fillInk(ctx, '#6b5160', 3);
    ctx.beginPath(); ctx.moveTo(-7, 60); ctx.lineTo(-10, 71); ctx.lineTo(-2, 63); ctx.moveTo(7, 60); ctx.lineTo(10, 71); ctx.lineTo(2, 63); fillInk(ctx, '#6b5160', 2.6);
    ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(-3, 56, 1.8, 0.2, Math.PI - 0.2); ctx.moveTo(5, 56); ctx.arc(3, 56, 1.8, 0.2, Math.PI - 0.2); ctx.stroke();
    ctx.restore();
    return;
  }

  const speed = p.wp > 0 ? 26 : 13;
  const flapIdle = Math.sin(t * speed);
  // Geriliş: kanatlar tepede. Darbe: kanatlar geriye yapışır, gövde aşağı dalar.
  const flap = p.coil < 0 ? flapIdle * (1 + p.coil) - p.coil * 1.25 : flapIdle * (1 - p.coil) - p.coil * 0.85;
  const lift = flapIdle * -2.4 + (p.coil < 0 ? p.coil * 9 : p.coil * 15);
  const fwd = p.coil < 0 ? p.coil * 7 : p.coil * 13;
  ctx.save();
  ctx.translate(50 + fwd, 47 + lift);
  ctx.rotate(p.coil * 0.38 + (p.wp > 0 ? 0.16 : 0));

  const wing = (side: 1 | -1) => {
    const tipY = -4 - flap * 24;
    const midY = -9 - flap * 15;
    ctx.beginPath();
    ctx.moveTo(side * 6, -5);
    ctx.quadraticCurveTo(side * 17, midY - 9, side * 27, midY - 2);
    ctx.lineTo(side * 43, tipY);
    ctx.quadraticCurveTo(side * 38, tipY + 11, side * 34, tipY + 17);
    ctx.quadraticCurveTo(side * 28, midY + 9, side * 24, midY + 20);
    ctx.quadraticCurveTo(side * 18, 4, side * 13, 14);
    ctx.quadraticCurveTo(side * 9, 8, side * 5, 9);
    ctx.closePath();
    fillInk(ctx, side === 1 ? '#5a3f52' : '#46313f', 3.2);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(side * 27, midY - 2); ctx.lineTo(side * 24, midY + 18);
    ctx.moveTo(side * 27, midY - 2); ctx.lineTo(side * 34, tipY + 15);
    ctx.stroke();
    // Kanat bileğindeki tırnak
    ctx.beginPath(); ctx.moveTo(side * 26, midY - 3); ctx.lineTo(side * 29, midY - 10); ctx.lineWidth = 2.4; ctx.stroke();
  };
  wing(-1);
  wing(1);

  // Gövde
  ctx.beginPath(); ctx.ellipse(0, 4, 10, 13, 0, 0, Math.PI * 2);
  fillInk(ctx, vGrad(ctx, -9, 17, '#7d6070', '#3c2b38'));
  ctx.strokeStyle = '#a88794'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(-3, 5); ctx.lineTo(-1, 9); ctx.moveTo(3, 4); ctx.lineTo(4, 8); ctx.stroke();
  ctx.strokeStyle = p.ink;
  // Ayaklar: dalarken öne uzanır
  ctx.lineWidth = 2.6;
  const claw = Math.max(0, p.coil) * 8;
  ctx.beginPath(); ctx.moveTo(-4, 16); ctx.lineTo(-5 + claw, 22); ctx.moveTo(4, 16); ctx.lineTo(5 + claw, 22); ctx.stroke();
  // Baş ve kulaklar
  ctx.translate(2 + Math.max(0, p.coil) * 3, -11);
  ctx.beginPath(); ctx.moveTo(-9, -3); ctx.lineTo(-11, -19); ctx.lineTo(-1, -7); ctx.closePath(); fillInk(ctx, '#6b5160', 3);
  ctx.beginPath(); ctx.moveTo(9, -3); ctx.lineTo(12, -18); ctx.lineTo(1, -7); ctx.closePath(); fillInk(ctx, '#86687a', 3);
  ctx.beginPath(); ctx.ellipse(0, 0, 10, 8.5, 0, 0, Math.PI * 2); fillInk(ctx, '#86687a', 3.2);
  ctx.fillStyle = '#ffd257';
  ctx.beginPath(); ctx.arc(-3, -1.5, 2.1, 0, Math.PI * 2); ctx.arc(5, -1.5, 2.1, 0, Math.PI * 2); ctx.fill();
  // Ağız: gerilişte aralanır, darbede kapanır
  const gape = p.coil < 0 ? -p.coil * 7 : Math.max(0, 1 - p.coil) * (p.atk > 0 ? 5 : 0);
  ctx.fillStyle = '#2a0f18';
  ctx.beginPath(); ctx.ellipse(3, 4.5, 4.5, 1 + gape * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fbf3e2';
  ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(1.2, 8); ctx.lineTo(2.4, 4); ctx.moveTo(4.4, 4); ctx.lineTo(5.6, 8); ctx.lineTo(6.8, 4); ctx.fill();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Taşkabuk Yengeç: alçak, geniş; sağ kıskacı dev. Kabuğuna çekilince yalnız taş kubbe kalır.
// ---------------------------------------------------------------------------------------------
function drawCrab(ctx: C, t: number, p: BiomeMonsterPose): void {
  const tucked = p.shell || p.sleeping;
  const breathe = Math.sin(t * 2.6) * 0.8;
  const drop = tucked ? 8 : breathe + Math.abs(Math.sin(p.wp * Math.PI * 2)) * -2;

  if (!tucked) {
    // Bacaklar: yan yan koşarken çapraz sırayla kalkar
    for (let i = 0; i < 3; i++) {
      for (const s of [-1, 1] as const) {
        const step = p.wp > 0 ? Math.max(0, Math.sin(p.wp * Math.PI * 4 + i * 2.1 + (s > 0 ? Math.PI : 0))) : 0;
        const bx = 50 + s * (15 + i * 5), fx = 50 + s * (30 + i * 7);
        ctx.lineWidth = 7.5;
        ctx.beginPath(); ctx.moveTo(bx, 74); ctx.lineTo(fx - s * 2, 68 - step * 6 + i * 2); ctx.lineTo(fx + s * 3, 89 - step * 8); ctx.stroke();
        ctx.save();
        ctx.strokeStyle = '#8d5b4c'; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(bx, 74); ctx.lineTo(fx - s * 2, 68 - step * 6 + i * 2); ctx.lineTo(fx + s * 3, 88 - step * 8); ctx.stroke();
        ctx.restore();
      }
    }
    // Sap gözler: gerilişte geri yatar
    for (const s of [-1, 1] as const) {
      const ex = 50 + s * 8 + p.coil * 4, ey = 40 + drop + Math.sin(t * 3 + s) * 1.2;
      ctx.lineWidth = 5.4; ctx.beginPath(); ctx.moveTo(50 + s * 7, 58 + drop); ctx.lineTo(ex, ey); ctx.stroke();
      ctx.save(); ctx.strokeStyle = '#a8705c'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(50 + s * 7, 58 + drop); ctx.lineTo(ex, ey); ctx.stroke(); ctx.restore();
      ctx.beginPath(); ctx.arc(ex, ey, 4.2, 0, Math.PI * 2); fillInk(ctx, '#ffe9a0', 2.6);
      ctx.fillStyle = '#1a1420'; ctx.fillRect(ex, ey - 2, 2.2, 4);
    }
  }

  // Taş kabuk
  const top = tucked ? 50 : 46;
  ctx.beginPath();
  ctx.moveTo(18, 80 + drop * 0.6);
  ctx.quadraticCurveTo(15, 60 + drop, 32, top + 5 + drop);
  ctx.lineTo(41, top + drop); ctx.lineTo(52, top + 2 + drop); ctx.lineTo(62, top - 1 + drop);
  ctx.quadraticCurveTo(84, 58 + drop, 82, 80 + drop * 0.6);
  ctx.quadraticCurveTo(50, 88 + drop * 0.4, 18, 80 + drop * 0.6);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, top, 88, '#8b9aa3', '#39454f'), 4);
  // Kaya yüzeyi: düz fasetler + midye kabukları + yosun
  ctx.fillStyle = 'rgba(214,230,236,0.42)';
  ctx.beginPath(); ctx.moveTo(33, top + 7 + drop); ctx.lineTo(42, top + 3 + drop); ctx.lineTo(46, top + 13 + drop); ctx.lineTo(31, top + 17 + drop); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(16,24,32,0.34)';
  ctx.beginPath(); ctx.moveTo(60, top + 6 + drop); ctx.lineTo(78, top + 20 + drop); ctx.lineTo(72, top + 33 + drop); ctx.lineTo(58, top + 22 + drop); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4f8a72';
  ctx.beginPath(); ctx.ellipse(36, top + 24 + drop, 8, 3.2, -0.3, 0, Math.PI * 2); ctx.ellipse(66, top + 8 + drop, 6, 2.6, 0.5, 0, Math.PI * 2); ctx.fill();
  for (const [bx, by, r] of [[52, 12, 3.6], [44, 22, 2.8], [69, 22, 3.2]] as const) {
    ctx.beginPath(); ctx.arc(bx, top + by + drop, r, 0, Math.PI * 2); fillInk(ctx, '#d9d2bd', 1.8);
    ctx.fillStyle = '#3a3f49'; ctx.beginPath(); ctx.arc(bx, top + by + drop, r * 0.38, 0, Math.PI * 2); ctx.fill();
  }
  if (tucked) {
    // Aralıktan bakan gözler (uyuyorsa kapalı)
    ctx.fillStyle = '#12161d';
    ctx.beginPath(); ctx.ellipse(52, 84, 21, 4.6, 0, 0, Math.PI * 2); ctx.fill();
    if (p.shell) {
      ctx.fillStyle = '#ffe9a0';
      ctx.fillRect(43, 82.5, 4, 2.6); ctx.fillRect(56, 82.5, 4, 2.6);
    }
    return;
  }

  // Küçük sol kıskaç
  drawPincer(ctx, 24, 72 + drop, -2.7 + Math.sin(t * 2.2) * 0.1, 0.62, 0.35);
  // Dev sağ kıskaç: gerilişte yukarı açılır, darbede öne kapanır
  const reachX = p.coil < 0 ? p.coil * 6 : p.coil * 13;
  const reachY = p.coil < 0 ? p.coil * 16 : p.coil * 7;
  const open = p.coil < 0 ? 0.35 - p.coil * 0.55 : 0.35 * (1 - p.coil);
  drawPincer(ctx, 78 + reachX, 68 + drop + reachY, -0.5 + (p.coil < 0 ? p.coil * 0.7 : p.coil * 0.6), 1.18, open);
}

function drawPincer(ctx: C, x: number, y: number, ang: number, s: number, open: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s, s);
  ctx.save();
  ctx.rotate(open * 0.8);
  ctx.beginPath(); ctx.moveTo(2, 2); ctx.quadraticCurveTo(13, 13, 25, 3); ctx.quadraticCurveTo(15, 3, 6, -2); ctx.closePath();
  fillInk(ctx, '#9c5a48', 3 / s);
  ctx.restore();
  ctx.save();
  ctx.rotate(-open);
  ctx.beginPath(); ctx.moveTo(-7, 0); ctx.quadraticCurveTo(-5, -14, 10, -12); ctx.quadraticCurveTo(22, -10, 26, 1); ctx.quadraticCurveTo(15, -4, 6, 3); ctx.quadraticCurveTo(-3, 9, -7, 0); ctx.closePath();
  fillInk(ctx, '#c97a5e', 3.2 / s);
  ctx.fillStyle = 'rgba(255,220,190,0.5)';
  ctx.beginPath(); ctx.ellipse(5, -8, 6, 2, 0.1, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Köz Tazısı: yandan dört ayaklı. Gerilirken arkası kalkar, atılışta bedeni uzar.
// ---------------------------------------------------------------------------------------------
function drawHound(ctx: C, t: number, p: BiomeMonsterPose): void {
  const a0 = ctx.globalAlpha;
  const hot = p.soaked ? '#8b95a6' : '#ff9a3c';
  const core = p.soaked ? '#b9c3d3' : '#ffe27a';
  const coat: [string, string] = p.soaked ? ['#565e6c', '#2b303a'] : ['#4a3331', '#1c1416'];

  if (p.sleeping) {
    const br = Math.sin(t * 1.8) * 1.2;
    ctx.beginPath(); ctx.ellipse(50, 77 - br * 0.4, 28, 13 + br * 0.5, 0, 0, Math.PI * 2); fillInk(ctx, vGrad(ctx, 62, 90, coat[0], coat[1]));
    ctx.strokeStyle = hot; ctx.lineWidth = 2.2; ctx.globalAlpha *= 0.55 + 0.25 * Math.sin(t * 1.8);
    ctx.beginPath(); ctx.moveTo(32, 74); ctx.lineTo(40, 70); ctx.lineTo(46, 76); ctx.moveTo(52, 69); ctx.lineTo(60, 74); ctx.stroke();
    ctx.globalAlpha = a0;
    ctx.strokeStyle = '#0a0b12';
    ctx.beginPath(); ctx.ellipse(70, 81, 12, 7, 0.1, 0, Math.PI * 2); fillInk(ctx, coat[0], 3.4);
    ctx.beginPath(); ctx.moveTo(62, 77); ctx.lineTo(60, 68); ctx.lineTo(68, 75); ctx.closePath(); fillInk(ctx, coat[1], 2.8);
    ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(71, 80); ctx.lineTo(76, 81); ctx.stroke();
    return;
  }

  const poise = p.poised ? 1 : Math.max(0, -p.coil);
  const strike = Math.max(0, p.coil);
  const run = p.wp > 0 ? Math.sin(p.wp * Math.PI * 2) : 0;
  const quiver = p.poised ? Math.sin(t * 34) * 0.7 : 0;
  const cx = 48 + strike * 9 - poise * 5 + quiver;
  const cy = 60 + poise * 5 - strike * 6 - Math.abs(run) * 4;
  const tilt = poise * 0.24 - strike * 0.2 + run * 0.08;
  const stretch = 1 + strike * 0.16 - poise * 0.06;

  const leg = (hx: number, front: boolean, near: boolean, phase: number) => {
    const swing = run === 0 ? 0 : Math.sin(p.wp * Math.PI * 2 + phase) * 10;
    const throwF = front ? strike * 15 : -strike * 10;
    const footX = hx + swing + throwF + (front ? poise * 5 : -poise * 2);
    const footY = 89 - (run === 0 ? 0 : Math.max(0, Math.cos(p.wp * Math.PI * 2 + phase)) * 6) - (front ? strike * 11 : 0);
    const kneeX = (hx + footX) / 2 + (front ? 3 : -5);
    const kneeY = 76 + poise * 3 - strike * 3;
    const hipY = cy + (front ? 8 : 6);
    ctx.lineWidth = 9.5; ctx.strokeStyle = p.ink;
    ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.lineTo(footX + 4, footY); ctx.stroke();
    ctx.lineWidth = 5; ctx.strokeStyle = near ? coat[0] : coat[1];
    ctx.beginPath(); ctx.moveTo(hx, hipY); ctx.lineTo(kneeX, kneeY); ctx.lineTo(footX, footY); ctx.lineTo(footX + 4, footY); ctx.stroke();
    ctx.strokeStyle = p.ink;
  };
  leg(30, false, false, Math.PI);
  leg(63, true, false, 0);

  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(tilt); ctx.scale(stretch, 1 / Math.sqrt(stretch));
  // Kor kuyruk: alev dili, geriye savrulur
  if (!p.soaked) {
    const fl = Math.sin(t * 11) * 3;
    ctx.beginPath(); ctx.moveTo(-24, -4); ctx.quadraticCurveTo(-38, -12 + fl, -44 - strike * 6, -26 + fl); ctx.quadraticCurveTo(-34, -20, -31, -13 - fl * 0.4); ctx.quadraticCurveTo(-28, -9, -21, -9); ctx.closePath();
    fillInk(ctx, hot, 2.6);
    ctx.fillStyle = core; ctx.beginPath(); ctx.ellipse(-31, -10, 5, 2.4, 0.7, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-23, -3); ctx.quadraticCurveTo(-34, 2, -36, 12); ctx.stroke();
    ctx.save(); ctx.strokeStyle = coat[0]; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-23, -3); ctx.quadraticCurveTo(-34, 2, -36, 12); ctx.stroke(); ctx.restore();
  }
  // Gövde: dar bel, derin göğüs
  ctx.beginPath();
  ctx.moveTo(-26, -5); ctx.quadraticCurveTo(-14, -14, 6, -13); ctx.quadraticCurveTo(24, -15, 27, -2);
  ctx.quadraticCurveTo(25, 14, 11, 14); ctx.quadraticCurveTo(-4, 6, -16, 9); ctx.quadraticCurveTo(-28, 8, -26, -5);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, -14, 14, coat[0], coat[1]), 4);
  // Kor çatlakları: gerilirken parlar
  ctx.strokeStyle = hot; ctx.lineWidth = 2.4;
  ctx.globalAlpha *= p.soaked ? 0.35 : 0.72 + poise * 0.28 + Math.sin(t * 7) * 0.12;
  ctx.beginPath();
  ctx.moveTo(-19, -3); ctx.lineTo(-11, 2); ctx.lineTo(-6, -4);
  ctx.moveTo(1, 6); ctx.lineTo(6, -2); ctx.lineTo(14, 2); ctx.lineTo(18, -5);
  ctx.stroke();
  ctx.globalAlpha = a0;
  ctx.strokeStyle = p.ink;
  // Yele
  if (!p.soaked) {
    ctx.beginPath(); ctx.moveTo(4, -11);
    for (let i = 0; i < 4; i++) {
      const mx = 6 + i * 6;
      ctx.lineTo(mx - 3, -22 - poise * 6 - Math.sin(t * 12 + i * 1.7) * 2.4);
      ctx.lineTo(mx + 3, -13);
    }
    ctx.closePath(); fillInk(ctx, hot, 2.4);
  }
  // Baş: gerilirken yere iner, atılışta öne uzar
  ctx.save();
  ctx.translate(27 + strike * 6, -8 + poise * 9 - strike * 2);
  ctx.rotate(poise * 0.12 - strike * 0.1);
  const jaw = Math.max(poise * 0.25, p.atk > 0 ? Math.max(0, 1 - Math.abs(p.coil - 0.25) * 1.3) * 0.55 : 0);
  ctx.save(); ctx.rotate(jaw); ctx.beginPath(); ctx.moveTo(2, 5); ctx.lineTo(20, 5); ctx.lineTo(17, 10); ctx.lineTo(3, 11); ctx.closePath(); fillInk(ctx, coat[1], 2.8);
  ctx.fillStyle = '#fbeed6'; ctx.beginPath(); ctx.moveTo(10, 5); ctx.lineTo(11.5, 1.5); ctx.lineTo(13, 5); ctx.moveTo(15, 5); ctx.lineTo(16.5, 1); ctx.lineTo(18, 5); ctx.fill(); ctx.restore();
  if (jaw > 0.1 && !p.soaked) { ctx.fillStyle = core; ctx.beginPath(); ctx.ellipse(8, 5, 6, 2 + jaw * 5, 0.2, 0, Math.PI * 2); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(-8, -6); ctx.lineTo(-10, -19); ctx.lineTo(0, -10); ctx.quadraticCurveTo(12, -8, 23, 0); ctx.lineTo(22, 5); ctx.lineTo(4, 6); ctx.quadraticCurveTo(-8, 8, -8, -6); ctx.closePath();
  fillInk(ctx, vGrad(ctx, -14, 8, coat[0], coat[1]), 3.6);
  ctx.fillStyle = core; ctx.beginPath(); ctx.moveTo(4, -4); ctx.lineTo(10, -2.4); ctx.lineTo(4, -0.4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#0a0b12'; ctx.fillRect(20, -1, 4, 3.4);
  ctx.restore();
  ctx.restore();

  leg(36, false, true, 0.6);
  leg(68, true, true, Math.PI + 0.6);
}

// ---------------------------------------------------------------------------------------------
// Ay Güvesi: geniş solgun kanatlar, üzerinde hilal gözler. Vuruşta kanatlar öne çarpar, toz saçar.
// ---------------------------------------------------------------------------------------------
function drawMoth(ctx: C, t: number, p: BiomeMonsterPose): void {
  const a0 = ctx.globalAlpha;
  const lit = Math.max(p.cast > 0 ? Math.sin(p.cast * Math.PI) : 0, Math.max(0, p.coil));
  const beat = p.sleeping ? 0.5 + Math.sin(t * 1.2) * 0.04 : 0.76 + Math.sin(t * (p.wp > 0 ? 17 : 7.5)) * 0.24;
  // Geriliş: kanat sonuna dek açık; darbe: öne kapanır
  const spread = p.coil < 0 ? beat + (1.12 - beat) * -p.coil : beat * (1 - p.coil * 0.55);
  const y = (p.sleeping ? 70 : 50 + Math.sin(t * 2.6) * 4) + (p.coil < 0 ? p.coil * 7 : p.coil * 6);
  ctx.save();
  ctx.translate(50 + (p.coil < 0 ? p.coil * 4 : p.coil * 9), y);
  ctx.rotate(p.coil * 0.22);

  if (lit > 0.05 && !p.sleeping) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 40);
    g.addColorStop(0, `rgba(255, 246, 205, ${(lit * 0.5).toFixed(2)})`); g.addColorStop(1, 'rgba(255, 246, 205, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 40, 0, Math.PI * 2); ctx.fill();
  }

  for (const s of [-1, 1] as const) {
    ctx.save();
    ctx.scale(s * spread, 1);
    // Alt kanat: uzun kuyruklu
    ctx.beginPath(); ctx.moveTo(3, 4); ctx.quadraticCurveTo(26, 6, 27, 20); ctx.quadraticCurveTo(24, 26, 19, 24); ctx.quadraticCurveTo(20, 34, 15, 40); ctx.quadraticCurveTo(12, 26, 3, 14); ctx.closePath();
    fillInk(ctx, vGrad(ctx, 4, 40, '#b9b2e6', '#6a5fa8'), 3);
    // Üst kanat
    ctx.beginPath(); ctx.moveTo(3, -3); ctx.quadraticCurveTo(16, -30, 40, -30); ctx.quadraticCurveTo(47, -14, 36, 1); ctx.quadraticCurveTo(22, 11, 3, 7); ctx.closePath();
    fillInk(ctx, vGrad(ctx, -30, 10, '#f2eeff', '#a9a0dc'), 3.4);
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(88,76,150,0.6)';
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.quadraticCurveTo(18, -14, 38, -24); ctx.moveTo(5, 2); ctx.quadraticCurveTo(22, -4, 40, -10); ctx.stroke();
    // Hilal göz lekesi
    ctx.fillStyle = '#473c82'; ctx.beginPath(); ctx.arc(26, -12, 6.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lit > 0.1 ? '#fffbe2' : '#ffe9a3'; ctx.beginPath(); ctx.arc(26, -12, 4.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#473c82'; ctx.beginPath(); ctx.arc(28, -13, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = p.ink;
  // Tüylü gövde
  ctx.beginPath(); ctx.ellipse(0, 9, 5.6, 14, 0, 0, Math.PI * 2); fillInk(ctx, vGrad(ctx, -4, 23, '#e8e0f5', '#8d80b8'), 3);
  ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-4, 9); ctx.lineTo(4, 9); ctx.moveTo(-4, 14); ctx.lineTo(4, 14); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, -7, 7.4, 0, Math.PI * 2); fillInk(ctx, '#f4effc', 3);
  // Tarak duyargalar
  ctx.lineWidth = 2.2;
  for (const s of [-1, 1] as const) {
    const sway = Math.sin(t * 3 + s) * 1.5;
    ctx.beginPath(); ctx.moveTo(s * 3, -12); ctx.quadraticCurveTo(s * 7, -21, s * 14 + sway, -24); ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(s * (6 + i * 3), -18 - i * 2); ctx.lineTo(s * (9 + i * 3), -15 - i * 2); ctx.stroke(); }
  }
  ctx.fillStyle = p.sleeping ? '#8d80b8' : '#2b2250';
  if (p.sleeping) { ctx.fillRect(-5, -8, 4, 1.6); ctx.fillRect(1, -8, 4, 1.6); }
  else { ctx.beginPath(); ctx.arc(-2.6, -7, 2.6, 0, Math.PI * 2); ctx.arc(3.8, -7, 2.6, 0, Math.PI * 2); ctx.fill(); }
  // Dökülen toz: beklerken seyrek, vuruşta öne savrulur
  if (!p.sleeping) {
    for (let i = 0; i < 7; i++) {
      const cyc = (t * 0.7 + i * 0.37) % 1;
      const strike = Math.max(0, p.coil);
      ctx.globalAlpha = a0 * (1 - cyc) * (0.45 + strike * 0.5);
      ctx.fillStyle = i % 2 ? '#fff4c2' : '#d9d0ff';
      const dx = -26 + ((i * 17) % 53) + strike * (12 + i * 5);
      ctx.fillRect(dx, 4 + cyc * 32 - strike * 12, 2.2, 2.2);
    }
    ctx.globalAlpha = a0;
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// Unutulmuş Yankı: yüzü silinmiş, çatlak bir insan sureti. Kolu, son yediği vuruşun silahına dönüşür.
// ---------------------------------------------------------------------------------------------
function drawEcho(ctx: C, t: number, p: BiomeMonsterPose): void {
  const [light, mid] = (p.remembered && ECHO_TINT[p.remembered]) || ECHO_BASE;
  const bob = p.sleeping ? 4 : Math.sin(t * 2.4) * 2;
  const lean = p.coil * 0.16 + (p.wp > 0 ? 0.13 : 0);

  const body = (dx: number, alpha: number, ghost: boolean) => {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(50 + dx, 88); ctx.rotate(lean); ctx.translate(-50, -88);
    // Etek: ayakları yok, aşağı doğru parça parça erir
    ctx.beginPath();
    ctx.moveTo(38, 42 + bob); ctx.quadraticCurveTo(31, 62 + bob, 34, 80 + bob * 0.4);
    ctx.lineTo(40, 74 + bob * 0.4); ctx.lineTo(45, 86); ctx.lineTo(51, 76); ctx.lineTo(57, 87); ctx.lineTo(61, 75 + bob * 0.4); ctx.lineTo(67, 81 + bob * 0.4);
    ctx.quadraticCurveTo(69, 62 + bob, 62, 42 + bob); ctx.quadraticCurveTo(50, 36 + bob, 38, 42 + bob);
    ctx.closePath();
    if (ghost) { ctx.fillStyle = mid; ctx.fill(); }
    else fillInk(ctx, vGrad(ctx, 38, 88, light, mid), 3.8);
    ctx.beginPath(); ctx.ellipse(50, 28 + bob, 11.5, 13, 0, 0, Math.PI * 2);
    if (ghost) { ctx.fillStyle = mid; ctx.fill(); }
    else fillInk(ctx, vGrad(ctx, 15, 42, light, mid), 3.8);
    ctx.restore();
  };
  // Geciken iki suret: yürürken ve vururken geride kalır
  const trail = p.wp > 0 ? 9 : 4 + Math.abs(p.coil) * 7;
  if (!p.sleeping) { body(-trail * 1.8, 0.16, true); body(-trail, 0.28, true); }
  body(0, p.sleeping ? 0.7 : 0.95, false);

  ctx.save();
  ctx.translate(50, 88); ctx.rotate(lean); ctx.translate(-50, -88);
  // Çatlaklar ve silinmiş yüz
  ctx.strokeStyle = 'rgba(14,22,36,0.72)'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(52, 16 + bob); ctx.lineTo(48, 24 + bob); ctx.lineTo(53, 30 + bob); ctx.lineTo(49, 38 + bob);
  ctx.moveTo(43, 48 + bob); ctx.lineTo(49, 55 + bob); ctx.lineTo(45, 64 + bob);
  ctx.moveTo(60, 52 + bob); ctx.lineTo(56, 61 + bob);
  ctx.stroke();
  if (!p.sleeping) {
    ctx.fillStyle = '#0e1624';
    ctx.beginPath(); ctx.ellipse(56, 28 + bob, 2.4, 3.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(56, 26 + bob, 1.6, 2);
  }
  // Hatırladığı silah: gerilişte arkaya, darbede öne
  ctx.strokeStyle = p.ink;
  const swing = p.coil < 0 ? p.coil * 1.25 : p.coil * 1.05;
  const thrust = p.remembered === 'pierce' ? (p.coil < 0 ? p.coil * 9 : p.coil * 15) : 0;
  ctx.translate(63 + thrust, 47 + bob);
  ctx.rotate(p.remembered === 'pierce' ? 0.05 : 0.15 + swing);
  if (p.sleeping) ctx.rotate(1.3);
  const wg = vGrad(ctx, -30, 8, '#ffffff', light);
  if (p.remembered === 'pierce') {
    ctx.beginPath(); ctx.moveTo(-10, -2.4); ctx.lineTo(18, -2.4); ctx.lineTo(18, -6); ctx.lineTo(33, 0); ctx.lineTo(18, 6); ctx.lineTo(18, 2.4); ctx.lineTo(-10, 2.4); ctx.closePath();
  } else if (p.remembered === 'crush') {
    ctx.beginPath(); ctx.moveTo(-2.6, 6); ctx.lineTo(-2.6, -15); ctx.lineTo(-10, -15); ctx.lineTo(-10, -30); ctx.lineTo(11, -30); ctx.lineTo(11, -15); ctx.lineTo(3, -15); ctx.lineTo(3, 6); ctx.closePath();
  } else {
    ctx.beginPath(); ctx.moveTo(-3, 6); ctx.lineTo(-4, -18); ctx.quadraticCurveTo(-1, -30, 7, -36); ctx.quadraticCurveTo(7, -18, 4, 6); ctx.closePath();
  }
  fillInk(ctx, wg, 3);
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// ÖLÜMLER: her biri kendi maddesine göre dağılır.
// ---------------------------------------------------------------------------------------------
export function drawBiomeMonsterDeath(ctx: C, kind: EnemyKind, p: number, facing: 1 | -1, drawBody: () => void): void {
  const eo = (u: number) => 1 - (1 - u) * (1 - u);

  if (kind === 'crypt_bat') {
    // Kanadı kırılır, dönerek düşer, yerde bir kez sıçrar
    const fall = Math.min(1, p / 0.55);
    const bounce = p > 0.55 ? Math.sin(Math.min(1, (p - 0.55) / 0.2) * Math.PI) * 5 : 0;
    ctx.save();
    ctx.globalAlpha = p > 0.76 ? 1 - (p - 0.76) / 0.24 : 1;
    ctx.translate(50, 47 + fall * fall * 36 - bounce);
    ctx.rotate(facing * fall * 2.7);
    ctx.scale(1 - fall * 0.22, 1 - fall * 0.34);
    ctx.translate(-50, -47);
    drawBody();
    ctx.restore();
    return;
  }

  if (kind === 'cistern_crab') {
    // Kabuk ortadan çatlar, iki yarım yana devrilir
    const crack = Math.min(1, p / 0.22);
    const split = p < 0.2 ? 0 : eo(Math.min(1, (p - 0.2) / 0.5));
    const fade = p > 0.76 ? 1 - (p - 0.76) / 0.24 : 1;
    for (const s of [-1, 1] as const) {
      ctx.save();
      ctx.globalAlpha = fade;
      ctx.translate(50 + s * split * 9, 88); ctx.rotate(s * split * 0.62); ctx.translate(-50, -88);
      ctx.beginPath();
      ctx.moveTo(50, 0); ctx.lineTo(47, 50); ctx.lineTo(53, 62); ctx.lineTo(48, 74); ctx.lineTo(51, 100);
      ctx.lineTo(s === 1 ? 130 : -30, 100); ctx.lineTo(s === 1 ? 130 : -30, 0); ctx.closePath(); ctx.clip();
      drawBody();
      ctx.restore();
    }
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#e9f6fa'; ctx.lineWidth = 2.4 * (1 - split);
    if (split < 1) { ctx.beginPath(); ctx.moveTo(47, 48); ctx.lineTo(47 + 6 * crack, 48 + 14 * crack); if (crack > 0.6) ctx.lineTo(48, 74); ctx.stroke(); }
    return;
  }

  if (kind === 'cinder_hound') {
    // Önü çöker, koru söner, küle dağılır
    const kneel = eo(Math.min(1, p / 0.42));
    const ash = Math.max(0, (p - 0.46) / 0.54);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ash * 1.15);
    ctx.translate(50, 90); ctx.rotate(facing * kneel * 0.3); ctx.scale(1, 1 - kneel * 0.3 - ash * 0.35); ctx.translate(-50, -90);
    drawBody();
    ctx.restore();
    if (ash > 0) {
      ctx.fillStyle = '#2b2322';
      ctx.globalAlpha = Math.min(1, ash * 2) * (1 - Math.max(0, ash - 0.7) / 0.3);
      ctx.beginPath(); ctx.ellipse(50, 87, 12 + ash * 18, 3 + ash * 3, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const u = Math.min(1, ash * 1.25);
        ctx.globalAlpha = (1 - u) * 0.95;
        ctx.fillStyle = i % 3 ? '#ff9a3c' : '#ffe27a';
        ctx.fillRect(28 + i * 6 + Math.sin(u * 5 + i) * 4, 80 - u * (22 + (i % 3) * 11), 2.6, 2.6);
      }
    }
    return;
  }

  if (kind === 'moon_moth') {
    // Kanatlar kapanır, gövde yaprak gibi iki yana salınarak iner; geriye toz kalır
    const sink = Math.min(1, p / 0.8);
    ctx.save();
    ctx.globalAlpha = p > 0.6 ? 1 - (p - 0.6) / 0.4 : 1;
    ctx.translate(50 + Math.sin(sink * Math.PI * 3) * 9 * (1 - sink * 0.5), sink * 32);
    ctx.translate(0, 50); ctx.rotate(Math.sin(sink * Math.PI * 3) * 0.45); ctx.scale(1 - sink * 0.68, 1); ctx.translate(-50, -50);
    drawBody();
    ctx.restore();
    for (let i = 0; i < 12; i++) {
      const u = Math.max(0, Math.min(1, p * 1.35 - i * 0.03));
      ctx.globalAlpha = Math.sin(u * Math.PI) * 0.85;
      ctx.fillStyle = i % 2 ? '#fff4c2' : '#cfc4ff';
      ctx.fillRect(22 + ((i * 23) % 57) + Math.sin(u * 4 + i) * 3, 34 + u * 48 + (i % 4) * 3, 2.4, 2.4);
    }
    return;
  }

  // Unutulmuş Yankı: ayna gibi parçalanır, parçalar yukarı süzülüp söner
  const hold = Math.min(1, p / 0.16);
  const brk = p < 0.16 ? 0 : eo((p - 0.16) / 0.84);
  const shards: Array<[number, number, number, number, number, number]> = [
    [20, 0, 50, 0, 46, 40], [50, 0, 85, 0, 46, 40], [85, 0, 85, 55, 46, 40],
    [85, 55, 70, 100, 46, 40], [70, 100, 35, 100, 46, 40], [35, 100, 15, 55, 46, 40], [15, 55, 20, 0, 46, 40],
  ];
  if (brk === 0) {
    ctx.save(); drawBody(); ctx.restore();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.globalAlpha = hold;
    ctx.beginPath(); for (const [x, y] of shards) { ctx.moveTo(46, 40); ctx.lineTo(46 + (x - 46) * 0.42 * hold, 40 + (y - 40) * 0.42 * hold); } ctx.stroke();
    return;
  }
  shards.forEach(([ax, ay, bx, by, ox, oy], i) => {
    const mx = (ax + bx + ox) / 3, my = (ay + by + oy) / 3;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - brk * 1.05);
    ctx.translate(mx + (mx - 48) * brk * 0.55, my + (my - 44) * brk * 0.2 - brk * brk * 20);
    ctx.rotate((i % 2 ? 1 : -1) * brk * 0.55); ctx.scale(1 - brk * 0.3, 1 - brk * 0.3);
    ctx.translate(-mx, -my);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(ox, oy); ctx.closePath(); ctx.clip();
    drawBody();
    ctx.restore();
  });
}

/** Ölümden sonra 2–3 tur kalan iz (karenin ortasına göre çizilir). */
export function drawBiomeRemnant(ctx: C, kind: EnemyKind, burned: boolean): void {
  if (kind === 'crypt_bat') {
    ctx.fillStyle = burned ? '#1f1816' : '#46313f';
    ctx.beginPath(); ctx.moveTo(-12, 3); ctx.quadraticCurveTo(-6, -4, 0, 2); ctx.quadraticCurveTo(7, -3, 12, 4); ctx.quadraticCurveTo(5, 3, 2, 7); ctx.quadraticCurveTo(-4, 3, -12, 3); ctx.fill();
  } else if (kind === 'cistern_crab') {
    ctx.fillStyle = '#5c6a74'; ctx.strokeStyle = '#1b2130'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(-6, 4, 7, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(7, 5, 5.5, Math.PI * 1.1, Math.PI * 0.1); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c97a5e'; ctx.beginPath(); ctx.ellipse(12, 1, 4, 2.2, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'cinder_hound') {
    ctx.fillStyle = '#231c1b'; ctx.beginPath(); ctx.ellipse(0, 3, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9622b'; ctx.fillRect(-6, 1, 2.4, 1.8); ctx.fillRect(3, 3, 2, 1.8); ctx.fillRect(8, 0, 1.8, 1.6);
  } else if (kind === 'moon_moth') {
    ctx.fillStyle = burned ? '#2b2422' : 'rgba(216, 208, 255, 0.7)';
    ctx.beginPath(); ctx.ellipse(-3, 3, 9, 2.8, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff4c2'; ctx.fillRect(5, 0, 1.6, 1.6); ctx.fillRect(-8, 0, 1.6, 1.6); ctx.fillRect(0, 6, 1.6, 1.6);
  } else if (kind === 'memory_echo') {
    ctx.fillStyle = 'rgba(168, 232, 246, 0.72)'; ctx.strokeStyle = 'rgba(24, 54, 74, 0.8)'; ctx.lineWidth = 1;
    for (const [x, y, s] of [[-8, 3, 5], [0, 5, 4], [7, 1, 5.5], [2, -1, 3]] as const) {
      ctx.beginPath(); ctx.moveTo(x, y - s * 0.7); ctx.lineTo(x + s, y); ctx.lineTo(x + s * 0.3, y + s * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}
