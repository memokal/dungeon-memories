/** Ölünce de kalan bilgi: tanınan canavarlar ve pişirilen yemekler. */
import { getBaseAffinity, DamageKind, KIND_SPECS } from './bestiary';
import { EnemyKind, RareId, MealId } from './types';

const LORE_KEY = 'dungeon_memories_lore_v1';

export const DAMAGE_KINDS: DamageKind[] = ['slash', 'pierce', 'crush', 'fire', 'water', 'earth', 'air', 'electric', 'light', 'dark', 'poison'];

export interface Lore {
  /** Karşılaşılan türler */
  met: EnemyKind[];
  /** Zaafı bulunan türler */
  known: EnemyKind[];
  kills: Partial<Record<EnemyKind, number>>;
  /** Tek tek denenmiş hasarlar */
  tried: Partial<Record<EnemyKind, Partial<Record<string, number>>>>;
  recipes: MealId[];
  /** Günlükte henüz bakılmamış yeni türler */
  fresh: EnemyKind[];
  /** Görülen adlı düşmanlar ve kaç kez yenildikleri */
  rares: Partial<Record<RareId, number>>;
}

const empty = (): Lore => ({ met: [], known: [], kills: {}, tried: {}, recipes: [], fresh: [], rares: {} });

export function loadLore(): Lore {
  try {
    const raw = typeof localStorage === 'undefined' ? null : localStorage.getItem(LORE_KEY);
    const p = raw ? (JSON.parse(raw) as Partial<Lore>) : null;
    if (!p || typeof p !== 'object') return empty();
    const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
    const map = <T,>(v: unknown): T => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as T;
    return { met: list(p.met), known: list(p.known), kills: map(p.kills), tried: map(p.tried), recipes: list(p.recipes), fresh: list(p.fresh), rares: map(p.rares) };
  } catch {
    return empty();
  }
}

export function saveLore(lore: Lore): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(LORE_KEY, JSON.stringify(lore));
  } catch { /* depo doluysa oyun sürer */ }
}

export interface KindLore {
  name: string;
  /** "Artık ... tanıyorsun" */
  acc: string;
  /** Zaafı bulununca açılan cümle */
  text: string;
}

export const KIND_LORE: Partial<Record<EnemyKind, KindLore>> = {
  rat: { name: 'Kül Sıçanı', acc: 'Kül Sıçanını', text: 'Kürkü ince. Delen silah, ateş ve zehir iyi işler.' },
  crypt_bat: { name: 'Mezar Yarasası', acc: 'Mezar Yarasasını', text: 'Rüzgâr kanadını kırar. Ezen silah boşa savrulur.' },
  slime: { name: 'Gölge Balçığı', acc: 'Gölge Balçığını', text: 'Kesince dağılır, ezince toparlanır. Su ve elektrik de sarsar.' },
  skeleton: { name: 'Kalkanlı İskelet', acc: 'Kalkanlı İskeleti', text: 'Ezince dağılır. Delen silah kemiklerin arasından geçer.' },
  crypt_archer: { name: 'Mahzen Okçusu', acc: 'Mahzen Okçusunu', text: 'Kemikleri ezilince dağılır. Delen silah aralarından geçer.' },
  wraith: { name: 'Gölge Tayfı', acc: 'Gölge Tayfını', text: 'Işık onu dağıtır, rüzgâr savurur. Silah ona yalnız sana vurduğu an işler.' },
  grave_priest: { name: 'Mezar Rahibi', acc: 'Mezar Rahibini', text: 'Etten kemikten: kesik, ışık ve zehir işler.' },
  warden: { name: 'Boşluk Muhafızı', acc: 'Boşluk Muhafızını', text: 'Su ve ışık içini söndürür, ezen darbe gövdesini çatlatır.' },
  chain_warden: { name: 'Zincirli Gardiyan', acc: 'Zincirli Gardiyanı', text: 'Ezen darbe taşını kırar, elektrik zincirinden geçer. Kesen ve delen silah sıyırır.' },
  cistern_stalker: { name: 'Sarnıç Avcısı', acc: 'Sarnıç Avcısını', text: 'Islak derisi elektriği iletir. Rüzgâr ve delen silah da iyi işler.' },
  drowned_bellman: { name: 'Çan Taşıyıcı', acc: 'Çan Taşıyıcıyı', text: 'Suda çürümüş: kesik ve ışık işler, ezen darbe gömülüp kalır.' },
  cistern_crab: { name: 'Taşkabuk Yengeç', acc: 'Taşkabuk Yengeci', text: 'Ezen darbe kabuğunu kırar, elektrik içine işler. Kesen silah kayar.' },
  spore_sac: { name: 'Spor Kesesi', acc: 'Spor Kesesini', text: 'Kuru dokusu tutuşur, gövdesi kolay kesilir.' },
  cistern_mother: { name: 'Sarnıç Anası', acc: 'Sarnıç Anasını', text: 'Elektrik ve rüzgâr ağır işler, delen silah derisini geçer.' },
  ember_beetle: { name: 'Köz Böceği', acc: 'Köz Böceğini', text: 'Suda söner ve zayıflar, ezince kabuğu çatlar. Ateş ona işlemez.' },
  clan_guard: { name: 'Sancak Eri', acc: 'Sancak Erini', text: 'Ezen silah kalkanını açar. Zehir de işler.' },
  clan_adept: { name: 'Meclis Büyücüsü', acc: 'Meclis Büyücüsünü', text: 'Kesen ve delen silah işler. Dibine gir, uzakta bırakma.' },
  clan_shade: { name: 'Gece Eli Fedaisi', acc: 'Gece Eli Fedaisini', text: 'Işık onu yakar ve gizliliğini bozar. Zehir de işler.' },
  cinder_hound: { name: 'Köz Tazısı', acc: 'Köz Tazısını', text: 'Su közünü söndürür. Kesen ve delen silah işler, ezen az işler.' },
  rune_golem: { name: 'Rün Golemi', acc: 'Rün Golemini', text: 'Ezen darbe taşını kırar, elektrik rünlerini yakar.' },
  bellows_man: { name: 'Körükçü', acc: 'Körükçüyü', text: 'Etten kemikten: kesen ve delen silah işler, zehir de. Deri önlüğü ateşi az geçirir.' },
  lode_anvil: { name: 'Mıknatıslı Örs', acc: 'Mıknatıslı Örsü', text: 'Dökme demir: ezen darbe çatlatır, su ve elektrik işler. Kızınca kesen ve delen silah da geçer.' },
  forge_master: { name: 'Ocak Ustası', acc: 'Ocak Ustasını', text: 'Su onu soğutur, toprak büyüsü bastırır. Ezen darbeye alışıktır.' },
  moon_monk: { name: 'Ay Keşişi', acc: 'Ay Keşişini', text: 'Karanlık ay ışığını boğar. Kesen ve delen silah da işler.' },
  mirror_wraith: { name: 'Ayna Tayfı', acc: 'Ayna Tayfını', text: 'Ezen darbe aynasını kırar. Işık ona az işler.' },
  moon_moth: { name: 'Ay Güvesi', acc: 'Ay Güvesini', text: 'Kanatları çabuk tutuşur. Karanlık ve delen silah da işler.' },
  silver_weaver: { name: 'Gümüş Örücü', acc: 'Gümüş Örücüyü', text: 'Tüyleri ve ağı çabuk tutuşur, ezen darbe karnını yarar. Zehir de işler.' },
  marble_maiden: { name: 'Mermer Bakire', acc: 'Mermer Bakireyi', text: 'Taşken onu yalnız ezen silah kırar. Kıpırdarken yakalarsan kesen silah da işler.' },
  eclipsed_priestess: { name: 'Tutulmuş Rahibe', acc: 'Tutulmuş Rahibeyi', text: 'Aydınlıkken karanlık, tutulmada ışık işler. Kesik her zaman iyidir.' },
  memory_echo: { name: 'Unutulmuş Yankı', acc: 'Unutulmuş Yankıyı', text: 'Silahını ya da büyünü değiştir: her yeni vuruş ağır iner.' },
  memory_self: { name: 'Kendi Hatıran', acc: 'kendi hatıranı', text: 'Senin gibi dövüşür. Onu yalnız ışık soldurur.' },
  statue: { name: 'Taş Heykel', acc: 'Taş Heykeli', text: 'Ezen darbe taşını kırar, elektrik işler. Kesen ve delen silah sıyırır.' },
  duelist: { name: 'Kızıl Düellocu', acc: 'Kızıl Düellocuyu', text: 'Her büyüye karşı savunmasızdır. Zehir de işler.' },
  duelist_archer: { name: 'Düellocu Nişancısı', acc: 'Düellocu Nişancısını', text: 'Kesik ve zehir işler.' },
  weapon_master: { name: 'Savaşçı Usta', acc: 'Savaşçı Ustayı', text: 'Zehir işler. Kılıç oyununu bilir, kesik ona düz gelir. Gafil avlanmaz.' },
  merchant: { name: 'Gezgin Tüccar', acc: 'Gezgin Tüccarı', text: 'Kesik ve zehir işler. Aradayken şişe atar, dibindeyken yalnız feneri vardır.' },
  prisoner: { name: 'Zincirli Esir', acc: 'Zincirli Esiri', text: 'Zırhı yok, kesik ve zehir işler. Zinciri iki kareye yetişir.' },
  deer: { name: 'Orman Geyiği', acc: 'Orman Geyiğini', text: 'Delen silah, ateş ve zehir iyi işler. Ateşte ölürse eti pişmiş düşer.' },
};

/** Günlüğün bölümleri: zindanın bölgeleri, sonra özel odalar */
export const LORE_REGIONS: Array<{ title: string; kinds: EnemyKind[]; rare?: RareId }> = [
  { title: 'Unutulmuş Mahzen', kinds: ['rat', 'crypt_bat', 'slime', 'skeleton', 'crypt_archer', 'wraith', 'grave_priest', 'warden', 'chain_warden'], rare: 'harun' },
  { title: 'Boğuk Sarnıç', kinds: ['cistern_stalker', 'drowned_bellman', 'cistern_crab', 'spore_sac', 'cistern_mother'], rare: 'dipsiz' },
  { title: 'Köz Ocakları', kinds: ['ember_beetle', 'cinder_hound', 'bellows_man', 'lode_anvil', 'rune_golem', 'forge_master'], rare: 'kel_riza' },
  { title: 'Ay Tapınağı', kinds: ['moon_monk', 'mirror_wraith', 'moon_moth', 'silver_weaver', 'marble_maiden', 'eclipsed_priestess'], rare: 'suskun' },
  { title: 'Hatıra Sarayı', kinds: ['memory_echo', 'memory_self'], rare: 'dun' },
  { title: 'Klanlar', kinds: ['clan_guard', 'clan_adept', 'clan_shade'] },
  { title: 'Özel odalar', kinds: ['deer', 'duelist', 'duelist_archer', 'weapon_master', 'merchant', 'prisoner', 'statue'] },
];

/** Zaafı duruma göre değişenler; tablodaki değerleri tek başına bir şey söylemez */
export const SHIFTING: ReadonlySet<EnemyKind> = new Set<EnemyKind>(['memory_echo', 'eclipsed_priestess']);

/** Türün bütün hasar tablosu */
export function fullAffinity(kind: EnemyKind): Partial<Record<string, number>> {
  const out: Partial<Record<string, number>> = {};
  if (KIND_SPECS[kind]?.family) for (const d of DAMAGE_KINDS) out[d] = getBaseAffinity(kind, d);
  return out;
}
