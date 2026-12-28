// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const origin = 'https://fizzjs.tinyfizz.com';

// Walk the actual linked documents. In an installed package, hosted guides
// are external and are checked separately against the static site build.
export function checkResources(root, site = false) {
  const queue = ['llms.txt', 'REFERENCE.md', 'skills/fizzjs/SKILL.md'];
  if (site) queue.push('llms-full.txt');
  const visited = new Set();
  while (queue.length) {
    const file = queue.pop();
    if (visited.has(file)) continue;
    visited.add(file);
    const full = path.join(root, file);
    assert.ok(fs.statSync(full).isFile() && fs.statSync(full).size, `Empty resource: ${file}`);
    if (!/\.(md|txt)$/.test(file)) continue;
    const text = fs.readFileSync(full, 'utf8');
    for (const [, href] of text.matchAll(/\]\(([^)]+)\)/g)) {
      if (!site && /^https?:/.test(href)) continue;
      const url = new URL(href, `${origin}/${file}`);
      if (url.origin !== origin) continue;
      const target = url.pathname.slice(1) + (url.pathname.endsWith('/') ? 'index.html' : '');
      assert.ok(fs.existsSync(path.join(root, target)), `${file}: missing ${href}`);
      queue.push(target);
    }
  }
  for (const name of ['schemas/rig-manifest.schema.json', 'schemas/animation-clip.schema.json',
    'skills/fizzjs/assets/tap-game/verify.mjs', 'skills/fizzjs/scripts/validate-rig.mjs']) {
    assert.ok(visited.has(name), `Unreachable resource: ${name}`);
  }
  console.log(`Verified ${visited.size} linked AI resources in ${site ? 'site' : 'package'}.`);
}
