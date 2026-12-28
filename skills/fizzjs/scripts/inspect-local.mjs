// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Parse the local ESM closure in a separate Node process. Never link or evaluate modules.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fs.realpathSync(process.cwd());
const files = new Map();
const packages = new Set();
const issues = [];
const queue = [path.resolve(process.argv[2])];
while (queue.length) {
  const file = queue.pop();
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
    issues.push(['blocked', 'Missing local entry ' + path.relative(root, file)]);
    continue;
  }
  const canonical = fs.realpathSync(file);
  const relative = path.relative(root, canonical);
  if (!canonical.startsWith(root + path.sep) || relative.split(path.sep).includes('node_modules') ||
      path.relative(process.cwd(), file).split(path.sep).includes('node_modules')) {
    issues.push(['blocked', 'Local imports must stay in project sources']);
    continue;
  }
  if (files.has(relative)) continue;
  if (!/\.m?js$/i.test(file)) {
    issues.push(['review', 'Verify non-JavaScript asset with target tooling: ' + relative]);
    continue;
  }
  const source = fs.readFileSync(canonical, 'utf8');
  files.set(relative, createHash('sha256').update(source).digest('hex'));
  try {
    const module = new vm.SourceTextModule(source);
    if (/\b(?:import|require)\s*(?:\/\*[\s\S]*?\*\/\s*)?\(/.test(source)) {
      issues.push(['review', 'Verify dynamic or CommonJS imports in ' + relative]);
    }
    const specs = module.moduleRequests?.map(({ specifier }) => specifier) ?? module.dependencySpecifiers;
    for (const specifier of specs) {
      if (/^\.{1,2}\//.test(specifier)) {
        queue.push(fileURLToPath(new URL(specifier, pathToFileURL(canonical))));
      } else {
        packages.add(specifier);
      }
    }
  } catch (error) {
    issues.push(['blocked', 'Invalid ESM in ' + relative + ': ' + error.message]);
  }
}
console.log(JSON.stringify({ files: [...files], packages: [...packages], issues }));
