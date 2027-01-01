// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const BUDGETS_GZIP = [
  { name: 'core (unminified source)', dirs: ['src/core'], maxBytes: 9 * 1024 },
  { name: 'core + 2d (unminified source)', dirs: ['src/core', 'src/2d'], maxBytes: 26 * 1024 },
  {
    name: 'core + 2d + juice + web host (unminified source)',
    dirs: ['src/core', 'src/2d', 'src/juice'],
    files: ['src/host/web.js'],
    maxBytes: 35 * 1024,
  },
  { name: 'geometry pure math (unminified source)', dirs: ['src/geometry'], maxBytes: 4 * 1024 },
  {
    name: 'input pure keyboard/gamepad (unminified source)',
    dirs: [],
    files: ['src/input/index.js'],
    maxBytes: 2 * 1024,
  },
];

export function listFilesRecursive(root, relDir, ext) {
  const fullDir = path.join(root, relDir);
  if (!fs.existsSync(fullDir)) return [];
  const results = [];
  const walk = (dir) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(ext)) {
        results.push(full);
      }
    }
  };
  walk(fullDir);
  return results;
}

export function measureBundles(root) {
  return BUDGETS_GZIP.map((tier) => {
    const files = tier.dirs.flatMap((dir) => listFilesRecursive(root, dir, '.js'));
    for (const file of tier.files || []) files.push(path.join(root, file));
    const source = files.map((file) => fs.readFileSync(file, 'utf8')).join('\n');
    const rawBytes = Buffer.byteLength(source);
    const gzipBytes = zlib.gzipSync(source, { level: 9 }).length;
    return { ...tier, rawBytes, gzipBytes };
  });
}
