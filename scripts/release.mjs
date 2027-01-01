#!/usr/bin/env node
// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sdkPeerRange } from '../skills/fizzjs/scripts/package-spec.mjs';
import { locales } from './site-locales.mjs';
import { catalogJson, extensionCatalog } from './workspaces.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG_PATH = path.join(ROOT, 'package.json');
const candidateFiles = ['package.json', 'package-lock.json', 'skills/fizzjs/assets/extensions.json'];

function printUsage() {
  console.log(`Usage: npm run release -- <version|patch|minor|major|current> [options]

By default, this script tests, bumps package.json, tags vX.Y.Z, and pushes to
origin/main so GitHub Actions (.github/workflows/publish.yml) publishes to npm
via OIDC Trusted Publishing and creates the GitHub Release.

This script publishes the SDK only. Once the matching SDK is visible on npm,
run the Publish to npm workflow manually for each extension with a new version.
Stable extensions publish directly to latest and prereleases to beta.

Options:
  --dry-run         Validate and print commands without mutating git or publishing
  --local-publish   Publish directly from this machine instead of GitHub Actions
  --otp <code>      Forward a 2FA one-time password to local npm publish
  -h, --help        Show this help message

Examples:
  npm run release -- patch --dry-run
  npm run release -- patch
  npm run release -- 0.1.0
  npm run release -- 0.1.0 --local-publish --otp 123456`);
}

function parseArgs(argv) {
  const opts = { target: '', dryRun: false, localPublish: false, otp: '', help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--local-publish') opts.localPublish = true;
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--otp') opts.otp = argv[++i] || '';
    else if (!arg.startsWith('-') && !opts.target) opts.target = arg;
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return opts;
}

function computeNextVersion(current, target) {
  if (!target || target === 'current') return current;
  if (/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(target)) return target;

  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(current);
  if (!match) throw new Error(`Invalid current version in package.json: ${current}`);
  let [major, minor, patch] = [Number(match[1]), Number(match[2]), Number(match[3])];

  if (target === 'patch') patch += 1;
  else if (target === 'minor') {
    minor += 1;
    patch = 0;
  } else if (target === 'major') {
    major += 1;
    minor = 0;
    patch = 0;
  } else {
    throw new Error(`Invalid version target: "${target}". Expected semver, patch, minor, major, or current.`);
  }
  return `${major}.${minor}.${patch}`;
}

function run(cmd, args, { capture = false, dryRun = false } = {}) {
  const label = `${cmd} ${args.map((arg, i) => args[i - 1] === '--otp' ? '***' : arg).join(' ')}`;
  if (dryRun) {
    console.log(`[dry-run] ${label}`);
    return '';
  }
  console.log(`$ ${label}`);
  try {
    return execFileSync(cmd, args, {
      cwd: ROOT,
      stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
      encoding: 'utf8',
    });
  } catch (err) {
    // execFileSync includes the original command line in its error message.
    if (args.includes('--otp')) throw new Error(`${label} failed (exit ${err.status ?? 'unknown'})`);
    throw err;
  }
}

export function prepareCandidate(root, version, execute, { dryRun = false } = {}) {
  const range = sdkPeerRange(version);
  const updates = extensionCatalog(root).filter((entry) => entry.peers.fizzjs !== range);
  // Only add or retire an exact preview pin. A new compatibility line requires explicit review.
  if (updates.length) {
    const current = JSON.parse(readFileSync(path.join(root, 'package.json'))).version;
    if (updates.some(({ peers }) => peers.fizzjs !== sdkPeerRange(current) ||
        peers.fizzjs.split(' || ')[0] !== range.split(' || ')[0])) {
      throw new Error('Update and verify extension peer bounds before changing SDK compatibility lines');
    }
  }
  // Change only current status markers. Keep migration examples and historical versions intact.
  const docs = new Map();
  function revise(file, transform) {
    const full = path.join(root, file);
    if (!existsSync(full)) return;
    const source = readFileSync(full, 'utf8');
    const result = transform(source);
    if (result !== source) docs.set(file, result);
  }
  for (const file of ['README.md', 'README.zh-CN.md']) {
    revise(file, (text) => text.replace(/Version-v[^/"]+-blue\.svg/, 'Version-v' + version + '-blue.svg')
      .replace(/alt="Version: v[^"]+"/, 'alt="Version: v' + version + '"'));
  }
  for (const lang of Object.keys(locales)) {
    revise('docs/' + lang + '/index.md', (text) => text.replace(/`v[0-9][^\n`]*`/, '`v' + version + '`'));
  }
  for (const { dir, peers } of updates) {
    revise(dir + '/README.md', (text) => text.replace('Requires `fizzjs ' + peers.fizzjs + '`.', 'Requires `fizzjs ' + range + '`.'));
  }
  const changed = [...candidateFiles, ...updates.map(({ dir }) => dir + '/package.json'), ...docs.keys()];
  if (dryRun) {
    // Verify the unchanged checkout after validating the proposed peer updates.
    execute('npm', ['run', 'verify']);
    return changed;
  }
  const files = changed.map((file) => path.join(root, file));
  const originals = files.map((file) => readFileSync(file));
  try {
    execute('npm', ['version', version, '--no-git-tag-version', '--ignore-scripts']);
    if (updates.length) {
      const lock = JSON.parse(readFileSync(files[1]));
      const save = (file, data) => writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
      for (const { dir } of updates) {
        const file = path.join(root, dir, 'package.json');
        const pkg = JSON.parse(readFileSync(file));
        pkg.peerDependencies.fizzjs = range;
        save(file, pkg);
        if (dir.startsWith('packages/')) lock.packages[dir].peerDependencies.fizzjs = range;
      }
      save(files[1], lock);
    }
    for (const [file, text] of docs) writeFileSync(path.join(root, file), text);
    writeFileSync(files[2], catalogJson(version, extensionCatalog(root)));
    execute('npm', ['run', 'verify']);
    return changed;
  } catch (error) {
    files.forEach((file, i) => writeFileSync(file, originals[i]));
    throw error;
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help || !opts.target) {
    printUsage();
    process.exit(opts.help ? 0 : 1);
  }

  const pkg = JSON.parse(readFileSync(PKG_PATH, 'utf8'));
  const currentVersion = pkg.version;
  const nextVersion = computeNextVersion(currentVersion, opts.target);
  const tag = `v${nextVersion}`;

  console.log(`Preparing release: ${pkg.name}@${nextVersion} (current: ${currentVersion})`);

  // 1. Verify git branch & clean working tree
  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { capture: true }).trim();
  if (branch !== 'main') {
    const msg = `Expected branch "main", currently on "${branch}".`;
    if (opts.dryRun) console.warn(`[dry-run warning] ${msg}`);
    else throw new Error(msg);
  }

  const status = run('git', ['status', '--porcelain'], { capture: true }).trim();
  if (status) {
    const msg = 'Working tree is not clean. Commit or stash your changes before releasing.';
    if (opts.dryRun) console.warn(`[dry-run warning] ${msg}`);
    else throw new Error(msg);
  }

  // 2. Ensure git tag does not already exist
  const existingTag = run('git', ['tag', '-l', tag], { capture: true }).trim();
  if (existingTag === tag) {
    throw new Error(`Git tag "${tag}" already exists.`);
  }

  // Verify the actual candidate before committing or pushing anything.
  const changed = nextVersion !== currentVersion;
  if (changed) {
    const files = prepareCandidate(ROOT, nextVersion, run, opts);
    if (opts.dryRun) console.log(`[dry-run] update version and extension catalog: ${currentVersion} -> ${nextVersion}`);
    run('git', ['add', ...files], { dryRun: opts.dryRun });
    run('git', ['commit', '-m', `chore: release ${tag}`], { dryRun: opts.dryRun });
  } else run('npm', ['run', 'verify']);

  // Local publishing must never push a tag triggering the OIDC publisher.
  if (opts.localPublish) {
    const publishArgs = ['publish', '--ignore-scripts', '--access', 'public', '--tag', nextVersion.includes('-') ? 'beta' : 'latest'];
    if (opts.otp) publishArgs.push('--otp', opts.otp);
    run('npm', publishArgs, { dryRun: opts.dryRun });
  } else {
    run('git', ['tag', '-a', tag, '-m', `Release ${tag}`], { dryRun: opts.dryRun });
    run('git', ['push', 'origin', 'main', `refs/tags/${tag}`, '--atomic'], { dryRun: opts.dryRun });
  }

  if (opts.dryRun) {
    console.log(`\nDry run complete for ${pkg.name}@${nextVersion}.`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (err) {
    console.error(`\nRelease aborted: ${err.message}`);
    process.exit(1);
  }
}
