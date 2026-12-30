// アプリの「予測」の、店長だけの束（売上と MH）を作る道具。2026-12-30 れんさん「売上とかマンアワーとかも表示させて欲しいオフィスと同じように」
// ・yosoku-send.cjs が呼ぶ。だれでも見る束とは別の文書（<箱>~m~<週>）で送り、アプリは店長モードの時だけ読む。
// ・数は、計画基盤の kiban.js の hours()・goalOf()・mh() と、経営管理の目標の計算（keisan.js・mokuhyo_awase.js）をそのまま動かして出す（写して書き直さない＝オフィスと数がずれない）。
// ・入れてよい項目は下の KATA_M だけ。人件費の金額・時給・AICO・個人名・字の説明は入れない。
// ・MH の元（時給と最低人数）は、この PC のオフィスの「読む口」から毎回読み、どこにも残さない。読めない時は MH だけ空にして、売上は送る。
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { GYO, toridasu, ireJk, tashikame, add, kyo, num, rd, sha, kakusu, SID } = require('./yosoku-send.cjs');

// moto＝いっしょに見せる束（だれでも見る方）の印。アプリは、印が合う時だけ並べて出す（ちがう回の数を混ぜない）
const KATA_M = { week: 's', moto: 's', stores: { any: { days: [{
  date: 's', u: 'n', lo: 'n', hi: 'n', p: 'n',   // 1日の売上の予測・幅（低い・高い）・計画（月の目標を日割り。無ければ空）
  U: [['n']],                                    // 24時間の［売上の予測, ふだんの売上］
  mv: 'n', mn: 'n', M: [['n']]                   // 1日の計画MH・必要なMH、24時間の［計画MH, 必要なMH］
}] } } };

const KEIEI = ['keisan.js', 'mokuhyo_awase.js', 'data/mokuhyo.js', 'data/mokuhyo_hozon.js'];   // 目標の計算と、月の目標
const GYO_M = [...GYO, 'const add = ', 'const goalOf = ', 'const JK = ', 'function setJK(', 'function mh('];
function junbi(dir, src) {
  const W = {}, C = vm.createContext({});
  for (const f of KEIEI) {
    const p = path.join(dir, '..', f);
    if (f.startsWith('data/') && !fs.existsSync(p)) continue;   // 目標のファイルは、画面と同じく無くても動く
    new vm.Script('(function(window){' + fs.readFileSync(p, 'utf8') + '\n})').runInContext(C, { timeout: 5000 })(W);
  }
  // 時間ごとの計画MH は、時間の表の中の1つの式（const mt = …）だけを取り出す
  const mt = [...src.kiban.matchAll(/^ {6}const mt = (.+?), f1 = v =>/gm)];
  if (mt.length !== 1) throw new Error('計算の行が見つからない（mt）');
  const f = new vm.Script('(function(A,window,week,sid,K,ctxOf){"use strict";\n' + toridasu(src.kiban, GYO_M) + '\nreturn {hours,goalOf,setJK,mh,mt:(d,H,M)=>' + mt[0][1] + '};})').runInContext(C, { timeout: 5000 });
  return { W, calc: (Y, G, week, sid, tgOf) => f(src.zen, { KIBAN_YOSOKU: { [week]: Y }, KIBAN_GAIBU: { [week]: G } }, week, sid, W.KEISAN, (s, m) => ({ tg: tgOf(s, m) })) };
}

// v＝同じ週の、だれでも見る束 { week, j, sha }。oya＝オフィスから読んだ物
function taba(dir, v, ju, oya) {
  const { week, j } = v, { W } = ju, jf = path.join(dir, '時間', week + '.json'), f1 = x => Math.round(x * 10) / 10, out = { week, moto: v.sha, stores: {} };
  const Y = rd(path.join(dir, '予測', week + '.json')), G = rd(path.join(dir, '外部', week + '.json')), J = fs.existsSync(jf) ? rd(jf) : null;
  // 使う目標は、経営管理の画面（tgOf）と同じ決まり：保存した時刻が新しい方。画面で保存した目標を使わない設定の時は、mokuhyo_hozon.js が空になっている
  const HO = W.KEIEI_MOKUHYO_HOZON || {}, IMA = Object.keys(HO).length ? oya.ima : {};
  const tgOf = (s, m) => { const x = W.MOKUHYO_AWASE.hitotsu(W.KEIEI_MOKUHYO || {}, HO, IMA, s, m); return x && x['行'] ? x : null; };
  for (const s of SID) {
    const D = Y.stores[s].days, K = ju.calc(Y, G, week, s, tgOf);
    D.forEach(d => ireJk(d, J, s));
    K.setJK(s, oya.saitei[s] || null);
    out.stores[s] = { days: D.map((d, i) => {
      const q = j.stores[s].days[i], H = K.hours(d), M = K.mh(d, D), sum = k => H.reduce((a, x) => a + x[k], 0);
      if (q.date !== d.date || q.k !== d.kyaku || H.some((x, h) => x.ki !== q.H[h][0] || x.bi !== q.H[h][1])) throw new Error('だれでも見る束の客数と合わない');
      if (H.some(x => !(x.si >= 0) || !(x.bs >= 0)) || sum('si') !== Math.round(d.sales) || sum('bs') !== Math.round(d.base.sales)) throw new Error('時間別の売上が、1日の売上と合わない');
      const mv = num(M.v) === null ? null : f1(M.v), mt = mv === null ? null : K.mt(d, H, M), n = mt && M.min && M.nin ? M.nin : null;
      if (mt && !(Math.abs(mt.reduce((a, x) => a + x, 0) - mv) < .06)) throw new Error('時間別のMHが、1日のMHと合わない');
      return { date: d.date, u: Math.round(d.sales), lo: num(d.salesLo), hi: num(d.salesHi), p: num(K.goalOf(d.date)), U: H.map(x => [x.si, x.bs]), mv, mn: n ? num(M.min) : null, ...(mt && { M: H.map((x, h) => [mt[h], n ? num(n[h]) : null]) }) };
    }) };
  }
  const r = JSON.parse(JSON.stringify(out));
  tashikame(r, KATA_M);
  return r;
}

// r＝だれでも見る束を作った結果。だれでも見る束が送れない週は、店長だけの束も作らない
function tsukuru(dir, r, oya, log) {
  const good = [], bad = { ...r.bad };
  let ju;
  try { if (r.good.length) ju = junbi(dir, r.src); } catch (e) { r.good.forEach(v => { bad[v.week] = 1; }); log('× 予測（店長だけ）：' + kakusu(e)); return { good, bad }; }
  for (const v of r.good) {
    try { const j = taba(dir, v, ju, oya); good.push({ week: v.week, j, sha: sha(JSON.stringify(j)) }); }
    catch (e) { bad[v.week] = 1; log(`× 予測（店長だけ） ${v.week}週：${kakusu(e)}`); }
  }
  return { good, bad };
}

// この PC のオフィスから、時給と最低人数、画面で保存した月の目標を読む（読むだけの口。ログインも書きこみも要らない）
const OYA = 'http://localhost:4185/api/rooms/nb/keiei-save/', NASHI = { ok: false, saitei: {}, ima: {}, shi: '' };
async function yomuOya(fetch, weeks, now) {
  const r = { ok: true, saitei: {}, ima: {}, shi: '' };
  const M = [...new Set(weeks.flatMap(w => [kyo(now), w, add(w, 6)]).flatMap(d => [d.slice(0, 7), add(d.slice(0, 7) + '-28', 7).slice(0, 7)]))].sort();
  const get = async u => {
    const q = await fetch(OYA + u, { signal: AbortSignal.timeout(5000), redirect: 'error' }), x = await q.json();
    if (!q.ok || x.result !== 'ok' || !x.data) throw new Error('読めない');
    return x.data;
  };
  for (const s of weeks.length ? SID : []) {
    try {
      const a = await get(s), T = {};
      for (const m of M) { const t = (await get(s + '/mokuhyo/' + m)).tsuki; if (t) T[m] = t; }
      r.saitei[s] = a.saitei || null; r.ima[s] = T;
      r.shi += `|${s}:${a.saitei ? a.rev + '@' + a.savedAt : '-'}` + Object.entries(T).map(([m, t]) => `,${m}:${t.rev}@${t.savedAt}`).join('');   // 印は、版と保存した時刻だけ（数は残さない）
    } catch { r.ok = false; r.shi += `|${s}:x`; }
  }
  return r;
}

module.exports = { KATA_M, KEIEI, NASHI, junbi, taba, tsukuru, yomuOya };
