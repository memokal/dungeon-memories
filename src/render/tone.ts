import { StoneTone } from '../core/biomes';

/**
 * Biom rengi: taş, çizimde hep lacivert-gri kalır; bioma göre renge burada çevrilir.
 * Yalnız mavimsi gri (taş) pikseller değişir; halı, su, çimen, altın süs kendi renginde kalır.
 */
function isStonePixel(r: number, g: number, b: number): boolean {
  const cool = b - r;
  return b > 0 && cool >= b * 0.12 && cool <= b * 0.5 && g >= r && g - r <= b * 0.2 && b - g >= b * 0.08;
}

export function toneImageData(img: ImageData, tone: NonNullable<StoneTone>): void {
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0 || !isStonePixel(d[i], d[i + 1], d[i + 2])) continue;
    const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    d[i] = Math.min(255, lum * tone[0]);
    d[i + 1] = Math.min(255, lum * tone[1]);
    d[i + 2] = Math.min(255, lum * tone[2]);
  }
}

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Haritadaki taş renkleri için: tek bir hex rengi bioma çevirir. */
export function toneHex(hex: string, tone: StoneTone): string {
  if (!tone) return hex;
  const [r, g, b] = hexToRgb(hex);
  const lum = r * 0.3 + g * 0.59 + b * 0.11;
  return `rgb(${tone.map((m) => Math.min(255, Math.round(lum * m))).join(',')})`;
}

/** Koyu bir zemin rengini k kat açar (kaya dokusu fasetleri). */
export function lift(hex: string, k: number): string {
  return `rgb(${hexToRgb(hex).map((v) => Math.min(255, Math.round(v * k))).join(',')})`;
}
