// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { compareVersions, stableVersion } from '../skills/fizzjs/scripts/package-spec.mjs';
import { workspaceDirs } from './workspaces.mjs';

// Accept only the literal, one-directory-per-line package choice list in publish.yml.
export function publishChoices(source, dirs) {
  const options = source.match(/^      package:\n(?:        [^\n]+\n)*?        options:\n((?:          - [^\n]+\n)+)/m);
  assert.ok(options, 'Missing literal publish workflow package choices');
  const choices = options[1].trimEnd().split('\n').map((line) => line.slice(12)).sort();
  assert.deepEqual(choices, dirs.filter((dir) => dir.startsWith('packages/')).sort(), 'Review publish.yml allowlist');
  return choices;
}

export function publishTag(pkg, published, staged) {
  assert.ok(!Object.hasOwn(published.versions, pkg.version), pkg.name + '@' + pkg.version + ' already exists');
  if (pkg.version.includes('-')) return 'beta';
  const latest = published['dist-tags'].latest;
  if (stableVersion(latest)) assert.ok(compareVersions(pkg.version, latest) > 0, 'Refusing an older stable version');
  return staged ? 'candidate' : 'latest';
}

async function metadata(name) {
  const response = await fetch('https://registry.npmjs.org/' + encodeURIComponent(name), {
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw new Error('Check registry metadata for ' + name + ': HTTP ' + response.status);
  const result = await response.json();
  assert.equal(result.name, name);
  return result;
}

async function preflight() {
  const root = process.cwd();
  const read = (file) => fs.readFileSync(file, 'utf8');
  const choices = publishChoices(read('.github/workflows/publish.yml'), workspaceDirs(root));
  const sdk = JSON.parse(read('package.json'));
  const { GITHUB_EVENT_NAME, GITHUB_REF, WORKSPACE, STAGE } = process.env;
  const manual = GITHUB_EVENT_NAME === 'workflow_dispatch';
  if (manual) {
    assert.ok(choices.includes(WORKSPACE), 'Unlisted workspace');
    assert.ok(GITHUB_REF === 'refs/heads/main' || GITHUB_REF === 'refs/tags/v' + sdk.version, 'Unexpected release ref');
  } else {
    assert.equal(GITHUB_EVENT_NAME, 'push');
    assert.equal(GITHUB_REF, 'refs/tags/v' + sdk.version);
  }
  const npmVersion = execFileSync('npm', ['--version'], { encoding: 'utf8' }).trim();
  assert.ok(stableVersion(npmVersion) && compareVersions(npmVersion, '11.5.1') >= 0, 'Upgrade npm for OIDC');
  const pkg = manual ? JSON.parse(read(WORKSPACE + '/package.json')) : sdk;
  const tag = publishTag(pkg, await metadata(pkg.name), manual && STAGE === 'true');
  if (manual && tag !== 'candidate') {
    const registry = await metadata(sdk.name);
    assert.ok(Object.hasOwn(registry.versions, sdk.version), 'Publish the matching SDK first or stage a stable extension');
    if (tag === 'latest') assert.equal(registry['dist-tags'].latest, sdk.version, 'Unexpected latest SDK');
  }
  console.log(pkg.name + '@' + pkg.version + ' -> ' + tag);
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'tag=' + tag + '\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await preflight();
