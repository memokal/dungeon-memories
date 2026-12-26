import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const templatePath = resolve(root, 'src/template.html');
const distDir = resolve(root, 'dist');
const docsDir = resolve(root, 'docs');
const outHtmlPath = resolve(root, 'çıktı/dungeon-memories-demo.html');

const result = await build({
  entryPoints: [resolve(root, 'src/main.ts')],
  bundle: true,
  format: 'iife',
  target: ['es2020'],
  minify: false,
  write: false,
});

const jsCode = result.outputFiles[0].text;
const template = readFileSync(templatePath, 'utf8');
const bundledHtml = template.replace('/* __APP_BUNDLE__ */', () => jsCode);

mkdirSync(distDir, { recursive: true });
mkdirSync(docsDir, { recursive: true });
writeFileSync(resolve(distDir, 'index.html'), bundledHtml, 'utf8');
writeFileSync(resolve(docsDir, 'index.html'), bundledHtml, 'utf8');
writeFileSync(outHtmlPath, bundledHtml, 'utf8');

console.log(`Built OK (${(bundledHtml.length / 1024).toFixed(1)} KB) -> dist/index.html, docs/index.html & çıktı/dungeon-memories-demo.html`);
