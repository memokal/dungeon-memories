/** Pişirme: üç malzeme, her karışımda her birinden en çok bir tane, toplam yedi yemek. */
import { Item, MealId, VisualStyleId } from './types';

export type IngredientId = 'meat' | 'mushroom' | 'herb';
export type MealBuffId = 'edge' | 'hide' | 'mana' | 'quiet';

/** Yemeğin etkisi bu kadar tur sürer; aynı anda tek etki olur. */
export const MEAL_LAST = 100;

export const INGREDIENTS: Record<IngredientId, { name: string; visual: VisualStyleId; from: string }> = {
  meat: { name: 'Et', visual: 'food_raw_meat', from: 'Geyikten her zaman, sıçan, tazı ve yengeçten bazen çıkar.' },
  mushroom: { name: 'Mantar', visual: 'food_mushroom', from: 'Loş köşelerde biter, Spor Kesesinden de düşer.' },
  herb: { name: 'Şifalı ot', visual: 'food_herb', from: 'Uzun çimenlerin arasında yürürken bulunur. Yanan çimende kalmaz.' },
};
export const INGREDIENT_ORDER: IngredientId[] = ['meat', 'mushroom', 'herb'];

export interface MealSpec {
  id: MealId;
  name: string;
  visual: VisualStyleId;
  needs: IngredientId[];
  food: number;
  heal: number;
  mana?: number;
  buff?: MealBuffId;
  /** Kanamayı ve asidi geçirir */
  cure?: boolean;
}

export const MEALS: Record<MealId, MealSpec> = {
  roast: { id: 'roast', name: 'Pişmiş Et', visual: 'food_cooked_meat', needs: ['meat'], food: 75, heal: 8 },
  ember_mushroom: { id: 'ember_mushroom', name: 'Köz Mantarı', visual: 'food_ember_mushroom', needs: ['mushroom'], food: 30, heal: 0, buff: 'quiet' },
  brew: { id: 'brew', name: 'Ot Demlemesi', visual: 'food_brew', needs: ['herb'], food: 5, heal: 10, cure: true },
  stew: { id: 'stew', name: 'Avcı Yahnisi', visual: 'food_stew', needs: ['meat', 'mushroom'], food: 80, heal: 8, buff: 'edge' },
  herb_roast: { id: 'herb_roast', name: 'Otlu Kızartma', visual: 'food_herb_roast', needs: ['meat', 'herb'], food: 80, heal: 8, buff: 'hide' },
  soup: { id: 'soup', name: 'Mantar Çorbası', visual: 'food_soup', needs: ['mushroom', 'herb'], food: 40, heal: 0, buff: 'mana' },
  feast: { id: 'feast', name: 'Avcı Ziyafeti', visual: 'food_feast', needs: ['meat', 'mushroom', 'herb'], food: 100, heal: 25, mana: 10 },
};
export const MEAL_ORDER: MealId[] = ['roast', 'ember_mushroom', 'brew', 'stew', 'herb_roast', 'soup', 'feast'];

export const MEAL_BUFF_TEXT: Record<MealBuffId, string> = {
  edge: 'Vuruşların +1 hasar',
  hide: '+1 Koruma',
  mana: 'Manan iki kat hızlı yenilenir',
  quiet: 'Adımın 2 kare daha az duyulur',
};

/** Yemeğin yaptığı her şey, kısa satırlar hâlinde */
export function mealLines(m: MealSpec): string[] {
  const out = [`+${m.food} Tokluk`];
  if (m.heal) out.push(`+${m.heal} Can`);
  if (m.mana) out.push(`+${m.mana} Mana`);
  if (m.cure) out.push('Kanamayı ve asidi geçirir');
  if (m.buff) out.push(`${MEAL_BUFF_TEXT[m.buff]}, ${MEAL_LAST} tur`);
  return out;
}

export function ingredientOf(it: Pick<Item, 'kind' | 'visual'>): IngredientId | undefined {
  return it.kind === 'food' ? INGREDIENT_ORDER.find((k) => INGREDIENTS[k].visual === it.visual) : undefined;
}

export function mealOf(it: Pick<Item, 'kind' | 'visual'>): MealSpec | undefined {
  return it.kind === 'food' ? MEAL_ORDER.map((id) => MEALS[id]).find((m) => m.visual === it.visual) : undefined;
}

/** Bu malzemelerden hangi yemek çıkar? */
export function mealFrom(parts: readonly IngredientId[]): MealSpec | undefined {
  const set = new Set(parts);
  return MEAL_ORDER.map((id) => MEALS[id]).find((m) => m.needs.length === set.size && m.needs.every((n) => set.has(n)));
}
