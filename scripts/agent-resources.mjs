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
    'schemas/character-art.schema.json', 'schemas/character-check.schema.json',
    'skills/fizzjs/assets/character-slots/validators.mjs',
    'skills/fizzjs/references/character-art.md', 'skills/fizzjs/references/character-slots.md',
    'skills/fizzjs/assets/character-slots/character-check.json', 'skills/fizzjs/scripts/character-worker.mjs',
    'skills/fizzjs/assets/character-slots/character-art.json', 'skills/fizzjs/assets/character-slots/art.mjs',
    'skills/fizzjs/assets/character-slots/source/head.svg', 'skills/fizzjs/assets/character-slots/sync-art.mjs',
    'skills/fizzjs/assets/character-slots/scene.mjs', 'skills/fizzjs/scripts/check-character.mjs',
    'skills/fizzjs/references/fizzdev.md', 'skills/fizzjs/references/templates.md', 'skills/fizzjs/references/troubleshooting.md',
    'skills/fizzjs/references/bridge-delivery.md', 'skills/fizzjs/scripts/inspect-local.mjs',
    'skills/fizzjs/scripts/select-modules.mjs', 'skills/fizzjs/assets/module-routes.json',
    'skills/fizzjs/scripts/package-spec.mjs', 'skills/fizzjs/scripts/install.mjs', 'skills/fizzjs/scripts/check-api.mjs',
    'skills/fizzjs/scripts/acceptance.mjs', 'skills/fizzjs/scripts/check-games.mjs',
    'skills/fizzjs/assets/tap-game/verify.mjs', 'skills/fizzjs/scripts/validate-rig.mjs']) {
    assert.ok(visited.has(name), `Unreachable resource: ${name}`);
  }
  console.log(`Verified ${visited.size} linked AI resources in ${site ? 'site' : 'package'}.`);
}
