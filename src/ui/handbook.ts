/** Kitapçık: oyunun kuralları, her satırda bir resim ve bir cümle. Resimler oyunun kendi çizimleridir. */
import { drawTraitIcon } from '../render/traitfx';
import { CLANS } from '../core/clans';
import { INGREDIENT_ORDER, INGREDIENTS, MEAL_ORDER, mealLines, MEALS } from '../core/cooking';
import { getItemMaterialSpec, MATERIAL_TIERS } from '../core/materials';
import { EnemyKind, ItemQuality, MealId, TrialId, VisualStyleId, WeaponOilId } from '../core/types';
import { drawHeroModular, drawHudIcon, drawItemIcon, drawMonsterCraft, HudIconKind } from '../render/art';
import { drawCoatBasin } from '../render/coatfx';
import { drawFloatIcon, FloatIcon } from '../render/floatfx';
import { drawClanEmblem, drawPlinth } from '../render/clanfx';
import { drawRubble, drawSearchMark } from '../render/escapefx';
import { drawDarkSign, drawFloodSign, drawFloorPlug, drawGreatBrazier, drawWell } from '../render/linkfx';
import { drawCampfire, drawEyeGate, drawFlameGate, drawIronGate, drawLever, drawMirror, drawPlate, drawRuneStone, drawSarcophagus, drawWoodDoor, paintChasm } from '../render/trialfx';
import { drawMoodSigns, LOW_HEAD, makeMoodView, MoodPart, poseMood } from '../render/moodfx';
import { drawWeb } from '../render/lateMonsters';
import { drawGateSign, drawLidRune, drawMemoryAltar, drawSmelter, drawTwinPlate, drawValve } from '../render/biomefx';

type Ctx = CanvasRenderingContext2D;
type Pic = (ctx: Ctx, s: number) => void;
interface Row { pic: Pic; title: string; text: string }
interface Page { id: string; title: string; rows: Row[] }

const item = (v: VisualStyleId, q: ItemQuality = 0): Pic => (c, s) => drawItemIcon(c, v, s, q);
const hud = (k: HudIconKind): Pic => (c, s) => { c.save(); c.translate(s * 0.12, s * 0.12); drawHudIcon(c, k, s * 0.76); c.restore(); };
const sign = (i: FloatIcon): Pic => (c, s) => drawFloatIcon(c, i, s / 2, s / 2, s * 0.62);
const figure = (draw: (c: Ctx) => void): Pic => (c, s) => { c.save(); c.scale(s / 100, s / 100); draw(c); c.restore(); };
const foe = (k: EnemyKind, sleeping = false): Pic => figure((c) => drawMonsterCraft(c, k, 0.4, { sleeping }));
/** Canavarın bir hâli */
const feel = (k: EnemyKind, part: MoodPart): Pic => (c, s) => {
  const v = makeMoodView();
  v.k[part] = 1;
  figure((g) => { g.save(); poseMood(g, v, 0.5, 2, 1, part === 'limp' ? 0.5 : 0); drawMonsterCraft(g, k, 0.4, { facing: 1 }); g.restore(); })(c, s);
  drawMoodSigns(c, v, 0, s * 0.06, s * 0.94, 0.5, 2, 1, LOW_HEAD.has(k));
};
const basin = (o: WeaponOilId): Pic => (c, s) => drawCoatBasin(c, 0, 0, s, o, 1, -1, 0.6);
const hero: Pic = figure((c) => drawHeroModular(c, { head: 'helm_chain', body: 'body_chain', boots: 'boots_chain', weapon: 'runeblade' }, 0.3));
const water: Pic = (c, s) => tile(c, s, '#1f4d74', '#5fb0dc');
const grass: Pic = (c, s) => {
  tile(c, s, '#1d3d2b', '#2c5a3e');
  c.strokeStyle = '#58a873'; c.lineWidth = s * 0.05; c.lineCap = 'round';
  for (let i = 0; i < 7; i++) { const x = s * (0.18 + i * 0.107); c.beginPath(); c.moveTo(x, s * 0.82); c.quadraticCurveTo(x + s * 0.02, s * 0.5, x + s * (i % 2 ? 0.09 : -0.06), s * (0.28 + (i % 3) * 0.07)); c.stroke(); }
};
function tile(c: Ctx, s: number, base: string, lineCol: string): void {
  c.fillStyle = base; c.beginPath(); c.roundRect(s * 0.08, s * 0.08, s * 0.84, s * 0.84, s * 0.08); c.fill();
  c.strokeStyle = lineCol; c.lineWidth = s * 0.045; c.lineCap = 'round';
  if (base === '#1f4d74') for (const [x, y] of [[0.24, 0.34], [0.46, 0.55], [0.22, 0.74]]) { c.beginPath(); c.moveTo(s * x, s * y); c.quadraticCurveTo(s * (x + 0.08), s * (y - 0.08), s * (x + 0.16), s * y); c.quadraticCurveTo(s * (x + 0.24), s * (y + 0.08), s * (x + 0.32), s * y); c.stroke(); }
}

const puddle = (base: string, hi: string): Pic => (c, s) => {
  c.fillStyle = base; c.beginPath(); c.ellipse(s * 0.5, s * 0.56, s * 0.40, s * 0.27, 0, 0, Math.PI * 2); c.ellipse(s * 0.30, s * 0.40, s * 0.17, s * 0.12, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = hi; c.lineWidth = s * 0.04; c.lineCap = 'round';
  c.beginPath(); c.moveTo(s * 0.28, s * 0.52); c.quadraticCurveTo(s * 0.46, s * 0.42, s * 0.68, s * 0.52); c.moveTo(s * 0.40, s * 0.68); c.quadraticCurveTo(s * 0.54, s * 0.62, s * 0.66, s * 0.67); c.stroke();
};
const fog: Pic = (c, s) => {
  for (const [x, y, r, col] of [[0.32, 0.58, 0.20, '#5d6478'], [0.66, 0.60, 0.21, '#5d6478'], [0.48, 0.42, 0.24, '#8d95a9'], [0.50, 0.64, 0.20, '#747b90']] as const) { c.fillStyle = col; c.beginPath(); c.arc(s * x, s * y, s * r, 0, Math.PI * 2); c.fill(); }
};

const gate: Record<TrialId, Pic> = {
  barricade: (c, s) => drawWoodDoor(c, 0, 0, s), flame: (c, s) => drawFlameGate(c, 0, 0, s, 0.5),
  plate: (c, s) => drawPlate(c, 0, 0, s, 0), lever: (c, s) => drawLever(c, 0, 0, s, 0), runes: (c, s) => drawRuneStone(c, 0, 0, s, 1, 1),
  chasm: (c, s) => paintChasm(c, 0, 0, s, { n: false, s: false, w: false, e: false }), eye: (c, s) => drawEyeGate(c, 0, 0, s, 0, 0, 0, 0.3, 0),
  mirror: (c, s) => drawMirror(c, 0, 0, s, 0, true),
  tomb: (c, s) => { drawSarcophagus(c, 0, 0, s, 0); drawLidRune(c, 0, 0, s, 1, 0); }, flood: (c, s) => drawValve(c, 0, 0, s, 0),
  cast: (c, s) => drawSmelter(c, s * 0.12, s * 0.21, s * 0.78, 0.5, 1), well: (c, s) => drawWell(c, 0, 0, s, 0, 0), twin: (c, s) => drawTwinPlate(c, 0, 0, s, true, 1), memory: (c, s) => drawMemoryAltar(c, s * 0.08, s * 0.12, s * 0.86, 0, 1),
};

/** Pişirilmemiş yemek: yalnız gölgesi görünür */
const shade = (p: Pic): Pic => (c, s) => {
  p(c, s);
  c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = '#1d2333'; c.fillRect(0, 0, s, s); c.restore();
};
const camp: Pic = (c, s) => drawCampfire(c, 0, 0, s, 0.5, 1);

const pages = (recipes: readonly MealId[]): Page[] => [
  { id: 'tur', title: 'Tur', rows: [
    { pic: hero, title: 'Sen oynarsın, onlar oynar', text: 'Her adım, vuruş ya da büyü bir turdur. Sen durunca zindan da durur.' },
    { pic: hud('wait'), title: 'Bekle', text: 'Bir turu geçirir. Yakında düşman yoksa canın dolar, varsa sana gelmesini bekleyip ilk vuran sen ol.' },
    { pic: hud('search'), title: 'Ara', text: 'Yakındaki gizli tuzakları ve kapıları ortaya çıkarır.' },
    { pic: hud('speed'), title: 'Hız Adımı', text: 'Shift\'e ya da düğmesine bas: hızının yettiği alan yerde görünür. Bir kareye dokun, düşmanlar tur kazanmadan koş. Her adım bir hız puanıdır.' },
    { pic: item('food_ration'), title: 'Tokluk', text: '30\'un altında can ve mana yenilenmez, 0\'da canın azalır.' },
  ] },
  { id: 'ozellik', title: 'Özellikler', rows: [
    { pic: item('runeblade'), title: 'Güç', text: 'Can ve yük verir. Kılıç, balta, topuz ve yumruğu güçlendirir.' },
    { pic: item('dagger'), title: 'Çeviklik', text: 'Kaçınma ve hız verir. Hançer, mızrak ve yayı güçlendirir, kritik şansını artırır.' },
    { pic: item('staff'), title: 'Zeka', text: 'Büyü gücü, mana ve büyü koruması verir. Asayı güçlendirir.' },
    { pic: item('dagger_kris', 1), title: 'Karma silahlar', text: 'Kıvrık Kris Çeviklik ve Zeka, Ay Hilali Güç ve Zeka, Üç Dişli Zıpkın Güç ve Çeviklik ile güçlenir.' },
    { pic: (c, s) => drawTraitIcon(c, 'ram', s / 2, s / 2, s * 0.8), title: 'Huylar', text: '4, 8, 12 ve 16. seviyede iki huydan birini seçersin. Sayı vermez, oynayışını değiştirir. Seçtiklerin karakter sayfasında durur.' },
    { pic: item('chest'), title: 'Tecrübe', text: 'Yalnız dövüşten gelmez. Sınav çözmek ve gördüğün canavarları fark ettirmeden geride bırakmak da tecrübe verir.' },
    { pic: sign('star'), title: '6 ve 12', text: 'Bir özellik 6 ve 12 olunca yeni bir kural açılır. Karakter sayfasında özelliğe basınca ne olduğu yazar.' },
  ] },
  { id: 'vurus', title: 'Vuruş', rows: [
    { pic: sign('slash'), title: 'Kesme', text: 'Kılıç ve balta keser.' },
    { pic: sign('pierce'), title: 'Delme', text: 'Mızrak, hançer ve yay deler.' },
    { pic: sign('crush'), title: 'Ezme', text: 'Topuz ve yumruk ezer. Her tür bir hasara zayıf, birine dayanıklıdır.' },
    { pic: foe('rat', true), title: 'Sürpriz', text: 'Uyuyan ya da seni görmeyen düşmana ilk vuruş kritiktir.' },
    { pic: water, title: 'Kaygan zemin', text: 'Suda ve buzda duran düşmana her vuruş kritiktir.' },
    { pic: item('axe'), title: 'Fırlat', text: 'Ağır eşya daha sert vurur ama Güç ister. Gücün yetmezse kısa gider ya da hiç kalkmaz.' },
    { pic: item('mace'), title: 'Çarpma', text: 'İttiğin düşman duvara ya da arkasındakine çarparsa hasar alır. Arkasındaki de biraz alır.' },
    { pic: sign('spike'), title: 'Kırmızı uyarı', text: 'Ağır darbe bir sonraki tur iner. Geri çekil.' },
    { pic: foe('merchant'), title: 'Saldırırsan', text: 'Tüccar, usta, elçi ve esir vurulunca düşman olur. Yalnız vurduğun kızar, başka kattaki seni bilmez.' },
  ] },
  { id: 'canavar', title: 'Canavarlar', rows: [
    { pic: hud('bestiary'), title: 'Günlük', text: 'Zaafına vurduğun canavarı tanırsın. Bütün huyu günlüğüne yazılır, ölsen de silinmez.' },
    { pic: sign('star'), title: 'Zayıf', text: 'Zayıf olduğu hasar 1,5 ya da 2 kat iner. Akraba canavarlar çoğu zaman aynı şeye zayıftır.' },
    { pic: sign('armor'), title: 'Dayanıklı', text: 'Dayanıklı olduğu hasar yarıya düşer. Bazısı da hiç işlemez.' },
    { pic: foe('skeleton'), title: 'Basılı tut', text: 'Canavara basılı tutunca kartı açılır: canı, hasarı ve o ana dek denediklerin.' },
    { pic: feel('skeleton', 'limp'), title: 'Topallama', text: 'Canı azalan yürürken aksar. Kaçmak da yetişmek de kolaylaşır. Taş, balçık ve uçanlar aksamaz.' },
    { pic: feel('rat', 'fear'), title: 'Korku', text: 'Kimi canavar arkadaşı ölünce kaçar. Sırtı dönükken vur, ama yolundaki uyuyanları uyandırır.' },
    { pic: feel('cinder_hound', 'rage'), title: 'Öfke', text: 'Kimi de öfkelenir: hızlanır, sert vurur ama kendini korumaz. Kısa sürer.' },
    { pic: feel('cinder_hound', 'stalk'), title: 'Sürü', text: 'Sıçan, tazı ve sancak erleri çevreni sarınca birlikte atılır. Sırtını duvara ver ya da birini erken yakala.' },
    { pic: camp, title: 'Ateş korkusu', text: 'Hayvanlar ateşe yaklaşmaz, tutuşan suya koşar. Uzun beklersen alışırlar. Güve ise ateşe uçar.' },
    { pic: (c, s) => drawWeb(c, 0, 0, s, 3.7, 1, 0.5), title: 'Ağ', text: 'Takılan iki tur yürüyemez, canavar da olsa. Kesen silah yolu açar, ateş bağlı bütün ağı yakar.' },
    { pic: foe('lode_anvil'), title: 'Mıknatıs', text: 'Üstündeki metal ne kadar ağırsa seni o kadar çeker. Oklarını da kapar. Ateşte gücü söner.' },
    { pic: foe('marble_maiden', true), title: 'Bakış', text: 'Mermer Bakire yalnız ona sırtını dönünce kıpırdar. Taşken ezen silah kırar.' },
    { pic: figure((c) => drawMonsterCraft(c, 'skeleton', 0.4, { facing: 1, rare: 'harun' })), title: 'Adı olanlar', text: 'Her bölgede adı duyulmuş biri dolaşır. Canı türdeşleri kadar, huyu bambaşka. Üstünde iyi bir eşya taşır.' },
  ] },
  { id: 'kacis', title: 'Kaçış', rows: [
    { pic: (c, s) => { c.save(); c.translate(s / 2, s * 0.8); c.scale(s / 20, s / 20); drawSearchMark(c, 0, 0, 1, 0); c.restore(); }, title: 'İzini kaybettir', text: 'Gözden kaybolursan seni son gördükleri yerde ararlar. Birkaç tur görünmezsen vazgeçerler.' },
    { pic: grass, title: 'Saklan', text: 'Uzun çimenlerin arasında bekle. 2 kareden uzaktakiler seni göremez.' },
    { pic: item('axe'), title: 'Tıkanmış kapı', text: 'Sürgüsü öbür yandadır, oradan açılır. Beklemek istemezsen baltayla üç vuruşta kır ya da yak. Balta sesi uzağa gider.' },
    { pic: item('key_rusty'), title: 'Kapıyı kilitle', text: 'Her anahtar kapı da kilitler ve kilitte kalır. Kapıya dokununca geri alırsın. Canavar kapıyı kırarsa anahtar da gider.' },
    { pic: (c, s) => drawRubble(c, 0, 0, s, 1, 1, 4), title: 'Sütunu devir', text: 'Yanındaki sütuna dokun, iki kez it. Altında kalan ezilir, moloz yolu kapatır.' },
    { pic: (c, s) => paintChasm(c, 0, 0, s, { n: false, s: false, w: false, e: false }), title: 'Boşluk', text: 'İttiğin düşman alt kata düşer. Ölmezse yaralı hâlde orada bekler. İki kez dokunursan sen de atlarsın, canın yanar.' },
    { pic: item('food_raw_meat'), title: 'Et at', text: 'Hayvanlar ete gider ve yer. Yerken sana sırtları dönüktür.' },
    { pic: item('leather'), title: 'Ses çıkar', text: 'Fırlattığın her şey düştüğü yerde ses yapar. Duyan oraya bakmaya gider.' },
  ] },
  { id: 'klan', title: 'Klanlar', rows: [
    { pic: (c, s) => drawClanEmblem(c, 'warrior', s * 0.14, s * 0.14, s * 0.72), title: 'Yemin', text: 'İlk patrondan sonra iki klan kamp kurar. Birine yemin edersen öteki düşmanın olur. Hiçbirine katılmayabilirsin.' },
    { pic: (c, s) => drawClanEmblem(c, 'mage', s * 0.14, s * 0.14, s * 0.72), title: 'Usul', text: 'Görevi klanın usulünce bitirirsen armağanını kendin seçersin. Yoksa klan seçer.' },
    { pic: (c, s) => drawPlinth(c, 0, 0, s, 'warrior', 0.4, 1, 0), title: 'Üç görev', text: 'İlki armağan, ikincisi kalıcı bir ant, üçüncüsü yanında savaşan bir yoldaş getirir.' },
    { pic: foe('clan_guard'), title: CLANS.warrior.name, text: 'Kalkanı öndeyken az hasar alır. Vurduktan hemen sonra vur ya da ezen silah kullan.' },
    { pic: foe('clan_adept'), title: CLANS.mage.name, text: 'Durduğun kareyi işaretler. Çekilirsen boşa gider.' },
    { pic: foe('clan_shade'), title: CLANS.shadow.name, text: 'Uzakta görünmez, yerdeki hafif halkadan anlarsın. Suda gizlenemez.' },
  ] },
  { id: 'sinav', title: 'Sınavlar', rows: [
    { pic: item('chest'), title: 'Sandıklar', text: 'Her katta iki sandık, hepsi bir sınavın arkasında. Çözümü aynı katta. Merdivene giden yol sınav istemez.' },
    { pic: gate.barricade, title: 'Av Kulübesi', text: 'Av Korusu\'nda. Kapıyı ateş yakar, korudaki balta kırar. Yangın içerideki kâğıda da sıçrar, balta sesi canavar çeker.' },
    { pic: gate.flame, title: 'Sönmez Alev', text: 'Buz ya da su söndürür.' },
    { pic: gate.plate, title: 'Ağırlık Kapısı', text: 'Levhaya ağır bir silah ya da zırh bırak, kapı açık kalsın. Derin katlar daha ağırını ister.' },
    { pic: gate.lever, title: 'Kollu Kapı', text: 'Kolu katın başka bir odasında bul ve çek.' },
    { pic: gate.runes, title: 'Rün Kapısı', text: 'Kitabedeki sırayı bul, dört taşa o sırayla dokun. Yanlış taş canını yakar, her yanlışta daha çok; sesi de canavarları çeker.' },
    { pic: gate.chasm, title: 'Uçurum', text: 'Süzülerek geçilir. Üstünde süzülme biterse alt kata düşersin. İtilen düşman da düşer.' },
    { pic: gate.eye, title: 'Gözcü Kapı', text: 'Göz seni gördükçe kapalı kalır. Dumanla ya da ışıkla gözünü ört.' },
    { pic: gate.mirror, title: 'Ayna Odası', text: 'Dokununca ayna döner. Işığı kapının üstündeki kristale düşür.' },
    { pic: item('potion_teal'), title: 'Başka yollar', text: 'Asit demir kapıyı eritir. Yağmur alevi söndürür. Aklına yatan şey çoğu zaman işler.' },
    { pic: item('key_gold'), title: 'Altın Sandık', text: 'En az Mitril eşya ya da 2. seviye kitap. Anahtarı bir canavarın belinde, bir bekçinin başında ya da bir sınavın arkasında.' },
    { pic: item('chest_diamond'), title: 'Elmas Sandık', text: 'En az Ay Çeliği eşya ya da 3. seviye kitap. Çok nadir, yolu her seferinde başka.' },
    { pic: (c, s) => drawIronGate(c, 0, 0, s, 0.35), title: 'İçeride kalmak', text: 'Her engel içeriden açılır, kapana kısılmazsın.' },
  ] },
  { id: 'bag', title: 'Bağlı Katlar', rows: [
    { pic: gate.well, title: 'Kuyu', text: 'Taşı oluğu boyunca iterek kuyuya düşür. Yerdeki oklar nereden iteceğini gösterir. Önündeki canavarı da sürükler.' },
    { pic: (c, s) => { drawIronGate(c, 0, 0, s); drawGateSign(c, 0, 0, s, 'well', 0, 0); }, title: 'Kuyu Kapısı', text: 'Alt kattadır, levhası kuyunun tam altında. Taşı düşürdüysen kapı açık bekler. Düşürmediysen levhaya ağır bir eşya bırak.' },
    { pic: drawDarkSign, title: 'Karanlık Kat', text: 'Meşaleler sönmüş, az görürsün. Karanlıkta durursan canavarlar da seni zor görür. Işıkta duranı herkes görür.' },
    { pic: (c, s) => drawGreatBrazier(c, s * 0.16, s * 0.28, s * 0.68, 0.5, 1), title: 'Meşale ve Ulu Ocak', text: 'Dokununca yanar, ateş de yakar. Su meşaleyi söndürür. Ulu Ocak bütün katı aydınlatır ve haritaya işler.' },
    { pic: drawFloodSign, title: 'Su Basmış Kat', text: 'Suda duran yakın darbeyi ağır yer; sen de, canavar da. Sen kuru tümsekte dur, o suda kalsın.' },
    { pic: (c, s) => drawFloorPlug(c, 0, 0, s, 0, 0, 0), title: 'Tıkaç', text: 'Çekince katın bütün suyu boşalır, dipte kalan altın keseleri ortaya çıkar.' },
  ] },
  { id: 'bolge', title: 'Bölge Sınavları', rows: [
    { pic: gate.tomb, title: 'Mahzen: Mezar Kapısı', text: 'Kapının üstündeki işareti aklında tut. Lahitlerden aynı işaretli olanın içinde bir kol var. Ötekilerde ganimet de olabilir, iskelet de.' },
    { pic: gate.flood, title: 'Sarnıç: Batık Kapı', text: 'Vana suyu çeker ama suda saklananları da ortaya çıkarır. Suyu dondurursan üstünden sessizce geçersin.' },
    { pic: gate.cast, title: 'Ocaklar: Döküm Kapısı', text: 'Eritme Ocağı\'nda bir metal eşyadan anahtar dök. Ocak ayrıca bir yedek silahı eritip elindekini bir kademe yükseltir, sonra söner.' },
    { pic: gate.twin, title: 'Tapınak: Yansıma Kapısı', text: 'Yansıman sağa sola senin tersine yürür, önü kapalıysa durur. Sütunları kullanıp aranızı aç, iki levhaya birlikte basın.' },
    { pic: gate.memory, title: 'Saray: Anı Kapısı', text: 'Sunağa dokun, gösterdiği yolu ezberle ve aynı sırayla yürü. Yanlış adımda yol silinir, bir yankı uyanır.' },
  ] },
  { id: 'zemin', title: 'Zemin', rows: [
    { pic: grass, title: 'Çimen', text: 'Seni gizler, sesini kısar. Ateş değerse tutuşur.' },
    { pic: water, title: 'Su', text: 'Yanmayı söndürür, seni ıslatır. Adımın daha çok ses çıkarır.' },
    { pic: sign('flame'), title: 'Ateş', text: 'Çimeni ve kapıyı yakar, buzu eritir.' },
    { pic: sign('ice'), title: 'Buz', text: 'Suyu ve kapıyı dondurur. İçinde iki tur kalan donar.' },
    { pic: sign('stone'), title: 'Lav', text: 'Üstüne iki kez su gelirse taşa döner.' },
    { pic: puddle('#1e1926', '#8a78a8'), title: 'Yağ', text: 'Basan kayar ya da düşer. Kıvılcım değerse bütün birikinti tutuşur.' },
    { pic: puddle('#7ea81e', '#dff08a'), title: 'Asit', text: 'Basanın korumasını düşürür.' },
    { pic: fog, title: 'Duman', text: 'İçinden ötesi görünmez. Rüzgâr dağıtır.' },
  ] },
  { id: 'element', title: 'Element', rows: [
    { pic: sign('water'), title: 'Islak', text: 'Islak olan tutuşmaz. Ayazda hemen donar, elektrikten daha çok yanar.' },
    { pic: sign('wind'), title: 'Hava', text: 'Dumanı ve zehri dağıtır, alevi ileri iter. Sudan geçerse suyu serper ve yolundakini ıslatır.' },
    { pic: sign('light'), title: 'Işık', text: 'Buzdan ya da donmuş düşmandan sekip ikinci birine vurur.' },
    { pic: sign('dark'), title: 'Karanlık', text: 'Çevresindeki ateşi boğar. Kanayan ya da zehirli hedeften iki kat can emer.' },
    { pic: sign('swirl'), title: 'Hortum', text: 'Suyun üstünde ıslatır, ateşin üstünde yakar.' },
  ] },
  { id: 'esya', title: 'Yerdeki eşya', rows: [
    { pic: item('scroll_kael'), title: 'Kâğıt yanar', text: 'Ateşteki parşömen ve kitap kül olabilir.' },
    { pic: item('potion_red'), title: 'Şişe çatlar', text: 'Donan iksir kırılabilir, içindeki yere dökülür.' },
    { pic: item('food_raw_meat'), title: 'Yiyecek pişer', text: 'Alevdeki çiğ et ve mantar pişer, ot kül olur.' },
    { pic: sign('wind'), title: 'Savrulma', text: 'Hortum, güçlü rüzgâr ve dalga eşyaları sürükler.' },
  ] },
  { id: 'yemek', title: 'Yemek', rows: [
    { pic: item('food_ration'), title: 'Tokluk', text: '30\'un altında can ve mana yenilenmez, 0\'da canın azalır. Çoğu katta bir tayın vardır.' },
    { pic: camp, title: 'Kamp ateşi', text: 'Her aşamada bir katta yanar, Av Korusu\'nda hep vardır. Alevin ya da lavın yanında da pişirebilirsin.' },
    ...INGREDIENT_ORDER.map((k) => ({ pic: item(INGREDIENTS[k].visual), title: INGREDIENTS[k].name, text: INGREDIENTS[k].from })),
    { pic: sign('star'), title: 'Tek etki', text: 'Yemeğin etkisi 100 tur sürer. Yeni yemek eskisinin yerini alır.' },
    ...MEAL_ORDER.map((id) => (recipes.includes(id)
      ? { pic: item(MEALS[id].visual), title: MEALS[id].name, text: `${MEALS[id].needs.map((n) => INGREDIENTS[n].name).join(' + ')}. ${mealLines(MEALS[id]).join(', ')}.` }
      : { pic: shade(item(MEALS[id].visual)), title: 'Bilinmeyen tarif', text: 'Pişirince burada yazar.' })),
  ] },
  { id: 'buyu', title: 'Büyü', rows: [
    { pic: item('tome_fire'), title: 'Kitap', text: 'Yeterli Zekan varsa okursun, büyüyü kalıcı öğrenirsin.' },
    { pic: sign('mana'), title: 'Mana', text: 'Büyüler ve silah becerileri mana harcar. Tokken yenilenir.' },
    { pic: sign('swirl'), title: 'Yoğunlaşma', text: 'Güçlü büyüler birkaç tur ister. Sersemlersen bozulur.' },
    { pic: sign('star'), title: 'Ustalık', text: 'Bir elementin üç büyüsünü de öğrenince dördüncüsü kendiliğinden açılır. Onun kitabı yoktur.' },
    { pic: foe('skeleton'), title: 'Dostlar', text: 'Yanında savaşan her yaratık mananın bir kısmını tutar.' },
  ] },
  { id: 'beceri', title: 'Beceriler', rows: [
    { pic: item('runeblade', 0), title: 'Savaşçı Usta', text: 'Kayıp kılıcını getirirsen sana silah becerisi öğretir. Ona saldırırsan görev biter, sopasıyla karşılık verir.' },
    { pic: sign('star'), title: 'Her silahın iki becerisi', text: 'Beceri yalnız kendi türündeki silahla çalışır.' },
    { pic: basin('venom'), title: 'Zehir Kazanı', text: 'Vurduğunu zehirler. Etten olmayana işlemez.' },
    { pic: basin('ember'), title: 'Köz Yalağı', text: 'Ateşe zayıf olanı yakar. Suda söner.' },
    { pic: basin('moon'), title: 'Ay Suyu Havuzu', text: 'Ölümsüze ve hayalete daha çok vurur.' },
    { pic: basin('blood'), title: 'Kan Taşı', text: 'Öldürdükçe can verir, azami canını düşürür.' },
  ] },
  { id: 'ekipman', title: 'Ekipman', rows: [
    { pic: item('plate'), title: 'Yük', text: 'Sınırın 6 + Güç × 2. Sınırı aşan eşya takılmaz. Çantadakiler sayılmaz.' },
    { pic: sign('eye'), title: 'Gürültü', text: 'Ağır eşya adımını duyurur. Duvar ve kapalı kapı sesi keser: gürültülü işi kapalı odada yap.' },
    { pic: item('whetstone_fine'), title: 'Bileme ve sağlamlaştırma', text: 'Silahı ve zırhı en fazla +2 yapar.' },
    ...MATERIAL_TIERS.map((q, i) => ({ pic: item('runeblade', q), title: getItemMaterialSpec(undefined, q).name, text: i === 0 ? 'En düşük malzeme.' : `Bronzdan +${i} hasar.` })),
  ] },
];

/** Kitapçığı kurar: üstte bölümler, altta seçili bölümün satırları */
export function renderHandbook(tabs: HTMLElement, body: HTMLElement, recipes: readonly MealId[], active = 'tur'): void {
  const PAGES = pages(recipes);
  tabs.innerHTML = '';
  for (const p of PAGES) {
    const b = document.createElement('button');
    b.className = `hb-tab${p.id === active ? ' on' : ''}`;
    b.textContent = p.title;
    b.addEventListener('click', () => renderHandbook(tabs, body, recipes, p.id));
    tabs.appendChild(b);
  }
  tabs.querySelector<HTMLElement>('.on')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  body.innerHTML = '';
  body.scrollTop = 0;
  const paint = (size: number, draw: Pic): HTMLCanvasElement => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = size * 2;
    draw(cv.getContext('2d')!, size * 2);
    return cv;
  };
  for (const r of PAGES.find((p) => p.id === active)!.rows) {
    const row = document.createElement('div');
    row.className = 'hb-row';
    row.appendChild(paint(56, r.pic));
    const txt = document.createElement('div');
    txt.innerHTML = `<b>${r.title}</b><p>${r.text}</p>`;
    row.appendChild(txt);
    body.appendChild(row);
  }
}
