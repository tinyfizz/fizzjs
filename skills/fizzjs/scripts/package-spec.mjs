// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

// Only registry names. URLs, relative files and export subpaths use separate validation.
export function validPackageName(name) {
  return typeof name === 'string' && name.length <= 214 &&
    /^(?:@[a-z0-9-][a-z0-9._-]*\/)?[a-z0-9-][a-z0-9._-]*$/.test(name) &&
    !['node_modules', 'favicon.ico'].includes(name);
}

export function sdkBounds(version) {
  const [major, minor] = version.split('.').map(Number);
  return {
    min: `${major}.${minor}.0`,
    max: `${major}.${minor + 1}.0`,
    previous: minor ? `${major}.${minor - 1}.0` : major ? `${major - 1}.0.0` : null,
  };
}
