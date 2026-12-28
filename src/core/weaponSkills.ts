import { VisualStyleId, WeaponClassId, WeaponSkillId } from './types';

export interface WeaponSkillDef {
  weaponClass: WeaponClassId;
  classLabel: string;
  name: string;
  desc: string;
  range: number;
  cooldown: number;
  mpCost: number;
  /** Hedef seçilmez, kahraman kendi üstünde kullanır */
  self?: boolean;
}

/** Usta'nın öğrettiği silah sanatları: her sınıfa en az iki tane. Sıra, Usta penceresindeki sıradır. */
export const WEAPON_SKILL_CATALOG: Record<WeaponSkillId, WeaponSkillDef> = {
  sword_whirlwind: {
    weaponClass: 'sword', classLabel: 'Kılıç', name: 'Kasırga Dönüşü', range: 1, cooldown: 6, mpCost: 3, self: true,
    desc: '3 tur döner; bu sürede yalnız yürüyebilirsin. Her tur çevrendeki herkese normal hasar +1 vurur.',
  },
  sword_parry: {
    weaponClass: 'sword', classLabel: 'Kılıç', name: 'Karşılama', range: 1, cooldown: 3, mpCost: 1, self: true,
    desc: 'Bir tur kılıcını kaldırıp bekler. Yakından gelen ilk darbeyi savuşturur, normal hasar +2 ile karşılık verir.',
  },
  spear_overhead: {
    weaponClass: 'spear', classLabel: 'Mızrak', name: 'Uzun Tepe Darbesi', range: 3, cooldown: 4, mpCost: 2,
    desc: '3 kare öteye atılıp mızrağı kafasına indirir; normal hasar +2.',
  },
  spear_brace: {
    weaponClass: 'spear', classLabel: 'Mızrak', name: 'Siper', range: 1, cooldown: 4, mpCost: 1, self: true,
    desc: 'Mızrağı yere dayayıp 3 tura kadar bekler. Yanına ilk sokulan düşman durur ve normal hasar +2 yer. Beklemekten başka bir şey yaparsan bozulur.',
  },
  fist_concussive: {
    weaponClass: 'fist', classLabel: 'Yumruk', name: 'Sarsıcı Darbe', range: 1, cooldown: 4, mpCost: 2,
    desc: 'Rakibi 1 kare iter, %10 ihtimalle 2 tur şaşırtır; normal hasar +1. Öldürürse bedeni geriye uçurur.',
  },
  fist_flurry: {
    weaponClass: 'fist', classLabel: 'Yumruk', name: 'Seri Yumruk', range: 1, cooldown: 4, mpCost: 2,
    desc: 'Üç yumruk: hasarın %40, %60 ve %80\'i. Zırh her yumruğu ayrı keser, silahının kaplaması her yumrukta işler.',
  },
  axe_cleave_bleed: {
    weaponClass: 'axe', classLabel: 'Balta', name: 'Derin Yarık', range: 1, cooldown: 4, mpCost: 2,
    desc: 'Normal hasar +2 vurur ve 3 tur kanatır.',
  },
  axe_split: {
    weaponClass: 'axe', classLabel: 'Balta', name: 'Odun Yarma', range: 1, cooldown: 4, mpCost: 2,
    desc: 'Zırhı hiç saymaz, kabuğu kırar; normal hasar +1. Kapalı ya da sürgülü kapıyı da parçalar, ama çok gürültü çıkarır.',
  },
  dagger_shadow_leap: {
    weaponClass: 'dagger', classLabel: 'Bıçak', name: 'Gölge Sıçrayışı', range: 3, cooldown: 5, mpCost: 3,
    desc: '3 kareye kadar uzaktaki rakibin arkasına geçip saplar; normal hasar +1, kritik şansı +%30.',
  },
  dagger_throw: {
    weaponClass: 'dagger', classLabel: 'Bıçak', name: 'Bıçak Fırlatma', range: 3, cooldown: 3, mpCost: 1,
    desc: 'Elindeki bıçağı fırlatır; uyuyana ve seni görmeyene kritik vurur. Bıçak yere düşer, üstüne basınca eline döner.',
  },
  mace_sunder: {
    weaponClass: 'mace', classLabel: 'Topuz', name: 'Kalkan Ezme', range: 1, cooldown: 4, mpCost: 2,
    desc: 'Rakibin korumasını 3 tur için 3 düşürür, sonra normal hasar +1 vurur.',
  },
  mace_quake: {
    weaponClass: 'mace', classLabel: 'Topuz', name: 'Yer Sarsma', range: 1, cooldown: 6, mpCost: 3,
    desc: 'Topuzu yere indirir. Önündeki 3 karedekiler hasarın %60\'ını yer ve 2 tur sersemler. Uçanlar sersemlemez.',
  },
  bow_pin: {
    weaponClass: 'bow', classLabel: 'Yay', name: 'Çivileme', range: 4, cooldown: 5, mpCost: 2,
    desc: 'Oku ayağına saplar: normal hasar, hedef 2 tur yürüyemez. Yanındakine yine vurabilir.',
  },
  bow_volley: {
    weaponClass: 'bow', classLabel: 'Yay', name: 'Yaylım', range: 4, cooldown: 6, mpCost: 3,
    desc: 'Hedefe ve iki yanındaki karelere birer ok atar; her ok hasarın %75\'ini verir.',
  },
  staff_drain: {
    weaponClass: 'staff', classLabel: 'Asa', name: 'Mana Darbesi', range: 1, cooldown: 4, mpCost: 0,
    desc: 'Asayla vurur; normal hasar +1 ve 3 Mana geri alırsın.',
  },
  staff_overflow: {
    weaponClass: 'staff', classLabel: 'Asa', name: 'Taşma', range: 1, cooldown: 14, mpCost: 0, self: true,
    desc: '6 tur içindeki ilk büyün Mana istemez. O büyüden sonra 2 tur büyü yapamazsın.',
  },
};

export const WEAPON_SKILL_IDS = Object.keys(WEAPON_SKILL_CATALOG) as WeaponSkillId[];
export const FLURRY_POWER = [0.4, 0.6, 0.8];
export const SUNDER_PROT = 3;
export const OVERFLOW_TURNS = 6;
export const OVERFLOW_LOCK = 2;

const CLASS_BY_VISUAL: Partial<Record<VisualStyleId, WeaponClassId>> = {
  runeblade: 'sword', greatsword: 'sword', sword_curved: 'sword', sword_special: 'sword',
  spear: 'spear', trident: 'spear', halberd: 'spear', dragon_lance: 'spear',
  fist_knuckle: 'fist', fist_claw: 'fist', fist_cestus: 'fist', fist_titan: 'fist',
  axe: 'axe', cleaver_axe: 'axe', battleaxe_double: 'axe', executioner_axe: 'axe',
  dagger: 'dagger', dagger_stiletto: 'dagger', dagger_assassin: 'dagger', dagger_kris: 'dagger',
  mace: 'mace', spiked_maul: 'mace', flail: 'mace', warhammer: 'mace',
  bow: 'bow', bone_bow: 'bow', longbow: 'bow', crossbow: 'bow',
  staff: 'staff', staff_rune: 'staff', staff_astral: 'staff',
};

export function getWeaponClassFromVisual(visual?: VisualStyleId): WeaponClassId | null {
  return (visual && CLASS_BY_VISUAL[visual]) || null;
}

const RING: Array<[number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

/** Bakılan yöndeki kare ve çemberde iki komşusu */
export function frontArc(dx: number, dy: number): Array<[number, number]> {
  const i = RING.findIndex(([x, y]) => x === Math.sign(dx) && y === Math.sign(dy));
  return i < 0 ? [] : [RING[(i + 7) % 8], RING[i], RING[(i + 1) % 8]];
}

/** Atış yönüne dik komşu: yaylımın yan okları buraya gider */
export function sideStep(dx: number, dy: number): [number, number] {
  const len = Math.hypot(dx, dy) || 1;
  const r = (v: number) => (Math.abs(v) < 0.38 ? 0 : Math.sign(v));
  return [r(-dy / len), r(dx / len)];
}
