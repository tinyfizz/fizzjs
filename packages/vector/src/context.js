// Copyright 2026 TinyFizz. Licensed under the Apache License, Version 2.0.

export function withSavedContext(ctx, callback) {
  ctx.save();
  let failed = false;
  let primary;
  let result;
  try {
    result = callback();
  } catch (error) {
    failed = true;
    primary = error;
  }
  try {
    ctx.restore();
  } catch (restoreError) {
    if (failed) {
      throw new AggregateError(
        [primary, restoreError],
        `Vector context restore failed after error: ${primary?.message ?? primary}`,
        { cause: primary },
      );
    }
    throw restoreError;
  }
  if (failed) throw primary;
  return result;
}
