// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

// Only registry names. URLs, relative files and export subpaths use separate validation.
export function validPackageName(name) {
  return typeof name === 'string' && name.length <= 214 &&
    /^(?:@[a-z0-9-][a-z0-9._-]*\/)?[a-z0-9-][a-z0-9._-]*$/.test(name) &&
    !['node_modules', 'favicon.ico'].includes(name);
}
