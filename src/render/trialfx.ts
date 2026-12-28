import { DungeonFloor, Tile, TrialId } from '../core/types';
import { c01, eo, INK, oval, rnd, SceneFx, sm, TAU } from './spellfx';

// Sınav odalarının görünüşü: üç engel, dört nesne ve engellerin açılışı.

type Ctx = CanvasRenderingContext2D;

function unit(ctx: Ctx, x: number, y: number, ts: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(ts / 48, ts / 48);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2;
  draw();
  ctx.restore();
}

function log(ctx: Ctx, x: number, y: number, len: number, r: number, a: number, tone: number, char = 0): void {
  ctx.save();
  ctx.translate(x, y); ctx.rotate(a);
  const g = ctx.createLinearGradient(0, -r, 0, r);
  const mix = (hot: string, burnt: string) => (char > 0.5 ? burnt : hot);
  g.addColorStop(0, mix(['#a8743f', '#96652f', '#b58046'][tone], '#3a2c24')); g.addColorStop(1, mix(['#5b3a1c', '#4e3117', '#644220'][tone], '#171210'));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.roundRect(-len / 2, -r, len, r * 2, r); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 22, 8, 0.6)'; ctx.lineWidth = 1.1;
  ctx.beginPath(); ctx.moveTo(-len * 0.34, -r * 0.2); ctx.lineTo(len * 0.16, -r * 0.3); ctx.moveTo(-len * 0.1, r * 0.4); ctx.lineTo(len * 0.32, r * 0.35); ctx.stroke();
  ctx.fillStyle = mix('#d9ab6c', '#57463a'); ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.ellipse(len / 2 - r * 0.45, 0, r * 0.55, r * 0.92, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(92, 56, 22, 0.8)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.ellipse(len / 2 - r * 0.45, 0, r * 0.25, r * 0.45, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

const LOGS: Array<[number, number, number, number, number, number]> = [
  [24, 39, 44, 5.4, 0.03, 0], [23, 29, 46, 5.2, -0.07, 1], [25, 19.5, 43, 5, 0.09, 2], [24, 11, 38, 4.4, -0.04, 0],
];

/** Yığılmış kütükler, üstlerinde çapraz bir payanda. hit: kaç darbe yediği */
export function drawBarricade(ctx: Ctx, x: number, y: number, ts: number, hit = 0): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 44, 22, 4, 'rgba(4, 6, 10, 0.55)');
    for (const [lx, ly, len, r, a, tone] of LOGS.slice(0, 4 - hit)) log(ctx, lx, ly, len, r, a, tone);
    log(ctx, 24, 27, 48, 3.8, -0.92 + hit * 0.25, 1);
    ctx.strokeStyle = '#c9b48a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(20, 24); ctx.lineTo(29, 31); ctx.moveTo(20, 30); ctx.lineTo(29, 25); ctx.stroke();
  });
}

function flame(ctx: Ctx, x: number, base: number, h: number, w: number, sway: number, col: string): void {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x - w, base);
  ctx.quadraticCurveTo(x - w * 1.1, base - h * 0.45, x + sway * 0.4, base - h * 0.7);
  ctx.quadraticCurveTo(x + sway * 0.6, base - h * 0.85, x + sway, base - h);
  ctx.quadraticCurveTo(x + w * 0.7 + sway * 0.4, base - h * 0.6, x + w, base);
  ctx.closePath(); ctx.fill();
}

/** Taş yarıktan çıkan, hiç sönmeyen alev. k: 1 yanıyor, 0 söndü */
export function drawFlameGate(ctx: Ctx, x: number, y: number, ts: number, t: number, k = 1): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#1a1c26'; ctx.beginPath(); ctx.roundRect(3, 34, 42, 11, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = k > 0.05 ? '#7a2a10' : '#0d0e14'; ctx.beginPath(); ctx.roundRect(7, 37, 34, 5, 2); ctx.fill();
    if (k <= 0.02) return;
    for (let i = 0; i < 5; i++) {
      const px = 9 + i * 7.5, w = Math.sin(t * (6.2 + rnd(i, 3) * 3) + i * 1.9);
      const h = (25 + 9 * rnd(i, 1) + 4 * w) * k;
      flame(ctx, px, 41, h, 6.4, w * 2.6, '#c8401c');
      flame(ctx, px, 41, h * 0.70, 4.6, w * 2, '#f08a2c');
      flame(ctx, px, 41, h * 0.40, 2.8, w * 1.2, '#ffd98a');
    }
  });
}

/** Demir parmaklık. up: 0 kapalı, 1 kalkmış */
export function drawIronGate(ctx: Ctx, x: number, y: number, ts: number, up = 0): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#10131c'; ctx.fillRect(2, 41, 44, 4);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, -2, 48, 48); ctx.clip();
    const top = -up * 40;
    for (let i = 0; i < 5; i++) {
      const bx = 6 + i * 9;
      ctx.fillStyle = '#56607a'; ctx.fillRect(bx - 1.9, top, 3.8, 41);
      ctx.fillStyle = '#97a3c0'; ctx.fillRect(bx - 1.9, top, 1.2, 41);
      ctx.fillStyle = '#394158'; ctx.beginPath(); ctx.moveTo(bx - 2.6, top + 40); ctx.lineTo(bx + 2.6, top + 40); ctx.lineTo(bx, top + 46); ctx.closePath(); ctx.fill();
    }
    for (const by of [9, 25]) {
      ctx.fillStyle = '#434c64'; ctx.fillRect(2, top + by, 44, 4.6);
      ctx.fillStyle = '#8894b2'; ctx.fillRect(2, top + by, 44, 1.2);
      for (let i = 0; i < 5; i++) { ctx.fillStyle = '#c2a468'; ctx.fillRect(5 + i * 9, top + by + 1.4, 2, 2); }
    }
    ctx.restore();
    ctx.fillStyle = '#2a3145'; ctx.fillRect(0, -2, 48, 4);
  });
}

export function drawRune(ctx: Ctx, rune: number, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  if (rune === 0) { ctx.arc(cx, cy, r, 0.75 * Math.PI, 2.05 * Math.PI); ctx.quadraticCurveTo(cx + r * 0.05, cy + r * 0.25, cx - r * 0.7, cy + r * 0.7); }
  else if (rune === 1) { ctx.moveTo(cx - r, cy); ctx.quadraticCurveTo(cx, cy - r * 1.1, cx + r, cy); ctx.quadraticCurveTo(cx, cy + r * 1.1, cx - r, cy); ctx.moveTo(cx + r * 0.3, cy); ctx.arc(cx, cy, r * 0.3, 0, TAU); }
  else if (rune === 2) { ctx.moveTo(cx, cy - r); ctx.quadraticCurveTo(cx + r * 1.1, cy + r * 0.2, cx, cy + r); ctx.quadraticCurveTo(cx - r * 1.1, cy + r * 0.2, cx, cy - r); ctx.moveTo(cx, cy + r * 0.6); ctx.lineTo(cx, cy); }
  else if (rune === 3) { ctx.moveTo(cx, cy + r); ctx.lineTo(cx, cy - r); ctx.moveTo(cx, cy + r * 0.3); ctx.lineTo(cx - r * 0.8, cy - r * 0.4); ctx.moveTo(cx, cy); ctx.lineTo(cx + r * 0.8, cy - r * 0.7); }
  else { for (const o of [-0.45, 0.45]) { ctx.moveTo(cx - r, cy + o * r); ctx.quadraticCurveTo(cx - r * 0.5, cy + o * r - r * 0.7, cx, cy + o * r); ctx.quadraticCurveTo(cx + r * 0.5, cy + o * r + r * 0.7, cx + r, cy + o * r); } }
  ctx.stroke();
}

const RUNE_LIT = '#8fe9ff';

/** Rün taşı. lit: 0 sönük, 1 yanıyor · shake: yanlış basış */
export function drawRuneStone(ctx: Ctx, x: number, y: number, ts: number, rune: number, lit: number, shake = 0): void {
  unit(ctx, x + shake * ts * 0.05, y, ts, () => {
    oval(ctx, 24, 43, 15, 4, 'rgba(4, 6, 10, 0.55)');
    const g = ctx.createLinearGradient(10, 0, 38, 0);
    g.addColorStop(0, '#7d88a2'); g.addColorStop(0.5, '#5b657e'); g.addColorStop(1, '#383f53');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(11, 42); ctx.lineTo(13, 14); ctx.quadraticCurveTo(24, 3, 35, 14); ctx.lineTo(37, 42); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#232938'; ctx.beginPath(); ctx.arc(24, 24, 10.4, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#8b95ad'; ctx.lineWidth = 2.4; drawRune(ctx, rune, 24, 24, 6.4);
    if (lit > 0) { ctx.globalAlpha *= lit; ctx.strokeStyle = RUNE_LIT; ctx.lineWidth = 3; drawRune(ctx, rune, 24, 24, 6.4); }
  });
}

/** Kitabe: rünler okunacak sırayla alt alta */
export function drawTablet(ctx: Ctx, x: number, y: number, ts: number, order: number[]): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 44, 17, 4, 'rgba(4, 6, 10, 0.55)');
    const g = ctx.createLinearGradient(0, 2, 0, 44);
    g.addColorStop(0, '#9a917c'); g.addColorStop(1, '#5d5648');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(9, 43); ctx.lineTo(9, 8); ctx.quadraticCurveTo(24, -2, 39, 8); ctx.lineTo(39, 43); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#373227'; ctx.beginPath(); ctx.roundRect(13, 8, 22, 32, 2); ctx.fill();
    ctx.strokeStyle = '#f0ddb0'; ctx.lineWidth = 2;
    order.forEach((r, i) => drawRune(ctx, r, 24, 13.5 + i * 10.4, 3.9));
  });
}

/** Duvar kolu. pull: 0 yukarıda, 1 inik */
export function drawLever(ctx: Ctx, x: number, y: number, ts: number, pull: number): void {
  unit(ctx, x, y, ts, () => {
    oval(ctx, 24, 43, 15, 4, 'rgba(4, 6, 10, 0.55)');
    ctx.fillStyle = '#4a546c'; ctx.beginPath(); ctx.roundRect(10, 30, 28, 13, 3); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7683a0'; ctx.fillRect(12, 31.5, 24, 2);
    ctx.fillStyle = '#151924'; ctx.beginPath(); ctx.roundRect(17, 34, 14, 5, 2); ctx.fill();
    const a = -0.75 + pull * 1.5, ex = 24 + Math.sin(a) * 25, ey = 36 - Math.cos(a) * 25;
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(24, 36); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = '#a3afc9'; ctx.lineWidth = 3.6; ctx.beginPath(); ctx.moveTo(24, 36); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.fillStyle = '#b4392f'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e88a78'; ctx.beginPath(); ctx.arc(ex - 1.5, ey - 1.7, 1.4, 0, TAU); ctx.fill();
  });
}

/** Levha. down: 0 yüksek, 1 basılı */
export function drawPlate(ctx: Ctx, x: number, y: number, ts: number, down: number): void {
  unit(ctx, x, y, ts, () => {
    ctx.fillStyle = '#12151e'; ctx.beginPath(); ctx.roundRect(5, 11, 38, 31, 4); ctx.fill();
    const lift = 4 * (1 - down);
    ctx.fillStyle = '#3a4257'; ctx.beginPath(); ctx.roundRect(8, 14, 32, 25, 3); ctx.fill();
    ctx.fillStyle = down > 0.5 ? '#6b7690' : '#8491af'; ctx.beginPath(); ctx.roundRect(8, 14 - lift, 32, 24, 3); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = down > 0.5 ? '#ffd98a' : '#c2a468'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(13, 18.5 - lift, 22, 15, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(24, 21 - lift); ctx.lineTo(24, 30 - lift); ctx.moveTo(20, 27 - lift); ctx.lineTo(24, 31 - lift); ctx.lineTo(28, 27 - lift); ctx.stroke();
  });
}

/** Haritadaki işaret: engel, kol, rün taşı ya da kitabe */
export function drawTrialMarker(ctx: Ctx, f: DungeonFloor, gx: number, gy: number, x: number, y: number, ts: number): void {
  const tl = f.tiles[gy * f.width + gx] as Tile;
  if (tl === Tile.Barricade) drawBarricade(ctx, x, y, ts);
  else if (tl === Tile.FlameGate) drawFlameGate(ctx, x, y, ts, 0.5);
  else if (tl === Tile.IronGate) drawIronGate(ctx, x, y, ts);
  else {
    const p = (f.roomProps ?? []).find((q) => q.x === gx && q.y === gy);
    if (p?.kind === 'trial_lever') drawLever(ctx, x, y, ts, p.used ? 1 : 0);
    else if (p?.kind === 'trial_rune') drawRuneStone(ctx, x, y, ts, p.rune ?? 0, p.used ? 1 : 0);
    else if (p?.kind === 'trial_tablet') drawTablet(ctx, x, y, ts, f.trials?.[p.trial ?? -1]?.order ?? []);
  }
}

/** Engelin açılışı. hold: çözüm yerine varana kadar engel kapalı görünür */
export function fxGate(x: number, y: number, id: TrialId, hold: number): SceneFx {
  const dur = id === 'barricade' ? 1.15 : id === 'flame' ? 0.9 : 0.6;
  const seed = x * 3.7 + y * 8.3;
  return {
    age: 0, dur: dur + hold, layer: 'top',
    draw: (ctx, css, ts, _p, age) => {
      const p = c01((age - hold) / dur);
      const [px, py] = css(x, y);
      if (id === 'barricade') {
        ctx.save();
        ctx.globalAlpha = 1 - sm((p - 0.55) / 0.4);
        unit(ctx, px, py, ts, () => {
          LOGS.forEach(([lx, ly, len, r, a, tone], i) => {
            const f = eo((p - 0.42 - (3 - i) * 0.05) / 0.4);
            if (i === 0 && p < 0.42) log(ctx, 24, 27, 48, 3.8, -0.92, 1, sm(p / 0.45));
            log(ctx, lx + (rnd(seed, i) - 0.5) * 14 * f, ly + (42 - ly) * f, len * (1 - 0.3 * f), r * (1 - 0.35 * f), a + (rnd(seed, i + 9) - 0.5) * 1.1 * f, tone, sm(p / 0.45));
          });
        });
        ctx.restore();
        const heat = sm(p / 0.18) * (1 - sm((p - 0.72) / 0.28));
        if (heat > 0.02) unit(ctx, px, py, ts, () => {
          for (let i = 0; i < 6; i++) {
            const w = Math.sin(age * (9 + rnd(seed, i) * 4) + i * 2.2);
            flame(ctx, 6 + i * 7.4, 45, (30 + 12 * rnd(seed, i + 4) + 5 * w) * heat, 6, w * 3, '#d2461c');
            flame(ctx, 6 + i * 7.4, 45, (18 + 8 * rnd(seed, i + 4) + 3 * w) * heat, 3.8, w * 2, '#ffc163');
          }
        });
      } else if (id === 'flame') {
        drawFlameGate(ctx, px, py, ts, age, 1 - sm(p / 0.35));
        for (let i = 0; i < 7; i++) {
          const q = c01((p - i * 0.05) / 0.7);
          if (q <= 0 || q >= 1) continue;
          oval(ctx, px + ts * (0.15 + 0.7 * rnd(seed, i)) + Math.sin(q * 4 + i) * ts * 0.05, py + ts * (0.7 - q * 1.0), ts * (0.08 + 0.12 * q), ts * (0.06 + 0.09 * q), `rgba(214, 228, 240, ${(0.5 * (1 - q)).toFixed(2)})`);
        }
      } else {
        drawIronGate(ctx, px, py, ts, eo(p));
        if (p < 0.9) for (let i = 0; i < 5; i++) {
          const q = c01(p * 1.3 - i * 0.05);
          oval(ctx, px + ts * (0.12 + 0.19 * i), py + ts * (0.10 + q * 0.75), 1.6, 1.6, `rgba(170, 178, 198, ${(0.7 * (1 - q)).toFixed(2)})`);
        }
      }
    },
  };
}
