import path from 'node:path';
import ts from 'typescript';

// Supply only the surrounding game objects omitted from short reference fragments.
function contextualize(file, source) {
  if (file.endsWith('/character-slots.md')) {
    source = source.replace('./scene.mjs', './skills/fizzjs/assets/character-slots/scene.mjs');
  }
  if (source.includes('interface HostAdapter')) return `
    import type { CanvasLike, ImageLike, Viewport, SafeAreaSnapshot, HostPointerEvent,
      HostKeyEvent, HostGamepadState } from 'fizzjs/core';
    ${source}`;
  if (source.includes('interface AppOptions')) return `
    import type { HostAdapter, ThemeConfig } from 'fizzjs/core';
    ${source}`;
  if (source.includes('document.createElement')) return source;
  if (source.includes('dy.deferFeedReady')) return `
    declare const canvas: import('fizzjs/core').CanvasLike;
    declare const dy: {
      deferFeedReady(): () => void;
      onLifecycleChange(fn: (event: { scene: string; visible: boolean }) => void): void;
    };
    ${source.replace("import { createFeedScene } from './scenes/feed.js';",
      "declare function createFeedScene(app: import('fizzjs/core').FizzApp): import('fizzjs/2d').Scene2D;")
      .replace('let currentSceneName = null;', 'let currentSceneName: string | null = null;')
      .replace('function ensureScene(nextName)', "function ensureScene(nextName: 'feed' | 'detail')")
      .replace("(await import('./scenes/detail.js')).createDetailScene", 'createFeedScene')}`;
  if (file.endsWith('/testing.md')) return `
    declare const assert: { deepEqual(a: unknown, b: unknown): void };
    ${source.replace("import assert from 'node:assert/strict';", '')
      .replace('./acceptance.mjs', './skills/fizzjs/scripts/acceptance.mjs')
      .replace('./idle.mjs', './skills/fizzjs/assets/templates/idle.mjs')}`;
  if (source.includes('createHeadlessHost') && source.includes("import assert from 'node:assert/strict';")) return `
    declare const assert: { equal(a: unknown, b: unknown): void; deepEqual(a: unknown, b: unknown): void };
    ${source.replace("import assert from 'node:assert/strict';", '')}`;
  if (source.includes('function addCharacter(')) return source.replace(
    'function addCharacter(app, scene, manifest, clip, resolvePart)',
    `function addCharacter(app: import('fizzjs/core').FizzApp, scene: import('fizzjs/2d').Scene2D,
      manifest: import('@tinyfizz/fizzjs-rig').RigManifest, clip: import('@tinyfizz/fizzjs-rig').PoseClipDef,
      resolvePart: Parameters<typeof createRigFromManifest>[1])`);
  if (file === 'packages/vector/README.md') {
    source = source.replace('const doc =', "const doc: import('@tinyfizz/fizzjs-vector').VectorDoc =");
  }
  if (file === 'packages/motion/README.md') {
    source = `declare const character: DisplayNode, bodySprite: DisplayNode, hatSprite: DisplayNode, dtMs: number;
      ${source}`;
  }
  const extra = file.endsWith('api-design.md') && !source.includes("from 'fizzjs/juice'") ? "import { createJuice } from 'fizzjs/juice';" : '';
  return `
    ${extra}
    declare const app: import('fizzjs/core').FizzApp;
    declare const scene: import('fizzjs/2d').Scene2D;
    type DisplayNode = import('fizzjs/2d').Node2D;
    declare const node: DisplayNode, headSprite: DisplayNode, itemNode: DisplayNode, slotNode: DisplayNode,
      titleNode: DisplayNode, retryBtn: DisplayNode;
    declare function onDrop(payload: import('fizzjs/dnd').DropZonePayload<{ kind: string }>): void;
    declare function drawIcon(): void;
    declare function onTap(): void;
    declare function randomTile(row?: number, col?: number): number;
    declare const pt: { x: number; y: number }, boardRect: import('fizzjs/grid').GridRect;
    ${source.includes('juice.burst') ? 'declare const x: number, y: number, count: number;' : ''}
    ${source}`;
}

export function checkSignatures(root, snippets) {
  const options = {
    noEmit: true, strict: true, noUncheckedSideEffectImports: true, allowJs: true, types: [],
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.NodeNext, skipLibCheck: true,
  };
  const host = ts.createCompilerHost(options);
  const read = host.readFile.bind(host);
  const files = new Map(snippets.map(({ file, source }, i) => [
    path.join(root, 'snippet-' + i + '.mts'), { file, text: contextualize(file, source) },
  ]));
  host.readFile = (file) => files.get(file)?.text ?? read(file);
  const program = ts.createProgram([...files.keys()], options, host);
  const errors = ts.getPreEmitDiagnostics(program);
  if (errors.length) {
    throw new Error(errors.map((e) => {
      const snippet = files.get(e.file?.fileName);
      const line = e.file?.getLineAndCharacterOfPosition(e.start || 0).line;
      return `${snippet?.file || e.file?.fileName} · ${snippet?.text.split('\n')[line]?.trim()} · TS${e.code} ${ts.flattenDiagnosticMessageText(e.messageText, ' ')}`;
    }).join('\n'));
  }
}
