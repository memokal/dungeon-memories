/** Seviye huyları: 4, 8, 12 ve 16. seviyede iki huydan biri seçilir. Sayı vermezler, oynayışı değiştirirler. */
export type TraitId =
  | 'ram' | 'brace' | 'harvest' | 'quickhands'
  | 'wallwalk' | 'fade' | 'trapfoot' | 'hushkill'
  | 'rekindle' | 'spellblade' | 'bloodcast' | 'keen';
export type TraitFamily = 'war' | 'stealth' | 'magic' | 'sense';

export interface Trait {
  name: string;
  family: TraitFamily;
  text: string;
}

export const TRAIT_LEVELS = [4, 8, 12, 16] as const;

export const TRAITS: Record<TraitId, Trait> = {
  ram: { name: 'Koçbaşı', family: 'war', text: 'İki kare düz koşup vurursan düşman iki kare geri uçar. Bir şeye çarparsa sersemler.' },
  brace: { name: 'Sağlam Duruş', family: 'war', text: 'Beklediğin turda yakın darbeler yarım iner ve seni yerinden oynatamaz.' },
  harvest: { name: 'Son Nefes', family: 'war', text: 'Yendiğin düşmanın yerinde son nefesi kalır. 3 tur içinde üstüne basarsan biraz iyileşirsin.' },
  quickhands: { name: 'El Çabukluğu', family: 'war', text: 'Silah değiştirmek tur harcamaz.' },
  wallwalk: { name: 'Duvar Dibi', family: 'stealth', text: 'Duvara bitişik yürürken adımların duyulmaz.' },
  fade: { name: 'İz Silen', family: 'stealth', text: 'Gözden kaybolunca düşman seni aramaz, sırtını döner.' },
  trapfoot: { name: 'Tuzak Dili', family: 'stealth', text: 'Yerdeki tuzakları yaklaşınca görürsün. Sana işlemezler ama düşmana hâlâ kuruludurlar.' },
  hushkill: { name: 'Sessiz Son', family: 'stealth', text: 'Seni görmeyen düşmanı öldürünce arkadaşları fark etmez, sen de bir tur görünmezsin.' },
  rekindle: { name: 'Yeniden Tutuş', family: 'magic', text: 'Öldüren büyünün manasının yarısı geri gelir ve büyün hemen yeniden hazır olur.' },
  spellblade: { name: 'Büyülü Çelik', family: 'magic', text: 'Büyüden sonraki ilk vuruşun o büyünün elementini taşır.' },
  bloodcast: { name: 'Kan Bedeli', family: 'magic', text: 'Yetmeyen manayı canınla ödersin.' },
  keen: { name: 'Keskin Kulak', family: 'sense', text: 'Duvar ardında yürüyen düşmanı altı kareden duyarsın.' },
};

export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

/** Son Nefes kaç tur bekler, azami canın ne kadarını verir */
export const BREATH_TURNS = 3;
export const BREATH_HEAL = 0.08;
/** Büyülü Çelik kaç tur dayanır */
export const BLADE_TURNS = 5;
export const KEEN_RANGE = 6;
/** Sınav çözmenin tecrübesi */
export const trialXp = (depth: number): number => Math.round(18 + depth * 2.2);
/** Fark edilmeden geride bırakılan canavarın verdiği tecrübe payı */
export const SLIP_SHARE = 0.5;

/** Geçilen eşiklerden kaçının huyu daha seçilmedi */
export function traitsDue(level: number, chosen: number): number {
  return Math.max(0, TRAIT_LEVELS.filter((l) => level >= l).length - chosen);
}

/** İlki kahramanın gidişine uyar, ikincisi başka bir yol açar. Önce hiç gösterilmemişler gelir. */
export function rollTraitOffer(own: readonly TraitId[], shown: readonly TraitId[], caster: boolean, lead: TraitFamily): TraitId[] {
  const open = TRAIT_IDS.filter((id) => !own.includes(id) && (caster || TRAITS[id].family !== 'magic'));
  const pick = (ok: (id: TraitId) => boolean): TraitId | undefined => {
    const all = open.filter(ok), fresh = all.filter((id) => !shown.includes(id)), from = fresh.length ? fresh : all;
    return from[Math.floor(Math.random() * from.length)];
  };
  const first = pick((id) => TRAITS[id].family === lead && !shown.includes(id)) ?? pick(() => true);
  if (!first) return [];
  const second = pick((id) => TRAITS[id].family !== TRAITS[first].family) ?? pick((id) => id !== first);
  return second ? [first, second] : [first];
}
