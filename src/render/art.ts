import { getItemMaterialSpec } from '../core/materials';
import { ChestTier, EnemyKind, ItemQuality, PotionBottleShape, PotionColorId, PotionEffectId, VisualStyleId } from '../core/types';

let sessionPotionShapes: Partial<Record<PotionColorId, PotionBottleShape>> = {};

export function setSessionPotionShapes(shapes: Partial<Record<PotionColorId, PotionBottleShape>> | undefined): void {
  sessionPotionShapes = shapes ? { ...shapes } : {};
}

function getPotionBottleShape(visual: VisualStyleId, fallback: PotionBottleShape): PotionBottleShape {
  if (visual.startsWith('potion_')) {
    const col = visual.slice(7) as PotionColorId;
    if (sessionPotionShapes[col]) return sessionPotionShapes[col]!;
  }
  return fallback;
}

export interface HeroVisualGear {
  head: VisualStyleId | null;
  body: VisualStyleId | null;
  boots: VisualStyleId | null;
  weapon: VisualStyleId | null;
  weaponGrip?: '1h' | '2h';
  weaponWeight?: number;
  headQuality?: ItemQuality;
  bodyQuality?: ItemQuality;
  bootsQuality?: ItemQuality;
  weaponQuality?: ItemQuality;
}

export function defaultVisualWeaponWeight(weapon: VisualStyleId | null | undefined): number {
  if (!weapon) return 4;
  switch (weapon) {
    case 'runeblade': return 4;
    case 'sword_curved': return 5;
    case 'greatsword': return 7;
    case 'sword_special': return 8;
    case 'spear': return 3;
    case 'trident': return 4;
    case 'halberd': return 5;
    case 'dragon_lance': return 6;
    case 'axe': return 6;
    case 'cleaver_axe': return 7;
    case 'battleaxe_double': return 10;
    case 'executioner_axe': return 12;
    case 'mace': return 5;
    case 'spiked_maul': return 8;
    case 'flail': return 7;
    case 'warhammer': return 10;
    case 'dagger': return 2;
    case 'dagger_stiletto': return 3;
    case 'dagger_assassin': return 4;
    case 'dagger_kris': return 5;
    case 'fist_knuckle': return 4;
    case 'fist_claw': return 8;
    case 'fist_cestus': return 7;
    case 'fist_titan': return 9;
    case 'bow':
    case 'bone_bow': return 3;
    case 'longbow': return 4;
    case 'crossbow': return 5;
    default: return 4;
  }
}

function fillGradRect(
  ctx: CanvasRenderingContext2D,
  x: number, y: number, w: number, h: number,
  c1: string, c2: string, r = 0
): void {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.beginPath();
  if (r > 0) ctx.roundRect(x, y, w, h, r);
  else ctx.rect(x, y, w, h);
  ctx.fill();
}

// Reusable transparent offscreen canvas so hit-flash ONLY illuminates the exact character silhouette (never a white square!)
let flashBuf: HTMLCanvasElement | null = null;
let flashCtx: CanvasRenderingContext2D | null = null;

function drawWithSilhouetteFlash(
  destCtx: CanvasRenderingContext2D,
  drawFn: (c: CanvasRenderingContext2D) => void,
  alpha = 0.78
): void {
  if (!flashBuf) {
    flashBuf = document.createElement('canvas');
    flashBuf.width = 140;
    flashBuf.height = 140;
    flashCtx = flashBuf.getContext('2d');
  }
  if (!flashCtx || !flashBuf) {
    drawFn(destCtx);
    return;
  }
  flashCtx.clearRect(0, 0, 140, 140);
  flashCtx.save();
  flashCtx.translate(20, 20);
  drawFn(flashCtx);
  flashCtx.globalCompositeOperation = 'source-atop';
  flashCtx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
  flashCtx.fillRect(-20, -20, 140, 140);
  flashCtx.restore();

  destCtx.drawImage(flashBuf, -20, -20);
}

export interface HeroAnimOptions {
  flash?: boolean;
  invisible?: boolean;
  facing?: 1 | -1;
  walkFrame?: 0 | 1 | 2;
  attackPhase?: number; // 0 = idle, 0..1 = windup -> slash -> recover
  spearThrust?: { phase: number; dx: number; dy: number }; // Realistic horizontal spear thrust -> strike -> return!
  interactPhase?: number; // 0..1 = reach/drink/cast bob
  chestOpenPhase?: number; // 0..1 = stationary body, both hands reach & lift chest lid!
  searchPhase?: number; // 0..1 = magnifying glass sweep search animation!
  bowPhase?: number; // 0..1 = draw bowstring back -> release arrow!
}

/**
 * High-craft 3/4 front-facing heroic illustrated modular hero in normalized 100x100 space.
 * Faces left (-1) or right (+1) while keeping full front face & modular gear clearly visible!
 * Feet stay planted at y = 90 when standing; animate cleanly through 3-frame stride when walking.
 */
export function drawHeroModular(
  ctx: CanvasRenderingContext2D,
  gear: HeroVisualGear,
  t: number,
  opts?: HeroAnimOptions
): void {
  if (opts?.flash) {
    drawWithSilhouetteFlash(ctx, (c) => drawHeroModular(c, gear, t, { ...opts, flash: false }), 0.72);
    return;
  }
  const facing = opts?.facing ?? 1;
  const walkFrame = opts?.walkFrame ?? 0;
  const atk = opts?.attackPhase ?? 0;
  const inter = opts?.interactPhase ?? 0;
  const chestP = opts?.chestOpenPhase ?? 0;
  const searchP = opts?.searchPhase ?? 0;
  const bowP = opts?.bowPhase ?? 0;

  const isWalking = walkFrame !== 0;
  const strideBounce = walkFrame === 1 ? -2.2 : walkFrame === 2 ? -1.4 : 0;
  const interDip = inter > 0 ? -Math.sin(inter * Math.PI) * 3.5 : 0;
  // Keep body completely steady during chest opening (hands do the animation!)
  const br = chestP > 0 ? 0 : (isWalking ? strideBounce : (Math.sin(t * 3.4) * 1.0 + interDip));

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (opts?.invisible) {
    ctx.globalAlpha = 0.48 + 0.14 * Math.sin(t * 7);
  }

  // Orient 3/4 front-facing stance toward left (-1) or right (+1)
  if (facing === -1) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }

  // Ground contact shadow directly under boots (y = 91)
  const sh = ctx.createRadialGradient(50, 91, 4, 50, 91, isWalking ? 25 : 28);
  sh.addColorStop(0, 'rgba(3, 4, 10, 0.72)');
  sh.addColorStop(1, 'rgba(3, 4, 10, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(50, 91, isWalking ? 25 : 28, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const INK = '#0a0b12';
  const body = gear.body ?? 'tunic';
  const head = gear.head ?? 'hood';
  const boots = gear.boots ?? 'leather';
  const weapon = gear.weapon ?? 'runeblade';
  const isRangedVisual = weapon === 'bow' || weapon === 'bone_bow' || weapon === 'longbow' || weapon === 'crossbow';
  const isSpearVisual = weapon === 'spear' || weapon === 'trident' || weapon === 'halberd' || weapon === 'dragon_lance';
  const isSwordVisual = weapon === 'runeblade' || weapon === 'sword_curved' || weapon === 'greatsword' || weapon === 'sword_special';
  const isDaggerVisual = weapon === 'dagger' || weapon === 'dagger_stiletto' || weapon === 'dagger_assassin' || weapon === 'dagger_kris';
  const isFistVisual = weapon === 'fist_knuckle' || weapon === 'fist_claw' || weapon === 'fist_cestus' || weapon === 'fist_titan';
  const isBluntVisual = weapon === 'mace' || weapon === 'flail' || weapon === 'warhammer' || weapon === 'spiked_maul';
  const effWeight = gear.weaponWeight ?? defaultVisualWeaponWeight(weapon);
  // Universal rule: >= 8 weight melee (Spears >= 4 weight) => Two-Handed ('2h') Horizontal Chest-Cradle Stance!
  const isHeavy2H = gear.weapon !== null && !isRangedVisual && (
    gear.weaponGrip === '2h' ||
    (gear.weaponGrip === undefined && (isSpearVisual ? effWeight >= 4 : effWeight >= 8))
  );
  // Physical weapon visual scale grows smoothly with weight (bold, readable silhouette!)
  const wScale = Math.max(0.88, Math.min(1.30, 0.86 + effWeight * 0.038));
  const spPhase = opts?.spearThrust?.phase ?? 0;

  // Coiled vertical dip during Heavy 2H windup for realistic body-weight transfer!
  const heavyCoilY = (isHeavy2H && atk > 0 && chestP <= 0)
    ? (atk < 0.38 ? Math.sin((atk / 0.38) * Math.PI * 0.5) * 2.8 : atk < 0.68 ? (1 - (atk - 0.38) / 0.30) * 2.8 : 0)
    : 0;

  // Full-body natural weight transfer for each attack style (2H Overhead Smash / 2H Wide Cleave / 2H Spear Thrust / 1H)!
  const leanAngle = chestP > 0
    ? 0
    : spPhase > 0
      ? (spPhase < 0.28
        ? -(spPhase / 0.28) * (isHeavy2H ? 0.12 : 0.07)
        : spPhase < 0.56
          ? -(isHeavy2H ? 0.12 : 0.07) + ((spPhase - 0.28) / 0.28) * (isHeavy2H ? 0.27 : 0.18)
          : (isHeavy2H ? 0.15 : 0.11) * (1 - (spPhase - 0.56) / 0.44))
      : atk > 0
        ? (isHeavy2H
          ? (atk < 0.36
            ? -(atk / 0.36) * 0.16
            : atk < 0.66
              ? -0.16 + ((atk - 0.36) / 0.30) * 0.36
              : 0.20 * (1 - (atk - 0.66) / 0.34))
          : (atk < 0.34
            ? -(atk / 0.34) * (isBluntVisual ? 0.11 : 0.08)
            : atk < 0.68
              ? -(isBluntVisual ? 0.11 : 0.08) + ((atk - 0.34) / 0.34) * (isBluntVisual ? 0.25 : 0.20)
              : (isBluntVisual ? 0.14 : 0.12) * (1 - (atk - 0.68) / 0.32)))
        : (isWalking ? (isHeavy2H ? 0.055 : 0.045) : 0);

  // 1. Back cloak layer (billows dramatically during heavy 2H follow-through!)
  const cloakSway = isWalking ? -4 : ((atk > 0.35 || (spPhase > 0.28 && spPhase < 0.65)) ? (isHeavy2H ? -8 : -5) : (atk > 0 && isHeavy2H ? 3 : 0));
  const bMat = getItemMaterialSpec(undefined, gear.bodyQuality ?? -1);
  const hMat = getItemMaterialSpec(undefined, gear.headQuality ?? -1);
  const btMat = getItemMaterialSpec(undefined, gear.bootsQuality ?? -1);
  const wMat = getItemMaterialSpec(undefined, gear.weaponQuality ?? -1);

  const cloakMap: Record<string, [string, string]> = {
    tunic: ['#1e5e52', '#0f302c'],
    body_chain: ['#4f4236', '#261e18'],
    body_scale: ['#1d6b66', '#0e3636'],
    plate: ['#2d4e8a', '#17284a'],
    body_bastion: ['#941c34', '#470c19'],
    body_star: ['#222466', '#0d0e33'],
    robe: ['#a61c34', '#4f0d19'],
    shadow: ['#2a1f45', '#100a1f'],
    body_day: ['#ede3c7', '#b59a60'],
  };
  const [ck1, ck2] = cloakMap[body] ?? cloakMap.tunic;
  const ckGrad = ctx.createLinearGradient(50, 42, 50, 86);
  ckGrad.addColorStop(0, ck1);
  ckGrad.addColorStop(1, ck2);
  ctx.fillStyle = ckGrad;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(27, 46 + br);
  ctx.quadraticCurveTo(19 + cloakSway, 68, 22 + cloakSway, 85);
  ctx.quadraticCurveTo(50, 81, 76, 85);
  ctx.quadraticCurveTo(80, 68, 73, 46 + br);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 2. Planted / Striding Boots (3-frame walk cycle! Stationary = planted flat at y=90)
  const bootPalette: Record<string, { top: string; bot: string; cuff: string; trim: string }> = {
    leather: { top: '#8c5630', bot: '#4a2a14', cuff: '#b87a49', trim: '#e0a943' },
    boots_chain: { top: btMat.mid, bot: btMat.dk, cuff: btMat.hi, trim: '#6e4222' },
    boots_scale: { top: btMat.hi, bot: '#1a4f4d', cuff: '#3bc4b4', trim: btMat.trim },
    steel: { top: btMat.hi, bot: btMat.dk, cuff: btMat.edge, trim: btMat.trim },
    boots_bastion: { top: btMat.edge, bot: btMat.dk, cuff: '#c92a48', trim: '#ffd666' },
    boots_star: { top: '#3c398f', bot: '#18154a', cuff: '#6962d6', trim: '#ffe078' },
    crimson: { top: '#c92a45', bot: '#631020', cuff: '#f05d73', trim: '#ffd666' },
    rune: { top: '#32294d', bot: '#140f24', cuff: '#60518c', trim: '#8ef5ff' },
    boots_day: { top: '#f5efe0', bot: '#b8a274', cuff: '#ffe078', trim: '#ffae33' },
  };
  const bs = bootPalette[boots] ?? bootPalette.leather;
  const leftOffX = walkFrame === 1 ? -4 : walkFrame === 2 ? 4 : 0;
  const leftOffY = walkFrame === 1 ? -4.5 : 0;
  const rightOffX = walkFrame === 1 ? 4 : walkFrame === 2 ? -3 : 0;
  const rightOffY = walkFrame === 2 ? -4.5 : 0;

  const drawBoot = (bx: number, by: number, flip: boolean) => {
    ctx.save();
    ctx.translate(bx, by);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    const bgGrad = ctx.createLinearGradient(0, 74, 0, 91);
    bgGrad.addColorStop(0, bs.top);
    bgGrad.addColorStop(1, bs.bot);
    ctx.fillStyle = bgGrad;
    ctx.beginPath();
    if (!flip) {
      ctx.moveTo(2, 74); ctx.lineTo(15, 74); ctx.lineTo(16, 90);
      ctx.lineTo(-1, 90); ctx.quadraticCurveTo(-2, 85, 2, 83);
    } else {
      ctx.moveTo(1, 74); ctx.lineTo(14, 74); ctx.lineTo(14, 83);
      ctx.quadraticCurveTo(20, 85, 19, 90); ctx.lineTo(0, 90);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = bs.cuff;
    ctx.fillRect(2, 75, 12, 3.5);
    ctx.fillStyle = bs.trim;
    ctx.fillRect(6, 81, 4, 3);
    ctx.restore();
  };
  drawBoot(31 + leftOffX, leftOffY, false);
  drawBoot(54 + rightOffX, rightOffY, true);

  // Subtle torso/head pivot for dynamic walk/attack posture (includes coiled dip on Heavy 2H!)
  ctx.save();
  ctx.translate(50, 76 + heavyCoilY);
  ctx.rotate(leanAngle);
  ctx.translate(-50, -76);

  // 3. Body Armor / Robe (2 Metal Warrior sets + 5 Original Theme sets!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  if (body === 'body_chain') {
    // Savaşçı Zincir Zırhı (7-tier material chain!)
    fillGradRect(ctx, 30, 44 + br, 40, 33, bMat.hi, bMat.dk, 8);
    ctx.stroke();
    // Interlocking chainmail link rings pattern
    ctx.fillStyle = bMat.dk;
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        ctx.fillRect(35 + col * 6 + (row % 2) * 3, 48 + row * 5 + br, 3, 2);
      }
    }
    // Cross-chest warrior leather belt & buckle
    ctx.fillStyle = '#5c361a'; ctx.fillRect(31, 66 + br, 38, 6);
    ctx.fillStyle = bMat.trim; ctx.fillRect(46, 65 + br, 8, 8);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    fillGradRect(ctx, 23, 43 + br, 14, 15, bMat.hi, bMat.mid, 6); ctx.stroke();
    fillGradRect(ctx, 63, 43 + br, 14, 15, bMat.hi, bMat.mid, 6); ctx.stroke();
  } else if (body === 'body_scale') {
    // Pullu Öncü Brigandin (Hafif Set 2 · Yüksek Kaliteli Yük · 7-tier metal scales + zümrüt-turkuaz astar!)
    fillGradRect(ctx, 30, 44 + br, 40, 33, bMat.hi, bMat.dk, 8);
    ctx.stroke();
    // Overlapping arched metal dragon-scales pattern
    ctx.strokeStyle = bMat.dk; ctx.lineWidth = 1.8;
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 4; col++) {
        const sx = 36 + col * 8 + (row % 2) * 4;
        const sy = 49 + row * 6 + br;
        ctx.fillStyle = row === 0 ? bMat.edge : bMat.mid;
        ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, Math.PI); ctx.fill(); ctx.stroke();
      }
    }
    // Emerald-teal ranger sash + diagonal strap + gold clasp
    ctx.fillStyle = '#25877d'; ctx.fillRect(31, 66 + br, 38, 6);
    ctx.fillStyle = '#5ef2df'; ctx.fillRect(33, 66 + br, 34, 1.8);
    ctx.fillStyle = bMat.trim; ctx.fillRect(46, 65 + br, 8, 8);
    // Sleek overlapping leaf-scale pauldrons!
    ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
    fillGradRect(ctx, 22, 43 + br, 14, 14, bMat.edge, bMat.mid, 6); ctx.stroke();
    fillGradRect(ctx, 64, 43 + br, 14, 14, bMat.edge, bMat.mid, 6); ctx.stroke();
    ctx.fillStyle = '#25877d'; ctx.fillRect(24, 52 + br, 10, 3); ctx.fillRect(66, 52 + br, 10, 3);
  } else if (body === 'body_bastion') {
    // Kale Muhafızı Burç Zırhı (Ağır Set 2 · En Yüksek Kaliteli Yük · 7-tier heavy fortress plate + kraliyet kızılı tabard!)
    fillGradRect(ctx, 28, 43 + br, 44, 35, bMat.hi, bMat.dk, 7);
    ctx.stroke();
    // Layered fortress chest ribs & bevel highlights
    ctx.fillStyle = bMat.edge; ctx.fillRect(33, 46 + br, 34, 4.5);
    ctx.fillStyle = bMat.dk; ctx.fillRect(33, 56 + br, 34, 3);
    // Royal crimson battle-tabard strip down center + golden bastion shield crest
    ctx.fillStyle = '#a81c38'; ctx.fillRect(43, 50 + br, 14, 27);
    ctx.fillStyle = '#ffd666';
    ctx.beginPath();
    ctx.moveTo(50, 51 + br); ctx.lineTo(56, 55 + br); ctx.lineTo(54, 62 + br); ctx.lineTo(50, 65 + br); ctx.lineTo(46, 62 + br); ctx.lineTo(44, 55 + br);
    ctx.closePath(); ctx.fill();
    // Thick riveted fortress belt
    ctx.fillStyle = '#3b1520'; ctx.fillRect(29, 67 + br, 42, 6.5);
    ctx.fillStyle = '#ffd666'; ctx.fillRect(45, 66 + br, 10, 8.5);
    // Colossal flared fortress pauldrons with spiked gold rim!
    ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
    fillGradRect(ctx, 19, 40 + br, 17, 19, bMat.edge, bMat.dk, 6); ctx.stroke();
    fillGradRect(ctx, 64, 40 + br, 17, 19, bMat.edge, bMat.dk, 6); ctx.stroke();
    ctx.fillStyle = '#ffd666'; ctx.fillRect(21, 42 + br, 13, 3); ctx.fillRect(66, 42 + br, 13, 3);
  } else if (body === 'plate') {
    // Şövalye Plaka Zırhı (7-tier material chain!)
    fillGradRect(ctx, 30, 44 + br, 40, 33, bMat.hi, bMat.dk, 8);
    ctx.stroke();
    ctx.fillStyle = bMat.edge;
    ctx.fillRect(36, 47 + br, 28, 4);
    ctx.fillStyle = bMat.trim;
    ctx.beginPath();
    ctx.moveTo(50, 50 + br); ctx.lineTo(56, 56 + br); ctx.lineTo(50, 62 + br); ctx.lineTo(44, 56 + br);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2d4e8a'; ctx.fillRect(32, 68 + br, 36, 6);
    ctx.fillStyle = bMat.trim; ctx.fillRect(46, 67 + br, 8, 8);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
    fillGradRect(ctx, 22, 42 + br, 15, 16, bMat.hi, bMat.dk, 7); ctx.stroke();
    fillGradRect(ctx, 63, 42 + br, 15, 16, bMat.hi, bMat.dk, 7); ctx.stroke();
  } else if (body === 'body_star') {
    // Yıldız Seti — Cosmic Midnight-Indigo Astral Cloak with Golden Constellations!
    const sg = ctx.createLinearGradient(50, 44, 50, 82);
    sg.addColorStop(0, '#433ca8'); sg.addColorStop(0.6, '#221d66'); sg.addColorStop(1, '#110d3b');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(30, 45 + br); ctx.lineTo(70, 45 + br);
    ctx.lineTo(74, 81); ctx.lineTo(26, 81);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Golden celestial sash & glowing star speckles
    ctx.fillStyle = '#ffe078';
    ctx.fillRect(31, 66 + br, 38, 4.5);
    ctx.beginPath();
    ctx.arc(50, 56 + br, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#221d66'; ctx.beginPath(); ctx.arc(52, 55 + br, 3.3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff5bd';
    ctx.fillRect(38, 52 + br, 2.5, 2.5); ctx.fillRect(60, 58 + br, 2.5, 2.5); ctx.fillRect(41, 74 + br, 2.5, 2.5); ctx.fillRect(58, 73 + br, 2.5, 2.5);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    fillGradRect(ctx, 24, 44 + br, 13, 14, '#5e57cc', '#221d66', 6); ctx.stroke();
    fillGradRect(ctx, 63, 44 + br, 13, 14, '#5e57cc', '#221d66', 6); ctx.stroke();
  } else if (body === 'robe') {
    // Kızıl Cübbe Seti — Ornate Scarlet Ceremonial Robe with Gold Filigree!
    const rg = ctx.createLinearGradient(50, 44, 50, 82);
    rg.addColorStop(0, '#e33952'); rg.addColorStop(1, '#751222');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(31, 45 + br); ctx.lineTo(69, 45 + br);
    ctx.lineTo(73, 81); ctx.lineTo(27, 81);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2be54'; ctx.fillRect(45, 46 + br, 10, 34);
    ctx.fillStyle = '#5c1421'; ctx.fillRect(47.5, 48 + br, 5, 30);
    ctx.fillStyle = '#ffe082'; ctx.beginPath(); ctx.arc(50, 55 + br, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    fillGradRect(ctx, 24, 44 + br, 13, 14, '#f0566b', '#8f1b2e', 6); ctx.stroke();
    fillGradRect(ctx, 63, 44 + br, 13, 14, '#f0566b', '#8f1b2e', 6); ctx.stroke();
  } else if (body === 'shadow') {
    // Gece Seti — Sleek Dark Obsidian-Violet Assassin Armor with Pale Moon-Silver Accents!
    fillGradRect(ctx, 30, 44 + br, 40, 33, '#3c2e5c', '#140e24', 8);
    ctx.stroke();
    ctx.fillStyle = '#5c4987'; ctx.fillRect(34, 47 + br, 32, 6);
    ctx.fillStyle = '#a8e8ff';
    ctx.beginPath();
    ctx.moveTo(50, 52 + br); ctx.lineTo(55, 58 + br); ctx.lineTo(50, 64 + br); ctx.lineTo(45, 58 + br);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#120d1f'; ctx.fillRect(31, 67 + br, 38, 6);
    ctx.fillStyle = '#8ef5ff'; ctx.fillRect(47, 68 + br, 6, 4);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
    fillGradRect(ctx, 23, 43 + br, 14, 15, '#52407a', '#1b142e', 6); ctx.stroke();
    fillGradRect(ctx, 63, 43 + br, 14, 15, '#52407a', '#1b142e', 6); ctx.stroke();
  } else if (body === 'body_day') {
    // Gündüz Seti — Radiant Alabaster-Ivory & Sun-Gold Dawn Coat with Sunburst Emblem!
    fillGradRect(ctx, 30, 44 + br, 40, 34, '#fffaf0', '#ccb991', 8);
    ctx.stroke();
    // Burnished gold shoulder yoke & vertical dawn trim
    ctx.fillStyle = '#f2be54';
    ctx.fillRect(33, 45 + br, 34, 5);
    ctx.fillRect(31, 67 + br, 38, 5);
    // Sunburst chest emblem
    ctx.fillStyle = '#ff9e2c';
    ctx.beginPath(); ctx.arc(50, 57 + br, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff5bd';
    ctx.beginPath(); ctx.arc(50, 57 + br, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
    fillGradRect(ctx, 22, 42 + br, 15, 16, '#ffe585', '#b88224', 7); ctx.stroke();
    fillGradRect(ctx, 63, 42 + br, 15, 16, '#ffe585', '#b88224', 7); ctx.stroke();
  } else {
    // Gezgin Seti — Forest-Teal Ranger Tunic (default)
    fillGradRect(ctx, 31, 44 + br, 38, 33, '#478f75', '#224a3e', 8);
    ctx.stroke();
    ctx.strokeStyle = '#6e4120'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(35, 46 + br); ctx.lineTo(64, 72 + br); ctx.stroke();
    ctx.fillStyle = '#3b2415'; ctx.fillRect(32, 66 + br, 36, 6);
    ctx.fillStyle = '#f2be54'; ctx.fillRect(46, 65 + br, 8, 8);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    fillGradRect(ctx, 25, 44 + br, 12, 13, '#8c5a32', '#523219', 5); ctx.stroke();
    fillGradRect(ctx, 63, 44 + br, 12, 13, '#8c5a32', '#523219', 5); ctx.stroke();
  }

  // 4. Front-3/4 Head & Headgear (eyes track sweep during search!)
  const gaze = searchP > 0 ? Math.sin(searchP * Math.PI * 2) * 3.5 : 2.2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  if (head === 'helm_chain') {
    // Savaşçı Zincir Miğferi (Open-face chainmail coif + forged nasal helm!)
    fillGradRect(ctx, 33, 15 + br, 34, 29, hMat.mid, hMat.dk, 12); ctx.stroke();
    fillGradRect(ctx, 36, 25 + br, 28, 17, '#f5caa2', '#c99369', 7); ctx.stroke();
    // Forged dome cap + central nasal guard
    ctx.fillStyle = hMat.hi;
    ctx.beginPath(); ctx.arc(50, 23 + br, 17, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = hMat.hi; ctx.fillRect(48 + gaze * 0.4, 22 + br, 4.5, 13); ctx.strokeRect(48 + gaze * 0.4, 22 + br, 4.5, 13);
    ctx.fillStyle = '#181a26';
    ctx.fillRect(41 + gaze, 29 + br, 3.8, 4.2); ctx.fillRect(55 + gaze, 29 + br, 3.8, 4.2);
  } else if (head === 'helm_scale') {
    // Pullu Öncü Miğferi (Swept barbute helm with bright teal crest plume & cheek guards!)
    // Swept emerald-teal crest plume arcing back-top
    ctx.fillStyle = '#33c4b3';
    ctx.beginPath();
    ctx.moveTo(42, 16 + br); ctx.quadraticCurveTo(32, 3 + br, 22, 13 + br);
    ctx.quadraticCurveTo(34, 12 + br, 54, 15 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Sleek metallic barbute skull & face opening
    fillGradRect(ctx, 33, 14 + br, 34, 29, hMat.hi, hMat.dk, 12); ctx.stroke();
    // Open angled visor showing determined eyes + lower face
    ctx.fillStyle = '#141926';
    ctx.beginPath();
    ctx.moveTo(39 + gaze * 0.4, 25 + br); ctx.lineTo(61 + gaze * 0.4, 25 + br);
    ctx.lineTo(58 + gaze * 0.4, 40 + br); ctx.lineTo(42 + gaze * 0.4, 40 + br);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5caa2';
    ctx.fillRect(42 + gaze * 0.4, 27 + br, 16, 12);
    // Glowing determined eyes
    ctx.fillStyle = '#16202e';
    ctx.fillRect(43 + gaze, 29.5 + br, 3.8, 4); ctx.fillRect(53 + gaze, 29.5 + br, 3.8, 4);
    // Gold brow ridge + scale cheek trim
    ctx.fillStyle = hMat.trim; ctx.fillRect(36, 22 + br, 28, 3.2);
    ctx.fillStyle = '#33c4b3'; ctx.fillRect(47 + gaze * 0.3, 15 + br, 6, 6);
  } else if (head === 'helm_bastion') {
    // Kale Muhafızı Miğferi (Fortified horned/crenellated juggernaut greathelm with crimson plume!)
    // Twin forged war-horns curving up from the sides!
    ctx.fillStyle = hMat.edge;
    ctx.beginPath();
    ctx.moveTo(33, 21 + br); ctx.quadraticCurveTo(21, 16 + br, 23, 5 + br);
    ctx.quadraticCurveTo(28, 12 + br, 36, 15 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(67, 21 + br); ctx.quadraticCurveTo(79, 16 + br, 77, 5 + br);
    ctx.quadraticCurveTo(72, 12 + br, 64, 15 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Massive squared fortress greathelm
    fillGradRect(ctx, 31, 12 + br, 38, 32, hMat.edge, hMat.dk, 9); ctx.stroke();
    // Golden fortress battlement crown along top brow
    ctx.fillStyle = '#ffd666';
    ctx.fillRect(34, 13 + br, 32, 4.5);
    ctx.fillRect(38, 9 + br, 6, 5); ctx.fillRect(47, 8 + br, 6, 6); ctx.fillRect(56, 9 + br, 6, 5);
    // Deep recessed visor slit with burning fiery amber-red eyes!
    ctx.fillStyle = '#0d0e17';
    ctx.fillRect(36 + gaze * 0.4, 25 + br, 28, 6.5);
    ctx.fillRect(46 + gaze * 0.4, 31 + br, 8, 9);
    ctx.fillStyle = '#ff5773';
    ctx.fillRect(41 + gaze, 26.8 + br, 5, 3); ctx.fillRect(54 + gaze, 26.8 + br, 5, 3);
    // Steel chin grill bars
    ctx.fillStyle = hMat.hi;
    ctx.fillRect(48 + gaze * 0.4, 32 + br, 1.8, 7); ctx.fillRect(51.5 + gaze * 0.4, 32 + br, 1.8, 7);
  } else if (head === 'helm') {
    // Şövalye Miğferi (7-tier material chain!)
    ctx.fillStyle = '#d9384e';
    ctx.beginPath(); ctx.moveTo(44, 14 + br); ctx.quadraticCurveTo(50, 2 + br, 56, 14 + br); ctx.closePath();
    ctx.fill(); ctx.stroke();
    fillGradRect(ctx, 32, 13 + br, 36, 31, hMat.hi, hMat.dk, 13);
    ctx.stroke();
    ctx.fillStyle = hMat.edge; ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.ellipse(44, 19 + br, 7, 3, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#101420';
    ctx.fillRect(38 + gaze * 0.5, 27 + br, 26, 5.5); ctx.fillRect(48.5 + gaze * 0.5, 27 + br, 5, 13);
    ctx.fillStyle = '#ffd666';
    ctx.fillRect(42 + gaze, 28.5 + br, 4, 2.5); ctx.fillRect(55 + gaze, 28.5 + br, 4, 2.5);
    ctx.fillStyle = hMat.trim; ctx.fillRect(49 + gaze * 0.5, 14 + br, 3, 12);
  } else if (head === 'wizard') {
    // Yıldız Seti — Cosmic Pointed Starry Hat
    fillGradRect(ctx, 36, 23 + br, 28, 21, '#f5caa2', '#c99369', 9); ctx.stroke();
    ctx.fillStyle = '#181a26';
    ctx.fillRect(42 + gaze, 31 + br, 3.8, 4.5); ctx.fillRect(54.2 + gaze, 31 + br, 3.8, 4.5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(43 + gaze, 31.5 + br, 1.5, 1.5); ctx.fillRect(55.2 + gaze, 31.5 + br, 1.5, 1.5);
    fillGradRect(ctx, 20, 21 + br, 60, 9, '#3d3799', '#1b1752', 5); ctx.stroke();
    const wg = ctx.createLinearGradient(50, 2, 50, 24);
    wg.addColorStop(0, '#6a62de'); wg.addColorStop(1, '#231e66');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(32, 23 + br); ctx.quadraticCurveTo(44, 2 + br, 64, 4 + br);
    ctx.quadraticCurveTo(59, 13 + br, 68, 23 + br); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe078'; ctx.fillRect(35, 19 + br, 30, 4);
    ctx.fillStyle = '#fff5bd'; ctx.fillRect(46, 11 + br, 3, 3); ctx.fillRect(55, 8 + br, 2.5, 2.5);
  } else if (head === 'head_robe') {
    // Kızıl Cübbe Seti — Ornate Scarlet & Gold Hooded Cowl!
    const hg = ctx.createRadialGradient(46, 22 + br, 4, 50, 29 + br, 23);
    hg.addColorStop(0, '#eb445e'); hg.addColorStop(1, '#751222');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(50, 8 + br); ctx.quadraticCurveTo(73, 14 + br, 70, 44 + br);
    ctx.quadraticCurveTo(50, 49 + br, 30, 44 + br); ctx.quadraticCurveTo(27, 14 + br, 50, 8 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Gold brow embroidery
    ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(50, 26 + br, 15, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#180d14'; ctx.beginPath(); ctx.ellipse(51, 31 + br, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5caa2'; ctx.beginPath(); ctx.ellipse(51, 35 + br, 10, 6.5, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#ffe078';
    ctx.fillRect(42 + gaze, 29 + br, 4.5, 3); ctx.fillRect(53.5 + gaze, 29 + br, 4.5, 3);
  } else if (head === 'crown') {
    // Gece Seti — Sleek Dark Shadow Mask & Silver Crescent Crown!
    fillGradRect(ctx, 34, 18 + br, 32, 26, '#362854', '#120c21', 10); ctx.stroke();
    ctx.fillStyle = '#090612'; ctx.beginPath(); ctx.roundRect(39, 26 + br, 24, 14, 5); ctx.fill();
    ctx.fillStyle = '#8ef5ff';
    ctx.fillRect(41 + gaze, 31 + br, 5, 3); ctx.fillRect(54 + gaze, 31 + br, 5, 3);
    ctx.fillStyle = '#b7c7e8';
    ctx.beginPath();
    ctx.moveTo(35, 21 + br); ctx.lineTo(34, 10 + br); ctx.lineTo(43, 16 + br);
    ctx.lineTo(50, 7 + br); ctx.lineTo(57, 16 + br); ctx.lineTo(66, 10 + br); ctx.lineTo(65, 21 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6be4ff'; ctx.beginPath(); ctx.arc(50 + gaze * 0.4, 15 + br, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (head === 'head_day') {
    // Gündüz Seti — Radiant Ivory & Sun-Gold Sunburst Crown/Helm!
    fillGradRect(ctx, 35, 20 + br, 30, 24, '#f5caa2', '#c99369', 10); ctx.stroke();
    ctx.fillStyle = '#181a26';
    ctx.fillRect(42 + gaze, 30 + br, 3.8, 4.5); ctx.fillRect(54.2 + gaze, 30 + br, 3.8, 4.5);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(43 + gaze, 30.5 + br, 1.5, 1.5); ctx.fillRect(55.2 + gaze, 30.5 + br, 1.5, 1.5);
    // White-gold winged sunburst diadem!
    ctx.fillStyle = '#ffe078';
    ctx.beginPath();
    ctx.moveTo(31, 24 + br); ctx.lineTo(26, 10 + br); ctx.lineTo(39, 17 + br);
    ctx.lineTo(50, 4 + br); ctx.lineTo(61, 17 + br); ctx.lineTo(74, 10 + br); ctx.lineTo(69, 24 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fffaf0'; ctx.fillRect(34, 19 + br, 32, 4.5);
    ctx.fillStyle = '#ff9e2c'; ctx.beginPath(); ctx.arc(50, 14 + br, 3.6, 0, Math.PI * 2); ctx.fill();
  } else if (gear.head === null) {
    fillGradRect(ctx, 35, 18 + br, 30, 26, '#f5caa2', '#c99369', 11); ctx.stroke();
    ctx.fillStyle = '#3b2b24';
    ctx.beginPath(); ctx.arc(50, 21 + br, 16, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#181a26';
    ctx.fillRect(42 + gaze, 30 + br, 3.8, 4.5); ctx.fillRect(54.2 + gaze, 30 + br, 3.8, 4.5);
  } else {
    const hg = ctx.createRadialGradient(46, 22 + br, 4, 50, 29 + br, 23);
    hg.addColorStop(0, '#41a894'); hg.addColorStop(1, '#18423d');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(50, 8 + br);
    ctx.quadraticCurveTo(73, 14 + br, 70, 44 + br);
    ctx.quadraticCurveTo(50, 49 + br, 30, 44 + br);
    ctx.quadraticCurveTo(27, 14 + br, 50, 8 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#141724'; ctx.beginPath(); ctx.ellipse(51, 31 + br, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8ba92'; ctx.beginPath(); ctx.ellipse(51, 35 + br, 10, 6.5, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#8ef5ff';
    ctx.fillRect(42 + gaze, 29 + br, 4.5, 3); ctx.fillRect(53.5 + gaze, 29 + br, 4.5, 3);
  }

  // 5 & 6. Hands-Opening Chest / Search Magnifying Lens / Bow Draw & Release / Standard Lantern + Weapon!
  if (bowP > 0) {
    // Dedicated Bow Shooting Animation: draw string back (0..0.52) -> release arrow (0.52..1.0)!
    const draw = bowP < 0.52 ? (bowP / 0.52) : Math.max(0, 1 - (bowP - 0.52) / 0.16);
    const pullX = 82 - draw * 20;
    const bowY = 50 + br;

    // Front arm holding bow grip
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.fillStyle = '#755032';
    ctx.fillRect(62, bowY - 3, 18, 6); ctx.strokeRect(62, bowY - 3, 18, 6);

    // Curved wooden bow limb (flexes slightly when drawn!)
    ctx.strokeStyle = INK; ctx.lineWidth = 7.5;
    ctx.beginPath(); ctx.arc(70 + draw * 2, bowY, 22, -1.12, 1.12); ctx.stroke();
    ctx.strokeStyle = '#b36f38'; ctx.lineWidth = 4.2;
    ctx.beginPath(); ctx.arc(70 + draw * 2, bowY, 22, -1.12, 1.12); ctx.stroke();

    // Taut V-shaped bowstring pulling back to rear hand!
    const topX = 80 + draw * 1.5, topY = bowY - 20;
    const botX = 80 + draw * 1.5, botY = bowY + 20;
    ctx.strokeStyle = '#eef4ff'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(topX, topY);
    ctx.lineTo(pullX, bowY);
    ctx.lineTo(botX, botY);
    ctx.stroke();

    // Rear hand pulling bowstring
    ctx.fillStyle = '#f5caa2'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(pullX, bowY, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Notched arrow visible while drawing (before release at bowP = 0.52!)
    if (bowP < 0.56) {
      ctx.strokeStyle = '#e8d8b5'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(pullX, bowY); ctx.lineTo(pullX + 34, bowY); ctx.stroke();
      ctx.fillStyle = '#7ef4ff';
      ctx.beginPath();
      ctx.moveTo(pullX + 40, bowY); ctx.lineTo(pullX + 31, bowY - 4); ctx.lineTo(pullX + 31, bowY + 4);
      ctx.closePath(); ctx.fill();
    }
  } else if (searchP > 0) {
    // Dedicated Search Animation: hero sweeps a glowing brass magnifying glass in a smooth arc!
    const sweep = Math.sin(searchP * Math.PI * 2);
    const lensX = 56 + sweep * 22;
    const lensY = 44 - Math.cos(searchP * Math.PI * 2) * 5 + br;

    // Arm holding magnifying glass
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    ctx.fillStyle = '#755032';
    ctx.beginPath();
    ctx.moveTo(62, 56 + br); ctx.lineTo(lensX - 4, lensY + 12); ctx.lineTo(lensX - 9, lensY + 16); ctx.lineTo(56, 62 + br);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Wooden handle + brass lens rim + glowing cyan glass
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.fillStyle = '#8c5a32';
    ctx.beginPath(); ctx.moveTo(lensX - 3, lensY + 8); ctx.lineTo(lensX - 8, lensY + 18); ctx.lineTo(lensX - 4, lensY + 20); ctx.lineTo(lensX + 1, lensY + 10); ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#6be4ff';
    ctx.beginPath(); ctx.arc(lensX, lensY, 10, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9b066'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(lensX, lensY, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lensX, lensY, 11.6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(lensX - 3.2, lensY - 3.2, 2.8, 0, Math.PI * 2); ctx.fill();
  } else if (chestP > 0) {
    // Both hands reach forward to grip the chest lid (0..0.45) and lift it open upward (0.45..1.0)!
    const reach = chestP < 0.45 ? chestP / 0.45 : 1;
    const lift = chestP < 0.45 ? 0 : (chestP - 0.45) / 0.55;
    const handX = 64 + reach * 20;
    const handY = 62 + br + reach * 6 - lift * 16;

    // Back arm + hand
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;
    ctx.fillStyle = '#5c4028';
    ctx.beginPath(); ctx.moveTo(60, 52 + br); ctx.lineTo(handX - 5, handY - 4); ctx.lineTo(handX - 10, handY + 2); ctx.lineTo(56, 58 + br); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f0c49a';
    ctx.beginPath(); ctx.arc(handX - 5, handY - 2, 5.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    // Front arm + hand (slightly lower/forward so BOTH hands are clearly visible gripping & lifting!)
    ctx.fillStyle = '#755032';
    ctx.beginPath(); ctx.moveTo(52, 56 + br); ctx.lineTo(handX + 3, handY + 2); ctx.lineTo(handX - 3, handY + 8); ctx.lineTo(48, 63 + br); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f5caa2';
    ctx.beginPath(); ctx.arc(handX + 3, handY + 4, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else {
    // Outfit-harmonized glove/gauntlet colors for compact two-handed grips (ZERO stick-arms!)
    const gloveFill = body === 'plate' || body === 'body_chain' || body === 'body_scale' || body === 'body_bastion' ? bMat.mid
      : body === 'body_day' ? '#e8dcbe'
      : body === 'robe' ? '#8c1d32'
      : body === 'body_star' ? '#2c2975'
      : body === 'shadow' ? '#2c2247'
      : '#593b25';
    const gloveHi = body === 'plate' || body === 'body_chain' || body === 'body_scale' || body === 'body_bastion' ? bMat.hi
      : body === 'body_day' ? '#fff7e0'
      : '#c9a684';

    // 5. Weight-Scaled Weapon with Horizontal 2H Chest-Cradle Stance, Dual-Fist Guard & Weapon-Specific Animations!
    if (gear.weapon !== null) {
      if (isFistVisual) {
        // FIST WEAPONS (Max 9 · >= 8 Yük = BOTH HANDS in Framed Upright Martial Guard! · 1–7 Yük = Raised Right Fist!)
        // Local coordinates of drawFistGauntlet: (0,0) = fist center, y<0 = UP (knuckles/claws), y>0 = DOWN (wrist cuff), x<0 = inner thumb!
        const smooth = (u: number) => u * u * (3 - 2 * u);
        const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
        const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
        const fistScale = Math.max(0.96, Math.min(1.22, 0.90 + effWeight * 0.034));
        const brawlerBob = isWalking ? (walkFrame === 1 ? -1.8 : 1.5) : Math.sin(t * 4.8) * 1.2;

        const drawPunchEffect = (x1: number, y1: number, x2: number, y2: number, alpha: number, impact: number, col = '#ffe8a8') => {
          if (alpha > 0.02) {
            ctx.save();
            ctx.globalAlpha *= alpha;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.4;
            ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(x1 + 3, y1 - 4.5); ctx.lineTo(x2 - 3, y2 - 4.5); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(x1 + 3, y1 + 4.5); ctx.lineTo(x2 - 3, y2 + 4.5); ctx.stroke();
            ctx.restore();
          }
          if (impact > 0.04) {
            ctx.save();
            ctx.globalAlpha *= impact * 0.9;
            ctx.strokeStyle = col;
            ctx.lineWidth = 2.2;
            const r = 6 + (1 - impact) * 7;
            ctx.beginPath();
            ctx.arc(x2 + 10, y2, r, -0.95, 0.95);
            ctx.stroke();
            ctx.restore();
          }
        };

        const drawFistGauntlet = (fx: number, fy: number, rot: number, sc: number, mirrorX: 1 | -1, shadeLead: boolean) => {
          ctx.save();
          ctx.translate(fx, fy);
          ctx.rotate(rot);
          ctx.scale(sc * mirrorX, sc);
          ctx.strokeStyle = INK;
          ctx.lineWidth = 2.7 / Math.sqrt(sc);

          if (weapon === 'fist_claw') {
            // Armored forearm cuff + clenched fist + 3 bright fanned curving razor claws!
            ctx.fillStyle = '#4a2e1b';
            ctx.beginPath(); ctx.roundRect(-5.4, 3.8, 10.8, 7.2, 3); ctx.fill(); ctx.stroke();
            ctx.fillStyle = wMat.dk;
            ctx.beginPath(); ctx.roundRect(-6.8, -5.4, 13.6, 10.6, 4.2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = wMat.mid;
            ctx.beginPath(); ctx.roundRect(-5.4, -4.8, 10.8, 5.2, 2.5); ctx.fill();
            // Inner tucked thumb
            ctx.fillStyle = wMat.dk;
            ctx.beginPath(); ctx.roundRect(-8.4, -1.8, 4.0, 5.8, 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = wMat.trim; ctx.fillRect(-5.0, 2.6, 10.0, 2.4);
            // 3 crisp fanned gleaming razor claws sweeping UP-AND-OUTWARD!
            for (const [cx, tipX, tipY] of [[-4.4, -6.2, -16.5], [0, 0.8, -18.5], [4.4, 7.6, -15.8]]) {
              ctx.fillStyle = wMat.hi;
              ctx.beginPath();
              ctx.moveTo(cx - 1.9, -4.4);
              ctx.quadraticCurveTo((cx + tipX) * 0.5 - 0.6, -11.8, tipX, tipY);
              ctx.quadraticCurveTo((cx + tipX) * 0.5 + 1.8, -10.8, cx + 1.8, -4.4);
              ctx.closePath(); ctx.fill(); ctx.stroke();
              // Bright silver-edge gleam line on every claw so they pop against any background!
              ctx.strokeStyle = wMat.edge; ctx.lineWidth = 1.1;
              ctx.beginPath(); ctx.moveTo(cx, -6); ctx.lineTo(tipX * 0.92, tipY * 0.92); ctx.stroke();
              ctx.strokeStyle = INK; ctx.lineWidth = 2.7 / Math.sqrt(sc);
            }
          } else if (weapon === 'fist_cestus') {
            // Wrapped leather forearm cuff + riveted forged fighting cestus fist!
            ctx.fillStyle = '#633a1e';
            ctx.beginPath(); ctx.roundRect(-5.4, 4.2, 10.8, 7.6, 3); ctx.fill(); ctx.stroke();
            ctx.strokeStyle = '#361e0e'; ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(-4.4, 7.8); ctx.lineTo(4.4, 7.8); ctx.stroke();
            ctx.strokeStyle = INK; ctx.lineWidth = 2.7 / Math.sqrt(sc);
            // Clenched forged cestus dome
            const cg = ctx.createLinearGradient(-7, -7, 7, 6);
            cg.addColorStop(0, wMat.hi); cg.addColorStop(0.55, wMat.mid); cg.addColorStop(1, wMat.dk);
            ctx.fillStyle = cg;
            ctx.beginPath(); ctx.roundRect(-7.2, -6.8, 14.4, 12.0, 5.2); ctx.fill(); ctx.stroke();
            // Inner tucked thumb plate
            ctx.fillStyle = wMat.mid;
            ctx.beginPath(); ctx.roundRect(-9.2, -2.0, 4.4, 6.6, 2.2); ctx.fill(); ctx.stroke();
            // Reinforced knuckle strap & 3 bright rivets across top
            ctx.fillStyle = wMat.trim;
            ctx.beginPath(); ctx.roundRect(-6.6, -5.4, 13.2, 4.0, 1.8); ctx.fill(); ctx.stroke();
            ctx.fillStyle = wMat.edge;
            for (const rx of [-3.8, 0, 3.8]) {
              ctx.beginPath(); ctx.arc(rx, -3.4, 1.5, 0, Math.PI * 2); ctx.fill();
            }
          } else if (weapon === 'fist_titan') {
            // Flared armored vambrace cuff + massive multi-plated Titan Gauntlet with 3 UPWARD knuckle spikes!
            const vg = ctx.createLinearGradient(-6, 4, 6, 12);
            vg.addColorStop(0, wMat.mid); vg.addColorStop(1, wMat.dk);
            ctx.fillStyle = vg;
            ctx.beginPath();
            ctx.moveTo(-5.6, 4.2); ctx.lineTo(5.6, 4.2); ctx.lineTo(6.8, 11.8); ctx.lineTo(-6.8, 11.8);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.fillStyle = wMat.trim; ctx.fillRect(-5.4, 4.8, 10.8, 2.5);
            // Massive clenched armored gauntlet head
            const tg = ctx.createLinearGradient(-8, -8, 8, 6);
            tg.addColorStop(0, wMat.hi); tg.addColorStop(0.5, wMat.mid); tg.addColorStop(1, wMat.dk);
            ctx.fillStyle = tg;
            ctx.beginPath(); ctx.roundRect(-8.0, -7.6, 16.0, 13.0, 4.5); ctx.fill(); ctx.stroke();
            // Armored articulated inner thumb
            ctx.fillStyle = wMat.hi;
            ctx.beginPath(); ctx.roundRect(-10.0, -2.2, 4.6, 7.2, 2.3); ctx.fill(); ctx.stroke();
            // Center diamond crest highlight
            ctx.fillStyle = wMat.trim;
            ctx.beginPath(); ctx.moveTo(0, -4.4); ctx.lineTo(3.4, -1.0); ctx.lineTo(0, 2.4); ctx.lineTo(-3.4, -1.0); ctx.closePath();
            ctx.fill();
            // 3 heavy pyramidal spikes along the top knuckles (thin outline so bright tips clearly pop!)
            ctx.strokeStyle = INK; ctx.lineWidth = 1.9 / Math.sqrt(sc);
            ctx.fillStyle = wMat.edge;
            for (const sx of [-4.6, 0, 4.6]) {
              ctx.beginPath();
              ctx.moveTo(sx - 2.4, -6.8); ctx.lineTo(sx, -12.6); ctx.lineTo(sx + 2.4, -6.8);
              ctx.closePath(); ctx.fill(); ctx.stroke();
            }
            ctx.lineWidth = 2.7 / Math.sqrt(sc);
          } else {
            // Bold Combat Knuckle Duster worn over leather-wrapped gloved fist!
            ctx.fillStyle = '#5c361c';
            ctx.beginPath(); ctx.roundRect(-5.2, 3.8, 10.4, 6.8, 2.8); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#805030';
            ctx.beginPath(); ctx.roundRect(-6.8, -5.2, 13.6, 10.4, 4.6); ctx.fill(); ctx.stroke();
            // Inner tucked thumb
            ctx.fillStyle = '#805030';
            ctx.beginPath(); ctx.roundRect(-8.8, -1.6, 4.2, 6.0, 2); ctx.fill(); ctx.stroke();
            // Gleaming arched forged metallic knuckle duster bar across all 4 knuckles!
            const kg = ctx.createLinearGradient(-8, -9, 8, -2);
            kg.addColorStop(0, wMat.edge); kg.addColorStop(0.5, wMat.hi); kg.addColorStop(1, wMat.mid);
            ctx.fillStyle = kg;
            ctx.beginPath();
            ctx.moveTo(-7.8, -3.5);
            ctx.quadraticCurveTo(-7.5, -9.8, 0, -9.8);
            ctx.quadraticCurveTo(7.5, -9.8, 7.8, -3.5);
            ctx.lineTo(5.8, -2.0);
            ctx.quadraticCurveTo(0, -4.8, -5.8, -2.0);
            ctx.closePath(); ctx.fill(); ctx.stroke();
            // 4 crisp striking knuckle studs across crest
            ctx.fillStyle = wMat.trim;
            for (const sx of [-4.6, -1.5, 1.5, 4.6]) {
              ctx.beginPath(); ctx.arc(sx, -7.8, 1.6, 0, Math.PI * 2); ctx.fill();
            }
          }

          if (shadeLead) {
            ctx.fillStyle = 'rgba(0,0,0,0.08)';
            ctx.beginPath(); ctx.roundRect(-8.5, -8, 17, 19, 5); ctx.fill();
          }
          ctx.restore();
        };

        if (isHeavy2H) {
          // DUAL-WIELD FIST WEAPONS (8–9 yük): CHEST/SHOULDER HEIGHT UPRIGHT GUARD -> 1-2 Left-Jab + Heavy Right-Cross Combo!
          let lx = 22, ly = 51 + br + brawlerBob, lrot = -0.28;
          let rx = 78, ry = 50 + br - brawlerBob * 0.75, rrot = 0.30;
          let jabStreak = 0, jabImpact = 0, crossStreak = 0, crossImpact = 0;

          if (atk > 0) {
            if (atk < 0.16) {
              // Beat 0: Boxer crouch & coil
              const s = smooth(atk / 0.16);
              lx = lerp(22, 30, s);
              ly = lerp(51 + br, 53 + br, s);
              lrot = lerp(-0.28, 0.25, s);
              rx = lerp(78, 65, s);
              ry = lerp(50 + br, 57 + br, s);
              rrot = lerp(0.30, -0.22, s);
            } else if (atk < 0.38) {
              // Beat 1: Snappy Left Jab straight forward (unclipped inside 100x100!)
              const e = easeOut((atk - 0.16) / 0.22);
              lx = lerp(30, 74, e);
              ly = lerp(53 + br, 49 + br, e);
              lrot = lerp(0.25, 1.54, e);
              rx = lerp(65, 60, e);
              ry = lerp(57 + br, 58 + br, e);
              rrot = lerp(-0.22, -0.34, e);
              jabStreak = Math.sin(e * Math.PI);
              if (e > 0.65) jabImpact = (e - 0.65) / 0.35;
            } else if (atk < 0.64) {
              // Beat 2: Left snaps back to framed guard + Heavy Right Cross drives forward!
              const e = easeOut((atk - 0.38) / 0.26);
              lx = lerp(74, 21, e);
              ly = lerp(49 + br, 52 + br, e);
              lrot = lerp(1.54, -0.32, e);
              rx = lerp(60, 81, e);
              ry = lerp(58 + br, 48 + br, e);
              rrot = lerp(-0.34, 1.48, e);
              crossStreak = Math.sin(e * Math.PI);
              if (e > 0.55) crossImpact = (e - 0.55) / 0.45;
            } else if (atk < 0.78) {
              // Beat 3: Brief weighty extension hold so both hits read clearly!
              const s = smooth((atk - 0.64) / 0.14);
              lx = 21; ly = 52 + br; lrot = -0.32;
              rx = lerp(81, 83, s);
              ry = lerp(48 + br, 47 + br, s);
              rrot = 1.48;
              crossStreak = (1 - s) * 0.4;
              crossImpact = 1 - s;
            } else {
              // Beat 4: Smooth return into chest-high upright dual-fist guard!
              const s = smooth((atk - 0.78) / 0.22);
              lx = lerp(21, 22, s);
              ly = lerp(52 + br, 51 + br, s);
              lrot = lerp(-0.32, -0.28, s);
              rx = lerp(83, 78, s);
              ry = lerp(47 + br, 50 + br, s);
              rrot = lerp(1.48, 0.30, s);
            }
          }
          drawPunchEffect(40, 49 + br, lx - 6, ly, jabStreak * 0.75, jabImpact, '#d8f4ff');
          drawPunchEffect(50, 50 + br, rx - 6, ry, crossStreak * 0.85, crossImpact, '#ffe08a');
          drawFistGauntlet(lx, ly, lrot, fistScale * 0.94, -1, true);
          drawFistGauntlet(rx, ry, rrot, fistScale, 1, false);
        } else {
          // SINGLE-HAND FIST WEAPON (1–7 yük): Chest-high raised right fist (left holds lantern) -> Coiled Power Punch!
          let rx = 77, ry = 52 + br + brawlerBob * 0.65, rrot = 0.28;
          let punchStreak = 0, punchImpact = 0;
          if (atk > 0) {
            if (atk < 0.28) {
              const s = smooth(atk / 0.28);
              rx = lerp(77, 62, s);
              ry = lerp(52 + br, 58 + br, s);
              rrot = lerp(0.28, -0.32, s);
            } else if (atk < 0.56) {
              const e = easeOut((atk - 0.28) / 0.28);
              rx = lerp(62, 81, e);
              ry = lerp(58 + br, 50 + br, e);
              rrot = lerp(-0.32, 1.50, e);
              punchStreak = Math.sin(e * Math.PI);
              if (e > 0.55) punchImpact = (e - 0.55) / 0.45;
            } else if (atk < 0.70) {
              const s = smooth((atk - 0.56) / 0.14);
              rx = lerp(81, 83, s);
              ry = lerp(50 + br, 49 + br, s);
              rrot = 1.50;
              punchStreak = (1 - s) * 0.4;
              punchImpact = 1 - s;
            } else {
              const s = smooth((atk - 0.70) / 0.30);
              rx = lerp(83, 77, s);
              ry = lerp(49 + br, 52 + br, s);
              rrot = lerp(1.50, 0.28, s);
            }
          }
          drawPunchEffect(50, 51 + br, rx - 6, ry, punchStreak * 0.8, punchImpact, '#ffe08a');
          drawFistGauntlet(rx, ry, rrot, fistScale, 1, false);
        }
      } else if (isSpearVisual && opts?.spearThrust && opts.spearThrust.phase > 0) {
        // SPEAR / POLEARM THRUST:
        //  - 2H (>= 4 yük): Starts from HORIZONTAL chest guard (1.44 rad), chambers back deeply (-22px) with BOTH gloved hands, drives straight into target, retracts to horizontal guard!
        //  - 1H (< 4 yük): Snappy upright -> horizontal quick poke -> fast return upright!
        const sp = opts.spearThrust;
        const p = Math.max(0, Math.min(1, sp.phase));
        const localDx = sp.dx * facing;
        const localDy = sp.dy;
        const dist = Math.max(1, Math.hypot(localDx, localDy));
        const localAng = Math.atan2(localDy, localDx);
        const targetRot = localAng + Math.PI / 2;
        const restAng = isHeavy2H ? 1.44 : 0;
        const maxReach = Math.min(2.1, dist) * 62;
        const pullBack = isHeavy2H ? 22 : 13;

        let rot = restAng;
        let thrustDist = 0;
        if (p < 0.28) {
          const u = p / 0.28;
          const s = u * u * (3 - 2 * u);
          rot = restAng + (targetRot - restAng) * s;
          thrustDist = -pullBack * s;
        } else if (p < 0.54) {
          const u = (p - 0.28) / 0.26;
          const e = 1 - (1 - u) * (1 - u);
          rot = targetRot;
          thrustDist = -pullBack + (maxReach + pullBack) * e;
        } else if (p < 0.78) {
          const u = (p - 0.54) / 0.24;
          const s = u * u * (3 - 2 * u);
          rot = targetRot;
          thrustDist = maxReach * (1 - s);
        } else {
          const u = (p - 0.78) / 0.22;
          const s = u * u * (3 - 2 * u);
          rot = targetRot + (restAng - targetRot) * s;
          thrustDist = 0;
        }

        const basePivotX = isHeavy2H ? 52 : 76;
        const basePivotY = isHeavy2H ? 65 + br : 58 + br;
        const ox = Math.cos(localAng) * thrustDist;
        const oy = Math.sin(localAng) * thrustDist;

        ctx.save();
        ctx.translate(basePivotX + ox, basePivotY + oy);
        ctx.rotate(rot);
        ctx.scale(wScale, wScale);
        ctx.strokeStyle = INK; ctx.lineWidth = 3.6 / Math.sqrt(wScale);
        ctx.fillStyle = wMat.hilt;
        ctx.beginPath(); ctx.roundRect(-2.6, -38, 5.2, 68, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.tassel;
        ctx.fillRect(-3.4, -32, 6.8, 5);
        const sg = ctx.createLinearGradient(-6, -56, 6, -34);
        sg.addColorStop(0, wMat.hi); sg.addColorStop(0.55, wMat.mid); sg.addColorStop(1, wMat.dk);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(0, -60); ctx.lineTo(7, -36); ctx.lineTo(0, -40); ctx.lineTo(-7, -36);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        if (weapon === 'halberd') {
          ctx.beginPath();
          ctx.moveTo(3, -40); ctx.quadraticCurveTo(15, -38, 12, -22); ctx.quadraticCurveTo(7, -28, 3, -28);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (weapon === 'trident') {
          ctx.beginPath();
          ctx.moveTo(-9, -36); ctx.lineTo(-10, -52); ctx.lineTo(-4, -40);
          ctx.moveTo(9, -36); ctx.lineTo(10, -52); ctx.lineTo(4, -40);
          ctx.fill(); ctx.stroke();
        } else if (weapon === 'dragon_lance') {
          ctx.fillStyle = wMat.trim;
          ctx.beginPath(); ctx.moveTo(-10, -26); ctx.lineTo(0, -34); ctx.lineTo(10, -26); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
        // Compact armored/leather gloves clasped cleanly onto the thrust shaft!
        if (isHeavy2H) {
          ctx.strokeStyle = INK; ctx.lineWidth = 2.4 / Math.sqrt(wScale);
          for (const hy of [-9, 10]) {
            ctx.fillStyle = gloveFill;
            ctx.beginPath(); ctx.roundRect(-4.6, hy - 3.6, 9.2, 7.2, 3); ctx.fill(); ctx.stroke();
            ctx.fillStyle = gloveHi; ctx.fillRect(-2.4, hy - 1.8, 3.2, 2);
          }
        }
        ctx.restore();
      } else {
      // Compute weapon-specific Stance & Choreographed Attack Pivot (x, y) + Angle (rot)!
      const smooth = (u: number) => u * u * (3 - 2 * u);
      const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
      const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

      const strideRock = walkFrame === 1 ? -0.07 : walkFrame === 2 ? 0.07 : 0;
      const isReverseDagger = weapon === 'dagger' || weapon === 'dagger_assassin';
      const isStiletto = weapon === 'dagger_stiletto';
      const isKris = weapon === 'dagger_kris';
      const basePivotX = isHeavy2H
        ? (isSwordVisual ? 40 : isSpearVisual ? 45 : 52)
        : isStiletto ? 73
        : isDaggerVisual ? 76
        : 80;
      let pivotX = basePivotX;
      let pivotY = isHeavy2H ? 66 + br : (isReverseDagger ? 60 + br : isDaggerVisual ? 63 + br : 62 + br);
      // 2H rests HORIZONTALLY across lower chest; Daggers each have signature rogue stances (Reverse Icepick / Viper Needle / Wavy Diagonal)!
      const restRot = isHeavy2H
        ? (isSpearVisual ? 1.44 : isSwordVisual ? 1.18 : 1.38)
        : isReverseDagger ? 2.48
        : isStiletto ? 1.08
        : isKris ? 0.72
        : 0;
      let weapRot = restRot + strideRock;
      let daggerStreak = 0;

      if (atk > 0) {
        if (isHeavy2H && !isSwordVisual) {
          // 1. 2H AXE & 2H MAUL (>= 8 yük): Two-Handed OVERHEAD LIFT above head -> Heavy Downward Smash -> Horizontal Recover!
          if (atk < 0.38) {
            const s = smooth(atk / 0.38);
            pivotX = lerp(basePivotX, 46, s);
            pivotY = lerp(66 + br, 24 + br, s); // Both hands lift the heavy weapon overhead!
            weapRot = lerp(restRot, -0.58, s);
          } else if (atk < 0.68) {
            const e = easeOut((atk - 0.38) / 0.30);
            pivotX = lerp(46, 72, e);
            pivotY = lerp(24 + br, 68 + br, e); // Crashing downward overhead cleave/smash!
            weapRot = lerp(-0.58, 2.22, e);
          } else {
            const s = smooth((atk - 0.68) / 0.32);
            pivotX = lerp(72, basePivotX, s);
            pivotY = lerp(68 + br, 66 + br, s);
            weapRot = lerp(2.22, restRot, s);
          }
        } else if (isHeavy2H && isSwordVisual) {
          // 2. 2H GREATSWORD (>= 8 yük): Draw back across left shoulder -> Wide Horizontal Sweeping Cleave -> Recover!
          if (atk < 0.34) {
            const s = smooth(atk / 0.34);
            pivotX = lerp(basePivotX, 30, s);
            pivotY = lerp(66 + br, 54 + br, s);
            weapRot = lerp(restRot, -0.95, s);
          } else if (atk < 0.64) {
            const e = easeOut((atk - 0.34) / 0.30);
            pivotX = lerp(30, 72, e);
            pivotY = lerp(54 + br, 60 + br, e);
            weapRot = lerp(-0.95, 2.15, e);
          } else {
            const s = smooth((atk - 0.64) / 0.36);
            pivotX = lerp(72, basePivotX, s);
            pivotY = lerp(60 + br, 66 + br, s);
            weapRot = lerp(2.15, restRot, s);
          }
        } else if (isReverseDagger) {
          // 3b. REVERSE-GRIP ROGUE DAGGER (Avcı Hançeri & Suikastçı Hançeri): Draw across chest -> Explosive Inside-Out Whip Slash (100% unclipped!) -> Flick back!
          if (atk < 0.28) {
            const s = smooth(atk / 0.28);
            pivotX = lerp(basePivotX, 46, s);
            pivotY = lerp(60 + br, 55 + br, s);
            weapRot = lerp(restRot, 3.02, s);
          } else if (atk < 0.60) {
            const e = easeOut((atk - 0.28) / 0.32);
            pivotX = lerp(46, 72, e);
            pivotY = lerp(55 + br, 57 + br, e);
            weapRot = lerp(3.02, 1.05, e);
            daggerStreak = Math.sin(e * Math.PI);
          } else if (atk < 0.74) {
            const s = smooth((atk - 0.60) / 0.14);
            pivotX = lerp(72, 74, s);
            pivotY = 57 + br;
            weapRot = lerp(1.05, 0.92, s);
            daggerStreak = (1 - s) * 0.4;
          } else {
            const s = smooth((atk - 0.74) / 0.26);
            pivotX = lerp(74, basePivotX, s);
            pivotY = lerp(57 + br, 60 + br, s);
            weapRot = lerp(0.92, restRot, s);
          }
        } else if (isStiletto) {
          // 3c. VIPER NEEDLE STILETTO: Chamber dead-horizontal -> Lightning Precision Needle Thrust (full needle visible!) -> Crisp Hold -> Recover!
          if (atk < 0.28) {
            const s = smooth(atk / 0.28);
            pivotX = lerp(basePivotX, 48, s);
            pivotY = lerp(63 + br, 59 + br, s);
            weapRot = lerp(restRot, 1.56, s);
          } else if (atk < 0.56) {
            const e = easeOut((atk - 0.28) / 0.28);
            pivotX = lerp(48, 64, e);
            pivotY = lerp(59 + br, 57 + br, e);
            weapRot = 1.56;
            daggerStreak = Math.sin(e * Math.PI);
          } else if (atk < 0.72) {
            const s = smooth((atk - 0.56) / 0.16);
            pivotX = lerp(64, 66, s);
            pivotY = 57 + br;
            weapRot = 1.56;
            daggerStreak = (1 - s) * 0.45;
          } else {
            const s = smooth((atk - 0.72) / 0.28);
            pivotX = lerp(66, basePivotX, s);
            pivotY = lerp(57 + br, 63 + br, s);
            weapRot = lerp(1.56, restRot, s);
          }
        } else if (isKris) {
          // 3d. CEREMONIAL WAVY KRIS: High Diagonal Draw -> Diving Rip-Thrust & Twist (full wavy blade visible!) -> Graceful Arc Return!
          if (atk < 0.28) {
            const s = smooth(atk / 0.28);
            pivotX = lerp(basePivotX, 52, s);
            pivotY = lerp(63 + br, 46 + br, s);
            weapRot = lerp(restRot, -0.48, s);
          } else if (atk < 0.60) {
            const e = easeOut((atk - 0.28) / 0.32);
            pivotX = lerp(52, 68, e);
            pivotY = lerp(46 + br, 60 + br, e);
            weapRot = lerp(-0.48, 1.62, e);
            daggerStreak = Math.sin(e * Math.PI);
          } else if (atk < 0.74) {
            const s = smooth((atk - 0.60) / 0.14);
            pivotX = lerp(68, 70, s);
            pivotY = lerp(60 + br, 61 + br, s);
            weapRot = lerp(1.62, 1.76, s);
            daggerStreak = (1 - s) * 0.4;
          } else {
            const s = smooth((atk - 0.74) / 0.26);
            pivotX = lerp(70, basePivotX, s);
            pivotY = lerp(61 + br, 63 + br, s);
            weapRot = lerp(1.76, restRot, s);
          }
        } else if (isBluntVisual) {
          // 3. 1H MACE / FLAIL (< 8 yük): Momentum Windup Overhead -> Snappy Weighted Crush -> Recover!
          if (atk < 0.36) {
            const s = smooth(atk / 0.36);
            pivotX = lerp(80, 74, s);
            pivotY = lerp(62 + br, 46 + br, s);
            weapRot = lerp(0, -1.12, s);
          } else if (atk < 0.68) {
            const e = easeOut((atk - 0.36) / 0.32);
            pivotX = lerp(74, 87, e);
            pivotY = lerp(46 + br, 67 + br, e);
            weapRot = lerp(-1.12, 1.56, e);
          } else {
            const s = smooth((atk - 0.68) / 0.32);
            pivotX = lerp(87, 80, s);
            pivotY = lerp(67 + br, 62 + br, s);
            weapRot = lerp(1.56, 0, s);
          }
        } else {
          // 4. 1H SWORD / HAND-AXE (< 8 yük): Quick Shoulder Lift -> Crisp Diagonal Slash -> Fast Recover!
          if (atk < 0.32) {
            const s = smooth(atk / 0.32);
            pivotX = lerp(80, 75, s);
            pivotY = lerp(62 + br, 52 + br, s);
            weapRot = lerp(0, -0.78, s);
          } else if (atk < 0.66) {
            const e = easeOut((atk - 0.32) / 0.34);
            pivotX = lerp(75, 86, e);
            pivotY = lerp(52 + br, 65 + br, e);
            weapRot = lerp(-0.78, 1.38, e);
          } else {
            const s = smooth((atk - 0.66) / 0.34);
            pivotX = lerp(86, 80, s);
            pivotY = lerp(65 + br, 62 + br, s);
            weapRot = lerp(1.38, 0, s);
          }
        }
      }

      const localGripY = isHeavy2H ? (isSwordVisual ? 64 + br : 55 + br) : 62 + br;
      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(weapRot);
      ctx.scale(wScale, wScale);
      ctx.translate(-82, -localGripY);
      ctx.strokeStyle = INK; ctx.lineWidth = 3.8 / Math.sqrt(wScale);
      if (weapon === 'greatsword') {
        const sg = ctx.createLinearGradient(78, 10, 88, 62);
        sg.addColorStop(0, wMat.hi); sg.addColorStop(0.5, wMat.mid); sg.addColorStop(1, wMat.dk);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(82, 9 + br); ctx.lineTo(89, 18 + br); ctx.lineTo(87.5, 61 + br); ctx.lineTo(76.5, 61 + br); ctx.lineTo(75, 18 + br);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.edge; ctx.fillRect(81, 18 + br, 2, 38);
        ctx.fillStyle = wMat.trim; ctx.beginPath(); ctx.roundRect(70, 59 + br, 24, 6.5, 3); ctx.fill(); ctx.stroke();
      } else if (weapon === 'sword_curved') {
        const sg = ctx.createLinearGradient(78, 14, 92, 62);
        sg.addColorStop(0, wMat.hi); sg.addColorStop(0.5, wMat.mid); sg.addColorStop(1, wMat.dk);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(89, 13 + br); ctx.quadraticCurveTo(95, 35 + br, 85, 61 + br);
        ctx.lineTo(78, 61 + br); ctx.quadraticCurveTo(85, 38 + br, 81, 20 + br);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.trim; ctx.beginPath(); ctx.roundRect(73, 59 + br, 18, 5.5, 2.5); ctx.fill(); ctx.stroke();
      } else if (weapon === 'sword_special') {
        const sg = ctx.createLinearGradient(76, 10, 92, 62);
        sg.addColorStop(0, wMat.hi); sg.addColorStop(0.5, wMat.mid); sg.addColorStop(1, wMat.dk);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(86, 8 + br); ctx.quadraticCurveTo(96, 30 + br, 87, 61 + br);
        ctx.lineTo(77, 61 + br); ctx.quadraticCurveTo(79, 36 + br, 76, 20 + br);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.edge; ctx.beginPath(); ctx.arc(84, 34 + br, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = wMat.trim; ctx.beginPath(); ctx.roundRect(71, 59 + br, 22, 6, 3); ctx.fill(); ctx.stroke();
      } else if (weapon === 'staff' || weapon === 'staff_rune' || weapon === 'staff_astral') {
        ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(79, 22 + br, 6, 67 - br, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.hiltHi; ctx.fillRect(80, 48 + br, 4, 14);
        ctx.fillStyle = wMat.mid; ctx.beginPath(); ctx.roundRect(77.5, 23 + br, 9, 5, 2); ctx.fill(); ctx.stroke();
        if (weapon === 'staff') {
          const fg = ctx.createRadialGradient(82, 18 + br, 1.5, 82, 18 + br, 10);
          fg.addColorStop(0, '#fff7bd'); fg.addColorStop(0.55, '#ff982e'); fg.addColorStop(1, '#c94c24');
          ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(82, 18 + br, 8.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (weapon === 'staff_rune') {
          ctx.fillStyle = wMat.hi;
          ctx.beginPath();
          ctx.moveTo(74, 24 + br); ctx.lineTo(75, 11 + br); ctx.lineTo(79, 17 + br);
          ctx.moveTo(90, 24 + br); ctx.lineTo(89, 11 + br); ctx.lineTo(85, 17 + br);
          ctx.stroke();
          ctx.fillStyle = '#5ee8ff';
          ctx.beginPath();
          ctx.moveTo(82, 7 + br); ctx.lineTo(88, 17 + br); ctx.lineTo(82, 24 + br); ctx.lineTo(76, 17 + br);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else {
          // Yıldız Asası: crescent gold-trimmed ring with radiant astral core
          ctx.strokeStyle = wMat.trim; ctx.lineWidth = 3.2;
          ctx.beginPath(); ctx.arc(82, 16 + br, 10.5, 0.4, Math.PI * 1.9); ctx.stroke();
          ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
          const ag = ctx.createRadialGradient(82, 16 + br, 1, 82, 16 + br, 7);
          ag.addColorStop(0, '#ffffff'); ag.addColorStop(0.5, '#c794ff'); ag.addColorStop(1, '#4c6ef5');
          ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(82, 16 + br, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
      } else if (weapon === 'axe' || weapon === 'battleaxe_double' || weapon === 'cleaver_axe' || weapon === 'executioner_axe') {
        ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(79.5, 16 + br, 5.5, 70 - br, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.hiltHi; ctx.fillRect(80.2, 50 + br, 4, 14);
        ctx.fillStyle = wMat.mid;
        ctx.beginPath(); ctx.moveTo(82.2, 8 + br); ctx.lineTo(85.5, 17 + br); ctx.lineTo(79, 17 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        const ag = ctx.createLinearGradient(74, 18 + br, 102, 46 + br);
        ag.addColorStop(0, wMat.dk); ag.addColorStop(0.55, wMat.mid); ag.addColorStop(1, wMat.hi);
        ctx.fillStyle = ag;
        if (weapon === 'cleaver_axe') {
          ctx.beginPath(); ctx.roundRect(82, 16 + br, 16, 26, 2); ctx.fill(); ctx.stroke();
        } else {
          const ext = weapon === 'executioner_axe' ? 5 : 0;
          ctx.beginPath();
          ctx.moveTo(83, 18 + br); ctx.quadraticCurveTo(93 + ext, 17 + br, 98 + ext, 13 + br);
          ctx.quadraticCurveTo(105 + ext, 30 + br, 96 + ext, 49 + br); ctx.quadraticCurveTo(90, 42 + br, 83, 36 + br);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          if (weapon === 'battleaxe_double') {
            ctx.beginPath();
            ctx.moveTo(81, 20 + br); ctx.quadraticCurveTo(71, 19 + br, 66, 15 + br);
            ctx.quadraticCurveTo(60, 30 + br, 68, 47 + br); ctx.quadraticCurveTo(74, 41 + br, 81, 36 + br);
            ctx.closePath(); ctx.fill(); ctx.stroke();
          } else {
            ctx.fillStyle = wMat.dk;
            ctx.beginPath(); ctx.moveTo(79.5, 22 + br); ctx.lineTo(70 - ext * 0.5, 25 + br); ctx.lineTo(79.5, 29 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        }
      } else if (weapon === 'spear' || weapon === 'halberd' || weapon === 'trident' || weapon === 'dragon_lance') {
        ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(80, 20 + br, 5, 68 - br, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.tassel; ctx.fillRect(79.5, 21 + br, 6, 4);
        ctx.fillStyle = wMat.hi;
        ctx.beginPath(); ctx.moveTo(82.5, 4 + br); ctx.lineTo(89, 22 + br); ctx.lineTo(76, 22 + br); ctx.closePath();
        ctx.fill(); ctx.stroke();
        if (weapon === 'halberd') {
          ctx.fillStyle = wMat.mid;
          ctx.beginPath(); ctx.moveTo(85, 22 + br); ctx.quadraticCurveTo(97, 24 + br, 93, 39 + br); ctx.quadraticCurveTo(88, 34 + br, 85, 34 + br); ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (weapon === 'trident') {
          ctx.fillStyle = wMat.hi;
          ctx.beginPath(); ctx.moveTo(75, 21 + br); ctx.lineTo(73, 7 + br); ctx.lineTo(79, 19 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(90, 21 + br); ctx.lineTo(92, 7 + br); ctx.lineTo(86, 19 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (weapon === 'dragon_lance') {
          ctx.fillStyle = wMat.trim;
          ctx.beginPath(); ctx.moveTo(72, 34 + br); ctx.lineTo(82.5, 24 + br); ctx.lineTo(93, 34 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        }
      } else if (weapon === 'mace' || weapon === 'warhammer' || weapon === 'flail' || weapon === 'spiked_maul') {
        ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(80, 26 + br, 5, isHeavy2H ? 54 : 44, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.hiltHi; ctx.fillRect(80.6, 44 + br, 3.8, 12);
        if (weapon === 'warhammer' || weapon === 'spiked_maul') {
          ctx.fillStyle = wMat.mid; ctx.beginPath(); ctx.roundRect(70, 15 + br, 25, 14, weapon === 'spiked_maul' ? 5 : 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = wMat.hi; ctx.fillRect(72, 16 + br, 21, 4);
          if (weapon === 'spiked_maul') {
            ctx.fillStyle = wMat.edge;
            ctx.beginPath(); ctx.moveTo(64, 22 + br); ctx.lineTo(71, 18 + br); ctx.lineTo(71, 26 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(101, 22 + br); ctx.lineTo(94, 18 + br); ctx.lineTo(94, 26 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
          }
        } else if (weapon === 'flail') {
          ctx.strokeStyle = wMat.hi; ctx.lineWidth = 2.6;
          ctx.beginPath(); ctx.moveTo(82.5, 26 + br); ctx.lineTo(93, 34 + br); ctx.stroke();
          ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
          ctx.fillStyle = wMat.mid; ctx.beginPath(); ctx.arc(94, 41 + br, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else {
          ctx.fillStyle = wMat.mid; ctx.beginPath(); ctx.arc(82.5, 24 + br, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = wMat.hi; ctx.fillRect(78, 20 + br, 4, 4);
        }
      } else if (weapon === 'dagger' || weapon === 'dagger_stiletto' || weapon === 'dagger_assassin' || weapon === 'dagger_kris') {
        const dg = ctx.createLinearGradient(79, 26, 86, 62);
        dg.addColorStop(0, wMat.hi); dg.addColorStop(0.5, wMat.mid); dg.addColorStop(1, wMat.dk);
        ctx.fillStyle = dg;
        if (weapon === 'dagger_stiletto') {
          ctx.beginPath();
          ctx.moveTo(82, 20 + br); ctx.lineTo(84.8, 60 + br); ctx.lineTo(79.2, 60 + br);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = wMat.edge; ctx.fillRect(81.4, 24 + br, 1.2, 34);
        } else if (weapon === 'dagger_kris') {
          ctx.beginPath();
          ctx.moveTo(82, 22 + br);
          ctx.quadraticCurveTo(89, 31 + br, 81, 40 + br);
          ctx.quadraticCurveTo(89, 49 + br, 85, 60 + br);
          ctx.lineTo(78, 60 + br);
          ctx.quadraticCurveTo(82, 49 + br, 76, 41 + br);
          ctx.quadraticCurveTo(82, 32 + br, 82, 22 + br);
          ctx.closePath(); ctx.fill(); ctx.stroke();
        } else if (weapon === 'dagger_assassin') {
          ctx.beginPath();
          ctx.moveTo(83, 23 + br); ctx.lineTo(88, 35 + br); ctx.lineTo(84, 40 + br); ctx.lineTo(88.5, 47 + br);
          ctx.lineTo(85, 60 + br); ctx.lineTo(78, 60 + br); ctx.lineTo(78.5, 34 + br);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          // Assassin finger-ring pommel!
          ctx.strokeStyle = INK; ctx.lineWidth = 3.2 / Math.sqrt(wScale);
          ctx.beginPath(); ctx.arc(82, 74 + br, 3.2, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = wMat.trim; ctx.lineWidth = 1.6 / Math.sqrt(wScale);
          ctx.beginPath(); ctx.arc(82, 74 + br, 3.2, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = INK; ctx.lineWidth = 3.8 / Math.sqrt(wScale);
        } else {
          ctx.beginPath();
          ctx.moveTo(82, 26 + br); ctx.lineTo(87, 36 + br); ctx.lineTo(85, 60 + br); ctx.lineTo(79, 60 + br); ctx.lineTo(77, 36 + br);
          ctx.closePath(); ctx.fill(); ctx.stroke();
          ctx.fillStyle = wMat.edge; ctx.fillRect(81.2, 30 + br, 1.6, 26);
        }
        ctx.fillStyle = wMat.trim; ctx.beginPath(); ctx.roundRect(74, 58 + br, 16, 4.6, 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(80, 62 + br, 4, 9, 1.5); ctx.fill(); ctx.stroke();
        // Compact gloved hand firmly clasping the dagger hilt!
        ctx.strokeStyle = INK; ctx.lineWidth = 2.4 / Math.sqrt(wScale);
        ctx.fillStyle = gloveFill;
        ctx.beginPath(); ctx.roundRect(77.4, 62.5 + br, 9.2, 7.2, 3); ctx.fill(); ctx.stroke();
        ctx.fillStyle = gloveHi; ctx.fillRect(79.6, 64.2 + br, 3.2, 2);
        // Subtle silver motion glint during active dagger strike!
        if (daggerStreak > 0.05) {
          ctx.save();
          ctx.globalAlpha *= daggerStreak * 0.78;
          ctx.strokeStyle = wMat.edge;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          if (isStiletto) { ctx.moveTo(82, 54 + br); ctx.lineTo(82, 14 + br); }
          else { ctx.moveTo(74, 34 + br); ctx.quadraticCurveTo(84, 18 + br, 90, 38 + br); }
          ctx.stroke();
          ctx.restore();
        }
      } else if (weapon === 'bow' || weapon === 'longbow' || weapon === 'crossbow' || weapon === 'bone_bow') {
        if (weapon === 'crossbow') {
          ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(74, 46 + br, 18, 6, 2); ctx.fill(); ctx.stroke();
          ctx.strokeStyle = wMat.mid; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(88, 34 + br); ctx.quadraticCurveTo(95, 49 + br, 88, 64 + br); ctx.stroke();
        } else {
          ctx.strokeStyle = weapon === 'bone_bow' ? '#e6dec5' : wMat.hilt;
          ctx.lineWidth = weapon === 'longbow' ? 5 : 4.5;
          ctx.beginPath(); ctx.arc(76, 48 + br, weapon === 'longbow' ? 25 : 22, -1.15, 1.15); ctx.stroke();
          ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(86, 26 + br); ctx.lineTo(86, 70 + br); ctx.stroke();
        }
      } else {
        const sg = ctx.createLinearGradient(80, 16, 86, 62);
        sg.addColorStop(0, wMat.hi); sg.addColorStop(0.5, wMat.mid); sg.addColorStop(1, wMat.dk);
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.moveTo(82, 14 + br); ctx.lineTo(88, 23 + br); ctx.lineTo(86, 61 + br); ctx.lineTo(78, 61 + br); ctx.lineTo(76, 23 + br);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = wMat.edge; ctx.fillRect(81, 21 + br, 2, 36);
        ctx.fillStyle = wMat.trim; ctx.beginPath(); ctx.roundRect(72, 59 + br, 20, 6, 2); ctx.fill(); ctx.stroke();
      }
      // Compact armored/leather TWO-HANDED gloves clasping the horizontal shaft (ZERO stick-arms!)
      if (isHeavy2H && !isRangedVisual) {
        const g1 = isSwordVisual ? 67 + br : 66 + br;
        const g2 = isSwordVisual ? 75 + br : 48 + br;
        // Extend hilt slightly on 2H swords so both gauntlets sit cleanly on a true two-handed grip!
        if (isSwordVisual) {
          ctx.strokeStyle = INK; ctx.lineWidth = 3.2 / Math.sqrt(wScale);
          ctx.fillStyle = wMat.hilt;
          ctx.beginPath(); ctx.roundRect(79.5, 64 + br, 5, 16, 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = wMat.trim;
          ctx.beginPath(); ctx.arc(82, 81 + br, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        }
        ctx.strokeStyle = INK; ctx.lineWidth = 2.4 / Math.sqrt(wScale);
        for (const hy of [g1, g2]) {
          ctx.fillStyle = gloveFill;
          ctx.beginPath(); ctx.roundRect(77.4, hy - 3.6, 9.2, 7.2, 3); ctx.fill(); ctx.stroke();
          ctx.fillStyle = gloveHi; ctx.fillRect(79.6, hy - 1.8, 3.2, 2);
        }
      }
      ctx.restore();
      }
    }
  }

  ctx.restore(); // End torso/head lean pivot
  ctx.restore();
}

/**
 * High-craft front-facing grounded monsters in normalized 100x100 space.
 * Supports Memory Echo ghost rendering when seen enemy slips into fog!
 */
export function drawMonsterCraft(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  t: number,
  opts?: { flash?: boolean; charging?: boolean; echo?: boolean; sleeping?: boolean; awakened?: boolean; facing?: 1 | -1; hop?: number }
): void {
  if (opts?.flash && !opts?.echo) {
    drawWithSilhouetteFlash(ctx, (c) => drawMonsterCraft(c, kind, t, { ...opts, flash: false }), 0.8);
    return;
  }
  const br = opts?.sleeping || opts?.echo ? 0 : Math.sin(t * 3.8 + kind.length) * 1.2;
  const hop = opts?.hop ?? 0;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (opts?.echo) {
    ctx.globalAlpha = 0.42 + 0.1 * Math.sin(t * 3);
  }
  if (opts?.facing === -1) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }
  if (hop !== 0) {
    ctx.translate(0, -hop);
  }

  const INK = opts?.echo ? '#3ad8f5' : '#0a0b12';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;

  if (!opts?.echo) {
    const sh = ctx.createRadialGradient(50, 90, 4, 50, 90, 28);
    sh.addColorStop(0, 'rgba(3,4,10,0.72)'); sh.addColorStop(1, 'rgba(3,4,10,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(50, 90, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Crimson charge telegraph aura for Void Warden!
  if (opts?.charging && !opts?.echo) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 14);
    const cg = ctx.createRadialGradient(50, 52, 8, 50, 52, 48);
    cg.addColorStop(0, `rgba(255, 42, 90, ${(0.35 + pulse * 0.25).toFixed(2)})`);
    cg.addColorStop(1, 'rgba(255, 42, 90, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(50, 52, 48, 0, Math.PI * 2); ctx.fill();
  }

  if (kind === 'rat') {
    ctx.beginPath(); ctx.moveTo(72, 82); ctx.bezierCurveTo(92, 80, 92, 56, 80, 58); ctx.stroke();
    ctx.strokeStyle = opts?.echo ? '#7ef4ff' : '#d98f9d'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
    ctx.fillStyle = opts?.echo ? '#1c4f63' : '#db95a2';
    ctx.beginPath(); ctx.roundRect(27, 82, 13, 8, 4); ctx.roundRect(60, 82, 13, 8, 4); ctx.fill(); ctx.stroke();
    const bg = ctx.createRadialGradient(48, 52 + br, 6, 50, 68 + br, 28);
    bg.addColorStop(0, opts?.echo ? '#49b5cc' : '#b5a299');
    bg.addColorStop(1, opts?.echo ? '#143847' : '#473b38');
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(50, 67 + br, 24, 21, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#2a6f85' : '#8c7a72';
    ctx.beginPath(); ctx.arc(32, 41 + br, 10, 0, Math.PI * 2); ctx.arc(68, 41 + br, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = '#e89eb0';
      ctx.beginPath(); ctx.arc(33, 42 + br, 5, 0, Math.PI * 2); ctx.arc(67, 42 + br, 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = opts?.echo ? '#388ca3' : '#a8948b';
    ctx.beginPath(); ctx.ellipse(50, 58 + br, 17, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#d4fcff' : '#ff2e55';
    ctx.beginPath(); ctx.arc(42, 54 + br, 3.2, 0, Math.PI * 2); ctx.arc(58, 54 + br, 3.2, 0, Math.PI * 2); ctx.fill();
    if (!opts?.echo) {
      ctx.fillStyle = '#ff8ca3'; ctx.beginPath(); ctx.ellipse(50, 64 + br, 4.5, 3, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(43, 68 + br); ctx.lineTo(45.5, 74 + br); ctx.lineTo(48, 68 + br);
      ctx.moveTo(52, 68 + br); ctx.lineTo(54.5, 74 + br); ctx.lineTo(57, 68 + br); ctx.fill();
      ctx.fillStyle = '#6ef289'; ctx.beginPath(); ctx.arc(54.5, 76 + br, 2.3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (kind === 'slime') {
    const sq = opts?.echo ? 0 : Math.sin(t * 4) * 2;
    const sg = ctx.createRadialGradient(44, 52, 6, 50, 68, 34);
    sg.addColorStop(0, opts?.echo ? '#7ef4ff' : '#d896ff');
    sg.addColorStop(0.55, opts?.echo ? '#2a8aa6' : '#8a34cc');
    sg.addColorStop(1, opts?.echo ? '#103545' : '#3b1263');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(19 - sq * 0.5, 86);
    ctx.quadraticCurveTo(18, 42 + sq, 50, 40 + sq);
    ctx.quadraticCurveTo(82, 42 + sq, 81 + sq * 0.5, 86);
    ctx.quadraticCurveTo(50, 92, 19 - sq * 0.5, 86);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!opts?.echo) {
      const cg = ctx.createRadialGradient(50, 66 + br, 2, 50, 66 + br, 14);
      cg.addColorStop(0, '#e8feff'); cg.addColorStop(0.5, '#5ee8ff'); cg.addColorStop(1, 'rgba(94,232,255,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(50, 66 + br, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(38, 53 + sq * 0.5, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#140821';
    ctx.beginPath(); ctx.ellipse(40, 66 + sq * 0.3, 4.5, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(60, 66 + sq * 0.3, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = opts?.echo ? '#d4fcff' : '#fff099';
    ctx.beginPath(); ctx.arc(41, 65 + sq * 0.3, 2, 0, Math.PI * 2); ctx.arc(61, 65 + sq * 0.3, 2, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'skeleton') {
    fillGradRect(ctx, 35, 74, 10, 16, opts?.echo ? '#6be4ff' : '#ebe5d8', opts?.echo ? '#1c5369' : '#9e9584', 3); ctx.stroke();
    fillGradRect(ctx, 55, 74, 10, 16, opts?.echo ? '#6be4ff' : '#ebe5d8', opts?.echo ? '#1c5369' : '#9e9584', 3); ctx.stroke();
    fillGradRect(ctx, 34, 46 + br, 32, 29, opts?.echo ? '#1d4d61' : '#24293b', '#121520', 6); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#f0eadc';
    for (let i = 0; i < 3; i++) ctx.fillRect(39, 50 + i * 7 + br, 22, 4);
    fillGradRect(ctx, 34, 19 + br, 32, 27, opts?.echo ? '#8ef5ff' : '#ffffff', opts?.echo ? '#2a7991' : '#cfc7b6', 10); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#225e73' : '#4e7d8c';
    ctx.beginPath(); ctx.arc(50, 23 + br, 18, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#110f17';
    ctx.beginPath(); ctx.arc(43, 32 + br, 4.2, 0, Math.PI * 2); ctx.arc(57, 32 + br, 4.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = opts?.echo ? '#d4fcff' : '#ff385c';
    ctx.beginPath(); ctx.arc(43, 32 + br, 2, 0, Math.PI * 2); ctx.arc(57, 32 + br, 2, 0, Math.PI * 2); ctx.fill();
    // Shield & Spear
    ctx.fillStyle = opts?.echo ? '#225e73' : '#996234';
    ctx.beginPath(); ctx.arc(25, 62 + br, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#f2be54';
    ctx.beginPath(); ctx.arc(25, 62 + br, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#225e73' : '#784824';
    ctx.beginPath(); ctx.roundRect(77, 22 + br, 5, 68 - br, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#b8f7ff' : '#dceaff';
    ctx.beginPath(); ctx.moveTo(79.5, 5 + br); ctx.lineTo(86, 22 + br); ctx.lineTo(73, 22 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'wraith') {
    // Gölge Tayfı (Spectral phantom — physical immune unless Surprised or hit by Magic!)
    const drift = opts?.echo ? 0 : Math.sin(t * 4.5) * 4.5;
    ctx.save();
    ctx.globalAlpha *= opts?.echo ? 0.85 : 0.9;
    // Ethereal outer mist aura
    const ag = ctx.createRadialGradient(50, 52 + drift, 8, 50, 54 + drift, 36);
    ag.addColorStop(0, 'rgba(155, 110, 255, 0.36)');
    ag.addColorStop(1, 'rgba(107, 228, 255, 0)');
    ctx.fillStyle = ag;
    ctx.beginPath(); ctx.arc(50, 54 + drift, 36, 0, Math.PI * 2); ctx.fill();

    // Tattered floating shroud (floats smoothly above floor with wispy tails!)
    const wg = ctx.createLinearGradient(50, 16 + drift, 50, 86 + drift);
    wg.addColorStop(0, opts?.echo ? '#7ef4ff' : '#6c4ca8');
    wg.addColorStop(0.55, opts?.echo ? '#2a6f85' : '#2d1e4d');
    wg.addColorStop(1, opts?.echo ? '#102e3b' : '#120a24');
    ctx.fillStyle = wg;
    ctx.beginPath();
    ctx.moveTo(50, 14 + drift);
    ctx.quadraticCurveTo(78, 22 + drift, 76, 62 + drift);
    ctx.lineTo(70, 84 + drift);
    ctx.lineTo(60, 74 + drift);
    ctx.lineTo(50, 87 + drift);
    ctx.lineTo(40, 74 + drift);
    ctx.lineTo(30, 84 + drift);
    ctx.lineTo(24, 62 + drift);
    ctx.quadraticCurveTo(22, 22 + drift, 50, 14 + drift);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Deep hollow hood face
    ctx.fillStyle = '#080512';
    ctx.beginPath(); ctx.ellipse(50, 41 + drift, 14, 13, 0, 0, Math.PI * 2); ctx.fill();
    // Piercing ghostly spectral eyes
    ctx.fillStyle = opts?.echo ? '#d4fcff' : '#8ef5ff';
    ctx.beginPath();
    ctx.ellipse(43, 40 + drift, 4, 2.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(57, 40 + drift, 4, 2.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Floating spectral wisps beside hands
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#c78cff';
    ctx.beginPath();
    ctx.arc(24, 52 + drift * 0.7, 5, 0, Math.PI * 2);
    ctx.arc(76, 52 - drift * 0.7, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (kind === 'statue') {
    // Forge Stone Knight Statue: IDENTICAL to inert stone statue while dormant (awakened === false)!
    // Once provoked (awakened === true), fiery amber eyes & stone cracks ignite!
    const awake = !!opts?.awakened && !opts?.echo;
    const stTop = opts?.echo ? '#7ef4ff' : (awake ? '#8c92a4' : '#7f8799');
    const stMid = opts?.echo ? '#2d7a94' : '#586073';
    const stBot = opts?.echo ? '#143847' : '#313745';
    const bob = awake ? br : 0;

    // Carved square stone pedestal base
    fillGradRect(ctx, 24, 79, 52, 12, stMid, stBot, 3); ctx.stroke();
    ctx.fillStyle = stTop; ctx.fillRect(26, 80, 48, 3);
    // Armored stone legs & cloak
    fillGradRect(ctx, 32, 44 + bob, 36, 36, stTop, stBot, 6); ctx.stroke();
    // Broad stone pauldrons
    fillGradRect(ctx, 21, 41 + bob, 16, 17, stTop, stMid, 5); ctx.stroke();
    fillGradRect(ctx, 63, 41 + bob, 16, 17, stTop, stMid, 5); ctx.stroke();
    // Carved knight greathelm head
    fillGradRect(ctx, 34, 15 + bob, 32, 27, stTop, stMid, 8); ctx.stroke();
    ctx.fillStyle = '#141720'; ctx.fillRect(39, 26 + bob, 22, 5);
    if (awake) {
      // Glowing molten amber eyes & glowing chest crack when alive!
      ctx.fillStyle = '#ff6b24'; ctx.fillRect(41, 27 + bob, 6, 3); ctx.fillRect(53, 27 + bob, 6, 3);
      ctx.fillStyle = '#ffe082'; ctx.fillRect(43, 27.5 + bob, 2, 2); ctx.fillRect(55, 27.5 + bob, 2, 2);
      ctx.strokeStyle = '#ff8533'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(46, 48 + bob); ctx.lineTo(52, 56 + bob); ctx.lineTo(48, 66 + bob); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
    }
    // Heavy stone greatsword held vertically down center (or raised slightly when awakened!)
    const swY = awake ? -6 : 0;
    fillGradRect(ctx, 46, 38 + bob + swY, 8, 42, '#aeb7cc', '#495163', 2); ctx.stroke();
    fillGradRect(ctx, 36, 46 + bob + swY, 28, 6, '#99a3ba', '#414859', 2); ctx.stroke();
  } else if (kind === 'duelist') {
    // Fearless Red Duelist: plumed cavalier hat, crimson velvet shoulder cape, indigo-gold doublet & gleaming rapier!
    const enGarde = !!opts?.awakened && !opts?.echo;
    const capeTop = opts?.echo ? '#49a6c4' : '#e0314b';
    const capeBot = opts?.echo ? '#143847' : '#6e1022';
    const coatTop = opts?.echo ? '#3489a6' : '#2d3b66';
    const coatBot = opts?.echo ? '#143847' : '#141b33';

    // Flowing crimson velvet shoulder cape draped dramatically behind left shoulder
    ctx.fillStyle = capeTop;
    ctx.beginPath();
    ctx.moveTo(32, 42 + br); ctx.quadraticCurveTo(14, 52 + br, 16, 82);
    ctx.quadraticCurveTo(32, 78, 42, 74); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Tall buckled cavalier boots
    fillGradRect(ctx, 34, 71, 12, 19, opts?.echo ? '#2a6f85' : '#4a2b18', '#1f1108', 3); ctx.stroke();
    fillGradRect(ctx, 54, 71, 12, 19, opts?.echo ? '#2a6f85' : '#4a2b18', '#1f1108', 3); ctx.stroke();

    // Tailored indigo-gold fencing doublet
    fillGradRect(ctx, 31, 43 + br, 38, 32, coatTop, coatBot, 8); ctx.stroke();
    if (!opts?.echo) {
      // Gold sash & buttons
      ctx.fillStyle = '#f2be54';
      ctx.fillRect(48, 47 + br, 4, 4); ctx.fillRect(48, 55 + br, 4, 4);
      ctx.fillStyle = '#b8253d'; ctx.fillRect(32, 65 + br, 36, 5);
      ctx.fillStyle = '#ffe082'; ctx.fillRect(46, 65 + br, 8, 5);
    }

    // Crimson cape collar & shoulder drape
    ctx.fillStyle = capeBot;
    ctx.beginPath(); ctx.moveTo(27, 44 + br); ctx.quadraticCurveTo(50, 52 + br, 72, 44 + br);
    ctx.lineTo(66, 54 + br); ctx.quadraticCurveTo(48, 59 + br, 29, 54 + br); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Head & poised fearless gaze
    fillGradRect(ctx, 36, 20 + br, 28, 24, opts?.echo ? '#49b5cc' : '#f0c8a8', opts?.echo ? '#1c4f63' : '#b88565', 9); ctx.stroke();
    // Dark domino mask / determined brow
    ctx.fillStyle = opts?.echo ? '#143847' : '#1b1d2b';
    ctx.fillRect(38, 28 + br, 24, 6);
    ctx.fillStyle = opts?.echo ? '#c9fcff' : (enGarde ? '#ff4268' : '#ffe899');
    ctx.fillRect(42, 30 + br, 5, 3); ctx.fillRect(54, 30 + br, 5, 3);

    // Wide-brimmed crimson cavalier hat + dramatic sweeping white plume feather!
    ctx.fillStyle = opts?.echo ? '#2d7a94' : '#9c1b33';
    ctx.beginPath(); ctx.ellipse(50, 21 + br, 24, 6.5, -0.06, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    fillGradRect(ctx, 36, 9 + br, 28, 13, capeTop, capeBot, 6); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = '#f2be54'; ctx.fillRect(37, 17 + br, 26, 3);
      // Sweeping ivory feather plume
      ctx.fillStyle = '#f5f8ff';
      ctx.beginPath();
      ctx.moveTo(37, 15 + br); ctx.quadraticCurveTo(18, 4 + br, 13, 16 + br);
      ctx.quadraticCurveTo(24, 15 + br, 37, 19 + br); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Gleaming Gold-Hilted Duelist Rapier!
    ctx.save();
    ctx.translate(74, 56 + br);
    ctx.rotate(enGarde ? -0.45 : 0.12);
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#eef6ff';
    ctx.beginPath(); ctx.moveTo(-2, -38); ctx.lineTo(2.5, -38); ctx.lineTo(3, 6); ctx.lineTo(-3, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#6be4ff' : '#f2be54';
    ctx.beginPath(); ctx.arc(0, 6, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a2b18'; ctx.fillRect(-2.5, 11, 5, 9); ctx.stroke();
    ctx.restore();
  } else if (kind === 'duelist_archer') {
    // Red Duelist's Archer Companion: plumed emerald-crimson hunter coat, rich golden coin pouch, poised hunting bow!
    const ready = !!opts?.awakened && !opts?.echo;
    const cloakTop = opts?.echo ? '#49a6c4' : '#2d7a5c';
    const cloakBot = opts?.echo ? '#143847' : '#12382b';
    const trimCol = opts?.echo ? '#8ef5ff' : '#f2be54';

    // Hunter's quiver peeking behind shoulder
    ctx.fillStyle = opts?.echo ? '#2a6f85' : '#6e4223';
    ctx.beginPath(); ctx.roundRect(22, 27 + br, 10, 26, 3); ctx.fill(); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = '#e63956';
      ctx.fillRect(23, 21 + br, 3, 7); ctx.fillRect(27, 22 + br, 3, 6);
    }

    // Tall leather ranger boots
    fillGradRect(ctx, 35, 72, 11, 18, opts?.echo ? '#2a6f85' : '#57361e', '#24140a', 3); ctx.stroke();
    fillGradRect(ctx, 54, 72, 11, 18, opts?.echo ? '#2a6f85' : '#57361e', '#24140a', 3); ctx.stroke();

    // Forest-emerald velvet doublet with crimson shoulder sash & plump golden coin pouch!
    fillGradRect(ctx, 32, 43 + br, 36, 31, cloakTop, cloakBot, 8); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = '#c92a45';
      ctx.beginPath(); ctx.moveTo(33, 44 + br); ctx.lineTo(44, 44 + br); ctx.lineTo(66, 68 + br); ctx.lineTo(56, 70 + br); ctx.closePath(); ctx.fill();
      // Bulging gold pouch on hip (hints at rich gold drop!)
      ctx.fillStyle = '#f2be54';
      ctx.beginPath(); ctx.arc(36, 67 + br, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(33, 64 + br, 3, 2);
    }

    // Head & keen sharpshooter eyes
    fillGradRect(ctx, 37, 21 + br, 26, 23, opts?.echo ? '#49b5cc' : '#f0c8a8', opts?.echo ? '#1c4f63' : '#b88565', 9); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#c9fcff' : (ready ? '#ff4268' : '#ffe899');
    ctx.fillRect(43, 30 + br, 4, 3); ctx.fillRect(54, 30 + br, 4, 3);

    // Jaunty feathered hunter's cap with crimson plume!
    ctx.fillStyle = cloakBot;
    ctx.beginPath(); ctx.ellipse(50, 22 + br, 21, 5.5, -0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    fillGradRect(ctx, 37, 11 + br, 26, 12, cloakTop, cloakBot, 6); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = trimCol; ctx.fillRect(38, 18 + br, 24, 2.5);
      ctx.fillStyle = '#e0314b';
      ctx.beginPath();
      ctx.moveTo(39, 15 + br); ctx.quadraticCurveTo(23, 5 + br, 17, 15 + br);
      ctx.quadraticCurveTo(28, 15 + br, 39, 18 + br); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Poised curved hunting bow + nocked gold-tipped arrow!
    ctx.save();
    ctx.translate(72, 54 + br);
    ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.arc(-4, 0, 22, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = opts?.echo ? '#7ef4ff' : '#a8602a'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(-4, 0, 22, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(5, -20); ctx.lineTo(ready ? -6 : 5, 0); ctx.lineTo(5, 20); ctx.stroke();
    // Nocked arrow pointing forward
    ctx.strokeStyle = opts?.echo ? '#b8f7ff' : '#ffe082'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(ready ? -6 : 2, 0); ctx.lineTo(24, 0); ctx.stroke();
    ctx.fillStyle = trimCol;
    ctx.beginPath(); ctx.moveTo(27, 0); ctx.lineTo(20, -4); ctx.lineTo(20, 4); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else {
    // Void Warden
    const axeLift = opts?.charging ? -10 : 0;
    fillGradRect(ctx, 27, 74, 17, 17, opts?.echo ? '#2d7a94' : '#4d3c6b', '#151226', 4); ctx.stroke();
    fillGradRect(ctx, 56, 74, 17, 17, opts?.echo ? '#2d7a94' : '#4d3c6b', '#151226', 4); ctx.stroke();
    fillGradRect(ctx, 24, 40 + br, 52, 38, opts?.echo ? '#3489a6' : '#5a467d', '#18142b', 10); ctx.stroke();
    if (!opts?.echo) {
      fillGradRect(ctx, 44, 46 + br, 12, 30, '#ffd666', '#b87e1e', 3); ctx.stroke();
    }
    fillGradRect(ctx, 16, 38 + br, 16, 18, opts?.echo ? '#49a6c4' : '#745c9e', '#201936', 7); ctx.stroke();
    fillGradRect(ctx, 68, 38 + br, 16, 18, opts?.echo ? '#49a6c4' : '#745c9e', '#201936', 7); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#7ef4ff' : '#8b70ba';
    ctx.beginPath();
    ctx.moveTo(33, 24 + br); ctx.quadraticCurveTo(18, 12 + br, 20, 4 + br); ctx.lineTo(42, 16 + br);
    ctx.moveTo(67, 24 + br); ctx.quadraticCurveTo(82, 12 + br, 80, 4 + br); ctx.lineTo(58, 16 + br);
    ctx.fill(); ctx.stroke();
    fillGradRect(ctx, 32, 14 + br, 36, 28, opts?.echo ? '#449cb8' : '#66508c', '#1e1933', 10); ctx.stroke();
    ctx.fillStyle = '#0e0a17'; ctx.fillRect(37, 25 + br, 26, 7);
    ctx.fillStyle = opts?.echo ? '#c9fcff' : '#ff2a5a'; ctx.fillRect(39, 26.5 + br, 22, 4);
    ctx.fillStyle = '#ffd1dc'; ctx.fillRect(46, 27.5 + br, 8, 2);
    // Great Halberd (lifts up dramatically when charging heavy strike!)
    ctx.fillStyle = opts?.echo ? '#5ecce6' : '#75829e';
    ctx.beginPath(); ctx.roundRect(84, 14 + br + axeLift, 5, 76 - br - axeLift * 0.4, 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : (opts?.charging ? '#ff4268' : '#c93458');
    ctx.beginPath();
    ctx.moveTo(87, 14 + br + axeLift); ctx.quadraticCurveTo(101, 28 + br + axeLift, 87, 46 + br + axeLift);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }

  ctx.restore();
}

const POTION_PALETTE: Record<string, { c: string; hi: string; dk: string; shape: PotionBottleShape }> = {
  potion_red:    { c: '#e63956', hi: '#ff8fa3', dk: '#7a1228', shape: 'round' },
  potion_green:  { c: '#2ec47a', hi: '#8ff7c1', dk: '#0f5c36', shape: 'teardrop' },
  potion_blue:   { c: '#3b9eff', hi: '#9be0ff', dk: '#134482', shape: 'diamond' },
  potion_amber:  { c: '#f29f24', hi: '#ffe082', dk: '#7d440a', shape: 'square' },
  potion_violet: { c: '#9b52e8', hi: '#d8abff', dk: '#411775', shape: 'tall' },
  potion_silver: { c: '#9eb6d4', hi: '#eef6ff', dk: '#3b4d66', shape: 'gourd' },
};

function drawGlintStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

function drawItemInk48(ctx: CanvasRenderingContext2D, visual: VisualStyleId, size: number, quality: ItemQuality): void {
  ctx.save();
  ctx.scale(size / 48, size / 48);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#090b12';
  const mat = getItemMaterialSpec(undefined, quality);
  const steelHi = mat.hi;
  const steelMid = mat.mid;
  const steelDk = mat.dk;
  const goldCol = mat.trim;
  const edgeCol = mat.edge;
  const hiltCol = mat.hilt;
  const hiltHi = mat.hiltHi;
  const tasselCol = mat.tassel;

  const stroke = (lw = 2.6) => { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); };

  /** Draws an evolving shaft/handle with material-matched metallic wrap bands on Steel+ tiers! */
  const drawEvolvingShaft = (x0: number, y0: number, x1: number, y1: number, outerW = 7.2, innerW = 4.0) => {
    ctx.strokeStyle = INK; ctx.lineWidth = outerW;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = hiltCol; ctx.lineWidth = innerW;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    // Crisp highlight edge + ornate metal grip bands on higher tiers (Steel+ -> Jade!)
    ctx.strokeStyle = hiltHi; ctx.lineWidth = Math.max(1.2, innerW * 0.34);
    ctx.beginPath();
    ctx.moveTo(x0 + (x1 - x0) * 0.14, y0 + (y1 - y0) * 0.14);
    ctx.lineTo(x0 + (x1 - x0) * 0.54, y0 + (y1 - y0) * 0.54);
    ctx.stroke();
    if (quality >= -1) {
      const bands = quality >= 1 ? [0.22, 0.42, 0.64] : [0.28, 0.55];
      ctx.strokeStyle = quality >= 0 ? goldCol : steelHi;
      ctx.lineWidth = innerW * 0.72;
      for (const u of bands) {
        const bx = x0 + (x1 - x0) * u;
        const by = y0 + (y1 - y0) * u;
        const nx = (x1 - x0) * 0.045;
        const ny = (y1 - y0) * 0.045;
        ctx.beginPath(); ctx.moveTo(bx - nx, by - ny); ctx.lineTo(bx + nx, by + ny); ctx.stroke();
      }
    }
  };

  // 1. Handcrafted Glass Alchemy Flasks (6 colors, 3 bottle silhouettes, filling ~90% of slot!)
  if (POTION_PALETTE[visual]) {
    const p = POTION_PALETTE[visual];
    ctx.fillStyle = '#b57c45';
    ctx.beginPath(); ctx.roundRect(19, 4, 10, 7, 2); ctx.fill(); stroke(2.2);
    ctx.fillStyle = '#e0ab6c'; ctx.fillRect(21, 5.5, 4, 4);
    ctx.fillStyle = '#b7d4e8';
    ctx.beginPath(); ctx.roundRect(17, 10, 14, 4.5, 2); ctx.fill(); stroke(2.1);

    const shape = getPotionBottleShape(visual, p.shape);
    const traceBottle = () => {
      ctx.beginPath();
      if (shape === 'diamond') {
        ctx.moveTo(20, 14); ctx.lineTo(28, 14); ctx.lineTo(40, 28); ctx.lineTo(24, 44); ctx.lineTo(8, 28);
      } else if (shape === 'teardrop') {
        ctx.moveTo(20, 14); ctx.lineTo(28, 14); ctx.quadraticCurveTo(40, 26, 38, 36);
        ctx.quadraticCurveTo(36, 44, 24, 44); ctx.quadraticCurveTo(12, 44, 10, 36); ctx.quadraticCurveTo(8, 26, 20, 14);
      } else if (shape === 'square') {
        // Broad square apothecary flask with beveled corners
        ctx.moveTo(20, 14); ctx.lineTo(28, 14); ctx.lineTo(28, 18);
        ctx.lineTo(36, 18); ctx.lineTo(39, 21); ctx.lineTo(39, 40);
        ctx.lineTo(36, 43); ctx.lineTo(12, 43); ctx.lineTo(9, 40);
        ctx.lineTo(9, 21); ctx.lineTo(12, 18); ctx.lineTo(20, 18);
      } else if (shape === 'tall') {
        // Slender tall alchemist vial
        ctx.moveTo(19, 14); ctx.lineTo(29, 14); ctx.lineTo(32, 19);
        ctx.lineTo(32, 39); ctx.quadraticCurveTo(32, 44, 24, 44);
        ctx.quadraticCurveTo(16, 44, 16, 39); ctx.lineTo(16, 19);
      } else if (shape === 'gourd') {
        // Double-bulbed hourglass gourd potion bottle!
        ctx.moveTo(20, 14); ctx.lineTo(28, 14);
        ctx.bezierCurveTo(36, 16, 36, 25, 30, 27);
        ctx.bezierCurveTo(41, 30, 41, 43, 24, 44);
        ctx.bezierCurveTo(7, 43, 7, 30, 18, 27);
        ctx.bezierCurveTo(12, 25, 12, 16, 20, 14);
      } else {
        ctx.moveTo(20, 14); ctx.lineTo(28, 14); ctx.lineTo(29, 19);
        ctx.arc(24, 30, 14.5, -1.2, Math.PI + 1.2);
      }
      ctx.closePath();
    };

    traceBottle();
    ctx.fillStyle = 'rgba(180, 220, 245, 0.22)';
    ctx.fill();

    ctx.save();
    ctx.clip();
    const lg = ctx.createRadialGradient(20, 28, 2, 24, 34, 18);
    lg.addColorStop(0, p.hi); lg.addColorStop(0.55, p.c); lg.addColorStop(1, p.dk);
    ctx.fillStyle = lg; ctx.fillRect(4, 22, 40, 24);
    ctx.fillStyle = p.hi;
    ctx.beginPath(); ctx.ellipse(24, 22.5, 13, 3, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(20, 33, 2, 0, Math.PI * 2); ctx.arc(28, 29, 1.5, 0, Math.PI * 2); ctx.arc(24, 37, 1.3, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    traceBottle();
    stroke(2.5);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.84)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(24, 30, 10.5, Math.PI * 1.12, Math.PI * 1.44); ctx.stroke();
    ctx.restore();
    return;
  }

  switch (visual) {
    case 'runeblade': {
      // Full-slot diagonal Short Sword — high-contrast 2-facet material bevel!
      const g = ctx.createLinearGradient(12, 36, 44, 4);
      g.addColorStop(0, steelDk); g.addColorStop(0.48, steelMid); g.addColorStop(1, steelHi);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(43, 5); ctx.lineTo(41, 14); ctx.lineTo(22, 33); ctx.lineTo(15, 26); ctx.lineTo(34, 7); ctx.closePath();
      ctx.fill(); stroke(2.6);
      // Darker lower half-facet for crisp 3D metallic luster
      ctx.fillStyle = steelDk;
      ctx.globalAlpha = 0.45;
      ctx.beginPath(); ctx.moveTo(42, 6); ctx.lineTo(41, 14); ctx.lineTo(22, 33); ctx.lineTo(18.5, 29.5); ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      // Bright specular ridge along spine
      ctx.strokeStyle = quality <= -2 ? steelHi : edgeCol; ctx.lineWidth = quality >= 0 ? 1.9 : 1.4;
      ctx.beginPath(); ctx.moveTo(40, 8); ctx.lineTo(19, 29); ctx.stroke();
      if (quality <= -2) {
        ctx.fillStyle = '#0c0f17';
        ctx.beginPath(); ctx.moveTo(29, 13); ctx.lineTo(32, 16); ctx.lineTo(27, 16); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(11, 22); ctx.lineTo(26, 37); ctx.lineTo(23, 40); ctx.lineTo(8, 25); ctx.closePath(); ctx.fill(); stroke(2.3);
      ctx.fillStyle = hiltCol;
      ctx.beginPath(); ctx.moveTo(14, 31); ctx.lineTo(17, 34); ctx.lineTo(10, 41); ctx.lineTo(7, 38); ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(13, 34); ctx.lineTo(10, 37); ctx.stroke();
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(7.5, 40.5, 3.6, 0, Math.PI * 2); ctx.fill(); stroke(2.1);
      if (quality >= 0) drawGlintStar(ctx, 37, 11, quality >= 2 ? 5.5 : 4.5, edgeCol);
      break;
    }
    case 'greatsword': {
      // Wide heavy Knight Broadsword with sculpted fuller & ruby/material pommel!
      const g = ctx.createLinearGradient(10, 38, 44, 4);
      g.addColorStop(0, steelDk); g.addColorStop(0.45, steelMid); g.addColorStop(1, steelHi);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(44, 4); ctx.lineTo(42, 17); ctx.lineTo(24, 35); ctx.lineTo(13, 24); ctx.lineTo(31, 6); ctx.closePath();
      ctx.fill(); stroke(2.6);
      ctx.strokeStyle = steelDk; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(36, 12); ctx.lineTo(20, 28); ctx.stroke();
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(41, 7); ctx.lineTo(18, 30); ctx.stroke();
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(7, 20); ctx.quadraticCurveTo(17, 25, 28, 41); ctx.lineTo(22, 40); ctx.quadraticCurveTo(15, 30, 8, 26); ctx.closePath();
      ctx.fill(); stroke(2.3);
      ctx.fillStyle = hiltCol;
      ctx.beginPath(); ctx.moveTo(14, 31); ctx.lineTo(17, 34); ctx.lineTo(10, 41); ctx.lineTo(7, 38); ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(13.5, 33.5); ctx.lineTo(10.5, 36.5); ctx.stroke();
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.arc(7.5, 40.5, 3.8, 0, Math.PI * 2); ctx.fill(); stroke(2);
      if (quality >= 0) drawGlintStar(ctx, 38, 10, quality >= 2 ? 5.5 : 4.8, edgeCol);
      break;
    }
    case 'sword_curved': {
      // Curved Scimitar / Sabre!
      const g = ctx.createLinearGradient(8, 36, 44, 4);
      g.addColorStop(0, steelDk); g.addColorStop(0.48, steelMid); g.addColorStop(1, steelHi);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(42, 5); ctx.quadraticCurveTo(44, 24, 20, 35); ctx.lineTo(15, 29); ctx.quadraticCurveTo(33, 21, 35, 8);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      ctx.strokeStyle = quality <= -2 ? steelHi : edgeCol; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(40.5, 8); ctx.quadraticCurveTo(41, 22, 20, 33); ctx.stroke();
      if (quality <= -2) {
        ctx.fillStyle = '#0c0f17';
        ctx.beginPath(); ctx.moveTo(37, 19); ctx.lineTo(40, 21); ctx.lineTo(36, 23); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(16, 33, 4.5, 0, Math.PI * 2); ctx.fill(); stroke(2.2);
      ctx.fillStyle = hiltCol;
      ctx.beginPath(); ctx.moveTo(13, 35); ctx.lineTo(16, 38); ctx.lineTo(9, 43); ctx.lineTo(6, 40); ctx.closePath(); ctx.fill(); stroke(2.1);
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(12, 37); ctx.lineTo(9, 40); ctx.stroke();
      if (quality >= 0) drawGlintStar(ctx, 38, 12, 4.6, edgeCol);
      break;
    }
    case 'sword_special': {
      // Elite Crescent Moonblade (Ay Çeliği +1 / Adamantium +2 / Yeşimtaşı +3 — adapts to exact material!)
      const g = ctx.createLinearGradient(12, 36, 44, 4);
      g.addColorStop(0, steelDk); g.addColorStop(0.5, steelMid); g.addColorStop(1, steelHi);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(44, 4); ctx.quadraticCurveTo(45, 19, 31, 29); ctx.lineTo(22, 34); ctx.lineTo(14, 26);
      ctx.lineTo(22, 16); ctx.quadraticCurveTo(33, 7, 44, 4);
      ctx.closePath(); ctx.fill(); stroke(2.6);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(42, 6); ctx.quadraticCurveTo(42, 18, 29, 27); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(28, 20, 5.5, -0.7, 2.2); ctx.stroke();
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(9, 20); ctx.lineTo(28, 39); ctx.lineTo(23, 41); ctx.lineTo(7, 25); ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.fillStyle = hiltCol;
      ctx.beginPath(); ctx.moveTo(13, 31); ctx.lineTo(17, 35); ctx.lineTo(9, 42); ctx.lineTo(6, 39); ctx.closePath(); ctx.fill(); stroke(2.1);
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(13, 34); ctx.lineTo(9, 38); ctx.stroke();
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.arc(7, 41, 3.6, 0, Math.PI * 2); ctx.fill(); stroke(1.9);
      drawGlintStar(ctx, 38, 10, 5.5, edgeCol);
      break;
    }
    case 'bone_bow': {
      // Composite Ivory/Bone Bow: curved pale horn limbs with dark leather wraps & barbed arrow!
      ctx.strokeStyle = INK; ctx.lineWidth = 8.4;
      ctx.beginPath(); ctx.moveTo(11, 6); ctx.bezierCurveTo(28, 7, 40, 18, 41, 37); ctx.stroke();
      ctx.strokeStyle = '#e0d6bc'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(11, 6); ctx.bezierCurveTo(28, 7, 40, 18, 41, 37); ctx.stroke();
      ctx.strokeStyle = '#fff9eb'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(12, 5.8); ctx.bezierCurveTo(27, 7, 38.5, 17, 40, 35); ctx.stroke();
      // Jagged bone/material recurve tips + material-matched grip wrap
      ctx.strokeStyle = hiltCol; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(29, 14); ctx.lineTo(34, 19); ctx.stroke();
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(5, 4); ctx.lineTo(9, 10); ctx.closePath(); ctx.fill(); stroke(1.7);
      ctx.beginPath(); ctx.moveTo(41, 37); ctx.lineTo(44, 43); ctx.lineTo(37, 40); ctx.closePath(); ctx.fill(); stroke(1.7);
      // Taut string + barbed arrow
      ctx.strokeStyle = '#e8f0ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(11, 6); ctx.lineTo(15, 33); ctx.lineTo(41, 37); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(7, 41); ctx.lineTo(39, 9); ctx.stroke();
      ctx.strokeStyle = quality >= 0 ? hiltHi : '#d4c39e'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(7, 41); ctx.lineTo(39, 9); ctx.stroke();
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.moveTo(44, 4); ctx.lineTo(39, 15); ctx.lineTo(37, 11); ctx.lineTo(33, 9); ctx.closePath(); ctx.fill(); stroke(1.9);
      ctx.fillStyle = tasselCol;
      ctx.beginPath(); ctx.moveTo(5, 43); ctx.lineTo(13, 40); ctx.lineTo(9, 35); ctx.closePath(); ctx.fill();
      if (quality >= 0) drawGlintStar(ctx, 40, 8, 4.5, edgeCol);
      break;
    }
    case 'trident': {
      // Three-Pronged Barbed Trident: evolving polearm haft + ornate cross-collar + 3 parallel sharp prongs!
      drawEvolvingShaft(6, 42, 29, 19, 7, 3.8);
      // Sculpted trident fork cross-bar
      ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
      ctx.beginPath(); ctx.moveTo(18, 16); ctx.quadraticCurveTo(28, 20, 32, 30); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(18, 16); ctx.quadraticCurveTo(28, 20, 32, 30); ctx.stroke();
      // Left outer prong
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.moveTo(18, 16); ctx.lineTo(32, 3); ctx.lineTo(26, 15); ctx.lineTo(22, 18); ctx.closePath(); ctx.fill(); stroke(2);
      // Right outer prong
      ctx.beginPath(); ctx.moveTo(32, 30); ctx.lineTo(45, 16); ctx.lineTo(33, 22); ctx.lineTo(30, 26); ctx.closePath(); ctx.fill(); stroke(2);
      // Tall center barbed spear prong
      const tg = ctx.createLinearGradient(25, 22, 44, 4);
      tg.addColorStop(0, steelDk); tg.addColorStop(0.5, steelMid); tg.addColorStop(1, steelHi);
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.moveTo(45, 3); ctx.lineTo(34, 18); ctx.lineTo(28, 20); ctx.lineTo(30, 14); ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.fillStyle = goldCol; ctx.beginPath(); ctx.arc(28, 20, 3, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
      if (quality >= 0) drawGlintStar(ctx, 41, 7, 4.5, edgeCol);
      break;
    }
    case 'dragon_lance': {
      // End-Game Dragon Lance: fluted spiral conical war-lance + ornate winged vamplate handguard + material pennant!
      drawEvolvingShaft(5, 43, 19, 29, 7, 3.8);
      // Flowing material-matched dragon pennant
      ctx.fillStyle = tasselCol;
      ctx.beginPath(); ctx.moveTo(19, 27); ctx.lineTo(33, 35); ctx.lineTo(26, 36); ctx.lineTo(29, 41); ctx.lineTo(17, 32); ctx.closePath();
      ctx.fill(); stroke(1.8);
      // Long massive conical fluted lance blade!
      const lg = ctx.createLinearGradient(16, 32, 45, 3);
      lg.addColorStop(0, steelDk); lg.addColorStop(0.45, steelMid); lg.addColorStop(1, steelHi);
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.moveTo(45, 3); ctx.lineTo(24, 31); ctx.lineTo(17, 24); ctx.closePath(); ctx.fill(); stroke(2.5);
      // Spiral fluting lines along cone
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(41, 7); ctx.lineTo(21, 27); ctx.stroke();
      ctx.strokeStyle = steelDk; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(28, 16); ctx.lineTo(32, 20); ctx.moveTo(23, 21); ctx.lineTo(27, 25); ctx.stroke();
      // Flared gilded winged vamplate guard!
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(11, 24); ctx.lineTo(19, 24); ctx.lineTo(24, 29); ctx.lineTo(24, 37); ctx.lineTo(16, 33); ctx.closePath();
      ctx.fill(); stroke(2.2);
      drawGlintStar(ctx, 40, 8, 5, edgeCol);
      break;
    }
    case 'cleaver_axe': {
      // Heavy Squared Cleaver-Axe (Ağır Nacak — straight broad rectangular butcher/war blade + spine rivet hole!)
      drawEvolvingShaft(6, 42, 33, 15, 7.4, 4.2);
      ctx.fillStyle = goldCol; ctx.beginPath(); ctx.arc(6, 42, 3, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      // Thick squared cleaver-axe head!
      const cg = ctx.createLinearGradient(20, 12, 43, 35);
      cg.addColorStop(0, steelDk); cg.addColorStop(0.5, steelMid); cg.addColorStop(1, steelHi);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(27, 10); ctx.lineTo(41, 8); ctx.lineTo(43, 27); ctx.lineTo(31, 37); ctx.lineTo(22, 24);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Straight gleaming heavy chopping bevel
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(40.2, 10); ctx.lineTo(41.8, 26); ctx.lineTo(31.5, 34.8); ctx.stroke();
      // Signature forged hanging hole near top spine!
      ctx.fillStyle = '#0c0f17'; ctx.beginPath(); ctx.arc(34, 15, 2.8, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
      if (quality >= 0) drawGlintStar(ctx, 41, 15, 4.5, edgeCol);
      break;
    }
    case 'executioner_axe': {
      // End-Game Executioner Greataxe: massive sweeping notched grand-crescent blade + double fuller + hooked poll!
      drawEvolvingShaft(5, 43, 36, 12, 7.8, 4.4);
      // Spiked pommel cap
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.moveTo(2, 46); ctx.lineTo(9, 43); ctx.lineTo(5, 39); ctx.closePath(); ctx.fill(); stroke(1.8);
      // Jagged curved back executioner hook
      ctx.fillStyle = steelDk;
      ctx.beginPath(); ctx.moveTo(26, 16); ctx.lineTo(14, 7); ctx.quadraticCurveTo(18, 17, 23, 22); ctx.closePath(); ctx.fill(); stroke(2.2);
      // Oversized sweeping grand crescent blade with top horn & lower beard!
      const eg = ctx.createLinearGradient(24, 12, 45, 38);
      eg.addColorStop(0, steelDk); eg.addColorStop(0.5, steelMid); eg.addColorStop(1, steelHi);
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.moveTo(28, 13); ctx.quadraticCurveTo(37, 8, 43, 4);
      ctx.quadraticCurveTo(47, 23, 34, 41);
      ctx.quadraticCurveTo(25, 34, 24, 24);
      ctx.closePath(); ctx.fill(); stroke(2.6);
      // Razor-sharp edge sheen + ornate gold collar & embossed rune
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(42, 6.5); ctx.quadraticCurveTo(45, 22, 34, 38.5); ctx.stroke();
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(24, 18); ctx.lineTo(31, 11); ctx.lineTo(36, 16); ctx.lineTo(29, 23); ctx.closePath(); ctx.fill(); stroke(2);
      drawGlintStar(ctx, 42, 16, 5.2, edgeCol);
      break;
    }
    case 'spiked_maul': {
      // Brutal Spiked Maul (Dikenli Balyoz): heavy octagonal cylinder studded with long triangular spikes!
      drawEvolvingShaft(6, 42, 32, 16, 7.4, 4.2);
      ctx.fillStyle = goldCol; ctx.beginPath(); ctx.arc(6, 42, 3, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      // Wicked outer spikes protruding around the heavy cylindrical maul head
      ctx.fillStyle = steelHi;
      const spikes: Array<[number, number, number, number]> = [
        [27, 13, 20, 4], [35, 11, 44, 5], [39, 19, 46, 28], [31, 27, 36, 36], [23, 20, 15, 15]
      ];
      for (const [bx, by, tx, ty] of spikes) {
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx - 3, by + 3); ctx.lineTo(bx + 3, by - 3); ctx.closePath(); ctx.fill(); stroke(1.8);
      }
      // Massive heavy cylindrical iron maul drum
      const mg = ctx.createLinearGradient(22, 10, 40, 28);
      mg.addColorStop(0, steelHi); mg.addColorStop(0.5, steelMid); mg.addColorStop(1, steelDk);
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(25, 9); ctx.lineTo(41, 21); ctx.lineTo(32, 31); ctx.lineTo(17, 18);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Studded iron band across center
      ctx.fillStyle = steelDk;
      ctx.beginPath(); ctx.moveTo(22, 14); ctx.lineTo(31, 13); ctx.lineTo(36, 26); ctx.lineTo(27, 27); ctx.closePath(); ctx.fill(); stroke(1.7);
      ctx.fillStyle = edgeCol; ctx.beginPath(); ctx.arc(29, 20, 2.5, 0, Math.PI * 2); ctx.fill();
      if (quality >= 0) drawGlintStar(ctx, 37, 14, 4.5, edgeCol);
      break;
    }
    case 'bow': {
      // Full-slot Recurve Bow with material-evolving limbs, limb caps & material-tipped arrow!
      ctx.strokeStyle = INK; ctx.lineWidth = 8.5;
      ctx.beginPath(); ctx.moveTo(12, 7); ctx.quadraticCurveTo(36, 12, 41, 36); ctx.stroke();
      ctx.strokeStyle = hiltCol; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(12, 7); ctx.quadraticCurveTo(36, 12, 41, 36); ctx.stroke();
      // Material reinforcement plating along bow limbs
      ctx.strokeStyle = steelMid; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.moveTo(14, 8); ctx.quadraticCurveTo(34, 13, 40, 34); ctx.stroke();
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.arc(12, 7, 3.2, 0, Math.PI * 2); ctx.arc(41, 36, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      ctx.strokeStyle = '#e6eefc'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(12, 7); ctx.lineTo(15, 33); ctx.lineTo(41, 36); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(8, 40); ctx.lineTo(39, 9); ctx.stroke();
      ctx.strokeStyle = quality >= 0 ? hiltHi : '#e3cfa6'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(8, 40); ctx.lineTo(39, 9); ctx.stroke();
      // Material-forged broadhead arrow tip!
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.moveTo(43, 5); ctx.lineTo(39, 15); ctx.lineTo(33, 9); ctx.closePath(); ctx.fill(); stroke(2);
      ctx.fillStyle = edgeCol;
      ctx.beginPath(); ctx.moveTo(42, 6); ctx.lineTo(38, 12); ctx.lineTo(36, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = tasselCol;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(13, 39); ctx.lineTo(10, 35); ctx.closePath(); ctx.fill();
      if (quality >= 0) drawGlintStar(ctx, 39, 9, 4.5, edgeCol);
      break;
    }
    case 'longbow': {
      // Tall English War Longbow: steep tall arc corner-to-corner + material limbs & horn nocks!
      ctx.strokeStyle = INK; ctx.lineWidth = 8.2;
      ctx.beginPath(); ctx.moveTo(8, 4); ctx.bezierCurveTo(32, 6, 42, 18, 43, 40); ctx.stroke();
      ctx.strokeStyle = hiltCol; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(8, 4); ctx.bezierCurveTo(32, 6, 42, 18, 43, 40); ctx.stroke();
      // Material limb reinforcement + wrapped grip
      ctx.strokeStyle = steelMid; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, 5); ctx.bezierCurveTo(30, 7, 40, 18, 42, 38); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(31, 14); ctx.lineTo(35, 19); ctx.stroke();
      // Material horn nocks
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.arc(8, 4, 3.2, 0, Math.PI * 2); ctx.arc(43, 40, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      // Taut straight bowstring
      ctx.strokeStyle = '#e8f2ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(18, 30); ctx.lineTo(43, 40); ctx.stroke();
      // Long slender war arrow
      ctx.strokeStyle = INK; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(41, 7); ctx.stroke();
      ctx.strokeStyle = quality >= 0 ? hiltHi : '#e0cfa3'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(41, 7); ctx.stroke();
      // Narrow armor-piercing bodkin arrowhead
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.moveTo(45, 3); ctx.lineTo(40, 14); ctx.lineTo(34, 8); ctx.closePath(); ctx.fill(); stroke(1.9);
      ctx.fillStyle = tasselCol;
      ctx.beginPath(); ctx.moveTo(4, 44); ctx.lineTo(12, 41); ctx.lineTo(9, 36); ctx.closePath(); ctx.fill();
      if (quality >= 0) drawGlintStar(ctx, 41, 7, 4.5, edgeCol);
      break;
    }
    case 'crossbow': {
      // Heavy Mechanical Arbalest / Crossbow: material-evolving stock + wide curved metal prod + stirrup + bolt!
      // Stirrup loop at front-right
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(38, 10, 5.2, -1.2, 2.0); ctx.stroke();
      ctx.strokeStyle = steelMid; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(38, 10, 5.2, -1.2, 2.0); ctx.stroke();

      // Wide crosswise forged prod bow
      ctx.strokeStyle = INK; ctx.lineWidth = 8.4;
      ctx.beginPath(); ctx.moveTo(14, 9); ctx.quadraticCurveTo(31, 14, 39, 34); ctx.stroke();
      ctx.strokeStyle = steelMid; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(14, 9); ctx.quadraticCurveTo(31, 14, 39, 34); ctx.stroke();
      ctx.strokeStyle = steelHi; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(15, 8.5); ctx.quadraticCurveTo(31, 13.5, 38.5, 32.5); ctx.stroke();

      // Drawn bowstring anchored to release nut
      ctx.strokeStyle = '#e6eefc'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(14, 9); ctx.lineTo(17, 30); ctx.lineTo(39, 34); ctx.stroke();

      // Heavy diagonal material-matched stock/tiller
      ctx.fillStyle = hiltCol;
      ctx.beginPath();
      ctx.moveTo(35, 11); ctx.lineTo(38, 14); ctx.lineTo(15, 39); ctx.lineTo(7, 42); ctx.lineTo(6, 37); ctx.lineTo(11, 33);
      ctx.closePath(); ctx.fill(); stroke(2.3);
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(12, 36); ctx.lineTo(25, 23); ctx.stroke();
      // Trigger & nut lock
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(20, 28, 3, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
      // Loaded heavy steel quarrel bolt
      ctx.strokeStyle = steelDk; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(19, 29); ctx.lineTo(39, 9); ctx.stroke();
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.moveTo(43, 5); ctx.lineTo(39, 14); ctx.lineTo(34, 9); ctx.closePath(); ctx.fill(); stroke(1.8);
      if (quality >= 0) drawGlintStar(ctx, 39, 9, 4.5, edgeCol);
      break;
    }
    case 'spear': {
      // Full-slot Polearm Spear with material-matched tassel & forged spearhead!
      drawEvolvingShaft(6, 42, 32, 16, 7, 3.8);
      ctx.fillStyle = tasselCol;
      ctx.beginPath(); ctx.moveTo(27, 21); ctx.lineTo(35, 26); ctx.lineTo(28, 28); ctx.closePath(); ctx.fill(); stroke(1.8);
      const sg = ctx.createLinearGradient(26, 22, 44, 4);
      sg.addColorStop(0, steelDk); sg.addColorStop(0.5, steelMid); sg.addColorStop(1, steelHi);
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(44, 4); ctx.quadraticCurveTo(40, 17, 32, 20); ctx.lineTo(28, 16); ctx.quadraticCurveTo(31, 8, 44, 4); ctx.closePath();
      ctx.fill(); stroke(2.4);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(41, 7); ctx.lineTo(31, 17); ctx.stroke();
      if (quality >= 0) drawGlintStar(ctx, 39, 9, 4.5, edgeCol);
      break;
    }
    case 'halberd': {
      // Ornate Polearm Halberd: evolving haft + sharp spear tip + curved side-axe fluke + back beak + material tassel!
      drawEvolvingShaft(5, 43, 34, 14, 7.2, 4);
      // Material-matched war tassel
      ctx.fillStyle = tasselCol;
      ctx.beginPath(); ctx.moveTo(23, 25); ctx.lineTo(31, 30); ctx.lineTo(25, 32); ctx.closePath(); ctx.fill(); stroke(1.7);

      // Back armor-piercing beak
      ctx.fillStyle = steelDk;
      ctx.beginPath(); ctx.moveTo(26, 17); ctx.lineTo(17, 10); ctx.quadraticCurveTo(21, 17, 24, 21); ctx.closePath();
      ctx.fill(); stroke(2.1);

      // Curved side-axe fluke
      const hg = ctx.createLinearGradient(26, 18, 43, 33);
      hg.addColorStop(0, steelDk); hg.addColorStop(0.5, steelMid); hg.addColorStop(1, steelHi);
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(31, 15); ctx.lineTo(41, 15); ctx.quadraticCurveTo(44, 25, 34, 33); ctx.lineTo(27, 23);
      ctx.closePath(); ctx.fill(); stroke(2.3);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(40, 16.5); ctx.quadraticCurveTo(42.5, 24, 34.5, 31.5); ctx.stroke();

      // Long top thrusting spear blade
      const spg = ctx.createLinearGradient(30, 18, 45, 3);
      spg.addColorStop(0, steelMid); spg.addColorStop(1, steelHi);
      ctx.fillStyle = spg;
      ctx.beginPath(); ctx.moveTo(45, 3); ctx.lineTo(39, 15); ctx.lineTo(32, 16); ctx.lineTo(33, 9); ctx.closePath();
      ctx.fill(); stroke(2.2);
      ctx.fillStyle = goldCol; ctx.beginPath(); ctx.arc(30, 18, 2.3, 0, Math.PI * 2); ctx.fill(); stroke(1.4);
      if (quality >= 0) drawGlintStar(ctx, 41, 8, 4.6, edgeCol);
      break;
    }
    case 'axe': {
      // Handcrafted Medieval Bearded Battle Axe (clean crescent blade, forged collar, top finial & back spike!)
      drawEvolvingShaft(7, 41, 35, 13, 7.4, 4.2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(6.5, 41.5, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(2);

      // Back-poll spike
      ctx.fillStyle = steelDk;
      ctx.beginPath();
      ctx.moveTo(27, 16); ctx.lineTo(19, 10); ctx.lineTo(25, 21); ctx.closePath();
      ctx.fill(); stroke(2.3);

      // Top spear-finial cap
      ctx.fillStyle = steelMid;
      ctx.beginPath();
      ctx.moveTo(32, 12); ctx.lineTo(40, 7); ctx.lineTo(36, 16); ctx.closePath();
      ctx.fill(); stroke(2.2);

      // Sweeping Curved Bearded Crescent Blade
      const ag = ctx.createLinearGradient(25, 16, 44, 34);
      ag.addColorStop(0, steelDk); ag.addColorStop(0.55, steelMid); ag.addColorStop(1, steelHi);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(29, 15);
      ctx.quadraticCurveTo(37, 13, 41, 10);
      ctx.quadraticCurveTo(46, 24, 34, 37);
      ctx.quadraticCurveTo(28, 32, 27, 25);
      ctx.lineTo(25, 20);
      ctx.closePath();
      ctx.fill(); stroke(2.5);

      // Bright beveled cutting edge arc
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(40.2, 12.2);
      ctx.quadraticCurveTo(43.8, 23.5, 33.8, 34.8);
      ctx.stroke();

      // Collar binding
      ctx.fillStyle = steelDk;
      ctx.beginPath(); ctx.moveTo(25, 17); ctx.lineTo(31, 11); ctx.lineTo(35, 15); ctx.lineTo(29, 21); ctx.closePath();
      ctx.fill(); stroke(2);
      ctx.fillStyle = goldCol; ctx.beginPath(); ctx.arc(30, 16, 1.8, 0, Math.PI * 2); ctx.fill();

      if (quality <= -2) {
        ctx.fillStyle = '#0c0f17';
        ctx.beginPath(); ctx.moveTo(40, 21); ctx.lineTo(43, 23); ctx.lineTo(39, 25); ctx.closePath(); ctx.fill();
      }
      if (quality >= 0) drawGlintStar(ctx, 41, 16, 5, edgeCol);
      break;
    }
    case 'battleaxe_double': {
      // Heavy Symmetrical Double-Bit Executioner Battle Axe (twin sweeping crescents!)
      drawEvolvingShaft(6, 42, 38, 10, 7.4, 4.2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(6, 42, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(1.9);

      // Upper-left crescent blade
      const bg1 = ctx.createLinearGradient(29, 17, 13, 5);
      bg1.addColorStop(0, steelDk); bg1.addColorStop(0.55, steelMid); bg1.addColorStop(1, steelHi);
      ctx.fillStyle = bg1;
      ctx.beginPath();
      ctx.moveTo(26, 20); ctx.quadraticCurveTo(17, 19, 12, 16);
      ctx.quadraticCurveTo(14, 4, 28, 5); ctx.quadraticCurveTo(28, 12, 31, 15);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(14, 15); ctx.quadraticCurveTo(15.5, 6.5, 26.5, 7); ctx.stroke();

      // Lower-right symmetrical crescent blade
      const bg2 = ctx.createLinearGradient(30, 18, 43, 34);
      bg2.addColorStop(0, steelDk); bg2.addColorStop(0.55, steelMid); bg2.addColorStop(1, steelHi);
      ctx.fillStyle = bg2;
      ctx.beginPath();
      ctx.moveTo(32, 16); ctx.quadraticCurveTo(38, 18, 43, 20);
      ctx.quadraticCurveTo(44, 34, 31, 36); ctx.quadraticCurveTo(30, 29, 27, 21);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(41, 21.5); ctx.quadraticCurveTo(42, 32, 32, 34); ctx.stroke();

      // Top spear finial + embossed center boss
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.moveTo(35, 11); ctx.lineTo(43, 5); ctx.lineTo(38, 14); ctx.closePath(); ctx.fill(); stroke(2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(29, 19, 4, 0, Math.PI * 2); ctx.fill(); stroke(2);
      if (quality >= 0) drawGlintStar(ctx, 41, 25, 4.8, edgeCol);
      break;
    }
    case 'mace': {
      drawEvolvingShaft(7, 41, 28, 20, 7, 3.8);
      const mg = ctx.createRadialGradient(29, 13, 2, 32, 16, 12);
      mg.addColorStop(0, edgeCol); mg.addColorStop(0.35, steelHi); mg.addColorStop(0.68, steelMid); mg.addColorStop(1, steelDk);
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(32, 16, 10, 0, Math.PI * 2); ctx.fill(); stroke(2.5);
      // Heavy spikes
      ctx.fillStyle = steelHi;
      for (const [sx, sy] of [[32, 4], [43, 16], [32, 27], [21, 16]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 2.8, 0, Math.PI * 2); ctx.fill(); stroke(1.7);
      }
      if (quality >= 0) drawGlintStar(ctx, 35, 11, 4.5, edgeCol);
      break;
    }
    case 'warhammer': {
      // Heavy Two-Handed Warhammer: massive flat-faced steel striking block + curved armor-piercing rear spike!
      drawEvolvingShaft(6, 42, 35, 13, 7.4, 4.2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(6, 42, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(1.9);

      // Rear crow's-beak armor-piercing spike
      ctx.fillStyle = steelDk;
      ctx.beginPath();
      ctx.moveTo(27, 17); ctx.lineTo(14, 7); ctx.quadraticCurveTo(19, 16, 23, 21);
      ctx.closePath(); ctx.fill(); stroke(2.3);

      // Top finial spike
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.moveTo(31, 13); ctx.lineTo(41, 6); ctx.lineTo(35, 17); ctx.closePath(); ctx.fill(); stroke(2.1);

      // Massive beveled rectangular war-hammer striking head!
      const whg = ctx.createLinearGradient(26, 15, 43, 32);
      whg.addColorStop(0, steelHi); whg.addColorStop(0.5, steelMid); whg.addColorStop(1, steelDk);
      ctx.fillStyle = whg;
      ctx.beginPath();
      ctx.moveTo(31, 15); ctx.lineTo(43, 24); ctx.lineTo(34, 34); ctx.lineTo(24, 23);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Heavy faceted striking face highlight
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(41.5, 24.5); ctx.lineTo(34.5, 32.5); ctx.stroke();
      // Center gold band
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(25, 18); ctx.lineTo(31, 12); ctx.lineTo(35, 16); ctx.lineTo(29, 22); ctx.closePath();
      ctx.fill(); stroke(1.9);
      if (quality >= 0) drawGlintStar(ctx, 40, 26, 4.6, edgeCol);
      break;
    }
    case 'flail': {
      // Spiked Chain Flail: evolving handle + 3 visible swinging chain links + heavy spiked wrecking ball!
      drawEvolvingShaft(6, 42, 22, 26, 7.4, 4.2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(6, 42, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(1.9);
      ctx.beginPath(); ctx.arc(22, 25, 3.5, 0, Math.PI * 2); ctx.fill(); stroke(2);

      // 3 crisp metallic chain links arcing up-right toward the heavy ball
      ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(22, 22); ctx.quadraticCurveTo(25, 8, 35, 12); ctx.stroke();
      ctx.strokeStyle = steelHi; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(22, 22); ctx.quadraticCurveTo(25, 8, 35, 12); ctx.stroke();
      // Distinct ring ovals for chain readability
      ctx.strokeStyle = steelMid; ctx.lineWidth = 2.1;
      ctx.beginPath(); ctx.ellipse(23.5, 17, 2.8, 4.2, 0.3, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(29, 10.5, 4.2, 2.8, -0.2, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(35.5, 14, 2.6, 4, -0.2, 0, Math.PI * 2); ctx.stroke();

      // Heavy spiked wrecking ball hanging at (35, 27)
      const fg = ctx.createRadialGradient(32, 23, 2, 35, 27, 10.5);
      fg.addColorStop(0, edgeCol); fg.addColorStop(0.35, steelHi); fg.addColorStop(0.7, steelMid); fg.addColorStop(1, steelDk);
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(35, 27, 8.8, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      // 5 sharp radial spikes
      ctx.fillStyle = steelHi;
      for (const [sx, sy] of [[45, 27], [35, 37], [25, 27], [42, 20], [42, 34]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 2.6, 0, Math.PI * 2); ctx.fill(); stroke(1.7);
      }
      if (quality >= 0) drawGlintStar(ctx, 38, 22, 4.5, edgeCol);
      break;
    }
    case 'dagger': {
      // Classic Tapered Hunting Dagger: compact balanced piercing blade + swept guard!
      drawEvolvingShaft(8, 40, 17, 31, 7.0, 3.8);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(8, 40, 3.2, 0, Math.PI * 2); ctx.fill(); stroke(1.9);
      // Swept dagger crossguard
      ctx.fillStyle = goldCol;
      ctx.beginPath();
      ctx.moveTo(12, 25); ctx.quadraticCurveTo(18, 29, 23, 36);
      ctx.lineTo(19, 37); ctx.quadraticCurveTo(15, 31, 10, 29);
      ctx.closePath(); ctx.fill(); stroke(2.1);
      // Sharp diamond-tapered piercing blade
      const dg = ctx.createLinearGradient(17, 27, 40, 8);
      dg.addColorStop(0, steelDk); dg.addColorStop(0.5, steelMid); dg.addColorStop(1, steelHi);
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(16, 26); ctx.lineTo(41, 7); ctx.lineTo(22, 32);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.9;
      ctx.beginPath(); ctx.moveTo(20, 28); ctx.lineTo(39, 9); ctx.stroke();
      if (quality >= 0) drawGlintStar(ctx, 37, 11, 4.2, edgeCol);
      break;
    }
    case 'dagger_stiletto': {
      // Needle-Thin Piercing Stiletto (Ters Felsefe: dar & tutarlı delme!)
      drawEvolvingShaft(7, 41, 16, 32, 6.2, 3.2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(7, 41, 2.8, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      // Narrow ornate needle-quillons
      ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(10, 26); ctx.lineTo(22, 38); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(10, 26); ctx.lineTo(22, 38); ctx.stroke();
      // Ultra-slim diamond-section stiletto needle
      const sg = ctx.createLinearGradient(16, 31, 43, 5);
      sg.addColorStop(0, steelDk); sg.addColorStop(0.55, steelHi); sg.addColorStop(1, edgeCol);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(15, 29); ctx.lineTo(43, 5); ctx.lineTo(19, 33);
      ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(19, 29); ctx.lineTo(41, 7); ctx.stroke();
      if (quality >= 0) drawGlintStar(ctx, 40, 8, 4.4, edgeCol);
      break;
    }
    case 'dagger_assassin': {
      // Serrated Back-Hooked Assassin Dagger with Ring Pommel (Çelik+)
      drawEvolvingShaft(11, 37, 19, 29, 6.6, 3.4);
      // Signature assassin finger-ring pommel!
      ctx.strokeStyle = INK; ctx.lineWidth = 5.0;
      ctx.beginPath(); ctx.arc(8, 40, 4.0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(8, 40, 4.0, 0, Math.PI * 2); ctx.stroke();
      // Sharp wickedly notched curved blade
      const ag = ctx.createLinearGradient(17, 29, 42, 7);
      ag.addColorStop(0, steelDk); ag.addColorStop(0.5, steelMid); ag.addColorStop(1, steelHi);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(16, 26);
      ctx.lineTo(25, 16); ctx.lineTo(28, 18); ctx.lineTo(33, 11); ctx.lineTo(35, 13);
      ctx.lineTo(43, 6);
      ctx.quadraticCurveTo(36, 21, 22, 32);
      ctx.closePath(); ctx.fill(); stroke(2.3);
      // Asymmetric hook guard
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(14, 24); ctx.lineTo(24, 34); ctx.lineTo(21, 36); ctx.lineTo(12, 27); ctx.closePath(); ctx.fill(); stroke(1.9);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(23, 29); ctx.quadraticCurveTo(33, 20, 41, 8); ctx.stroke();
      if (quality >= 0) drawGlintStar(ctx, 39, 10, 4.5, edgeCol);
      break;
    }
    case 'dagger_kris': {
      // End-Game Sinuous Wavy Ceremonial Kris Dagger (Ay Çeliği+)
      drawEvolvingShaft(7, 41, 17, 31, 6.8, 3.6);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.arc(7, 41, 3.4, 0, Math.PI * 2); ctx.fill(); stroke(1.9);
      // Flared flame-style ceremonial guard
      ctx.fillStyle = goldCol;
      ctx.beginPath();
      ctx.moveTo(11, 24); ctx.lineTo(17, 27); ctx.lineTo(25, 36); ctx.lineTo(20, 36); ctx.lineTo(13, 30);
      ctx.closePath(); ctx.fill(); stroke(2.1);
      // Iconic sinuous wavy kris blade!
      const kg = ctx.createLinearGradient(16, 28, 42, 6);
      kg.addColorStop(0, steelDk); kg.addColorStop(0.45, steelMid); kg.addColorStop(0.85, steelHi); kg.addColorStop(1, edgeCol);
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.moveTo(15, 26);
      ctx.quadraticCurveTo(23, 22, 23, 17);
      ctx.quadraticCurveTo(31, 16, 31, 10);
      ctx.lineTo(42, 6);
      ctx.quadraticCurveTo(37, 17, 32, 19);
      ctx.quadraticCurveTo(29, 27, 21, 31);
      ctx.closePath(); ctx.fill(); stroke(2.3);
      ctx.strokeStyle = edgeCol; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(19, 28); ctx.quadraticCurveTo(26, 21, 30, 15); ctx.quadraticCurveTo(35, 13, 40, 8);
      ctx.stroke();
      drawGlintStar(ctx, 39, 9, 4.8, edgeCol);
      break;
    }
    case 'fist_knuckle': {
      // Combat Knuckle Duster: heavy forged arched knuckle bar + 4 finger rings + palm brace!
      ctx.fillStyle = steelDk;
      ctx.beginPath();
      ctx.roundRect(10, 26, 28, 8.5, 4.2);
      ctx.fill(); stroke(2.3);
      // Arched striking knuckle bridge
      const kg = ctx.createLinearGradient(8, 12, 40, 28);
      kg.addColorStop(0, steelHi); kg.addColorStop(0.55, steelMid); kg.addColorStop(1, steelDk);
      ctx.fillStyle = kg;
      ctx.beginPath();
      ctx.moveTo(7, 25);
      ctx.quadraticCurveTo(9, 10, 24, 10);
      ctx.quadraticCurveTo(39, 10, 41, 25);
      ctx.lineTo(36, 27);
      ctx.quadraticCurveTo(34, 16, 24, 16);
      ctx.quadraticCurveTo(14, 16, 12, 27);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // 4 crisp finger rings
      for (const [rx, ry] of [[12.5, 21], [19.8, 18.5], [28.2, 18.5], [35.5, 21]]) {
        ctx.fillStyle = '#0d101b';
        ctx.beginPath(); ctx.arc(rx, ry, 3.0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = steelHi; ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      // 4 reinforced outer striking studs
      ctx.fillStyle = goldCol;
      for (const [sx, sy] of [[11, 13], [19, 9.5], [29, 9.5], [37, 13]]) {
        ctx.beginPath(); ctx.arc(sx, sy, 2.4, 0, Math.PI * 2); ctx.fill(); stroke(1.7);
      }
      if (quality >= 0) drawGlintStar(ctx, 29, 9.5, 4.3, edgeCol);
      break;
    }
    case 'fist_claw': {
      // Triple-Bladed Spiked Knuckle Claw (Ters Felsefe: Saf Tavan!)
      // Armored forearm cuff & knuckle mount
      const cg = ctx.createLinearGradient(6, 24, 24, 41);
      cg.addColorStop(0, steelHi); cg.addColorStop(0.55, steelMid); cg.addColorStop(1, steelDk);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(6, 34); ctx.lineTo(16, 22); ctx.lineTo(27, 32); ctx.lineTo(16, 42);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(10, 31); ctx.lineTo(17, 24); ctx.lineTo(23, 30); ctx.lineTo(16, 37); ctx.closePath(); ctx.fill(); stroke(1.7);
      // 3 long curving razor claws jutting up-right!
      const claws: Array<[number, number, number, number]> = [
        [18, 22, 34, 6],
        [22, 26, 41, 12],
        [25, 30, 42, 22],
      ];
      for (const [x0, y0, x1, y1] of claws) {
        const bg = ctx.createLinearGradient(x0, y0, x1, y1);
        bg.addColorStop(0, steelDk); bg.addColorStop(0.6, steelHi); bg.addColorStop(1, edgeCol);
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.moveTo(x0 - 2.5, y0 - 1.5);
        ctx.quadraticCurveTo((x0 + x1) * 0.5 - 2, (y0 + y1) * 0.5 - 4, x1, y1);
        ctx.quadraticCurveTo((x0 + x1) * 0.5 + 2, (y0 + y1) * 0.5 + 2, x0 + 2.5, y0 + 2);
        ctx.closePath(); ctx.fill(); stroke(2.1);
      }
      if (quality >= 0) drawGlintStar(ctx, 39, 12, 4.4, edgeCol);
      break;
    }
    case 'fist_cestus': {
      // Riveted Armored Combat Cestus (Çelik+)
      // Material-matched wrist wrap
      ctx.fillStyle = hiltCol;
      ctx.beginPath(); ctx.roundRect(11, 29, 26, 12, 4); ctx.fill(); stroke(2.4);
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(13, 34); ctx.lineTo(35, 34); ctx.stroke();
      // Heavy riveted forged fist-plate
      const cg = ctx.createLinearGradient(10, 8, 38, 30);
      cg.addColorStop(0, steelHi); cg.addColorStop(0.5, steelMid); cg.addColorStop(1, steelDk);
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.roundRect(9, 10, 30, 22, 8); ctx.fill(); stroke(2.5);
      // Articulated knuckle band across top
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.roundRect(10, 14, 28, 6.5, 3); ctx.fill(); stroke(1.9);
      // 4 bright steel rivets across knuckles
      ctx.fillStyle = edgeCol;
      for (const rx of [14, 20.5, 27.5, 34]) {
        ctx.beginPath(); ctx.arc(rx, 17.2, 2.0, 0, Math.PI * 2); ctx.fill();
      }
      // Thumb guard on right
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.roundRect(35, 20, 7, 11, 3); ctx.fill(); stroke(2.2);
      if (quality >= 0) drawGlintStar(ctx, 34, 13, 4.5, edgeCol);
      break;
    }
    case 'fist_titan': {
      // End-Game Armored Titan Power-Gauntlet (Ay Çeliği+)
      // Flared heavy armored vambrace cuff
      const vg = ctx.createLinearGradient(9, 28, 39, 43);
      vg.addColorStop(0, steelMid); vg.addColorStop(1, steelDk);
      ctx.fillStyle = vg;
      ctx.beginPath();
      ctx.moveTo(12, 28); ctx.lineTo(36, 28); ctx.lineTo(40, 42); ctx.lineTo(8, 42);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.roundRect(10, 30, 28, 4.5, 2); ctx.fill(); stroke(1.8);
      // Massive multi-faceted Titan clenched gauntlet!
      const tg = ctx.createLinearGradient(8, 6, 40, 30);
      tg.addColorStop(0, edgeCol); tg.addColorStop(0.35, steelHi); tg.addColorStop(0.75, steelMid); tg.addColorStop(1, steelDk);
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.roundRect(8, 9, 32, 22, 6); ctx.fill(); stroke(2.6);
      // 3 heavy armored knuckle spikes across top crest!
      ctx.fillStyle = steelHi;
      for (const sx of [14, 24, 34]) {
        ctx.beginPath();
        ctx.moveTo(sx - 4, 11); ctx.lineTo(sx, 3.5); ctx.lineTo(sx + 4, 11);
        ctx.closePath(); ctx.fill(); stroke(2.1);
      }
      // Gold emblem plate on back of gauntlet
      ctx.fillStyle = goldCol;
      ctx.beginPath();
      ctx.moveTo(24, 14); ctx.lineTo(31, 20); ctx.lineTo(24, 26); ctx.lineTo(17, 20);
      ctx.closePath(); ctx.fill(); stroke(1.8);
      // Armored articulated thumb plate
      ctx.fillStyle = steelHi;
      ctx.beginPath(); ctx.roundRect(35, 19, 8.5, 12, 3.5); ctx.fill(); stroke(2.3);
      drawGlintStar(ctx, 24, 6, 4.8, edgeCol);
      break;
    }
    case 'staff': {
      ctx.strokeStyle = INK; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(7, 41); ctx.lineTo(32, 16); ctx.stroke();
      ctx.strokeStyle = hiltCol; ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.moveTo(7, 41); ctx.lineTo(32, 16); ctx.stroke();
      ctx.strokeStyle = hiltHi; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(14, 34); ctx.lineTo(25, 23); ctx.stroke();
      // Metal collar
      ctx.fillStyle = steelMid;
      ctx.beginPath(); ctx.arc(31, 17, 4.2, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      // Glowing amber focus orb
      const og = ctx.createRadialGradient(35, 12, 1, 36, 13, 8);
      og.addColorStop(0, '#fff7c4'); og.addColorStop(0.55, '#ff9c38'); og.addColorStop(1, '#b83c1c');
      ctx.fillStyle = og; ctx.beginPath(); ctx.arc(36, 12, 7.5, 0, Math.PI * 2); ctx.fill(); stroke(2.2);
      drawGlintStar(ctx, 34, 10, 3.2, '#ffffff');
      break;
    }
    case 'staff_rune': {
      ctx.strokeStyle = INK; ctx.lineWidth = 7.2;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(30, 18); ctx.stroke();
      ctx.strokeStyle = hiltCol; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(30, 18); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(13, 35); ctx.lineTo(24, 24); ctx.stroke();
      // Forged twin prongs cradling sapphire rune crystal
      ctx.fillStyle = steelHi;
      ctx.beginPath();
      ctx.moveTo(26, 18); ctx.quadraticCurveTo(25, 8, 35, 5); ctx.lineTo(33, 12);
      ctx.lineTo(30, 16); ctx.closePath(); ctx.fill(); stroke(1.9);
      ctx.beginPath();
      ctx.moveTo(30, 22); ctx.quadraticCurveTo(40, 23, 43, 13); ctx.lineTo(36, 15);
      ctx.lineTo(32, 18); ctx.closePath(); ctx.fill(); stroke(1.9);
      ctx.fillStyle = '#4adfff';
      ctx.beginPath();
      ctx.moveTo(41, 7); ctx.lineTo(37, 16); ctx.lineTo(30, 18); ctx.lineTo(32, 11);
      ctx.closePath(); ctx.fill(); stroke(2);
      drawGlintStar(ctx, 37, 11, 3.5, '#ffffff');
      break;
    }
    case 'staff_astral': {
      ctx.strokeStyle = INK; ctx.lineWidth = 7.4;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(29, 19); ctx.stroke();
      ctx.strokeStyle = steelDk; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(6, 42); ctx.lineTo(29, 19); ctx.stroke();
      ctx.strokeStyle = steelHi; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(10, 38); ctx.lineTo(27, 21); ctx.stroke();
      // Golden crescent astral halo
      ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.arc(35, 13, 9.5, 0.35, Math.PI * 1.85); ctx.stroke();
      ctx.strokeStyle = goldCol; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(35, 13, 9.5, 0.35, Math.PI * 1.85); ctx.stroke();
      // Cosmic core
      const ag = ctx.createRadialGradient(35, 13, 1, 35, 13, 6.2);
      ag.addColorStop(0, '#ffffff'); ag.addColorStop(0.5, '#c794ff'); ag.addColorStop(1, '#3b5bdb');
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(35, 13, 5.8, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      drawGlintStar(ctx, 35, 13, 4.2, '#ffffff');
      break;
    }
    case 'tome_fire':
    case 'tome_water':
    case 'tome_earth':
    case 'tome_air':
    case 'tome_light':
    case 'tome_dark': {
      const palettes: Record<string, { cover: string; spine: string; trim: string; glow: string; sym: string }> = {
        tome_fire:  { cover: '#7d201c', spine: '#4a100e', trim: '#f2be54', glow: '#ff7a36', sym: '#ffe88a' },
        tome_water: { cover: '#16456e', spine: '#0c2742', trim: '#a6e4ff', glow: '#4dc8ff', sym: '#e8fbff' },
        tome_earth: { cover: '#543c24', spine: '#302112', trim: '#c9a66b', glow: '#d4a359', sym: '#f7e1b5' },
        tome_air:   { cover: '#1f5954', spine: '#103330', trim: '#b8f7e4', glow: '#66f0c8', sym: '#ecfff9' },
        tome_light: { cover: '#8c6d24', spine: '#543f11', trim: '#fff2b0', glow: '#ffe775', sym: '#ffffff' },
        tome_dark:  { cover: '#3a1d5c', spine: '#1e0d33', trim: '#c796ff', glow: '#a966ff', sym: '#f0e0ff' },
      };
      const pal = palettes[visual];
      // Parchment page edge on right & bottom
      ctx.fillStyle = '#e8d8b7';
      ctx.beginPath(); ctx.roundRect(12, 8, 28, 33, 3); ctx.fill(); stroke(2.3);
      ctx.strokeStyle = '#b59d72'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(37, 11); ctx.lineTo(37, 38); ctx.stroke();
      // Main leather cover
      ctx.fillStyle = pal.cover;
      ctx.beginPath(); ctx.roundRect(9, 7, 27, 33, 3); ctx.fill(); stroke(2.4);
      // Bound spine on left
      ctx.fillStyle = pal.spine;
      ctx.beginPath(); ctx.roundRect(9, 7, 6.5, 33, [3, 0, 0, 3]); ctx.fill(); stroke(2);
      // Metal corner clasps
      ctx.fillStyle = pal.trim;
      ctx.fillRect(15.5, 8.5, 4.5, 3); ctx.fillRect(30, 8.5, 4.5, 3);
      ctx.fillRect(15.5, 35.5, 4.5, 3); ctx.fillRect(30, 35.5, 4.5, 3);
      // Elemental crest in center of cover (x=24.5, y=23.5)
      const cx = 24.5, cy = 23.5;
      ctx.fillStyle = pal.glow;
      ctx.beginPath(); ctx.arc(cx, cy, 7.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.sym;
      if (visual === 'tome_fire') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6.2);
        ctx.quadraticCurveTo(cx + 5.2, cy - 0.5, cx + 3.2, cy + 5);
        ctx.quadraticCurveTo(cx, cy + 3, cx - 3.2, cy + 5);
        ctx.quadraticCurveTo(cx - 5.2, cy - 0.5, cx, cy - 6.2);
        ctx.closePath(); ctx.fill();
      } else if (visual === 'tome_water') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6); ctx.lineTo(cx + 4.8, cy + 1.5);
        ctx.arc(cx, cy + 1.5, 4.8, 0, Math.PI); ctx.closePath(); ctx.fill();
      } else if (visual === 'tome_earth') {
        ctx.beginPath();
        ctx.moveTo(cx, cy - 5.5); ctx.lineTo(cx + 5.8, cy + 4.5); ctx.lineTo(cx - 5.8, cy + 4.5);
        ctx.closePath(); ctx.fill();
      } else if (visual === 'tome_air') {
        ctx.strokeStyle = pal.sym; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(cx - 5, cy - 2); ctx.quadraticCurveTo(cx, cy - 5, cx + 5, cy - 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 5, cy + 2.5); ctx.quadraticCurveTo(cx, cy - 0.5, cx + 5, cy + 2.5); ctx.stroke();
      } else if (visual === 'tome_light') {
        drawGlintStar(ctx, cx, cy, 6.2, pal.sym);
      } else {
        // Crescent shadow moon
        ctx.beginPath(); ctx.arc(cx - 0.8, cy, 5, 0.45, Math.PI * 2 - 0.45);
        ctx.quadraticCurveTo(cx - 1.5, cy, cx + 3.6, cy - 2.3); ctx.fill();
      }
      break;
    }
    // === 2 METAL WARRIOR ARMOR SETS (7-tier material-tinted!) ===
    case 'helm_chain': {
      // Savaşçı Zincir Miğfer: forged material skullcap + nasal bar + draped chainmail coif skirt!
      ctx.fillStyle = steelDk;
      ctx.beginPath();
      ctx.moveTo(10, 22); ctx.lineTo(38, 22); ctx.lineTo(40, 41); ctx.quadraticCurveTo(24, 44, 8, 41);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      // Woven chainmail ring pattern across the coif skirt
      ctx.strokeStyle = steelHi; ctx.lineWidth = 1.3;
      for (let ry = 26; ry <= 38; ry += 4.5) {
        for (let rx = 12 + ((ry % 9 < 4) ? 2.5 : 0); rx <= 36; rx += 5.5) {
          ctx.beginPath(); ctx.arc(rx, ry, 2.1, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // Face opening shadow
      ctx.fillStyle = '#0e121e';
      ctx.beginPath(); ctx.roundRect(16, 21, 16, 12, 4); ctx.fill(); stroke(1.8);
      // Forged material dome cap + riveted brow band + nasal bar
      const hg = ctx.createLinearGradient(24, 6, 24, 24);
      hg.addColorStop(0, steelHi); hg.addColorStop(0.55, steelMid); hg.addColorStop(1, steelDk);
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(24, 21, 14, Math.PI, 0); ctx.closePath(); ctx.fill(); stroke(2.4);
      ctx.fillStyle = steelMid; ctx.fillRect(10, 18.5, 28, 3.6); stroke(1.7);
      ctx.fillStyle = steelHi; ctx.fillRect(22, 19, 4, 13); stroke(1.6);
      if (quality >= 0) drawGlintStar(ctx, 32, 13, 4.2, edgeCol);
      break;
    }
    case 'body_chain': {
      // Savaşçı Zincir Zırh: chainmail hauberk with interlocking ring rows + heavy leather war belt!
      const cg = ctx.createLinearGradient(24, 6, 24, 43);
      cg.addColorStop(0, steelMid); cg.addColorStop(1, steelDk);
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(14, 7); ctx.lineTo(20, 11); ctx.lineTo(28, 11); ctx.lineTo(34, 7);
      ctx.lineTo(43, 15); ctx.lineTo(38, 22); ctx.lineTo(37, 40); ctx.lineTo(24, 43); ctx.lineTo(11, 40); ctx.lineTo(10, 22); ctx.lineTo(5, 15);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Crisp chainmail rings texture
      ctx.save(); ctx.clip();
      ctx.strokeStyle = steelHi; ctx.lineWidth = 1.25; ctx.globalAlpha = 0.78;
      for (let ry = 12; ry <= 40; ry += 4.5) {
        for (let rx = 9 + ((ry % 9 < 4) ? 2.5 : 0); rx <= 39; rx += 5.5) {
          ctx.beginPath(); ctx.arc(rx, ry, 2, 0, Math.PI * 2); ctx.stroke();
        }
      }
      ctx.restore();
      // Material-matched war belt + buckle
      ctx.fillStyle = hiltCol; ctx.fillRect(11, 31, 26, 5.2); stroke(1.8);
      ctx.fillStyle = goldCol; ctx.beginPath(); ctx.roundRect(20, 30, 8, 7, 1.5); ctx.fill(); stroke(1.6);
      // Metal collar rim
      ctx.strokeStyle = steelHi; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(16, 9); ctx.quadraticCurveTo(24, 15, 32, 9); ctx.stroke();
      if (quality >= 0) drawGlintStar(ctx, 35, 14, 4.2, edgeCol);
      break;
    }
    case 'boots_chain': {
      // Savaşçı Zincir Çizme: material-matched leather boot with draped chainmail cuff + riveted metal toe guard!
      ctx.fillStyle = hiltCol;
      ctx.beginPath();
      ctx.moveTo(11, 8); ctx.lineTo(26, 8); ctx.lineTo(26, 26); ctx.lineTo(40, 30); ctx.lineTo(40, 41); ctx.lineTo(9, 41);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Chainmail cuff at top
      ctx.fillStyle = steelDk; ctx.fillRect(11, 8, 15, 11); stroke(1.8);
      ctx.strokeStyle = steelHi; ctx.lineWidth = 1.25;
      for (let ry = 11; ry <= 17; ry += 4) {
        for (let rx = 13.5; rx <= 24; rx += 4.5) {
          ctx.beginPath(); ctx.arc(rx, ry, 1.8, 0, Math.PI * 2); ctx.stroke();
        }
      }
      // Material-forged armored toe cap!
      const tg = ctx.createLinearGradient(28, 28, 40, 40);
      tg.addColorStop(0, steelHi); tg.addColorStop(0.55, steelMid); tg.addColorStop(1, steelDk);
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.moveTo(28, 27); ctx.lineTo(40, 30); ctx.lineTo(40, 41); ctx.lineTo(28, 41); ctx.closePath();
      ctx.fill(); stroke(2);
      if (quality >= 0) drawGlintStar(ctx, 36, 33, 3.8, edgeCol);
      break;
    }
    case 'helm_scale': {
      // Pullu Öncü Miğferi (Hafif 2 · Yüksek Kaliteli Yük): swept emerald-teal crest plume + sleek open barbute helm!
      ctx.fillStyle = '#29b8a8';
      ctx.beginPath();
      ctx.moveTo(22, 12); ctx.quadraticCurveTo(10, 2, 6, 15); ctx.quadraticCurveTo(15, 13, 30, 14);
      ctx.closePath(); ctx.fill(); stroke(2.2);
      const hg = ctx.createLinearGradient(24, 10, 24, 42);
      hg.addColorStop(0, steelHi); hg.addColorStop(0.55, steelMid); hg.addColorStop(1, steelDk);
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(11, 24); ctx.quadraticCurveTo(11, 10, 25, 10); ctx.quadraticCurveTo(38, 10, 38, 25);
      ctx.lineTo(36, 40); ctx.lineTo(29, 42); ctx.lineTo(29, 28); ctx.lineTo(20, 28); ctx.lineTo(20, 42); ctx.lineTo(13, 40);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Gold brow band & teal forehead jewel
      ctx.fillStyle = goldCol; ctx.fillRect(13, 21, 23, 3.8); stroke(1.7);
      ctx.fillStyle = '#5ef2df'; ctx.beginPath(); ctx.arc(24.5, 17, 2.8, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
      if (quality >= 0) drawGlintStar(ctx, 33, 15, 4.1, edgeCol);
      break;
    }
    case 'body_scale': {
      // Pullu Brigandin (Hafif 2 · Yüksek Kaliteli Yük): layered dragon-scale plates + emerald-teal sash!
      const bg = ctx.createLinearGradient(24, 6, 24, 42);
      bg.addColorStop(0, steelHi); bg.addColorStop(0.55, steelMid); bg.addColorStop(1, steelDk);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(11, 7); ctx.lineTo(18, 11); ctx.lineTo(30, 11); ctx.lineTo(37, 7);
      ctx.lineTo(42, 16); ctx.lineTo(36, 20); ctx.lineTo(36, 41); ctx.lineTo(12, 41); ctx.lineTo(12, 20); ctx.lineTo(6, 16);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Crisp overlapping arched metal scale rows!
      ctx.strokeStyle = steelDk; ctx.lineWidth = 1.6;
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 3; col++) {
          const sx = 16.5 + col * 7.5 + (row % 2) * 3.5;
          const sy = 16 + row * 6;
          ctx.fillStyle = row === 0 ? edgeCol : steelHi;
          ctx.beginPath(); ctx.arc(sx, sy, 3.8, 0, Math.PI); ctx.fill(); ctx.stroke();
        }
      }
      // Emerald-teal ranger belt & gold clasp
      ctx.fillStyle = '#1f7d74'; ctx.fillRect(12, 31, 24, 5.5); stroke(1.8);
      ctx.fillStyle = goldCol; ctx.fillRect(21, 30, 6, 7.5); stroke(1.6);
      if (quality >= 0) drawGlintStar(ctx, 33, 13, 4.1, edgeCol);
      break;
    }
    case 'boots_scale': {
      // Pullu Öncü Çizmesi: sleek teal-cuffed agile boot with layered metal shin scales!
      const sg = ctx.createLinearGradient(12, 10, 38, 40);
      sg.addColorStop(0, steelHi); sg.addColorStop(0.55, steelMid); sg.addColorStop(1, steelDk);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(12, 8); ctx.lineTo(26, 8); ctx.lineTo(26, 27); ctx.lineTo(40, 31); ctx.lineTo(40, 41); ctx.lineTo(10, 41);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Vibrant teal upper cuff
      ctx.fillStyle = '#258c82'; ctx.fillRect(12, 8, 14, 7.5); stroke(1.8);
      // Layered shin scales
      ctx.strokeStyle = steelDk; ctx.lineWidth = 1.6;
      for (const sy of [19, 24, 29]) {
        ctx.beginPath(); ctx.arc(19, sy, 5.5, 0, Math.PI); ctx.stroke();
      }
      ctx.fillStyle = goldCol; ctx.fillRect(23, 27, 5, 4); stroke(1.5);
      if (quality >= 0) drawGlintStar(ctx, 35, 34, 3.9, edgeCol);
      break;
    }
    case 'helm_bastion': {
      // Kale Muhafızı Miğferi (Ağır 2 · En Yüksek Kaliteli Yük): Twin forged horns + battlement crown + fiery visor!
      ctx.fillStyle = edgeCol;
      ctx.beginPath(); ctx.moveTo(12, 20); ctx.quadraticCurveTo(3, 16, 5, 5); ctx.quadraticCurveTo(9, 12, 15, 14); ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.beginPath(); ctx.moveTo(36, 20); ctx.quadraticCurveTo(45, 16, 43, 5); ctx.quadraticCurveTo(39, 12, 33, 14); ctx.closePath(); ctx.fill(); stroke(2.2);
      const hg = ctx.createLinearGradient(24, 9, 24, 42);
      hg.addColorStop(0, edgeCol); hg.addColorStop(0.45, steelHi); hg.addColorStop(0.8, steelMid); hg.addColorStop(1, steelDk);
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.roundRect(10, 11, 28, 30, 7); ctx.fill(); stroke(2.6);
      // Golden battlement crown bar
      ctx.fillStyle = goldCol;
      ctx.fillRect(12, 12, 24, 4.5);
      ctx.fillRect(14, 8, 4.5, 5); ctx.fillRect(21.8, 7, 4.5, 6); ctx.fillRect(29.5, 8, 4.5, 5);
      stroke(1.8);
      // Deep visor slit + crimson glowing eyes + jaw grill
      ctx.fillStyle = '#0d0f18'; ctx.fillRect(14, 22, 20, 5.5); ctx.fillRect(20, 27, 8, 10);
      ctx.fillStyle = '#ff5773'; ctx.fillRect(16, 23.5, 4.5, 2.6); ctx.fillRect(27.5, 23.5, 4.5, 2.6);
      ctx.fillStyle = steelHi; ctx.fillRect(22, 28, 1.6, 8); ctx.fillRect(24.6, 28, 1.6, 8);
      drawGlintStar(ctx, 35, 14, 4.4, edgeCol);
      break;
    }
    case 'body_bastion': {
      // Kale Burç Zırhı (Ağır 2 · En Yüksek Kaliteli Yük): Colossal spiked fortress pauldrons + crimson royal tabard!
      const bg = ctx.createLinearGradient(24, 6, 24, 42);
      bg.addColorStop(0, edgeCol); bg.addColorStop(0.4, steelHi); bg.addColorStop(0.75, steelMid); bg.addColorStop(1, steelDk);
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(8, 7); ctx.lineTo(17, 11); ctx.lineTo(31, 11); ctx.lineTo(40, 7);
      ctx.lineTo(44, 17); ctx.lineTo(37, 22); ctx.lineTo(37, 41); ctx.lineTo(11, 41); ctx.lineTo(11, 22); ctx.lineTo(4, 17);
      ctx.closePath(); ctx.fill(); stroke(2.6);
      // Royal crimson center battle tabard + golden shield crest
      ctx.fillStyle = '#a81c38'; ctx.fillRect(19, 13, 10, 27); stroke(1.8);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(24, 15); ctx.lineTo(29, 19); ctx.lineTo(24, 26); ctx.lineTo(19, 19); ctx.closePath(); ctx.fill(); stroke(1.6);
      // Golden fortress pauldron trims + heavy belt
      ctx.fillStyle = goldCol; ctx.fillRect(8, 11, 7, 3); ctx.fillRect(33, 11, 7, 3);
      ctx.fillStyle = '#3b1520'; ctx.fillRect(11, 32, 26, 5.5); stroke(1.8);
      ctx.fillStyle = goldCol; ctx.fillRect(20.5, 31, 7, 7.5); stroke(1.6);
      drawGlintStar(ctx, 37, 12, 4.5, edgeCol);
      break;
    }
    case 'boots_bastion': {
      // Kale Muhafızı Çizmesi: Heavy fortress greave with crimson collar + spiked gold knee plate!
      const sg = ctx.createLinearGradient(10, 8, 40, 42);
      sg.addColorStop(0, edgeCol); sg.addColorStop(0.45, steelHi); sg.addColorStop(0.8, steelMid); sg.addColorStop(1, steelDk);
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(10, 7); ctx.lineTo(27, 7); ctx.lineTo(27, 25); ctx.lineTo(41, 29); ctx.lineTo(41, 41); ctx.lineTo(9, 41);
      ctx.closePath(); ctx.fill(); stroke(2.6);
      // Crimson velvet armored collar
      ctx.fillStyle = '#b8213e'; ctx.fillRect(10, 7, 17, 7); stroke(1.9);
      // Golden fortress knee shield plate
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(18.5, 14); ctx.lineTo(25, 19); ctx.lineTo(18.5, 25); ctx.lineTo(12, 19); ctx.closePath(); ctx.fill(); stroke(1.8);
      // Heavy ribbed armored sabaton toe
      ctx.strokeStyle = steelDk; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(27, 32); ctx.lineTo(39, 34); ctx.moveTo(27, 36.5); ctx.lineTo(39, 38); ctx.stroke();
      drawGlintStar(ctx, 36, 32, 4.2, edgeCol);
      break;
    }

    // === HEADS: ŞÖVALYE PLAKA (metal) + 5 BESPOKE THEMED SETS ===
    case 'hood':
    case 'helm':
    case 'wizard':
    case 'crown':
    case 'head_robe':
    case 'head_day': {
      if (visual === 'helm') {
        // Şövalye Miğferi (7-tier metal!)
        ctx.fillStyle = '#d9384e'; ctx.beginPath(); ctx.arc(24, 11, 6.5, Math.PI, 0); ctx.fill(); stroke(2.2);
        const hg = ctx.createLinearGradient(24, 10, 24, 41);
        hg.addColorStop(0, steelHi); hg.addColorStop(0.55, steelMid); hg.addColorStop(1, steelDk);
        ctx.fillStyle = hg; ctx.beginPath(); ctx.roundRect(10, 11, 28, 28, 10); ctx.fill(); stroke(2.6);
        ctx.fillStyle = '#121622'; ctx.fillRect(14, 24, 20, 4.5); ctx.fillRect(22, 24, 4, 12);
        ctx.strokeStyle = goldCol; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(12, 21); ctx.lineTo(36, 21); ctx.stroke();
        if (quality >= 0) drawGlintStar(ctx, 33, 16, 4.5, edgeCol);
      } else if (visual === 'wizard') {
        // Yıldız Şapkası (Bespoke Cosmic Indigo + Golden Crescent Band + Twinkling Stars!)
        ctx.fillStyle = '#1d1f4d'; ctx.beginPath(); ctx.ellipse(24, 35, 20, 6.8, 0, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
        const wg = ctx.createLinearGradient(14, 6, 36, 34);
        wg.addColorStop(0, '#5a58bf'); wg.addColorStop(0.55, '#2d2d73'); wg.addColorStop(1, '#161740');
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.moveTo(11, 34); ctx.quadraticCurveTo(21, 8, 34, 5); ctx.quadraticCurveTo(31, 17, 37, 34); ctx.closePath();
        ctx.fill(); stroke(2.5);
        // Gold band + crescent emblem
        ctx.fillStyle = '#f2be54'; ctx.fillRect(13, 29, 22, 4.5); stroke(1.6);
        ctx.fillStyle = '#fff5b8';
        drawGlintStar(ctx, 25, 16, 4.5, '#ffe066');
        drawGlintStar(ctx, 19, 23, 2.8, '#ffffff');
        drawGlintStar(ctx, 31, 23, 2.5, '#ffe066');
      } else if (visual === 'head_robe') {
        // Alev Başlığı (Kızıl Cübbe Seti — Crimson Velvet Cowl + Gold Trim + Ruby Gem!)
        const rg = ctx.createRadialGradient(20, 16, 4, 24, 26, 19);
        rg.addColorStop(0, '#f2526d'); rg.addColorStop(0.55, '#a81b35'); rg.addColorStop(1, '#540c1a');
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(24, 5); ctx.quadraticCurveTo(42, 13, 40, 41); ctx.lineTo(8, 41); ctx.quadraticCurveTo(6, 13, 24, 5); ctx.closePath();
        ctx.fill(); stroke(2.5);
        ctx.fillStyle = '#14080e'; ctx.beginPath(); ctx.ellipse(24, 27, 8.2, 9.2, 0, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
        // Gold embroidered collar & ruby crest
        ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(11, 38); ctx.lineTo(37, 38); ctx.stroke();
        ctx.fillStyle = '#f2be54';
        ctx.beginPath(); ctx.moveTo(24, 9); ctx.lineTo(28, 13.5); ctx.lineTo(24, 18); ctx.lineTo(20, 13.5); ctx.closePath(); ctx.fill(); stroke(1.3);
        ctx.fillStyle = '#ff99aa'; ctx.beginPath(); ctx.arc(24, 13.5, 1.8, 0, Math.PI * 2); ctx.fill();
      } else if (visual === 'crown') {
        // Gece Maskesi (Gece Seti — Obsidian-Violet Assassin Mask + Pale Cyan Eyes + Silver Crescent!)
        const ng = ctx.createLinearGradient(24, 8, 24, 40);
        ng.addColorStop(0, '#463870'); ng.addColorStop(0.5, '#241c3d'); ng.addColorStop(1, '#100c1f');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.moveTo(9, 17); ctx.quadraticCurveTo(24, 10, 39, 17);
        ctx.lineTo(38, 33); ctx.lineTo(24, 41); ctx.lineTo(10, 33);
        ctx.closePath(); ctx.fill(); stroke(2.5);
        // Pale moon-silver crescent forehead crest!
        ctx.fillStyle = '#d4e2fa';
        ctx.beginPath(); ctx.arc(24, 13, 6.2, 0.25, Math.PI - 0.25); ctx.quadraticCurveTo(24, 16, 18.2, 14.5); ctx.closePath();
        ctx.fill(); stroke(1.6);
        // Piercing pale-cyan glowing eye slits
        ctx.fillStyle = '#6be4ff';
        ctx.beginPath(); ctx.moveTo(14, 24); ctx.lineTo(21, 26); ctx.lineTo(15, 28.5); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(34, 24); ctx.lineTo(27, 26); ctx.lineTo(33, 28.5); ctx.closePath(); ctx.fill();
        // Stealth scarf folds at chin
        ctx.strokeStyle = '#5c4b8f'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(14, 33); ctx.quadraticCurveTo(24, 37, 34, 33); ctx.stroke();
      } else if (visual === 'head_day') {
        // Gündüz Tacı (Gündüz Seti — Ivory White & Burnished Sun-Gold Winged Sunburst Crown!)
        // Sweeping ivory-white side wings
        ctx.fillStyle = '#fff8e8';
        ctx.beginPath();
        ctx.moveTo(11, 24); ctx.quadraticCurveTo(3, 15, 6, 8); ctx.quadraticCurveTo(13, 12, 16, 20); ctx.closePath();
        ctx.moveTo(37, 24); ctx.quadraticCurveTo(45, 15, 42, 8); ctx.quadraticCurveTo(35, 12, 32, 20); ctx.closePath();
        ctx.fill(); stroke(2.1);
        // Sun-gold sculpted diadem
        const dg = ctx.createLinearGradient(24, 10, 24, 37);
        dg.addColorStop(0, '#fff2a6'); dg.addColorStop(0.5, '#f2be54'); dg.addColorStop(1, '#a87219');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.moveTo(9, 36); ctx.lineTo(9, 20); ctx.lineTo(17, 25); ctx.lineTo(24, 11); ctx.lineTo(31, 25); ctx.lineTo(39, 20); ctx.lineTo(39, 36);
        ctx.closePath(); ctx.fill(); stroke(2.4);
        // Ivory band + glowing solar orb gem
        ctx.fillStyle = '#fff7e0'; ctx.fillRect(11, 30, 26, 4.5); stroke(1.4);
        ctx.fillStyle = '#ff982e'; ctx.beginPath(); ctx.arc(24, 25, 4.2, 0, Math.PI * 2); ctx.fill(); stroke(1.6);
        ctx.fillStyle = '#fff9d6'; ctx.beginPath(); ctx.arc(23, 24, 1.8, 0, Math.PI * 2); ctx.fill();
        drawGlintStar(ctx, 24, 11, 4.5, '#fff5b8');
      } else {
        // Gezgin Kapüşonu (Gezgin Seti — Forest-Teal Ranger Hood + Stitched Leather Trim + Brass Clasp!)
        const g = ctx.createRadialGradient(20, 18, 4, 24, 26, 18);
        g.addColorStop(0, '#4bb8a6'); g.addColorStop(1, '#1a524a');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(24, 6); ctx.quadraticCurveTo(42, 13, 40, 40); ctx.lineTo(8, 40); ctx.quadraticCurveTo(6, 13, 24, 6); ctx.closePath();
        ctx.fill(); stroke(2.5);
        ctx.fillStyle = '#101521'; ctx.beginPath(); ctx.ellipse(24, 27, 8, 9, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#8c5a30'; ctx.fillRect(9, 36, 30, 4.2); stroke(1.6);
        ctx.fillStyle = '#e0ae4e'; ctx.beginPath(); ctx.arc(24, 38, 3, 0, Math.PI * 2); ctx.fill(); stroke(1.4);
      }
      break;
    }

    // === BODIES: ŞÖVALYE PLAKA (metal) + 5 BESPOKE THEMED SETS ===
    case 'tunic':
    case 'plate':
    case 'robe':
    case 'shadow':
    case 'body_star':
    case 'body_day': {
      const g = ctx.createLinearGradient(24, 6, 24, 43);
      if (visual === 'plate') { g.addColorStop(0, steelHi); g.addColorStop(0.5, steelMid); g.addColorStop(1, steelDk); }
      else if (visual === 'robe') { g.addColorStop(0, '#f04f69'); g.addColorStop(0.55, '#a61b34'); g.addColorStop(1, '#5e0e1d'); }
      else if (visual === 'body_star') { g.addColorStop(0, '#4947a3'); g.addColorStop(0.55, '#222459'); g.addColorStop(1, '#101233'); }
      else if (visual === 'shadow') { g.addColorStop(0, '#3e3261'); g.addColorStop(0.55, '#211a38'); g.addColorStop(1, '#100c1f'); }
      else if (visual === 'body_day') { g.addColorStop(0, '#fffaf0'); g.addColorStop(0.6, '#e6dcc4'); g.addColorStop(1, '#b3a17c'); }
      else { g.addColorStop(0, '#4fa387'); g.addColorStop(1, '#1f4d40'); }

      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(14, 7); ctx.lineTo(20, 11); ctx.lineTo(28, 11); ctx.lineTo(34, 7);
      ctx.lineTo(43, 15); ctx.lineTo(38, 22); ctx.lineTo(37, 40); ctx.lineTo(24, 43); ctx.lineTo(11, 40); ctx.lineTo(10, 22); ctx.lineTo(5, 15);
      ctx.closePath(); ctx.fill(); stroke(2.6);

      if (visual === 'plate') {
        // Şövalye Plakası: sculpted pectoral plates + gold cross crest + heavy belt
        ctx.strokeStyle = steelDk; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(24, 12); ctx.lineTo(24, 33); ctx.moveTo(13, 21); ctx.quadraticCurveTo(24, 25, 35, 21); ctx.stroke();
        ctx.fillStyle = goldCol;
        ctx.beginPath(); ctx.moveTo(24, 15); ctx.lineTo(29, 21); ctx.lineTo(24, 27); ctx.lineTo(19, 21); ctx.closePath(); ctx.fill(); stroke(1.5);
        ctx.fillRect(12, 33, 24, 4.5); stroke(1.8);
        if (quality >= 0) drawGlintStar(ctx, 35, 14, 4.5, edgeCol);
      } else if (visual === 'body_star') {
        // Yıldız Pelerini: golden crescent moon + constellation stars + gold collar trim!
        ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(14, 11); ctx.quadraticCurveTo(24, 16, 34, 11); ctx.stroke();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.arc(24, 23, 5.5, 0.5, Math.PI * 1.65); ctx.quadraticCurveTo(23, 23, 28, 26); ctx.closePath(); ctx.fill();
        drawGlintStar(ctx, 16, 19, 2.8, '#ffffff');
        drawGlintStar(ctx, 33, 28, 3.2, '#ffe066');
        drawGlintStar(ctx, 17, 34, 2.5, '#ffe066');
        ctx.fillStyle = '#f2be54'; ctx.fillRect(12, 34, 24, 3.5); stroke(1.4);
      } else if (visual === 'robe') {
        // Kızıl Alev Cübbesi: ceremonial vertical gold stole + glowing ember sash!
        ctx.fillStyle = '#f2be54';
        ctx.fillRect(21, 11, 6, 30); stroke(1.4);
        ctx.fillStyle = '#ff982e';
        ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(28, 22); ctx.lineTo(24, 28); ctx.lineTo(20, 22); ctx.closePath(); ctx.fill(); stroke(1.3);
        ctx.fillStyle = '#f2be54'; ctx.fillRect(11, 32, 26, 4.5); stroke(1.6);
      } else if (visual === 'shadow') {
        // Gece Zırhı: layered assassin straps + pale moon-silver emblem & cyan shimmer!
        ctx.strokeStyle = '#6c5c9e'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(13, 12); ctx.lineTo(35, 33); ctx.moveTo(35, 12); ctx.lineTo(13, 33); ctx.stroke();
        ctx.fillStyle = '#c8d6f0';
        ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(29, 22); ctx.lineTo(24, 28); ctx.lineTo(19, 22); ctx.closePath(); ctx.fill(); stroke(1.5);
        ctx.fillStyle = '#6be4ff'; ctx.beginPath(); ctx.arc(24, 22, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#2d234a'; ctx.fillRect(12, 33, 24, 4.5); stroke(1.6);
      } else if (visual === 'body_day') {
        // Gündüz Zırhı: golden sunburst chest emblem + gilded shoulder trim + radiant belt!
        ctx.fillStyle = '#f2be54';
        ctx.beginPath(); ctx.moveTo(6, 15); ctx.lineTo(15, 8); ctx.lineTo(18, 14); ctx.lineTo(10, 20); ctx.closePath(); ctx.fill(); stroke(1.4);
        ctx.beginPath(); ctx.moveTo(42, 15); ctx.lineTo(33, 8); ctx.lineTo(30, 14); ctx.lineTo(38, 20); ctx.closePath(); ctx.fill(); stroke(1.4);
        // Sunburst emblem on chest
        drawGlintStar(ctx, 24, 22, 7.5, '#f2be54');
        ctx.fillStyle = '#ff9f2e'; ctx.beginPath(); ctx.arc(24, 22, 3.6, 0, Math.PI * 2); ctx.fill(); stroke(1.3);
        ctx.fillStyle = '#f2be54'; ctx.fillRect(12, 33, 24, 4.5); stroke(1.6);
      } else {
        // Gezgin Pelerini: diagonal leather bandolier + brass belt buckle!
        ctx.strokeStyle = '#6e4020'; ctx.lineWidth = 4.2;
        ctx.beginPath(); ctx.moveTo(14, 10); ctx.lineTo(35, 34); ctx.stroke();
        ctx.fillStyle = '#8c542b'; ctx.fillRect(12, 33, 24, 4.8); stroke(1.7);
        ctx.fillStyle = '#f2be54'; ctx.fillRect(21, 32.5, 6, 5.5); stroke(1.4);
      }
      break;
    }

    // === BOOTS: ŞÖVALYE PLAKA (metal) + 5 BESPOKE THEMED SETS ===
    case 'leather':
    case 'steel':
    case 'crimson':
    case 'rune':
    case 'boots_star':
    case 'boots_day': {
      const bg = ctx.createLinearGradient(11, 7, 38, 41);
      if (visual === 'steel') { bg.addColorStop(0, steelHi); bg.addColorStop(0.55, steelMid); bg.addColorStop(1, steelDk); }
      else if (visual === 'crimson') { bg.addColorStop(0, '#eb4662'); bg.addColorStop(1, '#751225'); }
      else if (visual === 'boots_star') { bg.addColorStop(0, '#4f4db3'); bg.addColorStop(0.55, '#23245c'); bg.addColorStop(1, '#111233'); }
      else if (visual === 'rune') { bg.addColorStop(0, '#3e3261'); bg.addColorStop(0.55, '#201936'); bg.addColorStop(1, '#0e0a1a'); }
      else if (visual === 'boots_day') { bg.addColorStop(0, '#fffaf0'); bg.addColorStop(0.6, '#e3d8be'); bg.addColorStop(1, '#a69470'); }
      else { bg.addColorStop(0, '#a6683c'); bg.addColorStop(1, '#5e3418'); }

      ctx.fillStyle = bg;
      ctx.beginPath();
      if (visual === 'boots_star') {
        // Pointed curved wizard boot toe!
        ctx.moveTo(11, 7); ctx.lineTo(26, 7); ctx.lineTo(26, 26); ctx.quadraticCurveTo(36, 29, 42, 26); ctx.quadraticCurveTo(42, 39, 36, 41); ctx.lineTo(9, 41);
      } else {
        ctx.moveTo(11, 7); ctx.lineTo(26, 7); ctx.lineTo(26, 26); ctx.lineTo(40, 30); ctx.lineTo(40, 41); ctx.lineTo(9, 41);
      }
      ctx.closePath(); ctx.fill(); stroke(2.6);

      if (visual === 'steel') {
        ctx.fillStyle = goldCol; ctx.fillRect(11, 9, 15, 5.5); stroke(1.8);
        if (quality >= 0) drawGlintStar(ctx, 35, 34, 4, edgeCol);
      } else if (visual === 'boots_star') {
        ctx.fillStyle = '#f2be54'; ctx.fillRect(11, 9, 15, 5); stroke(1.6);
        drawGlintStar(ctx, 18.5, 22, 4, '#ffe066');
      } else if (visual === 'crimson') {
        ctx.fillStyle = '#f2be54'; ctx.fillRect(11, 9, 15, 5.5); stroke(1.7);
        ctx.fillStyle = '#ff99aa'; ctx.beginPath(); ctx.arc(18.5, 11.8, 2, 0, Math.PI * 2); ctx.fill();
      } else if (visual === 'rune') {
        // Gece Çizmesi: silent ninja wraps + pale cyan moon clasp
        ctx.strokeStyle = '#8b7ec2'; ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(11, 16); ctx.lineTo(26, 19); ctx.moveTo(11, 23); ctx.lineTo(26, 26); ctx.stroke();
        ctx.fillStyle = '#6be4ff'; ctx.fillRect(16, 10, 5, 4); stroke(1.2);
      } else if (visual === 'boots_day') {
        // Gündüz Çizmesi: sun-gold cuff + delicate winged ankle flange!
        ctx.fillStyle = '#f2be54'; ctx.fillRect(11, 9, 15, 5.5); stroke(1.7);
        ctx.fillStyle = '#fff3b0';
        ctx.beginPath(); ctx.moveTo(10, 22); ctx.lineTo(3, 15); ctx.lineTo(10, 17); ctx.lineTo(5, 22); ctx.lineTo(10, 26); ctx.closePath();
        ctx.fill(); stroke(1.6);
      } else {
        // Gezgin Çizmesi: folded leather cuff + brass buckle
        ctx.fillStyle = '#c99357'; ctx.fillRect(11, 9, 15, 5.5); stroke(1.7);
        ctx.fillStyle = '#f2be54'; ctx.fillRect(21, 10, 4, 3.5);
      }
      break;
    }
    case 'ring_atk':
    case 'ring_hp':
    case 'ring_sight':
    case 'ring_crit': {
      const gem = visual === 'ring_atk' ? '#ff4d6d' : visual === 'ring_hp' ? '#4dc8ff' : visual === 'ring_crit' ? '#ffe066' : '#6be4ff';
      ctx.strokeStyle = INK; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(24, 28, 12.5, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = steelMid; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.arc(24, 28, 12.5, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = gem;
      ctx.beginPath(); ctx.moveTo(24, 6); ctx.lineTo(33, 14); ctx.lineTo(24, 21); ctx.lineTo(15, 14); ctx.closePath();
      ctx.fill(); stroke(2.2);
      ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.fillRect(21, 10, 4, 4);
      break;
    }
    case 'amulet_def':
    case 'amulet_fire': {
      ctx.strokeStyle = steelMid; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(24, 15, 11, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.fillStyle = visual === 'amulet_fire' ? '#f05a28' : steelHi;
      ctx.beginPath(); ctx.moveTo(24, 14); ctx.lineTo(37, 27); ctx.lineTo(24, 42); ctx.lineTo(11, 27); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillStyle = visual === 'amulet_fire' ? '#fff0a6' : edgeCol; ctx.fillRect(21, 22, 6, 6);
      break;
    }
    case 'food_ration': {
      // Appetizing full-slot Traveler's Ration: golden crusted bread loaf + cheese wedge!
      const bg = ctx.createLinearGradient(22, 10, 22, 38);
      bg.addColorStop(0, '#f0b86c'); bg.addColorStop(0.55, '#c77f36'); bg.addColorStop(1, '#7d471a');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(6, 26); ctx.quadraticCurveTo(8, 10, 23, 10); ctx.quadraticCurveTo(38, 10, 40, 26);
      ctx.quadraticCurveTo(40, 36, 23, 36); ctx.quadraticCurveTo(6, 36, 6, 26);
      ctx.closePath(); ctx.fill(); stroke(2.5);
      // Baker's slash marks
      ctx.strokeStyle = '#753e14'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(14, 15); ctx.lineTo(18, 22); ctx.moveTo(22, 14); ctx.lineTo(26, 22); ctx.moveTo(30, 16); ctx.lineTo(33, 22); ctx.stroke();
      // Golden cheese wedge tucked in front-right!
      ctx.fillStyle = '#ffe066';
      ctx.beginPath(); ctx.moveTo(22, 27); ctx.lineTo(42, 24); ctx.lineTo(42, 39); ctx.lineTo(22, 40); ctx.closePath();
      ctx.fill(); stroke(2.3);
      ctx.fillStyle = '#d49a1e';
      ctx.beginPath(); ctx.arc(29, 34, 2.3, 0, Math.PI * 2); ctx.arc(36, 31, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'food_apple': {
      // Glossy full-slot Crimson Dungeon Apple + fresh green leaf!
      ctx.strokeStyle = '#6b3e20'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(24, 14); ctx.quadraticCurveTo(25, 8, 28, 6); ctx.stroke();
      ctx.fillStyle = '#52cf72';
      ctx.beginPath(); ctx.moveTo(26, 10); ctx.quadraticCurveTo(36, 6, 38, 14); ctx.quadraticCurveTo(31, 16, 26, 10); ctx.closePath();
      ctx.fill(); stroke(2.1);
      const ag = ctx.createRadialGradient(18, 21, 3, 24, 28, 18);
      ag.addColorStop(0, '#ff8599'); ag.addColorStop(0.5, '#e02847'); ag.addColorStop(1, '#7d1024');
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.moveTo(24, 15); ctx.bezierCurveTo(37, 11, 43, 24, 37, 37);
      ctx.bezierCurveTo(33, 44, 27, 43, 24, 41); ctx.bezierCurveTo(21, 43, 15, 44, 11, 37);
      ctx.bezierCurveTo(5, 24, 11, 11, 24, 15); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      ctx.beginPath(); ctx.ellipse(16, 23, 2.6, 5, 0.35, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'whetstone_rough':
    case 'whetstone_fine': {
      ctx.fillStyle = visual === 'whetstone_fine' ? '#4e73a3' : '#6e6964';
      ctx.beginPath(); ctx.moveTo(6, 28); ctx.lineTo(26, 8); ctx.lineTo(42, 20); ctx.lineTo(22, 40); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillStyle = visual === 'whetstone_fine' ? '#7ef4ff' : '#a8a29c';
      ctx.beginPath(); ctx.moveTo(12, 27); ctx.lineTo(26, 13); ctx.lineTo(35, 20); ctx.lineTo(21, 34); ctx.closePath();
      ctx.fill();
      if (visual === 'whetstone_fine') drawGlintStar(ctx, 32, 16, 5, '#ffffff');
      break;
    }
    case 'armorkit_rough':
    case 'armorkit_fine': {
      // Riveted Steel Armor Reinforcement Kit: forged armor plate + brass buckle strap + small hammer!
      const fine = visual === 'armorkit_fine';
      const kg = ctx.createLinearGradient(8, 10, 40, 40);
      kg.addColorStop(0, fine ? '#8fc4f5' : '#968d85');
      kg.addColorStop(0.55, fine ? '#3f6899' : '#615952');
      kg.addColorStop(1, fine ? '#1e3554' : '#36302b');
      ctx.fillStyle = kg;
      ctx.beginPath(); ctx.roundRect(7, 11, 34, 28, 5); ctx.fill(); stroke(2.5);
      // Center reinforcement strap & clasp
      ctx.fillStyle = fine ? '#d4a64c' : '#7a4a24';
      ctx.fillRect(8, 22, 32, 6); stroke(1.8);
      ctx.fillStyle = fine ? '#7ef4ff' : '#d9aa4e';
      ctx.beginPath(); ctx.roundRect(20, 20, 8, 10, 2); ctx.fill(); stroke(1.8);
      // Corner steel rivets
      ctx.fillStyle = fine ? '#e8f6ff' : '#c4bdb7';
      for (const [rx, ry] of [[12, 16], [36, 16], [12, 34], [36, 34]]) {
        ctx.beginPath(); ctx.arc(rx, ry, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      if (fine) drawGlintStar(ctx, 34, 15, 5, '#ffffff');
      break;
    }
    case 'art_cloak': {
      // Flowing Hooded Shadow Cloak / Mantle (draped hood, wide shoulders, open front pleats, collar clasp!)
      // 1. Dark inner lining visible between the parted front drapes
      ctx.fillStyle = '#120d21';
      ctx.beginPath();
      ctx.moveTo(15, 16); ctx.lineTo(33, 16); ctx.lineTo(36, 41);
      ctx.quadraticCurveTo(24, 37, 12, 41); ctx.closePath();
      ctx.fill();

      // 2. Left & Right sweeping outer cloak drapes with wavy/tattered cloth hem
      const drapeG = ctx.createLinearGradient(24, 12, 24, 43);
      drapeG.addColorStop(0, '#684ea3');
      drapeG.addColorStop(0.55, '#3e2c6b');
      drapeG.addColorStop(1, '#21163b');
      ctx.fillStyle = drapeG;
      ctx.beginPath();
      // Left shoulder down to tattered hem, curving inward at center parting
      ctx.moveTo(18, 13);
      ctx.quadraticCurveTo(9, 14, 7, 22);
      ctx.quadraticCurveTo(5, 32, 6, 41);
      ctx.lineTo(13, 39);
      ctx.lineTo(18, 43);
      ctx.quadraticCurveTo(20, 30, 22, 19);
      // Cross collar to right drape
      ctx.lineTo(26, 19);
      ctx.quadraticCurveTo(28, 30, 30, 43);
      ctx.lineTo(35, 39);
      ctx.lineTo(42, 41);
      ctx.quadraticCurveTo(43, 32, 41, 22);
      ctx.quadraticCurveTo(39, 14, 30, 13);
      ctx.closePath();
      ctx.fill(); stroke(2.4);

      // Subtle vertical fabric fold highlights on shoulders & drapes
      ctx.strokeStyle = 'rgba(176, 152, 235, 0.45)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(12, 21); ctx.quadraticCurveTo(10, 30, 11, 37);
      ctx.moveTo(36, 21); ctx.quadraticCurveTo(38, 30, 37, 37);
      ctx.stroke();

      // 3. Soft draped cowl / hood at top with deep dark interior opening
      const hoodG = ctx.createLinearGradient(24, 4, 24, 19);
      hoodG.addColorStop(0, '#7c62ba');
      hoodG.addColorStop(1, '#3d2b69');
      ctx.fillStyle = hoodG;
      ctx.beginPath();
      ctx.moveTo(13, 16);
      ctx.quadraticCurveTo(12, 5, 24, 4);
      ctx.quadraticCurveTo(36, 5, 35, 16);
      ctx.quadraticCurveTo(29, 20, 24, 20);
      ctx.quadraticCurveTo(19, 20, 13, 16);
      ctx.closePath();
      ctx.fill(); stroke(2.3);

      // Dark hood interior opening
      ctx.fillStyle = '#0d0919';
      ctx.beginPath();
      ctx.ellipse(24, 12.5, 6.2, 5.2, 0, 0, Math.PI * 2);
      ctx.fill(); stroke(1.5);

      // 4. Ornate silver/gold mantle clasp + tiny glowing shadow gem at the neckline
      ctx.fillStyle = goldCol;
      ctx.beginPath();
      ctx.moveTo(19, 18.5); ctx.lineTo(24, 16.5); ctx.lineTo(29, 18.5); ctx.lineTo(24, 21.5); ctx.closePath();
      ctx.fill(); stroke(1.5);
      ctx.fillStyle = '#6be4ff';
      ctx.beginPath(); ctx.arc(24, 19, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'art_lantern': {
      ctx.fillStyle = '#536285'; ctx.beginPath(); ctx.roundRect(14, 13, 20, 26, 4); ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#ffaa33'; ctx.fillRect(17, 16, 14, 18);
      ctx.fillStyle = '#fff5bd'; ctx.fillRect(20, 19, 8, 12);
      break;
    }
    case 'art_chalice': {
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(38, 10); ctx.quadraticCurveTo(35, 28, 24, 28); ctx.quadraticCurveTo(13, 28, 10, 10); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillRect(21, 28, 6, 10); ctx.fillRect(14, 37, 20, 5); stroke(2.2);
      ctx.fillStyle = '#e63956'; ctx.beginPath(); ctx.ellipse(24, 12, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'scroll_cyan': {
      ctx.fillStyle = '#dcc59a'; ctx.beginPath(); ctx.roundRect(9, 9, 30, 30, 4); ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#5ee8ff'; ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(31, 24); ctx.lineTo(24, 32); ctx.lineTo(17, 24); ctx.closePath(); ctx.fill();
      break;
    }
    case 'gold': {
      ctx.fillStyle = '#f2be54';
      ctx.beginPath(); ctx.arc(17, 30, 10, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      ctx.beginPath(); ctx.arc(31, 22, 10, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(28, 18, 5, 3);
      break;
    }
    case 'chest': {
      ctx.fillStyle = '#7a451e'; ctx.beginPath(); ctx.roundRect(3, 8, 42, 34, 5); ctx.fill(); stroke(2.6);
      ctx.fillStyle = '#a3612e'; ctx.beginPath(); ctx.roundRect(5, 10, 38, 14, 4); ctx.fill();
      ctx.fillStyle = '#47250e'; ctx.fillRect(5, 23, 38, 3.5);
      ctx.fillStyle = '#6c7c9c'; ctx.fillRect(9, 10, 5, 30); ctx.fillRect(34, 10, 5, 30);
      ctx.fillStyle = '#f2be54'; ctx.beginPath(); ctx.roundRect(19.5, 19, 9, 11, 2); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#120a06'; ctx.fillRect(22.5, 23, 3, 4.5);
      break;
    }
    case 'chest_gold': {
      // Gleaming Royal Gold Chest with ornate brass bands & ruby keyhole!
      const cg = ctx.createLinearGradient(24, 7, 24, 43);
      cg.addColorStop(0, '#fff099'); cg.addColorStop(0.45, '#e8ae38'); cg.addColorStop(1, '#8c5a12');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.roundRect(3, 8, 42, 34, 5); ctx.fill(); stroke(2.6);
      ctx.fillStyle = '#ffe580'; ctx.beginPath(); ctx.roundRect(5, 10, 38, 13, 4); ctx.fill();
      ctx.fillStyle = '#5c360a'; ctx.fillRect(5, 23, 38, 3.5);
      ctx.fillStyle = '#fff6c2'; ctx.fillRect(9, 10, 5, 30); ctx.fillRect(34, 10, 5, 30);
      // Crimson ruby lock plate!
      ctx.fillStyle = '#b81d3a'; ctx.beginPath(); ctx.roundRect(18.5, 18, 11, 13, 3); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#ff6b86'; ctx.fillRect(21, 20.5, 6, 4);
      ctx.fillStyle = '#1a060b'; ctx.fillRect(22.5, 24.5, 3, 4);
      drawGlintStar(ctx, 37, 13, 5, '#ffffff');
      break;
    }
    case 'chest_diamond': {
      // Radiant Faceted Diamond Chest with sapphire-crystal inlays & white-cyan sheen!
      const dg = ctx.createLinearGradient(6, 8, 42, 42);
      dg.addColorStop(0, '#e8feff'); dg.addColorStop(0.42, '#5ce1ff'); dg.addColorStop(1, '#1c5a99');
      ctx.fillStyle = dg; ctx.beginPath(); ctx.roundRect(3, 8, 42, 34, 5); ctx.fill(); stroke(2.6);
      ctx.fillStyle = '#b8f7ff'; ctx.beginPath(); ctx.roundRect(5, 10, 38, 13, 4); ctx.fill();
      ctx.fillStyle = '#123866'; ctx.fillRect(5, 23, 38, 3.5);
      ctx.fillStyle = '#e8feff'; ctx.fillRect(9, 10, 5, 30); ctx.fillRect(34, 10, 5, 30);
      // Diamond faceted center lock!
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(31, 24); ctx.lineTo(24, 33); ctx.lineTo(17, 24); ctx.closePath();
      ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#3b9eff';
      ctx.beginPath(); ctx.moveTo(24, 19); ctx.lineTo(28, 24); ctx.lineTo(24, 29); ctx.lineTo(20, 24); ctx.closePath();
      ctx.fill();
      drawGlintStar(ctx, 13, 14, 5, '#ffffff');
      drawGlintStar(ctx, 37, 13, 5.5, '#e8feff');
      break;
    }
    case 'key_gold': {
      // Ornate Golden Skeleton Key (fills slot diagonally!)
      ctx.strokeStyle = INK; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(8, 40); ctx.stroke();
      ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(8, 40); ctx.stroke();
      // Key teeth
      ctx.fillStyle = '#f2be54';
      ctx.beginPath();
      ctx.moveTo(11, 37); ctx.lineTo(17, 43); ctx.lineTo(20, 40); ctx.lineTo(14, 34);
      ctx.moveTo(16, 32); ctx.lineTo(21, 37); ctx.lineTo(24, 34); ctx.lineTo(19, 29);
      ctx.fill(); stroke(2.1);
      // Ornate ring bow
      const kg = ctx.createRadialGradient(32, 13, 2, 34, 15, 11);
      kg.addColorStop(0, '#fff6bd'); kg.addColorStop(0.55, '#f2be54'); kg.addColorStop(1, '#996515');
      ctx.fillStyle = kg;
      ctx.beginPath(); ctx.arc(34, 14, 10, 0, Math.PI * 2); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#0c0f17';
      ctx.beginPath(); ctx.arc(34, 14, 4.2, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      drawGlintStar(ctx, 38, 9, 4.5, '#ffffff');
      break;
    }
    case 'key_diamond': {
      // Faceted Crystal-Headed Diamond Key!
      ctx.strokeStyle = INK; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(8, 40); ctx.stroke();
      ctx.strokeStyle = '#6be4ff'; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(8, 40); ctx.stroke();
      // Key teeth
      ctx.fillStyle = '#9cf5ff';
      ctx.beginPath();
      ctx.moveTo(11, 37); ctx.lineTo(17, 43); ctx.lineTo(20, 40); ctx.lineTo(14, 34);
      ctx.moveTo(16, 32); ctx.lineTo(21, 37); ctx.lineTo(24, 34); ctx.lineTo(19, 29);
      ctx.fill(); stroke(2.1);
      // Faceted diamond crystal bow!
      const dg = ctx.createLinearGradient(23, 4, 44, 24);
      dg.addColorStop(0, '#ffffff'); dg.addColorStop(0.45, '#6be4ff'); dg.addColorStop(1, '#1e63a8');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(34, 3); ctx.lineTo(44, 14); ctx.lineTo(34, 25); ctx.lineTo(24, 14); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#e8feff';
      ctx.beginPath(); ctx.moveTo(34, 8); ctx.lineTo(39, 14); ctx.lineTo(34, 20); ctx.lineTo(29, 14); ctx.closePath();
      ctx.fill();
      drawGlintStar(ctx, 39, 9, 5, '#ffffff');
      break;
    }
  }
  ctx.restore();
}

/**
 * Shattered-Pixel-Dungeon style mini effect icon rendered cleanly in the bottom-right corner
 * ONLY on IDENTIFIED potions — pure crisp icon with bold ink outline (NO artificial circle!).
 */
export function drawPotionEffectBadge(
  ctx: CanvasRenderingContext2D,
  effect: PotionEffectId,
  size: number
): void {
  ctx.save();
  ctx.scale(size / 48, size / 48);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#06080f';

  if (effect === 'heal') {
    // Pure crisp Crimson-White Heart with thick ink outline (zero circle wrapper!)
    ctx.beginPath();
    ctx.moveTo(37.5, 44.5);
    ctx.bezierCurveTo(29.5, 39.2, 29.0, 32.0, 33.4, 30.6);
    ctx.bezierCurveTo(35.6, 29.9, 37.0, 31.5, 37.5, 33.0);
    ctx.bezierCurveTo(38.0, 31.5, 39.4, 29.9, 41.6, 30.6);
    ctx.bezierCurveTo(46.0, 32.0, 45.5, 39.2, 37.5, 44.5);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    const hg = ctx.createLinearGradient(37.5, 30, 37.5, 44);
    hg.addColorStop(0, '#ff6b86');
    hg.addColorStop(0.55, '#e82548');
    hg.addColorStop(1, '#990f2b');
    ctx.fillStyle = hg;
    ctx.fill();
    ctx.fillStyle = '#ffe3e9';
    ctx.beginPath(); ctx.arc(34.2, 33.6, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (effect === 'mana') {
    // Pure crisp Glowing Cyan Mana Droplet with thick ink outline (zero circle wrapper!)
    ctx.beginPath();
    ctx.moveTo(37.5, 28.5);
    ctx.quadraticCurveTo(44.8, 36.2, 43.6, 40.4);
    ctx.arc(37.5, 39.2, 6.2, 0.16, Math.PI - 0.16);
    ctx.quadraticCurveTo(30.2, 36.2, 37.5, 28.5);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    const mg = ctx.createLinearGradient(37.5, 29, 37.5, 45);
    mg.addColorStop(0, '#b5f8ff');
    mg.addColorStop(0.5, '#3dd6ff');
    mg.addColorStop(1, '#1576b8');
    ctx.fillStyle = mg;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(35.2, 36.8, 1.5, 2.8, -0.2, 0, Math.PI * 2); ctx.fill();
  } else if (effect === 'fire') {
    // Pure crisp Fiery Flame glyph with thick ink outline (zero circle wrapper!)
    ctx.beginPath();
    ctx.moveTo(37.5, 27.5);
    ctx.bezierCurveTo(42.5, 32.0, 44.5, 36.8, 43.0, 41.2);
    ctx.quadraticCurveTo(41.2, 44.8, 37.5, 44.8);
    ctx.quadraticCurveTo(33.8, 44.8, 32.0, 41.2);
    ctx.bezierCurveTo(30.4, 37.2, 32.2, 33.4, 34.4, 31.4);
    ctx.quadraticCurveTo(34.8, 34.0, 36.2, 34.6);
    ctx.quadraticCurveTo(35.2, 30.8, 37.5, 27.5);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    ctx.stroke();
    const fg = ctx.createLinearGradient(37.5, 28, 37.5, 45);
    fg.addColorStop(0, '#fff299');
    fg.addColorStop(0.45, '#ff8528');
    fg.addColorStop(1, '#cf231c');
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.moveTo(37.5, 35.5); ctx.quadraticCurveTo(40.2, 38.8, 39.2, 41.8);
    ctx.quadraticCurveTo(37.5, 43.2, 35.8, 41.8); ctx.quadraticCurveTo(34.8, 38.8, 37.5, 35.5);
    ctx.closePath(); ctx.fill();
  } else if (effect === 'frost') {
    // Pure crisp 6-Point Ice Snowflake Crystal with thick ink outline (zero circle wrapper!)
    const cx = 37.5;
    const cy = 36.8;
    const r = 7.4;
    const traceCrystal = () => {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 - Math.PI / 2;
        const ex = cx + Math.cos(a) * r;
        const ey = cy + Math.sin(a) * r;
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        const mx = cx + Math.cos(a) * (r * 0.56);
        const my = cy + Math.sin(a) * (r * 0.56);
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(a + 0.72) * 2.8, my + Math.sin(a + 0.72) * 2.8);
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + Math.cos(a - 0.72) * 2.8, my + Math.sin(a - 0.72) * 2.8);
      }
    };
    traceCrystal();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.stroke();
    traceCrystal();
    ctx.strokeStyle = '#7ef4ff';
    ctx.lineWidth = 2.0;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx, cy, 2.0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

/**
 * Full-slot Item Icon Renderer (Bold Ink & Forged Steel).
 * Draws bottom-right mini effect icon on IDENTIFIED potions cleanly.
 */
export function drawItemIcon(
  ctx: CanvasRenderingContext2D,
  visual: VisualStyleId,
  size: number,
  quality: ItemQuality = -1,
  identifiedEffect: PotionEffectId | null = null
): void {
  drawItemInk48(ctx, visual, size, quality);
  if (identifiedEffect) drawPotionEffectBadge(ctx, identifiedEffect, size);
}

/**
 * Animated dungeon chest in exact 48x48 coordinates matching static Normal / Gold / Diamond chests!
 * Zero size jump, exact tier colors, locks, bands, and radiant glowing interior (`openRatio: 0..1`).
 */
export function drawChestAnimated(
  ctx: CanvasRenderingContext2D,
  size: number,
  openRatio: number,
  tier: ChestTier = 'normal'
): void {
  ctx.save();
  ctx.scale(size / 48, size / 48);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#090b12';
  const stroke = (lw = 2.6) => { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(); };

  const isGold = tier === 'gold';
  const isDia = tier === 'diamond';

  // Exact lower body (matches static roundRect(3, 8, 42, 34, 5) bottom half y=21..42!)
  if (isDia) {
    const dg = ctx.createLinearGradient(6, 20, 42, 42);
    dg.addColorStop(0, '#5ce1ff'); dg.addColorStop(1, '#1c5a99');
    ctx.fillStyle = dg;
  } else if (isGold) {
    const cg = ctx.createLinearGradient(24, 20, 24, 42);
    cg.addColorStop(0, '#e8ae38'); cg.addColorStop(1, '#8c5a12');
    ctx.fillStyle = cg;
  } else {
    ctx.fillStyle = '#7a451e';
  }
  ctx.beginPath(); ctx.roundRect(3, 21, 42, 21, 5); ctx.fill(); stroke(2.6);

  // Dark seam rim
  ctx.fillStyle = isDia ? '#123866' : isGold ? '#5c360a' : '#47250e';
  ctx.fillRect(5, 22, 38, 3.5);

  // Radiant glowing treasure cavity as lid lifts!
  if (openRatio > 0.06) {
    const glowH = Math.min(12, 3 + openRatio * 10);
    ctx.fillStyle = isDia ? '#0b2242' : '#241409';
    ctx.fillRect(6, 21 - glowH * 0.55, 36, 4 + glowH * 0.55);
    const g = ctx.createLinearGradient(24, 23, 24, 21 - glowH);
    if (isDia) {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.45, '#7ef4ff');
      g.addColorStop(1, 'rgba(92, 225, 255, 0.18)');
    } else {
      g.addColorStop(0, '#fff4b8');
      g.addColorStop(0.5, '#ffd866');
      g.addColorStop(1, 'rgba(255, 214, 102, 0.18)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(7.5, 20 - glowH * 0.45, 33, 4 + glowH * 0.4);
  }

  // Side vertical bands on lower body (exact x=9 & x=34 matching static chests!)
  ctx.fillStyle = isDia ? '#e8feff' : isGold ? '#fff6c2' : '#6c7c9c';
  ctx.fillRect(9, 22, 5, 18.5);
  ctx.fillRect(34, 22, 5, 18.5);

  // Hinged upper lid lifting cleanly upward from y=8..24!
  const lidLift = openRatio * 10.5;
  const lidH = Math.max(8, 16 - openRatio * 4.5);
  const lidY = 8 - lidLift * 0.65;
  if (isDia) {
    const lg = ctx.createLinearGradient(6, lidY, 42, lidY + lidH);
    lg.addColorStop(0, '#e8feff'); lg.addColorStop(0.5, '#8cf0ff'); lg.addColorStop(1, '#3da8db');
    ctx.fillStyle = lg;
  } else if (isGold) {
    const lg = ctx.createLinearGradient(24, lidY, 24, lidY + lidH);
    lg.addColorStop(0, '#fff5b8'); lg.addColorStop(0.55, '#ffe078'); lg.addColorStop(1, '#d99a26');
    ctx.fillStyle = lg;
  } else {
    ctx.fillStyle = '#a3612e';
  }
  ctx.beginPath(); ctx.roundRect(3, lidY, 42, lidH, 5); ctx.fill(); stroke(2.6);

  // Side vertical bands on lid
  ctx.fillStyle = isDia ? '#ffffff' : isGold ? '#fff8cc' : '#7e8fad';
  ctx.fillRect(9, lidY + 1.5, 5, lidH - 3);
  ctx.fillRect(34, lidY + 1.5, 5, lidH - 3);

  // Tier-specific center lock/clasp rising with the lid!
  const lockLift = lidLift * 0.55;
  if (isDia) {
    const cy = 24 - lockLift;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(24, cy - 8); ctx.lineTo(31, cy); ctx.lineTo(24, cy + 8.5); ctx.lineTo(17, cy); ctx.closePath();
    ctx.fill(); stroke(2.2);
    ctx.fillStyle = '#3b9eff';
    ctx.beginPath(); ctx.moveTo(24, cy - 4.5); ctx.lineTo(28, cy); ctx.lineTo(24, cy + 4.5); ctx.lineTo(20, cy); ctx.closePath();
    ctx.fill();
    drawGlintStar(ctx, 13, lidY + 5, 4.5, '#ffffff');
    drawGlintStar(ctx, 37, lidY + 4, 5, '#e8feff');
  } else if (isGold) {
    const ly = 18 - lockLift;
    ctx.fillStyle = '#b81d3a';
    ctx.beginPath(); ctx.roundRect(18.5, ly, 11, 13, 3); ctx.fill(); stroke(2.2);
    ctx.fillStyle = '#ff6b86'; ctx.fillRect(21, ly + 2.5, 6, 4);
    ctx.fillStyle = '#1a060b'; ctx.fillRect(22.5, ly + 6.5, 3, 4);
    drawGlintStar(ctx, 37, lidY + 4, 4.5, '#ffffff');
  } else {
    const ly = 19 - lockLift;
    ctx.fillStyle = '#f2be54';
    ctx.beginPath(); ctx.roundRect(19.5, ly, 9, 11, 2); ctx.fill(); stroke(2.2);
    ctx.fillStyle = '#120a06'; ctx.fillRect(22.5, ly + 4, 3, 4.5);
  }

  ctx.restore();
}

export type HudIconKind = 'wait' | 'search' | 'bag' | 'journal' | 'menu' | 'stairs' | 'speed' | 'sandbox';

/**
 * Handcrafted RPG HUD icons (zero system emojis!) matching Dungeon Memories art style.
 */
export function drawHudIcon(ctx: CanvasRenderingContext2D, kind: HudIconKind, size: number): void {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.scale(size / 32, size / 32);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#0a0b12';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;

  if (kind === 'wait') {
    // Classic RPG Pocket Clock / Turn Dial (SPD-inspired, brass-rimmed)
    ctx.fillStyle = '#d9b066';
    ctx.beginPath(); ctx.arc(16, 17, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#eef3fc';
    ctx.beginPath(); ctx.arc(16, 17, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9b066'; ctx.fillRect(14, 3, 4, 3); ctx.strokeRect(14, 3, 4, 3);
    // Clock hands
    ctx.strokeStyle = '#141926'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(16, 17); ctx.lineTo(16, 11); ctx.moveTo(16, 17); ctx.lineTo(21, 17); ctx.stroke();
  } else if (kind === 'search') {
    // Handcrafted Brass Magnifying Glass with cyan glint
    ctx.fillStyle = '#8c5a32';
    ctx.beginPath(); ctx.moveTo(19, 19); ctx.lineTo(28, 28); ctx.lineTo(25, 30); ctx.lineTo(16, 21); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6be4ff';
    ctx.beginPath(); ctx.arc(13, 13, 8.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9b066'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(13, 13, 8.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(13, 13, 9.8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(10.5, 10.5, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'bag') {
    // Handcrafted Leather Adventurer Backpack with brass clasps!
    ctx.fillStyle = '#7a4925';
    ctx.beginPath(); ctx.roundRect(6, 8, 20, 20, 5); ctx.fill(); ctx.stroke();
    // Top flap
    ctx.fillStyle = '#a36534';
    ctx.beginPath(); ctx.roundRect(5, 7, 22, 10, 4); ctx.fill(); ctx.stroke();
    // Handle
    ctx.strokeStyle = '#d9b066'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(16, 7, 4, Math.PI, 0); ctx.stroke();
    // Straps & brass buckles
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    ctx.fillStyle = '#472812';
    ctx.fillRect(10, 14, 3, 13); ctx.fillRect(19, 14, 3, 13);
    ctx.fillStyle = '#f2be54';
    ctx.fillRect(9.5, 16, 4, 4); ctx.strokeRect(9.5, 16, 4, 4);
    ctx.fillRect(18.5, 16, 4, 4); ctx.strokeRect(18.5, 16, 4, 4);
  } else if (kind === 'journal') {
    // Original Dungeon Memories Rolled Parchment / Paper Note Icon (distinct from SPD's red book!)
    ctx.fillStyle = '#e8d8b5';
    ctx.beginPath();
    ctx.moveTo(8, 5); ctx.lineTo(20, 5); ctx.lineTo(25, 10); ctx.lineTo(25, 27); ctx.lineTo(8, 27);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Folded dog-ear corner
    ctx.fillStyle = '#c4ae82';
    ctx.beginPath(); ctx.moveTo(20, 5); ctx.lineTo(20, 10); ctx.lineTo(25, 10); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Ink script lines
    ctx.fillStyle = '#524030';
    ctx.fillRect(11, 12, 10, 2);
    ctx.fillRect(11, 16, 11, 2);
    ctx.fillRect(11, 20, 8, 2);
  } else if (kind === 'menu') {
    ctx.fillStyle = '#d9e3f5';
    for (const y of [9, 15, 21]) {
      ctx.beginPath(); ctx.roundRect(7, y, 18, 3.2, 1.5); ctx.fill(); ctx.stroke();
    }
  } else if (kind === 'stairs') {
    ctx.fillStyle = '#b4c2de';
    ctx.fillRect(6, 7, 20, 4); ctx.fillRect(10, 13, 16, 4); ctx.fillRect(14, 19, 12, 4); ctx.fillRect(18, 25, 8, 3);
  } else if (kind === 'speed') {
    // Swift lightning wing icon for Speed-Step (Shift walk)!
    ctx.fillStyle = '#6be4ff';
    ctx.beginPath();
    ctx.moveTo(19, 4); ctx.lineTo(9, 17); ctx.lineTo(16, 17); ctx.lineTo(13, 28); ctx.lineTo(24, 14); ctx.lineTo(17, 14);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (kind === 'sandbox') {
    // Forged Brass & Arcane Cyan Lab Flask / Test Bench Emblem
    ctx.fillStyle = '#d4ae62';
    ctx.fillRect(12, 5, 8, 3.5);
    ctx.strokeRect(12, 5, 8, 3.5);
    ctx.fillStyle = '#24304a';
    ctx.beginPath();
    ctx.moveTo(13, 8.5); ctx.lineTo(19, 8.5); ctx.lineTo(19, 13.5);
    ctx.lineTo(26, 24.5); ctx.quadraticCurveTo(27, 27, 24, 27);
    ctx.lineTo(8, 27); ctx.quadraticCurveTo(5, 27, 6, 24.5);
    ctx.lineTo(13, 13.5); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5ce6ff';
    ctx.beginPath();
    ctx.moveTo(10.8, 19); ctx.lineTo(21.2, 19);
    ctx.lineTo(24.4, 24.4); ctx.quadraticCurveTo(25, 25.5, 23.4, 25.5);
    ctx.lineTo(8.6, 25.5); ctx.quadraticCurveTo(7, 25.5, 7.6, 24.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 21, 2, 2);
    ctx.fillRect(17, 22.5, 2, 2);
  }

  ctx.restore();
}

export type SlotPlaceholderKind = 'weapon' | 'head' | 'body' | 'boots' | 'trinket' | 'artifact';

/**
 * Clean engraved silhouette placeholders for empty equipment slots (zero text inside squares!).
 */
export function drawSlotPlaceholder(ctx: CanvasRenderingContext2D, kind: SlotPlaceholderKind, size: number): void {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.scale(size / 32, size / 32);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const col = kind === 'artifact' ? 'rgba(107, 228, 255, 0.34)' : 'rgba(128, 146, 184, 0.34)';
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.lineWidth = 2;

  if (kind === 'weapon') {
    ctx.beginPath();
    ctx.moveTo(24, 6); ctx.lineTo(26, 8); ctx.lineTo(14, 20); ctx.lineTo(12, 18); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(9, 16); ctx.lineTo(16, 23); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(11, 21); ctx.lineTo(6, 26); ctx.stroke();
  } else if (kind === 'head') {
    ctx.beginPath();
    ctx.arc(16, 15, 8.5, Math.PI, 0);
    ctx.lineTo(24.5, 22); ctx.lineTo(19, 22); ctx.lineTo(19, 17); ctx.lineTo(13, 17); ctx.lineTo(13, 22); ctx.lineTo(7.5, 22);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'body') {
    ctx.beginPath();
    ctx.moveTo(11, 7); ctx.lineTo(21, 7); ctx.lineTo(26, 13); ctx.lineTo(22, 16);
    ctx.lineTo(22, 25); ctx.lineTo(10, 25); ctx.lineTo(10, 16); ctx.lineTo(6, 13);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'boots') {
    ctx.beginPath();
    ctx.moveTo(10, 7); ctx.lineTo(18, 7); ctx.lineTo(18, 18); ctx.lineTo(25, 20); ctx.lineTo(25, 25); ctx.lineTo(9, 25);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'trinket') {
    // Classic Ring silhouette
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(16, 18, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(16, 6); ctx.lineTo(20, 10); ctx.lineTo(16, 13); ctx.lineTo(12, 10); ctx.closePath(); ctx.fill();
  } else if (kind === 'artifact') {
    // Signature Dungeon Memories Artifact Emblem: glowing 4-point arcane relic star inside a diamond halo!
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(16, 4); ctx.quadraticCurveTo(17.5, 14.5, 28, 16);
    ctx.quadraticCurveTo(17.5, 17.5, 16, 28);
    ctx.quadraticCurveTo(14.5, 17.5, 4, 16);
    ctx.quadraticCurveTo(14.5, 14.5, 16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath(); ctx.arc(16, 16, 9.5, 0, Math.PI * 2); ctx.stroke();
  }

  ctx.restore();
}

