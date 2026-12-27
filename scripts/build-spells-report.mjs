import { writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');

const entrySrc = `
import { drawItemIcon } from './src/render/art';
import { SPELLBOOK_CATALOG, BOOK_TIER_LABELS } from './src/core/dungeon';
import { ROBE_ELEMENT_STYLES } from './src/core/materials';
window.__DM_SPELLS__ = { drawItemIcon, SPELLBOOK_CATALOG, BOOK_TIER_LABELS, ROBE_ELEMENT_STYLES };
`;

const built = await esbuild.build({
  stdin: { contents: entrySrc, resolveDir: root, sourcefile: 'spells-report-entry.ts', loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
  target: 'es2020',
  minify: true,
});

const bundleJs = built.outputFiles[0].text;

const html = `<!doctype html>
<html lang="tr">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Dungeon Memories — Büyü Kitapları &amp; Element Becerileri Raporu</title>
<style>
  :root {
    --bg: #0c0f18;
    --panel: #141928;
    --card: #1a2135;
    --line: #2a3450;
    --text: #e9effc;
    --muted: #93a3c2;
    --gold: #f2be54;
    --purple: #c394ff;
    --green: #6ee7a8;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 24px 18px 48px;
    background: radial-gradient(circle at top, #171e33 0%, var(--bg) 62%);
    color: var(--text);
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
  }
  .wrap { max-width: 1180px; margin: 0 auto; }
  header {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 20px 24px;
    margin-bottom: 20px;
  }
  h1 { margin: 0 0 8px; font-size: 22px; letter-spacing: 0.4px; }
  .sub { margin: 0; color: var(--muted); font-size: 13.5px; line-height: 1.55; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  .chip {
    background: rgba(255,255,255,0.05);
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 4px 11px;
    font-size: 12px;
    color: #cdd8f0;
  }
  .chip.g { border-color: rgba(110,231,168,0.4); color: var(--green); }
  .chip.y { border-color: rgba(242,190,84,0.45); color: var(--gold); }
  .chip.p { border-color: rgba(195,148,255,0.45); color: var(--purple); }
  .elem-grid { display: flex; flex-direction: column; gap: 16px; }
  .elem-card {
    background: var(--panel);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 16px 18px;
  }
  .elem-head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
    padding-bottom: 10px;
    border-bottom: 1px solid rgba(255,255,255,0.07);
  }
  .elem-title { font-size: 17px; font-weight: 800; }
  .elem-role { font-size: 12px; color: var(--muted); }
  .tiers {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 12px;
  }
  @media (max-width: 860px) {
    .tiers { grid-template-columns: 1fr; }
  }
  .tier-box {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 11px;
    padding: 12px;
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .tier-box.empty {
    border-style: dashed;
    border-color: rgba(242, 190, 84, 0.35);
    background: linear-gradient(180deg, rgba(28, 34, 54, 0.85), rgba(18, 22, 36, 0.92));
  }
  .tier-box.empty.t3 {
    border-color: rgba(195, 148, 255, 0.4);
  }
  .slot {
    width: 68px;
    height: 68px;
    flex: 0 0 68px;
    border-radius: 10px;
    background: #101524;
    border: 1px solid #303c5c;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .slot canvas { width: 62px; height: 62px; }
  .info { flex: 1; min-width: 0; }
  .badge {
    display: inline-block;
    font-size: 10.5px;
    font-weight: 700;
    padding: 2px 7px;
    border-radius: 6px;
    margin-bottom: 5px;
  }
  .badge.live { background: rgba(110,231,168,0.16); color: var(--green); }
  .badge.t2 { background: rgba(242,190,84,0.16); color: var(--gold); }
  .badge.t3 { background: rgba(195,148,255,0.18); color: var(--purple); }
  .sp-name { font-size: 14.5px; font-weight: 700; margin-bottom: 4px; }
  .sp-stats { font-size: 11.5px; color: #b7c8e6; margin-bottom: 6px; }
  .sp-desc { font-size: 12px; color: var(--muted); line-height: 1.45; }
  .fields {
    margin-top: 6px;
    font-size: 11px;
    color: #a9b8d6;
    line-height: 1.5;
  }
  .fields code {
    background: rgba(255,255,255,0.07);
    padding: 1px 5px;
    border-radius: 4px;
    color: #dce7ff;
  }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>DUNGEON MEMORIES — BÜYÜ KİTAPLARI &amp; ELEMENT BECERİLERİ RAPORU</h1>
    <p class="sub">
      6 element × 3 kitap kademesi = <strong>18 büyü kitabı</strong>. Her elementin <strong>Tip 1 · Çırak Defteri</strong> şu an aktif (6 büyü);
      <strong>Tip 2 · Usta Cildi (Zeka 3)</strong> ve <strong>Tip 3 · Kadim Mühür (Zeka 5)</strong> olmak üzere toplam <strong>12 boş büyü yuvası</strong>
      yeni becerilerini bekliyor.
    </p>
    <div class="chips">
      <span class="chip g">6 Aktif Temel Büyü (Tip 1 · Zeka 1)</span>
      <span class="chip y">6 Boş Usta Cildi Yuvası (Tip 2 · Zeka 3)</span>
      <span class="chip p">6 Boş Kadim Mühür Yuvası (Tip 3 · Zeka 5)</span>
      <span class="chip">Zeka Bonusu: +%5 Büyü Gücü · +5 Mana · +%5 Büyü Koruması</span>
    </div>
  </header>
  <div class="elem-grid" id="elemGrid"></div>
</div>
<script>${bundleJs}</script>
<script>
const { drawItemIcon, SPELLBOOK_CATALOG, BOOK_TIER_LABELS, ROBE_ELEMENT_STYLES } = window.__DM_SPELLS__;
const ELEM_SYNERGY = {
  fire: 'Çim & ahşap kapı yakar · Buzu eritip buhar çıkarır · Zayıflık: Doğa, Et, Çimen',
  water: 'Ateşi söndürür · Suyu ve kapıları dondurur · Islak/üşümüş hedefi dondurur · Zayıflık: Kor',
  earth: 'Sersemletir · Ağır şarjı bozar · Buz kapıyı kırar · Zayıflık: Golem/Taş/Sert hedefler',
  air: 'İtme + duvara çarpma hasarı · Tuzak/alev tetikleme · Düşük mana ve hızlı tempo',
  light: 'Ölümsüz & hayaletlere ağır hasar · Gizli tuzak/kapı/lahit açığa çıkarır · Kendi üstüne atılabilir',
  dark: 'Can emme & yıpratma · Ay Tapınağı ve kutsal hedeflere karşı güçlü · Yüksek mana maliyeti',
};
const grid = document.getElementById('elemGrid');
for (const sp of SPELLBOOK_CATALOG) {
  const rs = ROBE_ELEMENT_STYLES[sp.spellElement];
  const card = document.createElement('section');
  card.className = 'elem-card';
  card.innerHTML = \`
    <div class="elem-head">
      <div class="elem-title" style="color:\${rs ? rs.badgeColor : '#fff'}">\${rs ? rs.label : sp.spellElement} Elementi</div>
      <div class="elem-role">\${ELEM_SYNERGY[sp.spellElement] || ''}</div>
    </div>
    <div class="tiers">
      <div class="tier-box">
        <div class="slot" data-bt="1"></div>
        <div class="info">
          <div class="badge live">AKTİF · \${BOOK_TIER_LABELS[1]}</div>
          <div class="sp-name">\${sp.spellName} <span style="font-size:11px;color:#8fa6c9;font-weight:400;">(\${sp.name})</span></div>
          <div class="sp-stats">Zeka \${sp.intReq} · Hasar \${sp.dmg} · \${sp.mpCost} MP · Menzil \${sp.range}</div>
          <div class="sp-desc">\${sp.desc}</div>
        </div>
      </div>
      <div class="tier-box empty">
        <div class="slot" data-bt="2"></div>
        <div class="info">
          <div class="badge t2">BOŞ YUVA · \${BOOK_TIER_LABELS[2]}</div>
          <div class="sp-name">\${rs ? rs.label : sp.spellElement} — 2. Beceri (Taslak)</div>
          <div class="sp-stats">Önerilen Zeka: 3 · Durum: Boş kitap görseli oyunda hazır</div>
          <div class="fields">Kod ID: <code>blank_\${sp.spellElement}_t2</code><br/>Belirlenecek: Ad · Hasar/Etki · MP · Menzil · Özel Mekanik</div>
        </div>
      </div>
      <div class="tier-box empty t3">
        <div class="slot" data-bt="3"></div>
        <div class="info">
          <div class="badge t3">BOŞ YUVA · \${BOOK_TIER_LABELS[3]}</div>
          <div class="sp-name">\${rs ? rs.label : sp.spellElement} — 3. Beceri (Taslak)</div>
          <div class="sp-stats">Önerilen Zeka: 5 · Durum: Boş kitap görseli oyunda hazır</div>
          <div class="fields">Kod ID: <code>blank_\${sp.spellElement}_t3</code><br/>Belirlenecek: Ad · Hasar/Etki · MP · Menzil · Özel Mekanik</div>
        </div>
      </div>
    </div>
  \`;
  [1, 2, 3].forEach((bt) => {
    const slot = card.querySelector(\`[data-bt="\${bt}"]\`);
    const cv = document.createElement('canvas');
    cv.width = 124; cv.height = 124;
    drawItemIcon(cv.getContext('2d'), sp.visual, 124, -1, null, undefined, bt, null);
    slot.appendChild(cv);
  });
  grid.appendChild(card);
}
</script>
</body>
</html>`;

const outPath = resolve(root, 'çıktı/buyu-kitaplari-raporu.html');
writeFileSync(outPath, html, 'utf8');
console.log(`Spells report built OK (${(html.length / 1024).toFixed(1)} KB) -> çıktı/buyu-kitaplari-raporu.html`);
