const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { performance } = require('node:perf_hooks');
const { test } = require('node:test');
const vm = require('node:vm');

const read = name => readFileSync(path.join(__dirname, name), 'utf8');
const baseline = process.env.REVERTLOST_BASE;
const oldCore = () => execFileSync('git', ['show', 'ca1c93e:v2/core.js'],
  { cwd: __dirname, encoding: 'utf8' });
const core = baseline ? oldCore() : read('core.js');
const files = Object.fromEntries(['wsspec', 'wsshim', 'ffspec', 'ffshim']
  .map(name => [name, read(name + '.js')]));
const tick = () => new Promise(resolve => setImmediate(resolve));
const copy = value => JSON.parse(JSON.stringify(value));
const day = 'amLog_2026-12-03';
const done = (w, at) => ({ w, at: new Date(at * 1000).toISOString() });

function runtime(source) {
  const timers = new Map();
  const events = new EventTarget();
  const storage = new Map();
  let timerId = 0;
  const node = () => ({ style: {}, classList: {}, insertBefore() {}, remove() {} });
  const env = vm.createContext({
    console, URLSearchParams, location: { search: '?mem=1&wait=1' },
    navigator: { onLine: true },
    localStorage: {
      length: 0,
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    document: {
      hidden: false, readyState: 'complete', addEventListener() {},
      getElementById: id => id === 'v2-wait' ? null : node(),
      querySelector: node, createElement: node, body: { appendChild() {} }
    },
    addEventListener: events.addEventListener.bind(events),
    dispatchEvent: events.dispatchEvent.bind(events),
    StorageEvent: class extends Event {
      constructor(type, data) { super(type); this.key = data.key; }
    },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  env.window = env;
  const run = code => vm.runInContext(code, env);
  run(source);
  run(files.wsspec);
  run(files.ffspec);
  return {
    env, run,
    drain: async () => {
      await tick();
      for (const [id, timer] of timers) {
        if (timer.ms === 0) { timers.delete(id); timer.fn(); }
      }
      await tick();
    }
  };
}

const ws = {
  type: 'ws', seed: { [day]: { seed: done('seed', 1) }, amRun: { a: { w: 'a' }, b: { w: 'b' } } },
  a: s => { s[day].a = done('a', 2); delete s.amRun.a; },
  b: (s, at) => { s[day].b = done('b', at); delete s.amRun.b; },
  undo: s => { delete s[day].b; s.amRun.b = { w: 'b' }; },
  hasA: s => s[day].a?.w === 'a',
  hasUndone: s => 'b' in s[day],
  hasB: s => s[day].b?.at === done('b', 4).at
};
function fields(type, key) {
  return {
    type, seed: { [key]: { a: 0, b: 0 } },
    a: s => { s[key].a = 1; },
    b: (s, n) => { s[key].b = n; },
    undo: s => { s[key].b = 0; },
    hasA: s => s[key].a === 1,
    hasB: s => s[key].b === 4
  };
}
const event = (id, title) => ({ id, title, date: '2026-12-03', cat: 'plan' });
const cal = {
  type: 'cal', seed: { events: [event('a', 'base')] },
  a: s => { s.events[0].title = 'A'; },
  b: s => { s.events.push(event('b', 'B')); },
  undo: s => { s.events = s.events.filter(e => e.id !== 'b'); },
  hasA: s => s.events.some(e => e.id === 'a' && e.title === 'A'),
  hasB: s => s.events.some(e => e.id === 'b')
};
const separate = {
  ...fields('ws', 'local'),
  seed: { local: { b: 0 }, other: 0 },
  a: s => { s.other = 1; },
  hasA: s => s.other === 1
};
const request = {
  type: 'ws', seed: { requestTasks: [{ id: 'a', status: 0 }, { id: 'b', status: 0 }] },
  a: s => { s.requestTasks[0].status = 1; },
  b: (s, n) => { s.requestTasks[1].status = n; },
  undo: s => { s.requestTasks[1].status = 0; },
  hasA: s => s.requestTasks[0].status === 1,
  hasB: s => s.requestTasks[1].status === 4
};
const handover = {
  type: 'ws', seed: { [day]: { seed: done('seed', 1) } },
  a: s => { s[day].ha = { h: 1, w: 'a', t: done('a', 2).at }; },
  b: (s, n) => { s[day].hb = { h: 1, w: 'b', t: done('b', n).at }; },
  undo: s => { delete s[day].hb; },
  hasA: s => s[day].ha?.h === 1,
  hasB: s => s[day].hb?.t === done('b', 4).at
};
const week = '2026.11.30';
const ff = {
  type: 'ff', seed: { weeks: { [week]: { menu: { a: true, b: true }, investDone: false } } },
  a: s => { s.weeks[week].menu.a = false; },
  b: s => { s.weeks[week].investDone = true; },
  undo: s => { s.weeks[week].investDone = false; },
  hasA: s => s.weeks[week].menu.a === false,
  hasB: s => s.weeks[week].investDone === true
};

async function fixture(shape) {
  const { type, seed } = shape;
  const host = runtime(core);
  const { V2 } = host.env;
  const cloud = new V2.MemoryCloud();
  const name = type + '~s';
  const initial = V2.SPECS[type].split(copy(seed), {});
  const prefix = new V2.Store({ backend: cloud.device(), space: 'TEST', snapshot: false });
  const id = (kind, key) => prefix.id(kind, name, key);
  cloud.docs[id('i')] = { seq: 1, recs: {} };
  for (const [key, d] of Object.entries(initial)) {
    cloud.docs[id('i')].recs[key] = 1;
    cloud.docs[id('r', key)] = { rev: 1, d };
  }

  async function device(label, source = core) {
    const rt = runtime(source);
    const be = cloud.device();
    const store = new rt.env.V2.Store({ backend: be, space: 'TEST', device: label, snapshot: false });
    const key = type === 'ws' ? 'ws_v1_store_s' : 'ffv6_store_s';
    let screen, coll;
    const start = performance.now();
    if (type !== 'cal') {
      rt.run(files[type + 'shim']);
      rt.env.__v2boot = async () => {};
      rt.env.addEventListener('storage', e => { if (e.key === key) reload(); });
      const boot = rt.env.__v2go({ store, stores: [{ id: 's' }], current: 's' });
      await host.drain();
      await boot;
      assert.equal(rt.env.__v2ready, true);
      coll = store.colls[name];
    } else {
      const boot = store.open(name, type);
      await host.drain();
      coll = await boot;
      coll.onChange(() => reload());
    }
    function reload() {
      screen = type === 'cal' ? coll.getState() : JSON.parse(rt.run('localStorage').getItem(key));
    }
    reload();
    return {
      store, coll, be, screen: () => screen, reload, openMs: performance.now() - start,
      save(edit) {
        edit(screen);
        if (type === 'cal') coll.setState(screen);
        else rt.run('localStorage').setItem(key, JSON.stringify(screen));
      },
      flush: async () => { await store.flush(); await host.drain(); }
    };
  }
  const a = await device('A');
  const b = await device('B');
  const saved = () => V2.SPECS[type].join(Object.fromEntries(
    Object.keys(cloud.docs[id('i')].recs).flatMap(key => {
      const doc = cloud.docs[id('r', key)];
      return doc.del ? [] : [[key, doc.d]];
    })));
  return { a, b, cloud, device, saved };
}

async function scenario(shape, options = {}) {
  const { a, b, cloud, device, saved } = await fixture(shape);
  const c = options.third ? await device('C', options.mixed ? oldCore() : core) : a;
  b.save(s => shape.b(s, 3));
  let inflight, reply, committed;
  if (options.noReply) {
    const txn = b.be.txn;
    b.be.txn = (...args) => new Promise((_, reject) => {
      reply = () => reject(Object.assign(new Error('offline'), { offline: true }));
      b.be.txn = txn;
      if (options.commitFirst) committed = txn.apply(b.be, args);
    });
    inflight = b.store.flush();
    await committed;
  }
  if (options.disconnect) {
    b.be.setOnline(false);
    await b.flush();
    assert.equal(b.store.offline, true);
  }
  c.save(shape.a);
  await c.flush();
  assert.ok(shape.hasA(saved()), 'A is stored before undo');
  if (options.disconnect) {
    b.be.online = true;
    await b.coll._onIndex(cloud.docs[b.store.id('i', b.coll.name)]);
  }
  if (options.noReply) {
    // Undo while the send is still in flight, then release the failed request.
    b.save(shape.undo);
    reply();
    await inflight;
  } else {
    b.save(shape.undo);
  }
  const stale = !shape.hasA(b.screen());
  if (options.reload) b.reload();
  if (!options.undoOnly) b.save(s => shape.b(s, 4));
  await b.flush();
  const reopened = await device('new');
  return {
    lost: Number(!shape.hasA(saved())), stale: Number(stale),
    finalStale: Number(!shape.hasA(b.screen())),
    inputLost: Number(!options.undoOnly && !shape.hasB(saved())),
    undoReturned: Number(!!options.undoOnly && (shape.hasUndone || shape.hasB)(saved())),
    reopenLost: Number(!shape.hasA(reopened.screen())),
    reads: cloud.reads, openMs: reopened.openMs
  };
}

async function compare(t, shape, options = {}, rounds = 1) {
  const sum = { lost: 0, stale: 0, finalStale: 0, inputLost: 0, undoReturned: 0, reopenLost: 0, reads: 0, openMs: 0 };
  for (let i = 0; i < rounds; i++) {
    const result = await scenario(shape, options);
    for (const key of Object.keys(sum)) sum[key] += result[key];
  }
  sum.openMs = Number((sum.openMs / rounds).toFixed(3));
  t.diagnostic(JSON.stringify({ rounds, ...sum }));
  assert.equal(sum.lost, 0, 'remote completion lost from storage');
  assert.equal(sum.inputLost, 0, 'local input lost');
  assert.equal(sum.undoReturned, 0, 'undone input returned');
  assert.equal(sum.reopenLost, 0, 'cold reader missed remote completion');
  assert.equal(sum.finalStale, 0, 'B missed remote completion after settling');
}

test('s63 order: pending completion, remote completion, undo, complete again (six runs)',
  t => compare(t, ws, {}, 6));
test('undo only', t => compare(t, ws, { undoOnly: true }, 6));
test('separate record', t => compare(t, separate));
test('separate fields of one record', t => compare(t, fields('ws', 'shared')));
test('three devices, including a sender on ca1c93e', t => compare(t, ws, { third: true, mixed: true }));
test('send in flight with no reply until after undo', t => compare(t, ws, { noReply: true }));
test('committed send with no reply until after undo', t => compare(t, ws, { noReply: true, commitFirst: true }));

for (const redo of [false, true]) {
  test(redo ? 'edge: undo and redo after receiving a send with no reply'
    : 's70b L.undoOther: undo after receiving a send with no reply (six runs)', async t => {
    const rounds = redo ? 1 : 6;
    let returned = 0;
    for (let i = 0; i < rounds; i++) {
      const { b, saved } = await fixture(ws);
      const txn = b.be.txn;
      b.save(s => ws.b(s, 3));
      b.be.txn = async (...args) => {
        await txn.apply(b.be, args);
        throw Object.assign(new Error('offline'), { offline: true });
      };
      await b.flush();
      assert.equal(b.store.offline, true);
      assert.ok(b.store.outbox.some(op => !op.inflight && op.rec.includes(day)));
      assert.ok(Object.values(b.coll.recs).some(rec => rec.d.includes(done('b', 3).at)));
      assert.ok(ws.hasUndone(saved()), 'completion committed before undo');

      b.be.txn = txn;
      b.save(ws.undo);
      if (redo) b.save(s => { s[day].b2 = done('b', 4); delete s.amRun.b; });
      else b.save(s => { s.zz = 1; });
      await b.flush();
      if (ws.hasUndone(saved()) || ws.hasUndone(b.screen())) returned++;
      if (redo) {
        assert.equal(saved()[day].b2?.at, done('b', 4).at);
        assert.equal(b.screen()[day].b2?.at, done('b', 4).at);
      } else {
        assert.equal(saved().zz, 1);
      }
    }
    assert.equal(returned, 0, `undone completion returned in ${returned}/${rounds} runs`);
  });
}
test('disconnect then receive before retry', t => compare(t, ws, { disconnect: true }));
test('reload before completing again', t => compare(t, ws, { reload: true }));
test('request record', t => compare(t, request));
test('handover record', t => compare(t, handover));
test('FF weekly record through its storage shim', t => compare(t, ff));
test('calendar state and change subscriber', t => compare(t, cal));

test('undo of an unsent creation preserves a remote creation of the same record', async () => {
  const { a, b, saved } = await fixture(ws);
  b.save(s => { s.extra = { b: 1 }; });
  a.save(s => { s.extra = { a: 1 }; });
  await a.flush();
  b.save(s => { delete s.extra; });
  await b.flush();
  assert.deepEqual(copy(saved().extra), { a: 1 });
  assert.deepEqual(b.screen().extra, { a: 1 });
  assert.deepEqual(copy(await b.coll.historyOf('s:extra', 2)), null);
});

test('undo followed by another edit does not restore a remote deletion', async () => {
  const { a, b, saved } = await fixture(ws);
  b.save(s => ws.b(s, 3));
  a.save(s => { delete s[day]; });
  await a.flush();
  b.save(ws.undo);
  b.save(s => { s.unrelated = 1; });
  await b.flush();
  assert.equal(saved()[day], undefined);
  assert.equal(b.screen()[day], undefined);
  assert.equal(saved().unrelated, 1);
});

async function timed(delay, undoAt, reversed) {
  const { a, b, cloud, saved } = await fixture(ws);
  const indexId = b.store.id('i', b.coll.name);
  b.coll.unsub();
  b.save(s => ws.b(s, 3));
  a.save(ws.a);
  await a.flush();
  const first = copy(cloud.docs[indexId]);
  a.save(s => { s[day].other = done('other', 5); });
  await a.flush();
  const second = copy(cloud.docs[indexId]);
  const queue = [
    [delay, () => b.coll._onIndex(reversed ? second : first)],
    [delay + 20, () => b.coll._onIndex(reversed ? first : second)],
    [undoAt, () => b.save(ws.undo)],
    [undoAt + 30, () => b.save(s => ws.b(s, 4))]
  ];
  // B's send queue is held throughout, as in s63. Times order the events without wall-clock sleeps.
  for (const [, action] of queue.sort((a, b) => a[0] - b[0])) await action();
  await b.flush();
  return {
    lost: Number(!ws.hasA(saved())),
    secondLost: Number(!saved()[day].other),
    inputLost: Number(!ws.hasB(saved()))
  };
}

for (const delay of [100, 500, 1000, 3000, 8000]) {
  test('held send, receive delay ' + delay + 'ms, both index orders', async t => {
    const totals = { ordered: 0, reversed: 0, secondLost: 0, inputLost: 0, roundsPerOrder: 6 };
    for (const undoAt of [50, 250, 750, 1500, 4000, 9000]) {
      for (const reversed of [false, true]) {
        const result = await timed(delay, undoAt, reversed);
        totals[reversed ? 'reversed' : 'ordered'] += result.lost;
        totals.secondLost += result.secondLost;
        totals.inputLost += result.inputLost;
      }
    }
    t.diagnostic(JSON.stringify(totals));
    assert.equal(totals.ordered + totals.reversed + totals.secondLost, 0);
    assert.equal(totals.inputLost, 0);
  });
}

for (const [kind, mode] of [['add', 'sameTick'], ['add', 'after'], ['del', 'sameTick']]) {
  test(`s72 ${kind}.${mode}: undo a received whole-record change with no reply`, async t => {
    const rounds = 4;
    let returned = 0;
    for (let i = 0; i < rounds; i++) {
      const shape = { ...ws, seed: { ...ws.seed, kcImg_e: 'AAA' } };
      const { a, b, saved } = await fixture(shape);
      const adding = kind === 'add';
      const field = adding ? 'kcImg_n' : 'kcImg_e';
      const txn = b.be.txn;
      b.be.txn = async (...args) => {
        await txn.apply(b.be, args);
        throw Object.assign(new Error('offline'), { offline: true });
      };
      b.save(s => { if (adding) s[field] = 'NNN'; else delete s[field]; });
      await b.flush();
      assert.equal(b.store.offline, true);
      assert.equal(saved()[field], adding ? 'NNN' : undefined);
      const record = b.coll.recs['s:' + field];
      assert.ok(record && (adding ? !record.del : record.del && record.rev > 1));
      assert.ok(b.store.outbox.some(op => op.rec === 's:' + field && !op.inflight));

      b.be.txn = txn;
      b.save(s => { if (adding) delete s[field]; else s[field] = 'AAA'; });
      if (mode === 'sameTick') b.save(s => { s.zz = 1; });
      await b.flush();
      if (mode === 'after') {
        b.save(s => { s.zz = 2; });
        await b.flush();
      }
      const expected = adding ? undefined : 'AAA';
      if ([saved(), a.screen(), b.screen()].some(s => s[field] !== expected)) returned++;
      assert.equal(saved().zz, mode === 'after' ? 2 : 1);
    }
    t.diagnostic(`returned ${returned}/${rounds}`);
    assert.equal(returned, 0);
  });
}
