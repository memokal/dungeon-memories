/** Karakter sayfası: üstte kahraman ve kaynaklar, altında özellikler ve savaş değerleri. */
import type { AdjustableStatKey, Item, MagicElement } from '../core/types';
import type { GameEngine } from '../core/game';
import { MILESTONES } from '../core/milestones';
import { TRAIT_IDS, TRAIT_LEVELS, TRAITS, traitsDue } from '../core/traits';

const ELEMENTS: Array<[MagicElement, string, string, AdjustableStatKey]> = [
  ['fire', 'Ateş', '#ff784f', 'resistFire'], ['water', 'Su', '#4dc8ff', 'resistWater'], ['earth', 'Toprak', '#c99c5b', 'resistEarth'],
  ['air', 'Hava', '#9bf5d8', 'resistAir'], ['electric', 'Elektrik', '#5ee6ff', 'resistElectric'], ['light', 'Aydınlık', '#ffe787', 'resistLight'], ['dark', 'Karanlık', '#b678ff', 'resistDark'],
];

/** Yük çubuğunda her parçanın kendi dilimi olur; tonlar yan yana ayırt edilir */
const LOAD_TONES = ['#d4ae62', '#a8874a', '#e2c98e', '#8d7038', '#c39a4e', '#9c8656', '#ead9ad'];

export interface StatsSheetContext {
  engine: GameEngine;
  sandbox: boolean;
  dmgLabel: string;
  equipped: Item[];
}

export function equippedLoad(items: Item[]): Array<{ name: string; weight: number }> {
  return items.filter((i) => (i.weight ?? 0) > 0).map((i) => ({ name: i.name, weight: i.weight! })).sort((a, b) => b.weight - a.weight);
}

export function renderStatsHtml(c: StatsSheetContext): string {
  const { engine, sandbox } = c;
  const h = engine.state.hero, st = engine.getHeroStats();
  const sealed = engine.getTotalSealedMana(), maxMp = engine.getEffectiveMaxMp();
  const load = equippedLoad(c.equipped);
  const cap = Math.max(st.maxWeight, st.weight);
  const pct = (v: number) => (v < 0 ? `-%${-v}` : `%${v}`);

  const btn = (key: AdjustableStatKey, d: number) => (sandbox ? `<button class="st-btn ${d < 0 ? 'minus' : 'plus'} sm" data-adj="${key}" data-delta="${d}">${d < 0 ? '−' : '+'}</button>` : '');
  const bar = (cls: string, name: string, val: number, max: number, tt: string, note = '') => `
    <div class="cs-bar ${cls}" data-tt="${tt}">
      <i style="width:${Math.round(Math.min(1, val / Math.max(1, max)) * 100)}%"></i>
      <span>${name}</span><b>${val}/${max}${note}</b>
    </div>`;
  const tile = (name: string, val: string, tt: string, cls = '') => `
    <div class="cs-tile ${cls}" data-tt="${tt}"><b>${val}</b><span>${name}</span></div>`;

  const attr = (key: 'str' | 'agi' | 'int', name: string, total: number, base: number, gives: string) => `
    <div class="cs-attr" data-tt="${key}">
      <span class="cs-attr-name">${name}</span>
      <b>${total}</b>
      <small>${total > base ? `${base} + ${total - base} eşya` : gives}</small>
      <span class="cs-marks">${MILESTONES[key].map((m) => `<i class="${total >= m.at ? 'on' : ''}">${m.at}</i>`).join('')}</span>
      ${sandbox ? `<div class="cs-step">${btn(key, -1)}${btn(key, 1)}</div>`
        : h.statPoints > 0 ? `<button class="cs-add" data-alloc="${key}">Artır</button>` : ''}
    </div>`;

  const row = (name: string, val: string, key: AdjustableStatKey, step: number, tt: string, note = '', cls = '') => `
    <div class="cs-row ${cls}" data-tt="${tt}">
      <span>${name}${note ? `<small>${note}</small>` : ''}</span>
      ${btn(key, -step)}<b>${val}</b>${btn(key, step)}
    </div>`;
  const group = (title: string, rows: string[]) => `<section class="cs-group"><h3>${title}</h3>${rows.join('')}</section>`;

  const extras: string[] = [];
  if (st.lifesteal > 0) extras.push(`Her vuruşta +${st.lifesteal} can`);
  if (st.manaOnHit > 0) extras.push(`Her vuruşta +${st.manaOnHit} mana`);
  if (st.pushPct > 0) extras.push(`Vuruş %${st.pushPct} ihtimalle iter`);
  if (st.waterSplashLevel > 0) extras.push(`Vuruş ${st.waterSplashLevel * 2 - 1}×${st.waterSplashLevel * 2 - 1} kareyi ıslatır`);
  if (st.armorPenPct > 0) extras.push(`Zırhın %${st.armorPenPct} kadarını deler`);
  if (st.magicPenPct > 0) extras.push(`Büyü korumasını %${st.magicPenPct} kırar`);
  if (st.luckDropPct > 0) extras.push(`Eşya düşme şansı +%${st.luckDropPct}`);
  if (st.spellMpDiscount > 0) extras.push(`Büyüler ${st.spellMpDiscount} mana ucuz`);
  for (const [el, name] of ELEMENTS) if (st.elementDmgBonus[el] > 0) extras.push(`${name} hasarı +%${st.elementDmgBonus[el]}`);

  const own = h.traits ?? [], due = traitsDue(h.level, own.length);

  let off = 0;
  const slices = load.map((l, i) => { const s = `<i style="left:${(off / cap) * 100}%;width:${(l.weight / cap) * 100}%;background:${LOAD_TONES[i % LOAD_TONES.length]}"></i>`; off += l.weight; return s; }).join('');
  const notches = `background-size:${100 / cap}% 100%`;

  return `
  <div class="cs-top">
    <div class="cs-figure"><canvas id="statsHeroCanvas" width="200" height="200"></canvas></div>
    <div class="cs-vitals">
      ${bar('xp', `Seviye ${h.level}`, h.xp, h.nextXp, 'level')}
      ${bar('hp', h.golemForm ? 'Golem canı' : 'Can', h.hp, h.maxHp, 'hp')}
      ${bar('mp', 'Mana', h.mp, maxMp, 'mp', sealed > 0 ? ` <small>${sealed} mühürlü</small>` : '')}
      ${bar(`fd${h.hunger < 30 ? ' low' : ''}`, 'Tokluk', Math.round(h.hunger), h.maxHunger, 'hunger')}
    </div>
  </div>

  <div class="cs-tiles">
    ${tile('Hız', st.encumbered ? 'Kapalı' : `${h.speed}/${h.maxSpeed}`, 'speed', st.encumbered ? 'bad' : '')}
    ${tile('Yük', `${st.weight}/${st.maxWeight}`, 'weight', st.encumbered ? 'bad' : st.weight === st.maxWeight ? 'full' : '')}
    ${tile('Çanta', `${engine.getUnequippedInventory().length}/${h.bagCapacity}`, 'bag')}
    ${tile('Altın', `${h.gold}`, 'gold')}
  </div>
  <div class="cs-load${st.encumbered ? ' bad' : ''}" data-tt="weight">
    <div class="cs-beam">${slices}<em style="${notches}"></em></div>
    <small>${st.encumbered ? `Sınırı ${st.overweight} aştın` : load.length === 0 ? 'Üstünde ağırlık yok' : `${st.maxWeight - st.weight} yük daha takabilirsin`}</small>
  </div>

  ${!sandbox && h.statPoints > 0 ? `<div class="cs-points"><b>${h.statPoints}</b> özellik puanın var. Neyi artıracağını seç</div>` : ''}
  <div class="cs-attrs">
    ${attr('str', 'Güç', st.str, h.str, '+5 can, +2 yük')}
    ${attr('agi', 'Çeviklik', st.agi, h.agi, '+%3 kaçınma, 3 puanda +1 hız')}
    ${attr('int', 'Zeka', st.int, h.int, '+%8 büyü, +5 mana')}
  </div>

  <section class="cs-group"><h3>Huylar</h3><div class="cs-traits">${sandbox
    ? TRAIT_IDS.map((id) => `<button class="cs-trait ${own.includes(id) ? 'on' : 'off'}" data-traittoggle="${id}"><canvas width="64" height="64" data-traiticon="${id}"></canvas>${TRAITS[id].name}</button>`).join('')
    : TRAIT_LEVELS.map((lv, i) => own[i] ? `<button class="cs-trait on" data-trait="${own[i]}"><canvas width="64" height="64" data-traiticon="${own[i]}"></canvas>${TRAITS[own[i]].name}</button>`
      : i < own.length + due ? '<button class="cs-trait pick" data-traitpick>Seç</button>' : `<div class="cs-trait next"><b>${lv}</b>seviyede</div>`).join('')}</div></section>

  ${group('Saldırı', [
    row('Hasar', `${st.minDmg}-${st.maxDmg}`, 'dmg', 1, 'dmg', c.dmgLabel),
    row('Kritik şansı', pct(st.critChance), 'critChance', 5, 'crit'),
    row('Kritik hasarı', `+%${st.critDmgPct}`, 'critDmgPct', 10, 'crit'),
    row('Büyü gücü', pct(st.magicPowerPct), 'magicPowerPct', 5, 'mag', '', st.magicPowerPct < 0 ? 'bad' : ''),
  ])}
  ${group('Savunma', [
    row('Koruma', `${st.prot}`, 'prot', 1, 'def'),
    row('Kaçınma', pct(st.evade), 'evade', 5, 'evade'),
    row('Büyü koruması', pct(st.protection), 'protection', 5, 'prot'),
  ])}
  ${group('Keşif', [
    row('Gürültü', `${st.noiseRange} kare`, 'noise', 1, 'noise'),
    row('Görüş', `${st.sight} kare`, 'sight', 1, 'sight'),
  ])}
  ${extras.length ? `<section class="cs-group"><h3>Eşyalarından gelen</h3><ul class="cs-extras">${extras.map((x) => `<li>${x}</li>`).join('')}</ul></section>` : ''}

  <section class="cs-group"><h3>Element direnci</h3>
    <div class="cs-elems">${ELEMENTS.map(([el, name, color, key]) => {
      const v = st[key as 'resistFire'];
      return `<div class="cs-elem${v ? ' on' : ''}" data-tt="el_${el}"><i style="background:${color}"></i><b>${pct(v)}</b><span>${name}</span>${sandbox ? `<div class="cs-step">${btn(key, -10)}${btn(key, 10)}</div>` : ''}</div>`;
    }).join('')}</div>
  </section>

  ${sandbox ? `${group('Test ayarları', [
    row('Tokluk', `${Math.round(h.hunger)}`, 'hunger', 10, 'hunger'), row('Can', `${h.hp}`, 'hp', 5, 'hp'), row('Azami can', `${h.maxHp}`, 'maxHp', 5, 'hp'),
    row('Mana', `${h.mp}`, 'mp', 5, 'mp'), row('Azami mana', `${h.maxMp}`, 'maxMp', 5, 'mp'),
    row('Hız', `${h.speed}`, 'speed', 1, 'speed'), row('Azami hız', `${h.maxSpeed}`, 'maxSpeed', 1, 'speed'),
    row('Yük sınırı', `${st.maxWeight}`, 'maxWeight', 2, 'weight'), row('Seviye', `${h.level}`, 'level', 1, 'level'), row('Altın', `${h.gold}`, 'gold', 100, 'gold'),
  ])}
  <div class="stat-quick-row"><button class="ibtn primary" id="btnStatFullRestore">Tam yenile</button><button class="ibtn danger" id="btnStatResetAll">Sıfırla</button></div>` : ''}`;
}
