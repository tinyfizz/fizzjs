// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Links root `fizzjs` and workspace `@tinyfizz/fizzjs-*` packages into local node_modules
// deterministically and offline so tests never accidentally resolve an older registry version.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extensionCatalog } from './workspaces.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const NODE_MODULES = path.join(ROOT, 'node_modules');

function ensureSymlink(linkPath, targetPath) {
  fs.mkdirSync(path.dirname(linkPath), { recursive: true });
  const stat = fs.lstatSync(linkPath, { throwIfNoEntry: false });
  if (stat) {
    if (!stat.isSymbolicLink()) throw new Error(`Refusing to replace non-link: ${linkPath}`);
    if (path.resolve(path.dirname(linkPath), fs.readlinkSync(linkPath)) === targetPath) return;
    fs.unlinkSync(linkPath);
  }
  const relTarget = path.relative(path.dirname(linkPath), targetPath);
  fs.symlinkSync(relTarget, linkPath, 'dir');
}

ensureSymlink(path.join(NODE_MODULES, 'fizzjs'), ROOT);

for (const { dir, name, kind } of extensionCatalog(ROOT)) {
  if (kind === 'bridge') continue;
  ensureSymlink(path.join(NODE_MODULES, ...name.split('/')), path.join(ROOT, dir));
}

console.log('Linked local fizzjs root and workspace packages into node_modules/.');
