/**
 * DENGE: zorluğun ayar düğmeleri tek yerde. Sayılar akıllı otomatik oyuncuyla kat kat ölçülerek seçildi.
 * İlke: can şişirilmez. Zorluk vuruşun sertliğinden ve kaç düşmanın aynı anda geldiğinden doğar.
 */
import type { GameDifficulty } from './types';

export interface DifficultySpec {
  label: string;
  note: string;
  /** Düşman vuruşunun çarpanı */
  hit: number;
  /** Kattaki düşman payı */
  foes: number;
  /** Yeni düşmanın gelme aralığının çarpanı */
  respawn: number;
}

export const DIFFICULTY: Record<GameDifficulty, DifficultySpec> = {
  easy: { label: 'Kolay', note: 'Hafif vururlar', hit: 0.7, foes: 0.8, respawn: 1.6 },
  normal: { label: 'Normal', note: 'Dengeli', hit: 1, foes: 1, respawn: 1 },
  hard: { label: 'Zor', note: 'Sert vururlar, sık gelirler', hit: 1.25, foes: 1.15, respawn: 0.75 },
};

/** Beklenen her turda gelen can: azami canla büyür, derin katta dinlenmek bitmek bilmesin diye */
export const restHeal = (maxHp: number): number => 1 + Math.floor(maxHp / 45);

/** Can İksiri: en az 16, büyüdükçe azami canın payı */
export const potionHeal = (maxHp: number): number => Math.max(16, Math.round(maxHp * 0.35));

/** Tüccarın Can İksiri: üç tane, her alışta biraz daha pahalı. Derinde biriken altına iş verir. */
export const HEAL_STOCK = 3;
export const healPrice = (depth: number): number => 45 + depth * 8;
export const HEAL_RAISE = 1.5;

/** Duvarın ya da kapalı kapının ardından gelen ses bu kadar kısalır */
export const WALL_MUFFLE = 0.6;

/** Rün Kapısı'nda yanlış taş: azami canın payı. İlki beşte bir, her yanlışta onda bir artar. */
export const runeShock = (missed: number): number => 0.2 + 0.1 * missed;

/** Sarnıç Avcısı zıpkınını attıktan sonra bu kadar tur toplar: sıyrılan kaçabilsin */
export const HOOK_REST = 5;

/** Kat boşaldıkça gelen yeni düşman: bu sayının altına inmeden gelmez */
export const respawnCap = (first: boolean, step: number): number => (first ? 3 : 3 + Math.ceil(step / 2));
export const respawnEvery = (first: boolean, step: number): number => (first ? 45 : 44 - step * 2);
