const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { webcrypto } = require('node:crypto');
const { execFileSync } = require('node:child_process');

function app() {
  const c = vm.createContext({
    console, crypto: webcrypto, TextEncoder, setTimeout, clearTimeout, performance, URLSearchParams,
    location: { search: '?today=2026-12-14' }, navigator: { onLine: true },
    document: { hidden: false, addEventListener() {}, removeEventListener() {} },
    addEventListener() {}, removeEventListener() {}
  });
  c.window = c;
  for (const name of ['core.js', 'uribaspec.js', 'tana.js']) {
    const source = process.argv.includes('--baseline')
      ? execFileSync('git', ['show', '3d9fad6:v2/' + name], { encoding: 'utf8' })
      : fs.readFileSync(__dirname + '/' + name, 'utf8');
    vm.runInContext(source, c);
  }
  const cloud = new c.V2.MemoryCloud();
  const device = () => new c.V2.Store({ backend: cloud.device(), kv: new c.V2.MemKV(), space: 'test' });
  return { ...c, store: device(), device, docs: cloud.docs };
}

test('Monday completed turns red on Tuesday and shows previous week', () => {
  const { Uriba } = app();
  const entry = { d: '2026-12-14', by: 'クルーA' };
  const record = { t: Object.fromEntries(Object.keys(Uriba.tasks).map(id => [id, entry])) };
  const conf = { days: Object.fromEntries(Object.keys(Uriba.tasks).map(id => [id, 7])) };
  assert.equal(Uriba.zoneStatus('2026-12-14', record, conf).red, false);
  assert.equal(Uriba.zoneStatus('2026-12-15', record, conf).red, true);
  assert.equal(Uriba.taskStatus('2026-12-15', entry).note, '前の週');
});

test('next week copies without writing, saves separately, conflicts and rolls forward', async () => {
  const { Tana, store, device, docs } = app();
  const doc = key => docs[store.id('r', 'tana~sample', key)];
  let day = '2026-12-14';
  const open = (next, client = store) => Tana.open(client, 'sample', 'a', {
    next, today: () => day, actor: () => 'クルーA'
  });
  const current = open(false);
  await current.read();
  assert.equal(await current.change('add', 0, 'カップ麺A'), true);
  const before = JSON.stringify(docs);
  const next = open(true), other = open(true, device());
  await next.read();
  await other.read();
  assert.equal(next.data.rows[0][0].name, 'カップ麺A');
  assert.equal(JSON.stringify(docs), before);
  assert.equal(await next.change('add', 0, 'カップ麺B'), true);
  assert.equal(await other.change('row-add'), Tana.conflict);
  assert.equal(JSON.parse(doc('z:a').d).rows[0].length, 1);
  assert.equal(doc('n:a').from, '2026-12-15');
  assert.ok(doc('bn:a'));
  day = '2026-12-15';
  await current.read();
  assert.equal(current.data.rows[0].length, 2);
  assert.equal(await current.change('row-add'), true);
  assert.equal(doc('n:a').used, true);
  assert.equal(JSON.parse(doc('z:a').d).rows[0].length, 2);
});

test('30 versions retain editor and oversized writes leave documents intact', async () => {
  const { Tana, store, docs } = app();
  const shelf = Tana.open(store, 'sample', 'a', { today: () => '2026-12-14', actor: () => 'クルーA' });
  await shelf.read();
  for (let i = 0; i < 32; i++) assert.equal(await shelf.change('row-add'), true);
  assert.equal(shelf.backups.length, 30);
  assert.equal(shelf.backups[0].by, 'クルーA');
  const before = JSON.stringify(docs);
  assert.equal(await shelf.change('add', 0, 'あ'.repeat(300001)),
    'この棚は大きすぎて保存できません。外した商品を減らしてください');
  assert.equal(JSON.stringify(docs), before);
});

test('WS and zone use the same Tuesday boundary', async () => {
  const { Uriba, store, docs } = app();
  const sid = 'sample', ws = 'ws~' + sid, uriba = 'uriba~' + sid;
  function putRecords(name, records) {
    docs[store.id('i', name)] = { recs: Object.fromEntries(Object.keys(records).map(k => [k, 1])) };
    for (const [key, value] of Object.entries(records)) {
      docs[store.id('r', name, key)] = { rev: 1, d: JSON.stringify(value) };
    }
  }
  const record = { t: Object.fromEntries(Object.keys(Uriba.tasks).map(id => [id,
    { d: '2026-12-14', by: 'クルーA' }])) };
  putRecords(ws, { 's:amMap': { w: 100, h: 100, cells: [
    { id: 'a', label: '棚A', x: 0, y: 0, w: 100, h: 100 }
  ] } });
  putRecords(uriba, { 'c:conf': { shelves: { a: { target: true } } }, 'z:a': record });
  const cache = new Map();
  assert.equal(await Uriba.readShelfRed(store, sid, '大町', '2026-12-14', cache), 0);
  assert.equal(await Uriba.readShelfRed(store, sid, '大町', '2026-12-15', cache), 1);
});

test('removed products keep newest 60 and an unworked zone exports all four records', async () => {
  const { Tana, store, docs } = app();
  const id = key => store.id('r', 'tana~sample', key);
  const removed = Array.from({ length: 61 }, (_, i) => ({ id: String(i), name: 'カップ麺A', row: 0 }));
  docs[id('z:a')] = { rev: 1, d: JSON.stringify({ rows: [[]], removed }) };
  const current = Tana.open(store, 'sample', 'a');
  await current.read();
  assert.equal(await current.change('row-add'), true);
  assert.equal(current.data.removed.length, 60);
  assert.equal(current.data.removed[0].id, '1');
  const next = Tana.open(store, 'sample', 'a', { next: true });
  await next.read();
  assert.equal(next.data.removed.length, 0);
  assert.equal(await next.change('row-add'), true);
  const data = await Tana.exportZones(store, 'sample', {}, [{ id: 'a' }]);
  assert.ok(data.a.shelf && data.a.backups.length && data.a.next && data.a.nextBackups);
});

test('a completion can be undone until Monday and survives attempted undo on Tuesday', async () => {
  const { Uriba } = app();
  let date = '2026-12-13';
  const { store } = Uriba.memory(date);
  const coll = await Uriba.open(store, 'uriba');
  const session = Uriba.session(coll, () => date);
  const key = 'z:sokuseki', task = 'price';
  session.select('sokuseki');
  const change = reverting => {
    const { version, stamp } = session.checkboxState(key, task);
    return session.toggleTask(key, task, version, 'クルーA', undefined, reverting ? stamp : undefined, reverting);
  };
  await change(false);
  await store.settle(3000);
  date = '2026-12-14';
  await change(true);
  await store.settle(3000);
  assert.notEqual(session.get(key).t[task]?.d, '2026-12-13');
  await change(false);
  await store.settle(3000);
  date = '2026-12-15';
  assert.equal(await change(true), 0);
  assert.equal(await session.revert(task), 0);
  assert.equal(session.get(key).t[task].d, '2026-12-14');
});

test('previous week uses Tuesday to Monday presses and excludes undone and legacy-only records', () => {
  const { Uriba } = app();
  const presses = Object.fromEntries(Object.keys(Uriba.tasks).map(id => [id, {
    start: { d: '2026-12-08' },
    end: { d: '2026-12-14' },
    outside: { d: '2026-12-15' }
  }]));
  assert.equal(Uriba.previousZoneStatus('2026-12-15', { presses }).red, false);
  assert.equal(Uriba.previousZoneStatus('2026-12-15', { presses, undone: { start: true, end: true } }).red, true);
  assert.equal(Uriba.previousZoneStatus('2026-12-15', { t: { price: { d: '2026-12-14' } } }).unknown, true);
  assert.equal(Uriba.previousZoneStatus('2026-12-15', { prior: { price: { d: '2026-12-14' } } }).unknown, true);
});

test('week buttons allow only the weeks for each tab', () => {
  const { Uriba } = app();
  for (const [tab, expected] of Object.entries({
    work: [-1, 0], assortment: [0, 1], cleaning: [0], settings: []
  })) assert.equal(String(Uriba.viewWeeks(tab)), String(expected));
});
