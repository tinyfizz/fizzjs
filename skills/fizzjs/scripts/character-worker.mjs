// Private result channel reserved by check-character.mjs.
import { writeFileSync } from 'node:fs';
import { checkCharacter } from './check-character.mjs';

const entry = process.argv[2];
try {
  const result = await checkCharacter({ entry });
  writeFileSync(3, JSON.stringify(result));
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  const code = error instanceof Error && 'code' in error ? error.code : 'CHARACTER_RUNTIME';
  const issues = error instanceof Error && 'issues' in error ? error.issues :
    [{ message, code, hint: 'Check the entry path, installed dependencies and scene factory.' }];
  writeFileSync(3, JSON.stringify({ ok: false, entry, issues }));
}
