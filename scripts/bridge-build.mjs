// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import fs from 'node:fs';
import path from 'node:path';
import { rolldown } from 'rolldown';

// Apply to the library build only. The final game can bundle its single shared SDK.
export const externalPeer = (id) => !id.startsWith('.') && !path.isAbsolute(id);

export async function buildBridge(input, dir, external = externalPeer) {
  const source = fs.realpathSync(dir) + path.sep;
  const bundle = await rolldown({ input, external });
  try {
    const { output } = await bundle.generate({ format: 'esm' });
    for (const chunk of output) {
      if (chunk.type !== 'chunk') continue;
      for (const file of Object.keys(chunk.modules)) {
        if (path.isAbsolute(file) && !file.startsWith(source)) {
          throw new Error('Bridge bundled a dependency. Mark fizzjs, fizzjs/* and all peers external: ' + file);
        }
      }
    }
    return output;
  } finally {
    await bundle.close();
  }
}
