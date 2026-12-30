/* 消耗品：保存の形と計算（画面・入口・試験で同じ物を使う）　2026-12-30
   考え方
   ・残りの数は、どこにも書かない。「開けた・届いた・数え直し・発注した・もどす」を1回＝記録1件で足し、最後の数え直しからの足し引きで出す。
   ・記録は消さない。「もどす」も、前の記録を指す1件として足す。同じ記録を2台がもどしても、1回と同じ。
   入れ物（core.js の上に乗る。1つの店に、設定が1つと、月ごとの記録）
     shomo~<店>            i:<品>＝その店での設定　own:<分類>＝発注担当　plan:<年-月>＝消耗品の計画の金額（plan:<年-月>:t＝定番）　m:<年-月>＝その月に記録がある印（2＝もっと新しい記録がある時に、後から足された月。時計が遅れた端末など。画面はいつも開いて読む）
     shomo~<店>~<年-月>    d:<年-月-日>＝その日の記録の束 { 記録の番号: 記録 }
   ・1日ぶんを1文書にするのは、読む回数を増やさないため（1回＝1文書だと、初めて開く端末が全部の回数を読む）。
     同じ日に2台が足しても、core.js の合成（項目ごとに足し合わせる）で両方が残る。
   ・月ごとに分けるのは、索引と、開く時に読む量が、大きくなり続けないようにするため。
   台帳（番号・値段・説明）と写真は、どちらの店でも同じ物。合言葉から決まる場所にだけ置く（倉庫と公開の場所には置かない）
     <場所>~x~daicho＝版と分けた数　<場所>~x~daicho~<版>~<n>＝台帳の本体　<場所>~x~daicho~p~<品>＝写真1枚 */
(function (g) {
  'use strict';
  // 前の7つが「消耗品」、後ろの4つが「定番」（消耗品以外で、いつも切らしたくない品）。番号は記録に残るので、並べかえない・後ろに足すだけ
  const CATS = ['FF', '厨房', 'マチカフェ', 'カウンター周辺', '清掃', '事務', 'その他', 'FFの食材', '中華まん', 'マチカフェ原材料', '厨房の食材'], TB = 7, DAY = 864e5;
  const KINDS = ['消耗品', '定番'], kindOf = k => k < TB ? 0 : 1;
  const pad = n => String(n).padStart(2, '0');
  const dayOf = t => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
  const addDay = (s, n) => new Date(Date.parse(s) + n * DAY).toISOString().slice(0, 10);
  const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
  const weekOf = s => addDay(s, -((new Date(s + 'T00:00:00Z').getUTCDay() + 5) % 7));      // 店の週は火曜〜月曜
  const addMonth = (ym, n) => { const [y, m] = ym.split('-').map(Number), d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.toISOString().slice(0, 7); };
  const lastDay = ym => addDay(addMonth(ym, 1) + '-01', -1);
  const isNum = v => typeof v === 'number' && Number.isFinite(v);
  const coll = (sid, ym) => 'shomo~' + sid + (ym ? '~' + ym : '');
  const newId = () => 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 9);

  const spec = {
    split: st => Object.fromEntries(Object.entries(st || {}).map(([k, v]) => [k, JSON.stringify(v)])),
    join: recs => Object.fromEntries(Object.entries(recs).map(([k, d]) => [k, JSON.parse(d)])),
    label: k => k.startsWith('d:') ? '在庫 ' + k.slice(2) + ' の記録' : '在庫 ' + k
  };
  if (g.V2) g.V2.defineSpec('shomo', spec);

  // ---------- 記録を足す ----------
  // e＝{k:種類, i:品, …}。t＝押した時刻（費用の日を決める）、s＝並べる順。
  // s は、その端末がもう見た記録より必ず後にする。端末の時計がずれていても、見た物より前に入りこまない（数え直しの後に開けた分が、消えて見えない）
  function put(store, sid, e, maxS) {
    const t = e.t || Date.now(), ev = Object.assign({}, e, { t, s: Math.max(t, (maxS || 0) + 1) }), id = newId(), day = dayOf(t), ym = day.slice(0, 7);
    const conf = open(store, sid), c = open(store, sid, ym), rec = 'd:' + day;
    const mark = conf.view()['m:' + ym], behind = !!maxS && ym < dayOf(maxS).slice(0, 7);
    if (!mark || (behind && mark !== '2')) conf.setRecs({ ['m:' + ym]: behind ? '2' : '1' });
    const cur = JSON.parse(fresh(c)[rec] || '{}'); cur[id] = ev;
    c.setRecs({ [rec]: JSON.stringify(cur) }, { why: ev.k });
    return Object.assign({ id }, ev);
  }
  // 開き終わる前に一度見た中身を使い回さない（端末の控えが後から入っても、core.js の view は作り直されないため）
  const fresh = c => { c._view = null; return c.view(); };
  // 入れ物は、開き終わるのを待たずに使える（電波が無い時に押しても、すぐ端末に残す）
  // 月の記録は、1日1回の全体の写しを作らない（足すだけの記録で、変える前の中身は1件ごとの履歴に残る。写しを毎日作ると、保存先が1年で数百MB増える）
  function open(store, sid, ym) { const n = coll(sid, ym); store.open(n, 'shomo'); const c = store.colls[n]; if (ym) c._maybeSnapshot = () => {}; return c; }
  const setConf = (store, sid, key, patch) => {
    const c = open(store, sid), cur = c.view()[key], next = Object.assign(cur ? JSON.parse(cur) : {}, patch);
    return c.setRecs({ [key]: JSON.stringify(next) });
  };
  const eventsOf = c => Object.entries(fresh(c)).filter(([k]) => k.startsWith('d:')).flatMap(([, v]) => Object.entries(JSON.parse(v)).map(([id, e]) => Object.assign({ id }, e)));

  // ---------- 記録から、今の数を出す ----------
  const order = (a, b) => a.s - b.s || (a.id < b.id ? -1 : 1);
  function fold(events) {
    const dead = new Set(events.filter(e => e.k === 'undo').map(e => e.r)), items = {}, got = new Set();
    let maxS = 0; events.forEach(e => { if (e.s > maxS) maxS = e.s; });
    const at = i => items[i] || (items[i] = { stock: null, based: false, recount: false, counted: 0, opens: [], orders: [], gaps: [] });
    const live = events.filter(e => e.k !== 'undo' && !dead.has(e.id)).sort(order);
    for (const e of live) {
      const x = at(e.i);
      if (e.k === 'open') { x.opens.push(e); if (isNum(e.n)) { if (x.stock !== null) x.stock -= e.n; } else x.recount = true; }   // 減る数が決まっていない品：押した事だけ残し、残りは「分からない」にする
      else if (e.k === 'order') x.orders.push(e);
      else if (e.k === 'count' || e.k === 'arrive') {
        const first = e.k === 'arrive' && !got.has(e.r);                       // 同じ発注の「届いた」が2台から来ても、足すのは1回
        if (first) { got.add(e.r); if (x.stock !== null && isNum(e.n)) x.stock += e.n; else if (!isNum(e.v)) x.recount = true; }
        if (e.o) x.opens.push(e);                                              // o＝「開けた」と一緒に入れた棚の数（減る数が空の品）。開けた1回に数え、ずれには数えない
        if (isNum(e.v)) {                                                      // 棚で数えた数。ここから数え直す
          if (!e.o && x.stock !== null &&!x.recount && !(e.k === 'arrive' && !isNum(e.n))) { if (e.v !== x.stock) x.gaps.push({ t: e.t, d: e.v - x.stock }); }
          x.stock = e.v; x.based = true; x.counted = e.t; x.recount = false;
        }
      }
    }
    for (const x of Object.values(items)) x.wait = x.orders.filter(o => !got.has(o.id));
    return { items, maxS, live, dead };
  }
  const EMPTY = { stock: null, based: false, recount: false, counted: 0, opens: [], orders: [], gaps: [], wait: [] };
  const state = (F, i) => F.items[i] || EMPTY;
  const known = x => x.stock !== null && !x.recount;                            // 残りが分かっているか
  // 発注の決め方：'auto'＝残りで発注、'man'＝人が決める（日持ちの短い食材。2026-12-30 れんさん「日持ちで分ける」）
  // 初めの決め方は台帳の mode。店ごとに品ごとの切りかえで変えられる。入荷許容の日数からは決めない
  const modeOf = (cfg, c) => cfg.mode || (c && c.mode) || 'auto';
  // 入荷許容（端末の字は「0-015」の形）の日数
  const keep = c => { const m = /^0-(\d{3})$/.exec((c && c.nyu) || ''); return m && +m[1] ? +m[1] : null; };
  // 発注ラインまで減って、まだ発注していない物
  const need = (cfg, x, c) => !!cfg.use && modeOf(cfg, c) === 'auto' && isNum(cfg.line) && known(x) && x.stock <= cfg.line && !x.wait.length;
  // 「開けた」1回で減る数。1個・1枚単位の品（pc）は、入れるまで決めない（null）。ほかは1
  const decOf = (cfg, c) => isNum(cfg.dec) && cfg.dec > 0 ? cfg.dec : c && c.pc ? null : 1;
  // 締時刻（今日の分）。分＝きょうの0時から。0:00 は意味が確かでないので、時刻として使わない
  function cut(c, now) {
    const m = /^(\d{1,2}):(\d{2})$/.exec((c && c.cut) || ''); if (!m) return { k: 'none', o: 1e4 };
    const at = +m[1] * 60 + +m[2]; if (!at) return { k: 'check', o: 1e4 };
    const d = new Date(now), left = at - (d.getHours() * 60 + d.getMinutes());
    return left > 0 ? { k: 'left', left, o: left } : { k: 'past', o: 2e4 + at };   // 並べる順：締切が近い物 → 締時刻が無い物 → 今日の締切が過ぎた物
  }
  const lead = c => { const m = /D\+(\d+)/.exec((c && c.lead) || ''); return m && +m[1] ? +m[1] : null; };   // D+0 は、端末で取扱が無い品などに出る。届く日として使わない
  const late = (x, days, today) => isNum(days) && x.wait.some(o => daysBetween(dayOf(o.t), today) > days);
  // 押し忘れの見張り：その品の、これまでの「開けた」の間の日数だけで見る。間が3回ぶん無い物は「まだ分からない」
  function quiet(x, today) {
    const d = [...new Set(x.opens.map(e => dayOf(e.t)))].sort(), g2 = d.slice(1).map((v, i) => daysBetween(d[i], v));
    const since = d.length ? daysBetween(d[d.length - 1], today) : null, max = g2.length >= 3 ? Math.max(...g2) : null;
    return { since, max, long: max !== null && since > max };
  }

  // ---------- 費用 ----------
  const priceOf = c => c && c.price > 0 ? c.price : null;                       // 値段0は「値段なし」。0円として足さない
  const yenOf = o => isNum(o.p) ? Math.round(o.p * o.n) : null;                // 1件ごとに円にそろえる（週・月・分類の足し算が合う）
  const orders = F => F.live.filter(e => e.k === 'order');
  function sum(list) { let yen = 0, none = 0; list.forEach(o => { const y = yenOf(o); if (y === null) none++; else yen += y; }); return { yen, n: list.length, none }; }
  const between = (list, a, b) => list.filter(o => { const d = dayOf(o.t); return d >= a && d <= b; });
  // その月にかかる週（火〜月）。a〜b＝月の中の分、whole＝月をまたぐ週か
  function weeks(ym) {
    const a = ym + '-01', b = lastDay(ym), out = [];
    for (let w = weekOf(a); w <= b; w = addDay(w, 7)) { const e = addDay(w, 6); out.push({ start: w, end: e, a: w < a ? a : w, b: e > b ? b : e, cross: w < a || e > b }); }
    return out;
  }
  const planPart = (yen, ym, a, b) => isNum(yen) ? Math.round(yen * (daysBetween(a, b) + 1) / +lastDay(ym).slice(8)) : null;

  // ---------- 台帳と写真 ----------
  const base = store => store.space + '~x~daicho';
  const slice = (s, n) => { const a = []; for (let i = 0; i < s.length; i += n) a.push(s.slice(i, i + n)); return a; };
  // f＝{v:版, items:[…], photos:{品:'data:…'}}。写真 → 本体 → 版の順に書く（途中で切れても、前の台帳のまま使える。やり直せばよい）
  async function writeBook(store, f, tell) {
    if (!f || !/^[\w-]{1,40}$/.test(f.v || '') || !Array.isArray(f.items) || !f.items.length || f.items.some(c => !c.id || !c.name || !(c.cat in CATS))) throw new Error('台帳のファイルではありません');
    const w = (id, d) => store.be.txn([], () => ({ writes: { [id]: { n: 1, d } } }));
    const P = Object.entries(f.photos || {}); let n = 0;
    for (const [i, d] of P) { if (!/^data:image\//.test(d) || d.length > 900000) throw new Error('写真の形がちがいます（' + i + '）'); await w(base(store) + '~p~' + i, d); if (tell) tell(++n, P.length); }
    // 前の台帳にあって、新しいファイルに無い品は残す（その品の残り・記録・担当が、画面から消えないように）
    const old = await readBook(store), has = new Set(f.items.map(c => c.id)), items = f.items.concat((old || []).filter(c => !has.has(c.id)));
    const parts = slice(JSON.stringify(items), 200000);
    for (let i = 0; i < parts.length; i++) await w(base(store) + '~' + f.v + '~' + i, parts[i]);
    await w(base(store), JSON.stringify({ v: f.v, parts: parts.length, n: items.length }));
  }
  // 版が同じなら、端末に残した物を使う（読むのは1文書だけ）。電波が無い時も、残した物で開く
  async function readBook(store) {
    const kept = await store.kv.get('db:book').catch(() => null); let m;
    try { m = await store.be.get(base(store)); } catch (e) { if (kept) return kept.items; throw e; }
    if (!m) return null;
    m = JSON.parse(m.d); if (kept && kept.v === m.v) return kept.items;
    const ps = await Promise.all(Array.from({ length: m.parts }, (_, i) => store.be.get(base(store) + '~' + m.v + '~' + i)));
    if (ps.some(p => !p)) throw new Error('台帳がそろっていません');
    const items = JSON.parse(ps.map(p => p.d).join('')); store.kv.set('db:book', { v: m.v, items }).catch(() => {});
    return items;
  }
  async function readPhoto(store, c) {
    const key = 'dp:' + c.id, kept = await store.kv.get(key).catch(() => null); if (kept && kept.h === (c.ph || '')) return kept.d;
    const r = await store.be.get(base(store) + '~p~' + c.id); if (!r) return '';
    store.kv.set(key, { h: c.ph || '', d: r.d }).catch(() => {}); return r.d;
  }

  // 控えの書き出し（入口の ⚙ →「控えを書き出す」）：設定と、記録がある月の全部
  async function exportAll(store, sid) {
    const all = async ym => spec.join(fresh(await open(store, sid, ym).ready)), out = { conf: await all(), months: {} };
    for (const k of Object.keys(out.conf)) if (k.startsWith('m:')) out.months[k.slice(2)] = await all(k.slice(2));
    return out;
  }

  // NW-7（コーダバー）。台帳の印刷と同じく、発注コード6桁の前後に A
  const NW = { 0: '0000011', 1: '0000110', 2: '0001001', 3: '1100000', 4: '0010010', 5: '1000010', 6: '0100001', 7: '0100100', 8: '0110000', 9: '1001000', A: '0011010' };
  function bars(code) {
    if (!/^\d{6}$/.test(code || '')) return null; let x = 12; const r = [];
    for (const ch of 'A' + code + 'A') { [...NW[ch]].forEach((w, j) => { const t = w === '1' ? 3 : 1; if (j % 2 === 0) r.push([x, t]); x += t; }); x++; }
    return { w: x + 11, r };
  }

  // JAN（EAN-13）。検査の数が合わない物は出さない
  const E = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' '), EP = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' ');
  function jan(d) {
    if (!/^\d{13}$/.test(d || '') || [...d].reduce((a, v, i) => a + v * (i % 2 ? 3 : 1), 0) % 10) return null;
    const inv = s => [...s].map(c => 1 - c).join(''), G = s => [...inv(s)].reverse().join('');
    let b = '101'; for (let i = 1; i < 7; i++) b += EP[d[0]][i - 1] === 'L' ? E[d[i]] : G(E[d[i]]);
    b += '01010'; for (let i = 7; i < 13; i++) b += inv(E[d[i]]); b += '101';
    return { w: 117, r: [...b.matchAll(/1+/g)].map(m => [m.index + 11, m[0].length]) };
  }

  g.Shomo = { CATS, TB, KINDS, kindOf, known, modeOf, keep, decOf, cut, jan, coll, spec, put, open, setConf, eventsOf, fold, state, need, lead, late, quiet, priceOf, yenOf, orders, sum, between, weeks, planPart,
    writeBook, readBook, readPhoto, exportAll, bars, dayOf, addDay, addMonth, lastDay, weekOf, daysBetween, isNum };
  if (typeof module !== 'undefined') module.exports = g.Shomo;
})(typeof window !== 'undefined' ? window : globalThis);
