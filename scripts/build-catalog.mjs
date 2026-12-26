import fs from 'node:fs';
import esbuild from 'esbuild';

const artBundle = esbuild.buildSync({
  entryPoints: ['src/render/art.ts'],
  bundle: true,
  format: 'iife',
  globalName: 'DMArt',
  write: false,
}).outputFiles[0].text;

const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Dungeon Memories — Eşya &amp; Canavar Görsel Kataloğu</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: radial-gradient(circle at 50% 0%, #161b29 0%, #07090f 75%);
    color: #eef3fc;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    padding: 26px 18px 64px;
  }
  .wrap { max-width: 1180px; margin: 0 auto; }
  header { text-align: center; margin-bottom: 24px; }
  .eyebrow { font-size: 11px; font-weight: 800; letter-spacing: 0.2em; color: #cfa85c; text-transform: uppercase; margin-bottom: 6px; }
  h1 { font-family: Georgia, serif; font-size: 28px; color: #f2dfb3; margin-bottom: 8px; }
  header p { font-size: 13.5px; color: #9aa7c4; max-width: 720px; margin: 0 auto; }

  .sec-title {
    font-family: Georgia, serif;
    font-size: 18px;
    color: #f2dfb3;
    letter-spacing: 0.04em;
    margin: 28px 0 12px;
    padding-bottom: 7px;
    border-bottom: 1.5px solid rgba(168, 134, 75, 0.45);
    display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 6px;
  }
  .sec-title small { font-family: -apple-system, sans-serif; font-size: 11.5px; color: #8c9ab8; font-weight: 700; }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
    gap: 14px;
  }
  .grid.monsters {
    grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  }

  /* Double-Beveled Stone & Brass Card */
  .card {
    --fo: #8a7043; --fi: #cfa85c; --fg: #0c0f16;
    position: relative;
    border: 2px solid var(--fo);
    background-origin: border-box;
    background-clip: border-box;
    background-image:
      linear-gradient(135deg, transparent 7.7px, var(--fo) 7.7px, var(--fo) 9.8px, var(--fg) 9.8px, var(--fg) 12.2px, var(--fi) 12.2px, var(--fi) 13.4px, transparent 13.4px),
      linear-gradient(225deg, transparent 7.7px, var(--fo) 7.7px, var(--fo) 9.8px, var(--fg) 9.8px, var(--fg) 12.2px, var(--fi) 12.2px, var(--fi) 13.4px, transparent 13.4px),
      linear-gradient(315deg, transparent 7.7px, var(--fo) 7.7px, var(--fo) 9.8px, var(--fg) 9.8px, var(--fg) 12.2px, var(--fi) 12.2px, var(--fi) 13.4px, transparent 13.4px),
      linear-gradient(45deg,  transparent 7.7px, var(--fo) 7.7px, var(--fo) 9.8px, var(--fg) 9.8px, var(--fg) 12.2px, var(--fi) 12.2px, var(--fi) 13.4px, transparent 13.4px),
      linear-gradient(180deg, #1b1f2c 0%, #10131c 100%);
    clip-path: polygon(11px 0, calc(100% - 11px) 0, 100% 11px, 100% calc(100% - 11px), calc(100% - 11px) 100%, 11px 100%, 0 calc(100% - 11px), 0 11px);
    box-shadow: inset 0 0 0 2.5px var(--fg);
    padding: 13px;
    display: flex; flex-direction: column; gap: 9px;
  }
  .card::before {
    content: "";
    position: absolute; inset: 2.5px;
    border: 1px solid rgba(207, 168, 92, 0.42);
    clip-path: polygon(8.5px 0, calc(100% - 8.5px) 0, 100% 8.5px, 100% calc(100% - 8.5px), calc(100% - 8.5px) 100%, 8.5px 100%, 0 calc(100% - 8.5px), 0 8.5px);
    pointer-events: none;
  }

  .card-top { display: flex; align-items: center; gap: 11px; }
  .art-box {
    width: 62px; height: 62px; flex-shrink: 0;
    background: radial-gradient(circle at 50% 45%, #1f2638 0%, #0b0e16 85%);
    border: 1.5px solid #4d566e;
    border-radius: 3px;
    display: flex; align-items: center; justify-content: center;
  }
  .art-box.big { width: 88px; height: 88px; }
  .art-box canvas { display: block; }

  .c-name { font-family: Georgia, serif; font-size: 14px; font-weight: 900; color: #f2dfb3; }
  .c-sub { font-size: 10.5px; color: #96a4c2; font-weight: 700; margin-top: 2px; }
  .c-badge {
    display: inline-block; margin-top: 4px;
    font-size: 9.5px; font-weight: 800; padding: 2px 6px;
    border-radius: 2px; background: #0d111c; border: 1px solid #3f4b69; color: #7ef4ff;
  }
  .c-badge.gold { border-color: #c99d4a; color: #ffe08a; }
  .c-badge.red { border-color: #c94e68; color: #ff9cb0; }

  .stat-box {
    background: #0b0e16;
    border: 1px solid #293145;
    padding: 7px 9px;
    display: flex; flex-direction: column; gap: 4px;
    font-size: 11.5px;
  }
  .s-row { display: flex; justify-content: space-between; gap: 8px; }
  .s-row .k { color: #8c9ab8; font-weight: 600; }
  .s-row .v { font-weight: 800; color: #eef3fc; text-align: right; }
  .s-passive {
    margin-top: 3px; padding-top: 5px;
    border-top: 1px dashed rgba(107, 228, 255, 0.3);
    font-size: 11px; color: #8af0ff; font-weight: 700;
  }
  .c-note { font-size: 11px; color: #9aa7c4; line-height: 1.35; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div class="eyebrow">Dungeon Memories · Mevcut İçerik Kataloğu</div>
    <h1>Eşyalar ve Canavarlar (Görsel Döküm)</h1>
    <p>Oyunda şu an bulunan tüm eşyalar ve canavarlar gerçek oyun çizimleriyle aşağıda listelenmiştir. Sadeleştirme için hangilerinin kalacağını, hangilerinin silineceğini ve sıfırdan neleri ekleyeceğimizi bu katalog üzerinden seçebilirsin.</p>
  </header>

  <div id="catalogRoot"></div>
</div>

<script>
${artBundle}

const SECTIONS = [
  {
    title: '1 · Silahlar',
    sub: '6 adet — Kesme / Delme / Ezme · Mızrak 2 kare menzilli',
    items: [
      { name: 'Rünlü Kısa Kılıç', sub: 'Başlangıç + Ganimet', visual: 'runeblade', badge: 'Yakın · Kesme', badgeCls: '', stats: [['Hasar', '4 – 5'], ['Menzil', '1 Kare'], ['Ağırlık', '3'], ['Ölçekleme', 'GÜÇ']], passive: 'Dar tutarlı aralık · Keskinleştirilebilir', note: 'Başlangıç kılıcı.' },
      { name: 'Savaş Baltası', sub: 'Ganimet', visual: 'axe', badge: 'Yakın · Kesme', badgeCls: 'gold', stats: [['Hasar', '2 – 8'], ['Menzil', '1 Kare'], ['Ağırlık', '5'], ['Ölçekleme', 'GÜÇ']], passive: 'Geniş şans aralığı · Keskinleştirilebilir', note: 'Yüksek tavanlı ağır balta.' },
      { name: 'Avcı Mızrağı', sub: 'Başlangıç Çanta + Ganimet', visual: 'spear', badge: '2 Kare Menzil · Delme', badgeCls: '', stats: [['Hasar', '3 – 6 (3–7)'], ['Menzil', '2 Kare (1 kare ileri)'], ['Ağırlık', '3'], ['Ölçekleme', 'GÜÇ']], passive: '1 kare öteden vurabilir · Keskinleştirilebilir', note: 'Açık karenin arkasındaki düşmanı dürtebilir.' },
      { name: 'Demir Topuz', sub: 'Ganimet', visual: 'mace', badge: 'Yakın · Ezme', badgeCls: 'gold', stats: [['Hasar', '4 – 7'], ['Menzil', '1 Kare'], ['Ağırlık', '6'], ['Ölçekleme', 'GÜÇ']], passive: 'Ağır ezme silahı · Keskinleştirilebilir', note: 'Zırh ve kemik ezen topuz.' },
      { name: 'Şövalye Kılıcı', sub: 'Ganimet (Nadir)', visual: 'greatsword', badge: 'Yakın · Kesme', badgeCls: 'gold', stats: [['Hasar', '3 – 8'], ['Menzil', '1 Kare'], ['Ağırlık', '5'], ['Kritik Şansı', '+%5']], passive: 'Keskinleştirilebilir', note: 'Kritik bonuslu çift elli kılıç.' },
      { name: 'Avcı Yayı', sub: 'Başlangıç Çanta + Ganimet', visual: 'bow', badge: 'Menzilli · Delme', badgeCls: 'red', stats: [['Hasar', '3 – 5 (3–6)'], ['Menzil', '4 Kare'], ['Ağırlık', '2'], ['Ölçekleme', 'ÇEV']], passive: 'Keskinleştirilemez (Menzilli)', note: 'Ok atma animasyonuyla uzaktan vurur.' },
    ]
  },
  {
    title: '2 · Kafa Zırhları',
    sub: '4 adet — Karakterin üzerinde görünür',
    items: [
      { name: 'Gezgin Kapüşonu', sub: 'Başlangıç + Ganimet', visual: 'hood', badge: 'Hafif', stats: [['Savunma', '0 – 1 (0–2)'], ['Ağırlık', '1'], ['Kaçınma', '+%3 / +%4']], note: 'Hafif başlık.' },
      { name: 'Şövalye Miğferi', sub: 'Ganimet (Nadir)', visual: 'helm', badge: 'Ağır', badgeCls: 'gold', stats: [['Savunma', '1 – 3'], ['Ağırlık', '4'], ['Maks. Can', '+4']], passive: 'Pasif: Delme hasarı -1', note: 'Ağır çelik miğfer.' },
      { name: 'Yıldız Şapkası', sub: 'Ganimet (Nadir)', visual: 'wizard', badge: 'Büyü', stats: [['Savunma', '0 – 1'], ['Ağırlık', '1'], ['ZEK', '+1'], ['Büyü Koruması', '+%12']], note: 'Büyücü başlığı.' },
      { name: 'Gölge Tacı', sub: 'Ganimet (Özel)', visual: 'crown', badge: 'Kritik / Koruma', badgeCls: 'gold', stats: [['Savunma', '0 – 2'], ['Ağırlık', '2'], ['Kritik Şansı', '+%4'], ['Büyü Koruması', '+%15']], note: 'Koyu metal taç.' },
    ]
  },
  {
    title: '3 · Gövde Zırhları',
    sub: '4 adet — Karakterin üzerinde görünür',
    items: [
      { name: 'Korucu Pelerini', sub: 'Başlangıç + Ganimet', visual: 'tunic', badge: 'Hafif', stats: [['Savunma', '0 – 2'], ['Ağırlık', '2'], ['Kaçınma', '+%4 / +%5']], note: 'Başlangıç gövde zırhı.' },
      { name: 'Gümüş Plaka', sub: 'Ganimet (Nadir)', visual: 'plate', badge: 'Ağır Zırh', badgeCls: 'gold', stats: [['Savunma', '2 – 5'], ['Ağırlık', '7']], passive: 'Pasif: Kesme hasarı -1', note: 'Yüksek fiziksel koruma, yüksek ağırlık.' },
      { name: 'Kızıl Alev Cübbesi', sub: 'Ganimet (Nadir)', visual: 'robe', badge: 'Ateş Direnci', badgeCls: 'red', stats: [['Savunma', '0 – 2'], ['Ağırlık', '2'], ['Büyü Koruması', '+%18'], ['Ateş Direnci', '+%40']], note: 'Ateş büyülerine karşı cübbe.' },
      { name: 'Gece Zırhı', sub: 'Ganimet (Özel)', visual: 'shadow', badge: 'Dengeli', stats: [['Savunma', '1 – 3'], ['Ağırlık', '3'], ['ÇEV', '+1'], ['Karanlık Direnci', '+%25']], note: 'Hafif karanlık zırhı.' },
    ]
  },
  {
    title: '4 · Ayakkabılar',
    sub: '4 adet — Karakterin üzerinde görünür',
    items: [
      { name: 'Deri Çizme', sub: 'Başlangıç + Ganimet', visual: 'leather', badge: 'Hafif', stats: [['Savunma', '0 – 1'], ['Ağırlık', '1'], ['Kaçınma', '+%3 / +%4']], note: 'Başlangıç çizmesi.' },
      { name: 'Çelik Çizme', sub: 'Ganimet (Nadir)', visual: 'steel', badge: 'Ağır', badgeCls: 'gold', stats: [['Savunma', '1 – 2'], ['Ağırlık', '4']], passive: 'Pasif: Ezme hasarı -1', note: 'Ağır zırhlı çizme.' },
      { name: 'Kızıl Çizme', sub: 'Ganimet (Nadir)', visual: 'crimson', badge: 'Kritik / Ateş', badgeCls: 'red', stats: [['Savunma', '0 – 2'], ['Ağırlık', '2'], ['Kritik Şansı', '+%3'], ['Ateş Direnci', '+%25']], note: 'Saldırı odaklı çizme.' },
      { name: 'Rünlü Çizme', sub: 'Ganimet (Özel)', visual: 'rune', badge: 'Çeviklik / Hava', stats: [['Savunma', '0 – 2'], ['Ağırlık', '1'], ['ÇEV', '+1'], ['Hava Direnci', '+%20']], note: '+%10 Büyü Koruması da verir.' },
    ]
  },
  {
    title: '5 · Takılar & Artifaktlar',
    sub: '5 Takı + 2 Artifakt',
    items: [
      { name: 'Güç Yüzüğü', sub: 'Takı', visual: 'ring_atk', badge: 'GÜÇ', badgeCls: 'gold', stats: [['GÜÇ', '+1 (+tier)']], note: 'Can, yük kapasitesi ve yakın hasar artırır.' },
      { name: 'Koruma Kolyesi', sub: 'Takı', visual: 'amulet_def', badge: 'Koruma / Toprak', stats: [['Büyü Koruması', '+%20'], ['Toprak Direnci', '+%20']], note: 'Büyü engelleme kolyesi.' },
      { name: 'Keskinlik Yüzüğü', sub: 'Takı', visual: 'ring_crit', badge: 'Kritik', badgeCls: 'gold', stats: [['Kritik Şansı', '+%5'], ['Kritik Hasar', '+%20']], note: 'Nadir kritik yüzüğü.' },
      { name: 'Ateş Tılsımı', sub: 'Takı', visual: 'amulet_fire', badge: 'Ateş / ZEK', badgeCls: 'red', stats: [['Ateş Direnci', '+%45'], ['ZEK', '+1']], note: 'Ateş direnci + büyü gücü.' },
      { name: 'Akıntı Yüzüğü', sub: 'Takı', visual: 'ring_hp', badge: 'Can / Su', stats: [['Maks. Can', '+8'], ['Su Direnci', '+%30']], note: 'Can ve su direnci.' },
      { name: 'Gölge Pelerini', sub: 'Artifakt (Başlangıç)', visual: 'art_cloak', badge: 'Aktif · 1 Şarj', stats: [['Etki', '3 Tur Görünmezlik']], passive: 'Sürpriz saldırı açmak için ideal', note: 'Düşmanlar seni görmez.' },
      { name: 'Kan Kadehi', sub: 'Artifakt', visual: 'art_chalice', badge: 'Aktif · 1 Şarj', badgeCls: 'red', stats: [['Etki', '+14 Can Yeniler']], note: 'Kat geçişi ve düşman kesince dolar.' },
    ]
  },
  {
    title: '6 · Tüketilebilirler',
    sub: '3 adet — Bileme taşları yalnız Bileme Odalarında',
    items: [
      { name: 'Şifa İksiri', sub: 'Başlangıç ×2 + Ganimet', visual: 'potion_red', badge: 'İksir', badgeCls: 'red', stats: [['İyileşme', '+14 Can']], passive: 'Kanamayı anında durdurur', note: 'Temel can yenileme iksiri.' },
      { name: 'Kaba Bileme Taşı', sub: 'Yalnız Bileme Odası (%30)', visual: 'whetstone_rough', badge: 'Kalite 1', stats: [['Etki', 'Alt-orta aralığa daraltır']], note: 'Örn. 4–8 → 5–6.' },
      { name: 'Usta Bileme Taşı', sub: 'Yalnız Bileme Odası (%30)', visual: 'whetstone_fine', badge: 'Kalite 2', badgeCls: 'gold', stats: [['Etki', 'Üst aralığa +1 tavan']], note: 'Örn. 4–8 → 7–9.' },
    ]
  }
];

const MONSTERS = [
  { name: 'Kül Sıçanı', kind: 'rat', badge: 'Kat 1–3 · Hızlı', badgeCls: '', stats: [['Can', '9'], ['Hasar', '2 – 4 (Delme)'], ['Savunma', '0 – 1']], passive: '%25 ihtimalle 3 tur Kanama açar', note: 'Erken katların temel zayıf düşmanı.' },
  { name: 'Gölge Balçığı', kind: 'slime', badge: 'Kat 1+ · Karanlık Büyü', badgeCls: '', stats: [['Can', '13'], ['Hasar', '2 – 5 (Ezme)'], ['Savunma', '1 – 2']], passive: '2–4 kare menzilden Karanlık büyüsü atabilir', note: 'Hem yakın hem büyü hasarı verir.' },
  { name: 'Kalkanlı İskelet', kind: 'skeleton', badge: 'Kat 2+ · Ölüm Patlaması', badgeCls: 'gold', stats: [['Can', '16'], ['Hasar', '3 – 7 (Delme)'], ['Savunma', '1 – 3']], passive: 'Ölünce bitişiğe 3 Delme kemik patlaması vurur', note: 'Mızrak veya yayla uzaktan kesmek avantajlı.' },
  { name: 'Gölge Tayfı', kind: 'wraith', badge: 'Fiziksel Bağışıklı', badgeCls: 'red', stats: [['Can', '11'], ['Hasar', '3 – 6 (Kesme)'], ['Savunma', '0 – 1']], passive: 'Sürpriz saldırı olmadan fiziksel hasar ALMAZ (yalnız Sürpriz veya Büyü)', note: 'Kapı/pelerin pususu gerektirir + Karanlık büyüsü.' },
  { name: 'Boşluk Muhafızı', kind: 'warden', badge: 'Kat 4+ · Ağır Düşman', badgeCls: 'red', stats: [['Can', '25'], ['Hasar', '5 – 9 (Kesme)'], ['Savunma', '2 – 4']], passive: '1 tur önceden 2× Ağır Balta uyarısı verir + Ateş büyüsü', note: 'Yana kaçılması gereken ağır düşman.' },
  { name: 'Taş Heykel Muhafızı', kind: 'statue', awakened: true, badge: 'Yalnız Bileme Odası', badgeCls: 'gold', stats: [['Can', '24'], ['Hasar', '5 – 9 (Ezme)'], ['Savunma', '2 – 4']], passive: 'Vurulana kadar pasif taş heykel görünümünde bekler (içinde bileme taşı olabilir)', note: 'Örs yanındaki 2 özdeş heykelden biri olabilir.' },
];

const root = document.getElementById('catalogRoot');

for (const sec of SECTIONS) {
  const h = document.createElement('div');
  h.className = 'sec-title';
  h.innerHTML = '<span>' + sec.title + '</span><small>' + sec.sub + '</small>';
  root.appendChild(h);

  const g = document.createElement('div');
  g.className = 'grid';
  for (const it of sec.items) {
    const card = document.createElement('div');
    card.className = 'card';
    let rowsHtml = it.stats.map(r => '<div class="s-row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>').join('');
    if (it.passive) rowsHtml += '<div class="s-passive">◆ ' + it.passive + '</div>';
    card.innerHTML =
      '<div class="card-top">' +
        '<div class="art-box"><canvas width="96" height="96" style="width:48px;height:48px"></canvas></div>' +
        '<div><div class="c-name">' + it.name + '</div><div class="c-sub">' + it.sub + '</div><span class="c-badge ' + (it.badgeCls || '') + '">' + it.badge + '</span></div>' +
      '</div>' +
      '<div class="stat-box">' + rowsHtml + '</div>' +
      '<div class="c-note">' + it.note + '</div>';
    const cv = card.querySelector('canvas');
    DMArt.drawItemIcon(cv.getContext('2d'), it.visual, 96);
    g.appendChild(card);
  }
  root.appendChild(g);
}

const mh = document.createElement('div');
mh.className = 'sec-title';
mh.innerHTML = '<span>7 · Canavarlar</span><small>6 adet — Canlı oyun çizimleri</small>';
root.appendChild(mh);

const mg = document.createElement('div');
mg.className = 'grid monsters';
const monsterCanvases = [];

for (const mon of MONSTERS) {
  const card = document.createElement('div');
  card.className = 'card';
  let rowsHtml = mon.stats.map(r => '<div class="s-row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>').join('');
  if (mon.passive) rowsHtml += '<div class="s-passive">◆ ' + mon.passive + '</div>';
  card.innerHTML =
    '<div class="card-top">' +
      '<div class="art-box big"><canvas width="160" height="160" style="width:80px;height:80px"></canvas></div>' +
      '<div><div class="c-name">' + mon.name + '</div><div class="c-sub">Tür: ' + mon.kind + '</div><span class="c-badge ' + (mon.badgeCls || '') + '">' + mon.badge + '</span></div>' +
    '</div>' +
    '<div class="stat-box">' + rowsHtml + '</div>' +
    '<div class="c-note">' + mon.note + '</div>';
  const cv = card.querySelector('canvas');
  monsterCanvases.push({ cv, kind: mon.kind, awakened: !!mon.awakened });
  mg.appendChild(card);
}
root.appendChild(mg);

function animateMonsters(now) {
  const t = now / 1000;
  for (const m of monsterCanvases) {
    const ctx = m.cv.getContext('2d');
    ctx.clearRect(0, 0, 160, 160);
    ctx.save();
    ctx.scale(1.6, 1.6);
    DMArt.drawMonsterCraft(ctx, m.kind, t, { awakened: m.awakened, facing: 1 });
    ctx.restore();
  }
  requestAnimationFrame(animateMonsters);
}
requestAnimationFrame(animateMonsters);
</script>
</body>
</html>
`;

fs.writeFileSync('çıktı/esya-canavar-katalogu.html', html, 'utf8');
console.log('CATALOG_BUILT', Math.round(html.length / 1024) + ' KB');
