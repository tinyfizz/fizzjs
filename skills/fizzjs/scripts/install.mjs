// Install inside the consumer so Node resolves its SDK and optional packages.
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../', import.meta.url));
const target = resolve('.agents/skills/fizzjs');
if (existsSync(target)) throw new Error('Refusing to overwrite ' + target);
mkdirSync(dirname(target), { recursive: true });
cpSync(source, target, { recursive: true, force: false, errorOnExist: true });
console.log('Installed FizzJS skill in ' + target);
