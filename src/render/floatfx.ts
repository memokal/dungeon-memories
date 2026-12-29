/** Vuruş yazıları: beceri adı yerine sayı + küçük ikon. */
export type FloatIcon =
  | 'blood' | 'flame' | 'poison' | 'water' | 'ice' | 'star' | 'swirl' | 'eye' | 'wall' | 'bolt'
  | 'light' | 'dark' | 'stone' | 'spike' | 'mirror' | 'mana' | 'slash' | 'pierce' | 'crush' | 'heal' | 'wind' | 'armor';

const WORD_ICON: Array<[RegExp, FloatIcon]> = [
  [/KANAMA|KAN\b/, 'blood'], [/YANMA|ALEV|LAV\b|YANIK/, 'flame'], [/ZEHİR/, 'poison'], [/HAPS/, 'water'],
  [/BUZ KIRILDI/, 'ice'], [/SERSEM/, 'star'], [/ŞAŞIRDI/, 'swirl'], [/KÖR\b/, 'eye'], [/ÇARPMA|DUVAR/, 'wall'],
  [/⚡/, 'bolt'], [/✦/, 'light'], [/TUZAK/, 'spike'], [/AYNA|YANSITTI/, 'mirror'], [/MANA/, 'mana'], [/AŞINMA/, 'armor'],
];
/** Sayının yanında taşınmayan sözler: beceri, büyü ve vuruş adları. */
const SILENT = /KASIRGA|TEPE|DARBESİ|YARIK|GÖLGE|BIÇAĞI|SIRTTAN|KAYA|TSUNAMİ|SARSICI|ŞOK|PATLAMASI|DOST|KRİTİK|KRİT|SÜRPRİZ|DENGESİZ|SAVURMA|SAVRULDU|ZAAF|DİRENÇ|İTİLDİ|CAN\b|HASAR/g;
/** Sayı taşımayan ve animasyonun zaten anlattığı yazılar. */
const DROP = [
  /^HAZIRLIK/, /^KASIRGA/, /^ALEV TOPU/, /^MAGMA ZEMİN/, /^SU HAPSİ/, /^GOLEM (FORMU|ZIRHI)/, /^YILDIRIM ATILIŞI/,
  /^KUTSAL AYDINLIK/, /^FLAŞ PATLAMA/, /^DOMİNE EDİLDİ/, /HİZMETKAR ÇAĞRILDI/, /^ELEKTRİKLİ SİLAH/, /^PARÇALANDI/,
  /^BUHAR!/, /^SOĞUDU!/, /^KENDİNİ İTTİN/, /^DOST İTİLDİ/, /^GERİ İTİLDİ/, /KARE İTİLDİ/, /^İTİLDİ/,
];
const STATUS_ONLY: Array<[RegExp, FloatIcon]> = [
  [/^(ŞOK )?SERSEM/, 'star'], [/^KANAMA \(/, 'blood'], [/^ISLANDI/, 'water'], [/^ŞAŞIRDI/, 'swirl'],
];

export interface CompactFloat {
  text: string;
  icons: FloatIcon[];
  /** Sayı ya da yalnız ikon: aynı hedefte yan yana dizilir */
  compact: boolean;
  crit: boolean;
}

/** null dönerse yazı hiç gösterilmez. Tanınmayan yazılara dokunulmaz (ENGELLENDİ!, ZAFER!, oda olayları…). */
export function compactFloatText(raw: string): CompactFloat | null {
  const text = raw.trim();
  if (!text) return null;
  const up = text.toLocaleUpperCase('tr');
  for (const re of DROP) if (re.test(up)) return null;
  for (const [re, ic] of STATUS_ONLY) if (re.test(up)) return { text: '', icons: [ic], compact: true, crit: false };

  const num = text.match(/[-+]\d+/);
  if (!num) return { text, icons: [], compact: false, crit: false };
  const icons: FloatIcon[] = [];
  let rest = up.replace(num[0], ' ');
  for (const [re, ic] of WORD_ICON) {
    if (re.test(rest)) {
      if (!icons.includes(ic)) icons.push(ic);
      rest = rest.replace(new RegExp(re.source, 'g'), ' ');
    }
  }
  rest = rest.replace(SILENT, ' ').replace(/\(?\d+T\)?/g, ' ');
  // Geriye söz kaldıysa bu bir vuruş yazısı değildir (ör. "+1 KORUMA!"): olduğu gibi kalsın.
  if (/[A-ZÇĞİÖŞÜ%]/.test(rest)) return { text, icons: [], compact: false, crit: false };
  const crit = /KRİT/.test(up);
  return { text: crit ? `${num[0]}!` : num[0], icons: icons.slice(0, 2), compact: true, crit };
}

const ICON_COLORS: Record<FloatIcon, string> = {
  blood: '#ff4a62', flame: '#ff9a3c', poison: '#a8e85a', water: '#6fd4ff', ice: '#b8f4ff', star: '#ffd75e', swirl: '#d9a6ff',
  eye: '#e8e2cf', wall: '#d3c2a4', bolt: '#6be8ff', light: '#ffe885', dark: '#c78cff', stone: '#d4a359', spike: '#d7deea',
  mirror: '#cfe3ff', mana: '#6aa8ff', slash: '#ffd9d9', pierce: '#ffd9d9', crush: '#ffd9d9', heal: '#6ee7a8', wind: '#9bf5d8', armor: '#cdea72',
};

/** Merkezi (x, y) olan, kenarı koyu çizgili küçük ikon. */
export function drawFloatIcon(ctx: CanvasRenderingContext2D, icon: FloatIcon, x: number, y: number, s: number): void {
  const r = s / 2;
  const col = ICON_COLORS[icon];
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#05070e';
  ctx.fillStyle = col;
  ctx.lineWidth = 2.4;
  const fillShape = () => { ctx.stroke(); ctx.fill(); };
  const lineShape = (w: number) => { ctx.lineWidth = w + 2.4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); };
  ctx.beginPath();
  switch (icon) {
    case 'blood': case 'poison': case 'water': case 'mana':
      ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.95, r * 0.05, r * 0.62, r * 0.52);
      ctx.arc(0, r * 0.36, r * 0.66, 0.24, Math.PI - 0.24); ctx.quadraticCurveTo(-r * 0.95, r * 0.05, 0, -r);
      ctx.closePath(); fillShape(); break;
    case 'flame':
      ctx.moveTo(-r * 0.1, -r); ctx.quadraticCurveTo(r * 1.0, -r * 0.1, r * 0.62, r * 0.6);
      ctx.quadraticCurveTo(0, r * 1.15, -r * 0.62, r * 0.6); ctx.quadraticCurveTo(-r * 0.95, r * 0.05, -r * 0.42, -r * 0.3);
      ctx.quadraticCurveTo(-r * 0.12, -r * 0.1, -r * 0.1, -r); ctx.closePath(); fillShape(); break;
    case 'ice':
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.62, -r * 0.1); ctx.lineTo(r * 0.3, r); ctx.lineTo(-r * 0.36, r * 0.8); ctx.lineTo(-r * 0.62, -r * 0.2);
      ctx.closePath(); fillShape(); break;
    case 'star': case 'light':
      for (let i = 0; i < (icon === 'star' ? 10 : 8); i++) {
        const n = icon === 'star' ? 10 : 8;
        const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
        const q = i % 2 === 0 ? r : r * (icon === 'star' ? 0.46 : 0.28);
        if (i === 0) ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q); else ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      ctx.closePath(); fillShape(); break;
    case 'swirl': case 'wind': case 'dark':
      for (let i = 0; i <= 18; i++) {
        const u = i / 18, a = u * Math.PI * 3.2, q = r * (0.12 + u * 0.86);
        if (i === 0) ctx.moveTo(Math.cos(a) * q, Math.sin(a) * q); else ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      lineShape(1.7); break;
    case 'eye':
      ctx.moveTo(-r, 0); ctx.quadraticCurveTo(0, -r * 1.1, r, 0); ctx.quadraticCurveTo(0, r * 1.1, -r, 0); ctx.closePath(); fillShape();
      ctx.strokeStyle = '#05070e'; ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(-r * 0.8, r * 0.7); ctx.lineTo(r * 0.8, -r * 0.7); ctx.stroke(); break;
    case 'wall': case 'stone':
      ctx.moveTo(-r * 0.9, r * 0.5); ctx.lineTo(-r * 0.6, -r * 0.6); ctx.lineTo(r * 0.2, -r * 0.85); ctx.lineTo(r * 0.9, -r * 0.1); ctx.lineTo(r * 0.6, r * 0.75);
      ctx.closePath(); fillShape(); break;
    case 'armor':
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.82, -r * 0.62); ctx.quadraticCurveTo(r * 0.9, r * 0.45, 0, r); ctx.quadraticCurveTo(-r * 0.9, r * 0.45, -r * 0.82, -r * 0.62);
      ctx.closePath(); fillShape(); ctx.strokeStyle = '#05070e'; ctx.lineWidth = 1.7;
      ctx.beginPath(); ctx.moveTo(r * 0.12, -r * 0.8); ctx.lineTo(-r * 0.24, -r * 0.1); ctx.lineTo(r * 0.2, r * 0.12); ctx.lineTo(-r * 0.06, r * 0.7); ctx.stroke(); break;
    case 'bolt':
      ctx.moveTo(r * 0.3, -r); ctx.lineTo(-r * 0.6, r * 0.18); ctx.lineTo(-r * 0.02, r * 0.18); ctx.lineTo(-r * 0.3, r); ctx.lineTo(r * 0.66, -r * 0.24); ctx.lineTo(r * 0.06, -r * 0.24);
      ctx.closePath(); fillShape(); break;
    case 'spike':
      ctx.moveTo(-r, r * 0.8); ctx.lineTo(-r * 0.5, -r * 0.7); ctx.lineTo(0, r * 0.4); ctx.lineTo(r * 0.5, -r * 0.7); ctx.lineTo(r, r * 0.8);
      ctx.closePath(); fillShape(); break;
    case 'mirror':
      ctx.moveTo(-r * 0.9, r * 0.6); ctx.lineTo(0, -r * 0.5); ctx.lineTo(r * 0.9, r * 0.6); lineShape(1.8); break;
    case 'slash':
      ctx.moveTo(-r * 0.8, r * 0.7); ctx.quadraticCurveTo(r * 0.1, r * 0.3, r * 0.8, -r * 0.8); ctx.quadraticCurveTo(-r * 0.3, -r * 0.3, -r * 0.8, r * 0.7);
      ctx.closePath(); fillShape(); break;
    case 'pierce':
      ctx.moveTo(-r * 0.9, r * 0.18); ctx.lineTo(r * 0.2, r * 0.18); ctx.lineTo(r * 0.2, r * 0.55); ctx.lineTo(r, 0); ctx.lineTo(r * 0.2, -r * 0.55); ctx.lineTo(r * 0.2, -r * 0.18); ctx.lineTo(-r * 0.9, -r * 0.18);
      ctx.closePath(); fillShape(); break;
    case 'crush':
      ctx.moveTo(-r * 0.8, -r * 0.75); ctx.lineTo(r * 0.8, -r * 0.75); ctx.lineTo(r * 0.8, 0); ctx.lineTo(r * 0.2, 0); ctx.lineTo(r * 0.2, r); ctx.lineTo(-r * 0.2, r); ctx.lineTo(-r * 0.2, 0); ctx.lineTo(-r * 0.8, 0);
      ctx.closePath(); fillShape(); break;
    case 'heal':
      ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.8); ctx.moveTo(-r * 0.8, 0); ctx.lineTo(r * 0.8, 0); lineShape(2.4); break;
  }
  ctx.restore();
}
