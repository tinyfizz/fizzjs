#!/usr/bin/env node
// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PKG_PATH = path.join(ROOT, 'package.json');

function printUsage() {
  console.log(`Usage: npm run release -- <version|patch|minor|major|current> [options]

Options:
  --dry-run       Validate and print release commands without mutating git or publishing
  --skip-gh       Skip creating a GitHub Release via gh CLI
  --otp <code>    Forward a 2FA one-time password to npm publish
  -h, --help      Show this help message

Examples:
  npm run release -- 0.0.1 --dry-run
  npm run release -- current
  npm run release -- patch
  npm run release -- 0.1.0 --otp 123456`);
}

function parseArgs(argv) {
  const opts = { target: '', dryRun: false, skipGh: false, otp: '', help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--skip-gh') opts.skipGh = true;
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
  const label = `${cmd} ${args.join(' ')}`;
  if (dryRun) {
    console.log(`[dry-run] ${label}`);
    return '';
  }
  console.log(`$ ${label}`);
  return execFileSync(cmd, args, {
    cwd: ROOT,
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
    encoding: 'utf8',
  });
}

function hasCommand(cmd) {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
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

  // 3. Run unit & headless test suite
  run(process.execPath, ['--test', 'tests']);

  // 4. Preview package tarball
  if (!opts.dryRun) {
    run('npm', ['pack', '--dry-run']);
  } else {
    console.log('[dry-run] npm pack --dry-run');
  }

  // 5. Update package.json if version changed
  if (nextVersion !== currentVersion) {
    if (opts.dryRun) {
      console.log(`[dry-run] update package.json version: ${currentVersion} -> ${nextVersion}`);
    } else {
      pkg.version = nextVersion;
      writeFileSync(PKG_PATH, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
    }
    run('git', ['add', 'package.json'], { dryRun: opts.dryRun });
    run('git', ['commit', '-m', `chore: release ${tag}`], { dryRun: opts.dryRun });
  }

  // 6. Tag & push
  run('git', ['tag', '-a', tag, '-m', `Release ${tag}`], { dryRun: opts.dryRun });
  run('git', ['push', 'origin', 'main', '--follow-tags'], { dryRun: opts.dryRun });

  // 7. Publish to npm
  const publishArgs = ['publish', '--access', 'public'];
  if (opts.otp) publishArgs.push('--otp', opts.otp);
  run('npm', publishArgs, { dryRun: opts.dryRun });

  // 8. Create GitHub Release (optional)
  if (!opts.skipGh) {
    if (hasCommand('gh')) {
      run('gh', ['release', 'create', tag, '--title', `${pkg.name} ${tag}`, '--generate-notes'], {
        dryRun: opts.dryRun,
      });
    } else {
      console.log('Skipping GitHub Release: "gh" CLI not found.');
    }
  }

  console.log(opts.dryRun ? `\nDry run complete for ${pkg.name}@${nextVersion}.` : `\nReleased ${pkg.name}@${nextVersion} successfully!`);
}

try {
  main();
} catch (err) {
  console.error(`\nRelease aborted: ${err.message}`);
  process.exit(1);
}
