// Full GC is intentionally outside timed frame measurements.
export function measureHeap(cycle, { batches = 6, batchSize = 8, budgetBytes = 2097152 } = {}) {
  const samples = [];
  function batch() {
    for (let i = 0; i < batchSize; i++) cycle();
  }
  batch();
  for (let i = 0; i <= batches; i++) {
    if (i) batch();
    global.gc();
    samples.push(process.memoryUsage().heapUsed);
  }
  const growthBytes = samples.at(-1) - samples[0];
  return {
    samples, batchSize, budgetBytes, growthBytes,
    bytesPerCycle: Math.round(growthBytes / (batches * batchSize)),
  };
}
