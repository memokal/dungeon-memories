import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();

const entryCode = `
import { drawMonsterCraft } from './src/render/art.ts';
import { createEnemyForDepth, ENEMY_DROP_MULTIPLIER, getDepthLootBand } from './src/core/dungeon.ts';
import { FLOOR_PROFILES } from './src/core/rooms.ts';
import { FAMILIES, KIND_SPECS, getBaseAffinity, getEnemyScale } from './src/core/bestiary.ts';

window.__DM_MONSTERS__ = {
  drawMonsterCraft,
  createEnemyForDepth,
  ENEMY_DROP_MULTIPLIER,
  getDepthLootBand,
  FLOOR_PROFILES,
  FAMILIES, KIND_SPECS, getBaseAffinity, getEnemyScale,
};
`;

const bundled = await build({
  stdin: { contents: entryCode, resolveDir: root, loader: 'ts' },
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
<title>Dungeon Memories — Canavar Raporu</title>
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
    --violet: #c796ff;
    --muted: #98a6c4;
    --text: #eef3fc;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: radial-gradient(circle at 50% 0%, #161d33 0%, var(--bg) 60%);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.46;
    padding: 20px 14px 64px;
  }
  .wrap { max-width: 1320px; margin: 0 auto; }

  header {
    background: linear-gradient(180deg, rgba(28,36,60,0.92), rgba(14,18,30,0.96));
    border: 1.5px solid #756039;
    border-radius: 12px;
    padding: 18px 22px;
    margin-bottom: 16px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.55);
  }
  header h1 { font-size: clamp(19px, 2.8vw, 26px); color: var(--gold); margin-bottom: 6px; letter-spacing: 0.4px; }
  header p { font-size: 13px; color: var(--muted); max-width: 1020px; }
  header p strong { color: #eef3fc; }

  .summary-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
    gap: 10px;
    margin-bottom: 16px;
  }
  .sum-card {
    background: var(--panel);
    border: 1.5px solid var(--border);
    border-radius: 9px;
    padding: 11px 13px;
  }
  .sum-card small { display: block; font-size: 10.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.4px; }
  .sum-card strong { font-size: 20px; color: var(--gold); }
  .sum-card span { display: block; font-size: 11px; color: #b9c8eb; margin-top: 2px; }

  .controls {
    display: flex; flex-wrap: wrap; gap: 10px; align-items: center; justify-content: space-between;
    background: var(--panel); border: 1.5px solid var(--border); border-radius: 10px;
    padding: 11px 14px; margin-bottom: 16px; position: sticky; top: 8px; z-index: 20;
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

  .sec-banner {
    display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px;
    margin: 22px 0 10px; padding-bottom: 6px; border-bottom: 1.5px solid rgba(242,190,84,0.34);
  }
  .sec-banner h2 { font-size: 17.5px; color: var(--gold); }
  .sec-banner span { font-size: 12px; color: var(--muted); }

  .monster-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(370px, 1fr));
    gap: 13px;
    margin-bottom: 18px;
  }
  .m-card {
    background: linear-gradient(180deg, #13192b 0%, #0b0f1b 100%);
    border: 1.5px solid #354163;
    border-radius: 11px;
    padding: 13px 14px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .m-card.special { border-color: #6b5230; }
  .m-card-top { display: flex; gap: 13px; align-items: center; }
  .m-stage {
    width: 96px; height: 96px; flex-shrink: 0; border-radius: 8px;
    background: radial-gradient(circle at 50% 60%, #242f4f 0%, #0d1221 76%);
    border: 1.5px solid #424f75;
    display: flex; align-items: center; justify-content: center;
    cursor: pointer; position: relative;
  }
  .m-stage canvas { width: 88px; height: 88px; display: block; }
  .m-stage-tag {
    position: absolute; bottom: 3px; font-size: 8.5px; font-weight: 800;
    color: var(--muted); background: rgba(7,9,18,0.78); padding: 1px 5px; border-radius: 3px;
  }
  .m-head { flex: 1; min-width: 0; }
  .m-head h3 { font-size: 16px; color: #fff; margin-bottom: 4px; }
  .pill {
    display: inline-block; font-size: 10px; font-weight: 800; padding: 1.5px 6px;
    border-radius: 4px; margin: 1px 3px 2px 0; white-space: nowrap;
  }
  .pill.std { background: rgba(107,228,255,0.14); color: #99f0ff; border: 1px solid rgba(107,228,255,0.34); }
  .pill.room { background: rgba(242,190,84,0.16); color: #ffe399; border: 1px solid rgba(242,190,84,0.42); }
  .pill.test { background: rgba(152,166,196,0.14); color: #c4d0eb; border: 1px solid rgba(152,166,196,0.34); }
  .pill.slash { background: rgba(255,184,77,0.16); color: #ffd085; border: 1px solid rgba(255,184,77,0.35); }
  .pill.pierce { background: rgba(107,228,255,0.16); color: #99f0ff; border: 1px solid rgba(107,228,255,0.35); }
  .pill.crush { background: rgba(255,118,136,0.16); color: #ff9ead; border: 1px solid rgba(255,118,136,0.35); }
  .pill.magic { background: rgba(199,150,255,0.16); color: #debaff; border: 1px solid rgba(199,150,255,0.4); }
  .pill.fire { background: rgba(255,120,60,0.18); color: #ffaa75; border: 1px solid rgba(255,120,60,0.42); }

  .m-stats {
    display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px;
  }
  .m-kv {
    background: #090d18; border: 1px solid #25304d; border-radius: 6px;
    padding: 5px 7px; text-align: center;
  }
  .m-kv small { display: block; font-size: 9.5px; color: var(--muted); text-transform: uppercase; }
  .m-kv strong { font-size: 13px; color: #fff; }
  .m-kv strong.hp { color: #ff8599; }
  .m-kv strong.dmg { color: #ffd085; }
  .m-kv strong.def { color: #8af2b8; }
  .m-kv strong.xp { color: #6be4ff; }

  .m-details {
    font-size: 11.8px; color: #cdd8f2; display: flex; flex-direction: column; gap: 4px;
    border-top: 1px solid #232c47; padding-top: 8px;
  }
  .m-details strong { color: var(--gold); }
  .m-counter {
    background: rgba(107,228,255,0.07); border: 1px solid rgba(107,228,255,0.24);
    border-radius: 6px; padding: 6px 9px; font-size: 11.5px; color: #bfefff;
  }

  .table-wrap {
    overflow-x: auto; border: 1px solid var(--border); border-radius: 9px;
    background: var(--panel); margin-bottom: 14px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 12.2px; }
  th {
    text-align: left; padding: 8px 10px; background: #171e32; color: var(--gold);
    font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.4px;
    border-bottom: 1px solid #344061; white-space: nowrap;
  }
  td { padding: 8px 10px; border-bottom: 1px solid #202840; vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  .num { text-align: center; font-variant-numeric: tabular-nums; font-weight: 800; white-space: nowrap; }

  .gap-grid {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 10px;
  }
  .gap-card {
    background: #0d1221; border: 1.5px dashed #4a5980; border-radius: 9px; padding: 11px 13px;
  }
  .gap-card h4 { font-size: 13px; color: var(--cyan); margin-bottom: 4px; }
  .gap-card p { font-size: 11.8px; color: var(--muted); }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>DUNGEON MEMORIES — CANAVAR RAPORU</h1>
    <p>Oyundaki tüm <strong>5 Bölge / 25 Kat</strong> kadrosu (<strong>28 aktif yaratık + 1 Eğitim Kuklası</strong>): 19 Biom Yaratığı, 4 Özel Oda Yaratığı ve 5 Biom Patronu canlı görselleri, türü, zaaf ve dirençleri, kat ölçeklemesi ve taktik karşılıklarıyla tek sayfada özetlendi.</p>
  </header>

  <div class="summary-strip" id="summaryStrip"></div>

  <div class="controls">
    <div class="ctrl-group" id="catFilters">
      <button class="btn active" data-cat="all">Tümü (29)</button>
      <button class="btn" data-cat="standard">Biom Yaratıkları (19)</button>
      <button class="btn" data-cat="room">Özel Oda &amp; Patronlar (9)</button>
      <button class="btn" data-cat="test">Test (1)</button>
    </div>
    <div class="ctrl-group" id="depthFilters">
      <span style="font-size:11.5px;color:var(--muted);font-weight:700;">Önizleme Katı:</span>
      <button class="btn active" data-d="1">Kat 1</button>
      <button class="btn" data-d="3">Kat 3</button>
      <button class="btn" data-d="5">Kat 5</button>
      <button class="btn" data-d="8">Kat 8</button>
      <button class="btn" data-d="12">Kat 12</button>
      <button class="btn" data-d="16">Kat 16</button>
    </div>
  </div>

  <div class="sec-banner">
    <h2>Canavar Kartları (Görsele Tıklayıp Durumu Değiştir)</h2>
    <span id="depthSubtitle">Seçili Kat: Kat 1 · Ölçek: ×1.00</span>
  </div>
  <div class="monster-grid" id="monsterGrid"></div>

  <div class="sec-banner">
    <h2>Katlara Göre Can / Hasar Ölçekleme Tablosu</h2>
    <span>Sabit Koruma tüm katlarda sabit kalır · Can ve Hasar ilk altı katta kat başına %16, sonra %6 artar</span>
  </div>
  <div class="table-wrap" id="scaleTableWrap"></div>

  <div class="sec-banner">
    <h2>Kat Profilleri &amp; Doğma Ağırlıkları (FLOOR_PROFILES)</h2>
    <span>Hangi katta hangi canavar ne sıklıkla doğar ve yeniden doğma (respawn) kuralları</span>
  </div>
  <div class="table-wrap" id="profileTableWrap"></div>

</div>

<script>${libJs}</script>
<script>
const { drawMonsterCraft, createEnemyForDepth, ENEMY_DROP_MULTIPLIER, getDepthLootBand, FLOOR_PROFILES, FAMILIES, KIND_SPECS, getBaseAffinity, getEnemyScale } = window.__DM_MONSTERS__;

const DMG_TYPE_TR = { slash: 'Kesme', pierce: 'Delme', crush: 'Ezme' };
const ELEM_TR = { dark: 'Karanlık', fire: 'Ateş', water: 'Su', earth: 'Toprak', air: 'Hava', light: 'Aydınlık' };

const MONSTERS = [
  {
    kind: 'crypt_bat', cat: 'standard', catLbl: 'Unutulmuş Mahzen',
    spawnWhere: '',
    sleepChance: '%55 Uyur (tavanda asılı)',
    behavior: 'Uçar: tuzağa basmaz, suda dengesi bozulmaz. Turda iki kare atılır, ısırınca kaçar.',
    dropInfo: 'Canavar ganimeti veya %55 Altın.',
    counter: 'Peşinden koşma; dönüşünü bekle ya da menzille indir.',
  },
  {
    kind: 'cistern_crab', cat: 'standard', catLbl: 'Boğuk Sarnıç',
    spawnWhere: '',
    sleepChance: '%55 Uyur',
    behavior: 'Kıskacı %35 ihtimalle 1 tur yürütmez. Canı yarıya inince 2 tur kabuğuna çekilir (+4 koruma).',
    dropInfo: 'Canavar ganimeti veya %55 Altın.',
    counter: 'Ezen bir darbe kabuğu açar ve 1 tur sersemletir.',
  },
  {
    kind: 'cinder_hound', cat: 'standard', catLbl: 'Köz Ocakları',
    spawnWhere: '',
    sleepChance: '%40 Uyur',
    behavior: '2–4 kareden bir tur gerilir, sonra durduğun kareye atılır (1,5× hasar) ve arkasında ateş bırakır.',
    dropInfo: 'Canavar ganimeti veya %55 Altın.',
    counter: 'Gerildiği tur kareden çekil: boşa düşer ve sıradaki vuruşun sürpriz kritik olur. Su onu söndürür.',
  },
  {
    kind: 'moon_moth', cat: 'standard', catLbl: 'Ay Tapınağı',
    spawnWhere: '',
    sleepChance: '%45 Uyur',
    behavior: 'Uçar ve yalpalar. Işık tozu isabet ederse 3 Mana götürür.',
    dropInfo: 'Canavar ganimeti veya %55 Altın.',
    counter: 'Ateş 2×, karanlık 1,5× işler. Mananı önce harca.',
  },
  {
    kind: 'memory_echo', cat: 'standard', catLbl: 'Hatıra Sarayı',
    spawnWhere: '',
    sleepChance: '%40 Uyur',
    behavior: 'Son yediği hasar türünü hatırlar: ona 0,5×, başkasına 1,5× karşılık verir ve kendi vuruşu da o türe döner. Rengi neyi hatırladığını gösterir.',
    dropInfo: 'Canavar ganimeti veya %55 Altın.',
    counter: 'Aynı şeyle iki kez vurma: silah ve büyüyü sırayla kullan.',
  },
  {
    kind: 'rat', cat: 'standard', catLbl: 'Standart · Kat 1–3',
    spawnWhere: 'Kat 1 (%52), Kat 2–3 (%22)',
    sleepChance: '%65 Uyur',
    behavior: 'Hızlı erken zindan avcısı. Vuruşları %25 ihtimalle 3 tur Kanama (1-1-1) açar.',
    dropInfo: 'Canavar ganimeti (×0.85 · Tüketim ağırlıklı) veya %55 Altın.',
    counter: '0 Koruma — en hafif silahlar bile tam hasar vurur. Sessiz yaklaşıp sürpriz kritikle tek atılabilir.',
  },
  {
    kind: 'slime', cat: 'standard', catLbl: 'Standart · Tüm Katlar',
    spawnWhere: 'Kat 1 (%32), Kat 2–3 (%28), Kat 4+ (%18)',
    sleepChance: '%45 Uyur',
    behavior: 'Sadece yakın mesafede Ezme hasarı vurur (uzak saldırısı yok). 15 Can ve 1 Koruma taşır; duyma menzili düşüktür (3 kare).',
    dropInfo: 'Canavar ganimeti (×1.00 · İksir/Parşömen yatkın) veya %55 Altın.',
    counter: '1 Koruma · Mesafeli ok veya büyüyle hasar almadan indirilebilir; Aydınlık büyüsü +%50 ekstra hasar vurur.',
  },
  {
    kind: 'skeleton', cat: 'standard', catLbl: 'Standart · Kat 2+',
    spawnWhere: 'Kat 2–3 (%30), Kat 4+ (%32)',
    sleepChance: '%65 Uyur',
    behavior: '30 Can ve 2 Sabit Koruma taşır. Ezme (Crush) hasarından 2× hasar alır! Öldüğünde bitişik 1 kareye 3 Delme Kemik Patlaması vurur.',
    dropInfo: 'Canavar ganimeti (×1.15 · Silah/Zırh yatkın) veya %55 Altın.',
    counter: 'Topuz, Balyoz, Yumruk veya Asa (Ezme 2×!) kemiklerini paramparça eder. Kemik patlamasından kaçmak için 2 kare menzil veya İttirme kullan.',
  },
  {
    kind: 'wraith', cat: 'standard', catLbl: 'Standart · Tüm Katlar',
    spawnWhere: 'Kat 1 (%16), Kat 2–3 (%20), Kat 4+ (%22)',
    sleepChance: '%35 Uyur',
    behavior: '8 Can · Normal fiziksel saldırıları tamamen DURDURUR ve kendi vuruşları KORUMAYLA ENGELLENMEZ (zırhı deler)! Yalnızca Sürpriz Saldırı veya Büyü ile hasar alır. 2–4 kareden %28 Karanlık büyü atar.',
    dropInfo: 'Canavar ganimeti (×1.25 · Parşömen/Kitap/Takı) veya %55 Altın.',
    counter: 'Düşük canı (8) sayesinde tek bir kapı sürpriz kritiği veya büyüyle (özellikle Aydınlık +%50) hızla yok edilir!',
  },
  {
    kind: 'warden', cat: 'standard', catLbl: 'Elit · Kat 2+ Çıkış / Kat 4+',
    spawnWhere: 'Kat 2+ Çıkış Odası · Kat 4+ (%28)',
    sleepChance: '%65 Uyur',
    behavior: 'Ağır zırhlı (3 Koruma) elit muhafız. Yakında %42 ihtimalle 1 tur baltasını şarj edip 2× Ağır Darbe indirir; 2–4 kareden %28 Ateş büyüsü atar. Su ve Aydınlık elementinden 2× hasar alır!',
    dropInfo: 'Canavar ganimeti (×1.45 · +1 kat kalite bonusu!) veya %55 Altın.',
    counter: 'Su (Ayaz İğnesi 2× + Donma) ve Aydınlık (Şafak Mühürü 2×) büyüleri eritir! Şarj animasyonunda 1 adım geri çekil veya Taş Kapanı ile sersemlet.',
  },
  {
    kind: 'crypt_archer', cat: 'standard', catLbl: 'Standart · Kat 2+',
    spawnWhere: 'Kat 2–3 (%16), Kat 4 (%18), Kat 6+ (%12)',
    sleepChance: '%45 Uyur',
    behavior: 'Atış öncesi 1 tur boyunca görünür kırmızı-altın nişan hattı çizer; sütun ve kapalı kapı oku keser. Oyuncu ≤2 kareye yaklaşırsa 1 adım geri çekilir.',
    dropInfo: 'Canavar ganimeti (×1.10 · Tüketim/Ekipman) veya %55 Altın.',
    counter: 'Nişan hattını görünce sütun arkasına geç veya kapıyı kapat. Hızlı yaklaşıp köşeye sıkıştırırsan geri adım atamaz!',
  },
  {
    kind: 'spore_sac', cat: 'standard', catLbl: 'Standart · Kat 2+',
    spawnWhere: 'Kat 2–3 (%14), Kat 4 (%14), Kat 6+ (%10)',
    sleepChance: '%35 Uyur',
    behavior: 'Yavaş (2 turda 1 hareket eder) ve kırılgan (13 Can). Öldüğünde 3×3 alanda 2 tur süren Zehir Bulutu (2/tur) patlatır — hem oyuncuya hem canavarlara hasar verir!',
    dropInfo: 'Canavar ganimeti (×0.95 · İksir/Parşömen yatkın) veya %55 Altın.',
    counter: 'Ok, büyü veya İttirme ile uzaktan patlat — hatta kalabalık canavar grubunun ortasında patlatıp düşmanları birbirine kırdır!',
  },
  {
    kind: 'grave_priest', cat: 'standard', catLbl: 'Standart · Kat 4+',
    spawnWhere: 'Kat 4 (%16), Kat 6+ (%12)',
    sleepChance: '%40 Uyur',
    behavior: 'Saldırmaz, mesafesini korur. Ölü bir iskeletin yerine 2 turluk görünür mor ayin bağı açarak iskeleti diriltir; Rahibe vurmak ayini anında bozar!',
    dropInfo: 'Canavar ganimeti (×1.30 · Büyü Kitabı/Parşömen/Takı) veya %55 Altın.',
    counter: 'Önce Rahibi hedef al veya mor ayin bağını görünce ok/büyü/yakın vuruşla ayinini böl. İskeletleri yakıp tüketmek yerine Rahibi indir.',
  },
  {
    kind: 'chain_warden', cat: 'room', catLbl: 'Patron · Kat 5 Arenası',
    spawnWhere: 'Kat 5 — Zincirli Gardiyan Arenası (4 Sütunlu Özel Kat)',
    sleepChance: 'Uyanık Patron (3 Aşama)',
    behavior: 'Aşama 1 (>%60): 2 tur zincir çevirip 5 kare düz hatta kırbaçlar (sütun durdurur). Aşama 2 (≤%60): Kırbacı sütuna çarparsa zinciri takılıp 1 tam tur Sersem/açık kalır! Aşama 3 (≤%30): Zincirleri kırar, hızlanır (2 turda 1 ekstra adım), koruması 3→1 düşer.',
    dropInfo: 'Yenildiğinde 1 adet GARANTİLİ Artifakt düşürür!',
    counter: 'Aşama 1–2’de kırmızı kırbaç hattını 4 sütundan birinin arkasına çek — Aşama 2’de sütuna takılıp sersemlediğinde en ağır darbeni indir! Aşama 3’te savunması 1’e düştüğünden hızlıca bitir.',
  },
  {
    kind: 'cistern_stalker', cat: 'standard', catLbl: 'Bölge 2 · Boğuk Sarnıç (Kat 6–9)',
    spawnWhere: 'Boğuk Sarnıç (%28), Hatıra Sarayı (%14)',
    sleepChance: '%40 Uyur · Suda Gizli',
    behavior: 'Su içinde yarı saydam pusuda gizlenir; 2–3 kare mesafeden oyuncuyu kıyıdan suya doğru çeker!',
    dropInfo: 'Canavar ganimeti (×1.20) veya %55 Altın.',
    counter: 'Suya yaklaştığında mesafeli vuruş veya Buzla dondurarak pususunu boz; suya düştüğünde geri adım at.',
  },
  {
    kind: 'drowned_bellman', cat: 'standard', catLbl: 'Bölge 2 · Boğuk Sarnıç (Kat 6–9)',
    spawnWhere: 'Boğuk Sarnıç (%22), Hatıra Sarayı (%12)',
    sleepChance: '%45 Uyur',
    behavior: 'Her 3 turda bir bronz çanını çalarak 8 kare içindeki tüm uyuyan canavarları uyandırır!',
    dropInfo: 'Canavar ganimeti (×1.25) veya %55 Altın.',
    counter: 'Sürpriz saldırı veya sersemletme (Taş Kapanı / Topuz) ile çanını çalmadan sustur.',
  },
  {
    kind: 'cistern_mother', cat: 'room', catLbl: 'Patron · Kat 10 (Boğuk Sarnıç)',
    spawnWhere: 'Kat 10 — Boğuk Sarnıç Patron Arenası',
    sleepChance: 'Uyanık Patron (2 Aşama)',
    behavior: 'Gelgit büyüsüyle zemini suya boğar; canı %50 altına inince suları kabartıp balçık çıkarır.',
    dropInfo: 'Garantili Artifakt ödülü düşürür.',
    counter: 'Su direnci veya Buz büyüsüyle su avantajını kendi lehine çevir; sütun arkası siper kullan.',
  },
  {
    kind: 'ember_beetle', cat: 'standard', catLbl: 'Bölge 3 · Köz Ocakları (Kat 11–14)',
    spawnWhere: 'Köz Ocakları (%28)',
    sleepChance: '%35 Uyur',
    behavior: 'Ateşli hızlı böcek; suya girince veya Su büyüsü yiyince söner (2× hasar alır ve saldırısı yarıya düşer!).',
    dropInfo: 'Canavar ganimeti (×0.90) veya %55 Altın.',
    counter: 'Su Banyosu Kolyesi veya Ayaz İğnesi anında söndürür!',
  },
  {
    kind: 'rune_golem', cat: 'standard', catLbl: 'Bölge 3 · Köz Ocakları (Kat 11+)',
    spawnWhere: 'Köz Ocakları (%24), Ay Tapınağı (%18), Hatıra Sarayı (%18)',
    sleepChance: '%55 Uyur',
    behavior: '4 Koruma ve %55 Büyü Koruması taşır! Büyüleri sıkça durdurur ama Ezme (Crush) hasarından 2× hasar alır.',
    dropInfo: 'Canavar ganimeti (×1.45) veya %55 Altın.',
    counter: 'Topuz/Balyoz/Yumruk (Ezme 2×!) veya Kat 11+ itibarıyla açılan Mühür Kıran Kolye ile parçala.',
  },
  {
    kind: 'forge_master', cat: 'room', catLbl: 'Patron · Kat 15 (Köz Ocakları)',
    spawnWhere: 'Kat 15 — Köz Ocakları Patron Arenası',
    sleepChance: 'Uyanık Patron',
    behavior: '1 tur hazırlıklı devasa alevli Örs Darbesi indirir ve zemini yakar; su havuzlarına çekilince veya Su büyüsüyle zırhı 4→1 düşer!',
    dropInfo: 'Garantili Artifakt ödülü düşürür.',
    counter: 'Arenadaki iki su havuzuna çek veya Ayaz İğnesi ile soğutup zırhını kır.',
  },
  {
    kind: 'moon_monk', cat: 'standard', catLbl: 'Bölge 4 · Ay Tapınağı (Kat 16–24)',
    spawnWhere: 'Ay Tapınağı (%28), Hatıra Sarayı (%18)',
    sleepChance: '%45 Uyur',
    behavior: 'Ay ışığı huzmesinde dururken +3 Hasar ve +1 Koruma kazanır; gölgeye çekilince zayıflar.',
    dropInfo: 'Canavar ganimeti (×1.30) veya %55 Altın.',
    counter: 'Hava Darbesi / Topuz ile ay huzmesinden dışarı it veya gölgedeki koridora çek.',
  },
  {
    kind: 'mirror_wraith', cat: 'standard', catLbl: 'Bölge 4 · Ay Tapınağı (Kat 16–24)',
    spawnWhere: 'Ay Tapınağı (%24), Hatıra Sarayı (%18)',
    sleepChance: '%35 Uyur',
    behavior: 'Oyuncunun attığı son büyüyü 1 tur hazırlıkla aynasından geri yansıtır (%25 Büyü Koruması); hayalet vuruşları zırhla engellenmez!',
    dropInfo: 'Canavar ganimeti (×1.35) veya %55 Altın.',
    counter: 'Fiziksel silahlarla indir veya yansıma hazırlığında sütun arkasına geç.',
  },
  {
    kind: 'eclipsed_priestess', cat: 'room', catLbl: 'Patron · Kat 20 (Ay Tapınağı)',
    spawnWhere: 'Kat 20 — Ay Tapınağı Patron Arenası',
    sleepChance: 'Uyanık Patron (2 Aşama)',
    behavior: 'Ay ışığı huzmeleri arasında ışınlanır; %50 can altında Aydınlık fazından Karanlık fazına geçer.',
    dropInfo: 'Garantili Artifakt ödülü düşürür.',
    counter: 'Büyü Koruması (Gündüz Seti) + yüksek menzilli yay veya hızlı yaklaşma.',
  },
  {
    kind: 'memory_self', cat: 'room', catLbl: 'Son Patron · Kat 25 (Hatıra Sarayı)',
    spawnWhere: 'Kat 25 — Hatıra Sarayı Final Arenası',
    sleepChance: 'Son Patron (Zafer Kapısı)',
    behavior: 'Oyuncunun kendi silah türü, hasarı ve korumasını yansıtarak savaşır; %50 altında Hatıra Yankısı büyüsü açar!',
    dropInfo: 'Yenildiğinde 25. Kat Zafer Ekranı açılır!',
    counter: 'Tüm zindanda topladığın iksir, artifakt ve efsunlu ekipmanlarla kendi yansımanı aş.',
  },
  {
    kind: 'statue', cat: 'room', catLbl: 'Özel Oda · Demirci',
    spawnWhere: 'Demirci Odası (Örs yanında 1 heykel)',
    sleepChance: 'Pasif (Vurmadıkça Uyanmaz)',
    behavior: 'Taş heykel kılığında hareketsiz bekler. Vurulmadıkça saldırmaz; uyanırsa 3 Koruma ve yüksek Ezme hasarıyla savaşır.',
    dropInfo: '%30 ihtimalle garanti Bileme Taşı düşürür.',
    counter: 'Önce çevreyi temizle, hazırlanınca sürpriz kritikle açılış yap; Zırh Delme / Büyü 3 Korumasını aşar.',
  },
  {
    kind: 'duelist', cat: 'room', catLbl: 'Özel Oda · Düellocu Salonu',
    spawnWhere: 'Düellocu Salonu (Garanti 1)',
    sleepChance: 'Onurlu Pasif (Tahrik Edilince)',
    behavior: '45 Can & 3 Koruma · Vurmadıkça saldırmaz (anahtarı çalıp 5–6 tur bırakmazsan Nişancıyla saldırır). Tüm 6 elementten 2× hasar alır!',
    dropInfo: 'Garanti Çelik (-1) ve üzeri kaliteli ekipman düşürür!',
    counter: 'Fiziksel düelloda çok tanktır (45 Can · 3 Koruma), fakat büyüye karşı aşırı kırılgandır — her türlü element büyüsü ve iksir 2× vurur!',
  },
  {
    kind: 'duelist_archer', cat: 'room', catLbl: 'Özel Oda · Düellocu Salonu',
    spawnWhere: 'Düellocu Salonu (%55 Düellocu yanında)',
    sleepChance: 'Pasif (Düellocuyla Müttefik)',
    behavior: 'Düellocuya veya kendisine saldırıldığında uyanır. 4 kare menzilden düz hat ok atışı yapar (1 Koruma).',
    dropInfo: 'Garanti Düellocu Altın Kesesi (55–95 × Kat Altın).',
    counter: 'Sütun/masa arkasına saklanıp yakına çek veya büyü/yay ile ilk hedef olarak indir.',
  },
  {
    kind: 'deer', cat: 'room', catLbl: 'Özel Oda · Yemek Odası',
    spawnWhere: 'Yemek Odası / Av Korusu (1–2 adet)',
    sleepChance: 'Barışçıl Otlama (Kaçan)',
    behavior: 'Saldırmaz! Sakin sakin çimenlikte otlar; saldırı yediğinde veya alev aldığında panikleyip kapalı kapıları bile açarak odadan fırlar ve tüm zindan katında koşarak kaçar!',
    dropInfo: 'Normal ölürse Çiğ Geyik Eti (+35 Tokluk) · Yanarak ölürse Pişmiş Geyik Eti (+75 Tokluk & +8 Can)!',
    counter: 'Çimenleri Ateş büyüsü veya Ateş İksiri ile tutuşturarak yakmak ya da köşeye sıkıştırıp Alev Oku ile indirmek anında Pişmiş Geyik Eti verir.',
  },
  {
    kind: 'dummy', cat: 'test', catLbl: 'Test · Kukla Odası',
    spawnWhere: 'Kukla Odası (Test Modu)',
    sleepChance: 'Sabit Hedef',
    behavior: 'Saldırmaz, hareket etmez, canı 100’ün altına inince anında 9999’a yenilenir. Hasar, kritik, lanet ve büyü testi içindir.',
    dropInfo: 'Düşürmez.',
    counter: 'Her silahı, zırh kırıcıyı ve büyüyü güvenle ölçmek için kullanılır.',
  },
];

let activeCat = 'all';
let activeDepth = 1;
const cardStates = new Map();

function renderSummary() {
  const band = getDepthLootBand(activeDepth);
  const scale = getEnemyScale(activeDepth).toFixed(2);
  document.getElementById('summaryStrip').innerHTML = \`
    <div class="sum-card"><small>Toplam Yaratık</small><strong>28 + 1</strong><span>19 Biom · 4 Özel Oda · 5 Patron · 1 Kukla</span></div>
    <div class="sum-card"><small>Kat \${activeDepth} Ölçeği</small><strong>×\${scale}</strong><span>Can &amp; Hasar · Koruma sabit</span></div>
    <div class="sum-card"><small>Temel Eşya Düşme</small><strong>%\${Math.round(band.monsterItemChance * 100)}</strong><span>\${band.label} · Canavar çarpanı ×0.85–1.45</span></div>
    <div class="sum-card"><small>Ekipman Lanet Oranı</small><strong style="color:#ff8599">%\${Math.round(band.curseChance * 100)}</strong><span>Kat \${activeDepth} düşen ekipmanlarda</span></div>
  \`;
  document.getElementById('depthSubtitle').textContent = \`Seçili Kat: Kat \${activeDepth} · Ölçek: ×\${scale} · Görsele tıkla: Normal / Uyuyor / Şarj\`;
}

const DMG_ALL = { slash: 'Kesme', pierce: 'Delme', crush: 'Ezme', fire: 'Ateş', water: 'Su', earth: 'Toprak', air: 'Hava', light: 'Işık', dark: 'Karanlık', poison: 'Zehir' };
// Konum metni kat profillerinden hesaplanır; elle yazılan yüzdeler eskimesin.
function whereText(m) {
  const at = FLOOR_PROFILES.filter((p) => p.minDepth % 5 !== 0 && p.enemyWeights.some((e) => e.kind === m.kind)).map((p) => p.minDepth);
  if (!at.length) return m.spawnWhere;
  const runs = []; for (const d of at) { const r = runs[runs.length - 1]; if (r && (d === r[1] + 1)) r[1] = d; else runs.push([d, d]); }
  return 'Kat ' + runs.map(([a, b]) => (a === b ? a : a + '–' + b)).join(', ');
}
function familyRow(kind) {
  const sp = KIND_SPECS[kind]; if (!sp || !sp.family) return '';
  const f = (v) => String(v).replace('.', ',') + '×';
  const list = Object.keys(DMG_ALL).map((d) => [d, getBaseAffinity(kind, d)]);
  const weak = list.filter(([, v]) => v > 1).sort((a, b) => b[1] - a[1]).map(([d, v]) => DMG_ALL[d] + ' ' + f(v)).join(' · ');
  const res = list.filter(([, v]) => v < 1).map(([d, v]) => DMG_ALL[d] + ' ' + (v === 0 ? 'işlemez' : f(v))).join(' · ');
  return '<div><strong>Tür:</strong> ' + FAMILIES[sp.family].name + '</div>' + (weak ? '<div><strong>Zaaf:</strong> ' + weak + '</div>' : '') + (res ? '<div><strong>Direnç:</strong> ' + res + '</div>' : '');
}

function getSampleEnemy(kind, depth) {
  if (kind === 'dummy') {
    return { name: 'Eğitim Kuklası', hp: 9999, maxHp: 9999, dmg: 0, dmgType: 'crush', prot: 0, xpValue: 0, visionRange: 0, hearingRange: 0, sleepNoticeDist: 0 };
  }
  return createEnemyForDepth(kind, depth, 1, 0, 0);
}

const activeCanvases = [];

function renderCards() {
  const grid = document.getElementById('monsterGrid');
  grid.innerHTML = '';
  activeCanvases.length = 0;

  const band = getDepthLootBand(activeDepth);
  const filtered = MONSTERS.filter((m) => activeCat === 'all' || m.cat === activeCat);

  for (const m of filtered) {
    const e = getSampleEnemy(m.kind, activeDepth);
    const mult = ENEMY_DROP_MULTIPLIER[m.kind] ?? 1;
    const effDropPct = m.kind === 'dummy'
      ? '—'
      : (m.kind === 'duelist' || m.kind === 'duelist_archer' || m.kind === 'deer' || m.kind === 'chain_warden')
        ? 'Garanti'
        : \`%\${Math.min(95, Math.round(band.monsterItemChance * mult * 100))}\`;

    const card = document.createElement('div');
    card.className = 'm-card' + (m.cat === 'room' ? ' special' : '');

    const catCls = m.cat === 'standard' ? 'std' : m.cat === 'room' ? 'room' : 'test';
    const dtLbl = DMG_TYPE_TR[e.dmgType] || 'Ezme';
    const elemPill = e.magicElement
      ? \`<span class="pill \${e.magicElement === 'fire' ? 'fire' : 'magic'}">Büyü: \${ELEM_TR[e.magicElement]} (\${e.dmg + 1})</span>\`
      : '';
    const rangePill = e.rangedRange ? \`<span class="pill pierce">Menzil: \${e.rangedRange} Kare</span>\` : '';
    const dmgDisplay = m.kind === 'warden' ? \`\${e.dmg} (Şarj \${e.dmg * 2})\` : String(e.dmg);

    card.innerHTML = \`
      <div class="m-card-top">
        <div class="m-stage" title="Durumu değiştir (Normal / Uyuyor / Şarj)">
          <canvas width="176" height="176"></canvas>
          <span class="m-stage-tag">Normal</span>
        </div>
        <div class="m-head">
          <h3>\${e.name}</h3>
          <div>
            <span class="pill \${catCls}">\${m.catLbl}</span>
            <span class="pill \${e.dmgType}">\${dtLbl}</span>
            \${elemPill}
            \${rangePill}
          </div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">
            Görüş <strong>\${e.visionRange ?? 0}</strong> · Duyma <strong>\${e.hearingRange ?? 0}</strong> · Uyku <strong>\${e.sleepNoticeDist ?? 0}</strong> · \${m.sleepChance}
          </div>
        </div>
      </div>
      <div class="m-stats">
        <div class="m-kv"><small>Can (K\${activeDepth})</small><strong class="hp">\${e.maxHp}</strong></div>
        <div class="m-kv"><small>Hasar</small><strong class="dmg">\${dmgDisplay}</strong></div>
        <div class="m-kv"><small>Koruma</small><strong class="def">\${e.prot}</strong></div>
        <div class="m-kv"><small>TP / Düşme</small><strong class="xp">\${e.xpValue} · \${effDropPct}</strong></div>
      </div>
      <div class="m-details">
        <div><strong>Konum:</strong> \${whereText(m)}</div>
        \${familyRow(m.kind)}
        <div><strong>Mekanik &amp; YZ:</strong> \${m.behavior}</div>
        <div><strong>Ganimet:</strong> \${m.dropInfo}</div>
      </div>
      <div class="m-counter"><strong>Taktik Karşılık:</strong> \${m.counter}</div>
    \`;

    const stage = card.querySelector('.m-stage');
    const cv = stage.querySelector('canvas');
    const tagEl = stage.querySelector('.m-stage-tag');
    if (!cardStates.has(m.kind)) cardStates.set(m.kind, 0);

    const updateTag = () => {
      const st = cardStates.get(m.kind) || 0;
      if (m.kind === 'statue') tagEl.textContent = st % 2 === 0 ? 'Uyanık' : 'Taş Heykel';
      else if (m.kind === 'warden') tagEl.textContent = st % 3 === 0 ? 'Normal' : st % 3 === 1 ? 'Uyuyor' : 'Şarj!';
      else if (m.kind === 'dummy') tagEl.textContent = 'Sabit';
      else tagEl.textContent = st % 2 === 0 ? 'Normal' : 'Uyuyor';
    };
    updateTag();
    stage.addEventListener('click', () => {
      cardStates.set(m.kind, ((cardStates.get(m.kind) || 0) + 1) % 6);
      updateTag();
    });

    activeCanvases.push({ kind: m.kind, ctx: cv.getContext('2d') });
    grid.appendChild(card);
  }
}

function renderScaleTable() {
  const depths = [1, 3, 5, 8, 12, 16];
  const ths = depths.map((d) => \`<th style="text-align:center;">Kat \${d}<br><small style="opacity:.7">Can / Hasar</small></th>\`).join('');
  const rows = MONSTERS.filter((m) => m.kind !== 'dummy').map((m) => {
    const e1 = getSampleEnemy(m.kind, 1);
    const mult = ENEMY_DROP_MULTIPLIER[m.kind] ?? 1;
    const cells = depths.map((d) => {
      const ed = getSampleEnemy(m.kind, d);
      return \`<td class="num" style="\${d === activeDepth ? 'background:rgba(242,190,84,0.12);color:#ffe599;' : ''}">\${ed.maxHp} / \${ed.dmg}</td>\`;
    }).join('');
    return \`
      <tr>
        <td><strong>\${e1.name}</strong><div style="font-size:10.5px;color:var(--muted)">\${m.catLbl}</div></td>
        <td class="num" style="color:var(--good)">\${e1.prot}</td>
        <td class="num">\${DMG_TYPE_TR[e1.dmgType]}\${e1.magicElement ? ' + ' + ELEM_TR[e1.magicElement] : ''}</td>
        <td class="num" style="color:var(--cyan)">\${e1.visionRange}/\${e1.hearingRange}</td>
        <td class="num" style="color:var(--gold)">\${e1.xpValue} TP · ×\${mult.toFixed(2)}</td>
        \${cells}
      </tr>
    \`;
  }).join('');
  document.getElementById('scaleTableWrap').innerHTML = \`
    <table>
      <thead>
        <tr>
          <th>Canavar</th>
          <th style="text-align:center;">Koruma</th>
          <th style="text-align:center;">Hasar Türü</th>
          <th style="text-align:center;">Görüş/Duyma</th>
          <th style="text-align:center;">TP · Drop ×</th>
          \${ths}
        </tr>
      </thead>
      <tbody>\${rows}</tbody>
    </table>
  \`;
}

function renderProfileTable() {
  const nameMap = {
    rat: 'Kül Sıçanı',
    slime: 'Gölge Balçığı',
    skeleton: 'Kalkanlı İskelet',
    wraith: 'Gölge Tayfı',
    warden: 'Boşluk Muhafızı',
    crypt_archer: 'Mahzen Okçusu',
    spore_sac: 'Spor Kesesi',
    grave_priest: 'Mezar Rahibi',
    chain_warden: 'Zincirli Gardiyan',
    cistern_stalker: 'Sarnıç Avcısı',
    drowned_bellman: 'Boğulmuş Çan Taşıyıcı',
    cistern_mother: 'Sarnıç Anası',
    ember_beetle: 'Köz Böceği',
    rune_golem: 'Rün Golemi',
    forge_master: 'Ocak Ustası',
    moon_monk: 'Ay Keşişi',
    mirror_wraith: 'Ayna Tayfı',
    eclipsed_priestess: 'Tutulmuş Rahibe',
    memory_self: 'Kendi Hatıran',
    crypt_bat: 'Mezar Yarasası', cistern_crab: 'Taşkabuk Yengeç', cinder_hound: 'Köz Tazısı', moon_moth: 'Ay Güvesi', memory_echo: 'Unutulmuş Yankı',
  };
  const rows = FLOOR_PROFILES.map((p) => {
    const dLbl = p.maxDepth >= 90 ? \`Kat \${p.minDepth}+\` : p.minDepth === p.maxDepth ? \`Kat \${p.minDepth}\` : \`Kat \${p.minDepth}–\${p.maxDepth}\`;
    const totalW = p.enemyWeights.reduce((s, e) => s + e.weight, 0);
    const mix = p.enemyWeights.map((e) => \`<strong>\${nameMap[e.kind] || e.kind}</strong> %\${Math.round((e.weight / totalW) * 100)}\`).join(' · ');
    return \`
      <tr>
        <td><strong>\${dLbl}</strong><div style="font-size:10.5px;color:var(--muted)">\${p.mapWidth}×\${p.mapHeight} · \${p.roomCountMin}–\${p.roomCountMax} Oda</div></td>
        <td class="num">\${p.threatMin}–\${p.threatMax}</td>
        <td class="num">\${p.maxActiveEnemies}</td>
        <td class="num">Her \${p.respawnIntervalTurns} tur (%\${Math.round(p.respawnChance * 100)})</td>
        <td>\${mix}</td>
      </tr>
    \`;
  }).join('');
  document.getElementById('profileTableWrap').innerHTML = \`
    <table>
      <thead>
        <tr>
          <th>Kat Profili</th>
          <th style="text-align:center;">Tehdit Bütçesi</th>
          <th style="text-align:center;">Maks. Aktif</th>
          <th style="text-align:center;">Yeniden Doğma</th>
          <th>Standart Canavar Ağırlıkları</th>
        </tr>
      </thead>
      <tbody>\${rows}</tbody>
    </table>
  \`;
}

function renderAll() {
  renderSummary();
  renderCards();
  renderScaleTable();
  renderProfileTable();
}

document.querySelectorAll('#catFilters .btn').forEach((b) => {
  b.addEventListener('click', () => {
    activeCat = b.dataset.cat;
    document.querySelectorAll('#catFilters .btn').forEach((x) => x.classList.toggle('active', x === b));
    renderCards();
  });
});

document.querySelectorAll('#depthFilters .btn').forEach((b) => {
  b.addEventListener('click', () => {
    activeDepth = Number(b.dataset.d);
    document.querySelectorAll('#depthFilters .btn').forEach((x) => x.classList.toggle('active', x === b));
    renderAll();
  });
});

renderAll();

function animLoop(now) {
  const t = now / 1000;
  for (const item of activeCanvases) {
    const st = cardStates.get(item.kind) || 0;
    const ctx = item.ctx;
    ctx.clearRect(0, 0, 176, 176);
    ctx.save();
    ctx.scale(1.76, 1.76);
    const opts = { facing: 1 };
    if (item.kind === 'statue') {
      opts.awakened = st % 2 === 0;
    } else if (item.kind === 'warden') {
      if (st % 3 === 1) opts.sleeping = true;
      else if (st % 3 === 2) opts.charging = true;
    } else if (item.kind === 'crypt_archer') {
      if (st % 3 === 1) opts.sleeping = true;
      else if (st % 3 === 2) opts.aiming = true;
    } else if (item.kind === 'grave_priest') {
      if (st % 3 === 1) opts.sleeping = true;
      else if (st % 3 === 2) opts.channeling = true;
    } else if (item.kind === 'chain_warden') {
      if (st % 3 === 1) { opts.bossPhase = 2; opts.bossSpinning = true; }
      else if (st % 3 === 2) { opts.bossPhase = 3; }
      else { opts.bossPhase = 1; }
    } else if (item.kind !== 'dummy' && st % 2 === 1) {
      opts.sleeping = true;
    }
    drawMonsterCraft(ctx, item.kind, t, opts);
    ctx.restore();
  }
  requestAnimationFrame(animLoop);
}
requestAnimationFrame(animLoop);
</script>
</body>
</html>`;

const outPath = resolve(root, 'çıktı/canavarlar-raporu.html');
writeFileSync(outPath, html, 'utf8');
console.log(`Monsters report built OK (${(html.length / 1024).toFixed(1)} KB) -> çıktı/canavarlar-raporu.html`);
