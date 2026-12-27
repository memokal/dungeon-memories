import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();

const entryCode = `
import { ROOM_REGISTRY, FLOOR_PROFILES } from './src/core/rooms.ts';
window.__DM_ROOMS_REPORT__ = { ROOM_REGISTRY, FLOOR_PROFILES };
`;

const bundled = await build({
  stdin: {
    contents: entryCode,
    resolveDir: root,
    loader: 'ts',
  },
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: true,
  write: false,
});

const libJs = bundled.outputFiles[0].text;

const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Dungeon Memories — Mevcut Odalar &amp; Mekanikler Raporu</title>
<style>
  :root {
    --bg: #070912;
    --panel: #111624;
    --panel2: #0c101c;
    --border: #333e5e;
    --gold: #f2be54;
    --cyan: #6be4ff;
    --good: #6ee7a8;
    --danger: #ff5c78;
    --purple: #c28cff;
    --muted: #98a6c4;
    --text: #eef3fc;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: radial-gradient(circle at 50% 0%, #161d33 0%, var(--bg) 60%);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.45;
    padding: 18px 14px 64px;
  }
  .wrap { max-width: 1320px; margin: 0 auto; }

  header {
    background: linear-gradient(180deg, rgba(28,36,60,0.92), rgba(14,18,30,0.96));
    border: 1.5px solid #756039;
    border-radius: 12px;
    padding: 16px 20px;
    margin-bottom: 14px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.55);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
  }
  header h1 { font-size: clamp(19px, 2.6vw, 25px); color: var(--gold); margin-bottom: 4px; letter-spacing: 0.3px; }
  header p { font-size: 12.5px; color: var(--muted); max-width: 820px; }
  header p strong { color: #eef3fc; }

  .summary-pills { display: flex; flex-wrap: wrap; gap: 7px; }
  .stat-chip {
    background: #0b0f1c;
    border: 1px solid #3c4a70;
    border-radius: 8px;
    padding: 7px 11px;
    text-align: center;
    min-width: 84px;
  }
  .stat-chip strong { display: block; font-size: 16px; color: var(--gold); line-height: 1.1; }
  .stat-chip span { font-size: 10px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.4px; }

  .controls {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;
    background: var(--panel); border: 1.5px solid var(--border); border-radius: 10px;
    padding: 10px 14px; margin-bottom: 16px; position: sticky; top: 8px; z-index: 20;
    box-shadow: 0 8px 24px rgba(0,0,0,0.45);
  }
  .ctrl-group { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .btn {
    background: linear-gradient(180deg, #242c44, #141929); border: 1.5px solid #4c587a;
    color: var(--text); padding: 6px 10px; border-radius: 6px; font-size: 12px; font-weight: 700;
    cursor: pointer; transition: 0.14s;
  }
  .btn:hover { border-color: var(--gold); color: var(--gold); }
  .btn.active { background: linear-gradient(180deg, #523f1e, #2b200f); border-color: var(--gold); color: #ffe599; }
  .search-input {
    background: #0b0f1b; border: 1.5px solid #3f4b6e; color: var(--text);
    border-radius: 6px; padding: 6px 10px; font-size: 12.5px; min-width: 190px; outline: none;
  }
  .search-input:focus { border-color: var(--cyan); }

  .sec-banner {
    display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px;
    margin: 22px 0 10px; padding-bottom: 6px; border-bottom: 1.5px solid rgba(242,190,84,0.34);
  }
  .sec-banner h2 { font-size: 17px; color: var(--gold); }
  .sec-banner span { font-size: 12px; color: var(--muted); }

  .room-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(390px, 1fr));
    gap: 12px;
  }
  @media (max-width: 460px) { .room-grid { grid-template-columns: 1fr; } }

  .room-card {
    background: linear-gradient(180deg, #13192b 0%, #0b0f1b 100%);
    border: 1.5px solid #344062;
    border-radius: 11px;
    padding: 13px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .room-head {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .room-map {
    width: 92px;
    height: 92px;
    flex-shrink: 0;
    border-radius: 8px;
    background: #060811;
    border: 1.5px solid #44527a;
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .room-map canvas { width: 88px; height: 88px; display: block; image-rendering: pixelated; }

  .room-title-col { flex: 1; min-width: 0; }
  .room-title-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 4px; }
  .room-title-row h3 { font-size: 15.5px; color: #fff; }
  .room-id { font-size: 10.5px; font-family: Consolas, monospace; color: #7e90b8; }

  .pill {
    display: inline-block; font-size: 10px; font-weight: 800; padding: 1.5px 6px;
    border-radius: 4px; white-space: nowrap;
  }
  .pill.utility  { background: rgba(242,190,84,0.18); color: #ffe399; border: 1px solid rgba(242,190,84,0.45); }
  .pill.tactical { background: rgba(107,228,255,0.16); color: #9ff1ff; border: 1px solid rgba(107,228,255,0.38); }
  .pill.treasure { background: rgba(110,231,168,0.16); color: #95f5c2; border: 1px solid rgba(110,231,168,0.40); }
  .pill.hazard   { background: rgba(255,92,120,0.18); color: #ff9ead; border: 1px solid rgba(255,92,120,0.44); }
  .pill.core     { background: rgba(152,166,196,0.14); color: #cfd9f0; border: 1px solid rgba(152,166,196,0.32); }
  .pill.safe     { background: rgba(110,231,168,0.12); color: #8af2b8; border: 1px solid rgba(110,231,168,0.30); }
  .pill.combat   { background: rgba(255,140,82,0.14); color: #ffc199; border: 1px solid rgba(255,140,82,0.34); }

  .room-meta-line {
    font-size: 11px;
    color: var(--muted);
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
  }
  .room-meta-line strong { color: #dbe6ff; }

  .room-blocks { display: flex; flex-direction: column; gap: 6px; }
  .r-block {
    background: rgba(9, 13, 24, 0.78);
    border: 1px solid #242e4d;
    border-radius: 7px;
    padding: 7px 9px;
    font-size: 12px;
  }
  .r-block .lbl {
    font-size: 10px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.45px;
    margin-bottom: 2px;
    display: block;
  }
  .r-block.gain .lbl { color: var(--good); }
  .r-block.risk .lbl { color: #ff9ead; }
  .r-block.inter .lbl { color: var(--cyan); }
  .r-block ul { margin-left: 15px; color: #dbe6fc; }
  .r-block li { margin-bottom: 2px; }
  .r-block li:last-child { margin-bottom: 0; }

  .table-wrap {
    overflow-x: auto; border: 1px solid var(--border); border-radius: 9px;
    background: var(--panel); margin-bottom: 14px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th {
    text-align: left; padding: 8px 10px; background: #171e32; color: var(--gold);
    font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.4px;
    border-bottom: 1px solid #344061; white-space: nowrap;
  }
  td { padding: 8px 10px; border-bottom: 1px solid #202840; vertical-align: top; }
  tr:last-child td { border-bottom: none; }

  .gap-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
    gap: 10px;
  }
  .gap-card {
    background: #0d1221;
    border: 1px dashed #45547d;
    border-radius: 9px;
    padding: 10px 12px;
    font-size: 12px;
  }
  .gap-card strong { display: block; color: var(--gold); font-size: 13px; margin-bottom: 3px; }
  .gap-card p { color: var(--muted); font-size: 11.5px; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <div>
      <h1>DUNGEON MEMORIES — MEVCUT ODALAR &amp; MEKANİKLER RAPORU</h1>
      <p>Oyundaki tüm <strong>14 kayıtlı oda tipi</strong> (<code>ROOM_REGISTRY</code>), zemin düzenleri, sağladıkları faydalar, gizli riskleri ve kat kotaları (<code>FLOOR_PROFILES</code>) tek sayfada özetlendi.</p>
    </div>
    <div class="summary-pills" id="summaryPills"></div>
  </header>

  <div class="controls">
    <div class="ctrl-group" id="catFilters">
      <button class="btn active" data-cat="all">Tümü (14)</button>
      <button class="btn" data-cat="utility">Atölye / Geliştirme (2)</button>
      <button class="btn" data-cat="tactical">Taktik &amp; Karşılaşma (7)</button>
      <button class="btn" data-cat="treasure">Hazine &amp; Tehlike (2)</button>
      <button class="btn" data-cat="core">Temel Odalar (3)</button>
    </div>
    <div class="ctrl-group">
      <input class="search-input" id="searchBox" placeholder="Oda, mekanik veya tuzak ara...">
    </div>
  </div>

  <div class="sec-banner">
    <h2>Kayıtlı Oda Tipleri (14 Oda)</h2>
    <span>Her karttaki şema, odanın oyun içindeki gerçek karo ve nesne yerleşimini gösterir</span>
  </div>
  <div class="room-grid" id="roomGrid"></div>

  <div class="sec-banner">
    <h2>Kat Profilleri &amp; Oda Kotaları (FLOOR_PROFILES)</h2>
    <span>25 Kat · 5 Bölge (Unutulmuş Mahzen · Boğuk Sarnıç · Köz Ocakları · Ay Tapınağı · Hatıra Sarayı)</span>
  </div>
  <div class="table-wrap" id="profileTableWrap"></div>

  <div class="sec-banner">
    <h2>Oyunda Henüz Olmayan Oda Türleri (Eksik Alan Haritası)</h2>
    <span>Yeni oda tasarlarken boşlukları tek bakışta görmek için</span>
  </div>
  <div class="gap-grid" id="gapGrid"></div>
</div>

<script>${libJs}</script>
<script>
const { ROOM_REGISTRY, FLOOR_PROFILES } = window.__DM_ROOMS_REPORT__;

const CAT_LABELS = {
  utility:  'Atölye',
  tactical: 'Taktik',
  treasure: 'Hazine',
  hazard:   'Tehlike',
  core:     'Temel',
};

const ROOM_DETAILS = {
  forge: {
    order: 1,
    gains: [
      'Merkezdeki Bileme Örsü ile 1 adet ücretsiz silah güçlendirmesi (+1/+1 hasar, maks +2).',
      '%30 ihtimalle fazladan taşınabilir Bileme Taşı saklıdır (yerde, gizli bölmede veya canlı heykelde).',
      'Güvenli oda: normal canavar doğmaz.',
    ],
    risks: [
      'Örsün iki yanında özdeş 2 Taş Heykel durur; %65 ihtimalle biri canlı Taş Heykel Muhafızıdır (vurunca uyanır).',
      'Bileme Taşı %33 ihtimalle duvarın arkasındaki 1 karelik Gizli Kapı bölmesindedir — Arama / Şafak Mühürü gerekir.',
    ],
    synergy: 'Silah geliştirme + gizli kapı keşfi + heykel yoklama (risk/ödül).',
  },
  armory: {
    order: 2,
    gains: [
      'Merkezdeki Sağlamlaştırma Tezgâhı ile 1 adet ücretsiz zırh güçlendirmesi (+1 Sabit Koruma, maks +2).',
      '4 adet özdeş Zırh Askısı vardır; %30 ihtimalle birinde taşınabilir Sağlamlaştırma Seti gizlidir.',
      'Güvenli oda: normal canavar doğmaz.',
    ],
    risks: [
      'Oda geneli Çelik Diken Tuzağı: %50 askılardan birinde, %50 askıya bitişik gizli zemin basamağında tetiklenir.',
      'Tetiklenirse tüm atölye zemini 2 tur boyunca dikenle kaplanır (10 + 10 = 20 Delme hasarı!).',
    ],
    synergy: 'Askılara dokunmadan önce Ara veya Işık büyüsü kullanmak tuzağı açığa çıkarır.',
  },
  duelist_hall: {
    order: 3,
    gains: [
      'Kızıl Düellocu yenildiğinde garantili kaliteli ekipman düşürür.',
      '%55 ihtimalle yanında gelen Düellocu Nişancısı büyük Altın Kesesi (55–95 × kat) düşürür.',
      'Kattaki Altın/Elmas sandık anahtarı burada doğabilir.',
    ],
    risks: [
      'Kızıl Düellocu ve Nişancısı sen vurmadıkça barışçıl durur — ne zaman dövüşeceğine oyuncu karar verir.',
      'Salondaki anahtarı çalarsan Düellocu 5–6 tur öfke geri sayımı yapıp ardından ikisi birden saldırır!',
    ],
    synergy: 'İsteğe bağlı mini-boss düellosu, hırsızlık gerilimi ve yüksek ödül.',
  },
  trap_vault: {
    order: 4,
    gains: [
      'Oda merkezinde garantili kilitli sandık: %65 Altın Sandık, %35 Elmas Sandık.',
      'Kilitli sandıklar yüksek kaliteli ekipman / artifakt verir.',
    ],
    risks: [
      'Sandığın 4 çapraz köşesinde gizli diken tuzağı halkası bulunur (%78 dolu).',
      'Normal canavar da doğabilir; dikkatsiz giren oyuncu tuzağa basar.',
    ],
    synergy: 'Arama / Şafak Mühürü ile tuzakları ortaya çıkarıp güvenli hat seçme.',
  },
  key_vault: {
    order: 5,
    gains: [
      'Kattaki kilitli Altın veya Elmas sandığın eşleşen anahtarı öncelikli olarak bu odanın merkezinde doğar.',
      'Zor modda anahtar katta yoksa ilgili sandık otomatik garantili Kaliteli/Artifakt sandığa terfi eder.',
    ],
    risks: [
      'Küçük oda ama canavar doğabilir; anahtarı almak için temizlemek gerekir.',
    ],
    synergy: 'Kat içi keşif döngüsü (Anahtar Odası → Kilitli Sandık).',
  },
  flooded_bridge: {
    order: 6,
    gains: [
      'Sadece geniş salonlarda (≥7×6) çıkar; ortadaki ahşap köprü doğal dar boğaz savunması sağlar.',
      'Geniş su kanalı sayesinde su/buz/ateş büyü etkileşimleri için ideal arena.',
    ],
    risks: [
      'Ahşap köprü yanıcıdır (Ateş iksiri / Alev Oku köprüyü yakıp suya düşürebilir).',
      'Su üstünde duran hedefler garanti Dengesiz Zemin Kritiği yer.',
    ],
    synergy: 'Hava Darbesi / Geri İtme ile düşmanı suya itme, Buzla kanalı dondurma.',
  },
  submerged_chamber: {
    order: 7,
    gains: [
      'Duvar kanalizasyon ızgarasından odaya yayılan %56 su alanı: yanmayı anında söndürür.',
      'Su üstündeki her düşmana vuruşun garanti KRİTİK (Dengesiz Zemin) olur.',
    ],
    risks: [
      'Su üstünde adım atmak Gürültü (+1 Kare) artırır ve düşmanlar da sana suya basarken avantaj yakalar.',
      'Ayaz İğnesi / Buz İksiri tüm suyu kaygan Donmuş Su’ya çevirip kontrol kaybı yaratır.',
    ],
    synergy: 'Buz büyüsüyle tek vuruşta dondurma + Buz Kırılması (+2..4) kombosu.',
  },
  overgrown_grove: {
    order: 8,
    gains: [
      '%64 yüksek çimen kaplıdır: görüş hattını keser ve Gürültü (-1 Kare) azaltarak pusu kurdurur.',
      'Kattaki gizli anahtar %35 ihtimalle çimenlerin altında saklı olabilir.',
    ],
    risks: [
      '+1 ekstra düşman doğar; yüksek çim senin görüşünü de kısıtlar.',
      'Tüm çimenler yanıcıdır: tek bir kıvılcım bütün odayı alevler içinde bırakabilir!',
    ],
    synergy: 'Suikastçı (Gece Seti) sürpriz kritiği veya Ateş büyüsüyle zincirleme yangın.',
  },
  feast_grove: {
    order: 9,
    gains: [
      '4 farklı organik çayır mimarisinden biriyle (geniş ≥7×7) doğar; zemin yoğun yanıcı Yüksek Çimenle kaplıdır.',
      '1–2 adet Orman Geyiği barındırır: normal ölünce Çiğ Geyik Eti (+35 Tokluk), yanarak ölürse (veya çiğ et ateşte kalırsa) Pişmiş Geyik Eti (+75 Tokluk & +8 Can) düşer!',
      'Anahtarsız açılan Yemek Sandığı (2–3 doyurucu erzak) içerir.',
    ],
    risks: [
      'Yemek Sandığının etrafında en az 3 (3–4) muhafız canavar nöbet tutar.',
      'Orman Geyiği saldırı yediğinde veya alev aldığında oyuncudan uzağa kaçar.',
      'Tüm oda çimen dolu olduğu için ateşi dikkatli yönlendirmezsen kendi kaçış yolun da yanabilir!',
    ],
    synergy: 'Ateş büyüsü / Ateş İksiri ile çimenleri tutuşturup hem muhafızları yıpratma hem geyiği pişmiş ete çevirme!',
  },
  pillar_arena: {
    order: 10,
    gains: [
      '4 köşedeki taş sütunlar düşman görüş hattını keser — sütun arkasına saklanıp Sürpriz Kritik kurabilirsin.',
      'Menzilli düşmanlara karşı siper ve Geri İtme ile duvar/sütun çarpması (+3 hasar + 1 tur sersem) sağlar.',
    ],
    risks: [
      '+1 ekstra düşman doğar; dikkatsiz konumlanmada sıkışma riski vardır.',
    ],
    synergy: 'Topuz/Balyoz/Hava Darbesi sütun çarpması + kiting ve sürpriz saldırı.',
  },
  boss_arena: {
    order: 10.5,
    gains: [
      'Kat 5’in özel 4 sütunlu Patron Arenası: Zincirli Gardiyan yenildiğinde garantili 1 Artifakt düşürür.',
      '4 büyük taş sütun, Patronun 5 karelik düz zincir kırbacını durdurur ve 2. Aşamada zinciri sütuna takıp Patronu 1 tam tur sersemletir!',
    ],
    risks: [
      '3 aşamalı Patron dövüşü: Aşama 1–2’de uzun menzilli zincir kırbacı, Aşama 3’te (≤%30 Can) kırılan zincirlerle hızlanan yakın takip.',
    ],
    synergy: 'Unutulmuş Mahzen (Kat 1–5) bölge finali; siper alma, sütun tuzağı ve zamanlama sınavı.',
  },
  start: {
    order: 10,
    gains: [
      'Kattaki güvenli başlangıç noktası (canavar doğmaz).',
      'Kat 1’de başlangıçta garantili 1 normal sandık barındırır.',
    ],
    risks: [
      'Yok — oyuncu hazırlık ve çanta düzeni yapabilir.',
    ],
    synergy: 'Güvenli kat girişi.',
  },
  exit: {
    order: 11,
    gains: [
      'Bir sonraki kata inen Merdiven bulunur.',
      'Standart oda ganimet havuzundan sandık/eşya çıkabilir.',
    ],
    risks: [
      '+1 ekstra düşman doğar; Kat 2 ve sonrasında merdiveni mutlaka bir Boşluk Muhafızı korur.',
    ],
    synergy: 'Kat sonu kapı bekçisi karşılaşması.',
  },
  standard: {
    order: 12,
    gains: [
      'Zindanın ana keşif ve ganimet odası: sandık (%24), iksir (%20), yiyecek (%18), altın (%14), ekipman (%24).',
      'Kat 1’de odalardan birinde fazladan 1 Element Büyü Kitabı garantilidir.',
    ],
    risks: [
      '%42 ihtimalle gizli tuzak, %35 duvar ızgarası su sızıntısı ve %14 çimen bulunur.',
      'Temizlenen odalarda zamanla yeni gezgin canavarlar yeniden doğabilir.',
    ],
    synergy: 'Zindanın temel keşif, savaş ve kaynak akışı.',
  },
};

const MISSING_ROOM_IDEAS = [
  { title: 'Tüccar / Dükkan Odası', desc: 'Toplanan altının gerçek harcama alanı yok — iksir, yemek, anahtar, efsun taşı ve ekipman alım/satımı.' },
  { title: 'Efsun / Sunak Odası', desc: 'Planladığın Efsun Taşları veya bedelli kutsama/lanet temizleme sunakları için özel oda.' },
  { title: 'Kütüphane / Büyü Odası', desc: 'Büyü kitapları, bilinmeyen iksir tanıma veya mana pınarı sunan büyücü odaklı oda.' },
  { title: 'Simya / Kazan Odası', desc: 'İksir karıştırma, şişe kimliği çözme veya geçici direnç kazanma atölyesi.' },
  { title: 'Kilitli Hazine / Bulmaca Odası', desc: 'Ateşle yakılan barikat, buzla donmuş kapı veya basınç plakalı mini-bulmaca hazine odaları.' },
  { title: 'Boss / Bölge Sonu Arenası', desc: 'Her 5. katta (Kat 5, 10, 15, 20, 25) bölgeyi kapatan özel boss mekanikli büyük arena.' },
];

function drawRoomBlueprint(cv, id) {
  const ctx = cv.getContext('2d');
  const S = 7; // 7x7 mini grid (12px each + 2px border -> 88px)
  const cell = 12;
  const ox = 2, oy = 2;
  ctx.fillStyle = '#070912';
  ctx.fillRect(0, 0, 88, 88);

  const floorCol = id === 'forge' ? '#2c2224' : id === 'armory' ? '#232c3d' : '#1b2133';
  const wallCol = '#475273';
  const fillTile = (x, y, col) => {
    ctx.fillStyle = col;
    ctx.fillRect(ox + x * cell + 0.5, oy + y * cell + 0.5, cell - 1, cell - 1);
  };
  const dot = (x, y, col, r = 3.5) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(ox + x * cell + cell / 2, oy + y * cell + cell / 2, r, 0, Math.PI * 2);
    ctx.fill();
  };

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const isEdge = x === 0 || y === 0 || x === S - 1 || y === S - 1;
      fillTile(x, y, isEdge ? wallCol : floorCol);
    }
  }
  // Doorway at south center
  fillTile(3, 6, '#9c6838');

  if (id === 'forge') {
    fillTile(3, 3, '#ff7a33'); // Forge Anvil
    dot(2, 2, '#9aa8c4', 3.4); // Inert statue
    dot(4, 2, '#ff5c78', 3.4); // Living statue
    fillTile(3, 0, '#6be4ff'); // Secret door indicator
  } else if (id === 'armory') {
    fillTile(3, 3, '#6be4ff'); // Armor Bench
    [[1,1],[5,1],[1,5],[5,5]].forEach(([x,y]) => fillTile(x, y, '#8f9bb8'));
    dot(5, 2, '#ff5c78', 2.8); // Hidden spike plate
    dot(1, 1, '#6ee7a8', 2.6); // Hidden kit
  } else if (id === 'duelist_hall') {
    for (let x = 1; x <= 5; x++) fillTile(x, 3, '#9e1f38');
    fillTile(2, 1, '#8c5a32'); fillTile(3, 1, '#8c5a32'); fillTile(4, 1, '#f2be54');
    dot(3, 3, '#ff5c78', 3.8); // Red Duelist
    dot(4, 4, '#f2be54', 3.0); // Archer
  } else if (id === 'key_vault') {
    fillTile(3, 3, '#9e1f38');
    dot(3, 3, '#f2be54', 3.6); // Gold/Diamond key
  } else if (id === 'trap_vault') {
    fillTile(3, 3, '#f2be54'); // Locked chest
    [[2,2],[4,2],[2,4],[4,4]].forEach(([x,y]) => dot(x, y, '#ff5c78', 2.8));
  } else if (id === 'flooded_bridge') {
    for (let x = 1; x <= 5; x++) { fillTile(x, 2, '#1f64a8'); fillTile(x, 3, '#2778c7'); fillTile(x, 4, '#1f64a8'); }
    for (let y = 2; y <= 4; y++) fillTile(3, y, '#a86e3b'); // Wooden bridge
  } else if (id === 'pillar_arena') {
    [[1,1],[5,1],[1,5],[5,5]].forEach(([x,y]) => fillTile(x, y, '#6e7c9e'));
    dot(3, 2, '#ff8c52', 3.2);
  } else if (id === 'overgrown_grove') {
    [[1,1],[2,1],[4,1],[1,2],[2,2],[4,2],[5,2],[1,3],[4,3],[5,3],[2,4],[4,4],[1,5],[5,5]].forEach(([x,y]) => fillTile(x, y, '#266b46'));
    fillTile(5, 1, '#1f64a8');
    dot(2, 4, '#f2be54', 2.5);
  } else if (id === 'feast_grove') {
    for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) if (!(x === 3 && y === 3)) fillTile(x, y, '#2b7a4a');
    fillTile(1, 1, '#1f64a8');
    fillTile(3, 3, '#c88a3a'); // Food chest
    dot(2, 3, '#ff5c78', 2.6); dot(4, 3, '#ff5c78', 2.6); dot(3, 2, '#ff5c78', 2.6); // 3 guards
    dot(5, 4, '#d99a54', 3.2); // Forest Deer
  } else if (id === 'submerged_chamber') {
    fillTile(2, 0, '#2a334a'); // Sewer drain
    [[2,1],[3,1],[4,1],[1,2],[2,2],[3,2],[4,2],[2,3],[3,3],[4,3],[5,3],[3,4],[4,4]].forEach(([x,y]) => fillTile(x, y, '#2575c2'));
    fillTile(1, 5, '#266b46');
  } else if (id === 'boss_arena') {
    [[1,1],[5,1],[1,5],[5,5]].forEach(([x,y]) => fillTile(x, y, '#8594ab'));
    dot(3, 3, '#ff3858', 4.4); // Chain Warden Boss
    fillTile(3, 0, '#f2be54'); // North exit passage
  } else if (id === 'start') {
    dot(3, 3, '#6ee7a8', 4.0);
    fillTile(2, 2, '#b37a3c');
  } else if (id === 'exit') {
    fillTile(3, 3, '#f2be54');
    dot(4, 2, '#ff5c78', 3.4);
  } else {
    fillTile(1, 1, '#1f64a8'); fillTile(2, 1, '#1f64a8');
    fillTile(5, 2, '#266b46');
    dot(2, 4, '#ff5c78', 2.5);
    dot(4, 4, '#f2be54', 2.8);
  }
}

const ALL_ROOMS = Object.values(ROOM_REGISTRY).sort((a, b) => (ROOM_DETAILS[a.id]?.order ?? 99) - (ROOM_DETAILS[b.id]?.order ?? 99));

let activeCat = 'all';
let searchTerm = '';

function renderSummary() {
  const counts = {
    total: ALL_ROOMS.length,
    utility: ALL_ROOMS.filter((r) => r.category === 'utility').length,
    tactical: ALL_ROOMS.filter((r) => r.category === 'tactical').length,
    th: ALL_ROOMS.filter((r) => r.category === 'treasure' || r.category === 'hazard').length,
    core: ALL_ROOMS.filter((r) => r.category === 'core').length,
  };
  document.getElementById('summaryPills').innerHTML = \`
    <div class="stat-chip"><strong>\${counts.total}</strong><span>Toplam Oda</span></div>
    <div class="stat-chip"><strong style="color:#ffe399">\${counts.utility}</strong><span>Atölye</span></div>
    <div class="stat-chip"><strong style="color:#6be4ff">\${counts.tactical}</strong><span>Taktik</span></div>
    <div class="stat-chip"><strong style="color:#6ee7a8">\${counts.th}</strong><span>Hazine/Tuzak</span></div>
    <div class="stat-chip"><strong style="color:#cfd9f0">\${counts.core}</strong><span>Temel</span></div>
  \`;
}

function renderRooms() {
  const grid = document.getElementById('roomGrid');
  grid.innerHTML = '';
  const q = searchTerm.trim().toLowerCase();

  for (const r of ALL_ROOMS) {
    if (activeCat !== 'all') {
      if (activeCat === 'treasure') {
        if (r.category !== 'treasure' && r.category !== 'hazard') continue;
      } else if (r.category !== activeCat) continue;
    }
    const det = ROOM_DETAILS[r.id] || { gains: [], risks: [], synergy: '' };
    const hay = [r.name, r.id, CAT_LABELS[r.category], ...det.gains, ...det.risks, det.synergy].join(' ').toLowerCase();
    if (q && !hay.includes(q)) continue;

    const card = document.createElement('div');
    card.className = 'room-card';
    card.innerHTML = \`
      <div class="room-head">
        <div class="room-map"><canvas width="88" height="88"></canvas></div>
        <div class="room-title-col">
          <div class="room-title-row">
            <h3>\${r.name}</h3>
            <span class="pill \${r.category}">\${CAT_LABELS[r.category]}</span>
            <span class="pill \${r.allowEnemies ? 'combat' : 'safe'}">\${r.allowEnemies ? (r.enemyBonus > 0 ? 'Düşman +' + r.enemyBonus : 'Düşmanlı') : 'Güvenli / Özel'}</span>
          </div>
          <div class="room-id">\${r.id}</div>
          <div class="room-meta-line">
            <span>Min Boyut: <strong>\${r.minWidth}×\${r.minHeight}</strong></span>
            <span>Kat Başına: <strong>≤ \${r.maxPerFloor}</strong></span>
            <span>Ağırlık: <strong>\${r.weight}</strong></span>
          </div>
        </div>
      </div>
      <div class="room-blocks">
        <div class="r-block gain">
          <span class="lbl">Ne Sağlar / Ödül</span>
          <ul>\${det.gains.map((g) => \`<li>\${g}</li>\`).join('')}</ul>
        </div>
        <div class="r-block risk">
          <span class="lbl">Risk / Tuzak / Gizli Mekanik</span>
          <ul>\${det.risks.map((x) => \`<li>\${x}</li>\`).join('')}</ul>
        </div>
        <div class="r-block inter">
          <span class="lbl">Oynanış Rolü</span>
          <div>\${det.synergy}</div>
        </div>
      </div>
    \`;
    drawRoomBlueprint(card.querySelector('canvas'), r.id);
    grid.appendChild(card);
  }
}

function renderProfiles() {
  const wrap = document.getElementById('profileTableWrap');
  const ENEMY_TR = {
    rat: 'Kül Sıçanı', slime: 'Gölge Balçığı', skeleton: 'İskelet', wraith: 'Gölge Tayfı',
    warden: 'Boşluk Muhafızı', crypt_archer: 'Mahzen Okçusu', spore_sac: 'Spor Kesesi',
    grave_priest: 'Mezar Rahibi', chain_warden: 'Zincirli Gardiyan',
    cistern_stalker: 'Sarnıç Avcısı', drowned_bellman: 'Boğulmuş Çan Taşıyıcı', cistern_mother: 'Sarnıç Anası',
    ember_beetle: 'Köz Böceği', rune_golem: 'Rün Golemi', forge_master: 'Ocak Ustası',
    moon_monk: 'Ay Keşişi', mirror_wraith: 'Ayna Tayfı', eclipsed_priestess: 'Tutulmuş Rahibe',
    memory_self: 'Kendi Hatıran',
    crypt_bat: 'Mezar Yarasası', cistern_crab: 'Taşkabuk Yengeç', cinder_hound: 'Köz Tazısı', moon_moth: 'Ay Güvesi', memory_echo: 'Unutulmuş Yankı',
  };
  const rows = FLOOR_PROFILES.map((p) => {
    const depthTxt = p.maxDepth >= 99 ? \`Kat \${p.minDepth}+\` : p.minDepth === p.maxDepth ? \`Kat \${p.minDepth}\` : \`Kat \${p.minDepth}–\${p.maxDepth}\`;
    const quotas = p.quotas.map((q) => {
      const nm = ROOM_REGISTRY[q.roomType]?.name ?? q.roomType;
      const pct = q.chance !== undefined && q.minCount === 0 ? \` (%\${Math.round(q.chance * 100)})\` : q.minCount >= 1 ? ' (Garanti)' : '';
      return \`\${nm}: \${q.minCount}–\${q.maxCount}\${pct}\`;
    }).join('<br>');
    const opt = p.optionalPool.map((id) => ROOM_REGISTRY[id]?.name ?? id).join(' · ');
    const en = p.enemyWeights.map((e) => \`\${ENEMY_TR[e.kind] || e.kind} %\${Math.round((e.weight / p.enemyWeights.reduce((s, x) => s + x.weight, 0)) * 100)}\`).join(' · ');
    return \`
      <tr>
        <td><strong>\${depthTxt}</strong><br><span class="room-id">\${p.id}</span></td>
        <td style="white-space:nowrap;">\${p.mapWidth}×\${p.mapHeight}<br><small style="color:var(--muted)">\${p.roomCountMin}–\${p.roomCountMax} oda (≤\${p.maxSpecialRooms} özel)</small></td>
        <td>\${quotas}</td>
        <td style="color:var(--muted);font-size:11.5px;">\${opt}</td>
        <td><strong>\${p.threatMin}–\${p.threatMax} tehdit</strong> (tavan \${p.maxActiveEnemies})<br><small style="color:var(--muted)">\${en}</small></td>
      </tr>
    \`;
  }).join('');

  wrap.innerHTML = \`
    <table>
      <thead>
        <tr>
          <th>Kat Aralığı</th>
          <th>Harita &amp; Oda</th>
          <th>Garantili / Kotalı Odalar</th>
          <th>Opsiyonel Oda Havuzu</th>
          <th>Düşman Bütçesi &amp; Havuzu</th>
        </tr>
      </thead>
      <tbody>\${rows}</tbody>
    </table>
  \`;
}

function renderGaps() {
  const g = document.getElementById('gapGrid');
  g.innerHTML = MISSING_ROOM_IDEAS.map((m) => \`
    <div class="gap-card">
      <strong>+ \${m.title}</strong>
      <p>\${m.desc}</p>
    </div>
  \`).join('');
}

document.querySelectorAll('#catFilters .btn').forEach((b) => {
  b.addEventListener('click', () => {
    activeCat = b.dataset.cat;
    document.querySelectorAll('#catFilters .btn').forEach((x) => x.classList.toggle('active', x === b));
    renderRooms();
  });
});
document.getElementById('searchBox').addEventListener('input', (e) => {
  searchTerm = e.target.value;
  renderRooms();
});

renderSummary();
renderRooms();
renderProfiles();
renderGaps();
</script>
</body>
</html>`;

const outPath = resolve(root, 'çıktı/odalar-raporu.html');
writeFileSync(outPath, html, 'utf8');
console.log(`Rooms report built OK (${(html.length / 1024).toFixed(1)} KB) -> çıktı/odalar-raporu.html`);
