import { RoomTypeId, WeaponOilId } from './types';

/**
 * Silah kaplama odaları. Her oyunda dördünden ikisi çıkar (rooms.ts › rollRunRooms), kaplama tek silahta durur.
 * Güç, silahın kendi vuruşundan gelir; kata göre büyümez.
 */
export interface WeaponOilDef {
  id: WeaponOilId;
  roomType: RoomTypeId;
  /** Odadaki nesne */
  basin: string;
  /** Eşya kartındaki kısa ad */
  label: string;
  rule: string;
  color: string;
}

export const WEAPON_OILS: Record<WeaponOilId, WeaponOilDef> = {
  venom: {
    id: 'venom', roomType: 'venom_vat', basin: 'Zehir Kazanı', label: 'Zehir', color: '#9be84e',
    rule: 'Vurduğunu 3 tur zehirler. Ölümsüze, ruha, balçığa ve taştan olana işlemez.',
  },
  ember: {
    id: 'ember', roomType: 'ember_trough', basin: 'Köz Yalağı', label: 'Köz', color: '#ff8a3a',
    rule: 'Ateşe zayıf olanı 3 tur yakar, ötekilere +1 vurur. Sudayken söner.',
  },
  moon: {
    id: 'moon', roomType: 'moon_basin', basin: 'Ay Suyu Havuzu', label: 'Ay Suyu', color: '#bfe0ff',
    rule: 'Ölümsüze ve ruha %35 fazla vurur.',
  },
  blood: {
    id: 'blood', roomType: 'blood_altar', basin: 'Kan Taşı', label: 'Kan Taşı', color: '#ff4d62',
    rule: 'Bu silahla öldürdükçe can verir. Elindeyken azami canın %15 düşer.',
  },
};

export const WEAPON_OIL_IDS = Object.keys(WEAPON_OILS) as WeaponOilId[];
export const OIL_TURNS = 3;
export const VENOM_SHARE = 0.20;
export const EMBER_SHARE = 0.15;
export const MOON_BONUS = 0.35;
export const BLOOD_HEAL_SHARE = 0.08;
export const BLOOD_HP_COST = 0.15;
