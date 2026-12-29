/** Canavar günlüğü: üstte seçili canavarın sayfası, altta bölgelere göre portreler. */
import { DamageKind, habitText, KIND_RULES, KIND_SPECS, FAMILIES } from '../core/bestiary';
import { DAMAGE_KINDS, fullAffinity, KIND_LORE, Lore, LORE_REGIONS, SHIFTING } from '../core/lore';
import { RARES } from '../core/rares';
import { EnemyKind, RareId } from '../core/types';
import { drawMonsterCraft } from '../render/art';
import { drawFloatIcon, FloatIcon } from '../render/floatfx';
import { makeLateView } from '../render/lateMonsters';

export const DAMAGE_ICON: Record<DamageKind, FloatIcon> = {
  slash: 'slash', pierce: 'pierce', crush: 'crush', fire: 'flame', water: 'water', earth: 'stone', air: 'wind', electric: 'bolt', light: 'light', dark: 'dark', poison: 'poison',
};
const DAMAGE_NAME: Record<DamageKind, string> = {
  slash: 'Kesme', pierce: 'Delme', crush: 'Ezme', fire: 'Ateş', water: 'Su', earth: 'Toprak', air: 'Hava', electric: 'Elektrik', light: 'Işık', dark: 'Karanlık', poison: 'Zehir',
};
const ALL = LORE_REGIONS.flatMap((r) => r.kinds);

/** Portre; shade: yalnız gölgesi */
export function portrait(kind: EnemyKind, px: number, shade = false, rare?: RareId): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const c = cv.getContext('2d')!;
  c.save();
  c.scale(px / 100, px / 100);
  if (rare === 'dipsiz') { c.translate(50, 90); c.scale(1.2, 1.2); c.translate(-50, -90); }
  drawMonsterCraft(c, kind, 0.4, { facing: 1, rare, belly: rare === 'dipsiz' ? ['ring_atk', 'helm'] : undefined, late: { ...makeLateView(), bald: rare === 'kel_riza' } });
  c.restore();
  if (shade) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#222a3e'; c.fillRect(0, 0, px, px); }
  return cv;
}

export function damageIcon(d: DamageKind, px: number): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  cv.width = cv.height = px;
  drawFloatIcon(cv.getContext('2d')!, DAMAGE_ICON[d], px / 2, px / 2, px * 0.9);
  return cv;
}

export function weakTo(kind: EnemyKind): DamageKind[] {
  if (SHIFTING.has(kind)) return [];
  const aff = fullAffinity(kind);
  return DAMAGE_KINDS.filter((d) => (aff[d] ?? 1) > 1).sort((a, b) => (aff[b] ?? 1) - (aff[a] ?? 1));
}

export function loreProgress(lore: Lore): string {
  return `${ALL.filter((k) => lore.known.includes(k)).length}/${ALL.length} tanındı`;
}

function page(box: HTMLElement, lore: Lore, kind: EnemyKind | null, hiddenRegion: boolean): void {
  box.innerHTML = '';
  box.scrollTop = 0;
  if (!kind) {
    box.innerHTML = '<p class="bs-empty">Bir canavarla karşılaşınca yüzü, zaafına vurunca bütün huyu buraya yazılır. Ölsen de silinmez.</p>';
    return;
  }
  const info = KIND_LORE[kind]!, met = lore.met.includes(kind), known = lore.known.includes(kind);
  const head = document.createElement('div');
  head.className = 'bs-head';
  if (!hiddenRegion) head.appendChild(portrait(kind, 144, !met));
  const kills = lore.kills[kind] ?? 0;
  const txt = document.createElement('div');
  txt.innerHTML = `<h3>${met ? info.name : 'Bilinmiyor'}</h3><span>${met ? `${FAMILIES[KIND_SPECS[kind].family!].name}${kills ? ` · ${kills} kez yendin` : ''}` : 'Henüz karşılaşmadın'}</span>`;
  head.appendChild(txt);
  box.appendChild(head);
  if (!met) return;
  const aff = known && !SHIFTING.has(kind) ? fullAffinity(kind) : lore.tried[kind] ?? {};
  for (const [label, cls, test] of [['Zayıf', 'weak', (v: number) => v > 1], ['Dayanıklı', 'resist', (v: number) => v > 0 && v < 1], ['İşlemez', 'immune', (v: number) => v === 0]] as const) {
    const list = DAMAGE_KINDS.filter((d) => aff[d] !== undefined && test(aff[d]!)).sort((a, b) => (aff[b] ?? 1) - (aff[a] ?? 1));
    if (!list.length) continue;
    const row = document.createElement('div');
    row.className = `bs-aff ${cls}`;
    row.innerHTML = `<b>${label}</b><div></div>`;
    for (const d of list) {
      const chip = document.createElement('span');
      chip.appendChild(damageIcon(d, 36));
      chip.append((aff[d] ?? 1) >= 2 ? `${DAMAGE_NAME[d]} ×2` : DAMAGE_NAME[d]);
      row.lastElementChild!.appendChild(chip);
    }
    box.appendChild(row);
  }
  const rule = KIND_RULES[kind];
  const lines = [rule ? rule.slice(rule.indexOf(':') + 2) : '', known ? info.text : 'Zaafını bilmiyorsun. Farklı silah ve büyüler dene.', known ? habitText(kind) : ''];
  for (const l of lines) if (l) { const p = document.createElement('p'); p.textContent = l[0].toLocaleUpperCase('tr') + l.slice(1); box.appendChild(p); }
}

function rarePage(box: HTMLElement, lore: Lore, id: RareId): void {
  const r = RARES[id], met = lore.rares[id] !== undefined, kills = lore.rares[id] ?? 0;
  box.innerHTML = '';
  box.scrollTop = 0;
  const head = document.createElement('div'), txt = document.createElement('div');
  head.className = 'bs-head';
  txt.innerHTML = `<h3>${met ? `${r.name}, ${r.title}` : 'Adı var, yüzü yok'}</h3><span>${met ? `${KIND_LORE[r.kind]!.name}${kills ? ` · ${kills} kez yendin` : ''}` : 'Henüz karşılaşmadın'}</span>`;
  head.append(portrait(r.kind, 144, !met, id), txt);
  box.appendChild(head);
  const p = document.createElement('p');
  p.textContent = met ? r.rule : 'Bu bölgede adı olan biri dolaşıyor. Bir koşuda en çok bir kez çıkar.';
  box.appendChild(p);
}

export function renderBestiary(detail: HTMLElement, grid: HTMLElement, lore: Lore, pick?: EnemyKind): void {
  const start = pick ?? lore.fresh[lore.fresh.length - 1] ?? lore.known[lore.known.length - 1] ?? lore.met[lore.met.length - 1] ?? null;
  const fresh = new Set(lore.fresh);
  grid.innerHTML = '';
  const show = (kind: EnemyKind | null, hidden: boolean, btn?: HTMLElement) => {
    page(detail, lore, kind, hidden);
    grid.querySelector('.on')?.classList.remove('on');
    btn?.classList.add('on');
  };
  show(start, false);
  for (const r of LORE_REGIONS) {
    const hidden = !r.kinds.some((k) => lore.met.includes(k));
    const h = document.createElement('h3');
    h.textContent = hidden ? 'Bilinmeyen yer' : r.title;
    const n = document.createElement('span');
    n.textContent = hidden ? '' : `${r.kinds.filter((k) => lore.known.includes(k)).length}/${r.kinds.length}`;
    h.appendChild(n);
    const box = document.createElement('div');
    box.className = 'bs-grid';
    for (const k of r.kinds) {
      const met = lore.met.includes(k), known = lore.known.includes(k);
      const b = document.createElement('button');
      b.className = `bs-cell${known ? ' known' : met ? ' met' : ''}${fresh.has(k) ? ' fresh' : ''}`;
      b.setAttribute('aria-label', met ? KIND_LORE[k]!.name : 'Bilinmiyor');
      if (hidden) b.textContent = '?'; else b.appendChild(portrait(k, 104, !met));
      b.addEventListener('click', () => show(k, hidden, b));
      if (k === start) b.classList.add('on');
      box.appendChild(b);
    }
    if (r.rare && !hidden) {
      const id = r.rare, met = lore.rares[id] !== undefined, b = document.createElement('button');
      b.className = `bs-cell${lore.rares[id] ? ' known' : met ? ' met' : ''}`;
      b.setAttribute('aria-label', met ? RARES[id].name : 'Bilinmiyor');
      b.appendChild(portrait(RARES[id].kind, 104, !met, id));
      b.addEventListener('click', () => { rarePage(detail, lore, id); grid.querySelector('.on')?.classList.remove('on'); b.classList.add('on'); });
      box.appendChild(b);
    }
    grid.append(h, box);
  }
  grid.scrollTop = 0;
  const on = grid.querySelector<HTMLElement>('.on');
  if (on) grid.scrollTop = Math.max(0, on.offsetTop - grid.offsetTop - 60);
}
