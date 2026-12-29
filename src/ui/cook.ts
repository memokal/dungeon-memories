/** Pişirme penceresi: üç malzeme, altında ne çıkacağı, en altta tarifler. */
import type { GameEngine } from '../core/game';
import { IngredientId, INGREDIENT_ORDER, INGREDIENTS, MEAL_ORDER, mealFrom, mealLines, MEALS } from '../core/cooking';
import { VisualStyleId } from '../core/types';
import { drawItemIcon } from '../render/art';

export function foodIcon(v: VisualStyleId, px: number, shade = false): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const c = cv.getContext('2d')!;
  drawItemIcon(c, v, px);
  if (shade) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#2a3248'; c.fillRect(0, 0, px, px); }
  return cv;
}

export function renderCook(root: HTMLElement, engine: GameEngine, chosen: Set<IngredientId>, onCook: () => void): void {
  const have = engine.getIngredients(), known = engine.lore.recipes;
  for (const k of [...chosen]) if (!have[k]) chosen.delete(k);
  root.innerHTML = '';
  const again = () => renderCook(root, engine, chosen, onCook);

  const row = document.createElement('div');
  row.className = 'ck-row';
  for (const k of INGREDIENT_ORDER) {
    const b = document.createElement('button');
    b.className = `ck-in${chosen.has(k) ? ' on' : ''}`;
    b.disabled = !have[k];
    b.appendChild(foodIcon(INGREDIENTS[k].visual, 96));
    b.insertAdjacentHTML('beforeend', `<b>${INGREDIENTS[k].name}</b><span>${have[k] ? `${have[k]} tane` : 'yok'}</span>`);
    b.addEventListener('click', () => { if (chosen.has(k)) chosen.delete(k); else chosen.add(k); again(); });
    row.appendChild(b);
  }
  root.appendChild(row);

  const meal = mealFrom([...chosen]);
  const out = document.createElement('div');
  out.className = 'ck-out';
  if (!meal) {
    out.innerHTML = `<p>${INGREDIENT_ORDER.some((k) => have[k]) ? 'Bir ya da birkaç malzeme seç.' : 'Pişirecek bir şeyin yok. Et, mantar ya da ot bul.'}</p>`;
  } else {
    const sure = known.includes(meal.id);
    out.appendChild(foodIcon(meal.visual, 112, !sure));
    const t = document.createElement('div');
    t.innerHTML = `<b>${sure ? meal.name : 'Yeni bir karışım'}</b>${sure ? mealLines(meal).map((l) => `<span>${l}</span>`).join('') : '<span>Pişirince tarifi öğrenirsin.</span>'}`;
    out.appendChild(t);
  }
  root.appendChild(out);

  const go = document.createElement('button');
  go.className = 'menu-btn';
  go.textContent = 'Pişir';
  go.disabled = !meal;
  go.addEventListener('click', onCook);
  root.appendChild(go);

  const list = document.createElement('div');
  list.className = 'ck-recipes';
  list.innerHTML = `<h3>Tarifler<span>${known.length}/${MEAL_ORDER.length}</span></h3>`;
  const strip = document.createElement('div');
  for (const id of MEAL_ORDER) {
    const m = MEALS[id], sure = known.includes(id);
    const b = document.createElement('button');
    b.appendChild(foodIcon(m.visual, 72, !sure));
    b.disabled = !sure || m.needs.some((n) => !have[n]);
    b.className = sure ? 'sure' : '';
    b.setAttribute('aria-label', sure ? m.name : 'Bilinmeyen tarif');
    b.addEventListener('click', () => { chosen.clear(); for (const n of m.needs) chosen.add(n); again(); });
    strip.appendChild(b);
  }
  list.appendChild(strip);
  root.appendChild(list);
}
