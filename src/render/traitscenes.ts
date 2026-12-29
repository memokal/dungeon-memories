import type { TraitId } from '../core/traits';
import type { EnemyKind, MagicElement, VisualStyleId } from '../core/types';
import { drawHeroModular, drawMonsterCraft, drawMonsterDeath, HeroAnimOptions, HeroVisualGear } from './art';
import { drawFloatIcon } from './floatfx';
import { c01, eo, INK, oval, SceneFx, shape, sm, TAU } from './spellfx';
import {
  drawBreath, ELEMENT_COLOR, fxBladeBurst, fxBloodPay, fxBrace, fxBreathIn, fxForget, fxHear, fxHushKill, fxHushStep, fxPlant, fxRamHit, fxRamRun, fxRekindle, fxSwap, fxTickle, fxTracks,
} from './traitfx';

// Huy seçme penceresindeki küçük döngülü sahneler: huyu yazıyla değil, olurken gösterir.

type Ctx = CanvasRenderingContext2D;
export const SCENE_W = 336, SCENE_H = 252;
const TS = 76, OY = 12;
const css = (x: number, y: number): [number, number] => [x * TS, y * TS + OY];
/** Her sahnenin süresi (saniye) */
const LOOP: Record<TraitId, number> = {
  ram: 2.9, brace: 3.0, harvest: 3.2, quickhands: 2.8, wallwalk: 3.4, fade: 4.0, trapfoot: 3.4, hushkill: 3.4, rekindle: 3.6, spellblade: 3.6, bloodcast: 3.2, keen: 3.6,
};
/** Yakınlık ve bakılan yer (kare): sahnenin olayı kartı doldursun */
const VIEW: Record<TraitId, [number, number, number]> = {
  ram: [1.12, 2.4, 1.5], brace: [1.55, 2.2, 1.45], harvest: [1.55, 2.1, 1.45], quickhands: [1.55, 2.2, 1.45], wallwalk: [1.15, 2.3, 1.72], fade: [1.08, 2.18, 1.75],
  trapfoot: [1.25, 2.2, 1.45], hushkill: [1.22, 2.35, 1.25], rekindle: [1.3, 2.1, 1.45], spellblade: [1.3, 2.25, 1.45], bloodcast: [1.35, 2.0, 1.4], keen: [1.25, 2.1, 1.5],
};
const RANGED = /bow|staff|wand/;
const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
/** u, a ile b arasında mı; 0-1 ilerleme, dışında 0 */
const seg = (u: number, a: number, b: number) => (u >= a && u < b ? (u - a) / (b - a) : 0);

class Stage {
  constructor(readonly c: Ctx, readonly u: number, readonly t: number, readonly gear: HeroVisualGear) {}
  at(x: number, y: number, draw: () => void): void {
    const [px, py] = css(x, y);
    this.c.save(); this.c.translate(px, py); this.c.scale(TS / 100, TS / 100);
    oval(this.c, 50, 91, 25, 6.5, 'rgba(3, 4, 10, 0.42)');
    draw(); this.c.restore();
  }
  hero(x: number, y: number, o: HeroAnimOptions = {}, gear: Partial<HeroVisualGear> = {}): void { this.at(x, y, () => drawHeroModular(this.c, { ...this.gear, ...gear }, this.t, { facing: 1, ...o })); }
  foe(kind: EnemyKind, x: number, y: number, o: Parameters<typeof drawMonsterCraft>[3] = {}): void { this.at(x, y, () => drawMonsterCraft(this.c, kind, this.t, { facing: -1, ...o })); }
  /** Ayaktaysa çizer, vurulduysa düşürür */
  mortal(kind: EnemyKind, x: number, y: number, hit: number, o: Parameters<typeof drawMonsterCraft>[3] = {}, burned = false): void {
    if (this.u < hit) this.foe(kind, x, y, o);
    else if (this.u < hit + 0.08) this.foe(kind, x, y, { ...o, flash: true });
    else if (this.u < hit + 0.78) this.at(x, y, () => drawMonsterDeath(this.c, kind, (this.u - hit - 0.08) / 0.7, { facing: o?.facing ?? -1, burned }));
  }
  /** a-b arasında x0'dan x1'e yürür */
  walk(x0: number, x1: number, a: number, b: number, pace = 0.13): { x: number; go: boolean; walkFrame: 0 | 1 | 2; walkPhase: number } {
    const k = c01((this.u - a) / (b - a)), go = this.u >= a && this.u < b, n = Math.floor((this.u - a) / pace);
    return { x: lerp(x0, x1, k), go, walkFrame: go ? ((n % 2) + 1) as 1 | 2 : 0, walkPhase: go ? ((this.u - a) / (pace * 2)) % 1 : 0 };
  }
  fx(fx: SceneFx, at: number): void {
    const a = this.u - at; if (a < 0 || a >= fx.dur) return;
    this.c.save(); fx.draw(this.c, css, TS, a / fx.dur, a, this.t); this.c.restore();
  }
  wall(x: number, y: number, w: number, h: number): void {
    const c = this.c, [px, py] = css(x, y), W = w * TS, H = h * TS, cap = TS * 0.30;
    c.fillStyle = '#3a4159'; c.fillRect(px, py, W, H); c.fillStyle = '#596282'; c.fillRect(px, py, W, Math.max(cap, H - TS * 0.62));
    c.fillStyle = '#6f7a9d'; c.fillRect(px, py, W, 3);
    const top = py + Math.max(cap, H - TS * 0.62); c.strokeStyle = 'rgba(10, 12, 22, 0.55)'; c.lineWidth = 2; c.beginPath();
    c.moveTo(px, top); c.lineTo(px + W, top); c.moveTo(px, top + TS * 0.31); c.lineTo(px + W, top + TS * 0.31);
    for (let i = 0; i * TS * 0.5 < W; i++) { const bx = px + i * TS * 0.5; c.moveTo(bx, top); c.lineTo(bx, top + TS * 0.31); if (bx + TS * 0.25 < px + W) { c.moveTo(bx + TS * 0.25, top + TS * 0.31); c.lineTo(bx + TS * 0.25, py + H); } }
    c.stroke(); c.strokeStyle = INK; c.lineWidth = 2.5; c.strokeRect(px, py, W, H);
    c.fillStyle = 'rgba(4, 5, 12, 0.35)'; c.fillRect(px, py + H, W, 7);
  }
  bolt(x0: number, x1: number, y: number, a: number, b: number, el: MagicElement): void {
    if (this.u < a || this.u >= b) return;
    const k = (this.u - a) / (b - a), [col, hi] = ELEMENT_COLOR[el], c = this.c;
    for (let i = 4; i >= 0; i--) { const [px, py] = css(lerp(x0, x1, Math.max(0, k - i * 0.05)), y), r = TS * (0.13 - i * 0.02); c.globalAlpha = 1 - i * 0.19; c.strokeStyle = INK; c.lineWidth = 2.4; oval(c, px, py, r, r, i ? col : hi, !i); }
    c.globalAlpha = 1;
  }
  stars(x: number, y: number, a: number): void {
    const k = c01((this.u - a) / 0.16); if (k <= 0) return;
    for (let i = 0; i < 3; i++) { const q = this.t * 4 + (i / 3) * TAU, [px, py] = css(x + 0.5 + Math.cos(q) * 0.27, y + 0.06 + Math.sin(q) * 0.08); this.c.globalAlpha = k; drawFloatIcon(this.c, 'star', px, py, 13); }
    this.c.globalAlpha = 1;
  }
  icon(id: Parameters<typeof drawFloatIcon>[1], x: number, y: number, a: number, dur = 0.9): void {
    const k = (this.u - a) / dur; if (k < 0 || k >= 1) return;
    const [px, py] = css(x, y); this.c.globalAlpha = eo(k / 0.2) * (1 - sm((k - 0.65) / 0.35)); drawFloatIcon(this.c, id, px, py - TS * 0.28 * eo(k), 21); this.c.globalAlpha = 1;
  }
}

function ground(c: Ctx): void {
  c.fillStyle = '#1b2030'; c.fillRect(-TS, -TS, SCENE_W + TS * 3, SCENE_H + TS * 2);
  for (let y = -1; y < 4; y++) for (let x = -1; x < 6; x++) {
    const [px, py] = css(x, y), v = Math.sin(x * 12.9 + y * 78.2) * 0.5 + 0.5;
    c.fillStyle = v > 0.66 ? '#2c3348' : v > 0.33 ? '#282e42' : '#252b3d'; c.fillRect(px + 1, py + 1, TS - 2, TS - 2);
    c.fillStyle = 'rgba(160, 176, 220, 0.07)'; c.fillRect(px + 1, py + 1, TS - 2, 2);
  }
}
function hourglass(c: Ctx, x: number, y: number, s: number, u: number, a: number): void {
  c.save(); c.translate(x, y); c.globalAlpha = a; c.strokeStyle = INK; c.lineWidth = 2.4; c.lineJoin = 'round';
  shape(c, [[-s, -s * 1.2], [s, -s * 1.2], [s * 0.16, 0], [s, s * 1.2], [-s, s * 1.2], [-s * 0.16, 0]], '#e9eefc');
  shape(c, [[-s * 0.6 * (1 - u), -s * 0.9 * (1 - u)], [s * 0.6 * (1 - u), -s * 0.9 * (1 - u)], [0, 0]], '#e0b04c', false);
  shape(c, [[-s * 0.72, s * 1.05], [s * 0.72, s * 1.05], [0, s * (1.05 - 0.85 * u)]], '#e0b04c', false); c.restore();
}

const FOE: EnemyKind = 'skeleton';
const strike = (u: number, a: number, len = 0.46): HeroAnimOptions => ({ attackPhase: seg(u, a, a + len) });
const cast = (u: number, a: number, element: MagicElement, len = 0.62): HeroAnimOptions => {
  const k = seg(u, a, a + len); return k ? { castSpell: { phase: k, element }, sheath: Math.min(1, Math.sin(k * Math.PI) * 2.4) } : {};
};

const SCENES: Record<TraitId, (s: Stage) => void> = {
  ram(s) {
    const { u } = s, w = s.walk(-0.95, 1.15, 0.1, 0.85, 0.09), hit = 1.02, k = eo((u - hit) / 0.24), ex = lerp(2.15, 3.05, k);
    s.wall(3.95, -0.7, 1.4, 4.6);
    s.fx(fxRamRun(-0.6, 1, 1.15, 1), 0.38);
    s.foe(FOE, ex, 1, { stunned: u > 1.24, flash: u >= hit && u < hit + 0.09, wobble: u > 1.24 && u < 1.6 ? Math.sin(u * 40) * 2 * (1.6 - u) : 0 });
    s.hero(w.x, 1, { walkFrame: w.walkFrame, ...strike(u, 0.82) });
    s.fx(fxRamHit(2.15, 1, 1, 0), hit); s.fx(fxRamHit(3.5, 1, 1, 0), 1.24);
    if (u > 1.24) s.stars(ex, 1, 1.28);
  },
  brace(s) {
    const { u, c } = s, m1 = seg(u, 0.75, 1.2), m2 = seg(u, 1.75, 2.2);
    s.fx(fxPlant(1.15, 1), 0.3);
    s.foe(FOE, 2.2, 1, { attackPhase: m1 || m2 });
    s.hero(1.15, 1, {});
    const [hx, hy] = css(1.65, 0.86); hourglass(c, hx, hy, 9, c01((u - 0.3) / 2.2), sm((u - 0.2) / 0.2) * (1 - sm((u - 2.5) / 0.25)));
    s.fx(fxBrace(1.15, 1, 1, 0), 0.9); s.fx(fxBrace(1.15, 1, 1, 0), 1.9);
  },
  harvest(s) {
    const { u, c, t } = s, w = s.walk(1.05, 2.1, 1.65, 2.0), [bx, by] = css(2.6, 1.6);
    s.mortal('rat', 2.1, 1, 0.52);
    if (u < 2.0) drawBreath(c, bx, by, TS, t, c01((u - 1.0) / 0.35), 1);
    s.hero(w.x, 1, { walkFrame: w.walkFrame, ...strike(u, 0.32) });
    s.fx(fxBreathIn(2.1, 1), 1.98); s.icon('heal', 2.6, 0.95, 2.35, 0.7);
  },
  quickhands(s) {
    const { u } = s;
    s.mortal(FOE, 2.2, 1, 1.32, { charging: u > 0.35, wobble: u > 0.35 ? Math.sin(u * 30) * 0.8 : 0 });
    s.hero(1.15, 1, strike(u, 1.12), { weapon: u < 0.78 ? 'sword_curved' : 'mace', weaponGrip: '1h', weaponWeight: 5, weaponCoat: undefined, weaponOil: undefined });
    s.fx(fxSwap(1.15, 1, 1), 0.62); s.fx(fxRamHit(2.0, 1, 1, 0), 1.32);
  },
  wallwalk(s) {
    const w = s.walk(-0.9, 4.5, 0.05, 3.3, 0.16);
    s.wall(-0.6, -0.8, 6, 1.85);
    for (let i = 0; i < 10; i++) s.fx(fxHushStep(-0.9 + (5.4 * (0.16 + i * 0.32)) / 3.25, 1.05), 0.21 + i * 0.32);
    s.hero(w.x, 0.92, { walkFrame: w.walkFrame });
    s.foe('cinder_hound', 2.3, 1.98, { sleeping: true });
  },
  fade(s) {
    const { u } = s, a = s.walk(1.2, 3.22, 0.1, 0.8, 0.1), up = c01((u - 0.8) / 0.32), e = u < 2.35 ? s.walk(-0.9, 1.25, 0.25, 1.45, 0.14) : s.walk(1.25, -0.4, 2.5, 3.7, 0.16);
    s.wall(2.15, -0.8, 1.05, 2.75);
    s.fx(fxTracks(1.75, 2.0, 1, 0), 1.25);
    s.hero(a.x, 2.0 - 1.0 * up, { walkFrame: u < 1.12 ? a.walkFrame || (up > 0 && up < 1 ? ((Math.floor(u / 0.1) % 2) + 1) as 1 | 2 : 0) : 0, facing: u > 1.12 ? -1 : 1 });
    s.foe(FOE, e.x, 2.0, { facing: u < 2.35 ? 1 : -1, walkPhase: e.walkPhase });
    s.fx(fxForget(1.25, 1.95), 1.5);
  },
  trapfoot(s) {
    const { u, c } = s, h = s.walk(-0.8, 3.2, 0.05, 1.5, 0.13), e = s.walk(-1.0, 1.85, 0.9, 2.0, 0.14), up = u < 2.0 ? 0 : eo((u - 2.0) / 0.10) * (1 - 0.75 * sm((u - 2.5) / 0.5)), [tx, ty] = css(1.85, 1);
    c.strokeStyle = INK; c.lineWidth = 2; c.fillStyle = '#39415a'; c.fillRect(tx + 7, ty + 12, TS - 14, TS - 18); c.strokeRect(tx + 7, ty + 12, TS - 14, TS - 18);
    for (let i = 0; i < 6; i++) oval(c, tx + TS * (0.26 + (i % 3) * 0.24), ty + TS * (0.42 + Math.floor(i / 3) * 0.30), 4, 2.6, '#0d101a');
    s.fx(fxTickle(1.85, 1), 0.92);
    s.mortal(FOE, e.x, 1, 2.04, { facing: 1, walkPhase: e.walkPhase });
    if (up > 0.02) { c.strokeStyle = INK; c.lineWidth = 2; for (let i = 0; i < 6; i++) { const px = tx + TS * (0.26 + (i % 3) * 0.24), py = ty + TS * (0.44 + Math.floor(i / 3) * 0.30); shape(c, [[px - 5, py], [px, py - TS * 0.48 * up], [px + 5, py]], '#cdd6e4'); } }
    s.hero(h.x, 1, { walkFrame: h.walkFrame, facing: u > 1.6 ? -1 : 1 });
  },
  hushkill(s) {
    const { u } = s, w = s.walk(-0.6, 1.0, 0.05, 0.75, 0.17), gone = u > 1.35 && u < 2.85;
    s.foe(FOE, 3.25, 0.12, { facing: 1 });
    s.mortal(FOE, 2.0, 1.2, 0.98, { facing: 1 });
    if (gone) s.c.globalAlpha = 0.55; s.hero(w.x, 1.2, { walkFrame: w.walkFrame, invisible: gone, ...strike(u, 0.78) }); s.c.globalAlpha = 1;
    s.fx(fxHushKill(2.0, 1.2), 1.02);
  },
  rekindle(s) {
    const { u } = s, e = s.walk(4.3, 2.75, 1.45, 2.0, 0.14);
    s.mortal(FOE, 2.75, 1, 0.86, {}, true);
    if (u > 1.45) s.mortal(FOE, e.x, 1, 2.66, { walkPhase: e.walkPhase }, true);
    s.hero(0.55, 1, { ...cast(u, 0.12, 'fire'), ...(u > 1.5 ? cast(u, 1.92, 'fire') : {}) });
    s.bolt(1.25, 3.1, 1.5, 0.58, 0.86, 'fire'); s.bolt(1.25, 3.1, 1.5, 2.38, 2.66, 'fire');
    s.fx(fxBladeBurst('fire', 2.75, 1, 1, 0), 0.86); s.fx(fxRekindle(0.55, 1, 2.75, 1, 'fire'), 1.0); s.fx(fxBladeBurst('fire', 2.75, 1, 1, 0), 2.66);
  },
  spellblade(s) {
    const { u } = s, e = s.walk(3.0, 1.9, 1.05, 1.75, 0.16), hit = 2.16, lit = u > 0.78 && u < hit;
    s.foe(FOE, e.x, 1, { walkPhase: e.walkPhase, flash: (u > 0.86 && u < 0.94) || (u > hit && u < hit + 0.09), stunned: u > hit });
    s.hero(0.85, 1, { ...cast(u, 0.12, 'electric'), ...strike(u, 1.96) }, { weaponCoat: lit ? 'electric' : undefined });
    s.bolt(1.5, 3.35, 1.5, 0.58, 0.86, 'electric');
    s.fx(fxBladeBurst('electric', 1.9, 1, 1, 0), hit); if (u > hit) s.stars(1.9, 1, hit + 0.1);
  },
  bloodcast(s) {
    const { u, c } = s, full = sm((u - 0.95) / 0.4), show = sm((u - 0.1) / 0.2) * (1 - sm((u - 1.75) / 0.25)), [ox, oy] = css(1.05, 0.72), jog = u > 0.3 && u < 0.7 ? Math.sin(u * 48) * 2 : 0;
    s.mortal(FOE, 2.6, 1, 2.06, {}, true);
    s.hero(0.55, 1, cast(u, 1.35, 'water'));
    if (show > 0) { c.save(); c.translate(ox + jog, oy); c.globalAlpha = show; const r = 15; c.beginPath(); c.moveTo(0, -r); c.quadraticCurveTo(r * 0.95, 0, r * 0.62, r * 0.52); c.arc(0, r * 0.36, r * 0.66, 0.24, Math.PI - 0.24); c.quadraticCurveTo(-r * 0.95, 0, 0, -r); c.closePath(); c.fillStyle = '#141b2e'; c.fill(); c.save(); c.clip(); c.fillStyle = '#5a9cf2'; c.fillRect(-r, r - r * 2 * full, r * 2, r * 2); c.restore(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.strokeStyle = full > 0.9 ? '#d2e6ff' : '#7d8fbb'; c.lineWidth = 2; c.stroke(); c.restore(); }
    s.fx(fxBloodPay(0.55, 1, 1, 5), 0.6);
    s.bolt(1.25, 2.95, 1.5, 1.78, 2.06, 'water'); s.fx(fxBladeBurst('water', 2.6, 1, 1, 0), 2.06);
  },
  keen(s) {
    const { u, c } = s, k = c01((u - 0.2) / 3.0), y = lerp(-0.7, 2.3, k), [dx] = css(2.3, 0);
    c.fillStyle = 'rgba(5, 7, 14, 0.86)'; c.fillRect(dx, -TS, SCENE_W, SCENE_H + TS * 2);
    s.wall(1.75, -0.7, 0.62, 4.6);
    s.hero(0.55, 1, {});
    const seen = [0.45, 1.25, 2.05].reduce((m, a) => Math.max(m, Math.sin(c01((u - a) / 0.95) * Math.PI)), 0), [px, py] = css(2.85, y);
    c.save(); c.globalAlpha = seen; c.translate(px, py); c.scale(TS / 100, TS / 100); drawMonsterCraft(c, FOE, s.t, { echo: true, facing: -1 }); c.restore();
    for (const a of [0.45, 1.25, 2.05]) s.fx(fxHear(2.85, lerp(-0.7, 2.3, c01((a - 0.2) / 3.0)), 0.55, 1), a);
  },
};

/** Sahneyi verilen saniyede çizer. gear: oyuncunun o anki kuşamı */
export function drawTraitScene(c: Ctx, id: TraitId, sec: number, gear: HeroVisualGear): void {
  const L = LOOP[id], u = ((sec % L) + L) % L;
  const melee: VisualStyleId = !gear.weapon || RANGED.test(gear.weapon) ? 'sword_curved' : gear.weapon;
  c.save();
  c.beginPath(); c.rect(0, 0, SCENE_W, SCENE_H); c.clip();
  const [zoom, vx, vy] = VIEW[id], [fx, fy] = css(vx, vy);
  c.save();
  c.translate(SCENE_W / 2, SCENE_H / 2); c.scale(zoom, zoom); c.translate(-fx, -fy);
  ground(c);
  SCENES[id](new Stage(c, u, sec, { ...gear, weapon: melee, ...(melee === gear.weapon ? {} : { weaponGrip: '1h' as const, weaponWeight: 5 }) }));
  c.restore();
  // Döngü başı ve sonu kararıp açılır: sahne kesilip atlamaz
  const veil = Math.max(1 - sm(u / 0.2), sm((u - L + 0.22) / 0.22));
  if (veil > 0) { c.fillStyle = `rgba(16, 19, 30, ${veil.toFixed(3)})`; c.fillRect(0, 0, SCENE_W, SCENE_H); }
  c.restore();
}
