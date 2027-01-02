// アプリの「予測」（時間のつまみで動く地図）へ、週の予測の束を送る道具（PC 側）。2026-12-29
//   node tools/yosoku-send.cjs connect <計画基盤のフォルダ>   最初の1回だけ（どこを読むかを覚える）
//   node tools/yosoku-send.cjs --dry [フォルダ]               ネットにつながず、何を送るかだけ見る
//   ふだんは tools/mill-send.cjs が、FF の分を送り終わった後に send() を呼ぶ（つなぐ番号・鍵・入り口は FF の受け箱と同じ）
// ・時間別の客数は、計画基盤の kiban.js の hours() をそのまま動かして出す（写して書き直さない＝画面と数がずれない）。
// ・クルーも見る画面なので、売上・計画との差・目標・人件費・MH・AICO・個人名は入れない。入れてよい項目は下の KATA だけ。ほかが混ざったら送らない。
// ・売上と MH は、店長だけの別の束にする（tools/yosoku-mise.cjs。2026-12-30）。そちらが動かない時も、この束は今までどおり送る。
// ・元のファイルは読むだけ。画面・記録には、週と大きさだけを出す（中身の数字は出さない）。
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm'), cp = require('node:child_process');
const { createHash } = require('node:crypto');
const { uchiwake } = require('./yosoku-moto.cjs');

const SID = ['niimura', 'omachi'], DAY = 864e5, NOKOSU = 8;   // 終わった週は、8週ぶん選べるように残す
const NG = /売上|日販|日商|荒利|粗利|利益|原価|客単価|人件費|パート代|人員|人時|時給|シフト|MH|AICO|目標|予算|計画との差|計画より|廃棄|発注/;
const ng = t => NG.test(t.normalize('NFKC').toUpperCase());   // 全角と半角、大文字と小文字をそろえてから見る
const add = (s, n) => new Date(Date.parse(s) + n * DAY).toISOString().slice(0, 10);
const md = s => Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10));
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const str = v => typeof v === 'string' ? v : null;
const sha = s => createHash('sha256').update(s).digest('hex');
const rd = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, ''));
const kyo = now => new Date(now + 9 * 3600e3).toISOString().slice(0, 10);   // 日本の日付
const kakusu = e => String(e.message).slice(0, 60).replace(/\d/g, '?');      // 記録に店の数字を残さない

const KE1 = () => ({ u: ['s'], w: 's', d: 's', t: ['n'], k: 'b' , g: 's' });   // 売れやすい傾向の1つ：種類・理由・来そうな人・時間・根拠が考え方だけか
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
      uc: { f: ['s'], b: 'n', L: [{ n: 's', v: 'n', m: 's', c: 's', h: ['n'] }] },   // 客数の計算の元：ふだんの日・足し引き（名前・人数・情報の元・計算・時間ごと）
      f: [{ name: 's', dir: 's', kind: 's', conf: 'n', r: [['n']], m: 's', y: 's', s: 's' }],   // 起きる事と、その時間・情報の元・理由・分かっている人数
      p: [{ f: ['n'], hr: 's', ak: ['n'] }],                                     // 場所ごとの、起きる事・開いている時間
      dia: [['x']],                                                              // 列車・バス
      kei: { top: [KE1()], down: [{ u: ['s'], w: 's', t: ['n'] }], hoka: [KE1()] }   // 売れやすい傾向（言葉だけ。個数・割合は無い）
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
function toridasu(src, gyo) {
  const L = src.split(/\r?\n/);
  return gyo.map(g => {
    const at = L.flatMap((x, i) => x.startsWith('  ' + g) ? [i] : []);
    if (at.length !== 1) throw new Error('計算の行が見つからない（' + g.trim() + '）');
    let e = at[0] + 1; while (e < L.length && /^ {4}/.test(L[e])) e++;
    if (L[e] === '  }') e++;   // 閉じるかっこが、次の行にある関数
    return L.slice(at[0], e).join('\n');
  }).join('\n');
}
function keisan(src) {
  const f = new vm.Script('(function(A,window,week,sid){"use strict";\n' + toridasu(src, GYO) + '\nreturn {hours,gai,jikoku1,tjM,aki};})').runInNewContext({}, { timeout: 5000 });
  return (A, Y, G, week, sid) => f(A, { KIBAN_YOSOKU: { [week]: Y }, KIBAN_GAIBU: { [week]: G } }, week, sid);
}

// 祝日・年末年始の時間の形。組み込む.mjs と同じ入れ方
function ireJk(d, J, s) {
  const j = J?.stores?.[s]?.[d.date];
  if (j) d.jk = { sh: j.sh.map(v => +v.toFixed(5)), m: j.moto };
}

// 売れやすい傾向（傾向\<週>.json。手順の 傾向.mjs が作る）。2026-12-30 れんさん「数字の根拠がないのに10個売れるとか、そういうのはやめてほしい」「傾向にあるみたいな、のは…表記してほしい」
// 無い週は、傾向なしで送る。形がおかしい・個数や割合が混じる・出さない言葉がある時は、その週の傾向だけを全部抜く（予測は今までどおり送る）
const KAZU = /[\d一二三四五六七八九十百千万数何]\s*(個|コ|こ(?!と|の|れ|ろ)|ケ|ヶ(?!月)|本|枚|食|杯|点|台|袋|缶|円|割|箱|パック|セット|ダース|ポイント|分の|人(?!ぐらし|暮らし)|倍)|倍|%|パーセント|半分|過半数|半数/, HEN = /[<>\\\u0000-\u001f]|:\/\/|www\.|[a-z0-9-]\.(com|net|org|jp|co|io|invalid)\b/i, KON = ['調査の数字あり', '専門家の解説', '考え方だけ'];
function keiko(dir, week, memo) {
  const f = path.join(dir, '傾向', week + '.json');
  if (!fs.existsSync(f)) return null;
  const no = t => { throw new Error(t); };
  const ji = (v, n) => { if (typeof v !== 'string' || !v.trim() || v.length > n || HEN.test(v)) no('字の形'); if (KAZU.test(v.normalize('NFKC'))) no('個数か割合が入っている'); return v; };
  const L = (v, a, b) => Array.isArray(v) && v.length >= a && v.length <= b ? v : no('数の形');
  const toki = t => { L(t, 2, 2); if (!t.every(Number.isInteger) || t[0] < 0 || t[0] >= t[1] || t[1] > 24) no('時間の形'); return [t[0], t[1]]; };
  const shu = v => L(v, 1, 12).map(x => ji(x, 14));
  const one = q => ({ u: shu(q.up), w: ji(q.why, 60), d: ji(q.who, 50), t: toki(q.time), k: (KON.includes(q.kon) || no('根拠の強さの形')) && q.kon === '考え方だけ', g: typeof q.kik === 'string' && q.kik.length <= 40 && !HEN.test(q.kik) && !KAZU.test(q.kik.normalize('NFKC')) && !ng(q.kik) ? q.kik : '' });
  try {
    const x = rd(f);
    if (x.week !== week) no('名前と中身の週がちがう');
    const out = Object.fromEntries(SID.map(s => [s, L(x.stores?.[s]?.days, 7, 7).map((d, i) => {
      if (d.date !== add(week, i)) no('日付の並び');
      return { top: L(d.top, 0, 3).map(one), down: L(d.down, 0, 1).map(q => ({ u: shu(q.c), w: ji(q.why, 60), t: toki(q.time) })), hoka: L(d.hoka, 0, 30).map(one) };
    })]));
    if (ng(JSON.stringify(out))) no('出さない言葉がある');
    return out;
  } catch (e) { memo(`× 予測 ${week}週：売れやすい傾向だけ抜いて送ります（${e instanceof SyntaxError ? 'JSON でない' : kakusu(e)}）`); return null; }
}

// 1週ぶんの束（2店）。src＝{ calc, A, chizu }
function taba(dir, week, src, memo = () => {}) {
  const jf = path.join(dir, '時間', week + '.json');
  const Y = rd(path.join(dir, '予測', week + '.json')), G = rd(path.join(dir, '外部', week + '.json')), J = fs.existsSync(jf) ? rd(jf) : null;
  if (Y.week !== week || G.week !== week || (J && J.week !== week)) throw new Error('名前と中身の週がちがう');
  let cut = 0; const KEI = keiko(dir, week, memo);
  const SOTO = /冊子|お店づくり|社外秘|本部|計画基盤|ミル|ソロ|手順|マスタ|データ[\\/]|[\\]|[a-z]+_data|\.(json|csv|mjs|md|html|js)\b/i, naka = t => t.replace(/（[^（）]*(?:\\|\.(?:md|json|csv|mjs))[^（）]*）/g, '').replace(/マスタ/g, '').trim(),   // 店の中のファイルの場所は落とす
    dashi = (t, n) => typeof t === 'string' && !ng(t) && !SOTO.test(naka(t)) ? naka(t).slice(0, n) : '', kazu = x => { const c = dashi(x.peopleNote, 120); return num(x.people) === null || !c ? '' : x.people.toLocaleString('ja-JP') + (/台数|台）|台の/.test(c) ? '台' : '人') + '（' + c + '）'; };   // 情報の元と理由：出せない所は空にする（その件だけ）
  const ok = t => { if (typeof t !== 'string') return ''; if (ng(t)) { cut++; return ''; } return t; };
  const out = { week, stores: {} };
  for (const s of SID) {
    const D = Y.stores?.[s]?.days, Gd = G.stores?.[s]?.days, C = src.chizu[s];
    if (!Array.isArray(D) || D.length !== 7 || !Array.isArray(Gd) || Gd.length !== 7 || !C) throw new Error('7日そろっていない');
    D.forEach((d, i) => {
      if (d.date !== add(week, i) || Gd[i].date !== d.date) throw new Error('日付の並び');
      ireJk(d, J, s);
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
      days: D.map((d, i) => {
        const H = K.hours(d), g = K.gai(d.date), w = g.weather || {}, key = md(d.date), sum = q => H.reduce((a, x) => a + x[q], 0);
        if (!H || H.length !== 24 || H.some((x, i) => x.h !== i || !(x.ki >= 0) || !(x.bi >= 0)) || sum('ki') !== d.kyaku || sum('bi') !== d.base.kyaku) throw new Error('時間別の客数が、1日の客数と合わない');
        const F = g.factors.filter(x => ok(x.name));
        let uc = null; try { uc = uchiwake(d, H, w, ng); if (ng(JSON.stringify(uc))) throw new Error('計算の元：出さない言葉'); } catch (e) { uc = null; memo(`× 予測 ${week}週 ${s} ${key}：計算の元だけ抜いて送ります（${kakusu(e)}）`); }
        return {
          date: d.date, one: ok(g.one), k: num(d.kyaku), H: H.map(x => [x.ki, x.bi]),
          sky: ok(w.sky), by: (w.byTime || []).map(x => ({ sky: ok(x.sky), pop: num(x.pop), rain: num(x.rainMm), snow: num(x.snowCm) })),
          sun: (w.sun || ['7:00', '16:44']).map(t => K.tjM(t)),
          f: F.map(x => ({ name: x.name, dir: ['up', 'down'].includes(x.dir) ? x.dir : 'mix', kind: ok(x.kind), conf: num(x.conf) || 1, r: K.jikoku1(x).map(r => [r[0], r[1]]), m: dashi(x.src, 80), y: dashi(x.why, 160), s: kazu(x) })),
          ...(uc && { uc }),
          p: P.map(p => {
            const re = p.match && new RegExp(p.match), ht = p.shop && HT.find(q => q.shop === p.shop), hr = ht ? ok(ht[key]) : '';
            return { f: re ? F.flatMap((x, i) => re.test(x.name) ? [i] : []) : [], hr, ak: K.aki(hr) };
          }),
          dia: (G.dia?.[s] || []).filter(q => (!q[2] || q[2].includes(d.date)) && ok(q[1])).map(q => [K.tjM(q[0]), q[0], q[1]]).sort((a, b) => a[0] - b[0]),
          ...(KEI && { kei: KEI[s][i] })
        };
      })
    };
  }
  if (cut) memo(`${week}週：出さない言葉があったので、${cut}か所を抜きました`);
  const r = JSON.parse(JSON.stringify(out));
  tashikame(r, KATA);
  if (ng(JSON.stringify(r))) throw new Error('出さない言葉が残っている');
  return r;
}

function yomu(dir) {
  const kiban = fs.readFileSync(path.join(dir, 'kiban.js'), 'utf8'), calc = keisan(kiban);
  const t = fs.readFileSync(path.join(dir, '..', 'data', 'keiei_data.js'), 'utf8'), i = t.indexOf('window.KEIEI_DATA');
  if (i < 0) throw new Error('経営管理のデータが読めない');
  const zen = JSON.parse(t.slice(t.indexOf('{', i), t.lastIndexOf('}') + 1)), A = { week: zen.week };   // この束で使うのは、時間別の客数の実績だけ（zen・kiban は店長だけの束が使う）
  return { kiban, zen, calc, A, chizu: Object.fromEntries(SID.map(s => [s, rd(path.join(dir, '地図', s + '.json'))])) };
}
// 予測と外部要因がそろっていて、まだ終わっていない週だけ計算する（終わった週は、送った時のまま変えない）
function weeksOf(dir, now) {
  return fs.readdirSync(path.join(dir, '予測')).flatMap(n => /^(\d{4}-\d{2}-\d{2})\.json$/.exec(n)?.[1] ?? [])
    .filter(w => add(w, 6) >= kyo(now) && fs.existsSync(path.join(dir, '外部', w + '.json'))).sort();
}
function tsukuru(dir, now, log) {
  const good = [], bad = {}, W = weeksOf(dir, now);
  let src;
  try { if (W.length) src = yomu(dir); } catch (e) { for (const w of W) bad[w] = 1; log('× 予測：' + kakusu(e)); return { good, bad, W }; }
  for (const w of W) {
    try { const j = taba(dir, w, src, log); good.push({ week: w, j, sha: sha(JSON.stringify(j)) }); }
    catch (e) { bad[w] = 1; log(`× 予測 ${w}週：${kakusu(e)}`); }
  }
  return { good, bad, W, src };
}

// 読むファイルの印（大きさと時刻）。前と同じなら、開かずに終わる
function shirushi(dir, now) {
  const files = [path.join(dir, 'kiban.js'), ...['data/keiei_data.js', ...MISE.KEIEI].map(f => path.join(dir, '..', f)), ...SID.map(s => path.join(dir, '地図', s + '.json')),
    ...weeksOf(dir, now).flatMap(w => ['予測', '外部', '時間', '傾向'].map(d => path.join(dir, d, w + '.json')))];
  return sha(fs.readFileSync(__filename)) + sha(fs.readFileSync(require.resolve('./yosoku-mise.cjs'))) + sha(fs.readFileSync(require.resolve('./yosoku-moto.cjs'))) + files.map(f => { const s = fs.statSync(f, { throwIfNoEntry: false }); return '|' + (s ? s.size + ':' + Math.round(s.mtimeMs) : '-'); }).join('');
}

// 計算は別のプロセスでして、終わらない時は止める（mill-send が終わらないと、次の回の FF の送りが動かないため）
function betsu(dir, now, oya, log) {
  let t;
  try { t = cp.execFileSync(process.execPath, [__filename, '--keisan', dir, String(now)], { input: JSON.stringify(oya), timeout: Number(process.env.YOSOKU_MATSU) || 90000, killSignal: 'SIGKILL', maxBuffer: 64 * 1024 * 1024, windowsHide: true, encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }); }
  catch (e) {
    const bad = Object.fromEntries(weeksOf(dir, now).map(w => [w, 1]));
    log('× 予測：' + (e.code === 'ETIMEDOUT' ? '計算が時間内に終わらないので、止めました' : '計算が動きませんでした'));
    return { r: { good: [], bad }, m: { good: [], bad } };
  }
  const x = JSON.parse(t); x.logs.forEach(s => log(s)); return x;
}

async function send({ net, box, code, getPub, seal, home, now, log, fetch }) {
  const file = path.join(home, 'yosoku.json');
  if (!fs.existsSync(file)) return 0;   // 予測を使っていない PC
  let c = rd(file);
  const save = () => fs.writeFileSync(file, JSON.stringify(c, null, 1));
  if (c.box !== box) c = { dir: c.dir, box, sent: {}, stamp: '' };
  c.mise ||= {};   // 店長だけの束の「送った」
  const stamp = shirushi(c.dir, now), oya = await MISE.yomuOya(fetch, weeksOf(c.dir, now), now);
  let bad = {}, badm = {};
  // オフィスが読めない回は、前に読めた時の MH を消さない（元のファイルが変わった時だけ、MH を空にして作り直す）
  if (c.stamp === stamp && (c.oya === oya.shi || !oya.ok)) log('予測：新しい物はありません。');
  else {
    const { r, m } = betsu(c.dir, now, oya, log), n = Object.keys({ ...r.bad, ...m.bad }).length;
    const todo = [['y', '予測', c.sent, r.good], ['m', '予測（店長だけ）', c.mise, m.good]].flatMap(([k, name, sent, good]) => good.filter(v => sent[v.week]?.sha !== v.sha).map(v => ({ ...v, k, name, sent })));
    bad = r.bad; badm = m.bad;
    if (todo.length) {
      const pub = await getPub();
      for (const v of todo) {
        await net.put(`${box}~${v.k}~${v.week}`, await seal({ week: v.k + '|' + v.week, n: 1, t: now, sha: v.sha, j: v.j }, pub, code));
        v.sent[v.week] = { sha: v.sha, t: now }; save();   // 書けた週だけ「送った」にする
        log(`${v.name}を送りました：${v.week}週`);
      }
    } else if (!n) log('予測：中身は前と同じです。');
    c.stamp = n ? '' : stamp; c.oya = oya.shi;
  }
  for (const k of ['sent', 'mise']) c[k] = Object.fromEntries(Object.entries(c[k]).filter(([w]) => add(w, 7 * NOKOSU) >= kyo(now)).sort());
  save();
  const toki = o => Object.fromEntries(Object.entries(o).map(([w, v]) => [w, v.t]));
  await net.put(box + '~ypc', JSON.stringify({ t: now, w: toki(c.sent), bad, m: toki(c.mise), badm }));
  return Object.keys({ ...bad, ...badm }).length ? 1 : 0;
}

function main(args, { home = path.join(os.homedir(), '.ff-mill'), now = Date.now(), log = console.log } = {}) {
  const file = path.join(home, 'yosoku.json');
  let c = {}; try { c = rd(file) || {}; } catch { /* 無い時・壊れた時：connect で作り直す（次の回に、全部の週を送り直す） */ }
  if (args[0] === 'connect' && args[1] && fs.existsSync(path.join(args[1], '予測'))) {
    fs.mkdirSync(home, { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ ...c, dir: path.resolve(args[1]), stamp: '' }, null, 1));
    log('覚えました。次の mill-send から、予測も送ります。'); return 0;
  }
  const dir = args[1] || c.dir;
  if (args[0] !== '--dry' || !dir) throw new Error('使い方: yosoku-send.cjs connect <計画基盤のフォルダ> | --dry [フォルダ]');
  const r = tsukuru(dir, now, log);
  r.good.forEach(v => log(`${v.week}週 ${Math.round(Buffer.byteLength(JSON.stringify(v.j)) / 1024)}KB`));
  const m = MISE.tsukuru(dir, r, MISE.NASHI, log);   // オフィスにもつながない（MH は空で作る）
  m.good.forEach(v => log(`${v.week}週 店長だけの束 ${Math.round(Buffer.byteLength(JSON.stringify(v.j)) / 1024)}KB`));
  if (!r.good.length) log('送る週がありません。');
  return Object.keys({ ...r.bad, ...m.bad }).length ? 1 : 0;
}

module.exports = { main, send, taba, yomu, tashikame, tsukuru, KATA, NG, GYO, toridasu, ireJk, add, kyo, num, rd, sha, kakusu, SID };
const MISE = require('./yosoku-mise.cjs');   // 上の部品を使うので、最後に読む
if (require.main === module && process.argv[2] === '--keisan') {   // send() が呼ぶ。標準入力＝オフィスから読んだ物、標準出力＝できた束（どちらもファイルに残さない）
  const [dir, now] = process.argv.slice(3), logs = [], log = s => logs.push(s), r = tsukuru(dir, Number(now), log);
  const m = MISE.tsukuru(dir, r, JSON.parse(fs.readFileSync(0, 'utf8')), log);
  process.stdout.write(JSON.stringify({ r: { good: r.good, bad: r.bad }, m, logs }));
} else if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); } catch (e) { console.error('× ' + e.message); process.exitCode = 2; }
}
