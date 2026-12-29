// アプリの「予測」（時間のつまみで動く地図）へ、週の予測の束を送る道具（PC 側）。2026-12-29
//   node tools/yosoku-send.cjs connect <計画基盤のフォルダ>   最初の1回だけ（どこを読むかを覚える）
//   node tools/yosoku-send.cjs --dry [フォルダ]               ネットにつながず、何を送るかだけ見る
//   ふだんは tools/mill-send.cjs が、FF の分を送り終わった後に send() を呼ぶ（つなぐ番号・鍵・入り口は FF の受け箱と同じ）
// ・時間別の客数は、計画基盤の kiban.js の hours() をそのまま動かして出す（写して書き直さない＝画面と数がずれない）。
// ・クルーも見る画面なので、売上・計画との差・目標・人件費・MH・AICO・個人名は入れない。入れてよい項目は下の KATA だけ。ほかが混ざったら送らない。
// ・元のファイルは読むだけ。画面・記録には、週と大きさだけを出す（中身の数字は出さない）。
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm');
const { createHash } = require('node:crypto');

const SID = ['niimura', 'omachi'], DAY = 864e5, NOKOSU = 8;   // 終わった週は、8週ぶん選べるように残す
const NG = /売上|日販|荒利|粗利|利益|客単価|人件費|人時|時給|MH|ＭＨ|AICO|目標|計画との差|廃棄|発注/;
const add = (s, n) => new Date(Date.parse(s) + n * DAY).toISOString().slice(0, 10);
const md = s => Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10));
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const str = v => typeof v === 'string' ? v : null;
const sha = s => createHash('sha256').update(s).digest('hex');
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const kyo = now => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);   // 日本の日付
const kakusu = e => String(e.message).slice(0, 60).replace(/\d/g, '?');      // 記録に店の数字を残さない

// 入れてよい項目（これが全部）。n＝数か空、s＝字か空、b＝印、x＝数か字、[k]＝並び、{ any: k }＝時刻などが名前の表
const KATA = {
  week: 's', stores: { any: {
    map: { w: 'n', h: 'n', credit: 's', lines: { river: 's', sub: 's', main: 's', hw: 's', rail: 's' }, labels: [['x']] },   // 地図の線と、道や川の名前
    places: [{ id: 's', name: 's', km: 'n', far: 'b', x: 'n', y: 'n', px: 'n', py: 'n' }],
    road: { name: 's', h: { any: 'n' } },                                          // 道の車の数（国の調査）
    days: [{
      date: 's', one: 's', k: 'n',                                                // 日・ひとこと・1日の客数
      H: [['n']],                                                                // 24時間の［予測の客数, ふだんの客数］
      sky: 's', by: [{ sky: 's', pop: 'n', rain: 'n', snow: 'n' }], sun: ['n'],  // 天気（6時間ごと）・日の出と日の入り
      f: [{ name: 's', dir: 's', kind: 's', conf: 'n', r: [['n']] }],            // 起きる事と、その時間
      p: [{ f: ['n'], hr: 's', ak: ['n'] }],                                     // 場所ごとの、起きる事・開いている時間
      dia: [['x']]                                                               // 列車・バス
    }]
  } }
};
function tashikame(v, k, at = '束') {
  if (v === null || v === undefined) return;
  const no = t => { throw new Error(at + t); };
  if (k === 'n') { if (num(v) === null) no(' が数でない'); return; }
  if (k === 's') { if (typeof v !== 'string') no(' が字でない'); return; }
  if (k === 'b') { if (typeof v !== 'boolean') no(' が印でない'); return; }
  if (k === 'x') { if (typeof v !== 'string' && num(v) === null) no(' の形'); return; }
  if (Array.isArray(k)) { if (!Array.isArray(v)) no(' が並びでない'); v.forEach(x => tashikame(x, k[0], at + '[]')); return; }
  if (typeof v !== 'object' || Array.isArray(v)) no(' の形');
  for (const [n, x] of Object.entries(v)) {
    const q = k.any || (Object.hasOwn(k, n) ? k[n] : null);
    if (!q) throw new Error('入れてはいけない項目：' + at + '.' + n);
    tashikame(x, q, at + '.' + n);
  }
}

// 計画基盤の kiban.js から、要る計算の行だけを取り出して動かす。行が見つからない・動かない時は送らない
const GYO = ['const YO = ', 'const NZ = ', 'const hiD = ', 'const yoso = ', 'const dow = ', 'const AR = ', 'const jikan = ', 'const waru = ', 'function hours(', 'const JT = ', 'const jikoku1 = ', 'const tjM = ', 'const aki = '];
function keisan(src) {
  const L = src.split(/\r?\n/), out = GYO.map(g => {
    const at = L.flatMap((x, i) => x.startsWith('  ' + g) ? [i] : []);
    if (at.length !== 1) throw new Error('計算の行が見つからない（' + g.trim() + '）');
    let e = at[0] + 1; while (e < L.length && /^ {4}/.test(L[e])) e++;
    return L.slice(at[0], e).join('\n');
  });
  const f = new vm.Script('(function(A,window,week,sid){"use strict";\n' + out.join('\n') + '\nreturn {hours,gai,jikoku1,tjM,aki};})').runInNewContext({}, { timeout: 5000 });
  return (A, Y, G, week, sid) => f(A, { KIBAN_YOSOKU: { [week]: Y }, KIBAN_GAIBU: { [week]: G } }, week, sid);
}

// 1週ぶんの束（2店）。src＝{ calc, A, chizu }
function taba(dir, week, src, memo = () => {}) {
  const jf = path.join(dir, '時間', week + '.json');
  const Y = rd(path.join(dir, '予測', week + '.json')), G = rd(path.join(dir, '外部', week + '.json')), J = fs.existsSync(jf) ? rd(jf) : null;
  if (Y.week !== week || G.week !== week || (J && J.week !== week)) throw new Error('名前と中身の週がちがう');
  let cut = 0;
  const ok = t => { if (typeof t !== 'string') return ''; if (NG.test(t)) { cut++; return ''; } return t; };
  const out = { week, stores: {} };
  for (const s of SID) {
    const D = Y.stores?.[s]?.days, Gd = G.stores?.[s]?.days, C = src.chizu[s];
    if (!Array.isArray(D) || D.length !== 7 || !Array.isArray(Gd) || Gd.length !== 7 || !C) throw new Error('7日そろっていない');
    D.forEach((d, i) => {
      if (d.date !== add(week, i) || Gd[i].date !== d.date) throw new Error('日付の並び');
      const j = J?.stores?.[s]?.[d.date];
      if (j) d.jk = { sh: j.sh.map(v => +v.toFixed(5)), m: j.moto };   // 祝日・年末年始の時間の形。組み込む.mjs と同じ入れ方
      const p = (Gd[i].weather?.byTime || []).map(x => x.pop).filter(v => num(v) !== null);
      if (p.length && num(d.pop) !== null && d.pop !== Math.max(...p)) throw new Error('予測の計算が、いまの天気とちがう（計算の流し直し待ち）');
    });
    const K = src.calc(src.A, Y, G, week, s), HT = G.hoursTable?.[s] || [], P = C.places.slice(1);
    const road = (G.trafficTable?.rows || []).filter(q => q.store === s).sort((a, b) => Object.keys(b.byHour).length - Object.keys(a.byHour).length || b.day24 - a.day24)[0];
    out.stores[s] = {
      map: {
        w: num(C.w), h: num(C.h), credit: str(C.credit),
        lines: Object.fromEntries(['river', 'sub', 'main', 'hw', 'rail'].map(q => [q, str(C.lines[q]) || ''])),
        labels: (C.labels || []).map(q => [str(q[0]), num(q[1]), num(q[2]), str(q[3])])
      },
      places: C.places.map(p => ({ id: str(p.id), name: str(p.name), km: num(p.km), far: !!p.far, x: num(p.x), y: num(p.y), px: num(p.px), py: num(p.py) })),
      ...(road && { road: { name: str(road.road), h: Object.fromEntries(Object.entries(road.byHour).map(([h, n]) => [String(Number(h)), num(n)])) } }),
      days: D.map(d => {
        const H = K.hours(d), g = K.gai(d.date), w = g.weather || {}, key = md(d.date), sum = q => H.reduce((a, x) => a + x[q], 0);
        if (!H || H.length !== 24 || H.some((x, i) => x.h !== i || !(x.ki >= 0) || !(x.bi >= 0)) || sum('ki') !== d.kyaku || sum('bi') !== d.base.kyaku) throw new Error('時間別の客数が、1日の客数と合わない');
        const F = g.factors.filter(x => ok(x.name));
        return {
          date: d.date, one: ok(g.one), k: num(d.kyaku), H: H.map(x => [x.ki, x.bi]),
          sky: ok(w.sky), by: (w.byTime || []).map(x => ({ sky: ok(x.sky), pop: num(x.pop), rain: num(x.rainMm), snow: num(x.snowCm) })),
          sun: (w.sun || ['7:00', '16:44']).map(t => K.tjM(t)),
          f: F.map(x => ({ name: x.name, dir: ['up', 'down'].includes(x.dir) ? x.dir : 'mix', kind: ok(x.kind), conf: num(x.conf) || 1, r: K.jikoku1(x).map(r => [r[0], r[1]]) })),
          p: P.map(p => {
            const re = p.match && new RegExp(p.match), ht = p.shop && HT.find(q => q.shop === p.shop), hr = ht ? ok(ht[key]) : '';
            return { f: re ? F.flatMap((x, i) => re.test(x.name) ? [i] : []) : [], hr, ak: K.aki(hr) };
          }),
          dia: (G.dia?.[s] || []).filter(q => (!q[2] || q[2].includes(d.date)) && ok(q[1])).map(q => [K.tjM(q[0]), q[0], q[1]]).sort((a, b) => a[0] - b[0])
        };
      })
    };
  }
  if (cut) memo(`${week}週：出さない言葉があったので、${cut}か所を抜きました`);
  const r = JSON.parse(JSON.stringify(out));
  tashikame(r, KATA);
  if (NG.test(JSON.stringify(r))) throw new Error('出さない言葉が残っている');
  return r;
}

function yomu(dir) {
  const calc = keisan(fs.readFileSync(path.join(dir, 'kiban.js'), 'utf8'));
  const t = fs.readFileSync(path.join(dir, '..', 'data', 'keiei_data.js'), 'utf8'), i = t.indexOf('window.KEIEI_DATA');
  if (i < 0) throw new Error('経営管理のデータが読めない');
  const A = { week: JSON.parse(t.slice(t.indexOf('{', i), t.lastIndexOf('}') + 1)).week };   // 使うのは、時間別の客数の実績だけ
  return { calc, A, chizu: Object.fromEntries(SID.map(s => [s, rd(path.join(dir, '地図', s + '.json'))])) };
}
// 予測と外部要因がそろっていて、まだ終わっていない週だけ計算する（終わった週は、送った時のまま変えない）
function weeksOf(dir, now) {
  return fs.readdirSync(path.join(dir, '予測')).flatMap(n => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(n)?.[1] ?? [])
    .filter(w => add(w, 6) >= kyo(now) && fs.existsSync(path.join(dir, '外部', w + '.json'))).sort();
}
function tsukuru(dir, now, log) {
  const good = [], bad = {}, W = weeksOf(dir, now);
  let src;
  try { if (W.length) src = yomu(dir); } catch (e) { for (const w of W) bad[w] = 1; log('× 予測：' + kakusu(e)); return { good, bad }; }
  for (const w of W) {
    try { const j = taba(dir, w, src, log); good.push({ week: w, j, sha: sha(JSON.stringify(j)) }); }
    catch (e) { bad[w] = 1; log(`× 予測 ${w}週：${kakusu(e)}`); }
  }
  return { good, bad };
}

// 読むファイルの印（大きさと時刻）。前と同じなら、開かずに終わる
function shirushi(dir, now) {
  const files = [path.join(dir, 'kiban.js'), path.join(dir, '..', 'data', 'keiei_data.js'), ...SID.map(s => path.join(dir, '地図', s + '.json')),
    ...weeksOf(dir, now).flatMap(w => ['予測', '外部', '時間'].map(d => path.join(dir, d, w + '.json')))];
  return sha(fs.readFileSync(__filename)) + files.map(f => { const s = fs.statSync(f, { throwIfNoEntry: false }); return '|' + (s ? s.size + ':' + Math.round(s.mtimeMs) : '-'); }).join('');
}

async function send({ net, box, code, getPub, seal, home, now, log }) {
  const file = path.join(home, 'yosoku.json');
  if (!fs.existsSync(file)) return 0;   // 予測を使っていない PC
  let c = rd(file);
  const save = () => fs.writeFileSync(file, JSON.stringify(c, null, 1));
  if (c.box !== box) c = { dir: c.dir, box, sent: {}, stamp: '' };
  const stamp = shirushi(c.dir, now);
  let bad = {};
  if (c.stamp === stamp) log('予測：新しい物はありません。');
  else {
    const r = tsukuru(c.dir, now, log), todo = r.good.filter(v => c.sent[v.week]?.sha !== v.sha);
    bad = r.bad;
    if (todo.length) {
      const pub = await getPub();
      for (const v of todo) {
        await net.put(`${box}~y~${v.week}`, await seal({ week: 'y|' + v.week, n: 1, t: now, sha: v.sha, j: v.j }, pub, code));
        c.sent[v.week] = { sha: v.sha, t: now }; save();   // 書けた週だけ「送った」にする
        log(`予測を送りました：${v.week}週`);
      }
    } else if (!Object.keys(bad).length) log('予測：中身は前と同じです。');
    c.stamp = Object.keys(bad).length ? '' : stamp;
  }
  c.sent = Object.fromEntries(Object.entries(c.sent).filter(([w]) => add(w, 7 * NOKOSU) >= kyo(now)).sort());
  save();
  await net.put(box + '~ypc', JSON.stringify({ t: now, w: Object.fromEntries(Object.entries(c.sent).map(([w, v]) => [w, v.t])), bad }));
  return Object.keys(bad).length ? 1 : 0;
}

function main(args, { home = path.join(os.homedir(), '.ff-mill'), now = Date.now(), log = console.log } = {}) {
  const file = path.join(home, 'yosoku.json'), c = fs.existsSync(file) ? rd(file) : {};
  if (args[0] === 'connect' && args[1] && fs.existsSync(path.join(args[1], '予測'))) {
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ ...c, dir: path.resolve(args[1]), stamp: '' }, null, 1));
    log('覚えました。次の mill-send から、予測も送ります。'); return 0;
  }
  const dir = args[1] || c.dir;
  if (args[0] !== '--dry' || !dir) throw new Error('使い方: yosoku-send.cjs connect <計画基盤のフォルダ> | --dry [フォルダ]');
  const r = tsukuru(dir, now, log);
  r.good.forEach(v => log(`${v.week}週 ${Math.round(Buffer.byteLength(JSON.stringify(v.j)) / 1024)}KB`));
  if (!r.good.length) log('送る週がありません。');
  return Object.keys(r.bad).length ? 1 : 0;
}

module.exports = { main, send, taba, yomu, tashikame, tsukuru, KATA, NG };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error('× ' + e.message); process.exitCode = 2; }
}
