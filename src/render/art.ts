import { getItemMaterialSpec, ROBE_ELEMENT_STYLES } from '../core/materials';
import { drawBiomeBoss, drawBiomeBossDeath, drawBiomeBossRemnant, isBiomeBoss } from './biomeBosses';
import { clanOfKind, drawClanDeath, drawClanFigure, drawClanRemnant } from './clanfx';
import { drawBiomeMonster, drawBiomeMonsterDeath, drawBiomeRemnant, isBiomeMonster } from './biomeMonsters';
import { drawBelly, drawRareMark } from './rarefx';
import { drawLateDeath, drawLateMonster, drawLateRemnant, isLateMonster, LateView, makeLateView } from './lateMonsters';
import { drawLegacyNormalDeath, drawLegacyNormalMonster, drawLegacyNormalRemnant, isLegacyNormalMonster } from './legacyMonsters';
import { computeCastPose, computeSkillPose, SkillAnimId } from './skillpose';
import { drawOilAura } from './coatfx';
import { drawGolem, GolemPose } from './golem';
import { drawOverflowAura, drawSkillGlyph } from './skillfx';
import { ChestTier, EliteMod, EnemyKind, RareId, ItemQuality, MagicElement, PotionBottleShape, PotionColorId, PotionEffectId, ScrollEffectId, SpellBookTier, VisualStyleId, WeaponOilId } from '../core/types';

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
  /** Örste işlenmiş element (kaplama) */
  weaponCoat?: MagicElement;
  weaponOil?: WeaponOilId;
  oilOut?: boolean;
  /** Taşma hazır: asanın başından güç taşar */
  overflow?: boolean;
  headQuality?: ItemQuality;
  headElement?: MagicElement;
  bodyQuality?: ItemQuality;
  bodyElement?: MagicElement;
  bootsQuality?: ItemQuality;
  bootsElement?: MagicElement;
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

function drawWithSilhouetteTint(
  destCtx: CanvasRenderingContext2D,
  drawFn: (c: CanvasRenderingContext2D) => void,
  rgb = '255, 255, 255',
  alpha = 0.50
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
  flashCtx.fillStyle = `rgba(${rgb}, ${alpha.toFixed(2)})`;
  flashCtx.fillRect(-20, -20, 140, 140);
  flashCtx.restore();

  destCtx.drawImage(flashBuf, -20, -20);
}

export function drawWithSilhouetteFlash(
  destCtx: CanvasRenderingContext2D,
  drawFn: (c: CanvasRenderingContext2D) => void,
  alpha = 0.50
): void {
  drawWithSilhouetteTint(destCtx, drawFn, '255, 255, 255', alpha);
}

/** Silah kaplamasının ağız kenarında görünen rengi. */
export const COAT_COLORS: Record<MagicElement, string> = {
  fire: '#ff7a2e', water: '#5fd0ff', earth: '#c79a55', air: '#8ef0d0', electric: '#5ee6ff', light: '#ffe27a', dark: '#b678ff',
};

export interface HeroAnimOptions {
  flash?: boolean;
  invisible?: boolean;
  facing?: 1 | -1;
  walkFrame?: 0 | 1 | 2;
  attackPhase?: number; // 0 = idle, 0..1 = windup -> slash -> recover
  spearThrust?: { phase: number; dx: number; dy: number }; // Realistic horizontal spear thrust -> strike -> return!
  interactPhase?: number; // 0..1 = reach/drink/cast bob
  chestOpenPhase?: number; // 0..1 = full 2.5D turn toward chest + two-handed lid lift!
  chestOpenDir?: { dx: number; dy: number }; // Tile offset from hero toward chest (4-way: side/north-back/south)
  searchPhase?: number; // 0..1 = magnifying glass sweep search animation!
  bowPhase?: number; // 0..1 = draw bowstring back -> release arrow!
  castSpell?: { phase: number; element: MagicElement; spellId?: string }; // 0..1 = element-specific 2.5D shoulder & hand choreography!
  /** Silah becerisi / tekme / atılış: age saniye, dx-dy hedef yönü (dünya), phi Kasırga açısı */
  skill?: { id: SkillAnimId; age: number; dx: number; dy: number; phi?: number };
  /** 0 = silah elde, 1 = belde ya da sırtta (büyü yaparken) */
  sheath?: number;
  deathPhase?: number; // 0..1 = stagger -> kneel -> collapse onto stone with loose arms!
  stairsPhase?: number; // 0..1 = 2.5D turn into stairwell & descend step-by-step!
  /** Havada süzülme: k 0 yerde, 1 havada · lean gidişe göre eğim (+ öne, - geriye) */
  glide?: { k: number; lean: number };
  /** Optional explicit 2.5D yaw (-1..+1) & back-facing override for inspection/cutscenes */
  yawOverride?: number;
  backFacingOverride?: boolean;
  /** Toprak 3 — Golem Dönüşümü: kahramanı kaya zırhlı golemlere çevirir */
  golemForm?: boolean;
  golem?: Partial<GolemPose>;
  /** Elektrik 2 — Silah elektrikli parlar */
  electricWeapon?: boolean;
  /** Aydınlık 2 — Kutsal Aydınlık alanında silah altın ışıkla parlar */
  radiantWeapon?: boolean;
}

/**
 * Shared handcrafted Arrow / Crossbow Bolt graphic used BOTH notched on the hero's bow
 * AND flying mid-air as a projectile in renderer.ts — guarantees 100% visual continuity!
 * Drawn horizontally along +X centered at y=0, with nock at x = -len*0.45 and broadhead tip at x = +len*0.55.
 */
export function drawArrowGraphic(
  ctx: CanvasRenderingContext2D,
  length: number,
  quality: ItemQuality = -1,
  isBolt = false,
  tintColor?: string
): void {
  const mat = getItemMaterialSpec(undefined, quality);
  const tailX = -length * 0.48;
  const tipX = length * 0.52;
  const headBaseX = tipX - (isBolt ? length * 0.28 : length * 0.24);
  const headW = isBolt ? Math.max(3.6, length * 0.14) : Math.max(3.2, length * 0.115);
  const fletchLen = isBolt ? length * 0.22 : length * 0.24;
  const fletchW = isBolt ? Math.max(2.6, length * 0.10) : Math.max(3.0, length * 0.115);
  const shaftW = isBolt ? Math.max(2.2, length * 0.085) : Math.max(1.8, length * 0.068);
  const INK = '#0a0b12';

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Feathered fletching (crimson-cream archer vanes, darker steel-red on crossbow bolt)
  const vaneMain = tintColor ?? (isBolt ? '#b83248' : '#d63e4e');
  const vaneHi = isBolt ? '#e88b98' : '#f7e9d2';
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.4, shaftW * 0.85);
  ctx.fillStyle = vaneMain;
  // Upper vane
  ctx.beginPath();
  ctx.moveTo(tailX + 1.5, -shaftW * 0.35);
  ctx.lineTo(tailX + fletchLen * 0.35, -fletchW);
  ctx.lineTo(tailX + fletchLen, -fletchW * 0.72);
  ctx.lineTo(tailX + fletchLen * 0.78, -shaftW * 0.35);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Lower vane
  ctx.beginPath();
  ctx.moveTo(tailX + 1.5, shaftW * 0.35);
  ctx.lineTo(tailX + fletchLen * 0.35, fletchW);
  ctx.lineTo(tailX + fletchLen, fletchW * 0.72);
  ctx.lineTo(tailX + fletchLen * 0.78, shaftW * 0.35);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // Crisp feather highlight rib
  ctx.strokeStyle = vaneHi;
  ctx.lineWidth = Math.max(0.9, shaftW * 0.42);
  ctx.beginPath();
  ctx.moveTo(tailX + fletchLen * 0.25, -fletchW * 0.55); ctx.lineTo(tailX + fletchLen * 0.82, -fletchW * 0.48);
  ctx.moveTo(tailX + fletchLen * 0.25, fletchW * 0.55); ctx.lineTo(tailX + fletchLen * 0.82, fletchW * 0.48);
  ctx.stroke();

  // 2. Warm wooden arrow shaft with crisp ink outline & highlight
  ctx.strokeStyle = INK;
  ctx.lineWidth = shaftW + 2.2;
  ctx.beginPath(); ctx.moveTo(tailX, 0); ctx.lineTo(headBaseX + 2, 0); ctx.stroke();
  ctx.strokeStyle = isBolt ? '#8f5e36' : '#c9975a';
  ctx.lineWidth = shaftW;
  ctx.beginPath(); ctx.moveTo(tailX + 0.5, 0); ctx.lineTo(headBaseX + 2, 0); ctx.stroke();
  ctx.strokeStyle = '#f2d9b1';
  ctx.lineWidth = Math.max(0.8, shaftW * 0.38);
  ctx.beginPath(); ctx.moveTo(tailX + 1.5, -shaftW * 0.22); ctx.lineTo(headBaseX + 1, -shaftW * 0.22); ctx.stroke();

  // Sinew binding collar right behind the arrowhead
  ctx.fillStyle = mat.trim;
  ctx.fillRect(headBaseX - 1.5, -shaftW * 0.75, 3, shaftW * 1.5);

  // 3. Forged material-matched barbed broadhead tip!
  const hg = ctx.createLinearGradient(headBaseX, -headW, tipX, headW);
  hg.addColorStop(0, mat.edge);
  hg.addColorStop(0.45, mat.hi);
  hg.addColorStop(1, mat.dk);
  ctx.fillStyle = hg;
  ctx.strokeStyle = INK;
  ctx.lineWidth = Math.max(1.5, shaftW * 0.85);
  ctx.beginPath();
  ctx.moveTo(tipX, 0);
  ctx.lineTo(headBaseX - 1.2, -headW);
  ctx.lineTo(headBaseX + 2.2, 0);
  ctx.lineTo(headBaseX - 1.2, headW);
  ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Specular ridge along upper blade face
  ctx.strokeStyle = mat.edge;
  ctx.lineWidth = Math.max(0.9, shaftW * 0.42);
  ctx.beginPath(); ctx.moveTo(headBaseX + 1.5, -headW * 0.35); ctx.lineTo(tipX - 1.5, -0.3); ctx.stroke();

  ctx.restore();
}

/**
 * Clean single-silhouette RPG hero hand/gauntlet matching the hero's chunky 3/4 illustrated style.
 * Zero boxy stacked rectangles — reads cleanly at both tile scale (56px) and zoomed portrait scale!
 */
function drawHeroHand(
  ctx: CanvasRenderingContext2D,
  hx: number,
  hy: number,
  angle: number,
  gloveFill: string,
  gloveHi: string,
  cuffColor?: string,
  palmOpen = false,
  scale = 1
): void {
  const INK = '#0a0b12';
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(angle);
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;

  // Slim integrated wrist trim (no protruding bulky box)
  if (cuffColor) {
    ctx.fillStyle = cuffColor;
    ctx.beginPath();
    ctx.roundRect(-5.0, -3.2, 3.0, 6.4, 1.3);
    ctx.fill(); ctx.stroke();
  }

  ctx.fillStyle = gloveFill;
  if (palmOpen) {
    // Graceful single-contour open mitten/palm (for spell channeling & chest lifting!)
    ctx.beginPath();
    ctx.moveTo(-3.4, -3.2);
    ctx.quadraticCurveTo(1.2, -5.0, 5.2, -2.6);
    ctx.quadraticCurveTo(6.6, -0.4, 5.4, 2.2);
    ctx.quadraticCurveTo(2.4, 4.4, -3.4, 3.2);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Subtle inner highlight + single clean thumb crease
    ctx.fillStyle = gloveHi;
    ctx.beginPath(); ctx.ellipse(0.8, -1.4, 2.4, 1.1, -0.15, 0, Math.PI * 2); ctx.fill();
  } else {
    // Compact rounded-square RPG glove/fist matching torso outline weight
    ctx.beginPath();
    ctx.roundRect(-3.6, -3.6, 7.8, 7.2, 3.2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = gloveHi;
    ctx.beginPath(); ctx.roundRect(-1.8, -2.4, 4.0, 2.0, 1.0); ctx.fill();
  }
  ctx.restore();
}

/**
 * Modular, naturally proportioned hero arm designed to tuck seamlessly UNDER shoulder pauldrons!
 * Unlike rigid long IK tubes that pop elbows outward in neutral stance, bend scales organically
 * with reach distance so resting/walking arms hug the torso cleanly while attacks & casts flex naturally.
 */
function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  hx: number,
  hy: number,
  elbowSide: 1 | -1,
  _upperLen: number,
  _foreLen: number,
  sleeveFill: string,
  sleeveHi: string,
  gloveFill: string,
  gloveHi: string,
  opts?: {
    thickness?: number;
    drawHand?: boolean;
    palmOpen?: boolean;
    handAngle?: number;
    cuffColor?: string;
    shadeBack?: boolean;
    maxBend?: number;
  }
): { ex: number; ey: number; handAngle: number } {
  const INK = '#0a0b12';
  const th = opts?.thickness ?? 6.4;
  const dx = hx - sx;
  const dy = hy - sy;
  const dist = Math.max(3, Math.hypot(dx, dy));
  const baseAng = Math.atan2(dy, dx);

  // Organic gentle elbow bend: tiny in compact neutral stance (zero chicken-wing!), expressive during swings/draws!
  const maxBend = opts?.maxBend ?? 4.2;
  const bendRatio = Math.max(0, Math.min(1, (dist - 8) / 18));
  const bendMag = Math.min(maxBend, (1.4 + bendRatio * 3.4) * Math.min(1, dist / 12));
  const perpX = -Math.sin(baseAng) * elbowSide;
  const perpY = Math.cos(baseAng) * elbowSide;
  const ex = sx + dx * 0.48 + perpX * bendMag;
  const ey = sy + dy * 0.48 + perpY * bendMag;
  const foreAng = Math.atan2(hy - ey, hx - ex);

  // Build tapered organic limb polygon (fuller at shoulder under pauldron, gently tapering to wrist!)
  const rSh = th * 0.56;
  const rEl = th * 0.48;
  const rWr = th * 0.40;
  const a1 = Math.atan2(ey - sy, ex - sx);
  const a2 = foreAng;
  const aMid = Math.atan2(Math.sin(a1) + Math.sin(a2), Math.cos(a1) + Math.cos(a2));
  const n1x = -Math.sin(a1), n1y = Math.cos(a1);
  const nMx = -Math.sin(aMid), nMy = Math.cos(aMid);
  const n2x = -Math.sin(a2), n2y = Math.cos(a2);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Smooth tapered sleeve body with matching hero ink border
  ctx.fillStyle = sleeveFill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(sx + n1x * rSh, sy + n1y * rSh);
  ctx.quadraticCurveTo(ex + nMx * rEl, ey + nMy * rEl, hx + n2x * rWr, hy + n2y * rWr);
  ctx.lineTo(hx - n2x * rWr, hy - n2y * rWr);
  ctx.quadraticCurveTo(ex - nMx * rEl, ey - nMy * rEl, sx - n1x * rSh, sy - n1y * rSh);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle top-edge highlight along sleeve (keeps arm volume unified with chest armor shading!)
  ctx.strokeStyle = sleeveHi;
  ctx.lineWidth = Math.max(1.3, th * 0.24);
  ctx.beginPath();
  ctx.moveTo(sx - n1x * rSh * 0.42, sy - n1y * rSh * 0.42);
  ctx.quadraticCurveTo(ex - nMx * rEl * 0.42, ey - nMy * rEl * 0.42, hx - n2x * rWr * 0.35, hy - n2y * rWr * 0.35);
  ctx.stroke();

  if (opts?.shadeBack) {
    ctx.fillStyle = 'rgba(8, 10, 20, 0.20)';
    ctx.beginPath();
    ctx.moveTo(sx + n1x * rSh, sy + n1y * rSh);
    ctx.quadraticCurveTo(ex + nMx * rEl, ey + nMy * rEl, hx + n2x * rWr, hy + n2y * rWr);
    ctx.lineTo(hx - n2x * rWr, hy - n2y * rWr);
    ctx.quadraticCurveTo(ex - nMx * rEl, ey - nMy * rEl, sx - n1x * rSh, sy - n1y * rSh);
    ctx.closePath();
    ctx.fill();
  }

  // Hand / Gauntlet at (hx, hy)
  const hAng = opts?.handAngle ?? foreAng;
  if (opts?.drawHand !== false) {
    drawHeroHand(ctx, hx, hy, hAng, gloveFill, gloveHi, opts?.cuffColor, !!opts?.palmOpen, 1);
  }

  ctx.restore();
  return { ex, ey, handAngle: hAng };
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
    drawWithSilhouetteFlash(ctx, (c) => drawHeroModular(c, gear, t, { ...opts, flash: false }), 0.50);
    return;
  }
  const facing = opts?.facing ?? 1;
  const walkFrame = opts?.walkFrame ?? 0;
  const atk = opts?.attackPhase ?? 0;
  const inter = opts?.interactPhase ?? 0;
  const chestP = opts?.chestOpenPhase ?? 0;
  const searchP = opts?.searchPhase ?? 0;
  const bowP = opts?.bowPhase ?? 0;
  const castP = opts?.castSpell?.phase ?? 0;
  const castElem = opts?.castSpell?.element;
  const deathP = opts?.deathPhase ?? 0;
  const stairsP = opts?.stairsPhase ?? 0;

  const air = deathP > 0 || stairsP > 0 ? 0 : opts?.glide?.k ?? 0, airLean = (opts?.glide?.lean ?? 0) * air;
  const isWalking = walkFrame !== 0 || stairsP > 0.22;
  const effWalkFrame: 0 | 1 | 2 = stairsP > 0.22
    ? ((Math.floor((stairsP - 0.22) * 11) % 2) === 0 ? 1 : 2)
    : walkFrame;
  const strideBounce = effWalkFrame === 1 ? -2.2 : effWalkFrame === 2 ? -1.4 : 0;
  const interDip = inter > 0 ? -Math.sin(inter * Math.PI) * 3.5 : 0;
  // Keep body steady during chest opening / death; lively step-drop during stairs descent!
  const br = (chestP > 0 || deathP > 0) ? 0 : (stairsP > 0 ? strideBounce * 0.8 : (isWalking ? strideBounce : (Math.sin(t * 3.4) * 1.0 + interDip)));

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

  // TOPRAK 3 — GOLEM FORMU
  if (opts?.golemForm) {
    const g = opts.golem;
    drawGolem(ctx, {
      t, u: g?.u ?? 1, foot: g?.foot ?? 1, amp: stairsP > 0.22 ? 1 : g?.amp ?? 0, side: g?.side ?? 1, sinceFall: g?.sinceFall ?? -1,
      attack: atk, hurt: g?.hurt ?? 0, loose: g?.loose ?? false, flash: !!opts.flash,
    });
    ctx.restore();
    return;
  }

  // Ground contact shadow directly under boots (y = 91) — stays firmly anchored on tile!
  const isRangedVisual = (gear.weapon ?? 'runeblade') === 'bow' || (gear.weapon ?? 'runeblade') === 'bone_bow' || (gear.weapon ?? 'runeblade') === 'longbow' || (gear.weapon ?? 'runeblade') === 'crossbow';
  const isSpearVisual = (gear.weapon ?? 'runeblade') === 'spear' || (gear.weapon ?? 'runeblade') === 'trident' || (gear.weapon ?? 'runeblade') === 'halberd' || (gear.weapon ?? 'runeblade') === 'dragon_lance';
  const isSwordVisual = (gear.weapon ?? 'runeblade') === 'runeblade' || (gear.weapon ?? 'runeblade') === 'sword_curved' || (gear.weapon ?? 'runeblade') === 'greatsword' || (gear.weapon ?? 'runeblade') === 'sword_special';
  const isDaggerVisual = (gear.weapon ?? 'runeblade') === 'dagger' || (gear.weapon ?? 'runeblade') === 'dagger_stiletto' || (gear.weapon ?? 'runeblade') === 'dagger_assassin' || (gear.weapon ?? 'runeblade') === 'dagger_kris';
  const isFistVisual = (gear.weapon ?? 'runeblade') === 'fist_knuckle' || (gear.weapon ?? 'runeblade') === 'fist_claw' || (gear.weapon ?? 'runeblade') === 'fist_cestus' || (gear.weapon ?? 'runeblade') === 'fist_titan';
  const isBluntVisual = (gear.weapon ?? 'runeblade') === 'mace' || (gear.weapon ?? 'runeblade') === 'flail' || (gear.weapon ?? 'runeblade') === 'warhammer' || (gear.weapon ?? 'runeblade') === 'spiked_maul';

  const INK = '#0a0b12';
  const isBareBody = gear.body === null;
  const isBareBoots = gear.boots === null;
  const body = gear.body ?? 'tunic';
  const head = gear.head ?? 'hood';
  const boots = gear.boots ?? 'leather';
  const weapon = gear.weapon ?? 'runeblade';
  const effWeight = gear.weaponWeight ?? defaultVisualWeaponWeight(weapon);
  // Universal rule: >= 8 weight melee (Spears >= 4 weight) => Two-Handed ('2h') Horizontal Chest-Cradle Stance!
  const isHeavy2H = gear.weapon !== null && !isRangedVisual && (
    gear.weaponGrip === '2h' ||
    (gear.weaponGrip === undefined && (isSpearVisual ? effWeight >= 4 : effWeight >= 8))
  );
  // Physical weapon visual scale grows smoothly with BOTH weight and material quality (-3 Bronz .. +3 Yeşimtaşı)!
  const weaponQStep = Math.max(0, (gear.weaponQuality ?? -3) + 3); // 0 (Bronz) .. 6 (Yeşimtaşı)
  const wScale = Math.max(0.84, Math.min(1.48, 0.80 + effWeight * 0.032 + weaponQStep * 0.034));
  const spPhase = opts?.spearThrust?.phase ?? 0;
  const isStaffVisual = weapon === 'staff' || weapon === 'staff_rune' || weapon === 'staff_astral';
  const armed = gear.weapon !== null;
  const skill = opts?.skill && deathP === 0 && stairsP === 0 ? opts.skill : undefined;
  const pose = skill
    ? computeSkillPose(skill.id, skill.age, skill.dx * facing, skill.dy, {
        x: isHeavy2H ? (isSwordVisual ? 40 : isSpearVisual ? 45 : 52) : isDaggerVisual ? 75 : 76,
        y: isHeavy2H ? 66 : 63,
        rot: isHeavy2H ? (isSpearVisual ? 1.44 : isSwordVisual ? 1.18 : 1.38) : (weapon === 'dagger' || weapon === 'dagger_assassin') ? 2.48 : 0,
        heavy: isHeavy2H,
      }, skill.phi ?? 0)
    : null;
  // Yıldırım Yüklemesi: silah elde kalır, boş el kabzadan uca kayar.
  const imbueP = !pose && castP > 0 && opts?.castSpell?.spellId === 'shock_imbue' && armed && !isFistVisual && !isRangedVisual ? castP : 0;
  const cast = !pose && imbueP === 0 && castP > 0 ? computeCastPose(opts?.castSpell?.spellId, castP) : null;
  const sheath = armed && !isFistVisual ? Math.max(0, Math.min(1, opts?.sheath ?? 0)) : 0;

  // Foot-planted 3-phase power curve (-1 = windup coil back, +1 = strike drive forward, 0 = neutral idle)
  const sm = (u: number) => u * u * (3 - 2 * u);
  const eo = (u: number) => 1 - (1 - u) * (1 - u);
  let stanceCoil = 0;
  if (chestP <= 0) {
    if (spPhase > 0) {
      if (spPhase < 0.28) stanceCoil = -sm(spPhase / 0.28);
      else if (spPhase < 0.56) stanceCoil = -1 + 2 * eo((spPhase - 0.28) / 0.28);
      else stanceCoil = 1 - sm((spPhase - 0.56) / 0.44);
    } else if (atk > 0) {
      if (atk < 0.34) stanceCoil = -sm(atk / 0.34);
      else if (atk < 0.66) stanceCoil = -1 + 2 * eo((atk - 0.34) / 0.32);
      else stanceCoil = 1 - sm((atk - 0.66) / 0.34);
    } else if (bowP > 0) {
      stanceCoil = bowP < 0.52 ? -0.55 * sm(bowP / 0.52) : -0.55 * (1 - sm((bowP - 0.52) / 0.48));
    } else if (castP > 0 && !cast && imbueP === 0) {
      if (castP < 0.30) stanceCoil = -0.68 * sm(castP / 0.30);
      else if (castP < 0.64) stanceCoil = -0.68 + 1.68 * eo((castP - 0.30) / 0.34);
      else stanceCoil = 1 - sm((castP - 0.64) / 0.36);
    }
  }

  // Athletic knee-bend center-of-gravity drop & in-place upper-body drive over planted feet!
  const earthSlamDrop = (castP > 0 && castElem === 'earth' && castP >= 0.34 && castP < 0.78)
    ? Math.sin(Math.min(1, (castP - 0.34) / 0.44) * Math.PI) * 5.2
    : 0;
  const deathKneelP = deathP > 0.16 ? eo(Math.min(1, (deathP - 0.16) / 0.34)) : 0;
  const deathCollapseP = deathP > 0.46 ? eo(Math.min(1, (deathP - 0.46) / 0.36)) : 0;
  const stanceDropY = pose ? pose.drop : cast ? cast.drop : deathP > 0
    ? deathKneelP * 11 + deathCollapseP * 5
    : Math.abs(stanceCoil) * (isHeavy2H ? 3.2 : 1.8) + earthSlamDrop;
  const torsoDriveX = pose ? pose.driveX : cast ? cast.drive : deathP > 0
    ? (deathP < 0.18 ? -sm(deathP / 0.18) * 5 : -5 * (1 - deathKneelP) + deathCollapseP * 4)
    : stanceCoil * (isHeavy2H ? 4.4 : 2.8);

  // =========================================================================
  // 2.5D YAW / TURN RIG (torsoYaw: -1..+1, backFacing: true when facing north)
  // =========================================================================
  let torsoYaw = effWalkFrame === 1 ? 0.14 : effWalkFrame === 2 ? -0.10 : 0.06;
  let backFacing = false;
  let lShOffY = 0;
  let rShOffY = 0;
  let lShOffX = 0;
  let rShOffX = 0;

  if (deathP > 0) {
    // 4-Phase 2.5D Death Turn: stagger back (-0.42) -> kneel forward (+0.32) -> collapse side-prone (+0.82)!
    if (deathP < 0.18) {
      const u = sm(deathP / 0.18);
      torsoYaw = -0.44 * u;
      lShOffY = -2.2 * u;
      rShOffY = -1.6 * u;
    } else if (deathP < 0.48) {
      const u = sm((deathP - 0.18) / 0.30);
      torsoYaw = -0.44 + 0.78 * u;
      lShOffY = -2.2 * (1 - u) + 2.5 * u;
      rShOffY = -1.6 * (1 - u) + 3.0 * u;
    } else {
      const u = eo(Math.min(1, (deathP - 0.48) / 0.36));
      torsoYaw = 0.34 + 0.48 * u;
      lShOffY = 2.5 + 1.5 * u;
      rShOffY = 3.0 + 1.5 * u;
    }
  } else if (stairsP > 0) {
    // 2.5D Stairs Descent: smoothly pivot into side profile (0..0.24) then turn back toward stairwell (0.24..1.0)!
    if (stairsP < 0.24) {
      torsoYaw = sm(stairsP / 0.24) * 0.85;
      backFacing = false;
    } else {
      backFacing = true;
      torsoYaw = Math.sin((stairsP - 0.24) * 14) * 0.12;
      lShOffY = effWalkFrame === 1 ? -1.4 : 1.0;
      rShOffY = effWalkFrame === 2 ? -1.4 : 1.0;
    }
  } else if (chestP > 0) {
    const cDir = opts?.chestOpenDir ?? { dx: 1, dy: 0 };
    const turnEnv = chestP < 0.18 ? sm(chestP / 0.18) : chestP < 0.80 ? 1 : 1 - sm((chestP - 0.80) / 0.20);
    if (cDir.dy < 0 && cDir.dx === 0) {
      backFacing = turnEnv > 0.25;
      torsoYaw = 0;
    } else if (cDir.dy > 0 && cDir.dx === 0) {
      backFacing = false;
      torsoYaw = 0;
    } else {
      torsoYaw = 0.70 * turnEnv;
    }
  } else if (bowP > 0) {
    const drawEnv = bowP < 0.52 ? sm(bowP / 0.52) : (1 - sm((bowP - 0.52) / 0.48)) * 0.85;
    torsoYaw = 0.72 * drawEnv;
    rShOffY = -1.2 * drawEnv;
  } else if (spPhase > 0) {
    torsoYaw = stanceCoil * 0.64;
  } else if (atk > 0) {
    if (isFistVisual && isHeavy2H) {
      if (atk < 0.16) torsoYaw = -0.35 * sm(atk / 0.16);
      else if (atk < 0.38) torsoYaw = -0.35 + 0.85 * eo((atk - 0.16) / 0.22);
      else if (atk < 0.64) torsoYaw = 0.50 - 0.85 * sm((atk - 0.38) / 0.12) + 0.98 * eo(Math.max(0, (atk - 0.46) / 0.18));
      else torsoYaw = 0.62 * (1 - sm((atk - 0.64) / 0.36));
    } else if (isHeavy2H && isSwordVisual) {
      torsoYaw = stanceCoil * 0.68;
    } else if (isHeavy2H) {
      torsoYaw = stanceCoil * 0.52;
      if (atk < 0.42) { lShOffY = -3.0 * sm(atk / 0.42); rShOffY = -3.0 * sm(atk / 0.42); }
    } else {
      torsoYaw = stanceCoil * 0.48;
    }
  } else if (castP > 0 && castElem) {
    // Element-specific 2.5D torso rotation & dynamic shoulder lift/drive!
    if (castElem === 'fire') {
      // Coil right shoulder back-up & gather flame -> explode forward with strong yaw drive!
      if (castP < 0.32) {
        const u = sm(castP / 0.32);
        torsoYaw = -0.26 * u;
        rShOffY = -2.4 * u; rShOffX = 1.0 * u;
      } else if (castP < 0.66) {
        const u = eo((castP - 0.32) / 0.34);
        torsoYaw = -0.26 + 0.92 * u;
        rShOffY = -2.4 + 1.4 * u; rShOffX = 1.0 + 2.8 * u;
      } else {
        const u = sm((castP - 0.66) / 0.34);
        torsoYaw = 0.66 * (1 - u);
        rShOffY = -1.0 * (1 - u); rShOffX = 3.8 * (1 - u);
      }
    } else if (castElem === 'water') {
      // Smooth flowing side-turn shaping an ice spear with BOTH hands -> clean lance release!
      if (castP < 0.34) {
        const u = sm(castP / 0.34);
        torsoYaw = -0.44 * u;
        lShOffY = -1.6 * u; rShOffY = -2.4 * u;
      } else if (castP < 0.68) {
        const u = eo((castP - 0.34) / 0.34);
        torsoYaw = -0.44 + 1.08 * u;
        lShOffY = -1.6 * (1 - u); rShOffY = -2.4 + 1.6 * u; rShOffX = 3.5 * u;
      } else {
        const u = sm((castP - 0.68) / 0.32);
        torsoYaw = 0.64 * (1 - u);
        rShOffY = -0.8 * (1 - u); rShOffX = 3.5 * (1 - u);
      }
    } else if (castElem === 'earth') {
      // Heavy two-handed overhead raise (both shoulders lift!) -> grounded slam down!
      if (castP < 0.34) {
        const u = sm(castP / 0.34);
        torsoYaw = -0.22 * u;
        lShOffY = -4.2 * u; rShOffY = -4.2 * u;
      } else if (castP < 0.66) {
        const u = eo((castP - 0.34) / 0.32);
        torsoYaw = -0.22 + 0.58 * u;
        lShOffY = -4.2 + 7.2 * u; rShOffY = -4.2 + 7.2 * u;
      } else {
        const u = sm((castP - 0.66) / 0.34);
        torsoYaw = 0.36 * (1 - u);
        lShOffY = 3.0 * (1 - u); rShOffY = 3.0 * (1 - u);
      }
    } else if (castElem === 'air') {
      // Rapid spiral windup -> wide open twin-palm blast forward!
      if (castP < 0.28) {
        const u = sm(castP / 0.28);
        torsoYaw = -0.58 * u;
        lShOffY = -1.5 * u; rShOffY = -1.5 * u;
      } else if (castP < 0.64) {
        const u = eo((castP - 0.28) / 0.36);
        torsoYaw = -0.58 + 1.24 * u;
        lShOffY = -1.5 + 1.0 * u; rShOffY = -1.5 + 0.5 * u; rShOffX = 3.8 * u;
      } else {
        const u = sm((castP - 0.64) / 0.36);
        torsoYaw = 0.66 * (1 - u);
        rShOffX = 3.8 * (1 - u);
      }
    } else if (castElem === 'light') {
      // Reverent symmetrical skyward raise (both shoulders rise!) -> focused radiant seal!
      if (castP < 0.36) {
        const u = sm(castP / 0.36);
        torsoYaw = 0;
        lShOffY = -4.6 * u; rShOffY = -4.6 * u;
      } else if (castP < 0.70) {
        const u = eo((castP - 0.36) / 0.34);
        torsoYaw = 0.34 * u;
        lShOffY = -4.6 * (1 - u * 0.5); rShOffY = -4.6 + 2.8 * u; rShOffX = 2.5 * u;
      } else {
        const u = sm((castP - 0.70) / 0.30);
        torsoYaw = 0.34 * (1 - u);
        lShOffY = -2.3 * (1 - u); rShOffY = -1.8 * (1 - u); rShOffX = 2.5 * (1 - u);
      }
    } else {
      // Dark (Soul Drain): reach forward & open claws -> yank soul energy BACK into chest!
      if (castP < 0.34) {
        const u = eo(castP / 0.34);
        torsoYaw = 0.62 * u;
        rShOffY = -1.8 * u; rShOffX = 4.0 * u;
      } else if (castP < 0.72) {
        const u = sm((castP - 0.34) / 0.38);
        torsoYaw = 0.62 - 0.96 * u;
        rShOffY = -1.8 + 2.4 * u; rShOffX = 4.0 - 6.0 * u;
      } else {
        const u = sm((castP - 0.72) / 0.28);
        torsoYaw = -0.34 * (1 - u);
        rShOffY = 0.6 * (1 - u); rShOffX = -2.0 * (1 - u);
      }
    }
  } else if (searchP > 0) {
    torsoYaw = Math.sin(searchP * Math.PI * 2) * 0.34;
  }
  if (pose) {
    torsoYaw = pose.yaw; backFacing = pose.back;
    lShOffX = 0; lShOffY = 0; rShOffX = 0; rShOffY = 0;
  } else if (cast) {
    torsoYaw = cast.yaw; backFacing = false;
    lShOffX = 0; lShOffY = cast.lift; rShOffX = Math.max(0, cast.drive) * 0.5; rShOffY = cast.lift;
  } else if (imbueP > 0) {
    torsoYaw = 0.18; backFacing = false;
  }
  if (opts?.yawOverride !== undefined) torsoYaw = Math.max(-1, Math.min(1, opts.yawOverride));
  if (opts?.backFacingOverride !== undefined) backFacing = opts.backFacingOverride;

  const absYaw = Math.abs(torsoYaw);
  const yawTheta = torsoYaw * 1.08;
  // Perspective foreshortening of torso & inner detail parallax shift!
  const torsoScaleX = 1 - absYaw * 0.26;
  const chestShift = backFacing ? 0 : torsoYaw * 10.0;
  const headYaw = backFacing ? 0 : torsoYaw * 0.62;
  const headShift = headYaw * 7.2;
  const headScaleX = 1 - Math.abs(headYaw) * 0.10;
  // 3D Cylindrical shoulder projection + dynamic vertical/forward shoulder animation offsets!
  const shoulderRad = 19.8;
  const lShX = 50 - Math.cos(yawTheta) * shoulderRad + lShOffX;
  const rShX = 50 + Math.cos(yawTheta) * shoulderRad + rShOffX;
  const lShY = 51.5 + br + lShOffY;
  const rShY = 51.5 + br + rShOffY;
  const lShBehind = backFacing || torsoYaw > 0.16;
  const rShBehind = backFacing || torsoYaw < -0.16;

  if (deathP === 0 && air < 0.98) {
    const shRad = (isWalking ? 25 : 28) * (1 - 0.5 * air) + Math.abs(stanceCoil) * 2.5;
    const sh = ctx.createRadialGradient(50, 91, 4, 50, 91, shRad);
    sh.addColorStop(0, `rgba(3, 4, 10, ${(0.72 * (1 - air)).toFixed(2)})`);
    sh.addColorStop(1, 'rgba(3, 4, 10, 0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(50, 91, shRad, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Full-body natural weight transfer for each attack style — strictly pivoting over planted feet!
  const chestLean = chestP > 0 && !backFacing
    ? (chestP < 0.38 ? sm(chestP / 0.38) : chestP < 0.76 ? 1 : 1 - sm((chestP - 0.76) / 0.24)) * 0.08 * ((opts?.chestOpenDir?.dx ?? 1) === 0 ? 0 : 1)
    : 0;
  const leanAngle = pose ? pose.lean : cast ? cast.lean : deathP > 0
    ? (deathP < 0.18 ? -sm(deathP / 0.18) * 0.22 : -0.22 * (1 - deathKneelP) + deathKneelP * 0.28 + deathCollapseP * 0.16)
    : stairsP > 0
      ? (stairsP < 0.24 ? 0.08 * sm(stairsP / 0.24) : 0.10)
      : chestP > 0
        ? chestLean
        : spPhase > 0
          ? stanceCoil * (isHeavy2H ? 0.16 : 0.11)
          : atk > 0
            ? stanceCoil * (isHeavy2H ? 0.19 : (isBluntVisual ? 0.14 : 0.12))
            : bowP > 0
              ? stanceCoil * 0.07
              : castP > 0
                ? (castElem === 'earth' && castP >= 0.34 ? 0.20 * Math.sin(Math.min(1, (castP - 0.34) / 0.56) * Math.PI)
                  : castElem === 'light' && castP < 0.42 ? -0.10 * sm(castP / 0.42)
                  : castElem === 'dark' ? (castP < 0.34 ? 0.16 * eo(castP / 0.34) : -0.14 * Math.sin(Math.min(1, (castP - 0.34) / 0.56) * Math.PI))
                  : stanceCoil * 0.14)
                : (isWalking ? (isHeavy2H ? 0.055 : 0.045) : 0);

  // 1. Cloak helper (drawn BEHIND torso normally, or OVER the back when backFacing === true!)
  const cloakSway = deathP > 0
    ? -deathKneelP * 2 + deathCollapseP * 9
    : (isWalking ? -4 : (stanceCoil > 0.15 ? -stanceCoil * (isHeavy2H ? 8.5 : 5.5) : (stanceCoil < -0.15 ? -stanceCoil * 3.5 : 0))) - torsoYaw * 7.5
    - airLean * 13 + air * Math.sin(t * 2.3) * 2.2;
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
  const drawCloak25D = (overBack: boolean) => {
    if (isBareBody) return;
    const robeStyle = ROBE_ELEMENT_STYLES[gear.bodyElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
    const [ck1, ck2] = body === 'robe' ? [robeStyle.cloakHi, robeStyle.cloakDk] : (cloakMap[body] ?? cloakMap.tunic);
    const ckGrad = ctx.createLinearGradient(50, 42, 50, 86);
    ckGrad.addColorStop(0, ck1);
    ckGrad.addColorStop(1, ck2);
    ctx.save();
    ctx.fillStyle = ckGrad;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.0;
    const leftTop = overBack ? 29 : 50 - (23 - deathCollapseP * 7) * torsoScaleX;
    const rightTop = overBack ? 71 : 50 + (23 - deathCollapseP * 4) * torsoScaleX;
    const sw = overBack ? Math.sin(t * 2.5) * 1.2 : cloakSway;
    const flare = deathCollapseP > 0 ? 1 - deathCollapseP * 0.85 : 1;
    ctx.beginPath();
    ctx.moveTo(leftTop, 46 + br);
    ctx.quadraticCurveTo(leftTop - 6 * flare + sw, 68, leftTop - 4 * flare + sw, 85);
    ctx.quadraticCurveTo(50 + sw * 0.4, 81, rightTop + 3 * flare + sw * 0.3, 85);
    ctx.quadraticCurveTo(rightTop + 6 * flare + sw * 0.2, 68, rightTop, 46 + br);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (overBack) {
      // Subtle vertical cloak fold pleats when viewing hero from behind!
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(41, 52 + br); ctx.quadraticCurveTo(39, 68, 38, 81);
      ctx.moveTo(59, 52 + br); ctx.quadraticCurveTo(61, 68, 62, 81);
      ctx.stroke();
    }
    ctx.restore();
  };
  if (!backFacing) drawCloak25D(false);

  // 2. Planted / Striding Boots (3-frame walk cycle + subtle stance narrowing on 2.5D yaw!)
  const bootPalette: Record<string, { top: string; bot: string; cuff: string; trim: string }> = {
    leather: { top: '#8c5630', bot: '#4a2a14', cuff: '#b87a49', trim: '#e0a943' },
    boots_chain: { top: btMat.mid, bot: btMat.dk, cuff: btMat.hi, trim: '#6e4222' },
    boots_scale: { top: btMat.hi, bot: '#1a4f4d', cuff: '#3bc4b4', trim: btMat.trim },
    steel: { top: btMat.hi, bot: btMat.dk, cuff: btMat.edge, trim: btMat.trim },
    boots_bastion: { top: btMat.edge, bot: btMat.dk, cuff: '#c92a48', trim: '#ffd666' },
    boots_star: { top: '#3c398f', bot: '#18154a', cuff: '#6962d6', trim: '#ffe078' },
    crimson: (() => {
      const rs = ROBE_ELEMENT_STYLES[gear.bootsElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
      return { top: rs.mid, bot: rs.dk, cuff: rs.hi, trim: rs.trim };
    })(),
    rune: { top: '#32294d', bot: '#140f24', cuff: '#60518c', trim: '#8ef5ff' },
    boots_day: { top: '#f5efe0', bot: '#b8a274', cuff: '#ffe078', trim: '#ffae33' },
  };
  const bs = bootPalette[boots] ?? bootPalette.leather;
  const leftOffX = pose && pose.feet.some((v) => v !== 0) ? pose.feet[0] : deathP > 0 ? deathCollapseP * 5 : (effWalkFrame === 1 ? -4 : effWalkFrame === 2 ? 4 : 0);
  const leftOffY = pose && pose.feet.some((v) => v !== 0) ? pose.feet[1] : deathP > 0 ? -deathKneelP * 2 : (effWalkFrame === 1 ? -4.5 : 0);
  const rightOffX = pose && pose.feet.some((v) => v !== 0) ? pose.feet[2] : deathP > 0 ? -deathCollapseP * 4 : (effWalkFrame === 1 ? 4 : effWalkFrame === 2 ? -3 : 0);
  const rightOffY = pose && pose.feet.some((v) => v !== 0) ? pose.feet[3] : deathP > 0 ? 0 : (effWalkFrame === 2 ? -4.5 : 0);
  const bootYawPinch = absYaw * 3.2;

  const drawBoot = (bx: number, by: number, flip: boolean, anklePivot = 0) => {
    ctx.save();
    ctx.translate(bx, by);
    // In-place grounded ankle pivot around planted toe tip at y=90 (sole/toe stays anchored to ground!)
    if (anklePivot !== 0) {
      const toeX = flip ? 17 : 15;
      ctx.translate(toeX, 90);
      ctx.rotate(anklePivot);
      ctx.translate(-toeX, -90);
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.8;
    const bgGrad = ctx.createLinearGradient(0, 74, 0, 91);
    if (isBareBoots) {
      bgGrad.addColorStop(0, '#f2c49b');
      bgGrad.addColorStop(1, '#c48d63');
    } else {
      bgGrad.addColorStop(0, bs.top);
      bgGrad.addColorStop(1, bs.bot);
    }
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
    if (!isBareBoots) {
      ctx.fillStyle = bs.cuff;
      ctx.fillRect(2, 75, 12, 3.5);
      if (!backFacing) {
        ctx.fillStyle = bs.trim;
        ctx.fillRect(6, 81, 4, 3);
      }
    }
    ctx.restore();
  };
  // Grounded rear-foot ankle drive during forward strike (or kneeling foot tuck during death!)
  const rearAnklePivot = deathP > 0
    ? deathKneelP * 0.34
    : (!isWalking && stanceCoil > 0) ? stanceCoil * (isHeavy2H ? 0.13 : 0.08) : 0;
  // Havada bacak adım atmaz: kalçadan sarkar, gidişin gerisinde kalır, yavaşça salınır.
  const hang = pose ? 0 : air;
  const dangle = (hipX: number, rest: number, trail: number, tuck: number, seed: number, draw: () => void): void => {
    if (hang <= 0) { draw(); return; }
    ctx.save();
    ctx.translate(hipX, 73);
    ctx.rotate(hang * (rest + Math.sin(t * 1.9 + seed) * 0.07) + airLean * trail);
    ctx.translate(-hipX, -73 - tuck * hang);
    draw();
    ctx.restore();
  };
  dangle(41, 0.10, 0.78, 3.4, 0, () => drawBoot(31 + leftOffX + bootYawPinch + 2.5 * hang, leftOffY, false, rearAnklePivot));
  if (pose?.kick) {
    // Savrulan bacak: kalçadan çizmeye tek parça, çizme tabanı hedefe dönük.
    const bx = 62 + rightOffX, by = 80 + rightOffY;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(56, 74); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = isBareBody ? '#d9a277' : '#3a3f4e'; ctx.lineWidth = 9;
    ctx.beginPath(); ctx.moveTo(56, 74); ctx.lineTo(bx, by); ctx.stroke();
    ctx.translate(bx, by);
    ctx.rotate(-1.15 * Math.min(1, rightOffX / 24));
    ctx.translate(-62, -80);
    drawBoot(54, 0, true, 0);
    ctx.restore();
  } else {
    dangle(59, -0.03, 0.52, 0, 1.4, () => drawBoot(54 + rightOffX - bootYawPinch - 2.5 * hang, rightOffY, true, 0));
  }

  // Subtle torso/head pivot & weight drive strictly over planted boots!
  ctx.save();
  ctx.translate(50 + torsoDriveX, 76 + stanceDropY);
  ctx.rotate(leanAngle + airLean * 0.20);
  ctx.translate(-50, -76);

  // 3. Body Armor / Robe (or bare skin + simple linen underwear when unarmored!)
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  const drawHeroArmorFinish = (ax: number, ay: number, aw: number, ah: number, q: ItemQuality) => {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(ax + 2, ay + 2, aw - 4, ah - 4, 5);
    ctx.clip();
    if (q <= -3) {
      // Bronz: raw cast hammer pits + oxidized verdigris patina flecks
      ctx.fillStyle = 'rgba(20, 9, 2, 0.36)';
      for (const [px, py, pr] of [[8, 8, 1.8], [26, 11, 1.5], [15, 20, 2.0], [31, 22, 1.6], [10, 26, 1.4]]) {
        ctx.beginPath(); ctx.arc(ax + px, ay + py, pr, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(42, 138, 104, 0.42)';
      ctx.beginPath(); ctx.arc(ax + 7, ay + 15, 2.1, 0, Math.PI * 2); ctx.arc(ax + 32, ay + 9, 1.8, 0, Math.PI * 2); ctx.fill();
    } else if (q === -2) {
      // Demir: rough cross-forged hammer scratches
      ctx.strokeStyle = 'rgba(10, 12, 20, 0.42)'; ctx.lineWidth = 1.4;
      for (const [x1, y1, x2, y2] of [[6, 9, 17, 13], [22, 7, 34, 12], [11, 18, 25, 23], [24, 21, 34, 17]]) {
        ctx.beginPath(); ctx.moveTo(ax + x1, ay + y1); ctx.lineTo(ax + x2, ay + y2); ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(215, 224, 240, 0.24)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(ax + 6, ay + 10.5); ctx.lineTo(ax + 16, ay + 14.5); ctx.stroke();
    } else if (q === -1) {
      // Çelik: smooth diagonal satin-mirror sheen sweep
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.beginPath();
      ctx.moveTo(ax + 14, ay); ctx.lineTo(ax + 24, ay); ctx.lineTo(ax + 10, ay + ah); ctx.lineTo(ax, ay + ah);
      ctx.closePath(); ctx.fill();
    } else if (q === 0) {
      // Mitril: fine wavy Damascus folded-metal ripples
      ctx.strokeStyle = 'rgba(235, 252, 255, 0.34)'; ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        const y0 = ay + 6 + i * 7;
        ctx.beginPath();
        ctx.moveTo(ax, y0);
        ctx.bezierCurveTo(ax + aw * 0.33, y0 - 3, ax + aw * 0.66, y0 + 3, ax + aw, y0 - 1);
        ctx.stroke();
      }
    } else if (q === 1) {
      // Ay Çeliği: etched silver-lilac lunar crescent filigree
      ctx.strokeStyle = 'rgba(248, 230, 255, 0.50)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(ax + aw * 0.5, ay + 13, 8, 0.3, Math.PI - 0.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(ax + aw * 0.5, ay + 20, 11, -Math.PI + 0.5, -0.5); ctx.stroke();
    } else if (q === 2) {
      // Adamantium: diamond crystalline armor lattice
      ctx.strokeStyle = 'rgba(255, 206, 130, 0.38)'; ctx.lineWidth = 1.25;
      for (let d = -ah; d < aw + ah; d += 10) {
        ctx.beginPath(); ctx.moveTo(ax + d, ay); ctx.lineTo(ax + d + ah, ay + ah); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(ax + d + ah, ay); ctx.lineTo(ax + d, ay + ah); ctx.stroke();
      }
    } else {
      // Yeşimtaşı: chiseled polygonal gem facets + golden mineral vein
      ctx.fillStyle = 'rgba(220, 255, 238, 0.26)';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + aw * 0.62, ay); ctx.lineTo(ax + aw * 0.35, ay + ah * 0.58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(4, 58, 36, 0.28)';
      ctx.beginPath(); ctx.moveTo(ax + aw, ay + ah * 0.25); ctx.lineTo(ax + aw, ay + ah); ctx.lineTo(ax + aw * 0.42, ay + ah); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 238, 155, 0.68)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(ax + 4, ay + ah - 6); ctx.lineTo(ax + 16, ay + 16); ctx.lineTo(ax + 29, ay + 12); ctx.lineTo(ax + aw - 4, ay + 4); ctx.stroke();
    }
    ctx.restore();
  };

  const robeStyleBody = ROBE_ELEMENT_STYLES[gear.bodyElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;

  // Seamless 2.5D anatomical shoulder cap anchored dynamically to projected (lShX, rShX) AND vertical shoulder lift/tilt!
  const drawShoulderCap = (side: 'left' | 'right') => {
    const isL = side === 'left';
    const shX = isL ? lShX : rShX;
    const shOffY = isL ? lShOffY : rShOffY;
    const isBehind = isL ? lShBehind : rShBehind;
    const capScale = isBehind ? 0.88 : 1.0 + absYaw * 0.05;
    // Pauldron/shoulder organically tilts upward when arm lifts overhead, downward on heavy slam!
    const capTilt = (isL ? 1 : -1) * Math.max(-0.34, Math.min(0.28, -shOffY * 0.075));
    ctx.save();
    ctx.translate(shX, 50 + br + shOffY);
    ctx.rotate(capTilt);
    ctx.scale(capScale, 1);
    ctx.translate(-(isL ? 30 : 70), -(50 + br));
    ctx.strokeStyle = INK;
    if (isBareBody) {
      // Seamless bare shoulder blend (NO ball/circle!) bridging torso skin smoothly into upper arm.
      const gSkin = ctx.createLinearGradient(0, 44 + br, 0, 62 + br);
      gSkin.addColorStop(0, isBehind ? '#dfb086' : '#f4c8a0');
      gSkin.addColorStop(1, isBehind ? '#be8960' : '#d9a277');
      ctx.fillStyle = gSkin;
      ctx.beginPath();
      if (isL) {
        ctx.moveTo(37, 45.8 + br);
        ctx.quadraticCurveTo(30.5, 45.8 + br, 27.6, 50.8 + br);
        ctx.lineTo(27.6, 56.2 + br);
        ctx.quadraticCurveTo(31.5, 57.5 + br, 36.5, 56.5 + br);
      } else {
        ctx.moveTo(63, 45.8 + br);
        ctx.quadraticCurveTo(69.5, 45.8 + br, 72.4, 50.8 + br);
        ctx.lineTo(72.4, 56.2 + br);
        ctx.quadraticCurveTo(68.5, 57.5 + br, 63.5, 56.5 + br);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
      ctx.beginPath();
      if (isL) {
        ctx.moveTo(36, 44.5 + br);
        ctx.quadraticCurveTo(29.8, 45.0 + br, 27.2, 50.5 + br);
      } else {
        ctx.moveTo(64, 44.5 + br);
        ctx.quadraticCurveTo(70.2, 45.0 + br, 72.8, 50.5 + br);
      }
      ctx.stroke();
    } else if (body === 'body_chain') {
      ctx.lineWidth = 3.2;
      fillGradRect(ctx, isL ? 24 : 63, 43.5 + br, 13, 12.5, bMat.hi, bMat.mid, 4.5); ctx.stroke();
    } else if (body === 'body_scale') {
      ctx.lineWidth = 3.2;
      fillGradRect(ctx, isL ? 23.5 : 63.5, 43.5 + br, 13, 12.5, bMat.edge, bMat.mid, 4.5); ctx.stroke();
      ctx.fillStyle = '#25877d'; ctx.fillRect(isL ? 25.5 : 65.5, 51 + br, 9, 2.8);
    } else if (body === 'body_bastion') {
      ctx.lineWidth = 3.5;
      fillGradRect(ctx, isL ? 20 : 64, 41 + br, 16, 16, bMat.edge, bMat.dk, 4.5); ctx.stroke();
      ctx.fillStyle = '#ffd666'; ctx.fillRect(isL ? 22 : 66, 43 + br, 12, 2.8);
    } else if (body === 'plate') {
      ctx.lineWidth = 3.4;
      fillGradRect(ctx, isL ? 23 : 63, 42.5 + br, 14, 14, bMat.hi, bMat.dk, 5); ctx.stroke();
    } else if (body === 'body_star') {
      ctx.lineWidth = 3.2;
      fillGradRect(ctx, isL ? 25 : 63, 44 + br, 12, 12, '#5e57cc', '#221d66', 4.5); ctx.stroke();
    } else if (body === 'robe') {
      ctx.lineWidth = 3.2;
      fillGradRect(ctx, isL ? 25 : 63, 44 + br, 12, 12, robeStyleBody.hi, robeStyleBody.mid, 4.5); ctx.stroke();
    } else if (body === 'shadow') {
      ctx.lineWidth = 3.4;
      fillGradRect(ctx, isL ? 24 : 63, 43.5 + br, 13, 13, '#52407a', '#1b142e', 4.5); ctx.stroke();
    } else if (body === 'body_day') {
      ctx.lineWidth = 3.4;
      fillGradRect(ctx, isL ? 23 : 63, 42.5 + br, 14, 14, '#ffe585', '#b88224', 5); ctx.stroke();
    } else {
      ctx.lineWidth = 3.2;
      fillGradRect(ctx, isL ? 25.5 : 63, 44 + br, 11.5, 11.5, '#8c5a32', '#523219', 4); ctx.stroke();
    }
    ctx.restore();
  };

  // 3. 2.5D Perspective-Foreshortened Torso (with inner chest-detail parallax shift & clean back-view!)
  const drawTorso25D = () => {
    ctx.save();
    ctx.translate(50, 60 + br);
    ctx.scale(torsoScaleX, 1);
    ctx.translate(-50, -(60 + br));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;
    const cs = chestShift;

    if (isBareBody) {
      ctx.lineWidth = 4.2;
      fillGradRect(ctx, 32, 44 + br, 36, 33, '#f5caa2', '#cc956a', 9);
      ctx.stroke();
      if (backFacing) {
        // Subtle spine & shoulder-blade shading when viewed from behind!
        ctx.strokeStyle = 'rgba(148, 92, 54, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(50, 48 + br); ctx.lineTo(50, 63 + br);
        ctx.moveTo(41, 51 + br); ctx.quadraticCurveTo(45, 55 + br, 47, 52 + br);
        ctx.moveTo(59, 51 + br); ctx.quadraticCurveTo(55, 55 + br, 53, 52 + br);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.beginPath(); ctx.roundRect(33, 45 + br, 34, 21, 7); ctx.clip();
        ctx.strokeStyle = 'rgba(148, 92, 54, 0.52)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(39 + cs, 53 + br); ctx.quadraticCurveTo(44 + cs, 56 + br, 49 + cs, 54 + br);
        ctx.moveTo(51 + cs, 54 + br); ctx.quadraticCurveTo(56 + cs, 56 + br, 61 + cs, 53 + br);
        ctx.stroke();
        ctx.fillStyle = 'rgba(148, 92, 54, 0.55)';
        ctx.beginPath(); ctx.arc(50 + cs, 61 + br, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3.4;
      const undGrad = ctx.createLinearGradient(50, 65 + br, 50, 78 + br);
      undGrad.addColorStop(0, '#f2ebd9');
      undGrad.addColorStop(1, '#bfb398');
      ctx.fillStyle = undGrad;
      ctx.beginPath();
      ctx.moveTo(32, 65 + br); ctx.lineTo(68, 65 + br); ctx.lineTo(68, 76 + br);
      ctx.lineTo(54, 76 + br); ctx.lineTo(50, 79 + br); ctx.lineTo(46, 76 + br);
      ctx.lineTo(32, 76 + br); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#d9ceb4';
      ctx.fillRect(34, 66.5 + br, 32, 3);
    } else if (body === 'body_chain') {
      fillGradRect(ctx, 30, 44 + br, 40, 33, bMat.hi, bMat.dk, 8);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(31, 45 + br, 38, 31, 7); ctx.clip();
      ctx.fillStyle = bMat.dk;
      for (let row = 0; row < 4; row++) {
        for (let col = -1; col < 6; col++) {
          ctx.fillRect(35 + col * 6 + (row % 2) * 3 + cs * 0.5, 48 + row * 5 + br, 3, 2);
        }
      }
      ctx.fillStyle = '#5c361a'; ctx.fillRect(30, 66 + br, 40, 6);
      if (!backFacing) { ctx.fillStyle = bMat.trim; ctx.fillRect(46 + cs, 65 + br, 8, 8); }
      ctx.restore();
      drawHeroArmorFinish(30, 44 + br, 40, 24, gear.bodyQuality ?? -1);
    } else if (body === 'body_scale') {
      fillGradRect(ctx, 30, 44 + br, 40, 33, bMat.hi, bMat.dk, 8);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(31, 45 + br, 38, 31, 7); ctx.clip();
      ctx.strokeStyle = bMat.dk; ctx.lineWidth = 1.8;
      for (let row = 0; row < 3; row++) {
        for (let col = -1; col < 5; col++) {
          const sx = 36 + col * 8 + (row % 2) * 4 + cs * 0.5;
          const sy = 49 + row * 6 + br;
          ctx.fillStyle = row === 0 ? bMat.edge : bMat.mid;
          ctx.beginPath(); ctx.arc(sx, sy, 4.2, 0, Math.PI); ctx.fill(); ctx.stroke();
        }
      }
      ctx.fillStyle = '#25877d'; ctx.fillRect(30, 66 + br, 40, 6);
      ctx.fillStyle = '#5ef2df'; ctx.fillRect(31, 66 + br, 38, 1.8);
      if (!backFacing) { ctx.fillStyle = bMat.trim; ctx.fillRect(46 + cs, 65 + br, 8, 8); }
      ctx.restore();
      drawHeroArmorFinish(30, 44 + br, 40, 24, gear.bodyQuality ?? -1);
    } else if (body === 'body_bastion') {
      fillGradRect(ctx, 28, 43 + br, 44, 35, bMat.hi, bMat.dk, 7);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(29, 44 + br, 42, 33, 6); ctx.clip();
      ctx.fillStyle = bMat.edge; ctx.fillRect(33, 46 + br, 34, 4.5);
      ctx.fillStyle = bMat.dk; ctx.fillRect(33, 56 + br, 34, 3);
      if (!backFacing) {
        ctx.fillStyle = '#a81c38'; ctx.fillRect(43 + cs, 50 + br, 14, 27);
        ctx.fillStyle = '#ffd666';
        ctx.beginPath();
        ctx.moveTo(50 + cs, 51 + br); ctx.lineTo(56 + cs, 55 + br); ctx.lineTo(54 + cs, 62 + br); ctx.lineTo(50 + cs, 65 + br); ctx.lineTo(46 + cs, 62 + br); ctx.lineTo(44 + cs, 55 + br);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#3b1520'; ctx.fillRect(28, 67 + br, 44, 6.5);
      if (!backFacing) { ctx.fillStyle = '#ffd666'; ctx.fillRect(45 + cs, 66 + br, 10, 8.5); }
      ctx.restore();
      drawHeroArmorFinish(28, 43 + br, 44, 26, gear.bodyQuality ?? -1);
    } else if (body === 'plate') {
      fillGradRect(ctx, 30, 44 + br, 40, 33, bMat.hi, bMat.dk, 8);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(31, 45 + br, 38, 31, 7); ctx.clip();
      ctx.fillStyle = bMat.edge; ctx.fillRect(35, 47 + br, 30, 4);
      if (!backFacing) {
        ctx.fillStyle = bMat.trim;
        ctx.beginPath();
        ctx.moveTo(50 + cs, 50 + br); ctx.lineTo(56 + cs, 56 + br); ctx.lineTo(50 + cs, 62 + br); ctx.lineTo(44 + cs, 56 + br);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#2d4e8a'; ctx.fillRect(30, 68 + br, 40, 6);
      if (!backFacing) { ctx.fillStyle = bMat.trim; ctx.fillRect(46 + cs, 67 + br, 8, 8); }
      ctx.restore();
      drawHeroArmorFinish(30, 44 + br, 40, 24, gear.bodyQuality ?? -1);
    } else if (body === 'body_star') {
      const sg = ctx.createLinearGradient(50, 44, 50, 82);
      sg.addColorStop(0, '#433ca8'); sg.addColorStop(0.6, '#221d66'); sg.addColorStop(1, '#110d3b');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(30, 45 + br); ctx.lineTo(70, 45 + br);
      ctx.lineTo(74, 81); ctx.lineTo(26, 81);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.beginPath(); ctx.moveTo(31, 46 + br); ctx.lineTo(69, 46 + br); ctx.lineTo(73, 80); ctx.lineTo(27, 80); ctx.closePath(); ctx.clip();
      ctx.fillStyle = '#ffe078'; ctx.fillRect(28, 66 + br, 44, 4.5);
      if (!backFacing) {
        ctx.beginPath(); ctx.arc(50 + cs, 56 + br, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#221d66'; ctx.beginPath(); ctx.arc(52 + cs, 55 + br, 3.3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#fff5bd';
      ctx.fillRect(38 + cs * 0.6, 52 + br, 2.5, 2.5); ctx.fillRect(60 + cs * 0.6, 58 + br, 2.5, 2.5);
      ctx.fillRect(41 + cs * 0.6, 74 + br, 2.5, 2.5); ctx.fillRect(58 + cs * 0.6, 73 + br, 2.5, 2.5);
      ctx.restore();
    } else if (body === 'robe') {
      const rs = robeStyleBody;
      const rg = ctx.createLinearGradient(50, 44, 50, 82);
      rg.addColorStop(0, rs.hi); rg.addColorStop(1, rs.dk);
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(31, 45 + br); ctx.lineTo(69, 45 + br);
      ctx.lineTo(73, 81); ctx.lineTo(27, 81);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      if (!backFacing) {
        ctx.save();
        ctx.beginPath(); ctx.moveTo(32, 46 + br); ctx.lineTo(68, 46 + br); ctx.lineTo(72, 80); ctx.lineTo(28, 80); ctx.closePath(); ctx.clip();
        ctx.fillStyle = rs.trim; ctx.fillRect(45 + cs, 46 + br, 10, 34);
        ctx.fillStyle = rs.stoleDk; ctx.fillRect(47.5 + cs, 48 + br, 5, 30);
        ctx.fillStyle = rs.gem; ctx.beginPath(); ctx.arc(50 + cs, 55 + br, 3.8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (body === 'shadow') {
      fillGradRect(ctx, 30, 44 + br, 40, 33, '#3c2e5c', '#140e24', 8);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(31, 45 + br, 38, 31, 7); ctx.clip();
      ctx.fillStyle = '#5c4987'; ctx.fillRect(34, 47 + br, 32, 6);
      if (!backFacing) {
        ctx.fillStyle = '#a8e8ff';
        ctx.beginPath();
        ctx.moveTo(50 + cs, 52 + br); ctx.lineTo(55 + cs, 58 + br); ctx.lineTo(50 + cs, 64 + br); ctx.lineTo(45 + cs, 58 + br);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#120d1f'; ctx.fillRect(30, 67 + br, 40, 6);
      if (!backFacing) { ctx.fillStyle = '#8ef5ff'; ctx.fillRect(47 + cs, 68 + br, 6, 4); }
      ctx.restore();
    } else if (body === 'body_day') {
      fillGradRect(ctx, 30, 44 + br, 40, 34, '#fffaf0', '#ccb991', 8);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(31, 45 + br, 38, 32, 7); ctx.clip();
      ctx.fillStyle = '#f2be54';
      ctx.fillRect(33, 45 + br, 34, 5);
      ctx.fillRect(30, 67 + br, 40, 5);
      if (!backFacing) {
        ctx.fillStyle = '#ff9e2c';
        ctx.beginPath(); ctx.arc(50 + cs, 57 + br, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff5bd';
        ctx.beginPath(); ctx.arc(50 + cs, 57 + br, 2.8, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    } else {
      fillGradRect(ctx, 31, 44 + br, 38, 33, '#478f75', '#224a3e', 8);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(32, 45 + br, 36, 31, 7); ctx.clip();
      ctx.strokeStyle = '#6e4120'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(35 + cs * 0.6, 46 + br); ctx.lineTo(64 + cs * 0.6, 72 + br); ctx.stroke();
      ctx.fillStyle = '#3b2415'; ctx.fillRect(30, 66 + br, 40, 6);
      if (!backFacing) { ctx.fillStyle = '#f2be54'; ctx.fillRect(46 + cs, 65 + br, 8, 8); }
      ctx.restore();
    }
    ctx.restore();
  };

  // 4. 2.5D Directional Head & Headgear (smooth parallax turn with headShift + full back-of-head silhouettes!)
  const drawHead25D = () => {
    ctx.save();
    ctx.translate(50, 29 + br);
    ctx.scale(headScaleX, 1);
    ctx.translate(-50, -(29 + br));
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.2;

    if (backFacing) {
      // Complete back-of-head silhouettes for all 9 headgear types + bare hair!
      if (head === 'helm_chain') {
        fillGradRect(ctx, 33, 15 + br, 34, 29, hMat.mid, hMat.dk, 12); ctx.stroke();
        ctx.fillStyle = hMat.hi;
        ctx.beginPath(); ctx.arc(50, 23 + br, 17, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = hMat.dk;
        for (let row = 0; row < 3; row++) for (let col = 0; col < 5; col++) ctx.fillRect(36 + col * 6, 27 + row * 5 + br, 3, 2);
      } else if (head === 'helm_scale') {
        fillGradRect(ctx, 33, 14 + br, 34, 29, hMat.hi, hMat.dk, 12); ctx.stroke();
        ctx.fillStyle = '#33c4b3';
        ctx.beginPath(); ctx.roundRect(45.5, 6 + br, 9, 24, 4); ctx.fill(); ctx.stroke();
      } else if (head === 'helm_bastion') {
        ctx.fillStyle = hMat.edge;
        ctx.beginPath(); ctx.moveTo(33, 21 + br); ctx.quadraticCurveTo(21, 16 + br, 23, 5 + br); ctx.quadraticCurveTo(28, 12 + br, 36, 15 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(67, 21 + br); ctx.quadraticCurveTo(79, 16 + br, 77, 5 + br); ctx.quadraticCurveTo(72, 12 + br, 64, 15 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        fillGradRect(ctx, 31, 12 + br, 38, 32, hMat.mid, hMat.dk, 9); ctx.stroke();
        ctx.fillStyle = '#ffd666'; ctx.fillRect(34, 14 + br, 32, 4);
      } else if (head === 'helm') {
        fillGradRect(ctx, 32, 13 + br, 36, 31, hMat.hi, hMat.dk, 13); ctx.stroke();
        ctx.fillStyle = '#d9384e';
        ctx.beginPath(); ctx.roundRect(46, 5 + br, 8, 22, 4); ctx.fill(); ctx.stroke();
      } else if (head === 'wizard') {
        // Bald back-of-head skin under wizard hat!
        fillGradRect(ctx, 36, 23 + br, 28, 21, '#edc095', '#b8825a', 9); ctx.stroke();
        fillGradRect(ctx, 20, 21 + br, 60, 9, '#3d3799', '#1b1752', 5); ctx.stroke();
        const wg = ctx.createLinearGradient(50, 2, 50, 24); wg.addColorStop(0, '#6a62de'); wg.addColorStop(1, '#231e66');
        ctx.fillStyle = wg;
        ctx.beginPath(); ctx.moveTo(32, 23 + br); ctx.quadraticCurveTo(44, 2 + br, 64, 4 + br); ctx.quadraticCurveTo(59, 13 + br, 68, 23 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffe078'; ctx.fillRect(35, 19 + br, 30, 4);
      } else if (head === 'head_robe') {
        const rs = ROBE_ELEMENT_STYLES[gear.headElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
        const hg = ctx.createRadialGradient(50, 22 + br, 4, 50, 29 + br, 23);
        hg.addColorStop(0, rs.hi); hg.addColorStop(1, rs.dk);
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(50, 8 + br); ctx.quadraticCurveTo(73, 14 + br, 70, 44 + br); ctx.quadraticCurveTo(50, 49 + br, 30, 44 + br); ctx.quadraticCurveTo(27, 14 + br, 50, 8 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = rs.trim; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(50, 12 + br); ctx.lineTo(50, 44 + br); ctx.stroke();
      } else if (head === 'crown') {
        fillGradRect(ctx, 34, 18 + br, 32, 26, '#362854', '#120c21', 10); ctx.stroke();
        ctx.fillStyle = '#b7c7e8'; ctx.fillRect(35, 15 + br, 30, 6); ctx.strokeRect(35, 15 + br, 30, 6);
      } else if (head === 'head_day') {
        // Bald back-of-head skin under Gündüz Tacı!
        fillGradRect(ctx, 35, 20 + br, 30, 24, '#f2c49b', '#b8825a', 10); ctx.stroke();
        ctx.fillStyle = '#ffe078'; ctx.fillRect(33, 16 + br, 34, 6); ctx.strokeRect(33, 16 + br, 34, 6);
      } else if (gear.head === null) {
        // Bald hero back-of-head: smooth skin cranium + ears + crown highlight (no sudden hair!)
        ctx.fillStyle = '#d9a479';
        ctx.beginPath(); ctx.arc(34.5, 31 + br, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(65.5, 31 + br, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        fillGradRect(ctx, 35, 18 + br, 30, 26, '#f5caa2', '#bf8a60', 12); ctx.stroke();
        ctx.fillStyle = 'rgba(255, 236, 214, 0.45)';
        ctx.beginPath(); ctx.ellipse(46, 23.5 + br, 6, 2.6, -0.2, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#c99369'; ctx.fillRect(43, 41 + br, 14, 4);
      } else {
        const hg = ctx.createRadialGradient(50, 22 + br, 4, 50, 29 + br, 23);
        hg.addColorStop(0, '#41a894'); hg.addColorStop(1, '#18423d');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(50, 8 + br); ctx.quadraticCurveTo(73, 14 + br, 70, 44 + br); ctx.quadraticCurveTo(50, 49 + br, 30, 44 + br); ctx.quadraticCurveTo(27, 14 + br, 50, 8 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(10,12,20,0.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(50, 12 + br); ctx.lineTo(50, 44 + br); ctx.stroke();
      }
      ctx.restore();
      return;
    }

    const gaze = (searchP > 0 ? Math.sin(searchP * Math.PI * 2) * 3.5 : 1.6) + headShift;
    const fSh = headShift * 0.72;
    if (head === 'helm_chain') {
      fillGradRect(ctx, 33, 15 + br, 34, 29, hMat.mid, hMat.dk, 12); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(34, 16 + br, 32, 27, 11); ctx.clip();
      fillGradRect(ctx, 36 + fSh, 25 + br, 28, 17, '#f5caa2', '#c99369', 7); ctx.stroke();
      ctx.fillStyle = hMat.hi;
      ctx.beginPath(); ctx.arc(50, 23 + br, 17, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hMat.hi; ctx.fillRect(48 + gaze * 0.65, 22 + br, 4.5, 13); ctx.strokeRect(48 + gaze * 0.65, 22 + br, 4.5, 13);
      ctx.fillStyle = '#181a26';
      ctx.fillRect(41 + gaze, 29 + br, 3.8, 4.2); ctx.fillRect(55 + gaze, 29 + br, 3.8, 4.2);
      ctx.restore();
    } else if (head === 'helm_scale') {
      ctx.fillStyle = '#33c4b3';
      ctx.beginPath();
      ctx.moveTo(42 - fSh * 0.4, 16 + br); ctx.quadraticCurveTo(32 - fSh * 0.6, 3 + br, 22 - fSh * 0.7, 13 + br);
      ctx.quadraticCurveTo(34 - fSh * 0.4, 12 + br, 54, 15 + br);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      fillGradRect(ctx, 33, 14 + br, 34, 29, hMat.hi, hMat.dk, 12); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(34, 15 + br, 32, 27, 11); ctx.clip();
      ctx.fillStyle = '#141926';
      ctx.beginPath();
      ctx.moveTo(39 + fSh, 25 + br); ctx.lineTo(61 + fSh, 25 + br);
      ctx.lineTo(58 + fSh, 40 + br); ctx.lineTo(42 + fSh, 40 + br);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f5caa2';
      ctx.fillRect(42 + fSh, 27 + br, 16, 12);
      ctx.fillStyle = '#16202e';
      ctx.fillRect(43 + gaze, 29.5 + br, 3.8, 4); ctx.fillRect(53 + gaze, 29.5 + br, 3.8, 4);
      ctx.fillStyle = hMat.trim; ctx.fillRect(34, 22 + br, 32, 3.2);
      ctx.fillStyle = '#33c4b3'; ctx.fillRect(47 + fSh * 0.6, 15 + br, 6, 6);
      ctx.restore();
    } else if (head === 'helm_bastion') {
      ctx.fillStyle = hMat.edge;
      ctx.beginPath(); ctx.moveTo(33, 21 + br); ctx.quadraticCurveTo(21, 16 + br, 23, 5 + br); ctx.quadraticCurveTo(28, 12 + br, 36, 15 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(67, 21 + br); ctx.quadraticCurveTo(79, 16 + br, 77, 5 + br); ctx.quadraticCurveTo(72, 12 + br, 64, 15 + br); ctx.closePath(); ctx.fill(); ctx.stroke();
      fillGradRect(ctx, 31, 12 + br, 38, 32, hMat.edge, hMat.dk, 9); ctx.stroke();
      ctx.fillStyle = '#ffd666';
      ctx.fillRect(34, 13 + br, 32, 4.5);
      ctx.fillRect(38, 9 + br, 6, 5); ctx.fillRect(47, 8 + br, 6, 6); ctx.fillRect(56, 9 + br, 6, 5);
      ctx.save(); ctx.beginPath(); ctx.roundRect(32, 13 + br, 36, 30, 8); ctx.clip();
      ctx.fillStyle = '#0d0e17';
      ctx.fillRect(36 + fSh, 25 + br, 28, 6.5);
      ctx.fillRect(46 + fSh, 31 + br, 8, 9);
      ctx.fillStyle = '#ff5773';
      ctx.fillRect(41 + gaze, 26.8 + br, 5, 3); ctx.fillRect(54 + gaze, 26.8 + br, 5, 3);
      ctx.fillStyle = hMat.hi;
      ctx.fillRect(48 + fSh, 32 + br, 1.8, 7); ctx.fillRect(51.5 + fSh, 32 + br, 1.8, 7);
      ctx.restore();
    } else if (head === 'helm') {
      ctx.fillStyle = '#d9384e';
      ctx.beginPath(); ctx.moveTo(44 - fSh * 0.4, 14 + br); ctx.quadraticCurveTo(50 - fSh * 0.6, 2 + br, 56 - fSh * 0.4, 14 + br); ctx.closePath();
      ctx.fill(); ctx.stroke();
      fillGradRect(ctx, 32, 13 + br, 36, 31, hMat.hi, hMat.dk, 13);
      ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(33, 14 + br, 34, 29, 12); ctx.clip();
      ctx.fillStyle = hMat.edge; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.ellipse(44 + fSh * 0.4, 19 + br, 7, 3, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#101420';
      ctx.fillRect(38 + fSh, 27 + br, 26, 5.5); ctx.fillRect(48.5 + fSh, 27 + br, 5, 13);
      ctx.fillStyle = '#ffd666';
      ctx.fillRect(42 + gaze, 28.5 + br, 4, 2.5); ctx.fillRect(55 + gaze, 28.5 + br, 4, 2.5);
      ctx.fillStyle = hMat.trim; ctx.fillRect(49 + fSh, 14 + br, 3, 12);
      ctx.restore();
    } else if (head === 'wizard') {
      fillGradRect(ctx, 36, 23 + br, 28, 21, '#f5caa2', '#c99369', 9); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(37, 24 + br, 26, 19, 8); ctx.clip();
      ctx.fillStyle = '#181a26';
      ctx.fillRect(42 + gaze, 31 + br, 3.8, 4.5); ctx.fillRect(54.2 + gaze, 31 + br, 3.8, 4.5);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(43 + gaze, 31.5 + br, 1.5, 1.5); ctx.fillRect(55.2 + gaze, 31.5 + br, 1.5, 1.5);
      ctx.restore();
      fillGradRect(ctx, 20, 21 + br, 60, 9, '#3d3799', '#1b1752', 5); ctx.stroke();
      const wg = ctx.createLinearGradient(50, 2, 50, 24);
      wg.addColorStop(0, '#6a62de'); wg.addColorStop(1, '#231e66');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(32, 23 + br); ctx.quadraticCurveTo(44, 2 + br, 64 - fSh * 0.6, 4 + br);
      ctx.quadraticCurveTo(59, 13 + br, 68, 23 + br); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffe078'; ctx.fillRect(35, 19 + br, 30, 4);
      ctx.fillStyle = '#fff5bd'; ctx.fillRect(46 + fSh * 0.4, 11 + br, 3, 3); ctx.fillRect(55 + fSh * 0.4, 8 + br, 2.5, 2.5);
    } else if (head === 'head_robe') {
      const rs = ROBE_ELEMENT_STYLES[gear.headElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
      const hg = ctx.createRadialGradient(46 + fSh * 0.3, 22 + br, 4, 50, 29 + br, 23);
      hg.addColorStop(0, rs.hi); hg.addColorStop(1, rs.dk);
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(50, 8 + br); ctx.quadraticCurveTo(73, 14 + br, 70, 44 + br);
      ctx.quadraticCurveTo(50, 49 + br, 30, 44 + br); ctx.quadraticCurveTo(27, 14 + br, 50, 8 + br);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = rs.trim; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(50 + fSh * 0.4, 26 + br, 15, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(50, 30 + br, 18, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#180d14'; ctx.beginPath(); ctx.ellipse(51 + fSh, 31 + br, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f5caa2'; ctx.beginPath(); ctx.ellipse(51 + fSh, 35 + br, 10, 6.5, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = rs.gem;
      ctx.fillRect(42 + gaze, 29 + br, 4.5, 3); ctx.fillRect(53.5 + gaze, 29 + br, 4.5, 3);
      ctx.restore();
    } else if (head === 'crown') {
      fillGradRect(ctx, 34, 18 + br, 32, 26, '#362854', '#120c21', 10); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(35, 19 + br, 30, 24, 9); ctx.clip();
      ctx.fillStyle = '#090612'; ctx.beginPath(); ctx.roundRect(39 + fSh, 26 + br, 24, 14, 5); ctx.fill();
      ctx.fillStyle = '#8ef5ff';
      ctx.fillRect(41 + gaze, 31 + br, 5, 3); ctx.fillRect(54 + gaze, 31 + br, 5, 3);
      ctx.restore();
      ctx.fillStyle = '#b7c7e8';
      ctx.beginPath();
      ctx.moveTo(35, 21 + br); ctx.lineTo(34, 10 + br); ctx.lineTo(43, 16 + br);
      ctx.lineTo(50, 7 + br); ctx.lineTo(57, 16 + br); ctx.lineTo(66, 10 + br); ctx.lineTo(65, 21 + br);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6be4ff'; ctx.beginPath(); ctx.arc(50 + fSh * 0.6, 15 + br, 2.8, 0, Math.PI * 2); ctx.fill();
    } else if (head === 'head_day') {
      fillGradRect(ctx, 35, 20 + br, 30, 24, '#f5caa2', '#c99369', 10); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(36, 21 + br, 28, 22, 9); ctx.clip();
      ctx.fillStyle = '#181a26';
      ctx.fillRect(42 + gaze, 30 + br, 3.8, 4.5); ctx.fillRect(54.2 + gaze, 30 + br, 3.8, 4.5);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(43 + gaze, 30.5 + br, 1.5, 1.5); ctx.fillRect(55.2 + gaze, 30.5 + br, 1.5, 1.5);
      ctx.restore();
      ctx.fillStyle = '#ffe078';
      ctx.beginPath();
      ctx.moveTo(31, 24 + br); ctx.lineTo(26, 10 + br); ctx.lineTo(39, 17 + br);
      ctx.lineTo(50, 4 + br); ctx.lineTo(61, 17 + br); ctx.lineTo(74, 10 + br); ctx.lineTo(69, 24 + br);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fffaf0'; ctx.fillRect(34, 19 + br, 32, 4.5);
      ctx.fillStyle = '#ff9e2c'; ctx.beginPath(); ctx.arc(50 + fSh * 0.5, 14 + br, 3.6, 0, Math.PI * 2); ctx.fill();
    } else if (gear.head === null) {
      fillGradRect(ctx, 35, 18 + br, 30, 26, '#f5caa2', '#c99369', 11); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.roundRect(36, 19 + br, 28, 24, 10); ctx.clip();
      ctx.fillStyle = '#3b2b24';
      ctx.beginPath(); ctx.arc(50 - fSh * 0.4, 21 + br, 16.5, Math.PI, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#181a26';
      ctx.fillRect(42 + gaze, 30 + br, 3.8, 4.5); ctx.fillRect(54.2 + gaze, 30 + br, 3.8, 4.5);
      ctx.restore();
    } else {
      const hg = ctx.createRadialGradient(46 + fSh * 0.3, 22 + br, 4, 50, 29 + br, 23);
      hg.addColorStop(0, '#41a894'); hg.addColorStop(1, '#18423d');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.moveTo(50, 8 + br); ctx.quadraticCurveTo(73, 14 + br, 70, 44 + br);
      ctx.quadraticCurveTo(50, 49 + br, 30, 44 + br); ctx.quadraticCurveTo(27, 14 + br, 50, 8 + br);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.arc(50, 30 + br, 18, 0, Math.PI * 2); ctx.clip();
      ctx.fillStyle = '#141724'; ctx.beginPath(); ctx.ellipse(51 + fSh, 31 + br, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8ba92'; ctx.beginPath(); ctx.ellipse(51 + fSh, 35 + br, 10, 6.5, 0, 0, Math.PI); ctx.fill();
      ctx.fillStyle = '#8ef5ff';
      ctx.fillRect(42 + gaze, 29 + br, 4.5, 3); ctx.fillRect(53.5 + gaze, 29 + br, 4.5, 3);
      ctx.restore();
    }
    ctx.restore();
  };

  // Helper to commit the center body stack (Torso + Back Cloak if backFacing + Head) between Back Arms and Front Arms!
  const drawBodyAndHead25D = () => {
    drawTorso25D();
    if (backFacing) drawCloak25D(true);
    drawHead25D();
  };

  // 5 & 6. Modular Articulated Arms, Hands & Equipment System (arms tucked seamlessly UNDER shoulder caps!)
  const isMetalArmor = body === 'plate' || body === 'body_chain' || body === 'body_scale' || body === 'body_bastion';
  const sleeveFill = isBareBody ? '#edc095'
    : isMetalArmor ? bMat.mid
    : body === 'body_day' ? '#efe4c8'
    : body === 'robe' ? robeStyleBody.mid
    : body === 'body_star' ? '#2c2975'
    : body === 'shadow' ? '#2c2247'
    : '#3a7561';
  const sleeveHi = isBareBody ? '#ffe0bf'
    : isMetalArmor ? bMat.hi
    : body === 'body_day' ? '#fffaf0'
    : body === 'robe' ? robeStyleBody.hi
    : body === 'body_star' ? '#5e57cc'
    : body === 'shadow' ? '#554480'
    : '#5da68d';
  const gloveFill = isBareBody ? '#f2c49a'
    : isMetalArmor ? bMat.dk
    : body === 'body_day' ? '#d9b56c'
    : body === 'robe' ? robeStyleBody.glove
    : body === 'body_star' ? '#211c59'
    : body === 'shadow' ? '#1c1530'
    : '#6e4528';
  const gloveHi = isBareBody ? '#ffe2c4'
    : isMetalArmor ? bMat.edge
    : body === 'body_day' ? '#fff4c4'
    : body === 'robe' ? robeStyleBody.trim
    : '#b8946e';
  const cuffCol = isBareBody ? undefined
    : isMetalArmor ? bMat.trim
    : body === 'body_day' ? '#f2be54'
    : body === 'robe' ? robeStyleBody.trim
    : body === 'body_star' ? '#ffe078'
    : body === 'shadow' ? '#6be4ff'
    : '#4a2b16';
  const armThick = isMetalArmor ? 6.8 : 6.0;

  // Silahın kendisi (tutma noktası x=82): elde, belde ya da sırtta aynı çizim kullanılır.
  const isStiletto = weapon === 'dagger_stiletto';
  const imbueU = imbueP > 0 ? sm(Math.max(0, Math.min(1, (imbueP - 0.20) / 0.42))) : 1;
  const drawWeaponShape = (daggerStreak = 0) => {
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
        ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(72, 46 + br, 20, 6, 2); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
        ctx.beginPath(); ctx.moveTo(88, 34 + br); ctx.quadraticCurveTo(95, 49 + br, 88, 64 + br); ctx.stroke();
        ctx.strokeStyle = wMat.mid; ctx.lineWidth = 3.4;
        ctx.beginPath(); ctx.moveTo(88, 34 + br); ctx.quadraticCurveTo(95, 49 + br, 88, 64 + br); ctx.stroke();
        ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(88, 34 + br); ctx.lineTo(80, 49 + br); ctx.lineTo(88, 64 + br); ctx.stroke();
      } else {
        const rad = weapon === 'longbow' ? 24 : 21;
        ctx.strokeStyle = INK; ctx.lineWidth = weapon === 'longbow' ? 8.0 : 7.2;
        ctx.beginPath(); ctx.arc(70, 48 + br, rad, -1.12, 1.12); ctx.stroke();
        ctx.strokeStyle = weapon === 'bone_bow' ? '#ebe2c8' : wMat.hilt;
        ctx.lineWidth = weapon === 'longbow' ? 4.6 : 4.0;
        ctx.beginPath(); ctx.arc(70, 48 + br, rad, -1.12, 1.12); ctx.stroke();
        ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(79, 48 + br - (rad - 2)); ctx.lineTo(79, 48 + br + (rad - 2)); ctx.stroke();
        ctx.fillStyle = wMat.trim; ctx.fillRect(88, 44 + br, 4, 8);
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
      // Visible 1H sword leather grip + pommel under the hero's glove!
      ctx.fillStyle = wMat.hilt; ctx.beginPath(); ctx.roundRect(79.8, 64 + br, 4.4, 10, 1.5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = wMat.trim; ctx.beginPath(); ctx.arc(82, 75 + br, 3.0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    // Extend hilt slightly on 2H swords so both gauntlets sit cleanly on a true two-handed grip!
    if (isHeavy2H && !isRangedVisual && isSwordVisual) {
      ctx.strokeStyle = INK; ctx.lineWidth = 3.2 / Math.sqrt(wScale);
      ctx.fillStyle = wMat.hilt;
      ctx.beginPath(); ctx.roundRect(79.5, 64 + br, 5, 16, 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = wMat.trim;
      ctx.beginPath(); ctx.arc(82, 81 + br, 3.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    if (!isRangedVisual) drawWeaponAura();
  };
  /** Silahın üstünü izleyen iz: kaplama rengi, Yıldırım Yüklemesi kıvılcımı, Kutsal Aydınlık parıltısı. */
  const drawWeaponAura = () => {
    const gy = isHeavy2H ? (isSwordVisual ? 60 : 44) : 58;
    const top = isDaggerVisual ? 26 : isStaffVisual ? 16 : 14;
    const at = (u: number) => gy + (top - gy) * u + br;
    if (gear.weaponOil) drawOilAura(ctx, gear.weaponOil, at, t, !!gear.oilOut);
    if (gear.overflow && isStaffVisual) drawOverflowAura(ctx, 82, 17 + br, t);
    if (gear.weaponCoat) {
      const col = COAT_COLORS[gear.weaponCoat];
      ctx.save();
      ctx.lineCap = 'round';
      ctx.globalAlpha *= 0.72 + 0.18 * Math.sin(t * 5);
      ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(85.5, at(0.05)); ctx.quadraticCurveTo(88.5, at(0.5), 84, at(0.96)); ctx.stroke();
      for (let i = 0; i < 2; i++) {
        const u = (t * 0.7 + i * 0.5) % 1;
        ctx.globalAlpha = Math.sin(u * Math.PI) * 0.8;
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(86 + Math.sin(t * 6 + i * 3) * 2.4, at(0.2 + u * 0.8), 1.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    }
    if (opts?.electricWeapon || imbueP > 0) {
      ctx.save();
      ctx.lineJoin = 'round';
      for (let i = 0; i < 3; i++) {
        const u0 = i / 3, u1 = Math.min(imbueU, (i + 1) / 3 + 0.05);
        if (u1 <= u0) continue;
        const j = (k: number) => Math.sin(t * 34 + i * 2.7 + k * 4.1) * 5;
        ctx.beginPath();
        ctx.moveTo(82 + j(0), at(u0)); ctx.lineTo(82 + j(1), at(u0 + (u1 - u0) * 0.35));
        ctx.lineTo(82 + j(2), at(u0 + (u1 - u0) * 0.68)); ctx.lineTo(82 + j(3) * 0.6, at(u1));
        ctx.strokeStyle = 'rgba(94, 230, 255, 0.85)'; ctx.lineWidth = 2.6; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.0; ctx.stroke();
      }
      ctx.restore();
    }
    if (opts?.radiantWeapon) {
      const gPulse = 0.6 + 0.4 * Math.sin(t * 6);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = `rgba(255, 226, 122, ${(0.34 * gPulse).toFixed(2)})`; ctx.lineWidth = 11;
      ctx.beginPath(); ctx.moveTo(82, at(0.05)); ctx.lineTo(82, at(0.95)); ctx.stroke();
      ctx.strokeStyle = `rgba(255, 250, 206, ${(0.75 * gPulse).toFixed(2)})`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(82, at(0.05)); ctx.lineTo(82, at(0.95)); ctx.stroke();
      ctx.restore();
    }
  };

  // Kılıf yeri: tek el silahlar sol belde uç aşağı, iki elliler, mızrak, asa ve yay sırtta.
  const sheathOnBack = isHeavy2H || isSpearVisual || isRangedVisual || isStaffVisual;
  const sheathAt = sheathOnBack
    ? (isRangedVisual ? { x: 42, y: 58, rot: -0.42, sc: 0.90 }
      : isSpearVisual || isStaffVisual ? { x: 53, y: 58, rot: 0.50, sc: 0.94 }
      : isSwordVisual ? { x: 69, y: 36, rot: Math.PI + 0.66, sc: 0.92 }
      : { x: 56, y: 56, rot: 0.56, sc: 0.90 })
    : { x: 37, y: 69, rot: Math.PI + 0.60, sc: 0.80 };
  const drawSheathed = () => {
    ctx.save();
    ctx.translate(sheathAt.x, sheathAt.y + br);
    ctx.rotate(sheathAt.rot);
    ctx.scale(wScale * sheathAt.sc, wScale * sheathAt.sc);
    ctx.translate(-82, -((isHeavy2H ? (isSwordVisual ? 64 : 55) : 62) + br));
    drawWeaponShape(0);
    ctx.restore();
  };
  const drawBodyWithSheath = () => {
    const show = armed && !isFistVisual;
    if (show && sheathOnBack) drawSheathed();
    drawBodyAndHead25D();
    if (show && !sheathOnBack) drawSheathed();
  };
  /** Yumruk silahı elden çıkmaz; büyüde de eklemlerin üstünde görünür. */
  const drawKnuckles = (hx: number, hy: number) => {
    if (!armed || !isFistVisual) return;
    ctx.save();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.fillStyle = wMat.hi;
    ctx.beginPath(); ctx.roundRect(hx - 1.5, hy - 6, 6, 11, 2.4); ctx.fill(); ctx.stroke();
    ctx.restore();
  };

  if (deathP > 0) {
    // 4-Phase 2.5D Hero Death Arm & Shoulder Choreography:
    // 0.00..0.18 Stagger back (arms fling out in shock)
    // 0.18..0.48 Drop to knees (left hand clutches wound, right hand loosens & drops weapon)
    // 0.48..1.00 Collapse onto stone (both arms go limp in true 2.5D Z-order)
    let lHx = 28, lHy = 64 + br, lOpen = true, lAng = Math.PI * 0.72, lBend: 1 | -1 = -1;
    let rHx = 72, rHy = 62 + br, rOpen = !weapon, rAng = 0.25, rBend: 1 | -1 = 1;
    if (deathP < 0.18) {
      const u = sm(deathP / 0.18);
      lHx = 28 - u * 9; lHy = 64 + br - u * 13; lOpen = true; lAng = Math.PI * 0.88 + u * 0.25; lBend = -1;
      rHx = 72 + u * 9; rHy = 62 + br - u * 12; rOpen = !weapon; rAng = -0.35 * u; rBend = 1;
    } else if (deathP < 0.48) {
      const u = sm((deathP - 0.18) / 0.30);
      lHx = 19 + u * 31; lHy = 51 + br + u * 9; lOpen = true; lAng = 0.35; lBend = 1;
      rHx = 81 - u * 8; rHy = 50 + br + u * 23; rOpen = deathP > 0.32 || !weapon; rAng = 1.15 * u; rBend = 1;
    } else {
      const u = eo(Math.min(1, (deathP - 0.48) / 0.38));
      lHx = 50 + u * 18; lHy = 60 + br + u * 14; lOpen = true; lAng = 0.65; lBend = 1;
      rHx = 73 - u * 11; rHy = 73 + br + u * 8; rOpen = true; rAng = 1.35; rBend = 1;
    }
    const drawDeathLeft = () => {
      drawArticulatedArm(ctx, lShX, lShY, lHx, lHy, lBend, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.92, cuffColor: cuffCol, shadeBack: lShBehind, palmOpen: lOpen, handAngle: lAng, maxBend: 3.0,
      });
      drawShoulderCap('left');
    };
    const drawDeathRight = () => {
      drawArticulatedArm(ctx, rShX, rShY, rHx, rHy, rBend, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, shadeBack: rShBehind, palmOpen: rOpen, handAngle: rAng, maxBend: 3.0,
      });
      drawShoulderCap('right');
    };
    if (lShBehind) drawDeathLeft();
    if (rShBehind) drawDeathRight();
    drawBodyAndHead25D();
    if (!lShBehind) drawDeathLeft();
    if (!rShBehind) drawDeathRight();
  } else if (stairsP > 0) {
    // 2.5D Stairs Descent Arm Choreography:
    // 0.00..0.24 Turn smoothly into side profile toward stairwell
    // 0.24..1.00 Back-facing rhythmic counterbalance walk stepping downward
    if (stairsP < 0.24) {
      const u = sm(stairsP / 0.24);
      const lHx = 30 + u * 22;
      const lHy = 66 + br;
      const rHx = 70 - u * 7;
      const rHy = 66 + br - u * 2;
      // Far left arm tucked behind turning torso
      drawArticulatedArm(ctx, lShX, lShY, lHx, lHy, 1, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.90, cuffColor: cuffCol, shadeBack: true, maxBend: 2.2,
      });
      drawShoulderCap('left');
      drawBodyAndHead25D();
      // Near right arm tucked calmly at hip
      drawArticulatedArm(ctx, rShX, rShY, rHx, rHy, 1, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, maxBend: 2.4,
      });
      drawShoulderCap('right');
    } else {
      // Back-facing walk: arms swing visibly along the flanks as hero steps down into stairwell!
      const swing = Math.sin((stairsP - 0.24) * 16);
      const lHx = 20 - swing * 2.5;
      const lHy = 66 + br + swing * 5.0;
      const rHx = 80 + swing * 2.5;
      const rHy = 66 + br - swing * 5.0;
      drawArticulatedArm(ctx, lShX, lShY, lHx, lHy, -1, 12, 12, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: true, maxBend: 2.6,
      });
      drawShoulderCap('left');
      drawArticulatedArm(ctx, rShX, rShY, rHx, rHy, 1, 12, 12, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: true, maxBend: 2.6,
      });
      drawShoulderCap('right');
      drawBodyAndHead25D();
    }
  } else if (bowP > 0) {
    // Dedicated 2.5D Side-Turned Archer Animation:
    // Far shoulder (lShX, behind torso!) extends cleanly from behind chest to brace the bow riser;
    // Near shoulder (rShX, in front of torso!) bends in front to draw the bowstring & shared arrow back to cheek!
    const isCrossbow = weapon === 'crossbow';
    const isLongbow = weapon === 'longbow';
    const isBoneBow = weapon === 'bone_bow';
    const bowY = 51 + br;
    const draw = bowP < 0.52 ? sm(bowP / 0.52) : Math.max(0, 1 - (bowP - 0.52) / 0.12);
    const followT = bowP >= 0.52 ? Math.min(1, (bowP - 0.52) / 0.48) : 0;
    const stringTwang = bowP >= 0.52 ? Math.sin(followT * Math.PI * 6) * (1 - followT) * 5.2 : 0;
    const recoilX = bowP >= 0.52 ? -Math.sin(Math.min(1, followT * 2.2) * Math.PI) * 3.0 : 0;

    if (isCrossbow) {
      const stockX = 64 + recoilX;
      // 1. Far supporting arm tucked BEHIND turned torso!
      drawArticulatedArm(ctx, lShX, lShY, stockX + 10, bowY + 3, 1, 18, 20, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.92, cuffColor: cuffCol, shadeBack: true, maxBend: 2.4,
      });
      drawShoulderCap('left');
      // 2. Turned 2.5D torso & head!
      drawBodyAndHead25D();
      // 3. Crossbow + bolt + near trigger arm in front!
      const limbFlex = draw * 3.5;
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.moveTo(stockX + 17 - limbFlex, bowY - 17); ctx.quadraticCurveTo(stockX + 25, bowY, stockX + 17 - limbFlex, bowY + 17); ctx.stroke();
      ctx.strokeStyle = wMat.mid; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.moveTo(stockX + 17 - limbFlex, bowY - 17); ctx.quadraticCurveTo(stockX + 25, bowY, stockX + 17 - limbFlex, bowY + 17); ctx.stroke();
      const nockX = bowP < 0.52 ? stockX + 4 : stockX + 17 + stringTwang;
      ctx.strokeStyle = '#eef4ff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(stockX + 17 - limbFlex, bowY - 17); ctx.lineTo(nockX, bowY); ctx.lineTo(stockX + 17 - limbFlex, bowY + 17); ctx.stroke();
      ctx.fillStyle = wMat.hilt; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.roundRect(stockX - 6, bowY - 3, 28, 6.2, 2.2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = wMat.trim; ctx.fillRect(stockX + 14, bowY - 3.5, 4, 7);
      if (bowP < 0.52) {
        ctx.save();
        ctx.translate(nockX + 13, bowY - 1.2);
        drawArrowGraphic(ctx, 27, gear.weaponQuality ?? -1, true);
        ctx.restore();
      }
      ctx.restore();
      drawArticulatedArm(ctx, rShX, rShY, stockX - 2, bowY + 3, 1, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, maxBend: 2.2,
      });
      drawShoulderCap('right');
    } else {
      const bowGripX = 84 + recoilX * 0.6;
      const limbTopX = bowGripX - 10 - draw * 3.8;
      const limbTopY = bowY - (isLongbow ? 22 : 19.5);
      const limbBotX = bowGripX - 10 - draw * 3.8;
      const limbBotY = bowY + (isLongbow ? 22 : 19.5);
      const restStringX = limbTopX;
      const pullX = bowP < 0.52
        ? restStringX - draw * 22
        : restStringX + stringTwang;
      const drawHandX = bowP < 0.52
        ? pullX
        : Math.max(46, 54 - Math.sin(Math.min(1, followT * 1.9) * Math.PI) * 6 + followT * 12);
      const drawHandY = bowP < 0.52
        ? bowY
        : bowY + 1 + followT * 9;

      // 1. Far bow-bracing arm emerging from BEHIND the side-turned torso (ZERO chest crossing!)
      drawArticulatedArm(ctx, lShX, lShY, bowGripX - 1, bowY + 1, 1, 18, 20, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.90, cuffColor: cuffCol, shadeBack: true, handAngle: 0, maxBend: 1.8,
      });
      drawShoulderCap('left');

      // 2. Side-turned 2.5D torso & head aimed right at target!
      drawBodyAndHead25D();

      // 3. Curved bow stave + string + shared arrow graphic in front!
      const bowCol = isBoneBow ? '#ebe2c8' : wMat.hilt;
      const bowHi = isBoneBow ? '#ffffff' : wMat.hiltHi;
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = isLongbow ? 8.2 : 7.4;
      ctx.beginPath(); ctx.moveTo(limbTopX, limbTopY); ctx.quadraticCurveTo(bowGripX + 9, bowY, limbBotX, limbBotY); ctx.stroke();
      ctx.strokeStyle = bowCol; ctx.lineWidth = isLongbow ? 4.6 : 4.0;
      ctx.beginPath(); ctx.moveTo(limbTopX, limbTopY); ctx.quadraticCurveTo(bowGripX + 9, bowY, limbBotX, limbBotY); ctx.stroke();
      ctx.strokeStyle = bowHi; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(limbTopX + 1.5, limbTopY + 3); ctx.quadraticCurveTo(bowGripX + 7.5, bowY, limbBotX + 1.5, limbBotY - 3); ctx.stroke();
      ctx.fillStyle = wMat.hi; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(limbTopX, limbTopY, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(limbBotX, limbBotY, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = wMat.trim; ctx.fillRect(bowGripX - 2, bowY - 4.5, 4.5, 9);

      ctx.strokeStyle = '#eef4ff'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(limbTopX, limbTopY); ctx.lineTo(pullX, bowY); ctx.lineTo(limbBotX, limbBotY); ctx.stroke();

      if (bowP < 0.52) {
        const arrLen = isLongbow ? 44 : 38;
        ctx.save();
        ctx.translate(pullX + arrLen * 0.48, bowY);
        drawArrowGraphic(ctx, arrLen, gear.weaponQuality ?? -1, false);
        ctx.restore();
      }
      ctx.restore();

      // 4. Near drawing arm in front pulling the string cleanly back along arrow line!
      drawArticulatedArm(ctx, rShX, rShY, drawHandX, drawHandY, 1, 13, 14, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.96, cuffColor: cuffCol, handAngle: 0, maxBend: 2.8,
      });
      drawShoulderCap('right');
    }
  } else if (pose?.sheathed) {
    // Tekme ve atılış: silah kılıfta, eller dengede.
    const lH = pose.lHand ?? [30, 64];
    const rH = pose.rHand ?? [72, 62];
    const drawL = () => {
      drawArticulatedArm(ctx, lShX, lShY, lH[0], lH[1] + br, lH[0] > lShX ? 1 : -1, 14, 14, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: lShBehind, handAngle: Math.atan2(lH[1] - 51, lH[0] - 30), maxBend: 2.6,
      });
      drawShoulderCap('left'); drawKnuckles(lH[0], lH[1] + br);
    };
    const drawR = () => {
      drawArticulatedArm(ctx, rShX, rShY, rH[0], rH[1] + br, 1, 14, 14, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, shadeBack: rShBehind, handAngle: Math.atan2(rH[1] - 51, rH[0] - 70), maxBend: 2.6,
      });
      drawShoulderCap('right'); drawKnuckles(rH[0], rH[1] + br);
    };
    if (lShBehind) drawL();
    if (rShBehind) drawR();
    drawBodyWithSheath();
    if (!lShBehind) drawL();
    if (!rShBehind) drawR();
  } else if (castP > 0 && castElem && imbueP === 0) {
    // 6 Bespoke 2.5D Shoulder-Driven Elemental Spellcast Choreographies!
    // Each element has distinct Gather -> Release -> Recover hand & shoulder motion + matching conjuration.
    const smC = (u: number) => u * u * (3 - 2 * u);
    const eoC = (u: number) => 1 - (1 - u) * (1 - u);
    const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

    let lHx = 30, lHy = 64 + br, lBend: 1 | -1 = -1, lOpen = true, lAng = Math.PI * 0.78;
    let rHx = 72, rHy = 60 + br, rBend: 1 | -1 = 1, rOpen = true, rAng = 0;
    let chargeGlow = 0;
    let vfxX = 78, vfxY = 48 + br;
    let slamPulse = 0;

    if (cast) {
      lHx = cast.lHx; lHy = cast.lHy + br; rHx = cast.rHx; rHy = cast.rHy + br;
      lOpen = cast.open; rOpen = cast.open;
      lBend = lHx > 44 ? 1 : -1; rBend = 1;
      lAng = Math.atan2(cast.lHy - 52, cast.lHx - 30); rAng = Math.atan2(cast.rHy - 52, cast.rHx - 70);
      chargeGlow = cast.glow; vfxX = cast.vx; vfxY = cast.vy + br;
    } else if (castElem === 'fire') {
      // FIRE: Right palm draws back-up outside right hip cupping a clear flame orb (left arm steadies) -> explodes forward!
      if (castP < 0.32) {
        const u = smC(castP / 0.32);
        lHx = lerp(32, 46, u); lHy = lerp(63, 58, u) + br; lBend = 1; lAng = -0.05;
        rHx = lerp(68, 76, u); rHy = lerp(60, 40, u) + br; rBend = 1; rAng = -0.65;
        chargeGlow = u;
      } else if (castP < 0.66) {
        const u = eoC((castP - 0.32) / 0.34);
        lHx = lerp(46, 22, u); lHy = lerp(58, 63, u) + br; lBend = -1; lAng = Math.PI * 0.85;
        rHx = lerp(76, 87, u); rHy = lerp(40, 47, u) + br; rBend = 1; rAng = -0.10;
        chargeGlow = 1 - u * 0.20;
      } else {
        const u = smC((castP - 0.66) / 0.34);
        lHx = lerp(22, 30, u); lHy = lerp(63, 65, u) + br; lBend = -1; lAng = Math.PI * 0.80;
        rHx = lerp(87, 72, u); rHy = lerp(47, 60, u) + br; rBend = 1; rAng = lerp(-0.10, 0.25, u);
        chargeGlow = Math.max(0, 0.80 * (1 - u * 1.45));
      }
      vfxX = rHx + (castP < 0.32 ? 2 : 7); vfxY = rHy - (castP < 0.32 ? 5 : 2);
    } else if (castElem === 'water') {
      // WATER: Graceful opposing-arc martial gather (left palm high-left, right palm low-right framing ice arc!) -> forward lance thrust!
      if (castP < 0.34) {
        const u = smC(castP / 0.34);
        lHx = lerp(32, 24, u); lHy = lerp(62, 38, u) + br; lBend = -1; lAng = -0.55;
        rHx = lerp(68, 78, u); rHy = lerp(60, 56, u) + br; rBend = 1; rAng = -0.30;
        chargeGlow = u;
        vfxX = lerp(66, 78, u); vfxY = lerp(54, 44, u) + br;
      } else if (castP < 0.68) {
        const u = eoC((castP - 0.34) / 0.34);
        lHx = lerp(24, 24, u); lHy = lerp(38, 64, u) + br; lBend = -1; lAng = Math.PI * 0.82;
        rHx = lerp(78, 86, u); rHy = lerp(56, 44, u) + br; rBend = 1; rAng = -0.10;
        chargeGlow = 1 - u * 0.16;
        vfxX = rHx + 7; vfxY = rHy - 1;
      } else {
        const u = smC((castP - 0.68) / 0.32);
        lHx = lerp(24, 30, u); lHy = lerp(64, 65, u) + br; lBend = -1; lAng = Math.PI * 0.80;
        rHx = lerp(86, 72, u); rHy = lerp(44, 60, u) + br; rBend = 1; rAng = lerp(-0.10, 0.25, u);
        chargeGlow = Math.max(0, 0.84 * (1 - u * 1.45));
        vfxX = rHx + 7; vfxY = rHy - 1;
      }
    } else if (castElem === 'earth') {
      // EARTH: BOTH shoulders lift high & BOTH closed fists raise WIDE outside head (zero face/hat overlap!) -> SLAM DOWN!
      lOpen = false; rOpen = false;
      if (castP < 0.34) {
        const u = smC(castP / 0.34);
        lHx = lerp(32, 20, u); lHy = lerp(62, 24, u) + br; lBend = -1; lAng = -Math.PI * 0.62;
        rHx = lerp(68, 80, u); rHy = lerp(62, 24, u) + br; rBend = 1; rAng = -Math.PI * 0.38;
        chargeGlow = u;
        vfxX = 50; vfxY = lerp(32, 13, u) + br;
      } else if (castP < 0.66) {
        const u = eoC((castP - 0.34) / 0.32);
        lHx = lerp(20, 48, u); lHy = lerp(24, 74, u) + br; lBend = -1; lAng = Math.PI * 0.42;
        rHx = lerp(80, 74, u); rHy = lerp(24, 75, u) + br; rBend = 1; rAng = Math.PI * 0.48;
        chargeGlow = 1;
        slamPulse = u;
        vfxX = 64; vfxY = lerp(22, 81, u) + br;
      } else {
        const u = smC((castP - 0.66) / 0.34);
        lHx = lerp(48, 30, u); lHy = lerp(74, 65, u) + br; lBend = -1; lAng = Math.PI * 0.65;
        rHx = lerp(74, 72, u); rHy = lerp(75, 60, u) + br; rBend = 1; rAng = 0.28;
        chargeGlow = Math.max(0, 1 - u * 1.5);
        slamPulse = Math.max(0, 1 - u * 1.4);
        vfxX = 64; vfxY = 81 + br;
      }
    } else if (castElem === 'air') {
      // AIR: Wide martial wind-coil (left palm low-back, right palm swept back-side) -> explosive twin open-palm gale push!
      if (castP < 0.28) {
        const u = smC(castP / 0.28);
        lHx = lerp(32, 22, u); lHy = lerp(62, 50, u) + br; lBend = -1; lAng = Math.PI * 0.85;
        rHx = lerp(68, 60, u); rHy = lerp(62, 57, u) + br; rBend = 1; rAng = -0.35;
        chargeGlow = u;
        vfxX = 72; vfxY = 50 + br;
      } else if (castP < 0.64) {
        const u = eoC((castP - 0.28) / 0.36);
        lHx = lerp(22, 74, u); lHy = lerp(50, 56, u) + br; lBend = 1; lAng = 0.08;
        rHx = lerp(60, 86, u); rHy = lerp(57, 44, u) + br; rBend = 1; rAng = -0.14;
        chargeGlow = 1 - u * 0.15;
        vfxX = rHx + 6; vfxY = (lHy + rHy) * 0.5;
      } else {
        const u = smC((castP - 0.64) / 0.36);
        lHx = lerp(74, 30, u); lHy = lerp(56, 65, u) + br; lBend = -1; lAng = Math.PI * 0.78;
        rHx = lerp(86, 72, u); rHy = lerp(44, 60, u) + br; rBend = 1; rAng = 0.20;
        chargeGlow = Math.max(0, 0.85 * (1 - u * 1.45));
        vfxX = rHx + 5; vfxY = rHy;
      }
    } else if (castElem === 'light') {
      // LIGHT: Majestic WIDE skyward V-invocation (both shoulders & open palms flanking high outside head!) -> right palm sweeps sealing!
      if (castP < 0.36) {
        const u = smC(castP / 0.36);
        lHx = lerp(32, 18, u); lHy = lerp(62, 27, u) + br; lBend = -1; lAng = -Math.PI * 0.64;
        rHx = lerp(68, 82, u); rHy = lerp(62, 27, u) + br; rBend = 1; rAng = -Math.PI * 0.36;
        chargeGlow = u;
        vfxX = 50; vfxY = lerp(22, 11, u) + br;
      } else if (castP < 0.70) {
        const u = eoC((castP - 0.36) / 0.34);
        lHx = lerp(18, 24, u); lHy = lerp(27, 42, u) + br; lBend = -1; lAng = -Math.PI * 0.62;
        rHx = lerp(82, 84, u); rHy = lerp(27, 48, u) + br; rBend = 1; rAng = -0.08;
        chargeGlow = 1 - u * 0.12;
        vfxX = lerp(50, rHx + 7, u); vfxY = lerp(11, rHy - 2, u);
      } else {
        const u = smC((castP - 0.70) / 0.30);
        lHx = lerp(24, 30, u); lHy = lerp(42, 65, u) + br; lBend = -1; lAng = Math.PI * 0.75;
        rHx = lerp(84, 72, u); rHy = lerp(48, 60, u) + br; rBend = 1; rAng = 0.22;
        chargeGlow = Math.max(0, 0.88 * (1 - u * 1.45));
        vfxX = rHx + 6; vfxY = rHy - 2;
      }
    } else {
      // DARK (Soul Drain): Reach forward with open shadow claw -> YANK fist & shoulder sharply back into chest!
      if (castP < 0.34) {
        const u = eoC(castP / 0.34);
        lHx = lerp(32, 22, u); lHy = lerp(62, 63, u) + br; lBend = -1; lAng = Math.PI * 0.82; lOpen = true;
        rHx = lerp(68, 83, u); rHy = lerp(60, 44, u) + br; rBend = 1; rAng = -0.14; rOpen = true;
        chargeGlow = u;
      } else if (castP < 0.72) {
        const u = smC((castP - 0.34) / 0.38);
        lHx = lerp(22, 34, u); lHy = lerp(63, 58, u) + br; lBend = -1; lAng = 0.45; lOpen = true;
        rHx = lerp(83, 58, u); rHy = lerp(44, 54, u) + br; rBend = 1; rAng = Math.PI * 0.82; rOpen = u < 0.25;
        chargeGlow = 1 - u * 0.20;
      } else {
        const u = smC((castP - 0.72) / 0.28);
        lHx = lerp(34, 30, u); lHy = lerp(58, 65, u) + br; lBend = -1; lAng = Math.PI * 0.78; lOpen = true;
        rHx = lerp(58, 72, u); rHy = lerp(54, 60, u) + br; rBend = 1; rAng = 0.20; rOpen = false;
        chargeGlow = Math.max(0, 0.80 * (1 - u * 1.5));
      }
      vfxX = rHx + (castP < 0.36 ? 5 : 4); vfxY = rHy - 1;
    }

    const drawOffCast = () => {
      drawArticulatedArm(ctx, lShX, lShY, lHx, lHy, lBend, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: lShBehind, palmOpen: lOpen, handAngle: lAng, maxBend: 3.0,
      });
      drawShoulderCap('left');
    };
    const drawLeadCast = () => {
      drawArticulatedArm(ctx, rShX, rShY, rHx, rHy, rBend, 14, 14, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, shadeBack: rShBehind, palmOpen: rOpen, handAngle: rAng, maxBend: 3.2,
      });
      drawShoulderCap('right');
    };

    if (lShBehind) drawOffCast();
    if (rShBehind) drawLeadCast();
    drawBodyWithSheath();
    if (!lShBehind) drawOffCast();
    if (!rShBehind) drawLeadCast();
    drawKnuckles(lHx, lHy); drawKnuckles(rHx, rHy);

    // Element-specific conjuration aligned precisely to each choreography!
    if (chargeGlow > 0.04) {
      const eCols: Record<MagicElement, [string, string]> = {
        fire:  ['#fff4b8', '#ff6a26'],
        water: ['#eefcff', '#48caff'],
        earth: ['#f0d69e', '#997142'],
        air:   ['#eafff6', '#72ebcb'],
        electric: ['#ffffff', '#52d6ff'],
        light: ['#fffce0', '#ffd452'],
        dark:  ['#e8ccff', '#8f44eb'],
      };
      const [cCore, cOuter] = eCols[castElem];
      ctx.save();
      ctx.globalAlpha *= Math.min(1, chargeGlow);
      if (castElem === 'fire') {
        const stretch = castP >= 0.32 && castP < 0.68 ? 1.35 : 0.95;
        for (let fi = -1; fi <= 1; fi++) {
          const fh = (12 + (fi === 0 ? 9 : 3)) * chargeGlow * stretch;
          const sway = Math.sin(t * 22 + fi * 2.1) * 2.0;
          ctx.fillStyle = cOuter;
          ctx.beginPath();
          ctx.moveTo(vfxX + fi * 3.4 - 4.0, vfxY + 4);
          ctx.quadraticCurveTo(vfxX + fi * 3.4 + sway + (stretch > 1 ? 5 : 0), vfxY - fh * 0.85, vfxX + fi * 3.4 + 4.0, vfxY + 4);
          ctx.closePath(); ctx.fill();
        }
        ctx.fillStyle = cCore;
        ctx.beginPath(); ctx.arc(vfxX, vfxY, 5.2 * chargeGlow, 0, Math.PI * 2); ctx.fill();
      } else if (castElem === 'water') {
        const len = (castP >= 0.34 ? 20 : 14) * chargeGlow;
        ctx.fillStyle = cOuter; ctx.strokeStyle = cCore; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(vfxX - 8, vfxY);
        ctx.lineTo(vfxX + 1, vfxY - 4.6);
        ctx.lineTo(vfxX + len, vfxY);
        ctx.lineTo(vfxX + 1, vfxY + 4.6);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(vfxX + 2, vfxY, 2.2 * chargeGlow, 0, Math.PI * 2); ctx.fill();
      } else if (castElem === 'earth') {
        ctx.fillStyle = cOuter; ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
        for (let si = 0; si < 4; si++) {
          const spread = slamPulse > 0 ? 7 + slamPulse * 14 : 6;
          const a = (slamPulse > 0 ? -Math.PI * 0.85 + si * 0.56 : t * 4.5 + si * 1.57);
          const sx = vfxX + Math.cos(a) * spread;
          const sy = vfxY + Math.sin(a) * (slamPulse > 0 ? 6 : 4.5);
          ctx.beginPath(); ctx.moveTo(sx - 3.2, sy); ctx.lineTo(sx, sy - 3.8); ctx.lineTo(sx + 3.6, sy + 1); ctx.lineTo(sx - 1, sy + 3.2); ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
        if (slamPulse > 0.25) {
          ctx.strokeStyle = cCore; ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.ellipse(65, 83, 8 + slamPulse * 15, 3.2 + slamPulse * 2.5, 0, 0, Math.PI * 2); ctx.stroke();
        }
      } else if (castElem === 'air') {
        ctx.strokeStyle = cOuter; ctx.lineWidth = 2.2;
        if (castP < 0.28) {
          for (let ai = 0; ai < 2; ai++) {
            const ph = t * 14 + ai * Math.PI;
            ctx.beginPath(); ctx.arc(vfxX, vfxY, 8 + ai * 3.2, ph, ph + 2.3); ctx.stroke();
          }
        } else {
          // Twin crescent wind gust arcs blasting from both open palms!
          ctx.beginPath(); ctx.arc(vfxX - 4, vfxY, 10, -0.95, 0.95); ctx.stroke();
          ctx.strokeStyle = cCore; ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(vfxX + 2, vfxY, 14, -0.78, 0.78); ctx.stroke();
        }
      } else if (castElem === 'light') {
        const r = (castP < 0.36 ? 11 : 9.5) * chargeGlow;
        ctx.strokeStyle = cOuter; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(vfxX, vfxY - r); ctx.lineTo(vfxX, vfxY + r);
        ctx.moveTo(vfxX - r, vfxY); ctx.lineTo(vfxX + r, vfxY);
        ctx.moveTo(vfxX - r * 0.62, vfxY - r * 0.62); ctx.lineTo(vfxX + r * 0.62, vfxY + r * 0.62);
        ctx.moveTo(vfxX + r * 0.62, vfxY - r * 0.62); ctx.lineTo(vfxX - r * 0.62, vfxY + r * 0.62);
        ctx.stroke();
        ctx.fillStyle = cCore; ctx.beginPath(); ctx.arc(vfxX, vfxY, 3.8 * chargeGlow, 0, Math.PI * 2); ctx.fill();
      } else if (castElem === 'electric') {
        // Crackling forked cyan-gold lightning bolt arcs dancing around the caster's palm!
        ctx.strokeStyle = cOuter; ctx.lineWidth = 2.6;
        for (let bi = 0; bi < 3; bi++) {
          const ang = t * 18 + bi * 2.1;
          const bx = vfxX + Math.cos(ang) * 12;
          const by = vfxY + Math.sin(ang) * 11;
          const mx = (vfxX + bx) * 0.5 + Math.sin(t * 36 + bi) * 3.5;
          const my = (vfxY + by) * 0.5 + Math.cos(t * 32 + bi) * 3.5;
          ctx.beginPath();
          ctx.moveTo(vfxX, vfxY); ctx.lineTo(mx, my); ctx.lineTo(bx, by);
          ctx.stroke();
        }
        ctx.fillStyle = cCore;
        ctx.beginPath(); ctx.arc(vfxX, vfxY, 4.4 * chargeGlow, 0, Math.PI * 2); ctx.fill();
      } else {
        // Dark soul tendrils curling cleanly from ahead into the reaching/clenching hand!
        ctx.strokeStyle = cOuter; ctx.lineWidth = 2.1;
        const isGather = castP < 0.34;
        for (let di = -1; di <= 1; di++) {
          const sx = isGather ? vfxX + 10 - Math.abs(di) * 3 : Math.min(94, vfxX + 26);
          const sy = vfxY + di * (isGather ? 11 : 13);
          const cx = (sx + vfxX) * 0.5 + (isGather ? 3 : 0);
          const cy = (sy + vfxY) * 0.5 - 5 + Math.sin(t * 10 + di) * 3.5;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(cx, cy, vfxX, vfxY);
          ctx.stroke();
        }
        ctx.fillStyle = '#180c29'; ctx.strokeStyle = cCore; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(vfxX, vfxY, 5.0 * chargeGlow, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
  } else if (searchP > 0) {
    // 2.5D Search Animation: torso turns slightly left/right while front arm sweeps magnifying lens!
    const sweep = Math.sin(searchP * Math.PI * 2);
    const lensX = 56 + sweep * 21;
    const lensY = 42 - Math.cos(searchP * Math.PI * 2) * 4.5 + br;
    const gripX = lensX - 6;
    const gripY = lensY + 14;
    const drawSearchLeft = () => {
      drawArticulatedArm(ctx, lShX, lShY, 27 + torsoYaw * 5, 67 + br, 1, 13, 13, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.92, cuffColor: cuffCol, shadeBack: lShBehind, maxBend: 1.8, handAngle: Math.PI * 0.55,
      });
      drawShoulderCap('left');
    };
    if (lShBehind) drawSearchLeft();
    drawBodyAndHead25D();
    if (!lShBehind) drawSearchLeft();
    // Wooden handle + brass lens rim + glowing cyan glass
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.fillStyle = '#8c5a32';
    ctx.beginPath(); ctx.moveTo(lensX - 2, lensY + 8); ctx.lineTo(gripX - 2, gripY + 4); ctx.lineTo(gripX + 2.5, gripY + 6); ctx.lineTo(lensX + 2, lensY + 10); ctx.closePath();
    ctx.fill(); ctx.stroke();

    ctx.fillStyle = '#6be4ff';
    ctx.beginPath(); ctx.arc(lensX, lensY, 9.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#d9b066'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(lensX, lensY, 9.5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(lensX, lensY, 11.1, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(lensX - 3, lensY - 3, 2.6, 0, Math.PI * 2); ctx.fill();

    drawArticulatedArm(ctx, rShX, rShY, gripX, gripY, 1, 15, 16, sleeveFill, sleeveHi, gloveFill, gloveHi, {
      thickness: armThick, cuffColor: cuffCol, handAngle: -0.9, maxBend: 3.0,
    });
    drawShoulderCap('right');
  } else if (chestP > 0) {
    // True 2.5D 4-Way TWO-HANDED Chest Opening!
    //  - Side chest (dx != 0): torso turns 70% into side profile -> FAR arm reaches BEHIND torso to far lid corner,
    //    NEAR arm reaches IN FRONT to near lid corner, BOTH open hands lift the lid together!
    //  - North chest (dy < 0, dx == 0): hero turns BACK to camera (backFacing!), BOTH arms reach up behind torso to lift!
    //  - South chest (dy > 0, dx == 0): hero faces front, BOTH arms reach down & lift together!
    const cDir = opts?.chestOpenDir ?? { dx: 1, dy: 0 };
    const reach = chestP < 0.36 ? sm(chestP / 0.36) : chestP < 0.78 ? 1 : 1 - sm((chestP - 0.78) / 0.22);
    const lift = chestP < 0.36 ? 0 : chestP < 0.78 ? eo((chestP - 0.36) / 0.42) : 1 - sm((chestP - 0.78) / 0.22);
    const wiggleY = chestP < 0.36 ? Math.sin(chestP * 44) * 1.3 : 0;

    if (backFacing) {
      // NORTH CHEST: both arms reach UP & slightly outward from behind torso so both hands visibly grip & lift lid!
      const lx = 26 + reach * 3;
      const rx = 74 - reach * 3;
      const hy = 50 + br - reach * 12 - lift * 12 + wiggleY;
      drawArticulatedArm(ctx, lShX, lShY, lx, hy, -1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: true, palmOpen: true, handAngle: -Math.PI * 0.5, maxBend: 2.2,
      });
      drawArticulatedArm(ctx, rShX, rShY, rx, hy, 1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: true, palmOpen: true, handAngle: -Math.PI * 0.5, maxBend: 2.2,
      });
      drawBodyAndHead25D();
      drawShoulderCap('left');
      drawShoulderCap('right');
    } else if (cDir.dx === 0 && cDir.dy > 0) {
      // SOUTH CHEST: front view, both hands reach downward & lift lid upward!
      drawBodyAndHead25D();
      const hy = 66 + br + reach * 13 - lift * 16 + wiggleY;
      drawArticulatedArm(ctx, lShX, lShY, 37, hy, 1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, palmOpen: lift > 0.15, handAngle: Math.PI * 0.45 - lift * 0.4, maxBend: 2.4,
      });
      drawShoulderCap('left');
      drawArticulatedArm(ctx, rShX, rShY, 63, hy, -1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.94, cuffColor: cuffCol, palmOpen: lift > 0.15, handAngle: Math.PI * 0.55 + lift * 0.4, maxBend: 2.4,
      });
      drawShoulderCap('right');
    } else {
      // SIDE CHEST (left/right): 2.5D turned torso -> FAR arm behind body + NEAR arm in front = TRUE TWO-HANDED LIFT!
      const aimY = Math.max(-1, Math.min(1, cDir.dy)) * 7 * reach;
      const farHandX = 68 + reach * 24 - lift * 3;
      const farHandY = 59 + br + aimY + reach * 2 - lift * 20 + wiggleY;
      const nearHandX = 66 + reach * 26 - lift * 3;
      const nearHandY = 65 + br + aimY + reach * 3 - lift * 19 + wiggleY;
      const palmAng = -0.22 - lift * 0.65;

      // 1. Far arm reaching out from BEHIND the turned torso to grip far edge of chest lid!
      drawArticulatedArm(ctx, lShX, lShY, farHandX, farHandY, 1, 18, 20, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.88, cuffColor: cuffCol, shadeBack: true, palmOpen: lift > 0.12, handAngle: palmAng, maxBend: 2.0,
      });
      drawShoulderCap('left');

      // 2. Side-turned torso & head watching the chest open!
      drawBodyAndHead25D();

      // 3. Near arm reaching in front to grip & lift near edge of chest lid!
      drawArticulatedArm(ctx, rShX, rShY, nearHandX, nearHandY, 1, 15, 16, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, palmOpen: lift > 0.12, handAngle: palmAng, maxBend: 2.6,
      });
      drawShoulderCap('right');
    }
  } else {
    // Natural off-hand idle / walk-swing / attack-counterbalance arm positioned cleanly relative to 2.5D lShX!
    const walkArmSwing = walkFrame === 1 ? 4.5 : walkFrame === 2 ? -4.2 : 0;
    // Havada boştaki kol dengeyi tutar: yana açılır, gidişin gerisinde kalır.
    const offHandX = lShX - 2.0 - stanceCoil * 4.5 + walkArmSwing * 0.55 - air * 6 - airLean * 5;
    const offHandY = 68 + br + Math.abs(stanceCoil) * 1.2 - Math.abs(walkArmSwing) * 0.25 - air * (6 + Math.sin(t * 1.9 + 0.8) * 1.6);
    const drawOffHandIdle = () => {
      drawArticulatedArm(ctx, lShX, lShY, offHandX, offHandY, 1, 12, 12, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick * 0.92, cuffColor: cuffCol, shadeBack: lShBehind, handAngle: Math.PI * 0.52, maxBend: 1.8,
      });
      drawShoulderCap('left');
    };

    // 5. Weight-Scaled Weapon with Horizontal 2H Chest-Cradle Stance, Dual-Fist Guard & Weapon-Specific Animations!
    if (gear.weapon !== null && !(sheath >= 0.98 && !pose && atk === 0 && spPhase === 0 && imbueP === 0)) {
      if (isFistVisual) {
        // FIST WEAPONS (Max 9 · >= 8 Yük = BOTH HANDS in Framed Upright Martial Guard! · 1–7 Yük = Raised Right Fist!)
        // Local coordinates of drawFistGauntlet: (0,0) = fist center, y<0 = UP (knuckles/claws), y>0 = DOWN (wrist cuff), x<0 = inner thumb!
        const smooth = (u: number) => u * u * (3 - 2 * u);
        const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
        const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
        const fistScale = Math.max(0.92, Math.min(1.36, 0.86 + effWeight * 0.028 + weaponQStep * 0.026));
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
          if (pose?.rFist && pose.lFist) {
            lx = pose.lFist[0]; ly = pose.lFist[1] + br; lrot = pose.lFist[2];
            rx = pose.rFist[0]; ry = pose.rFist[1] + br; rrot = pose.rFist[2];
            crossStreak = pose.streak;
          }
          // 2.5D Z-ordered Dual-Fist Arms (jab shoulder drives forward while rear shoulder tucks behind torso!)
          const drawLeftFistArm = () => {
            drawArticulatedArm(ctx, lShX, lShY, lx, ly + 4, 1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
              thickness: armThick * 0.90, cuffColor: cuffCol, drawHand: false, shadeBack: lShBehind, maxBend: 2.2,
            });
            drawShoulderCap('left');
            drawFistGauntlet(lx, ly, lrot, fistScale * 0.94, -1, true);
          };
          const drawRightFistArm = () => {
            drawArticulatedArm(ctx, rShX, rShY, rx, ry + 4, 1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
              thickness: armThick * 0.94, cuffColor: cuffCol, drawHand: false, shadeBack: rShBehind, maxBend: 2.4,
            });
            drawShoulderCap('right');
            drawFistGauntlet(rx, ry, rrot, fistScale, 1, false);
          };
          if (lShBehind) drawLeftFistArm();
          if (rShBehind) drawRightFistArm();
          drawBodyAndHead25D();
          drawPunchEffect(40, 49 + br, lx - 6, ly, jabStreak * 0.75, jabImpact, '#d8f4ff');
          drawPunchEffect(50, 50 + br, rx - 6, ry, crossStreak * 0.85, crossImpact, '#ffe08a');
          if (!lShBehind) drawLeftFistArm();
          if (!rShBehind) drawRightFistArm();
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
          if (pose?.rFist) {
            rx = pose.rFist[0]; ry = pose.rFist[1] + br; rrot = pose.rFist[2];
            punchStreak = pose.streak;
          }
          if (lShBehind) drawOffHandIdle();
          drawBodyAndHead25D();
          if (!lShBehind) drawOffHandIdle();
          drawPunchEffect(50, 51 + br, rx - 6, ry, punchStreak * 0.8, punchImpact, '#ffe08a');
          drawArticulatedArm(ctx, rShX, rShY, rx, ry + 4, 1, 14, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
            thickness: armThick * 0.94, cuffColor: cuffCol, drawHand: false, maxBend: 2.4,
          });
          drawShoulderCap('right');
          drawFistGauntlet(rx, ry, rrot, fistScale, 1, false);
        }
      } else if (isSpearVisual && opts?.spearThrust && opts.spearThrust.phase > 0) {
        // SPEAR / POLEARM THRUST:
        //  - 2H (>= 4 yük): Starts from HORIZONTAL chest guard (1.44 rad), chambers back deeply (-22px) with BOTH gloved hands, drives straight into target, retracts to horizontal guard!
        //  - 1H (< 4 yük): Snappy upright -> horizontal quick poke -> fast return upright!
        const sp = opts.spearThrust;
        const p = Math.max(0, Math.min(1, sp.phase));
        const basePivotX = isHeavy2H ? 52 : 76;
        const basePivotY = isHeavy2H ? 65 + br : 58 + br;
        // Hedef karenin ortası, öne eğilmiş gövdenin ekseninde (bir kare = 84,7 birim): uç eğilmeden etkilenmez.
        const wx = 84.7 * sp.dx * facing - torsoDriveX, wy = 84.7 * sp.dy - 20 - stanceDropY;
        const aimX = 50 + wx * Math.cos(leanAngle) + wy * Math.sin(leanAngle) - basePivotX;
        const aimY = 76 - wx * Math.sin(leanAngle) + wy * Math.cos(leanAngle) - basePivotY;
        const localAng = Math.atan2(aimY, aimX);
        const targetRot = localAng + Math.PI / 2;
        const restAng = isHeavy2H ? 1.44 : 0;
        const maxReach = Math.hypot(aimX, aimY) + 12 - 60 * wScale;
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

        const handOut = Math.min(thrustDist, isHeavy2H ? 22 : 16);
        const headFwd = (thrustDist - handOut) / wScale;
        const buttFwd = Math.min(headFwd, 16);
        const ox = Math.cos(localAng) * handOut;
        const oy = Math.sin(localAng) * handOut;
        const spearWorldPt = (ly: number) => {
          const sx = -Math.sin(rot) * ly * wScale;
          const sy = Math.cos(rot) * ly * wScale;
          return { x: basePivotX + ox + sx, y: basePivotY + oy + sy };
        };
        if (!isHeavy2H) {
          if (lShBehind) drawOffHandIdle();
          drawBodyAndHead25D();
          if (!lShBehind) drawOffHandIdle();
        } else {
          const rearGrip = spearWorldPt(10);
          if (lShBehind) {
            drawArticulatedArm(ctx, lShX, lShY, rearGrip.x, rearGrip.y, 1, 18, 20, sleeveFill, sleeveHi, gloveFill, gloveHi, {
              thickness: armThick * 0.92, cuffColor: cuffCol, drawHand: false, shadeBack: true, maxBend: 3.0,
            });
            drawShoulderCap('left');
          }
          drawBodyAndHead25D();
          if (!lShBehind) {
            drawArticulatedArm(ctx, lShX, lShY, rearGrip.x, rearGrip.y, 1, 18, 20, sleeveFill, sleeveHi, gloveFill, gloveHi, {
              thickness: armThick * 0.92, cuffColor: cuffCol, drawHand: false, shadeBack: false, maxBend: 3.0,
            });
            drawShoulderCap('left');
          }
        }

        ctx.save();
        ctx.translate(basePivotX + ox, basePivotY + oy);
        ctx.rotate(rot);
        ctx.scale(wScale, wScale);
        ctx.strokeStyle = INK; ctx.lineWidth = 3.6 / Math.sqrt(wScale);
        ctx.fillStyle = wMat.hilt;
        ctx.beginPath(); ctx.roundRect(-2.6, -38 - headFwd, 5.2, 68 + headFwd - buttFwd, 2); ctx.fill(); ctx.stroke();
        ctx.translate(0, -headFwd);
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
        ctx.restore();

        // Foreground articulated hand(s) firmly gripping the thrusting spear shaft!
        if (isHeavy2H) {
          const rearGrip = spearWorldPt(10);
          const leadGrip = spearWorldPt(-9);
          drawArticulatedArm(ctx, rShX, rShY, leadGrip.x, leadGrip.y, 1, 18, 20, sleeveFill, sleeveHi, gloveFill, gloveHi, {
            thickness: armThick, cuffColor: cuffCol, handAngle: rot - Math.PI / 2, maxBend: 3.0,
          });
          drawShoulderCap('right');
          drawHeroHand(ctx, rearGrip.x, rearGrip.y, rot - Math.PI / 2, gloveFill, gloveHi, cuffCol, false, 0.96);
        } else {
          const singleGrip = spearWorldPt(2);
          drawArticulatedArm(ctx, rShX, rShY, singleGrip.x, singleGrip.y, 1, 16, 18, sleeveFill, sleeveHi, gloveFill, gloveHi, {
            thickness: armThick, cuffColor: cuffCol, handAngle: rot - Math.PI / 2, maxBend: 2.8,
          });
          drawShoulderCap('right');
        }
      } else {
      // Compute weapon-specific Stance & Choreographed Attack Pivot (x, y) + Angle (rot)!
      const smooth = (u: number) => u * u * (3 - 2 * u);
      const easeOut = (u: number) => 1 - (1 - u) * (1 - u);
      const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

      const strideRock = walkFrame === 1 ? -0.07 : walkFrame === 2 ? 0.07 : 0;
      const isReverseDagger = weapon === 'dagger' || weapon === 'dagger_assassin';
      const isKris = weapon === 'dagger_kris';
      const basePivotX = isHeavy2H
        ? (isSwordVisual ? 40 : isSpearVisual ? 45 : 52)
        : isStiletto ? 72
        : isDaggerVisual ? 75
        : isRangedVisual ? 76
        : 76;
      let pivotX = basePivotX;
      let pivotY = isHeavy2H ? 66 + br : (isReverseDagger ? 61 + br : isDaggerVisual ? 64 + br : 63 + br);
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
            pivotX = lerp(basePivotX, 74, s);
            pivotY = lerp(63 + br, 48 + br, s);
            weapRot = lerp(0, -1.04, s);
          } else if (atk < 0.68) {
            const e = easeOut((atk - 0.36) / 0.32);
            pivotX = lerp(74, 83, e);
            pivotY = lerp(48 + br, 67 + br, e);
            weapRot = lerp(-1.04, 1.52, e);
          } else {
            const s = smooth((atk - 0.68) / 0.32);
            pivotX = lerp(83, basePivotX, s);
            pivotY = lerp(67 + br, 63 + br, s);
            weapRot = lerp(1.52, 0, s);
          }
        } else {
          // 4. 1H SWORD / HAND-AXE (< 8 yük): Quick Shoulder Lift -> Crisp Diagonal Slash -> Fast Recover!
          if (atk < 0.32) {
            const s = smooth(atk / 0.32);
            pivotX = lerp(basePivotX, 74, s);
            pivotY = lerp(63 + br, 53 + br, s);
            weapRot = lerp(0, -0.68, s);
          } else if (atk < 0.66) {
            const e = easeOut((atk - 0.32) / 0.34);
            pivotX = lerp(74, 82, e);
            pivotY = lerp(53 + br, 65 + br, e);
            weapRot = lerp(-0.68, 1.36, e);
          } else {
            const s = smooth((atk - 0.66) / 0.34);
            pivotX = lerp(82, basePivotX, s);
            pivotY = lerp(65 + br, 63 + br, s);
            weapRot = lerp(1.36, 0, s);
          }
        }
      }

      if (pose) {
        pivotX = pose.pivot[0]; pivotY = pose.pivot[1] + br; weapRot = pose.rot;
        daggerStreak = isDaggerVisual ? pose.streak : 0;
      } else if (imbueP > 0) {
        const k = imbueP < 0.18 ? smooth(imbueP / 0.18) : imbueP > 0.74 ? 1 - smooth((imbueP - 0.74) / 0.26) : 1;
        pivotX = lerp(pivotX, 60, k); pivotY = lerp(pivotY, 68 + br, k); weapRot = lerp(weapRot, 0.98, k);
      } else if (sheath > 0) {
        pivotX = lerp(pivotX, sheathAt.x, sheath); pivotY = lerp(pivotY, sheathAt.y + br, sheath);
        weapRot = lerp(weapRot, sheathAt.rot, sheath);
      }
      const phi = pose?.phi;
      const weaponBehind = phi !== undefined && Math.sin(phi) < 0;
      // Kasırga'da kılıç derinlikte dönerken boyu kısalır.
      const wLen = phi !== undefined ? Math.max(0.46, Math.hypot(Math.cos(phi), 0.42 * Math.sin(phi))) : 1;

      const localGripY = isHeavy2H ? (isSwordVisual ? 64 + br : 55 + br) : 62 + br;
      // Helper converting weapon-local point (lx, ly) into torso-space coordinates so articulated arms lock 100% onto hilts!
      const weapWorldPt = (lx: number, ly: number) => {
        const dxw = (lx - 82) * wScale;
        const dyw = (ly - localGripY) * wScale * wLen;
        const cR = Math.cos(weapRot), sR = Math.sin(weapRot);
        return { x: pivotX + dxw * cR - dyw * sR, y: pivotY + dxw * sR + dyw * cR };
      };

      // 2.5D Dynamic Z-Order: draw behind-body arm(s) -> Torso & Head -> front arm(s) & weapon!
      const slideY = (g: number) => imbueP > 0.12 && imbueP < 0.80 ? g + (20 + br - g) * imbueU : g;
      const drawCore = () => {
      if (!isHeavy2H) {
        if (imbueP > 0) { drawBodyAndHead25D(); return; }
        if (lShBehind) drawOffHandIdle();
        drawBodyAndHead25D();
        if (!lShBehind) drawOffHandIdle();
      } else if (!isRangedVisual) {
        const gRearY = slideY(isSwordVisual ? 75 + br : 66 + br);
        const rearPt = weapWorldPt(82, gRearY);
        const drawRear2H = () => {
          drawArticulatedArm(ctx, lShX, lShY, rearPt.x, rearPt.y, 1, 18, 19, sleeveFill, sleeveHi, gloveFill, gloveHi, {
            thickness: armThick * 0.92, cuffColor: cuffCol, drawHand: false, shadeBack: lShBehind, maxBend: 3.0,
          });
          drawShoulderCap('left');
        };
        if (lShBehind) drawRear2H();
        drawBodyAndHead25D();
        if (!lShBehind) drawRear2H();
      } else {
        drawBodyAndHead25D();
      }
      };
      if (!weaponBehind) drawCore();

      // Ağır becerilerde silahın kendi izi: ucun son 70 ms'de geçtiği yer.
      if (pose && phi === undefined && pose.streak > 0.03 && skill) {
        const L = (isDaggerVisual ? 34 : isSpearVisual ? 56 : 46) * wScale;
        const N = 7;
        ctx.save();
        ctx.fillStyle = wMat.edge;
        let prev: [number, number, number, number] | null = null;
        for (let i = 0; i <= N; i++) {
          const q = computeSkillPose(skill.id, skill.age - 0.07 * (1 - i / N), skill.dx * facing, skill.dy, { x: basePivotX, y: isHeavy2H ? 66 : 63, rot: restRot, heavy: isHeavy2H });
          const ux = Math.sin(q.rot), uy = -Math.cos(q.rot);
          const cur: [number, number, number, number] = [q.pivot[0] + ux * L, q.pivot[1] + br + uy * L, q.pivot[0] + ux * L * 0.52, q.pivot[1] + br + uy * L * 0.52];
          if (prev) {
            ctx.globalAlpha = pose.streak * 0.46 * (i / N);
            ctx.beginPath();
            ctx.moveTo(prev[0], prev[1]); ctx.lineTo(cur[0], cur[1]); ctx.lineTo(cur[2], cur[3]); ctx.lineTo(prev[2], prev[3]);
            ctx.closePath(); ctx.fill();
          }
          prev = cur;
        }
        ctx.restore();
      }

      // For 1H weapons, draw the lead upper/forearm BEHIND the weapon blade, cap it with right pauldron, then wrap hand ON TOP of hilt!
      const leadGripLocalY = isRangedVisual
        ? (weapon === 'crossbow' ? 49 + br : 48 + br)
        : isHeavy2H
          ? (isSwordVisual ? 67 + br : 48 + br)
          : isDaggerVisual
            ? 66 + br
            : 66 + br;
      const leadGripLocalX = isRangedVisual ? (weapon === 'crossbow' ? 79 : 89) : 82;
      const leadPt = weapWorldPt(leadGripLocalX, leadGripLocalY);
      if (!isHeavy2H) {
        drawArticulatedArm(ctx, rShX, rShY, leadPt.x, leadPt.y, 1, 13, 14, sleeveFill, sleeveHi, gloveFill, gloveHi, {
          thickness: armThick, cuffColor: cuffCol, drawHand: false, maxBend: 2.2,
        });
        drawShoulderCap('right');
      }

      ctx.save();
      ctx.translate(pivotX, pivotY);
      ctx.rotate(weapRot);
      ctx.scale(wScale, wScale * wLen);
      ctx.translate(-82, -localGripY);
      drawWeaponShape(daggerStreak);
      ctx.restore();

      // Wrap articulated foreground arm(s) & gripping gauntlets cleanly ON TOP of the weapon hilt!
      if (isHeavy2H && !isRangedVisual) {
        const gRearY = slideY(isSwordVisual ? 75 + br : 66 + br);
        const gLeadY = isSwordVisual ? 67 + br : 48 + br;
        const rearPt = weapWorldPt(82, gRearY);
        const leadPt2 = weapWorldPt(82, gLeadY);
        // Foreground right arm + gripping gauntlet on upper/lead hilt
        drawArticulatedArm(ctx, rShX, rShY, leadPt2.x, leadPt2.y, 1, 18, 19, sleeveFill, sleeveHi, gloveFill, gloveHi, {
          thickness: armThick, cuffColor: cuffCol, handAngle: weapRot, maxBend: 3.0,
        });
        drawShoulderCap('right');
        // Rear gauntlet wrapped cleanly over lower/rear hilt
        drawHeroHand(ctx, rearPt.x, rearPt.y, weapRot, gloveFill, gloveHi, cuffCol, false, 0.96);
      } else {
        // 1H weapon / idle bow gripping gauntlet locked directly onto weapon grip!
        drawHeroHand(ctx, leadPt.x, leadPt.y, weapRot, gloveFill, gloveHi, cuffCol, false, 1);
        if (imbueP > 0) {
          const slidePt = weapWorldPt(82, slideY(64 + br));
          drawArticulatedArm(ctx, lShX, lShY, slidePt.x, slidePt.y, 1, 16, 17, sleeveFill, sleeveHi, gloveFill, gloveHi, {
            thickness: armThick * 0.94, cuffColor: cuffCol, palmOpen: true, handAngle: weapRot - Math.PI / 2, maxBend: 2.8,
          });
          drawShoulderCap('left');
        }
      }
      if (weaponBehind) drawCore();
      }
    } else if (atk > 0) {
      // Unarmed bare-knuckle planted punch with 2.5D shoulder turn!
      if (lShBehind) drawOffHandIdle();
      drawBodyAndHead25D();
      if (!lShBehind) drawOffHandIdle();
      const px = stanceCoil < 0 ? 64 + stanceCoil * 10 : 66 + stanceCoil * 20;
      const py = 54 + br - Math.max(0, stanceCoil) * 3;
      drawArticulatedArm(ctx, rShX, rShY, px, py, 1, 13, 15, sleeveFill, sleeveHi, gloveFill, gloveHi, {
        thickness: armThick, cuffColor: cuffCol, handAngle: 0, maxBend: 2.4,
      });
      drawShoulderCap('right');
    } else {
      // Unarmed idle/walk/turnaround: true 2.5D Z-order so both arms respond to yaw & backFacing!
      const rWalkSwing = walkFrame === 1 ? -4.2 : walkFrame === 2 ? 4.5 : 0;
      const drawRightIdle = () => {
        drawArticulatedArm(ctx, rShX, rShY, rShX + (backFacing ? 4.5 : 2.0) + rWalkSwing * 0.55 + air * 6 - airLean * 4, 68 + br - Math.abs(rWalkSwing) * 0.25 - air * (6 + Math.sin(t * 1.9) * 1.6), -1, 12, 12, sleeveFill, sleeveHi, gloveFill, gloveHi, {
          thickness: armThick * 0.94, cuffColor: cuffCol, shadeBack: rShBehind, handAngle: Math.PI * 0.48, maxBend: 1.8,
        });
        if (!backFacing) drawShoulderCap('right');
      };
      if (lShBehind) {
        drawArticulatedArm(ctx, lShX, lShY, lShX - (backFacing ? 4.5 : 2.0) - stanceCoil * 4.5 + walkArmSwing * 0.55, offHandY, 1, 12, 12, sleeveFill, sleeveHi, gloveFill, gloveHi, {
          thickness: armThick * 0.92, cuffColor: cuffCol, shadeBack: true, handAngle: Math.PI * 0.52, maxBend: 1.8,
        });
        if (!backFacing) drawShoulderCap('left');
      }
      if (rShBehind) drawRightIdle();
      drawBodyWithSheath();
      if (backFacing) {
        drawShoulderCap('left');
        drawShoulderCap('right');
      } else {
        if (!lShBehind) drawOffHandIdle();
        if (!rShBehind) drawRightIdle();
      }
    }
  }

  // Weapon Buff Visuals: Elektrik 2 (crackling arcs on weapon!) & Aydınlık 2 (golden weapon shine!)
  if (opts?.electricWeapon && (isFistVisual || isRangedVisual) && armed) {
    ctx.save();
    ctx.strokeStyle = '#5ee6ff';
    ctx.lineWidth = 2.0;
    const baseWx = 72;
    const baseWy = 52 + br;
    for (let i = 0; i < 3; i++) {
      const ph = t * 22 + i * 2.3;
      const sx = baseWx + Math.cos(ph) * 6;
      const sy = baseWy - 10 + i * 9;
      const mx = sx + Math.sin(ph * 1.7) * 5;
      const my = sy - 4 + Math.cos(ph * 1.3) * 4;
      const ex = sx + Math.cos(ph * 1.9) * 8;
      const ey = sy - 8;
      ctx.beginPath();
      ctx.moveTo(sx, sy); ctx.lineTo(mx, my); ctx.lineTo(ex, ey);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(baseWx - 3, baseWy + 4);
    ctx.lineTo(baseWx + 3 + Math.sin(t * 35) * 3, baseWy - 4);
    ctx.lineTo(baseWx - 2 + Math.cos(t * 31) * 3, baseWy - 13);
    ctx.stroke();
    ctx.restore();
  }
  if (opts?.radiantWeapon && (isFistVisual || isRangedVisual) && armed) {
    ctx.save();
    const gPulse = 0.55 + 0.45 * Math.sin(t * 8);
    const rg = ctx.createRadialGradient(73, 48 + br, 2, 73, 48 + br, 16);
    rg.addColorStop(0, `rgba(255, 250, 196, ${(0.72 * gPulse).toFixed(2)})`);
    rg.addColorStop(0.5, `rgba(255, 214, 92, ${(0.35 * gPulse).toFixed(2)})`);
    rg.addColorStop(1, 'rgba(255, 214, 92, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(73, 48 + br, 16, 0, Math.PI * 2); ctx.fill();
    drawGlintStar(ctx, 73 + Math.sin(t * 5) * 3, 42 + br, 4.2 * gPulse, '#fffce0');
    ctx.restore();
  }

  ctx.restore(); // End torso/head lean pivot
  ctx.restore();
}

/**
 * High-craft front-facing grounded monsters in normalized 100x100 space.
 * Supports Memory Echo ghost rendering when seen enemy slips into fog!
 */
/** Henüz kendi vuruş pozu çizilmemiş canavarlar; artık bütün canavarların kendi pozu var! */
const SHARED_ATTACK_KINDS = new Set<EnemyKind>([]);

export function drawMonsterCraft(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  t: number,
  opts?: {
    flash?: boolean;
    charging?: boolean;
    echo?: boolean;
    sleeping?: boolean;
    awakened?: boolean;
    facing?: 1 | -1;
    hop?: number;
    walkPhase?: number;
    attackPhase?: number;
    castPhase?: number;
    stunned?: boolean;
    wobble?: number;
    eliteMod?: EliteMod;
    aiming?: boolean;
    channeling?: boolean;
    bossPhase?: 1 | 2 | 3;
    bossSpinning?: boolean;
    submerged?: boolean;
    soaked?: boolean;
    /** Ay Keşişi ay huzmesi içinde güçlenmiş */
    inMoonbeam?: boolean;
    /** Taşkabuk Yengeç kabuğunda, Sancak Eri kalkanının arkasında */
    shell?: boolean;
    /** Klan avcısı ya da lideri */
    leader?: boolean;
    /** Unutulmuş Yankı'nın hatırladığı hasar türü */
    remembered?: string;
    /** Körük, mıknatıs, ağ ve taş hâlleri */
    late?: LateView;
    rare?: RareId;
    /** Gölge Tayfı ete büründü (0-1) */
    solid?: number;
    /** Dipsiz'in karnındakiler */
    belly?: VisualStyleId[];
    /** Kendi Hatıran (son patron) için oyuncunun gerçek ekipmanı */
    heroGear?: HeroVisualGear;
  }
): void {
  if (opts?.flash && !opts?.echo) {
    drawWithSilhouetteFlash(ctx, (c) => drawMonsterCraft(c, kind, t, { ...opts, flash: false }), 0.50);
    return;
  }
  const br = opts?.sleeping || opts?.echo || kind === 'dummy' ? 0 : Math.sin(t * 3.8 + kind.length) * 1.2;
  const hop = opts?.hop ?? 0;
  const wp = opts?.walkPhase ?? 0; // 0..1 while walking!
  const mAtk = opts?.attackPhase ?? 0;
  const castP = opts?.castPhase ?? 0;
  const stunned = !!opts?.stunned && !opts?.echo;
  const smM = (u: number) => u * u * (3 - 2 * u);
  const eoM = (u: number) => 1 - (1 - u) * (1 - u);
  // In-place 3-phase attack curve (-1 windup -> +1 strike -> 0 recover) while feet stay planted at y=90!
  let mCoil = 0;
  if (mAtk > 0 && !opts?.echo) {
    if (mAtk < 0.32) mCoil = -smM(mAtk / 0.32);
    else if (mAtk < 0.64) mCoil = -1 + 2 * eoM((mAtk - 0.32) / 0.32);
    else mCoil = 1 - smM((mAtk - 0.64) / 0.36);
  }
  const mLean = mCoil * 0.2;
  const mDriveX = mCoil * 4.5;
  const mDropY = Math.abs(mCoil) * 2.2;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (opts?.echo) {
    ctx.globalAlpha = 0.42 + 0.1 * Math.sin(t * 3);
  }
  if (kind === 'weapon_master' && opts?.late?.turn !== undefined) {
    // Dönerken bir an incelir, birden ters yüz olmaz
    const q = opts.late.turn;
    ctx.translate(50, 0); ctx.scale((q < 0 ? -1 : 1) * (0.3 + 0.7 * Math.abs(q)), 1); ctx.translate(-50, 0);
  } else if (opts?.facing === -1) {
    ctx.translate(100, 0);
    ctx.scale(-1, 1);
  }

  // Per-monster walk cycle transforms (4.2): scurry, bounce, march, glide, heavy stomp, bounding leap!
  if (wp > 0 && !opts?.echo) {
    const sw = Math.sin(wp * Math.PI);
    const sw2 = Math.sin(wp * Math.PI * 2);
    if (kind === 'rat') {
      ctx.translate(0, -Math.abs(sw2) * 3.2);
      ctx.translate(50, 86); ctx.rotate(sw2 * 0.09); ctx.translate(-50, -86);
    } else if (kind === 'slime') {
      ctx.translate(0, -sw * 8.5);
      ctx.translate(50, 88); ctx.scale(1 - sw * 0.16, 1 + sw * 0.20); ctx.translate(-50, -88);
    } else if (kind === 'skeleton' || kind === 'crypt_archer') {
      ctx.translate(0, -Math.abs(sw2) * 4.2);
      ctx.translate(50, 88); ctx.rotate(sw2 * 0.055); ctx.translate(-50, -88);
    } else if (kind === 'wraith' || kind === 'grave_priest') {
      // Smooth glide leaning forward — zero bounce!
      ctx.translate(0, -1.5);
      ctx.translate(50, 70); ctx.rotate(sw * 0.14); ctx.translate(-50, -70);
    } else if (kind === 'statue' || kind === 'warden' || kind === 'chain_warden') {
      // Ponderous heavy stomp
      ctx.translate(0, -sw * 2.2);
      ctx.translate(50, 88); ctx.rotate(sw2 * 0.075); ctx.translate(-50, -88);
    } else if (kind === 'spore_sac') {
      // Heavy bulbous fungal roll
      ctx.translate(0, -sw * 3.0);
      ctx.translate(50, 88); ctx.scale(1 + sw * 0.12, 1 - sw * 0.10); ctx.translate(-50, -88);
    } else if (kind === 'deer') {
      // Graceful bounding leap!
      ctx.translate(0, -sw * 11.5);
      ctx.translate(50, 74); ctx.rotate(-sw * 0.16); ctx.translate(-50, -74);
    } else if (kind === 'rune_golem' || kind === 'forge_master' || kind === 'drowned_bellman') {
      ctx.translate(0, -sw * 2.4);
      ctx.translate(50, 88); ctx.rotate(sw2 * 0.07); ctx.translate(-50, -88);
    } else if (kind === 'mirror_wraith' || kind === 'eclipsed_priestess' || kind === 'cistern_stalker') {
      ctx.translate(50, 70); ctx.rotate(sw * 0.13); ctx.translate(-50, -70);
    } else if (kind === 'moon_monk' || kind === 'memory_self') {
      ctx.translate(0, -Math.abs(sw2) * 3.2);
      ctx.translate(50, 88); ctx.rotate(sw2 * 0.045); ctx.translate(-50, -88);
    } else if (kind === 'ember_beetle' || kind === 'cistern_mother') {
      ctx.translate(sw2 * 1.6, -Math.abs(sw2) * 1.8);
    } else if (hop !== 0) {
      ctx.translate(0, -hop);
    }
  } else if (hop !== 0) {
    ctx.translate(0, -hop);
  }

  // Kendine özel vuruş pozu olmayan canavarlar için ortak geriliş → hamle → toparlanma (ayaklar yerinde)
  if ((mCoil !== 0 || castP > 0) && !opts?.echo && SHARED_ATTACK_KINDS.has(kind)) {
    const lift = castP > 0 ? Math.sin(castP * Math.PI) : 0;
    ctx.translate(50 + mCoil * 5, 88);
    ctx.rotate(mCoil * 0.17);
    ctx.scale(1 + mCoil * 0.05 - lift * 0.05, 1 - mCoil * 0.07 + lift * 0.09);
    ctx.translate(-50, -88);
  }

  // Dazed gentle sway when stunned (4.5)!
  if (stunned) {
    ctx.translate(50, 88);
    ctx.rotate(Math.sin(t * 7.5) * 0.085);
    ctx.translate(-50, -88);
  }

  const INK = opts?.echo ? '#3ad8f5' : '#0a0b12';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;

  if (!opts?.echo && kind !== 'weapon_master') {
    const sh = ctx.createRadialGradient(50, 90, 4, 50, 90, 28);
    sh.addColorStop(0, 'rgba(3,4,10,0.72)'); sh.addColorStop(1, 'rgba(3,4,10,0)');
    ctx.fillStyle = sh; ctx.beginPath(); ctx.ellipse(50, 90, 28, 7, 0, 0, Math.PI * 2); ctx.fill();
  }

  // Crimson charge telegraph aura for Void Warden!
  if (opts?.charging && !opts?.echo && kind !== 'cinder_hound' && kind !== 'weapon_master' && !isLateMonster(kind) && !clanOfKind(kind)) {
    const pulse = 0.5 + 0.5 * Math.sin(t * 14);
    const cg = ctx.createRadialGradient(50, 52, 8, 50, 52, 48);
    cg.addColorStop(0, `rgba(255, 42, 90, ${(0.35 + pulse * 0.25).toFixed(2)})`);
    cg.addColorStop(1, 'rgba(255, 42, 90, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.arc(50, 52, 48, 0, Math.PI * 2); ctx.fill();
  }

  if (kind === 'shadow_servant') {
    // Karanlık 3 — Gölge Hizmetkarı: dark spectral knight with glowing amethyst visor & shadowy saber!
    const hover = Math.sin(t * 4.4) * 2.2;
    const sw = mCoil * 9;
    // Swirling shadow cloak base
    const cg = ctx.createLinearGradient(28, 28 + hover, 72, 86 + hover);
    cg.addColorStop(0, '#4f2a80'); cg.addColorStop(0.55, '#251042'); cg.addColorStop(1, '#10061f');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(32, 36 + hover);
    ctx.quadraticCurveTo(50, 26 + hover, 68, 36 + hover);
    ctx.lineTo(74, 82 + hover);
    ctx.quadraticCurveTo(60, 76 + hover, 50, 85 + hover);
    ctx.quadraticCurveTo(40, 76 + hover, 26, 82 + hover);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Dark Plate Shoulder Pauldrons
    fillGradRect(ctx, 24, 34 + hover, 15, 13, '#6e40ad', '#281247', 4); ctx.stroke();
    fillGradRect(ctx, 61, 34 + hover, 15, 13, '#7b49bd', '#2d1552', 4); ctx.stroke();

    // Hooded Spectral Helm + Glowing Amethyst Eyes
    fillGradRect(ctx, 36, 15 + hover, 28, 22, '#3d1c6b', '#17082b', 7); ctx.stroke();
    ctx.fillStyle = '#090412';
    ctx.fillRect(41, 23 + hover, 18, 7);
    ctx.fillStyle = '#d99eff';
    ctx.fillRect(43, 25 + hover, 5, 3);
    ctx.fillRect(52, 25 + hover, 5, 3);

    // Shadow Blade held forward
    ctx.save();
    ctx.translate(72 + sw, 52 + hover);
    ctx.rotate(-0.35 + mCoil * 0.65);
    ctx.fillStyle = '#9a5eff';
    ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(-4, -20); ctx.lineTo(3, -28); ctx.lineTo(6, -16); ctx.lineTo(4, 12);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f0d9ff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(1, 6); ctx.lineTo(1, -22); ctx.stroke();
    ctx.restore();

    ctx.restore();
    return;
  }

  if (kind === 'dummy') {
    // Eğitim Kuklası (Training Dummy): planted timber base at y=90, straw torso rocks back on impact!
    const wob = opts?.wobble ?? 0;
    const wobAngle = wob > 0 ? Math.sin(wob * 28) * Math.pow(Math.min(1, wob / 0.45), 1.35) * 0.34 : 0;

    // 1. Anchored Wooden Cross-Base & Iron Collar (NEVER moves!)
    fillGradRect(ctx, 26, 82, 48, 9, '#7a5230', '#3d2411', 3); ctx.stroke();
    fillGradRect(ctx, 43, 76, 14, 12, '#694323', '#361e0c', 2); ctx.stroke();
    ctx.fillStyle = '#5c667a'; ctx.fillRect(42, 80, 16, 4); ctx.strokeRect(42, 80, 16, 4);

    // 2. Pivoting Upper Post, Arms, Straw Body & Head (rocks around planted stake at y=81!)
    ctx.save();
    ctx.translate(50, 81);
    ctx.rotate(wobAngle);
    ctx.translate(-50, -81);

    // Central timber post & horizontal cross-bar arms
    fillGradRect(ctx, 45, 36, 10, 45, '#8c5e35', '#4a2d15', 2); ctx.stroke();
    fillGradRect(ctx, 18, 43, 64, 9, '#94653a', '#4d2f16', 3); ctx.stroke();
    // Straw tufts poking from sleeves/hips
    ctx.fillStyle = '#e6c365';
    ctx.beginPath();
    ctx.moveTo(22, 44); ctx.lineTo(14, 41); ctx.lineTo(18, 47); ctx.lineTo(13, 51); ctx.lineTo(22, 51);
    ctx.moveTo(78, 44); ctx.lineTo(86, 41); ctx.lineTo(82, 47); ctx.lineTo(87, 51); ctx.lineTo(78, 51);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Stuffed Burlap-Straw Torso Sack
    fillGradRect(ctx, 32, 39, 36, 33, '#d9b57c', '#8f6c3d', 9); ctx.stroke();
    // Leather waist & chest binding straps
    ctx.fillStyle = '#5e391d';
    ctx.fillRect(33, 62, 34, 5);
    ctx.strokeRect(33, 62, 34, 5);
    // Crisp Painted Archery Bullseye Target on Chest!
    ctx.fillStyle = '#f5ebd6'; ctx.beginPath(); ctx.arc(50, 52, 10.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d4354c'; ctx.beginPath(); ctx.arc(50, 52, 6.8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f5ebd6'; ctx.beginPath(); ctx.arc(50, 52, 3.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4354c'; ctx.beginPath(); ctx.arc(50, 52, 1.7, 0, Math.PI * 2); ctx.fill();

    // Straw tuft on top of head
    ctx.fillStyle = '#e6c365';
    ctx.beginPath();
    ctx.moveTo(45, 17); ctx.lineTo(42, 9); ctx.lineTo(49, 14); ctx.lineTo(52, 8); ctx.lineTo(56, 15); ctx.lineTo(60, 11); ctx.lineTo(56, 18);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Stitched Burlap Sack Head
    fillGradRect(ctx, 36, 16, 28, 24, '#e0bf89', '#997544', 10); ctx.stroke();
    // Neck rope cinch
    ctx.fillStyle = '#754e28'; ctx.fillRect(41, 36, 18, 4.5); ctx.strokeRect(41, 36, 18, 4.5);
    // Stitched X eyes
    ctx.strokeStyle = '#2b1b0e'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(41, 24); ctx.lineTo(46, 29); ctx.moveTo(46, 24); ctx.lineTo(41, 29);
    ctx.moveTo(54, 24); ctx.lineTo(59, 29); ctx.moveTo(59, 24); ctx.lineTo(54, 29);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return;
  }

  if (kind === 'weapon_master') {
    const pose = (c: CanvasRenderingContext2D) => drawWeaponMasterCraft(c, t, undefined, { guard: opts?.late?.guard ?? 1, raise: opts?.late?.charge ?? 0, p: opts?.echo ? 0 : mAtk, bare: opts?.late?.bare });
    if (opts?.echo) drawWithSilhouetteTint(ctx, pose, '58, 170, 205', 0.72); else pose(ctx);
  } else if (kind === 'rat') {
    const asleep = !!opts?.sleeping && !opts?.echo;
    // Rat-specific 3-stage bite attack: crouch low (0..0.34) -> spring forward snapping jaws (0.34..0.64) -> settle!
    let ratSquashX = 1, ratSquashY = 1, ratJumpY = 0, ratLungeX = 0, ratPitch = 0, jawOpen = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.34) {
        const u = smM(mAtk / 0.34);
        ratSquashX = 1 + u * 0.16; ratSquashY = 1 - u * 0.24; ratLungeX = -u * 6;
      } else if (mAtk < 0.64) {
        const u = eoM((mAtk - 0.34) / 0.30);
        ratSquashX = 1.16 - u * 0.24; ratSquashY = 0.76 + u * 0.34;
        ratJumpY = -Math.sin(u * Math.PI) * 11; ratLungeX = -6 + u * 20; ratPitch = u * 0.26; jawOpen = Math.sin(u * Math.PI);
      } else {
        const u = smM((mAtk - 0.64) / 0.36);
        ratSquashX = 0.92 + u * 0.08; ratSquashY = 1.10 - u * 0.10;
        ratLungeX = 14 * (1 - u); ratPitch = 0.26 * (1 - u);
      }
    }
    if (asleep) {
      // Curled up sleeping rat with tail wrapped snugly around nose!
      ctx.save();
      ctx.translate(50, 86);
      ctx.scale(1.12, 0.70);
      ctx.translate(-50, -86);
      const bg = ctx.createRadialGradient(46, 66, 6, 50, 72, 26);
      bg.addColorStop(0, '#9e8d85'); bg.addColorStop(1, '#3f3532');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.ellipse(50, 72, 25, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#806e67';
      ctx.beginPath(); ctx.arc(36, 55, 8, 0, Math.PI * 2); ctx.arc(58, 56, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Wrapped pink tail curling around front
      ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
      ctx.beginPath(); ctx.arc(50, 75, 22, 0.15, Math.PI * 0.95); ctx.stroke();
      ctx.strokeStyle = '#d98f9d'; ctx.lineWidth = 3.2;
      ctx.beginPath(); ctx.arc(50, 75, 22, 0.15, Math.PI * 0.95); ctx.stroke();
      // Closed eyes
      ctx.strokeStyle = '#1b1414'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(41, 69); ctx.lineTo(47, 70); ctx.moveTo(54, 70); ctx.lineTo(60, 69); ctx.stroke();
      ctx.restore();
      ctx.restore();
      return;
    }

    // Planted paws at y=82..90!
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
    ctx.fillStyle = opts?.echo ? '#1c4f63' : '#db95a2';
    ctx.beginPath(); ctx.roundRect(27, 82, 13, 8, 4); ctx.roundRect(60, 82, 13, 8, 4); ctx.fill(); ctx.stroke();
    // Upper body crouches, springs & snaps forward!
    ctx.save();
    ctx.translate(50 + ratLungeX, 82 + ratJumpY);
    ctx.rotate(ratPitch);
    ctx.scale(ratSquashX, ratSquashY);
    ctx.translate(-50, -82);
    ctx.beginPath(); ctx.moveTo(72, 82); ctx.bezierCurveTo(92, 80, 92, 56, 80, 58); ctx.stroke();
    ctx.strokeStyle = opts?.echo ? '#7ef4ff' : '#d98f9d'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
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
      if (jawOpen > 0.15) {
        ctx.fillStyle = '#47101c';
        ctx.beginPath(); ctx.ellipse(50, 71 + br, 8 * jawOpen, 5 * jawOpen, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(43, 68 + br); ctx.lineTo(45.5, 74 + br + jawOpen * 3); ctx.lineTo(48, 68 + br);
      ctx.moveTo(52, 68 + br); ctx.lineTo(54.5, 74 + br + jawOpen * 3); ctx.lineTo(57, 68 + br); ctx.fill();
      ctx.fillStyle = '#6ef289'; ctx.beginPath(); ctx.arc(54.5, 76 + br, 2.3, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'slime') {
    const asleep = !!opts?.sleeping && !opts?.echo;
    // Slime-specific 3-stage slam: press flat (0..0.36) -> spring up & crash forward (0.36..0.70) -> jelly wobble (0.70..1)!
    let slScaleX = asleep ? 1.24 : 1, slScaleY = asleep ? 0.60 : 1, slJumpY = 0, slamX = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.36) {
        const u = smM(mAtk / 0.36);
        slScaleX = 1 + u * 0.28; slScaleY = 1 - u * 0.34; slamX = -u * 4;
      } else if (mAtk < 0.70) {
        const u = eoM((mAtk - 0.36) / 0.34);
        slJumpY = -Math.sin(u * Math.PI) * 16;
        slScaleX = 1.28 - Math.sin(u * Math.PI) * 0.42;
        slScaleY = 0.66 + Math.sin(u * Math.PI) * 0.56;
        slamX = -4 + u * 18;
      } else {
        const u = (mAtk - 0.70) / 0.30;
        const wob = Math.sin(u * Math.PI * 2.5) * (1 - u) * 0.16;
        slScaleX = 1 + wob; slScaleY = 1 - wob; slamX = 14 * (1 - smM(u));
      }
    }
    const sq = opts?.echo || asleep ? 0 : Math.sin(t * 4) * 2;
    ctx.save();
    ctx.translate(50 + slamX * 0.45, 88 + slJumpY);
    ctx.scale(slScaleX, slScaleY);
    ctx.translate(-50, -88);
    const sg = ctx.createRadialGradient(44, 52, 6, 50, 68, 34);
    sg.addColorStop(0, opts?.echo ? '#7ef4ff' : '#d896ff');
    sg.addColorStop(0.55, opts?.echo ? '#2a8aa6' : '#8a34cc');
    sg.addColorStop(1, opts?.echo ? '#103545' : '#3b1263');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(19 - sq * 0.5, 86);
    ctx.quadraticCurveTo(18 + slamX * 0.3, 42 + sq, 50 + slamX * 0.4, 40 + sq);
    ctx.quadraticCurveTo(82 + slamX * 0.35, 42 + sq, 81 + sq * 0.5, 86);
    ctx.quadraticCurveTo(50, 92, 19 - sq * 0.5, 86);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    if (!opts?.echo) {
      const cg = ctx.createRadialGradient(50 + slamX * 0.3, 66 + br, 2, 50 + slamX * 0.3, 66 + br, 14);
      cg.addColorStop(0, '#e8feff'); cg.addColorStop(0.5, '#5ee8ff'); cg.addColorStop(1, 'rgba(94,232,255,0)');
      ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(50 + slamX * 0.3, 66 + br, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.ellipse(38 + slamX * 0.3, 53 + sq * 0.5, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
    }
    if (asleep) {
      // Closed peaceful slime eyes
      ctx.strokeStyle = '#140821'; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(35, 68); ctx.quadraticCurveTo(40, 72, 45, 68);
      ctx.moveTo(55, 68); ctx.quadraticCurveTo(60, 72, 65, 68);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#140821';
      ctx.beginPath(); ctx.ellipse(40 + slamX * 0.35, 66 + sq * 0.3, 4.5, 5.5, 0, 0, Math.PI * 2);
      ctx.ellipse(60 + slamX * 0.35, 66 + sq * 0.3, 4.5, 5.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = opts?.echo ? '#d4fcff' : '#fff099';
      ctx.beginPath(); ctx.arc(41 + slamX * 0.35, 65 + sq * 0.3, 2, 0, Math.PI * 2); ctx.arc(61 + slamX * 0.35, 65 + sq * 0.3, 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'skeleton') {
    // UPGRADED Kalkanlı İskelet: articulated crypt bones, tattered grave cloak, cracked iron helm, chattering jaw, heater shield & fluttering pennant spear!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const boneHi = opts?.echo ? '#a8f8ff' : '#f7f1e3';
    const boneMid = opts?.echo ? '#6be4ff' : '#d9cfb8';
    const boneDk = opts?.echo ? '#1c5369' : '#8c816d';
    const ironHi = opts?.echo ? '#7ef4ff' : '#7b93a8';
    const ironMid = opts?.echo ? '#2a6f85' : '#4a5c6e';
    const ironDk = opts?.echo ? '#143847' : '#242f3d';
    const sBob = asleep ? 0 : Math.sin(t * 4.2) * 1.35;
    const jawChatter = asleep || opts?.echo ? 0 : (mCoil > 0.2 ? 3.2 : Math.max(0, Math.sin(t * 7.5)) * 1.4);
    const capeSway = asleep ? 0 : Math.sin(t * 3.1) * 3.2 - mCoil * 5.5;
    const sleepNod = asleep ? 4.5 : 0;

    // 1. Tattered dark crypt cloak behind skeleton
    ctx.fillStyle = opts?.echo ? '#133b4a' : '#253547';
    ctx.beginPath();
    ctx.moveTo(31, 45 + sBob);
    ctx.quadraticCurveTo(20 + capeSway, 66, 22 + capeSway, 85);
    ctx.lineTo(32 + capeSway * 0.7, 79);
    ctx.lineTo(42 + capeSway * 0.4, 86);
    ctx.lineTo(56, 81);
    ctx.lineTo(68, 84);
    ctx.quadraticCurveTo(72, 65, 68, 45 + sBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // 2. Articulated Bone Legs & Iron-Shod Skeletal Feet (planted at y=90!)
    for (const lx of [39, 61]) {
      // Femur + Tibia bone shaft
      ctx.fillStyle = boneMid;
      ctx.beginPath(); ctx.roundRect(lx - 3.6, 69, 7.2, 16, 2.5); ctx.fill(); ctx.stroke();
      // Sculpted kneecap patella
      ctx.fillStyle = boneHi;
      ctx.beginPath(); ctx.arc(lx, 77, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // Rusted iron-shod foot planted flat on floor
      fillGradRect(ctx, lx - 6.5, 83.5, 13, 6.8, ironMid, ironDk, 3); ctx.stroke();
    }

    // 3. Pivoting Upper Skeleton (pelvis, ribcage, pauldrons, skull, shield & spear!)
    ctx.save();
    ctx.translate(50 + mDriveX, 72 + mDropY);
    ctx.rotate(mLean + (asleep ? 0.08 : 0));
    ctx.translate(-50, -72);

    // Pelvis + tattered crypt tabard with brass buckle
    fillGradRect(ctx, 36, 63 + sBob, 28, 10, boneMid, boneDk, 4); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#1d4d61' : '#3a222b';
    ctx.beginPath();
    ctx.moveTo(43, 68 + sBob); ctx.lineTo(57, 68 + sBob); ctx.lineTo(55, 81); ctx.lineTo(50, 77); ctx.lineTo(45, 81);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#7ef4ff' : '#c9973e';
    ctx.fillRect(46.5, 65 + sBob, 7, 5); ctx.strokeRect(46.5, 65 + sBob, 7, 5);

    // Hollow dark chest cavity + spine + sculpted curved ribcage!
    fillGradRect(ctx, 35, 43 + sBob, 30, 22, '#141724', '#090b12', 7); ctx.stroke();
    if (!opts?.echo) {
      // Faint eerie red-violet soul ember inside hollow ribcage
      const rg = ctx.createRadialGradient(50, 54 + sBob, 1, 50, 54 + sBob, 10);
      rg.addColorStop(0, asleep ? 'rgba(180,40,70,0.3)' : 'rgba(255,70,105,0.68)');
      rg.addColorStop(1, 'rgba(255,40,70,0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(50, 54 + sBob, 10, 0, Math.PI * 2); ctx.fill();
    }
    // Central spine & 3 sculpted curved bone ribs
    ctx.fillStyle = boneDk; ctx.fillRect(47.5, 43 + sBob, 5, 21);
    ctx.fillStyle = boneHi;
    for (let i = 0; i < 3; i++) {
      const ry = 46.5 + i * 6.2 + sBob;
      const rw = 24 - i * 3;
      ctx.beginPath(); ctx.roundRect(50 - rw / 2, ry, rw, 3.8, 1.8); ctx.fill();
      ctx.fillStyle = '#141724'; ctx.fillRect(49, ry + 0.5, 2, 2.8);
      ctx.fillStyle = boneHi;
    }

    // Weathered rusted-iron shoulder pauldrons
    fillGradRect(ctx, 24, 41 + sBob, 14, 13, ironHi, ironDk, 6); ctx.stroke();
    fillGradRect(ctx, 62, 41 + sBob, 14, 13, ironHi, ironDk, 6); ctx.stroke();

    // Anatomical Skull (jawbone + teeth + cheekbones + cracked iron nasal-helm!)
    ctx.save();
    ctx.translate(50, 31 + sBob + sleepNod);
    ctx.rotate(asleep ? 0.14 : Math.sin(t * 2.4) * 0.035);
    ctx.translate(-50, -(31 + sBob + sleepNod));
    // Lower hinged jawbone with teeth
    fillGradRect(ctx, 41, 35 + sBob + sleepNod + jawChatter, 18, 9, boneMid, boneDk, 3.5); ctx.stroke();
    ctx.fillStyle = '#14121b';
    for (let tx = 44; tx <= 54; tx += 3.3) ctx.fillRect(tx, 37.5 + sBob + sleepNod + jawChatter, 1.6, 4.2);
    // Upper cranium & prominent cheekbones
    const skg = ctx.createRadialGradient(47, 24 + sBob + sleepNod, 3, 50, 29 + sBob + sleepNod, 18);
    skg.addColorStop(0, boneHi); skg.addColorStop(0.7, boneMid); skg.addColorStop(1, boneDk);
    ctx.fillStyle = skg;
    ctx.beginPath();
    ctx.moveTo(35, 28 + sBob + sleepNod);
    ctx.quadraticCurveTo(34, 15 + sBob + sleepNod, 50, 15 + sBob + sleepNod);
    ctx.quadraticCurveTo(66, 15 + sBob + sleepNod, 65, 28 + sBob + sleepNod);
    ctx.lineTo(62, 36 + sBob + sleepNod);
    ctx.lineTo(58, 38 + sBob + sleepNod);
    ctx.lineTo(42, 38 + sBob + sleepNod);
    ctx.lineTo(38, 36 + sBob + sleepNod);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Dented rusted-iron crypt helm + brow band + nasal guard!
    const hlg = ctx.createLinearGradient(50, 11 + sBob + sleepNod, 50, 25 + sBob + sleepNod);
    hlg.addColorStop(0, ironHi); hlg.addColorStop(0.6, ironMid); hlg.addColorStop(1, ironDk);
    ctx.fillStyle = hlg;
    ctx.beginPath(); ctx.arc(50, 24 + sBob + sleepNod, 17.5, Math.PI * 1.03, -0.03); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Helm top ridge & riveted brow rim + nasal bar
    ctx.fillStyle = ironHi; ctx.fillRect(48.2, 8.5 + sBob + sleepNod, 3.6, 15); ctx.strokeRect(48.2, 8.5 + sBob + sleepNod, 3.6, 15);
    ctx.fillStyle = ironDk; ctx.fillRect(33, 21.5 + sBob + sleepNod, 34, 3.6); ctx.strokeRect(33, 21.5 + sBob + sleepNod, 34, 3.6);
    ctx.fillStyle = ironMid; ctx.fillRect(48.2, 23 + sBob + sleepNod, 3.6, 8.5); ctx.strokeRect(48.2, 23 + sBob + sleepNod, 3.6, 8.5);

    // Deep hollow eye sockets + glowing crimson soul-sparks (dimmed when asleep!)
    ctx.fillStyle = '#0d0b12';
    ctx.beginPath();
    ctx.ellipse(42.5, 29.8 + sBob + sleepNod, 4.3, asleep ? 1.8 : 3.8, 0.14, 0, Math.PI * 2);
    ctx.ellipse(57.5, 29.8 + sBob + sleepNod, 4.3, asleep ? 1.8 : 3.8, -0.14, 0, Math.PI * 2);
    ctx.fill();
    if (!asleep) {
      ctx.fillStyle = opts?.echo ? '#d4fcff' : '#ff3358';
      ctx.beginPath(); ctx.arc(42.5, 29.8 + sBob + sleepNod, 2.2, 0, Math.PI * 2); ctx.arc(57.5, 29.8 + sBob + sleepNod, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd6de';
      ctx.beginPath(); ctx.arc(42.5, 29.4 + sBob + sleepNod, 0.9, 0, Math.PI * 2); ctx.arc(57.5, 29.4 + sBob + sleepNod, 0.9, 0, Math.PI * 2); ctx.fill();
    }
    // Triangular nasal cavity
    ctx.fillStyle = '#14111a';
    ctx.beginPath(); ctx.moveTo(50, 32 + sBob + sleepNod); ctx.lineTo(52, 35.5 + sBob + sleepNod); ctx.lineTo(48, 35.5 + sBob + sleepNod); ctx.closePath(); ctx.fill();
    ctx.restore();

    // 4. Iron-Rimmed Battle-Scarred Heater Shield (braces squarely forward while spear pokes past!)
    const shieldBrace = mAtk > 0 ? Math.sin(Math.min(1, mAtk / 0.72) * Math.PI) : 0;
    const shY = 58 + sBob + (asleep ? 5 : 0) - shieldBrace * 4;
    const shX = 24 + shieldBrace * 10;
    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(asleep ? -0.18 : (shieldBrace > 0 ? 0.08 : Math.sin(t * 2.8) * 0.04));
    // Steel rimmed kite/heater shield
    ctx.fillStyle = ironMid;
    ctx.beginPath();
    ctx.moveTo(-12, -13); ctx.lineTo(12, -13); ctx.lineTo(11, 2); ctx.quadraticCurveTo(9, 12, 0, 16);
    ctx.quadraticCurveTo(-9, 12, -11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Weathered oak inner planks
    ctx.fillStyle = opts?.echo ? '#1c5369' : '#7d4d27';
    ctx.beginPath();
    ctx.moveTo(-8.5, -9.5); ctx.lineTo(8.5, -9.5); ctx.lineTo(7.8, 1.5); ctx.quadraticCurveTo(6.2, 8.8, 0, 12);
    ctx.quadraticCurveTo(-6.2, 8.8, -7.8, 1.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#472812'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-3, -9); ctx.lineTo(-3, 9.5); ctx.moveTo(3, -9); ctx.lineTo(3, 9.5); ctx.stroke();
    // Central iron/gold boss
    ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#d9a441';
    ctx.beginPath(); ctx.arc(0, -1, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // 5. Crypt Spear with Fluttering Crimson Pennant (draws back behind shield -> crisp horizontal forward jab!)
    let spAngle = asleep ? -0.06 : Math.sin(t * 3.2) * 0.035;
    let spThrust = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.34) {
        const u = smM(mAtk / 0.34);
        spAngle = u * 1.38; spThrust = -u * 10;
      } else if (mAtk < 0.62) {
        const u = eoM((mAtk - 0.34) / 0.28);
        spAngle = 1.38 + u * 0.16; spThrust = -10 + u * 34;
      } else {
        const u = smM((mAtk - 0.62) / 0.38);
        spAngle = 1.54 * (1 - u); spThrust = 24 * (1 - u);
      }
    }
    ctx.save();
    ctx.translate(76 + Math.max(0, spThrust * 0.35), 56 + sBob);
    ctx.rotate(spAngle);
    ctx.translate(0, -spThrust);
    // Wooden ash shaft + iron butt-cap
    ctx.fillStyle = opts?.echo ? '#225e73' : '#754623';
    ctx.beginPath(); ctx.roundRect(-2.6, -34, 5.2, 68, 2); ctx.fill(); ctx.stroke();
    // Fluttering tattered crimson battle pennant below spearhead!
    if (!opts?.echo) {
      const pf = asleep ? 0 : Math.sin(t * 7.5) * 2.5;
      ctx.fillStyle = '#a8223a';
      ctx.beginPath();
      ctx.moveTo(-2, -30); ctx.lineTo(-15, -24 + pf); ctx.lineTo(-10, -21 + pf * 0.5); ctx.lineTo(-14, -17 + pf); ctx.lineTo(-2, -22);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Forged broad leaf-shaped steel spearhead + edge glint
    const spg = ctx.createLinearGradient(-7, -54, 7, -32);
    spg.addColorStop(0, opts?.echo ? '#d4fcff' : '#eef6ff');
    spg.addColorStop(0.55, opts?.echo ? '#7ef4ff' : '#9eb4cc');
    spg.addColorStop(1, ironDk);
    ctx.fillStyle = spg;
    ctx.beginPath();
    ctx.moveTo(0, -55); ctx.quadraticCurveTo(8, -43, 5.5, -33); ctx.lineTo(-5.5, -33); ctx.quadraticCurveTo(-8, -43, 0, -55);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.fillRect(-0.8, -50, 1.6, 14);
    // Bony hand gripping the shaft
    ctx.fillStyle = boneHi;
    ctx.beginPath(); ctx.roundRect(-4.6, -4, 9.2, 7.5, 3); ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.restore();
  } else if (kind === 'wraith') {
    // Gölge Tayfı: Sleep = sinks low & fades; Attack = arms spread wide & ghostly pass-through glide; Cast = gathers violet void orb!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const drift = opts?.echo ? 0 : (asleep ? 11 + Math.sin(t * 2.2) * 1.5 : Math.sin(t * 4.5) * 4.5);
    let wrPassX = 0, wrArmSpread = 0, wrFade = 1;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.30) {
        const u = smM(mAtk / 0.30);
        wrArmSpread = u * 13; wrPassX = -u * 5;
      } else if (mAtk < 0.66) {
        const u = eoM((mAtk - 0.30) / 0.36);
        wrArmSpread = 13 + u * 6; wrPassX = -5 + u * 23; wrFade = 1 - Math.sin(u * Math.PI) * 0.42;
      } else {
        const u = smM((mAtk - 0.66) / 0.34);
        wrArmSpread = 19 * (1 - u); wrPassX = 18 * (1 - u);
      }
    }
    ctx.save();
    ctx.translate(50 + wrPassX, 66);
    ctx.rotate(wrPassX * 0.015);
    ctx.translate(-50, -66);
    // Gölgeyken içinden taş görünür; ete bürününce dolar ve kenarı ışır
    const flesh = opts?.solid ?? 1;
    ctx.globalAlpha *= (opts?.echo ? 0.85 : (asleep ? 0.55 : 0.52 + 0.46 * flesh)) * wrFade;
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
    if (opts?.solid && !opts.echo) {
      ctx.save();
      ctx.globalAlpha *= opts.solid;
      ctx.strokeStyle = '#c9a8ff';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.restore();
    }

    // Deep hollow hood face
    ctx.fillStyle = '#080512';
    ctx.beginPath(); ctx.ellipse(50, 41 + drift, 14, 13, 0, 0, Math.PI * 2); ctx.fill();
    // Piercing ghostly spectral eyes (dimmed to thin slits when asleep)
    ctx.fillStyle = opts?.echo ? '#d4fcff' : '#8ef5ff';
    ctx.beginPath();
    ctx.ellipse(43, 40 + drift, 4, asleep ? 0.9 : 2.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(57, 40 + drift, 4, asleep ? 0.9 : 2.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    // Floating spectral wisps beside hands (spread wide on attack, converge to gather dark orb on spell windup!)
    const lxW = castP > 0 ? 24 + castP * 18 : 24 - wrArmSpread;
    const rxW = castP > 0 ? 76 - castP * 18 : 76 + wrArmSpread;
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#c78cff';
    ctx.beginPath();
    ctx.arc(lxW, 52 + drift * 0.7 - wrArmSpread * 0.35, 5 + castP * 2, 0, Math.PI * 2);
    ctx.arc(rxW, 52 - drift * 0.7 - wrArmSpread * 0.35, 5 + castP * 2, 0, Math.PI * 2);
    ctx.fill();
    if (castP > 0 && !opts?.echo) {
      // Visible 0.2s dark spell charge orb gathering in front of Wraith!
      const orbR = 4 + castP * 10;
      const og = ctx.createRadialGradient(54, 48 + drift, 1, 54, 48 + drift, orbR);
      og.addColorStop(0, '#ffffff'); og.addColorStop(0.45, '#b678ff'); og.addColorStop(1, 'rgba(130, 50, 230, 0)');
      ctx.fillStyle = og;
      ctx.beginPath(); ctx.arc(54, 48 + drift, orbR, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'statue') {
    // Forge Stone Knight Statue: dormant = 100% solid motionless stone; Attack = slow heavy windup shedding stone dust + crushing slam!
    const awake = !!opts?.awakened && !opts?.echo;
    const stTop = opts?.echo ? '#7ef4ff' : (awake ? '#8c92a4' : '#7f8799');
    const stMid = opts?.echo ? '#2d7a94' : '#586073';
    const stBot = opts?.echo ? '#143847' : '#313745';
    const bob = awake ? br : 0;
    let stRaise = 0, stAngle = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.48) {
        const u = smM(mAtk / 0.48);
        stRaise = -u * 14; stAngle = -u * 1.15;
      } else if (mAtk < 0.72) {
        const u = eoM((mAtk - 0.48) / 0.24);
        stRaise = -14 + u * 20; stAngle = -1.15 + u * 2.55;
      } else {
        const u = smM((mAtk - 0.72) / 0.28);
        stRaise = 6 * (1 - u); stAngle = 1.40 * (1 - u);
      }
    }

    // Carved square stone pedestal base (planted!)
    fillGradRect(ctx, 24, 79, 52, 12, stMid, stBot, 3); ctx.stroke();
    ctx.fillStyle = stTop; ctx.fillRect(26, 80, 48, 3);
    ctx.save();
    ctx.translate(50 + mDriveX * 0.6, 79 + mDropY * 0.5);
    ctx.rotate(stAngle * 0.14);
    ctx.translate(-50, -79);
    // Armored stone legs & cloak
    fillGradRect(ctx, 32, 44 + bob, 36, 36, stTop, stBot, 6); ctx.stroke();
    // Broad stone pauldrons
    fillGradRect(ctx, 21, 41 + bob, 16, 17, stTop, stMid, 5); ctx.stroke();
    fillGradRect(ctx, 63, 41 + bob, 16, 17, stTop, stMid, 5); ctx.stroke();
    // Carved knight greathelm head
    fillGradRect(ctx, 34, 15 + bob, 32, 27, stTop, stMid, 8); ctx.stroke();
    ctx.fillStyle = '#141720'; ctx.fillRect(39, 26 + bob, 22, 5);
    if (awake) {
      ctx.fillStyle = '#ff6b24'; ctx.fillRect(41, 27 + bob, 6, 3); ctx.fillRect(53, 27 + bob, 6, 3);
      ctx.fillStyle = '#ffe082'; ctx.fillRect(43, 27.5 + bob, 2, 2); ctx.fillRect(55, 27.5 + bob, 2, 2);
      ctx.strokeStyle = '#ff8533'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(46, 48 + bob); ctx.lineTo(52, 56 + bob); ctx.lineTo(48, 66 + bob); ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4;
    }
    // Falling dust specks during heavy windup!
    if (mAtk > 0.05 && mAtk < 0.55 && !opts?.echo) {
      ctx.fillStyle = '#adb6c9';
      ctx.fillRect(36, 46 + mAtk * 45, 3, 3);
      ctx.fillRect(62, 42 + mAtk * 52, 2.5, 2.5);
    }
    // Heavy stone greatsword / stone fist raises slow overhead & slams down!
    const swY = awake ? -6 : 0;
    ctx.save();
    ctx.translate(54, 48 + bob + swY + stRaise);
    ctx.rotate(stAngle);
    ctx.translate(-54, -(48 + bob + swY));
    fillGradRect(ctx, 46, 38 + bob + swY, 8, 42, '#aeb7cc', '#495163', 2); ctx.stroke();
    fillGradRect(ctx, 36, 46 + bob + swY, 28, 6, '#99a3ba', '#414859', 2); ctx.stroke();
    ctx.restore();
    ctx.restore();
  } else if (kind === 'duelist') {
    // Fearless Red Duelist: Salute -> sharp fencing step-lunge -> rapid double thrust -> en-garde recover!
    const enGarde = !!opts?.awakened && !opts?.echo;
    const capeTop = opts?.echo ? '#49a6c4' : '#e0314b';
    const capeBot = opts?.echo ? '#143847' : '#6e1022';
    const coatTop = opts?.echo ? '#3489a6' : '#2d3b66';
    const coatBot = opts?.echo ? '#143847' : '#141b33';
    let dLungeX = 0, rapRot = enGarde ? -0.45 : 0.14, rapExt = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.24) {
        // Formal rapier salute upward
        const u = smM(mAtk / 0.24);
        rapRot = -0.45 - u * 0.85; dLungeX = -u * 3;
      } else if (mAtk < 0.52) {
        // Sharp fencing lunge & 1st thrust
        const u = eoM((mAtk - 0.24) / 0.28);
        rapRot = 1.48; dLungeX = -3 + u * 13; rapExt = u * 16;
      } else if (mAtk < 0.74) {
        // Quick second serial thrust!
        const u = Math.sin(((mAtk - 0.52) / 0.22) * Math.PI);
        rapRot = 1.56; dLungeX = 10 + u * 4; rapExt = 8 + u * 14;
      } else {
        const u = smM((mAtk - 0.74) / 0.26);
        rapRot = 1.56 * (1 - u) + (-0.45) * u; dLungeX = 10 * (1 - u); rapExt = 8 * (1 - u);
      }
    }

    // Tall buckled cavalier boots (planted firmly!)
    fillGradRect(ctx, 34, 71, 12, 19, opts?.echo ? '#2a6f85' : '#4a2b18', '#1f1108', 3); ctx.stroke();
    fillGradRect(ctx, 54, 71, 12, 19, opts?.echo ? '#2a6f85' : '#4a2b18', '#1f1108', 3); ctx.stroke();

    ctx.save();
    ctx.translate(50 + dLungeX, 74 + Math.abs(dLungeX) * 0.18);
    ctx.rotate(dLungeX * 0.018);
    ctx.translate(-50, -74);

    // Flowing crimson velvet shoulder cape
    ctx.fillStyle = capeTop;
    ctx.beginPath();
    ctx.moveTo(32, 42 + br); ctx.quadraticCurveTo(14 - dLungeX, 52 + br, 16 - dLungeX, 82);
    ctx.quadraticCurveTo(32, 78, 42, 74); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Tailored indigo-gold fencing doublet
    fillGradRect(ctx, 31, 43 + br, 38, 32, coatTop, coatBot, 8); ctx.stroke();
    if (!opts?.echo) {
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
      ctx.fillStyle = '#f5f8ff';
      ctx.beginPath();
      ctx.moveTo(37, 15 + br); ctx.quadraticCurveTo(18, 4 + br, 13, 16 + br);
      ctx.quadraticCurveTo(24, 15 + br, 37, 19 + br); ctx.closePath();
      ctx.fill(); ctx.stroke();
    }

    // Gleaming Gold-Hilted Duelist Rapier (salute -> serial thrust!)
    ctx.save();
    ctx.translate(74 + rapExt * 0.65, 56 + br);
    ctx.rotate(rapRot);
    ctx.translate(0, -rapExt * 0.55);
    ctx.fillStyle = opts?.echo ? '#8ef5ff' : '#eef6ff';
    ctx.beginPath(); ctx.moveTo(-2, -38); ctx.lineTo(2.5, -38); ctx.lineTo(3, 6); ctx.lineTo(-3, 6); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#6be4ff' : '#f2be54';
    ctx.beginPath(); ctx.arc(0, 6, 7.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a2b18'; ctx.fillRect(-2.5, 11, 5, 9); ctx.stroke();
    ctx.restore();
    ctx.restore();
  } else if (kind === 'duelist_archer') {
    // Red Duelist's Archer Companion: relaxed lean when passive; Attack = draw bowstring -> aim hold -> release!
    const ready = !!opts?.awakened && !opts?.echo;
    const cloakTop = opts?.echo ? '#49a6c4' : '#2d7a5c';
    const cloakBot = opts?.echo ? '#143847' : '#12382b';
    const trimCol = opts?.echo ? '#8ef5ff' : '#f2be54';
    let bowPull = ready ? 0.35 : 0;
    let showArrow = true;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.48) bowPull = 0.35 + smM(mAtk / 0.48) * 0.65; // Draw back!
      else if (mAtk < 0.66) bowPull = 1.0; // Hold aim steady!
      else { bowPull = Math.max(0, 1 - eoM((mAtk - 0.66) / 0.14)); showArrow = false; } // Release!
    }

    // Tall leather ranger boots (planted!)
    fillGradRect(ctx, 35, 72, 11, 18, opts?.echo ? '#2a6f85' : '#57361e', '#24140a', 3); ctx.stroke();
    fillGradRect(ctx, 54, 72, 11, 18, opts?.echo ? '#2a6f85' : '#57361e', '#24140a', 3); ctx.stroke();

    ctx.save();
    ctx.translate(50 - bowPull * 3.5, 74);
    ctx.rotate(!ready && mAtk === 0 ? -0.07 : -bowPull * 0.08);
    ctx.translate(-50, -74);

    // Hunter's quiver peeking behind shoulder
    ctx.fillStyle = opts?.echo ? '#2a6f85' : '#6e4223';
    ctx.beginPath(); ctx.roundRect(22, 27 + br, 10, 26, 3); ctx.fill(); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = '#e63956';
      ctx.fillRect(23, 21 + br, 3, 7); ctx.fillRect(27, 22 + br, 3, 6);
    }

    // Forest-emerald velvet doublet with crimson shoulder sash & plump golden coin pouch!
    fillGradRect(ctx, 32, 43 + br, 36, 31, cloakTop, cloakBot, 8); ctx.stroke();
    if (!opts?.echo) {
      ctx.fillStyle = '#c92a45';
      ctx.beginPath(); ctx.moveTo(33, 44 + br); ctx.lineTo(44, 44 + br); ctx.lineTo(66, 68 + br); ctx.lineTo(56, 70 + br); ctx.closePath(); ctx.fill();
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

    // Poised curved hunting bow + flexing string & nocked arrow!
    const pullX = 5 - bowPull * 15;
    ctx.save();
    ctx.translate(72, 54 + br);
    ctx.strokeStyle = INK; ctx.lineWidth = 6.5;
    ctx.beginPath(); ctx.arc(-4 - bowPull * 2, 0, 22 - bowPull * 1.5, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = opts?.echo ? '#7ef4ff' : '#a8602a'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(-4 - bowPull * 2, 0, 22 - bowPull * 1.5, -1.15, 1.15); ctx.stroke();
    ctx.strokeStyle = '#e8eef8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(5, -20); ctx.lineTo(pullX, 0); ctx.lineTo(5, 20); ctx.stroke();
    if (showArrow) {
      ctx.strokeStyle = opts?.echo ? '#b8f7ff' : '#ffe082'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(pullX, 0); ctx.lineTo(pullX + 26, 0); ctx.stroke();
      ctx.fillStyle = trimCol;
      ctx.beginPath(); ctx.moveTo(pullX + 29, 0); ctx.lineTo(pullX + 22, -4); ctx.lineTo(pullX + 22, 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  } else if (kind === 'deer') {
    // Orman Geyiği (Graceful Forest Stag): slender hoofed legs at y=90, russet coat, white bobtail, alert ears & branching antlers!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const coatHi = opts?.echo ? '#7ef4ff' : '#c98249';
    const coatMid = opts?.echo ? '#3489a6' : '#9c5b2b';
    const coatDk = opts?.echo ? '#143847' : '#5e3315';
    const bellyCol = opts?.echo ? '#b8f7ff' : '#f2dfc0';
    const antlerCol = opts?.echo ? '#d4fcff' : '#e8dcc0';
    const dBob = asleep ? 2.5 : Math.sin(t * 4.5) * 1.4;
    const earTwitch = asleep ? 0 : Math.sin(t * 9) * 0.08;

    // 1. Four slender hoofed legs planted firmly at y=90
    for (const [lx, isFront] of [[33, false], [42, false], [58, true], [66, true]] as const) {
      ctx.fillStyle = isFront ? coatHi : coatMid;
      ctx.beginPath(); ctx.roundRect(lx - 2.6, 67, 5.2, 19, 2); ctx.fill(); ctx.stroke();
      // Dark cloven hooves
      ctx.fillStyle = '#241812';
      ctx.fillRect(lx - 2.8, 84.5, 5.6, 5.2); ctx.strokeRect(lx - 2.8, 84.5, 5.6, 5.2);
    }

    // 2. White fluffy bobtail on rear left
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(26, 57 + dBob); ctx.quadraticCurveTo(17, 52 + dBob, 21, 63 + dBob); ctx.closePath();
    ctx.fill(); ctx.stroke();

    // 3. Lithe russet-chestnut body + warm cream belly & pale meadow spots
    const bg = ctx.createLinearGradient(50, 48 + dBob, 50, 74 + dBob);
    bg.addColorStop(0, coatHi); bg.addColorStop(0.65, coatMid); bg.addColorStop(1, coatDk);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.ellipse(49, 61 + dBob, 24, 13.5, -0.05, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bellyCol;
    ctx.beginPath(); ctx.ellipse(49, 68 + dBob, 16, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    if (!opts?.echo) {
      ctx.fillStyle = 'rgba(245, 224, 190, 0.65)';
      for (const [sx, sy] of [[38, 57], [46, 55], [53, 58], [43, 61]]) {
        ctx.beginPath(); ctx.arc(sx, sy + dBob, 2.1, 0, Math.PI * 2); ctx.fill();
      }
    }

    // 4. Graceful upright neck + alert stag head + branching antlers!
    ctx.save();
    ctx.translate(65, 52 + dBob);
    ctx.rotate(asleep ? 0.25 : Math.sin(t * 2.5) * 0.04);
    ctx.translate(-65, -(52 + dBob));

    // Neck
    ctx.fillStyle = coatHi;
    ctx.beginPath();
    ctx.moveTo(57, 55 + dBob); ctx.lineTo(64, 33 + dBob); ctx.lineTo(74, 35 + dBob); ctx.lineTo(71, 58 + dBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bellyCol;
    ctx.beginPath(); ctx.moveTo(68, 40 + dBob); ctx.lineTo(73, 41 + dBob); ctx.lineTo(71, 55 + dBob); ctx.lineTo(66, 53 + dBob); ctx.closePath(); ctx.fill();

    // Branching Crown Antlers!
    ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
    const drawAntlers = () => {
      ctx.beginPath();
      // Back antler
      ctx.moveTo(64, 27 + dBob); ctx.quadraticCurveTo(56, 17 + dBob, 53, 8 + dBob);
      ctx.moveTo(58, 19 + dBob); ctx.lineTo(62, 11 + dBob);
      ctx.moveTo(55, 14 + dBob); ctx.lineTo(48, 13 + dBob);
      // Front antler
      ctx.moveTo(71, 26 + dBob); ctx.quadraticCurveTo(78, 16 + dBob, 84, 7 + dBob);
      ctx.moveTo(77, 17 + dBob); ctx.lineTo(74, 9 + dBob);
      ctx.moveTo(80, 13 + dBob); ctx.lineTo(88, 12 + dBob);
      ctx.stroke();
    };
    drawAntlers();
    ctx.strokeStyle = antlerCol; ctx.lineWidth = 2.6;
    drawAntlers();
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6;

    // Alert twitching ears
    ctx.save();
    ctx.translate(62, 29 + dBob); ctx.rotate(earTwitch);
    ctx.fillStyle = coatMid;
    ctx.beginPath(); ctx.ellipse(-5, -3, 6, 3.2, -0.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Sculpted Stag Head & Muzzle
    ctx.fillStyle = coatHi;
    ctx.beginPath();
    ctx.moveTo(62, 26 + dBob); ctx.quadraticCurveTo(72, 24 + dBob, 83, 32 + dBob);
    ctx.quadraticCurveTo(86, 37 + dBob, 80, 40 + dBob);
    ctx.lineTo(65, 39 + dBob); ctx.quadraticCurveTo(59, 34 + dBob, 62, 26 + dBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Dark velvet nose + gentle dark eye with glint
    ctx.fillStyle = '#1b1410';
    ctx.beginPath(); ctx.arc(82.5, 35.5 + dBob, 2.6, 0, Math.PI * 2); ctx.fill();
    if (!asleep) {
      ctx.fillStyle = '#120d0a'; ctx.beginPath(); ctx.arc(71.5, 31.5 + dBob, 2.7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(72.3, 30.8 + dBob, 1, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'crypt_archer') {
    // 6.1 Mahzen Okçusu: hooded skeletal bone-archer with animated draw -> release -> bowstring twang!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const aiming = !!opts?.aiming && !opts?.echo;
    let drawBack = aiming ? 0.92 : 0.14;
    let arrowNocked = !asleep;
    let stringTwang = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.52) {
        const u = smM(mAtk / 0.52);
        drawBack = 0.25 + u * 0.85;
        arrowNocked = true;
      } else {
        const u = (mAtk - 0.52) / 0.48;
        drawBack = Math.max(0, (1 - u * 4.5) * 0.2);
        arrowNocked = false;
        stringTwang = Math.sin(u * Math.PI * 6) * (1 - u) * 5.2;
      }
    }
    const boneHi = opts?.echo ? '#a8f8ff' : '#efe7d4';
    const boneDk = opts?.echo ? '#1c5369' : '#857964';
    const cloakHi = opts?.echo ? '#3f95b0' : '#3a4654';
    const cloakDk = opts?.echo ? '#123240' : '#1b222b';
    const aBob = asleep ? 2 : Math.sin(t * 3.6) * 1.2;

    // Planted skeletal boots
    ctx.fillStyle = boneDk;
    ctx.beginPath(); ctx.roundRect(35, 81, 10, 9, 3); ctx.roundRect(54, 81, 10, 9, 3); ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.translate(50, 74 + (asleep ? 6 : 0));
    if (asleep) ctx.rotate(0.14);
    ctx.translate(-50, -74);

    // Back arrow quiver with feathered fletching
    ctx.save();
    ctx.translate(33, 52 + aBob); ctx.rotate(-0.42);
    fillGradRect(ctx, -5, -18, 9, 24, '#75502f', '#3d2511', 2); ctx.stroke();
    ctx.fillStyle = '#d94c5b';
    ctx.fillRect(-4, -24, 3, 7); ctx.fillRect(0, -25, 3, 7);
    ctx.restore();

    // Tattered hooded crypt cloak
    const cg = ctx.createLinearGradient(28, 36, 68, 84);
    cg.addColorStop(0, cloakHi); cg.addColorStop(1, cloakDk);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(34, 42 + aBob); ctx.lineTo(64, 42 + aBob);
    ctx.lineTo(68, 82); ctx.lineTo(57, 77); ctx.lineTo(50, 83); ctx.lineTo(42, 77); ctx.lineTo(30, 82);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Ribcage peeking through cloak
    ctx.fillStyle = '#0e1118';
    ctx.beginPath(); ctx.roundRect(42, 46 + aBob, 16, 17, 4); ctx.fill();
    ctx.fillStyle = boneHi;
    for (let i = 0; i < 3; i++) ctx.fillRect(44, 49 + i * 4.8 + aBob, 12, 2.2);

    // Deep pointed crypt hood + skull face
    ctx.fillStyle = cloakHi;
    ctx.beginPath();
    ctx.moveTo(34, 38 + aBob); ctx.quadraticCurveTo(36, 14 + aBob, 50, 11 + aBob);
    ctx.quadraticCurveTo(64, 15 + aBob, 66, 38 + aBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0c0e14';
    ctx.beginPath(); ctx.ellipse(51, 30 + aBob, 10, 9.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = boneHi;
    ctx.beginPath(); ctx.arc(51, 28 + aBob, 7.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(46.5, 33 + aBob, 9, 4.5);
    // Eye sockets (glint sharp crimson-gold while aiming!)
    ctx.fillStyle = '#0a0b12';
    ctx.beginPath(); ctx.arc(48, 28 + aBob, 2.3, 0, Math.PI * 2); ctx.arc(54.5, 28 + aBob, 2.3, 0, Math.PI * 2); ctx.fill();
    if (!asleep && !opts?.echo) {
      ctx.fillStyle = aiming ? '#ff4a68' : '#f2c15a';
      ctx.beginPath(); ctx.arc(48.3, 28 + aBob, aiming ? 1.5 : 1.0, 0, Math.PI * 2); ctx.arc(54.8, 28 + aBob, aiming ? 1.5 : 1.0, 0, Math.PI * 2); ctx.fill();
    }

    // Yew Longbow, Drawing Skeletal Arm & Nocked Steel Arrow (draws back -> releases -> vibrating bowstring!)
    const bowX = 68;
    const bowY = 53 + aBob;
    const pull = drawBack * 12;
    const strMidX = bowX - 4 - pull + stringTwang;
    // Skeletal bow-holding front arm & drawing back arm
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.fillStyle = boneHi;
    ctx.beginPath(); ctx.roundRect(54, bowY - 3, 14, 5.5, 2.5); ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(46, bowY - 1); ctx.lineTo(strMidX + 2, bowY - 2); ctx.lineTo(strMidX + 2, bowY + 3.5); ctx.lineTo(46, bowY + 4.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
    ctx.beginPath(); ctx.moveTo(bowX - 2, bowY - 22); ctx.quadraticCurveTo(bowX + 14 + drawBack * 3.5, bowY, bowX - 2, bowY + 22); ctx.stroke();
    ctx.strokeStyle = opts?.echo ? '#7ef4ff' : '#a66d37'; ctx.lineWidth = 3.1;
    ctx.beginPath(); ctx.moveTo(bowX - 2, bowY - 22); ctx.quadraticCurveTo(bowX + 14 + drawBack * 3.5, bowY, bowX - 2, bowY + 22); ctx.stroke();
    ctx.strokeStyle = '#e3ddd0'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(bowX - 2, bowY - 21); ctx.lineTo(strMidX, bowY); ctx.lineTo(bowX - 2, bowY + 21); ctx.stroke();
    // Skeletal gripping fingers on bowstring
    ctx.fillStyle = boneHi; ctx.strokeStyle = INK; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.arc(strMidX, bowY, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (arrowNocked) {
      ctx.strokeStyle = '#d6c6a8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(strMidX, bowY); ctx.lineTo(bowX + 18 - pull * 0.35, bowY); ctx.stroke();
      ctx.fillStyle = aiming || mAtk > 0 ? '#ff6b80' : '#dce8f5';
      ctx.beginPath();
      ctx.moveTo(bowX + 23 - pull * 0.35, bowY);
      ctx.lineTo(bowX + 15 - pull * 0.35, bowY - 3.6);
      ctx.lineTo(bowX + 15 - pull * 0.35, bowY + 3.6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  } else if (kind === 'spore_sac') {
    // 6.2 Spor Kesesi: swollen toxic fungal pod that visibly swells -> contracts -> puffs spores from top vent on attack!
    const asleep = !!opts?.sleeping && !opts?.echo;
    let sxScale = 1 + (asleep || opts?.echo ? 0 : Math.sin(t * 4.5) * 0.055);
    let syScale = 1 - (asleep || opts?.echo ? 0 : Math.sin(t * 4.5) * 0.048);
    let puffProg = 0;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.38) {
        const u = smM(mAtk / 0.38);
        sxScale = 1 + u * 0.24;
        syScale = 1 + u * 0.16;
      } else if (mAtk < 0.64) {
        const u = eoM((mAtk - 0.38) / 0.26);
        sxScale = 1.24 - u * 0.42;
        syScale = 1.16 - u * 0.36;
        puffProg = u;
      } else {
        const u = smM((mAtk - 0.64) / 0.36);
        sxScale = 0.82 + u * 0.18;
        syScale = 0.80 + u * 0.20;
        puffProg = Math.max(0, 1 - u * 1.4);
      }
    }
    const sacHi = opts?.echo ? '#7ef4ff' : '#96c951';
    const sacMid = opts?.echo ? '#2a8aa6' : '#537a32';
    const sacDk = opts?.echo ? '#103545' : '#263b1c';
    const blisterCol = opts?.echo ? '#c8fbff' : '#d5ff66';

    ctx.save();
    ctx.translate(50, 86);
    ctx.scale(sxScale, syScale);
    ctx.translate(-50, -86);

    ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
    ctx.beginPath();
    ctx.moveTo(30, 84); ctx.quadraticCurveTo(20, 88, 16, 84);
    ctx.moveTo(70, 84); ctx.quadraticCurveTo(80, 88, 84, 84);
    ctx.moveTo(42, 86); ctx.lineTo(38, 91);
    ctx.moveTo(58, 86); ctx.lineTo(62, 91);
    ctx.stroke();
    ctx.strokeStyle = sacDk; ctx.lineWidth = 2.6; ctx.stroke();

    ctx.strokeStyle = INK; ctx.lineWidth = 4.2;
    const sg = ctx.createRadialGradient(44, 48, 6, 50, 62, 34);
    sg.addColorStop(0, sacHi); sg.addColorStop(0.58, sacMid); sg.addColorStop(1, sacDk);
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(24, 84);
    ctx.bezierCurveTo(14, 62, 22, 32, 50, 29);
    ctx.bezierCurveTo(78, 32, 86, 62, 76, 84);
    ctx.quadraticCurveTo(50, 91, 24, 84);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = opts?.echo ? '#2a6f85' : '#4a3052';
    ctx.beginPath();
    ctx.ellipse(50, 32, 20, 7.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#140c18';
    ctx.beginPath(); ctx.ellipse(50, 31, 9, 3.2, 0, 0, Math.PI * 2); ctx.fill();

    const blisters: Array<[number, number, number]> = [[36, 54, 6.2], [62, 50, 5.5], [50, 66, 7.0], [34, 72, 4.4], [66, 70, 4.8]];
    for (let i = 0; i < blisters.length; i++) {
      const [bx, by, br0] = blisters[i];
      const brP = br0 * (1 + (asleep ? 0 : Math.sin(t * 5.2 + i * 1.4) * 0.14));
      ctx.fillStyle = blisterCol;
      ctx.beginPath(); ctx.arc(bx, by, brP, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(bx - brP * 0.3, by - brP * 0.3, Math.max(1.2, brP * 0.28), 0, Math.PI * 2); ctx.fill();
    }

    if (!asleep && !opts?.echo) {
      for (let s = 0; s < 3; s++) {
        const ph = (t * 0.75 + s * 0.33) % 1;
        ctx.fillStyle = s % 2 === 0 ? '#c5ff5e' : '#a86ee8';
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.78;
        ctx.beginPath(); ctx.arc(43 + s * 7 + Math.sin(t * 3 + s) * 4, 28 - ph * 18, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      if (puffProg > 0.05) {
        // Erupting toxic spore burst spraying out of the top vent during attack squeeze!
        ctx.globalAlpha = Math.min(1, puffProg * 1.15);
        for (let k = -2; k <= 2; k++) {
          const sx = 50 + k * (7 + puffProg * 12);
          const sy = 27 - puffProg * (18 - Math.abs(k) * 3);
          ctx.fillStyle = k % 2 === 0 ? '#d8ff66' : '#a464e8';
          ctx.beginPath(); ctx.arc(sx, sy, 3.8 + puffProg * 2.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  } else if (kind === 'grave_priest') {
    // 6.3 Mezar Rahibi: tall veiled funerary necromancer in tattered violet-charcoal vestments & bone-skull censer staff!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const ch = !!opts?.channeling && !opts?.echo;
    const pBob = asleep ? 2 : Math.sin(t * 3.0) * 2.0;
    const robeHi = opts?.echo ? '#6be4ff' : '#5e437a';
    const robeMid = opts?.echo ? '#2a7894' : '#322245';
    const robeDk = opts?.echo ? '#103545' : '#160f21';
    const trimGold = opts?.echo ? '#9cf5ff' : '#c9a455';

    ctx.save();
    ctx.translate(0, pBob);
    const rg = ctx.createLinearGradient(28, 30, 72, 88);
    rg.addColorStop(0, robeHi); rg.addColorStop(0.55, robeMid); rg.addColorStop(1, robeDk);
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(35, 36); ctx.lineTo(65, 36);
    ctx.quadraticCurveTo(73, 66, 75, 88);
    ctx.lineTo(64, 83); ctx.lineTo(56, 89); ctx.lineTo(48, 84); ctx.lineTo(39, 89); ctx.lineTo(25, 87);
    ctx.quadraticCurveTo(27, 66, 35, 36);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = opts?.echo ? '#4cc2db' : '#241733';
    ctx.fillRect(45, 39, 10, 44);
    ctx.strokeStyle = trimGold; ctx.lineWidth = 1.8;
    ctx.strokeRect(45, 39, 10, 44);
    ctx.beginPath();
    ctx.moveTo(50, 46); ctx.lineTo(50, 62);
    ctx.moveTo(46.5, 51); ctx.lineTo(53.5, 51);
    ctx.stroke();

    ctx.strokeStyle = INK; ctx.lineWidth = 4.0;
    ctx.fillStyle = robeHi;
    ctx.beginPath();
    ctx.moveTo(34, 38); ctx.quadraticCurveTo(36, 12, 50, 7);
    ctx.quadraticCurveTo(64, 12, 66, 38);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.fillStyle = opts?.echo ? '#b8f7ff' : '#e8dec8';
    ctx.beginPath();
    ctx.moveTo(42, 22); ctx.quadraticCurveTo(50, 18, 58, 22);
    ctx.lineTo(56, 35); ctx.lineTo(50, 39); ctx.lineTo(44, 35);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#0e0914';
    ctx.beginPath(); ctx.ellipse(46.5, 27, 2.3, 2.8, 0, 0, Math.PI * 2); ctx.ellipse(53.5, 27, 2.3, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    if (!asleep && !opts?.echo) {
      ctx.fillStyle = ch ? '#e69cff' : '#a85cff';
      ctx.beginPath(); ctx.arc(46.5, 27, ch ? 1.8 : 1.1, 0, Math.PI * 2); ctx.arc(53.5, 27, ch ? 1.8 : 1.1, 0, Math.PI * 2); ctx.fill();
    }

    const armRaise = ch ? 1 : (castP > 0 ? Math.sin(castP * Math.PI) : (mAtk > 0 ? Math.sin(mAtk * Math.PI) * 0.85 : 0));
    const staffLift = ch ? -14 + Math.sin(t * 9) * 2.5 : -armRaise * 11;
    // Left ritual arm visibly lifts high overhead during resurrection ritual & spellcasting!
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4;
    ctx.fillStyle = robeHi;
    const lHandX = 27 - armRaise * 5;
    const lHandY = 58 - armRaise * 32;
    ctx.beginPath();
    ctx.moveTo(35, 42); ctx.lineTo(lHandX + 5, lHandY); ctx.lineTo(lHandX - 4, lHandY + 6); ctx.lineTo(31, 52);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = opts?.echo ? '#b8f7ff' : '#e8dec8';
    ctx.beginPath(); ctx.arc(lHandX, lHandY + 1, 3.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (armRaise > 0.35 && !opts?.echo) {
      const hg = ctx.createRadialGradient(lHandX, lHandY - 2, 1, lHandX, lHandY - 2, 9 * armRaise);
      hg.addColorStop(0, '#fff2ff'); hg.addColorStop(0.55, 'rgba(184, 77, 255, 0.75)'); hg.addColorStop(1, 'rgba(130, 40, 210, 0)');
      ctx.fillStyle = hg; ctx.beginPath(); ctx.arc(lHandX, lHandY - 2, 9 * armRaise, 0, Math.PI * 2); ctx.fill();
    }

    // Right staff-holding ritual arm
    const rHandX = 72 + armRaise * 2;
    const rHandY = 56 + staffLift;
    ctx.fillStyle = robeHi;
    ctx.beginPath();
    ctx.moveTo(64, 42); ctx.lineTo(rHandX + 4, rHandY - 3); ctx.lineTo(rHandX - 2, rHandY + 5); ctx.lineTo(61, 52);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    ctx.save();
    ctx.translate(76, 56 + staffLift);
    ctx.rotate(ch ? 0.04 : 0.16 - armRaise * 0.12);
    ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 32); ctx.stroke();
    ctx.strokeStyle = opts?.echo ? '#6be4ff' : '#6e5239'; ctx.lineWidth = 3.0; ctx.stroke();
    ctx.strokeStyle = trimGold; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(0, -37, 8, 0.25, Math.PI - 0.25, false); ctx.stroke();
    if (!opts?.echo) {
      const fr = ch ? 11 + Math.sin(t * 14) * 3 : 6;
      const fg = ctx.createRadialGradient(0, -40, 1, 0, -40, fr);
      fg.addColorStop(0, ch ? '#fff2ff' : '#e0aaff');
      fg.addColorStop(0.5, ch ? '#b84dff' : '#7b32c4');
      fg.addColorStop(1, 'rgba(130, 40, 210, 0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, -40, fr, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    ctx.restore();
  } else if (kind === 'chain_warden') {
    // 6.5 Patron — Zincirli Gardiyan (Kat 5 Boss): hulking iron-masked dungeon jailer bound in heavy chains!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const phase = opts?.bossPhase ?? 1;
    const spinning = !!opts?.bossSpinning && !opts?.echo;
    const snapped = phase === 3;
    const bBob = asleep ? 2 : (spinning ? -2 + Math.sin(t * 15) * 1.4 : Math.sin(t * 3.0) * 1.5);
    const ironHi = opts?.echo ? '#7ef4ff' : (snapped ? '#a66d78' : '#8594ab');
    const ironMid = opts?.echo ? '#3489a6' : (snapped ? '#5c333c' : '#4a5568');
    const ironDk = opts?.echo ? '#143847' : '#1b202b';
    const bronzeTrim = opts?.echo ? '#9cf5ff' : '#c99342';

    ctx.save();
    ctx.translate(50, 90);
    ctx.scale(1.12, 1.12);
    ctx.translate(-50, -90);

    fillGradRect(ctx, 27, 74, 17, 15, ironMid, ironDk, 4); ctx.stroke();
    fillGradRect(ctx, 56, 74, 17, 15, ironMid, ironDk, 4); ctx.stroke();

    ctx.save();
    ctx.translate(50 + mDriveX, 74 + mDropY);
    ctx.rotate(mLean);
    ctx.translate(-50, -74);

    ctx.fillStyle = opts?.echo ? '#1b5063' : '#2b1e24';
    ctx.beginPath();
    ctx.moveTo(32, 62 + bBob); ctx.lineTo(68, 62 + bBob);
    ctx.lineTo(72, 83); ctx.lineTo(50, 79); ctx.lineTo(28, 83);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    fillGradRect(ctx, 26, 36 + bBob, 48, 30, ironHi, ironDk, 9); ctx.stroke();
    fillGradRect(ctx, 16, 34 + bBob, 16, 17, ironHi, ironDk, 6); ctx.stroke();
    fillGradRect(ctx, 68, 34 + bBob, 16, 17, ironHi, ironDk, 6); ctx.stroke();

    ctx.strokeStyle = INK; ctx.lineWidth = 6.2;
    ctx.beginPath();
    if (!snapped) {
      ctx.moveTo(24, 39 + bBob); ctx.lineTo(74, 62 + bBob);
      ctx.moveTo(76, 39 + bBob); ctx.lineTo(26, 62 + bBob);
    } else {
      ctx.moveTo(24, 39 + bBob); ctx.lineTo(36, 52 + bBob);
      ctx.moveTo(76, 39 + bBob); ctx.lineTo(64, 52 + bBob);
    }
    ctx.stroke();
    ctx.strokeStyle = '#9aa8bf'; ctx.lineWidth = 2.8;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);

    fillGradRect(ctx, 44, 46 + bBob, 12, 13, bronzeTrim, '#5e3c14', 2); ctx.stroke();
    ctx.fillStyle = '#0e1118';
    ctx.beginPath(); ctx.arc(50, 52 + bBob, 2.1, 0, Math.PI * 2); ctx.fill();

    fillGradRect(ctx, 36, 14 + bBob, 28, 25, ironHi, ironDk, 6); ctx.stroke();
    ctx.fillStyle = '#090b12';
    ctx.fillRect(40, 22 + bBob, 20, 10);
    ctx.strokeStyle = ironMid; ctx.lineWidth = 1.8;
    for (let vx = 44; vx <= 56; vx += 4) {
      ctx.beginPath(); ctx.moveTo(vx, 22 + bBob); ctx.lineTo(vx, 32 + bBob); ctx.stroke();
    }
    if (!asleep && !opts?.echo) {
      ctx.fillStyle = snapped ? '#ff3858' : (spinning ? '#ffae42' : '#ff6b42');
      ctx.beginPath(); ctx.arc(45.5, 27 + bBob, 2.2, 0, Math.PI * 2); ctx.arc(54.5, 27 + bBob, 2.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = INK; ctx.lineWidth = 3.8;
    ctx.fillStyle = ironHi;
    ctx.beginPath(); ctx.moveTo(36, 20 + bBob); ctx.quadraticCurveTo(25, 16 + bBob, 24, 6 + bBob); ctx.quadraticCurveTo(32, 11 + bBob, 39, 15 + bBob); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(64, 20 + bBob); ctx.quadraticCurveTo(75, 16 + bBob, 76, 6 + bBob); ctx.quadraticCurveTo(68, 11 + bBob, 61, 15 + bBob); ctx.closePath(); ctx.fill(); ctx.stroke();

    if (spinning) {
      const ang = t * 14;
      const cx = 78, cy = 40 + bBob;
      const bx = cx + Math.cos(ang) * 24;
      const by = cy + Math.sin(ang) * 10 - 12;
      ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = '#c9d6ea'; ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#384152'; ctx.strokeStyle = INK; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(bx, by, 6.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff6b42';
      ctx.beginPath(); ctx.arc(bx, by, 2.2, 0, Math.PI * 2); ctx.fill();
    } else {
      const swing = Math.sin(t * 3.8) * 3;
      ctx.strokeStyle = INK; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.moveTo(78, 52 + bBob); ctx.quadraticCurveTo(84 + swing, 68, 79 + swing * 1.3, 82); ctx.stroke();
      ctx.strokeStyle = '#9aa8bf'; ctx.lineWidth = 2.6;
      ctx.setLineDash([4, 3]); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#4a5568'; ctx.strokeStyle = INK; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(79 + swing * 1.3, 83, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }

    ctx.restore();
    ctx.restore();
  } else if (clanOfKind(kind)) {
    drawClanFigure(ctx, clanOfKind(kind)!, t, {
      wp, coil: mCoil, atk: opts?.echo ? 0 : mAtk, cast: castP, sleeping: !!opts?.sleeping && !opts?.echo, poised: !!opts?.charging && !opts?.echo,
      guard: !!opts?.shell && !opts?.echo && !stunned, lead: !!opts?.leader, envoy: false,
    });
  } else if (isLateMonster(kind)) {
    drawLateMonster(ctx, kind, t, {
      wp, coil: mCoil, atk: opts?.echo ? 0 : mAtk, cast: castP, sleeping: !!opts?.sleeping && !opts?.echo, poised: false, soaked: false, shell: false, ink: INK,
    }, opts?.late ?? makeLateView());
  } else if (isBiomeMonster(kind)) {
    drawBiomeMonster(ctx, kind, t, {
      wp, coil: mCoil, atk: opts?.echo ? 0 : mAtk, cast: castP,
      sleeping: !!opts?.sleeping && !opts?.echo,
      poised: !!opts?.charging && !opts?.echo,
      soaked: !!opts?.soaked && !opts?.echo,
      shell: !!opts?.shell && !opts?.echo,
      remembered: opts?.remembered,
      ink: INK,
    });
  } else if (isLegacyNormalMonster(kind)) {
    drawLegacyNormalMonster(ctx, kind, t, {
      wp, coil: mCoil, atk: opts?.echo ? 0 : mAtk, cast: castP,
      sleeping: !!opts?.sleeping && !opts?.echo,
      poised: !!opts?.charging && !opts?.echo,
      soaked: !!opts?.soaked && !opts?.echo,
      submerged: !!opts?.submerged && !opts?.echo,
      inMoonbeam: !!opts?.inMoonbeam && !opts?.echo,
      echo: !!opts?.echo,
      ink: INK,
    });
  } else if (isBiomeBoss(kind)) {
    drawBiomeBoss(ctx, kind, t, {
      wp, atk: opts?.echo ? 0 : mAtk, cast: castP,
      sleeping: !!opts?.sleeping && !opts?.echo,
      poised: !!opts?.charging && !opts?.echo,
      soaked: !!opts?.soaked && !opts?.echo,
      bossPhase: opts?.bossPhase ?? 1,
      echo: !!opts?.echo,
      ink: INK,
      heroGear: opts?.heroGear,
      drawHeroFn: drawHeroModular,
    });
  } else {
    // UPGRADED Boşluk Muhafızı (Void Warden): towering abyssal obsidian-amethyst juggernaut, horned crown helm, molten chest core, spiked pauldrons & rune greataxe!
    const asleep = !!opts?.sleeping && !opts?.echo;
    const chg = !!opts?.charging && !opts?.echo;
    const chgPulse = chg ? 0.5 + 0.5 * Math.sin(t * 16) : 0;
    const tremorX = chg ? Math.sin(t * 42) * 1.3 : 0;
    const wBob = asleep ? 2 : (chg ? -2.5 + Math.sin(t * 14) * 1.2 : Math.sin(t * 2.8) * 1.6);
    const capeSway = asleep ? 0 : (chg ? -7 - chgPulse * 4 : Math.sin(t * 2.8) * 4.5 - mCoil * 7);

    const obsHi = opts?.echo ? '#6be4ff' : '#7b62ab';
    const obsMid = opts?.echo ? '#3489a6' : '#433166';
    const obsDk = opts?.echo ? '#143847' : '#181129';
    const goldTrim = opts?.echo ? '#8ef5ff' : '#e6b84c';
    const magmaCol = chg ? '#ff7040' : '#ff2a5a';

    // 1. Billowing Tattered Abyssal War Cape behind juggernaut frame
    ctx.fillStyle = opts?.echo ? '#103545' : '#261438';
    ctx.beginPath();
    ctx.moveTo(22, 42 + wBob);
    ctx.quadraticCurveTo(10 + capeSway, 64, 13 + capeSway, 87);
    ctx.lineTo(27 + capeSway * 0.6, 81);
    ctx.lineTo(40 + capeSway * 0.3, 88);
    ctx.lineTo(60, 82);
    ctx.lineTo(78, 86);
    ctx.quadraticCurveTo(84, 64, 78, 42 + wBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // 2. Heavy Fluted Obsidian Greaves with Knee-Spikes (planted solidly at y=90!)
    for (const [gx, side] of [[28, -1], [55, 1]] as const) {
      fillGradRect(ctx, gx, 70, 17, 20, obsMid, obsDk, 4); ctx.stroke();
      // Knee armor guard + gold rim
      ctx.fillStyle = obsHi;
      ctx.beginPath();
      ctx.moveTo(gx + 8.5, 67); ctx.lineTo(gx + 16, 73); ctx.lineTo(gx + 8.5, 79); ctx.lineTo(gx + 1, 73);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = goldTrim;
      ctx.fillRect(gx + 2, 85.5, 13, 2.8);
      if (side) { /* keep alignment */ }
    }

    // 3. Pivoting Massive Armored Torso, Spiked Pauldrons, Horned Crown Helm & Void Greataxe!
    ctx.save();
    ctx.translate(50 + mDriveX + tremorX, 72 + mDropY);
    ctx.rotate(mLean + (chg ? -0.14 : asleep ? 0.08 : 0));
    ctx.translate(-50, -72);

    // Sculpted layered obsidian breastplate + armored waist tassets
    const cg = ctx.createLinearGradient(50, 36 + wBob, 50, 76 + wBob);
    cg.addColorStop(0, obsHi); cg.addColorStop(0.5, obsMid); cg.addColorStop(1, obsDk);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(24, 41 + wBob); ctx.lineTo(76, 41 + wBob);
    ctx.lineTo(72, 72 + wBob); ctx.lineTo(50, 79 + wBob); ctx.lineTo(28, 72 + wBob);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Heavy gilded war belt + crimson waist tabard
    ctx.fillStyle = obsDk; ctx.fillRect(28, 63 + wBob, 44, 6); ctx.strokeRect(28, 63 + wBob, 44, 6);
    ctx.fillStyle = goldTrim; ctx.beginPath(); ctx.roundRect(44, 62 + wBob, 12, 8.5, 2); ctx.fill(); ctx.stroke();

    // Burning Molten Void Core embedded in chest (pulses bright orange-white on Charge!)
    if (!opts?.echo) {
      const coreR = chg ? 11 + chgPulse * 4 : 7.5;
      const mg = ctx.createRadialGradient(50, 52 + wBob, 1, 50, 52 + wBob, coreR);
      mg.addColorStop(0, chg ? '#fff5b8' : '#ff94ad');
      mg.addColorStop(0.45, magmaCol);
      mg.addColorStop(1, 'rgba(255,30,70,0)');
      ctx.fillStyle = mg;
      ctx.beginPath(); ctx.arc(50, 52 + wBob, coreR, 0, Math.PI * 2); ctx.fill();
      // Carved diamond rune housing
      ctx.fillStyle = chg ? '#ffe680' : '#ff3d68';
      ctx.beginPath();
      ctx.moveTo(50, 44.5 + wBob); ctx.lineTo(56, 52 + wBob); ctx.lineTo(50, 59.5 + wBob); ctx.lineTo(44, 52 + wBob);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Towering Layered Spiked Pauldrons (rise slightly when charging!)
    const pLift = chg ? -3.5 : 0;
    for (const side of [-1, 1] as const) {
      const px = side === -1 ? 23 : 77;
      ctx.fillStyle = obsHi;
      ctx.beginPath();
      ctx.moveTo(px - side * 12, 42 + wBob + pLift);
      ctx.quadraticCurveTo(px + side * 4, 33 + wBob + pLift, px + side * 14, 37 + wBob + pLift);
      ctx.lineTo(px + side * 12, 54 + wBob + pLift);
      ctx.quadraticCurveTo(px, 57 + wBob + pLift, px - side * 10, 51 + wBob + pLift);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      // Sharp outer pauldron horn spike
      ctx.fillStyle = goldTrim;
      ctx.beginPath();
      ctx.moveTo(px + side * 9, 41 + wBob + pLift);
      ctx.lineTo(px + side * 19, 32 + wBob + pLift);
      ctx.lineTo(px + side * 12, 47 + wBob + pLift);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Sweeping Curved Abyssal Horns (dramatic crown silhouette!)
    const hDrop = asleep ? 3 : 0;
    ctx.fillStyle = opts?.echo ? '#7ef4ff' : '#352752';
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(50 + side * 13, 22 + wBob + hDrop);
      ctx.quadraticCurveTo(50 + side * 32, 16 + wBob + hDrop, 50 + side * 29, 2.5 + wBob + hDrop);
      ctx.quadraticCurveTo(50 + side * 22, 10 + wBob + hDrop, 50 + side * 11, 14 + wBob + hDrop);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }

    // Sculpted Winged Abyssal Greathelm + Golden Crown Brow + Glowing Visor Slit!
    const hg = ctx.createLinearGradient(50, 12 + wBob + hDrop, 50, 41 + wBob + hDrop);
    hg.addColorStop(0, obsHi); hg.addColorStop(0.55, obsMid); hg.addColorStop(1, obsDk);
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(33, 24 + wBob + hDrop);
    ctx.quadraticCurveTo(33, 12 + wBob + hDrop, 50, 12 + wBob + hDrop);
    ctx.quadraticCurveTo(67, 12 + wBob + hDrop, 67, 24 + wBob + hDrop);
    ctx.lineTo(64, 38 + wBob + hDrop);
    ctx.lineTo(50, 42 + wBob + hDrop);
    ctx.lineTo(36, 38 + wBob + hDrop);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Central golden helm crest & nose ridge
    ctx.fillStyle = goldTrim;
    ctx.beginPath();
    ctx.moveTo(50, 9.5 + wBob + hDrop); ctx.lineTo(54, 17 + wBob + hDrop); ctx.lineTo(50, 23 + wBob + hDrop); ctx.lineTo(46, 17 + wBob + hDrop);
    ctx.closePath(); ctx.fill(); ctx.stroke();

    // Deep angular visor slit & burning eyes (flares intensely on Charge!)
    ctx.fillStyle = '#090612';
    ctx.beginPath();
    ctx.moveTo(36.5, 24 + wBob + hDrop); ctx.lineTo(50, 27 + wBob + hDrop); ctx.lineTo(63.5, 24 + wBob + hDrop);
    ctx.lineTo(61.5, 31 + wBob + hDrop); ctx.lineTo(50, 32.5 + wBob + hDrop); ctx.lineTo(38.5, 31 + wBob + hDrop);
    ctx.closePath(); ctx.fill();
    if (!asleep) {
      ctx.fillStyle = opts?.echo ? '#c9fcff' : (chg ? '#ff8533' : '#ff2a5a');
      ctx.fillRect(39.5, 26.2 + wBob + hDrop, 8, 3.4);
      ctx.fillRect(52.5, 26.2 + wBob + hDrop, 8, 3.4);
      ctx.fillStyle = '#fff3d1';
      ctx.fillRect(42, 27 + wBob + hDrop, 3.5, 1.8);
      ctx.fillRect(54.5, 27 + wBob + hDrop, 3.5, 1.8);
    }

    // 4. Massive Rune-Forged Void Greataxe (heavy overhead windup & sweeping shoulder cleave — matches Heavy Charge quality!)
    let axePivotX = chg ? 74 : 83;
    let axePivotY = chg ? 40 + wBob : 56 + wBob;
    let axeAngle = asleep ? 0.04 : chg ? -0.68 - chgPulse * 0.14 : Math.sin(t * 2.6) * 0.04;
    if (mAtk > 0 && !opts?.echo) {
      if (mAtk < 0.40) {
        const u = smM(mAtk / 0.40);
        axePivotX = 83 - u * 10; axePivotY = 56 + wBob - u * 18; axeAngle = -u * 1.15;
      } else if (mAtk < 0.68) {
        const u = eoM((mAtk - 0.40) / 0.28);
        axePivotX = 73 + u * 14; axePivotY = 38 + wBob + u * 20; axeAngle = -1.15 + u * 2.75;
      } else {
        const u = smM((mAtk - 0.68) / 0.32);
        axePivotX = 87 - u * 4; axePivotY = 58 + wBob - u * 2; axeAngle = 1.60 * (1 - u);
      }
    }
    if (castP > 0 && !opts?.echo) {
      // Visible 0.2s Fire Spell windup flare around Warden's chest & free hand!
      const fr = 6 + castP * 13;
      const fg = ctx.createRadialGradient(34, 52 + wBob, 1, 34, 52 + wBob, fr);
      fg.addColorStop(0, '#fff7c2'); fg.addColorStop(0.45, '#ff7833'); fg.addColorStop(1, 'rgba(255, 70, 20, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(34, 52 + wBob, fr, 0, Math.PI * 2); ctx.fill();
    }

    ctx.save();
    ctx.translate(axePivotX, axePivotY);
    ctx.rotate(axeAngle);
    // Heavy spiked steel haft
    ctx.fillStyle = opts?.echo ? '#5ecce6' : '#58647d';
    ctx.beginPath(); ctx.roundRect(-3.2, -40, 6.4, 74, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = goldTrim;
    ctx.fillRect(-4.2, -26, 8.4, 4.5); ctx.strokeRect(-4.2, -26, 8.4, 4.5);
    // Top spear-finial spike + back executioner hook
    ctx.fillStyle = obsHi;
    ctx.beginPath(); ctx.moveTo(0, -52); ctx.lineTo(4.5, -39); ctx.lineTo(-4.5, -39); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-3, -32); ctx.lineTo(-15, -36); ctx.quadraticCurveTo(-10, -25, -3, -23); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Sweeping notched crimson-obsidian crescent greataxe head!
    const axg = ctx.createLinearGradient(0, -44, 22, -8);
    axg.addColorStop(0, opts?.echo ? '#b8f7ff' : (chg ? '#ff853d' : '#ff3d68'));
    axg.addColorStop(0.45, opts?.echo ? '#49a6c4' : (chg ? '#d9213c' : '#961e3e'));
    axg.addColorStop(1, obsDk);
    ctx.fillStyle = axg;
    ctx.beginPath();
    ctx.moveTo(2, -37);
    ctx.quadraticCurveTo(15, -42, 22, -46);
    ctx.quadraticCurveTo(26, -26, 17, -7);
    ctx.quadraticCurveTo(9, -14, 2, -19);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Razor molten edge glow!
    if (!opts?.echo) {
      ctx.strokeStyle = chg ? '#fff2a6' : '#ff8ca6';
      ctx.lineWidth = chg ? 2.6 : 1.8;
      ctx.beginPath(); ctx.moveTo(21, -44); ctx.quadraticCurveTo(24.5, -26, 16.5, -9); ctx.stroke();
    }
    // Armored gauntlet clasping haft
    ctx.strokeStyle = INK; ctx.lineWidth = 3.2;
    ctx.fillStyle = obsHi;
    ctx.beginPath(); ctx.roundRect(-5.5, -4, 11, 8.5, 3); ctx.fill(); ctx.stroke();
    ctx.restore();

    // Rising molten ember sparks while charging heavy cleave!
    if (chg) {
      for (let s = 0; s < 5; s++) {
        const ph = (t * 1.9 + s * 0.21) % 1;
        const ex = 28 + ((s * 17) % 48) + Math.sin(t * 7 + s) * 4;
        const ey = 72 - ph * 56;
        ctx.fillStyle = s % 2 === 0 ? '#ffe066' : '#ff4d6d';
        ctx.globalAlpha = Math.sin(ph * Math.PI);
        ctx.beginPath(); ctx.arc(ex, ey, 2.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  if (opts?.rare && !opts?.echo) {
    if (opts.belly?.length) drawBelly(ctx, opts.belly, t, drawItemIcon);
    drawRareMark(ctx, opts.rare, t, wp);
  }

  // 6.4 Grounded Physical Elite Gear Markers (NO glowing halos — steel plates, runner scarf, or iron shackles!)
  if (opts?.eliteMod && !opts?.echo) {
    ctx.save();
    ctx.strokeStyle = '#090b12';
    ctx.lineWidth = 2.6;
    if (opts.eliteMod === 'armored') {
      fillGradRect(ctx, 20, 38, 13, 12, '#b6c7de', '#45546e', 4); ctx.stroke();
      fillGradRect(ctx, 67, 38, 13, 12, '#b6c7de', '#45546e', 4); ctx.stroke();
      ctx.fillStyle = '#dce8f8';
      ctx.beginPath(); ctx.moveTo(23, 38); ctx.lineTo(26, 30); ctx.lineTo(29, 38); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(71, 38); ctx.lineTo(74, 30); ctx.lineTo(77, 38); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (opts.eliteMod === 'swift') {
      const wave = Math.sin(t * 9.5) * 4.2;
      ctx.fillStyle = '#2d9e7a';
      ctx.beginPath();
      ctx.moveTo(35, 42);
      ctx.quadraticCurveTo(18, 40 + wave * 0.4, 8, 50 + wave);
      ctx.lineTo(14, 57 + wave * 0.7);
      ctx.quadraticCurveTo(26, 48 + wave * 0.3, 40, 48);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5ee0b4';
      ctx.fillRect(36, 42, 28, 5); ctx.strokeRect(36, 42, 28, 5);
    } else if (opts.eliteMod === 'cursed') {
      ctx.fillStyle = '#332930';
      ctx.beginPath(); ctx.roundRect(22, 68, 11, 6, 2); ctx.roundRect(67, 68, 11, 6, 2); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#6e2836'; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(27, 78, 3.6, 0, Math.PI * 2);
      ctx.arc(27, 84, 3.4, 0, Math.PI * 2);
      ctx.arc(73, 78, 3.6, 0, Math.PI * 2);
      ctx.stroke();
    } else if (opts.eliteMod === 'flame_trail') {
      // Alev İzli: iron ember braziers on shoulders + flickering flame wisps!
      fillGradRect(ctx, 19, 34, 11, 8, '#593026', '#241414', 2); ctx.stroke();
      fillGradRect(ctx, 70, 34, 11, 8, '#593026', '#241414', 2); ctx.stroke();
      const fl = Math.sin(t * 14) * 2.5;
      ctx.fillStyle = '#ff7b29';
      ctx.beginPath(); ctx.moveTo(21, 34); ctx.lineTo(24.5 + fl * 0.5, 22); ctx.lineTo(28, 34); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(72, 34); ctx.lineTo(75.5 - fl * 0.5, 22); ctx.lineTo(79, 34); ctx.closePath(); ctx.fill();
    } else if (opts.eliteMod === 'soaked_aura') {
      // Islak: dripping dark-teal seaweed shawl + glistening falling water droplets!
      ctx.fillStyle = '#206370';
      ctx.beginPath(); ctx.roundRect(26, 36, 48, 8, 4); ctx.fill(); ctx.stroke();
      const dr = (t * 28) % 20;
      ctx.fillStyle = '#9cf5ff';
      ctx.beginPath(); ctx.arc(28, 46 + dr, 2.2, 0, Math.PI * 2); ctx.arc(72, 46 + ((dr + 10) % 20), 2.2, 0, Math.PI * 2); ctx.fill();
    } else if (opts.eliteMod === 'reflecting') {
      // Yansıtan: orbiting silver mirror prism shards around shoulders!
      for (let i = 0; i < 2; i++) {
        const a = t * 2.6 + i * Math.PI;
        const px = 50 + Math.cos(a) * 32;
        const py = 46 + Math.sin(a) * 10;
        ctx.fillStyle = '#e8f5ff'; ctx.strokeStyle = '#384b70'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px + 4.5, py); ctx.lineTo(px, py + 6); ctx.lineTo(px - 4.5, py); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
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
  potion_teal:   { c: '#1fb5ad', hi: '#93f2e6', dk: '#0a4f52', shape: 'teardrop' },
  potion_onyx:   { c: '#4b4660', hi: '#a59cc4', dk: '#17141f', shape: 'square' },
  potion_rose:   { c: '#f08bb4', hi: '#ffd6e6', dk: '#8a3560', shape: 'round' },
};

function drawGlintStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

function drawItemInk48(ctx: CanvasRenderingContext2D, visual: VisualStyleId, size: number, quality: ItemQuality, robeElement?: MagicElement, bookTier: SpellBookTier = 1): void {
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
    case 'tome_electric':
    case 'tome_light':
    case 'tome_dark': {
      const palettes: Record<string, { cover: string; coverHi: string; spine: string; trim: string; glow: string; sym: string }> = {
        tome_fire:     { cover: '#7d201c', coverHi: '#b5342b', spine: '#4a100e', trim: '#f2be54', glow: '#ff7a36', sym: '#ffe88a' },
        tome_water:    { cover: '#16456e', coverHi: '#246fb0', spine: '#0c2742', trim: '#a6e4ff', glow: '#4dc8ff', sym: '#e8fbff' },
        tome_earth:    { cover: '#543c24', coverHi: '#855f38', spine: '#302112', trim: '#c9a66b', glow: '#d4a359', sym: '#f7e1b5' },
        tome_air:      { cover: '#1f5954', coverHi: '#2f8a82', spine: '#103330', trim: '#b8f7e4', glow: '#66f0c8', sym: '#ecfff9' },
        tome_electric: { cover: '#1a2f73', coverHi: '#2d55b8', spine: '#0d1740', trim: '#ffe866', glow: '#5ee6ff', sym: '#fff599' },
        tome_light:    { cover: '#8c6d24', coverHi: '#cfa438', spine: '#543f11', trim: '#fff2b0', glow: '#ffe775', sym: '#ffffff' },
        tome_dark:     { cover: '#3a1d5c', coverHi: '#623199', spine: '#1e0d33', trim: '#c796ff', glow: '#a966ff', sym: '#f0e0ff' },
      };
      const pal = palettes[visual];

      const drawElemSymbol = (cx: number, cy: number, sc = 1) => {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(sc, sc);
        ctx.fillStyle = pal.sym;
        if (visual === 'tome_fire') {
          ctx.beginPath();
          ctx.moveTo(0, -6.2);
          ctx.quadraticCurveTo(5.2, -0.5, 3.2, 5);
          ctx.quadraticCurveTo(0, 3, -3.2, 5);
          ctx.quadraticCurveTo(-5.2, -0.5, 0, -6.2);
          ctx.closePath(); ctx.fill();
        } else if (visual === 'tome_water') {
          ctx.beginPath();
          ctx.moveTo(0, -6); ctx.lineTo(4.8, 1.5);
          ctx.arc(0, 1.5, 4.8, 0, Math.PI); ctx.closePath(); ctx.fill();
        } else if (visual === 'tome_earth') {
          ctx.beginPath();
          ctx.moveTo(0, -5.5); ctx.lineTo(5.8, 4.5); ctx.lineTo(-5.8, 4.5);
          ctx.closePath(); ctx.fill();
        } else if (visual === 'tome_air') {
          ctx.strokeStyle = pal.sym; ctx.lineWidth = 2.1; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-5, -2); ctx.quadraticCurveTo(0, -5, 5, -2); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(-5, 2.5); ctx.quadraticCurveTo(0, -0.5, 5, 2.5); ctx.stroke();
        } else if (visual === 'tome_electric') {
          ctx.beginPath();
          ctx.moveTo(1.5, -6.6); ctx.lineTo(-4.2, 0.8); ctx.lineTo(-0.2, 0.8);
          ctx.lineTo(-1.8, 6.6); ctx.lineTo(4.4, -0.8); ctx.lineTo(0.4, -0.8);
          ctx.closePath(); ctx.fill();
        } else if (visual === 'tome_light') {
          drawGlintStar(ctx, 0, 0, 6.2, pal.sym);
        } else {
          ctx.beginPath(); ctx.arc(-0.8, 0, 5, 0.45, Math.PI * 2 - 0.45);
          ctx.quadraticCurveTo(-1.5, 0, 3.6, -2.3); ctx.fill();
        }
        ctx.restore();
      };

      if (bookTier === 1) {
        // TIP 1 — Çırak Defteri: compact soft-leather field codex with stitched spine & buckle strap!
        ctx.fillStyle = '#e5d4b0';
        ctx.beginPath(); ctx.roundRect(14, 10, 24, 30, 3); ctx.fill(); stroke(2.2);
        const cg = ctx.createLinearGradient(11, 9, 35, 39);
        cg.addColorStop(0, pal.coverHi); cg.addColorStop(1, pal.cover);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.roundRect(11, 9, 24, 30, 3); ctx.fill(); stroke(2.4);
        // Stitched narrow spine
        ctx.fillStyle = pal.spine;
        ctx.beginPath(); ctx.roundRect(11, 9, 5, 30, [3, 0, 0, 3]); ctx.fill(); stroke(1.8);
        ctx.strokeStyle = pal.trim; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(13.5, 14); ctx.lineTo(13.5, 17); ctx.moveTo(13.5, 22); ctx.lineTo(13.5, 25); ctx.moveTo(13.5, 30); ctx.lineTo(13.5, 33); ctx.stroke();
        // Horizontal leather buckle strap locking the right edge
        ctx.fillStyle = '#3b2416';
        ctx.beginPath(); ctx.roundRect(27, 21.5, 11.5, 5, 1.5); ctx.fill(); stroke(1.7);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(32.5, 22.3, 3.2, 3.4);
        // Clean compact emblem
        ctx.fillStyle = pal.glow;
        ctx.globalAlpha = 0.35;
        ctx.beginPath(); ctx.arc(23, 24, 6.2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        drawElemSymbol(23, 24, 0.85);
      } else if (bookTier === 2) {
        // TIP 2 — Usta Cildi (Grimoire): thick hardcover with spine ribs, 4 brass corner clasps & inner border!
        ctx.fillStyle = '#e8d8b7';
        ctx.beginPath(); ctx.roundRect(12, 8, 28, 33, 3); ctx.fill(); stroke(2.3);
        ctx.strokeStyle = '#b59d72'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(37, 11); ctx.lineTo(37, 38); ctx.stroke();
        const cg = ctx.createLinearGradient(9, 7, 36, 40);
        cg.addColorStop(0, pal.coverHi); cg.addColorStop(1, pal.cover);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.roundRect(9, 7, 27, 33, 3); ctx.fill(); stroke(2.4);
        // Heavy ribbed spine
        ctx.fillStyle = pal.spine;
        ctx.beginPath(); ctx.roundRect(9, 7, 6.5, 33, [3, 0, 0, 3]); ctx.fill(); stroke(2);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(9.5, 13, 5.5, 2.2); ctx.fillRect(9.5, 22.5, 5.5, 2.2); ctx.fillRect(9.5, 32, 5.5, 2.2);
        // Inner embossed frame + 4 corner clasps
        ctx.strokeStyle = pal.trim; ctx.lineWidth = 1.2;
        ctx.strokeRect(17.5, 10.5, 15.5, 26);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(15.5, 8.5, 4.5, 3.2); ctx.fillRect(30.5, 8.5, 4.5, 3.2);
        ctx.fillRect(15.5, 35.3, 4.5, 3.2); ctx.fillRect(30.5, 35.3, 4.5, 3.2);
        // Glowing central medallion
        ctx.fillStyle = pal.glow;
        ctx.beginPath(); ctx.arc(25, 23.5, 7.2, 0, Math.PI * 2); ctx.fill();
        drawElemSymbol(25, 23.5, 1.0);
      } else {
        // TIP 3 — Kadim Mühürlü Kitap: grand imperial tome with bookmark ribbon, crowned corner guards, arcane seal halo & glint stars!
        // Hanging ceremonial bookmark ribbon at bottom
        ctx.fillStyle = pal.glow;
        ctx.beginPath(); ctx.moveTo(22, 39); ctx.lineTo(28, 39); ctx.lineTo(28, 46); ctx.lineTo(25, 43.5); ctx.lineTo(22, 46); ctx.closePath();
        ctx.fill(); stroke(1.8);
        // Thick golden-edged pages
        ctx.fillStyle = '#fff0c8';
        ctx.beginPath(); ctx.roundRect(11, 6, 30, 35, 3); ctx.fill(); stroke(2.4);
        // Rich gradient ancient cover
        const cg = ctx.createLinearGradient(7, 5, 37, 40);
        cg.addColorStop(0, pal.coverHi); cg.addColorStop(0.55, pal.cover); cg.addColorStop(1, pal.spine);
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.roundRect(7, 5, 30, 35, 3); ctx.fill(); stroke(2.6);
        // Ornate metal-banded spine
        ctx.fillStyle = pal.spine;
        ctx.beginPath(); ctx.roundRect(7, 5, 7, 35, [3, 0, 0, 3]); ctx.fill(); stroke(2);
        ctx.fillStyle = pal.trim;
        for (const ry of [10, 17, 26, 33]) ctx.fillRect(7.5, ry, 6, 2.2);
        // Pointed crowned gold corner guards!
        ctx.fillStyle = pal.trim;
        const corner = (x: number, y: number, sx: number, sy: number) => {
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 7 * sx, y); ctx.lineTo(x + 4 * sx, y + 4 * sy); ctx.lineTo(x, y + 7 * sy); ctx.closePath(); ctx.fill();
        };
        corner(14.5, 6, 1, 1); corner(36, 6, -1, 1);
        corner(14.5, 39, 1, -1); corner(36, 39, -1, -1);
        // Arcane double-ring seal + glowing aura
        const cx = 25, cy = 22.5;
        ctx.strokeStyle = pal.trim; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(cx, cy, 10.2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = pal.glow;
        ctx.beginPath(); ctx.arc(cx, cy, 8.2, 0, Math.PI * 2); ctx.fill();
        drawElemSymbol(cx, cy, 1.05);
        drawGlintStar(ctx, 35, 11, 4.6, '#ffffff');
        drawGlintStar(ctx, 17, 34, 3.2, pal.trim);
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
        // Element-matched ceremonial cowl + trim + element gem!
        const rs = ROBE_ELEMENT_STYLES[robeElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
        const rg = ctx.createRadialGradient(20, 16, 4, 24, 26, 19);
        rg.addColorStop(0, rs.hi); rg.addColorStop(0.55, rs.mid); rg.addColorStop(1, rs.dk);
        ctx.fillStyle = rg;
        ctx.beginPath(); ctx.moveTo(24, 5); ctx.quadraticCurveTo(42, 13, 40, 41); ctx.lineTo(8, 41); ctx.quadraticCurveTo(6, 13, 24, 5); ctx.closePath();
        ctx.fill(); stroke(2.5);
        ctx.fillStyle = '#14080e'; ctx.beginPath(); ctx.ellipse(24, 27, 8.2, 9.2, 0, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
        ctx.strokeStyle = rs.trim; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(11, 38); ctx.lineTo(37, 38); ctx.stroke();
        ctx.fillStyle = rs.trim;
        ctx.beginPath(); ctx.moveTo(24, 9); ctx.lineTo(28, 13.5); ctx.lineTo(24, 18); ctx.lineTo(20, 13.5); ctx.closePath(); ctx.fill(); stroke(1.3);
        ctx.fillStyle = rs.gem; ctx.beginPath(); ctx.arc(24, 13.5, 1.8, 0, Math.PI * 2); ctx.fill();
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
      const rs = ROBE_ELEMENT_STYLES[robeElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
      if (visual === 'plate') { g.addColorStop(0, steelHi); g.addColorStop(0.5, steelMid); g.addColorStop(1, steelDk); }
      else if (visual === 'robe') { g.addColorStop(0, rs.hi); g.addColorStop(0.55, rs.mid); g.addColorStop(1, rs.dk); }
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
        // Element-matched ceremonial robe: vertical stole + glowing element gem + sash!
        ctx.fillStyle = rs.trim;
        ctx.fillRect(21, 11, 6, 30); stroke(1.4);
        ctx.fillStyle = rs.gem;
        ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(28, 22); ctx.lineTo(24, 28); ctx.lineTo(20, 22); ctx.closePath(); ctx.fill(); stroke(1.3);
        ctx.fillStyle = rs.trim; ctx.fillRect(11, 32, 26, 4.5); stroke(1.6);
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
      const bootRs = ROBE_ELEMENT_STYLES[robeElement ?? 'fire'] ?? ROBE_ELEMENT_STYLES.fire;
      if (visual === 'steel') { bg.addColorStop(0, steelHi); bg.addColorStop(0.55, steelMid); bg.addColorStop(1, steelDk); }
      else if (visual === 'crimson') { bg.addColorStop(0, bootRs.hi); bg.addColorStop(0.55, bootRs.mid); bg.addColorStop(1, bootRs.dk); }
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
        ctx.fillStyle = bootRs.trim; ctx.fillRect(11, 9, 15, 5.5); stroke(1.7);
        ctx.fillStyle = bootRs.gem; ctx.beginPath(); ctx.arc(18.5, 11.8, 2, 0, Math.PI * 2); ctx.fill();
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
    // === 6 DISTINCT RING STYLES (each with unique band, metal & gem silhouette!) ===
    case 'ring_atk': {
      // 1. Yakut Mühür Yüzüğü: heavy forged gold signet band + beveled square ruby crest!
      ctx.strokeStyle = INK; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(24, 28, 12.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#d9a43d'; ctx.lineWidth = 5.4;
      ctx.beginPath(); ctx.arc(24, 28, 12.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#ffe599'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(24, 28, 13.4, -2.3, -0.8); ctx.stroke();
      // Heavy gold signet bezel + square crimson ruby
      ctx.fillStyle = '#c48a28';
      ctx.beginPath(); ctx.roundRect(15, 8, 18, 13, 3); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#e82e4d';
      ctx.beginPath(); ctx.roundRect(18, 10.5, 12, 8, 1.8); ctx.fill(); stroke(1.5);
      ctx.fillStyle = 'rgba(255,220,230,0.8)'; ctx.fillRect(20, 12, 4.5, 2.5);
      break;
    }
    case 'ring_crit': {
      // 2. Altın Taşlı Yüzük: slender gold band with twin prong wings + sharp amber-gold diamond!
      ctx.strokeStyle = INK; ctx.lineWidth = 7.6;
      ctx.beginPath(); ctx.arc(24, 29, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.arc(24, 29, 12, 0, Math.PI * 2); ctx.stroke();
      // Winged prongs flanking the gem
      ctx.fillStyle = '#ffe299';
      ctx.beginPath(); ctx.moveTo(13, 19); ctx.lineTo(18, 13); ctx.lineTo(20, 20); ctx.closePath(); ctx.fill(); stroke(1.5);
      ctx.beginPath(); ctx.moveTo(35, 19); ctx.lineTo(30, 13); ctx.lineTo(28, 20); ctx.closePath(); ctx.fill(); stroke(1.5);
      // Tall sharp faceted diamond gem
      ctx.fillStyle = '#ffe052';
      ctx.beginPath(); ctx.moveTo(24, 5); ctx.lineTo(31.5, 14); ctx.lineTo(24, 21.5); ctx.lineTo(16.5, 14); ctx.closePath();
      ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(24, 7.5); ctx.lineTo(27.5, 13); ctx.lineTo(24, 15.5); ctx.lineTo(20.5, 13); ctx.closePath(); ctx.fill();
      break;
    }
    case 'ring_hp': {
      // 3. Safir Halka: sleek polished silver-blue band + teardrop sapphire cabochon!
      ctx.strokeStyle = INK; ctx.lineWidth = 8.2;
      ctx.beginPath(); ctx.arc(24, 28, 12.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#9bb8d9'; ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.arc(24, 28, 12.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#e6f4ff'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(24, 28, 13.2, 0.3, 1.4); ctx.stroke();
      // Oval sapphire stone
      const sg = ctx.createRadialGradient(22, 12, 1.5, 24, 14, 8);
      sg.addColorStop(0, '#a6f2ff'); sg.addColorStop(0.5, '#2b9be8'); sg.addColorStop(1, '#124680');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.ellipse(24, 14, 8.2, 6.2, 0, 0, Math.PI * 2); ctx.fill(); stroke(2.2);
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(21.2, 11.8, 2.5, 1.4, -0.3, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ring_sight': {
      // 4. Zümrüt Yüzük: braided bronze-olive band + hexagonal cut emerald gem!
      ctx.strokeStyle = INK; ctx.lineWidth = 8.4;
      ctx.beginPath(); ctx.arc(24, 28.5, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#b58446'; ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.arc(24, 28.5, 12, 0, Math.PI * 2); ctx.stroke();
      // Diagonal rope-twist notches on the band
      ctx.strokeStyle = '#63411c'; ctx.lineWidth = 1.4;
      for (let a = 0.2; a < Math.PI * 1.1; a += 0.45) {
        const x1 = 24 + Math.cos(a) * 10, y1 = 28.5 + Math.sin(a) * 10;
        const x2 = 24 + Math.cos(a + 0.18) * 14, y2 = 28.5 + Math.sin(a + 0.18) * 14;
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      }
      // Hexagonal emerald
      ctx.fillStyle = '#33cf7a';
      ctx.beginPath();
      ctx.moveTo(19, 8); ctx.lineTo(29, 8); ctx.lineTo(32.5, 14); ctx.lineTo(29, 20); ctx.lineTo(19, 20); ctx.lineTo(15.5, 14);
      ctx.closePath(); ctx.fill(); stroke(2.1);
      ctx.fillStyle = '#b8ffda'; ctx.fillRect(20.5, 10.5, 5, 3);
      break;
    }
    case 'ring_obsidian': {
      // 5. Obsidyen Halka: dark forged volcanic-iron spiked band + jagged violet amethyst shard!
      ctx.strokeStyle = INK; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(24, 28.5, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#474359'; ctx.lineWidth = 5.2;
      ctx.beginPath(); ctx.arc(24, 28.5, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#8b82ad'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(24, 28.5, 13.4, 2.2, 3.3); ctx.stroke();
      // Dark claw crown + violet crystal shard
      ctx.fillStyle = '#a855f7';
      ctx.beginPath(); ctx.moveTo(24, 4.5); ctx.lineTo(30.5, 14.5); ctx.lineTo(24, 21); ctx.lineTo(17.5, 14.5); ctx.closePath();
      ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#ebd4ff';
      ctx.beginPath(); ctx.moveTo(24, 7); ctx.lineTo(26.5, 13.5); ctx.lineTo(24, 15.5); ctx.lineTo(21.5, 13.5); ctx.closePath(); ctx.fill();
      break;
    }
    case 'ring_ivory': {
      // 6. Aytaşı Yüzüğü: pearlescent platinum-ivory halo band + glowing crescent-cradled pearl!
      ctx.strokeStyle = INK; ctx.lineWidth = 7.8;
      ctx.beginPath(); ctx.arc(24, 28.5, 12, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#e8e2d5'; ctx.lineWidth = 4.4;
      ctx.beginPath(); ctx.arc(24, 28.5, 12, 0, Math.PI * 2); ctx.stroke();
      // Ornate filigree gold collar + glowing moonstone pearl orb
      ctx.fillStyle = '#d4ae62';
      ctx.beginPath(); ctx.ellipse(24, 17, 9.5, 4.2, 0, 0, Math.PI * 2); ctx.fill(); stroke(1.8);
      const pg = ctx.createRadialGradient(22, 11.5, 1.5, 24, 13.5, 7);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.55, '#c8f0ff'); pg.addColorStop(1, '#7999c4');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(24, 13.5, 6.4, 0, Math.PI * 2); ctx.fill(); stroke(2.1);
      drawGlintStar(ctx, 29, 9, 3.2, '#ffffff');
      break;
    }
    // === 5 DISTINCT NECKLACE STYLES (rare niche pendants!) ===
    case 'amulet_def': {
      // 1. Kalkan Madalyonu: silver chain + forged kite-shield pendant with cyan ward gem!
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(24, 14.5, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = '#b4c4de'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(24, 14.5, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      const shg = ctx.createLinearGradient(24, 14, 24, 42);
      shg.addColorStop(0, '#dbe6fa'); shg.addColorStop(0.55, '#7c92b8'); shg.addColorStop(1, '#394866');
      ctx.fillStyle = shg;
      ctx.beginPath(); ctx.moveTo(13, 17); ctx.lineTo(35, 17); ctx.lineTo(33, 31); ctx.lineTo(24, 42); ctx.lineTo(15, 31); ctx.closePath();
      ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#6be4ff';
      ctx.beginPath(); ctx.moveTo(24, 21); ctx.lineTo(28.5, 26.5); ctx.lineTo(24, 32); ctx.lineTo(19.5, 26.5); ctx.closePath(); ctx.fill(); stroke(1.4);
      break;
    }
    case 'amulet_fire': {
      // 2. Yakut Damla Kolye: gold chain + ornate teardrop crimson blood/ruby pendant!
      ctx.strokeStyle = INK; ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.arc(24, 14, 11, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      ctx.strokeStyle = '#e0b24c'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(24, 14, 11, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      // Gold clasp cap
      ctx.fillStyle = '#f2be54';
      ctx.beginPath(); ctx.roundRect(20, 13, 8, 5, 2); ctx.fill(); stroke(1.8);
      // Teardrop crimson gem
      const tg = ctx.createRadialGradient(21.5, 28, 2, 24, 30, 12);
      tg.addColorStop(0, '#ff8599'); tg.addColorStop(0.5, '#d9213c'); tg.addColorStop(1, '#6e0c1c');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.moveTo(24, 17);
      ctx.bezierCurveTo(33, 25, 35, 33, 31.5, 38.5);
      ctx.quadraticCurveTo(24, 43.5, 16.5, 38.5);
      ctx.bezierCurveTo(13, 33, 15, 25, 24, 17);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      ctx.fillStyle = 'rgba(255,255,255,0.78)'; ctx.beginPath(); ctx.ellipse(20, 29, 2, 4.2, -0.25, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'amulet_crescent': {
      // 3. Hilal Muska Kolye: silver chain + glowing silver-cyan lunar crescent cradling an orb!
      ctx.strokeStyle = INK; ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.arc(24, 14, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      ctx.strokeStyle = '#a4c6eb'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(24, 14, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      // Crescent moon pendant
      ctx.fillStyle = '#dbeeff';
      ctx.beginPath();
      ctx.arc(24, 29, 12, 0.35, Math.PI * 2 - 0.35);
      ctx.arc(28.5, 26.5, 9, Math.PI * 2 - 0.55, 0.55, true);
      ctx.closePath(); ctx.fill(); stroke(2.3);
      // Floating glowing water/arcane pearl inside crescent
      ctx.fillStyle = '#5ce6ff';
      ctx.beginPath(); ctx.arc(26.5, 27.5, 4.2, 0, Math.PI * 2); ctx.fill(); stroke(1.7);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(25.3, 26.2, 1.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'amulet_fang': {
      // 4. Diş Tılsımı Kolye: braided leather cord + brass collar + curved beast ivory fang!
      ctx.strokeStyle = INK; ctx.lineWidth = 5.2;
      ctx.beginPath(); ctx.arc(24, 14, 11, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      ctx.strokeStyle = '#8c552b'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(24, 14, 11, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      // Curved beast fang
      const fg = ctx.createLinearGradient(17, 17, 30, 42);
      fg.addColorStop(0, '#fff9eb'); fg.addColorStop(0.65, '#dfd0b0'); fg.addColorStop(1, '#9e8863');
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(18, 17); ctx.lineTo(29, 17);
      ctx.quadraticCurveTo(30, 31, 21, 42);
      ctx.quadraticCurveTo(16, 30, 18, 17);
      ctx.closePath(); ctx.fill(); stroke(2.4);
      // Gold-brass collar wrap at top of fang
      ctx.fillStyle = '#d9a43d';
      ctx.beginPath(); ctx.roundRect(16.5, 14, 14, 6.5, 2); ctx.fill(); stroke(2);
      break;
    }
    case 'amulet_medallion': {
      // 5. Güneş Madalyonu: royal gold chain + heavy octagonal engraved sun medallion!
      ctx.strokeStyle = INK; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(24, 13.5, 11, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(24, 13.5, 11, Math.PI * 1.06, Math.PI * 1.94); ctx.stroke();
      // Octagonal gold coin/medallion
      const mg = ctx.createRadialGradient(21, 24, 2, 24, 29, 13);
      mg.addColorStop(0, '#fff0a6'); mg.addColorStop(0.55, '#e0a534'); mg.addColorStop(1, '#8c5a12');
      ctx.fillStyle = mg;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + Math.PI / 8;
        const px = 24 + Math.cos(a) * 12.2;
        const py = 29 + Math.sin(a) * 12.2;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); stroke(2.4);
      // Inner engraved ring & emerald/gold star
      ctx.strokeStyle = '#6e4209'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(24, 29, 7.6, 0, Math.PI * 2); ctx.stroke();
      drawGlintStar(ctx, 24, 29, 5.5, '#fff6cc');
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
    case 'food_raw_meat': {
      // Realistic Raw Bone-In Venison Haunch / Prime Cut:
      // Protruding ivory joint bone on right (matching cooked venison silhouette!), deep ruby-red raw meat,
      // pale cream fat cap rim, natural marbling veins & fresh glistening highlights!
      // 1. Protruding raw bone handle on upper-right
      boneEnd(ctx, 29, 24, 40, 14.5);

      // 2. Outer pale fat rind behind the raw cut
      ctx.fillStyle = '#f7d7d4';
      ctx.beginPath();
      ctx.moveTo(7, 29);
      ctx.bezierCurveTo(5.5, 17, 17, 10.5, 29, 14.5);
      ctx.bezierCurveTo(37, 18, 37.5, 32, 27.5, 38.5);
      ctx.bezierCurveTo(17.5, 43, 8, 38.5, 7, 29);
      ctx.closePath(); ctx.fill(); stroke(2.5);

      // 3. Rich deep ruby raw venison flesh nestled inside the pale fat rind
      const mg = ctx.createRadialGradient(18, 24, 2, 21, 26, 16);
      mg.addColorStop(0, '#ea4c5e');
      mg.addColorStop(0.55, '#b81d31');
      mg.addColorStop(1, '#6e0d1c');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.moveTo(10, 28.5);
      ctx.bezierCurveTo(9, 19.5, 18, 14.5, 27.5, 17.8);
      ctx.bezierCurveTo(33.5, 20.5, 34, 31, 25.5, 35.8);
      ctx.bezierCurveTo(17.5, 39.2, 11, 35.5, 10, 28.5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#520a15'; ctx.lineWidth = 1.4; ctx.stroke();

      // 4. Natural fine intramuscular marbling veins + fresh butchered sheen
      ctx.strokeStyle = 'rgba(255, 224, 226, 0.72)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(13, 24); ctx.quadraticCurveTo(19, 20, 26, 22.5);
      ctx.moveTo(14.5, 31); ctx.quadraticCurveTo(21, 32.5, 28, 28.5);
      ctx.moveTo(20, 19); ctx.quadraticCurveTo(21.5, 25, 18.5, 33.5);
      ctx.stroke();

      // Small cross-cut marrow bone center (classic fresh butcher cut cue)
      ctx.fillStyle = '#f5ebd8';
      ctx.beginPath(); ctx.ellipse(24.5, 25.5, 3.6, 2.8, -0.5, 0, Math.PI * 2); ctx.fill(); stroke(1.5);
      ctx.fillStyle = '#a83c48';
      ctx.beginPath(); ctx.ellipse(24.5, 25.5, 1.4, 1.0, -0.5, 0, Math.PI * 2); ctx.fill();

      // Moist raw-meat specular glint
      ctx.fillStyle = 'rgba(255, 232, 236, 0.65)';
      ctx.beginPath(); ctx.ellipse(15.5, 21.5, 3.2, 1.5, -0.55, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'food_mushroom':
    case 'food_ember_mushroom': {
      const burnt = visual === 'food_ember_mushroom';
      if (burnt) {
        // Şişe dizilmiş, közde büzüşmüş
        ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(5, 43); ctx.lineTo(44, 6); ctx.stroke();
        ctx.strokeStyle = '#a87a48'; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.moveTo(5, 43); ctx.lineTo(44, 6); ctx.stroke();
      }
      const caps: Array<[number, number, number, number]> = burnt ? [[15, 33, 0.62, -0.75], [30, 19, 0.74, -0.75]] : [[33, 32, 0.56, 0.18], [20, 23, 1, -0.06]];
      for (const [mx, my, k, rot] of caps) {
        ctx.save(); ctx.translate(mx, my); ctx.rotate(rot); ctx.scale(k, k);
        ctx.fillStyle = burnt ? '#a98e6a' : '#eadfc6';
        ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(-3.6, 10, -6.6, 18); ctx.quadraticCurveTo(0, 21.5, 6.6, 18); ctx.quadraticCurveTo(3.6, 10, 5, 0); ctx.closePath(); ctx.fill(); stroke(2.4 / k);
        ctx.fillStyle = burnt ? '#5c4a3a' : '#c9b795';
        ctx.beginPath(); ctx.ellipse(0, 1.5, 12, 3.4, 0, 0, Math.PI * 2); ctx.fill();
        const mc = ctx.createLinearGradient(0, -16, 0, 4);
        mc.addColorStop(0, burnt ? '#7b4a26' : '#c98a58'); mc.addColorStop(1, burnt ? '#2a1610' : '#7a4224');
        ctx.fillStyle = mc;
        ctx.beginPath(); ctx.moveTo(-16.5, 1); ctx.bezierCurveTo(-16, -20, 16, -20, 16.5, 1); ctx.quadraticCurveTo(0, 6.5, -16.5, 1); ctx.closePath(); ctx.fill(); stroke(2.4 / k);
        if (burnt) {
          ctx.strokeStyle = '#ff9a45'; ctx.lineWidth = 1.7;
          ctx.beginPath(); ctx.moveTo(-14, 0.8); ctx.quadraticCurveTo(0, 5, 14, 0.8); ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(246, 226, 190, 0.85)';
          for (const [sx, sy, sr] of [[-8, -5, 2.2], [1, -10, 2.6], [8.5, -4.5, 1.9]] as const) { ctx.beginPath(); ctx.ellipse(sx, sy, sr, sr * 0.75, 0, 0, Math.PI * 2); ctx.fill(); }
        }
        ctx.restore();
      }
      break;
    }
    case 'food_herb': {
      ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 5;
      const stem = () => { ctx.beginPath(); ctx.moveTo(17, 44); ctx.quadraticCurveTo(22, 28, 27, 7); ctx.stroke(); };
      stem(); ctx.strokeStyle = '#5f8f4a'; ctx.lineWidth = 2.6; stem();
      const leaf = (lx: number, ly: number, rot: number, len: number, col: string) => {
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.45, -len * 0.42, len, 0); ctx.quadraticCurveTo(len * 0.45, len * 0.42, 0, 0); ctx.closePath(); ctx.fill(); stroke(2.1);
        ctx.strokeStyle = 'rgba(226, 246, 196, 0.65)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(2, 0); ctx.lineTo(len * 0.78, 0); ctx.stroke();
        ctx.restore();
      };
      leaf(19, 37, -2.75, 14, '#4f8f45'); leaf(20, 34, -0.25, 17, '#5fa653');
      leaf(22, 26, -2.60, 16, '#5fa653'); leaf(23, 22, -0.45, 17, '#79c268');
      leaf(25, 15, -2.35, 12, '#79c268'); leaf(26, 11, -0.95, 12, '#95d880');
      break;
    }
    case 'food_brew': {
      steam(ctx, [[18, 12], [27, 10]]);
      // Toprak bardak
      ctx.strokeStyle = '#0b0d14'; ctx.lineWidth = 6.4;
      ctx.beginPath(); ctx.arc(37, 28, 6.4, -1.35, 1.35); ctx.stroke();
      ctx.strokeStyle = '#b4754a'; ctx.lineWidth = 2.8;
      ctx.beginPath(); ctx.arc(37, 28, 6.4, -1.35, 1.35); ctx.stroke();
      const cup = ctx.createLinearGradient(8, 0, 38, 0);
      cup.addColorStop(0, '#d29a68'); cup.addColorStop(0.55, '#a86a40'); cup.addColorStop(1, '#6e4024');
      ctx.fillStyle = cup;
      ctx.beginPath(); ctx.moveTo(8, 18); ctx.lineTo(38, 18); ctx.quadraticCurveTo(37.5, 36, 31, 42); ctx.lineTo(15, 42); ctx.quadraticCurveTo(8.5, 36, 8, 18); ctx.closePath(); ctx.fill(); stroke(2.5);
      ctx.strokeStyle = 'rgba(70, 36, 18, 0.7)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(10, 30); ctx.quadraticCurveTo(23, 33.5, 36.4, 30); ctx.stroke();
      ctx.fillStyle = '#86b84a';
      ctx.beginPath(); ctx.ellipse(23, 18, 15, 4.6, 0, 0, Math.PI * 2); ctx.fill(); stroke(2.3);
      ctx.fillStyle = 'rgba(226, 246, 180, 0.75)';
      ctx.beginPath(); ctx.ellipse(18, 17.2, 5, 1.4, -0.1, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f7a3a';
      ctx.beginPath(); ctx.moveTo(24, 19); ctx.quadraticCurveTo(29, 14.4, 34, 17.4); ctx.quadraticCurveTo(29.5, 20.8, 24, 19); ctx.closePath(); ctx.fill(); stroke(1.4);
      break;
    }
    case 'food_stew':
    case 'food_soup': {
      const meaty = visual === 'food_stew';
      steam(ctx, meaty ? [[17, 13], [31, 12]] : [[24, 11]]);
      const bowl = ctx.createLinearGradient(0, 20, 0, 43);
      bowl.addColorStop(0, meaty ? '#6a7386' : '#b98652'); bowl.addColorStop(1, meaty ? '#2c3242' : '#5e3a1e');
      ctx.fillStyle = bowl;
      ctx.beginPath(); ctx.moveTo(4, 21); ctx.quadraticCurveTo(6, 40, 17, 42.5); ctx.lineTo(31, 42.5); ctx.quadraticCurveTo(42, 40, 44, 21); ctx.closePath(); ctx.fill(); stroke(2.5);
      if (!meaty) {
        ctx.strokeStyle = 'rgba(70, 40, 18, 0.6)'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(9, 32); ctx.quadraticCurveTo(24, 38, 39, 32); ctx.stroke();
      }
      ctx.fillStyle = meaty ? '#8a4a20' : '#e6d3a2';
      ctx.beginPath(); ctx.ellipse(24, 21, 20, 6.8, 0, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      ctx.fillStyle = meaty ? 'rgba(232, 156, 84, 0.45)' : 'rgba(255, 250, 226, 0.75)';
      ctx.beginPath(); ctx.ellipse(16, 19, 7, 1.8, -0.08, 0, Math.PI * 2); ctx.fill();
      if (meaty) {
        for (const [mx, my, mr] of [[17, 20.5, -0.3], [28, 22, 0.25]] as const) {
          ctx.save(); ctx.translate(mx, my); ctx.rotate(mr);
          ctx.fillStyle = '#5a2310'; ctx.beginPath(); ctx.roundRect(-5.4, -4.6, 10.8, 7.6, 2.4); ctx.fill(); stroke(1.8);
          ctx.fillStyle = '#b8653a'; ctx.beginPath(); ctx.roundRect(-3.8, -3.6, 7.6, 2.6, 1.3); ctx.fill();
          ctx.restore();
        }
      }
      for (const [mx, my, k] of (meaty ? [[36, 18.6, 0.8]] : [[17, 21.5, 1], [30, 19.4, 0.9]]) as Array<[number, number, number]>) {
        ctx.save(); ctx.translate(mx, my); ctx.scale(k, k);
        ctx.fillStyle = '#a56c40';
        ctx.beginPath(); ctx.moveTo(-6, 0); ctx.bezierCurveTo(-6, -7, 6, -7, 6, 0); ctx.lineTo(1.8, 0.4); ctx.lineTo(1.8, 4); ctx.lineTo(-1.8, 4); ctx.lineTo(-1.8, 0.4); ctx.closePath(); ctx.fill(); stroke(1.7);
        ctx.restore();
      }
      if (!meaty) {
        ctx.fillStyle = '#4f8f45';
        ctx.beginPath(); ctx.moveTo(22, 25); ctx.quadraticCurveTo(27, 21.6, 32, 24.4); ctx.quadraticCurveTo(27, 27.6, 22, 25); ctx.closePath(); ctx.fill(); stroke(1.3);
      }
      break;
    }
    case 'food_feast': {
      steam(ctx, [[19, 9], [28, 7]]);
      // Tahta tabak
      ctx.fillStyle = '#6e4322';
      ctx.beginPath(); ctx.ellipse(24, 35.5, 21, 8.4, 0, 0, Math.PI * 2); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#a56f3e';
      ctx.beginPath(); ctx.ellipse(24, 33.5, 17.6, 5.8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(5.5, 5); ctx.scale(0.80, 0.80); roastBody(ctx, stroke); ctx.restore();
      for (const [lx, ly, rot] of [[8, 34, -2.5], [10, 37, 2.8], [38, 31, -0.6]] as const) {
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot);
        ctx.fillStyle = '#5fa653'; ctx.beginPath(); ctx.moveTo(-4, 0); ctx.quadraticCurveTo(1, -4.4, 7, 0); ctx.quadraticCurveTo(1, 4.4, -4, 0); ctx.closePath(); ctx.fill(); stroke(1.6);
        ctx.restore();
      }
      for (const [mx, my, k] of [[31, 37, 1], [38.5, 35.5, 0.75]] as const) {
        ctx.save(); ctx.translate(mx, my); ctx.scale(k, k);
        ctx.fillStyle = '#e4d6b8'; ctx.fillRect(-2, 0, 4, 4.4); 
        ctx.fillStyle = '#b87a4a'; ctx.beginPath(); ctx.moveTo(-6.4, 0.6); ctx.bezierCurveTo(-6, -8, 6, -8, 6.4, 0.6); ctx.closePath(); ctx.fill(); stroke(1.8);
        ctx.restore();
      }
      break;
    }
    case 'food_herb_roast': {
      steam(ctx, [[18, 11], [27, 9]]);
      ctx.save(); ctx.translate(0, 1); roastBody(ctx, stroke); ctx.restore();
      for (const [lx, ly, rot, k] of [[13, 25, -0.6, 0.8], [22, 21, 0.5, 0.7], [20, 32, -0.2, 0.9], [29, 28, 0.9, 0.7]] as const) {
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot); ctx.scale(k, k);
        ctx.fillStyle = '#6fb85c'; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.quadraticCurveTo(0, -4.6, 6, 0); ctx.quadraticCurveTo(0, 4.6, -5, 0); ctx.closePath(); ctx.fill(); stroke(1.7);
        ctx.restore();
      }
      ctx.fillStyle = '#5fa653';
      ctx.beginPath(); ctx.moveTo(6, 38); ctx.quadraticCurveTo(14, 33, 23, 41); ctx.quadraticCurveTo(13, 46, 6, 38); ctx.closePath(); ctx.fill(); stroke(2.1);
      ctx.strokeStyle = 'rgba(226, 246, 196, 0.65)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(9, 38.6); ctx.quadraticCurveTo(15, 38, 20, 40.6); ctx.stroke();
      break;
    }
    case 'food_cooked_meat': {
      // Rich Golden-Seared Roasted Venison Steak with charred grill marks, bone handle & rising warm steam!
      // Rising appetizing steam wisps
      ctx.strokeStyle = 'rgba(255, 245, 220, 0.72)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(18, 12); ctx.quadraticCurveTo(16, 8, 19, 4.5);
      ctx.moveTo(27, 10); ctx.quadraticCurveTo(25, 6.5, 28, 3);
      ctx.stroke();
      // Protruding bone end on right
      boneEnd(ctx, 30, 25, 41, 25);
      // Juicy roasted steak body
      const cg = ctx.createRadialGradient(18, 22, 3, 22, 26, 18);
      cg.addColorStop(0, '#e08946'); cg.addColorStop(0.55, '#9e471b'); cg.addColorStop(1, '#521e08');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.moveTo(6, 26); ctx.bezierCurveTo(6, 13, 19, 10, 30, 15);
      ctx.bezierCurveTo(37, 20, 36, 34, 26, 39);
      ctx.bezierCurveTo(15, 42, 6, 36, 6, 26); ctx.closePath();
      ctx.fill(); stroke(2.5);
      // Dark seared grill lines + glossy glaze highlight
      ctx.strokeStyle = '#361204'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(12, 21); ctx.lineTo(19, 34); ctx.moveTo(19, 17); ctx.lineTo(26, 31); ctx.moveTo(25, 18); ctx.lineTo(31, 27); ctx.stroke();
      ctx.fillStyle = 'rgba(255, 226, 168, 0.55)';
      ctx.beginPath(); ctx.ellipse(15, 20, 4.5, 2.2, -0.4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'weight_stone': {
      ctx.lineWidth = 6; ctx.strokeStyle = '#0b0d14';
      ctx.beginPath(); ctx.arc(24, 15, 8, Math.PI, 0); ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#a3afc9';
      ctx.beginPath(); ctx.arc(24, 15, 8, Math.PI, 0); ctx.stroke();
      const wg = ctx.createLinearGradient(8, 14, 40, 42);
      wg.addColorStop(0, '#a7a294'); wg.addColorStop(0.5, '#7b776c'); wg.addColorStop(1, '#4b483f');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.moveTo(12, 16); ctx.lineTo(36, 16); ctx.lineTo(43, 39); ctx.quadraticCurveTo(24, 45, 5, 39); ctx.closePath(); ctx.fill(); stroke(2.5);
      ctx.strokeStyle = 'rgba(40, 38, 32, 0.8)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(24, 22); ctx.lineTo(24, 34); ctx.moveTo(19, 30); ctx.lineTo(24, 35); ctx.lineTo(29, 30); ctx.stroke();
      break;
    }
    case 'scrap_iron': {
      ctx.fillStyle = 'rgba(8, 10, 16, 0.5)'; ctx.beginPath(); ctx.ellipse(24, 41, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
      const blade = (x: number, y: number, a: number, l: number, c1: string, c2: string) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(a);
        ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.lineTo(-3.6, -l); ctx.lineTo(-0.6, -l + 5); ctx.lineTo(1.4, -l - 2); ctx.lineTo(3.6, -l + 3); ctx.lineTo(3.6, 0); ctx.closePath(); ctx.fill(); stroke(2.2);
        ctx.fillStyle = c2; ctx.fillRect(-2, -l + 7, 1.8, l - 8); ctx.restore();
      };
      blade(14, 38, -0.62, 24, '#7a8296', '#b9c2d4'); blade(34, 38, 0.72, 21, '#7d6a5c', '#b0937c'); blade(24, 40, 0.08, 31, '#8d97ad', '#d3dbe9');
      ctx.fillStyle = '#5f5048'; ctx.beginPath(); ctx.moveTo(6, 40); ctx.quadraticCurveTo(10, 29, 21, 33); ctx.quadraticCurveTo(30, 27, 42, 40); ctx.quadraticCurveTo(24, 45, 6, 40); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#a0603a'; for (const [rx, ry] of [[14, 37], [22, 36.4], [31, 37.6], [36, 39]]) { ctx.beginPath(); ctx.arc(rx, ry, 1.6, 0, Math.PI * 2); ctx.fill(); }
      ctx.strokeStyle = '#8b7a6e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(10, 36); ctx.quadraticCurveTo(14, 32, 20, 35); ctx.stroke();
      break;
    }
    case 'key_cast': {
      for (const [c, w] of [[INK, 9], ['#6d7488', 5]] as const) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(9, 39); ctx.stroke(); }
      ctx.fillStyle = '#6d7488'; ctx.beginPath(); ctx.moveTo(9, 35); ctx.lineTo(16, 43); ctx.lineTo(21, 38); ctx.lineTo(14, 31); ctx.closePath(); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#e8762c'; ctx.beginPath(); ctx.moveTo(9.6, 37); ctx.lineTo(15.4, 42); ctx.lineTo(18, 39.4); ctx.lineTo(12.4, 34.4); ctx.closePath(); ctx.fill();
      // Kare, dövülmeden bırakılmış baş
      ctx.save(); ctx.translate(33.5, 14.5); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#7f879c'; ctx.beginPath(); ctx.roundRect(-9, -9, 18, 18, 3); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#b6bfd2'; ctx.fillRect(-7, -7.2, 14, 2.2);
      ctx.fillStyle = '#0c0f17'; ctx.beginPath(); ctx.roundRect(-3.8, -3.8, 7.6, 7.6, 1.4); ctx.fill(); stroke(1.8); ctx.restore();
      ctx.strokeStyle = '#ffb36b'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(24, 23); ctx.lineTo(15, 32); ctx.stroke();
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
    case 'art_whistle': {
      // Kemik Düdük: carved ivory bone whistle with crimson cord
      ctx.strokeStyle = '#b8324a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(14, 15, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ede4cc';
      ctx.beginPath(); ctx.roundRect(14, 18, 22, 11, 5); ctx.fill(); stroke(2.4);
      ctx.beginPath(); ctx.arc(33, 26, 7, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#181a24'; ctx.fillRect(21, 18, 6, 4);
      break;
    }
    case 'art_bell': {
      // Çan Dili: ornate brass dungeon handbell with clapper
      ctx.fillStyle = '#6e4726'; ctx.beginPath(); ctx.roundRect(21, 8, 6, 9, 2); ctx.fill(); stroke(2.2);
      ctx.fillStyle = goldCol;
      ctx.beginPath(); ctx.moveTo(17, 16); ctx.lineTo(31, 16); ctx.quadraticCurveTo(35, 30, 38, 35); ctx.lineTo(10, 35); ctx.quadraticCurveTo(13, 30, 17, 16); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#3c4559'; ctx.beginPath(); ctx.arc(24, 38, 3.6, 0, Math.PI * 2); ctx.fill(); stroke(2.0);
      break;
    }
    case 'art_brazier': {
      // Köz Mangalı: dark iron fire bowl brimming with glowing embers
      ctx.fillStyle = '#383e4d';
      ctx.beginPath(); ctx.moveTo(10, 22); ctx.lineTo(38, 22); ctx.lineTo(32, 36); ctx.lineTo(16, 36); ctx.closePath();
      ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#ff6b24';
      ctx.beginPath(); ctx.moveTo(13, 22); ctx.quadraticCurveTo(18, 10, 24, 12); ctx.quadraticCurveTo(30, 10, 35, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffe585'; ctx.beginPath(); ctx.arc(24, 18, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'art_mirror': {
      // Ay Aynası: silver crescent-framed oval lunar mirror
      ctx.fillStyle = '#8fa4cc'; ctx.beginPath(); ctx.ellipse(24, 21, 12, 15, 0, 0, Math.PI * 2); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#dcf2ff'; ctx.beginPath(); ctx.ellipse(24, 21, 8.5, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(19, 17); ctx.lineTo(27, 13); ctx.stroke();
      ctx.fillStyle = '#5a6b8c'; ctx.fillRect(21, 35, 6, 8); stroke(2.0);
      break;
    }
    case 'art_anvil_heart': {
      // Örs Kalbi: heavy iron heart-anvil with glowing forge core
      ctx.fillStyle = '#475166';
      ctx.beginPath(); ctx.moveTo(10, 18); ctx.lineTo(38, 18); ctx.lineTo(33, 27); ctx.lineTo(36, 37); ctx.lineTo(12, 37); ctx.lineTo(15, 27); ctx.closePath();
      ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#ff8c38';
      ctx.beginPath(); ctx.arc(24, 26, 4.5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'art_lens': {
      // Tür Merceği: jade-rimmed magnifying ocular lens with glowing emerald reticle
      ctx.fillStyle = '#5c4128'; ctx.beginPath(); ctx.roundRect(29, 29, 12, 5, 2); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#58c996'; ctx.beginPath(); ctx.arc(21, 21, 11, 0, Math.PI * 2); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#c8ffea'; ctx.beginPath(); ctx.arc(21, 21, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1b5e43'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(16, 21); ctx.lineTo(26, 21); ctx.moveTo(21, 16); ctx.lineTo(21, 26); ctx.stroke();
      break;
    }
    case 'art_hourglass': {
      // Kırık Kum Saati: brass frame cracked glass hourglass with glowing cyan sand
      ctx.fillStyle = goldCol; ctx.fillRect(13, 9, 22, 4); ctx.fillRect(13, 36, 22, 4); stroke(2.2);
      ctx.fillStyle = '#8ef5ff';
      ctx.beginPath(); ctx.moveTo(16, 13); ctx.lineTo(32, 13); ctx.lineTo(25, 24); ctx.lineTo(32, 36); ctx.lineTo(16, 36); ctx.lineTo(23, 24); ctx.closePath();
      ctx.fill(); stroke(2.2);
      ctx.strokeStyle = '#1b2030'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(20, 16); ctx.lineTo(27, 20); ctx.stroke();
      break;
    }
    case 'art_lockpick': {
      // Hırsız Anahtarlığı: steel ring with 3 curved burglar skeleton picks
      ctx.strokeStyle = '#a8b8d0'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(16, 15, 6, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#dce6f5'; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(20, 19); ctx.lineTo(35, 34); ctx.lineTo(31, 38);
      ctx.moveTo(18, 21); ctx.lineTo(26, 38); ctx.lineTo(22, 39);
      ctx.moveTo(21, 16); ctx.lineTo(38, 25); ctx.lineTo(36, 29);
      ctx.stroke();
      break;
    }
    case 'scroll_cyan':
    case 'scroll_kael':
    case 'scroll_vorn':
    case 'scroll_syr':
    case 'scroll_thul':
    case 'scroll_oth':
    case 'scroll_nyx':
    case 'scroll_mor':
    case 'scroll_zeth':
    case 'scroll_ild':
    case 'scroll_runa': {
      // Aged Ancient Parchment Scroll with rolled wooden end-spindles + ONE crisp first-language glyph!
      const pg = ctx.createLinearGradient(11, 10, 37, 38);
      pg.addColorStop(0, '#f5e6c4'); pg.addColorStop(0.55, '#dfc48f'); pg.addColorStop(1, '#b8945c');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.roundRect(10, 10, 28, 28, 2.5); ctx.fill(); stroke(2.4);
      // Top & bottom rolled parchment cylinders + wooden spindle caps
      ctx.fillStyle = '#c9a66b';
      ctx.beginPath(); ctx.roundRect(7, 6.5, 34, 6, 3); ctx.fill(); stroke(2.2);
      ctx.beginPath(); ctx.roundRect(7, 35.5, 34, 6, 3); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#6e4222';
      ctx.fillRect(5.5, 8, 3, 3); ctx.fillRect(39.5, 8, 3, 3);
      ctx.fillRect(5.5, 37, 3, 3); ctx.fillRect(39.5, 37, 3, 3);
      // Subtle parchment fold lines
      ctx.strokeStyle = 'rgba(110, 74, 34, 0.30)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(13, 15); ctx.lineTo(35, 15); ctx.moveTo(13, 33); ctx.lineTo(35, 33); ctx.stroke();

      // ONE bold ancient first-language geometric glyph centered at (24, 24)!
      ctx.strokeStyle = '#3d1d2e'; ctx.fillStyle = '#3d1d2e'; ctx.lineWidth = 2.6;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      if (visual === 'scroll_kael' || visual === 'scroll_cyan') {
        // KAEL: vertical spear piercing hollow diamond + cross bar
        ctx.beginPath();
        ctx.moveTo(24, 15.5); ctx.lineTo(24, 32.5);
        ctx.moveTo(24, 18.5); ctx.lineTo(29.5, 24); ctx.lineTo(24, 29.5); ctx.lineTo(18.5, 24); ctx.closePath();
        ctx.moveTo(17, 24); ctx.lineTo(31, 24);
        ctx.stroke();
      } else if (visual === 'scroll_vorn') {
        // VORN: twin-arc ancient eye with vertical slit & crown dot
        ctx.beginPath();
        ctx.moveTo(15.5, 24); ctx.quadraticCurveTo(24, 17, 32.5, 24);
        ctx.quadraticCurveTo(24, 31, 15.5, 24);
        ctx.moveTo(24, 19.5); ctx.lineTo(24, 28.5);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(24, 16.2, 1.5, 0, Math.PI * 2); ctx.fill();
      } else if (visual === 'scroll_syr') {
        // SYR: three-pronged forked ancient rune
        ctx.beginPath();
        ctx.moveTo(24, 32); ctx.lineTo(24, 16);
        ctx.moveTo(17, 17.5); ctx.lineTo(17, 22.5); ctx.lineTo(24, 26); ctx.lineTo(31, 22.5); ctx.lineTo(31, 17.5);
        ctx.moveTo(20, 31.5); ctx.lineTo(28, 31.5);
        ctx.stroke();
      } else if (visual === 'scroll_thul') {
        // THUL: interlocked hourglass rune with center bar
        ctx.beginPath();
        ctx.moveTo(17.5, 16.5); ctx.lineTo(30.5, 16.5); ctx.lineTo(17.5, 31.5); ctx.lineTo(30.5, 31.5); ctx.closePath();
        ctx.moveTo(16.5, 24); ctx.lineTo(31.5, 24);
        ctx.stroke();
      } else if (visual === 'scroll_oth') {
        // OTH: ringed ancient sun-staff with twin wings
        ctx.beginPath();
        ctx.arc(24, 23, 5.2, 0, Math.PI * 2);
        ctx.moveTo(24, 15); ctx.lineTo(24, 33);
        ctx.moveTo(16, 20); ctx.lineTo(19, 23); ctx.moveTo(32, 20); ctx.lineTo(29, 23);
        ctx.stroke();
      } else if (visual === 'scroll_mor') {
        // MOR: iki tepe, altında çizgi
        ctx.beginPath();
        ctx.moveTo(15.5, 28.5); ctx.lineTo(20, 17); ctx.lineTo(24, 25); ctx.lineTo(28, 17); ctx.lineTo(32.5, 28.5);
        ctx.moveTo(18, 32.5); ctx.lineTo(30, 32.5);
        ctx.stroke();
      } else if (visual === 'scroll_zeth') {
        // ZETH: kırık yıldırım, iki yanında nokta
        ctx.beginPath();
        ctx.moveTo(18, 16.5); ctx.lineTo(29.5, 16.5); ctx.lineTo(19, 25); ctx.lineTo(29, 25); ctx.lineTo(18.5, 32.5);
        ctx.stroke();
        for (const [dx, dy] of [[16.5, 22], [31.5, 28.5]]) { ctx.beginPath(); ctx.arc(dx, dy, 1.5, 0, Math.PI * 2); ctx.fill(); }
      } else if (visual === 'scroll_ild') {
        // ILD: üç dallı ağaç
        ctx.beginPath();
        ctx.moveTo(24, 33); ctx.lineTo(24, 15.5);
        ctx.moveTo(24, 21.5); ctx.lineTo(17, 16.5); ctx.moveTo(24, 21.5); ctx.lineTo(31, 16.5);
        ctx.moveTo(24, 28); ctx.lineTo(17, 23); ctx.moveTo(24, 28); ctx.lineTo(31, 23);
        ctx.stroke();
      } else if (visual === 'scroll_runa') {
        // RUNA: iç içe iki kare, biri dönük
        ctx.beginPath();
        ctx.rect(18, 18, 12, 12);
        ctx.moveTo(24, 14.8); ctx.lineTo(33.2, 24); ctx.lineTo(24, 33.2); ctx.lineTo(14.8, 24); ctx.closePath();
        ctx.stroke();
      } else {
        // NYX: horned crescent cradling an inverted triangle & dot
        ctx.beginPath();
        ctx.arc(24, 22, 6.2, 0.2, Math.PI - 0.2);
        ctx.moveTo(19.5, 17.5); ctx.lineTo(28.5, 17.5); ctx.lineTo(24, 25); ctx.closePath();
        ctx.stroke();
        ctx.beginPath(); ctx.arc(24, 31.2, 1.7, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }
    case 'gold': {
      ctx.fillStyle = '#f2be54';
      ctx.beginPath(); ctx.arc(17, 30, 10, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      ctx.beginPath(); ctx.arc(31, 22, 10, 0, Math.PI * 2); ctx.fill(); stroke(2.4);
      ctx.fillStyle = '#fff3b0'; ctx.fillRect(28, 18, 5, 3);
      break;
    }
    case 'chest_food': {
      // Pantry / Food Chest (Yemek Sandığı): warm honey-oak crate chest with emerald-green forged bands & golden apple crest!
      const fg = ctx.createLinearGradient(24, 8, 24, 42);
      fg.addColorStop(0, '#c78542'); fg.addColorStop(0.5, '#8f5222'); fg.addColorStop(1, '#542c0f');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.roundRect(3, 8, 42, 34, 5); ctx.fill(); stroke(2.6);
      ctx.fillStyle = '#d99a52'; ctx.beginPath(); ctx.roundRect(5, 10, 38, 13, 4); ctx.fill();
      ctx.fillStyle = '#47250e'; ctx.fillRect(5, 23, 38, 3.5);
      // Lush forest-green pantry bands!
      ctx.fillStyle = '#3cb869'; ctx.fillRect(9, 10, 5.5, 30); ctx.fillRect(33.5, 10, 5.5, 30);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.strokeRect(9, 10, 5.5, 30); ctx.strokeRect(33.5, 10, 5.5, 30);
      // Warm golden emblem clasp with tiny red apple/feast jewel!
      ctx.fillStyle = '#f2be54'; ctx.beginPath(); ctx.roundRect(18.5, 18.5, 11, 12, 3); ctx.fill(); stroke(2.2);
      ctx.fillStyle = '#e63956'; ctx.beginPath(); ctx.arc(24, 25, 3.3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6ee7a8'; ctx.fillRect(23.5, 20.3, 3, 2);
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
    case 'key_rusty': {
      for (const [c, w] of [[INK, 8], ['#8a5230', 4.4]] as const) {
        ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(29, 19); ctx.lineTo(9, 39); ctx.stroke();
      }
      ctx.fillStyle = '#8a5230';
      ctx.beginPath(); ctx.moveTo(10, 36); ctx.lineTo(16, 43); ctx.lineTo(20, 39); ctx.lineTo(14, 33); ctx.closePath(); ctx.fill(); stroke(2.1);
      ctx.strokeStyle = INK; ctx.lineWidth = 8.6; ctx.beginPath(); ctx.arc(34, 14, 7.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#a8673c'; ctx.lineWidth = 4.4; ctx.beginPath(); ctx.arc(34, 14, 7.2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = '#d9a077'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(34, 14, 8.2, 3.5, 5.1); ctx.moveTo(24, 22.6); ctx.lineTo(18, 28.6); ctx.stroke();
      ctx.fillStyle = '#5c3019';
      for (const [rx, ry] of [[22, 27], [16, 34], [39, 18], [29, 10]]) { ctx.beginPath(); ctx.arc(rx, ry, 1.5, 0, Math.PI * 2); ctx.fill(); }
      break;
    }
    case 'key_shard_1':
    case 'key_shard_2': {
      // Elmas Anahtar'ın kırığı: eksik parçaların yeri kesik çizgiyle belli
      const two = visual === 'key_shard_2';
      ctx.save();
      ctx.setLineDash([3.2, 3]); ctx.lineCap = 'butt';
      ctx.strokeStyle = 'rgba(156, 245, 255, 0.6)'; ctx.lineWidth = 1.7;
      ctx.beginPath();
      if (!two) { ctx.moveTo(24, 20.5); ctx.lineTo(16, 28.5); ctx.moveTo(27.5, 24); ctx.lineTo(24, 27.5); ctx.moveTo(19, 29); ctx.lineTo(24, 34); ctx.lineTo(21, 37); ctx.lineTo(16, 32); }
      ctx.moveTo(13.5, 31); ctx.lineTo(6, 38.5); ctx.lineTo(9.5, 42); ctx.lineTo(12, 39.5); ctx.lineTo(17, 43); ctx.lineTo(20, 40); ctx.lineTo(14, 34);
      ctx.stroke(); ctx.restore();
      if (two) {
        ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(16, 32); ctx.stroke();
        ctx.strokeStyle = '#6be4ff'; ctx.lineWidth = 4.6; ctx.beginPath(); ctx.moveTo(28, 20); ctx.lineTo(16.5, 31.5); ctx.stroke();
        ctx.fillStyle = '#9cf5ff'; ctx.beginPath(); ctx.moveTo(16, 32); ctx.lineTo(21, 37); ctx.lineTo(24, 34); ctx.lineTo(19, 29); ctx.closePath(); ctx.fill(); stroke(2.1);
      }
      const sg = ctx.createLinearGradient(23, 4, 44, 24);
      sg.addColorStop(0, '#ffffff'); sg.addColorStop(0.45, '#6be4ff'); sg.addColorStop(1, '#1e63a8');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(34, 3); ctx.lineTo(44, 14); ctx.lineTo(34, 25); ctx.lineTo(30.5, 23); ctx.lineTo(28.5, 19.5); ctx.lineTo(25.5, 18); ctx.lineTo(24, 14); ctx.closePath(); ctx.fill(); stroke(2.5);
      ctx.fillStyle = '#e8feff';
      ctx.beginPath(); ctx.moveTo(34, 8); ctx.lineTo(39, 14); ctx.lineTo(34, 20); ctx.lineTo(29, 14); ctx.closePath(); ctx.fill();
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

const METAL_TEXTURE_VISUALS = new Set<VisualStyleId>([
  // 31 Weapons
  'runeblade', 'greatsword', 'sword_curved', 'sword_special',
  'spear', 'trident', 'halberd', 'dragon_lance',
  'axe', 'cleaver_axe', 'battleaxe_double', 'executioner_axe',
  'mace', 'spiked_maul', 'flail', 'warhammer',
  'dagger', 'dagger_stiletto', 'dagger_assassin', 'dagger_kris',
  'fist_knuckle', 'fist_claw', 'fist_cestus', 'fist_titan',
  'bow', 'bone_bow', 'longbow', 'crossbow',
  'staff', 'staff_rune', 'staff_astral',
  // 12 Metal Warrior Armor Pieces
  'helm_chain', 'body_chain', 'boots_chain',
  'helm_scale', 'body_scale', 'boots_scale',
  'helm', 'plate', 'steel',
  'helm_bastion', 'body_bastion', 'boots_bastion',
]);

const ICON_TEXTURE_CACHE = new Map<string, HTMLCanvasElement>();

/**
 * 4-Segment Procedural Surface Craft & Texture Overlay (48×48 space):
 *  Segment 1 — Ham / Dövme (-3 Bronz: Kaba Döküm & Patina · -2 Demir: Kaba Dövme & Çizikli)
 *  Segment 2 — İşlenmiş / Parlatılmış (-1 Çelik: Saten Ayna · 0 Mitril: Şam Dalgalı / Damascus)
 *  Segment 3 — Efsunlu / Gravürlü (+1 Ay Çeliği: Hilal & Rün Gravürü · +2 Adamantium: Kristalize Örgü)
 *  Segment 4 — Zirve Cevher (+3 Yeşimtaşı: Kesme Cevher Fasetleri & Altın-Zümrüt Damarlar)
 */
function drawMaterialTexture48(ctx: CanvasRenderingContext2D, quality: ItemQuality): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (quality <= -3) {
    // -3 BRONZ: Matte cast roughness + hammered forging pits + subtle oxidized verdigris patina specks!
    ctx.fillStyle = 'rgba(42, 20, 6, 0.16)';
    ctx.fillRect(0, 0, 48, 48);
    // Hammered dark dimples with tiny warm catch-rims
    const pits: Array<[number, number, number]> = [
      [11, 12, 1.5], [18, 9, 1.3], [26, 14, 1.7], [34, 11, 1.4], [39, 17, 1.3],
      [14, 22, 1.6], [22, 24, 1.4], [31, 22, 1.7], [17, 32, 1.5], [28, 33, 1.6],
      [35, 30, 1.4], [12, 37, 1.3], [24, 39, 1.5],
    ];
    for (const [px, py, r] of pits) {
      ctx.fillStyle = 'rgba(24, 10, 2, 0.44)';
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255, 206, 148, 0.22)';
      ctx.beginPath(); ctx.arc(px - 0.5, py - 0.5, r * 0.55, 0, Math.PI * 2); ctx.fill();
    }
    // Oxidized bronze verdigris-patina pockets
    ctx.fillStyle = 'rgba(42, 146, 108, 0.44)';
    for (const [px, py, r] of [[15, 17, 1.9], [29, 18, 1.7], [21, 29, 2.0], [34, 25, 1.6], [19, 36, 1.5]]) {
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.fill();
    }
  } else if (quality === -2) {
    // -2 DEMİR: Cold hammered rough-forged iron — soot speckles + directional forge grind scratches!
    ctx.fillStyle = 'rgba(14, 16, 24, 0.14)';
    ctx.fillRect(0, 0, 48, 48);
    const scratches: Array<[number, number, number, number]> = [
      [8, 14, 19, 10], [22, 11, 35, 7], [12, 21, 27, 16], [28, 19, 41, 14],
      [9, 29, 23, 24], [24, 28, 39, 23], [14, 37, 29, 32], [26, 39, 40, 34],
      [18, 13, 24, 19], [30, 23, 35, 29],
    ];
    for (const [x1, y1, x2, y2] of scratches) {
      ctx.strokeStyle = 'rgba(10, 12, 20, 0.46)'; ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = 'rgba(215, 224, 240, 0.26)'; ctx.lineWidth = 0.8;
      ctx.beginPath(); ctx.moveTo(x1, y1 + 1.1); ctx.lineTo(x2, y2 + 1.1); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(10, 12, 18, 0.38)';
    for (const [px, py] of [[14, 15], [31, 12], [20, 25], [34, 27], [17, 34], [29, 36]]) {
      ctx.beginPath(); ctx.arc(px, py, 1.15, 0, Math.PI * 2); ctx.fill();
    }
  } else if (quality === -1) {
    // -1 ÇELİK: Clean smooth satin-mirror steel — ZERO roughness, crisp diagonal polish sweeps!
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.beginPath();
    ctx.moveTo(15, 0); ctx.lineTo(25, 0); ctx.lineTo(7, 48); ctx.lineTo(-3, 48);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(225, 240, 255, 0.22)';
    ctx.beginPath();
    ctx.moveTo(31, 0); ctx.lineTo(35.5, 0); ctx.lineTo(17.5, 48); ctx.lineTo(13, 48);
    ctx.closePath(); ctx.fill();
  } else if (quality === 0) {
    // 0 MİTRİL: Folded Damascus steel — luminous wavy ripple grain + crystalline ice sheen!
    for (let i = -3; i <= 11; i++) {
      const yBase = i * 5.2;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(240, 253, 255, 0.44)' : 'rgba(10, 82, 146, 0.38)';
      ctx.lineWidth = i % 2 === 0 ? 1.35 : 1.15;
      ctx.beginPath();
      for (let x = 0; x <= 48; x += 4) {
        const y = yBase + Math.sin(x * 0.28 + i * 1.1) * 2.1 - x * 0.22 + 8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Crisp specular ice gleam sweep
    ctx.fillStyle = 'rgba(255, 255, 255, 0.20)';
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(31, 0); ctx.lineTo(13, 48); ctx.lineTo(4, 48);
    ctx.closePath(); ctx.fill();
  } else if (quality === 1) {
    // +1 AY ÇELİĞİ: Enchanted lunar silverwork — etched crescent arcs & delicate rune filigree!
    const arcs: Array<[number, number, number, number, number]> = [
      [14, 14, 6.5, -0.4, 2.2], [28, 12, 7.5, 0.5, 3.0], [36, 22, 6.5, 1.4, 4.1],
      [18, 27, 7.2, -1.0, 1.8], [30, 32, 6.8, -0.3, 2.4], [14, 38, 6.0, -1.6, 0.9],
    ];
    for (const [cx, cy, r, a0, a1] of arcs) {
      ctx.strokeStyle = 'rgba(30, 10, 68, 0.48)'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.arc(cx + 0.6, cy + 0.6, r, a0, a1); ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 228, 255, 0.62)'; ctx.lineWidth = 1.25;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
    }
    // Engraved lunar silver dots & twin moonbeam highlight
    ctx.fillStyle = 'rgba(255, 240, 255, 0.68)';
    for (const [px, py] of [[16, 13], [29, 14], [22, 24], [33, 25], [25, 35]]) {
      ctx.beginPath(); ctx.arc(px, py, 1.15, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255, 242, 255, 0.30)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(39, 4); ctx.lineTo(12, 42); ctx.stroke();
  } else if (quality === 2) {
    // +2 ADAMANTİUM: Ultra-dense crystallized alloy — crisp diamond/hex lattice + crimson-gold vertex nodes!
    const step = 7.5;
    for (let d = -48; d <= 96; d += step) {
      ctx.strokeStyle = 'rgba(38, 4, 18, 0.48)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(d, 0); ctx.lineTo(d + 48, 48); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(d + 48, 0); ctx.lineTo(d, 48); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 210, 138, 0.34)'; ctx.lineWidth = 0.75;
      ctx.beginPath(); ctx.moveTo(d + 0.9, 0); ctx.lineTo(d + 48.9, 48); ctx.stroke();
    }
    // Specular gold-ruby micro-glints at crystal intersections
    ctx.fillStyle = 'rgba(255, 232, 178, 0.64)';
    for (let gy = 5; gy <= 43; gy += step) {
      for (let gx = 5 + ((Math.round(gy / step) % 2) * (step * 0.5)); gx <= 43; gx += step) {
        ctx.beginPath();
        ctx.moveTo(gx, gy - 1.3); ctx.lineTo(gx + 1.3, gy); ctx.lineTo(gx, gy + 1.3); ctx.lineTo(gx - 1.3, gy);
        ctx.closePath(); ctx.fill();
      }
    }
  } else {
    // +3 YEŞİMTAŞI: Hand-carved translucent imperial jade — polygonal gem facets + branching golden veins!
    const brightFacets: Array<Array<[number, number]>> = [
      [[0, 0], [22, 0], [14, 18], [0, 14]],
      [[22, 0], [48, 0], [34, 15]],
      [[14, 18], [34, 15], [26, 30]],
      [[0, 26], [16, 24], [10, 48], [0, 48]],
      [[34, 15], [48, 22], [32, 38]],
    ];
    ctx.fillStyle = 'rgba(218, 255, 238, 0.32)';
    for (const poly of brightFacets) {
      ctx.beginPath();
      poly.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath(); ctx.fill();
    }
    const darkFacets: Array<Array<[number, number]>> = [
      [[0, 14], [14, 18], [16, 24], [0, 26]],
      [[34, 15], [48, 0], [48, 22]],
      [[16, 24], [26, 30], [32, 38], [10, 48]],
      [[32, 38], [48, 22], [48, 48], [24, 48]],
    ];
    ctx.fillStyle = 'rgba(4, 62, 38, 0.34)';
    for (const poly of darkFacets) {
      ctx.beginPath();
      poly.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath(); ctx.fill();
    }
    // Crisp crystalline facet crease lines
    ctx.strokeStyle = 'rgba(235, 255, 246, 0.45)'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(22, 0); ctx.lineTo(14, 18); ctx.lineTo(34, 15); ctx.lineTo(26, 30); ctx.lineTo(32, 38);
    ctx.moveTo(14, 18); ctx.lineTo(16, 24); ctx.lineTo(10, 48);
    ctx.stroke();
    // Organic branching golden-emerald mineral veins!
    ctx.strokeStyle = 'rgba(255, 232, 138, 0.72)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(5, 42); ctx.lineTo(15, 31); ctx.lineTo(23, 26); ctx.lineTo(32, 16); ctx.lineTo(42, 7);
    ctx.moveTo(15, 31); ctx.lineTo(12, 20); ctx.lineTo(19, 11);
    ctx.moveTo(23, 26); ctx.lineTo(35, 29); ctx.lineTo(43, 24);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.56)'; ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(5, 42); ctx.lineTo(15, 31); ctx.lineTo(23, 26); ctx.lineTo(32, 16); ctx.lineTo(42, 7);
    ctx.stroke();
  }

  ctx.restore();
}

function getTexturedMetalIconCanvas(visual: VisualStyleId, size: number, quality: ItemQuality): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const px = Math.max(16, Math.round(size));
  const key = `${visual}|${quality}|${px}`;
  const hit = ICON_TEXTURE_CACHE.get(key);
  if (hit) return hit;

  const base = document.createElement('canvas');
  base.width = px;
  base.height = px;
  const bCtx = base.getContext('2d');
  if (!bCtx) return null;
  drawItemInk48(bCtx, visual, px, quality);

  const tex = document.createElement('canvas');
  tex.width = px;
  tex.height = px;
  const tCtx = tex.getContext('2d');
  if (!tCtx) return base;
  tCtx.scale(px / 48, px / 48);
  drawMaterialTexture48(tCtx, quality);

  // Composite texture onto non-ink pixels ONLY so #090b12 dark ink outlines stay 100% razor-sharp!
  const bImg = bCtx.getImageData(0, 0, px, px);
  const tImg = tCtx.getImageData(0, 0, px, px);
  const bd = bImg.data;
  const td = tImg.data;
  for (let i = 0; i < bd.length; i += 4) {
    const ba = bd[i + 3];
    if (ba < 110) continue;
    const ta = td[i + 3];
    if (ta === 0) continue;
    const lum = bd[i] * 0.299 + bd[i + 1] * 0.587 + bd[i + 2] * 0.114;
    if (lum < 34) continue;
    const inkProtect = lum < 64 ? (lum - 34) / 30 : 1;
    const a = (ta / 255) * inkProtect;
    const inv = 1 - a;
    bd[i]     = Math.round(bd[i] * inv + td[i] * a);
    bd[i + 1] = Math.round(bd[i + 1] * inv + td[i + 1] * a);
    bd[i + 2] = Math.round(bd[i + 2] * inv + td[i + 2] * a);
  }
  bCtx.putImageData(bImg, 0, 0);

  if (ICON_TEXTURE_CACHE.size > 450) ICON_TEXTURE_CACHE.clear();
  ICON_TEXTURE_CACHE.set(key, base);
  return base;
}

export function drawScrollEffectBadge(
  ctx: CanvasRenderingContext2D,
  effect: ScrollEffectId,
  size: number
): void {
  ctx.save();
  ctx.scale(size / 48, size / 48);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#070911';
  const cx = 36;
  const cy = 36;

  // Crisp dark pill backing so the effect symbol reads instantly on parchment
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(cx, cy, 8.8, 0, Math.PI * 2); ctx.fill();

  if (effect === 'upgrade_trinket') {
    // Bright green '+' upgrade symbol
    ctx.strokeStyle = '#5ef59b'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, cy - 5); ctx.lineTo(cx, cy + 5); ctx.moveTo(cx - 5, cy); ctx.lineTo(cx + 5, cy); ctx.stroke();
  } else if (effect === 'identify') {
    // Glowing cyan eye-diamond
    ctx.strokeStyle = '#6be4ff'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(cx - 5.5, cy); ctx.quadraticCurveTo(cx, cy - 4.5, cx + 5.5, cy);
    ctx.quadraticCurveTo(cx, cy + 4.5, cx - 5.5, cy);
    ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, 2, 0, Math.PI * 2); ctx.fill();
  } else if (effect === 'invisibility') {
    // Ethereal violet cloak / vanishing crescent
    ctx.fillStyle = '#c28cff';
    ctx.beginPath(); ctx.arc(cx - 0.5, cy, 5, 0.45, Math.PI * 2 - 0.45); ctx.quadraticCurveTo(cx - 1.5, cy, cx + 3.5, cy - 2); ctx.fill();
  } else if (effect === 'teleport') {
    // Bright cyan portal vortex ring
    ctx.strokeStyle = '#6be4ff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(cx, cy, 4.8, 0.3, Math.PI * 1.85); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (effect === 'remove_curse') {
    // Luminous silver-white purifying star cross
    ctx.strokeStyle = '#e8fcff'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5.2); ctx.lineTo(cx, cy + 5.2);
    ctx.moveTo(cx - 5.2, cy); ctx.lineTo(cx + 5.2, cy);
    ctx.stroke();
    ctx.fillStyle = '#6be4ff'; ctx.beginPath(); ctx.arc(cx, cy, 2.0, 0, Math.PI * 2); ctx.fill();
  } else {
    // Blood Curse (Kan Mührü): crimson blood-drop seal with golden crit spark!
    ctx.fillStyle = '#e82e4d';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 5.4);
    ctx.quadraticCurveTo(cx + 5.2, cy + 0.5, cx + 4.2, cy + 3.2);
    ctx.arc(cx, cy + 2.2, 4.4, 0.2, Math.PI - 0.2);
    ctx.quadraticCurveTo(cx - 5.2, cy + 0.5, cx, cy - 5.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(cx, cy + 2, 1.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/**
 * Full-slot Item Icon Renderer (Bold Ink & Forged Steel + 4-Segment Material Craft Textures).
 * Draws bottom-right mini effect icon on IDENTIFIED potions & scrolls cleanly.
 */
export function drawItemIcon(
  ctx: CanvasRenderingContext2D,
  visual: VisualStyleId,
  size: number,
  quality: ItemQuality = -1,
  identifiedEffect: PotionEffectId | null = null,
  robeElement?: MagicElement,
  bookTier: SpellBookTier = 1,
  identifiedScrollEffect: ScrollEffectId | null = null
): void {
  if (METAL_TEXTURE_VISUALS.has(visual)) {
    const cached = getTexturedMetalIconCanvas(visual, size, quality);
    if (cached) {
      ctx.drawImage(cached, 0, 0, size, size);
      if (identifiedEffect) drawPotionEffectBadge(ctx, identifiedEffect, size);
      return;
    }
  }
  drawItemInk48(ctx, visual, size, quality, robeElement, bookTier);
  if (identifiedEffect) drawPotionEffectBadge(ctx, identifiedEffect, size);
  if (identifiedScrollEffect) drawScrollEffectBadge(ctx, identifiedScrollEffect, size);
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
  const isFood = tier === 'food';

  // Exact lower body (matches static roundRect(3, 8, 42, 34, 5) bottom half y=21..42!)
  const bodyFill = isDia ? '#2979b8' : isGold ? '#b57b1b' : isFood ? '#8f5222' : '#7a451e';
  const bandCol = isDia ? '#e8feff' : isGold ? '#fff6c2' : isFood ? '#3cb869' : '#6c7c9c';
  const lidBandCol = isDia ? '#ffffff' : isGold ? '#fff8cc' : isFood ? '#4ed47f' : '#7e8fad';
  const rimDark = isDia ? '#123866' : isGold ? '#5c360a' : '#47250e';

  // 1. Hinged back-open lid underside & dark interior cavity (drawn BEHIND front rim so it opens in true 3D!)
  const p = Math.max(0, Math.min(1, openRatio));
  if (p > 0.03) {
    // Open back lid swinging upward & backward around the rear hinge at y = 20!
    const backLidTop = 20 - p * 17.5;
    const lidInnerFill = isDia ? '#144475' : isGold ? '#6b400b' : '#42220d';
    const lidOuterTop = isDia ? '#9cf4ff' : isGold ? '#ffe382' : isFood ? '#d99a52' : '#a3612e';
    // Curved outer crest of the flipped-back lid
    ctx.fillStyle = lidOuterTop;
    ctx.beginPath();
    ctx.moveTo(4, 21);
    ctx.lineTo(5.5, backLidTop + 2);
    ctx.quadraticCurveTo(24, backLidTop - 3.5, 42.5, backLidTop + 2);
    ctx.lineTo(44, 21);
    ctx.closePath();
    ctx.fill(); stroke(2.4);
    // Hollow underside of the open lid (gives true hinged-box perspective!)
    ctx.fillStyle = lidInnerFill;
    ctx.beginPath();
    ctx.roundRect(6.5, backLidTop + 4.5, 35, Math.max(2, 16 - backLidTop), 2.5);
    ctx.fill();
    // Rear metal hinges riveted along y = 19.5
    ctx.fillStyle = bandCol;
    ctx.fillRect(10, 18.2, 4.2, 3.2);
    ctx.fillRect(33.8, 18.2, 4.2, 3.2);

    // Interior chest cavity + warm treasure glow emerging from inside!
    const cavH = Math.min(8.5, 2 + p * 7.5);
    ctx.fillStyle = isDia ? '#0a203d' : '#1f1006';
    ctx.fillRect(5.5, 21 - cavH * 0.45, 37, cavH);
    const g = ctx.createLinearGradient(24, 24, 24, 20 - cavH * 1.1);
    if (isDia) {
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#7ef4ff'); g.addColorStop(1, 'rgba(92, 225, 255, 0)');
    } else {
      g.addColorStop(0, '#fff7c2'); g.addColorStop(0.5, '#ffd866'); g.addColorStop(1, 'rgba(255, 214, 102, 0)');
    }
    ctx.fillStyle = g;
    ctx.fillRect(7, 21 - cavH * 0.6, 34, cavH + 2);
  }

  // 2. Front lower chest body
  if (isDia) {
    const dg = ctx.createLinearGradient(6, 20, 42, 42);
    dg.addColorStop(0, '#5ce1ff'); dg.addColorStop(1, '#1c5a99');
    ctx.fillStyle = dg;
  } else if (isGold) {
    const cg = ctx.createLinearGradient(24, 20, 24, 42);
    cg.addColorStop(0, '#e8ae38'); cg.addColorStop(1, '#8c5a12');
    ctx.fillStyle = cg;
  } else {
    ctx.fillStyle = bodyFill;
  }
  ctx.beginPath(); ctx.roundRect(3, 21, 42, 21, 5); ctx.fill(); stroke(2.6);

  // Inner wood lip rim along front top edge of box
  ctx.fillStyle = rimDark;
  ctx.fillRect(5, 22, 38, 3.2);
  // Side vertical bands on lower body
  ctx.fillStyle = bandCol;
  ctx.fillRect(9, 22, 5, 18.5);
  ctx.fillRect(34, 22, 5, 18.5);

  // 3. Closed / Partially-Opening Front Dome Lid (smoothly folds away as p -> 0.55 so hinge flip feels seamless!)
  if (p < 0.62) {
    const closeScale = Math.max(0, 1 - p / 0.62);
    const lidH = Math.max(4.5, 15.5 * closeScale);
    const lidY = 23.5 - lidH - p * 4.5;
    if (isDia) {
      const lg = ctx.createLinearGradient(6, lidY, 42, lidY + lidH);
      lg.addColorStop(0, '#e8feff'); lg.addColorStop(0.5, '#8cf0ff'); lg.addColorStop(1, '#3da8db');
      ctx.fillStyle = lg;
    } else if (isGold) {
      const lg = ctx.createLinearGradient(24, lidY, 24, lidY + lidH);
      lg.addColorStop(0, '#fff5b8'); lg.addColorStop(0.55, '#ffe078'); lg.addColorStop(1, '#d99a26');
      ctx.fillStyle = lg;
    } else if (isFood) {
      ctx.fillStyle = '#d99a52';
    } else {
      ctx.fillStyle = '#a3612e';
    }
    ctx.beginPath(); ctx.roundRect(3, lidY, 42, lidH, 4.5); ctx.fill(); stroke(2.5);
    ctx.fillStyle = lidBandCol;
    ctx.fillRect(9, lidY + 1.5, 5, Math.max(2, lidH - 3));
    ctx.fillRect(34, lidY + 1.5, 5, Math.max(2, lidH - 3));
  }

  // 4. Tier-specific front lock/clasp (unlatches & stays cleanly on front rim!)
  const claspBounce = p < 0.3 ? -p * 6 : 0;
  if (isDia) {
    const cy = 24 + claspBounce;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(24, cy - 7); ctx.lineTo(30.5, cy); ctx.lineTo(24, cy + 7.5); ctx.lineTo(17.5, cy); ctx.closePath();
    ctx.fill(); stroke(2.1);
    ctx.fillStyle = '#3b9eff';
    ctx.beginPath(); ctx.moveTo(24, cy - 4); ctx.lineTo(27.5, cy); ctx.lineTo(24, cy + 4); ctx.lineTo(20.5, cy); ctx.closePath();
    ctx.fill();
    drawGlintStar(ctx, 13, 12, 4.2, '#ffffff');
    drawGlintStar(ctx, 37, 11, 4.8, '#e8feff');
  } else if (isGold) {
    const ly = 19 + claspBounce;
    ctx.fillStyle = '#b81d3a';
    ctx.beginPath(); ctx.roundRect(18.5, ly, 11, 12, 3); ctx.fill(); stroke(2.1);
    ctx.fillStyle = '#ff6b86'; ctx.fillRect(21, ly + 2.2, 6, 3.6);
    ctx.fillStyle = '#1a060b'; ctx.fillRect(22.5, ly + 6, 3, 3.8);
    drawGlintStar(ctx, 37, 11, 4.5, '#ffffff');
  } else {
    const ly = 20 + claspBounce;
    ctx.fillStyle = '#f2be54';
    ctx.beginPath(); ctx.roundRect(19.5, ly, 9, 10, 2); ctx.fill(); stroke(2.1);
    ctx.fillStyle = '#120a06'; ctx.fillRect(22.5, ly + 3.5, 3, 4);
  }

  ctx.restore();
}

export type HudIconKind = 'wait' | 'search' | 'bag' | 'spellbook' | 'journal' | 'bestiary' | 'map' | 'menu' | 'stairs' | 'speed' | 'sandbox';

/** Yemeğin üstünde tüten buhar */
function steam(ctx: CanvasRenderingContext2D, at: ReadonlyArray<readonly [number, number]>): void {
  ctx.strokeStyle = 'rgba(255, 245, 220, 0.72)'; ctx.lineWidth = 2;
  ctx.beginPath();
  for (const [x, y] of at) { ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 2.4, y - 4, x + 1, y - 7.4); }
  ctx.stroke();
}

/** Etten çıkan kemik: tek parça, tek kenar çizgisi */
function boneEnd(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number): void {
  const a = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(a) * 2.7, ny = Math.cos(a) * 2.7;
  for (const [col, grow] of [['#0a0b12', 2.1], ['#f5ebd6', 0]] as const) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 5 + grow * 2;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(x1 + nx * k, y1 + ny * k, 3.1 + grow, 0, Math.PI * 2); ctx.fill(); }
  }
}

/** Kemikli kızarmış et */
function roastBody(ctx: CanvasRenderingContext2D, stroke: (w: number) => void): void {
  boneEnd(ctx, 30, 25, 41, 25);
  const g = ctx.createRadialGradient(18, 22, 3, 22, 26, 18);
  g.addColorStop(0, '#e08946'); g.addColorStop(0.55, '#9e471b'); g.addColorStop(1, '#521e08');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(6, 26); ctx.bezierCurveTo(6, 13, 19, 10, 30, 15); ctx.bezierCurveTo(37, 20, 36, 34, 26, 39); ctx.bezierCurveTo(15, 42, 6, 36, 6, 26); ctx.closePath(); ctx.fill(); stroke(2.5);
  ctx.fillStyle = 'rgba(255, 226, 168, 0.55)';
  ctx.beginPath(); ctx.ellipse(15, 19, 4.5, 2, -0.4, 0, Math.PI * 2); ctx.fill();
}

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
  } else if (kind === 'spellbook') {
    // Handcrafted Arcane Grimoire / Spellbook icon matching the Leather Bag icon!
    // Cream pages edge
    ctx.fillStyle = '#f5e4be';
    ctx.beginPath(); ctx.roundRect(8, 5, 18, 22, 2.5); ctx.fill(); ctx.stroke();
    // Deep royal indigo-violet leather cover
    ctx.fillStyle = '#483482';
    ctx.beginPath(); ctx.roundRect(6, 4.5, 18, 22.5, 2.5); ctx.fill(); ctx.stroke();
    // Spine
    ctx.fillStyle = '#2b1d54';
    ctx.fillRect(6, 5, 4.2, 21.5); ctx.strokeRect(6, 5, 4.2, 21.5);
    // Brass corner trims
    ctx.fillStyle = '#f2be54';
    ctx.fillRect(10.5, 5.5, 3, 2.2); ctx.fillRect(20, 5.5, 3, 2.2);
    ctx.fillRect(10.5, 23.8, 3, 2.2); ctx.fillRect(20, 23.8, 3, 2.2);
    // Glowing arcane cyan star seal on cover
    ctx.fillStyle = '#6be4ff';
    ctx.beginPath();
    ctx.moveTo(17, 10.5); ctx.lineTo(18.6, 14.4); ctx.lineTo(22.4, 15.8);
    ctx.lineTo(18.6, 17.2); ctx.lineTo(17, 21); ctx.lineTo(15.4, 17.2);
    ctx.lineTo(11.6, 15.8); ctx.lineTo(15.4, 14.4); ctx.closePath();
    ctx.fill();
  } else if (kind === 'bestiary') {
    // Pençe izli deri kapaklı defter
    ctx.fillStyle = '#f0dfb8';
    ctx.beginPath(); ctx.roundRect(8, 5, 18, 22.5, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6a3b2a';
    ctx.beginPath(); ctx.roundRect(6, 4.5, 18, 22.5, 2.5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#43231a';
    ctx.fillRect(6, 5.4, 3.6, 20.8);
    ctx.fillStyle = '#f0dfb8';
    ctx.beginPath(); ctx.ellipse(17, 19.6, 3.9, 3.2, 0, 0, Math.PI * 2); ctx.fill();
    for (const [px, py, r] of [[12.3, 15.4, -0.4], [15.5, 12.6, -0.1], [19.2, 12.8, 0.15], [22, 15.9, 0.45]] as const) {
      ctx.beginPath(); ctx.ellipse(px, py, 1.45, 2.1, r, 0, Math.PI * 2); ctx.fill();
    }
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
  } else if (kind === 'map') {
    // Handcrafted Folded Parchment Dungeon Map with red-gold X & corridor lines!
    ctx.fillStyle = '#e5d1a3';
    ctx.beginPath();
    ctx.moveTo(4, 8); ctx.lineTo(12, 5.5); ctx.lineTo(20, 8.5); ctx.lineTo(28, 6);
    ctx.lineTo(28, 24.5); ctx.lineTo(20, 27); ctx.lineTo(12, 24); ctx.lineTo(4, 26.5);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Fold crease shadow panel in center
    ctx.fillStyle = '#cbb37f';
    ctx.beginPath();
    ctx.moveTo(12, 6); ctx.lineTo(20, 8.8); ctx.lineTo(20, 26.5); ctx.lineTo(12, 23.8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7d6338'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(12, 6.2); ctx.lineTo(12, 23.8);
    ctx.moveTo(20, 8.8); ctx.lineTo(20, 26.4);
    ctx.stroke();
    // Subtle dotted trail & crimson X
    ctx.strokeStyle = '#573c20'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(7.5, 20); ctx.quadraticCurveTo(13, 14, 18, 17); ctx.stroke();
    ctx.strokeStyle = '#c92642'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(21.5, 11.5); ctx.lineTo(25.5, 15.5);
    ctx.moveTo(25.5, 11.5); ctx.lineTo(21.5, 15.5);
    ctx.stroke();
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

/**
 * Bespoke per-monster death choreography in normalized 100x100 space (progress 0 -> 1).
 * Supports darkened/charred body + rising smoke when killed by fire!
 */
export function drawMonsterDeath(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  progress: number,
  opts?: { facing?: 1 | -1; burned?: boolean; remembered?: string; heroGear?: HeroVisualGear; rare?: RareId }
): void {
  const p = Math.max(0, Math.min(1, progress));
  const facing = opts?.facing ?? 1;
  const burned = !!opts?.burned;
  const eo = (u: number) => 1 - (1 - u) * (1 - u);
  const bodyDraw = (c: CanvasRenderingContext2D, tFrozen = 0) => {
    const drawBase = (targetCtx: CanvasRenderingContext2D) =>
      drawMonsterCraft(targetCtx, kind, tFrozen, {
        facing,
        rare: opts?.rare,
        remembered: opts?.remembered,
        awakened: kind === 'statue' || kind === 'duelist' || kind === 'duelist_archer',
        late: kind === 'weapon_master' ? { ...makeLateView(), guard: 1, bare: p > 0.02 } : undefined,
      });
    if (burned) {
      drawWithSilhouetteTint(c, drawBase, '18, 13, 10', Math.min(0.78, 0.28 + p * 0.65));
    } else if (p < 0.12) {
      drawWithSilhouetteFlash(c, drawBase, 0.50 * (1 - p / 0.12));
    } else {
      drawBase(c);
    }
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (kind === 'rat') {
    // Tips sideways onto flank, then crumbles into dark ash pile
    const tipP = Math.min(1, p / 0.52);
    const ashP = Math.max(0, (p - 0.42) / 0.58);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ashP * 1.05);
    ctx.translate(50, 84);
    ctx.rotate(facing * eo(tipP) * 1.48);
    ctx.scale(1, Math.max(0.35, 1 - ashP * 0.65));
    ctx.translate(-50, -84);
    bodyDraw(ctx);
    ctx.restore();
    // Spreading ash silhouette on floor
    if (ashP > 0) {
      ctx.globalAlpha = Math.sin(Math.min(1, ashP) * Math.PI * 0.72) * 0.85;
      ctx.fillStyle = burned ? '#1e1612' : '#4a4d57';
      ctx.beginPath();
      ctx.ellipse(50 + facing * 6, 86, 10 + ashP * 16, 4 + ashP * 5, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = i * 1.08 + 0.3;
        const r = 6 + ashP * 20;
        ctx.fillStyle = i % 2 === 0 ? '#6e7280' : '#ff8c42';
        ctx.fillRect(50 + Math.cos(a) * r, 82 - ashP * (8 + (i % 3) * 6), 2.5, 2.5);
      }
    }
  } else if (kind === 'slime') {
    // Flattens & spreads into a glistening puddle
    const flatP = eo(Math.min(1, p / 0.78));
    const fadeP = Math.max(0, (p - 0.65) / 0.35);
    ctx.save();
    ctx.globalAlpha = Math.max(0.12, 1 - fadeP * 0.85);
    ctx.translate(50, 88);
    ctx.scale(1 + flatP * 0.62, Math.max(0.14, 1 - flatP * 0.86));
    ctx.translate(-50, -88);
    bodyDraw(ctx);
    ctx.restore();
    // Glossy puddle emerging beneath
    ctx.globalAlpha = Math.min(0.8, p * 1.3) * (1 - fadeP * 0.35);
    ctx.fillStyle = burned ? 'rgba(42, 34, 30, 0.75)' : 'rgba(66, 170, 128, 0.62)';
    ctx.beginPath();
    ctx.ellipse(50, 88, 14 + flatP * 20, 4 + flatP * 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'skeleton') {
    // 4.5 Bone-burst telegraph: 0..0.24 bones rattle rapidly with warning glow before bursting radially outward!
    if (p < 0.24) {
      const rp = p / 0.24;
      const rattleX = Math.sin(rp * 42) * 3.5;
      ctx.save();
      ctx.translate(rattleX, 0);
      bodyDraw(ctx);
      // Warning glow inside ribcage right before burst
      const wg = ctx.createRadialGradient(50, 54, 2, 50, 54, 14 + rp * 12);
      wg.addColorStop(0, `rgba(255, 224, 150, ${(0.35 + rp * 0.45).toFixed(2)})`);
      wg.addColorStop(1, 'rgba(255, 90, 60, 0)');
      ctx.fillStyle = wg;
      ctx.beginPath(); ctx.arc(50, 54, 14 + rp * 12, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    } else {
      const bp = (p - 0.24) / 0.76;
      const bodyFade = Math.max(0, 1 - bp * 2.8);
      if (bodyFade > 0) {
        ctx.save();
        ctx.globalAlpha = bodyFade;
        ctx.translate(50, 86);
        ctx.scale(1 + bp * 0.26, Math.max(0.22, 1 - bp * 1.5));
        ctx.translate(-50, -86);
        bodyDraw(ctx);
        ctx.restore();
      }
      const fall = eo(Math.min(1, bp / 0.75));
      const settleFade = bp > 0.78 ? 1 - (bp - 0.78) / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = settleFade;
      const boneCol = burned ? '#5e554d' : '#e6dfc8';
      const boneEdge = '#1b1d24';
      const skX = 50 - facing * (6 + fall * 16);
      const skY = 30 + fall * 54 - Math.sin(fall * Math.PI) * 12;
      ctx.save();
      ctx.translate(skX, skY);
      ctx.rotate(-facing * fall * 2.1);
      ctx.fillStyle = boneCol; ctx.strokeStyle = boneEdge; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#141720';
      ctx.fillRect(-4, -1, 2.5, 2.5); ctx.fillRect(1.5, -1, 2.5, 2.5);
      ctx.restore();
      const bones: Array<[number, number, number]> = [
        [facing * 16, 0.8, 13], [-facing * 10, -0.7, 11], [facing * 24, 1.4, 10], [-facing * 20, -1.3, 10],
      ];
      for (const [bx, rot, len] of bones) {
        ctx.save();
        ctx.translate(50 + bx * fall, 54 + fall * 32 - Math.sin(fall * Math.PI) * 8);
        ctx.rotate(rot * fall * 2.2);
        ctx.strokeStyle = boneEdge; ctx.lineWidth = 4.5;
        ctx.beginPath(); ctx.moveTo(-len * 0.5, 0); ctx.lineTo(len * 0.5, 0); ctx.stroke();
        ctx.strokeStyle = boneCol; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-len * 0.5, 0); ctx.lineTo(len * 0.5, 0); ctx.stroke();
        ctx.restore();
      }
      const shX = 50 + facing * (10 + fall * 18);
      const shY = 58 + fall * 28;
      ctx.save();
      ctx.translate(shX, shY);
      ctx.scale(1, Math.max(0.42, 1 - fall * 0.58));
      ctx.fillStyle = '#6c778f'; ctx.strokeStyle = '#1c2230'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9d4e8'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
      ctx.restore();
    }
  } else if (kind === 'wraith') {
    // Empty cloak deflates gently to the floor as dark smoke drifts upward
    const dropP = eo(Math.min(1, p / 0.72));
    const fadeP = Math.max(0, (p - 0.5) / 0.5);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 0.9 - fadeP * 0.9);
    ctx.translate(50, 88);
    ctx.scale(1 + dropP * 0.25, Math.max(0.16, 1 - dropP * 0.84));
    ctx.translate(-50, -88);
    bodyDraw(ctx);
    ctx.restore();
    // Rising wispy spectral smoke
    for (let i = 0; i < 5; i++) {
      const sp = Math.max(0, Math.min(1, p * 1.25 - i * 0.08));
      ctx.globalAlpha = Math.sin(sp * Math.PI) * 0.55;
      ctx.fillStyle = burned ? '#2b2220' : '#7350a8';
      ctx.beginPath();
      ctx.arc(42 + i * 4 + Math.sin(sp * 5 + i) * 6, 72 - sp * 46, 5 + sp * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'warden') {
    // Heavy knees buckle (0..0.45), core dims, heavy armor slumps forward (0.45..1.0)
    const kneelP = eo(Math.min(1, p / 0.45));
    const slumpP = eo(Math.max(0, (p - 0.42) / 0.58));
    const fadeP = Math.max(0, (p - 0.82) / 0.18);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fadeP);
    ctx.translate(50, 89);
    ctx.translate(0, kneelP * 8 + slumpP * 6);
    ctx.rotate(facing * slumpP * 1.22);
    ctx.scale(1 + slumpP * 0.12, Math.max(0.55, 1 - kneelP * 0.22 - slumpP * 0.2));
    ctx.translate(-50, -89);
    bodyDraw(ctx);
    ctx.restore();
    // Fading void chest ember
    if (p < 0.65) {
      const glow = 1 - p / 0.65;
      ctx.globalAlpha = glow * 0.8;
      ctx.fillStyle = '#c27dff';
      ctx.beginPath();
      ctx.arc(50, 56 + kneelP * 12, 8 * glow, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'statue') {
    // Cracks flash, then fractures into tumbling granite slabs & dust
    const crackPhase = p < 0.28;
    if (crackPhase) {
      const jitter = Math.sin(p * 180) * 2.4;
      ctx.save();
      ctx.translate(jitter, 0);
      bodyDraw(ctx);
      ctx.strokeStyle = '#eef5ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(42, 34); ctx.lineTo(52, 52); ctx.lineTo(44, 70);
      ctx.moveTo(58, 40); ctx.lineTo(50, 56); ctx.lineTo(62, 74);
      ctx.stroke();
      ctx.restore();
    } else {
      const shP = eo((p - 0.28) / 0.72);
      const fade = p > 0.78 ? 1 - (p - 0.78) / 0.22 : 1;
      ctx.save();
      ctx.globalAlpha = fade;
      const chunks: Array<[number, number, number, number, number]> = [
        [-14, 34, -18, 10, -1.6], [10, 32, 16, 9, 1.4], [-8, 52, -12, 12, -1.1],
        [12, 54, 20, 11, 1.8], [0, 44, 4, 10, 0.9],
      ];
      for (const [ox, oy, dx, sz, rot] of chunks) {
        const cx = 50 + ox + dx * shP;
        const cy = oy + shP * (86 - oy) - Math.sin(shP * Math.PI) * 10;
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot * shP);
        ctx.fillStyle = burned ? '#423b38' : '#7b8599';
        ctx.strokeStyle = '#1b202b';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-sz * 0.5, -sz * 0.35);
        ctx.lineTo(sz * 0.45, -sz * 0.45);
        ctx.lineTo(sz * 0.55, sz * 0.35);
        ctx.lineTo(-sz * 0.35, sz * 0.45);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  } else if (kind === 'duelist' || kind === 'duelist_archer' || kind === 'weapon_master') {
    // Drops to knee, pitches forward, weapon slips out of hand onto floor
    const kneelP = eo(Math.min(1, p / 0.42));
    const fallP = eo(Math.max(0, (p - 0.38) / 0.62));
    const fadeP = Math.max(0, (p - 0.80) / 0.20);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fadeP);
    ctx.translate(50, 88);
    ctx.translate(0, kneelP * 7);
    ctx.rotate(facing * (kneelP * 0.18 + fallP * 1.24));
    ctx.scale(1, Math.max(0.62, 1 - kneelP * 0.22));
    ctx.translate(-50, -88);
    bodyDraw(ctx);
    ctx.restore();
    if (kind === 'weapon_master') {
      // Sopası elinden kayıp yere yatar
      const k = eo(Math.min(1, p / 0.5));
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - fadeP);
      ctx.translate(50 + facing * (5 + k * 20), 57 + k * k * 32);
      ctx.rotate(facing * (-0.92 + k * 1.02));
      for (const [w, c] of [[5.4, '#0c0806'], [2.8, '#9e6b3b']] as Array<[number, string]>) {
        ctx.strokeStyle = c; ctx.lineWidth = w;
        ctx.beginPath(); ctx.moveTo(-23, 0); ctx.lineTo(31, 0); ctx.stroke();
      }
      ctx.restore();
    }
    // Dropped rapier or bow sliding free beside them
    if (fallP > 0 && kind !== 'weapon_master') {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - fadeP);
      const wx = 50 + facing * (12 + fallP * 18);
      const wy = 78 + fallP * 10;
      ctx.translate(wx, wy);
      ctx.rotate(facing * (0.3 + fallP * 0.5));
      if (kind === 'duelist') {
        ctx.strokeStyle = '#e5edf8'; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(-8, 4); ctx.stroke();
      } else {
        ctx.strokeStyle = '#9e6835'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.arc(0, 0, 11, -1.1, 1.1); ctx.stroke();
      }
      ctx.restore();
    }
  } else if (kind === 'crypt_archer') {
    const fallP = eo(Math.min(1, p / 0.65));
    const fadeP = Math.max(0, (p - 0.72) / 0.28);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fadeP);
    ctx.translate(50, 88);
    ctx.rotate(-facing * fallP * 1.35);
    ctx.scale(1, Math.max(0.55, 1 - fallP * 0.35));
    ctx.translate(-50, -88);
    bodyDraw(ctx);
    ctx.restore();
  } else if (kind === 'spore_sac') {
    if (p < 0.32) {
      const s = 1 + (p / 0.32) * 0.26;
      ctx.save();
      ctx.translate(50, 86); ctx.scale(s, s); ctx.translate(-50, -86);
      bodyDraw(ctx);
      ctx.restore();
    } else {
      const bp = eo((p - 0.32) / 0.68);
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - bp);
      ctx.fillStyle = burned ? '#3b3228' : '#7ac943';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = 10 + bp * 34;
        ctx.beginPath();
        ctx.arc(50 + Math.cos(a) * r, 62 + Math.sin(a) * r * 0.7, 9 * (1 - bp * 0.55), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (kind === 'grave_priest') {
    const slumpP = eo(Math.min(1, p / 0.70));
    const fadeP = Math.max(0, (p - 0.72) / 0.28);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fadeP);
    ctx.translate(50, 88);
    ctx.scale(1 + slumpP * 0.28, Math.max(0.24, 1 - slumpP * 0.76));
    ctx.translate(-50, -88);
    bodyDraw(ctx);
    ctx.restore();
  } else if (kind === 'chain_warden') {
    const kneelP = eo(Math.min(1, p / 0.42));
    const crashP = eo(Math.max(0, (p - 0.42) / 0.45));
    const fadeP = Math.max(0, (p - 0.84) / 0.16);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fadeP);
    ctx.translate(50, 90);
    ctx.translate(0, kneelP * 8);
    ctx.rotate(facing * (kneelP * 0.16 + crashP * 1.28));
    ctx.scale(1, Math.max(0.55, 1 - kneelP * 0.22));
    ctx.translate(-50, -90);
    bodyDraw(ctx);
    ctx.restore();
  } else if (kind === 'deer') {
    // Graceful fold-legs collapse onto its side (meat spawns right as this finishes!)
    const lieP = eo(Math.min(1, p / 0.68));
    const fadeP = Math.max(0, (p - 0.65) / 0.35);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - fadeP);
    ctx.translate(50, 86);
    ctx.rotate(facing * lieP * 1.42);
    ctx.scale(1, Math.max(0.58, 1 - lieP * 0.34));
    ctx.translate(-50, -86);
    bodyDraw(ctx);
    ctx.restore();
  } else if (clanOfKind(kind)) {
    drawClanDeath(ctx, kind, p, facing, () => bodyDraw(ctx));
  } else if (isLateMonster(kind)) {
    const fall = (c: CanvasRenderingContext2D) => drawLateDeath(c, kind, p, facing, opts?.rare === 'kel_riza');
    if (burned) drawWithSilhouetteTint(ctx, fall, '18, 13, 10', Math.min(0.78, 0.28 + p * 0.65));
    else if (p < 0.12) drawWithSilhouetteFlash(ctx, fall, 0.50 * (1 - p / 0.12));
    else fall(ctx);
  } else if (isBiomeMonster(kind)) {
    drawBiomeMonsterDeath(ctx, kind, p, facing, () => bodyDraw(ctx));
  } else if (isLegacyNormalMonster(kind)) {
    drawLegacyNormalDeath(ctx, kind, p, facing);
  } else if (isBiomeBoss(kind)) {
    drawBiomeBossDeath(ctx, kind, p, facing, opts?.heroGear, drawHeroModular);
  } else {
    // Generic fallback
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p);
    bodyDraw(ctx);
    ctx.restore();
  }

  // Rising smoke curls whenever killed by fire!
  if (burned) {
    for (let si = 0; si < 4; si++) {
      const sp = Math.max(0, Math.min(1, p * 1.3 - si * 0.1));
      if (sp <= 0 || sp >= 1) continue;
      ctx.globalAlpha = Math.sin(sp * Math.PI) * 0.52;
      ctx.fillStyle = si % 2 === 0 ? '#2b2422' : '#524540';
      ctx.beginPath();
      ctx.arc(38 + si * 8 + Math.sin(sp * 6 + si) * 5, 76 - sp * 42, 4 + sp * 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

/**
 * Subtle non-blocking floor remnant left for 2-3 turns after a monster dies (drawn at tile center).
 */
export function drawDeathRemnant(
  ctx: CanvasRenderingContext2D,
  kind: EnemyKind,
  alpha: number,
  burned: boolean
): void {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha * 0.78;
  ctx.lineCap = 'round';

  if (clanOfKind(kind)) {
    drawClanRemnant(ctx, kind, burned);
  } else if (isLateMonster(kind)) {
    drawLateRemnant(ctx, kind, burned);
  } else if (isBiomeMonster(kind)) {
    drawBiomeRemnant(ctx, kind, burned);
  } else if (isLegacyNormalMonster(kind)) {
    drawLegacyNormalRemnant(ctx, kind, burned);
  } else if (isBiomeBoss(kind)) {
    drawBiomeBossRemnant(ctx, kind, burned);
  } else if (kind === 'rat') {
    ctx.fillStyle = burned ? '#1b1512' : '#4a4e59';
    ctx.beginPath(); ctx.ellipse(0, 2, 11, 5, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d3038';
    ctx.beginPath(); ctx.ellipse(4, 1, 5, 2.5, -0.2, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'slime') {
    ctx.fillStyle = burned ? 'rgba(38, 34, 30, 0.75)' : 'rgba(54, 148, 112, 0.58)';
    ctx.beginPath(); ctx.ellipse(0, 2, 14, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = burned ? 'rgba(85, 78, 72, 0.4)' : 'rgba(130, 232, 190, 0.45)';
    ctx.beginPath(); ctx.ellipse(-4, 0, 5, 2, -0.2, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'skeleton') {
    ctx.strokeStyle = burned ? '#574e47' : '#d6ceb8';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(3, 5); ctx.moveTo(-6, 6); ctx.lineTo(4, -1); ctx.stroke();
    ctx.fillStyle = '#5a657d';
    ctx.strokeStyle = '#1b2130';
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(8, 3, 6.5, 3.6, 0.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (kind === 'wraith') {
    ctx.fillStyle = burned ? '#1f1816' : '#2d2142';
    ctx.beginPath();
    ctx.moveTo(-11, 3); ctx.quadraticCurveTo(-2, -3, 10, 2); ctx.quadraticCurveTo(2, 7, -11, 3);
    ctx.fill();
  } else if (kind === 'warden') {
    ctx.fillStyle = '#282f42';
    ctx.strokeStyle = '#111520';
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(-2, 2, 11, 6, -0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4f3a66';
    ctx.beginPath(); ctx.arc(2, 1, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'statue') {
    ctx.fillStyle = '#6c768a';
    ctx.strokeStyle = '#1d222e';
    ctx.lineWidth = 1.2;
    for (const [rx, ry, rw, rh] of [[-8, 2, 6, 4], [2, 0, 7, 5], [7, 4, 5, 3.5], [-2, 5, 5, 3]]) {
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
    }
  } else if (kind === 'duelist' || kind === 'duelist_archer' || kind === 'weapon_master') {
    ctx.fillStyle = 'rgba(138, 24, 46, 0.65)';
    ctx.beginPath(); ctx.ellipse(-3, 3, 10, 4.5, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = kind === 'duelist' ? '#d8e3f2' : kind === 'weapon_master' ? '#9e6b3b' : '#9c6632';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-6, 5); ctx.lineTo(11, -1); ctx.stroke();
  } else if (kind === 'crypt_archer') {
    ctx.fillStyle = burned ? '#2b2420' : '#2a3340';
    ctx.beginPath(); ctx.ellipse(-2, 3, 10, 4.5, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9e6835'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(6, 2, 7, -1.1, 1.1); ctx.stroke();
  } else if (kind === 'spore_sac') {
    ctx.fillStyle = burned ? 'rgba(42, 34, 28, 0.72)' : 'rgba(92, 148, 52, 0.62)';
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(176, 232, 92, 0.45)';
    ctx.beginPath(); ctx.arc(-4, 1, 3, 0, Math.PI * 2); ctx.arc(5, 3, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'grave_priest') {
    ctx.fillStyle = burned ? '#1e1918' : '#352447';
    ctx.beginPath(); ctx.ellipse(0, 3, 12, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9a455'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(10, 0); ctx.stroke();
  } else if (kind === 'chain_warden') {
    ctx.fillStyle = '#384152'; ctx.strokeStyle = '#111520'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.ellipse(0, 3, 14, 6.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#9aa8bf'; ctx.lineWidth = 2; ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(-12, 5); ctx.quadraticCurveTo(0, -1, 13, 4); ctx.stroke();
    ctx.setLineDash([]);
  } else if (kind === 'deer') {
    ctx.fillStyle = burned ? 'rgba(34, 24, 18, 0.68)' : 'rgba(62, 92, 54, 0.45)';
    ctx.beginPath(); ctx.ellipse(0, 3, 11, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

/**
 * 1.5s 2.5D Hero Death Choreography in normalized 100x100 space:
 * 0.00..0.18: Stagger recoil back with arms flung outward
 * 0.18..0.48: Drop to knees clutching chest, weapon slips from right hand onto stone
 * 0.48..0.84: Collapse smoothly side-prone (ZERO cardboard squash!) with impact dust puff
 * 0.84..1.00: Settle limp on stone as warm lantern glow fades gently to darkness
 */
export function drawHeroDeath(
  ctx: CanvasRenderingContext2D,
  gear: HeroVisualGear,
  progress: number,
  facing: 1 | -1
): void {
  const p = Math.max(0, Math.min(1, progress));
  const eo = (u: number) => 1 - (1 - u) * (1 - u);
  const slumpRaw = p < 0.48 ? 0 : Math.min(1, (p - 0.48) / 0.34);
  // Natural ease-in-out gravity fall with subtle stone-hit bounce settle at p ~ 0.82!
  const slumpP = slumpRaw < 1 ? slumpRaw * slumpRaw * (3 - 2 * slumpRaw) : 1;
  const bounce = p >= 0.78 && p < 0.94 ? Math.sin(((p - 0.78) / 0.16) * Math.PI) * 0.055 : 0;

  // Warm dying lantern pool around hero that shrinks and fades cleanly
  const lanternGlow = Math.max(0, 1 - Math.max(0, (p - 0.44) / 0.54));
  if (lanternGlow > 0.02) {
    const rad = 16 + lanternGlow * 34;
    const g = ctx.createRadialGradient(50 + facing * slumpP * 10, 78, 2, 50 + facing * slumpP * 10, 78, rad);
    g.addColorStop(0, `rgba(255, 198, 108, ${(lanternGlow * 0.40).toFixed(2)})`);
    g.addColorStop(1, 'rgba(255, 160, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(50 + facing * slumpP * 10, 78, rad, 0, Math.PI * 2); ctx.fill();
  }

  // Ground shadow widening horizontally directly under the fallen hero!
  const shW = 24 + slumpP * 17;
  const shCx = 50;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 14, 0.55)';
  ctx.beginPath(); ctx.ellipse(shCx, 88, shW, 6.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Hero body rendered with true 2.5D deathPhase rig, pivoting smoothly around waist (50, 68)
  // Total fall angle (slumpP * 1.16 + torso leanAngle ~0.26 = ~81 deg) lands flush horizontal on stone with ZERO clipping!
  const droppedWeapon = p >= 0.32;
  const bodyGear: HeroVisualGear = droppedWeapon ? { ...gear, weapon: null } : gear;
  ctx.save();
  ctx.translate(50 - facing * slumpP * 10, 68 + slumpP * 8);
  ctx.rotate(facing * (slumpP * 1.14 - bounce));
  ctx.translate(-50, -68);
  drawHeroModular(ctx, bodyGear, 0, { facing, flash: p < 0.07, deathPhase: p });
  ctx.restore();

  // Subtle realistic stone dust puff when body impacts the dungeon floor (p 0.72..0.98)
  if (p >= 0.72 && p < 0.98) {
    const du = (p - 0.72) / 0.26;
    const alpha = (1 - du) * 0.44;
    ctx.save();
    ctx.fillStyle = `rgba(182, 174, 162, ${alpha.toFixed(2)})`;
    for (let i = -1; i <= 1; i++) {
      const dx = 50 + facing * (i * 15 + du * 7 * i);
      const dy = 84 - du * 8 - (i === 0 ? 2 : 0);
      ctx.beginPath(); ctx.arc(dx, dy, 4 + du * 5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // Dropped weapon clattering smoothly from right hand onto stone beside the fallen hero!
  if (gear.weapon && droppedWeapon) {
    const dropU = eo(Math.min(1, (p - 0.32) / 0.34));
    const wx = 50 + facing * (18 + dropU * 14);
    const wy = 71 + dropU * 19 - Math.sin(dropU * Math.PI) * 6;
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(facing * (0.45 + dropU * 0.98));
    ctx.scale(0.56, 0.56);
    ctx.translate(-24, -24);
    drawItemIcon(ctx, gear.weapon, 48, gear.weaponQuality ?? -1);
    ctx.restore();
  }
}

/**
 * 7.1 Traveling Merchant NPC (normalized 100x100 space): hooded wanderer with brass lantern,
 * overflowing supply pack & woven crimson-gold trade mat!
 */
export function drawMerchantCraft(ctx: CanvasRenderingContext2D, t: number): void {
  const bob = Math.sin(t * 2.6) * 1.4;
  const INK = '#0a0b12';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;

  // Woven trade carpet mat on floor
  ctx.fillStyle = '#5c1f30';
  ctx.beginPath(); ctx.roundRect(14, 78, 72, 16, 4); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#d4ae62'; ctx.lineWidth = 1.6;
  ctx.strokeRect(18, 81, 64, 10);
  ctx.strokeStyle = INK; ctx.lineWidth = 3.6;

  // Overflowing trader backpack behind shoulders
  fillGradRect(ctx, 20, 34 + bob, 20, 34, '#8a5d34', '#4a2e16', 5); ctx.stroke();
  ctx.fillStyle = '#e63956'; ctx.beginPath(); ctx.arc(25, 32 + bob, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#d8c49a'; ctx.fillRect(30, 27 + bob, 6, 9); ctx.strokeRect(30, 27 + bob, 6, 9);

  // Warm emerald-brown traveler cloak
  fillGradRect(ctx, 32, 38 + bob, 36, 46, '#2d6b5e', '#14332d', 9); ctx.stroke();
  ctx.fillStyle = '#c9973e'; ctx.fillRect(46, 42 + bob, 8, 36);

  // Hooded friendly face
  fillGradRect(ctx, 36, 15 + bob, 28, 25, '#3b8273', '#193d35', 10); ctx.stroke();
  ctx.fillStyle = '#181c26'; ctx.beginPath(); ctx.ellipse(50, 28 + bob, 9.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe599';
  ctx.beginPath(); ctx.arc(46.5, 27.5 + bob, 2.0, 0, Math.PI * 2); ctx.arc(53.5, 27.5 + bob, 2.0, 0, Math.PI * 2); ctx.fill();

  // Warm swaying brass lantern held in right hand!
  const sway = Math.sin(t * 3.4) * 2.2;
  const lx = 75 + sway;
  const ly = 54 + bob;
  const lg = ctx.createRadialGradient(lx, ly, 2, lx, ly, 26);
  lg.addColorStop(0, 'rgba(255, 224, 118, 0.72)');
  lg.addColorStop(0.5, 'rgba(255, 165, 58, 0.24)');
  lg.addColorStop(1, 'rgba(255, 140, 30, 0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(lx, ly, 26, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#ffe48a';
  ctx.beginPath(); ctx.roundRect(lx - 5, ly - 6, 10, 12, 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#c99342'; ctx.fillRect(lx - 6.5, ly - 8, 13, 3); ctx.fillRect(lx - 6.5, ly + 5, 13, 3);
  ctx.restore();
}

/**
 * 7.3 Animated Torchlit Dungeon Gate Scene for the Main Menu!
 */
export function drawTitleGateScene(ctx: CanvasRenderingContext2D, w: number, h: number, t: number): void {
  ctx.save();
  // Deep stone cavern wall backdrop
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.42, 16, w * 0.5, h * 0.46, Math.max(w, h) * 0.78);
  bg.addColorStop(0, '#1c2338');
  bg.addColorStop(0.55, '#0c101c');
  bg.addColorStop(1, '#04060c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle carved ashlar stone wall courses
  ctx.strokeStyle = 'rgba(130, 150, 195, 0.08)';
  ctx.lineWidth = 1;
  for (let row = 0; row * 28 < h; row++) {
    const y = row * 28;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    const off = (row % 2) * 24;
    for (let x = off; x < w; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 28); ctx.stroke();
    }
  }

  // Grand arched stone dungeon gate in center
  const cx = w * 0.5;
  const gateW = Math.min(w * 0.56, 200);
  const gateH = Math.min(h * 0.46, 220);
  const gx = cx - gateW * 0.5;
  const gy = h * 0.14;
  const archR = gateW * 0.5;

  // Outer carved stone archway frame
  ctx.fillStyle = '#1b2133';
  ctx.strokeStyle = '#5c6a8c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(gx - 14, gy + gateH);
  ctx.lineTo(gx - 14, gy + archR);
  ctx.arc(cx, gy + archR, archR + 14, Math.PI, 0);
  ctx.lineTo(gx + gateW + 14, gy + gateH);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Deep mysterious dungeon threshold inside archway
  const inner = ctx.createRadialGradient(cx, gy + gateH * 0.75, 6, cx, gy + gateH * 0.5, gateW * 0.8);
  inner.addColorStop(0, 'rgba(107, 228, 255, 0.22)');
  inner.addColorStop(0.5, '#090e1c');
  inner.addColorStop(1, '#030408');
  ctx.fillStyle = inner;
  ctx.beginPath();
  ctx.moveTo(gx, gy + gateH);
  ctx.lineTo(gx, gy + archR);
  ctx.arc(cx, gy + archR, archR, Math.PI, 0);
  ctx.lineTo(gx + gateW, gy + gateH);
  ctx.closePath();
  ctx.fill();

  // Heavy forged iron portcullis bars
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = '#333d54';
  ctx.lineWidth = 4;
  for (let i = 1; i <= 5; i++) {
    const bx = gx + (gateW / 6) * i;
    ctx.beginPath(); ctx.moveTo(bx, gy); ctx.lineTo(bx, gy + gateH); ctx.stroke();
  }
  for (let r = 1; r <= 3; r++) {
    const by = gy + (gateH / 4) * r;
    ctx.beginPath(); ctx.moveTo(gx, by); ctx.lineTo(gx + gateW, by); ctx.stroke();
  }
  ctx.restore();

  // Twin flickering wall torches flanking the stone gate!
  const flick1 = 0.88 + 0.12 * Math.sin(t * 11.3) + 0.06 * Math.sin(t * 23.7);
  const flick2 = 0.88 + 0.12 * Math.sin(t * 10.7 + 1.8) + 0.06 * Math.sin(t * 21.1);
  const torches: Array<[number, number, number]> = [
    [gx - 30, gy + gateH * 0.52, flick1],
    [gx + gateW + 30, gy + gateH * 0.52, flick2],
  ];
  for (const [tx, ty, fl] of torches) {
    const glow = ctx.createRadialGradient(tx, ty - 14, 3, tx, ty - 10, 96 * fl);
    glow.addColorStop(0, `rgba(255, 198, 92, ${(0.44 * fl).toFixed(2)})`);
    glow.addColorStop(0.45, `rgba(240, 108, 36, ${(0.18 * fl).toFixed(2)})`);
    glow.addColorStop(1, 'rgba(240, 90, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(tx - 110, ty - 120, 220, 220);

    // Iron bracket & wooden torch sconce
    ctx.fillStyle = '#2d3548'; ctx.fillRect(tx - 5, ty, 10, 22);
    ctx.fillStyle = '#6b4524'; ctx.fillRect(tx - 3.5, ty - 10, 7, 16);
    // Swaying layered flame
    const sway = Math.sin(t * 9 + tx) * 2.8;
    ctx.fillStyle = '#ff6b24';
    ctx.beginPath();
    ctx.moveTo(tx - 7, ty - 10);
    ctx.quadraticCurveTo(tx - 6, ty - 24 * fl, tx + sway, ty - 34 * fl);
    ctx.quadraticCurveTo(tx + 6, ty - 24 * fl, tx + 7, ty - 10);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe985';
    ctx.beginPath();
    ctx.moveTo(tx - 3.5, ty - 10);
    ctx.quadraticCurveTo(tx, ty - 20 * fl, tx + sway * 0.5, ty - 24 * fl);
    ctx.quadraticCurveTo(tx + 3, ty - 18 * fl, tx + 3.5, ty - 10);
    ctx.closePath(); ctx.fill();
  }

  // Rising warm ember sparks drifting upward across the gate
  for (let i = 0; i < 14; i++) {
    const ph = (t * (0.18 + (i % 5) * 0.04) + i * 0.13) % 1;
    const ex = cx + Math.sin(t * 1.4 + i * 2.1) * (gateW * 0.65);
    const ey = gy + gateH + 24 - ph * (gateH + 90);
    ctx.fillStyle = i % 3 === 0 ? '#7ef4ff' : '#ffd275';
    ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.65;
    ctx.beginPath(); ctx.arc(ex, ey, i % 2 === 0 ? 1.8 : 1.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/**
 * 30. Biome Entry Threshold Vignette (Kat 1, 6, 11, 16, 21 — shown for ~2s during floor transition!).
 */
export function drawBiomeDescentScene(
  ctx: CanvasRenderingContext2D,
  biomeId: 'crypt' | 'cistern' | 'ember' | 'moon' | 'palace'
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  const cx = w / 2;
  ctx.save();
  ctx.clearRect(0, 0, w, h);

  if (biomeId === 'crypt') {
    // Vaulted iron crypt doorway with torch glow & stone steps descending
    const bg = ctx.createRadialGradient(cx, h * 0.52, 8, cx, h * 0.52, w * 0.65);
    bg.addColorStop(0, '#2a3047'); bg.addColorStop(1, '#080a12');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b2030'; ctx.strokeStyle = '#637194'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, h * 0.56, 46, Math.PI, 0); ctx.lineTo(cx + 46, h); ctx.lineTo(cx - 46, h); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#070910';
    ctx.beginPath(); ctx.arc(cx, h * 0.58, 34, Math.PI, 0); ctx.lineTo(cx + 34, h); ctx.lineTo(cx - 34, h); ctx.closePath(); ctx.fill();
    // Iron portcullis bars & descending stone steps
    ctx.strokeStyle = '#4c5770'; ctx.lineWidth = 2.4;
    for (let bx = cx - 24; bx <= cx + 24; bx += 12) {
      ctx.beginPath(); ctx.moveTo(bx, h * 0.28); ctx.lineTo(bx, h * 0.72); ctx.stroke();
    }
    for (let s = 0; s < 4; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#313a52' : '#232a3d';
      ctx.fillRect(cx - 30 + s * 4, h * 0.74 + s * 9, 60 - s * 8, 7);
    }
    // Twin flickering crypt sconces
    for (const tx of [cx - 64, cx + 64]) {
      const tg = ctx.createRadialGradient(tx, h * 0.52, 2, tx, h * 0.52, 28);
      tg.addColorStop(0, 'rgba(255, 200, 96, 0.85)'); tg.addColorStop(1, 'rgba(255, 110, 30, 0)');
      ctx.fillStyle = tg; ctx.beginPath(); ctx.arc(tx, h * 0.52, 28, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffe585'; ctx.beginPath(); ctx.arc(tx, h * 0.52, 4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (biomeId === 'cistern') {
    // Flooded underwater stone arch with dripping moss & teal water reflection
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a1f29'); bg.addColorStop(0.65, '#123947'); bg.addColorStop(1, '#081e29');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1b4754'; ctx.strokeStyle = '#4c8e99'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx, h * 0.62, 54, Math.PI, 0); ctx.lineTo(cx + 54, h * 0.72); ctx.lineTo(cx - 54, h * 0.72); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#071c24';
    ctx.beginPath(); ctx.arc(cx, h * 0.64, 38, Math.PI, 0); ctx.lineTo(cx + 38, h * 0.72); ctx.lineTo(cx - 38, h * 0.72); ctx.closePath(); ctx.fill();
    // Shimmering cistern water surface
    ctx.fillStyle = 'rgba(46, 152, 178, 0.62)';
    ctx.fillRect(0, h * 0.70, w, h * 0.30);
    ctx.strokeStyle = '#9cf5ff'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(cx - 52 + i * 16, h * 0.76 + i * 8); ctx.lineTo(cx + 52 - i * 14, h * 0.76 + i * 8); ctx.stroke();
    }
    // Dripping moss stalactites
    ctx.fillStyle = '#2d7a5c';
    for (const mx of [cx - 32, cx - 10, cx + 18, cx + 38]) {
      ctx.beginPath(); ctx.moveTo(mx - 4, h * 0.24); ctx.lineTo(mx, h * 0.44); ctx.lineTo(mx + 4, h * 0.24); ctx.closePath(); ctx.fill();
    }
  } else if (biomeId === 'ember') {
    // Roaring iron furnace mouth with glowing molten grate & forged chains
    const bg = ctx.createRadialGradient(cx, h * 0.68, 8, cx, h * 0.6, w * 0.65);
    bg.addColorStop(0, '#ff8a32'); bg.addColorStop(0.35, '#6e2114'); bg.addColorStop(1, '#120b0d');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // Iron furnace frame & rivets
    ctx.fillStyle = '#262024'; ctx.strokeStyle = '#5c4b47'; ctx.lineWidth = 4;
    ctx.fillRect(cx - 64, 14, 128, h - 14); ctx.strokeRect(cx - 64, 14, 128, h - 14);
    // Glowing arched furnace hearth mouth
    const fg = ctx.createRadialGradient(cx, h * 0.72, 4, cx, h * 0.65, 42);
    fg.addColorStop(0, '#fff4b0'); fg.addColorStop(0.45, '#ff7324'); fg.addColorStop(1, '#52110b');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.arc(cx, h * 0.65, 36, Math.PI, 0); ctx.lineTo(cx + 36, h); ctx.lineTo(cx - 36, h); ctx.closePath(); ctx.fill();
    // Heavy vertical furnace grate bars
    ctx.strokeStyle = '#181316'; ctx.lineWidth = 4;
    for (let bx = cx - 24; bx <= cx + 24; bx += 12) {
      ctx.beginPath(); ctx.moveTo(bx, h * 0.34); ctx.lineTo(bx, h); ctx.stroke();
    }
  } else if (biomeId === 'moon') {
    // Tall Gothic lunar lancet window pouring silver moonlight onto marble floor
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#10162e'); bg.addColorStop(1, '#090b18');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    // Bright full moon & lancet window frame
    const mg = ctx.createRadialGradient(cx, h * 0.36, 4, cx, h * 0.36, 62);
    mg.addColorStop(0, 'rgba(235, 246, 255, 0.92)'); mg.addColorStop(0.4, 'rgba(150, 192, 255, 0.36)'); mg.addColorStop(1, 'rgba(80, 120, 210, 0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(cx, h * 0.36, 62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#eef6ff';
    ctx.beginPath(); ctx.arc(cx, h * 0.36, 17, 0, Math.PI * 2); ctx.fill();
    // Gothic pointed arch mullion frame
    ctx.strokeStyle = '#384670'; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(cx - 32, h * 0.84); ctx.lineTo(cx - 32, h * 0.38); ctx.quadraticCurveTo(cx - 30, h * 0.12, cx, h * 0.08);
    ctx.quadraticCurveTo(cx + 30, h * 0.12, cx + 32, h * 0.38); ctx.lineTo(cx + 32, h * 0.84); ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, h * 0.10); ctx.lineTo(cx, h * 0.84); ctx.moveTo(cx - 32, h * 0.54); ctx.lineTo(cx + 32, h * 0.54); ctx.stroke();
    // Slanted beam across marble floor
    ctx.fillStyle = 'rgba(195, 228, 255, 0.22)';
    ctx.beginPath(); ctx.moveTo(cx - 28, h * 0.84); ctx.lineTo(cx + 28, h * 0.84); ctx.lineTo(cx + 68, h); ctx.lineTo(cx - 12, h); ctx.closePath(); ctx.fill();
  } else {
    // Palace: endless receding silver-indigo mirror corridor with ghostly memory reflections!
    const bg = ctx.createRadialGradient(cx, h * 0.5, 6, cx, h * 0.5, w * 0.65);
    bg.addColorStop(0, '#2a3959'); bg.addColorStop(0.55, '#12182b'); bg.addColorStop(1, '#060812');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 6; i++) {
      const s = 1 - i * 0.15;
      const rw = 160 * s;
      const rh = 116 * s;
      ctx.strokeStyle = i === 5 ? '#ffe89c' : `rgba(156, 224, 255, ${(0.22 + i * 0.12).toFixed(2)})`;
      ctx.lineWidth = i === 5 ? 2 : 1.5;
      ctx.strokeRect(cx - rw / 2, h / 2 - rh / 2, rw, rh);
    }
    // Mirror reflection lines radiating from center vanishing point
    ctx.strokeStyle = 'rgba(130, 198, 255, 0.25)'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(cx, h / 2); ctx.moveTo(w, 0); ctx.lineTo(cx, h / 2);
    ctx.moveTo(0, h); ctx.lineTo(cx, h / 2); ctx.moveTo(w, h); ctx.lineTo(cx, h / 2);
    ctx.stroke();
    // Faint spectral silhouette waiting at center of mirrors
    ctx.fillStyle = 'rgba(190, 244, 255, 0.52)';
    ctx.beginPath(); ctx.arc(cx, h * 0.46, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(cx - 4, h * 0.52, 8, 12);
  }
  ctx.restore();
}

/**
 * Handcrafted 48×48 skill icons for ALL 21 learned spells!
 * Each learned spell gets its own unmistakable icon matching the spell's visual identity
 * (shown in the Spells tab, Learned Spell pop-up, Quick-Belt slots, and drag ghost).
 */
export function drawSpellIcon(
  ctx: CanvasRenderingContext2D,
  spellId: string,
  element: MagicElement,
  size = 64
): void {
  ctx.save();
  ctx.clearRect(0, 0, size, size);
  ctx.scale(size / 48, size / 48);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const INK = '#090b12';

  // Subtle elemental backdrop glow
  const bgMap: Record<MagicElement, [string, string]> = {
    fire:     ['rgba(255, 118, 42, 0.34)', 'rgba(60, 14, 8, 0.12)'],
    water:    ['rgba(72, 202, 255, 0.34)', 'rgba(10, 34, 64, 0.12)'],
    earth:    ['rgba(212, 163, 89, 0.32)', 'rgba(46, 30, 14, 0.12)'],
    air:      ['rgba(142, 245, 212, 0.30)', 'rgba(12, 48, 44, 0.12)'],
    electric: ['rgba(94, 230, 255, 0.36)', 'rgba(18, 28, 78, 0.14)'],
    light:    ['rgba(255, 232, 133, 0.36)', 'rgba(72, 52, 12, 0.12)'],
    dark:     ['rgba(182, 120, 255, 0.36)', 'rgba(34, 12, 62, 0.14)'],
  };
  const [bgIn, bgOut] = bgMap[element] ?? bgMap.fire;
  const rg = ctx.createRadialGradient(24, 24, 3, 24, 24, 22);
  rg.addColorStop(0, bgIn); rg.addColorStop(1, bgOut);
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(24, 24, 21, 0, Math.PI * 2); ctx.fill();

  const outline = (w = 2.4) => { ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); };

  switch (spellId) {
    // ================= ATEŞ (FIRE) =================
    case 'fire_bolt': {
      // Blazing pointed flame arrow streaking diagonally up-right
      const g = ctx.createLinearGradient(8, 38, 40, 8);
      g.addColorStop(0, '#c42718'); g.addColorStop(0.55, '#ff7b24'); g.addColorStop(1, '#fff29c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(40, 8); ctx.quadraticCurveTo(34, 24, 24, 30); ctx.lineTo(10, 40);
      ctx.lineTo(15, 27); ctx.quadraticCurveTo(18, 16, 40, 8);
      ctx.closePath(); ctx.fill(); outline(2.3);
      ctx.fillStyle = '#fff9cc';
      ctx.beginPath(); ctx.moveTo(35, 12); ctx.lineTo(25, 24); ctx.lineTo(22, 21); ctx.closePath(); ctx.fill();
      break;
    }
    case 'fireball': {
      // Roaring fiery orb with bursting flame crown & glowing white-gold core
      ctx.fillStyle = '#d9381e';
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 19.5 : 13.5;
        const px = 24 + Math.cos(a) * r;
        const py = 24 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); outline(2.3);
      const fg = ctx.createRadialGradient(22, 22, 2, 24, 24, 13);
      fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.45, '#ffe066'); fg.addColorStop(1, '#ff681f');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(24, 24, 12, 0, Math.PI * 2); ctx.fill(); outline(1.8);
      break;
    }
    case 'magma_ground': {
      // Cracked volcanic stone slab oozing molten lava veins + ember bubbles
      ctx.fillStyle = '#33221c';
      ctx.beginPath(); ctx.roundRect(7, 13, 34, 25, 6); ctx.fill(); outline(2.5);
      ctx.strokeStyle = '#ff621a'; ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(11, 20); ctx.lineTo(23, 25); ctx.lineTo(37, 19);
      ctx.moveTo(23, 25); ctx.lineTo(18, 35);
      ctx.moveTo(23, 25); ctx.lineTo(32, 34);
      ctx.stroke();
      ctx.strokeStyle = '#ffe570'; ctx.lineWidth = 1.9;
      ctx.stroke();
      // Rising lava drops
      ctx.fillStyle = '#ff9c36';
      ctx.beginPath(); ctx.arc(17, 10, 2.5, 0, Math.PI * 2); ctx.arc(31, 9, 2.0, 0, Math.PI * 2); ctx.fill();
      break;
    }

    // ================= SU (WATER) =================
    case 'frost_needle': {
      // Sharp crystalline frost icicle lance
      const g = ctx.createLinearGradient(10, 38, 38, 10);
      g.addColorStop(0, '#1e78c8'); g.addColorStop(0.55, '#7ef0ff'); g.addColorStop(1, '#ffffff');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(40, 8); ctx.lineTo(27, 29); ctx.lineTo(19, 31); ctx.lineTo(9, 39);
      ctx.lineTo(17, 29); ctx.lineTo(19, 21); ctx.closePath();
      ctx.fill(); outline(2.3);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(35, 13); ctx.lineTo(21, 27); ctx.stroke();
      break;
    }
    case 'water_prison': {
      // Translucent shimmering water bubble trapping a silhouette inside!
      const bg = ctx.createRadialGradient(19, 18, 3, 24, 24, 17);
      bg.addColorStop(0, '#e8fcff'); bg.addColorStop(0.55, '#4cc4ff'); bg.addColorStop(1, '#125ba8');
      ctx.fillStyle = bg;
      ctx.beginPath(); ctx.arc(24, 24, 16.5, 0, Math.PI * 2); ctx.fill(); outline(2.5);
      // Trapped dark figure silhouette inside bubble
      ctx.fillStyle = 'rgba(10, 26, 54, 0.72)';
      ctx.beginPath(); ctx.arc(24, 19, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.roundRect(19, 24, 10, 10, 4); ctx.fill();
      // Glossy specular bubble arc
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(24, 24, 12.5, -2.5, -1.6); ctx.stroke();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(33, 30, 2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'tsunami': {
      // Towering curling ocean wave crest with white foam
      const wg = ctx.createLinearGradient(8, 38, 38, 10);
      wg.addColorStop(0, '#0e4585'); wg.addColorStop(0.6, '#2fa8eb'); wg.addColorStop(1, '#d8f8ff');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(6, 38); ctx.quadraticCurveTo(10, 11, 28, 10);
      ctx.quadraticCurveTo(38, 10, 39, 19); ctx.quadraticCurveTo(34, 15, 29, 19);
      ctx.quadraticCurveTo(25, 24, 34, 29); ctx.lineTo(42, 38);
      ctx.closePath(); ctx.fill(); outline(2.5);
      // White curling foam edge
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(15, 21); ctx.quadraticCurveTo(24, 11, 35, 15); ctx.stroke();
      break;
    }

    // ================= TOPRAK (EARTH) =================
    case 'stone_snare': {
      // Three sharp jagged rocky spikes erupting upward
      const spikes: Array<[number, number, number, number]> = [[9, 39, 16, 17], [17, 39, 24, 8], [26, 39, 33, 18]];
      for (const [x0, y0, tx, ty] of spikes) {
        ctx.fillStyle = '#8c785c';
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(tx, ty); ctx.lineTo(x0 + 13, y0); ctx.closePath();
        ctx.fill(); outline(2.2);
        ctx.fillStyle = '#ccb694';
        ctx.beginPath(); ctx.moveTo(tx, ty + 2); ctx.lineTo(tx + 2, y0 - 2); ctx.lineTo(x0 + 3, y0 - 2); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'boulder_kick': {
      // Massive cracked flying boulder with motion streaks!
      ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(6, 16); ctx.lineTo(16, 16); ctx.moveTo(4, 24); ctx.lineTo(13, 24); ctx.moveTo(7, 32); ctx.lineTo(16, 32); ctx.stroke();
      const rg2 = ctx.createRadialGradient(26, 19, 3, 29, 24, 15);
      rg2.addColorStop(0, '#c7b395'); rg2.addColorStop(0.65, '#7a6953'); rg2.addColorStop(1, '#3d3328');
      ctx.fillStyle = rg2;
      ctx.beginPath();
      ctx.moveTo(16, 26); ctx.lineTo(20, 13); ctx.lineTo(32, 10); ctx.lineTo(41, 19);
      ctx.lineTo(39, 33); ctx.lineTo(26, 37); ctx.closePath(); ctx.fill(); outline(2.5);
      ctx.strokeStyle = '#2a221a'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(24, 16); ctx.lineTo(29, 24); ctx.lineTo(36, 22); ctx.moveTo(29, 24); ctx.lineTo(27, 32); ctx.stroke();
      break;
    }
    case 'golem_form': {
      // Imposing Stone Golem helm & broad shoulders with glowing amber eyes/core!
      ctx.fillStyle = '#6e6152';
      ctx.beginPath(); ctx.roundRect(7, 25, 34, 15, 5); ctx.fill(); outline(2.4);
      ctx.fillStyle = '#9c8c78';
      ctx.beginPath(); ctx.roundRect(14, 9, 20, 19, 5); ctx.fill(); outline(2.4);
      // Glowing eyes
      ctx.fillStyle = '#181410'; ctx.fillRect(17, 16, 14, 5);
      ctx.fillStyle = '#ffcf5c'; ctx.fillRect(19, 17.5, 4, 2.5); ctx.fillRect(25, 17.5, 4, 2.5);
      // Glowing chest core diamond
      ctx.fillStyle = '#ffcf5c';
      ctx.beginPath(); ctx.moveTo(24, 28); ctx.lineTo(28, 33); ctx.lineTo(24, 38); ctx.lineTo(20, 33); ctx.closePath(); ctx.fill(); outline(1.6);
      break;
    }

    // ================= HAVA (AIR) =================
    case 'wind_blast': {
      // Twin sweeping turquoise crescent wind blades
      ctx.strokeStyle = '#6cf0cc'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.arc(19, 24, 13, -1.1, 1.1); ctx.stroke();
      ctx.strokeStyle = '#d4fff3'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(25, 24, 11, -1.0, 1.0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8, 19); ctx.lineTo(22, 19); ctx.moveTo(10, 29); ctx.lineTo(24, 29); ctx.stroke();
      break;
    }
    case 'cyclone_vortex': {
      // Spiraling funnel tornado pulling inward!
      const rings: Array<[number, number, number]> = [[13, 15, 4.8], [19, 11.5, 4.0], [25, 8.2, 3.2], [31, 5.5, 2.4], [37, 3.2, 1.8]];
      for (const [ry, rx, ryH] of rings) {
        ctx.strokeStyle = '#8ef5d4'; ctx.lineWidth = 2.8;
        ctx.beginPath(); ctx.ellipse(24, ry, rx, ryH, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.ellipse(24, ry, rx * 0.78, ryH * 0.72, 0, 0.4, Math.PI * 1.4); ctx.stroke();
      }
      break;
    }
    case 'gale_force': {
      // High-pressure directional wind shockwave arrow bursting forward!
      ctx.fillStyle = '#5ee8c4';
      ctx.beginPath();
      ctx.moveTo(41, 24); ctx.lineTo(24, 10); ctx.lineTo(24, 17); ctx.lineTo(8, 17);
      ctx.lineTo(8, 31); ctx.lineTo(24, 31); ctx.lineTo(24, 38);
      ctx.closePath(); ctx.fill(); outline(2.4);
      ctx.strokeStyle = '#e8fff9'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(12, 24); ctx.lineTo(34, 24); ctx.stroke();
      break;
    }

    // ================= ELEKTRİK (ELECTRIC) =================
    case 'chain_lightning': {
      // Branching multi-node chain lightning bolts
      ctx.strokeStyle = '#3dc8ff'; ctx.lineWidth = 5.2;
      ctx.beginPath(); ctx.moveTo(9, 13); ctx.lineTo(21, 22); ctx.lineTo(38, 14); ctx.moveTo(21, 22); ctx.lineTo(35, 36); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(9, 13); ctx.lineTo(21, 22); ctx.lineTo(38, 14); ctx.moveTo(21, 22); ctx.lineTo(35, 36); ctx.stroke();
      for (const [nx, ny] of [[9, 13], [21, 22], [38, 14], [35, 36]]) {
        ctx.fillStyle = '#ffe866'; ctx.beginPath(); ctx.arc(nx, ny, 3.4, 0, Math.PI * 2); ctx.fill(); outline(1.4);
      }
      break;
    }
    case 'shock_imbue': {
      // Steel blade wrapped in crackling electric lightning coils!
      ctx.fillStyle = '#b8cce0';
      ctx.beginPath(); ctx.moveTo(37, 9); ctx.lineTo(39, 14); ctx.lineTo(21, 32); ctx.lineTo(16, 27); ctx.closePath(); ctx.fill(); outline(2.2);
      ctx.fillStyle = '#734c18';
      ctx.beginPath(); ctx.moveTo(17, 29); ctx.lineTo(11, 35); ctx.lineTo(13, 37); ctx.lineTo(19, 31); ctx.closePath(); ctx.fill(); outline(2.0);
      // Crackling arcs around blade
      ctx.strokeStyle = '#5ee6ff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(16, 22); ctx.lineTo(24, 20); ctx.lineTo(21, 28); ctx.lineTo(32, 22); ctx.lineTo(33, 12); ctx.stroke();
      ctx.strokeStyle = '#fff599'; ctx.lineWidth = 1.4;
      ctx.stroke();
      break;
    }
    case 'thunder_dash': {
      // Blazing lightning dash bolt streaking diagonally with speed trails!
      ctx.strokeStyle = '#5ee6ff'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(6, 17); ctx.lineTo(18, 17); ctx.moveTo(5, 25); ctx.lineTo(16, 25); ctx.moveTo(7, 33); ctx.lineTo(19, 33); ctx.stroke();
      ctx.fillStyle = '#ffe866';
      ctx.beginPath();
      ctx.moveTo(31, 7); ctx.lineTo(18, 24); ctx.lineTo(26, 24);
      ctx.lineTo(21, 41); ctx.lineTo(38, 21); ctx.lineTo(29, 21);
      ctx.closePath(); ctx.fill(); outline(2.3);
      break;
    }

    // ================= AYDINLIK (LIGHT) =================
    case 'dawn_seal': {
      // Radiant golden 8-point sun-seal
      ctx.fillStyle = '#ffd852';
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 18 : 7.5;
        const px = 24 + Math.cos(a) * r;
        const py = 24 + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); outline(2.1);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(24, 24, 5, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'radiant_sanctum': {
      // Glowing golden sanctum floor halo with descending sunbeam pillars!
      const sg = ctx.createLinearGradient(24, 6, 24, 38);
      sg.addColorStop(0, 'rgba(255, 252, 210, 0.95)'); sg.addColorStop(1, 'rgba(255, 206, 72, 0.25)');
      ctx.fillStyle = sg;
      ctx.beginPath(); ctx.moveTo(15, 7); ctx.lineTo(33, 7); ctx.lineTo(39, 35); ctx.lineTo(9, 35); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffe570'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.ellipse(24, 35, 16, 6.5, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(24, 20, 4.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'solar_flash': {
      // Blazing lantern/flashlight cone beam radiating blinding white-gold rays!
      const cg = ctx.createLinearGradient(9, 24, 42, 24);
      cg.addColorStop(0, '#ffffff'); cg.addColorStop(0.55, '#ffe875'); cg.addColorStop(1, 'rgba(255, 210, 64, 0.18)');
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.moveTo(11, 24); ctx.lineTo(41, 8); ctx.lineTo(41, 40); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd852'; ctx.lineWidth = 2.0;
      ctx.beginPath(); ctx.moveTo(11, 24); ctx.lineTo(41, 8); ctx.moveTo(11, 24); ctx.lineTo(41, 40); ctx.moveTo(11, 24); ctx.lineTo(42, 24); ctx.stroke();
      ctx.fillStyle = '#fffce0'; ctx.beginPath(); ctx.arc(11, 24, 5.5, 0, Math.PI * 2); ctx.fill(); outline(2.1);
      break;
    }

    // ================= KARANLIK (DARK) =================
    case 'soul_drain': {
      // Violet spirit orb with draining dark tendrils!
      ctx.strokeStyle = '#b878ff'; ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(10, 12); ctx.quadraticCurveTo(18, 22, 24, 24);
      ctx.moveTo(38, 13); ctx.quadraticCurveTo(30, 22, 24, 24);
      ctx.moveTo(12, 36); ctx.quadraticCurveTo(19, 28, 24, 24);
      ctx.stroke();
      const dg = ctx.createRadialGradient(24, 24, 2, 24, 24, 11);
      dg.addColorStop(0, '#ffd4ff'); dg.addColorStop(0.5, '#9d4edd'); dg.addColorStop(1, '#260a47');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.arc(24, 24, 10, 0, Math.PI * 2); ctx.fill(); outline(2.3);
      break;
    }
    case 'dominate': {
      // Glowing amethyst hypnotic mind-eye with dark binding arcs!
      ctx.fillStyle = '#5c22a6';
      ctx.beginPath();
      ctx.moveTo(6, 24); ctx.quadraticCurveTo(24, 8, 42, 24); ctx.quadraticCurveTo(24, 40, 6, 24);
      ctx.closePath(); ctx.fill(); outline(2.5);
      ctx.fillStyle = '#e5b8ff';
      ctx.beginPath(); ctx.arc(24, 24, 7.5, 0, Math.PI * 2); ctx.fill(); outline(2.0);
      ctx.fillStyle = '#18052e';
      ctx.beginPath(); ctx.ellipse(24, 24, 2.8, 6.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(21.5, 21.5, 1.8, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'summon_servants': {
      // Twin hooded shadow-knight silhouettes with glowing amethyst eyes!
      const drawShade = (ox: number, oy: number, sc: number) => {
        ctx.save();
        ctx.translate(ox, oy); ctx.scale(sc, sc);
        ctx.fillStyle = '#331459';
        ctx.beginPath(); ctx.arc(0, -6, 7.5, Math.PI, 0); ctx.lineTo(9, 11); ctx.lineTo(-9, 11); ctx.closePath();
        ctx.fill(); outline(2.2 / sc);
        ctx.fillStyle = '#e5b8ff';
        ctx.fillRect(-4.2, -6.5, 3, 2.2); ctx.fillRect(1.2, -6.5, 3, 2.2);
        ctx.restore();
      };
      drawShade(16, 25, 0.92);
      drawShade(31, 28, 1.0);
      break;
    }

    // ================= USTALIK (4. SEVİYE) =================
    case 'ember_walk': {
      // Alevin üstünde yürüyen çizme
      for (const [x, h, c] of [[9, 13, '#e2481c'], [18, 9, '#ff9a2e'], [28, 11, '#e2481c'], [38, 15, '#ff9a2e']] as const) {
        ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 6, 42); ctx.quadraticCurveTo(x - 5, 42 - h * 0.6, x + 1, 42 - h); ctx.quadraticCurveTo(x + 6, 42 - h * 0.5, x + 6, 42); ctx.closePath(); ctx.fill(); outline(2);
      }
      ctx.fillStyle = '#8a4a2a'; ctx.beginPath(); ctx.moveTo(16, 6); ctx.lineTo(27, 6); ctx.lineTo(27, 20); ctx.quadraticCurveTo(38, 21, 39, 29); ctx.lineTo(39, 32); ctx.lineTo(15, 32); ctx.closePath(); ctx.fill(); outline(2.4);
      ctx.fillStyle = '#ffcf6a'; ctx.fillRect(15.5, 29, 23, 3); ctx.fillRect(17, 9, 9, 3);
      break;
    }
    case 'deep_freeze': {
      // Donmuş su üstünde büyük kristal
      ctx.fillStyle = '#4aa8d8'; ctx.beginPath(); ctx.ellipse(24, 37, 18, 6.4, 0, 0, Math.PI * 2); ctx.fill(); outline(2.2);
      ctx.fillStyle = '#c4f0ff'; ctx.beginPath(); ctx.ellipse(24, 36, 13, 3.8, 0, 0, Math.PI * 2); ctx.fill();
      for (const [x, y, w, h, l] of [[14, 36, 4.4, 17, -5], [34, 36, 4.4, 19, 5], [24, 38, 6, 32, 0]] as const) {
        ctx.fillStyle = '#bdeeff'; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * 0.8 + l * 0.6, y - h * 0.7); ctx.lineTo(x + l, y - h); ctx.lineTo(x + w * 0.8 + l * 0.6, y - h * 0.7); ctx.lineTo(x + w, y); ctx.closePath(); ctx.fill(); outline(2.2);
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(x - w * 0.2, y - 1); ctx.lineTo(x + l, y - h + 2); ctx.lineTo(x - w * 0.5 + l * 0.6, y - h * 0.68); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'stone_rampart': {
      for (const [x, y] of [[6, 14], [18, 8], [30, 13]] as const) {
        ctx.fillStyle = x === 18 ? '#a8a192' : '#8f8a80'; ctx.beginPath(); ctx.moveTo(x, 40); ctx.lineTo(x, y + 5); ctx.lineTo(x + 4, y); ctx.lineTo(x + 9, y + 1); ctx.lineTo(x + 12, y + 6); ctx.lineTo(x + 12, 40); ctx.closePath(); ctx.fill(); outline(2.3);
        ctx.strokeStyle = '#ece4ce'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(x + 2.6, y + 6.4); ctx.lineTo(x + 5, y + 3); ctx.lineTo(x + 8, y + 3.4); ctx.stroke();
        ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 13 + (x === 18 ? 4 : 0)); ctx.lineTo(x + 12, y + 12 + (x === 18 ? 5 : 0)); ctx.moveTo(x, 32); ctx.lineTo(x + 12, 31); ctx.stroke();
      }
      ctx.fillStyle = '#7d6a4f'; ctx.beginPath(); ctx.moveTo(3, 43); ctx.lineTo(8, 36); ctx.lineTo(17, 39); ctx.lineTo(26, 36); ctx.lineTo(37, 39); ctx.lineTo(45, 43); ctx.closePath(); ctx.fill(); outline(2.2);
      break;
    }
    case 'wind_wall': {
      // Rüzgârla dönen kalkan
      ctx.fillStyle = '#3f8f7c'; ctx.beginPath(); ctx.moveTo(24, 9); ctx.lineTo(35, 13); ctx.quadraticCurveTo(36, 30, 24, 39); ctx.quadraticCurveTo(12, 30, 13, 13); ctx.closePath(); ctx.fill(); outline(2.4);
      ctx.fillStyle = '#9bf5d8'; ctx.beginPath(); ctx.moveTo(24, 13); ctx.lineTo(24, 34); ctx.quadraticCurveTo(16, 27, 16.6, 15.4); ctx.closePath(); ctx.fill();
      for (const [y, rx] of [[17, 20], [30, 17]] as const) {
        ctx.beginPath(); ctx.ellipse(24, y, rx, 5, -0.12, 0.1, Math.PI * 1.02); outline(5); ctx.strokeStyle = '#e6fff6'; ctx.lineWidth = 2.4; ctx.stroke();
      }
      break;
    }
    case 'storm_rod': {
      ctx.fillStyle = '#6b7a9f'; ctx.beginPath(); ctx.moveTo(14, 43); ctx.lineTo(18, 37); ctx.lineTo(28, 36); ctx.lineTo(34, 43); ctx.closePath(); ctx.fill(); outline(2.2);
      ctx.fillStyle = '#a9b6d0'; ctx.fillRect(22, 16, 4, 24); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(22, 16, 4, 24);
      for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(17.5, 24 + i * 5); ctx.lineTo(30.5, 21.6 + i * 5); outline(4.6); ctx.strokeStyle = '#e0954f'; ctx.lineWidth = 2.4; ctx.stroke(); }
      ctx.fillStyle = '#8fefff'; ctx.beginPath(); ctx.arc(24, 12, 6.2, 0, Math.PI * 2); ctx.fill(); outline(2.2);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(22, 10, 2, 0, Math.PI * 2); ctx.fill();
      for (const s of [1, -1]) { ctx.beginPath(); ctx.moveTo(24 + s * 8, 13); ctx.lineTo(24 + s * 13, 10); ctx.lineTo(24 + s * 12, 17); ctx.lineTo(24 + s * 18, 21); outline(4.2); ctx.strokeStyle = '#fff3a0'; ctx.lineWidth = 2; ctx.stroke(); }
      break;
    }
    case 'light_decoy': {
      // Bir beden ve ışıktan ikizi
      const body = (x: number, fill: string, line: string) => {
        ctx.fillStyle = fill; ctx.strokeStyle = line; ctx.lineWidth = 2.3;
        ctx.beginPath(); ctx.moveTo(x - 9, 41); ctx.lineTo(x - 8, 27); ctx.quadraticCurveTo(x, 20, x + 8, 27); ctx.lineTo(x + 9, 41); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.arc(x, 15, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      };
      body(17, '#4a5a80', INK);
      body(31, '#ffe995', INK);
      ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(29, 13, 2.4, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(26, 29, 2.6, 9);
      drawGlintStar(ctx, 41, 9, 5, '#fff6cf');
      break;
    }
    case 'soul_bind': {
      ctx.beginPath(); ctx.moveTo(12, 18); ctx.quadraticCurveTo(24, 40, 36, 18); outline(6); ctx.strokeStyle = '#a865f2'; ctx.lineWidth = 3; ctx.stroke();
      for (const [x, y] of [[12, 17], [36, 17], [24, 33]] as const) {
        ctx.fillStyle = '#e6d2ff'; ctx.beginPath(); ctx.arc(x, y - 1, 7.4, Math.PI * 0.86, Math.PI * 0.14); ctx.lineTo(x + 4.4, y + 7); ctx.lineTo(x - 4.4, y + 7); ctx.closePath(); ctx.fill(); outline(2.2);
        ctx.fillStyle = '#3a1364'; ctx.beginPath(); ctx.arc(x - 2.8, y - 1, 1.9, 0, Math.PI * 2); ctx.arc(x + 2.8, y - 1, 1.9, 0, Math.PI * 2); ctx.fill();
      }
      break;
    }

    default: {
      // Fallback elemental star
      drawGlintStar(ctx, 24, 24, 15, '#ffe885');
      break;
    }
  }
  ctx.restore();
}

/** Savaşçı Usta (Weapon Master NPC in Master Hut): seasoned bearded master in steel-trimmed leather & crimson sash! */
export function drawWeaponMasterCraft(ctx: CanvasRenderingContext2D, t: number, drill?: { id: string; p: number; facing: 1 | -1 }, fight?: { guard: number; raise: number; p: number; bare?: boolean }): void {
  const bob = drill ? 0 : Math.sin(t * 2.2) * 1.1;
  // Öğrettiği hareketi sopasıyla kendisi yapar: gerilir, indirir, toplanır
  const s3 = (u: number) => { const c = Math.max(0, Math.min(1, u)); return c * c * (3 - 2 * c); };
  const wind = !drill ? 0 : drill.p < 0.34 ? s3(drill.p / 0.34) : 1 - s3((drill.p - 0.34) / 0.12);
  const hit = !drill ? 0 : drill.p < 0.34 ? 0 : drill.p < 0.48 ? s3((drill.p - 0.34) / 0.14) : drill.p < 0.68 ? 1 : 1 - s3((drill.p - 0.68) / 0.32);
  const spin = drill?.id === 'whirl' ? s3(drill.p) * Math.PI * 2 : 0;
  // Dövüş: sopa yandan göğse gelir (guard), başın üstüne kalkar (up), öne iner (down)
  const fp = fight?.p ?? 0, gd = s3(fight?.guard ?? 0);
  const up = !fight ? 0 : Math.max(s3(fight.raise) * (fp <= 0.30 ? 1 : 1 - s3((fp - 0.30) / 0.13)), fp <= 0 ? 0 : fp < 0.30 ? s3(fp / 0.30) : 1 - s3((fp - 0.30) / 0.13));
  const down = fp <= 0.30 ? 0 : fp < 0.43 ? s3((fp - 0.30) / 0.13) : fp < 0.62 ? 1 : 1 - s3((fp - 0.62) / 0.38);
  ctx.save();
  ctx.translate(50, 52 + bob * (1 - 0.5 * gd));
  if (fight) {
    ctx.translate(9 * down - 4 * up, 32); ctx.rotate(0.17 * down - 0.11 * up); ctx.scale(1, 1 - 0.035 * gd - 0.03 * down); ctx.translate(0, -32);
  }
  if (drill) {
    ctx.scale(drill.facing, 1);
    ctx.translate((drill.id === 'dagger' || drill.id === 'spear' ? 16 : 8) * hit - 4 * wind, 0);
    ctx.translate(0, 32); ctx.rotate(0.16 * hit - 0.12 * wind); ctx.translate(0, -32);
  }
  /** Sopa: iki elin tuttuğu yer ve açısı */
  const staff = (x: number, y: number, a: number, front: number, back: number) => {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(a);
    for (const [w, c] of [[5.4, '#0c0806'], [2.8, '#9e6b3b']] as Array<[number, string]>) {
      ctx.strokeStyle = c; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(-back, 0); ctx.lineTo(front, 0); ctx.stroke();
    }
    ctx.restore();
  };
  const arm = (sx: number, sy: number, hx: number, hy: number) => {
    for (const [w, c] of [[9, '#0c0806'], [5.6, '#353e52']] as Array<[number, string]>) {
      ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(hx, hy); ctx.stroke();
    }
    ctx.fillStyle = '#e5b893'; ctx.strokeStyle = '#0c0806'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hx, hy, 4.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  };
  // Dönerken sopa arkadan geçiyorsa bedenin altında kalır
  const orbitX = Math.cos(spin) * 20, orbitY = 2 + Math.sin(spin) * 9;
  if (drill?.id === 'whirl' && Math.sin(spin) < 0) staff(orbitX, orbitY, Math.atan2(Math.sin(spin) * 0.45, Math.cos(spin)), 26, 8);
  if (drill?.id === 'whirl') ctx.scale(0.62 + 0.38 * Math.abs(Math.cos(spin)), 1);

  // Warm grounded shadow
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.beginPath();
  ctx.ellipse(0, 32 - bob, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heavy iron-studded boots
  ctx.fillStyle = '#3b281c';
  ctx.strokeStyle = '#0c0806';
  ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.roundRect(-13, 18, 10, 14, 3); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(3, 18, 10, 14, 3); ctx.fill(); ctx.stroke();

  // Deep crimson master cloak behind shoulders
  ctx.fillStyle = '#6b1c24';
  ctx.beginPath();
  ctx.moveTo(-21, -8); ctx.lineTo(21, -8); ctx.lineTo(24, 24); ctx.lineTo(-24, 24);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // Steel-trimmed leather martial tunic + gold belt
  ctx.fillStyle = '#353e52';
  ctx.beginPath(); ctx.roundRect(-16, -10, 32, 30, 6); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9aa8c4';
  ctx.beginPath(); ctx.arc(-16, -6, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(16, -6, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Golden martial sash
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(-16, 8, 32, 5);
  ctx.strokeRect(-16, 8, 32, 5);

  // Weathered head + stern eyes + silver-white master beard
  ctx.fillStyle = '#e5b893';
  ctx.beginPath(); ctx.arc(0, -21, 12.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // Silver hair & headband
  ctx.fillStyle = '#cfd8e8';
  ctx.beginPath(); ctx.arc(0, -24, 12.5, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  ctx.fillStyle = '#a82332';
  ctx.fillRect(-12.5, -28, 25, 4);
  // White beard
  ctx.fillStyle = '#dce4f2';
  ctx.beginPath();
  ctx.moveTo(-10, -16); ctx.quadraticCurveTo(0, -2, 10, -16);
  ctx.lineTo(7, -19); ctx.lineTo(-7, -19);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // Determined eyes
  ctx.fillStyle = '#12151f';
  ctx.fillRect(-5.5, -23, 2.8, 2.5);
  ctx.fillRect(2.7, -23, 2.8, 2.5);
  if (gd > 0) {
    // Kaşlar çatılır
    ctx.strokeStyle = `rgba(226, 233, 245, ${gd.toFixed(2)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-7, -26.4); ctx.lineTo(-1.6, -24.4 + 0.6 * gd); ctx.moveTo(7, -26.4); ctx.lineTo(1.6, -24.4 + 0.6 * gd); ctx.stroke();
  }

  if (fight && gd > 0) {
    const w = Math.max(0, 1 - up - down), n = w + up + down, sway = Math.sin(t * 2.6) * 0.03 * w;
    const mix = (rest: number, ready: number, high: number, low: number) => ((rest + (ready - rest) * gd) * w + high * up + low * down) / n;
    const hx = mix(20, 5, 1, 23), hy = mix(2, 5, -33, 3), a = mix(-Math.PI / 2 + 0.036, -0.92, -0.52, 0.36) + sway, front = mix(28, 31, 31, 33), back = mix(28, 23, 24, 17);
    const near = mix(11, 11, 15, 11), far = mix(7, 7, 15, 7);
    if (!fight.bare) staff(hx, hy, a, front, back);
    ctx.globalAlpha *= Math.min(1, gd * 2.4);
    const drop = fight.bare ? 1 : 0;
    arm(-14, -3, drop ? -17 : (-16 + (hx - Math.cos(a) * near + 16) * gd), drop ? 11 : 8 + (hy - Math.sin(a) * near - 8) * gd);
    arm(14, -3, drop ? 17 : hx + Math.cos(a) * far * gd, drop ? 11 : hy + Math.sin(a) * far * gd);
  } else if (drill?.id === 'whirl') {
    ctx.scale(1 / (0.62 + 0.38 * Math.abs(Math.cos(spin))), 1);
    if (Math.sin(spin) >= 0) staff(orbitX, orbitY, Math.atan2(Math.sin(spin) * 0.45, Math.cos(spin)), 26, 8);
    arm(9, -3, orbitX * 0.8, orbitY); arm(-9, -3, orbitX * 0.5, orbitY + 2);
  } else if (drill?.id === 'fist') {
    staff(-19, 4, Math.PI / 2, 27, 30);
    arm(-14, -3, -10 + 6 * wind, 4);
    arm(14, -3, 14 - 16 * wind + 22 * hit, 0 + 4 * wind - 3 * hit);
  } else if (drill?.id === 'dagger') {
    const hx = 12 - 16 * wind + 20 * hit, hy = 4 - 4 * hit;
    staff(hx, hy, 0.5 * wind, 18, 6);
    arm(-14, -3, -16, 8); arm(14, -3, hx, hy);
  } else if (drill) {
    // Mızrak ve balta: iki elle başın üstünden
    const a = -Math.PI / 2 - 0.75 * wind + 1.95 * hit;
    const hx = 10 - 8 * wind + 12 * hit, hy = -4 - 26 * wind + 6 * hit;
    staff(hx, hy, a, 34, 16);
    arm(-14, -3, hx - Math.cos(a) * 9, hy - Math.sin(a) * 9); arm(14, -3, hx + Math.cos(a) * 5, hy + Math.sin(a) * 5);
  } else {
    // Eğitim sopası sağ yanında dik durur
    staff(20, 2, Math.PI / 2 + 0.036, 28, 28);
  }

  ctx.restore();
}

/** 5 Custom Learned Weapon Skill Icons for Spells/Skills Tab, Quick-Belt, and Master Hut Modal */
export function drawWeaponSkillIcon(ctx: CanvasRenderingContext2D, skillId: string, size = 64): void {
  const s = size / 48;
  ctx.save();
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Deep martial iron-bronze radial backdrop
  const bg = ctx.createRadialGradient(24, 24, 3, 24, 24, 23);
  bg.addColorStop(0, '#36261a');
  bg.addColorStop(1, '#120d0a');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(2, 2, 44, 44, 6); ctx.fill();
  ctx.strokeStyle = '#b58a47';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (skillId === 'sword_whirlwind') {
    // 360-degree steel slash cyclone + bright sword blade
    ctx.strokeStyle = '#e8f4ff';
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(24, 24, 15, -0.4, Math.PI * 1.15); ctx.stroke();
    ctx.strokeStyle = '#f2be54';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(24, 24, 11, Math.PI * 0.6, Math.PI * 2.15); ctx.stroke();
    // Diagonal gleaming sword
    ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 5.5;
    ctx.beginPath(); ctx.moveTo(14, 34); ctx.lineTo(35, 13); ctx.stroke();
    ctx.strokeStyle = '#dce8ff'; ctx.lineWidth = 3.0;
    ctx.beginPath(); ctx.moveTo(16, 32); ctx.lineTo(35, 13); ctx.stroke();
    ctx.strokeStyle = '#e6b85c'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(14, 28); ctx.lineTo(20, 34); ctx.stroke();
  } else if (skillId === 'spear_overhead') {
    // Extended spear shaft plunging downward with impact burst!
    ctx.strokeStyle = '#8ef5d4'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(28, 34, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 5.2;
    ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(34, 34); ctx.stroke();
    ctx.strokeStyle = '#b57b42'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(10, 10); ctx.lineTo(27, 27); ctx.stroke();
    ctx.fillStyle = '#e2f0ff'; ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(38, 38); ctx.lineTo(26, 32); ctx.lineTo(32, 26); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (skillId === 'fist_concussive') {
    // Impact shockwave rings + heavy armored gauntlet fist!
    ctx.strokeStyle = '#ff9d47'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(29, 24, 13, -1.0, 1.0); ctx.stroke();
    ctx.beginPath(); ctx.arc(32, 24, 9, -0.9, 0.9); ctx.stroke();
    ctx.fillStyle = '#d4a359'; ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(9, 15, 19, 18, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe1a8';
    ctx.fillRect(23, 17, 4, 4); ctx.fillRect(23, 22, 4, 4); ctx.fillRect(23, 27, 4, 4);
  } else if (skillId === 'axe_cleave_bleed') {
    // Heavy crimson-edged battleaxe + blood droplets
    ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(13, 37); ctx.lineTo(31, 13); ctx.stroke();
    ctx.strokeStyle = '#9c6638'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(13, 37); ctx.lineTo(31, 13); ctx.stroke();
    ctx.fillStyle = '#c8d4e8'; ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(22, 16); ctx.quadraticCurveTo(39, 10, 38, 27); ctx.quadraticCurveTo(30, 26, 22, 22); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Crimson bleed drops
    ctx.fillStyle = '#e8344c';
    ctx.beginPath(); ctx.arc(35, 34, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(28, 37, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (!drawSkillGlyph(ctx, skillId)) {
    // dagger_shadow_leap: violet shadow arc + sharp twin backstab dagger
    ctx.strokeStyle = '#b97aff'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(8, 34); ctx.quadraticCurveTo(22, 6, 38, 18); ctx.stroke();
    ctx.fillStyle = '#e8f4ff'; ctx.strokeStyle = '#0b0e16'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(38, 36); ctx.lineTo(24, 26); ctx.lineTo(28, 21); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f2be54'; ctx.lineWidth = 2.8;
    ctx.beginPath(); ctx.moveTo(21, 27); ctx.lineTo(27, 19); ctx.stroke();
  }
  ctx.restore();
}



