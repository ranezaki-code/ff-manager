// 保存の土台（core.js）の「送り残し」の試験　2026-12-30
//   ①送れない間に何回開き直しても、後から押した分が消えない・2重にならない・消した物が戻らない
//   ②開いていない／送れない入れ物の送り残しが、ほかの入れ物の保存を止めない
// 作り物の保存先だけを使う（本番にはつながない）。別の core.js で流す時は CORE=<場所>、でたらめな順の数は RUNS=<数>
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const J = JSON.stringify, sleep = ms => new Promise(r => setTimeout(r, ms)), RD = Date;
const scripts = [process.env.CORE ? path.resolve(process.env.CORE) : path.join(__dirname, 'core.js'), path.join(__dirname, 'ffspec.js'), path.join(__dirname, 'wsspec.js')].map(f => new vm.Script(fs.readFileSync(f, 'utf8'), { filename: f }));
const PLAIN = 'V2.defineSpec("box",{split:function(s){return s},join:function(r){return Object.assign({},r)}});';   // 在庫・売場直しの形（鍵ごとの入れ物）

function world() {
  const clock = { off: 0 }, shared = { docs: {}, watchers: [], chain: Promise.resolve() };
  function page() {   // 1つの画面＝別の部品（開き直しと同じ）
    class D extends RD { constructor(...a) { a.length ? super(...a) : super(RD.now() + clock.off); } static now() { return RD.now() + clock.off; } }
    const w = { crypto: globalThis.crypto, TextEncoder, setTimeout, clearTimeout, console: { log() {}, warn() {}, error() {} }, Date: D };
    w.window = w; vm.createContext(w); scripts.forEach(s => s.runInContext(w)); return w;
  }
  function kv() {
    return { m: {}, get(k) { return Promise.resolve(this.m[k] === undefined ? undefined : JSON.parse(J(this.m[k]))); }, set(k, v) { this.m[k] = JSON.parse(J(v)); return Promise.resolve(); },
      del(k) { delete this.m[k]; return Promise.resolve(); }, keys() { return Promise.resolve(Object.keys(this.m).sort()); } };
  }
  async function open(dev, box, colls, { on = true, plain = true } = {}) {
    const w = page(), cloud = new w.V2.MemoryCloud(); if (plain) vm.runInContext(PLAIN, w);
    for (const k of ['docs', 'watchers', 'chain']) Object.defineProperty(cloud, k, { get: () => shared[k], set: v => { shared[k] = v; } });
    const be = cloud.device(); be.online = on;
    const s = new w.V2.Store({ backend: be, space: 'T', device: dev, kv: box, snapshot: false }), c = {};
    for (const [n, spec] of colls) c[n] = await s.open(n, spec);
    await sleep(15);   // 開いた直後の送り（失敗する分も）が終わってから押す＝人の速さ
    return { s, be, c, w };
  }
  const enc = x => encodeURIComponent(x).replace(/~/g, '%7E').replace(/\./g, '%2E');
  const saved = (n, r) => { const d = shared.docs['T~r~' + enc(n) + '~' + enc(r)]; return d && !d.del ? JSON.parse(d.d) : null; };
  return { clock, shared, kv, open, saved };
}
const edit = (c, rec, fn) => { const o = JSON.parse(c.view()[rec]); fn(o); return c.setRecs({ [rec]: J(o) }, {}); };
const close = p => { p.be.setOnline(false); return sleep(3); };

// ---------- ① 開き直し ----------
const SHAPES = [
  ['在庫', 'box~a', 'box', 'e:12', {}, (o, t) => { o[t] = { k: 'open', n: 1 }; }, o => Object.keys(o)],
  ['FF', 'ff~a', 'ff', 'w:2026-12-15', { k: '2026.12.15', v: { ji: {} } }, (o, t) => { o.v.ji[t] = { teika: 1, nebiki: 0, haiki: 0 }; }, o => Object.keys(o.v.ji)],
  ['ワークスケジュール', 'ws~a', 'ws', 'd:2026-12-15', { k: '2026-12-15', v: [] }, (o, t) => { o.v.push({ id: t, done: false }); }, o => o.v.map(x => x.id)],
  ['売場直し', 'uriba~a', 'box', 'z:sake', { t: {} }, (o, t) => { o.t[t] = { by: 'x' }; }, o => Object.keys(o.t)],
  ['後ろに足すだけの記録', 'ws~b', 'ws', 'a:coffee', { k: 'coffee', v: [{ at: 'はじめ' }] }, (o, t) => { o.v.push({ at: t }); }, o => o.v.slice(1).map(x => x.at)]
];
for (const [name, coll, spec, rec, init, add, list] of SHAPES) for (const gap of [5, 130]) test(`${name}：送れないまま1回→開き直して2回→また開き直してつながる（${gap}秒おき）で、3回とも1つずつ残る`, async () => {
  const W = world(), box = W.kv(), L = [[coll, spec]];
  let p = await W.open('A', box, L); p.c[coll].setRecs({ [rec]: J(init) }, {}); await p.s.settle(); p.be.setOnline(false);
  edit(p.c[coll], rec, o => add(o, 'k1')); await close(p); W.clock.off += gap * 1000;
  p = await W.open('A', box, L, { on: false }); edit(p.c[coll], rec, o => add(o, 'k2')); edit(p.c[coll], rec, o => add(o, 'k3')); await close(p); W.clock.off += gap * 1000;
  p = await W.open('A', box, L, { on: false }); assert.deepEqual(list(JSON.parse(p.c[coll].view()[rec])).sort(), ['k1', 'k2', 'k3'], '開き直した画面に出ていない');
  p.be.setOnline(true); await p.s.settle(); assert.deepEqual(list(W.saved(coll, rec)).sort(), ['k1', 'k2', 'k3']);
});

test('カレンダー：開き直した後に別の欄を直しても、元に戻しても、最後の画面のとおりに残る', async () => {
  const W = world(), box = W.kv(), L = [['cal~a', 'cal']]; const set = (p, f) => { const s = p.c['cal~a'].getState(); Object.assign(s.events[0], f); p.c['cal~a'].setState(s); };
  let p = await W.open('A', box, L); p.c['cal~a'].setState({ events: [{ id: '1', title: '元', memo: '' }] }); await p.s.settle(); p.be.setOnline(false);
  set(p, { title: '1回目' }); await close(p); W.clock.off += 5000;
  p = await W.open('A', box, L, { on: false }); set(p, { memo: '2回目' }); await close(p); W.clock.off += 5000;
  p = await W.open('A', box, L, { on: false }); set(p, { title: '元' }); await close(p); W.clock.off += 5000;
  p = await W.open('A', box, L, { on: false }); p.be.setOnline(true); await p.s.settle();
  assert.deepEqual(W.saved('cal~a', 'e:1').v, { id: '1', title: '元', memo: '2回目' });
});

test('前の版が残した控え（同じ変更が2つの控えにあり、中身がちがう）は、あとから入れたほうを使う', async () => {
  for (const names of [['o:a', 'o:b'], ['o:b', 'o:a']]) {
    const W = world(), box = W.kv(); let p = await W.open('A', box, [['box~a', 'box']]); p.c['box~a'].setRecs({ r: J({ n: 0 }) }, {}); await p.s.settle(); await close(p);
    const op = (n, t) => ({ id: 'same', coll: 'box~a', rec: 'r', base: { rev: 1, d: J({ n: 0 }), del: false }, next: J(n), t, why: 'edit', label: '', force: false }), now = Date.now();
    box.m[names[0]] = { ts: now, ops: [op({ n: 0, k1: 1 }, now)] }; box.m[names[1]] = { ts: now + 9, ops: [op({ n: 0, k1: 1, k2: 1 }, now + 9)] };
    p = await W.open('A', box, [['box~a', 'box']]); await p.s.settle(); assert.deepEqual(W.saved('box~a', 'r'), { n: 0, k1: 1, k2: 1 });
  }
});

test('自分の控えに入れられなかった時は、古い控えを片づけない', async () => {
  const W = world(), box = W.kv(); let p = await W.open('A', box, [['box~a', 'box']], { on: false }); p.c['box~a'].setRecs({ r: J({ n: 1 }) }, {}); await close(p); W.clock.off += 200000;
  const kept = () => Object.keys(box.m).filter(k => k.startsWith('o:') && box.m[k].ops.length), before = kept(), set = box.set;
  assert.equal(before.length, 1); box.set = function (k, v) { return k.startsWith('o:') ? Promise.reject(Error('いっぱい')) : set.call(this, k, v); };
  p = await W.open('A', box, [['box~a', 'box']], { on: false }); assert.deepEqual(kept(), before);
});

test('入ったのに返事が届かなかった送信：間にほかの端末が消した物は戻らず、足した記録も2つにならない（送り直し・開き直しの両方）', async () => {
  for (const reopen of [false, true]) {
    const W = world(), box = W.kv(), L = [['ws~a', 'ws']], d = 'd:2026-12-15', a = 'a:x'; let p = await W.open('A', box, L);
    p.c['ws~a'].setRecs({ [d]: J({ k: '2026-12-15', v: [] }), [a]: J({ k: 'x', v: [{ at: 0 }] }) }, {}); await p.s.settle();
    const q = await W.open('B', W.kv(), L), tx = p.be.txn; let n = 0; p.be.txn = function (r, f) { return tx.call(this, r, f).then(() => { n++; const e = Error('返事なし'); e.offline = true; throw e; }); };
    edit(p.c['ws~a'], d, o => o.v.push({ id: 't1' })); edit(p.c['ws~a'], a, o => o.v.push({ at: 1 })); while (!n) await sleep(10); await sleep(30); assert.equal(p.s.outbox.length, 2, '列に残る');
    edit(q.c['ws~a'], d, o => { assert.equal(o.v.length, 1); o.v = []; }); edit(q.c['ws~a'], a, o => o.v.push({ at: 2 })); await q.s.settle();
    if (reopen) { await close(p); W.clock.off += 130000; p = await W.open('A', box, L); } else { edit(p.c['ws~a'], a, o => o.v.push({ at: 3 })); p.be.txn = tx; p.s.flush(); }
    await p.s.settle(); assert.deepEqual(W.saved('ws~a', d).v, []); assert.deepEqual(W.saved('ws~a', a).v.map(x => x.at).sort(), reopen ? [0, 1, 2] : [0, 1, 2, 3]);
  }
});

test('もう送った分の古い控えが残っていても、後で消した物は戻らない（次の日でも）', async () => {
  for (const later of [60000, 86400000]) {
    const W = world(), box = W.kv(), L = [['ws~a', 'ws']], d = 'd:2026-12-15'; let p = await W.open('A', box, L); p.c['ws~a'].setRecs({ [d]: J({ k: '2026-12-15', v: [] }) }, {}); await p.s.settle(); p.be.setOnline(false);
    edit(p.c['ws~a'], d, o => o.v.push({ id: 't1' })); await close(p); W.clock.off += 5000;
    p = await W.open('A', box, L); await p.s.settle(); assert.equal(W.saved('ws~a', d).v.length, 1); edit(p.c['ws~a'], d, o => { o.v = []; }); await p.s.settle(); await close(p); W.clock.off += later;
    p = await W.open('A', box, L); await p.s.settle(); assert.deepEqual(W.saved('ws~a', d).v, []);
  }
});

test('2つのタブ：後から開いたタブが引き取った後に、両方で足しても、全部1つずつ残る', async () => {
  const W = world(), box = W.kv(), L = [['ws~a', 'ws']], a = 'a:x', add = (p, n) => edit(p.c['ws~a'], a, o => o.v.push({ at: n }));
  const A = await W.open('A', box, L); A.c['ws~a'].setRecs({ [a]: J({ k: 'x', v: [{ at: 0 }] }) }, {}); await A.s.settle(); A.be.setOnline(false);
  edit(A.c['ws~a'], a, o => { o.p = 1; }); await sleep(3); const B = await W.open('A', box, L, { on: false });
  add(B, 1); add(A, 2); add(B, 3); await sleep(3); await close(A); await close(B); W.clock.off += 5000;
  const C = await W.open('A', box, L); await C.s.settle(); assert.deepEqual(W.saved('ws~a', a).v.map(x => x.at).sort(), [0, 1, 2, 3]);
});

// ---------- ①の残り3つ（2026-12-31 テスの点検） ----------
test('履歴から戻した中身が保存先ともう同じでも、その後に入れた物は、開き直しで消えない（同じ日・3日後）', async () => {
  for (const later of [5000, 3 * 86400000]) {
    const W = world(), box = W.kv(), L = [['box~a', 'box']]; let p = await W.open('A', box, L), c = p.c['box~a']; c.setRecs({ r: J({ n: 1 }) }, {}); await p.s.settle();
    p.be.setOnline(false); c.setRecs({ r: J({ n: 2 }) }, {}); c.setRecs({ r: J({ n: 1 }) }, { force: true, why: 'restore' }); await close(p); W.clock.off += 60000;   // 送る前に閉じて、2分以内に開き直す
    p = await W.open('A', box, L); await p.s.settle(); const rev = W.shared.docs['T~r~box%7Ea~r'].rev; assert.equal(rev, 1, '同じ中身なら記録は書かない');
    assert.equal((await p.c['box~a'].changes(1)).map(x => x.op).join(), 'add', '履歴の画面には出さない');
    p.c['box~a'].setRecs({ r: J({ n: 1, 後から: 1 }) }, {}); await p.s.settle(); await close(p); W.clock.off += later;
    p = await W.open('A', box, L); await p.s.settle(); assert.deepEqual(W.saved('box~a', 'r'), { n: 1, 後から: 1 });
  }
});

test('進んでいた時計を直した直後の保存：前に入れた記録は続きの時刻、ほかの記録は今の時刻になる', async () => {
  const W = world(), p = await W.open('A', W.kv(), [['box~a', 'box']]), q = await W.open('B', W.kv(), [['box~a', 'box']]), c = p.c['box~a']; c.setRecs({ r1: J({ n: 0 }), r2: J({ n: 0 }), r3: J({ n: 0 }) }, {}); await p.s.settle(); await sleep(20);
  p.be.setOnline(false); W.clock.off = 86400000; c.setRecs({ r1: J({ n: 1 }) }, {}); W.clock.off = 0; c.setRecs({ r2: J({ n: 'A' }), r1: J({ n: 2 }), r3: J({ n: 'A' }) }, {});
  const t = r => p.s.outbox.find(o => o.rec === r).t, now = Date.now(); assert.ok(t('r1') > now + 86000000, '前の入力より後'); assert.ok(t('r2') <= now && t('r3') <= now, 'ほかの記録まで先の時刻になった');
  W.clock.off = 60000; q.c['box~a'].setRecs({ r3: J({ n: 'Bが後' }) }, {}); await q.s.settle(); p.be.setOnline(true); await p.s.settle(); assert.deepEqual([W.saved('box~a', 'r1'), W.saved('box~a', 'r2'), W.saved('box~a', 'r3')], [{ n: 2 }, { n: 'A' }, { n: 'Bが後' }]);
});

test('23:50 に入れて、開き直して、0時を過ぎて送って消した物は、何日あけて開いても戻らない（途中で返事が無くても・前の版の控えの形でも読める）', async () => {
  for (const gap of [1, 2, 3, 7]) for (const noAck of [false, true]) {
    const W = world(), box = W.kv(), L = [['ws~a', 'ws']], d = 'd:x', D = 86400000, n = new Date(), at = new Date(n.getFullYear(), n.getMonth(), n.getDate(), 23, 50).getTime(); W.clock.off = at - n.getTime();
    let p = await W.open('A', box, L); p.c['ws~a'].setRecs({ [d]: J({ v: [] }) }, {}); await p.s.settle(); p.be.setOnline(false);
    edit(p.c['ws~a'], d, o => o.v.push({ id: 't1' })); await close(p); W.clock.off += 60000;
    p = await W.open('A', box, L, { on: false }); W.clock.off += 15 * 60000; const tx = p.be.txn; let hit = 0; if (noAck) p.be.txn = function (r, f) { return tx.call(this, r, f).then(() => { hit++; throw Object.assign(Error('返事なし'), { offline: true }); }); };
    p.be.setOnline(true); if (noAck) { while (!hit) await sleep(5); await close(p); const q = await W.open('B', W.kv(), L); edit(q.c['ws~a'], d, o => { assert.equal(o.v.length, 1); o.v = []; }); await q.s.settle(); await close(q); }
    else { await p.s.settle(); edit(p.c['ws~a'], d, o => { assert.equal(o.v.length, 1); o.v = []; }); await p.s.settle(); await close(p); }
    for (const k in box.m) if (k.startsWith('o:')) assert.ok(Array.isArray(box.m[k].ops) && box.m[k].ops.every(o => o.id && o.coll && !('days' in o)), '控えの形');
    W.clock.off += gap * D; p = await W.open('A', box, L); await p.s.settle(); assert.deepEqual(W.saved('ws~a', d).v, [], gap + '日後' + (noAck ? '・返事なし' : ''));
    await close(p); W.clock.off += 200000; p = await W.open('A', box, L); assert.ok(Object.values(box.m).every(v => !v.days || !Object.keys(v.days).length), '覚えた日は、要らなくなったら片づく');
  }
});

test('送る時の読み書きの回数：ふつうの保存・次の日に送る時は、前と同じ', async () => {
  const W = world(), p = await W.open('A', W.kv(), [['box~a', 'box']]), n = async f => { const a = [p.be.reads, p.be.writes], g = p.be.txn; let r = 0; p.be.txn = function (ids, fn) { r += ids.length; return g.call(this, ids, fn); }; f(); await p.s.settle(); p.be.txn = g; return [r, p.be.writes - a[1]]; };
  p.c['box~a'].setRecs({ r: '1' }, {}); await p.s.settle(); assert.deepEqual(await n(() => p.c['box~a'].setRecs({ r: '2' }, {})), [3, 4]);
  p.be.setOnline(false); p.c['box~a'].setRecs({ r: '3' }, {}); W.clock.off += 86400000; assert.deepEqual(await n(() => p.be.setOnline(true)), [3, 4]);
});

// ---------- ② ほかの入れ物を止めない ----------
test('開いていない入れ物の送り残し：分け方が分かればそのまま送り、分からなければ列に残して、ほかの保存は止めない', async () => {
  const W = world(), box = W.kv(); let p = await W.open('A', box, [['ff~a', 'ff'], ['box~a', 'box'], ['ws~a', 'ws']]);
  p.c['ff~a'].setRecs({ 's:x': J({ a: 1, b: 1 }) }, {}); p.c['box~a'].setRecs({ r: J({ n: 0 }) }, {}); await p.s.settle(); p.be.setOnline(false);
  p.c['box~a'].setRecs({ r: J({ n: 1 }) }, {}); edit(p.c['ff~a'], 's:x', o => { o.a = 2; }); await close(p); W.clock.off += 130000;
  const q = await W.open('B', W.kv(), [['ff~a', 'ff']]); edit(q.c['ff~a'], 's:x', o => { o.b = 9; }); await q.s.settle();
  p = await W.open('A', box, [['ws~a', 'ws']], { plain: false }); p.c['ws~a'].setRecs({ 's:y': '1' }, {}); await sleep(400);
  assert.equal(W.saved('ws~a', 's:y'), 1, 'ワークスケジュールの保存が止まった'); assert.deepEqual(W.saved('ff~a', 's:x'), { a: 2, b: 9 }, 'FF の送り残し');
  assert.deepEqual(W.saved('box~a', 'r'), { n: 0 }); assert.equal(p.s.status().pending, 1, '残っている物は数に出す'); assert.equal(JSON.parse(box.m['c:ff~a'].recs['s:x'].d).a, 2, '端末の控えにも入る');
  await close(p); p = await W.open('A', box, [['box~a', 'box']]); await p.s.settle(); assert.deepEqual(W.saved('box~a', 'r'), { n: 1 });
});

test('1つの入れ物だけ断られても、ほかは送る。知らせは残り、直れば送れる', async () => {
  const W = world(), p = await W.open('A', W.kv(), [['box~a', 'box'], ['ws~a', 'ws']]), tx = p.be.txn; let bad = true;
  p.be.txn = function (r, f) { return bad && /box/.test(r[0]) ? Promise.reject(Object.assign(Error('x'), { code: 'permission-denied' })) : tx.call(this, r, f); };
  p.c['box~a'].setRecs({ r: '1' }, {}); p.c['ws~a'].setRecs({ 's:y': '2' }, {}); await sleep(300);
  assert.equal(W.saved('ws~a', 's:y'), 2); assert.equal(W.saved('box~a', 'r'), null); assert.equal(p.s.status().state, 'err'); assert.equal(p.s.outbox.length, 1);
  bad = false; await p.s.settle(); assert.equal(W.saved('box~a', 'r'), 1); assert.equal(p.s.status().state, 'ok');
});

// ---------- でたらめな順 ----------
test('2〜3台のでたらめな順（開き直し・電波切れ・返事なし・2分の前後）：消え・2重・戻りが0', async () => {
  const RUNS = +(process.env.RUNS || 80), COLLS = SHAPES.map(s => [s[1], s[2]]), bad = [];
  async function run(seed) {
    let r = seed * 48271 % 2147483647; const rnd = n => (r = r * 48271 % 2147483647) % n, W = world(), D = [], T = {}; let n = 0;
    const load = async (d, all) => {
      const L = COLLS.filter(() => all || rnd(3)); d.p = await W.open(d.n, d.box, L.length ? L : COLLS, { on: d.on }); const s = d.p.s, tx = d.p.be.txn;
      d.p.be.txn = async function (a, f) { const o = await tx.call(this, a, f); if (!all && rnd(100) < 15) { setTimeout(() => { if (d.p.s === s) s.flush(); }, 20); throw Object.assign(Error('返事なし'), { offline: true }); } return o; };
    };
    for (let k = 0; k < 2 + seed % 2; k++) { const d = { n: 'D' + k, box: W.kv(), on: true }; D.push(d); await load(d, true); }
    for (const [, c, , rec, init] of SHAPES) D[0].p.c[c].setRecs({ [rec]: J(init) }, {}); await D[0].p.s.settle(); await sleep(20);
    for (let k = 0; k < 40; k++) {
      W.clock.off += 1500 + rnd(4000); const d = D[rnd(D.length)], q = rnd(20);
      if (q < 12) {
        const [, c, , rec, , add, list] = SHAPES[rnd(5)], v = d.p.c[c] && d.p.c[c].view()[rec]; if (!v) continue; const L = list(JSON.parse(v)), key = c + '|';
        if (c === 'ws~a' && L.length && !rnd(3)) { const t = L[rnd(L.length)]; edit(d.p.c[c], rec, o => { o.v = o.v.filter(x => x.id !== t); }); T[key + t] = 0; } else { const t = 't' + (++n); edit(d.p.c[c], rec, o => add(o, t)); T[key + t] = 1; }
      }
      else if (q < 15) { d.on = !d.on; d.p.be.setOnline(d.on); }
      else if (q < 18) { await close(d.p); if (rnd(2)) W.clock.off += 130000; await load(d); }
      else await sleep(rnd(100));
    }
    for (const d of D) { await close(d.p); W.clock.off += 130000; d.on = true; await load(d, true); }
    for (let k = 0; k < 3; k++) { for (const d of D) await d.p.s.settle(); await sleep(20); }
    for (const [, c, , rec, , , list] of SHAPES) { const L = list(W.saved(c, rec)); for (const k in T) if (k.startsWith(c + '|')) { const m = L.filter(x => x === k.slice(c.length + 1)).length; if (m !== T[k]) bad.push(`種${seed} ${k} ${m}こ（正しくは${T[k]}）`); } }
  }
  let next = 1; await Promise.all(Array.from({ length: 12 }, async () => { while (next <= RUNS) await run(next++); }));
  assert.deepEqual(bad, []);
});
