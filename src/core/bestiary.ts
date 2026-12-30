import { Enemy, EnemyKind, MagicElement, PhysDamageType } from './types';

/**
 * CANAVAR TÜRLERİ (aile sistemi)
 *
 * Her canavar bir aileye bağlıdır; hangi hasarın işlediğini aile belirler. Canavarın bedeni ailesinden
 * ayrılıyorsa (ör. Boğulmuş Çan Taşıyıcı ölümsüzdür ama iskelet değildir) KIND_SPECS içinde yalnız o
 * değer ezilir. Bütün hasar yolları (vuruş, savurma, fırlatma, büyü, yanma, zehir) çarpanı buradan alır;
 * başka yere `kind === 'x' ? 2 : 1` yazılmaz.
 *
 * Çarpanlar yalnız beş değer alır: 2 (ağır zaaf) · 1.5 (zaaf) · 1 · 0.5 (direnç) · 0 (bağışık).
 */
export type DamageKind = PhysDamageType | MagicElement | 'poison';
export type Affinity = 0 | 0.5 | 1 | 1.5 | 2;
export type AffinityMap = Partial<Record<DamageKind, Affinity>>;

export type FamilyId =
  | 'undead'
  | 'beast'
  | 'ooze'
  | 'spirit'
  | 'construct'
  | 'human'
  | 'ember'
  | 'fungus'
  | 'deep';

export interface FamilySpec {
  name: string;
  /** Oyuncuya gösterilebilecek tek cümlelik özet */
  hint: string;
  affinity: AffinityMap; // yazılmayan her hasar 1×
}

export const FAMILIES: Record<FamilyId, FamilySpec> = {
  undead: {
    name: 'Ölümsüz',
    hint: 'Kemik ezilince dağılır, oklar aralarından geçer. Zehir işlemez.',
    affinity: { crush: 2, pierce: 0.5, light: 1.5, dark: 0.5, poison: 0 },
  },
  beast: {
    name: 'Hayvan',
    hint: 'Kürk ve et: delinir, yanar, zehirlenir.',
    affinity: { pierce: 1.5, fire: 1.5, poison: 1.5 },
  },
  ooze: {
    name: 'Balçık',
    hint: 'Ezildikçe toparlanır; kesince bölünür, elektrik ve soğukta sarsılır.',
    affinity: { slash: 1.5, crush: 0.5, water: 1.5, electric: 1.5, light: 1.5, dark: 0.5, poison: 0 },
  },
  spirit: {
    name: 'Hayalet',
    hint: 'Silah gölgesinden geçer; ışık dağıtır.',
    affinity: { pierce: 0.5, crush: 0.5, light: 2, air: 1.5, earth: 0.5, dark: 0.5, poison: 0 },
  },
  construct: {
    name: 'Yapı',
    hint: 'Taş ve metal: ağır darbeyle kırılır, elektrik metali yakar, ok sıyırır.',
    affinity: { crush: 2, slash: 0.5, pierce: 0.5, earth: 1.5, electric: 1.5, fire: 0.5, dark: 0.5, poison: 0 },
  },
  human: {
    name: 'İnsan',
    hint: 'Etten kemikten: kesik ve zehir işler.',
    affinity: { slash: 1.5, poison: 1.5 },
  },
  ember: {
    name: 'Kor',
    hint: 'Ateş onu besler; su söndürür.',
    affinity: { water: 2, fire: 0, earth: 1.5, electric: 0.5, air: 0.5, poison: 0.5 },
  },
  fungus: {
    name: 'Mantar',
    hint: 'Kuru dokusu tutuşur, gövdesi kesilir. Kendi zehrine bağışık.',
    affinity: { fire: 2, slash: 1.5, water: 0.5, earth: 0.5, poison: 0 },
  },
  deep: {
    name: 'Derin Su',
    hint: 'Islak ve kaygan: elektrik ve zıpkın ağır işler, ateş tutmaz.',
    affinity: { pierce: 1.5, electric: 2, air: 2, earth: 1.5, crush: 0.5, water: 0.5, fire: 0.5 },
  },
};

/**
 * Kata göre güç çarpanı: her katta canavarlar hissedilir ama dengeli biçimde güçlenir.
 * 1. kattan itibaren biraz daha dişli başlar, aşağı indikçe her katta kademeli artar.
 */
export function getEnemyScale(depth: number): number {
  const d = Math.max(1, depth);
  return 1.12 + Math.min(d - 1, 5) * 0.17 + Math.max(0, d - 6) * 0.10;
}

/** Canavar az ama her biri tehlikeli: vuruş katla sertleşir, ilk kat alıştırır. */
export function getEnemyDamageMul(depth: number): number {
  return [1, 1, 1.12, 1.25, 1.35][Math.max(0, depth)] ?? 1.45;
}

/** Yanlış silah: dirençli olduğu kesme, delme ya da ezme bu kadar işler (tabloda 0.5 yazar). */
const PHYS_RESIST = 0.4;

export interface KindSpec {
  family: FamilyId | null; // null: kukla
  /** Kat tehdit bütçesinden kaç puan yer. 1 = tek başına bir sıçan. */
  threat: number;
  /** Canavar temel nitelikleri (Güç · Zeka · Çeviklik) */
  str: number;
  int: number;
  agi: number;
  /** Aileden ayrılan değerler */
  affinity?: AffinityMap;
  /** Uçar: tuzağa basmaz, çimen ezmez, suda dengesi bozulmaz */
  flying?: boolean;
  /** Yanında arkadaşı ölünce: korkup kaçar ya da öfkelenir. Yazılmayan umursamaz. */
  temper?: Mood;
  /** Sürü avcısı: tek başına atılmaz, arkadaşı yerini alınca birlikte dalar */
  pack?: boolean;
}

export type Mood = 'fear' | 'rage';

export const KIND_SPECS: Record<EnemyKind, KindSpec> = {
  // --- Unutulmuş Mahzen ---
  rat: { family: 'beast', threat: 1, str: 2, int: 1, agi: 4, temper: 'fear', pack: true },
  crypt_bat: { family: 'beast', threat: 1, str: 2, int: 1, agi: 6, affinity: { crush: 0.5, air: 2 }, flying: true, temper: 'fear' },
  slime: { family: 'ooze', threat: 1.2, str: 3, int: 1, agi: 1 },
  skeleton: { family: 'undead', threat: 2, str: 5, int: 2, agi: 3 },
  crypt_archer: { family: 'undead', threat: 1.8, str: 4, int: 3, agi: 5 },
  wraith: { family: 'spirit', threat: 1.6, str: 4, int: 5, agi: 6 },
  grave_priest: { family: 'human', threat: 1.6, str: 3, int: 8, agi: 3, affinity: { light: 1.5, dark: 0.5 } },
  warden: { family: 'construct', threat: 2.6, str: 9, int: 6, agi: 3, affinity: { slash: 1, pierce: 1, crush: 1.5, water: 2, light: 2, earth: 1 } },
  chain_warden: { family: 'construct', threat: 10, str: 13, int: 8, agi: 4 },
  // --- Boğuk Sarnıç ---
  cistern_stalker: { family: 'deep', threat: 2, str: 6, int: 3, agi: 5, temper: 'fear' },
  drowned_bellman: { family: 'undead', threat: 2, str: 6, int: 4, agi: 2, affinity: { slash: 1.5, pierce: 1, crush: 0.5, fire: 0.5, water: 0.5 } },
  cistern_crab: { family: 'deep', threat: 2.2, str: 7, int: 2, agi: 2, affinity: { crush: 1.5, pierce: 1, slash: 0.5 } },
  spore_sac: { family: 'fungus', threat: 1.2, str: 2, int: 1, agi: 1 },
  cistern_mother: { family: 'deep', threat: 12, str: 14, int: 10, agi: 5, affinity: { crush: 1 } },
  // --- Köz Ocakları ---
  ember_beetle: { family: 'ember', threat: 1.3, str: 4, int: 1, agi: 3, affinity: { crush: 1.5 } },
  clan_guard: { family: 'human', threat: 2.2, str: 8, int: 2, agi: 3, affinity: { slash: 1, crush: 1.5 }, temper: 'rage', pack: true },
  clan_adept: { family: 'human', threat: 2.0, str: 2, int: 9, agi: 4, affinity: { pierce: 1.5 }, temper: 'fear' },
  clan_shade: { family: 'human', threat: 2.0, str: 4, int: 4, agi: 10, affinity: { slash: 1, light: 1.5 } },
  cinder_hound: { family: 'ember', threat: 1.9, str: 6, int: 2, agi: 6, affinity: { slash: 1.5, pierce: 1.5, crush: 0.5 }, temper: 'rage', pack: true },
  rune_golem: { family: 'construct', threat: 3, str: 11, int: 7, agi: 2 },
  bellows_man: { family: 'human', threat: 2.1, str: 7, int: 4, agi: 3, affinity: { slash: 1.5, pierce: 1.5, fire: 0.5 }, temper: 'fear' },
  lode_anvil: { family: 'construct', threat: 2.6, str: 12, int: 1, agi: 1, affinity: { crush: 1.5, fire: 1, water: 1.5, earth: 1 } },
  forge_master: { family: 'ember', threat: 14, str: 16, int: 11, agi: 5, affinity: { crush: 0.5 } },
  // --- Ay Tapınağı ---
  moon_monk: { family: 'human', threat: 2.4, str: 7, int: 9, agi: 7, affinity: { slash: 1.5, pierce: 1.5, crush: 0.5, light: 0.5, dark: 2 }, temper: 'rage' },
  mirror_wraith: { family: 'spirit', threat: 2.2, str: 5, int: 9, agi: 7, affinity: { crush: 2, pierce: 1, slash: 1, light: 0.5, dark: 1.5, earth: 1.5, air: 1 } },
  moon_moth: { family: 'beast', threat: 1.5, str: 3, int: 3, agi: 7, affinity: { fire: 2, crush: 0.5, light: 0.5, dark: 1.5 }, flying: true },
  silver_weaver: { family: 'beast', threat: 2.1, str: 4, int: 4, agi: 8, affinity: { crush: 1.5, pierce: 1, fire: 2, light: 0.5 } },
  marble_maiden: { family: 'construct', threat: 2.4, str: 9, int: 5, agi: 6, affinity: { crush: 1.5, slash: 1, pierce: 0.5, light: 1, dark: 1 } },
  eclipsed_priestess: { family: 'human', threat: 16, str: 10, int: 15, agi: 9 },
  // --- Hatıra Sarayı ---
  memory_echo: { family: 'spirit', threat: 2, str: 8, int: 10, agi: 7, affinity: { pierce: 1, crush: 1, light: 1, air: 1, earth: 1, dark: 1 } },
  memory_self: { family: 'spirit', threat: 18, str: 14, int: 14, agi: 12, affinity: { pierce: 1, crush: 1, light: 1.5, air: 1, earth: 1 } },
  // --- Özel odalar & Çağrılanlar ---
  statue: { family: 'construct', threat: 2.6, str: 10, int: 4, agi: 1 },
  duelist: { family: 'human', threat: 3.6, str: 10, int: 7, agi: 9, affinity: { slash: 1, fire: 2, water: 2, earth: 2, air: 2, electric: 2, light: 2, dark: 2 }, temper: 'rage' },
  duelist_archer: { family: 'human', threat: 1.8, str: 6, int: 6, agi: 8, temper: 'fear' },
  weapon_master: { family: 'human', threat: 4.2, str: 12, int: 8, agi: 10, affinity: { slash: 1 } },
  merchant: { family: 'human', threat: 3.4, str: 8, int: 11, agi: 7 },
  prisoner: { family: 'human', threat: 2.6, str: 10, int: 5, agi: 9 },
  deer: { family: 'beast', threat: 0, str: 3, int: 1, agi: 6 },
  shadow_servant: { family: 'spirit', threat: 2.2, str: 7, int: 4, agi: 6, affinity: { dark: 0.5, light: 1.5, poison: 0 } },
  dummy: { family: null, threat: 0, str: 0, int: 0, agi: 0 },
};

/** İlk karşılaşmada bir kez gösterilen tek cümlelik kural. Her cümle oyundaki davranışın kendisidir. */
export const KIND_RULES: Partial<Record<EnemyKind, string>> = {
  rat: 'Kül Sıçanı: dört ısırıktan biri 3 tur kanatır.',
  crypt_bat: 'Mezar Yarasası: ısırır, kaçar, geri döner. Döndüğü an vur.',
  skeleton: 'İskelet: dibinde ölürse kemikleri sana saplanır.',
  wraith: 'Gölge Tayfı: silah içinden geçer. Sana vurunca ete bürünür, o an sen vur.',
  crypt_archer: 'Mahzen Okçusu: önce nişan alır, sonraki tur atar. O arada kareni değiştir.',
  grave_priest: 'Mezar Rahibi: saldırmaz, düşen iskeleti iki turda kaldırır. Vurursan ayini bozulur.',
  warden: 'Boşluk Muhafızı: baltasını kaldırdıysa sonraki darbesi iki kat iner. Dibinden çekil.',
  cistern_stalker: 'Sarnıç Avcısı: sudan zıpkın atıp seni çeker. Attıktan sonra 5 tur toplar, o arada uzaklaş.',
  cistern_crab: 'Taşkabuk Yengeç: yarı canında kabuğuna çekilir.',
  drowned_bellman: 'Çan Taşıyıcı: çanı uyuyan bütün canavarları kaldırır. Önce onu sustur.',
  spore_sac: 'Spor Kesesi: ölünce çevresine zehir bulutu bırakır. Uzaktan bitir.',
  clan_guard: 'Sancak Eri: kalkanı öndeyken vuruşların yarıya iner. O vurduktan hemen sonra vur, ya da ezen silahla kalkanı aç.',
  clan_adept: 'Meclis Büyücüsü: durduğun kareyi işaretler, bir tur sonra orası patlar. Çekil, sonra dibine gir.',
  clan_shade: 'Gece Eli Fedaisi: 2 kareden uzakta görünmez. Suda ve kutsal ışıkta gizlenemez.',
  cinder_hound: 'Köz Tazısı: gerilir, sonra durduğun kareye atlar. Çekilirsen sırtı açık kalır.',
  rune_golem: 'Rün Golemi: iki turda bir adım atar. Ondan kaçabilirsin.',
  bellows_man: 'Körükçü: körüğünü şişirir, sonraki tur seni alevle geri savurur. Şişkinken delersen körük patlar.',
  lode_anvil: 'Mıknatıslı Örs: üstündeki metal ne kadar ağırsa seni o kadar çeker, oklarını da kapar. Ateşte mıknatısı ölür.',
  silver_weaver: 'Gümüş Örücü: ağa takılana koşup ısırır. Kesen silah ağı yırtar, ateş hepsini yakar.',
  marble_maiden: 'Mermer Bakire: ona dönükken kıpırdayamaz. Sırtını dönersen iki kare birden gelir.',
  moon_monk: 'Ay Keşişi: ay ışığında daha sert vurur. Gölgeye çek.',
  moon_moth: 'Ay Güvesi: her dokunuşu 3 mana götürür.',
  mirror_wraith: 'Ayna Tayfı: son yaptığın büyüyü sana geri yollar.',
  memory_echo: 'Unutulmuş Yankı: son yediği vuruşa direnir.',
  weapon_master: 'Savaşçı Usta: sopasını başının üstüne kaldırdıysa sonraki darbesi ağır iner. Dibinden çekil.',
  merchant: 'Gezgin Tüccar: şişesini havaya kaldırdıysa sonraki tur işaretlediği yere atar. Oradan çekil.',
  prisoner: 'Zincirli Esir: zinciri iki kare öteye uzanır.',
  duelist: 'Kızıl Düellocu: sen vurmadıkça ya da anahtarını almadıkça saldırmaz.',
};

/** Hortlak / ölümsüz / ruh sınıfına yakın canavar mı? (Aydınlık 2 & 3 bonusları için) */
export function isUndeadOrSpirit(kind: EnemyKind): boolean {
  const fam = KIND_SPECS[kind]?.family;
  return fam === 'undead' || fam === 'spirit';
}

/** Domine Et (Karanlık 2) ile kontrol edilebilir mi? */
export function getDominationRestriction(enemy: Enemy): string | null {
  if (enemy.isBoss) return 'Patronlar domine edilemez!';
  if (enemy.kind === 'dummy') return 'Eğitim Kuklası domine edilemez!';
  if (enemy.summonedServant) return 'Çağrılmış hizmetkar zaten senin emrinde!';
  if (enemy.passiveUntilHit) return `${enemy.name} şu an domine edilemez!`;
  const spec = KIND_SPECS[enemy.kind];
  const eInt = enemy.int ?? spec?.int ?? 1;
  const eStr = enemy.str ?? spec?.str ?? 1;
  if (eInt >= 6) return `${enemy.name} çok yüksek zekaya sahip (Zeka ${eInt}) — zihnine girilemedi!`;
  if (eStr >= 9 || (spec && spec.threat >= 2.6)) return `${enemy.name} çok güçlü bir canavar (Güç ${eStr}) — domine edilemez!`;
  return null;
}

/** Patronda çarpan yumuşar: tek bir silah dövüşü bitirmesin, hiçbir silah da boşa düşmesin. */
function softenForBoss(m: number): number {
  return m > 1 ? 1 + (m - 1) * 0.5 : 1 - (1 - m) * 0.5;
}

/** Tür tablosundaki ham değer (anlık durumdan bağımsız). */
export function getBaseAffinity(kind: EnemyKind, dmg: DamageKind): number {
  const spec = KIND_SPECS[kind];
  if (!spec?.family) return 1;
  return spec.affinity?.[dmg] ?? FAMILIES[spec.family].affinity[dmg] ?? 1;
}

/** Bu hasar bu düşmana şu anda kaç katı işler? */
export function getAffinity(enemy: Enemy, dmg: DamageKind): number {
  // Unutulmuş Yankı: hatırladığı vuruşa direnir, değiştirince savunmasız kalır.
  if (enemy.kind === 'memory_echo' && dmg !== 'poison' && enemy.rememberedHit) {
    return enemy.rememberedHit === dmg ? 0.5 : 1.5;
  }
  // Tutulmuş Rahibe: aydınlık evrede karanlık, tutulma evresinde ışık işler.
  if (enemy.kind === 'eclipsed_priestess' && (dmg === 'light' || dmg === 'dark')) {
    const own: DamageKind = enemy.bossPhase === 2 ? 'dark' : 'light';
    return dmg === own ? 0.5 : 1.5;
  }
  if (enemy.skullTurns) return Math.max(1, getBaseAffinity(enemy.kind, dmg)); // yuvarlanan kafatasını her şey kırar
  // Mermer Bakire taş kesilince, Mıknatıslı Örs kızınca gövdesi değişir.
  const phys = dmg === 'slash' || dmg === 'pierce' || dmg === 'crush';
  if (phys && enemy.kind === 'marble_maiden' && (enemy.stoneTurns ?? 0) > 0) return dmg === 'crush' ? 2 : PHYS_RESIST;
  if (phys && enemy.kind === 'lode_anvil' && (enemy.hotTurns ?? 0) > 0) return dmg === 'crush' ? 2 : 1;
  const raw = getBaseAffinity(enemy.kind, dmg);
  const base = raw === 0.5 && (dmg === 'slash' || dmg === 'pierce' || dmg === 'crush') ? PHYS_RESIST : raw;
  return enemy.isBoss ? softenForBoss(base) : base;
}

export function isFlying(kind: EnemyKind): boolean {
  return !!KIND_SPECS[kind]?.flying;
}

/** Canı bu oranın altına inen yürüyen canavar topallar */
const LIMP_AT = 0.4;
/** Örs bu kadar tur kızgın kalır */
export const HOT_TURNS = 8;
/** Mıknatısın çekmesi için gereken en az metal yükü ve her fazladan karenin yükü */
export const MAGNET_STEPS = [3, 8, 14];

const LIMP_FAMILIES: ReadonlySet<FamilyId> = new Set<FamilyId>(['beast', 'human', 'undead', 'deep', 'ember']);

export function isLimping(e: Enemy, hp = e.hp): boolean {
  const s = KIND_SPECS[e.kind];
  return hp > 0 && hp <= e.maxHp * LIMP_AT && !e.isBoss && e.mood !== 'rage' && !s.flying && !!s.family && LIMP_FAMILIES.has(s.family) && !((e.shellTurns ?? 0) > 0);
}

/** Bu kadar tur ateşin önünde bekleyen hayvan alışır, yanından geçer */
export const FIRE_NERVE = 7;

/** Hayvanlar ateşten kaçar; güve tersine ona uçar. */
export function dreadsFire(kind: EnemyKind): boolean {
  return KIND_SPECS[kind].family === 'beast' && kind !== 'moon_moth';
}

/** Günlükteki huy cümlesi: tablodan yazılır ki oyundaki davranıştan hiç ayrılmasın. */
export function habitText(kind: EnemyKind): string {
  const s = KIND_SPECS[kind], out: string[] = [];
  if (s.pack) out.push('Sürüsüyle çevreni sarar, birlikte atılır.');
  if (s.temper === 'fear') out.push('Yanında arkadaşı ölünce korkup kaçar.');
  if (s.temper === 'rage') out.push('Yanında arkadaşı ölünce öfkelenir: sert vurur ama kendini korumaz.');
  if (kind === 'moon_moth') out.push('Ateş görünce seni bırakır, ona uçar.');
  else if (dreadsFire(kind)) out.push('Ateşe yaklaşmaz.');
  return out.join(' ');
}

/** "ZAAF 2× -12!" / "DİRENÇ -3" / null (düz vuruş) */
export function affinityText(mult: number, dmg: number): string | null {
  if (mult > 1) return `ZAAF ${String(mult).replace('.', ',')}× -${dmg}!`;
  if (mult < 1) return `DİRENÇ -${dmg}`;
  return null;
}
