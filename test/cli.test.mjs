import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../bin/date-ambiguity-checker.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

function fixture(t, rows) {
  const dir = mkdtempSync(join(tmpdir(), 'date-audit-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'dates.csv');
  writeFileSync(file, 'name,joined\n' + rows);
  return file;
}

test('CLI reports the selected column and exits according to its verdict', t => {
  for (const [rows, verdict, status] of [
    ['A,25/03/2026\nB,03/04/2026', 'PROVEN_DAY_FIRST', 0],
    ['A,03/25/2026', 'PROVEN_MONTH_FIRST', 0],
    ['A,2026-03-25', 'ALL_UNAMBIGUOUS', 0],
    ['A,03/04/2026', 'UNPROVABLE', 1],
    ['A,25/03/2026\nB,03/25/2026', 'MIXED', 1],
    ['A,', 'EMPTY', 1],
  ]) {
    const result = run(fixture(t, rows), 'joined');
    assert.equal(result.status, status, verdict);
    assert.equal(result.stdout.trim(), verdict);
    assert.equal(result.stderr, '');
  }
});

test('CLI --json reports counts even when the order cannot be proven', t => {
  const result = run('--json', fixture(t, '"A, B",03/04/2026'), 'joined');
  assert.equal(result.status, 1);
  const summary = JSON.parse(result.stdout);
  assert.equal(summary.verdict, 'UNPROVABLE');
  assert.equal(summary.order, null);
  assert.equal(summary.counts.ambiguous, 1);
  assert.ok(!('rows' in summary));
});

test('CLI errors go to stderr with exit code 2', t => {
  const file = fixture(t, 'A,03/04/2026');
  for (const args of [[], ['--bad', file, 'joined'], [file, 'missing'], [file + '.missing', 'joined']]) {
    const result = run(...args);
    assert.equal(result.status, 2);
    assert.equal(result.stdout, '');
    assert.ok(result.stderr.trim());
  }
});
