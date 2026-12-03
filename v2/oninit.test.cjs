'use strict';
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const vm = require('node:vm');

const 版 = {
  '80f4aaa': 旧版('80f4aaa'),
  '28b76af': 旧版('28b76af'),
  '今回': readFileSync(path.join(__dirname, 'core.js'), 'utf8')
};
const 対象 = process.env.ONINIT_BASE || '今回';
const 比較 = process.env.ONINIT_STREAM?.split(',') || [];
if (対象 === '変更前' || 比較.includes('変更前')) {
  版.変更前 = readFileSync(path.join(__dirname, '../.tmp1203/core-before-overlap.cjs'), 'utf8');
}
const 一巡 = () => new Promise(resolve => setImmediate(resolve));
function 旧版(名前) {
  return execFileSync('git', ['show', 名前 + ':v2/core.js'], { cwd: __dirname, encoding: 'utf8' });
}
function 乱数(種) {
  return () => ((種 = (Math.imul(1664525, 種) + 1013904223) >>> 0) / 4294967296);
}
const 記録 = (rev, d = String(rev), del = false) => ({ rev, d, del });
const 索引 = (seq, recs, dels = {}) => ({ seq, recs, dels });

async function 準備(名前 = 対象) {
  let 時刻 = 0, 番号 = 0, 受信;
  const 時計 = new Map(), 接続 = new EventTarget(), navigator = { onLine: true };
  const env = {
    console: { warn() {}, error: console.error }, navigator,
    addEventListener: 接続.addEventListener.bind(接続),
    document: { addEventListener() {} },
    setTimeout(fn, ms) { 時計.set(++番号, { fn, 時: 時刻 + ms }); return 番号; },
    clearTimeout(id) { 時計.delete(id); }
  };
  env.window = env;
  vm.runInNewContext(版[名前] || 旧版(名前), env);
  const 雲 = new env.V2.MemoryCloud();
  const 保存先 = 雲.device();
  保存先.watch = (_id, cb) => { 受信 = cb; return () => { 受信 = null; }; };
  const 店 = new env.V2.Store({ backend: 保存先, space: '試験', snapshot: false });
  const 開く = 店.open('試験', 'g');
  const 入れ物 = 店.colls['試験'];
  const id = (種類, 名) => 店.id(種類, '試験', 名);
  await 一巡();
  return {
    雲, 保存先, 店, 入れ物, id, 開く, 時計,
    時刻: () => 時刻,
    届く: idx => 受信(idx),
    接続する(on) {
      navigator.onLine = on;
      接続.dispatchEvent(new Event(on ? 'online' : 'offline'));
    },
    async 進む(差) {
      const 末 = 時刻 + 差;
      await 一巡();
      for (;;) {
        const 次 = [...時計].filter(([, t]) => t.時 <= 末).sort((a, b) => a[1].時 - b[1].時)[0];
        if (!次) break;
        時計.delete(次[0]);
        時刻 = 次[1].時;
        次[1].fn();
        await 一巡();
      }
      時刻 = 末;
      await 一巡();
    }
  };
}


test('失敗と遅延のある索引を60回または120秒送り続ける', { skip: !比較.length }, async t => {
  for (const 件数 of [1000, 300, 100]) for (const 失敗率 of [0.01, 0.001, 0.05]) {
    for (const 間隔 of [200, 1000]) for (const 送信 of ['60回', '120秒']) for (const 更新 of [false, true]) {
      const 結果 = {};
      const 回数 = 送信 === '60回' ? 60 : 120000 / 間隔;
      const 名 = Array.from({ length: 件数 }, (_, i) => '記録' + i);
      const 固定 = Object.fromEntries(名.map(k => [k, 1]));
      for (const v of 比較) {
        const 時間 = [];
        let 取得数 = 0, 送信中に開いた数 = 0;
        for (let 回 = 0; 回 < 10; 回++) {
          const r = await 準備(v), c = r.入れ物, 次 = 乱数(1203 + 回);
          const 番号 = new Map(名.map((k, i) => [r.id('r', k), i]));
          const 乱数列 = 名.map(() => 乱数(Math.floor(次() * 4294967296)));
          const 待ち = new Map();
          let 開いた時, seq = 1;
          c.onChange(遠隔 => {
            if (遠隔 && c.synced && 開いた時 === undefined && Object.keys(c.view()).length === 件数) 開いた時 = r.時刻();
          });
          r.保存先.get = id => {
            取得数++;
            const i = 番号.get(id), 次の値 = 乱数列[i];
            const rev = 更新 && i === 0 ? seq : 1;
            const 失敗 = 次の値() < 失敗率;
            const 時 = r.時刻() + 300 + Math.floor(次の値() * 28) * 100;
            if (!待ち.has(時)) {
              待ち.set(時, new Promise(resolve => r.時計.set(Symbol(), {
                時, fn() { 待ち.delete(時); resolve(); }
              })));
            }
            return 待ち.get(時).then(() => {
              if (失敗) throw Error('取得失敗');
              return 記録(rev);
            });
          };
          for (; seq <= 回数; seq++) {
            r.届く(索引(seq, 更新 ? { ...固定, [名[0]]: seq } : 固定));
            if (seq < 回数) await r.進む(間隔);
          }
          await r.進む(120000);
          if (開いた時 !== undefined) {
            時間.push(開いた時);
            送信中に開いた数 += Number(開いた時 <= (回数 - 1) * 間隔);
          }
        }
        時間.sort((a, b) => a - b);
        const 下 = Math.floor((時間.length - 1) / 2), 上 = Math.ceil((時間.length - 1) / 2);
        結果[v] = [時間.length, 送信中に開いた数, 時間.length ? (時間[下] + 時間[上]) / 2 : null, 時間.at(-1) ?? null, 取得数];
      }
      t.diagnostic(JSON.stringify({ 件数, 失敗率, 間隔, 送信, 更新, ...結果 }));
    }
  }
});

test('開く前の成功分を隠し、版を確認して足りない分だけ読む', async () => {
  const r = await 準備(), c = r.入れ物, 読み = [], 表示 = [];
  c.onChange(遠隔 => { if (遠隔) 表示.push({ ...c.view() }); });
  r.保存先.get = async id => {
    読み.push(id);
    if (id === r.id('r', '待つ') && 読み.length <= 4) throw Error('取得失敗');
    return 記録(id === r.id('r', '更新') && 読み.length > 4 ? 2 : 1);
  };
  r.届く(索引(1, { 残る: 1, 更新: 1, 外れる: 1, 待つ: 1 }));
  await 一巡();
  assert.equal(c.synced, false);
  assert.deepEqual({ ...c.view() }, {});
  assert.deepEqual(表示, []);
  r.届く(索引(2, { 残る: 1, 更新: 2, 待つ: 1 }));
  await 一巡();
  assert.deepEqual(読み.slice(4), [r.id('r', '更新'), r.id('r', '待つ')]);
  assert.deepEqual(表示, [{ 残る: '1', 更新: '2', 待つ: '1' }]);
  assert.equal(c.idxSeq, 2);
});

test('索引が一度しか来なくても、2・5・15・30・60秒、その後は5分間隔で再試行して開く', async () => {
  const r = await 準備(), c = r.入れ物, 時間 = [], 表示 = [];
  let 残る = 0;
  c.onChange(遠隔 => { if (遠隔) 表示.push({ ...c.view() }); });
  r.保存先.get = async id => {
    if (id === r.id('r', '残る')) { 残る++; return 記録(1); }
    時間.push(r.時刻());
    if (時間.length < 8) throw Error('取得失敗');
    return 記録(1);
  };
  r.届く(索引(1, { 残る: 1, 待つ: 1 }));
  await 一巡();
  await r.進む(711999);
  assert.deepEqual(時間, [0, 2000, 7000, 22000, 52000, 112000, 412000]);
  assert.deepEqual(表示, []);
  await r.進む(1);
  assert.deepEqual(時間, [0, 2000, 7000, 22000, 52000, 112000, 412000, 712000]);
  assert.equal(残る, 1);
  assert.equal(c.synced, true);
  assert.deepEqual(表示, [{ 残る: '1', 待つ: '1' }]);
  assert.equal(c._got, null);
});

test('切断中は再試行せず、再接続後の索引で受信する', async () => {
  const r = await 準備(), c = r.入れ物;
  let 読み = 0;
  r.保存先.get = async () => { if (++読み === 1) throw Error('取得失敗'); return 記録(1); };
  await c._onIndex(索引(1, { 甲: 1 }));
  r.接続する(false);
  await r.進む(2000);
  r.接続する(true);
  await r.進む(60000);
  assert.equal(読み, 1);
  await c._onIndex(索引(2, { 甲: 1 }));
  await r.進む(60000);
  assert.equal(読み, 2);
  assert.equal(c.synced, true);
});

test('再試行の遅い読みより、新しい索引の削除と除外を優先する', async () => {
  const r = await 準備(), c = r.入れ物;
  let 終える, 読み = 0;
  r.保存先.get = async id => {
    if (id === r.id('r', '待つ')) {
      if (++読み === 1) throw Error('取得失敗');
      return new Promise(resolve => { 終える = resolve; });
    }
    return 記録(1);
  };
  await c._onIndex(索引(1, { 削除: 1, 外れる: 1, 待つ: 1 }));
  await r.進む(2000);
  assert.equal(typeof 終える, 'function');
  r.保存先.get = async () => 記録(2, '', true);
  await c._onIndex(索引(2, { 削除: 2 }, { 削除: 1 }));
  終える(記録(1));
  await r.進む(60000);
  assert.deepEqual({ ...c.view() }, {});
  assert.equal(c.recs.削除.rev, 2);
  assert.equal(c.idxSeq, 2);
  assert.equal(読み, 2);
});

test('古い番の成功分を使い、後から返る古い版と索引から外れた記録は使わない', async () => {
  const r = await 準備(), c = r.入れ物, 終える = new Map(), 読んだ名 = [];
  r.保存先.get = id => new Promise((resolve, reject) => {
    終える.set(id, resolve);
    if (id === r.id('r', '待つ')) reject(Error('取得失敗'));
  });
  const 一 = c._onIndex(索引(1, { 甲: 1, 外れる: 1, 待つ: 1 }));
  const 古い甲 = 終える.get(r.id('r', '甲'));
  const 外れる = 終える.get(r.id('r', '外れる'));
  const 二 = c._onIndex(索引(2, { 甲: 2, 待つ: 1 }));
  終える.get(r.id('r', '甲'))(記録(2));
  await 二;
  const 三 = c._onIndex(索引(3, { 甲: 2, 乙: 1, 待つ: 1 }));
  const 古い乙 = 終える.get(r.id('r', '乙'));
  const 四 = c._onIndex(索引(4, { 甲: 2, 乙: 1, 待つ: 1 }));
  終える.get(r.id('r', '乙'))(null);
  await 四;
  古い甲(記録(1)); 外れる(記録(1)); 古い乙(記録(1));
  await Promise.all([一, 三]);
  r.保存先.get = async id => {
    読んだ名.push(id);
    return 記録(1);
  };
  await c._onIndex(索引(5, { 甲: 2, 乙: 1, 待つ: 1 }));
  assert.deepEqual(読んだ名, [r.id('r', '待つ')]);
  assert.deepEqual({ ...c.view() }, { 甲: '2', 乙: '1', 待つ: '1' });
});

for (const [名前, 失敗回数, 止まる, 切断] of [
  ['失敗1回', 1], ['失敗2回', 2], ['失敗4回', 4], ['ずっと失敗', Infinity],
  ['再試行が返らない', 1, true], ['失敗後に切れて索引が来ない', 1, false, true]
]) {
  test('先の番の全部成功で開く／' + 名前, async () => {
    for (const 版名 of ['28b76af', 対象]) {
      const r = await 準備(版名), c = r.入れ物, 表示 = [];
      const recs = Object.fromEntries(Array.from({ length: 20 }, (_, i) => ['k' + i, 1]));
      let 版 = 1, 読み = 0, 回復 = false;
      c.onChange(遠隔 => { if (遠隔 && c.synced) 表示.push([r.時刻(), { ...c.view() }]); });
      r.保存先.get = async id => {
        const 甲 = id === r.id('r', 'k1'), 今の版 = 甲 ? 版 : 1;
        const 回 = 甲 ? ++読み : 0, 初回 = r.時刻() < 900;
        const 失敗 = !回復 && 甲 && 回 >= 2 && 回 < 2 + 失敗回数;
        if (!回復 && 止まる && 甲 && 回 === 3) return new Promise(() => {});
        await new Promise(resolve => r.時計.set(Symbol(), {
          時: r.時刻() + (初回 ? 3000 : 100), fn: resolve
        }));
        if (失敗) throw Error('取得失敗');
        return 記録(今の版);
      };
      r.届く(索引(1, recs));
      await r.進む(1000);
      版 = 2;
      r.届く(索引(2, { ...recs, k1: 2 }));
      if (切断) {
        await r.進む(1000);
        r.接続する(false);
        await r.進む(1500);
        r.接続する(true);
      }
      await r.進む(600000 - r.時刻());
      const 最初 = Object.fromEntries(Object.keys(recs).map(k => [k, '1']));
      assert.deepEqual(表示, [[3000, 最初]], 版名);
      回復 = true;
      r.届く(索引(3, { ...recs, k1: 2 }));
      await r.進む(100);
      assert.deepEqual({ ...c.view() }, { ...最初, k1: '2' }, 版名);
    }
  });
}

test('先の番で開いた後に返る失敗の番で、表示と版を戻さない', async () => {
  const r = await 準備(), c = r.入れ物, 待ち = [];
  r.保存先.get = () => new Promise((resolve, reject) => 待ち.push({ resolve, reject }));
  const 先 = c._onIndex(索引(1, { 甲: 1, 乙: 1 }));
  const 失敗 = c._onIndex(索引(2, { 甲: 2, 乙: 2, 失敗: 1 }));
  const 別の失敗 = c._onIndex(索引(3, { 失敗: 1 }));
  待ち[5].reject(Error('取得失敗'));
  await 別の失敗;
  待ち[0].resolve(記録(1)); 待ち[1].resolve(記録(1));
  await 先;
  assert.deepEqual({ ...c.view() }, { 甲: '1', 乙: '1' });
  r.保存先.get = async () => 記録(3);
  await c._onIndex(索引(4, { 甲: 3, 乙: 3 }));
  待ち[2].resolve(記録(2)); 待ち[3].resolve(記録(2)); 待ち[4].reject(Error('取得失敗'));
  await 失敗;
  assert.deepEqual({ ...c.view() }, { 甲: '3', 乙: '3' });
});

test('購読を止めると再試行を取り消し、進行中の失敗でも予約しない', async () => {
  for (const 読みの途中 of [false, true]) {
    const r = await 準備(), c = r.入れ物;
    let 読み = 0, 失敗;
    r.保存先.get = () => new Promise((resolve, reject) => { 読み++; 失敗 = reject; });
    r.届く(索引(1, { 甲: 1 }));
    if (読みの途中) c.unsub();
    失敗(Error('取得失敗'));
    await 一巡();
    if (!読みの途中) {
      assert.equal(r.時計.has(c._initT), true);
      c.unsub();
    }
    assert.equal(r.時計.has(c._initT), false);
    await r.進む(3600000);
    assert.equal(読み, 1);
  }
});

test('300件の読みが1時間すべて失敗する場合の取得数', async t => {
  const recs = Object.fromEntries(Array.from({ length: 300 }, (_, i) => ['k' + i, 1]));
  for (const [間隔, 変更前, 変更後] of [[0, 36600, 5100], [60000, 90000, 90000]]) {
    const 結果 = {};
    for (const 版名 of ['1f3dfd2', 対象]) {
      const r = await 準備(版名);
      let 読み = 0;
      r.保存先.get = async () => {
        読み++;
        await new Promise(resolve => r.時計.set(Symbol(), { 時: r.時刻() + 200, fn: resolve }));
        throw Error('取得失敗');
      };
      r.届く(索引(1, recs));
      if (間隔) for (let seq = 2; seq <= 60; seq++) {
        await r.進む(間隔);
        r.届く(索引(seq, { ...recs, k0: seq }));
      }
      await r.進む(3600000 - r.時刻());
      assert.equal(r.入れ物.synced, false);
      結果[版名] = 読み;
    }
    t.diagnostic(JSON.stringify({ 間隔, ...結果 }));
    assert.deepEqual([結果['1f3dfd2'], 結果[対象]], [変更前, 変更後]);
  }
});

test('保存2回・削除・追加・別索引の順を変える2000回', t => でたらめ(t, 2000, false));
test('失敗する索引を送り続けながら操作の順を変える2000回', t => でたらめ(t, 2000, true));

async function でたらめ(t, 回数, 連続) {
  const 次 = 乱数(連続 ? 1204 : 1203);
  const 結果 = { 届いた記録の消え: 0, 自分の入力の消え: 0, 削除の戻り: 0, 古い版での上書き: 0 };
  for (let i = 0; i < 回数; i++) {
    const r = await 準備(), c = r.入れ物;
    const 置く = (名, doc) => { r.雲.docs[r.id('r', 名)] = doc; };
    置く('削除', 記録(1)); 置く('甲', 記録(1)); 置く('乙', 記録(1));
    r.雲.docs[r.id('i')] = 索引(3, { 削除: 1, 甲: 1, 乙: 1 });
    c.recs.削除 = 記録(1);
    const 読む = r.保存先.get.bind(r.保存先);
    r.保存先.get = id => id === r.id('r', '待つ') ? Promise.reject(Error('取得失敗')) : 読む(id);
    await c._onIndex(索引(1, { 削除: 1, 甲: 1, 待つ: 1 }));
    const get = 読む;
    r.保存先.get = async id => {
      const 待つ = id === r.id('r', '待つ');
      const doc = 待つ ? null : await get(id);
      await new Promise(resolve => r.時計.set(Symbol(), { 時: r.時刻() + 1 + Math.floor(次() * 30), fn: resolve }));
      if (待つ) throw Error('取得失敗');
      return doc;
    };
    const 受信一 = c._onIndex(索引(2, { 削除: 1, 甲: 1, 乙: 1 }));
    let 受信二, 保存 = { ...c.view() }, 削除した = false, 入力した = false;
    let 入力が消えた = false, 削除が戻った = false, 乙の版 = 0;
    const 見えた = new Set(), 消えた = new Set();
    c.onChange(遠隔 => {
      if (!遠隔) return;
      保存 = { ...c.view() };
      for (const 名 of ['甲', '乙']) {
        if (保存[名] !== undefined) 見えた.add(名);
        else if (見えた.has(名)) 消えた.add(名);
      }
      if ((c.recs.乙?.rev || 0) < 乙の版) 結果.古い版での上書き++;
      乙の版 = c.recs.乙?.rev || 0;
      if (削除した && 保存.削除 !== undefined) 削除が戻った = true;
      if (入力した && 保存.入力 !== '二') 入力が消えた = true;
    });
    const 操作 = [
      () => c.setRecs({ ...保存, 入力: '一' }, { deleteMissing: true }),
      () => { c.setRecs({ ...保存, 入力: '二' }, { deleteMissing: true }); 入力した = true; },
      () => { c.setRecs({ 削除: null }); delete 保存.削除; 削除した = true; },
      () => { c.setRecs({ 追加: '追加' }); 保存.追加 = '追加'; },
      () => { 置く('乙', 記録(2)); 受信二 = c._onIndex(索引(3, { 削除: 1, 甲: 1, 乙: 2 })); }
    ];
    const 時間 = 操作.map(() => Math.floor(次() * 40));
    時間[1] = Math.max(時間[0] + 1, 時間[1]);
    const 予定 = 操作.map((fn, j) => [時間[j], fn]);
    if (連続) for (let j = 0; j < 12; j++) {
      予定.push([j * 3, () => r.届く(索引(10 + j, { 削除: 1, 甲: 1, 乙: 受信二 ? 2 : 1, 待つ: 1 }))]);
    }
    for (const [時, fn] of 予定.sort((a, b) => a[0] - b[0])) {
      await r.進む(時 - r.時刻());
      fn();
    }
    await r.進む(100);
    await Promise.all([受信一, 受信二]);
    if (連続) {
      const 最後 = c._onIndex(索引(22, { 削除: 1, 甲: 1, 乙: 2 }));
      await r.進む(100);
      await 最後;
      assert.equal(c.synced, true);
    }
    await r.店.flush();
    const 表示 = c.view();
    const 取る = 名 => r.雲.docs[r.id('r', 名)];
    結果.届いた記録の消え += ['甲', '乙'].filter(名 => 消えた.has(名) || 表示[名] === undefined || 取る(名).del).length;
    結果.自分の入力の消え += Number(入力が消えた || 表示.入力 !== '二' || 表示.追加 !== '追加'
      || 取る('入力')?.d !== '二' || 取る('追加')?.d !== '追加');
    結果.古い版での上書き += Number(c.recs.乙?.rev !== 2 || 表示.乙 !== '2');
    結果.削除の戻り += Number(削除が戻った || 表示.削除 !== undefined || !取る('削除').del);
  }
  t.diagnostic(JSON.stringify({ 回数, ...結果 }));
  assert.deepEqual(Object.values(結果), [0, 0, 0, 0]);
}

test('件数・失敗率ごとに10回ずつ、3版の索引数と取得数を比べる', async t => {
  const 行 = [];
  for (const 件数 of [100, 300, 1000]) for (const 失敗率 of [0.001, 0.01, 0.05]) {
    const 結果 = {};
    for (const 名前 of Object.keys(版)) {
      let 索引数 = 0, 取得数 = 0, 開いた数 = 0;
      for (let 回 = 0; 回 < 10; 回++) {
        const r = await 準備(名前), c = r.入れ物;
        const recs = Object.fromEntries(Array.from({ length: 件数 }, (_, i) => ['記録' + i, 1]));
        const 取得回数 = new Map();
        const 次 = 乱数(1203 + 回), 失敗表 = new Map();
        for (const 名 of Object.keys(recs)) {
          失敗表.set(r.id('r', 名), Array.from({ length: 40 }, () => 次() < 失敗率));
        }
        r.保存先.get = async id => {
          const 回 = 取得回数.get(id) || 0;
          取得回数.set(id, 回 + 1);
          取得数++;
          if (失敗表.get(id)[回]) throw Error('取得失敗');
          return 記録(1);
        };
        for (let seq = 1; seq <= 20 && Object.keys(c.view()).length < 件数; seq++) {
          索引数++;
          r.届く(索引(seq, recs));
          await 一巡();
          await r.進む(1000);
        }
        開いた数 += Number(c.synced && Object.keys(c.view()).length === 件数);
      }
      結果[名前] = [索引数, 取得数, 開いた数];
    }
    行.push({ 件数, 失敗率, ...結果 });
  }
  for (const 値 of 行) t.diagnostic(JSON.stringify(値));
  assert.ok(行.every(値 => 値.今回[2] === 10 && 値.今回[1] <= 値['28b76af'][1]));
});

test('200ms・1000msおきの索引で最初の表示時間と取得数を比べる', async t => {
  for (const 同じ版は同じ遅延 of [true, false]) {
  for (const 間隔 of [200, 1000]) {
    const 結果 = {};
    for (const 名前 of Object.keys(版)) {
      const 時間 = [];
      let 取得数 = 0;
      for (let 回 = 0; 回 < 10; 回++) {
        const r = await 準備(名前), c = r.入れ物, 次 = 乱数(1203 + 回);
        const 名 = ['変わる', '同じ甲', '同じ乙'];
        const recs = Object.fromEntries(名.map(k => [k, 1]));
        const 取得時間 = Array.from({ length: 20 }, () => 名.map(() => 300 + Math.floor(次() * 2701)));
        let seq = 0;
        c.onChange(遠隔 => { if (遠隔 && c.synced && 表示時 === undefined) 表示時 = r.時刻(); });
        let 表示時;
        r.保存先.get = async id => {
          const 番 = 名.findIndex(k => id === r.id('r', k));
          const rev = 番 === 0 ? seq : 1;
          const ms = 取得時間[同じ版は同じ遅延 ? rev - 1 : seq - 1][番];
          取得数++;
          await new Promise(resolve => r.時計.set(Symbol(), { 時: r.時刻() + ms, fn: resolve }));
          return 記録(rev);
        };
        for (seq = 1; seq <= 20;) {
          r.届く(索引(seq, { ...recs, 変わる: seq }));
          await r.進む(間隔);
          seq++;
        }
        await r.進む(3000);
        assert.equal(c.recs.変わる.rev, 20);
        時間.push(表示時);
      }
      時間.sort((a, b) => a - b);
      結果[名前] = [(時間[4] + 時間[5]) / 2, 時間[9], 取得数];
    }
    t.diagnostic(JSON.stringify({ 間隔, 同じ版は同じ遅延, ...結果 }));
    assert.ok(結果.今回.every((値, i) => 値 <= 結果['28b76af'][i]));
  }
  }
});
