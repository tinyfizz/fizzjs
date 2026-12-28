// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { extensionCatalog } from './workspaces.mjs';
import { measureBundles } from './footprint.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = new URL('../skills/fizzjs/assets/extensions.json', import.meta.url);
const packages = extensionCatalog(root);
const sdk = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url)));
const routes = JSON.parse(fs.readFileSync(new URL('../skills/fizzjs/assets/module-routes.json', import.meta.url)));
for (const entry of Object.values(routes.builtins)) {
  if (!Object.hasOwn(sdk.exports, entry.replace(/^fizzjs/, '.'))) throw new Error('Unknown built-in entry ' + entry);
}
const content = JSON.stringify({ schemaVersion: 2, sdkVersion: sdk.version, packages }, null, 2) + '\n';
if (process.argv.includes('--write')) fs.writeFileSync(file, content);
else if (fs.readFileSync(file, 'utf8') !== content) throw new Error('Stale extension catalog. Run npm run catalog');
console.log('Verified capabilities for ' + packages.length + ' extensions.');

const labels = {
  en: ['Limit', 'Source', 'Entry', 'Declared hosts', 'Required features', 'Test environments'],
  'zh-CN': ['上限', '源码', '入口', '声明支持的宿主', '必需能力', '验证环境'],
  ja: ['上限', 'ソース', 'エントリ', '対応ホスト', '必須機能', '検証環境'],
  ko: ['한도', '소스', '진입점', '지원 대상 호스트', '필수 기능', '검증 환경'],
  es: ['Límite', 'Fuente', 'Entrada', 'Entornos admitidos', 'Requisitos', 'Entornos de prueba'],
  'pt-BR': ['Limite', 'Código', 'Entrada', 'Ambientes compatíveis', 'Requisitos', 'Ambientes de teste'],
};
const bundles = measureBundles(root);
const kib = (bytes) => (bytes / 1024).toFixed(2);
const budgets = bundles.map(({ dirs, files = [], maxBytes, rawBytes, gzipBytes }) => [
  [...dirs, ...files].map((p) => '`' + p.replace(/^src\//, 'fizzjs/').replace(/(?:\/index)?\.js$/, '') + '`').join(' + '),
  maxBytes / 1024, kib(rawBytes), kib(gzipBytes),
]);
const entries = packages.flatMap(({ entries }) => entries.map(({ entry, hosts, requires, verification }) =>
  ['`' + entry + '`', ...[hosts, requires, verification].map((list) => list.join(', ') || '—')]));

function table(source, key, headers, rows) {
  const start = '<!-- fizzjs:' + key + ' -->';
  const end = '<!-- /fizzjs:' + key + ' -->';
  const first = source.indexOf(start);
  const last = source.indexOf(end);
  if (first < 0 || last <= first) throw new Error('Missing architecture table ' + key);
  const lines = [headers, headers.map(() => '---'), ...rows].map((row) => '| ' + row.join(' | ') + ' |');
  return [source.slice(0, first) + start, '', ...lines, '', source.slice(last)].join('\n');
}

for (const [lang, [limit, raw, ...headers]] of Object.entries(labels)) {
  for (const page of ['architecture', 'comparison']) {
    const path = new URL('../docs/' + lang + '/' + page + '.md', import.meta.url);
    const source = fs.readFileSync(path, 'utf8');
    const updated = table(source, 'budgets', ['FizzJS', limit + ' gzip (KiB)', raw + ' (KiB)', 'gzip (KiB)'], budgets);
    const result = page === 'architecture' ? table(updated, 'entries', headers, entries) : updated;
    if (process.argv.includes('--write')) fs.writeFileSync(path, result);
    else if (source !== result) throw new Error('Stale ' + lang + ' ' + page + ' tables. Run npm run catalog');
  }
}
