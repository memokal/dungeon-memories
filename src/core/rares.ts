import type { BiomeId } from './biomes';
import type { EnemyKind, RareId } from './types';

/** Adı olan nadir düşmanlar: canı ve hasarı türüyle aynı, huyu başka. Bir koşuda her biri en çok bir kez çıkar. */
export interface RareSpec {
  kind: EnemyKind;
  name: string;
  title: string;
  rule: string;
}

export const RARES: Record<RareId, RareSpec> = {
  harun: { kind: 'skeleton', name: 'Harun', title: 'İki Kez Ölen', rule: 'İlk ölümünde kafatası yuvarlanıp kaçar. Dört tur içinde ezmezsen kemikleri yeniden toplanır.' },
  dipsiz: { kind: 'slime', name: 'Dipsiz', title: 'Doymayan', rule: 'Yerdeki eşyaya koşup yutar, çiğnerken seni görmez. Ölünce karnındakilerin hepsini geri verir.' },
  kel_riza: { kind: 'bellows_man', name: 'Kel Rıza', title: 'Miğfer Uçuran', rule: 'Soluğu miğferini, miğferin yoksa zırhını üstünden uçurur. Şişkinken del.' },
  suskun: { kind: 'moon_monk', name: 'Suskun Derviş', title: 'Sesi Alan', rule: 'İki kare çevresinde büyü yapılmaz ama ses de çıkmaz. Uyuyanlar seni duymaz.' },
  dun: { kind: 'memory_echo', name: 'Dün', title: 'Geri Dönen', rule: 'Canı azalınca bir kez üç tur öncesine döner ve seni de götürür: yerin, canın ve manan o ana döner.' },
};

export const RARE_OF_BIOME: Record<BiomeId, RareId> = { crypt: 'harun', cistern: 'dipsiz', ember: 'kel_riza', moon: 'suskun', palace: 'dun' };
/** Biomun 1-4. katlarında çıkma ihtimali (bölge başına yaklaşık %60; mahzende 3. kattan başlar, ~%40) */
export const RARE_CHANCE = [0.14, 0.20, 0.22, 0.26];
/** Kafatasının yuvarlandığı tur ve kalkarken aldığı can payı */
export const SKULL_TURNS = 4, SKULL_BACK = 0.6;
export const HUSH_RADIUS = 2;
