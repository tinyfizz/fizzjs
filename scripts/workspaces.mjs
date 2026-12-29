// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import fs from 'node:fs';
import path from 'node:path';

// Third-party bridges have separate dependency graphs outside npm's packages/* workspace.
export function workspaceDirs(root) {
  return ['packages', 'bridges'].flatMap((base) => {
    const folder = path.join(root, base);
    if (!fs.existsSync(folder)) return [];
    return fs.readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && fs.existsSync(path.join(folder, entry.name, 'package.json')))
      .map((entry) => base + '/' + entry.name)
      .sort();
  });
}

const { targets } = JSON.parse(fs.readFileSync(new URL('../skills/fizzjs/assets/module-routes.json', import.meta.url)));
const validList = (items, required = true) => Array.isArray(items) && (!required || items.length > 0)
  && new Set(items).size === items.length
  && items.every((item) => typeof item === 'string' && /^[a-z][a-z0-9-]*$/.test(item));

export function extensionCatalog(root) {
  const names = new Set();
  return workspaceDirs(root).map((dir) => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, dir, 'package.json'), 'utf8'));
    if (!/^@tinyfizz\/fizzjs-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pkg.name) || names.has(pkg.name)) {
      throw new Error(`${dir}: invalid or duplicate official package name ${pkg.name}`);
    }
    names.add(pkg.name);
    const { kind, entries, demo = false } = pkg.fizzjsExtension || {};
    if ((kind === 'bridge') !== dir.startsWith('bridges/')) {
      throw new Error(dir + ': use bridges/<slug> for isolated bridges and packages/<slug> for native and host packages');
    }
    const paths = Object.keys(pkg.exports || {});
    const invalid = (key = '') => { throw new Error(`${dir}: invalid fizzjsExtension metadata ${key}`); };
    if (!['native', 'bridge', 'host'].includes(kind) || !paths.length || !entries ||
        typeof demo !== 'boolean' || paths.length !== Object.keys(entries).length) invalid();
    const routes = new Set();
    const catalog = paths.map((key) => {
      const { hosts, capabilities, phase, requires, owns, timeUnit, disposal, verification } = entries[key] || {};
      if (!validList(hosts) || !validList(capabilities) || !validList(verification)
          || !validList(requires, false) || !validList(owns, false)
          || !['ms', 'seconds', 'none'].includes(timeUnit)
          || !['owner', 'borrowed', 'none'].includes(disposal)
          || !['host', 'manual', 'scene', 'fixed', 'mixed'].includes(phase)) invalid(key);
      for (const host of hosts) {
        const supported = host === 'minigame'
          ? Object.keys(targets).filter((target) => targets[target] === 'minigame-host') : [host];
        for (const target of supported) {
          if (!Object.hasOwn(targets, target)) invalid(key);
          for (const capability of capabilities) {
            const route = target + '/' + capability;
            if (routes.has(route)) invalid(key);
            routes.add(route);
          }
        }
      }
      return { entry: pkg.name + key.slice(1), hosts, capabilities, phase, requires, owns, timeUnit, disposal, verification };
    });
    return { dir, name: pkg.name, version: pkg.version, kind, demo, peers: pkg.peerDependencies, entries: catalog };
  });
}

export function catalogJson(sdkVersion, packages) {
  return JSON.stringify({ schemaVersion: 2, sdkVersion, packages }, null, 2) + '\n';
}
