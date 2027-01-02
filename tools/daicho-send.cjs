// 在庫の台帳に足す品を、アプリへ届ける道具（PC 側）。2027-01-02 れんさん「台帳の件はいれといて、無理ならせめてボタンワンタップで追加されるようにして」
//   node tools/daicho-send.cjs --dry <足す品のファイル.json>   ネットにつながず、形と大きさだけ見る
//   node tools/daicho-send.cjs <足す品のファイル.json>         届ける（前に届けた物と入れかわる）
// ・ファイルは、在庫の「台帳のファイル」と同じ形 {v, items, photos}。足す品だけを入れる。
// ・「予測」と同じ受け箱・同じ暗号（閉める鍵だけを使う。自分でも開けられない）。アプリは、台帳に無い品だけを足す（今ある品は書きかえない）。
// ・番号・品名・値段・写真は社外秘。画面・記録には、品の数と大きさだけを出す。
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { createHash } = require('node:crypto');
const { seal, codeOf, boxOf, cloud } = require('./mill-send.cjs');

function yomu(file) {
  const f = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')), no = t => { throw new Error(t); };
  if (!/^[\w-]{1,40}$/.test(f.v || '') || !Array.isArray(f.items) || !f.items.length || f.items.length > 60) no('足す品のファイルではありません（1回に60品まで）');
  const ids = new Set();
  for (const c of f.items) { if (!/^[\w-]{1,20}$/.test(c.id || '') || !c.name || !Number.isInteger(c.cat) || ids.has(c.id)) no('品の形がちがいます'); ids.add(c.id); }
  const photos = f.photos || {};
  for (const [i, d] of Object.entries(photos)) if (!ids.has(i) || !/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(d)) no('写真の形がちがいます');
  return { week: 'add', v: f.v, items: f.items, photos };
}
async function main(args, { fetch = globalThis.fetch, home = path.join(os.homedir(), '.ff-mill'), now = Date.now(), log = console.log } = {}) {
  const dry = args[0] === '--dry', file = args[dry ? 1 : 0]; if (!file) throw new Error('使い方: daicho-send.cjs [--dry] <足す品のファイル.json>');
  const j = yomu(file), s = JSON.stringify(j); log(`${j.items.length}品・写真${Object.keys(j.photos).length}枚・${Math.round(s.length / 1024)}KB`); if (dry) return 0;
  const conf = JSON.parse(fs.readFileSync(path.join(home, 'config.json'), 'utf8')), net = cloud(fetch, { ...conf }, () => {}), box = boxOf(conf.code);   // 設定のファイルには書かない（10分ごとの道具と取り合わない）
  const pub = await net.get(box + '~pub'); if (!pub || codeOf(pub) !== conf.code) throw new Error('受け箱の鍵が、番号と合いません。送りません。');
  await net.put(box + '~d~add', await seal({ week: 'd|add', n: 1, t: now, sha: createHash('sha256').update(s).digest('hex'), j }, pub, conf.code));
  await net.put(box + '~dpc', JSON.stringify({ t: now, v: j.v, n: j.items.length }));   // 中身を書けた後に、印を置く
  log('届けました。アプリの在庫に「足す」ボタンが出ます。'); return 0;
}
module.exports = { main, yomu };
if (require.main === module) main(process.argv.slice(2)).then(c => { process.exitCode = c; }, e => { console.error('× ' + e.message); process.exitCode = 2; });
