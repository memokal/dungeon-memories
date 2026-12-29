import type { ClanId, EnemyKind } from './types';

/**
 * KLANLAR — her oyunda üçünden ikisi zindanda. İlk patrondan sonra bölge başlarında kamp kurarlar.
 * Birine yemin edince öteki düşman olur. Üç rütbe, rütbe başına bir görev; görevi klanın usulünce
 * bitiren armağanını kendi seçer.
 */
export interface ClanDef {
  name: string;
  kin: string;
  /** -a / -e ekiyle ("Demir Sancak'a yemin ettin") */
  dative: string;
  color: string;
  light: string;
  dark: string;
  kind: EnemyKind;
  leader: string;
  hunters: [string, string, string];
  /** Elçinin ilk sözü */
  greet: string;
  /** Avcıda ve liderde geçerli usul */
  way: string;
  second: { title: string; text: (depth: number, rival: string) => string; way: string };
  oath: { name: string; text: string };
  friend: string;
}

export const CLAN_IDS: ClanId[] = ['warrior', 'mage', 'shadow'];
export const HOLD_TURNS = 10;
export const HOLD_RANGE = 3;
export const SEAL_TURNS = 60;
export const FREE_CASTS = 3;
export const VEIL_EVERY = 8;

export const CLANS: Record<ClanId, ClanDef> = {
  warrior: {
    name: 'Demir Sancak', kin: 'Savaşçı klanı', dative: "Demir Sancak'a",
    color: '#c2453f', light: '#f2a08a', dark: '#5a1d22', kind: 'clan_guard',
    leader: 'Sancak Beyi Turgan', hunters: ['Avcı Kutay', 'Avcı Demirhan', 'Avcı Varol'],
    greet: 'Biz omuz omuza dururuz. Sancağın altında sana da yer var.',
    way: 'Son vuruşu silahınla indir.',
    second: {
      title: 'Sancağı dik',
      text: (d) => `${d}. katta eski bir kaide var. Sancağımızı ona dik, ${HOLD_TURNS} tur başında dur. Gelen olacak.`,
      way: `Kaideden ${HOLD_RANGE} kareden fazla uzaklaşma.`,
    },
    oath: { name: 'Son Kale', text: 'Seni öldürecek darbe 1 can bırakır. Her katta bir kez.' },
    friend: 'Sancak Eri Boran',
  },
  mage: {
    name: 'Sır Meclisi', kin: 'Büyücü klanı', dative: "Sır Meclisi'ne",
    color: '#7a6be0', light: '#cfc4ff', dark: '#2b2558', kind: 'clan_adept',
    leader: 'Baş Sırdaş Merih', hunters: ['Avcı Elvan', 'Avcı Sırma', 'Avcı Aytun'],
    greet: 'Zindanın bir dili var. Biz okumayı öğretiriz.',
    way: 'Son vuruşu büyüyle ya da alevle indir.',
    second: {
      title: 'Üç mührü uyandır',
      text: (d) => `${d}. katta üç mühür taşı uyuyor. Üçüne de dokun.`,
      way: `İlk taştan sonra ${SEAL_TURNS} tur içinde bitir.`,
    },
    oath: { name: 'Açık Kanal', text: `Her katta ilk ${FREE_CASTS} büyün mana harcamaz.` },
    friend: 'Meclis Büyücüsü Lamia',
  },
  shadow: {
    name: 'Gece Eli', kin: 'Gölge klanı', dative: "Gece Eli'ne",
    color: '#3f9c84', light: '#a5ecd4', dark: '#12302b', kind: 'clan_shade',
    leader: 'Örtülü Usta Karaca', hunters: ['Avcı İsli', 'Avcı Tuna', 'Avcı Sessiz'],
    greet: 'Kimse bizi görmez. Seni ise çoktan gördük.',
    way: 'İlk vuruşu o seni görmeden indir.',
    second: {
      title: 'Kasayı boşalt',
      text: (d, rival) => `${rival} ${d}. katta bir kasa saklıyor. İçindekini al.`,
      way: 'Nöbetçiler seni görmeden al.',
    },
    oath: { name: 'Gölge Adımı', text: `Öldürünce 2 tur görünmez olursun. ${VEIL_EVERY} turda bir işler.` },
    friend: 'Fedai Nehir',
  },
};

export function rollClanPair(): [ClanId, ClanId] {
  const out = [...CLAN_IDS].sort(() => Math.random() - 0.5);
  return [out[0], out[1]];
}
