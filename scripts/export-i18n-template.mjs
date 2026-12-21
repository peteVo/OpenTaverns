#!/usr/bin/env node
// Exports a JSON translation template derived from the English shared club bundles.
// Usage: node scripts/export-i18n-template.mjs [--out path/to/template.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const bundles = [
  'apps/web/src/catalogue-text.ts',
  'apps/web/src/archive-text.ts',
  'apps/web/src/lobby-text.ts',
  'apps/web/src/game-night-text.ts',
];

const template = {
  _meta: {
    baseLocale: 'en',
    targetLocale: 'REPLACE_WITH_BCP47_CODE',
    generatedAt: new Date().toISOString().slice(0, 10),
    bundles: {},
  },
};

for (const file of bundles) {
  const source = readFileSync(resolve(file), 'utf8');
  const keys = [...source.matchAll(/^\s{2}([a-zA-Z0-9_]+):/gm)].map(m => m[1]);
  template._meta.bundles[file] = [...new Set(keys)];
}

const outIdx = process.argv.indexOf('--out');
const output = JSON.stringify(template, null, 2) + '\n';
if (outIdx >= 0 && process.argv[outIdx + 1]) {
  writeFileSync(resolve(process.argv[outIdx + 1]), output, 'utf8');
  console.log(`Wrote i18n template to ${process.argv[outIdx + 1]}`);
} else {
  process.stdout.write(output);
}
