// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.
import ts from 'typescript';
import assert from 'node:assert/strict';

// Compare runtime values only. Interfaces and aliases do not exist at runtime.
export function declaredValues(files) {
  const program = ts.createProgram(files, {
    module: ts.ModuleKind.NodeNext, target: ts.ScriptTarget.ES2022, types: [], noEmit: true,
  });
  const checker = program.getTypeChecker();
  // getExportsOfModule flattens type-only stars onto the original value symbol.
  // Follow only value-bearing star edges and respect explicit shadowing at each barrel.
  function valuePath(module, item, seen = new Set()) {
    if (!module || seen.has(module)) return false;
    seen.add(module);
    if (module.exports?.has(item.escapedName)) return module.exports.get(item.escapedName) === item;
    return module.declarations?.some((tree) => tree.statements?.some((decl) =>
      ts.isExportDeclaration(decl) && !decl.isTypeOnly && !decl.exportClause &&
      valuePath(checker.getSymbolAtLocation(decl.moduleSpecifier), item, seen)));
  }
  return files.map((file) => {
    const tree = program.getSourceFile(file);
    assert.ok(tree, 'Missing declaration ' + file);
    const symbol = checker.getSymbolAtLocation(tree);
    assert.ok(symbol, 'Expected an ES module in ' + file);
    return checker.getExportsOfModule(symbol).filter((item) => {
      if (!valuePath(symbol, item)) return false;
      if (item.declarations?.some((decl) => ts.isExportSpecifier(decl) &&
          (decl.isTypeOnly || decl.parent.parent.isTypeOnly))) return false;
      const value = item.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(item) : item;
      return Boolean(value.flags & ts.SymbolFlags.Value);
    }).map((item) => item.name).sort();
  });
}

export function checkValues(name, declared, actual) {
  assert.deepEqual(actual.slice().sort(), declared, 'Runtime and declaration exports differ for ' + name);
}
