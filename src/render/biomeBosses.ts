import { EnemyKind } from '../core/types';
import type { HeroAnimOptions, HeroVisualGear } from './art';

/**
 * 4 BİOM PATRONU — Ocak Ustası, Kendi Hatıran, Tutulmuş Rahibe, Sarnıç Anası
 *
 * 100×100 alan, ayaklar y=90, sağa bakar (yön çevirme dışarıda yapılır).
 * Her patronun kendi ayrıntılı çizimi, evre duruşu, 3 fazlı vuruşu, ölümü ve yerde kalan izi var.
 */
export interface BiomeBossPose {
  wp: number;
  atk: number;
  cast: number;
  sleeping: boolean;
  poised: boolean;
  soaked: boolean;
  bossPhase: 1 | 2 | 3;
  echo: boolean;
  ink: string;
  heroGear?: HeroVisualGear;
  drawHeroFn?: (ctx: CanvasRenderingContext2D, gear: HeroVisualGear, t: number, opts?: HeroAnimOptions) => void;
}

const BIOME_BOSS_KINDS = new Set<EnemyKind>([
  'forge_master',
  'memory_self',
  'eclipsed_priestess',
  'cistern_mother',
]);

export function isBiomeBoss(kind: EnemyKind): boolean {
  return BIOME_BOSS_KINDS.has(kind);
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

export function drawBiomeBoss(ctx: C, kind: EnemyKind, t: number, p: BiomeBossPose): void {
  ctx.strokeStyle = p.ink;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (kind === 'forge_master') drawForgeMaster(ctx, t, p);
  else if (kind === 'memory_self') drawMemorySelf(ctx, t, p);
  else if (kind === 'eclipsed_priestess') drawEclipsedPriestess(ctx, t, p);
  else if (kind === 'cistern_mother') drawCisternMother(ctx, t, p);
}

// ---------------------------------------------------------------------------------------------
// 7. OCAK USTASI (Kat 15 Patronu) — Geniş omuzlu demirci: deri önlük, kızgın çekiç, sırtında baca.
//    Vuruş: çekici sürükler, omuzdan savurur, değince kıvılcım saçılır. Suyla söndürülünce kararır.
// ---------------------------------------------------------------------------------------------
function drawForgeMaster(ctx: C, t: number, p: BiomeBossPose): void {
  const soaked = p.soaked && !p.echo;
  const bob = p.sleeping ? 2 : Math.sin(t * 2.6) * 1.4;
  const stride = p.wp > 0 ? Math.sin(p.wp * Math.PI * 2) * 4.5 : 0;

  // Quenched dark iron vs glowing hot forge iron
  const ironHi = p.echo ? '#7ef4ff' : (soaked ? '#48505e' : '#854534');
  const ironMid = p.echo ? '#2a7894' : (soaked ? '#2b303a' : '#4a241f');
  const ironDk = p.echo ? '#103242' : '#181418';
  const glowCol = soaked ? '#69788f' : '#ff9438';
  const coreCol = soaked ? '#9eb2c9' : '#ffe680';

  // 3-phase heavy hammer drag -> over-shoulder heave -> crushing forward smash -> recover!
  let hamRot = 0.25;
  let hamX = 72;
  let hamY = 56 + bob;
  let torsoLean = 0;
  let sparkBurst = 0;
  if (p.atk > 0) {
    if (p.atk < 0.36) {
      // Drag heavy hammer low & back behind shoulder
      const u = sm(p.atk / 0.36);
      hamRot = 0.25 - u * 1.85;
      hamX = 72 - u * 34;
      hamY = 56 + bob - u * 22;
      torsoLean = -0.14 * u;
    } else if (p.atk < 0.66) {
      // Swing over shoulder & slam forward into floor!
      const u = eo((p.atk - 0.36) / 0.30);
      hamRot = -1.60 + u * 3.15;
      hamX = 38 + u * 44;
      hamY = 34 + bob + u * 34;
      torsoLean = -0.14 + u * 0.32;
      if (u > 0.72) sparkBurst = (u - 0.72) / 0.28;
    } else {
      const u = sm((p.atk - 0.66) / 0.34);
      hamRot = 1.55 * (1 - u) + 0.25 * u;
      hamX = 82 * (1 - u) + 72 * u;
      hamY = (68 + bob) * (1 - u) + (56 + bob) * u;
      torsoLean = 0.18 * (1 - u);
    }
  }

  ctx.save();
  ctx.translate(50, 90); ctx.scale(1.13, 1.13); ctx.translate(-50, -90);

  // Heavy iron forge boots
  ctx.fillStyle = ironDk;
  ctx.beginPath();
  ctx.roundRect(27 + stride * 0.4, 77, 16, 13, 4);
  ctx.roundRect(56 - stride * 0.4, 77, 16, 13, 4);
  ctx.fill(); ctx.stroke();

  ctx.save();
  ctx.translate(50, 76); ctx.rotate(torsoLean); ctx.translate(-50, -76);

  // Twin Iron Chimneys mounted on his broad back (puffing orange embers, or gray steam when quenched!)
  for (const cx of [31, 69]) {
    ctx.beginPath();
    ctx.moveTo(cx - 5, 36 + bob); ctx.lineTo(cx - 4, 13 + bob); ctx.lineTo(cx + 4, 13 + bob); ctx.lineTo(cx + 5, 36 + bob);
    ctx.closePath();
    fillInk(ctx, vGrad(ctx, 13, 36, ironHi, ironDk), 2.8);
    ctx.fillStyle = ironDk; ctx.fillRect(cx - 6, 12 + bob, 12, 4);
    if (!p.sleeping && !p.echo) {
      const ph = (t * 1.1 + (cx > 50 ? 0.5 : 0)) % 1;
      ctx.fillStyle = soaked ? `rgba(195, 212, 228, ${(Math.sin(ph * Math.PI) * 0.65).toFixed(2)})` : `rgba(255, 162, 68, ${(Math.sin(ph * Math.PI) * 0.85).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(cx + Math.sin(t * 5 + cx) * 3, 10 + bob - ph * 14, soaked ? 3.5 + ph * 3 : 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Broad-shouldered blacksmith torso & heavy pauldrons
  ctx.beginPath();
  ctx.moveTo(20, 38 + bob); ctx.quadraticCurveTo(50, 26 + bob, 80, 38 + bob);
  ctx.lineTo(74, 78); ctx.lineTo(26, 78); ctx.closePath();
  fillInk(ctx, vGrad(ctx, 28, 78, ironHi, ironDk), 3.6);

  // Thick riveted brown leather blacksmith apron over front
  ctx.beginPath();
  ctx.moveTo(35, 42 + bob); ctx.lineTo(65, 42 + bob);
  ctx.lineTo(68, 82); ctx.lineTo(32, 82); ctx.closePath();
  fillInk(ctx, vGrad(ctx, 42, 82, '#7d4d2c', '#3d2213'), 3.0);
  // Leather shoulder straps & rivets
  ctx.strokeStyle = '#5c341a'; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.moveTo(39, 42 + bob); ctx.lineTo(35, 32 + bob); ctx.moveTo(61, 42 + bob); ctx.lineTo(65, 32 + bob); ctx.stroke();
  ctx.fillStyle = '#c9a66b';
  ctx.beginPath(); ctx.arc(39, 46 + bob, 1.8, 0, Math.PI * 2); ctx.arc(61, 46 + bob, 1.8, 0, Math.PI * 2); ctx.fill();
  // Furnace grate glowing on chest above apron
  if (!soaked) {
    ctx.fillStyle = glowCol;
    ctx.fillRect(42, 34 + bob, 16, 5);
  }
  ctx.strokeStyle = p.ink;

  // Heavy furnace-mask iron helm
  ctx.beginPath();
  ctx.roundRect(37, 15 + bob, 26, 22, 6);
  fillInk(ctx, vGrad(ctx, 15, 37, ironHi, ironMid), 3.4);
  ctx.fillStyle = '#0c0b10';
  ctx.fillRect(41, 22 + bob, 18, 6);
  if (!p.sleeping) {
    ctx.fillStyle = coreCol;
    ctx.fillRect(43, 23.5 + bob, 5, 3);
    ctx.fillRect(52, 23.5 + bob, 5, 3);
  }

  // Thick muscular forge arm connected directly to the massive glowing hammer!
  ctx.strokeStyle = p.ink; ctx.lineWidth = 3.4;
  ctx.fillStyle = ironMid;
  ctx.beginPath();
  ctx.moveTo(68, 42 + bob); ctx.lineTo(hamX + 3, hamY - 4); ctx.lineTo(hamX - 4, hamY + 5); ctx.lineTo(63, 52 + bob);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Giant Red-Hot (or Quenched) Forge Hammer
  ctx.save();
  ctx.translate(hamX, hamY);
  ctx.rotate(hamRot);
  // Reinforced iron-bound haft
  ctx.strokeStyle = p.ink; ctx.lineWidth = 7.4;
  ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -34); ctx.stroke();
  ctx.strokeStyle = '#694326'; ctx.lineWidth = 3.8;
  ctx.beginPath(); ctx.moveTo(0, 18); ctx.lineTo(0, -34); ctx.stroke();
  // Massive glowing anvil-hammer head
  ctx.strokeStyle = p.ink; ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.roundRect(-16, -46, 32, 17, 3);
  fillInk(ctx, vGrad(ctx, -46, -29, soaked ? '#5f697a' : '#ff8c38', soaked ? '#282d38' : '#8a1e14'), 3.2);
  if (!soaked) {
    ctx.fillStyle = '#ffe585';
    ctx.fillRect(-12, -41, 24, 4);
  }
  // Iron gauntlet gripping haft
  ctx.fillStyle = ironHi;
  ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();

  // Floor spark spray when hammer slams down!
  if (sparkBurst > 0.05 && !soaked) {
    ctx.fillStyle = '#ffe680';
    for (let k = -2; k <= 2; k++) {
      const sx = 76 + k * (7 + sparkBurst * 8);
      const sy = 86 - Math.abs(k) * 3 - sparkBurst * 8;
      ctx.fillRect(sx, sy, 2.8, 2.8);
    }
  }

  ctx.restore();
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 8. KENDİ HATIRAN (Kat 25 Son Patronu) — Oyuncunun gerçek kahramanının soluk, kenarları dalgalı yansıması!
//    drawHeroModular'ı oyuncunun aynı donanımıyla çağırır.
// ---------------------------------------------------------------------------------------------
function drawMemorySelf(ctx: C, t: number, p: BiomeBossPose): void {
  const waveX = Math.sin(t * 5.2) * 1.4;
  ctx.save();
  // Soft pale-cyan memory halo behind the mirror self
  const mg = ctx.createRadialGradient(50, 48, 4, 50, 52, 42);
  mg.addColorStop(0, 'rgba(176, 244, 255, 0.34)');
  mg.addColorStop(0.6, 'rgba(116, 198, 235, 0.14)');
  mg.addColorStop(1, 'rgba(90, 160, 210, 0)');
  ctx.fillStyle = mg;
  ctx.beginPath(); ctx.arc(50, 52, 42, 0, Math.PI * 2); ctx.fill();

  if (p.drawHeroFn && p.heroGear) {
    // Faint wavy ghost echo offset behind main reflection
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.translate(waveX * 2.0, -1);
    p.drawHeroFn(ctx, p.heroGear, t, {
      facing: 1,
      walkFrame: p.wp > 0 ? (p.wp < 0.5 ? 1 : 2) : 0,
      attackPhase: p.atk,
    });
    ctx.restore();

    // Main pale spectral reflection of the exact equipped Hero!
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.translate(waveX * 0.5, 0);
    p.drawHeroFn(ctx, p.heroGear, t, {
      facing: 1,
      walkFrame: p.wp > 0 ? (p.wp < 0.5 ? 1 : 2) : 0,
      attackPhase: p.atk,
    });
    ctx.restore();

    // Wavy translucent memory scan-lines shimmering across edges
    ctx.strokeStyle = 'rgba(205, 248, 255, 0.42)';
    ctx.lineWidth = 1.3;
    for (let i = 0; i < 4; i++) {
      const ly = 22 + i * 18 + Math.sin(t * 4 + i * 1.7) * 2.5;
      const sx = 24 + Math.sin(t * 6 + i * 2.3) * 4;
      ctx.beginPath(); ctx.moveTo(sx, ly); ctx.lineTo(sx + 52, ly); ctx.stroke();
    }
  } else {
    // Fallback if heroGear is unavailable (e.g. standalone preview)
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = '#9ceeff'; ctx.strokeStyle = p.ink; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.roundRect(35, 36, 30, 48, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(50, 24, 11, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 9. TUTULMUŞ RAHİBE (Kat 20 Patronu) — Yarısı altın yarısı siyah cübbe, baş arkasında dönen tutulma diski.
//    Evre 1 (Işık): kolları açık, altın ışıklı disk. Evre 2+ (Karanlık): disk kapanmış, cübbe kararmış.
// ---------------------------------------------------------------------------------------------
function drawEclipsedPriestess(ctx: C, t: number, p: BiomeBossPose): void {
  const isDarkPhase = p.bossPhase >= 2;
  const bob = p.sleeping ? 2 : Math.sin(t * 3.0) * 2.4;
  const diskRot = t * (isDarkPhase ? -0.9 : 0.75);
  // Kollar başın üstünde birleşir ve disk oraya çekilir (gather); gövdeyle öne savrulur, disk vurur (strike)
  let gather = 0, strike = 0;
  if (p.atk > 0) {
    if (p.atk < 0.36) gather = sm(p.atk / 0.36);
    else if (p.atk < 0.56) { const u = eo((p.atk - 0.36) / 0.20); gather = 1 - u; strike = u; }
    else if (p.atk < 0.66) strike = 1;
    else strike = 1 - sm((p.atk - 0.66) / 0.34);
  }

  ctx.save();
  ctx.translate(50, 90); ctx.scale(1.13, 1.13); ctx.rotate(strike * 0.20 - gather * 0.10); ctx.translate(-50, -90);
  ctx.translate(strike * 9 - gather * 4, bob - gather * 4);

  const drawDisk = () => {
  // Rotating Eclipse Halo Disk behind her head!
  ctx.save();
  ctx.translate(50 + strike * 42, 25 - gather * 13 + strike * 24);
  ctx.scale(1 + gather * 0.12 - strike * 0.16, 1 + gather * 0.12 - strike * 0.16);
  ctx.rotate(diskRot + strike * 5);
  // Outer lunar corona rays
  ctx.strokeStyle = isDarkPhase ? '#b878ff' : '#ffe285';
  ctx.lineWidth = 2.0;
  for (let r = 0; r < 8; r++) {
    const a = (r / 8) * Math.PI * 2;
    const len = isDarkPhase ? 19 : 23;
    ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14); ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len); ctx.stroke();
  }
  // Eclipse disk body: bright golden sun in Phase 1, fully eclipsed black disk with glowing rim in Phase 2!
  ctx.fillStyle = isDarkPhase ? '#0a0814' : '#ffe285';
  ctx.strokeStyle = isDarkPhase ? '#d49cff' : '#f2b84b';
  ctx.lineWidth = 2.8;
  ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (!isDarkPhase) {
    // Partial dark moon crescent sliding across golden sun
    ctx.fillStyle = '#120e21';
    ctx.beginPath(); ctx.arc(5, 0, 11.5, 0, Math.PI * 2); ctx.fill();
  } else {
    // Closed eclipse thin violet-gold diamond ring
    ctx.strokeStyle = '#ffe285'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  };
  if (strike <= 0) drawDisk();

  // Flowing Split Half-Gold / Half-Obsidian Vestments!
  ctx.strokeStyle = p.ink; ctx.lineWidth = 3.4;
  // Left half (Radiant Gold in Phase 1, muted tarnished gold in Phase 2)
  ctx.beginPath();
  ctx.moveTo(50, 35); ctx.lineTo(32, 38); ctx.quadraticCurveTo(25, 64, 24, 86);
  ctx.lineTo(50, 88); ctx.closePath();
  fillInk(ctx, vGrad(ctx, 35, 88, isDarkPhase ? '#756242' : '#f0cf75', isDarkPhase ? '#2b221a' : '#8f6928'), 3.2);

  // Right half (Obsidian Eclipse Black)
  ctx.beginPath();
  ctx.moveTo(50, 35); ctx.lineTo(68, 38); ctx.quadraticCurveTo(75, 64, 76, 86);
  ctx.lineTo(50, 88); ctx.closePath();
  fillInk(ctx, vGrad(ctx, 35, 88, isDarkPhase ? '#26173d' : '#32264d', '#0c0914'), 3.2);

  // Central golden seam embroidery
  ctx.strokeStyle = isDarkPhase ? '#b878ff' : '#ffe89c'; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.moveTo(50, 36); ctx.lineTo(50, 86); ctx.stroke();
  ctx.strokeStyle = p.ink;

  // Phase-distinctive Arms!
  // Phase 1: open wide welcoming lunar light; Phase 2: drawn inward guarding dark core; Attack: sweeps forward!
  const openSpread = isDarkPhase ? 0.25 : 1.0;
  const mixP = (a: number, up: number, out: number) => a + (up - a) * gather + (out - a) * strike;
  const lArmX = mixP(28 - openSpread * 12, 40, 70);
  const lArmY = mixP(50 - openSpread * 8, 16, 44);
  const rArmX = mixP(72 + openSpread * 12, 60, 86);
  const rArmY = mixP(50 - openSpread * 8, 16, 50);

  // Left gold-sleeved arm
  ctx.beginPath();
  ctx.moveTo(35, 42); ctx.lineTo(lArmX, lArmY); ctx.lineTo(lArmX + 4, lArmY + 8); ctx.lineTo(35, 52);
  ctx.closePath();
  fillInk(ctx, isDarkPhase ? '#5c4b35' : '#e6c165', 2.8);
  // Right dark-sleeved arm
  ctx.beginPath();
  ctx.moveTo(65, 42); ctx.lineTo(rArmX, rArmY); ctx.lineTo(rArmX - 4, rArmY + 8); ctx.lineTo(65, 52);
  ctx.closePath();
  fillInk(ctx, '#231838', 2.8);

  // Hands + glowing lunar orbs during cast/attack
  ctx.fillStyle = isDarkPhase ? '#d49cff' : '#fff2b0';
  ctx.beginPath(); ctx.arc(lArmX, lArmY + 3, 4.2, 0, Math.PI * 2); ctx.arc(rArmX, rArmY + 3, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  // Veiled Head & Crowned Split Mask
  ctx.beginPath();
  ctx.moveTo(38, 36); ctx.quadraticCurveTo(38, 15, 50, 12); ctx.quadraticCurveTo(62, 15, 62, 36);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 12, 36, isDarkPhase ? '#322052' : '#4a3a70', '#120c21'), 3.2);
  // Split gold / dark face mask
  ctx.fillStyle = isDarkPhase ? '#a69262' : '#f7e09c';
  ctx.beginPath(); ctx.arc(50, 26, 7.5, Math.PI * 0.5, Math.PI * 1.5); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#141024';
  ctx.beginPath(); ctx.arc(50, 26, 7.5, -Math.PI * 0.5, Math.PI * 0.5); ctx.closePath(); ctx.fill();
  if (!p.sleeping) {
    ctx.fillStyle = isDarkPhase ? '#e09cff' : '#fff6c2';
    ctx.beginPath(); ctx.arc(46.8, 25.5, 1.8, 0, Math.PI * 2); ctx.arc(53.2, 25.5, 1.8, 0, Math.PI * 2); ctx.fill();
  }
  // Savrulurken disk bedenin önündedir
  if (strike > 0) drawDisk();

  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// 10. SARNIÇ ANASI (Kat 10 Patronu) — Nautilus kabuk taçlı dev su anası.
//     Vuruş: iki ön dokunaç geriye toplanır, kamçı gibi iner. Yavru/büyüde gövdesi şişer.
// ---------------------------------------------------------------------------------------------
function drawCisternMother(ctx: C, t: number, p: BiomeBossPose): void {
  const bob = p.sleeping ? 2 : Math.sin(t * 2.8) * 2.2;
  // Body swells when spawning hatchlings or charging tidal surge!
  const swell = (p.cast > 0 ? Math.sin(p.cast * Math.PI) * 0.22 : 0) + (p.poised ? 0.14 + Math.sin(t * 9) * 0.05 : 0);

  // Two lead tentacles coil high back (0..0.38) then whip lash forward & down (0.38..0.68)!
  let whipCoil = 0; // -1 coiled back, +1 lashed forward
  if (p.atk > 0) {
    if (p.atk < 0.38) whipCoil = -sm(p.atk / 0.38);
    else if (p.atk < 0.66) whipCoil = -1 + eo((p.atk - 0.38) / 0.28) * 2.1;
    else whipCoil = 1.1 * (1 - sm((p.atk - 0.66) / 0.34));
  }

  ctx.save();
  ctx.translate(50, 90); ctx.scale(1.15, 1.15); ctx.translate(-50, -90);

  // Back 4 grounding tentacles undulating along floor
  for (const [bx, dir] of [[30, -1], [41, -0.5], [59, 0.5], [70, 1]] as const) {
    const sw = Math.sin(t * 3.8 + bx) * 5;
    ctx.strokeStyle = p.ink; ctx.lineWidth = 8.4;
    ctx.beginPath(); ctx.moveTo(bx, 68 + bob); ctx.quadraticCurveTo(bx + dir * 9 + sw, 78, bx + dir * 13 + sw * 0.6, 89); ctx.stroke();
    ctx.strokeStyle = '#25708a'; ctx.lineWidth = 4.4;
    ctx.stroke();
  }

  // Swelling bioluminescent abyssal mantle body!
  ctx.save();
  ctx.translate(50, 54 + bob);
  ctx.scale(1 + swell, 1 + swell * 0.72);
  ctx.translate(-50, -(54 + bob));

  // Sculpted Nautilus Shell Crown atop mantle
  ctx.strokeStyle = p.ink;
  ctx.beginPath();
  ctx.moveTo(26, 44 + bob); ctx.quadraticCurveTo(28, 16 + bob, 52, 14 + bob);
  ctx.quadraticCurveTo(76, 18 + bob, 74, 44 + bob);
  ctx.closePath();
  fillInk(ctx, vGrad(ctx, 14, 44, '#5fa3a8', '#1f4d5c'), 3.4);
  // Shell ridges
  ctx.strokeStyle = '#15323d'; ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(36, 40 + bob); ctx.quadraticCurveTo(40, 22 + bob, 50, 18 + bob);
  ctx.moveTo(64, 40 + bob); ctx.quadraticCurveTo(60, 22 + bob, 50, 18 + bob);
  ctx.stroke();
  ctx.strokeStyle = p.ink;

  // Main bulbous aquatic body
  const cg = ctx.createRadialGradient(46, 48 + bob, 5, 50, 56 + bob, 32);
  cg.addColorStop(0, swell > 0.08 ? '#a8f8ff' : '#6ce0f0');
  cg.addColorStop(0.55, '#256c85');
  cg.addColorStop(1, '#0e2838');
  ctx.beginPath(); ctx.ellipse(50, 56 + bob, 29, 23, 0, 0, Math.PI * 2);
  fillInk(ctx, cg, 3.6);

  // 3 glowing abyssal eyes
  if (!p.sleeping) {
    ctx.fillStyle = '#ffe588';
    for (const [ex, ey] of [[38, 52], [50, 48], [62, 52]]) {
      ctx.beginPath(); ctx.arc(ex, ey + bob, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0a0b12'; ctx.fillRect(ex - 0.6, ey - 1.5 + bob, 1.2, 3);
      ctx.fillStyle = '#ffe588';
    }
  }
  ctx.restore();

  // Two Primary Whipping Attack Tentacles (coil high back -> snap lash forward!)
  for (let i = 0; i < 2; i++) {
    const startX = i === 0 ? 64 : 58;
    const startY = (i === 0 ? 64 : 70) + bob;
    const tipX = whipCoil < 0
      ? startX - 24 * (-whipCoil)
      : startX + 16 + whipCoil * 22;
    const tipY = whipCoil < 0
      ? startY - 30 * (-whipCoil) - i * 5
      : startY + 12 + whipCoil * 8 - i * 4;
    const ctrlX = (startX + tipX) * 0.5 + (whipCoil < 0 ? 12 : 10);
    const ctrlY = (startY + tipY) * 0.5 - (whipCoil < 0 ? 16 : 14 * (1 - whipCoil * 0.5));
    ctx.strokeStyle = p.ink; ctx.lineWidth = 8.6;
    ctx.beginPath(); ctx.moveTo(startX, startY); ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY); ctx.stroke();
    ctx.strokeStyle = i === 0 ? '#5ad4e6' : '#3aa8bd'; ctx.lineWidth = 4.6;
    ctx.stroke();
    // Glowing sucker dots along whip
    ctx.fillStyle = '#c8fbff';
    ctx.beginPath(); ctx.arc(ctrlX, ctrlY, 2.0, 0, Math.PI * 2); ctx.arc(tipX, tipY, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------------------------
// BESPOKE DEATH ANIMATIONS FOR ALL 4 BIOME BOSSES
// ---------------------------------------------------------------------------------------------
export function drawBiomeBossDeath(
  ctx: C,
  kind: EnemyKind,
  p: number,
  facing: 1 | -1,
  heroGear?: HeroVisualGear,
  drawHeroFn?: (ctx: CanvasRenderingContext2D, gear: HeroVisualGear, t: number, opts?: HeroAnimOptions) => void
): void {
  const INK = '#0a0b12';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (facing === -1) { ctx.translate(100, 0); ctx.scale(-1, 1); }

  if (kind === 'forge_master') {
    // Drops to knees (0..0.40), molten metal cools & cracks (0.40..0.80), crumbles into blackened slag!
    const kneel = sm(Math.min(1, p / 0.42));
    const fade = p > 0.78 ? Math.max(0, 1 - (p - 0.78) / 0.22) : 1;
    ctx.globalAlpha = fade;
    ctx.save();
    ctx.translate(50, 88);
    ctx.scale(1 + kneel * 0.08, 1 - kneel * 0.38);
    ctx.translate(-50, -88);
    // Cooling dark body
    ctx.fillStyle = p < 0.35 ? '#6e3226' : '#2d313b';
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.roundRect(24, 34, 52, 52, 8); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(36, 16, 28, 20, 6); ctx.fill(); ctx.stroke();
    // Cracking cooling lines
    if (p > 0.32) {
      const cr = Math.min(1, (p - 0.32) / 0.40);
      ctx.strokeStyle = p < 0.62 ? '#ff8a3d' : '#0a0b12';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(48, 36); ctx.lineTo(42, 56); ctx.lineTo(54, 72);
      ctx.moveTo(50, 52); ctx.lineTo(66 * cr + 50 * (1 - cr), 62);
      ctx.stroke();
    }
    ctx.restore();
    // Dropped cooled forge hammer
    ctx.save();
    ctx.translate(72 + kneel * 8, 66 + kneel * 18); ctx.rotate(kneel * 1.4);
    ctx.fillStyle = '#383e4d'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.fillRect(-13, -8, 26, 14); ctx.strokeRect(-13, -8, 26, 14);
    ctx.restore();
  } else if (kind === 'memory_self') {
    // Pauses briefly looking at hero (0..0.28), then dissolves piece-by-piece into rising luminous memory motes!
    if (p < 0.65 && drawHeroFn && heroGear) {
      const vis = p < 0.28 ? 0.80 : Math.max(0, 0.80 * (1 - (p - 0.28) / 0.37));
      ctx.save();
      ctx.globalAlpha = vis;
      drawHeroFn(ctx, heroGear, 0, { facing: 1 });
      ctx.restore();
    }
    if (p > 0.20) {
      const mp = (p - 0.20) / 0.80;
      for (let i = 0; i < 16; i++) {
        const bx = 30 + (i % 4) * 13 + Math.sin(i * 2.1 + mp * 5) * 8;
        const by = 78 - Math.floor(i / 4) * 14 - mp * (36 + (i % 3) * 12);
        const a = Math.sin(Math.min(1, mp * 1.15) * Math.PI);
        ctx.globalAlpha = Math.max(0, a);
        ctx.fillStyle = i % 3 === 0 ? '#ffe89c' : '#9cf7ff';
        ctx.beginPath();
        ctx.moveTo(bx, by - 4); ctx.lineTo(bx + 3, by); ctx.lineTo(bx, by + 4); ctx.lineTo(bx - 3, by);
        ctx.closePath(); ctx.fill();
      }
    }
  } else if (kind === 'eclipsed_priestess') {
    // Eclipse disk fractures into gold & shadow halves that drift apart as vestments collapse!
    const sp = sm(Math.min(1, p * 1.25));
    const fade = Math.max(0, 1 - Math.max(0, (p - 0.55) / 0.45));
    ctx.globalAlpha = fade;
    // Collapsing robe
    ctx.save();
    ctx.translate(50, 88); ctx.scale(1 + sp * 0.3, Math.max(0.18, 1 - sp * 0.82)); ctx.translate(-50, -88);
    ctx.fillStyle = '#2b2042'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.roundRect(30, 36, 40, 50, 10); ctx.fill(); ctx.stroke();
    ctx.restore();
    // Splitting gold & black eclipse halves
    ctx.fillStyle = '#ffe285'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(46 - sp * 18, 26 + sp * 20, 13, Math.PI * 0.5, Math.PI * 1.5); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#140f24'; ctx.strokeStyle = '#c285ff';
    ctx.beginPath(); ctx.arc(54 + sp * 18, 26 + sp * 20, 13, -Math.PI * 0.5, Math.PI * 0.5); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'cistern_mother') {
    // Melts downward & spreads out into a wide shimmering pool of dark cistern water!
    const melt = sm(Math.min(1, p * 1.15));
    const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
    ctx.globalAlpha = fade;
    // Spreading water pool
    ctx.fillStyle = 'rgba(38, 132, 158, 0.72)';
    ctx.beginPath(); ctx.ellipse(50, 84, 18 + melt * 28, 6 + melt * 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9cf5ff'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(50, 84, 14 + melt * 26, 4 + melt * 6, 0, 0, Math.PI * 2); ctx.stroke();
    // Dissolving upper body
    if (melt < 0.88) {
      ctx.save();
      ctx.translate(50, 84); ctx.scale(1 + melt * 0.45, Math.max(0.05, 1 - melt * 1.05)); ctx.translate(-50, -84);
      ctx.fillStyle = '#2a7b94'; ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.ellipse(50, 56, 28, 24, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function drawBiomeBossRemnant(ctx: C, kind: EnemyKind, burned: boolean): void {
  if (kind === 'forge_master') {
    ctx.fillStyle = burned ? '#1a1818' : '#303440';
    ctx.beginPath(); ctx.ellipse(0, 2, 14, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#4f586b'; ctx.fillRect(-6, -2, 12, 6);
  } else if (kind === 'memory_self') {
    ctx.strokeStyle = 'rgba(156, 247, 255, 0.65)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 2, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 232, 156, 0.55)';
    ctx.beginPath(); ctx.arc(0, 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'eclipsed_priestess') {
    ctx.fillStyle = '#d9b559';
    ctx.beginPath(); ctx.arc(-4, 2, 6, Math.PI * 0.5, Math.PI * 1.5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1b142e';
    ctx.beginPath(); ctx.arc(4, 2, 6, -Math.PI * 0.5, Math.PI * 0.5); ctx.closePath(); ctx.fill();
  } else if (kind === 'cistern_mother') {
    ctx.fillStyle = 'rgba(34, 124, 150, 0.62)';
    ctx.beginPath(); ctx.ellipse(0, 2, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5fa3a8';
    ctx.beginPath(); ctx.arc(-5, 1, 4, 0, Math.PI); ctx.fill();
  }
}
