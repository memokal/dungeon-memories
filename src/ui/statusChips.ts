/** Sol üstteki durum şeritleri: üstünde ne yazar, dokununca ne anlatır. */
import type { GameEngine } from '../core/game';
import type { MagicElement } from '../core/types';
import { MEAL_BUFF_TEXT, MEALS } from '../core/cooking';
import { CLANS, HOLD_RANGE, SEAL_TURNS } from '../core/clans';
import { WEAPON_SKILL_CATALOG } from '../core/weaponSkills';
import { TRAITS, traitsDue } from '../core/traits';

export interface StatusChip { id: string; cls: string; label: string; title: string; body: string }

const BLADE_NAME: Record<MagicElement, string> = { fire: 'Alevli', water: 'Islak', earth: 'Taşlı', air: 'Rüzgârlı', electric: 'Yıldırımlı', light: 'Işıklı', dark: 'Karanlık' };
const BLADE_TEXT: Record<MagicElement, string> = {
  fire: 'Sıradaki vuruşun düşmanı tutuşturur', water: 'Sıradaki vuruşun düşmanı ıslatır, ıslaksa dondurur', earth: 'Sıradaki vuruşun düşmanın zırhını çatlatır',
  air: 'Sıradaki vuruşun düşmanı geri iter', electric: 'Sıradaki vuruşun düşmanı sersemletir', light: 'Sıradaki vuruşun düşmanın gözünü kamaştırır', dark: 'Sıradaki vuruşun düşmanın canını sana çeker',
};

export function getStatusChips(engine: GameEngine): StatusChip[] {
  const h = engine.state.hero;
  const st = engine.getHeroStats();
  const out: StatusChip[] = [];
  const add = (on: unknown, id: string, cls: string, label: string, title: string, body: string) => {
    if (on) out.push({ id, cls, label, title, body });
  };
  const left = (n: number) => `<strong>${n} tur</strong> kaldı.`;

  add(engine.getGameMode() === 'dungeon' && traitsDue(h.level, h.traits?.length ?? 0) > 0, 'trait', 'light', 'Huyunu seç', 'Huyunu seç', '');
  if (h.casting) add(1, 'cast', 'light', `Yoğunlaşma ${h.casting.turnsRemaining}T`, 'Yoğunlaşma', `Büyün hazırlanıyor, ${left(h.casting.turnsRemaining)}<br>Bitince kendiliğinden çıkar. Bu sürede başka bir şey yapamazsın.`);
  if (h.weaponChannel) add(1, 'whirl', 'buff', `Kasırga ${h.weaponChannel.turnsRemaining}T`, 'Kasırga Dönüşü', `Dönerken yanındaki herkese vurursun, ${left(h.weaponChannel.turnsRemaining)}<br>Yalnız yürüyebilirsin.`);
  if (h.guard) {
    const sk = WEAPON_SKILL_CATALOG[h.guard.skillId];
    add(1, 'guard', 'buff', `${sk.name} ${h.guard.turnsRemaining}T`, sk.name, `${sk.desc}<br><strong>Bekle</strong> tuşu duruşu korur, yürümek bozar.`);
  }
  const cl = engine.state.clans, task = cl?.sworn ? cl.task : undefined;
  if (cl?.sworn && task) {
    const o = engine.getClanOffer(cl.sworn)!, here = task.depth === engine.state.floor.depth;
    add(1, 'clan', here ? 'light' : 'buff', !here ? `Görev ${task.depth}. katta` : task.hold ? `Sancak ${task.hold}T` : task.rank === 2 && cl.sworn === 'mage' ? `Mühür ${task.lit ?? 0}/3` : 'Görev burada', o.title,
      `${o.text}<br><strong>Usulü:</strong> ${o.way}${task.hold ? `<br>Kaideye ${HOLD_RANGE} kareden yakın dur.` : task.timer !== undefined && task.proper ? `<br><strong>${Math.max(0, SEAL_TURNS - task.timer)} tur</strong> kaldı.` : ''}`);
  }
  add((cl?.freeCasts ?? 0) > 0, 'open', 'light', `Bedava büyü ${cl?.freeCasts}`, CLANS.mage.oath.name, `Bu katta <strong>${cl?.freeCasts}</strong> büyün daha mana harcamaz.`);
  const free = h.freeSpellTurns ?? 0, lock = h.spellLockTurns ?? 0, elec = h.electricWeaponTurns ?? 0;
  add(free > 0, 'free', 'light', `Bedava büyü ${free}T`, 'Taşma', `Sıradaki büyün mana harcamaz, ${left(free)}<br>Kullanınca 2 tur büyü yapamazsın.`);
  add(lock > 0, 'lock', 'burn', `Büyü yok ${lock}T`, 'Büyü kapalı', `Asan soğuyor, ${left(lock)}<br>O zamana dek büyü yapamazsın.`);
  if (h.meal) add(1, 'meal', 'buff', `${MEALS[h.meal.id].name} ${h.meal.turns}T`, MEALS[h.meal.id].name, `${MEAL_BUFF_TEXT[MEALS[h.meal.id].buff!]}, ${left(h.meal.turns)}<br>Etkili başka bir yemek yersen onunki yerine geçer.`);
  if (h.golemForm) add(1, 'golem', 'buff', `Golem ${h.golemForm.turnsRemaining}T`, 'Golem Formu', `7 Koruma, en az 8 Güç ve ezen yumruk, ${left(h.golemForm.turnsRemaining)}<br>Can çubuğu taş bedenin canıdır. Biterse kendi canına dönersin.`);
  add(elec > 0, 'elec', 'light', `Elektrikli silah ${elec}T`, 'Elektrikli silah', `Her vuruş 1-5 elektrik hasarı ekler, ${left(elec)}`);
  if (h.bladeCharge) add(1, 'blade', 'light', `${BLADE_NAME[h.bladeCharge.element]} silah ${h.bladeCharge.turns}T`, TRAITS.spellblade.name, `${BLADE_TEXT[h.bladeCharge.element]}, ${left(h.bladeCharge.turns)}<br>İlk vuruşta boşalır.`);
  const ember = h.emberWalk ?? 0, wall = h.windWall ?? 0;
  add(ember > 0, 'ember', ember <= 2 ? 'burn' : 'light', `Köz ${ember}T`, 'Köz Yürüyüşü', `Ateş ve lav sana işlemez, geçtiğin yer yanar, ${left(ember)}<br>Bitmeden lavdan çık.`);
  add(wall > 0, 'wall', 'light', `Rüzgâr ${wall}T`, 'Rüzgâr Kalkanı', `Oklar ve büyüler atana döner, dibine gelen savrulur, ${left(wall)}`);
  add(engine.isHeroInLightZone(), 'holy', 'light', 'Kutsal ışık', 'Kutsal ışık', 'Işığın içinde durduğun sürece her vuruş 2-4 aydınlık hasarı ekler. Çıkınca biter.');
  const allies = engine.state.enemies.filter((e) => e.hp > 0 && engine.isHeroAlly(e)).length;
  add(allies > 0, 'ally', 'buff', `Dost ${allies}`, 'Dostların', `Yanında savaşan <strong>${allies}</strong> dost var.${engine.state.enemies.some((e) => e.hp > 0 && engine.isHeroAlly(e) && (e.sealedMana ?? 0) > 0) ? ' Büyüyle bağladıkların mananın bir kısmını mühürler.' : ''}`);
  add(h.invisibleTurns > 0, 'hide', 'cloak', `Görünmez ${h.invisibleTurns}T`, 'Görünmezlik', `Düşmanlar seni görmez, ${left(h.invisibleTurns)}<br>Vurunca biter ve ilk vuruş kritik olur.`);
  add(h.hidden, 'grass', 'cloak', 'Saklandın', 'Saklandın', 'Çimenlerin arasındasın. Beklediğin sürece 2 kareden uzaktaki düşmanlar seni göremez.<br>Yürümek ya da vurmak yerini belli eder.');
  const seekers = engine.state.enemies.filter((e) => e.hp > 0 && (e.searchTurns ?? 0) > 0 && Math.hypot(e.x - h.x, e.y - h.y) <= 12);
  add(seekers.length > 0, 'seek', 'heavy', 'Aranıyorsun', 'Aranıyorsun', `<strong>${seekers.length}</strong> düşman izini kaybetti ve seni son gördüğü yerin çevresinde arıyor.<br>${Math.max(0, ...seekers.map((e) => e.searchTurns ?? 0))} tur görünmezsen vazgeçerler. Önce vurursan sürpriz sayılır.`);
  const rule = engine.floorRule();
  add(rule === 'dark', 'dark', 'cloak', 'Karanlık Kat', 'Karanlık Kat', 'Meşaleler sönmüş. Karanlıkta durduğun sürece düşmanlar seni ancak dibindeyken görür.<br>Dokunduğun meşale yanar. <strong>Ulu Ocak</strong> bütün katı aydınlatır.');
  add(rule === 'flood', 'flood', 'chill', 'Su Basmış Kat', 'Su Basmış Kat', 'Suda duran yakın darbeyi ağır yer; sen de, düşman da. Kuru tümsekte dövüş.<br><strong>Tıkacı</strong> çekersen katın suyu boşalır.');
  add(h.lanternBoostTurns > 0, 'lamp', 'light', `Fener ${h.lanternBoostTurns}T`, 'Parlak fener', `3 kare daha uzağı görürsün, ${left(h.lanternBoostTurns)}`);
  add((h.spellReflectTurns ?? 0) > 0, 'mirror', 'light', `Ay Aynası ${h.spellReflectTurns}T`, 'Ay Aynası', `Sana atılan ilk büyü sahibine döner, ${left(h.spellReflectTurns ?? 0)}`);
  add((h.anvilHeartTurns ?? 0) > 0, 'anvil', 'buff', `Örs Kalbi ${h.anvilHeartTurns}T`, 'Örs Kalbi', `+6 Koruma, vuruşların ezer, ${left(h.anvilHeartTurns ?? 0)}<br>Bu sürede yürüyemezsin.`);
  const air = (h.floatTurns ?? 0) - 1, wet = h.wetTurns ?? 0, acid = h.acidTurns ?? 0;
  add(air > 0, 'float', air <= 3 ? 'burn' : 'light', `Süzülüyor ${air}T`, 'Süzülüyorsun', `Ayakların yere değmiyor, ${left(air)}<br>Uçurumu, tuzağı, suyu, yağı ve lavı aşarsın. Uçurumun üstünde biterse alt kata düşersin.`);
  add(wet > 0, 'wet', 'chill', 'Islak', 'Islaksın', 'Tutuşmazsın. Ama ayaz seni hemen dondurur ve elektrik %25 fazla vurur.<br>Sudan ve yağmurdan çıkınca birkaç turda kurursun.');
  add(acid > 0, 'acid', 'root', `Aşındı ${acid}T`, 'Zırhın aşındı', `Asit zırhını yedi: -3 Koruma, ${left(acid)}`);
  add(h.burnTurns > 0, 'burn', 'burn', `Yanıyor ${h.burnTurns}T`, 'Yanıyorsun', `Her tur 2-4 ateş hasarı alırsın, ${left(h.burnTurns)}<br>Ateşten çık. Suya girince hemen söner.`);
  add(h.frozenTurns > 0, 'ice', 'frozen', `Dondu ${h.frozenTurns}T`, 'Donmuşsun', `Kıpırdayamazsın, ${left(h.frozenTurns)}<br>Darbe alırsan buz kırılır: 2-4 hasar yersin ama serbest kalırsın.`);
  add(h.frozenTurns <= 0 && h.chillTurns > 0, 'chill', 'chill', 'Üşüyor', 'Üşüyorsun', 'Ayazın içindesin. Bu tur çıkmazsan 5-8 tur donarsın.');
  add(h.bleedTurns > 0, 'bleed', 'bleed', `Kanama ${h.bleedTurns}T`, 'Kanıyorsun', `Her tur 1 can kaybedersin, ${left(h.bleedTurns)}<br>Can İksiri kanamayı keser.`);
  add((h.confusedTurns ?? 0) > 0, 'daze', 'confuse', `Şaşkın ${h.confusedTurns}T`, 'Yönünü şaşırdın', `Attığın adım rastgele bir yöne gider, ${left(h.confusedTurns ?? 0)}<br>Yanındaki düşmana vurmak etkilenmez.`);
  add((h.stunTurns ?? 0) > 0, 'stun', 'stun', `Sersem ${h.stunTurns}T`, 'Sersemledin', `Hiçbir şey yapamazsın, ${left(h.stunTurns ?? 0)}`);
  add((h.rootTurns ?? 0) > 0, 'root', 'root', `Ayağın tutulu ${h.rootTurns}T`, 'Ayağın tutulu', `Yürüyemezsin ama vurabilir ve büyü yapabilirsin, ${left(h.rootTurns ?? 0)}`);
  const seal = h.bloodCurseStacks ?? 0;
  add(seal > 0, 'seal', 'curse', `Kan Mührü ${seal}`, 'Kan Mührü', `Azami canından <strong>${seal * 10}</strong> eksildi. Karşılığında +%${seal * 10} kritik şansı ve +%${seal * 10} kritik hasarı.<br>Lanet Kaldırma Parşömeni bozar.`);
  add(st.encumbered, 'load', 'heavy', `${st.loadTier === 2 ? 'Çok ağır' : 'Ağır'} ${st.weight}/${st.maxWeight}`, st.loadTier === 2 ? 'Yükün çok ağır' : 'Yükün ağır',
    `Taşıyabildiğinden <strong>${st.overweight}</strong> fazla yükün var.<br>Hız Adımı kapalı, her 3 adımda düşmanlar bir tur kazanır, büyüler +2 mana ister ve büyü gücün %${st.overweight * 10} düşer.${st.loadTier === 2 ? '<br>2. seviye ve üstü büyü ile silah becerisi yapamazsın.' : ''}<br>Ağır bir parçayı çıkar ya da Güç artır.`);
  add(h.hunger <= 0, 'starve', 'hungry', 'Çok aç', 'Açlıktan ölüyorsun', 'Can ve mana yenilenmez, üstüne birkaç turda bir can kaybedersin. Aç kaldıkça hızlanır.<br>Bir şey ye.');
  add(h.hunger > 0 && h.hunger < 30, 'hungry', 'hungry', 'Aç', 'Acıktın', `Tokluğun <strong>${Math.round(h.hunger)}/${h.maxHunger}</strong>. 30'un üstüne çıkana dek can ve mana yenilenmez.<br>Bir şey ye.`);
  return out;
}
