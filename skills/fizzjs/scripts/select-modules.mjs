// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
// Inspect project manifests, local ESM source and host observations. Never import or install a provider.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { boundedRange, compareVersions, sdkPeerRange, stableVersion, validPackageName } from './package-spec.mjs';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const { packages, sdkVersion } = read(new URL('../assets/extensions.json', import.meta.url));
const { targets, builtins, builtinHosts, examples, exampleRequires, entryRequires, requires, owns } =
  read(new URL('../assets/module-routes.json', import.meta.url));
const { positionals: [host, ...requested], values } = parseArgs({
  allowPositionals: true,
  options: {
    engine: { type: 'string' },
    evidence: { type: 'string' },
    provided: { type: 'string', multiple: true, default: [] },
  },
});
const valid = (name) => typeof name === 'string' && /^[a-z][a-z0-9-]*$/.test(name);
const list = (items) => Array.isArray(items) && items.every(valid);
if (!requested.length || !list([host, ...requested, ...values.provided]) ||
    (values.engine !== undefined && !valid(values.engine))) {
  throw new Error('Usage: select-modules.mjs host capability ... [--evidence=probe.json] [--provided=name] [--engine=name]');
}

const plan = [];
const reasons = [];
const dependencies = new Map();
const sources = new Map();
const verification = { declared: 'unknown', dependencies: 'unknown', build: 'unknown', runtime: 'unknown', device: 'unknown' };
const size = { estimatedGzipBytes: null, measuredGzipBytes: null };
const routes = packages.flatMap((pkg) => pkg.entries.map((entry) => ({
  ...entry, version: pkg.version, peers: pkg.peers, kind: pkg.kind,
})));
const supports = (route) => route.hosts.includes(host) ||
  (targets[host] === 'minigame-host' && route.hosts.includes('minigame')) ||
  (targets[host] === 'xiaohongshu-minitool' && route.hosts.includes('web'));
const digest = (data) => createHash('sha256').update(data).digest('hex');
const lookup = (map, key) => Object.hasOwn(map, key) ? map[key] : [];
const unique = (...lists) => [...new Set(lists.flat().filter(Boolean))];
let status = 'verified';
let planId = null;
let artifactId = null;
let stage = 'declared';

function flag(severity, capability, message) {
  if (status !== 'blocked') status = severity;
  if (verification[stage] !== 'blocked') verification[stage] = severity;
  reasons.push({ severity, capability, message });
}

// Resolve from the physical entry file, including directories inside a linked package.
function shadowsProject(importer, name, dir) {
  for (let at = path.dirname(fs.realpathSync(importer)); ; at = path.dirname(at)) {
    if (path.basename(at) !== 'node_modules') {
      const local = path.join(at, 'node_modules', name);
      if (fs.existsSync(local)) return fs.realpathSync(local) !== fs.realpathSync(dir);
    }
    if (at === path.dirname(at)) return false;
  }
}

// Only the exact bounded ranges allowed by the official extension contract.
function checkPeer(name, range, capability, owner) {
  if (!validPackageName(name)) return flag('blocked', capability, 'Invalid peer name');
  const file = path.resolve('node_modules', name, 'package.json');
  if (!fs.existsSync(file)) return flag('review', capability, 'Missing peer ' + name);
  if (shadowsProject(owner, name, path.dirname(file))) {
    return flag('blocked', capability, 'Nested peer shadows the project implementation of ' + name);
  }
  const peer = read(file);
  dependencies.set(name, peer.version);
  if (name === 'fizzjs' && peer.name === name && peer.version === sdkVersion && range === sdkPeerRange(sdkVersion)) return;
  const bounds = boundedRange(range);
  if (!bounds || !stableVersion(peer.version)) return flag('review', capability, 'Check peer range ' + name + ' ' + range);
  if (peer.name !== name || compareVersions(peer.version, bounds.min) < 0 || compareVersions(peer.version, bounds.max) >= 0) {
    flag('blocked', capability, 'Incompatible peer ' + name + '@' + peer.version + ' requires ' + range);
  }
}

function checkLocal({ capability, entry }) {
  let graph;
  try {
    // Node 20+ exposes V8's parser under this flag. Restrict it to the child inspection process.
    graph = JSON.parse(execFileSync(process.execPath, ['--experimental-vm-modules', '--no-warnings',
      fileURLToPath(new URL('inspect-local.mjs', import.meta.url)), entry], { encoding: 'utf8', stdio: 'pipe' }));
  } catch {
    return flag('review', capability, 'Local ESM parser unavailable. Check the target build for ' + entry);
  }
  for (const [file, hash] of graph.files) sources.set(file, hash);
  for (const [severity, message] of graph.issues) flag(severity, capability, message);
  for (const { specifier, importer } of graph.packages) {
    const route = routes.find((item) => item.entry === specifier);
    if ((route && !supports(route)) || ['web-host', 'headless-host'].some((id) =>
      specifier === builtins[id] && targets[host] !== id)) {
      flag('blocked', capability, 'Incompatible local import ' + specifier);
      continue;
    }
    if (specifier.startsWith('node:') && host === 'headless') continue;
    const version = specifier.startsWith('fizzjs/') || specifier === 'fizzjs' ? sdkVersion : route?.version;
    checkPackage({ capability, entry: specifier, version, peers: route?.peers }, importer);
  }
}

function checkPackage({ capability, entry, version, peers }, importer) {
  const match = /^((?:@[^/]+\/)?[^/]+)((?:\/[a-z0-9_-][a-z0-9_.-]*)*)$/i.exec(entry);
  if (!match || !validPackageName(match[1])) {
    return flag(importer ? 'review' : 'blocked', capability, 'Cannot resolve package entry ' + entry);
  }
  const [, name, suffix] = match;
  const dir = path.resolve('node_modules', name);
  const file = path.join(dir, 'package.json');
  if (!fs.existsSync(file)) return flag('review', capability, 'Missing project dependency ' + name);
  if (importer && shadowsProject(importer, name, dir)) {
    return flag('blocked', capability, importer + ' resolves a different installation of ' + name);
  }
  const pkg = read(file);
  dependencies.set(name, pkg.version);
  if (pkg.name !== name || !pkg.version || ((!importer || version) && pkg.version !== version)) {
    flag('blocked', capability, 'Expected ' + name + '@' + (version || 'a pinned version') + ', found ' + pkg.name + '@' + pkg.version);
  }
  const key = '.' + suffix;
  const map = pkg.exports;
  const rootExport = !suffix && map && !Object.keys(map).some((k) => k.startsWith('.'));
  const target = map && Object.hasOwn(map, key) ? map[key] : rootExport ? map : null;
  // Conditional exports are evaluated in declaration order. A null match blocks later fallbacks.
  const condition = Object.keys(target ?? {}).find((key) => key === 'import' || key === 'default');
  const source = condition ? target[condition] : target;
  let owner = file;
  if (typeof source !== 'string' || !source.startsWith('./')) {
    flag(map && source === null ? 'blocked' : 'review', capability, 'Cannot verify ESM export ' + entry);
  } else if (!path.resolve(dir, source).startsWith(dir + path.sep) || !fs.statSync(path.join(dir, source), { throwIfNoEntry: false })?.isFile()) {
    flag('blocked', capability, 'Missing ESM target ' + entry);
  } else {
    owner = fs.realpathSync(path.join(dir, source));
    sources.set('package:' + entry, [path.relative(process.cwd(), owner), digest(fs.readFileSync(owner))]);
  }
  const installed = pkg.peerDependencies || {};
  if (peers && Object.keys(peers).some((key) => installed[key] !== peers[key])) {
    flag('blocked', capability, 'Installed peer declarations differ from the catalog');
  }
  for (const [peer, range] of Object.entries(installed)) checkPeer(peer, range, capability, owner);
}

function selectEntry(capability, provided) {
  const supported = routes.filter((route) => route.capabilities.includes(capability));
  const matches = supported.filter(supports);
  const known = provided && routes.find((route) => route.entry === provided.entry);
  const builtin = provided?.entry === 'fizzjs' || provided?.entry.startsWith('fizzjs/');
  const item = { capability, use: 'review' };
  if ((Object.values(targets).includes(capability) && targets[host] !== capability) ||
      (Object.hasOwn(builtinHosts, capability) && !builtinHosts[capability].includes(host)) ||
      (supported.some((route) => route.kind === 'host') && !matches.length)) {
    flag('blocked', capability, 'Incompatible host entry');
  } else if ((known && (!matches.includes(known) || known.version !== provided.version)) ||
      (builtin && (builtins[capability] !== provided.entry || provided.version !== sdkVersion))) {
    flag('blocked', capability, 'Official provider does not support this target and capability');
  } else if (provided && !known && !builtin) {
    Object.assign(item, { entry: provided.entry, use: 'existing', version: provided.version,
      reason: 'Explicit project implementation for ' + host });
  } else if (!provided && values.provided.includes(capability)) {
    flag('review', capability, 'Provide target-specific provider evidence');
  } else if (Object.hasOwn(builtins, capability) && !known) {
    Object.assign(item, { use: 'builtin', entry: builtins[capability], version: sdkVersion,
      reason: 'Built-in subpath covers ' + capability + ' without an extra package' });
  } else if (matches.length === 1 || known) {
    const { entry, version, peers, phase, disposal, timeUnit, verification } = known || matches[0];
    Object.assign(item, { use: 'extension', entry, version, peers, phase, disposal, timeUnit, verification,
      reason: 'Catalog entry supports ' + host + ' and ' + capability });
  } else {
    item.candidates = matches.map((route) => route.entry);
    if (supported.length && !matches.length) flag('blocked', capability, 'No compatible host entry');
    else flag('review', capability, 'Select and verify a concrete provider');
  }
  const route = matches.find((candidate) => candidate.entry === item.entry);
  // A custom host still needs its target platform API. Probe evidence may add requirements,
  // but cannot erase a reserved surface or the built-in capability's prerequisites.
  const hostRoute = matches.find((candidate) => candidate.kind === 'host');
  const entryFeatures = route && lookup(lookup(entryRequires, route.entry), capability);
  item.requires = unique(lookup(requires, capability), entryFeatures, hostRoute?.requires, route?.requires, provided?.requires);
  item.owns = unique(lookup(owns, capability), hostRoute?.owns, route?.owns, provided?.owns);
  item.disposal ??= provided?.disposal || (item.use === 'existing' ? 'borrowed' : 'owner');
  return item;
}

function select() {
  if (!Object.hasOwn(targets, host)) return flag('blocked', host, 'Unknown target host');
  if (values.engine) {
    status = 'keep-engine';
    reasons.push({ message: 'Keep ' + values.engine + ' and share pure game rules unless FizzJS reuse is justified.' });
    return;
  }
  const probe = values.evidence ? read(values.evidence) : { host, features: [] };
  if (probe?.host !== host || !list(probe.features) || !Array.isArray(probe.providers ?? [])) {
    return flag('blocked', host, 'Invalid or mismatched target evidence');
  }
  if (host !== 'headless' && !values.evidence) flag('review', host, 'Provide observations from this target');
  const providers = new Map();
  for (const item of probe.providers || []) {
    if (!valid(item?.capability) || !list(item.owns) || !list(item.requires ?? []) || !item.entry ||
        typeof item.entry !== 'string' || providers.has(item.capability) ||
        (item.disposal !== undefined && !['borrowed', 'owner'].includes(item.disposal))) {
      return flag('blocked', host, 'Invalid or duplicate provider evidence');
    }
    providers.set(item.capability, item);
  }
  const features = new Set(host === 'headless' ? ['canvas2d', 'pointer', 'keyboard', 'gamepad', ...probe.features] : probe.features);
  const wanted = new Set(requested.flatMap((key) => Object.hasOwn(examples, key) ? examples[key] : [key]));
  wanted.add(targets[host]);
  const owners = new Map();
  function requireFeatures(capability, needed) {
    for (const feature of needed) {
      if (!features.has(feature)) flag('review', capability, 'Probe missing feature ' + feature);
    }
  }
  for (const name of requested) requireFeatures(name, lookup(exampleRequires, name));
  for (const capability of wanted) {
    const item = selectEntry(capability, providers.get(capability));
    requireFeatures(capability, item.requires);
    for (const resource of item.owns) {
      const owner = item.entry || capability;
      if (owners.has(resource) && owners.get(resource) !== owner) flag('blocked', capability, 'Conflicting owners of ' + resource);
      owners.set(resource, owner);
    }
    plan.push(item);
  }
  if (verification.declared === 'unknown') verification.declared = 'passed';
  stage = 'dependencies';
  for (const item of plan) {
    if (!item.entry) continue;
    if (item.entry.startsWith('./')) checkLocal(item);
    else checkPackage(item);
  }
  if (verification.dependencies === 'unknown' && plan.every((item) => item.entry)) verification.dependencies = 'passed';
  if (status !== 'verified') return;
  planId = digest(JSON.stringify([host, requested, [...features].sort(), plan, [...dependencies], [...sources]]));
  if (probe.estimatedGzipBytes !== undefined) {
    if (!Number.isSafeInteger(probe.estimatedGzipBytes) || probe.estimatedGzipBytes < 0) {
      return flag('blocked', host, 'Expected a nonnegative gzip estimate');
    }
    size.estimatedGzipBytes = probe.estimatedGzipBytes;
  }
  if (probe.checks !== undefined) checkDelivery(probe.checks);
}

function checkDelivery(checks) {
  stage = 'build';
  if (!checks?.planId || typeof checks.artifact !== 'string' || !checks.artifact.startsWith('./')) {
    return flag('blocked', host, 'Specify checks.planId and a local checks.artifact');
  }
  if (checks.planId !== planId) {
    flag('review', host, 'Refresh build evidence for this plan');
    verification.build = 'stale';
    return;
  }
  const file = path.resolve(checks.artifact);
  if (!fs.statSync(file, { throwIfNoEntry: false })?.isFile() ||
      !fs.realpathSync(file).startsWith(fs.realpathSync(process.cwd()) + path.sep)) {
    return flag('blocked', host, 'Missing project artifact ' + checks.artifact);
  }
  const data = fs.readFileSync(file);
  if (!data.length) return flag('blocked', host, 'Empty artifact');
  artifactId = digest(data);
  size.measuredGzipBytes = gzipSync(data, { level: 9 }).length;
  verification.build = 'measured';
  for (const level of ['runtime', 'device']) {
    stage = level;
    const report = checks[level];
    if (report === undefined) continue;
    if ((level === 'device' && (host === 'headless' || verification.runtime !== 'reported')) || typeof report?.passed !== 'boolean' ||
        typeof report.environment !== 'string' || !report.environment.trim()) {
      return flag('blocked', host, 'Invalid or out-of-order ' + level + ' evidence');
    }
    if (report.artifactId !== artifactId) {
      flag('review', host, 'Refresh ' + level + ' evidence after rebuilding');
      verification[level] = 'stale';
      return;
    }
    if (!report.passed) return flag('blocked', host, 'Failed ' + level + ' check on ' + report.environment);
    verification[level] = 'reported';
  }
}

function projectCommands() {
  const scripts = fs.existsSync('package.json') ? read('package.json')?.scripts : null;
  function command(...names) {
    const key = names.find((name) => typeof scripts?.[name] === 'string' && scripts[name].trim());
    return key ? 'npm run ' + key : null;
  }
  return {
    build: command('build:' + host, 'build'),
    verify: command('verify:' + host, 'test:' + host, 'verify', 'test'),
  };
}

let commands = null;
try {
  select();
  if (status === 'verified') commands = projectCommands();
} catch (error) {
  if (!(error instanceof SyntaxError) && !error.code) throw error;
  flag('blocked', host, 'Unreadable probe or package manifest: ' + error.message);
}
const needsReview = status === 'blocked' || status === 'review';
const imports = status === 'verified' ? [...new Set(plan.map((item) => item.entry))] : [];
const suggestedImports = status === 'verified' || status === 'review'
  ? [...new Set(plan.map((item) => item.entry).filter(Boolean))]
  : [];
const unknowns = Object.keys(verification).filter((key) => verification[key] === 'unknown');
const alternatives = status === 'keep-engine' ? [] : plan.flatMap(({ capability, use }) => {
  if (capability === 'webgl-renderer' || capability === 'vector-renderer') {
    return ['Plan a separate Canvas entry if its visuals meet the target. Verify before startup.'];
  }
  if (use === 'review') return ['Supply a tested project provider for ' + capability];
  return [];
});
if (!alternatives.length && plan.length) alternatives.push('Keep an existing compatible implementation with explicit provider evidence.');
console.log(JSON.stringify({ host, status, needsReview, plan, imports, suggestedImports, reasons, commands, verification,
  dependencies: Object.fromEntries(dependencies), planId, artifactId, size, unknowns, alternatives: unique(alternatives) }, null, 2));
