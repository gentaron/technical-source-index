import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

const commands = [
  ['scripts/collect.mjs', '--dry-run'],
  ['scripts/blog/generate.mjs', '--slot', '0700', '--dry-run'],
  ['scripts/sync-edu-wiki.mjs'],
  ['scripts/build-kb.mjs'],
  ['scripts/export-brief.mjs', '--kind', 'news', '--rank', '1'],
  ['scripts/pack.mjs'],
];

for (const command of commands) {
  test(`legacy CLI is blocked: ${command[0]}`, () => {
    const result = spawnSync(process.execPath, command, { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Legacy pipeline unavailable/);
    assert.equal(result.stdout, '');
  });
}
