// Install inside the consumer so Node resolves its SDK and optional packages.
import {
  cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  realpathSync, renameSync, rmdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { basename, dirname, isAbsolute, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION_FILE = '.fizzjs-version';
const OWNER_FILE = '.fizzjs-owner';
const OWNER = 'fizzjs/skills/fizzjs/v1';
const source = realpathSync(fileURLToPath(new URL('../', import.meta.url)));

function isSameOrInside(parent, child) {
  const rel = relative(parent, child);
  return rel === '' || (rel !== '..' && !rel.startsWith('..' + sep) && !isAbsolute(rel));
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
  let target = resolve(targetArg);
  // macOS exposes its system temporary directories through these aliases.
  if (process.platform === 'darwin') {
    target = target.replace(/^\/(tmp|var)\//, '/private/$1/');
  }
  const cwd = realpathSync('.');
  if (target === dirname(target) || isSameOrInside(target, cwd) || isSameOrInside(target, source) || isSameOrInside(source, target)) {
    throw new Error('Refusing to use unsafe target directory: ' + target);
  }
  // Inspect ancestors before creating anything, including dangling links.
  for (let dir = target; dir !== dirname(dir); dir = dirname(dir)) {
    const info = stat(dir);
    if (info?.isSymbolicLink()) throw new Error('Refusing symbolic link in target: ' + dir);
    if (!info) continue;
    const actual = realpathSync(dir);
    if (actual === source || (dir === target && (isSameOrInside(actual, source) || isSameOrInside(actual, cwd)))) {
      throw new Error('Target overlaps the source skill or working directory');
    }
  }
  return { target, update, check };
}

function stat(path) {
  return lstatSync(path, { throwIfNoEntry: false });
}

function metadata(directory, name) {
  const file = resolve(directory, name);
  if (!stat(file)?.isFile()) throw new Error('Missing or unsafe skill metadata: ' + file);
  return readFileSync(file, 'utf8').trim();
}

function installedVersion(directory) {
  if (!stat(directory)?.isDirectory() || metadata(directory, OWNER_FILE) !== OWNER ||
      !/^---\r?\nname: fizzjs\r?\n/.test(metadata(directory, 'SKILL.md'))) {
    throw new Error('Unrecognized FizzJS installation: ' + directory);
  }
  const version = metadata(directory, VERSION_FILE);
  if (!/^\d+\.\d+\.\d+([+-][\w.+-]+)?$/.test(version)) throw new Error('Invalid version marker in ' + directory);
  return version;
}

// Verify every copied file, including files outside the main skill definition.
function verifyCopy(from, to) {
  for (const name of readdirSync(from)) {
    const input = resolve(from, name);
    const output = resolve(to, name);
    const type = lstatSync(input);
    if (type.isDirectory() && stat(output)?.isDirectory()) {
      verifyCopy(input, output);
    } else if (!type.isFile() || !stat(output)?.isFile() ||
               !readFileSync(input).equals(readFileSync(output))) {
      throw new Error('Invalid skill copy: ' + output);
    }
  }
}

function activate(staged, target, backup, existing) {
  if (existing) renameSync(target, backup);
  try {
    renameSync(staged, target);
  } catch (error) {
    if (!existing) throw error;
    try {
      if (stat(target)) throw new Error('Target occupied during rollback');
      renameSync(backup, target);
    } catch (rollback) {
      throw new AggregateError([error, rollback], 'Restore the previous skill from ' + backup);
    }
    throw error;
  }
  if (existing) console.log('Previous skill saved at ' + backup);
}

function install(target, update, version) {
  const parent = dirname(target);
  mkdirSync(parent, { recursive: true });
  const lock = resolve(parent, '.' + basename(target) + '.install-lock');
  try {
    mkdirSync(lock);
  } catch (error) {
    if (error?.code === 'EEXIST') {
      throw new Error(
        `Installer lock already exists at ${lock}. Confirm no other install.mjs process is running, inspect any ${resolve(parent, '.fizzjs-*/previous')} backup directories, and remove the stale lock directory before retrying.`,
      );
    }
    throw error;
  }
  let updated = false;
  try {
    const existing = stat(target);
    if (existing && !update) throw new Error('Refusing to overwrite ' + target);
    if (existing) installedVersion(target);
    updated = Boolean(existing);
    const temp = mkdtempSync(resolve(parent, '.fizzjs-'));
    const staged = resolve(temp, 'new');
    const backup = resolve(temp, 'previous');
    try {
      cpSync(source, staged, { recursive: true, force: false, errorOnExist: true });
      verifyCopy(source, staged);
      writeFileSync(resolve(staged, VERSION_FILE), version + '\n');
      writeFileSync(resolve(staged, OWNER_FILE), OWNER + '\n');
      if (installedVersion(staged) !== version) throw new Error('Invalid staged version');
      activate(staged, target, backup, existing);
    } finally {
      // Only the disposable staging directory may be removed recursively.
      try {
        rmSync(staged, { recursive: true, force: true });
        if (!stat(backup)) rmdirSync(temp);
      } catch (error) {
        console.warn('Check temporary files at ' + temp, error);
      }
    }
  } finally {
    try {
      rmdirSync(lock);
    } catch (error) {
      console.warn('Check installer lock at ' + lock, error);
    }
  }
  return updated;
}

const version = readSourceVersion();
const { target, update, check } = parseArgs(process.argv.slice(2));
if (check) {
  const installed = installedVersion(target);
  if (installed !== version) {
    throw new Error('FizzJS skill version mismatch at ' + target + ': installed ' + installed + ', SDK is ' + version);
  }
  console.log(`FizzJS skill at ${target} matches fizzjs@${version}.`);
} else {
  const updated = install(target, update, version);
  console.log(`${updated ? 'Updated' : 'Installed'} FizzJS skill (fizzjs@${version}) in ${target}`);
}
