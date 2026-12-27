import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();

const entryCode = `
import { drawItemIcon, drawHeroModular } from './src/render/art.ts';
import {
  ITEM_MATERIALS,
  MATERIAL_TIERS,
  getQualityMaterial,
  getMaterialSlotBg,
  ROBE_ELEMENTS,
  ROBE_ELEMENT_STYLES,
  getRobeElementSlotBg,
} from './src/core/materials.ts';
import {
  WEAPON_CATALOG,
  METAL_ARMOR_CATALOG,
  THEME_ARMOR_CATALOG,
  TRINKET_CATALOG,
  RING_VISUALS,
  RING_VISUAL_LABELS,
  NECKLACE_VISUALS,
  NECKLACE_VISUAL_LABELS,
  RING_PASSIVE_CATALOG,
  NECKLACE_PASSIVE_CATALOG,
  SPELLBOOK_CATALOG,
  BOOK_TIER_LABELS,
  SCROLL_GLYPHS,
  SCROLL_GLYPH_LABELS,
  SCROLL_EFFECT_INFO,
  SCROLL_DROP_WEIGHTS,
  ACTIVE_SCROLL_EFFECTS,
  CURSE_INFO,
  WEAPON_CURSES,
  GEAR_CURSES,
  DEPTH_LOOT_BANDS,
  computeWeaponGrip,
  isSpearVisual,
  getArmorPieceMaterialBonus,
  getMaterialWeightBonus,
  getWeaponEffectiveWeight,
} from './src/core/dungeon.ts';

window.__DM_REPORT__ = {
  drawItemIcon,
  drawHeroModular,
  ITEM_MATERIALS,
  MATERIAL_TIERS,
  getQualityMaterial,
  getMaterialSlotBg,
  ROBE_ELEMENTS,
  ROBE_ELEMENT_STYLES,
  getRobeElementSlotBg,
  WEAPON_CATALOG,
  METAL_ARMOR_CATALOG,
  THEME_ARMOR_CATALOG,
  TRINKET_CATALOG,
  RING_VISUALS,
  RING_VISUAL_LABELS,
  NECKLACE_VISUALS,
  NECKLACE_VISUAL_LABELS,
  RING_PASSIVE_CATALOG,
  NECKLACE_PASSIVE_CATALOG,
  SPELLBOOK_CATALOG,
  BOOK_TIER_LABELS,
  SCROLL_GLYPHS,
  SCROLL_GLYPH_LABELS,
  SCROLL_EFFECT_INFO,
  SCROLL_DROP_WEIGHTS,
  ACTIVE_SCROLL_EFFECTS,
  CURSE_INFO,
  WEAPON_CURSES,
  GEAR_CURSES,
  DEPTH_LOOT_BANDS,
  computeWeaponGrip,
  isSpearVisual,
  getArmorPieceMaterialBonus,
  getMaterialWeightBonus,
  getWeaponEffectiveWeight,
};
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
<title>Dungeon Memories — Silah Dengeleme &amp; Zırh Seti Raporu</title>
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
    --muted: #98a6c4;
    --text: #eef3fc;
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body {
    background: radial-gradient(circle at 50% 0%, #161d33 0%, var(--bg) 60%);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    line-height: 1.46;
    padding: 20px 14px 72px;
  }
  .wrap { max-width: 1320px; margin: 0 auto; }

  header {
    background: linear-gradient(180deg, rgba(28,36,60,0.9), rgba(14,18,30,0.95));
    border: 1.5px solid #756039;
    border-radius: 12px;
    padding: 18px 22px;
    margin-bottom: 16px;
    box-shadow: 0 14px 36px rgba(0,0,0,0.55);
  }
  header h1 { font-size: clamp(19px, 2.8vw, 27px); color: var(--gold); margin-bottom: 6px; letter-spacing: 0.4px; }
  header p { font-size: 13px; color: var(--muted); max-width: 1020px; }
  header p strong { color: #e9effc; }

  .mat-showcase {
    background: var(--panel);
    border: 1.5px solid var(--border);
    border-radius: 10px;
    padding: 14px 16px;
    margin-bottom: 16px;
  }
  .mat-showcase-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
    margin-bottom: 10px;
  }
  .mat-showcase-head h2 { font-size: 15px; color: var(--gold); }
  .mat-showcase-head span { font-size: 12px; color: var(--muted); }
  .tier-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
    gap: 8px;
  }
  .tier-card {
    background: #0b0f1b;
    border: 1.5px solid #353f59;
    border-radius: 8px;
    padding: 9px 8px;
    text-align: center;
    cursor: pointer;
    transition: border-color 0.14s, transform 0.14s;
  }
  .tier-card:hover { border-color: #7c8cb8; transform: translateY(-1px); }
  .tier-card.active { border-color: var(--gold); background: #141a2b; }
  .tier-icons { display: flex; justify-content: center; gap: 5px; margin-bottom: 6px; }
  .tier-icons .neutral-slot { width: 48px; height: 48px; }
  .tier-craft { font-size: 10px; font-weight: 700; color: #b9c8eb; margin-top: 2px; }
  .neutral-slot {
    width: 44px; height: 44px;
    background: linear-gradient(180deg, #0a0d15 0%, #141926 100%);
    border: 1.5px solid #485269; border-radius: 4px;
    display: flex; align-items: center; justify-content: center; flex-shrink: 0;
  }
  .neutral-slot canvas { width: 88%; height: 88%; display: block; }
  .tier-name { font-size: 12.5px; font-weight: 800; }
  .tier-meta { font-size: 10px; color: var(--muted); margin-top: 2px; }

  .controls {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: space-between;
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

  .search-input {
    background: #0b0f1b; border: 1.5px solid #3f4b6e; color: var(--text);
    border-radius: 6px; padding: 6px 10px; font-size: 12.5px; min-width: 185px; outline: none;
  }
  .search-input:focus { border-color: var(--cyan); }

  .sec-banner {
    display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px;
    margin: 24px 0 10px; padding-bottom: 6px; border-bottom: 1.5px solid rgba(242,190,84,0.34);
  }
  .sec-banner h2 { font-size: 18px; color: var(--gold); }
  .sec-banner span { font-size: 12px; color: var(--muted); }

  .sub-group-head {
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px;
    margin: 14px 0 6px;
  }
  .sub-group-head h3 { font-size: 14.5px; color: #dbe7ff; letter-spacing: 0.3px; }
  .sub-group-head small { font-size: 11.5px; color: var(--muted); }

  .item-table-wrap {
    overflow-x: auto; border: 1px solid var(--border); border-radius: 9px;
    background: var(--panel); margin-bottom: 12px;
  }
  table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
  th {
    text-align: left; padding: 8px 9px; background: #171e32; color: var(--gold);
    font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.4px;
    border-bottom: 1px solid #344061; white-space: nowrap;
  }
  td { padding: 8px 9px; border-bottom: 1px solid #202840; vertical-align: middle; }
  tr:last-child td { border-bottom: none; }
  tbody tr.clickable { cursor: pointer; transition: background 0.12s; }
  tbody tr.clickable:hover td { background: rgba(107,228,255,0.08); }

  .ico-cell { width: 54px; }
  .name-cell strong { display: inline-block; font-size: 13.5px; color: #fff; margin-right: 5px; }
  .name-cell .hint-click { font-size: 10.5px; color: #7f91b8; display: block; margin-top: 2px; }

  .pill {
    display: inline-block; font-size: 10px; font-weight: 700; padding: 1.5px 6px;
    border-radius: 4px; margin: 1px 2px 1px 0; white-space: nowrap;
  }
  .pill.slash { background: rgba(255,184,77,0.16); color: #ffd085; border: 1px solid rgba(255,184,77,0.35); }
  .pill.pierce { background: rgba(107,228,255,0.16); color: #99f0ff; border: 1px solid rgba(107,228,255,0.35); }
  .pill.crush { background: rgba(255,118,136,0.16); color: #ff9ead; border: 1px solid rgba(255,118,136,0.35); }
  .pill.gate { background: rgba(255,152,46,0.14); color: #ffca80; border: 1px solid rgba(255,152,46,0.34); }
  .pill.sep { background: rgba(152,166,196,0.12); color: #c4d0eb; border: 1px solid rgba(152,166,196,0.28); }
  .pill.rebel { background: rgba(235,96,255,0.16); color: #f5a6ff; border: 1px solid rgba(235,96,255,0.4); }
  .pill.endgame { background: rgba(242,190,84,0.22); color: #ffe999; border: 1px solid rgba(242,190,84,0.55); }
  .pill.midtier { background: rgba(107,228,255,0.13); color: #a6f2ff; border: 1px solid rgba(107,228,255,0.34); }

  .num-weight { font-weight: 800; color: var(--gold); white-space: nowrap; }
  .num-range { font-weight: 700; color: var(--cyan); white-space: nowrap; }
  .wt-sub { display: block; font-size: 10px; margin-top: 2px; white-space: nowrap; color: #95a4c4; }
  .wt-sub.twoh { color: #ffd085; font-weight: 700; }

  .rule-bar {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
    background: #0d1323; border: 1px solid #354469; border-radius: 8px;
    padding: 9px 12px; margin-bottom: 12px; font-size: 12px; color: #d6e2fc;
  }
  .rule-chip {
    background: rgba(242,190,84,0.11); border: 1px solid rgba(242,190,84,0.34);
    color: #ffe39e; border-radius: 5px; padding: 2px 7px; font-weight: 700; font-size: 11px;
  }
  .rule-chip.cy { background: rgba(107,228,255,0.11); border-color: rgba(107,228,255,0.34); color: #9ff1ff; }
  .rule-chip.gd { background: rgba(110,231,168,0.12); border-color: rgba(110,231,168,0.35); color: #95f5c2; }

  .studio-grid {
    display: grid; grid-template-columns: minmax(310px, 1.25fr) minmax(300px, 0.95fr);
    gap: 12px; margin-bottom: 14px;
  }
  @media (max-width: 820px) { .studio-grid { grid-template-columns: 1fr; } }
  .studio-card {
    background: linear-gradient(180deg, #12182b 0%, #0b0f1b 100%);
    border: 1.5px solid #354163; border-radius: 10px; padding: 13px 15px;
  }
  .studio-card h3 { font-size: 13.5px; color: var(--gold); margin-bottom: 9px; }
  .studio-live { display: flex; gap: 14px; align-items: center; }
  .studio-stage {
    width: 120px; height: 124px; flex-shrink: 0; border-radius: 8px;
    background: radial-gradient(circle at 50% 62%, #242f4f 0%, #0d1221 76%);
    border: 1.5px solid #424f75; display: flex; align-items: center; justify-content: center; cursor: pointer;
  }
  .studio-stage canvas { width: 112px; height: 112px; display: block; }
  .studio-ctrls { flex: 1; display: flex; flex-direction: column; gap: 7px; font-size: 11.5px; color: var(--muted); }
  .studio-ctrls select {
    background: #0a0e1a; border: 1px solid #445175; color: #fff; padding: 6px 8px;
    border-radius: 5px; font-size: 12px; font-weight: 700;
  }
  .studio-stat-row {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
    background: #080c17; border: 1px solid #263150; border-radius: 6px; padding: 7px 9px; font-size: 12px;
  }
  .tier-mini { width: 100%; border-collapse: collapse; font-size: 11.5px; }
  .tier-mini th, .tier-mini td { padding: 4px 7px; border-bottom: 1px solid #202840; text-align: center; }
  .tier-mini th:first-child, .tier-mini td:first-child { text-align: left; }
  .tier-mini tr:last-child td { border-bottom: none; }
  .tier-mini tr.cur-tier { background: rgba(242,190,84,0.12); }

  .matrix-cell { text-align: center; font-weight: 800; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .matrix-cell.theo { color: #7987a6; font-style: italic; font-weight: 600; background: rgba(10, 14, 24, 0.55); }
  .matrix-cell.sel-col { background: rgba(242, 190, 84, 0.12); color: #fff6d1; }
  .matrix-cell.theo.sel-col { color: #a7b4d1; }
  .matrix-wt { display: block; font-size: 9.5px; font-weight: 700; color: #f2be54; opacity: 0.85; }

  .set-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 14px; margin-bottom: 16px; }
  .set-card {
    background: linear-gradient(180deg, #13192b 0%, #0c101c 100%);
    border: 1.5px solid #354163; border-radius: 11px; padding: 14px;
    display: flex; flex-direction: column; gap: 11px;
  }
  .set-card-head { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; }
  .set-card-head h3 { font-size: 15.5px; color: #fff; }
  .set-card-body { display: flex; gap: 14px; align-items: center; }
  .hero-stage {
    width: 116px; height: 126px; flex-shrink: 0; border-radius: 8px;
    background: radial-gradient(circle at 50% 62%, #242f4f 0%, #0d1221 74%);
    border: 1.5px solid #424f75; display: flex; align-items: center; justify-content: center; position: relative;
  }
  .hero-stage canvas { width: 108px; height: 108px; display: block; }
  .hero-stage .stage-lbl { position: absolute; bottom: 4px; font-size: 9.5px; font-weight: 700; color: var(--muted); }
  .set-pieces { flex: 1; display: flex; flex-direction: column; gap: 7px; }
  .piece-row {
    display: flex; align-items: center; gap: 9px; padding: 5px 8px;
    background: rgba(18, 24, 42, 0.72); border: 1px solid #2b3554; border-radius: 6px;
    cursor: pointer; transition: border-color 0.12s, background 0.12s;
  }
  .piece-row:hover { border-color: var(--cyan); background: rgba(107,228,255,0.09); }
  .piece-info { flex: 1; min-width: 0; }
  .piece-info strong { display: block; font-size: 12.5px; color: #fff; }
  .piece-info small { font-size: 11px; color: var(--muted); }
  .piece-stats { text-align: right; font-size: 11.5px; white-space: nowrap; }
  .piece-stats .def-v { display: block; font-weight: 800; color: var(--good); }
  .piece-stats .wt-v { color: var(--gold); font-weight: 700; font-size: 11px; }
  .set-theme-desc { font-size: 11.5px; color: var(--muted); border-top: 1px solid #232c47; padding-top: 8px; }
  .robe-swatch-bar {
    display: flex; flex-wrap: wrap; gap: 5px; align-items: center;
    padding-top: 2px;
  }
  .robe-swatch {
    display: inline-flex; align-items: center; gap: 5px;
    background: #0b0f1b; border: 1.5px solid #354163; color: #dbe6ff;
    border-radius: 6px; padding: 3px 8px; font-size: 11px; font-weight: 700; cursor: pointer;
    transition: border-color 0.12s, background 0.12s;
  }
  .robe-swatch:hover { border-color: #8aa2d8; }
  .robe-swatch.active { border-color: var(--gold); background: #192138; color: #fff; }
  .robe-dot { width: 10px; height: 10px; border-radius: 50%; border: 1px solid rgba(255,255,255,0.45); display: inline-block; }

  .modal-backdrop {
    position: fixed; inset: 0; background: rgba(4, 6, 13, 0.76); backdrop-filter: blur(4px);
    display: none; align-items: center; justify-content: center; z-index: 100; padding: 16px;
  }
  .modal-backdrop.open { display: flex; }
  .modal-box {
    width: min(520px, 100%); background: linear-gradient(180deg, #161d31 0%, #0d1220 100%);
    border: 1.5px solid #8a7040; border-radius: 12px; padding: 18px 20px;
    box-shadow: 0 24px 64px rgba(0,0,0,0.75);
  }
  .modal-top { display: flex; gap: 14px; align-items: center; margin-bottom: 14px; }
  .modal-icon {
    width: 70px; height: 70px; background: linear-gradient(180deg, #0a0d15 0%, #161d2e 100%);
    border: 1.5px solid #485269; border-radius: 6px; display: flex; align-items: center;
    justify-content: center; flex-shrink: 0;
  }
  .modal-icon canvas { width: 60px; height: 60px; display: block; }
  .modal-title h3 { font-size: 18px; color: var(--gold); margin-bottom: 2px; }
  .modal-title .m-sub { font-size: 12px; color: var(--muted); }
  .modal-role-box {
    background: rgba(107,228,255,0.07); border: 1px solid rgba(107,228,255,0.28);
    border-radius: 8px; padding: 11px 13px; margin-bottom: 12px;
  }
  .modal-role-box .lbl { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.5px; color: var(--cyan); font-weight: 800; margin-bottom: 4px; }
  .modal-role-box p { font-size: 13px; color: #eef4ff; }
  .modal-meta-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; margin-bottom: 14px; }
  .m-kv { background: #0a0e1a; border: 1px solid #26314f; border-radius: 6px; padding: 7px 10px; font-size: 12px; }
  .m-kv span { display: block; font-size: 10px; color: var(--muted); text-transform: uppercase; }
  .m-kv strong { color: #fff; font-size: 13px; }
  .modal-foot { display: flex; justify-content: flex-end; }
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>DUNGEON MEMORIES — SİLAH DENGELEME &amp; ZIRH SETİ RAPORU</h1>
    <p><strong>8 Sınıf · 31 Silah (7 Fiziksel Sınıf × 4 Arşetip + 3 Asa)</strong> ıskalamasız aralıklı hasar sistemi (<strong>min ≥ 1</strong>), sınıf Bronz tavanları, <strong>+1/+1 malzeme ölçeklemesi</strong> ve <strong>+1/+2/+3 kalitede birer yük artışı</strong> ile listelendi. Malzeme yükseldikçe karakter elindeki silah boyutu da kademeli büyür.</p>
  </header>

  <div class="mat-showcase">
    <div class="mat-showcase-head">
      <h2>7 Kademeli Malzeme Zinciri (Bronz -3 → Yeşimtaşı +3)</h2>
      <span>Malzemeye tıkla — silah hasar aralığı (+1/+1), eldeki boyut büyümesi ve +1/+2/+3 yük artışı anlık önizlenir</span>
    </div>
    <div class="tier-strip" id="tierStrip"></div>
  </div>

  <div class="controls">
    <div class="ctrl-group" id="secFilters">
      <button class="btn active" data-sec="all">Tümü</button>
      <button class="btn" data-sec="weapons">Silahlar (31)</button>
      <button class="btn" data-sec="metal-armor">Savaşçı Metal Setleri (4)</button>
      <button class="btn" data-sec="theme-armor">Özgün Tema Setleri (5)</button>
      <button class="btn" data-sec="other">Büyü · Parşömen · Takı</button>
    </div>
    <div class="ctrl-group">
      <input class="search-input" id="searchBox" placeholder="Eşya veya set ara...">
    </div>
  </div>

  <div id="contentRoot"></div>
</div>

<div class="modal-backdrop" id="roleModal">
  <div class="modal-box">
    <div class="modal-top">
      <div class="modal-icon" id="modalIconWrap"></div>
      <div class="modal-title">
        <h3 id="modalName">Eşya</h3>
        <div class="m-sub" id="modalSub">Tür</div>
      </div>
    </div>
    <div class="modal-role-box">
      <div class="lbl">Tercih Edilme Sebebi (Taktik Rol)</div>
      <p id="modalRole"></p>
    </div>
    <div class="modal-meta-grid" id="modalMeta"></div>
    <div class="modal-foot">
      <button class="btn active" id="btnCloseModal">Kapat</button>
    </div>
  </div>
</div>

<script>${libJs}</script>
<script>
const {
  drawItemIcon, drawHeroModular, ITEM_MATERIALS, MATERIAL_TIERS, getQualityMaterial, getMaterialSlotBg,
  ROBE_ELEMENTS, ROBE_ELEMENT_STYLES, getRobeElementSlotBg,
  WEAPON_CATALOG, METAL_ARMOR_CATALOG, THEME_ARMOR_CATALOG, TRINKET_CATALOG,
  RING_VISUALS, RING_VISUAL_LABELS, NECKLACE_VISUALS, NECKLACE_VISUAL_LABELS,
  RING_PASSIVE_CATALOG, NECKLACE_PASSIVE_CATALOG, SPELLBOOK_CATALOG,
  BOOK_TIER_LABELS, SCROLL_GLYPHS, SCROLL_GLYPH_LABELS, SCROLL_EFFECT_INFO, SCROLL_DROP_WEIGHTS, ACTIVE_SCROLL_EFFECTS,
  CURSE_INFO, WEAPON_CURSES, GEAR_CURSES, DEPTH_LOOT_BANDS,
  computeWeaponGrip, isSpearVisual, getArmorPieceMaterialBonus, getMaterialWeightBonus, getWeaponEffectiveWeight,
} = window.__DM_REPORT__;

function formatBonusSummary(it) {
  const b = [];
  if (it.bonusEvade) b.push(\`+%\${it.bonusEvade} Kaçınma\`);
  if (it.bonusInt) b.push(\`+\${it.bonusInt} Zeka\`);
  if (it.bonusStr) b.push(\`+\${it.bonusStr} Güç\`);
  if (it.bonusProtection) b.push(\`+%\${it.bonusProtection} Büyü Koruması\`);
  if (it.bonusCritChance) b.push(\`+%\${it.bonusCritChance} Krit Şans\`);
  if (it.bonusCritDmg) b.push(\`+%\${it.bonusCritDmg} Krit Hasar\`);
  if (it.bonusMagicPowerPct) b.push(\`+%\${it.bonusMagicPowerPct} Büyü Gücü\`);
  if (it.bonusElement && it.bonusElementDmgPct) {
    const rs = ROBE_ELEMENT_STYLES[it.bonusElement];
    b.push(\`+%\${it.bonusElementDmgPct} \${rs ? rs.label : it.bonusElement} Hasarı\`);
  }
  if (it.manaOnHit) b.push(\`Vuruşta +\${it.manaOnHit} Mana\`);
  if (it.spellMpDiscount) b.push(\`-\${it.spellMpDiscount} Büyü Manası\`);
  if (it.bonusStealth) b.push(\`-\${it.bonusStealth} Gürültü\`);
  const allEl = it.resistFire && it.resistFire === it.resistWater && it.resistFire === it.resistEarth && it.resistFire === it.resistAir && it.resistFire === it.resistDark && it.resistFire === it.resistLight ? it.resistFire : 0;
  if (allEl > 0) {
    b.push(\`+%\${allEl} Tüm Element\`);
  } else {
    if (it.resistFire) b.push(\`+%\${it.resistFire} Ateş\`);
    if (it.resistWater) b.push(\`+%\${it.resistWater} Su\`);
    if (it.resistEarth) b.push(\`+%\${it.resistEarth} Toprak\`);
    if (it.resistAir) b.push(\`+%\${it.resistAir} Hava\`);
    if (it.resistDark) b.push(\`+%\${it.resistDark} Karanlık\`);
    if (it.resistLight) b.push(\`+%\${it.resistLight} Aydınlık\`);
  }
  return b.join(' · ') || '—';
}

const TRAIT_LABELS = {
  cleave: 'Savurma',
  knockback: 'Geri İtme',
  pierce_armor: 'Zırh Delme',
  backstab: 'Suikast (+%50 Krit)',
  staff_int: 'Zeka Ölçekli',
};

const WEAPON_META = {
  runeblade:        { arch: 'base',    archLbl: 'Temel · Denge',     source: 'Başlangıç · Genel Ganimet',     role: 'Hafif (4 Yük) ve dengeli 2–5 tek el kesme kılıcı; ıskalamasız güvenilir başlangıç silahı.' },
  sword_curved:     { arch: 'rebel',   archLbl: 'Ters · Tavan',      source: 'Genel Ganimet · Sandıklar',     role: 'Kılıç felsefesine aykırı (Tavan): 1–7 geniş aralık + %10 Kritik şansıyla erken 7 kesme tavanı.' },
  greatsword:       { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ güçlü tek el şövalye kılıcı (Bronz 3–7 / Çelik 5–9); Ay Çeliği+ ile 8 yük olup çift ele geçer.' },
  sword_special:    { arch: 'endgame', archLbl: 'Seçkin 2H',         source: 'Ay Çeliği+ · Elmas Sandık',     role: 'Geniş Savurmalı çift el hilal kılıç; Bronz 4–8 (Ay Çeliği 8–12 · 9 Yük) kılıç zirvesi.' },

  spear:            { arch: 'base',    archLbl: 'Temel · Tavan',     source: 'Başlangıç · Genel Ganimet',     role: '3 Yük tek el 2 kare menzilli 1–5 delme mızrağı; hafifliği sayesinde geri adım + dürtme oyunu açar.' },
  trident:          { arch: 'rebel',   archLbl: 'Ters · Sabit',      source: 'Demir+ · Sandıklar',            role: 'Mızrak felsefesine aykırı (Sabit): 2 kare menzilde sıfır oynaklıkla sabit 3–3 (Demir 4–4) delme.' },
  halberd:          { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ 5 Yük çift el savaş kargısı; 2 kare uzaktan 1–6 (Çelik 3–8) yüksek tavan delme.' },
  dragon_lance:     { arch: 'endgame', archLbl: 'Seçkin 2H',         source: 'Ay Çeliği+ · Elmas Sandık',     role: 'Ay Çeliği+ Zırh Delen seçkin çift el turnuva mızrağı; 2 karede Bronz 3–6 (Ay Çeliği 7–10 · 7 Yük).' },

  axe:              { arch: 'base',    archLbl: 'Temel · Tavan',     source: 'Genel Ganimet · Sandıklar',     role: '6 Yük tek el savurma baltası; 1–9 geniş kesme tavanı ile yüksek patlama potansiyeli.' },
  cleaver_axe:      { arch: 'rebel',   archLbl: 'Ters · Yakın Denge',source: 'Demir+ · Sandıklar',            role: 'Balta felsefesine aykırı (Yakın Denge): tavan kumarı yerine 4–6 (Demir 5–7) tutarlı savurma.' },
  battleaxe_double: { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ 10 Yük dev çift el savaş baltası; Bronz 2–11 (Çelik 4–13) yıkıcı savurma.' },
  executioner_axe:  { arch: 'endgame', archLbl: 'Seçkin 2H',         source: 'Ay Çeliği+ · Elmas Sandık',     role: 'Oyunun en ağır ve en yüksek tavanlı silahı: Bronz 3–12 (Ay Çeliği 7–16 · 13 Yük, Yeşimtaşı 9–18 · 15 Yük)!' },

  mace:             { arch: 'base',    archLbl: 'Temel · Yüksek Tab.',source: 'Genel Ganimet · Sandıklar',    role: '5 Yük tek el ezme topuzu; güvenilir 3–5 tabanı ve Geri İtme (duvara çarpma +3 & sersem) ile kontrol sağlar.' },
  spiked_maul:      { arch: 'rebel',   archLbl: 'Ters · Tavan',      source: 'Demir+ · Sandıklar',            role: 'Balyoz felsefesine aykırı (Saf Tavan): 8 Yük çift el dikenli balyoz — erken 1–10 (Demir 2–11) tavan!' },
  flail:            { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ yüksek tabanlı zincirli gürz (Bronz 4–7 / Çelik 6–9); Geri İtme ile ağır kontrol.' },
  warhammer:        { arch: 'endgame', archLbl: 'Seçkin 2H',         source: 'Ay Çeliği+ · Elmas Sandık',     role: '10+ Yük çift el savaş çekici; Bronz 5–10 (Ay Çeliği 9–14) hem yüksek taban hem 10 ezme tavanı!' },

  dagger:           { arch: 'base',    archLbl: 'Temel · Tavan',     source: 'Başlangıç · Genel Ganimet',     role: 'Sadece 2 Yük ile oyunun en hafif silahı; -1 Gürültü, Suikast (+%50 krit) ve 1–6 delme tavanı.' },
  dagger_stiletto:  { arch: 'rebel',   archLbl: 'Ters · Dar Denge',  source: 'Demir+ · Sandıklar',            role: 'Bıçak felsefesine aykırı (Dar Denge): 3–4 (Demir 4–5) keskin tutarlı hasar + Zırh Delme!' },
  dagger_assassin:  { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ 4 Yük çentikli suikastçı hançeri; -1 Gürültü ile Bronz 2–7 (Çelik 4–9) delme.' },
  dagger_kris:      { arch: 'endgame', archLbl: 'Seçkin 1H',         source: 'Ay Çeliği+ · Elmas Sandık',     role: 'Her zaman tek el kalan dalgalı tören hançeri; -2 Gürültü ve Bronz 3–7 (Ay Çeliği 7–11) bıçak zirvesi.' },

  fist_knuckle:     { arch: 'base',    archLbl: 'Temel · Denge',     source: 'Genel Ganimet · Sandıklar',     role: '4 Yük hafif tek el zırh delen dövüş muştası; düşük yükle istikrarlı 3–5 ezme hasarı.' },
  fist_claw:        { arch: 'rebel',   archLbl: 'Ters · Tavan',      source: 'Demir+ · Sandıklar',            role: 'Yumruk felsefesine aykırı (Tavan): 8 Yükte İKİ ELE takılır; 1–9 tavan, +%10 Kritik ve Zırh Delme!' },
  fist_cestus:      { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ perçinli ağır savaş eldiveni; yüksek tabanlı 4–7 (Çelik 6–9) Zırh Delen ezme.' },
  fist_titan:       { arch: 'endgame', archLbl: 'Seçkin 2H',         source: 'Ay Çeliği+ · Elmas Sandık',     role: 'İki ele takılan dev zırhlı savaş yumruğu; Bronz 6–8 (Ay Çeliği 10–12) ile oyunun en yüksek garantili tabanı!' },

  bow:              { arch: 'base',    archLbl: 'Temel · Denge',     source: 'Başlangıç · Genel Ganimet',     role: '3 Yük · 4 kare menzil dengeli 1–3 av yayı (Çeviklikle ölçeklenir).' },
  bone_bow:         { arch: 'rebel',   archLbl: 'Ters · Tavan',      source: 'Demir+ · Sandıklar',            role: 'Ok felsefesine aykırı (Tavan): 3 Yükte 1–4 (Demir 2–5) ile erken tavan kovalayan kemik yay.' },
  longbow:          { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ 5 kare uzun menzilli savaş yayı (Bronz 2–4 / Çelik 4–6); diğer yaylardan 1 kare öteden vurur.' },
  crossbow:         { arch: 'endgame', archLbl: 'Seçkin · Sabit',    source: 'Ay Çeliği+ · Elmas Sandık',     role: 'Zırh Delen mekanik arbalet; Bronz 4–4 (Ay Çeliği 8–8) kusursuz SABİT menzilli delme hasarı!' },

  staff:            { arch: 'base',    archLbl: 'Temel · Büyücü',    source: 'Genel Ganimet · Sandıklar',     role: '3 Yük · Zeka ölçekli 2–3 ezme; +1 Zeka ve yakın vuruşta +1 Mana yeniler.' },
  staff_rune:       { arch: 'mid',     archLbl: 'Üst Kademe',        source: 'Çelik+ · Kilitli Sandık',       role: 'Çelik+ 4 Yük · +2 Zeka, +%10 Büyü Gücü, yakında +2 Mana (Bronz 2–4 / Çelik 4–6).' },
  staff_astral:     { arch: 'endgame', archLbl: 'Seçkin Asa',        source: 'Ay Çeliği+ · Elmas Sandık',     role: 'Ay Çeliği+ · +3 Zeka, +%15 Büyü Gücü, -1 Büyü Manası, yakında +2 Mana (Bronz 3–5 / Ay Çeliği 7–9).' },
};

const WEAPON_CLASS_DEFS = [
  { title: 'Kılıçlar (4)',             subtitle: 'Bronz Tavan: 8 · Kesme · Odak: Denge · Ters: Tavan · ≥8 Yük Çift El',             visuals: ['runeblade', 'sword_curved', 'greatsword', 'sword_special'] },
  { title: 'Mızraklar (4)',            subtitle: 'Bronz Tavan: 6 · Delme · Menzil: 2 · Odak: Tavan · Ters: Sabit · ≥4 Yük Çift El', visuals: ['spear', 'trident', 'halberd', 'dragon_lance'] },
  { title: 'Baltalar (4)',             subtitle: 'Bronz Tavan: 12 · Kesme · Savurma · Odak: Tavan · Ters: Yakın Denge · ≥8 Yük 2H', visuals: ['axe', 'cleaver_axe', 'battleaxe_double', 'executioner_axe'] },
  { title: 'Topuzlar & Balyozlar (4)', subtitle: 'Bronz Tavan: 10 · Ezme · Geri İtme · Odak: Yüksek Taban · Ters: Tavan · ≥8 Yük 2H', visuals: ['mace', 'spiked_maul', 'flail', 'warhammer'] },
  { title: 'Bıçaklar (4)',             subtitle: 'Bronz Tavan: 7 · Delme · Her Zaman Tek El · Odak: Tavan · Ters: Dar Denge',       visuals: ['dagger', 'dagger_stiletto', 'dagger_assassin', 'dagger_kris'] },
  { title: 'Yumruk Silahları (4)',     subtitle: 'Bronz Tavan: 9 · Ezme · Odak: İstikrarlı Denge · Ters: Tavan · ≥8 Yük İki Elde', visuals: ['fist_knuckle', 'fist_claw', 'fist_cestus', 'fist_titan'] },
  { title: 'Yaylar & Arbaletler (4)',  subtitle: 'Bronz Tavan: 4 · Delme · Menzilli (ÇEV ölçekler) · Odak: Denge · Ters: Tavan',    visuals: ['bow', 'bone_bow', 'longbow', 'crossbow'] },
  { title: 'Asalar (3)',               subtitle: 'Bronz Tavan: 5 · Ezme · Zeka ölçekler · Yakın vuruşta +Mana & Büyü Gücü',         visuals: ['staff', 'staff_rune', 'staff_astral'] },
];

const WEAPON_BY_VIS = Object.fromEntries(WEAPON_CATALOG.map((w) => [w.visual, w]));
const WEAPON_GROUPS = WEAPON_CLASS_DEFS.map((cls) => ({
  title: cls.title,
  subtitle: cls.subtitle,
  items: cls.visuals.map((v) => ({
    ...WEAPON_BY_VIS[v],
    ...(WEAPON_META[v] || { arch: 'base', archLbl: 'Temel', source: 'Ganimet', role: '' }),
  })),
}));

const METAL_SET_META = [
  { id: 'chain',   name: 'Örme Zincir Seti',  tierTag: 'Hafif 1 · 9 Yük',  badge: 'Bronz+ (-3)',     minQuality: -3, heroWeapon: 'runeblade',        breakpoint: 'Yay (4) zar zor 1 vurur · Kılıç/Balta rahat deler', themeDesc: 'Hafif Metal 1 (en hafif metal): Bronz toplam 3 Sabit Koruma (1/1/1) · 9 Yük (2/5/2). Her malzeme kademesinde +1 (3 → 9).' },
  { id: 'scale',   name: 'Pullu Öncü Seti',   tierTag: 'Hafif 2 · 11 Yük', badge: 'Çelik+ (-1)',     minQuality: -1, heroWeapon: 'dagger_assassin',  breakpoint: 'Yay (4) tam ENGELLENDİ · Kılıç/Balyoz/Balta deler', themeDesc: 'Hafif Metal 2 (ağır hafif): Bronz 4 Sabit Koruma (1/2/1 · Çelik 6 → Yeşimtaşı 10) · 11 Yük (3/5/3).' },
  { id: 'plate',   name: 'Şövalye Plaka Seti',tierTag: 'Ağır 1 · 16 Yük',  badge: 'Demir+ (-2)',     minQuality: -2, heroWeapon: 'greatsword',       breakpoint: 'Yay/Asa/Mızrak (4–6) tam ENGELLENDİ · Balyoz/Balta kırar', themeDesc: 'Ağır Metal 1 (dengeli ağır): Bronz 6 Sabit Koruma (2/3/1 · Demir 7 → Yeşimtaşı 12) · 16 Yük (4/8/4).' },
  { id: 'bastion', name: 'Kale Muhafızı Seti',tierTag: 'Ağır 2 · 21 Yük',  badge: 'Ay Çeliği+ (+1)', minQuality: 1,  heroWeapon: 'battleaxe_double', breakpoint: 'Kılıç (8) dâhil tam ENGELLENDİ · Balyoz/Balta/Zırh Delme/Büyü gerekir', themeDesc: 'Ağır Metal 2 (en ağır zirve): Bronz 8 Sabit Koruma (2/4/2 · Ay Çeliği 12 → Yeşimtaşı 14) · 21 Yük (6/9/6).' },
];
const KIND_TO_SLOT = { head: 'Kafa', body: 'Gövde', boots: 'Ayakkabı' };
const METAL_ARMOR_SETS = METAL_SET_META.map((s) => ({
  ...s,
  pieces: METAL_ARMOR_CATALOG.filter((p) => p.setId === s.id).map((p) => ({
    ...p,
    slot: KIND_TO_SLOT[p.kind],
    source: p.minQuality >= 1 ? 'Ay Çeliği+ · Kilitli Sandık' : p.minQuality >= -1 ? 'Çelik+ · Sandıklar' : p.minQuality >= -2 ? 'Demir+ · Sandıklar' : 'Genel Ganimet · Sandıklar',
    role: \`\${p.desc} (Bronz \${p.prot} Sabit Koruma · \${p.weight} Yük · Set her malzeme kademesinde +1 artar.)\`,
  })),
}));

const THEME_BY_VIS = Object.fromEntries(THEME_ARMOR_CATALOG.map((p) => [p.visual, p]));
const THEME_SET_DEFS = [
  { id: 'gezgin', name: 'Gezgin Seti',      tag: '5 Koruma · +%15 Kaçınma',                       heroWeapon: 'bow',             visuals: ['hood', 'tunic', 'leather'],        themeDesc: '12 Yük · 5 Sabit Koruma · +%15 Kaçınma. Gövde zırhı taşır (3), Ayakkabı kaçınmanın ana kaynağıdır (+%8).' },
  { id: 'yildiz', name: 'Yıldız Seti',      tag: '2 Koruma · +5 Zeka · +%15 BG',                  heroWeapon: 'staff_astral',    visuals: ['wizard', 'body_star', 'boots_star'], themeDesc: '6 Yük · 2 Sabit Koruma · +5 Zeka · +%15 Büyü Gücü. Şapka Zeka (+3), Pelerin Büyü Gücü (+%10) ve koruma (2) odağıdır.' },
  { id: 'cubbe',  name: 'Kızıl Cübbe Seti', tag: '3 Koruma · +%25 BK · +%25 Tüm El · +%25 Element', heroWeapon: 'staff_rune', visuals: ['head_robe', 'robe', 'crimson'], themeDesc: '7 Yük · 3 Sabit Koruma · +%25 BK · +%25 Tüm Element. Başlık (+%5), Gövde (+%15) ve Çizme (+%5) 6 element renginden biriyle düşer — tam uyumlu set tek elemente +%25 hasar verir!' },
  { id: 'gece',   name: 'Gece Seti',        tag: '4 Koruma · +%25 Krit Ş/H · -4 Gürültü',         heroWeapon: 'dagger_assassin', visuals: ['crown', 'shadow', 'rune'],         themeDesc: '9 Yük · 4 Sabit Koruma · +%25 Krit Şansı · +%25 Krit Hasarı · -4 Gürültü. Maske Krit Şansı (+%15), Zırh Krit Hasarı (+%15), Çizme sessizlik (-2) odağıdır.' },
  { id: 'gunduz', name: 'Gündüz Seti',      tag: '7 Koruma · +%50 BK · +%25 El · Krit/Kaçınma',   heroWeapon: 'sword_special',   visuals: ['head_day', 'body_day', 'boots_day'], themeDesc: '13 Yük · 7 Sabit Koruma · +%50 Büyü Koruması · +%25 Tüm Element · Kafada +%10 Krit Şansı · Ayakkabıda +%5 Kaçınma.' },
];
const THEME_ARMOR_SETS = THEME_SET_DEFS.map((s) => ({
  ...s,
  pieces: s.visuals.map((v) => {
    const p = THEME_BY_VIS[v];
    const statLbl = formatBonusSummary(p);
    return {
      slot: KIND_TO_SLOT[p.kind],
      visual: p.visual,
      name: p.name,
      prot: p.prot ?? 0,
      weight: p.weight ?? 1,
      bonusLbl: statLbl,
      source: p.isSpecial ? 'Düellocu · Kilitli Sandık' : 'Genel Ganimet · Sandıklar',
      role: \`\${p.desc} (\${p.prot ?? 0} Sabit Koruma · \${p.weight} Yük · \${statLbl} · Özgürce karıştırılabilir.)\`,
    };
  }),
}));

const OTHER_GROUPS = [
  {
    title: 'Büyü Kitapları — Öğrenme Sistemi (3 Kitap Tipi × 6 Element = 18 Görsel)',
    subtitle: 'Kitaplar Zeka gereksinimi ile kalıcı büyü öğretir · Tip 2 & 3 yeni büyüler için hazır taslak şablonlardır',
    items: SPELLBOOK_CATALOG.map((sp) => ({
      visual: sp.visual,
      bookTier: 1,
      name: \`\${sp.name} (\${sp.spellName})\`,
      tag: \`Zeka \${sp.intReq}\`,
      stat: \`\${sp.dmg} Hasar · \${sp.mpCost} MP · Menzil \${sp.range}\`,
      source: 'Genel Ganimet · Sandıklar',
      role: sp.desc,
    })),
  },
  {
    title: 'Kadim Sembollü Parşömenler (6 Sembol · 6 Aktif Etki)',
    subtitle: 'Her yeni oyunda 6 kadim sembol rastgele atanır · Büyü gücü gerekmez · Lanetli & Temizleyici etkiler',
    items: ACTIVE_SCROLL_EFFECTS.map((eff, i) => {
      const info = SCROLL_EFFECT_INFO[eff];
      const glyph = SCROLL_GLYPHS[i];
      return {
        visual: \`scroll_\${glyph}\`,
        scrEff: eff,
        name: info.name,
        tag: info.good ? \`Faydalı · %\${SCROLL_DROP_WEIGHTS[eff]}\` : \`Lanetli · %\${SCROLL_DROP_WEIGHTS[eff]}\`,
        stat: eff === 'blood_curse'
          ? '-10 Maks. Can · +%10 Krit Şans & Hasar (Lanet)'
          : eff === 'remove_curse'
            ? 'Lanetli Eşyayı / Kan Mührünü Temizler (En Yüksek Oran)'
            : 'Anlık Etki · Büyü Gücü Gerekmez',
        source: 'Canavar Ganimeti · Rastgele Sembol',
        role: info.desc,
      };
    }),
  },
  {
    title: 'Eşya & Silah Lanetleri (5 Silah · 5 Eşya Laneti)',
    subtitle: 'Bilinmeyen ekipmanlar lanetli düşebilir · Giyilince çıkarılamaz (kırmızı yuva) · Tanıma ile önceden görülür, Lanet Kaldırma ile silinir',
    items: [
      ...WEAPON_CURSES.map((cid) => ({
        visual: 'sword_curved',
        cursedBg: true,
        name: CURSE_INFO[cid].name,
        tag: 'Silah Laneti',
        stat: 'Giyilince kilitlenir',
        source: 'Lanetli Silahlar',
        role: CURSE_INFO[cid].desc,
      })),
      ...GEAR_CURSES.map((cid) => ({
        visual: 'plate',
        cursedBg: true,
        name: CURSE_INFO[cid].name,
        tag: 'Zırh / Takı Laneti',
        stat: 'Giyilince kilitlenir',
        source: 'Lanetli Zırh & Takılar',
        role: CURSE_INFO[cid].desc,
      })),
    ],
  },
  {
    title: 'Yüzük Pasifleri (15 Pasif · 6 Yüzük Tipi · Maks +2 Parşömen)',
    subtitle: 'Her yüzük 6 farklı görsel tipten herhangi biriyle düşebilir · Parantez içi Takı Güçlendirme Parşömeni artışıdır',
    items: RING_PASSIVE_CATALOG.map((bp) => ({
      visual: bp.defaultVisual,
      name: bp.name,
      tag: 'Yüzük · 0 Yük',
      stat: \`\${bp.baseLabel}  (Geliştirme: \${bp.upgradeLabel})\`,
      source: 'Genel Ganimet · Sandıklar',
      role: bp.desc,
    })),
  },
  {
    title: 'Nadir Niş Kolye Pasifleri (8 Pasif · 5 Kolye Tipi · Maks +2 Parşömen)',
    subtitle: 'Düşme oranı yüzüklere göre daha azdır (%26) · Build değiştiren özgün niş pasifler sunar',
    items: NECKLACE_PASSIVE_CATALOG.map((bp) => ({
      visual: bp.defaultVisual,
      name: bp.name,
      tag: 'Kolye · Nadir',
      stat: \`\${bp.baseLabel}  (Geliştirme: \${bp.upgradeLabel})\`,
      source: 'Nadir Ganimet · Kilitli Sandık',
      role: bp.desc,
    })),
  },
  {
    title: 'Artifaktlar (3)',
    subtitle: '12 turda şarj olan saf aktif yetenekler',
    items: [
      { visual: 'art_cloak', name: 'Gölge Pelerini', tag: 'Artifakt', stat: '3 Tur Görünmezlik', mat: 'shadowweave', source: 'Sandıklar', role: '12 tur şarj · Sürpriz saldırı açma veya kaçış.' },
      { visual: 'art_chalice', name: 'Kan Kadehi', tag: 'Artifakt', stat: '+14 Can', mat: 'blood_gold', source: 'Genel Ganimet · Sandıklar', role: '12 tur şarj · Sürdürülebilir şifa.' },
      { visual: 'art_lantern', name: 'Parlak Fener', tag: 'Artifakt', stat: '14 Tur +3 Görüş', mat: 'sun_brass', source: 'Kilitli Sandık', role: '12 tur şarj · Karanlık odaları uzaktan gör.' },
    ],
  },
];

let activeSec = 'all';
let previewQ = -3;
let previewRobeElem = 'fire';
let searchTerm = '';

function weaponRangeAt(w, q) {
  const step = q + 3;
  return [w.minDmg + step, w.maxDmg + step];
}

function weaponWeightAt(w, q) {
  return getWeaponEffectiveWeight(w.weight, q);
}

const modalBg = document.getElementById('roleModal');
const modalIconWrap = document.getElementById('modalIconWrap');
const modalName = document.getElementById('modalName');
const modalSub = document.getElementById('modalSub');
const modalRole = document.getElementById('modalRole');
const modalMeta = document.getElementById('modalMeta');

function openRoleModal(cfg) {
  modalIconWrap.innerHTML = '';
  const cv = document.createElement('canvas');
  cv.width = 120; cv.height = 120;
  drawItemIcon(cv.getContext('2d'), cfg.visual, 120, cfg.iconQ ?? -1, cfg.potEff ?? null, cfg.robeElem, cfg.bookTier ?? 1, cfg.scrEff ?? null);
  modalIconWrap.appendChild(cv);
  modalName.textContent = cfg.name;
  modalSub.textContent = cfg.sub;
  modalRole.textContent = cfg.role;
  modalMeta.innerHTML = cfg.meta.map(([k, v]) => \`<div class="m-kv"><span>\${k}</span><strong>\${v}</strong></div>\`).join('');
  modalBg.classList.add('open');
}
document.getElementById('btnCloseModal').addEventListener('click', () => modalBg.classList.remove('open'));
modalBg.addEventListener('click', (e) => { if (e.target === modalBg) modalBg.classList.remove('open'); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') modalBg.classList.remove('open'); });

const MATERIAL_CRAFT_LABELS = {
  [-3]: 'Segment 1 · Ham Döküm & Patina',
  [-2]: 'Segment 1 · Kaba Dövme & Çizik',
  [-1]: 'Segment 2 · Saten Ayna',
  [0]:  'Segment 2 · Şam Dalgalı',
  [1]:  'Segment 3 · Hilal Gravür',
  [2]:  'Segment 3 · Kristal Örgü',
  [3]:  'Segment 4 · Fasetli Cevher',
};

function renderTierStrip() {
  const strip = document.getElementById('tierStrip');
  strip.innerHTML = '';
  for (const q of MATERIAL_TIERS) {
    const m = ITEM_MATERIALS[getQualityMaterial(q)];
    const step = q + 3;
    const wtBonus = getMaterialWeightBonus(q);
    const sign = q > 0 ? '+' + q : String(q);
    const card = document.createElement('div');
    card.className = 'tier-card' + (previewQ === q ? ' active' : '');
    card.innerHTML = \`
      <div class="tier-icons">
        <div class="neutral-slot"></div>
        <div class="neutral-slot"></div>
        <div class="neutral-slot"></div>
      </div>
      <div class="tier-name" style="color:\${m.badgeColor}">\${m.name} (\${sign})</div>
      <div class="tier-craft">\${MATERIAL_CRAFT_LABELS[q]}</div>
      <div class="tier-meta">Hasar +\${step}/+\${step} · Yük \${wtBonus > 0 ? '+' + wtBonus : '+0'}</div>
    \`;
    const slots = card.querySelectorAll('.neutral-slot');
    ['runeblade', 'battleaxe_double', 'plate'].forEach((vis, i) => {
      slots[i].style.background = getMaterialSlotBg(undefined, q);
      const cv = document.createElement('canvas');
      cv.width = 96; cv.height = 96;
      drawItemIcon(cv.getContext('2d'), vis, 96, q, null);
      slots[i].appendChild(cv);
    });
    card.addEventListener('click', () => {
      previewQ = q;
      renderTierStrip();
      renderAll();
    });
    strip.appendChild(card);
  }
}

function matchesSearch(str) {
  const q = searchTerm.trim().toLowerCase();
  return !q || str.toLowerCase().includes(q);
}

function renderWeaponsSection(root) {
  const mNow = ITEM_MATERIALS[getQualityMaterial(previewQ)];
  const wtBonusNow = getMaterialWeightBonus(previewQ);
  const sec = document.createElement('div');
  sec.innerHTML = \`
    <div class="sec-banner">
      <h2>Silahlar — Iskalamasız Aralıklı Sistem · 7 Malzeme Zinciri (31 Silah)</h2>
      <span>Seçili Malzeme: <strong style="color:\${mNow.badgeColor}">\${mNow.name}</strong> (Hasar +\${previewQ + 3}/+\${previewQ + 3} · Yük +\${wtBonusNow})</span>
    </div>
    <div class="rule-bar">
      <strong>Temel Kurallar:</strong>
      <span class="rule-chip gd">Min Hasar ≥ 1 (Rastgele Iskalama Yok!)</span>
      <span class="rule-chip cy">Malzeme: +1/+1 Hasar · +1/+2/+3 Kalitede +1/+2/+3 Yük · Elde Boyut Büyür</span>
      <span class="rule-chip">Bronz Tavanları: Kılıç 8 · Mızrak 6 · Balta 12 · Balyoz 10 · Bıçak 7 · Yumruk 9 · Yay 4 · Asa 5</span>
    </div>
    <div class="studio-grid" id="weaponStudioGrid"></div>
  \`;
  let anyShown = false;

  for (const grp of WEAPON_GROUPS) {
    const items = grp.items.filter((w) => matchesSearch(w.name + ' ' + grp.title + ' ' + w.role + ' ' + (w.weaponTrait || '')));
    if (!items.length) continue;
    anyShown = true;

    const gh = document.createElement('div');
    gh.className = 'sub-group-head';
    gh.innerHTML = \`<h3>\${grp.title}</h3><small>\${grp.subtitle}</small>\`;
    sec.appendChild(gh);

    const wrap = document.createElement('div');
    wrap.className = 'item-table-wrap';
    const tbl = document.createElement('table');

    const tierThs = MATERIAL_TIERS.map((q) => {
      const m = ITEM_MATERIALS[getQualityMaterial(q)];
      const sign = q > 0 ? '+' + q : String(q);
      const wb = getMaterialWeightBonus(q);
      return \`<th style="text-align:center;color:\${m.badgeColor};">\${m.name}<br><small style="opacity:0.75">(\${sign}\${wb > 0 ? ' · +' + wb + 'Y' : ''})</small></th>\`;
    }).join('');

    tbl.innerHTML = \`
      <thead>
        <tr>
          <th class="ico-cell">İkon</th>
          <th>Silah &amp; Tercih Aralığı</th>
          <th style="text-align:center;">Yük (\${mNow.name})</th>
          <th style="text-align:center;">Menzil</th>
          \${tierThs}
        </tr>
      </thead>
      <tbody></tbody>
    \`;
    const tbody = tbl.querySelector('tbody');

    for (const w of items) {
      const dtLbl = w.dmgType === 'slash' ? 'Kesme' : w.dmgType === 'pierce' ? 'Delme' : 'Ezme';
      const minMat = ITEM_MATERIALS[getQualityMaterial(w.minQuality)];
      const effWeight = weaponWeightAt(w, previewQ);
      const grip = computeWeaponGrip(w.visual, effWeight, w.ranged);
      const is2H = !w.ranged && grip === '2h';
      const rangeVal = w.range ?? 1;
      const traitLbl = w.weaponTrait ? TRAIT_LABELS[w.weaponTrait] : '';
      const tr = document.createElement('tr');
      tr.className = 'clickable';

      const cells = MATERIAL_TIERS.map((q) => {
        const [lo, hi] = weaponRangeAt(w, q);
        const wq = weaponWeightAt(w, q);
        const isTheo = q < w.minQuality;
        const cls = ['matrix-cell', isTheo ? 'theo' : '', q === previewQ ? 'sel-col' : ''].filter(Boolean).join(' ');
        const wb = getMaterialWeightBonus(q);
        return \`<td class="\${cls}">\${lo}–\${hi}\${wb > 0 ? \`<span class="matrix-wt">\${wq}Y</span>\` : ''}</td>\`;
      }).join('');

      const archCls = w.arch === 'rebel' ? 'rebel' : w.arch === 'endgame' ? 'endgame' : w.arch === 'mid' ? 'midtier' : 'sep';
      tr.innerHTML = \`
        <td class="ico-cell"><div class="neutral-slot"></div></td>
        <td class="name-cell">
          <strong>\${w.name}</strong>
          <span class="pill \${archCls}">\${w.archLbl}</span>
          <span class="pill \${w.dmgType}">\${dtLbl}</span>
          \${traitLbl ? \`<span class="pill sep">\${traitLbl}</span>\` : ''}
          \${w.minQuality > -3 ? \`<span class="pill gate">Min: \${minMat.name}+</span>\` : ''}
          <span class="hint-click">\${w.role}</span>
        </td>
        <td style="text-align:center;">
          <span class="num-weight">\${effWeight}</span>
          <span class="wt-sub \${is2H ? 'twoh' : ''}">\${w.ranged ? 'Menzilli' : is2H ? 'Çift El' : 'Tek El'}\${wtBonusNow > 0 ? \` (Taban \${w.weight})\` : ''}</span>
        </td>
        <td style="text-align:center;"><span class="num-range">\${rangeVal}</span></td>
        \${cells}
      \`;

      const cv = document.createElement('canvas');
      cv.width = 88; cv.height = 88;
      drawItemIcon(cv.getContext('2d'), w.visual, 88, previewQ, null);
      const slotEl = tr.querySelector('.neutral-slot');
      slotEl.style.background = getMaterialSlotBg(undefined, previewQ);
      slotEl.appendChild(cv);

      tr.addEventListener('click', () => {
        const [lo, hi] = weaponRangeAt(w, previewQ);
        const bonusTxt = formatBonusSummary(w);
        openRoleModal({
          visual: w.visual,
          iconQ: previewQ,
          name: w.name,
          sub: \`\${grp.title.replace(/ \\(\\d+\\)/, '')} · \${dtLbl} Hasarı · \${w.ranged ? 'Menzilli' : is2H ? 'Çift El' : 'Tek El'}\`,
          role: w.role,
          meta: [
            [\`\${mNow.name} Hasarı\`, \`\${lo} – \${hi}\${previewQ < w.minQuality ? ' (Teorik)' : ''}\`],
            ['Yük & Tutuş', \`\${effWeight} Yük (Taban \${w.weight}) · \${is2H ? 'Çift El' : w.ranged ? 'Menzilli' : 'Tek El'}\`],
            ['Min. Malzeme · Menzil', \`\${minMat.name}+ · Menzil \${rangeVal}\`],
            ['Özellik / Bonus', [traitLbl, bonusTxt !== '—' ? bonusTxt : ''].filter(Boolean).join(' · ') || '—'],
          ],
        });
      });
      tbody.appendChild(tr);
    }

    wrap.appendChild(tbl);
    sec.appendChild(wrap);
  }
  if (anyShown) {
    root.appendChild(sec);
    initWeaponStudio(sec.querySelector('#weaponStudioGrid'));
  }
}

let studioRaf = 0;
let selectedStudioWeapon = 'runeblade';
function initWeaponStudio(gridEl) {
  if (!gridEl) return;
  if (studioRaf) cancelAnimationFrame(studioRaf);

  const flatWeapons = WEAPON_GROUPS.flatMap((g) => g.items);

  const left = document.createElement('div');
  left.className = 'studio-card';
  left.innerHTML = \`
    <h3>Canlı Silah Boyutu &amp; Sabit Ayak Vuruş Stüdyosu</h3>
    <div class="studio-live">
      <div class="studio-stage" id="studioStage" title="Vuruşu görmek için tıkla"><canvas width="208" height="208"></canvas></div>
      <div class="studio-ctrls">
        <select id="stSel"></select>
        <div id="stAnimName" style="font-size:11.5px;color:#ffd085;font-weight:700;"></div>
        <div class="studio-stat-row" id="stStatRow"></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
          <button class="btn active" id="stBtnSwing" style="padding:5px 11px;">▶ Vuruşu İzle</button>
          <span style="font-size:11px;color:var(--muted);">Üstten malzeme seçerek boyut artışını gör</span>
        </div>
        <div id="stPresets" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:2px;"></div>
      </div>
    </div>
  \`;

  const right = document.createElement('div');
  right.className = 'studio-card';
  right.innerHTML = \`
    <h3 id="stTierTitle">Seçili Silah — 7 Malzeme Ölçeklemesi</h3>
    <table class="tier-mini">
      <thead><tr><th>Malzeme</th><th>Hasar</th><th>Yük</th><th>Durum</th></tr></thead>
      <tbody id="stTierBody"></tbody>
    </table>
  \`;

  gridEl.appendChild(left);
  gridEl.appendChild(right);

  const stSel = left.querySelector('#stSel');
  const stAnimName = left.querySelector('#stAnimName');
  const stStatRow = left.querySelector('#stStatRow');
  const stPresets = left.querySelector('#stPresets');
  const stTierTitle = right.querySelector('#stTierTitle');
  const stTierBody = right.querySelector('#stTierBody');
  const cv = left.querySelector('canvas');
  const ctx = cv.getContext('2d');

  for (const w of flatWeapons) {
    const o = document.createElement('option');
    const effW = weaponWeightAt(w, previewQ);
    const grip = computeWeaponGrip(w.visual, effW, w.ranged);
    o.value = w.visual;
    o.textContent = \`\${w.name} (\${effW} Yük · \${w.ranged ? 'Menzilli' : grip === '2h' ? 'Çift El' : 'Tek El'})\`;
    stSel.appendChild(o);
  }
  stSel.value = selectedStudioWeapon;

  let animT = -1;
  const triggerSwing = () => { animT = 0; };
  left.querySelector('#stBtnSwing').addEventListener('click', triggerSwing);
  left.querySelector('#studioStage').addEventListener('click', triggerSwing);

  const animStyleText = (w, is2H) => {
    if (w.ranged) return 'Animasyon: Sabit Ayak Yay Germe & Ok Atışı';
    if (w.visual.startsWith('fist_')) return is2H ? 'Animasyon: İki Elde 1–2 Sol Direkt & Sağ Kroşe (2H)' : 'Animasyon: Tek El Güçlü Direkt Yumruk (1H)';
    if (w.visual === 'dagger' || w.visual === 'dagger_assassin') return 'Animasyon: Ters-Tutuş Suikastçı Savurma Kesiği (1H)';
    if (w.visual === 'dagger_stiletto') return 'Animasyon: Yıldırım İğne Saplama (1H)';
    if (w.visual === 'dagger_kris') return 'Animasyon: Dalgasal Dalış Saplaması (1H)';
    if (isSpearVisual(w.visual)) return is2H ? 'Animasyon: İki Elle Geril & Sapla (2H)' : 'Animasyon: Tek El Seri Dürtme (1H)';
    if (w.visual === 'runeblade' || w.visual === 'sword_curved' || w.visual === 'greatsword' || w.visual === 'sword_special') {
      return is2H ? 'Animasyon: Geniş Yatay İki Elli Savurma (2H)' : 'Animasyon: Seri Tek El Çapraz Kesme (1H)';
    }
    if (is2H) return 'Animasyon: İki Elle Baş-Üstü Kaldır & İndir (2H)';
    if (w.dmgType === 'crush') return 'Animasyon: Tek El Savurmalı Ezme (1H)';
    return 'Animasyon: Tek El Çapraz Kesme (1H)';
  };

  const syncStudioInfo = () => {
    const w = flatWeapons.find((x) => x.visual === stSel.value) ?? flatWeapons[0];
    selectedStudioWeapon = w.visual;
    const effW = weaponWeightAt(w, previewQ);
    const grip = computeWeaponGrip(w.visual, effW, w.ranged);
    const is2H = !w.ranged && grip === '2h';
    const dtLbl = w.dmgType === 'slash' ? 'Kesme' : w.dmgType === 'pierce' ? 'Delme' : 'Ezme';
    const [lo, hi] = weaponRangeAt(w, previewQ);
    const mNow = ITEM_MATERIALS[getQualityMaterial(previewQ)];
    stAnimName.textContent = animStyleText(w, is2H);
    stStatRow.innerHTML = \`
      <span style="color:#ffba8c;font-weight:800;">\${mNow.name}: \${lo}–\${hi} (\${dtLbl})</span>
      <span style="color:#f2be54;font-weight:800;">· Yük: \${effW}\${is2H ? ' (Çift El)' : ''}</span>
      \${(w.range ?? 1) > 1 ? \`<span style="color:#6be4ff;font-weight:800;">· Menzil: \${w.range}</span>\` : ''}
    \`;

    stTierTitle.textContent = \`\${w.name} — 7 Kademe Hasar (+1/+1) & Yük\`;
    stTierBody.innerHTML = MATERIAL_TIERS.map((q) => {
      const m = ITEM_MATERIALS[getQualityMaterial(q)];
      const [a, b] = weaponRangeAt(w, q);
      const wq = weaponWeightAt(w, q);
      const isTheo = q < w.minQuality;
      const sign = q > 0 ? '+' + q : String(q);
      return \`
        <tr class="\${q === previewQ ? 'cur-tier' : ''}">
          <td style="color:\${m.badgeColor};font-weight:800;">\${m.name} (\${sign})</td>
          <td style="font-weight:800;color:\${isTheo ? '#7482a3' : '#fff'};">\${a}–\${b}</td>
          <td style="font-weight:700;color:\${wq > w.weight ? '#ffd085' : '#98a6c4'};">\${wq}Y</td>
          <td style="font-size:10.5px;color:\${isTheo ? '#7482a3' : '#6ee7a8'};">\${isTheo ? 'Teorik' : 'Düşer'}</td>
        </tr>
      \`;
    }).join('');
  };

  const STUDIO_PRESETS = [
    { label: 'Kısa Kılıç', visual: 'runeblade' },
    { label: 'Şövalye Kılıcı', visual: 'greatsword' },
    { label: 'Cellat Baltası', visual: 'executioner_axe' },
    { label: 'Savaş Çekici', visual: 'warhammer' },
    { label: 'Titan Yumruğu', visual: 'fist_titan' },
    { label: 'Ejder Mızrağı', visual: 'dragon_lance' },
    { label: 'Yıldız Asası', visual: 'staff_astral' },
  ];
  for (const pr of STUDIO_PRESETS) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.style.cssText = 'padding:2.5px 7px;font-size:10.5px;';
    b.textContent = pr.label;
    b.addEventListener('click', () => {
      stSel.value = pr.visual;
      syncStudioInfo();
      triggerSwing();
    });
    stPresets.appendChild(b);
  }

  stSel.addEventListener('change', () => { syncStudioInfo(); triggerSwing(); });
  syncStudioInfo();

  let lastTs = performance.now();
  const tick = (now) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    const w = flatWeapons.find((x) => x.visual === stSel.value) ?? flatWeapons[0];
    const effW = weaponWeightAt(w, previewQ);
    const grip = computeWeaponGrip(w.visual, effW, w.ranged);
    const is2H = !w.ranged && grip === '2h';
    const isSpear = isSpearVisual(w.visual);
    const isSword = w.visual === 'runeblade' || w.visual === 'sword_curved' || w.visual === 'greatsword' || w.visual === 'sword_special';
    const isFist = w.visual.startsWith('fist_');
    const isDagger = w.visual.startsWith('dagger');
    const dur = w.ranged
      ? 0.34
      : isSpear ? (is2H ? 0.42 : 0.32)
      : isFist ? (is2H ? 0.48 : 0.36)
      : isDagger ? (w.visual === 'dagger_stiletto' ? 0.32 : 0.36)
      : is2H ? (isSword ? 0.38 : 0.44)
      : (w.dmgType === 'crush' ? 0.30 : 0.24);
    let atkPhase = 0, bowPhase = 0, spearThrust = undefined;
    if (animT >= 0) {
      animT += dt;
      if (animT >= dur) animT = -1;
      else {
        const p = animT / dur;
        if (w.ranged) bowPhase = p;
        else if (isSpear) spearThrust = { phase: p, dx: 1.2, dy: 0 };
        else atkPhase = p;
      }
    }
    ctx.clearRect(0, 0, 208, 208);
    ctx.save();
    ctx.scale(2.08, 2.08);
    drawHeroModular(ctx, {
      head: null,
      body: null,
      boots: null,
      weapon: w.visual,
      weaponGrip: grip,
      weaponWeight: effW,
      weaponQuality: previewQ,
    }, now / 1000, { facing: 1, attackPhase: atkPhase, bowPhase, spearThrust });
    ctx.restore();
    studioRaf = requestAnimationFrame(tick);
  };
  studioRaf = requestAnimationFrame(tick);
}

function renderMetalArmorSection(root) {
  const mNow = ITEM_MATERIALS[getQualityMaterial(previewQ)];
  const sec = document.createElement('div');
  sec.id = 'metalArmorSection';
  sec.innerHTML = \`
    <div class="sec-banner">
      <h2>Savaşçı Metal Zırh Setleri — Sabit Koruma (4 Set · 7 Kademeli Zincir)</h2>
      <span>Seçili Malzeme: <strong style="color:\${mNow.badgeColor}">\${mNow.name}</strong> · Zar yok: yazan Koruma her vuruştan net düşer · Malzeme başına set +1</span>
    </div>
    <div class="rule-bar">
      <strong>Sabit Koruma Dengesi:</strong>
      <span class="rule-chip gd">Rastgele 0–N Zarı Yok (Net Sabit Koruma)</span>
      <span class="rule-chip cy">Bronz Set Toplamları: Örme Zincir 3 · Pullu Öncü 4 · Şövalye Plaka 6 · Kale Muhafızı 8</span>
      <span class="rule-chip">Aynı kademede silah tavanlarıyla (4..12) 1:1 ölçeklenir (+1 Silah / +1 Set)</span>
    </div>
  \`;

  const visibleSets = METAL_ARMOR_SETS.filter((set) => {
    const matchText = set.name + ' ' + set.tierTag + ' ' + set.themeDesc + ' ' + set.pieces.map((p) => p.name).join(' ');
    return matchesSearch(matchText);
  });
  if (!visibleSets.length) return;

  // Compact 7-Tier Fixed Armor Summary Matrix (side-by-side comparison across all 7 materials!)
  const matWrap = document.createElement('div');
  matWrap.className = 'item-table-wrap';
  const tierThs = MATERIAL_TIERS.map((q) => {
    const m = ITEM_MATERIALS[getQualityMaterial(q)];
    const sign = q > 0 ? '+' + q : String(q);
    return \`<th style="text-align:center;color:\${m.badgeColor};">\${m.name}<br><small style="opacity:0.75">(\${sign})</small></th>\`;
  }).join('');
  const matRows = visibleSets.map((set) => {
    const totalW = set.pieces.reduce((a, b) => a + b.weight, 0);
    const baseSplit = set.pieces.map((p) => p.prot).join('/');
    const cells = MATERIAL_TIERS.map((q) => {
      const tot = set.pieces.reduce((sum, p) => sum + p.prot + getArmorPieceMaterialBonus(p.kind, q), 0);
      const isTheo = q < set.minQuality;
      const cls = ['matrix-cell', isTheo ? 'theo' : '', q === previewQ ? 'sel-col' : ''].filter(Boolean).join(' ');
      return \`<td class="\${cls}">\${tot}</td>\`;
    }).join('');
    return \`
      <tr>
        <td class="name-cell">
          <strong>\${set.name}</strong>
          <span class="pill \${set.id === 'bastion' ? 'endgame' : 'sep'}">\${set.tierTag}</span>
          <span class="pill gate">Min: \${set.badge}</span>
          <span class="hint-click">\${set.breakpoint}</span>
        </td>
        <td style="text-align:center;"><span class="num-weight">\${totalW}</span><span class="wt-sub">\${set.pieces.map((p) => p.weight).join('/')}</span></td>
        <td style="text-align:center;font-weight:700;color:var(--good);">\${baseSplit}</td>
        \${cells}
      </tr>
    \`;
  }).join('');
  matWrap.innerHTML = \`
    <table>
      <thead>
        <tr>
          <th>Metal Zırh Seti &amp; Silah Eşiği</th>
          <th style="text-align:center;">Yük (K/G/A)</th>
          <th style="text-align:center;">Bronz (K/G/A)</th>
          \${tierThs}
        </tr>
      </thead>
      <tbody>\${matRows}</tbody>
    </table>
  \`;
  sec.appendChild(matWrap);

  const grid = document.createElement('div');
  grid.className = 'set-grid';

  for (const set of visibleSets) {
    const totalW = set.pieces.reduce((a, b) => a + b.weight, 0);
    let setProt = 0;
    for (const p of set.pieces) {
      setProt += p.prot + getArmorPieceMaterialBonus(p.kind, previewQ);
    }
    const isTheoSet = previewQ < set.minQuality;

    const card = document.createElement('div');
    card.className = 'set-card';
    card.innerHTML = \`
      <div class="set-card-head">
        <h3>\${set.name}</h3>
        <div>
          <span class="pill \${set.id === 'bastion' ? 'endgame' : 'sep'}">\${set.tierTag}</span>
          <span class="pill gate">Min: \${set.badge}</span>
          <span class="pill slash">\${totalW} Yük · \${setProt} Sabit Koruma</span>
        </div>
      </div>
      <div class="set-card-body">
        <div class="hero-stage">
          <canvas width="200" height="200"></canvas>
          <span class="stage-lbl" style="color:\${mNow.badgeColor}">\${mNow.name}\${isTheoSet ? ' (Teorik)' : ''}</span>
        </div>
        <div class="set-pieces"></div>
      </div>
      <div class="set-theme-desc">\${set.themeDesc}</div>
    \`;

    const hcv = card.querySelector('.hero-stage canvas');
    const hctx = hcv.getContext('2d');
    hctx.save();
    hctx.scale(2, 2);
    drawHeroModular(hctx, {
      head: set.pieces[0].visual, body: set.pieces[1].visual, boots: set.pieces[2].visual, weapon: set.heroWeapon,
      headQuality: previewQ, bodyQuality: previewQ, bootsQuality: previewQ, weaponQuality: previewQ,
    }, 0, { facing: 1 });
    hctx.restore();

    const pWrap = card.querySelector('.set-pieces');
    for (const p of set.pieces) {
      const val = p.prot + getArmorPieceMaterialBonus(p.kind, previewQ);
      const row = document.createElement('div');
      row.className = 'piece-row';
      row.innerHTML = \`
        <div class="neutral-slot"></div>
        <div class="piece-info">
          <strong>\${p.name}</strong>
          <small>\${p.slot} · Sabit \${p.weight} Yük</small>
        </div>
        <div class="piece-stats">
          <span class="def-v" style="\${isTheoSet ? 'opacity:0.65;font-style:italic;' : ''}">\${val} Koruma</span>
          <span class="wt-v">\${p.weight} Yük</span>
        </div>
      \`;
      const icv = document.createElement('canvas');
      icv.width = 88; icv.height = 88;
      drawItemIcon(icv.getContext('2d'), p.visual, 88, previewQ, null);
      const mSlot = row.querySelector('.neutral-slot');
      mSlot.style.background = getMaterialSlotBg(undefined, previewQ);
      mSlot.appendChild(icv);

      row.addEventListener('click', () => {
        const minMat = ITEM_MATERIALS[getQualityMaterial(p.minQuality)];
        const allTiers = MATERIAL_TIERS.map((q) => {
          const bn = getArmorPieceMaterialBonus(p.kind, q);
          return \`\${ITEM_MATERIALS[getQualityMaterial(q)].name}: \${p.prot + bn}\`;
        }).join(' · ');
        openRoleModal({
          visual: p.visual, iconQ: previewQ, name: p.name, sub: \`\${set.name} · \${p.slot} · \${p.weight} Yük\`, role: p.role,
          meta: [
            [\`\${mNow.name} Sabit Koruma\`, \`\${val}\${isTheoSet ? ' (Teorik)' : ''}\`],
            ['Yük & Min. Malzeme', \`\${p.weight} Yük · Min \${minMat.name}+\`],
            ['7 Kademe Koruma', allTiers],
            ['Kaynak', p.source],
          ],
        });
      });
      pWrap.appendChild(row);
    }
    grid.appendChild(card);
  }
  sec.appendChild(grid);
  root.appendChild(sec);
}

function renderThemeArmorSection(root) {
  const sec = document.createElement('div');
  sec.innerHTML = \`
    <div class="sec-banner">
      <h2>Özgün Tema Zırh Setleri (5 Set — Skin Önizleme)</h2>
      <span>Metal malzeme zincirinden bağımsız özgün görünümler · Set bonusu zorunluluğu yok</span>
    </div>
  \`;
  const grid = document.createElement('div');
  grid.className = 'set-grid';
  let anyShown = false;

  for (const set of THEME_ARMOR_SETS) {
    const matchText = set.name + ' ' + set.tag + ' ' + set.themeDesc + ' ' + set.pieces.map((p) => p.name).join(' ');
    if (!matchesSearch(matchText)) continue;
    anyShown = true;

    const totalW = set.pieces.reduce((a, b) => a + b.weight, 0);
    const card = document.createElement('div');
    card.className = 'set-card';
    card.innerHTML = \`
      <div class="set-card-head">
        <h3>\${set.name}</h3>
        <div>
          <span class="pill pierce">\${set.tag}</span>
          <span class="pill sep">\${totalW} Yük</span>
        </div>
      </div>
      <div class="set-card-body">
        <div class="hero-stage">
          <canvas width="200" height="200"></canvas>
          <span class="stage-lbl">Karakter Önizleme</span>
        </div>
        <div class="set-pieces"></div>
      </div>
      <div class="set-theme-desc">\${set.themeDesc}</div>
    \`;

    const hcv = card.querySelector('.hero-stage canvas');
    const hctx = hcv.getContext('2d');
    const isRobeSet = set.id === 'cubbe';
    hctx.save();
    hctx.scale(2, 2);
    drawHeroModular(hctx, {
      head: set.pieces[0].visual, body: set.pieces[1].visual, boots: set.pieces[2].visual, weapon: set.heroWeapon, weaponQuality: -1,
      headElement: isRobeSet ? previewRobeElem : undefined,
      bodyElement: isRobeSet ? previewRobeElem : undefined,
      bootsElement: isRobeSet ? previewRobeElem : undefined,
    }, 0, { facing: 1 });
    hctx.restore();

    if (isRobeSet) {
      const stageLbl = card.querySelector('.stage-lbl');
      const rsNow = ROBE_ELEMENT_STYLES[previewRobeElem];
      if (stageLbl && rsNow) {
        stageLbl.textContent = rsNow.label + ' Rengi';
        stageLbl.style.color = rsNow.badgeColor;
      }
      const swBar = document.createElement('div');
      swBar.className = 'robe-swatch-bar';
      for (const el of ROBE_ELEMENTS) {
        const rs = ROBE_ELEMENT_STYLES[el];
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'robe-swatch' + (previewRobeElem === el ? ' active' : '');
        sw.innerHTML = \`<span class="robe-dot" style="background:\${rs.hi}"></span>\${rs.label}\`;
        sw.addEventListener('click', () => {
          previewRobeElem = el;
          renderAll();
        });
        swBar.appendChild(sw);
      }
      card.insertBefore(swBar, card.querySelector('.set-card-body'));
    }

    const pWrap = card.querySelector('.set-pieces');
    for (const p of set.pieces) {
      const isElemPiece = p.visual === 'head_robe' || p.visual === 'robe' || p.visual === 'crimson';
      const rs = isElemPiece ? ROBE_ELEMENT_STYLES[previewRobeElem] : null;
      const elemPct = p.visual === 'robe' ? 15 : 5;
      const pieceName = rs
        ? (p.visual === 'head_robe' ? rs.headName : p.visual === 'crimson' ? rs.bootsName : rs.name)
        : p.name;
      const pieceBonus = rs
        ? (p.visual === 'head_robe'
            ? \`+%\${elemPct} \${rs.label} Hasarı · +%15 Büyü Koruması · +%5 Tüm Element\`
            : p.visual === 'robe'
              ? \`+%\${elemPct} \${rs.label} Hasarı · +%5 Büyü Koruması · +%15 Tüm Element\`
              : \`+%\${elemPct} \${rs.label} Hasarı · +%5 Büyü Koruması · +%5 Tüm Element\`)
        : p.bonusLbl;
      const pieceRole = rs
        ? \`\${pieceName}: \${rs.label} büyülerine +%\${elemPct} hasar (\${p.prot} Sabit Koruma · \${p.weight} Yük). Rastgele 6 element renginden biriyle düşer.\`
        : p.role;

      const row = document.createElement('div');
      row.className = 'piece-row';
      row.innerHTML = \`
        <div class="neutral-slot"></div>
        <div class="piece-info">
          <strong style="\${rs ? \`color:\${rs.badgeColor}\` : ''}">\${pieceName}</strong>
          <small>\${p.slot} · <span style="color:#6be4ff;font-weight:700;">\${pieceBonus}</span></small>
        </div>
        <div class="piece-stats">
          <span class="def-v">\${p.prot > 0 ? \`\${p.prot} Koruma\` : '0 Koruma'}</span>
          <span class="wt-v">\${p.weight} Yük</span>
        </div>
      \`;
      const icv = document.createElement('canvas');
      icv.width = 88; icv.height = 88;
      drawItemIcon(icv.getContext('2d'), p.visual, 88, -1, null, isElemPiece ? previewRobeElem : undefined);
      const slotEl = row.querySelector('.neutral-slot');
      if (isElemPiece) slotEl.style.background = getRobeElementSlotBg(previewRobeElem);
      slotEl.appendChild(icv);

      row.addEventListener('click', () => {
        openRoleModal({
          visual: p.visual, iconQ: -1, robeElem: isElemPiece ? previewRobeElem : undefined,
          name: pieceName, sub: \`\${set.name} (\${set.tag}) · \${p.slot}\`, role: pieceRole,
          meta: [['Sabit Koruma', String(p.prot)], ['Yük', String(p.weight)], ['Bonus', pieceBonus], ['Kaynak', p.source]],
        });
      });
      pWrap.appendChild(row);
    }
    grid.appendChild(card);
  }
  if (anyShown) { sec.appendChild(grid); root.appendChild(sec); }
}

function renderOtherSection(root) {
  const sec = document.createElement('div');
  sec.id = 'otherSection';
  sec.innerHTML = \`
    <div class="sec-banner">
      <h2>Büyü Kitapları, Kadim Parşömenler, Takılar &amp; Artifaktlar</h2>
      <span>3 farklı kitap tipi × 6 element · 6 rastgele kadim parşömen sembolü</span>
    </div>
  \`;
  let anyShown = false;

  // Visual Showcase 1: 3 Spellbook Types × 6 Elements (18 icons!)
  if (matchesSearch('büyü kitabı grimoire el yazması cilt ateş su toprak hava aydınlık karanlık')) {
    anyShown = true;
    const gh = document.createElement('div');
    gh.className = 'sub-group-head';
    gh.innerHTML = '<h3>3 Büyü Kitabı Tipi × 6 Element (18 Görsel)</h3><small>Her elementin 3 farklı kitap tasarımı — Tip 2 &amp; 3 yeni büyüler için hazır</small>';
    sec.appendChild(gh);

    const wrap = document.createElement('div');
    wrap.className = 'item-table-wrap';
    const tbl = document.createElement('table');
    tbl.innerHTML = \`
      <thead>
        <tr>
          <th>Element</th>
          <th style="text-align:center;">\${BOOK_TIER_LABELS[1]}</th>
          <th style="text-align:center;">\${BOOK_TIER_LABELS[2]}</th>
          <th style="text-align:center;">\${BOOK_TIER_LABELS[3]}</th>
        </tr>
      </thead>
      <tbody></tbody>
    \`;
    const tbody = tbl.querySelector('tbody');
    for (const sp of SPELLBOOK_CATALOG) {
      const tr = document.createElement('tr');
      const rs = ROBE_ELEMENT_STYLES[sp.spellElement];
      tr.innerHTML = \`
        <td class="name-cell"><strong style="color:\${rs ? rs.badgeColor : '#fff'}">\${rs ? rs.label : sp.spellElement}</strong><span class="hint-click">1 Dolu · 2 Boş Yuva (Tip 2 &amp; 3)</span></td>
        <td style="text-align:center;">
          <div class="neutral-slot" style="margin:0 auto;width:54px;height:54px;" data-bt="1"></div>
          <div style="margin-top:5px;font-size:11px;font-weight:700;color:#eef3ff;">\${sp.spellName}</div>
          <div style="font-size:10px;color:#8fa6c9;">Zeka \${sp.intReq} · \${sp.dmg} Hsr · \${sp.mpCost} MP · M\${sp.range}</div>
        </td>
        <td style="text-align:center;">
          <div class="neutral-slot" style="margin:0 auto;width:54px;height:54px;opacity:0.9;" data-bt="2"></div>
          <div style="margin-top:5px;font-size:11px;font-weight:700;color:#f2be54;">BOŞ YUVA (Tip 2)</div>
          <div style="font-size:10px;color:#8fa6c9;">Zeka 3 · Yeni beceri bekliyor</div>
        </td>
        <td style="text-align:center;">
          <div class="neutral-slot" style="margin:0 auto;width:54px;height:54px;opacity:0.9;" data-bt="3"></div>
          <div style="margin-top:5px;font-size:11px;font-weight:700;color:#c394ff;">BOŞ YUVA (Tip 3)</div>
          <div style="font-size:10px;color:#8fa6c9;">Zeka 5 · Yeni beceri bekliyor</div>
        </td>
      \`;
      [1, 2, 3].forEach((bt) => {
        const slot = tr.querySelector(\`[data-bt="\${bt}"]\`);
        const cv = document.createElement('canvas');
        cv.width = 104; cv.height = 104;
        drawItemIcon(cv.getContext('2d'), sp.visual, 104, -1, null, undefined, bt, null);
        slot.appendChild(cv);
      });
      tbody.appendChild(tr);
    }
    wrap.appendChild(tbl);
    sec.appendChild(wrap);
  }

  // Visual Showcase 2: 6 Unidentified Ancient-Glyph Scrolls
  if (matchesSearch('parşömen sembol kael vorn syr thul oth nyx tanıma görünmezlik ışınlanma takı')) {
    anyShown = true;
    const gh = document.createElement('div');
    gh.className = 'sub-group-head';
    gh.innerHTML = '<h3>6 Kadim Sembollü Parşömen (Bilinmeyen Görünümler)</h3><small>Her yeni oyunda bu 6 tekil sembol rastgele parşömen etkilerine atanır</small>';
    sec.appendChild(gh);

    const strip = document.createElement('div');
    strip.className = 'tier-strip';
    strip.style.marginBottom = '14px';
    for (const gl of SCROLL_GLYPHS) {
      const card = document.createElement('div');
      card.className = 'tier-card';
      card.innerHTML = \`
        <div class="tier-icons"><div class="neutral-slot" style="width:54px;height:54px;"></div></div>
        <div class="tier-name" style="color:#f2dfb3">\${SCROLL_GLYPH_LABELS[gl]}</div>
        <div class="tier-meta">Bilinmeyen · Rastgele Etki</div>
      \`;
      const cv = document.createElement('canvas');
      cv.width = 104; cv.height = 104;
      drawItemIcon(cv.getContext('2d'), \`scroll_\${gl}\`, 104, -1, null, undefined, 1, null);
      card.querySelector('.neutral-slot').appendChild(cv);
      strip.appendChild(card);
    }
    sec.appendChild(strip);
  }

  // Visual Showcase 3: 6 Ring Styles + 5 Necklace Styles
  if (matchesSearch('yüzük kolye takı madalyon halka muska tılsım')) {
    anyShown = true;
    const rgh = document.createElement('div');
    rgh.className = 'sub-group-head';
    rgh.innerHTML = '<h3>6 Farklı Yüzük Tipi &amp; 5 Farklı Kolye Tipi (Görsel Çeşitlilik)</h3><small>Her pasif özellik bu tiplerden herhangi biriyle düşebilir</small>';
    sec.appendChild(rgh);

    const tStrip = document.createElement('div');
    tStrip.className = 'tier-strip';
    tStrip.style.marginBottom = '14px';
    for (const rv of RING_VISUALS) {
      const card = document.createElement('div');
      card.className = 'tier-card';
      card.innerHTML = \`<div class="tier-icons"><div class="neutral-slot" style="width:52px;height:52px;"></div></div><div class="tier-name" style="color:#ffd470">\${RING_VISUAL_LABELS[rv] || rv}</div><div class="tier-meta">Yüzük Tipi</div>\`;
      const cv = document.createElement('canvas'); cv.width = 100; cv.height = 100;
      drawItemIcon(cv.getContext('2d'), rv, 100, -1, null);
      card.querySelector('.neutral-slot').appendChild(cv);
      tStrip.appendChild(card);
    }
    for (const nv of NECKLACE_VISUALS) {
      const card = document.createElement('div');
      card.className = 'tier-card';
      card.innerHTML = \`<div class="tier-icons"><div class="neutral-slot" style="width:52px;height:52px;"></div></div><div class="tier-name" style="color:#8af0ff">\${NECKLACE_VISUAL_LABELS[nv] || nv}</div><div class="tier-meta">Kolye Tipi (Nadir)</div>\`;
      const cv = document.createElement('canvas'); cv.width = 100; cv.height = 100;
      drawItemIcon(cv.getContext('2d'), nv, 100, -1, null);
      card.querySelector('.neutral-slot').appendChild(cv);
      tStrip.appendChild(card);
    }
    sec.appendChild(tStrip);
  }

  // Visual Showcase 4: Depth-Scaled Monster & Loot Drop Table (Kat 1..16+)
  if (matchesSearch('düşme oranı kat level canavar ganimet lanet malzeme')) {
    anyShown = true;
    const dgh = document.createElement('div');
    dgh.className = 'sub-group-head';
    dgh.innerHTML = '<h3>Kata Göre Canavar &amp; Ganimet Düşme Oranları (Yerde Serbest Eşya Yok)</h3><small>Tüm eşyalar ve lanetli ekipmanlar canavarlardan ve sandıklardan düşer</small>';
    sec.appendChild(dgh);

    const dWrap = document.createElement('div');
    dWrap.className = 'item-table-wrap';
    const dRows = DEPTH_LOOT_BANDS.map((b) => {
      const mCells = MATERIAL_TIERS.map((q) => {
        const v = b.materialWeights[q] || 0;
        return \`<td class="matrix-cell\${v === 0 ? ' theo' : ''}">\${v > 0 ? '%' + v : '—'}</td>\`;
      }).join('');
      return \`
        <tr>
          <td class="name-cell"><strong>\${b.label}</strong><span class="hint-click">Canavar düşürme: %\${Math.round(b.monsterItemChance * 100)} (Tüketim %\${Math.round(b.consumableShare * 100)} / Ekipman %\${Math.round((1 - b.consumableShare) * 100)})</span></td>
          <td style="text-align:center;color:#ff8599;font-weight:800;">%\${Math.round(b.curseChance * 100)}</td>
          <td style="text-align:center;font-size:11px;color:#b9c8eb;">%\${Math.round(b.metalArmorRatio * 100)} / %\${Math.round((1 - b.metalArmorRatio) * 100)}</td>
          <td style="text-align:center;font-size:11px;color:#ffd470;">%\${Math.round(b.ringRatio * 100)} / %\${Math.round((1 - b.ringRatio) * 100)}</td>
          \${mCells}
        </tr>
      \`;
    }).join('');
    const mThs = MATERIAL_TIERS.map((q) => {
      const m = ITEM_MATERIALS[getQualityMaterial(q)];
      return \`<th style="text-align:center;color:\${m.badgeColor};">\${m.name}</th>\`;
    }).join('');
    dWrap.innerHTML = \`
      <table>
        <thead>
          <tr>
            <th>Kat Bandı &amp; Canavar Düşme</th>
            <th style="text-align:center;">Lanet</th>
            <th style="text-align:center;">Metal/Tema</th>
            <th style="text-align:center;">Yüzük/Kolye</th>
            \${mThs}
          </tr>
        </thead>
        <tbody>\${dRows}</tbody>
      </table>
    \`;
    sec.appendChild(dWrap);
  }

  for (const grp of OTHER_GROUPS) {
    const items = grp.items.filter((it) => matchesSearch(it.name + ' ' + it.tag + ' ' + it.role));
    if (!items.length) continue;
    anyShown = true;

    const gh = document.createElement('div');
    gh.className = 'sub-group-head';
    gh.innerHTML = \`<h3>\${grp.title}</h3><small>\${grp.subtitle}</small>\`;
    sec.appendChild(gh);

    const wrap = document.createElement('div');
    wrap.className = 'item-table-wrap';
    const tbl = document.createElement('table');
    tbl.innerHTML = \`
      <thead><tr><th class="ico-cell">İkon</th><th>Eşya</th><th>Tür</th><th>Etki / Değer</th><th>Kaynak</th></tr></thead>
      <tbody></tbody>
    \`;
    const tbody = tbl.querySelector('tbody');

    for (const it of items) {
      const tr = document.createElement('tr');
      tr.className = 'clickable';
      tr.innerHTML = \`
        <td class="ico-cell"><div class="neutral-slot"></div></td>
        <td class="name-cell"><strong>\${it.name}</strong><span class="hint-click">\${it.role}</span></td>
        <td><span class="pill sep">\${it.tag}</span></td>
        <td style="font-weight:700;color:#d6e3ff;">\${it.stat}</td>
        <td style="color:var(--muted);font-size:11.5px;">\${it.source}</td>
      \`;
      const cv = document.createElement('canvas');
      cv.width = 88; cv.height = 88;
      drawItemIcon(cv.getContext('2d'), it.visual, 88, -1, it.potEff ?? null, undefined, it.bookTier ?? 1, it.scrEff ?? null);
      const oSlot = tr.querySelector('.neutral-slot');
      if (it.cursedBg) {
        oSlot.style.background = 'linear-gradient(180deg, #47111e 0%, #24080f 100%)';
        oSlot.style.borderColor = '#b5334d';
      } else if (it.mat) {
        oSlot.style.background = getMaterialSlotBg(it.mat, -1);
      }
      oSlot.appendChild(cv);

      tr.addEventListener('click', () => {
        openRoleModal({
          visual: it.visual, iconQ: -1, potEff: it.potEff ?? null, bookTier: it.bookTier ?? 1, scrEff: it.scrEff ?? null,
          name: it.name, sub: it.tag, role: it.role,
          meta: [['Etki / Değer', it.stat], ['Kaynak', it.source]],
        });
      });
      tbody.appendChild(tr);
    }
    wrap.appendChild(tbl);
    sec.appendChild(wrap);
  }
  if (anyShown) root.appendChild(sec);
}

function renderAll() {
  const root = document.getElementById('contentRoot');
  root.innerHTML = '';
  if (activeSec === 'all' || activeSec === 'weapons') renderWeaponsSection(root);
  if (activeSec === 'all' || activeSec === 'metal-armor') renderMetalArmorSection(root);
  if (activeSec === 'all' || activeSec === 'theme-armor') renderThemeArmorSection(root);
  if (activeSec === 'all' || activeSec === 'other') renderOtherSection(root);
}

document.querySelectorAll('#secFilters .btn').forEach((b) => {
  b.addEventListener('click', () => {
    activeSec = b.dataset.sec;
    document.querySelectorAll('#secFilters .btn').forEach((x) => x.classList.toggle('active', x === b));
    renderAll();
  });
});
document.getElementById('searchBox').addEventListener('input', (e) => { searchTerm = e.target.value; renderAll(); });

renderTierStrip();
renderAll();
</script>
</body>
</html>`;

const outPath = resolve(root, 'çıktı/esya-listesi-raporu.html');
writeFileSync(outPath, html, 'utf8');
console.log(`Report built OK (${(html.length / 1024).toFixed(1)} KB) -> çıktı/esya-listesi-raporu.html`);
