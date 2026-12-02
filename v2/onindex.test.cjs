const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const read = name => readFileSync(path.join(__dirname, name), 'utf8');
const core = process.env.ONINDEX_BASE
  ? execFileSync('git', ['show', (process.env.ONINDEX_BASE === '1' ? '80f4aaa' : process.env.ONINDEX_BASE) + ':v2/core.js'], { cwd: __dirname, encoding: 'utf8' })
  : read('core.js');
const calendar = [...read('cal/index.html').matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const specs = ['wsspec.js', 'ffspec.js'].map(read);
const shims = { ws: read('wsshim.js'), ff: read('ffshim.js') };
const tick = () => new Promise(resolve => setImmediate(resolve));
const J = JSON.stringify;
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
};

function events() {
  const target = new EventTarget();
  return {
    addEventListener: target.addEventListener.bind(target),
    dispatchEvent: target.dispatchEvent.bind(target)
  };
}

function runtime(source = core) {
  const nodes = new Map();
  const timers = new Map();
  let timerId = 0;
  const storage = { length: 0, getItem: () => null, setItem() {} };
  const element = () => ({
    textContent: '', style: {}, classList: {}, addEventListener() {},
    insertBefore(node) { nodes.set(node.id, node); },
    remove() { nodes.delete(this.id); }
  });
  const document = {
    ...events(), hidden: false, readyState: 'complete',
    querySelector: () => element(),
    getElementById(id) {
      if (id === 'v2-wait') return nodes.get(id) || null;
      if (!nodes.has(id)) nodes.set(id, element());
      return nodes.get(id);
    },
    body: { appendChild() {} }, createElement: element
  };
  const env = vm.createContext({
    ...events(), document, localStorage: storage, location: { search: '?mem=1&wait=1' },
    navigator: { onLine: true }, URLSearchParams, console,
    StorageEvent: class extends Event {
      constructor(type, data) { super(type); this.key = data.key; }
    },
    setTimeout(fn, ms) { timers.set(++timerId, { fn, ms }); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  env.window = env;
  const run = source => vm.runInContext(source, env);
  run(source);
  specs.forEach(run);
  return {
    env, run,
    timers(ms) {
      for (const [id, timer] of [...timers]) {
        if (timer.ms === ms && timers.delete(id)) timer.fn();
      }
    }
  };
}

const event = id => ({ id, date: '2026-12-03', title: id, time: '', cat: 'plan', note: '' });
const variants = {
  ws: { state: { local: 0 }, remote: { 's:wsRequest_cycle_a': '[]', 's:amLog_test': '{}' },
    edit: (s, n) => { s.local = n; }, key: 'ws_v1_store_s' },
  ff: { state: { local: 0 }, remote: { 's:remoteA': '[]', 's:remoteB': '{}' },
    edit: (s, n) => { s.local = n; }, key: 'ffv6_store_s' },
  cal: { state: { events: [event('local')] },
    remote: { 'e:a': J({ o: 1024, v: event('a') }), 'e:b': J({ o: 2048, v: event('b') }) } }
};

async function rig(type, { cached = false, cold = false, waitForSync = false, source = core } = {}) {
  const { env, run, timers } = runtime(source);
  const { V2 } = env;
  const variant = variants[type];
  const cloud = new V2.MemoryCloud();
  const be = cloud.device();
  const kv = new V2.MemKV();
  const store = new V2.Store({ backend: be, kv, space: 'TEST', device: 'B', snapshot: false });
  const name = type + '~s';
  const id = (kind, key) => store.id(kind, name, key);
  const initial = V2.SPECS[type].split(variant.state, {});
  const doc = (key, d, rev = 1) => { cloud.docs[id('r', key)] = { rev, d }; };
  const index = (seq, records) => ({ seq, recs: Object.fromEntries(records.map(k => [k, cloud.docs[id('r', k)].rev])) });
  Object.entries(initial).forEach(([key, d]) => doc(key, d));
  const base = index(1, Object.keys(initial));
  cloud.docs[id('i')] = base;
  if (cached) await kv.set('c:' + name, {
    synced: true,
    recs: Object.fromEntries(Object.keys(initial).map(k => [k, cloud.docs[id('r', k)]]))
  });
  let screen, notices = 0;
  if (waitForSync) {
    env.location.search = '';
    env.parent = { V2APP: {
      store: () => store, stores: () => [{ id: 's' }], storeId: () => 's',
      openStore: () => store.open(name, type)
    } };
  }
  if (type !== 'cal') {
    if (!waitForSync) run(shims[type]);
    env.__v2boot = async () => {};
    env.addEventListener('storage', e => {
      if (e.key === variant.key) {
        notices++;
        screen = JSON.parse(run('localStorage').getItem(variant.key));
      }
    });
  }
  const boot = async () => {
    let ready;
    if (type === 'cal') {
      env.location.search = '?embedded=1';
      env.parent = { V2APP: { storeId: () => 's', open: () => store.open(name, type) } };
      ready = run(calendar);
    } else if (!waitForSync) {
      ready = env.__v2go({ store, stores: [{ id: 's' }], current: 's' });
    } else {
      run(shims[type]);
    }
    await tick();
    timers(0);
    if (cached) timers(300);
    await ready;
    if (!waitForSync) assert.equal(env.__v2ready, true);
    if (type !== 'cal') screen = JSON.parse(run('localStorage').getItem(variant.key));
    return store.colls[name];
  };
  const save = n => {
    if (type === 'cal') run(`S.events[0].title = '${n}'; saveS();`);
    else {
      variant.edit(screen, n);
      run('localStorage').setItem(variant.key, J(screen));
    }
  };
  const seed = (records = variant.remote, seq = 2) => {
    const keys = Object.keys(records);
    keys.forEach(k => doc(k, records[k]));
    const idx = index(seq, Object.keys(initial).concat(keys));
    cloud.docs[id('i')] = idx;
    return idx;
  };
  const c = cold ? null : await boot();
  return { env, run, timers, cloud, store, be, c, name, id, doc, seed, boot, save,
    disk: key => cloud.docs[id('r', key)],
    remote: Object.keys(variant.remote), notices: () => notices };
}

for (const type of Object.keys(variants)) {
  for (const scenario of ['together', 'staggered', 'failed', 'cached open', 'three devices']) {
    test(`${type}: ${scenario}`, async () => {
      const starting = scenario === 'cached open';
      const r = await rig(type, { cached: starting, cold: starting });
      const [a, b] = r.remote;
      const three = scenario === 'three devices';
      const idx = three ? null : r.seed();
      if (scenario === 'failed') r.store.snapshot = true;
      const get = r.be.get.bind(r.be), gate = deferred();
      let held = true, attempts = 0;
      r.be.get = async id => {
        if (id === r.id('r', b)) {
          attempts++;
          if (held) await gate.promise;
        }
        return get(id);
      };
      const c = starting ? await r.boot() : r.c;
      const incoming = starting || three ? null : c._onIndex(idx);
      if (three) {
        const device = label => new r.env.V2.Store({ backend: r.cloud.device(), space: 'TEST', device: label, snapshot: false });
        const sender = device('A'), third = device('C');
        const open = Promise.all([sender.open(r.name, type), third.open(r.name, type)]);
        await tick();
        r.timers(0);
        const [source, observer] = await open;
        source.setRecs(variants[type].remote);
        await sender.flush();
        r.timers(0);
        await tick();
        assert.equal(observer.idxSeq, 2);
      }
      if (scenario !== 'together') {
        await tick();
        if (scenario === 'failed') {
          gate.reject(Object.assign(new Error('offline'), { offline: true }));
          await incoming;
          assert.equal(c.idxSeq, 1);
          assert.ok(c.view()[a], 'successful record is published when the other read fails');
          const day = r.env.V2.dayStr();
          assert.equal(r.cloud.docs[r.id('s', day)], undefined, 'daily snapshot waits for the missing record');
          r.timers(1000);
          await tick();
          assert.equal(attempts, 1);
          held = false;
          await c._onIndex(idx);
          assert.equal(attempts, 2);
          assert.equal(c.idxSeq, 2);
          const snapshot = await c.readSnapshot(day);
          assert.ok(snapshot[a] && snapshot[b]);
        } else {
          r.save(1);
          const partial = c.view()[a];
          r.save(2);
          await r.store.flush();
          assert.deepEqual({ partial, deleted: !!r.disk(a).del }, { partial: undefined, deleted: false });
        }
      }
      gate.resolve();
      await incoming;
      await tick();
      assert.ok(c.view()[a] && c.view()[b]);
      if (scenario === 'together' && type !== 'cal') assert.equal(r.notices(), 1);
    });
  }

  for (const scenario of ['flush overtakes read', 'newer index overtakes an older result']) {
    test(`${type}: ${scenario}`, async () => {
      const r = await rig(type);
      const [a, b] = r.remote, idx = r.seed(), get = r.be.get.bind(r.be);
      const gate = deferred(), old = { ...r.cloud.docs[r.id('r', a)] };
      let first = true;
      r.be.get = id => {
        if (id === r.id('r', a) && first) {
          first = false;
          return gate.promise.then(() => old);
        }
        return get(id);
      };
      const incoming = r.c._onIndex(idx);
      let newer;
      const next = old.d.replace(type === 'cal' ? '"title":"a"' : '[', type === 'cal' ? '"title":"new"' : '[1');
      if (scenario === 'flush overtakes read') {
        r.c.setRecs({ [a]: next }, { force: true });
        await r.store.flush();
      } else {
        r.doc(a, next, 2);
        newer = r.c._onIndex({ seq: 3, recs: { [a]: 2, [b]: 1 } });
      }
      gate.resolve();
      await Promise.all([incoming, newer]);
      assert.equal(r.c.recs[a].rev, 2);
      assert.equal(r.c.recs[a].d, next);
      if (scenario !== 'flush overtakes read') assert.equal(r.c.idxSeq, 2);
    });
  }
}

for (const scenario of ['null', 'old revision']) {
  test('first open accepts ' + scenario + ' and only the next index rereads it', async () => {
    const r = await rig('ws', { cold: true });
    const [a, b] = r.remote, idx = r.seed();
    if (scenario === 'old revision') idx.recs[b] = 2;
    const get = r.be.get.bind(r.be);
    let reads = 0;
    r.be.get = id => {
      if (id !== r.id('r', b)) return get(id);
      reads++;
      return scenario === 'null' ? Promise.resolve(null) : get(id);
    };
    r.store.snapshot = true;
    const boot = r.boot();
    await tick();
    assert.equal(r.store.colls[r.name].synced, true);
    const c = await boot;
    assert.equal(c.idxSeq, 2);
    assert.equal(c.recs[b]?.rev, scenario === 'null' ? undefined : 1);
    const snapshot = await c.readSnapshot(r.env.V2.dayStr());
    assert.ok(snapshot[a]);
    r.timers(1000);
    r.timers(2000);
    assert.equal(reads, 1);
    await c._onIndex({ ...idx, seq: 3 });
    assert.equal(c.idxSeq, 3);
    assert.equal(reads, 2);
  });
}

test('late flush acknowledgement keeps newer received revision and uses sent base', async () => {
  const r = await rig('ws');
  const [a] = r.remote;
  const txn = r.be.txn.bind(r.be), reply = deferred();
  let base;
  r.be.txn = async (...args) => {
    await txn(...args);
    await reply.promise;
  };
  r.c.setRecs({ [a]: '[1]' });
  const flush = r.store.flush();
  await tick();
  assert.equal(r.disk(a).rev, 1);
  r.c.setRecs({ [a]: '[3]' });
  r.doc(a, '[2]', 2);
  await r.c._onIndex({ seq: 3, recs: { [a]: 2 } });
  r.c.onChange(() => {
    if (!base) base = { rev: r.c.recs[a].rev, next: r.store.outbox[0]?.base };
  });
  reply.resolve();
  await flush;
  assert.equal(base.rev, 2);
  assert.deepEqual(JSON.parse(J(base.next)), { rev: 1, d: '[1]', del: false });
});

test('successful batches read each record once and write nothing', async t => {
  for (const count of [200, 2000]) {
    const r = await rig('ws');
    const recs = {};
    for (let i = 0; i < count; i++) {
      const key = 's:incoming' + i;
      r.doc(key, 'true');
      recs[key] = 1;
    }
    const reads = r.be.reads, writes = r.be.writes;
    const start = performance.now();
    await r.c._onIndex({ seq: 2, recs });
    const ms = performance.now() - start;
    assert.equal(Object.keys(r.c.view()).filter(k => k.startsWith('s:incoming')).length, count);
    assert.equal(r.be.reads - reads, count);
    assert.equal(r.be.writes - writes, 0);
    t.diagnostic(`${count} records: ${ms.toFixed(2)} ms, ${count} reads, 0 writes`);
  }
});


const baseline = execFileSync('git', ['show', '80f4aaa:v2/core.js'], { cwd: __dirname, encoding: 'utf8' });

for (const mode of ['one rejection', 'all rejections', 'one synchronous throw']) {
  test('cold WS open after ' + mode, async () => {
    const r = await rig('ws', { cold: true, waitForSync: true });
    const idx = r.seed();
    const [, b] = r.remote;
    const get = r.be.get.bind(r.be);
    const warnings = [];
    r.env.console = { ...console, warn: (...args) => warnings.push(args) };
    const offline = Object.assign(new Error('offline'), { offline: true });
    const denied = new Error('denied');
    r.be.get = id => {
      if (mode === 'all rejections') return Promise.reject(denied);
      if (id !== r.id('r', b)) return get(id);
      if (mode === 'one synchronous throw') throw denied;
      return Promise.reject(offline);
    };
    await r.boot();
    const c = r.store.colls[r.name];
    assert.equal(c.synced, false);
    assert.equal(c.idxSeq, -1);
    assert.deepEqual(Object.keys(c.recs), []);
    assert.equal(r.env.__v2ready, undefined);
    assert.deepEqual(warnings, mode === 'one rejection' ? [] : [['v2 index', denied]]);
    const reads = r.be.reads;
    r.timers(1000);
    r.timers(2000);
    await tick();
    assert.equal(r.be.reads, reads);
    r.be.get = get;
    await c._onIndex(idx);
    r.timers(500);
    await tick();
    assert.equal(r.env.__v2ready, true);
    assert.equal(c.idxSeq, 2);
    assert.ok(r.remote.every(k => c.view()[k]));
  });
}

test('seq assignment accepts a lower value, zero, and a missing value', async () => {
  for (const source of [baseline, core]) {
    const r = await rig('ws', { source });
    for (const [idx, expected] of [[{ seq: 9 }, 9], [{ seq: 2 }, 2], [{ seq: 0 }, 0],
      [{ seq: 9 }, 9], [{}, 0]]) {
      await r.c._onIndex(idx);
      assert.equal(r.c.idxSeq, expected);
    }
  }
});

test('a read that never returns does not block the next index', async () => {
  for (const source of [baseline, core]) {
    const r = await rig('ws', { source });
    const [a, b] = r.remote;
    const idx = r.seed();
    const get = r.be.get.bind(r.be);
    let readsB = 0, completed = false;
    r.be.get = id => id === r.id('r', b) && ++readsB === 1 ? new Promise(() => {}) : get(id);
    r.c._onIndex(idx).then(() => { completed = true; });
    await tick();
    r.doc(a, '[1]', 2);
    await r.c._onIndex({ seq: 3, recs: { [a]: 2, [b]: 1 } });
    assert.equal(completed, false);
    assert.equal(readsB, 2);
    assert.equal(r.c.idxSeq, 3);
    const screen = JSON.parse(r.run('localStorage').getItem(variants.ws.key));
    assert.equal(J(screen.wsRequest_cycle_a), '[1]');
    assert.equal(J(screen.amLog_test), '{}');
  }
});

async function stream(source, interval, latency) {
  const r = await rig('ws', { source, cold: true, waitForSync: true });
  const get = r.be.get.bind(r.be);
  const queue = [];
  let now = 0, receive;
  r.be.watch = (_id, cb) => { receive = cb; return () => {}; };
  r.be.get = async id => {
    const time = now + latency;
    const record = await get(id);
    await new Promise(resolve => queue.push({ time, run: resolve }));
    return record;
  };
  await r.boot();
  const key = Object.keys(r.env.V2.SPECS.ws.split({ local: 0 }, {}))[0];
  const count = 20;
  for (let seq = 1; seq <= count; seq++) {
    queue.push({ time: (seq - 1) * interval, run: () => {
      r.doc(key, J(seq), seq);
      receive({ seq, recs: { [key]: seq } });
    } });
  }
  const shown = [];
  while (queue.length) {
    queue.sort((a, b) => a.time - b.time);
    const next = queue.shift();
    now = next.time;
    next.run();
    await tick();
    const screen = r.run('localStorage').getItem(variants.ws.key);
    const value = screen && JSON.parse(screen).local;
    if (r.env.__v2ready && value !== shown.at(-1)?.value) shown.push({ value, ms: now });
  }
  assert.deepEqual(shown, Array.from({ length: count }, (_, i) => ({ value: i + 1, ms: i * interval + latency })));
  return { count: shown.length, firstMs: shown[0].ms, reads: r.be.reads, writes: r.be.writes };
}

test('continuous indexes: first WS open and subsequent screen updates', async t => {
  for (const interval of [200, 500, 1000, 3000]) {
    for (const latency of [100, 500, 1000, 3000]) {
      const before = await stream(baseline, interval, latency);
      const after = await stream(core, interval, latency);
      assert.deepEqual(after, before);
      t.diagnostic(J({ interval, latency, before, after }));
    }
  }
});

async function race(source, type, mode, trials) {
  const totals = { lost: 0, overwritten: 0, failed: 0, reads: 0, writes: 0 };
  let seed = 1203;
  const random = max => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor(seed / 0x100000000 * max);
  };
  for (let i = 0; i < trials; i++) {
    const r = await rig(type, { source, cold: mode === 'cached', cached: mode === 'cached' });
    const idx = r.seed();
    const get = r.be.get.bind(r.be);
    const [a, b] = r.remote;
    const originals = r.remote.map(k => r.disk(k).d);
    const gates = r.remote.map(deferred);
    r.be.get = async id => {
      const record = await get(id);
      const which = r.remote.findIndex(k => id === r.id('r', k));
      if (which >= 0) await gates[which].promise;
      return record;
    };
    const reads = r.be.reads, writes = r.be.writes;
    const c = r.c || await r.boot();
    const incoming = r.c ? c._onIndex(idx) : null;
    const first = 1 + random(mode === 'slow' ? 500 : 25);
    const saveAt = first + 1 + random(50);
    const later = saveAt + 2 + random(mode === 'slow' ? 2400 : 100);
    const actions = [
      [first, () => gates[0].resolve()],
      [saveAt, () => r.save(1)],
      [saveAt + 1, () => r.save(2)],
      [later, () => mode === 'reject'
        ? gates[1].reject(Object.assign(new Error('offline'), { offline: true }))
        : gates[1].resolve()]
    ];
    for (const [, run] of actions.sort((x, y) => x[0] - y[0])) {
      run();
      await tick();
    }
    await incoming;
    // A WS/FF shim must actually enqueue and save the local change.
    await r.store.flush();
    const lost = [a, b].filter(k => r.disk(k).del).length;
    const overwritten = [a, b].filter((k, j) => !r.disk(k).del && r.disk(k).d !== originals[j]).length;
    totals.lost += lost;
    totals.overwritten += overwritten;
    totals.failed += Number(lost + overwritten > 0);
    totals.reads += r.be.reads - reads;
    totals.writes += r.be.writes - writes;
    assert.ok(r.be.writes > writes);
  }
  return totals;
}

for (const [type, mode, trials] of [
  ['ws', 'staggered', 1500], ['ws', 'slow', 1500], ['ws', 'reject', 1500],
  ['ws', 'cached', 1500], ['ff', 'staggered', 1], ['cal', 'staggered', 1]
]) {
  test(type + ': two saves, ' + mode + ', ' + trials + ' trials per version', async t => {
    const before = await race(baseline, type, mode, trials);
    const after = await race(core, type, mode, trials);
    t.diagnostic(J({ before, after }));
    assert.equal(before.failed, type === 'cal' ? 0 : trials);
    assert.deepEqual([after.failed, after.lost, after.overwritten], [0, 0, 0]);
    assert.ok(after.reads <= before.reads);
    assert.ok(after.writes <= before.writes);
  });
}



test('overlapping indexes can reread a fast record while its batch is incomplete', async () => {
  const counts = [];
  for (const source of [baseline, core]) {
    const r = await rig('ws', { source });
    const [, b] = r.remote;
    const idx = r.seed();
    const get = r.be.get.bind(r.be);
    const gate = deferred();
    r.be.get = async id => {
      const record = await get(id);
      if (id === r.id('r', b)) await gate.promise;
      return record;
    };
    const reads = r.be.reads, writes = r.be.writes;
    const first = r.c._onIndex(idx);
    await tick();
    const second = r.c._onIndex({ ...idx, seq: 3 });
    await tick();
    gate.resolve();
    await Promise.all([first, second]);
    assert.ok(r.remote.every(k => r.c.view()[k]));
    assert.equal(r.be.writes, writes);
    counts.push(r.be.reads - reads);
  }
  assert.deepEqual(counts, [3, 4]);
});

