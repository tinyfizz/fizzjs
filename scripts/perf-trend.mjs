import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

function growth(sample, name) {
  assert.ok(Number.isFinite(sample?.growthBytes) && sample.budgetBytes > 0, name + ' invalid heap sample');
  return Math.round(sample.growthBytes / 1024);
}

export function compareReports(reports, labels, { gate, migrate } = {}) {
  const latest = reports.at(-1);
  if (migrate && reports.length === 2 && latest.config.version > reports[0].config.version) {
    assert.deepEqual(reports[0].environment, latest.environment, 'Cannot compare different environments');
    console.log(`New baseline for protocol ${latest.config.version}. Previous timing data excluded.\n`);
    reports = [latest];
    labels = labels.slice(-1);
  }
  const names = Object.keys(latest.workloads).sort();
  assert.ok(names.length);
  for (const report of reports) {
    assert.deepEqual(report.environment, latest.environment, 'Cannot compare different environments');
    assert.deepEqual(report.config, latest.config, 'Incompatible protocol');
    assert.deepEqual(Object.keys(report.workloads).sort(), names, 'Incompatible workload set');
  }
  console.log('### Headless P95 in milliseconds\n');
  console.log('| Scene | ' + labels.join(' | ') + ' | Change | First frame (ms) | Heap Δ (KiB) | Remount Δ (KiB) |');
  console.log('| --- | ' + '---: | '.repeat(labels.length + 4));
  for (const name of names) {
    const series = reports.map((r) => r.workloads[name].p95Ms);
    const frames = reports.map((r) => r.workloads[name].firstFrameMs);
    assert.ok([...series, ...frames].every((n) => Number.isFinite(n) && n > 0), name + ' invalid timing');
    const memory = latest.memory[name];
    const remount = latest.remount?.[name];
    const retained = latest.config.version >= 3 || remount ? growth(remount, name) : '—';
    const change = (values) => values.at(-2) ? (100 * (values.at(-1) / values.at(-2) - 1)).toFixed(1) + '%' : '—';
    const initial = frames.at(-1) + ' (' + change(frames) + ')';
    console.log('| ' + [name, ...series, change(series), initial, growth(memory, name), retained].join(' | ') + ' |');
    if (!gate) continue;
    const fail = (reason) => {
      console.error('Regression:', name, reason);
      process.exitCode = 1;
    };
    const slower = (values, floor) => values.length >= 2 &&
      values.at(-1) - values.at(-2) > Math.max(floor, values.at(-2) * 0.25);
    if (slower(series, 0.1)) fail('P95');
    if (slower(frames, 0.5)) fail('first frame');
    if (memory.growthBytes > memory.budgetBytes) fail('heap');
    if (remount && remount.growthBytes > remount.budgetBytes) fail('remount');
  }
  if (names.every((name) => latest.workloads[name].activity)) {
    const keys = Object.keys(latest.workloads[names[0]].activity);
    console.log('\n### Verified activity in a separate replay\n');
    console.log('| Scene | ' + keys.join(' | ') + ' |');
    console.log('| --- | ' + '---: | '.repeat(keys.length));
    for (const name of names) {
      console.log('| ' + [name, ...keys.map((key) => latest.workloads[name].activity[key])].join(' | ') + ' |');
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({
    allowPositionals: true, options: { gate: { type: 'boolean' }, migrate: { type: 'boolean' } },
  });
  assert.ok(positionals.length >= (values.gate ? 2 : 1), 'Pass benchmark JSON files from oldest to newest');
  compareReports(positionals.map((f) => JSON.parse(readFileSync(f))), positionals.map((f) => basename(f, '.json')), values);
}
