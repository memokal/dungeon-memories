import { EnemyKind } from '../core/types';

/**
 * 6 ESKİ BİOM CANAVARI — Rün Golemi, Ayna Tayfı, Sarnıç Avcısı, Boğulmuş Çan Taşıyıcı, Köz Böceği, Ay Keşişi
 *
 * 100×100 alan, ayaklar y=90, sağa bakar (yön çevirme dışarıda yapılır).
 * Her canavarın kendi duruşu, yürüyüşü, 3 fazlı vuruşu (geriliş → darbe → toparlanma),
 * özel durum pozu, ölümü ve yerde kalan izi var.
 */
export interface LegacyMonsterPose {
  wp: number;
  coil: number;
  atk: number;
  cast: number;
  sleeping: boolean;
  poised: boolean;
  soaked: boolean;
  submerged: boolean;
  inMoonbeam: boolean;
  echo: boolean;
  ink: string;
}

const LEGACY_NORMAL_KINDS = new Set<EnemyKind>([
  'rune_golem',
  'mirror_wraith',
  'cistern_stalker',
  'drowned_bellman',
  'ember_beetle',
  'moon_monk',
]);

export function isLegacyNormalMonster(kind: EnemyKind): boolean {
  return LEGACY_NORMAL_KINDS.has(kind);
}

type C = CanvasRenderingContext2D;

const sm = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return c * c * (3 - 2 * c);
};
const eo = (u: number) => {
  const c = Math.max(0, Math.min(1, u));
  return 1 - (1 - c) * (1 - c);
};

function vGrad(ctx: C, y0: number, y1: number, a: string, b: string): CanvasGradient {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

function fillInk(ctx: C, fill: string | CanvasGradient, w = 3.4): void {
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = w;
  ctx.stroke();
}

export function drawLegacyNormalMonster(ctx: C, kind: EnemyKind, t: number, p: LegacyMonsterPose): void {
  ctx.strokeStyle = p.ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (kind === 'rune_golem') drawRuneGolem(ctx, t, p);
  else if (kind === 'mirror_wraith') drawMirrorWraith(ctx, t, p);
  else if (kind === 'cistern_stalker') drawCisternStalker(ctx, t, p);
  else if (kind === 'drowned_bellman') drawDrownedBellman(ctx, t, p);
  else if (kind === 'ember_beetle') drawEmberBeetle(ctx, t, p);
  else if (kind === 'moon_monk') drawMoonMonk(ctx, t, p);
}

// ---------------------------------------------------------------------------------------------
// 6. RÜN GOLEMİ — Ayrı duran bazalt taş blokları, aralarından rün ışığı sızar.
//    Vuruş: iki yumruğu başının üstünde birleştirip yere indirir. Ölüm: ışığı söner, bloklar düşer.
// ---------------------------------------------------------------------------------------------
function drawRuneGolem(ctx: C, t: number, p: LegacyMonsterPose): void {
  const asleep = p.sleeping;
  const runeGlow = asleep ? 0.18 : 0.78 + 0.22 * Math.sin(t * 4.2);
  const floatY = asleep ? 4 : Math.sin(t * 2.4) * 2.2;
  const stepL = p.wp > 0 ? Math.sin(p.wp * Math.PI * 2) * 4.5 : 0;
  const stepR = -stepL;
  const stoneHi = p.echo ? '#87e8ff' : '#7b87a0';
  const stoneMid = p.echo ? '#387d99' : '#4e586e';
  const stoneDk = p.echo ? '#163847' : '#232938';
  const runeCol = p.echo ? '#c8fbff' : '#6be4ff';

  // 3-phase two-fist overhead slam curve
  let lift = 0; // 0 idle, 1 overhead joined, -1 ground slam
  let slamImpact = 0;
  if (p.atk > 0) {
    if (p.atk < 0.42) lift = sm(p.atk / 0.42);
    else if (p.atk < 0.68) {
      const u = eo((p.atk - 0.42) / 0.26);
      lift = 1 - u * 2.05;
      if (u > 0.72) slamImpact = (u - 0.72) / 0.28;
    } else {
      lift = -1.05 * (1 - sm((p.atk - 0.68) / 0.32));
    }
  }

  // Heavy grounded basalt legs (separate blocks)
  const drawLeg = (lx: number, liftY: number) => {
    ctx.beginPath();
    ctx.moveTo(lx - 7, 73 - liftY); ctx.lineTo(lx + 7, 73 - liftY);
    ctx.lineTo(lx + 9, 89 - liftY * 0.5); ctx.lineTo(lx - 8, 89 - liftY * 0.5);
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, 72, 90, stoneMid, stoneDk), 3.4);
  };
  drawLeg(38, Math.max(0, stepL));
  drawLeg(62, Math.max(0, stepR));

  // Seeping cyan rune energy between floating stone blocks
  if (!asleep) {
    ctx.save();
    ctx.globalAlpha = runeGlow * 0.72;
    const rg = ctx.createRadialGradient(50, 52 + floatY, 3, 50, 52 + floatY, 26);
    rg.addColorStop(0, '#c8fbff');
    rg.addColorStop(0.5, 'rgba(107, 228, 255, 0.55)');
    rg.addColorStop(1, 'rgba(107, 228, 255, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(50, 52 + floatY, 26, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Pelvis keystone block (detached gap above legs)
  const bodyY = floatY + (lift < 0 ? -lift * 5 : -lift * 3);
  ctx.beginPath();
  ctx.moveTo(39, 62 + bodyY); ctx.lineTo(61, 62 + bodyY);
  ctx.lineTo(57, 71 + bodyY); ctx.lineTo(43, 71 + bodyY);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 62, 72, stoneMid, stoneDk), 3.0);

  // Carved Torso Monolith (separated floating chest stone with glowing rune crevices!)
  ctx.beginPath();
  ctx.moveTo(31, 34 + bodyY); ctx.lineTo(40, 30 + bodyY); ctx.lineTo(60, 30 + bodyY); ctx.lineTo(69, 34 + bodyY);
  ctx.lineTo(65, 58 + bodyY); ctx.lineTo(35, 58 + bodyY);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 30, 58, stoneHi, stoneDk), 3.6);

  // Carved glowing rune diamond & side vents on chest
  ctx.strokeStyle = runeCol; ctx.lineWidth = asleep ? 1.4 : 2.3;
  ctx.beginPath();
  ctx.moveTo(50, 35 + bodyY); ctx.lineTo(58, 45 + bodyY); ctx.lineTo(50, 54 + bodyY); ctx.lineTo(42, 45 + bodyY);
  ctx.closePath();
  ctx.moveTo(36, 44 + bodyY); ctx.lineTo(41, 44 + bodyY);
  ctx.moveTo(59, 44 + bodyY); ctx.lineTo(64, 44 + bodyY);
  ctx.stroke();
  ctx.strokeStyle = p.ink;

  // Floating Head Block (clear gap above chest!)
  const headY = bodyY - 2 + Math.sin(t * 2.4 + 0.8) * 1.1;
  ctx.beginPath();
  ctx.moveTo(39, 15 + headY); ctx.lineTo(61, 15 + headY);
  ctx.lineTo(63, 27 + headY); ctx.lineTo(37, 27 + headY);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 14, 28, stoneHi, stoneMid), 3.3);
  ctx.fillStyle = asleep ? '#263a47' : runeCol;
  ctx.fillRect(42, 20 + headY, 6, 3);
  ctx.fillRect(53, 20 + headY, 6, 3);

  // Detached Floating Shoulders + Articulated Stone Fists (join overhead & slam down on attack!)
  const drawFistBlock = (side: -1 | 1) => {
    const restX = 50 + side * 26;
    const restY = 53 + bodyY + (side === 1 ? stepL * 0.4 : stepR * 0.4);
    const overX = 50 + side * 7;
    const overY = 12 + bodyY * 0.4;
    const slamX = 64 + side * 9;
    const slamY = 82;

    let fx = restX, fy = restY;
    if (lift > 0) {
      fx = restX + (overX - restX) * lift;
      fy = restY + (overY - restY) * lift;
    } else if (lift < 0) {
      const d = Math.min(1, -lift);
      fx = restX + (slamX - restX) * d;
      fy = restY + (slamY - restY) * d;
    }

    // Floating pauldron block
    const px = 50 + side * (22 - Math.max(0, lift) * 6);
    const py = 35 + bodyY - Math.max(0, lift) * 10;
    ctx.beginPath();
    ctx.moveTo(px - 6, py - 5); ctx.lineTo(px + 6, py - 5);
    ctx.lineTo(px + 7, py + 5); ctx.lineTo(px - 7, py + 5);
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, py - 5, py + 6, stoneHi, stoneMid), 2.8);

    // Rune energy thread linking shoulder to forearm
    if (!asleep) {
      ctx.strokeStyle = runeCol; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(px, py + 4); ctx.lineTo(fx, fy - 7); ctx.stroke();
      ctx.strokeStyle = p.ink;
    }

    // Massive blocky stone fist
    ctx.beginPath();
    ctx.moveTo(fx - 8, fy - 8); ctx.lineTo(fx + 8, fy - 8);
    ctx.lineTo(fx + 9, fy + 7); ctx.lineTo(fx - 9, fy + 7);
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, fy - 8, fy + 7, stoneHi, stoneDk), 3.4);
    ctx.fillStyle = runeCol;
    ctx.fillRect(fx - 4, fy - 2, 8, 2.5);
  };
  drawFistBlock(-1);
  drawFistBlock(1);

  if (slamImpact > 0.05) {
    ctx.strokeStyle = runeCol; ctx.lineWidth = 2.4 * slamImpact;
    ctx.beginPath();
    ctx.moveTo(48, 88); ctx.lineTo(66, 86); ctx.lineTo(84, 89);
    ctx.moveTo(64, 88); ctx.lineTo(76, 82);
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------------------------
// 11. AYNA TAYFI — Kırık ayna parçaları (içinde kahramanın çarpık yansıması);
//     parçalar beklemede ayrılıp birleşir; vuruşta bir parça bıçak gibi uzar; ölümde çatlayıp dökülür.
// ---------------------------------------------------------------------------------------------
function drawMirrorWraith(ctx: C, t: number, p: LegacyMonsterPose): void {
  const asleep = p.sleeping;
  const bob = asleep ? 5 : Math.sin(t * 3.4) * 3.5;
  const breath = asleep ? 0 : (Math.sin(t * 2.1) * 0.5 + 0.5) * 4.5; // shards separate & rejoin!
  const bladeStretch = p.atk > 0
    ? (p.atk < 0.34 ? -sm(p.atk / 0.34) * 6 : p.atk < 0.66 ? -6 + eo((p.atk - 0.34) / 0.32) * 32 : 26 * (1 - sm((p.atk - 0.66) / 0.34)))
    : 0;

  const glassHi = p.echo ? '#d8fbff' : '#f0f7ff';
  const glassMid = p.echo ? '#59b5cc' : '#8cb3e0';
  const glassDk = p.echo ? '#1c4657' : '#313d66';

  // Ambient floating mirror dust
  ctx.save();
  ctx.translate(0, bob);

  // Orbiting peripheral mirror shards (drift apart & coalesce smoothly)
  const outerShards: Array<{ x: number; y: number; dx: number; dy: number; pts: Array<[number, number]> }> = [
    { x: 30, y: 36, dx: -1, dy: -0.7, pts: [[-6, -10], [7, -4], [3, 12], [-8, 5]] },
    { x: 31, y: 66, dx: -0.9, dy: 0.7, pts: [[-5, -9], [8, -2], [2, 11], [-7, 7]] },
    { x: 68, y: 64, dx: 0.9, dy: 0.6, pts: [[-4, -8], [7, -5], [5, 10], [-6, 8]] },
    { x: 50, y: 17, dx: 0, dy: -1, pts: [[0, -10], [8, 2], [0, 7], [-8, 2]] },
  ];

  for (let i = 0; i < outerShards.length; i++) {
    const sh = outerShards[i];
    const sx = sh.x + sh.dx * breath + (p.atk > 0 ? Math.sign(sh.dx) * -2 : 0);
    const sy = sh.y + sh.dy * breath;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.sin(t * 2.2 + i * 1.4) * 0.14);
    ctx.beginPath();
    sh.pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, -10, 12, glassHi, glassDk), 2.8);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(3, -1); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = p.ink;
  }

  // Central jagged mirror pane with warped distorted reflection of the hero inside!
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(50, 22); ctx.lineTo(65, 38); ctx.lineTo(62, 74); ctx.lineTo(50, 84); ctx.lineTo(38, 72); ctx.lineTo(36, 38);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 22, 84, glassHi, glassMid), 3.4);

  // Clip distorted shadowy hero reflection inside central mirror shard
  ctx.save();
  ctx.clip();
  const warp = Math.sin(t * 4.5) * 2.2;
  ctx.fillStyle = 'rgba(30, 38, 72, 0.52)';
  ctx.beginPath(); ctx.ellipse(50 + warp * 0.5, 42, 7, 8.5, 0.12, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(41 - warp * 0.4, 52); ctx.lineTo(59 + warp * 0.4, 50);
  ctx.lineTo(61, 76); ctx.lineTo(39, 76); ctx.closePath(); ctx.fill();
  // Glinting reflected eyes inside glass
  if (!asleep) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(46, 40, 3, 2); ctx.fillRect(52, 40, 3, 2);
  }
  // Diagonal silver mirror sheen & hairline crack
  ctx.strokeStyle = 'rgba(255,255,255,0.72)'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(38, 36); ctx.lineTo(62, 26); ctx.stroke();
  ctx.strokeStyle = 'rgba(28, 36, 66, 0.65)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(43, 56); ctx.lineTo(52, 50); ctx.lineTo(58, 59); ctx.stroke();
  ctx.restore();

  // Right attacking glass-blade shard (stretches forward like a razor spear during attack!)
  ctx.strokeStyle = p.ink;
  const bx = 68 + breath * 0.9;
  const by = 45;
  ctx.beginPath();
  ctx.moveTo(bx - 6, by - 9);
  ctx.lineTo(bx + 12 + bladeStretch, by);
  ctx.lineTo(bx - 6, by + 9);
  ctx.lineTo(bx - 1, by);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, by - 9, by + 9, '#ffffff', glassMid), 3.0);
  if (bladeStretch > 8) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + 10 + bladeStretch, by); ctx.stroke();
  }
  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 12. SARNIÇ AVCISI — Suda yalnız göz & sırt yüzgeci + dalga; "ZIPKIN!"da kolunu geri çekip zıpkın gösterir;
//     vuruşta zıpkınla atılır.
// ---------------------------------------------------------------------------------------------
function drawCisternStalker(ctx: C, t: number, p: LegacyMonsterPose): void {
  const skinHi = p.echo ? '#87f4ff' : '#4ec7cc';
  const skinMid = p.echo ? '#2a8099' : '#256c78';
  const skinDk = p.echo ? '#103545' : '#123740';

  // Submerged ambush pose: ONLY dorsal fin, glowing yellow eyes & water wake ripples visible!
  if (p.submerged && !p.poised && p.atk <= 0) {
    const sw = Math.sin(t * 4.2) * 1.8;
    // Animated water ripples
    ctx.strokeStyle = '#9ceeff'; ctx.lineWidth = 2.0;
    const rP = (t * 0.9) % 1;
    ctx.globalAlpha *= 0.85;
    ctx.beginPath(); ctx.ellipse(50, 78, 18 + rP * 14, 5 + rP * 3, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(20, 74, 96, 0.72)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(50, 78, 22, 6, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = p.ink;
    // Sharp dorsal fin cutting the water surface
    ctx.beginPath();
    ctx.moveTo(35, 76); ctx.quadraticCurveTo(42, 54 + sw, 47, 48 + sw);
    ctx.quadraticCurveTo(50, 62, 55, 76);
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, 48, 76, skinHi, skinDk), 3.0);
    // Low brow crest & glowing yellow ambush eyes peeking above waterline
    ctx.beginPath();
    ctx.ellipse(58, 73 + sw * 0.5, 11, 6, 0, Math.PI, Math.PI * 2);
    fillInk(ctx, skinMid, 2.8);
    ctx.fillStyle = '#fff066';
    ctx.beginPath(); ctx.arc(56, 71 + sw * 0.5, 2.3, 0, Math.PI * 2); ctx.arc(64, 71 + sw * 0.5, 2.3, 0, Math.PI * 2); ctx.fill();
    return;
  }

  const bob = p.sleeping ? 3 : Math.sin(t * 4.4) * 1.8;
  const stride = p.wp > 0 ? Math.sin(p.wp * Math.PI * 2) * 6 : 0;
  // Attack thrust vs "ZIPKIN!" poised cock-back
  let spearX = 0;
  let spearRot = 0.08;
  if (p.poised) {
    spearX = -13 + Math.sin(t * 10) * 1.5;
    spearRot = -0.22;
  } else if (p.atk > 0) {
    if (p.atk < 0.34) {
      const u = sm(p.atk / 0.34);
      spearX = -14 * u;
      spearRot = -0.22 * u;
    } else if (p.atk < 0.64) {
      const u = eo((p.atk - 0.34) / 0.30);
      spearX = -14 + u * 34;
      spearRot = -0.22 + u * 0.32;
    } else {
      const u = sm((p.atk - 0.64) / 0.36);
      spearX = 20 * (1 - u);
      spearRot = 0.10 * (1 - u);
    }
  }

  // Webbed feet
  ctx.fillStyle = skinDk;
  ctx.beginPath();
  ctx.ellipse(39 + stride * 0.5, 86, 8, 4, 0, 0, Math.PI * 2);
  ctx.ellipse(59 - stride * 0.5, 86, 8, 4, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  // Finned tail & sleek hunched amphibious body
  ctx.beginPath();
  ctx.moveTo(35, 76 + bob); ctx.quadraticCurveTo(18, 78 + bob, 14, 68 + bob);
  ctx.quadraticCurveTo(22, 62 + bob, 36, 66 + bob);
  ctx.closePath();
  fillInk(ctx, skinDk, 3.0);

  ctx.beginPath();
  ctx.moveTo(35, 84);
  ctx.quadraticCurveTo(28, 56 + bob, 44, 34 + bob);
  ctx.lineTo(62, 36 + bob);
  ctx.quadraticCurveTo(70, 58 + bob, 62, 84);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 32, 84, skinHi, skinDk), 3.4);

  // Tattered dark kelp sash
  ctx.fillStyle = '#1f4a3c';
  ctx.beginPath(); ctx.moveTo(36, 66 + bob); ctx.lineTo(63, 66 + bob); ctx.lineTo(66, 78 + bob); ctx.lineTo(54, 74 + bob); ctx.lineTo(44, 79 + bob); ctx.lineTo(34, 75 + bob); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Spiky dorsal fin & angular predator head
  ctx.beginPath();
  ctx.moveTo(41, 32 + bob); ctx.lineTo(33, 14 + bob); ctx.lineTo(49, 22 + bob); ctx.lineTo(56, 15 + bob); ctx.lineTo(58, 30 + bob);
  ctx.closePath();
  fillInk(ctx, '#225e6e', 2.8);

  ctx.beginPath();
  ctx.ellipse(53, 30 + bob, 13, 10, 0.1, 0, Math.PI * 2);
  fillInk(ctx, vGrad(ctx, 20, 40, skinHi, skinMid), 3.4);
  // Gill slits & glowing ambush eyes
  if (!p.sleeping) {
    ctx.fillStyle = p.poised ? '#ff6b42' : '#fff066';
    ctx.beginPath(); ctx.arc(57, 28 + bob, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#090b12'; ctx.fillRect(57.2, 26.8 + bob, 1.2, 2.4);
  }

  // Barbed Iron Harpoon & Coiled Hemp Rope held by cocked arm!
  ctx.save();
  ctx.translate(52 + spearX, 50 + bob);
  ctx.rotate(spearRot);
  // Arm holding shaft
  ctx.strokeStyle = p.ink; ctx.lineWidth = 3.2;
  ctx.fillStyle = skinMid;
  ctx.beginPath(); ctx.roundRect(-8, -5, 16, 9, 4); ctx.fill(); ctx.stroke();
  // Wooden harpoon shaft
  ctx.strokeStyle = p.ink; ctx.lineWidth = 5.4;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(28, 0); ctx.stroke();
  ctx.strokeStyle = '#6e4d2e'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(28, 0); ctx.stroke();
  // Coiled rope ring near butt
  ctx.strokeStyle = '#c4a472'; ctx.lineWidth = 2.0;
  ctx.beginPath(); ctx.arc(-16, 4, 4.5, 0, Math.PI * 2); ctx.stroke();
  // Barbed iron harpoon spearhead
  ctx.strokeStyle = p.ink; ctx.lineWidth = 2.6;
  ctx.fillStyle = p.poised ? '#ffdf85' : '#c9d6e8';
  ctx.beginPath();
  ctx.moveTo(39, 0); ctx.lineTo(24, -7); ctx.lineTo(27, -2); ctx.lineTo(22, 0); ctx.lineTo(27, 2); ctx.lineTo(24, 7);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 13. BOĞULMUŞ ÇAN TAŞIYICI — Yosunlu cübbe + kocaman paslı bronz çan.
//     Çan çalarken (cast > 0) çanı yukarı kaldırıp iki yana savurur; vuruşta çanı sallar.
// ---------------------------------------------------------------------------------------------
function drawDrownedBellman(ctx: C, t: number, p: LegacyMonsterPose): void {
  const bob = p.sleeping ? 3 : Math.sin(t * 2.8) * 1.5;
  const stride = p.wp > 0 ? Math.sin(p.wp * Math.PI * 2) * 4 : 0;
  const cloakHi = p.echo ? '#6be4ff' : '#4a6e6b';
  const cloakDk = p.echo ? '#123845' : '#1b2b2c';

  // Bell swing state: lifting overhead & clanging side-to-side during cast (bell_ring), or heavy bash during atk!
  let bellLift = 0;
  let bellSwing = Math.sin(t * 3.8) * 0.12;
  let bellFwd = 0;
  if (p.cast > 0) {
    if (p.cast < 0.25) {
      bellLift = sm(p.cast / 0.25);
    } else if (p.cast < 0.80) {
      bellLift = 1;
      bellSwing = Math.sin(((p.cast - 0.25) / 0.55) * Math.PI * 4) * 0.58;
    } else {
      bellLift = 1 - sm((p.cast - 0.80) / 0.20);
    }
  } else if (p.atk > 0) {
    if (p.atk < 0.38) {
      const u = sm(p.atk / 0.38);
      bellFwd = -10 * u;
      bellLift = 0.45 * u;
      bellSwing = -0.55 * u;
    } else if (p.atk < 0.66) {
      const u = eo((p.atk - 0.38) / 0.28);
      bellFwd = -10 + u * 26;
      bellLift = 0.45 - u * 0.45;
      bellSwing = -0.55 + u * 1.15;
    } else {
      const u = sm((p.atk - 0.66) / 0.34);
      bellFwd = 16 * (1 - u);
      bellSwing = 0.60 * (1 - u);
    }
  }

  // Waterlogged boots
  ctx.fillStyle = '#182426';
  ctx.beginPath();
  ctx.roundRect(33 + stride * 0.4, 80, 11, 9, 3);
  ctx.roundRect(53 - stride * 0.4, 80, 11, 9, 3);
  ctx.fill(); ctx.stroke();

  // Tattered sea-moss cloak & hanging seaweed strands
  ctx.beginPath();
  ctx.moveTo(31, 35 + bob); ctx.lineTo(63, 35 + bob);
  ctx.lineTo(69, 82); ctx.lineTo(58, 77); ctx.lineTo(48, 84); ctx.lineTo(38, 78); ctx.lineTo(27, 83);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 35, 84, cloakHi, cloakDk), 3.6);

  // Barnacle & moss draping + rusty chain sash
  ctx.strokeStyle = '#5c4b32'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(34, 42 + bob); ctx.lineTo(61, 64 + bob); ctx.stroke();
  ctx.strokeStyle = p.ink;

  // Hunched hooded drowned skull cowl
  ctx.beginPath();
  ctx.moveTo(33, 36 + bob); ctx.quadraticCurveTo(36, 12 + bob, 49, 10 + bob);
  ctx.quadraticCurveTo(63, 14 + bob, 64, 36 + bob);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 10, 36, '#5c827c', cloakDk), 3.4);
  ctx.fillStyle = '#0c1417';
  ctx.beginPath(); ctx.ellipse(50, 27 + bob, 9, 8.5, 0, 0, Math.PI * 2); ctx.fill();
  if (!p.sleeping) {
    ctx.fillStyle = p.cast > 0 ? '#ffe078' : '#7ef4ff';
    ctx.beginPath(); ctx.arc(47, 26 + bob, 2.0, 0, Math.PI * 2); ctx.arc(54, 26 + bob, 2.0, 0, Math.PI * 2); ctx.fill();
  }

  // Raised arm + heavy corroded bronze bell on wooden yoke
  const pivotX = 72 + bellFwd - bellLift * 14;
  const pivotY = 48 + bob - bellLift * 28;
  ctx.strokeStyle = p.ink; ctx.lineWidth = 3.2;
  ctx.fillStyle = cloakHi;
  ctx.beginPath();
  ctx.moveTo(57, 44 + bob); ctx.lineTo(pivotX - 4, pivotY - 2); ctx.lineTo(pivotX - 7, pivotY + 6); ctx.lineTo(54, 52 + bob);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.translate(pivotX, pivotY);
  ctx.rotate(bellSwing);
  // Wooden cross-yoke
  ctx.fillStyle = '#593b21';
  ctx.beginPath(); ctx.roundRect(-9, -4, 18, 5, 2); ctx.fill(); ctx.stroke();
  // Flared corroded bronze dungeon bell
  ctx.beginPath();
  ctx.moveTo(-8, 1); ctx.quadraticCurveTo(-11, 16, -15, 24);
  ctx.lineTo(15, 24); ctx.quadraticCurveTo(11, 16, 8, 1);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 1, 24, '#bfa352', '#4c3f1c'), 3.2);
  // Verdigris green patina band
  ctx.fillStyle = '#4f9c82';
  ctx.fillRect(-10, 15, 20, 3.8);
  // Iron clapper swinging inside bell mouth!
  const clapperX = -Math.sin(bellSwing) * 8;
  ctx.fillStyle = '#252936';
  ctx.beginPath(); ctx.arc(clapperX, 25, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Sound wave arcs shooting right out of bell mouth during ring!
  if (p.cast > 0.22 && p.cast < 0.85) {
    ctx.strokeStyle = '#ffe285'; ctx.lineWidth = 2.0;
    const waveR = 7 + ((p.cast * 18) % 10);
    ctx.beginPath(); ctx.arc(0, 26, waveR, 0.25, Math.PI - 0.25); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 14. KÖZ BÖCEĞİ — Altı hareketli bacak, ayrık kabuk ve aradan parlayan kor, kıskaç çeneler.
//     Yürürken bacaklar oynar; vuruşta çeneyle kapar; ölümde ters dönüp bacaklarını kapatır.
// ---------------------------------------------------------------------------------------------
function drawEmberBeetle(ctx: C, t: number, p: LegacyMonsterPose): void {
  const soaked = p.soaked;
  const bob = p.sleeping ? 2 : Math.sin(t * 7.2) * 1.1;
  const walkCycle = p.wp > 0 ? p.wp * Math.PI * 4 : t * 2.2;
  const legAmp = p.wp > 0 ? 5.2 : (p.sleeping ? 0 : 1.0);

  // Arka ayaklarına çöker, kabuğu aralanıp közü parlar; sıçrayıp kıskacını kapatır, geri seker
  let jawOpen = 0.16;
  let bodyShift = 0;
  let hop = 0;
  let pitch = 0;
  let flare = 0;
  if (p.atk > 0) {
    if (p.atk < 0.36) {
      const u = sm(p.atk / 0.36);
      jawOpen = 0.16 + u * 0.74;
      bodyShift = -11 * u;
      hop = -3 * u;
      pitch = -0.30 * u;
      flare = u;
    } else if (p.atk < 0.56) {
      const u = eo((p.atk - 0.36) / 0.20);
      jawOpen = 0.90 - u * 0.92;
      bodyShift = -11 + u * 37;
      hop = -3 + Math.sin(u * Math.PI * 0.8) * 13;
      pitch = -0.30 + u * 0.46;
      flare = 1;
    } else {
      const u = sm((p.atk - 0.56) / 0.44);
      jawOpen = -0.02 + u * 0.18;
      bodyShift = 26 * (1 - u);
      hop = 7.6 * (1 - u) * (1 - u);
      pitch = 0.16 * (1 - u);
      flare = 1 - u;
    }
  }

  ctx.save();
  ctx.translate(44 + bodyShift, 86 + bob - hop);
  ctx.rotate(pitch);
  ctx.translate(-44, -86);

  // 6 Articulated Chitinous Legs (3 far-side + 3 near-side alternating gait!)
  const drawLeg = (bx: number, by: number, reachX: number, phase: number, dark: boolean) => {
    const step = Math.sin(walkCycle + phase) * legAmp;
    const lift = Math.max(0, Math.cos(walkCycle + phase)) * (p.wp > 0 ? 3.5 : 0);
    ctx.strokeStyle = p.ink; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + reachX * 0.55, by + 6 - lift); ctx.lineTo(bx + reachX + step, 87 - lift * 0.4); ctx.stroke();
    ctx.strokeStyle = dark ? '#261e24' : (soaked ? '#535b6b' : '#4a2b28'); ctx.lineWidth = 2.0;
    ctx.stroke();
  };
  // Far 3 legs
  drawLeg(35, 70, -10, 0, true);
  drawLeg(50, 71, -2, Math.PI, true);
  drawLeg(64, 70, 9, 0.4, true);

  // Glowing molten core visible through split dorsal wing-casings (cools to ash gray when soaked!)
  const emberPulse = soaked ? 0.2 : 0.8 + 0.2 * Math.sin(t * 8.5);
  ctx.fillStyle = soaked ? '#545c6b' : '#ff6f24';
  ctx.beginPath(); ctx.ellipse(47, 63 - flare * 3, 21, 14 + flare * 4, -0.06, 0, Math.PI * 2); ctx.fill();
  if (!soaked) {
    ctx.fillStyle = `rgba(255, 232, 118, ${emberPulse.toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(45, 59, 13, 6, -0.1, 0, Math.PI * 2); ctx.fill();
  }

  // Split obsidian elytra (upper & lower chitin shell plates framing glowing core slit!)
  ctx.strokeStyle = p.ink;
  const shellHi = p.echo ? '#7ef4ff' : (soaked ? '#687182' : '#4a2729');
  const shellDk = p.echo ? '#163c4d' : (soaked ? '#2b303b' : '#1b1218');
  // Üst kabuk boyun menteşesinden açılır
  ctx.save();
  ctx.translate(60, 50); ctx.rotate(flare * 0.42); ctx.translate(-60, -50);
  ctx.beginPath();
  ctx.moveTo(23, 64); ctx.quadraticCurveTo(32, 42, 60, 48); ctx.quadraticCurveTo(50, 56, 25, 66);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 42, 66, shellHi, shellDk), 3.2);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(25, 69); ctx.quadraticCurveTo(46, 61, 63, 60); ctx.quadraticCurveTo(55, 78, 28, 76);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 58, 78, shellHi, shellDk), 3.2);

  // Armored pronotum & head
  ctx.beginPath(); ctx.ellipse(66, 62, 11, 10, 0.15, 0, Math.PI * 2);
  fillInk(ctx, vGrad(ctx, 52, 72, shellHi, shellDk), 3.2);
  ctx.fillStyle = soaked ? '#9aa6ba' : '#fff078';
  ctx.beginPath(); ctx.arc(71, 59, 2.3, 0, Math.PI * 2); ctx.fill();

  // Snapping pincer mandibles!
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(75, 64 + side * 3);
    ctx.rotate(side * jawOpen);
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, side * 6, 13, side * 1); ctx.quadraticCurveTo(7, side * 1, 0, side * -2);
    ctx.closePath();
    fillInk(ctx, soaked ? '#808b9e' : '#ff993b', 2.4);
    ctx.restore();
  }

  // Near 3 legs
  drawLeg(32, 73, -12, Math.PI, false);
  drawLeg(48, 74, 0, 0, false);
  drawLeg(63, 73, 12, Math.PI + 0.4, false);

  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 15. AY KEŞİŞİ — Hilal asalı gümüş-lacivert keşiş.
//     Vuruş: hilal asası arkadan tam tur döner. Ay huzmesindeyken asası ve göz çizgisi parlar!
// ---------------------------------------------------------------------------------------------
function drawMoonMonk(ctx: C, t: number, p: LegacyMonsterPose): void {
  const bob = p.sleeping ? 3 : Math.sin(t * 3.2) * 1.6;
  const stride = p.wp > 0 ? Math.sin(p.wp * Math.PI * 2) * 4.5 : 0;
  const moonLit = p.inMoonbeam && !p.echo;
  const robeHi = p.echo ? '#7ef4ff' : (moonLit ? '#9cb2e8' : '#6f7fa8');
  const robeMid = p.echo ? '#2a7894' : '#35406b';
  const robeDk = p.echo ? '#103242' : '#1b203b';
  const crescentCol = moonLit ? '#fff7bd' : '#f2d98c';

  // Full 360-degree overhead crescent staff spin during attack!
  let staffAngle = 0.08 + Math.sin(t * 2.5) * 0.04;
  let staffX = 72;
  let staffY = 55 + bob;
  if (p.atk > 0) {
    if (p.atk < 0.30) {
      const u = sm(p.atk / 0.30);
      staffAngle = 0.08 - u * 1.15;
      staffX = 72 - u * 14;
      staffY = 55 + bob - u * 10;
    } else if (p.atk < 0.72) {
      const u = eo((p.atk - 0.30) / 0.42);
      staffAngle = -1.07 + u * (Math.PI * 2 + 1.45); // full sweeping 360° martial spin!
      staffX = 58 + Math.sin(u * Math.PI) * 20;
      staffY = 45 + bob + u * 10;
    } else {
      const u = sm((p.atk - 0.72) / 0.28);
      staffAngle = 0.38 * (1 - u) + 0.08 * u;
      staffX = 58 + u * 14;
      staffY = 55 + bob;
    }
  }

  // Soft lunar empowerment aura when standing inside a moonbeam!
  if (moonLit) {
    ctx.save();
    const mg = ctx.createRadialGradient(50, 48, 4, 50, 48, 38);
    mg.addColorStop(0, 'rgba(225, 240, 255, 0.42)');
    mg.addColorStop(0.6, 'rgba(160, 198, 255, 0.16)');
    mg.addColorStop(1, 'rgba(130, 175, 255, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(50, 48, 38, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // Cloth sandals
  ctx.fillStyle = '#202642';
  ctx.beginPath();
  ctx.roundRect(35 + stride * 0.4, 82, 10, 7, 3);
  ctx.roundRect(53 - stride * 0.4, 82, 10, 7, 3);
  ctx.fill(); ctx.stroke();

  // Flowing indigo-silver monastic robe + moon sash
  ctx.beginPath();
  ctx.moveTo(35, 36 + bob); ctx.lineTo(64, 36 + bob);
  ctx.lineTo(70, 84); ctx.lineTo(30, 84);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 36, 84, robeHi, robeDk), 3.4);

  // Silver vertical sash with crescent embroidery
  ctx.fillStyle = moonLit ? '#eef6ff' : '#c6d4f2';
  ctx.fillRect(46, 39 + bob, 8, 42);
  ctx.strokeStyle = robeDk; ctx.lineWidth = 1.4;
  ctx.strokeRect(46, 39 + bob, 8, 42);
  ctx.strokeStyle = p.ink;

  // Veiled lunar monk hood + calm serene face + glowing eye-line when moonlit!
  ctx.beginPath();
  ctx.arc(50, 25 + bob, 13, 0, Math.PI * 2);
  fillInk(ctx, vGrad(ctx, 12, 38, '#d4e0fa', robeMid), 3.4);
  // Cloth headband across eyes
  ctx.fillStyle = robeDk;
  ctx.fillRect(39, 21 + bob, 22, 7);
  // Luminous eye-line (gleams strongly inside a moonbeam!)
  if (!p.sleeping) {
    ctx.strokeStyle = moonLit ? '#ffffff' : '#ffe89c';
    ctx.lineWidth = moonLit ? 2.8 : 1.6;
    ctx.beginPath(); ctx.moveTo(43, 24.5 + bob); ctx.lineTo(57, 24.5 + bob); ctx.stroke();
    if (moonLit) {
      ctx.strokeStyle = 'rgba(255, 244, 175, 0.55)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(41, 24.5 + bob); ctx.lineTo(59, 24.5 + bob); ctx.stroke();
    }
  }
  ctx.strokeStyle = p.ink;

  // Crescent-Moon Staff
  ctx.save();
  ctx.translate(staffX, staffY);
  ctx.rotate(staffAngle);
  ctx.strokeStyle = p.ink; ctx.lineWidth = 6.0;
  ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, 31); ctx.stroke();
  ctx.strokeStyle = moonLit ? '#e4eeff' : '#9eb0db'; ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(0, 31); ctx.stroke();

  // Golden-silver lunar crescent blade at staff crown
  if (moonLit) {
    ctx.fillStyle = 'rgba(255, 246, 190, 0.45)';
    ctx.beginPath(); ctx.arc(0, -34, 15, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = p.ink; ctx.lineWidth = 2.6;
  ctx.fillStyle = crescentCol;
  ctx.beginPath();
  ctx.arc(0, -34, 11, 0.45, Math.PI * 1.55);
  ctx.quadraticCurveTo(-2, -34, 9.8, -29.2);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// BESPOKE DEATH ANIMATIONS (0..1) FOR ALL 6 LEGACY NORMAL BIOME MONSTERS
// ---------------------------------------------------------------------------------------------
export function drawLegacyNormalDeath(ctx: C, kind: EnemyKind, p: number, facing: 1 | -1): void {
  const INK = '#0a0b12';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (facing === -1) { ctx.translate(100, 0); ctx.scale(-1, 1); }
  const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
  ctx.globalAlpha = fade;

  if (kind === 'rune_golem') {
    // Rune light dies first (0..0.25), then individual basalt blocks fall one by one!
    const blocks: Array<{ x: number; y: number; w: number; h: number; delay: number; dx: number; rot: number }> = [
      { x: 39, y: 15, w: 22, h: 12, delay: 0.14, dx: -10, rot: -0.7 },
      { x: 31, y: 31, w: 38, h: 25, delay: 0.22, dx: 4, rot: 0.25 },
      { x: 18, y: 45, w: 15, h: 14, delay: 0.08, dx: -14, rot: -1.1 },
      { x: 67, y: 45, w: 15, h: 14, delay: 0.12, dx: 15, rot: 0.9 },
      { x: 35, y: 74, w: 14, h: 14, delay: 0.30, dx: -6, rot: -0.3 },
      { x: 52, y: 74, w: 14, h: 14, delay: 0.34, dx: 7, rot: 0.35 },
    ];
    for (const b of blocks) {
      const bp = Math.max(0, Math.min(1, (p - b.delay) / 0.45));
      const drop = bp * bp;
      const cy = b.y + b.h / 2 + (84 - (b.y + b.h / 2)) * drop;
      const cx = b.x + b.w / 2 + b.dx * drop;
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(b.rot * drop);
      ctx.fillStyle = '#4c5569'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
      ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h);
      if (p < 0.28) {
        ctx.fillStyle = `rgba(107, 228, 255, ${(1 - p / 0.28).toFixed(2)})`;
        ctx.fillRect(-4, -2, 8, 3);
      }
      ctx.restore();
    }
  } else if (kind === 'mirror_wraith') {
    // Cracks spiderweb across mirror (0..0.28), then shatters into raining silver glass shards!
    if (p < 0.26) {
      ctx.fillStyle = '#a8ccf0'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(50, 22); ctx.lineTo(66, 48); ctx.lineTo(50, 82); ctx.lineTo(34, 48); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8;
      const cp = p / 0.26;
      ctx.beginPath();
      ctx.moveTo(50, 48); ctx.lineTo(50 - 14 * cp, 38 - 10 * cp);
      ctx.moveTo(50, 48); ctx.lineTo(50 + 15 * cp, 42 - 6 * cp);
      ctx.moveTo(50, 48); ctx.lineTo(50 - 10 * cp, 68 + 8 * cp);
      ctx.moveTo(50, 48); ctx.lineTo(50 + 12 * cp, 64 + 10 * cp);
      ctx.stroke();
    } else {
      const sp = (p - 0.26) / 0.74;
      const shards = [[-16, -12, -1.6], [14, -15, 1.8], [-22, 4, -2.4], [20, 6, 2.2], [-8, -22, -1.1], [6, 12, 1.4], [0, -6, 0.9]];
      for (let i = 0; i < shards.length; i++) {
        const [vx, vy, vr] = shards[i];
        const sx = 50 + vx * sp * 1.4;
        const sy = Math.min(88, 48 + vy * sp + sp * sp * 46);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(vr * sp * 2.2);
        ctx.fillStyle = i % 2 === 0 ? '#eef7ff' : '#7ba6d9'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(-6, -3); ctx.lineTo(5, -6); ctx.lineTo(7, 5); ctx.lineTo(-4, 4); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }
  } else if (kind === 'cistern_stalker') {
    // Collapses & dissolves back into dark cistern water splash + sinking kelp
    const sink = sm(Math.min(1, p * 1.25));
    ctx.fillStyle = 'rgba(26, 94, 110, 0.65)';
    ctx.beginPath(); ctx.ellipse(50, 84, 16 + sink * 22, 6 + sink * 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.translate(50, 84); ctx.scale(1 + sink * 0.2, Math.max(0.08, 1 - sink * 0.92)); ctx.translate(-50, -84);
    ctx.fillStyle = '#256c78'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(50, 58, 18, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Water splash arcs
    ctx.strokeStyle = '#9ceeff'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(50 - sink * 18, 76 - Math.sin(sink * Math.PI) * 14, 3, 0, Math.PI * 2);
    ctx.arc(50 + sink * 18, 74 - Math.sin(sink * Math.PI) * 16, 3, 0, Math.PI * 2);
    ctx.stroke();
  } else if (kind === 'drowned_bellman') {
    // Cloak collapses downward while heavy bronze bell rolls off to the right!
    const fall = sm(Math.min(1, p * 1.35));
    ctx.save();
    ctx.translate(45, 86); ctx.scale(1 + fall * 0.25, Math.max(0.28, 1 - fall * 0.72)); ctx.translate(-45, -86);
    ctx.fillStyle = '#334d4c'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.roundRect(28, 36, 34, 48, 8); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Rolling bronze bell
    const bx = 66 + fall * 16;
    const by = 52 + fall * fall * 30;
    ctx.save();
    ctx.translate(bx, by); ctx.rotate(fall * 1.65);
    ctx.fillStyle = '#9e8642'; ctx.strokeStyle = INK; ctx.lineWidth = 3.0;
    ctx.beginPath(); ctx.moveTo(-7, -10); ctx.lineTo(-13, 12); ctx.lineTo(13, 12); ctx.lineTo(7, -10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (kind === 'ember_beetle') {
    // Flips upside-down onto shell with 6 legs curling inward as embers dim!
    const flip = sm(Math.min(1, p * 1.3));
    const lift = Math.sin(flip * Math.PI) * 16;
    ctx.save();
    ctx.translate(50, 74 - lift);
    ctx.rotate(flip * Math.PI);
    ctx.fillStyle = p < 0.4 ? '#8a3220' : '#332f36';
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // 6 legs curling inward as flip completes
    const curl = flip * 6;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.0;
    for (const lx of [-13, 0, 13]) {
      ctx.beginPath(); ctx.moveTo(lx, 8); ctx.quadraticCurveTo(lx * 1.1, 18 - curl, lx * 0.7, 22 - curl * 1.3); ctx.stroke();
    }
    ctx.restore();
  } else if (kind === 'moon_monk') {
    // Robe folds softly downward while crescent staff drops & clatters beside it
    const fold = sm(Math.min(1, p * 1.3));
    ctx.save();
    ctx.translate(48, 86); ctx.scale(1 + fold * 0.25, Math.max(0.22, 1 - fold * 0.78)); ctx.translate(-48, -86);
    ctx.fillStyle = '#4f5e8c'; ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.roundRect(30, 34, 36, 50, 10); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Fallen crescent staff
    ctx.save();
    ctx.translate(64 + fold * 8, 56 + fold * 28); ctx.rotate(fold * 1.48);
    ctx.strokeStyle = '#a8b8e0'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(0, 24); ctx.stroke();
    ctx.strokeStyle = '#ffe89c'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, -28, 9, 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawLegacyNormalRemnant(ctx: C, kind: EnemyKind, burned: boolean): void {
  if (kind === 'rune_golem') {
    ctx.fillStyle = burned ? '#2b2826' : '#4a5366';
    ctx.fillRect(-10, -2, 8, 6); ctx.fillRect(1, -1, 9, 6); ctx.fillRect(-5, 2, 7, 5);
  } else if (kind === 'mirror_wraith') {
    ctx.fillStyle = '#cbe4ff';
    ctx.beginPath(); ctx.moveTo(-10, 2); ctx.lineTo(-4, -2); ctx.lineTo(-2, 4); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(3, -1); ctx.lineTo(10, 2); ctx.lineTo(5, 5); ctx.closePath(); ctx.fill();
  } else if (kind === 'cistern_stalker') {
    ctx.fillStyle = 'rgba(26, 98, 114, 0.58)';
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#245243'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, 2); ctx.quadraticCurveTo(0, -2, 8, 3); ctx.stroke();
  } else if (kind === 'drowned_bellman') {
    ctx.fillStyle = '#7d6c37';
    ctx.beginPath(); ctx.ellipse(3, 2, 7, 5, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2b403f';
    ctx.beginPath(); ctx.ellipse(-6, 3, 7, 3.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'ember_beetle') {
    ctx.fillStyle = burned ? '#1f1c1c' : '#3a2224';
    ctx.beginPath(); ctx.ellipse(0, 2, 10, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'moon_monk') {
    ctx.fillStyle = '#3b466e';
    ctx.beginPath(); ctx.ellipse(-2, 2, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8d084'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(6, 1, 4.5, 0.4, Math.PI * 1.4); ctx.stroke();
  }
}
