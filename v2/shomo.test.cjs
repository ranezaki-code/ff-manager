// 消耗品と定番（開けた・届いた・数え直し・発注・費用）の試験（2026-12-30）。データは全部作り物。ネットにはつながない。
//   node v2/shomo.test.cjs            計算と保存（メモリの中の保存先・複数台）→ 本物の Chrome で画面（3台）
//   node v2/shomo.test.cjs --core     画面を除く（数秒）
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), http = require('node:http'), cp = require('node:child_process'), vm = require('node:vm');
const root = path.resolve(__dirname, '..'), DAY = 864e5, sleep = ms => new Promise(r => setTimeout(r, ms));
let ng = 0, count = 0; const check = (name, ok, d) => { count++; if (!ok) ng++; console.log((ok ? '○ ' : '× ') + name + (ok ? '' : '　' + JSON.stringify(d))); };

const w = { crypto: globalThis.crypto, TextEncoder, setTimeout, clearTimeout, console }; w.window = w; vm.createContext(w);
for (const f of ['core.js', 'shomospec.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), w, { filename: f });
const { V2, Shomo: M } = w;
// 台帳（作り物）：7分類＋定番4つ、値段なし・電話・端末の印・1個単位・人が決める品を1つずつ以上
const ITEMS = M.CATS.flatMap((n, k) => [1, 2, 3].map(j => ({ id: 'x' + k + j, code: '9' + String(k).padStart(2, '0') + '00' + j, name: '試し ' + n + ' その' + j, price: 100 * (k + 1) + j, cat: k, min: 1, add: 1, max: 10, desc: '説明', ph: 'h', lead: 'D+2', ...(k >= M.TB && { t: 1, jan: '4900000000009', cut: '12:00', seen: '2026-12-30', use: '○', can: 1 }) })));
const it = i => ITEMS.find(c => c.id === i);
it('x02').price = 0; it('x02').name = 'とても 長い 名前の 試し用の 品で 折り返しが 三行 くらいに なる 物 １２３４';
Object.assign(it('x03'), { tel: '試しの電話先', pnote: '税別。送料は別', code: '', min: undefined, max: undefined }); it('x12').end = 1; it('x13').note = '読めない所がある';
Object.assign(it('x101'), { cut: '10:00', mode: 'man', nyu: '0-003', min: 6, add: 6, max: 30 }); Object.assign(it('x102'), { cut: '10:00', nyu: '0-015' }); Object.assign(it('x103'), { pc: 1, min: 10, add: 10, max: 30 });
Object.assign(it('x91'), { cut: '0:00' }); Object.assign(it('x81'), { name: '同じ名前のまん', use: '×', can: 0 }); it('x82').name = '同じ名前のまん'; for (const c of ITEMS) if (c.t) c.ph = '';
const PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const FILE = { v: 'v1', items: ITEMS, photos: Object.fromEntries(ITEMS.filter(c => c.ph).map(c => [c.id, PX])) };

const dev = (cloud, n, kv, backend) => { const be = backend || cloud.device(), s = new V2.Store({ backend: be, space: 'T', device: n, kv: kv || new V2.MemKV(), snapshot: false }); return { s, be, kv: s.kv }; };
async function mk(cloud, n, sid = 'a', kv) { const d = dev(cloud, n, kv); d.sid = sid; d.ym = M.dayOf(Date.now()).slice(0, 7); await d.s.open(M.coll(sid), 'shomo'); await d.s.open(M.coll(sid, d.ym), 'shomo'); return d; }
const fold = (d, sid = d.sid) => M.fold(Object.keys(d.s.colls).filter(k => k.startsWith('shomo~' + sid + '~')).flatMap(k => M.eventsOf(d.s.colls[k])));
const put = (d, e) => M.put(d.s, d.sid, e, fold(d).maxS), left = (d, i) => M.state(fold(d), i).stock;
const all = async (...D) => { for (let k = 0; k < 3; k++) { for (const d of D) if (d.be.online) await d.s.settle(20000); await sleep(60); } };

async function core() {
  { // 同時に押す
    const c = new V2.MemoryCloud(), D = await Promise.all(['A', 'B', 'C'].map(n => mk(c, n)));
    put(D[0], { k: 'count', i: 'x11', v: 100 }); await all(...D);
    for (let n = 0; n < 20; n++) { D.forEach(d => put(d, { k: 'open', i: 'x11', n: 1 })); if (n % 5 === 0) await sleep(20); }
    await all(...D); check('3台が同時に20回ずつ押すと、60回ぜんぶ残り、3台とも同じ数', D.every(d => left(d, 'x11') === 40 && M.state(fold(d), 'x11').opens.length === 60), D.map(d => left(d, 'x11')));
    const X = await mk(c, 'あとから'); check('後から初めて開いた端末も、同じ数', left(X, 'x11') === 40, left(X, 'x11'));
    // 電波切れ
    D[0].be.setOnline(false); D[1].be.setOnline(false);
    for (let n = 0; n < 5; n++) { put(D[0], { k: 'open', i: 'x11', n: 1 }); put(D[1], { k: 'open', i: 'x11', n: 1 }); } put(D[2], { k: 'open', i: 'x11', n: 1 });
    await sleep(300); check('電波が無い間も、その端末の画面では、すぐ減る', left(D[0], 'x11') === 35 && left(D[2], 'x11') === 39, [left(D[0], 'x11'), left(D[2], 'x11')]);
    D[1].be.setOnline(true); await sleep(100); D[0].be.setOnline(true); await all(...D); check('つながると、切れていた2台の10回と、つながっていた1回が、全部1回ずつ入る', D.every(d => left(d, 'x11') === 29), D.map(d => left(d, 'x11')));
    // もどす
    const e = put(D[0], { k: 'open', i: 'x11', n: 1 }); await all(...D); put(D[1], { k: 'undo', i: 'x11', r: e.id }); put(D[2], { k: 'undo', i: 'x11', r: e.id }); await all(...D);
    check('同じ1回を2台が同時にもどしても、もどるのは1回', D.every(d => left(d, 'x11') === 29), D.map(d => left(d, 'x11')));
    // 発注と届いた
    const o = put(D[0], { k: 'order', i: 'x11', n: 2, p: 201, c: 1 }); await all(...D); check('発注すると「届くのを待つ」に入る', D.every(d => M.state(fold(d), 'x11').wait.length === 1));
    put(D[1], { k: 'arrive', i: 'x11', r: o.id, n: 20 }); put(D[2], { k: 'arrive', i: 'x11', r: o.id, n: 20 }); await all(...D);
    check('同じ発注の「届いた」を2台が同時に押しても、足すのは1回', D.every(d => left(d, 'x11') === 49 && !M.state(fold(d), 'x11').wait.length), D.map(d => left(d, 'x11')));
    const n0 = Object.keys(c.docs).length; await D[0].s.flush(); check('送り終わった後に、もう一度送っても何も増えない', Object.keys(c.docs).length === n0);
  }
  { // 数え直し
    const c = new V2.MemoryCloud(), A = await mk(c, 'A'), B = await mk(c, 'B'); put(A, { k: 'count', i: 'x11', v: 10 }); await all(A, B);
    B.be.setOnline(false); await sleep(5); put(B, { k: 'open', i: 'x11', n: 1 }); await sleep(20); put(A, { k: 'count', i: 'x11', v: 9 }); await all(A); B.be.setOnline(true); await all(A, B);
    check('数え直しの前に開けた分が後から届いても、2重に引かない（棚で数えた数に入っている）', left(A, 'x11') === 9 && left(B, 'x11') === 9, [left(A, 'x11'), left(B, 'x11')]);
    put(A, { k: 'open', i: 'x11', n: 1 }); put(A, { k: 'count', i: 'x11', v: 5 }); await all(A, B); const g = M.state(fold(B), 'x11').gaps.at(-1);
    check('数え直すと、画面とのずれ（押し忘れの数）が残る', left(B, 'x11') === 5 && g.d === -3, g);
    put(B, { k: 'count', i: 'x11', v: 12 }); await all(A, B); check('棚のほうが多い時も、数えた数になる', left(A, 'x11') === 12, left(A, 'x11'));
    const F = Date.now() + 30 * DAY, r = M.put(A.s, 'a', { k: 'count', i: 'x12', v: 7 }, F); await all(A, B); const s = put(B, { k: 'open', i: 'x12', n: 1 });
    check('時計が30日進んだ端末が数え直した後でも、ほかの端末の「開けた」が消えない', r.s > F && s.s > r.s && left(B, 'x12') === 6, [r.s, s.s, left(B, 'x12')]);
  }
  { // 月の入れ物：開き終わる前に見ても古い中身を使い回さない・新しい記録の後に前の月へ足したら印が 2
    const c = new V2.MemoryCloud(), kv = new V2.MemKV(), t = (m, d) => new Date(2026, m - 1, d, 12).getTime(), A = dev(c, 'A', kv); A.sid = 'a'; put(A, { k: 'count', i: 'x11', v: 9, t: t(12, 31) }); await all(A); await sleep(50);
    const A2 = dev(c, 'A', kv), k = M.open(A2.s, 'a', '2026-12'); const before = M.eventsOf(k).length; await k.ready; check('開き終わる前に一度見ても、開いた後は端末の控えの分が見える', before === 0 && M.eventsOf(k).length === 1, [before, M.eventsOf(k).length]);
    const F = M.fold(M.eventsOf(k)); M.put(A2.s, 'a', { k: 'open', i: 'x11', n: 1, t: t(12, 31) }, F.maxS); const m1 = A2.s.colls['shomo~a'].getState()['m:2026-12']; M.put(A2.s, 'a', { k: 'open', i: 'x11', n: 1, t: t(8, 1) }, F.maxS); const g = A2.s.colls['shomo~a'].getState();
    check('時計が遅れた端末が前の月に足すと、その月に「いつも開く」印が付く', m1 === 1 && g['m:2026-08'] === 2 && g['m:2026-12'] === 1, g);
  }
  { // 閉じて開き直す（送る前に閉じた）
    const c = new V2.MemoryCloud(), kv = new V2.MemKV(), A = await mk(c, 'A', 'a', kv); A.be.setOnline(false); put(A, { k: 'count', i: 'x11', v: 3 }); put(A, { k: 'open', i: 'x11', n: 1 }); await sleep(250);
    const A2 = dev(c, 'A', kv); await A2.s.open('meta', 'meta'); const q = [...new Set(A2.s.outbox.map(o => o.coll))].filter(n => /^shomo~/.test(n)); for (const n of q) await A2.s.open(n, 'shomo'); await all(A2);
    const B = await mk(c, 'B'); check('送る前に閉じても、次に開いた時に入口が送る', q.length <= 2 && !A2.s.outbox.length && left(B, 'x11') === 2, [q, left(B, 'x11')]);
    await A2.s.settle(5000); check('送り残しが無くなり、ほかの画面の保存を止めない', A2.s.outbox.length === 0);
  }
  { // 店の切りかえ
    const c = new V2.MemoryCloud(), A = await mk(c, 'A', 'a'), B = await mk(c, 'A', 'b'); put(A, { k: 'count', i: 'x11', v: 3 }); put(B, { k: 'count', i: 'x11', v: 8 }); M.setConf(A.s, 'a', 'i:x11', { use: true, line: 2 }); await all(A, B);
    check('2つの店の数と設定は混ざらない', left(A, 'x11') === 3 && left(B, 'x11') === 8 && !B.s.colls['shomo~b'].getState()['i:x11']);
    const A2 = await mk(c, 'A2', 'a'); M.setConf(A.s, 'a', 'i:x11', { line: 4 }); M.setConf(A2.s, 'a', 'i:x11', { place: '裏' }); await all(A, A2); const g = A.s.colls['shomo~a'].getState()['i:x11'];
    check('同じ品の別の欄を2台が同時に直しても、両方残る', g.line === 4 && g.place === '裏' && g.use === true, g);
  }
  { // 発注に出す決まり
    const st = (stock, x) => ({ stock, recount: false, wait: [], ...x }), u = { use: true, line: 2 }, c = it('x11');
    check('発注ラインまで減ると出る・上なら出ない・待っている物と数えていない物と空の欄は出ない', M.need(u, st(2), c) && !M.need(u, st(3), c) && !M.need(u, st(1, { wait: [1] }), c) && !M.need(u, st(null), c) && !M.need(u, st(1, { recount: true }), c) && !M.need({ use: true }, st(0), c) && !M.need({ line: 2 }, st(0), c));
    check('人が決める品は、残りが0でも出ない。品ごとに切りかえられる（入荷許容の日数では決めない）', !M.need(u, st(0), it('x101')) && M.need({ ...u, mode: 'auto' }, st(0), it('x101')) && M.need(u, st(0), it('x102')) && !M.need({ ...u, mode: 'man' }, st(0), it('x102')) && M.modeOf({}, { nyu: '0-002' }) === 'auto' && M.keep(it('x101')) === 3);
    const F = M.fold([{ id: '1', k: 'count', i: 'z', v: 40, t: 1, s: 1 }, { id: '2', k: 'open', i: 'z', n: null, t: 2, s: 2 }]);
    check('1個単位の品は、減る数を入れるまで決めない。押すと「残りが分からない」になる', M.decOf({}, it('x103')) === null && M.decOf({ dec: 10 }, it('x103')) === 10 && M.decOf({}, c) === 1 && !M.known(F.items.z) && F.items.z.opens.length === 1);
    const G = M.fold([{ id: '1', k: 'count', i: 'z', v: 40, t: 1, s: 1 }, { id: '2', k: 'count', i: 'z', v: 30, o: 1, t: 2, s: 2 }]), U = M.fold([{ id: '1', k: 'count', i: 'z', v: 40, t: 1, s: 1 }, { id: '2', k: 'count', i: 'z', v: 30, o: 1, t: 2, s: 2 }, { id: '3', k: 'undo', i: 'z', r: '2', t: 3, s: 3 }]);
    check('「開けた」と一緒に入れた棚の数：残りはその数、開けた1回に数え、押し忘れのずれには数えない。もどすと、数も回数も元に戻る', G.items.z.stock === 30 && G.items.z.opens.length === 1 && !G.items.z.gaps.length && U.items.z.stock === 40 && !U.items.z.opens.length, [G.items.z, U.items.z]);
    const at = (h, m) => new Date(2026, 11, 30, h, m).getTime(), k = (i, h, m) => M.cut(it(i), at(h, m));
    check('締時刻：近い順（10:00→12:00→無い→過ぎた）。0:00 は時刻として使わない', k('x102', 9, 30).left === 30 && k('x92', 9, 30).left === 150 && k('x102', 10, 0).k === 'past' && k('x91', 9, 0).k === 'check' && k('x11', 9, 0).k === 'none' && k('x102', 9, 0).o < k('x92', 9, 0).o && k('x92', 9, 0).o < k('x11', 9, 0).o && k('x11', 11, 0).o < k('x102', 11, 0).o);
  }
  { // 費用
    const t = (y, m, d, h = 12) => new Date(y, m - 1, d, h).getTime(), O = [[t(2026, 11, 30), 1], [t(2026, 12, 1, 0), 2], [t(2026, 12, 28, 23), 4], [t(2026, 12, 29), 8], [t(2026, 12, 31, 23), 16], [t(2027, 1, 1, 0), 32], [t(2027, 1, 4, 23), 64], [t(2027, 1, 5, 0), 128]].map(([x, n], i) => ({ id: 'o' + i, k: 'order', i: 'x11', c: 1, n, p: 10.4, t: x, s: i + 1 }));
    O.push({ id: 'n', k: 'order', i: 'x02', c: 0, n: 3, p: null, t: t(2026, 12, 10), s: 99 }, { id: 'z', k: 'order', i: 'x11', c: 1, n: 1000, p: 10, t: t(2026, 12, 10), s: 100 }, { id: 'u', k: 'undo', i: 'x11', r: 'z', t: t(2026, 12, 10), s: 101 });
    const L = M.orders(M.fold(O)), y = (a, b) => M.sum(M.between(L, a, b)), m12 = y('2026-12-01', '2026-12-31'), W = M.weeks('2026-12');
    check('月の費用：月の始めと終わりの日で分かれる・取り消した発注は入らない・値段なしは0円にせず件数で出す', m12.yen === 21 + 42 + 83 + 166 && m12.none === 1 && m12.n === 5 && M.priceOf(it('x02')) === null && M.priceOf(it('x11')) === 201, m12);
    check('週は火曜〜月曜。月をまたぐ週は、月の中の分と、週ぜんぶの両方が出る', W.length === 5 && W[4].a === '2026-12-29' && W[4].b === '2026-12-31' && W[4].end === '2027-01-04' && W[4].cross && !W[0].cross && y(W[4].a, W[4].b).yen === 249 && y(W[4].start, W[4].end).yen === 249 + 333 + 666, [W[4], y(W[4].start, W[4].end)]);
    check('週の足し算＝月の数（1年ぶん）', Array.from({ length: 14 }, (_, i) => M.addMonth('2026-11', i)).every(q => { const V = M.weeks(q); return V[0].a === q + '-01' && V.at(-1).b === M.lastDay(q) && V.reduce((a, x) => a + M.daysBetween(x.a, x.b) + 1, 0) === +M.lastDay(q).slice(8) && V.every(x => new Date(x.start + 'T00:00:00Z').getUTCDay() === 2); }));
    check('週の計画は、月の計画を日数で割った分。計画が空なら出さない', M.planPart(310000, '2026-12', '2026-12-29', '2026-12-31') === 30000 && M.planPart(undefined, '2026-12', '2026-12-01', '2026-12-07') === null);
  }
  { // 押し忘れの見張り
    const op = D => D.map((d, i) => ({ id: 'e' + i, k: 'open', i: 'q', n: 1, t: Date.parse(d + 'T12:00:00'), s: i + 1 })), q = (D, t) => M.quiet(M.fold(op(D)).items.q, t);
    check('見張り：これまでの間の最長をこえた時だけ「いつもより長い」。間が3回ぶん無い時は決めない', q(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10'], '2026-12-16').long && !q(['2026-12-01', '2026-12-03', '2026-12-08', '2026-12-10'], '2026-12-15').long && !q(['2026-12-01', '2026-12-03'], '2026-12-30').long);
  }
  { // 台帳の入れかえ
    const c = new V2.MemoryCloud(), A = await mk(c, 'A'), B = await mk(c, 'B'); await M.writeBook(A.s, FILE); const b1 = await M.readBook(B.s); check('台帳を入れると、ほかの端末で読める（写真も）', b1.length === ITEMS.length && await M.readPhoto(B.s, it('x11')) === PX);
    M.setConf(A.s, 'a', 'i:x11', { use: true, line: 2 }); M.setConf(A.s, 'a', 'own:1', { n: '清掃' }); put(A, { k: 'count', i: 'x11', v: 9 }); put(A, { k: 'order', i: 'x11', n: 2, p: 201, c: 1 }); await all(A, B); const before = JSON.stringify([left(B, 'x11'), B.s.colls['shomo~a'].getState()]);
    const v2 = ITEMS.filter(x => x.id !== 'x12').map(x => x.id === 'x11' ? { ...x, price: 999 } : x).concat({ id: 'new1', code: '900999', name: '足した品', price: 5, cat: 8, t: 1 }); await M.writeBook(A.s, { v: 'v2', items: v2 }); const b2 = await M.readBook(B.s);
    check('台帳を入れかえても、使う品・残り・記録・担当は消えない。無くなった品も残る', JSON.stringify([left(B, 'x11'), B.s.colls['shomo~a'].getState()]) === before && b2.length === ITEMS.length + 1 && b2.some(x => x.id === 'x12') && b2.find(x => x.id === 'x11').price === 999);
    check('値段が変わっても、前の発注の金額は押した時の値段のまま', M.sum(M.orders(fold(B))).yen === 402);
    let n = 0; const tx = A.be.txn.bind(A.be); A.be.txn = (...x) => ++n > 1 ? Promise.reject(Error('切れた')) : tx(...x); await M.writeBook(A.s, { v: 'v3', items: v2, photos: { x11: PX } }).catch(() => {}); A.be.txn = tx; const N = await mk(c, 'N');
    check('入れている途中で切れても、前の台帳のまま使える', (await M.readBook(N.s)).length === ITEMS.length + 1);
    for (const bad of [null, {}, { v: 'x', items: [] }, { v: 'x', items: [{ id: 'a', name: 'b', cat: 99 }] }, { v: '../x', items: ITEMS }]) { let m = ''; await M.writeBook(A.s, bad).catch(e => { m = e.message; }); if (!/台帳のファイルでは/.test(m)) { check('台帳でないファイルは入れない', false, bad); } }
    const r0 = B.be.reads; await M.readBook(B.s); check('版が同じなら、台帳は1文書しか読まない', B.be.reads - r0 === 1, B.be.reads - r0);
  }
  { // 読み書きの回数
    const c = new V2.MemoryCloud(), A = await mk(c, 'A'), B = await mk(c, 'B'); put(A, { k: 'count', i: 'x11', v: 500 }); await all(A, B); const r = c.reads, q = c.writes; for (let i = 0; i < 10; i++) { put(A, { k: 'open', i: 'x11', n: 1 }); await all(A, B); }
    const R = (c.reads - r) / 10, W = (c.writes - q) / 10; check('1回押すと、書くのは4文書・読むのは7文書まで（2台が開いている時。索引の知らせ2回は、この数に入らない）', W === 4 && R <= 7, [R, W]); console.log('　 1回押した時：書く ' + W + '・読む ' + R + '（ほかの1台が受け取る分を含む）');
    const Y = await mk(c, 'Y'); for (let d = 1; d <= 365; d++) for (let k = 0; k < 3; k++) M.put(Y.s, 'a', { k: 'open', i: 'x' + (k + 1) + '1', n: 1, t: Date.now() - d * DAY }, 0); await Y.s.settle(60000);
    const months = Object.keys(Y.s.colls).filter(k => /~a~/.test(k)), big = Math.max(...Object.values(c.docs).map(d => JSON.stringify(d).length)), Z = dev(c, 'Z'); let z = Z.be.reads; await Z.s.open('shomo~a', 'shomo'); const ym = M.dayOf(Date.now()).slice(0, 7); for (const m of [0, -1, -2]) await Z.s.open(M.coll('a', M.addMonth(ym, m)), 'shomo'); z = Z.be.reads - z;
    check('1年ぶん（365日）たまっても、初めて開く端末が読むのは110文書まで。いちばん大きい文書も1MBより十分小さい', z <= 110 && big < 1e5, [z, big]); console.log('　 1年ぶんの後：初めて開く端末が読む ' + z + '文書・月の入れ物 ' + months.length + '・いちばん大きい文書 ' + Math.round(big / 1024) + 'KB');
  }
  { // 保存先の量：1日30回 押した日
    const c = new V2.MemoryCloud(), be = c.device(), s = new V2.Store({ backend: be, space: 'T', device: 'A', kv: new V2.MemKV(), snapshot: true }); await M.open(s, 'a').ready; await M.open(s, 'a', M.dayOf(Date.now()).slice(0, 7)).ready;
    for (let i = 0; i < 30; i++) { M.put(s, 'a', { k: 'open', i: 'x11', n: 1 }, 0); await s.settle(); } await sleep(50); const kb = Object.entries(c.docs).reduce((a, [k, d]) => a + Buffer.byteLength(k + JSON.stringify(d)), 0) / 1024;
    check('1日30回 押した日の、保存先に増える量は 150KB まで。月の記録は、毎日の全体の写しを作らない', kb < 150 && !Object.keys(c.docs).some(k => /~s~shomo%7Ea%7E/.test(k)), kb); console.log('　 1日30回で ' + Math.round(kb) + 'KB（1店・1年で約 ' + Math.round(kb * 365 / 1024) + 'MB）');
  }
  { // でたらめな順：4台・切れたりつながったり・時計もずれる。どの端末も同じ数になり、押した回数と合う
    let bad = 0, runs = 0; for (let seed = 1; seed <= 60; seed++) {
      let r = seed * 7919; const rnd = n => (r = (r * 1103515245 + 12345) % 2147483648) % n, c = new V2.MemoryCloud(), D = await Promise.all([0, 1, 2, 3].map(n => mk(c, 'D' + n))); let n = 0; const made = [];
      for (let k = 0; k < 40; k++) { const d = D[rnd(4)], q = rnd(12); if (q === 0) d.be.setOnline(!d.be.online); else if (q === 1) await sleep(rnd(12)); else if (q === 2 && made.length) put(d, { k: 'undo', i: 'x11', r: made[rnd(made.length)] }); else { made.push(put(d, { k: q === 3 ? 'count' : q === 4 ? 'order' : 'open', i: 'x11', ...(q === 3 ? { v: rnd(30) } : { n: 1 }), t: Date.now() + (rnd(3) - 1) * 6e4 }).id); n++; } }
      D.forEach(d => d.be.setOnline(true)); await all(...D); const S = D.map(d => { const F = fold(d); return JSON.stringify([F.items.x11, F.live.length, F.dead.size]); }), F0 = fold(D[0]), N = await mk(c, 'N'); runs++;
      if (new Set(S).size !== 1 || new Set([...F0.live.map(e => e.id), ...F0.dead]).size !== n || JSON.stringify([fold(N).items.x11, fold(N).live.length, fold(N).dead.size]) !== S[0]) { bad++; if (bad < 3) console.log('　 種 ' + seed, n, F0.live.length, F0.dead.size, S.map(x => x.slice(0, 60))); }
    } check('でたらめな順（4台×40回×' + runs + '通り）で、1回も消えず・2重にならず・全部の端末が同じ', !bad, bad);
  }
  { // バーコード：描いた線を、別の道で読み直す
    const bits = b => { const a = Array(b.w).fill(0); b.r.forEach(([x, n]) => a.fill(1, x, x + n)); return a.join('').replace(/^0+|0+$/g, ''); };
    const n7 = c => bits(M.bars(c)).replace(/111/g, 'W').replace(/000/g, 'S').replace(/1/g, 'n').replace(/0/g, 's');
    const want = { 0: 'nsnsnSW', 1: 'nsnsWSn', 2: 'nsnSnsW', 3: 'WSnsnsn', 4: 'nsWsnSn', 5: 'WsnsnSn', 6: 'nSnsnsW', 7: 'nSnsWsn', 8: 'nSWsnsn', 9: 'WsnSnsn', A: 'nsWSnSn' };
    check('NW-7：前後に A、数字6桁が決まりの太さで並ぶ', ['012345', '678990'].every(c => n7(c) === ['A', ...c, 'A'].map(x => want[x]).join('s')) && M.bars('A28984') === null, n7('012345'));
    const L = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' '), P = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' '), neg = s => s.replace(/./g, x => 1 - x), rev = s => [...s].reverse().join('');
    const read = b => { let o = '', p = ''; for (let i = 0; i < 6; i++) { const s = b.substr(3 + i * 7, 7), k = L.indexOf(s); if (k >= 0) { o += k; p += 'L'; } else { o += L.indexOf(rev(neg(s))); p += 'G'; } } for (let i = 0; i < 6; i++) o += L.indexOf(neg(b.substr(50 + i * 7, 7))); return P.indexOf(p) + o; };
    check('JAN：描いた線を読み直すと、元の13桁になる。検査の数が合わない物は出さない', ['4901234567894', '4006381333931', '9780201379624'].every(d => bits(M.jan(d)).length === 95 && read(bits(M.jan(d))) === d) && M.jan('4901234567890') === null && M.jan('123') === null);
  }
  const src = ['shomospec.js', 'shomo/index.html'].map(f => fs.readFileSync(path.join(__dirname, f), 'utf8')).join('');
  check('倉庫の画面と部品に、台帳の番号・JAN が書かれていない', !/(?<![\d.#])\d{6}(?!\d)/.test(src.replace(/#[0-9a-fA-F]{3,8}|'[01]{7}'|[01 ]{20,}|\d+000(?!\d)/g, '')) && !/\b4\d{12}\b/.test(src));
}

// ---------- 画面：本物の Chrome。3台（同じ保存先を見る3つの入口） ----------
async function screen() {
  const HOST = `<!DOCTYPE html><meta charset="utf-8"><script src="/v2/core.js"></script><script>window.cloud=new V2.MemoryCloud();window.B={};window.OFF={}</script>`;
  // 端末ごとに時計を動かす（top.OFF[端末]＝足すミリ秒。0 なら本当の時刻のまま）
  const DATE = `<script>(()=>{let n='';try{let w=window;while(w.parent!==w&&w.parent!==top)w=w.parent;n=new URLSearchParams(w.location.search).get('n')||''}catch(_){}const R=Date,o=()=>(top.OFF&&top.OFF[n])||0;class D extends R{constructor(...a){a.length?super(...a):super(R.now()+o())}static now(){return R.now()+o()}}window.Date=D})()</script>`;
  const MEM = `<script>localStorage.setItem('v2_pass','試験');V2.connect=async()=>{const n=new URLSearchParams(location.search).get('n');top.B[n]=top.B[n]||top.cloud.device();return new V2.Store({backend:top.B[n],space:'T',device:n,kv:new V2.IdbKV('shomo_t_'+(top.GEN||'')+n),snapshot:true})};</script>`;
  const server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]).slice(1); r.setHeader('Cache-Control', 'no-store'); r.setHeader('Content-Security-Policy', "default-src 'self' 'unsafe-inline' data: blob:; connect-src 'self'"); r.setHeader('Content-Type', u.endsWith('.js') ? 'text/javascript; charset=utf-8' : u.endsWith('.jpg') ? 'image/jpeg' : 'text/html; charset=utf-8'); if (u === 'host') return r.end(HOST); try { const f = path.resolve(root, u); if (!f.startsWith(root + path.sep)) throw 0; let b = fs.readFileSync(f); if (u === 'v2/index.html') b = b.toString('utf8').replace(/<script src="https:\/\/www\.gstatic[^>]*><\/script>/g, '').replace(/(<script id="core-script"[^>]*><\/script>)/, m => m + MEM); if (/v2\/(shomo\/)?index\.html$/.test(u)) b = b.toString('utf8').replace('<head>', '<head>' + DATE); r.end(b); } catch (_) { r.statusCode = 404; r.end(); } });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const base = 'http://127.0.0.1:' + server.address().port;
  const profile = path.join(os.tmpdir(), 'shomo-test', 'p' + Date.now()), pf = path.join(profile, 'DevToolsActivePort'); fs.mkdirSync(profile, { recursive: true });
  const br = cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--disable-background-networking', '--disable-component-update', '--disable-sync', 'about:blank'], { stdio: 'ignore' });
  try {
    for (let i = 0; i < 150 && !fs.existsSync(pf); i++) await sleep(100); await sleep(300); const [port, ep] = fs.readFileSync(pf, 'utf8').trim().split(/\r?\n/), ws = new WebSocket('ws://127.0.0.1:' + port + ep), pend = new Map(), errs = []; let seq = 0, sid; await new Promise((a, b) => { ws.onopen = a; ws.onerror = b; });
    const cmd = (method, params = {}, s = sid) => new Promise((res, rej) => { const id = ++seq; pend.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params, ...(s && { sessionId: s }) })); });
    ws.onmessage = e => { const m = JSON.parse(e.data), p = pend.get(m.id); if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map(a => a.description || a.value).join(' ')); if (m.method === 'Page.javascriptDialogOpening') cmd('Page.handleJavaScriptDialog', { accept: true }); if (p) { pend.delete(m.id); m.error ? p.rej(Error(m.error.message)) : p.res(m.result); } };
    const { targetId } = await cmd('Target.createTarget', { url: 'about:blank' }, null); sid = (await cmd('Target.attachToTarget', { targetId, flatten: true }, null)).sessionId; await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Emulation.setDeviceMetricsOverride', { width: 970, height: 1335, deviceScaleFactor: 1, mobile: false }); await cmd('Page.navigate', { url: base + '/host' }); await sleep(500);
    const ev = async x => { const r = await cmd('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw Error(x.slice(0, 200) + ' → ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value; };
    const until = async (x, ms = 12000) => { for (let t = 0; t < ms; t += 60) { if (await ev(x).catch(() => false)) return true; await sleep(60); } return false; };
    const P = n => `F_${n}.contentWindow.document.querySelector('iframe[src*="shomo"]').contentWindow`, q = (n, s) => `${P(n)}.document.querySelector(${JSON.stringify(s)})`, tap = (n, s) => ev(`(()=>{const b=${q(n, s)};if(!b)throw Error('無い');b.click();return 1})()`), text = (n, s = '#app') => ev(`(${q(n, s)}||{}).innerText||''`);
    const raw = (n, s) => ev(`(${q(n, s)}||{}).textContent||''`);   // 画面の外の札は innerText が空になる
    const type = (n, s, v) => ev(`(()=>{const b=${q(n, s)};b.value=${JSON.stringify(v)};b.dispatchEvent(new (${P(n)}).Event('change',{bubbles:true}));return 1})()`), closeT = n => ev(`(${P(n)}.document.querySelectorAll('dialog[open]').forEach(d=>d.close()),1)`);
    const openF = async n => { await ev(`(()=>{const o=document.getElementById('F_${n}');if(o)o.remove();const f=document.createElement('iframe');f.id='F_${n}';f.style='width:970px;height:1300px;border:0;position:absolute;left:0;top:0';f.src='/v2/index.html?sys=shomo&n=${n}';document.body.append(f);return 1})()`); };
    await ev(`(async()=>{const s=new V2.Store({backend:cloud.device(),space:'T',device:'x',kv:new V2.MemKV(),snapshot:false}),m=await s.open('meta','meta');m.setState({stores:[{id:'a',name:'試しの店A',createdAt:1},{id:'b',name:'試しの店B',createdAt:1}]});await s.settle();return 1})()`);

    // --- 空 ---
    await openF('A'); check('台帳がまだ無い時：入れ方が出て、壊れない', await until(`/台帳がまだ入っていません/.test(${P('A')}.document.body.innerText)`), await ev('document.body.innerHTML.slice(0,300)'));
    const pick = (n, t) => ev(`(()=>{const w=${P(n)},f=${q(n, '#bookfile')},d=new w.DataTransfer();d.items.add(new w.File([${JSON.stringify(t)}],'x.json'));f.files=d.files;f.dispatchEvent(new w.Event('change',{bubbles:true}));return 1})()`);
    await tap('A', '[data-a=bookin]'); check('台帳を入れるのは店長だけ（管理者の合言葉を聞く）', await ev(`/店長だけが/.test(F_A.contentWindow.document.getElementById('hm-box').textContent)`)); await ev(`(F_A.contentWindow.hmClose(),1)`);
    await pick('A', '{"v":"x"}'); check('ちがうファイルを選ぶと、入れずに字で知らせる', await until(`/入れられませんでした/.test(${q('A', '#bookmsg')}.textContent)`)); await pick('A', JSON.stringify(FILE)); check('画面から台帳のファイルを入れられる', await until(`/台帳が入りました/.test(${q('A', '#toast')}.textContent)`), await text('A'));
    for (const n of ['A', 'B', 'C']) await openF(n); check('3台とも開く', (await Promise.all(['A', 'B', 'C'].map(n => until(`${P(n)}.__shomoReady`)))).every(Boolean), errs);
    check('空の状態：使う品を選ぶ道が出る。仮の数は出ない', /使う品がまだ選ばれていません/.test(await text('A')) && !/\d+円/.test(await text('A')));
    await tap('A', '[data-tab=cost]'); check('空の費用：計画は「まだ空」（0円の計画にしない）', /まだ空/.test(await text('A')) && /計画を入れると出ます/.test(await text('A')));
    // --- 名前（2026-12-30 れんさん「在庫」）---
    check('名前：上のタブと画面の題は「在庫」。題の下に「消耗品と定番の、未開封の残り」。費用の分けは「消耗品／定番」のまま', await ev(`(()=>{const w=F_A.contentWindow,d=${P('A')}.document;return w.document.getElementById('shomo-tab').textContent==='📦在庫'&&d.title==='在庫'&&/^在庫Stock ／ मौज्दात$/.test(d.querySelector('h1').textContent)&&d.querySelector('.dai p').textContent==='消耗品と定番の、未開封の残り'&&[...d.querySelectorAll('.kinds button>span')].map(e=>e.firstChild.data).join()==='消耗品,定番'})()`));
    const fit = []; for (const x of [390, 744, 820, 900, 901, 970]) { await ev(`(F_A.style.width='${x}px',1)`); await sleep(150); await ev(`(F_A.contentWindow.showSystem('shomo'),1)`); fit.push(await ev(`(()=>{const w=F_A.contentWindow,n=w.document.getElementById('tabs'),N=n.getBoundingClientRect(),t=w.document.getElementById('shomo-tab').getBoundingClientRect(),i=${P('A')};return t.left>=N.left-1&&t.right<=N.right+1&&t.height<60&&(${x}<700||n.scrollWidth<=n.clientWidth+1)&&w.document.documentElement.scrollWidth<=${x}&&i.document.documentElement.scrollWidth<=i.innerWidth||[${x},n.clientWidth,n.scrollWidth,t.left,t.right]})()`)); }
    check('上のタブ「在庫」が 390〜970 の幅で見える所に収まる（744 からは全部のタブが横に入る）', fit.every(x => x === true), fit); await ev(`(F_A.style.width='970px',1)`);
    // --- 選ぶ・数を入れる ---
    await tap('A', '[data-tab=book]'); check('台帳から選ぶ：分類が「消耗品」と「定番」の2段', await ev(`[...${P('A')}.document.querySelectorAll('.cats')].map(e=>e.children.length).join()`) === '8,5', await text('A', '.cats'));
    for (const g of ['g0', 'g1']) { await tap('A', `[data-cat=${g}]`); for (const i of g === 'g0' ? ['x01', 'x02', 'x03', 'x11', 'x12', 'x21', 'x31', 'x41', 'x51', 'x61'] : ['x71', 'x81', 'x82', 'x91', 'x101', 'x102', 'x103']) await tap('A', `[data-a=use][data-i=${i}]`); }
    await tap('A', '[data-sub=num]'); await tap('A', '[data-cat=g0]'); await type('A', '[data-n=stock][data-i=x11]', '5'); await type('A', '[data-n=line][data-i=x11]', '３'); await type('A', '[data-own="1"]', '商品発注・店内厨房');
    check('数と担当：全角の数字も入る。人が決める品には、発注ラインの欄が無い', await ev(`${q('A', '[data-n=line][data-i=x11]')}.value`) === '3' && (await tap('A', '[data-cat=g1]'), await ev(`!${q('A', '[data-n=line][data-i=x101]')}&&!!${q('A', '[data-n=line][data-i=x102]')}`)));
    await type('A', '[data-n=stock][data-i=x101]', '0'); await type('A', '[data-n=stock][data-i=x102]', '1'); await type('A', '[data-n=line][data-i=x102]', '1'); await type('A', '[data-n=stock][data-i=x103]', '40'); await type('A', '[data-n=line][data-i=x103]', '10');
    const lt = (n, i) => ev(`(${q(n, `.card[data-i=${i}] .lf`)}||{}).textContent||''`);
    check('A で入れた数が、開いたままの B・C の「開けた」に出る', await until(`/残り\\s*5/.test((${q('B', '.card[data-i=x11] .lf')}||{}).textContent)&&/残り\\s*5/.test((${q('C', '.card[data-i=x11] .lf')}||{}).textContent)`), [await lt('B', 'x11'), await lt('C', 'x11')]);
    // --- 開けた ---
    const OB = i => `.card[data-i=${i}] .ob`, opened = i => ev(`Object.values(cloud.docs).length&&${P('A')}.Shomo.fold(Object.keys(F_A.contentWindow.V2APP.store().colls).filter(k=>/^shomo~a~/.test(k)).flatMap(k=>${P('A')}.Shomo.eventsOf(F_A.contentWindow.V2APP.store().colls[k]))).items[${JSON.stringify(i)}]?.opens.length||0`);
    await tap('A', '[data-tab=open]'); check('札の中の「開けた」は、高さ56以上・となりのボタンと20以上あく・4列（970幅）', await ev(`(()=>{const w=${P('A')},B=[...w.document.querySelectorAll('.ob')].map(e=>e.getBoundingClientRect()),X=[...new Set(B.map(r=>Math.round(r.left)))];return B.every(r=>r.height>=56&&r.width>=90)&&new Set([...w.document.querySelectorAll('.card')].map(e=>Math.round(e.getBoundingClientRect().left))).size===4&&B.every((a,i)=>B.every((b,j)=>i===j||b.left-a.right>=20||a.left-b.right>=20||b.top-a.bottom>=20||a.top-b.bottom>=20))})()`));
    await Promise.all(['A', 'B', 'C'].map(n => tap(n, OB('x11'))));
    check('3台が同時に「開けた」を1回ずつ押すだけで記録（窓は出ない）：5 → 2', !await ev(`['A','B','C'].some(n=>document.getElementById('F_'+n).contentWindow.document.querySelector('iframe[src*="shomo"]').contentWindow.document.querySelector('dialog[open]'))`) && await until(['A', 'B', 'C'].map(n => `/残り\\s*2/.test(${q(n, '.card[data-i=x11] .lf')}.textContent)`).join('&&')), await Promise.all(['A', 'B', 'C'].map(n => lt(n, 'x11'))));
    check('押した直後：品名・「残り 5 → 4」・「もどす」が出る', /その1/.test(await text('A', '#toast')) && /残り\s*\d\s*→\s*\d/.test(await text('A', '#toast')) && /もどす/.test(await text('A', '#toast')), await text('A', '#toast'));
    await tap('B', '.card[data-i=x11] .face'); check('写真と品名を押すと詳細：コード・値段・説明・残りの数を直す・さっきの1回をもどす。発注と「外す」のボタンは出ない。数は減らない', /900001|901001/.test(await raw('B', '#info')) && /201円/.test(await text('B', '#info')) && /説明/.test(await text('B', '#info')) && /残りの数を 直す/.test(await text('B', '#info')) && /「開けた」を もどす/.test(await text('B', '#info')) && !await ev(`!!${q('B', '#info [data-a=order],#info [data-a=unuse]')}`) && /残り\s*2/.test(await lt('B', 'x11')), await text('B', '#info')); await closeT('B');
    check('札に「詳細」の字があり、いつ開けたかも出る（2人が同じ物を2回押さないように）', /詳細/.test(await raw('C', '.card[data-i=x11] .dt')) && /✓ \d+:\d\d 開けた/.test(await raw('C', '.card[data-i=x11] .fuda')));
    await sleep(800); await ev(`(()=>{const b=${q('B', OB('x11'))};b.click();${q('B', OB('x11'))}.click();${q('B', OB('x11'))}.click();return 1})()`); check('速く3回当たっても、1回だけ。その間、ボタンは「✓ 記録」',await ev(`${q('B', OB('x11'))}.classList.contains('ok')`) && await until(`/残り\\s*1/.test(${q('C', '.card[data-i=x11] .lf')}.textContent)`) && (await sleep(400), /残り\s*1/.test(await lt('C', 'x11'))), await lt('C', 'x11'));
    await tap('B', '#toast [data-a=undo]'); check('すぐ「もどす」：1 → 2', await until(`/残り\\s*2/.test(${q('A', '.card[data-i=x11] .lf')}.textContent)`), await lt('A', 'x11'));
    // --- 本物の指（タッチ） ---
    await ev(`(F_A.style.zIndex=9,1)`); await cmd('Emulation.setTouchEmulationEnabled', { enabled: true });
    const at = async s => ev(`(()=>{const w=${P('A')},e=${q('A', s)};e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),f=F_A.contentWindow.document.querySelector('iframe[src*="shomo"]').getBoundingClientRect();return [r.left+f.left+r.width/2,r.top+f.top+r.height/2]})()`);
    const T = (type, x, y) => cmd('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] }), fin = async (x, y, ms = 40) => { await T('touchStart', x, y); await sleep(ms); await T('touchEnd'); }, L = async i => +(/残り\s*(\d+)/.exec(await lt('A', i)) || [])[1];
    await tap('A', '[data-tab=book]'); await tap('A', '[data-sub=num]'); await type('A', '[data-n=stock][data-i=x21]', '9'); await type('A', '[data-n=stock][data-i=x31]', '0'); await tap('A', '[data-tab=open]'); await sleep(200);
    let [X, Y] = await at(OB('x21')); await sleep(300); await fin(X, Y); check('指で1回：9 → 8', await until(`/残り\\s*8/.test(${q('A', '.card[data-i=x21] .lf')}.textContent)`), await L('x21'));
    await sleep(900); await fin(X, Y); await sleep(90); await fin(X, Y); await sleep(200); check('指の速い二度押し（0.1秒の間）：減るのは1つ', await L('x21') === 7, await L('x21'));
    await sleep(900); await fin(X, Y); await sleep(850); await fin(X, Y); await sleep(200); check('続けて2つ開けた時：ボタンが戻ってから2回押すと、2つ減る', await L('x21') === 5, await L('x21'));
    await sleep(900); const y0 = await ev(`${P('A')}.scrollY`); await T('touchStart', X, Y); for (let k = 1; k <= 12; k++) { await T('touchMove', X, Y + k * 14); await sleep(16); } await T('touchEnd'); await sleep(500); check('「開けた」の上に指を置いて画面を動かしても、減らない', await L('x21') === 5 && await ev(`${P('A')}.scrollY`) !== y0, [await L('x21'), y0, await ev(`${P('A')}.scrollY`)]);
    [X, Y] = await at(OB('x21')); await sleep(300); await ev(`(${P('A')}.scrollBy(0,-3),1)`); await sleep(20); await fin(X, Y + 3, 20); await sleep(150); check('流れている画面を止めた指では減らず、「もう一度 押す」が出る', await L('x21') === 5 && await ev(`${q('A', OB('x21'))}.classList.contains('re')`), await L('x21'));
    await sleep(300); await fin(X, Y + 3); await sleep(200); check('止まってから押すと、減る', await L('x21') === 4, await L('x21'));
    await sleep(900); await ev(`(window.__b=${q('A', OB('x21'))},1)`); await T('touchStart', X, Y + 3); await tap('B', OB('x11')); await sleep(400); check('指が触れている間は描き直さない（押しているボタンが入れかわらない）', await ev('__b.isConnected')); await T('touchEnd'); await sleep(300); check('押している間に、ほかの端末の数が届いても、押したのは消えない', await L('x21') === 3 && /残り\s*1/.test(await lt('A', 'x11')), [await L('x21'), await lt('A', 'x11')]); await tap('B', '#toast [data-a=undo]'); await until(`/残り\\s*2/.test(${q('A', '.card[data-i=x11] .lf')}.textContent)`);
    await tap('A', '.card[data-i=x21] .face'); await tap('A', '#info [data-a=undo]'); check('詳細からも、最後の1回をもどせる：3 → 4', await L('x21') === 4, await L('x21'));
    // 知らせは、押したボタンの上に重ならない（低い画面で、下・真ん中・上の3か所）
    await ev(`(F_A.style.height='600px',1)`); await sleep(300);
    check('知らせは、下のほうのボタンを押した時は上に出て、押したボタンに重ならない', await ev(`(async()=>{const w=${P('A')},d=w.document,z=t=>new Promise(r=>setTimeout(r,t)),B=()=>d.querySelector('.card[data-i=x21] .ob');for(const b of ['end','center','start']){B().scrollIntoView({block:b});if(b==='start')w.scrollBy(0,-90);await z(800);B().click();const a=B().getBoundingClientRect(),t=d.querySelector('#toast').getBoundingClientRect();if(a.bottom>t.top&&a.top<t.bottom)return b+a.top+' '+t.top;d.querySelector('#toast [data-a=undo]').click()}return true})()`) === true);
    await ev(`(F_A.style.height='1300px',1)`); await sleep(300);
    // 残り0
    await tap('A', OB('x31')); check('残り0の品を押す：記録し、0のまま。棚と合っていない事と、棚の数を入れるボタンが出る', await L('x31') === 0 && /合っていません/.test(await text('A', '#toast')) && await opened('x31') === 1, await text('A', '#toast')); await tap('A', '#toast [data-a=count]'); await ev(`(${q('A', '#cv')}.value='6',1)`); await tap('A', '[data-a=cok]'); check('そのまま棚の数を入れると、その数になる', await L('x31') === 6, await L('x31'));
    // 残りが空
    check('残りが空の品：「開けた」の代わりに「数を入れる」', /数を入れる/.test(await raw('A', OB('x41'))) && !/開けた/.test(await raw('A', OB('x41')))); await tap('A', OB('x41')); await ev(`(${q('A', '#cv')}.value='4',1)`); await tap('A', '[data-a=cok]'); check('数を入れると「開けた」に変わり、1回で減る', /開けた/.test(await raw('A', OB('x41'))) && (await tap('A', OB('x41')), await L('x41')) === 3, await L('x41'));
    await cmd('Emulation.setTouchEmulationEnabled', { enabled: false });
    // --- 電波切れ・閉じて開き直す ---
    await sleep(800); await ev(`(B.A.setOnline(false),1)`); await tap('A', OB('x11')); check('電波が無くても押せて、その端末ではすぐ減る', await until(`/残り\\s*1/.test(${q('A', '.card[data-i=x11] .lf')}.textContent)`) && /残り\s*2/.test(await lt('B', 'x11')));
    await sleep(300); await ev(`(document.getElementById('F_A').remove(),B.A.setOnline(true),1)`); await openF('A'); check('送る前に閉じても、開き直すと送られて、ほかの端末に出る', await until(`/残り\\s*1/.test(${q('B', '.card[data-i=x11] .lf')}.textContent)`), await lt('B', 'x11')); await until(`${P('A')}.__shomoReady`);
    // --- 1個単位 ---
    await tap('A', '[data-tab=open]'); await tap('A', '[data-cat=g1]'); check('同じ品名の2つは、番号と取扱の印で見分けられる', /番号 90800[12]/.test(await raw('A', '[data-i=x81]')) && /取扱 ×/.test(await raw('A', '[data-i=x81]')) && /12\/30に見た時/.test(await raw('A', '[data-i=x81]')) && !/取扱 ×/.test(await raw('A', '[data-i=x82]')));
    check('写真の無い品は「写真なし」と、品名が大きく出る', /写真なし/.test(await raw('A', '[data-i=x71]')) && await ev(`parseFloat(getComputedStyle(${q('A', '[data-i=x71] .ph.no>b')}).fontSize)`) >= 18);
    await tap('A', OB('x103')); check('減る数が空の品：押すと数を決めずに、棚の数を聞く。やめると、何も変わらない', await ev(`${q('A', '#count')}.open`) && await ev(`${q('A', '#cv')}.value`) === '' && (await tap('A', '#count [data-a=close]'), /残り\s*40/.test(await lt('A', 'x103'))) && await opened('x103') === 0, await lt('A', 'x103')); await tap('A', OB('x103')); await ev(`(${q('A', '#cv')}.value='30',1)`); await tap('A', '[data-a=cok]'); check('棚の数を入れると、その数になる', /残り\s*30/.test(await lt('A', 'x103')), await lt('A', 'x103'));
    check('その1回は「開けた」に数える。もどすと 40 に戻る', await opened('x103') === 1 && (await tap('A', '#toast [data-a=undo]'), /残り\s*40/.test(await lt('A', 'x103'))) && await opened('x103') === 0, await lt('A', 'x103'));
    await tap('A', '[data-tab=book]'); await tap('A', '[data-sub=num]'); await tap('A', '[data-cat=g1]'); await type('A', '[data-n=dec][data-i=x103]', '10'); await tap('A', '[data-tab=open]'); await tap('A', '[data-cat=g1]'); await tap('A', OB('x103')); check('減る数を入れた後は、1回押すだけで、その数だけ減る', /残り\s*30/.test(await lt('A', 'x103')) && !await ev(`${q('A', '#count')}.open`), await lt('A', 'x103'));
    const shift = []; for (const x of [970, 390]) { await ev(`(F_A.style.width='${x}px',1)`); await sleep(800); await ev(`(${q('A', OB('x102'))}.scrollIntoView({block:'center'}),1)`); shift.push(await ev(`(()=>{const y=()=>{const r=${q('A', OB('x102'))}.getBoundingClientRect();return Math.round(r.top)+','+Math.round(r.left)+','+Math.round(r.height)},a=y();${q('A', OB('x102'))}.click();return a===y()||[a,y()]})()`)); await tap('A', '#toast [data-a=undo]'); } await ev(`(F_A.style.width='970px',1)`); check('押しても、ボタンの場所と大きさが動かない（写真の無い札・970 と 390 の幅）', shift.every(x => x === true), shift);
    // --- 発注 ---
    await tap('A', '[data-tab=order]'); const od = c => ev(`[...${P('A')}.document.querySelectorAll('.od${c}')].map(e=>e.querySelector('[data-a=order]').dataset.i).join()`);
    check('発注する物に、発注ラインまで減った2品だけ。人が決める物は別に並び、赤い数字に入らない', (await od(':not(.man)')).split(',').sort().join() === 'x102,x11' && await od('.man') === 'x101' && await text('A', '#top i') === '2', [await od(':not(.man)'), await od('.man'), await text('A', '#top i')]);
    check('人が決める物：残り・締切・入荷許容が出て、数の案は出ない（選ぶまで押せない）', /残り 0/.test(await text('A', '.od.man')) && /10:00/.test(await text('A', '.od.man')) && /入荷許容 3日/.test(await text('A', '.od.man')) && await text('A', '.od.man .stp b') === '—' && await ev(`${q('A', '.od.man [data-a=order]')}.disabled`), await text('A', '.od.man'));
    await tap('A', '.od.man [data-a="q+"]'); check('＋を押すと、最低の数から始まる', await text('A', '.od.man .stp b') === '6'); await tap('A', '.od.man [data-a=order]');
    await tap('A', '.od:not(.man) [data-a=order][data-i=x11]'); check('発注した物は「届くのを待つ」へ移る（ほかの端末でも）', await until(`${q('B', '#top i')}&&${q('B', '#top i')}.innerText==='1'`) && (await tap('B', '[data-tab=order]'), await ev(`${P('B')}.document.querySelectorAll('.wt').length`)) === 2, await text('B'));
    await tap('B', '[data-a=arrive][data-i=x11]'); await ev(`(${q('B', '#cv')}.value='14',1)`); await tap('B', '[data-a=cok]'); await tap('B', '[data-tab=open]'); check('届いた：棚の数を入れると、残りがその数になる', /残り\s*14/.test(await lt('B', 'x11')), await lt('B', 'x11'));
    // --- 費用 ---
    await tap('A', '[data-tab=cost]'); await tap('A', '[data-kind="0"]'); const y11 = it('x11').price, y101 = it('x101').price * 6, f = v => v.toLocaleString('ja-JP') + '円';
    check('費用：消耗品と定番に分かれ、人が決めた発注も入る', (await text('A', '[data-kind="0"]')).includes(f(y11)) && (await text('A', '[data-kind="1"]')).includes(f(y101)), await text('A', '.kinds'));
    await type('A', '#plan', '10,000'); await tap('A', '[data-kind="1"]'); check('計画は別々に入る（片方に入れても、もう片方は空のまま）', /計画 10,000円/.test(await text('A', '[data-kind="0"]')) && /まだ空/.test(await text('A', '[data-kind="1"]')));
    await tap('A', '[data-tab=open]'); await tap('A', '[data-tab=book]'); await tap('A', '[data-sub=book]'); await tap('A', '[data-cat="0"]'); await tap('A', '.card [data-a=info][data-i=x02]'); await tap('A', '#info [data-a=order]'); await tap('A', '[data-tab=cost]'); await tap('A', '[data-kind="0"]'); check('値段なしの品は「値段なし」。金額に入れず、件数を出す', /値段なしの発注が 1件/.test(await text('A')) && (await text('A', '[data-kind="0"]')).includes(f(y11)), await text('A', '.kinds'));
    await tap('A', `[data-who="商品発注・店内厨房"]`); check('発注担当で切り替えると、その担当の分類だけになる', /商品発注・店内厨房 の発注/.test(await text('A', '.big')) && (await text('A', '.big')).includes(f(y11)) && /1回/.test(await text('A', '.big')), await text('A', '.big'));
    // --- 詳細 ---
    await tap('A', '[data-tab=book]'); await tap('A', '[data-cat="0"]'); await tap('A', '.card [data-a=info][data-i=x03]'); check('電話の品：バーコードを出さず、注文先と「番号なし」', !await ev(`!!${q('A', '#info svg')}`) && /試しの電話先/.test(await text('A', '#info')) && /番号なし/.test(await text('A', '#info'))); await closeT('A');
    // --- 記録からもどす ---
    await tap('A', '[data-sub=log]'); const lg = await ev(`${P('A')}.document.querySelectorAll('.log').length`); await tap('A', '.log [data-a=undo]'); check('記録からもどしても、記録は消えずに「もどした」と残る', await ev(`${P('A')}.document.querySelectorAll('.log').length`) === lg && /もどした/.test(await text('A', '.log.off')));
    // --- 台帳の入れかえ ---
    await sleep(1200); const before = await ev(`JSON.stringify(Object.entries(cloud.docs).filter(([k])=>/~r~shomo/.test(k)).map(([k,d])=>[k,d.d]))`); await tap('A', '[data-sub=book]'); await pick('A', JSON.stringify({ v: 'v2', items: ITEMS.concat([1, 2, 3].map(n => ({ id: 'add' + n, code: '90099' + n, name: '後から足した品' + n, price: 50, cat: 8, t: 1 }))) })); await until(`/台帳が入りました/.test(${q('A', '#toast')}.textContent)`); await openF('C'); await until(`${P('C')}.__shomoReady`); await tap('C', '[data-tab=book]'); await tap('C', '[data-sub=book]');
    check('台帳を入れかえた後：品が増え、使う品・残り・記録・担当はそのまま', new RegExp('台帳 ' + (ITEMS.length + 3) + '品のうち、使う品 17品').test(await text('C')) && await ev(`JSON.stringify(Object.entries(cloud.docs).filter(([k])=>/~r~shomo/.test(k)).map(([k,d])=>[k,d.d]))`) === before, (await text('C')).slice(0, 80)); await tap('C', '[data-tab=open]'); check('残りも前のまま', /残り\s*14/.test(await lt('C', 'x11')), await lt('C', 'x11'));
    // --- 店の切りかえ・ほかの画面 ---
    await ev(`(F_C.contentWindow.setCurrent('b'),1)`); check('店を切りかえると、もう片方の店は空から（混ざらない）', await until(`${P('C')}.__shomoReady&&/使う品がまだ/.test(${P('C')}.document.body.innerText)`)); await ev(`(F_C.contentWindow.setCurrent('a'),1)`); check('戻すと、元の店の数が出る', await until(`/残り\\s*14/.test(${q('C', '.card[data-i=x11] .lf')}.textContent)`));
    check('ほかの画面の入れ物には、何も書いていない', await ev(`!Object.keys(cloud.docs).some(k=>/~[a-z]~(ff|ws|cal|uriba)%7E/.test(k))`), await ev(`[...new Set(Object.keys(cloud.docs).map(k=>k.split('~').slice(1,3).join('~')))].join()`));
    const ex = await ev(`(async()=>{const w=F_C.contentWindow,x=await w.Shomo.exportAll(w.V2APP.store(),'a');return [Object.keys(x.conf).filter(k=>k.startsWith('i:')).length,Object.keys(x.months).length,/試しの電話先|説明/.test(JSON.stringify(x))]})()`); check('控えの書き出しに、設定と記録が入る（台帳は入らない）', ex[0] === 17 && ex[1] === 1 && ex[2] === false, ex);
    check('届いた字は、字として出る（HTML にしない）', await ev(`${P('C')}.document.querySelectorAll('#app script').length`) === 0);
    // --- 使えない数を入れた時 ---
    await tap('A', '[data-tab=book]'); await tap('A', '[data-sub=num]'); await tap('A', '[data-cat=g0]'); const V = s => ev(`${q('A', s)}.value`), T9 = () => text('A', '#toast'), S11 = '[data-n=stock][data-i=x11]', cf = k => ev(`JSON.stringify(F_A.contentWindow.V2APP.store().colls['shomo~a'].getState()['i:x11'].${k})`), num9 = [], s0 = await V(S11);
    for (const v of ['1.5', '-3', '１．５', '－３', '1 5', '3個', '1,5', 'abc', '123456789']) { await type('A', S11, v); if (await V(S11) !== s0 || !/使えません/.test(await T9()) || !(await T9()).includes('前の数 ' + s0)) num9.push([v, await V(S11), await T9()]); await ev(`(${q('A', '#toast')}.textContent='',1)`); }
    check('残りの欄に 1.5・-3・3個 など：別の数にせず、前の数のまま。使えない事を知らせる', !num9.length && s0 === '14', [s0, num9]);
    for (const [k, v] of [['line', '2.5'], ['per', '-1'], ['dec', '0.5'], ['days', '1.5'], ['qty', '-2'], ['qty', '50']]) { const s = `[data-n=${k}][data-i=x11]`, a = await V(s), b = await cf(k); await type('A', s, v); if (await V(s) !== a || await cf(k) !== b || !/まま です/.test(await T9())) num9.push([k, v, await V(s), await cf(k), await T9()]); await ev(`(${q('A', '#toast')}.textContent='',1)`); }
    check('発注ライン・届く数・減る数・日数・発注する数も同じ（発注する数は、決まりの外の数も前のまま）', !num9.length, num9);
    await type('A', S11, '１２'); check('全角の数字は使える', await V(S11) === '12', await V(S11)); await type('A', '[data-n=line][data-i=x11]', '1,000'); check('1,000 の形も使える', await cf('line') === '1000'); await type('A', '[data-n=line][data-i=x11]', '3'); await type('A', '[data-n=line][data-i=x11]', 'x'); check('直した後に使えない字を入れると、直した後の数に戻る', await V('[data-n=line][data-i=x11]') === '3' && await cf('line') === '3');
    await tap('A', '[data-tab=open]'); await tap('A', '.card[data-i=x11] .face'); await tap('A', '#info [data-a=count]'); const cv = v => ev(`(()=>{const e=${q('A', '#cv')};e.value=${JSON.stringify(v)};e.dispatchEvent(new (${P('A')}).Event('input',{bubbles:true}));return 1})()`), msg = () => ev(`(e=>!!e&&!e.hidden&&e.getBoundingClientRect().height>20&&/使えません/.test(e.textContent))(${q('A', '#cbad')})`), dl = [];
    for (const v of ['1.5', '-3']) for (const b of ['cok', 'c+', 'c-']) { await cv(v); await tap('A', `[data-a="${b}"]`); if (!await ev(`${q('A', '#count')}.open`) || await V('#cv') !== v || !await msg()) dl.push([v, b, await V('#cv')]); }
    check('数え直しの窓に 1.5・-3：記録せず、窓の中で知らせる（＋−を押しても別の数にならない）', !dl.length && /残り\s*12/.test(await lt('A', 'x11')), [dl, await lt('A', 'x11')]);
    await cv('１１'); const hid = !await msg(); await tap('A', '[data-a=cok]'); check('入れ直すと知らせが消え、記録できる', hid && /残り\s*11/.test(await lt('A', 'x11')), await lt('A', 'x11'));
    await tap('A', '[data-tab=cost]'); await tap('A', '[data-kind="0"]'); await type('A', '#plan', '１２，０００'); const p1 = await V('#plan'); await type('A', '#plan', '100.5'); check('計画の金額：全角とカンマは使える。100.5 は前の金額のまま', p1 === '12,000' && await V('#plan') === '12,000' && /使えません/.test(await T9()), [p1, await V('#plan')]);
    // --- 5つの幅：1行に収まる・押す所の大きさ ---
    await type('A', '#plan', ''); await tap('A', '[data-tab=book]'); await tap('A', '[data-sub=num]'); await type('A', S11, '1120'); await tap('A', '[data-tab=open]'); const w5 = [];
    for (const x of [390, 744, 820, 970, 1407]) { await ev(`(F_A.style.width='${x}px',1)`); await sleep(850); await tap('A', '[data-tab=open]'); await tap('A', '[data-cat=g0]'); await tap('A', OB('x11')); w5.push(...await ev(`(()=>{const d=${P('A')}.document,o=[],one=(n,e)=>{const r=d.createRange(),t=[...e.childNodes].filter(c=>c.nodeType===3||c.tagName==='B');r.setStartBefore(t[0]);r.setEndAfter(t.at(-1));const R=[...r.getClientRects()],a=e.getBoundingClientRect();if(R.some(q=>R.some(p=>p.top>=q.bottom-4))||R.some(q=>q.right>a.right+1||q.left<a.left-1))o.push([${x},n,R.map(q=>[Math.round(q.left),Math.round(q.top),Math.round(q.right),Math.round(q.bottom)])])};d.querySelectorAll('.ob[data-a=count]').forEach(e=>one('数を入れる',e));if(!d.querySelector('.ob[data-a=count]'))o.push('無い');one('残り→',d.querySelector('#toast .to'));if(d.documentElement.scrollWidth>${P('A')}.innerWidth)o.push([${x},'はみ出し']);return o})()`)); await tap('A', '#toast [data-a=undo]'); await tap('A', '[data-tab=cost]'); w5.push(...await ev(`[...${P('A')}.document.querySelectorAll('.mon button')].map(e=>e.getBoundingClientRect()).filter(r=>r.width<44||r.height<44).map(r=>[${x},'◀▶',r.width])`)); }
    check('5つの幅（390・744・820・970・1407）で、「数を入れる」と「残り 1120 → 1119」が1行・費用の ◀▶ が44以上・横にはみ出さない', !w5.length, w5); await ev(`(F_A.style.width='970px',1)`);
    // --- 開いたまま月と年をまたぐ ---
    const NOW = Date.now(), set = (n, y, m, d, h = 12, mi = 0) => ev(`(OFF.${n}=${new Date(y, m - 1, d, h, mi).getTime()}-Date.now(),1)`), lf = (n, v, ms = 9000) => until(`/^残り${v}Left/.test(${q(n, '.card[data-i=x11] .lf')}.textContent)`, ms), seed = async (n, v = 6) => ev(`(()=>{const s=${P(n)}.Shomo,b=F_${n}.contentWindow.V2APP.store();s.setConf(b,'a','i:x11',{use:true,line:3,days:1});s.put(b,'a',{k:'count',i:'x11',v:${v}},0);return 1})()`);
    const fresh = async (...N) => { await ev(`(document.querySelectorAll('iframe').forEach(f=>f.remove()),sessionStorage.clear(),window.GEN=(window.GEN||0)+1,cloud=new V2.MemoryCloud(),B={},1)`); await ev(`(async()=>{const s=new V2.Store({backend:cloud.device(),space:'T',device:'x',kv:new V2.MemKV(),snapshot:false}),m=await s.open('meta','meta');m.setState({stores:[{id:'a',name:'試しの店A',createdAt:1},{id:'b',name:'試しの店B',createdAt:1}]});await s.settle();const w=(i,d)=>{cloud.docs[i]={n:1,d}},t=${JSON.stringify(JSON.stringify(ITEMS))};w('T~x~daicho~v1~0',t);w('T~x~daicho',JSON.stringify({v:'v1',parts:1,n:${ITEMS.length}}));return 1})()`); for (const n of N) { await openF(n); await until(`${P(n)}.__shomoReady`); } }, go = async n => { await sleep(800); await tap(n, OB('x11')); }, two = async (...N) => Promise.all(N.map(n => lt(n, 'x11')));
    await set('P', 2026, 12, 31, 23, 55); await set('Q', 2026, 12, 31, 23, 55); await fresh('P', 'Q'); await seed('P'); await lf('P', 6); await lf('Q', 6); await set('P', 2027, 1, 1, 0, 5); await set('Q', 2027, 1, 1, 0, 5);
    await go('P'); check('月またぎ：月の最初の1回も「残り 6 → 5」と出る', /残り 6 → 5/.test(await raw('P', '#toast')), await raw('P', '#toast')); await go('P'); await go('P');
    check('12/31 に開いたままの2台：1/1 に片方で3回開けると、両方 3 になる。押していない端末にも発注の赤い数字が出る', await lf('P', 3) && await lf('Q', 3) && await until(`(${q('Q', '#top i')}||{}).textContent==='1'`, 3000), await two('P', 'Q')); await go('Q'); check('もう片方で1回開けると、両方 2 になる', await lf('P', 2) && await lf('Q', 2) && /残り 3 → 2/.test(await raw('Q', '#toast')), [await two('P', 'Q'), await raw('Q', '#toast')]);
    await openF('R9'); await until(`${P('R9')}.__shomoReady`); await set('R9', 2027, 1, 1, 0, 6); await openF('R9'); await until(`${P('R9')}.__shomoReady`); check('後から開いた端末も同じ数', await lf('R9', 2), await two('R9'));
    // 電波が無い間に月が変わる
    await set('P', 2027, 1, 31, 23, 55); await set('Q', 2027, 1, 31, 23, 55); await ev(`(B.Q.setOnline(false),1)`); await sleep(300); await set('P', 2027, 2, 1, 0, 5); await set('Q', 2027, 2, 1, 0, 5); await go('Q'); const of = await lf('Q', 1); await go('P'); await lf('P', 1); await ev(`(B.Q.setOnline(true),1)`);
    check('電波が無い間に月が変わっても：その端末ではすぐ減り、つながると2台とも同じ', of && await lf('P', 0) && await lf('Q', 0), [of, await two('P', 'Q')]);
    // だれも押さない・費用の月・計画の途中・未着
    await set('P', 2027, 2, 28, 12); await set('Q', 2027, 2, 28, 12); await fresh('P', 'Q'); await seed('P', 9); await lf('Q', 9); await ev(`(()=>{const s=${P('P')}.Shomo;s.put(F_P.contentWindow.V2APP.store(),'a',{k:'order',i:'x11',n:1,p:201,c:1},0);return 1})()`); await tap('P', '[data-tab=cost]'); const h1 = await text('P', '.mon h2'), q0 = await raw('Q', '#top em'); await set('P', 2027, 3, 2, 12); await set('Q', 2027, 3, 2, 12);
    check('だれも押さなくても、日付が変わると費用は新しい月になり、「未着」も出る', h1 === '2027年2月' && q0 === '' && await until(`${q('P', '.mon h2')}.innerText==='2027年3月'`, 9000) && await until(`(${q('Q', '#top em')}||{}).textContent==='未着 1'`, 9000), [h1, q0, await text('P', '.mon h2'), await raw('Q', '#top em')]);
    await tap('P', '[data-a=m-]'); await set('P', 2027, 3, 3, 12); await sleep(6500); check('前の月を見ている時は、日付が変わっても、その月のまま', await text('P', '.mon h2') === '2027年2月' && /201円/.test(await text('P', '.big')), await text('P', '.mon h2')); await tap('P', '[data-a="m+"]');
    await set('P', 2027, 3, 31, 23, 59); await sleep(300); await ev(`(${q('P', '#plan')}.focus(),1)`); await set('P', 2027, 4, 1, 0, 1); await sleep(6000); await type('P', '#plan', '5000'); const pl = await ev(`JSON.stringify(Object.entries(F_P.contentWindow.V2APP.store().colls['shomo~a'].getState()).filter(([k])=>/^plan/.test(k)))`); check('計画を入れている途中で月が変わっても、画面に出ていた月に入る', pl === '[["plan:2027-03",{"yen":5000}]]' && await until(`${q('P', '.mon h2')}.innerText==='2027年4月'`, 7000), pl);
    // 画面に戻った時・店の切りかえ
    await set('P', 2027, 4, 30, 23, 50); await set('Q', 2027, 4, 30, 23, 50); await fresh('P', 'Q'); await seed('P'); await lf('Q', 6); await lf('P', 6); await ev(`(Object.defineProperty(${P('Q')}.document,'hidden',{configurable:true,get:()=>true}),F_Q.contentWindow.setCurrent('b'),1)`); await until(`${P('Q')}.__shomoReady`); await set('P', 2027, 5, 1, 0, 5); await set('Q', 2027, 5, 1, 0, 5); await go('P'); await ev(`(F_Q.contentWindow.setCurrent('a'),1)`); check('ほかの店を見ている間に月が変わっても、戻ると同じ数', await lf('P', 5) && await lf('Q', 5), await two('P', 'Q'));
    await ev(`(Object.defineProperty(${P('Q')}.document,'hidden',{configurable:true,get:()=>true}),${q('Q', 'main')}.setAttribute('data-x','1'),1)`); await tap('Q', '[data-tab=cost]'); await set('Q', 2027, 6, 1, 0, 5); await sleep(5500); const still = await text('Q', '.mon h2'); await ev(`(delete ${P('Q')}.document.hidden,${P('Q')}.document.dispatchEvent(new (${P('Q')}).Event('visibilitychange')),1)`); check('隠れていた画面に戻ると、すぐ新しい月になる', still === '2027年5月' && await until(`${q('Q', '.mon h2')}.innerText==='2027年6月'`, 1000), [still, await text('Q', '.mon h2')]);
    // 時計がずれた端末
    await set('P', 2026, 12, 31, 12); await set('Q', 2026, 12, 31, 12); await set('L', 2026, 6, 10, 12); await set('H', 2027, 5, 10, 12); await set('N', 2026, 12, 31, 12); await fresh('P', 'Q', 'L', 'H'); await seed('P'); await lf('P', 6); for (const n of ['L', 'H', 'Q']) await lf(n, 6);
    await go('L'); check('時計が半年おくれた端末で開けても、全部の端末で同じ数', await lf('P', 5) && await lf('Q', 5) && await lf('H', 5) && await lf('L', 5), await two('P', 'Q', 'L', 'H')); await go('H'); check('時計が4か月進んだ端末で開けても、同じ', await lf('P', 4) && await lf('Q', 4) && await lf('L', 4) && await lf('H', 4), await two('P', 'Q', 'L', 'H')); await go('P'); await go('L');
    check('その後に正しい端末と遅れた端末で開けても、同じ', await lf('P', 2) && await lf('Q', 2) && await lf('L', 2) && await lf('H', 2), await two('P', 'Q', 'L', 'H')); await openF('N'); await until(`${P('N')}.__shomoReady`); check('その後に初めて開いた端末も、同じ数。先の日付の「✓ 開けた」は出したままにしない', await lf('N', 2) && !/✓ \d/.test(await raw('N', '.card[data-i=x11] .face')), [await two('N'), await raw('N', '.card[data-i=x11] .face')]);
    check('画面のエラーが無い', !errs.length, errs.slice(0, 4)); ws.close();
  } finally { br.kill(); server.close(); }
}
(async () => { try { await core(); if (!process.argv.includes('--core')) await screen(); } catch (e) { ng++; console.log('× 止まった', e); } console.log(`${count}件・× ${ng}件`); process.exitCode = ng ? 1 : 0; setTimeout(() => process.exit(), 500); })();
