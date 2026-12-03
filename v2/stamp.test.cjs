const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');
const test = require('node:test');
const { stamp } = require('./stamp.cjs');

test('配布する HTML の部品の印がそろっている', () => {
  execFileSync(process.execPath, [path.join(__dirname, 'stamp.cjs'), '--check']);
});

test('部品だけ変わると古い印で --check が落ちる', () => {
  const script = path.join(__dirname, 'stamp.cjs');
  const code = `
    const fs = require('node:fs');
    const read = fs.readFileSync;
    fs.readFileSync = function (file, ...args) {
      const data = read.call(this, file, ...args);
      if (typeof file === 'string' && file.endsWith(require('node:path').sep + 'core.js')) {
        return Buffer.concat([data, Buffer.from('\\n// test change\\n')]);
      }
      return data;
    };
    process.argv = [process.execPath, ${JSON.stringify(script)}, '--check'];
    require('node:module').runMain();
  `;
  const result = spawnSync(process.execPath, ['-e', code], { encoding: 'utf8' });
  assert.equal(result.status, 1, result.stderr);
  for (const page of ['index.html', 'ff/index.html', 'ws/index.html', 'cal/index.html', 'migrate.html']) {
    assert.ok(result.stderr.includes('古いか 無い: v2/' + page), result.stderr);
  }
});

test('同じ部品なら印は変わらず CDN の URL はそのまま', () => {
  const html = '<script src="../core.js"></script><script src="https://example.invalid/core.js"></script>';
  const stamped = stamp(html, 'v2/ws/index.html', () => Buffer.from('abc'));
  assert.equal(stamped, html.replace('../core.js', '../core.js?v=a9993e36'));
  assert.equal(stamp(stamped, 'v2/ws/index.html', () => Buffer.from('abc')), stamped);
});
