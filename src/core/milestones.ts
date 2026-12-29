/** Özellik eşikleri: bir özellik 6 ve 12 olunca yeni bir kural açılır. Eşyadan gelen puan da sayılır. */
export type StatKey = 'str' | 'agi' | 'int';
export type MilestoneId = 'steady' | 'overflow' | 'backstab' | 'counter' | 'swift_mind' | 'soul_tide';

export interface Milestone {
  id: MilestoneId;
  at: number;
  name: string;
  text: string;
}

export const STAT_NAMES: Record<StatKey, string> = { str: 'Güç', agi: 'Çeviklik', int: 'Zeka' };

export const MILESTONES: Record<StatKey, readonly Milestone[]> = {
  str: [
    { id: 'steady', at: 6, name: 'Sarsılmaz', text: 'Seni çekemez, tutamaz, sersemletemezler. Sütunu tek itişte devirirsin.' },
    { id: 'overflow', at: 12, name: 'Taşan Güç', text: 'Öldüren vuruşun artan hasarı yanındaki başka bir düşmana geçer.' },
  ],
  agi: [
    { id: 'backstab', at: 6, name: 'Sırttan Vuruş', text: 'Seni görmeyen düşmana vuruşun yarı yarıya daha sert iner.' },
    { id: 'counter', at: 12, name: 'Karşı Hamle', text: 'Kaçındığın saldırıdan sonraki 3 tur içinde ilk vuruşun kritik olur.' },
  ],
  int: [
    { id: 'swift_mind', at: 6, name: 'Hızlı Zihin', text: 'Yoğunlaşma isteyen büyüler 1 tur erken çıkar.' },
    { id: 'soul_tide', at: 12, name: 'Ruh Gelgiti', text: 'Büyüyle ya da yanarak ölen her düşman 4 mana verir.' },
  ],
};

export function hasMilestone(st: Record<StatKey, number>, id: MilestoneId): boolean {
  for (const k of ['str', 'agi', 'int'] as const) {
    const m = MILESTONES[k].find((q) => q.id === id);
    if (m) return st[k] >= m.at;
  }
  return false;
}
