// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

// Only registry names. URLs, relative files and export subpaths use separate validation.
export function validPackageName(name) {
  return typeof name === 'string' && name.length <= 214 &&
    /^(?:@[a-z0-9-][a-z0-9._-]*\/)?[a-z0-9-][a-z0-9._-]*$/.test(name) &&
    !['node_modules', 'favicon.ico'].includes(name);
}

export function sdkBounds(version) {
  const [core, ...suffix] = String(version).split('-');
  if (typeof version !== 'string' || !stableVersion(core) ||
      (suffix.length && suffix.join('-').split('.').some((part) => !/^[0-9A-Za-z-]+$/.test(part) || /^0\d+$/.test(part)))) {
    throw new Error('Invalid SDK version ' + version);
  }
  const [major, minor] = core.split('.').map(Number);
  return {
    min: `${major}.${minor}.0`,
    max: `${major}.${minor + 1}.0`,
    previous: minor ? `${major}.${minor - 1}.0` : major ? `${major - 1}.0.0` : null,
  };
}

export function sdkPeerRange(version) {
  const { min, max } = sdkBounds(version);
  const stable = '>=' + min + ' <' + max;
  // npm excludes prereleases from ordinary bounded ranges.
  return version.includes('-') ? stable + ' || ' + version : stable;
}

export function stableVersion(value) {
  return typeof value === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(value)
    && value.split('.').every((part) => Number.isSafeInteger(Number(part)));
}

export function compareVersions(a, b) {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

export function boundedRange(range) {
  if (typeof range !== 'string') return null;
  const match = /^>=(\S+) <(\S+)$/.exec(range);
  if (!match || !stableVersion(match[1]) || !stableVersion(match[2]) || compareVersions(match[1], match[2]) >= 0) return null;
  return { min: match[1], max: match[2] };
}
