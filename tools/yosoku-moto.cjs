// 予測の客数の「＋◯人・−◯人」が、何の情報から何人と出たか（計算の元）。2027-01-02
// れんさん「どのリサーチの情報から何人と導き出されてるのか、そこまで記載されてた方がいい」
// ・人数は、計画基盤の予測（adj＝足し引き）をそのまま使う。ここで新しい人数は作らない。足し算が1人でも合わない日があれば、その店の内訳は出さない。
// ・時間ごとの分け方は、時間別の客数の計算（kiban.js の hours()）を逆にたどるだけ。足すと、その時間の差とぴったり同じになる。
const num = v => typeof v === 'number' && Number.isFinite(v);
const md = s => Number(s.slice(5, 7)) + '/' + Number(s.slice(8, 10));
const REJI = 'この店のレジの客数', YU = 16;   // YU＝夕方の始まり（予測の朝・昼・夕の分け方と同じ）
// 文のうち、出さない言葉（客単価など）が入った所だけを落とす
const sute = (t, ng) => String(t || '').split(/(?<=。)|、(?=客数)/).map(x => x.trim()).filter(x => x && !ng(x)).join('').replace('増えた分の半分', '変わった分の半分').replace(/より([−-]?)([\d.]+)%/, (m, a, b) => 'より' + b + '%' + (a ? '少ない' : '多い')).replace(/^、/, '').replace(/([−-])(?=\d)/g, '−');

// 合計が v ちょうどになるように丸める
function marume(L, v) {
  const a = L.map(Math.round); let d = v - a.reduce((p, q) => p + q, 0);
  while (d) { const s = Math.sign(d); let k = 0; L.forEach((x, i) => { if ((x - a[i]) * s > (L[k] - a[k]) * s) k = i; }); a[k] += s; d -= s; }
  return a;
}

// 1日ぶん。d＝予測の1日、H＝hours(d)、w＝外部の天気
function uchiwake(d, H, w, ng) {
  const no = t => { throw new Error('計算の元：' + t); }, L = [];
  const sh = H.map(x => x.sh), s0 = H.map(x => x.b / d.base.kyaku), A = (d.adj || []).filter(q => num(q.kyaku));
  if (!sh.every(num) || !s0.every(num)) no('時間の割合が無い');
  let ame = 0;
  const push = (n, v, m, c, h) => { if (v || h.some(x => Math.abs(x) >= .5)) L.push({ n, v, m, c: c || '', h }); };
  const heri = A.reduce((p, q) => p + (num(q.heri) ? q.heri : /天気|雨|雪/.test(q.name) ? Math.min(0, q.kyaku) : 0), 0);
  const hareta = H.map((x, i) => x.k - (d.kyaku - heri) * sh[i]), kata = sh.map((x, i) => (x - s0[i]) * d.base.kyaku);   // 雨で減る分・時間の形がちがう分
  for (const q of A) {
    const c = sute(q.note, ng);
    if (/天気|雨|雪/.test(q.name)) {
      const h = num(q.heri) ? q.heri : Math.min(0, q.kyaku), m = q.kyaku - h, yo = /(\d+\/\d+ \d+時発表)/.exec(w?.note || '');
      push('この日の雨・雪', h, '天気の予報（日本気象協会・気象庁' + (yo ? '。' + yo[1] : '') + '）と、' + REJI + 'を雨の日だけ集めた物', c.replace(/土台の.*$/, ''), heri ? hareta.map(x => x * h / heri) : sh.map(() => 0)); ame += h;
      push('ふだんの日に入っている雨の分を戻す', m, '過去の天気（気象庁）と、' + REJI, (/土台の(\d+)日のうち雨だった(\d+)日/.exec(q.note) || []).length ? c.match(/土台の(\d+)日のうち雨だった(\d+)日/).slice(1).join('日のうち') + '日が雨だった。その日に減っていた分を足した。' : '', sh.map(x => x * m));
    } else if (q.id === 'toukei') {
      const P = [...String(q.note).matchAll(/([^。：]+)：([^（。]+)（([^）]+)）＝ (-?[\d.]+)人/g)], V = P.length ? marume(P.map(x => Number(x[4])), q.kyaku) : [];
      if (!P.length) push(q.name.replace(/^統計（|）$/g, ''), q.kyaku, '公的な統計', c, sh.map(x => x * q.kyaku));
      P.forEach((x, i) => push(x[1].trim().replace(' 合計', ''), V[i], /気温/.test(x[1]) ? '気象庁 松本の月ごとの平均気温（2024年と2025年）' : '長野県 観光地利用者統計（去年の同じ月）', '直近' + (d.base.from || []).length + '回のころ → この日のころ：' + x[2].trim().replace('→', ' → ') + '（月ごとの平均を日にならした数。この日の' + (/気温/.test(x[1]) ? '予報' : '人出の予想') + 'ではありません）。過去の実績から、' + x[3].replace('で', 'ちがうと ').replace(/-(?=\d)/, '−') + '。', sh.map(z => z * V[i])));
    } else if (q.id === 'renkyu') {
      // 足し引きした人数は夕方（16時から）だけに置く。残りは、時間ごとの割合の直し（合計は0人）
      const y = sh.slice(YU).reduce((p, x) => p + x, 0), h = sh.map((x, i) => i < YU ? 0 : q.kyaku * x / y);
      push(q.name, q.kyaku, REJI + '（前の連休と、ふつうの土日の夕方）', c, h); sh.forEach((x, i) => { kata[i] += x * q.kyaku - h[i]; });
    } else if (/流れ/.test(q.name)) push(q.name, q.kyaku, REJI + '（直近14日）', c, sh.map(x => x * q.kyaku));
    else if (q.id === 'mazeru') push('ほかの計算の見方とならした分', q.kyaku, REJI + '（' + (q.n || 96) + '通りの計算の平均）', '古い日をどれだけ重く見るか・曜日の差・統計の効きを変えて計算し、平均に寄せた。1つの計算だけを信じないため。', sh.map(x => x * q.kyaku));
    else if (q.id === 'toku') push(q.name.replace('の倍率', ''), q.kyaku, q.n === 1 ? '松本新村店の、前の' + q.name.replace('の倍率', '') + 'のレジの客数（1日ぶん。2店で記録があるのは、この1日だけ）' : '松本新村店と信濃大町駅前店の、前の' + q.name.replace('の倍率', '') + 'のレジの客数（合わせて' + q.n + '日ぶん）', c.replace(/^前の\d+日の実績から、?/, ''), sh.map(x => x * q.kyaku));
    else if (q.kyaku) push(ng(q.name) ? 'そのほか' : q.name, q.kyaku, '計算の記録', c, sh.map(x => x * q.kyaku));
  }
  if (kata.some(x => Math.abs(x) >= .5)) push('時間ごとの割合の直し', 0, d.jk?.m === '去年' ? REJI + '（去年の年末年始の、時間ごとの割合）' : REJI + '（土日の、時間ごとの割合）', '1日の合計は変えず、多い時間と少ない時間だけを直した。', kata);
  if (ame !== heri) no('雨の分');
  const T = L.reduce((p, q) => p + q.v, 0); if (d.base.kyaku + T !== d.kyaku) no('足しても1日の差にならない');
  H.forEach((x, i) => { if (Math.abs(L.reduce((p, q) => p + q.h[i], 0) - (x.k - x.b)) > .02 + .5 * (A.length + 3)) no('足しても時間の差にならない'); });
  // 出す人数は、画面の「ふだんより ◯人」（四捨五入した数どうしの差）に合わせて丸める
  const M = H.map((x, i) => marume(L.map(q => q.h[i]), x.ki - x.bi));
  L.forEach((q, j) => { q.h = M.map(a => a[j]); });
  return { f: (d.base.from || []).map(md), b: d.base.kyaku, L };
}
module.exports = { uchiwake, marume, sute };
