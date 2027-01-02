// ミルのデータを、FF の「受け箱」へ送る道具（PC 側）。2026-12-29
//   node tools/mill-send.cjs connect <つなぐ番号> <ミルの _data フォルダ>   最初の1回だけ
//   node tools/mill-send.cjs                                               送る（新しい版がある時だけ書く）
//   node tools/mill-send.cjs --dry                                         ネットにつながず、何を送るかだけ見る
// ・合言葉も、開ける鍵も持たない。FF が置いた「閉める鍵」で暗号にして置くだけ（自分でも開けられない）。
// ・閉める鍵は、つなぐ番号（鍵の指紋）と合う時だけ使う。だれかが鍵をすり替えても送らない。
// ・送るのは FF が使う項目だけ。客数などの下書き（ffKeisan・checked など）は PC から出さない。
// ・ミルのファイルは読むだけ。画面・記録には、週・版・時刻だけを出す（中身の数字は出さない）。
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createHash, webcrypto } = require('node:crypto');

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const sha = s => createHash('sha256').update(s, 'utf8').digest();
const codeOf = pub => [...sha(pub).subarray(0, 16)].map(b => ALPHABET[b & 31]).join('');
const boxOf = code => sha('ff-millbox::' + code).toString('hex');
const b64 = buf => Buffer.from(buf).toString('base64');
const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

// FF（gaibuImport・saleRows）が読む項目だけにする
function slim(j) {
  const rows = (a, keys) => (Array.isArray(a) ? a : []).filter(Boolean).map(x => pick(x, keys));
  const out = {
    week: pick(j.week, ['start', 'end']), ...pick(j, ['createdAt', 'updatedAt']),
    days: rows(j.days, ['date', 'weather', 'labels']),
    items: rows(j.items, ['date', 'dateEnd', 'store', 'short', 'title']),
    ff: rows(j.ff, ['date', 'store', 'cat', 'from', 'to', 'pct', 'reason'])
  };
  if (Array.isArray(j.sales)) out.sales = j.sales;
  return out;
}

// 週ごとに、いちばん大きい _vN を1つ読む。読めない時は古い版に下げず、bad にする（黙って前の版を「最新」にしない）
function newest(dir, now) {
  const weeks = {};
  for (const name of fs.readdirSync(dir)) {
    const m = /^外部要因_(\d{4}-\d{2}-\d{2})週(?:_v(\d+))?\.json$/.exec(name);
    if (!m || Date.parse(m[1]) < now - 14 * 864e5) continue;   // 終わった週は送らない
    const n = Number(m[2] || 1);
    if (!weeks[m[1]] || n > weeks[m[1]].n) weeks[m[1]] = { week: m[1], n, file: path.join(dir, name) };
  }
  return Object.values(weeks).sort((a, b) => a.week < b.week ? -1 : 1).map(w => {
    try {
      const t = Math.round(fs.statSync(w.file).mtimeMs);
      const j = JSON.parse(fs.readFileSync(w.file, 'utf8').replace(/^\uFEFF/, ''));
      if (j.week?.start !== w.week || !Array.isArray(j.days) || !Array.isArray(j.ff)) throw new Error('形がちがう');
      const s = slim(j);
      return { ...w, t, j: s, sha: sha(JSON.stringify(s)).toString('hex') };
    } catch (e) { return { ...w, bad: e.message.slice(0, 40).replace(/\d/g, '*') }; }
  });
}

async function seal(v, pub, code) {
  const { subtle } = webcrypto;
  const rsa = await subtle.importKey('spki', Buffer.from(pub, 'base64'), { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const raw = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const aes = await subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt']);
  const body = Buffer.from(JSON.stringify({ week: v.week, n: v.n, t: v.t, sha: v.sha, j: v.j }), 'utf8');
  const c = await subtle.encrypt({ name: 'AES-GCM', iv, additionalData: Buffer.from(code + '|' + v.week) }, aes, body);
  const d = JSON.stringify({ v: 1, k: b64(await subtle.encrypt({ name: 'RSA-OAEP' }, rsa, raw)), iv: b64(iv), c: b64(c) });
  if (d.length > 900000) throw new Error('大きすぎて1文書に入りません');   // Firestore は1文書 1MiB まで
  return d;
}

// Firestore（アプリと同じ公開の設定・匿名サインイン・1文書ずつ）
function cloud(fetch, conf, save) {
  const src = fs.readFileSync(path.join(__dirname, '..', 'v2', 'core.js'), 'utf8');
  const key = /apiKey: '([^']+)'/.exec(src)[1], project = /projectId: '([^']+)'/.exec(src)[1];
  const root = `projects/${project}/databases/(default)/documents`, api = 'https://firestore.googleapis.com/v1/';
  let token;
  async function call(url, body, form) {
    const r = await fetch(url, {
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(20000),
      headers: { ...(body && { 'content-type': form ? 'application/x-www-form-urlencoded' : 'application/json' }), ...(token && { authorization: 'Bearer ' + token }) },
      ...(body && { body: form ? new URLSearchParams(body).toString() : JSON.stringify(body) })
    });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error(`${new URL(url).hostname} ${r.status} ${(await r.json().catch(() => ({})))?.error?.status || ''}`);
    return r.json();
  }
  async function signIn() {
    if (token) return;
    if (conf.refresh) {
      try { token = (await call('https://securetoken.googleapis.com/v1/token?key=' + key, { grant_type: 'refresh_token', refresh_token: conf.refresh }, true)).id_token; return; }
      catch (e) { if (!/ 400 /.test(e.message)) throw e; }   // 印が古い時だけ、入り直す
    }
    const a = await call('https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + key, { returnSecureToken: true });
    token = a.idToken; conf.refresh = a.refreshToken; save();
  }
  return {
    async get(id) { await signIn(); return (await call(api + root + '/keiei_stores/' + encodeURIComponent(id)))?.fields?.d?.stringValue ?? null; },
    async put(id, d) {
      await signIn();
      await call(api + root + ':commit', { writes: [{
        update: { name: `${root}/keiei_stores/${id}`, fields: { n: { integerValue: '1' }, d: { stringValue: d } } },
        updateTransforms: [{ fieldPath: 'at', setToServerValue: 'REQUEST_TIME' }]   // アプリの書き方（serverTimestamp）と同じ形
      }] });
    }
  };
}

async function main(args, { fetch = globalThis.fetch, home = path.join(os.homedir(), '.ff-mill'), now = Date.now(), log = console.log } = {}) {
  const file = path.join(home, 'config.json');
  const save = () => { fs.mkdirSync(home, { recursive: true }); fs.writeFileSync(file, JSON.stringify(conf, null, 1)); };
  let conf = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const getPub = async net => {
    const pub = await net.get(boxOf(conf.code) + '~pub');
    if (!pub) throw new Error('この番号の受け箱がありません。番号を確かめてください。');
    if (codeOf(pub) !== conf.code) throw new Error('受け箱の鍵が、番号と合いません。送りません。');
    return pub;
  };
  if (args[0] === 'connect') {
    const code = String(args[1] || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (code.length !== 16 || !args[2] || !fs.existsSync(args[2])) throw new Error('使い方: connect <つなぐ番号16字> <ミルの _data フォルダ>');
    conf = { code, dir: args[2], refresh: conf.refresh, sent: {} };
    await getPub(cloud(fetch, conf, () => {}));   // 番号が合う時だけ残す
    save(); log('つながりました。続けて送ります。');
  } else if (args.length && args[0] !== '--dry') throw new Error('使い方: mill-send.cjs [connect <番号> <フォルダ> | --dry]');
  const dir = args[0] === '--dry' ? args[1] || conf.dir : conf.dir;
  if (!dir || (!conf.code && args[0] !== '--dry')) throw new Error('まだつながっていません（connect を先に）。');

  const list = newest(dir, now), bad = {};
  for (const v of list) if (v.bad) { bad[v.week] = v.n; log(`× ${v.week}週 v${v.n}：読めません（${v.bad}）`); }
  const good = list.filter(v => !v.bad);
  if (args[0] === '--dry') { good.forEach(v => log(`${v.week}週 v${v.n} ${new Date(v.t).toLocaleString('ja-JP')} ${Math.round(JSON.stringify(v.j).length / 1024)}K字`)); return Object.keys(bad).length ? 1 : 0; }

  const net = cloud(fetch, conf, save), box = boxOf(conf.code);
  const todo = good.filter(v => conf.sent?.[v.week] !== v.n + '|' + v.sha);
  if (todo.length) {
    const pub = await getPub(net);
    for (const v of todo) {
      await net.put(`${box}~w~${v.week}`, await seal(v, pub, conf.code));
      (conf.sent ||= {})[v.week] = v.n + '|' + v.sha; save();   // 書けた物だけ「送った」にする。途中で切れたら、次の回に残りを送る
      log(`送りました：${v.week}週 v${v.n}`);
    }
  } else log('新しい版はありません。');
  await net.put(box + '~pc', JSON.stringify({ t: now, bad }));
  // アプリの「予測」の束（tools/yosoku-send.cjs）。FF の分を全部送り終わってから。こちらが失敗しても、FF の分には関わらない
  let y = 1;
  try { y = await require('./yosoku-send.cjs').send({ net, box, code: conf.code, getPub: () => getPub(net), seal, home, now, log, fetch }); }
  catch (e) { log('× 予測：' + String(e.message).slice(0, 60).replace(/\d/g, '?')); }
  return Object.keys(bad).length || y ? 1 : 0;
}

module.exports = { main, newest, slim, seal, codeOf, boxOf, cloud };
if (require.main === module) main(process.argv.slice(2)).then(c => { process.exitCode = c; }, e => { console.error('× ' + e.message); process.exitCode = 2; });
