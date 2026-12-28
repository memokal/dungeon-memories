import { MagicElement } from '../core/types';

/** Silah becerileri ve tekme/atılış gibi bütün bedenle yapılan büyüler. */
export type SkillAnimId = 'whirl' | 'whirl_end' | 'spear' | 'fist' | 'axe' | 'dagger' | 'kick' | 'dash' | 'dip';

/**
 * Süreler tek yerde: çizim pozu ve efekt/ses/sayı aynı değerleri okur, böylece değme anı kaymaz.
 * hit: darbenin değdiği an · busy: düşman sırasının başlayabileceği an · dur: hareketin tamamı (sn)
 */
export const SKILL_TIMING: Record<SkillAnimId, { dur: number; hit: number; busy: number }> = {
  whirl:     { dur: 0.32, hit: 0.14, busy: 0.34 },
  whirl_end: { dur: 0.34, hit: 0.00, busy: 0.20 },
  spear:     { dur: 0.56, hit: 0.24, busy: 0.46 },
  fist:      { dur: 0.45, hit: 0.17, busy: 0.36 },
  axe:       { dur: 0.60, hit: 0.27, busy: 0.50 },
  dagger:    { dur: 0.48, hit: 0.25, busy: 0.38 },
  kick:      { dur: 0.50, hit: 0.18, busy: 0.40 },
  dash:      { dur: 0.46, hit: 0.10, busy: 0.36 },
  dip:       { dur: 0.86, hit: 0.28, busy: 0.66 },
};

/** Batırılan silahın kaplı hâliyle nesneden çıktığı an */
export const DIP_OUT_AT = 0.48;

/** Baltanın saplı kaldığı yerden çıktığı an: kan burada fışkırır. */
export const AXE_PULL_AT = 0.38;
/** Kasırga'da bir tam turun süresi (ilk turda önce 0,14 sn kurulma var). */
export const WHIRL_SPIN = 0.18;

export interface SkillPose {
  yaw: number;
  back: boolean;
  lean: number;
  drop: number;
  driveX: number;
  /** Ayak kaymaları: [sol x, sol y, sağ x, sağ y] */
  feet: [number, number, number, number];
  /** Silahın tutma noktası ve açısı (100×100 uzayda) */
  pivot: [number, number];
  rot: number;
  /** Kasırga: kılıcın yatay dairede açısı */
  phi?: number;
  rFist?: [number, number, number];
  lFist?: [number, number, number];
  /** 0..1: vuruş izinin gücü */
  streak: number;
  /** Tekmede bacak çizilsin */
  kick?: boolean;
  sheathed?: boolean;
  lHand?: [number, number];
  rHand?: [number, number];
}

const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
const sm = (u: number) => { const c = clamp01(u); return c * c * (3 - 2 * c); };
const eo = (u: number) => { const c = clamp01(u); return 1 - (1 - c) * (1 - c); };
const ei = (u: number) => { const c = clamp01(u); return c * c; };
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** Süre çizelgesi: [an, değer] çiftleri arasında yumuşak geçer. */
function track(s: number, keys: Array<[number, number, ((u: number) => number)?]>): number {
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (s <= keys[i][0]) {
      const [t0, v0] = keys[i - 1];
      const [t1, v1, ease] = keys[i];
      return mix(v0, v1, (ease ?? sm)((s - t0) / Math.max(0.0001, t1 - t0)));
    }
  }
  return keys[keys.length - 1][1];
}

/**
 * age: saniye · dx, dy: hedefe yön (dx bakış yönüne göre çevrilmiş, +1 = öne)
 * restX/restY/restRot: silahın bekleme tutuşu — hareket oradan başlar, oraya döner.
 */
export function computeSkillPose(
  id: SkillAnimId,
  age: number,
  dx: number,
  dy: number,
  rest: { x: number; y: number; rot: number; heavy: boolean },
  phi = 0
): SkillPose {
  const T = SKILL_TIMING[id];
  const s = Math.max(0, age);
  const aim = Math.atan2(dy, dx || (dy === 0 ? 1 : 0)) + Math.PI / 2;
  const base: SkillPose = {
    yaw: 0.06, back: false, lean: 0, drop: 0, driveX: 0, feet: [0, 0, 0, 0],
    pivot: [rest.x, rest.y], rot: rest.rot, streak: 0,
  };

  if (id === 'whirl') {
    const c = Math.cos(phi), n = Math.sin(phi);
    const step = Math.sin(phi * 2) * 4.5;
    const k = sm(s / 0.11); // ilk turda bekleme duruşundan geçiş
    return {
      ...base, phi: k > 0.6 ? phi : undefined,
      yaw: mix(0.06, c * 0.94, k), back: k > 0.6 && n < -0.28,
      lean: -c * 0.05 * k, drop: 4.5 * k, driveX: -c * 2.4 * k,
      feet: [step * k, step > 0 ? -2.4 * k : 0, -step * k, step < 0 ? -2.4 * k : 0],
      pivot: [mix(rest.x, 50 + c * (rest.heavy ? 19 : 22), k), mix(rest.y, 61 + n * 6, k)],
      rot: mix(rest.rot, Math.atan2(n * 0.42, c) + Math.PI / 2, k),
    };
  }

  if (id === 'whirl_end') {
    // Kılıç yere sürter, kahraman bir adım sendeler, sonra doğrulur.
    const drag = track(s, [[0, 0], [0.12, 1, eo], [0.22, 0.85], [T.dur, 0]]);
    const stagger = Math.sin(clamp01(s / 0.26) * Math.PI * 2) * (1 - clamp01(s / T.dur));
    return {
      ...base,
      yaw: 0.7 * drag + stagger * 0.2,
      lean: 0.16 * drag + stagger * 0.05,
      drop: 5 * drag, driveX: 3.4 * drag,
      feet: [-2 * drag, 0, 6 * drag, s < 0.10 ? -3 : 0],
      pivot: [mix(rest.x, 78, drag), mix(rest.y, 73, drag)],
      rot: mix(rest.rot, 2.12, drag),
      streak: s < 0.16 ? 1 - s / 0.16 : 0,
    };
  }

  if (id === 'spear') {
    const up = -0.72;
    const end = aim + 0.16;
    return {
      ...base,
      yaw: track(s, [[0, 0.06], [0.16, -0.34], [0.25, 0.62, eo], [0.36, 0.5], [T.dur, 0.06]]),
      lean: track(s, [[0, 0], [0.16, -0.12], [0.25, 0.24, ei], [0.36, 0.18], [T.dur, 0]]),
      drop: track(s, [[0, 0], [0.12, 1.5], [0.26, 6, ei], [0.38, 4], [T.dur, 0]]),
      driveX: track(s, [[0, 0], [0.16, -2], [0.25, 5, eo], [T.dur, 0]]),
      pivot: [
        track(s, [[0, rest.x], [0.17, 50], [0.25, dx === 0 ? 54 : 66, ei], [0.36, dx === 0 ? 54 : 64], [T.dur, rest.x]]),
        track(s, [[0, rest.y], [0.17, 26, eo], [0.25, dy < 0 ? 44 : 64, ei], [0.36, dy < 0 ? 46 : 64], [T.dur, rest.y]]),
      ],
      rot: track(s, [[0, rest.rot], [0.17, up, eo], [0.25, end, ei], [0.38, end], [T.dur, rest.rot]]),
      streak: s > 0.17 && s < 0.32 ? Math.sin(clamp01((s - 0.17) / 0.15) * Math.PI) : 0,
    };
  }

  if (id === 'fist') {
    const guardL: [number, number, number] = [
      track(s, [[0, 22], [0.12, 46], [0.19, 26, eo], [T.dur, 22]]),
      track(s, [[0, 51], [0.12, 45], [0.19, 58, eo], [T.dur, 51]]),
      track(s, [[0, -0.28], [0.12, 0.3], [0.19, -0.5, eo], [T.dur, -0.28]]),
    ];
    return {
      ...base,
      yaw: track(s, [[0, 0.06], [0.12, -0.62], [0.18, 0.82, eo], [0.28, 0.7], [T.dur, 0.06]]),
      lean: track(s, [[0, 0], [0.12, -0.12], [0.18, 0.26, eo], [0.28, 0.22], [T.dur, 0]]),
      drop: track(s, [[0, 0], [0.12, 5], [0.18, 2, eo], [T.dur, 0]]),
      driveX: track(s, [[0, 0], [0.12, -5], [0.18, 9, eo], [0.28, 8], [T.dur, 0]]),
      feet: [0, 0, track(s, [[0, 0], [0.12, 2], [0.18, 9, eo], [0.30, 9], [T.dur, 0]]), s > 0.05 && s < 0.14 ? -3 : 0],
      rFist: [
        track(s, [[0, 77], [0.12, 50], [0.18, 90, eo], [0.28, 89], [T.dur, 77]]),
        track(s, [[0, 52], [0.12, 62], [0.18, 50, eo], [0.28, 50], [T.dur, 52]]),
        track(s, [[0, 0.28], [0.12, -0.5], [0.18, 1.55, eo], [0.28, 1.55], [T.dur, 0.28]]),
      ],
      lFist: guardL,
      streak: s > 0.12 && s < 0.26 ? Math.sin(clamp01((s - 0.12) / 0.14) * Math.PI) : 0,
    };
  }

  if (id === 'axe') {
    const pull = clamp01((s - 0.34) / 0.10);
    return {
      ...base,
      yaw: track(s, [[0, 0.06], [0.19, -0.58], [0.28, 0.66, eo], [0.36, 0.6], [0.46, 0.1], [T.dur, 0.06]]),
      lean: track(s, [[0, 0], [0.19, -0.20], [0.28, 0.28, ei], [0.36, 0.26], [0.46, -0.06], [T.dur, 0]]),
      drop: track(s, [[0, 0], [0.19, 2], [0.28, 7, ei], [0.36, 7], [0.48, 2], [T.dur, 0]]),
      driveX: track(s, [[0, 0], [0.19, -5], [0.28, 6, eo], [0.36, 6], [0.46, -2], [T.dur, 0]]),
      feet: [track(s, [[0, 0], [0.12, -6], [0.36, -6], [T.dur, 0]]), s > 0.02 && s < 0.10 ? -3 : 0, track(s, [[0, 0], [0.19, -1], [0.27, 6, eo], [0.40, 6], [T.dur, 0]]), 0],
      pivot: [
        track(s, [[0, rest.x], [0.19, 38], [0.28, 74, ei], [0.36, 74], [0.46, 56, eo], [T.dur, rest.x]]),
        track(s, [[0, rest.y], [0.19, 34, eo], [0.28, 68, ei], [0.36, 69], [0.46, 58, eo], [T.dur, rest.y]]),
      ],
      rot: track(s, [[0, rest.rot], [0.19, -1.35, eo], [0.28, 1.95, ei], [0.36, 2.0], [0.46, 1.45, eo], [T.dur, rest.rot]]),
      streak: s > 0.20 && s < 0.33 ? Math.sin(clamp01((s - 0.20) / 0.13) * Math.PI) : pull > 0 && pull < 1 ? 0.4 : 0,
    };
  }

  if (id === 'dagger') {
    return {
      ...base,
      yaw: track(s, [[0, 0.06], [0.08, 0.5], [0.19, 0.8], [0.22, -0.4, eo], [0.27, 0.7, eo], [0.36, 0.5], [T.dur, 0.06]]),
      lean: track(s, [[0, 0], [0.08, 0.20], [0.18, 0.46], [0.22, -0.12, eo], [0.27, 0.22, eo], [T.dur, 0]]),
      drop: track(s, [[0, 0], [0.08, 12, eo], [0.18, 13], [0.23, 1, eo], [T.dur, 0]]),
      driveX: track(s, [[0, 0], [0.18, 5], [0.22, -3], [0.27, 5, eo], [T.dur, 0]]),
      feet: s > 0.08 && s < 0.20 ? [-9, -1, 8, -3] : [0, 0, 0, 0],
      pivot: [
        track(s, [[0, rest.x], [0.08, 58], [0.18, 40], [0.22, 58, eo], [0.265, 80, eo], [0.34, 79], [T.dur, rest.x]]),
        track(s, [[0, rest.y], [0.08, 66], [0.18, 62], [0.22, 36, eo], [0.265, 55, ei], [0.34, 56], [T.dur, rest.y]]),
      ],
      rot: track(s, [[0, rest.rot], [0.08, 2.9], [0.18, 3.6], [0.22, 2.7], [0.265, 1.9, eo], [0.34, 1.9], [T.dur, rest.rot]]),
      streak: s > 0.21 && s < 0.32 ? Math.sin(clamp01((s - 0.21) / 0.11) * Math.PI) : 0,
    };
  }

  if (id === 'kick') {
    // Kalça döner, bacak yandan savrulup kayanın ortasına oturur.
    const leg = track(s, [[0, 0], [0.10, 0.25], [0.18, 1, eo], [0.26, 0.95], [T.dur, 0]]);
    return {
      ...base, kick: leg > 0.05, sheathed: true,
      yaw: track(s, [[0, 0.06], [0.09, -0.75], [0.18, 0.55, eo], [0.28, 0.5], [T.dur, 0.06]]),
      lean: track(s, [[0, 0], [0.09, 0.10], [0.18, -0.30, eo], [0.28, -0.26], [T.dur, 0]]),
      drop: track(s, [[0, 0], [0.09, 4], [0.18, 1], [T.dur, 0]]),
      driveX: track(s, [[0, 0], [0.09, -3], [0.18, 3, eo], [T.dur, 0]]),
      feet: [0, 0, leg * 30, -leg * 24],
      lHand: [mix(30, 14, leg), mix(64, 50, leg)],
      rHand: [mix(72, 74, leg), mix(62, 70, leg)],
    };
  }

  if (id === 'dip') {
    // Silahı kaldırır, ucunu nesneye daldırıp bir kez çevirir, dik çıkarıp bakar, yerine alır.
    const tilt = dx === 0 ? (dy > 0 ? 3.05 : 0.02) : dy > 0 ? 2.4 : dy < 0 ? 0.8 : 2.25;
    const px = dx === 0 ? 56 : 87, py = dy > 0 ? 74 : dy < 0 ? 24 : 29;
    const reach = track(s, [[0, 0], [0.14, 0.2], [0.28, 1, ei], [0.48, 1], [0.62, 0], [T.dur, 0]]);
    return {
      ...base, back: dx === 0 && dy < 0 && s > 0.10 && s < 0.58,
      yaw: track(s, [[0, 0.06], [0.16, 0.45], [0.50, 0.5], [0.66, 0.16], [T.dur, 0.06]]),
      lean: 0.19 * reach - track(s, [[0, 0], [0.14, 0.07], [0.24, 0], [0.62, 0.05], [T.dur, 0]]),
      drop: 5 * reach, driveX: (dx === 0 ? 0 : 5) * reach,
      feet: [0, 0, (dx === 0 ? 0 : 5) * reach, 0],
      pivot: [
        track(s, [[0, rest.x], [0.14, px - 6], [0.28, px, ei], [0.36, px + 3], [0.44, px - 2], [0.48, px], [0.62, 70, eo], [0.74, 70], [T.dur, rest.x]]),
        track(s, [[0, rest.y], [0.14, Math.min(38, py - 9), eo], [0.28, py, ei], [0.36, py + 2], [0.48, py], [0.62, 46, eo], [0.74, 47], [T.dur, rest.y]]),
      ],
      rot: track(s, [[0, rest.rot], [0.14, tilt - 0.55, eo], [0.28, tilt, ei], [0.36, tilt + 0.13], [0.44, tilt - 0.09], [0.48, tilt], [0.62, -0.06, eo], [0.74, -0.06], [T.dur, rest.rot]]),
      rFist: [track(s, [[0, 77], [0.14, 72], [0.28, 82, ei], [0.48, 82], [0.62, 74, eo], [T.dur, 77]]), track(s, [[0, 52], [0.14, 42], [0.28, 67, ei], [0.48, 67], [0.62, 40, eo], [0.74, 41], [T.dur, 52]]), track(s, [[0, 0.28], [0.28, 2.3, ei], [0.48, 2.3], [0.62, 0, eo], [T.dur, 0.28]])],
    };
  }

  // dash: çömelir, öne yatarak fırlar, yere kayarak durur.
  return {
    ...base, sheathed: true,
    yaw: track(s, [[0, 0.06], [0.09, 0.3], [0.14, 0.9, eo], [0.26, 0.8], [T.dur, 0.06]]),
    lean: track(s, [[0, 0], [0.09, 0.14], [0.14, 0.52, eo], [0.23, 0.44], [0.30, -0.10, eo], [T.dur, 0]]),
    drop: track(s, [[0, 0], [0.09, 11, eo], [0.14, 5], [0.24, 7], [T.dur, 0]]),
    driveX: track(s, [[0, 0], [0.09, -3], [0.14, 6, eo], [0.30, -2], [T.dur, 0]]),
    feet: s > 0.10 && s < 0.24 ? [-14, -4, 10, -2] : s >= 0.24 && s < 0.34 ? [-4, 0, 8, 0] : [0, 0, 0, 0],
    lHand: [track(s, [[0, 30], [0.09, 40], [0.14, 14, eo], [0.26, 16], [T.dur, 30]]), track(s, [[0, 64], [0.09, 74], [0.14, 66, eo], [T.dur, 64]])],
    rHand: [track(s, [[0, 70], [0.09, 60], [0.14, 90, eo], [0.26, 86], [T.dur, 70]]), track(s, [[0, 64], [0.09, 76], [0.14, 52, eo], [T.dur, 64]])],
  };
}

// ---------------------------------------------------------------------------
// Büyü hareketleri: her büyünün kendi el yolu (1. seviye element hareketleri art.ts içinde kalır)
// ---------------------------------------------------------------------------

interface CastKey {
  t: number;
  l: [number, number];
  r: [number, number];
  yaw: number;
  lean: number;
  drop: number;
  drive: number;
  lift: number;
}

const REST: Omit<CastKey, 't'> = { l: [30, 64], r: [72, 60], yaw: 0.06, lean: 0, drop: 0, drive: 0, lift: 0 };
const K = (t: number, l: [number, number], r: [number, number], o: Partial<CastKey> = {}): CastKey => ({ ...REST, ...o, t, l, r });

interface CastPoseSpec {
  /** Hareketin toplam süresi ve ellerin bıraktığı an (sn) */
  dur: number;
  release: number;
  keys: CastKey[];
  open: boolean;
  /** Gücün toplandığı yer */
  focus: 'r' | 'mid' | 'none';
}

export const CAST_POSES: Record<string, CastPoseSpec> = {
  chain_lightning: {
    dur: 0.48, release: 0.22, open: true, focus: 'r',
    keys: [K(0.28, [34, 60], [74, 20], { yaw: -0.28, lean: -0.08, lift: -3 }), K(0.46, [22, 62], [90, 48], { yaw: 0.64, lean: 0.15, drive: 4 }), K(0.62, [22, 62], [89, 48], { yaw: 0.6, lean: 0.13, drive: 3 })],
  },
  fireball: {
    dur: 0.70, release: 0.32, open: true, focus: 'mid',
    keys: [K(0.32, [58, 64], [72, 60], { yaw: -0.36, lean: -0.08, drop: 4, drive: -3 }), K(0.47, [80, 44], [90, 48], { yaw: 0.72, lean: 0.20, drop: 2, drive: 6 }), K(0.64, [78, 45], [88, 49], { yaw: 0.66, lean: 0.17, drive: 5 })],
  },
  magma_ground: {
    dur: 1.00, release: 0.44, open: true, focus: 'none',
    keys: [K(0.28, [40, 80], [62, 80], { yaw: 0.1, lean: 0.22, drop: 12 }), K(0.36, [40, 82], [62, 82], { yaw: 0.1, lean: 0.24, drop: 13 }), K(0.46, [20, 32], [82, 32], { yaw: 0.12, lean: -0.12, lift: -5 }), K(0.72, [18, 36], [84, 36], { yaw: 0.12, lean: -0.08, lift: -3 })],
  },
  water_prison: {
    dur: 0.66, release: 0.30, open: true, focus: 'mid',
    keys: [K(0.24, [48, 36], [86, 66], { yaw: 0.32 }), K(0.38, [54, 66], [84, 36], { yaw: 0.42, lean: 0.06 }), K(0.50, [68, 50], [80, 52], { yaw: 0.48, lean: 0.12, drive: 3 }), K(0.66, [68, 46], [80, 48], { yaw: 0.46, lean: 0.08 })],
  },
  tsunami: {
    dur: 1.05, release: 0.46, open: true, focus: 'none',
    keys: [K(0.26, [14, 74], [34, 82], { yaw: -0.66, lean: -0.06, drop: 8, drive: -5 }), K(0.44, [58, 20], [84, 24], { yaw: 0.36, lean: -0.10, lift: -5 }), K(0.56, [76, 48], [92, 52], { yaw: 0.74, lean: 0.24, drop: 3, drive: 7 }), K(0.76, [76, 50], [90, 54], { yaw: 0.68, lean: 0.20, drive: 6 })],
  },
  golem_form: {
    dur: 1.15, release: 0.30, open: false, focus: 'none',
    keys: [K(0.22, [62, 50], [40, 52], { yaw: 0, lean: 0.10, drop: 8 }), K(0.72, [60, 50], [42, 52], { yaw: 0, lean: 0.08, drop: 7 }), K(0.86, [16, 58], [84, 58], { yaw: 0, lean: -0.08, lift: -3 })],
  },
  gale_force: {
    dur: 0.62, release: 0.27, open: true, focus: 'mid',
    keys: [K(0.28, [50, 56], [60, 56], { yaw: -0.42, lean: -0.13, drop: 4, drive: -4 }), K(0.44, [84, 42], [92, 52], { yaw: 0.74, lean: 0.26, drop: 3, drive: 8 }), K(0.62, [82, 43], [91, 53], { yaw: 0.68, lean: 0.22, drive: 7 })],
  },
  cyclone_vortex: {
    dur: 0.78, release: 0.38, open: true, focus: 'r',
    keys: [K(0.14, [28, 66], [60, 16], { yaw: -0.3, lift: -3 }), K(0.26, [26, 66], [90, 22], { yaw: 0.4, lift: -3 }), K(0.38, [28, 64], [62, 14], { yaw: -0.2, lift: -4 }), K(0.50, [22, 60], [90, 50], { yaw: 0.66, lean: 0.16, drive: 4 }), K(0.66, [22, 60], [89, 50], { yaw: 0.6, lean: 0.13, drive: 3 })],
  },
  radiant_sanctum: {
    dur: 0.86, release: 0.40, open: true, focus: 'mid',
    keys: [K(0.34, [40, 18], [62, 18], { yaw: 0, lean: -0.11, lift: -6 }), K(0.46, [40, 16], [62, 16], { yaw: 0, lean: -0.11, lift: -6 }), K(0.62, [14, 58], [86, 58], { yaw: 0, lean: 0.03, drop: 3 })],
  },
  solar_flash: {
    dur: 0.86, release: 0.30, open: true, focus: 'r',
    keys: [K(0.26, [60, 50], [64, 50], { yaw: -0.34, lean: 0.06, drop: 5, drive: -2 }), K(0.37, [18, 48], [91, 40], { yaw: 0.66, lean: 0.10, drive: 4 }), K(0.66, [18, 50], [90, 41], { yaw: 0.6, lean: 0.08, drive: 3 })],
  },
  dominate: {
    dur: 0.74, release: 0.34, open: true, focus: 'r',
    keys: [K(0.30, [42, 54], [90, 44], { yaw: 0.60, lean: 0.14, drive: 3 }), K(0.50, [42, 52], [90, 42], { yaw: 0.62, lean: 0.12, drive: 3 }), K(0.66, [36, 56], [70, 54], { yaw: -0.14, lean: -0.10, drive: -3 })],
  },
  summon_servants: {
    dur: 1.05, release: 0.42, open: true, focus: 'none',
    keys: [K(0.28, [26, 80], [76, 80], { yaw: 0, lean: 0.18, drop: 10 }), K(0.38, [26, 80], [76, 80], { yaw: 0, lean: 0.18, drop: 10 }), K(0.62, [16, 34], [84, 34], { yaw: 0, lean: -0.09, lift: -5 }), K(0.78, [16, 34], [84, 34], { yaw: 0, lean: -0.08, lift: -5 })],
  },
  shock_imbue: { dur: 0.66, release: 0.30, open: true, focus: 'none', keys: [] },
};

export interface CastPoseState {
  lHx: number; lHy: number; rHx: number; rHy: number;
  yaw: number; lean: number; drop: number; drive: number; lift: number;
  glow: number; open: boolean;
  vx: number; vy: number;
}

export function computeCastPose(spellId: string | undefined, phase: number): CastPoseState | null {
  const spec = spellId ? CAST_POSES[spellId] : undefined;
  if (!spec || spec.keys.length === 0) return null;
  const p = clamp01(phase);
  const keys = [K(0, REST.l, REST.r), ...spec.keys, K(1, REST.l, REST.r)];
  let i = 1;
  while (i < keys.length - 1 && p > keys[i].t) i++;
  const a = keys[i - 1], b = keys[i];
  const rel = spec.release / spec.dur;
  const raw = clamp01((p - a.t) / Math.max(0.0001, b.t - a.t));
  // Bırakma anına giden parça hızlı başlar; hazırlık ve dönüş yumuşak.
  const u = b.t > rel - 0.02 && a.t < rel ? eo(raw) : sm(raw);
  const f = (k: 'yaw' | 'lean' | 'drop' | 'drive' | 'lift') => mix(a[k], b[k], u);
  const lHx = mix(a.l[0], b.l[0], u), lHy = mix(a.l[1], b.l[1], u);
  const rHx = mix(a.r[0], b.r[0], u), rHy = mix(a.r[1], b.r[1], u);
  const glow = spec.focus === 'none' ? 0 : p < rel ? sm(p / Math.max(0.05, rel)) : Math.max(0, 1 - (p - rel) / 0.22);
  return {
    lHx, lHy, rHx, rHy,
    yaw: f('yaw'), lean: f('lean'), drop: f('drop'), drive: f('drive'), lift: f('lift'),
    glow, open: spec.open,
    vx: spec.focus === 'mid' ? (lHx + rHx) / 2 + 4 : rHx + 6,
    vy: spec.focus === 'mid' ? (lHy + rHy) / 2 - 2 : rHy - 2,
  };
}

/** Yoğunlaşırken beklenen kare (sn): eller hazırlık duruşunda kalır, büyü oradan devam eder. */
export function getCastHold(spellId: string | undefined): number {
  const spec = spellId ? CAST_POSES[spellId] : undefined;
  if (!spec || spec.keys.length === 0) return 0;
  return spec.keys[spellId === 'cyclone_vortex' ? 1 : 0].t * spec.dur;
}

/** Büyünün hareket süresi ve bırakma anı; 1. seviye elementlerde ortak değer. */
export function getCastTiming(spellId: string | undefined, _elem?: MagicElement): { dur: number; release: number } {
  const spec = spellId ? CAST_POSES[spellId] : undefined;
  return spec ? { dur: spec.dur, release: spec.release } : { dur: 0.48, release: 0.16 };
}
