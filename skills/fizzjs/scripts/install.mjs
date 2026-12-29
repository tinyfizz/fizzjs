// Install inside the consumer so Node resolves its SDK and optional packages.
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION_FILE = '.fizzjs-version';
const source = resolve(fileURLToPath(new URL('../', import.meta.url)));

function isSameOrInside(parent, child) {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function readSourceVersion() {
  const pkgPath = fileURLToPath(new URL('../../../package.json', import.meta.url));
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
      if (pkg?.name === 'fizzjs' && typeof pkg.version === 'string' && pkg.version) {
        return pkg.version;
      }
    } catch { /* fall through */ }
  }
  const marker = resolve(source, VERSION_FILE);
  if (existsSync(marker)) return readFileSync(marker, 'utf8').trim();
  return 'unknown';
}

function parseArgs(argv) {
  let targetArg = '.agents/skills/fizzjs';
  let update = false;
  let check = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--update') {
      update = true;
    } else if (arg === '--check') {
      check = true;
    } else if (arg === '--target') {
      const next = argv[++i];
      if (!next || next.startsWith('-')) throw new Error('Missing value for --target');
      targetArg = next;
    } else if (arg.startsWith('--target=')) {
      const next = arg.slice('--target='.length);
      if (!next) throw new Error('Missing value for --target');
      targetArg = next;
    } else {
      throw new Error('Unknown option: ' + arg);
    }
  }
  if (update && check) throw new Error('Cannot combine --update and --check');
  const target = resolve(targetArg);
  const cwd = resolve('.');
  if (target === cwd || target === dirname(target) || isSameOrInside(target, source) || isSameOrInside(source, target)) {
    throw new Error('Refusing to use unsafe target directory: ' + target);
  }
  return { target, update, check };
}

const version = readSourceVersion();
const { target, update, check } = parseArgs(process.argv.slice(2));

if (check) {
  if (!existsSync(target)) {
    console.error(`FizzJS skill is not installed at ${target} (expected fizzjs@${version}).`);
    process.exit(1);
  }
  const marker = resolve(target, VERSION_FILE);
  const installed = existsSync(marker) ? readFileSync(marker, 'utf8').trim() : 'unknown';
  if (installed !== version) {
    console.error(
      `FizzJS skill version mismatch at ${target}: installed ${installed}, SDK is ${version}. ` +
      'Run with --update to sync.'
    );
    process.exit(1);
  }
  console.log(`FizzJS skill at ${target} matches fizzjs@${version}.`);
  process.exit(0);
}

if (existsSync(target)) {
  if (!update) {
    throw new Error(`Refusing to overwrite ${target} (pass --update to sync to fizzjs@${version})`);
  }
  if (!existsSync(resolve(target, 'SKILL.md')) && !existsSync(resolve(target, VERSION_FILE))) {
    throw new Error(`Refusing to overwrite non-skill directory ${target}`);
  }
  rmSync(target, { recursive: true, force: true });
}

mkdirSync(dirname(target), { recursive: true });
cpSync(source, target, { recursive: true, force: false, errorOnExist: true });
writeFileSync(resolve(target, VERSION_FILE), version + '\n', 'utf8');
console.log(`${update ? 'Updated' : 'Installed'} FizzJS skill (fizzjs@${version}) in ${target}`);
