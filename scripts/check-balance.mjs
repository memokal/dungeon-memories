// Biom zaaf dengesi ve kat tehdit eğrisi denetimi: node scripts/check-balance.mjs
// 1) Her katta her hasar türünün ağırlıklı ortalama çarpanı (doğma ağırlığı × tehdit)
// 2) Gerçekten üretilen katlarda canavar sayısı, tehdit toplamı ve ayak basılacak oda sayısı
import { build } from 'esbuild';

const entry = `
import { FLOOR_PROFILES, getBiome, BIOMES } from './src/core/biomes.ts';
import { getBaseAffinity, KIND_SPECS } from './src/core/bestiary.ts';
import { generateFloor } from './src/core/dungeon.ts';

const PHYS = ['slash', 'pierce', 'crush'];
const MAGIC = ['fire', 'water', 'earth', 'air', 'light', 'dark'];
const avg = (p, d) => {
  const w = p.enemyWeights.map((e) => e.weight * KIND_SPECS[e.kind].threat);
  const t = w.reduce((a, b) => a + b, 0);
  return p.enemyWeights.reduce((s, e, i) => s + w[i] * getBaseAffinity(e.kind, d), 0) / t;
};
const f = (n) => n.toFixed(2).padStart(6);
let bad = 0;

console.log('Kat  ' + [...PHYS, ...MAGIC].map((d) => d.padStart(6)).join(''));
const biomeAvg = {};
for (const p of FLOOR_PROFILES) {
  if (p.minDepth % 5 === 0) continue;
  const row = [...PHYS, ...MAGIC].map((d) => avg(p, d));
  const id = getBiome(p.minDepth).id;
  (biomeAvg[id] ??= []).push(row);
  const flag = row.slice(0, 3).some((v) => v < 0.68 || v > 1.62) ? '  <-- sinir disi' : '';
  if (flag) bad++;
  console.log(String(p.minDepth).padStart(3) + '  ' + row.map(f).join('') + flag);
}
console.log('');
const totals = [];
for (const b of BIOMES) {
  const rows = biomeAvg[b.id];
  const m = rows[0].map((_, i) => rows.reduce((s, r) => s + r[i], 0) / rows.length);
  totals.push(m);
  console.log(b.id.padEnd(8) + m.map(f).join(''));
}
const all = totals[0].map((_, i) => totals.reduce((s, r) => s + r[i], 0) / totals.length);
console.log('ORT     ' + all.map(f).join(''));
if (Math.max(...all.slice(0, 3)) - Math.min(...all.slice(0, 3)) > 0.12) { bad++; console.log('Fiziksel turler arasi fark 0,12 sinirini asiyor'); }

console.log('\\nKat | canavar (en az-ort-en cok) | tehdit | kadro');
for (let d = 1; d <= 25; d++) {
  const N = 150; let min = 99, max = 0, sum = 0, th = 0; const seen = {};
  for (let i = 0; i < N; i++) {
    const g = generateFloor(d, 1);
    const es = g.enemies.filter((e) => !['deer', 'statue', 'duelist', 'duelist_archer'].includes(e.kind));
    min = Math.min(min, es.length); max = Math.max(max, es.length); sum += es.length;
    for (const e of es) { th += KIND_SPECS[e.kind].threat; seen[e.kind] = (seen[e.kind] ?? 0) + 1; }
    if (g.floor.emberVents?.length && d < 11) bad++;
  }
  const top = Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / N).toFixed(1)).join(', ');
  console.log(String(d).padStart(3) + ' | ' + min + '-' + (sum / N).toFixed(1) + '-' + max + ' | ' + (th / N).toFixed(1) + ' | ' + top);
}
if (bad) { console.log('\\nSORUN: ' + bad); process.exitCode = 1; } else console.log('\\nTemiz.');
`;

const out = await build({
  stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false,
});
await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));
