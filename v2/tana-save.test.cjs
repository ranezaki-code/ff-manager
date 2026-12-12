const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

function setup() {
  const outer = vm.createContext({ assert });
  const inner = vm.createContext({ crypto: webcrypto, TextEncoder });
  outer.window = outer;
  inner.window = inner;
  function load(context, file) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), context, { filename: file });
  }
  load(outer, 'core.js');
  for (const file of ['core.js', 'uribaspec.js', 'tana.js']) load(inner, file);
  inner.backend = vm.runInContext(`
    const timestamp = new (class ServerTimestamp {})();
    const firebase = { firestore: { FieldValue: { serverTimestamp: () => timestamp } } };
    const docs = new Map();
    const snapshot = id => ({
      exists: docs.has(id),
      data: () => JSON.parse(docs.get(id))
    });
    function check(value, path) {
      if (path === 'at' && value === timestamp) return;
      if (value === null || typeof value !== 'object') return;
      const array = Array.isArray(value);
      if (Object.getPrototypeOf(value) !== (array ? Array.prototype : Object.prototype)) {
        throw new TypeError('Unsupported field value: a custom ' +
          (array ? 'Array' : 'Object') + ' object (found in field ' + path + ')');
      }
      for (const [key, child] of Object.entries(value)) {
        check(child, path ? path + '.' + key : key);
      }
    }
    const db = {
      collection: () => ({ doc: id => ({ id, get: async () => snapshot(id) }) }),
      async runTransaction(run) {
        const pending = new Map();
        await run({
          get: async ref => snapshot(ref.id),
          set(ref, data) {
            check(data, '');
            assert.equal(data.at, timestamp);
            pending.set(ref.id, JSON.stringify({ ...data, at: 123 }));
          }
        });
        for (const [id, data] of pending) docs.set(id, data);
      }
    };
    new V2.FirestoreBackend(db, 'test');
  `, outer);
  return code => vm.runInContext(code, inner);
}

test('shelf saves after adding a row and keeps its versions across iframe realms', async () => {
  const run = setup();
  const open = run(`(next = false) => Tana.open(
    new V2.Store({ backend, kv: new V2.MemKV(), space: 'test' }), 'sample', 'a',
    { next, today: () => '2026-12-14', actor: () => 'クルーA' }
  )`);
  const shelf = open();
  const product = 'カップ麺A';
  const plain = value => JSON.parse(JSON.stringify(value));
  async function reread(rows, removed, versions, next = false) {
    const stored = open(next);
    await stored.read();
    assert.deepEqual(plain(stored.data.rows).map(row => row.map(box => box.name)), rows);
    assert.deepEqual(plain(stored.data.removed).map(box => box.name), removed);
    assert.equal(stored.backups.length, versions);
    assert.ok(stored.backups.every(version => version.by === 'クルーA'));
    return stored;
  }

  await shelf.read();
  assert.equal(await shelf.change('add', 0, product), true);
  await reread([[product]], [], 0);
  const id = shelf.data.rows[0][0].id;
  assert.equal(await shelf.change('row-add'), true);
  const added = await reread([[product], []], [], 1);
  const firstVersion = added.backups[0];
  assert.equal(firstVersion.d, JSON.stringify({ rows: [[{ id, name: product }]], removed: [] }));
  assert.equal(await shelf.change('move', id, { row: 1, index: 0 }), true);
  await reread([[], [product]], [], 2);
  assert.equal(await shelf.change('remove', id, '2026-12-14'), true);
  await reread([[], []], [product], 3);
  assert.equal(await shelf.undo(), true);
  await reread([[], [product]], [], 4);
  assert.equal(await shelf.restoreVersion(firstVersion.rev), true);
  const restored = await reread([[product]], [], 5);
  assert.ok(restored.backups.some(version => version.rev === firstVersion.rev && version.d === firstVersion.d));

  const next = open(true);
  await next.read();
  assert.equal(await next.change('row-add'), true);
  await reread([[product], []], [], 0, true);
  await reread([[product]], [], 5);
});

test('serverTimestamp reaches Firestore intact', async () => {
  const run = setup();
  await run("backend.txn([], () => ({ writes: { shelf: { rev: 1 } } }))");
  assert.equal((await run("backend.get('shelf')")).at, 123);
});

test('transaction leaves the iframe input untouched', async () => {
  const run = setup();
  const state = run(`
    const version = Object.freeze({ rev: 1 });
    const versions = Object.freeze([version]);
    const history = Object.freeze({ versions, at: 'original' });
    const changes = Object.freeze({ writes: Object.freeze({ history }) });
    changes;
  `);
  const before = JSON.stringify(state);
  assert.equal(await run('backend.txn([], () => changes)'), state);
  assert.equal(JSON.stringify(state), before);
});

test('two batch saves preserve names, order, backups and one-step undo across iframe realms', async () => {
  const open = setup()(`next => Tana.open(
    new V2.Store({ backend, kv: new V2.MemKV(), space: 'test' }), 'sample', 'a',
    { next, today: () => '2026-12-14', actor: () => 'クルーA' }
  )`);
  for (const next of [false, true]) {
    const shelf = open(next);
    await shelf.read();
    assert.equal(await shelf.change('row-add'), true);
    const row = shelf.data.rows.length - 1;
    const first = ['２ カップ麺Ａ', '1 カップ麺B'];
    const second = ['カップ麺C', 'カップ麺D'];
    const versions = shelf.backups.length;
    assert.equal(await shelf.change('add-many', row, first), true);
    assert.equal(await shelf.change('add-many', row, second), true);
    const reader = open(next);
    await reader.read();
    const names = s => Array.from(s.data.rows[row], box => box.name);
    assert.deepEqual(names(reader), [...first, ...second]);
    assert.equal(reader.backups.length, versions + 2);
    assert.equal(await shelf.undo(), true);
    await reader.read();
    assert.deepEqual(names(reader), first);
  }
});
