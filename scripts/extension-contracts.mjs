// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const layers = {
  'index.js': ['core', '2d', 'juice'],
  'index.d.ts': ['core', '2d', 'juice'],
  core: ['core'],
  geometry: ['geometry'],
  '2d': ['2d', 'core'],
  juice: ['juice', 'core', '2d'],
  host: ['host', 'core'],
};

// Discover implementation names separately from the public/protected declaration surface.
// An assignment to this._field creates a local TS symbol even if it overwrites SDK state.
const sdk = fileURLToPath(new URL('../src/', import.meta.url));
const implementation = new Map();
for (const name of fs.readdirSync(path.join(sdk, '2d')).filter((name) => name.endsWith('.js'))) {
  const file = path.join(sdk, '2d', name);
  const tree = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest);
  for (const cls of tree.statements.filter(ts.isClassDeclaration)) {
    const members = new Set();
    function inspect(node) {
      if (ts.isMethodDeclaration(node) && node.name.text) members.add(node.name.text);
      if (memberName(node) && node.expression.kind === ts.SyntaxKind.ThisKeyword) members.add(memberName(node));
      ts.forEachChild(node, inspect);
    }
    inspect(cls);
    implementation.set(cls.name.text, members);
  }
}

// TypeScript resolves aliases, imported subclasses and variables to their declaring file.
// The standalone checker uses an in-memory source for isolated contract fixtures.
export function packageAnalysis(files, source) {
  const options = {
    paths: { 'fizzjs/*': [path.join(sdk, '*/index.d.ts')] },
    allowJs: true, noEmit: true, types: [], noLib: source !== undefined,
    module: ts.ModuleKind.NodeNext, target: ts.ScriptTarget.ES2022,
  };
  const host = ts.createCompilerHost(options, true);
  if (source !== undefined) {
    const original = host.getSourceFile.bind(host);
    host.getSourceFile = (name, ...args) => name === files[0]
      ? ts.createSourceFile(name, source, options.target, true) : original(name, ...args);
  }
  const program = ts.createProgram(files, options, host);
  const checker = program.getTypeChecker();
  const owned = new Set(files.map((file) => path.resolve(file)));
  return {
    tree: (file) => program.getSourceFile(file),
    declaration: (node) => checker.getSymbolAtLocation(node)?.valueDeclaration,
    privateBaseMember(node, name) {
      const owner = ts.findAncestor(node, ts.isClassLike);
      if (!owner) return true;
      const visited = new Set();
      function inspect(type) {
        if (visited.has(type)) return false;
        visited.add(type);
        const decl = type.symbol?.valueDeclaration;
        if (decl && path.resolve(decl.getSourceFile().fileName) === path.join(sdk, '2d/index.d.ts')) {
          const member = checker.getPropertyOfType(type, name);
          if (member) return member.declarations.some((field) =>
            Boolean(ts.getCombinedModifierFlags(field) & ts.ModifierFlags.Private));
          if (implementation.get(type.symbol.name)?.has(name)) return true;
        }
        return type.getBaseTypes?.()?.some(inspect) ?? false;
      }
      return inspect(checker.getTypeAtLocation(owner));
    },
    owns(node, name) {
      const receiver = checker.getTypeAtLocation(node.expression);
      const symbol = checker.getPropertyOfType(receiver, name);
      return symbol?.declarations?.every((decl) => owned.has(path.resolve(decl.getSourceFile().fileName)));
    },
  };
}

// Keep parsed tokens verbatim, including comment-like text in strings, templates and regexes.
export function stripComments(tree) {
  let code = '';
  function visit(node) {
    if (ts.isJSDoc(node)) return;
    if (!ts.isToken(node)) {
      for (const child of node.getChildren(tree)) visit(child);
      return;
    }
    const start = node.getStart(tree);
    code += tree.text.slice(code.length, start).replace(/[^\r\n]/g, ' ');
    code += tree.text.slice(start, node.end);
  }
  visit(tree);
  return code;
}

function memberName(node) {
  return ts.isPropertyAccessExpression(node) ? node.name.text
    : ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression)
      ? node.argumentExpression.text : '';
}

const advancedBlends = new Set([
  'screen', 'multiply', 'overlay', 'darken', 'lighten', 'color-dodge', 'color-burn', 'hard-light',
  'soft-light', 'difference', 'exclusion', 'hue', 'saturation', 'color', 'luminosity',
]);

function advancedBlendValue(value) {
  if (ts.isStringLiteralLike(value)) return advancedBlends.has(value.text);
  if (ts.isParenthesizedExpression(value)) return advancedBlendValue(value.expression);
  if (ts.isConditionalExpression(value)) return advancedBlendValue(value.whenTrue) || advancedBlendValue(value.whenFalse);
  if (ts.isBinaryExpression(value) &&
      [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken].includes(value.operatorToken.kind)) {
    return advancedBlendValue(value.left) || advancedBlendValue(value.right);
  }
  return false;
}

function writesAdvancedBlend(node) {
  const assignment = ts.isBinaryExpression(node) && ts.isAssignmentOperator(node.operatorToken.kind);
  const key = assignment ? memberName(node.left) || node.left.text : node.name?.text;
  if (key !== 'globalCompositeOperation' && key !== 'blendMode') return false;
  const value = assignment ? node.right : node.initializer;
  return value && advancedBlendValue(value);
}

function prototypeWrite(node, analysis) {
  function targetsPrototype(target, seen = new Set()) {
    if (!target || seen.has(target)) return false;
    seen.add(target);
    if (ts.isIdentifier(target)) {
      const decl = analysis.declaration(target);
      return decl && ts.isVariableDeclaration(decl) && targetsPrototype(decl.initializer, seen);
    }
    if (ts.isParenthesizedExpression(target)) return targetsPrototype(target.expression, seen);
    if (ts.isCallExpression(target) && memberName(target.expression) === 'getPrototypeOf' &&
        ['Object', 'Reflect'].includes(target.expression.expression.getText())) return true;
    return ['prototype', '__proto__'].includes(memberName(target)) ||
      ((ts.isPropertyAccessExpression(target) || ts.isElementAccessExpression(target)) &&
        targetsPrototype(target.expression, seen));
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment &&
      node.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
    return !ts.isIdentifier(node.left) && targetsPrototype(node.left);
  }
  if (ts.isDeleteExpression(node)) return targetsPrototype(node.expression);
  if ((ts.isPostfixUnaryExpression(node) || ts.isPrefixUnaryExpression(node)) &&
      [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(node.operator)) {
    return targetsPrototype(node.operand);
  }
  if (!ts.isCallExpression(node)) return false;
  const method = memberName(node.expression);
  if (!method || !['Object', 'Reflect'].includes(node.expression.expression.getText())) return false;
  if (method === 'setPrototypeOf') return true;
  if (!['assign', 'defineProperty', 'defineProperties', 'set', 'deleteProperty', 'freeze', 'seal',
    'preventExtensions'].includes(method)) return false;
  const [target, ...args] = node.arguments;
  if (targetsPrototype(target)) return true;
  const keys = ['prototype', '__proto__'];
  if (method === 'assign' || method === 'defineProperties') {
    return args.some((arg) => ts.isObjectLiteralExpression(arg) &&
      arg.properties.some((property) => keys.includes(property.name?.text)));
  }
  return args[0] && ts.isStringLiteralLike(args[0]) && keys.includes(args[0].text);
}

export function checkImports(file, source, srcDir, publicPaths, policy = {}) {
  const analysis = policy.analysis || packageAnalysis([file], source);
  const tree = analysis.tree(file);
  const issues = [];
  function report(node, message) {
    const { line } = tree.getLineAndCharacterOfPosition(node.getStart(tree));
    issues.push(`${file}:${line + 1} ${message}`);
  }
  const extension = srcDir !== 'src';
  const host = extension ? policy.kind === 'host' : file.startsWith('src/host/');
  const peers = Object.keys(policy.peers || {}).filter((name) => name !== 'fizzjs');
  function check(node) {
    if (!node || !ts.isStringLiteralLike(node)) {
      report(node || tree, 'requires a literal module specifier');
      return;
    }
    const spec = node.text;
    if (!spec.startsWith('./') && !spec.startsWith('../')) {
      const peer = policy.kind === 'bridge' && peers.some((name) => spec === name || spec.startsWith(name + '/'));
      const allowed = extension && publicPaths.has(spec) && (!spec.startsWith('fizzjs/host/') || host);
      if (!allowed && !peer) report(node, `forbidden dependency "${spec}"`);
      return;
    }
    const target = path.posix.join(path.posix.dirname(file), spec);
    if (!target.startsWith(srcDir + '/') || !spec.endsWith('.js') || /[%?#\\]/.test(spec)) {
      report(node, `expected a local .js path inside ${srcDir}, got "${spec}"`);
      return;
    }
    if (policy.exists && !policy.exists(target) &&
        !(file.endsWith('.d.ts') && policy.exists(target.slice(0, -3) + '.d.ts'))) {
      report(node, 'missing local module ' + target);
    }
    if (extension) return;
    const layer = file.split('/')[1];
    const dest = target.split('/')[1];
    if (Object.hasOwn(layers, layer) && !layers[layer].includes(dest)) {
      report(node, `${layer} cannot import "${spec}"`);
    }
    if (file === 'src/input/index.js' && (dest === '2d' || target.endsWith('/controls.js'))) {
      report(node, 'keep 2D controls in fizzjs/input/2d');
    }
  }
  function visit(node) {
    const member = memberName(node);
    if (writesAdvancedBlend(node)) report(node, 'unsupported advanced blend mode');
    if (prototypeWrite(node, analysis)) report(node, 'do not patch prototypes');
    if (extension && member.startsWith('_')) {
      const inherited = [ts.SyntaxKind.ThisKeyword, ts.SyntaxKind.SuperKeyword].includes(node.expression.kind);
      if (inherited ? analysis.privateBaseMember(node, member) : !analysis.owns(node, member)) {
        report(node, 'private member outside this extension: ' + member);
      }
    }
    if (!host && !tree.isDeclarationFile && ts.isIdentifier(node) &&
        ['globalThis', 'document', 'window', 'self'].includes(node.text) &&
        !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) &&
        !(ts.isPropertyAssignment(node.parent) && node.parent.name === node) &&
        !(file === 'src/audio-synth/index.js' && node.text === 'globalThis')) {
      report(node, 'route host access through HostAdapter');
    }
    if ((ts.isParameter(node) || ts.isMethodSignature(node) ||
        ts.isMethodDeclaration(node) || ts.isFunctionDeclaration(node) || ts.isGetAccessor(node) || ts.isSetAccessor(node)) && node.name && ts.isIdentifier(node.name)) {
      const name = node.name.text;
      if (!/^_?[a-z][a-zA-Z0-9]*$/.test(name) || ['opts', 'dt', 'cb'].includes(name)) {
        report(node, 'use lower camel case and explicit options, dtMs or callback names: ' + name);
      }
    }
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (node.moduleSpecifier) check(node.moduleSpecifier);
    } else if (ts.isImportTypeNode(node)) {
      check(node.argument.literal);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      check(node.arguments[0]);
    } else if (ts.isExternalModuleReference(node)) {
      check(node.expression);
    } else if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'require') {
      report(node, 'use ES module imports');
    }
    ts.forEachChild(node, visit);
  }
  for (const error of tree.parseDiagnostics) {
    issues.push(`${file} ${ts.flattenDiagnosticMessageText(error.messageText, ' ')}`);
  }
  visit(tree);
  return issues;
}
