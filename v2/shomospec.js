/* 消耗品：保存の形と計算（画面・入口・試験で同じ物を使う）　2026-12-30
   考え方
   ・残りの数は、どこにも書かない。「開けた・数え直し・発注した・もどす」を1回＝記録1件で足し、最後の数え直しからの足し引きで出す。
   ・発注した分は、届く日の0時から、計算で残りに足す（2026-12-31 れんさん「届いてないものを届いたらボタン押すのは無駄な手数」）。足した事は書きこまない＝何台で見ても1回だけ。
     発注の記録に、押した時の due＝届く日 と add＝増える未開封の数 を入れておく（後で日数の設定を変えても、前の発注は動かない）。無い時は、勝手に決めない。
     後から決めた時は 'due'、来なかった時は 'miss' の記録を1件足す。前の版の「届いた」（'arrive'）の記録がある発注は、自動では足さない。
     数えた時（'count'）は、z＝まだ棚に無い発注、y＝もう棚に入っている発注 を一緒に残す。足すのが数える前か後かを、端末の時計ではなくこれで決める。
     zd＝「まだ」と答えた届く日。その端末がまだ受け取っていなかった、同じ日に届く発注にも「まだ」を当てる。
     zh＝届く日を4日以上過ぎて「まだ」と答えた発注の番号。
     y と z は、後から数えた方の答えが勝つ。答えが無い数え方（その発注をまだ知らない端末）は、届く日が前の日までの分だけ「棚に入っている」と決め、当日の分は次に数える時にまた聞く。
   ・記録は消さない。「もどす」も、前の記録を指す1件として足す。同じ記録を2台がもどしても、1回と同じ。
   ・数えていない品も使える（2026-12-31 れんさん「今のまま、開けたを押したら発注で使える形にして欲しい。数を数えないと使い始めれない」）。
     残りか発注ラインが空の品は、最後の発注（か「まだある」＝'have' の記録）の後に「開けた」を押した回数 used が1つでもあれば「発注する」に出す。両方入れたら、その時から残りと発注ラインで決める。
     発注する数の案は、開けた分（units＝減る数の合計）から出す。最大をこえた分は、発注の記録に ru・rc＝残りの分・回数 を入れて、次に出す。
     発注した物が届く日までは busy＝出さずに、押した回数だけ覚えておく。
     発注と「まだある」の記録には、その端末が知っていた「開けた」の番号 op を付ける。知らなかった分（電波の無い端末で押した物）は、後から届いた時に消さずに残す（2026-12-31）。残りの数には関係しない。op が無い前の版の記録は、前のとおりに読む。
     「開けた」が何の1回か（1発注ぶん／中の1つ）は、台帳の字から決めない。人が選んだ時だけ、設定に u＝1（1発注ぶん）か per（1発注で届く数）を入れる。
     発注の数が、袋でなく中の個数の品（品名が「1個」「1枚」＝pc で、最低と追加が同じ2以上など。lotOf。袋や箱で頼む品は、最低2・追加2でも1回＝1）は、「1袋 開けた＝その数」を初めの見方にして、発注する数の案を出す。人が確かめたら dec＝その数・per＝1 を入れる（前の版もそのまま読める）。
     この品は、棚の残り・発注ライン・届いて足す数・開けて減る数を、全部「中の個数」で数える。確かめるまでは、残りから勝手に引かない（棚の数を聞く）。
   入れ物（core.js の上に乗る。1つの店に、設定が1つと、月ごとの記録）
     shomo~<店>            i:<品>＝その店での設定　own:<分類>＝発注担当　plan:<年-月>＝消耗品の計画の金額（plan:<年-月>:t＝定番）　m:<年-月>＝その月に記録がある印（2＝もっと新しい記録がある時に、後から足された月。時計が遅れた端末など。画面はいつも開いて読む）　l:<発注の年-月>:<届く年-月>＝その月の発注に、後の月に届く物がある印
     shomo~<店>~<年-月>    d:<年-月-日>＝その日の記録の束 { 記録の番号: 記録 }
   貸し借り（近くの店と。2027-01-01 れんさん「貸し借りを近くの店舗と行ってて、それを把握できるタブも追加して欲しい」）＝設定の入れ物に1件ずつ（何か月たっても、返るまで必ず読めるように、月ごとの記録には入れない）
     ka:<番号>＝貸した・借りた1件 {d:'out'貸した|'in'借りた, to:相手の店, i:台帳の品（無い品は空）, nm:品名, n:数, u:数え方, z:1＝残りも動かす, t, s, due:返す約束の日, m:メモ, off:取り消した時刻}
     kb:<貸し借りの番号>:<番号>＝返った・返した1回 {n, x:1＝物以外で済んだ, z, t, s, off}。返っていない数は、いつも計算で出す（2台が同時に「返った」を押しても、元の数をこえて足さない）
   ・1日ぶんを1文書にするのは、読む回数を増やさないため（1回＝1文書だと、初めて開く端末が全部の回数を読む）。
     同じ日に2台が足しても、core.js の合成（項目ごとに足し合わせる）で両方が残る。
   ・月ごとに分けるのは、索引と、開く時に読む量が、大きくなり続けないようにするため。
   発注の決まり（shomo~<店> の rule）＝締時刻・ふつうの日数・発注できない曜日。変えても、前に押した発注の届く日は変わらない（押した時の due・od・rule を記録に残すため）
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
  const put = (store, sid, e, maxS) => putAll(store, sid, [e], maxS)[0];
  // 何件かを一度に足す（まとめて発注・まとめてもどす）。同じ日の分は1回の書きこみ＝途中で切れて半分だけ入る事が無い
  function putAll(store, sid, list, maxS) {
    const conf = open(store, sid), view = conf.view(), marks = {}, days = {}, out = []; let s = maxS || 0, months = null;
    for (const e of list) {
      const t = e.t || Date.now(), day = dayOf(t), ym = day.slice(0, 7), behind = !!maxS && ym < dayOf(maxS).slice(0, 7), k = 'm:' + ym, mark = marks[k] || view[k];
      s = Math.max(t, s + 1); const ev = Object.assign({}, e, { t, s }), id = newId();
      if (!mark || (behind && mark !== '2')) marks[k] = behind ? '2' : '1';
      // 発注した月より後の月に届く発注：その印を付ける。後で開く端末が、その月の発注まで読みに行くため（印が先、記録が後）
      if (ev.due && (ev.k === 'order' || ev.k === 'due')) {
        if (ev.k === 'due' && !months) { months = {}; const pre = coll(sid) + '~'; for (const n of Object.keys(store.colls)) if (n.startsWith(pre)) eventsOf(store.colls[n]).forEach(o => { if (o.k === 'order') months[o.id] = n.slice(pre.length); }); }
        const om = ev.k === 'order' ? ym : months[ev.r], l = 'l:' + om + ':' + ev.due.slice(0, 7); if (om && ev.due.slice(0, 7) > om && !view[l]) marks[l] = '1';
      }
      (days[day] = days[day] || {})[id] = ev; out.push(Object.assign({ id }, ev));
    }
    if (Object.keys(marks).length) conf.setRecs(marks);
    for (const [day, add] of Object.entries(days)) { const c = open(store, sid, day.slice(0, 7)), rec = 'd:' + day, cur = JSON.parse(fresh(c)[rec] || '{}'); c.setRecs({ [rec]: JSON.stringify(Object.assign(cur, add)) }, { why: Object.values(add)[0].k }); }
    return out;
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
  const OPD = 30 * DAY;                                                         // 知らなかった「開けた」を残すのは、30日前まで（どの端末も、今月と先月は必ず読んでいる）
  const seenOf = (x, t) => x.pend.filter(p => p.t > t - OPD).map(p => p.id);    // 発注・「まだある」の記録に付ける op
  const LATE = 3;                                                               // おくれているかもしれないと見る日数
  const order = (a, b) => a.s - b.s || (a.id < b.id ? -1 : 1);
  function fold(events, today) {
    today = today || dayOf(Date.now());
    const dead = new Set(events.filter(e => e.k === 'undo').map(e => e.r)), items = {}, got = new Set();
    let maxS = 0; events.forEach(e => { if (e.s > maxS) maxS = e.s; });
    const at = i => items[i] || (items[i] = { stock: null, based: false, recount: false, counted: 0, opens: [], orders: [], gaps: [], used: 0, units: 0, pend: [], anc: false, busy: false });
    // 「開けた」を1回おぼえる／発注か「まだある」で区切る。区切った端末が知らなかった分だけ残す
    const press = (x, e) => { const n = e.k === 'open' && isNum(e.n) ? e.n : 1; x.opens.push(e); x.pend.push({ id: e.id, t: e.t, n }); x.used++; x.units += n; };
    const close = (x, e) => { x.pend = e.op ? x.pend.filter(p => p.t > e.t - OPD && !e.op.includes(p.id)) : []; x.used = (e.rc || 0) + x.pend.length; x.units = x.pend.reduce((a, p) => a + p.n, e.ru || 0); x.anc = true; };
    const live = events.filter(e => e.k !== 'undo' && !dead.has(e.id)).sort(order);
    const missed = new Set(live.filter(e => e.k === 'miss').map(e => e.r)), old = new Set(live.filter(e => e.k === 'arrive').map(e => e.r)), late = {}, plan = {};
    for (const e of live) if (e.k === 'due') plan[e.r] = Object.assign(plan[e.r] || {}, e.due && { due: e.due, ds: e.s }, isNum(e.add) && { add: e.add });
    // 発注ごとの届く日と数。数え直しのたびに、棚に入っていた物（on）かを決める。y＝人が「入っている」と答えた（sure）
    for (const o of live) if (o.k === 'order' && !missed.has(o.id) && !old.has(o.id)) (late[o.i] = late[o.i] || []).push(Object.assign({}, o, plan[o.id]));
    function tally(o, c) {
      const day = dayOf(c.t), no = c.z && c.z.includes(o.id), zd = c.zd && c.zd.includes(o.due), zh = c.zh && c.zh.includes(o.id);
      // yet＝「まだ」と人が答えた発注（聞かれていない、先の日に届く物は入れない）。片づくまで待つ行に残し、数えるたびに聞く。「はい」と答える・その後で届く日を直す・「来なかった」で終わる
      // hold＝届く日を4日以上過ぎても「まだ」だった発注。来ない荷物かもしれないので、残りに足すのをやめて、待つ物に戻す
      if (o.ds > c.s || !no && (o.sure || c.y && c.y.includes(o.id))) o.yet = false; else if (zd || zh) o.yet = true;
      o.hold = !!(o.yet && zh);
      // 数えた後で、届く日を「数えた日より前」に直した発注：数えた時には、もう棚にあった
      if (no) { o.sure = o.on = o.ds > c.s && o.due < day; }
      else if (c.y && c.y.includes(o.id)) { o.on = o.sure = true; }
      else if (o.sure) return;
      else if (zd) o.on = false;
      else o.on = !!o.due && order(o, c) < 0 && o.due <= day;
      o.counted = o.on && !o.yet && (o.sure || o.due < day) ? 1 : 0;
    }
    for (const e of live) {
      const x = at(e.i);
      if (e.k === 'open') { press(x, e); if (isNum(e.n)) { if (x.stock !== null) x.stock -= e.n; } else x.recount = true; }   // 減る数が決まっていない品：押した事だけ残し、残りは「分からない」にする
      else if (e.k === 'order') { x.orders.push(e); if (!missed.has(e.id)) close(x, e); }   // 来なかった発注は、発注していないのと同じ：押した回数がもどる
      else if (e.k === 'move') { if (x.stock !== null) x.stock += e.n; }           // 貸し借りで棚から出た・入った数（loans が作る）。数えていない品は動かさない
      else if (e.k === 'have') close(x, e);                                       // 「まだある（今回は発注しない）」
      else if (e.k === 'count' || e.k === 'arrive') {
        const first = e.k === 'arrive' && !got.has(e.r);                       // 同じ発注の「届いた」が2台から来ても、足すのは1回
        if (first) { got.add(e.r); if (x.stock !== null && isNum(e.n)) x.stock += e.n; else if (!isNum(e.v)) x.recount = true; }
        if (e.o) press(x, e);                                                  // o＝「開けた」と一緒に入れた棚の数（減る数が空の品）。開けた1回に数え、ずれには数えない
        if (isNum(e.v)) {                                                      // 棚で数えた数。ここから数え直す
          for (const o of late[e.i] || []) { const was = o.on; tally(o, e); if (!was && o.on) { if (!isNum(o.add)) x.recount = true; else if (x.stock !== null) x.stock += o.add; } }
          if (!e.o && x.stock !== null &&!x.recount && !(e.k === 'arrive' && !isNum(e.n))) { if (e.v !== x.stock) x.gaps.push({ t: e.t, d: e.v - x.stock }); }
          x.stock = e.v; x.based = true; x.counted = e.t; x.recount = false; x.z = e.z || [];
        }
      }
    }
    for (const [i, x] of Object.entries(items)) {
      const A = late[i] || [], come = o => o.on || (!!o.due && o.due <= today && !o.hold);   // on＝届く日の前に、人が「もう棚に入っている」と答えた物も含む
      x.arr = A.filter(come); for (const o of x.arr) if (!o.on) { if (!isNum(o.add)) x.recount = true; else if (x.stock !== null) x.stock += o.add; }   // 数が分からないまま届く日が過ぎた：残りは「分からない」
      x.wait = A.filter(o => !come(o));
      x.today = x.arr.filter(o => o.due === today && !o.on);                   // きょう足した分（まだ棚で数えていない）
      x.busy = x.wait.some(o => !o.hold) || x.arr.some(o => o.due === today && !o.sure);   // 届く日が過ぎるまで
    }
    return { items, maxS, live, dead, missed, ids: new Set(events.filter(e => e.k === 'order').map(e => e.id)) };
  }
  const EMPTY = { stock: null, based: false, recount: false, counted: 0, opens: [], orders: [], gaps: [], wait: [], arr: [], today: [], z: [], used: 0, units: 0, pend: [], anc: false, busy: false };
  const state = (F, i) => F.items[i] || EMPTY;

  // ---------- 数える時に聞く事 ----------
  // 「もう棚に入っていますか」と聞く発注を、届く日ごとに。無ければ null
  //  ・きょう届く日の物　・締めと不可日のずらしをしない日付（押した日＋日数）がもう来ている物＝締めの前に端末で送っていて、画面の届く日より早く届いているかもしれない
  //  ・届く日を過ぎて3日までで、その後まだ数えていない物＝荷物がおくれているかもしれない（2026-12-31）。「はい」で数え終わった物は、もう聞かない
  //  ・電話で注文した物（届く日は人が選ぶ。空もある）＝選んだ日より早く来る事があるので、待っている間はいつも
  //  ・「まだ」と答えた物は、4日目からも、片づくまで聞く（2026-12-31）
  function asks(x, today) {
    const raw = o => { const n = +String(o.rule || '').split('/')[2]; return n > 0 ? addDay(dayOf(o.t), n) : null; };
    const L = x.arr.filter(o => o.due <= today && (o.yet || !o.counted && o.due >= addDay(today, -LATE))).concat(x.wait.filter(o => o.tel || o.hold || o.due && raw(o) && raw(o) <= today)), G = {};
    for (const o of L) { const due = o.due || ''; (G[due] = G[due] || { due, os: [] }).os.push(o); }   // due が '' ＝届く日が空
    return L.length ? Object.values(G).sort((a, b) => a.due < b.due ? -1 : 1) : null;
  }
  // 数えた記録に添える答え。ans＝{届く日: 1（はい）か 0（まだ）}。もう「はい」と答えた物も入れておく（前の数え直しをもどしても、2重にならないように）
  function answer(x, today, ans) {
    const Q = asks(x, today) || [], y = Q.filter(q => ans && ans[q.due]).flatMap(q => q.os.map(o => o.id)).concat(x.arr.filter(o => o.counted && (!o.due || o.due >= addDay(today, -LATE))).map(o => o.id));
    // 聞かれていない分（窓を出している間に、ほかの端末から来た発注）は、どちらにも入れない
    const non = Q.filter(q => !ans || ans[q.due] === undefined).flatMap(q => q.os.map(o => o.id)), z = x.wait.concat(Q.flatMap(q => q.os)).map(o => o.id).filter((id, n, L) => !y.includes(id) && !non.includes(id) && L.indexOf(id) === n), no = Q.filter(q => q.due && ans && ans[q.due] === 0), old = q => q.due < addDay(today, -LATE), zd = no.filter(q => !old(q)).map(q => q.due), zh = no.filter(old).flatMap(q => q.os.map(o => o.id));
    return Object.assign({}, z.length && { z }, y.length && { y }, zd.length && { zd }, zh.length && { zh });
  }

  // ---------- 読む月 ----------
  // conf＝設定、F＝今の計算、ids＝使う品、have＝開いた月、now＝今月、ok＝開き終わっているか。まだ開いていない、要る月を返す。何も返らなくなるまでくり返す
  //  ・今月・先月・先々月、開いている一番古い月より後の全部、後から足された印（2）の月
  //  ・最後に数えた月か、その後に届く発注がある月（印 l:）　・最後に数えた時に「まだ」だった発注が見つからない・まだ1回も数えていない品・押した回数で出す品で最後の発注が見つからない物がある間は、1つずつ前へ
  function lack(conf, F, ids, have, now, ok) {
    const all = Object.keys(conf).filter(k => k.startsWith('m:')).map(k => k.slice(2)), low = have.slice().sort()[0] || now, need = [0, -1, -2].map(n => addMonth(now, n)).concat(all.filter(m => m > low || conf['m:' + m] === 2));
    if (ok) {
      const X = ids.map(i => state(F, i)), from = X.filter(x => x.based).map(x => dayOf(x.counted).slice(0, 7)).sort()[0];
      if (from) for (const k of Object.keys(conf)) if (k.startsWith('l:') && k.slice(10) >= from) need.push(k.slice(2, 9));
      if (ids.some((i, n) => { const g = conf['i:' + i], x = X[n]; return g && !x.anc && byUse(g, x); }) || X.some(x => !x.based || x.z.some(id => !F.ids.has(id)))) need.push(...all.filter(m => m < low).sort().slice(-1));
    }
    return [...new Set(need)].filter(m => !have.includes(m));
  }
  // もどせる「開けた」：最後の発注（か「まだある」）と、最後に数えた時より後の物。新しい順に5件まで。時間では消さない（2026-12-31 れんさん「開けたをじかんたつと取り消せなくなるよね？」）
  //  ・発注より前の物は並べない：その分はもう発注の数に入っていて、もどしても発注は減らない　・数え直しより前の物は並べない：棚の数はもう数えた数で、もどしても残りは変わらない
  //  off＝もどした物（消さずに見せる）。並べた物の中で一番古い物より新しい物だけ、3件まで
  function recent(F, events, i) {
    const x = state(F, i), L = events.filter(e => e.i === i).sort(order), isO = e => e.k === 'open' || e.k === 'count' && e.o, live = e => !F.dead.has(e.id), last = f => L.filter(e => live(e) && f(e)).at(-1);
    const cn = last(e => (e.k === 'count' || e.k === 'arrive') && isNum(e.v)), an = last(e => e.k === 'have' || e.k === 'order' && !F.missed.has(e.id)), P = new Set(x.pend.map(p => p.id)), after = (e, b) => !b || e.id === b.id || order(e, b) > 0;
    const A = L.filter(e => isO(e) && live(e) && P.has(e.id) && after(e, cn)).reverse(), on = A.slice(0, 5), lo = A.length > 5 ? on.at(-1) : null;
    const off = L.filter(e => isO(e) && !live(e) && after(e, cn) && after(e, an) && after(e, lo)).reverse().slice(0, 3);
    return on.concat(off).sort((a, b) => order(b, a)).map(e => ({ id: e.id, t: e.t, off: !live(e) }));
  }
  // 小さいまとまり（台帳の品の grp。例「ホットのカップ」）。無い台帳でも、今までの順で動く
  const grpOf = c => String(c && c.grp || '').trim().slice(0, 40);
  // 並べる順 {品: 数}。同じ分類の同じ grp は、台帳で最初に出た所へ集める。まとまりのある分類の中で grp が空の品は、最後
  function rank(items) {
    const first = {}, has = new Set(), out = {}; items.forEach((c, o) => { const g = grpOf(c); if (g) { has.add(c.cat); first[c.cat + '|' + g] ??= o; } });
    items.forEach((c, o) => { const g = grpOf(c); out[c.id] = g ? first[c.cat + '|' + g] : has.has(c.cat) ? 1e7 : o; }); return out;
  }
  const known = x => x.stock !== null && !x.recount;                            // 残りが分かっているか
  // 発注の決め方：'auto'＝残りで発注、'man'＝人が決める（日持ちの短い食材。2026-12-30 れんさん「日持ちで分ける」）
  // 初めの決め方は台帳の mode。店ごとに品ごとの切りかえで変えられる。入荷許容の日数からは決めない
  const modeOf = (cfg, c) => cfg.mode || (c && c.mode) || 'auto';
  // 入荷許容（端末の字は「0-015」の形）の日数
  const keep = c => { const m = /^0-(\d{3})$/.exec((c && c.nyu) || ''); return m && +m[1] ? +m[1] : null; };
  // 発注ラインまで減って、まだ発注していない物。何日も届かない発注（hold）だけを待っている物は、出す
  const byUse = (cfg, x) => !known(x) || !isNum(cfg.line);                      // 残りか発注ラインが空：「開けた」を押した回数で出す
  const need = (cfg, x, c) => !!cfg.use && modeOf(cfg, c) === 'auto' && (byUse(cfg, x) ? x.used > 0 && !x.busy : x.stock <= cfg.line && !x.wait.some(o => !o.hold));
  // 数えていない品の、発注する数の案。先に使う順（2026-12-31）
  //  ① 店が「数と担当」に入れた「発注する数」（qty）。人が発注の単位で決めた数なので、押した回数から出した数より確か。数えた品も同じ順
  //  ② 開けた分÷1発注で届く数（切り上げ）。「1発注ぶん」と選んだか、まだ選んでいない品は「開けた」1回を1つと数える（台帳の入り数の字からは決めない）
  // ①で足りない分は、「開けた」が何の1回か分かっている時だけ次に回す（分からないまま回すと、多く出続ける）
  // L＝{lo:最低, step:追加の数（0＝追加なし）, hi:最大, lot:lotOf の数}。lot の品は、押した回数×1袋の数（後から1袋の数を直しても、前に押した分も直した数で出る）。seen＝案を出した時の {used, units}（その後に押された分は、次に回す）
  // n＝案　rest＝最大をこえた分・案の後に押された分 {ru, rc}。n のとおりに発注した時だけ、次に回す
  const pos = v => isNum(v) && v > 0 ? v : 0;
  const unitOf = cfg => pos(cfg.per) > 1 ? 'in' : pos(cfg.per) && pos(cfg.dec) > 1 ? 'lot' : pos(cfg.per) || cfg.u ? 'all' : '';   // 「開けた」1回は：in＝中の1つ（1発注で per 届く）　lot＝発注の数で dec 分（1袋）　all＝1発注ぶん　''＝まだ選んでいない
  // 「開けた」1回が、発注の数でいくつ分か（中の個数で発注する品）。lot＝台帳からの初めの見方。0＝この数え方をしない品
  const lotNow = (cfg, lot) => pos(cfg.per) > 1 || cfg.u ? 0 : pos(cfg.dec) ? pos(cfg.per) || lot ? cfg.dec : 0 : pos(cfg.per) ? 0 : lot || 0;
  // 台帳の1発注の字。n＝字がこの形（数1つ＋数えられる物）の時の数。many＝2以上の数が読める（箱かもしれない）。n も many も、出し方に使うだけ
  function packOf(c) {
    const s = String(c && c.pack || '').normalize('NFKC').trim(), N = (s.match(/\d+(?:[.,]\d+)*/g) || []).map(x => +x.replace(/,(?=\d{3})/g, '')), m = /^(\d{1,5})(枚|本|個|台|セット|巻|冊|膳|包|錠|箱|袋|シート|組|本組|枚入|個入|本入|個セット|枚セット)$/.exec(s);
    return { s, many: N.some(x => x >= 2), n: m && +m[1] >= 2 ? +m[1] : null };
  }
  function suggest(cfg, x, L, seen) {
    const s = seen || x, per = isNum(cfg.per) && cfg.per > 0 ? cfg.per : 0, lot = lotNow(cfg, L.lot), all = lot ? s.used * lot : per ? s.units : s.used, one = lot ? 1 : per || 1, want = Math.ceil(all / one), top = L.step ? L.lo + Math.floor((L.hi - L.lo) / L.step) * L.step : L.lo;
    const fix = isNum(cfg.qty) && cfg.qty > 0, n = fix ? cfg.qty : Math.min(top, L.step ? L.lo + Math.ceil(Math.max(0, want - L.lo) / L.step) * L.step : L.lo), over = fix && !unitOf(cfg) ? 0 : Math.max(0, all - n * one), rc = over ? lot ? Math.ceil(over / lot) : per ? Math.min(s.used, Math.max(1, Math.round(over * s.used / s.units))) : over : 0;
    return { n, fix, over: rc, late: { used: x.used - s.used, units: x.units - s.units }, rest: { rc, ru: over ? per || lot ? over : Math.max(1, Math.round(over * s.units / s.used)) : 0 } };
  }
  // 発注の数が「中の個数」らしい品の、1袋の数（たぶん）。ちがう品は 0。最低と追加が同じで2以上の品と、1個・1枚単位（pc）で追加できない品の最低
  // 最低2・追加1 の品（袋で数える）と、1個・1枚単位でなく追加できない品（1kg の袋など）には当てない
  const lotOf = c => c && c.pc && c.min >= 2 && (c.add === c.min || !c.add) ? c.min : 0;
  // 「開けた」1回で減る数。中の個数で数える品（pc・lotOf）は、人が確かめるまで決めない（null）。ほかは1
  const decOf = (cfg, c) => isNum(cfg.dec) && cfg.dec > 0 ? cfg.dec : c && (c.pc || lotOf(c)) ? null : 1;
  // 発注の決まり（店ごと。設定の 'rule'）。2026-12-31 れんさん「水曜のお昼12時締めで発注したら、金曜届くみたいなのがデフォ」「火曜日と金曜日が発注不可日」
  // a＝ふつうの品（台帳の品と、端末で12:00締めの定番）　b＝端末で別の締時刻の品（10:00締めの冷蔵食材と牛乳）
  // 曜日は1つずつ別の欄（a0〜a6・b0〜b6。0＝日曜、1＝発注できない）。2台で別の曜日を同時に直しても、両方残る
  const NORMAL = '12:00', RULE = { cut: NORMAL, lead: 2, a2: 1, a5: 1 };
  function ruleOf(conf) { const r = Object.assign({}, RULE, conf && conf.rule), ng = g => [0, 1, 2, 3, 4, 5, 6].map(d => !!r[g + d]); return { cut: /^\d{1,2}:\d{2}$/.test(r.cut) ? r.cut : NORMAL, lead: r.lead > 0 ? r.lead : 2, a: ng('a'), b: ng('b') }; }
  // どの決まりを当てるか。電話の品と、締時刻が 0:00 の品（意味が確かでない）には当てない
  const groupOf = c => !c || c.tel || c.cut === '0:00' ? null : !c.cut || c.cut === NORMAL ? 'a' : 'b';
  const cutAt = (c, R) => { const g = groupOf(c); return g === 'a' ? R.cut : g === 'b' ? c.cut : c && !c.tel && c.cut || ''; };
  const dowOf = s => new Date(s + 'T00:00:00Z').getUTCDay();
  // 締時刻（今日の分）。分＝きょうの0時から。0:00 は意味が確かでないので、時刻として使わない。12:00 ちょうど（12:00台の1分間）は、まだ間に合う
  function cut(c, now, R) {
    R = R || ruleOf(); const m = /^(\d{1,2}):(\d{2})$/.exec(cutAt(c, R)); if (!m) return { k: 'none', o: 1e4 };
    const at = +m[1] * 60 + +m[2]; if (!at) return { k: 'check', o: 1e4 };
    if (R[groupOf(c)][dowOf(dayOf(now))]) return { k: 'off', o: 2e4 + at };      // きょうは発注できない曜日
    const d = new Date(now), left = at - (d.getHours() * 60 + d.getMinutes());
    return left >= 0 ? { k: 'left', left, o: left } : { k: 'past', o: 2e4 + at };  // 並べる順：締切が近い物 → 締時刻が無い物 → 今日はもう出せない物
  }
  // 何日の発注として数えるか。締めを過ぎた分・発注できない曜日の分は、次の発注できる日。発注できる曜日が1つも無い時は null
  function orderDay(c, t, R) {
    R = R || ruleOf(); const g = groupOf(c); let d = dayOf(t); if (!g) return d;
    if (cut(c, t, R).k === 'past') d = addDay(d, 1);
    for (let n = 0; n < 7; n++, d = addDay(d, 1)) if (!R[g][dowOf(d)]) return d;
    return null;
  }
  const lead = c => { const m = /D\+(\d+)/.exec((c && c.lead) || ''); return m && +m[1] ? +m[1] : null; };   // D+0 は、端末で取扱が無い品などに出る。届く日として使わない
  // 発注してから届くまでの日数と、その日数の出どころ。D＝発注日。D+2 なら、発注した日の2日後（れんさん「d+2だったら、day (発注日)から2日後に届く」）。休みの日は飛ばさない
  function leadOf(cfg, c, R) {
    R = R || ruleOf(); if (isNum(cfg.days) && cfg.days > 0) return { n: cfg.days, why: 'この店で決めた日数' };
    const n = lead(c); if (n) return { n, why: (c.seen ? '発注端末' : '台帳') + 'の D+' + n };
    if (c && c.tel) return { n: null, why: '電話で注文する品。日数の記録なし（発注する時に、届く日を選ぶ）' };
    return { n: R.lead, why: (c && c.lead ? '発注端末は D+0（届く日に使えない）。' : '') + 'ふつうの品：' + R.cut + '締め・' + R.lead + '日後' };
  }
  function dueOf(cfg, c, t, R) { const n = leadOf(cfg, c, R).n, d = n && orderDay(c, t, R); return d ? addDay(d, n) : null; }
  // 締めを過ぎて押した発注を「締めの前に端末で送った」と直す時の届く日。締めを過ぎていない時は null
  function earlyDue(cfg, c, t, R) {
    R = R || ruleOf(); if (cut(c, t, R).k !== 'past') return null; const [h, m] = cutAt(c, R).split(':').map(Number), d = new Date(t); d.setHours(h, m, 0, 0);
    const due = dueOf(cfg, c, d.getTime(), R); return due && due !== dueOf(cfg, c, t, R) ? due : null;
  }
  const addOf = (cfg, n) => n * (isNum(cfg.per) && cfg.per > 0 ? cfg.per : 1);   // 1発注で増える未開封の数。空なら1（2026-12-31：品ごとに聞くのは無駄な手数なので、聞かない。ちがう品だけ「くわしく」で直す）
  // 押し忘れの見張り：その品の、これまでの「開けた」の間の日数だけで見る。間が3回ぶん無い物は「まだ分からない」
  function quiet(x, today) {
    const d = [...new Set(x.opens.map(e => dayOf(e.t)))].sort(), g2 = d.slice(1).map((v, i) => daysBetween(d[i], v));
    const since = d.length ? daysBetween(d[d.length - 1], today) : null, max = g2.length >= 3 ? Math.max(...g2) : null;
    return { since, max, long: max !== null && since > max };
  }

  // ---------- 費用 ----------
  const priceOf = c => c && c.price > 0 ? c.price : null;                       // 値段0は「値段なし」。0円として足さない
  const yenOf = o => isNum(o.p) ? Math.round(o.p * o.n) : null;                // 1件ごとに円にそろえる（週・月・分類の足し算が合う）
  const orders = F => F.live.filter(e => e.k === 'order' && !F.missed.has(e.id));   // 来なかった発注は、金額に入れない
  function sum(list) { let yen = 0, none = 0; list.forEach(o => { const y = yenOf(o); if (y === null) none++; else yen += y; }); return { yen, n: list.length, none }; }
  const between = (list, a, b) => list.filter(o => { const d = dayOf(o.t); return d >= a && d <= b; });
  // その月にかかる週（火〜月）。a〜b＝月の中の分、whole＝月をまたぐ週か
  function weeks(ym) {
    const a = ym + '-01', b = lastDay(ym), out = [];
    for (let w = weekOf(a); w <= b; w = addDay(w, 7)) { const e = addDay(w, 6); out.push({ start: w, end: e, a: w < a ? a : w, b: e > b ? b : e, cross: w < a || e > b }); }
    return out;
  }
  const planPart = (yen, ym, a, b) => isNum(yen) ? Math.round(yen * (daysBetween(a, b) + 1) / +lastDay(ym).slice(8)) : null;

  // ---------- 貸し借り ----------
  // conf＝設定の全部。list＝1件ずつ（rem＝まだ返っていない数、backs＝返った回）　moves＝棚の残りを動かす分（fold に渡す）
  function loans(conf) {
    const B = {}, list = [], moves = [];
    for (const k of Object.keys(conf)) if (k.startsWith('kb:')) { const [, r, id] = k.split(':'); (B[r] = B[r] || []).push(Object.assign({ id }, conf[k])); }
    for (const k of Object.keys(conf)) if (k.startsWith('ka:')) {
      const o = Object.assign({ id: k.slice(3) }, conf[k]), out = o.d === 'out' ? 1 : -1; o.rem = o.n; o.backs = (B[o.id] || []).sort(order);
      const mv = (e, n) => { if (o.i && e.z && !o.off && n) moves.push({ id: 'k' + e.id, k: 'move', i: o.i, n, t: e.t, s: e.s, d: o.d, to: o.to, back: e !== o }); };
      mv(o, -out * o.n);
      for (const b of o.backs) if (!b.off) { const n = Math.min(b.n, o.rem); o.rem -= n; b.got = n; if (!b.x) mv(b, out * n); }
      o.open = !o.off && o.rem > 0; list.push(o);
    }
    return { list: list.sort((a, b) => order(b, a)), moves };
  }
  const loanLate = (o, today) => o.open && !!o.due && o.due < today;

  // ---------- 台帳と写真 ----------
  const base = store => store.space + '~x~daicho';
  const slice = (s, n) => { const a = []; for (let i = 0; i < s.length; i += n) a.push(s.slice(i, i + n)); return a; };
  // f＝{v:版, items:[…], photos:{品:'data:…'}}。写真 → 本体 → 版の順に書く（途中で切れても、前の台帳のまま使える。やり直せばよい）
  async function writeBook(store, f, tell) {
    if (!f || !/^[\w-]{1,40}$/.test(f.v || '') || !Array.isArray(f.items) || !f.items.length || f.items.some(c => !c.id || !c.name || !(c.cat in CATS))) throw new Error('台帳のファイルではありません');
    const w = (id, d) => store.be.txn([], () => ({ writes: { [id]: { n: 1, d } } }));
    const at = await store.be.get(base(store)).then(m => m ? m.d : '');   // 書き始めの版。書き終わりに変わっていたら、ほかの端末が先に台帳を入れている
    const P = Object.entries(f.photos || {}); let n = 0;
    for (const [i, d] of P) { if (!/^data:image\//.test(d) || d.length > 900000) throw new Error('写真の形がちがいます（' + i + '）'); await w(base(store) + '~p~' + i, d); if (tell) tell(++n, P.length); }
    // 前の台帳にあって、新しいファイルに無い品は残す（その品の残り・記録・担当が、画面から消えないように）
    const old = await readBook(store), has = new Set(f.items.map(c => c.id)), items = f.items.concat((old || []).filter(c => !has.has(c.id)));
    const parts = slice(JSON.stringify(items), 200000);
    for (let i = 0; i < parts.length; i++) await w(base(store) + '~' + f.v + '~' + i, parts[i]);
    // 2台が同時に台帳を入れた時、後の端末が先の端末の品を消さない（2027-01-02 テスの点検）。本体は版ごとに別の場所なので、止めても前の台帳はそのまま
    await store.be.txn([base(store)], d => { const m = d[base(store)]; if ((m ? m.d : '') !== at) throw new Error('ほかの端末が台帳を入れています'); return { writes: { [base(store)]: { n: 1, d: JSON.stringify({ v: f.v, parts: parts.length, n: items.length }) } } }; });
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

  g.Shomo = { LATE, CATS, TB, KINDS, kindOf, known, modeOf, keep, decOf, cut, jan, coll, spec, put, putAll, open, setConf, eventsOf, fold, state, asks, answer, recent, grpOf, rank, lack, need, byUse, suggest, unitOf, lotOf, lotNow, packOf, seenOf, lead, leadOf, dueOf, earlyDue, addOf, ruleOf, groupOf, orderDay, dowOf, cutAt, quiet, priceOf, yenOf, orders, sum, between, weeks, planPart, loans, loanLate, newId,
    writeBook, readBook, readPhoto, exportAll, bars, dayOf, addDay, addMonth, lastDay, weekOf, daysBetween, isNum };
  if (typeof module !== 'undefined') module.exports = g.Shomo;
})(typeof window !== 'undefined' ? window : globalThis);
