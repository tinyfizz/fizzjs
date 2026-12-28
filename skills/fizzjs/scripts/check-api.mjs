// Type-check consumer code without executing it or emitting build files.
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const args = process.argv.slice(2);
const json = args.includes('--json');
const files = args.filter((arg) => arg !== '--json');
const issues = [];
try {
  if (!files.length) throw new Error('Usage: check-api.mjs <scene.mjs|scene.ts> ... [--json]');
  const ts = createRequire(resolve('package.json'))('typescript');
  const [major, minor] = ts.versionMajorMinor.split('.').map(Number);
  if (major < 5 || (major === 5 && minor < 6)) throw new Error('API checking requires TypeScript 5.6 or later');
  const program = ts.createProgram(files.map((file) => resolve(file)), {
    allowJs: true, checkJs: true, noEmit: true, strict: true, noImplicitAny: false, skipLibCheck: true,
    noUncheckedSideEffectImports: true,
    module: ts.ModuleKind.NodeNext, target: ts.ScriptTarget.ES2022,
  });
  for (const error of ts.getPreEmitDiagnostics(program)) {
    const point = error.file?.getLineAndCharacterOfPosition(error.start ?? 0);
    issues.push({
      code: 'TS' + error.code, file: error.file?.fileName,
      line: point && point.line + 1, column: point && point.character + 1,
      message: ts.flattenDiagnosticMessageText(error.messageText, '\n'),
    });
  }
} catch (error) {
  issues.push({ code: error.code || 'input', message: error.message });
}
if (json) console.log(JSON.stringify({ ok: !issues.length, issues }));
else if (!issues.length) console.log('API check passed');
else for (const issue of issues) console.error([issue.file, issue.line, issue.code, issue.message].filter(Boolean).join(' '));
if (issues.length) process.exitCode = 1;
