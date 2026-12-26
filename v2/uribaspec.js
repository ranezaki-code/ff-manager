(function () {
  'use strict';

  const stringify = JSON.stringify;
  const groups = [
    ['ウォークインの前', 'クルーA', 'sake soft'],
    ['左の壁・冷凍', 'クルーA', 'ice1 reion'],
    ['左の壁・日配', 'クルーA', 'chilled nippai reizo beihan machi'],
    ['冷凍の島', 'クルーB', 'wayo ice2'],
    ['加工食品の島', 'クルーB', 'soup josake sokuseki beika kako nichi3'],
    ['菓子とパンの島', 'クルーD', 'wagashi bakery snack orig dessert1 dessert2 nl'],
    ['日用品の島', 'クルーD', 'nichi2 toy poke muji eiyo season'],
    ['右の壁', 'クルーD', 'gift zasshi nichi1 shinbun'],
    ['レジまわり', 'クルーD', 'jff hff tabako']
  ].map(([name, by, keys], i) => ({ name, by, keys: keys.split(' '), number: i + 1 }));
  const OMACHI_MAP = (function(){
    const ox=217, oy=100, raw=[
      ['back','',217,1700,645,1880,'none',[],'cell',''],
      ['souji','清掃\n用具入れ',217,123,376,236,'none',[],'cell','broom'],
      ['wc1','トイレ①',566,123,799,349,'red',['toilet'],'cell','toilet'],
      ['wc2','トイレ②',802,123,1095,258,'red',['toilet'],'cell','toilet'],
      ['walkin','ウォークイン',296,351,959,396,'red',['stock_red'],'cell',''],
      ['sake','酒類',296,398,588,464,'red',['face_red','stock_red'],'cell','bottle'],
      ['soft','ソフトドリンク',591,398,959,464,'red',['face_red','stock_red'],'cell','bottle'],
      ['ice1','冷凍食品\nアイス\nクリーム①',217,511,295,783,'red',['face_red'],'cell','snow'],
      ['reion','冷温',217,786,295,875,'red',['face_red','stock_red'],'cell','thermo'],
      ['wayo','常温和\n洋菓子\n生鮮品',386,557,430,806,'red',['face_red','face_daily'],'cell',''],
      ['ice2','冷凍食品\nアイスクリーム②',434,511,587,875,'red',['face_red'],'cell','snow'],
      ['soup','スープ',726,511,885,555,'red',['face_red','stock_red'],'cell',''],
      ['josake','常温酒',726,557,799,691,'red',['face_red','stock_red'],'cell','bottle'],
      ['sokuseki','即席麺',802,557,885,691,'red',['face_red','stock_red'],'cell','box'],
      ['beika','米菓・珍味',726,694,799,828,'red',['face_red','stock_red'],'cell','box'],
      ['kako','加工食品',802,694,885,828,'red',['face_red','stock_red'],'cell','box'],
      ['nichi3','日用品③',726,831,885,875,'red',['face_red','stock_red'],'cell',''],
      ['gift','ギフトカード',1017,511,1095,600,'red',[],'cell','card'],
      ['copyw','コピー機',1017,603,1095,691,'red',['atm'],'cell','kiosk'],
      ['loppi','Loppi',1017,694,1095,783,'red',['atm'],'cell','kiosk'],
      ['atm','ATM',1017,786,1095,875,'red',['atm'],'cell','kiosk'],
      ['zasshi','雑誌',1017,878,1095,966,'red',[],'cell','archive'],
      ['inu','犬走り',1099,100,1198,1903,'red',['outside'],'zone',''],
      ['chilled','チルド飲料',217,878,295,966,'both',['stock_red'],'cell','bottle'],
      ['nippai','日配食品',217,969,295,1058,'both',['face_daily'],'cell','archive'],
      ['reizo','冷蔵ケース',217,1061,295,1263,'both',['face_daily'],'cell','thermo'],
      ['beihan','米飯',217,1266,295,1355,'both',['face_daily'],'cell','rice'],
      ['machi','まちかど\n厨房',217,1358,295,1446,'both',['face_ff'],'cell','rows'],
      ['bakery','ベーカリー',434,969,513,1171,'both',['face_daily'],'cell','bakery'],
      ['dessert1','デザート①',434,1174,513,1308,'both',['face_daily'],'cell','snow'],
      ['jff','常温FF',217,1471,319,1537,'both',['face_ff'],'cell','rows'],
      ['hff','ホットFF',322,1471,432,1537,'both',['face_ff'],'cell','flame'],
      ['wagashi','常温和菓子',434,923,587,966,'blue',['face_blue','stock_blue'],'cell',''],
      ['snack','スナック',516,969,587,1103,'blue',['face_blue','stock_blue'],'cell','box'],
      ['orig','オリジナル\n菓子',516,1106,587,1240,'blue',['face_blue','stock_blue'],'cell','box'],
      ['nl','NL菓子',516,1243,587,1308,'blue',['face_blue','stock_blue'],'cell','box'],
      ['dessert2','デザート②',434,1311,587,1355,'blue',['face_blue'],'cell',''],
      ['nichi2','日用品②',726,923,885,966,'blue',['face_blue','stock_blue'],'cell',''],
      ['toy','玩具',726,969,799,1035,'blue',['face_blue','stock_blue'],'cell','archive'],
      ['poke','ポケ菓子',726,1038,799,1308,'blue',['face_blue','stock_blue'],'cell','box'],
      ['muji','無印',802,969,885,1240,'blue',['face_blue','stock_blue'],'cell','archive'],
      ['eiyo','栄養ドリンク',802,1243,885,1308,'blue',['face_blue','stock_blue'],'cell','bottle'],
      ['season','シーズン\nエンド①',726,1311,885,1355,'blue',['face_blue','stock_blue'],'cell',''],
      ['nichi1','日用品①',1017,969,1095,1171,'blue',['face_blue','stock_blue'],'cell','archive'],
      ['gomi','ゴミ箱\n電子レンジ',1017,1174,1095,1286,'blue',['trash'],'cell','trash'],
      ['shinbun','新聞',1017,1289,1095,1331,'blue',[],'cell',''],
      ['iriguchi','入口',1017,1334,1095,1468,'none',[],'door',''],
      ['counter','カウンター',486,1471,935,1537,'blue',['counter'],'cell','counter'],
      ['shomo','消耗品',940,1471,1015,1537,'blue',['supply'],'cell','utensils'],
      ['chubo','厨房',217,1540,432,1698,'none',[],'text',''],
      ['sink','手洗シンク',434,1631,535,1697,'blue',['counter'],'cell','sink'],
      ['tabako','タバコ',538,1631,752,1697,'blue',['tobacco'],'cell','cig'],
      ['copyc','コピー機',755,1631,827,1697,'blue',['copy'],'cell','kiosk'],
      ['cup','マチカフェ\nカップ類',831,1631,908,1697,'blue',['coffee'],'cell','cup'],
      ['coffee','コーヒー\nマシン',912,1586,1015,1697,'blue',['coffee'],'cell','cup'],
      ['fryer','フライヤー',231,1746,376,1857,'none',[],'cell','fryer'],
      ['jimu','事務室',646,1700,1095,1880,'none',[],'cell','monitor'],
      ['pinfr','床',612,640,700,700,'red',['floor_red'],'pin',''],
      ['pinfb','床',612,1110,700,1170,'blue',['floor_blue'],'pin','']
    ];
    return { w:985, h:1808, frame:{x:0,y:0,w:878,h:1803},
      cells: raw.map(r=>({id:r[0],label:r[1],x:r[2]-ox,y:r[3]-oy,w:r[4]-r[2],h:r[5]-r[3],zone:r[6],works:r[7],kind:r[8],icon:r[9]})) };
  })();
  const AM_ICONS = {
    bottle:  {n:'ボトル（飲料・酒）', d:'<path d="M10 2.5h4v3.2l1.8 2.6V20a1.6 1.6 0 0 1-1.6 1.6H9.8A1.6 1.6 0 0 1 8.2 20V8.3L10 5.7z"/><path d="M8.2 13h7.6"/>'},
    snow:    {n:'雪（冷凍・デザート）', d:'<path d="M12 2v20M3.3 7l17.4 10M20.7 7L3.3 17"/>'},
    thermo:  {n:'温度計（冷温・冷蔵）', d:'<path d="M14 14.5V5a2 2 0 0 0-4 0v9.5a4 4 0 1 0 4 0z"/><path d="M12 9v7"/>'},
    box:     {n:'箱（菓子・加工食品）', d:'<path d="M21 7.8L12 3 3 7.8v8.4L12 21l9-4.8z"/><path d="M3 7.8l9 4.8 9-4.8M12 12.6V21"/>'},
    archive: {n:'棚（日配・日用品・雑誌）', d:'<rect x="4" y="3" width="16" height="18" rx="1.8"/><path d="M4 9.5h16M9.5 14h5"/>'},
    rice:    {n:'おにぎり（米飯）', d:'<path d="M12 4l9 15H3z"/><path d="M8.5 19v-4.5h7V19"/>'},
    rows:    {n:'段（常温FF・まちかど厨房）', d:'<rect x="3" y="4" width="18" height="16" rx="1.6"/><path d="M3 9.3h18M3 14.7h18"/>'},
    flame:   {n:'炎（ホットFF）', d:'<path d="M12 3c.6 3.2 5 5 5 10a5 5 0 0 1-10 0c0-2 .9-3.2 2-4.2 0 2 .8 3 1.8 3 .2-3-1-5.2 1.2-8.8z"/>'},
    bakery:  {n:'パン（ベーカリー）', d:'<path d="M4.5 20V11a7.5 7.5 0 0 1 15 0v9z"/><path d="M9 20v-7M12 20v-7M15 20v-7"/>'},
    toilet:  {n:'人（トイレ）', d:'<circle cx="8" cy="4.5" r="1.8"/><circle cx="16" cy="4.5" r="1.8"/><path d="M6.2 21v-6H5l1.6-5.5h2.8L11 15H9.8v6M14 21V9.5h4V21M16 21v-5.5"/>'},
    broom:   {n:'ほうき（清掃用具）', d:'<path d="M14.5 3l-2.6 9"/><path d="M6 21l2-8.5h8L18 21z"/><path d="M10 21v-3.2M14 21v-3.2"/>'},
    card:    {n:'カード（ギフトカード）', d:'<rect x="3" y="6" width="18" height="12" rx="1.8"/><path d="M3 10.2h18M7 14.5h4"/>'},
    kiosk:   {n:'機械（コピー機・Loppi・ATM）', d:'<rect x="5" y="3" width="14" height="18" rx="1.8"/><rect x="8" y="6" width="8" height="6"/><path d="M8 16h8"/>'},
    trash:   {n:'ゴミ箱', d:'<path d="M4 7h16M9 7V4h6v3M6.3 7l1 13.5h9.4l1-13.5"/>'},
    counter: {n:'カウンター', d:'<path d="M3 9h18v4H3zM6.5 13v6M17.5 13v6"/>'},
    utensils:{n:'はし・フォーク（消耗品）', d:'<path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 2-2 6 0 8v10"/>'},
    sink:    {n:'手洗いシンク', d:'<path d="M4 14h16a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM12 14V7a3 3 0 0 1 5-2"/>'},
    cig:     {n:'タバコ', d:'<path d="M3 15h13v3H3zM19 15v3M21 15v3M17 9c0-2 2-2 2-4"/>'},
    cup:     {n:'カップ（コーヒー）', d:'<path d="M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2.2 2.2 0 0 1 0 5h-2M6 21h9"/>'},
    fryer:   {n:'フライヤー', d:'<rect x="3" y="9" width="18" height="9" rx="1.2"/><path d="M7 9V6M12 9V6M17 9V6M7 13.5h10"/>'},
    monitor: {n:'パソコン（事務室）', d:'<rect x="3" y="4" width="18" height="12" rx="1.6"/><path d="M8 20h8M12 16v4"/>'}
  };
  const kindOf = cell => cell.kind === undefined ? 'cell' : cell.kind;
  const cellKinds = ['cell', 'pin', 'zone', 'door', 'text'];
  // 松本新村店の初期図（ワークスケジュールと同じ物。れんさん 2026-12-26「新村店でも売り場の直しタブ追加」）
  const NIIMURA_MAP = (function(){
    const ox=9, raw=[
      ['wc','トイレ',283,10,365,65,'toilet'],
      ['sake1','酒',365,65,502,120,'bottle'],
      ['sake2','酒',502,65,638,120,'bottle'],
      ['soft1','ソフト\nドリンク',638,65,775,120,'bottle'],
      ['soft2','ソフト\nドリンク',775,65,912,120,'bottle'],
      ['soft3','ソフト\nドリンク',912,65,1049,120,'bottle'],
      ['reishoku1','冷食',201,147,283,229,'snow'],
      ['reishoku2','冷食',201,229,283,311,'snow'],
      ['beihan','米飯',9,311,119,420,'rice'],
      ['pan','調理パン\nホット麺\n冷し麺',9,420,119,530,'archive'],
      ['salad','サラダ\n焼そば他\nパスタ\n料理麺',9,530,119,639,'archive'],
      ['nippai','日配',9,639,119,749,'archive'],
      ['chicken','チキン\n野菜',9,749,119,858,'archive'],
      ['chilled1','チルド飲料',9,858,119,967,'bottle'],
      ['chilled2','チルド飲料',9,967,119,1077,'bottle'],
      ['end3','エンド３',611,256,693,366,''],
      ['josake1','常温酒',693,256,830,311,'bottle'],
      ['josake2','常温酒',830,256,967,311,'bottle'],
      ['chinmi','珍味',693,311,830,366,'box'],
      ['beika','米菓珍味',830,311,967,366,'box'],
      ['reion','冷温',967,256,1049,366,'thermo'],
      ['dessert','デザート\nラウンドケース',201,448,420,557,'snow'],
      ['yakigashi','焼菓子\n嗜好品',420,448,556,503,'box'],
      ['bakery1','ベーカリー',556,448,693,503,'bakery'],
      ['bakery2','ベーカリー',693,448,830,503,'bakery'],
      ['bakery3','ベーカリー',830,448,967,503,'bakery'],
      ['orig1','オリジナル\n菓子',420,503,556,557,'box'],
      ['orig2','オリジナル\n菓子',556,503,693,557,'box'],
      ['choco1','チョコ',693,503,830,557,'box'],
      ['choco2','チョコ',830,503,967,557,'box'],
      ['nl','NL',967,448,1049,557,'box'],
      ['snack1','スナック',201,639,283,749,'box'],
      ['snack2','スナック',283,639,420,694,'box'],
      ['snack3','スナック',420,639,556,694,'box'],
      ['gumi1','グミ',556,639,693,694,'box'],
      ['gumi2','グミ',693,639,830,694,'box'],
      ['ame','あめガム',830,639,967,694,'box'],
      ['soup','スープ',283,694,420,749,'box'],
      ['men1','即席麺',420,694,556,749,'box'],
      ['men2','即席麺',556,694,693,749,'box'],
      ['men3','即席麺',693,694,830,749,'box'],
      ['men4','即席麺新商品\n同時購入セール',830,694,967,749,'box'],
      ['end2','エンド２',967,639,1049,749,''],
      ['season','シーズン\n生理',201,831,283,940,''],
      ['mens','男性化粧\n洗面衛生',283,831,420,885,''],
      ['choumi1','調味料',420,831,556,885,'box'],
      ['choumi2','調味料',556,831,693,885,'box'],
      ['kinou','機能性食品\nクッキー',693,831,830,885,'box'],
      ['toy','玩具・駄菓子',830,831,967,885,'archive'],
      ['muji1','無印\n化粧品',283,885,420,940,'archive'],
      ['muji2','無印\n文具',420,885,556,940,'archive'],
      ['muji3','無印\n衣料',556,885,693,940,'archive'],
      ['muji4','無印\n衣料',693,885,830,940,'archive'],
      ['drink','ドリンク剤',830,885,967,940,'bottle'],
      ['end1','シーズン\nエンド１',967,831,1049,940,''],
      ['denki','電気ペット\n作業文具',201,1022,338,1077,''],
      ['katei','家庭タオル\n洗剤',338,1022,474,1077,''],
      ['oral','オーラル\nマスク紙',474,1022,611,1077,''],
      ['zasshi','コミック\n雑誌',611,1022,748,1077,'archive'],
      ['shinbun','新聞',748,1050,857,1077,''],
      ['regi2','レジ２',1185,120,1267,256,'counter'],
      ['chuka','中華まん',1185,256,1267,338,'flame'],
      ['hff','ホット\nFF',1185,338,1267,475,'flame'],
      ['jff','常温\nFF',1185,475,1267,557,'rows'],
      ['regi1','レジ１',1185,639,1267,776,'counter'],
      ['regimae','レジ前売場',1131,256,1185,557,''],
      ['counter','カウンター内',1267,120,1349,776,'counter'],
      ['tabako','タバコ',1349,311,1404,639,'cig'],
      ['ice','アイスクリーム',1267,831,1349,995,'snow'],
      ['iriguchi','出入り口',1049,1080,1185,1132,'','door']
    ];
    // 犬走り（れんさん「犬走りが、新村店、載ってない。実際はある」）：出入り口のある壁の外。点線の区域
    const inu={id:'n_inu',label:'犬走り',x:0,y:0,w:52,h:1395,zone:'none',works:[],kind:'zone',icon:''};
    return { w:1123, h:1396, frame:{x:55,y:0,w:1067,h:1395},
      cells: [inu].concat(raw.map(r=>({id:'n_'+r[0],label:r[1],x:1132-r[5],y:r[2]-ox,w:r[5]-r[3],h:r[4]-r[2],zone:'none',works:[],kind:r[7]||'cell',icon:r[6]}))) };})();
  // 新村店の区画は番号が 'n_' で始まるので、大町の番号とは重ならない。商品の棚でない所は、はじめは対象にしない。
  const niimuraOff = new Set(['n_inu', 'n_wc', 'n_regi1', 'n_regi2', 'n_counter', 'n_iriguchi']);
  const defaultIds = new Set(groups.flatMap(group => group.keys)
    .concat(NIIMURA_MAP.cells.map(cell => cell.id).filter(id => !niimuraOff.has(id))));
  const initialMap = name => /大町/.test(name) ? OMACHI_MAP : /新村/.test(name) ? NIIMURA_MAP : null;
  // 新村店は同じ名前の棚が多い（スナック3つ など）ので、名前を変えていない間は ①②③ を付けて見分ける。
  const twins = new Map(NIIMURA_MAP.cells.map(cell => {
    const same = NIIMURA_MAP.cells.filter(other => other.label === cell.label);
    return [cell.id, same.length > 1 ? { label: cell.label, mark: '①②③④⑤⑥⑦⑧⑨'[same.indexOf(cell)] } : null];
  }));
  const cellName = cell => cell.label ? cell.label + (twins.get(cell.id)?.label === cell.label ? twins.get(cell.id).mark : '') : '棚 ' + cell.id;
  const iconMarkup = id => Object.hasOwn(AM_ICONS, id) ? AM_ICONS[id].d : '';

  function inspectMap(map) {
    const duplicates = new Set();
    const ids = new Set();
    const box = item => item && [item.x, item.y, item.w, item.h].every(Number.isFinite) &&
      item.w > 0 && item.h > 0;
    const cells = Array.isArray(map?.cells) ? map.cells : [];
    let valid = !!map && Number.isFinite(map.w) && map.w > 0 &&
      Number.isFinite(map.h) && map.h > 0 && (map.frame == null || [map.frame.x, map.frame.y, map.frame.w, map.frame.h].every(Number.isFinite)) && cells.length > 0;
    for (const cell of cells) {
      const id = cell?.id;
      const hasId = (typeof id === 'string' && id.length > 0) || Number.isSafeInteger(id);
      if (!hasId || String(id) in Object.prototype || !box(cell) || !cellKinds.includes(kindOf(cell)) ||
          (cell.label !== undefined && typeof cell.label !== 'string')) valid = false;
      if (!hasId) continue;
      const key = String(id);
      if (ids.has(key)) duplicates.add(key);
      ids.add(key);
    }
    return { valid: valid && !duplicates.size, duplicates };
  }

  // WS の索引と必要な記録を読むだけ。Store.open の写し・送信処理を通さない。
  async function mapRead(read, signal) {
    let timer;
    let expired = false;
    let cancel;
    try {
      return await Promise.race([
        read(() => !expired),
        new Promise((_, reject) => {
          const end = message => {
            expired = true;
            reject(Error(message));
          };
          cancel = () => end('地図の 確認を 中断しました');
          timer = setTimeout(() => end('確認の時間切れ'), 6000);
          signal?.addEventListener('abort', cancel, { once: true });
        })
      ]);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
    }
  }

  function watchMap(store, name, storeName, notify, withStaff = false, visibility) {
    const backend = store.be;
    const indexId = store.id('i', name);
    const cacheKey = 'uriba-map:' + name;
    const visible = () => !document.hidden && (!visibility || visibility.active());
    const online = () => backend.online !== false && navigator.onLine !== false;
    const defaultMap = initialMap(storeName);
    const view = { map: defaultMap, names: {}, staff: [], ready: false, loaded: false, error: false, duplicates: new Set() };
    let stopped = false;
    let wasVisible = visible();
    let request;
    let dirty = true;
    let generation = 0;
    let wakeTimer;
    let errorTimer;
    let failureSince;
    let earliest = 0;
    let retryAt = 0;
    let announced;
    let announcedSeq = 0;
    let verifiedSignature;
    let saved;
    let savedNames;
    let confirmed;
    let roster;
    let unsubscribe;
    const receive = () => { if (!stopped) notify(view); };
    const signature = index => stringify(['s:amMap', ...(withStaff ? ['s:staff'] : [])].map(key =>
      [index?.recs?.[key], !!index?.dels?.[key]]));
    const readRecord = async (index, key, previous) => {
      const rev = index?.recs?.[key];
      const absent = rev === undefined || !!index?.dels?.[key];
      if (previous && previous.rev === rev && !!previous.absent === absent) return previous;
      if (absent) return { rev, absent: true };
      const doc = await backend.get(store.id('r', name, key));
      if (!doc || doc.rev !== rev || doc.del || typeof doc.d !== 'string') throw Error('記録を 読めません');
      return { rev: doc.rev, value: JSON.parse(doc.d) };
    };
    function schedule() {
      clearTimeout(wakeTimer);
      if (stopped || request || !dirty || !visible() || !online()) return;
      const wait = Math.max(earliest, retryAt) - performance.now();
      if (wait > 0) wakeTimer = setTimeout(schedule, wait);
      else verify();
    }
    function failed(error, duplicates = new Set()) {
      dirty = true;
      retryAt = performance.now() + 30000;
      clearTimeout(errorTimer);
      if (error?.offline) {
        view.ready = false;
        view.error = false;
        receive();
        return;
      }
      failureSince ??= performance.now();
      const report = () => {
        if (stopped || !visible()) return;
        view.ready = false;
        view.error = true;
        view.duplicates = duplicates;
        receive();
      };
      const remaining = 1500 - (performance.now() - failureSince);
      if (view.error || remaining <= 0) report();
      else errorTimer = setTimeout(report, remaining);
    }
    function changed(index) {
      const next = signature(index);
      announcedSeq = index?.seq || 0;
      if (announced === next) return;
      const first = announced === undefined;
      announced = next;
      if (first && (request || next === verifiedSignature)) return;
      generation++;
      dirty = true;
      if (!first) {
        earliest = performance.now() + 250;
        retryAt = 0;
      }
      schedule();
    }
    function listen() {
      if (unsubscribe || stopped || !visible()) return;
      unsubscribe = backend.watch(indexId, changed, error => {
        if (stopped || !visible()) return;
        unsubscribe?.();
        unsubscribe = null;
        generation++;
        failed(error);
        schedule();
      });
    }
    async function verify() {
      request = new AbortController();
      dirty = false;
      const version = generation;
      const current = () => !stopped && visible() && version === generation;
      try {
        const result = await mapRead(async active => {
          const index = await backend.get(indexId);
          if (!active() || !current()) return null;
          const record = await readRecord(index, 's:amMap', confirmed);
          if (!active() || !current()) return null;
          const map = record.absent ? defaultMap : record.value;
          const inspection = inspectMap(map);
          if (!record.absent && !inspection.valid) return { index, inspection };
          const next = withStaff ? await readRecord(index, 's:staff', roster).catch(() => roster) : roster;
          return { index, record, map, next };
        }, request.signal);
        if (!current() || !result) return;
        if ((result.index?.seq || 0) < announcedSeq) {
          failed(null);
          return;
        }
        if (result.inspection) {
          failed(null, result.inspection.duplicates);
          return;
        }
        const { index, record, map, next } = result;
        verifiedSignature = signature(index);
        clearTimeout(errorTimer);
        failureSince = undefined;
        retryAt = 0;
        view.error = false;
        view.duplicates = new Set();
        view.map = map;
        view.revision = record.rev;
        view.loaded = true;
        view.ready = !!map;
        confirmed = record;
        if (saved !== record) {
          const names = Object.fromEntries((map?.cells || []).map(cell => [String(cell.id), cellName(cell)]));
          view.names = { ...view.names, ...names };
          const cache = { record, names: view.names };
          if (stringify(cache) !== stringify({ record: saved, names: savedNames })) {
            savedNames = view.names;
            store.kv.set(cacheKey, cache).catch(console.warn);
          }
          saved = record;
        }
        if (roster !== next) {
          roster = next;
          view.staff = Array.isArray(next?.value)
            ? [...new Set(next.value.filter(name => typeof name === 'string' && name))] : [];
        }
        receive();
        listen();
      } catch (error) {
        if (current()) failed(error);
      } finally {
        request = null;
        schedule();
      }
    }
    // 古い地図で押した時は、保存の直前に 今も番号があるか確かめる。
    view.confirmShelf = (key, signal) => {
      if (signal?.aborted || !visible() || !online()) return false;
      if (!dirty && !request) return true;
      return mapRead(async active => {
        const version = generation;
        const index = await backend.get(indexId);
        if (!active() || stopped || !visible()) return false;
        const record = await readRecord(index, 's:amMap', confirmed);
        const map = record.absent ? defaultMap : record.value;
        return active() && !stopped && visible() && online() && version === generation &&
          inspectMap(map).valid &&
          map.cells.some(cell => String(cell.id) === key && kindOf(cell) === 'cell');
      }, signal).catch(() => false);
    };
    function wake() {
      const nowVisible = visible();
      if (nowVisible === wasVisible) return;
      wasVisible = nowVisible;
      generation++;
      dirty = true;
      clearTimeout(errorTimer);
      failureSince = undefined;
      if (nowVisible) {
        retryAt = earliest = 0;
        listen();
      } else {
        request?.abort();
        unsubscribe?.();
        unsubscribe = null;
      }
      schedule();
    }
    function reconnect() {
      if (!visible()) return;
      retryAt = earliest = 0;
      dirty = true;
      if (!online()) {
        generation++;
        request?.abort();
        view.ready = false;
        receive();
      }
      schedule();
    }
    document.addEventListener('visibilitychange', wake);
    visibility?.target.addEventListener('uriba-visibilitychange', wake);
    window.addEventListener('online', reconnect);
    window.addEventListener('offline', reconnect);
    store.kv.get(cacheKey).catch(() => null).then(cache => {
      if (stopped) return;
      if (cache?.record && (cache.record.absent || inspectMap(cache.record.value).valid)) {
        saved = cache.record;
        savedNames = cache.names;
        view.map = saved.absent ? defaultMap : saved.value;
        view.revision = saved.rev;
        view.names = cache.names || {};
      }
      receive();
      listen();
      schedule();
    });
    return () => {
      stopped = true;
      request?.abort();
      clearTimeout(wakeTimer);
      clearTimeout(errorTimer);
      unsubscribe?.();
      document.removeEventListener('visibilitychange', wake);
      visibility?.target.removeEventListener('uriba-visibilitychange', wake);
      window.removeEventListener('online', reconnect);
      window.removeEventListener('offline', reconnect);
    };
  }

  // 一覧を開いた時だけ、WS の地図の前の版から消えた棚の名前を探す。
  async function archivedNames(store, name, revision, keys, current) {
    const missing = new Set(keys);
    const names = new Map();
    while (Number.isSafeInteger(revision) && revision >= 1 && missing.size && current()) {
      const change = await store.be.get(store.id('h', name, 's:amMap', revision)).catch(() => null);
      const previous = change?.prev;
      if (!previous || previous.rev >= revision) break;
      if (!previous.del) {
        try {
          const map = JSON.parse(previous.d);
          if (inspectMap(map).valid) for (const cell of map.cells) {
            const key = String(cell.id);
            if (missing.delete(key)) names.set(key, cellName(cell));
          }
        } catch (_) {}
      }
      revision = previous.rev;
    }
    return names;
  }

  const tasks = {
    price: 'プライスカードの取り付け',
    kepin: '欠品の在庫・取扱チェック',
    kijun: '基準在庫の調整',
    sku: 'SKU の調査',
    seiso: '清掃',
    kigu: '器具の取付確認'
  };
  const weekly = { miroku: '未登録商品の管理', torikeshi: '本部推奨取り消しの確認' };
  const staff = ['クルーA', 'クルーB', 'クルーC', 'クルーD'];
  const defaults = {
    groups,
    owners: { sokuseki: 'クルーC' },
    days: Object.fromEntries(Object.keys(tasks).map(id => [id, 7]))
  };

  const cleanPlaceFields = ['name', 'type', 'cell', 'weekday', 'active', 'order', 'additionUndone'];

  V2.defineSpec('uriba', {
    split(state = {}) {
      const records = {};
      for (const [key, record] of Object.entries(state.zones || {})) {
        records['z:' + key] = stringify(record);
      }
      if (state.tue) records['w:tue'] = stringify(state.tue);
      if (state.conf) records['c:conf'] = stringify(state.conf);
      for (const [id, place] of Object.entries(state.places || {})) records['p:' + id] = stringify(place);
      for (const [key, value] of Object.entries(state.placeFields || {})) records[key] = stringify(value);
      for (const [key, record] of Object.entries(state.cleaning || {})) records[key] = stringify(record);
      if (state.cleanTypes) records['c:clean-types'] = stringify(state.cleanTypes);
      return records;
    },
    join(records) {
      const state = { zones: {} };
      for (const [key, value] of Object.entries(records)) {
        const record = JSON.parse(value);
        if (key.startsWith('z:') || key === 'w:tue') record.t = taskRecord(record).t;
        if (key.startsWith('z:')) state.zones[key.slice(2)] = record;
        if (key === 'w:tue') state.tue = record;
        if (key === 'c:conf') state.conf = record;
        if (key.startsWith('p:')) (state.places ||= {})[key.slice(2)] = record;
        if (key.startsWith('pf:')) (state.placeFields ||= {})[key] = record;
        if (key.startsWith('d:')) (state.cleaning ||= {})[key] = record;
        if (key === 'c:clean-types') state.cleanTypes = record;
      }
      return state;
    },
    label(key) {
      if (key === 'c:conf') return '設定';
      if (key === 'w:tue') return '火曜の作業';
      if (key === 'c:clean-types' || key.startsWith('p:') || key.startsWith('pf:') || key.startsWith('d:')) return '清掃';
      return '区画 ' + key.slice(2);
    }
  });

  const dayMs = 86400000;
  const day = d => Date.parse(d + 'T00:00:00Z') / dayMs;
  const offset = (d, n) => new Date((day(d) + n) * dayMs).toISOString().slice(0, 10);
  const weekday = d => new Date(day(d) * dayMs).getUTCDay();
  const sinceTuesday = d => (weekday(d) + 5) % 7;

  // WS の amLogDay と同じ、端末の 3:00 始まり。棚の today() は 0:00 始まり。
  function cleanDay(ms = Date.now()) {
    const d = new Date(ms - 3 * 3600000);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map(n => String(n).padStart(2, '0')).join('-');
  }

  const cleanDefaults = [
    ['walkin', 'ウォークイン'], ['ice1', '冷凍食品アイスクリーム①'],
    ['ice2', '冷凍食品アイスクリーム②'], ['reion', '冷温'], ['chilled', 'チルド飲料'],
    ['reizo', '冷蔵ケース'], ['dessert1', 'デザート①'],
    ['coffee', 'コーヒーマシン'], ['fryer', 'フライヤー']
  ].map(([cell, name], i) => ({ id: 'initial-' + cell, number: i + 1, name, type: 'フィルター',
    cell, weekday: null, active: true }));
  const cleanKinds = {
    フィルター: 'Filter／फिल्टर', 換気口: 'Vent／भेन्ट', エアコン: 'Air conditioner／एसी',
    そのほか: 'Other／अन्य'
  };
  const cleanRecordKey = (date, id) => 'd:' + date + ':' + id;
  const cleanWeekOrder = [2, 3, 4, 5, 6, 0, 1];
  const cleanWeekdays = place => place.weekdays ?? (place.weekday == null ? [] : [place.weekday]);
  const cleanFieldKey = (id, field) => 'pf:' + id + ':' + field;
  function cleanPlaces(state) {
    const defaults = Object.fromEntries(cleanDefaults.map(place => [place.id, place]));
    const fields = state.placeFields || {};
    const places = Object.entries({ ...defaults, ...state.places }).map(([id, { initial, ...record }]) => {
      const place = { ...defaults[id], ...initial, ...record };
      for (const field of cleanPlaceFields) {
        const key = cleanFieldKey(id, field);
        if (Object.hasOwn(fields, key)) place[field] = fields[key];
      }
      const base = cleanFieldKey(id, 'weekdaysBase');
      if (Object.hasOwn(fields, base)) {
        place.weekdays = cleanWeekOrder.filter(day => {
          const press = fields[cleanFieldKey(id, 'weekdayPress-' + day)];
          if (press != null) return press.startsWith('1:');
          return fields[cleanFieldKey(id, 'weekday-' + day)] ?? (fields[base] === day);
        });
      }
      return place;
    }).sort((a, b) => a.number - b.number || a.id.localeCompare(b.id));
    let last = 0;
    for (const place of places) {
      place.number = Math.max(place.number, last + 1);
      last = place.number;
    }
    return places;
  }
  function cleanToday(state, date) {
    const today = weekday(date);
    return cleanPlaces(state).filter(place => place.active && cleanWeekdays(place).includes(today)).map(place => {
      const key = cleanRecordKey(date, place.id);
      const record = state.cleaning?.[key] || {};
      return { place, key, ...currentTask(record, 'clean') };
    });
  }

  // WS は購読せず、版が変わった場所と当日分だけを読む。
  function readCleaning(store, name, date, cache) {
    return mapRead(active => readCleaningRecords(store, name, date, cache, active));
  }
  async function readCleaningRecords(store, name, date, cache, active) {
    const idx = await store.be.get(store.id('i', name));
    if (!active()) return null;
    const keys = Object.keys(idx?.recs || {}).filter(key => !idx.dels?.[key] &&
      (key.startsWith('p:') || key.startsWith('pf:') || key.startsWith('d:' + date + ':')));
    const records = await Promise.all(keys.map(async key => {
      const rev = idx.recs[key];
      const cached = cache.get(key);
      if (cached?.rev === rev) return [key, cached.d];
      const doc = await store.be.get(store.id('r', name, key));
      if (!doc || doc.rev !== rev || doc.del) throw Error('清掃の記録を 確かめられませんでした');
      if (active()) cache.set(key, doc);
      return [key, doc.d];
    }));
    if (!active()) return null;
    const current = new Set(keys);
    for (const key of cache.keys()) if (!current.has(key)) cache.delete(key);
    const rows = cleanToday(V2.SPECS.uriba.join(Object.fromEntries(records)), date);
    return { total: rows.length, done: rows.filter(row => row.entry).length };
  }

  function readShelfRed(store, sid, storeName, date, cache = new Map()) {
    return mapRead(async active => {
      const index = name => store.be.get(store.id('i', name));
      const record = async (name, idx, key) => {
        const rev = idx?.recs?.[key];
        if (rev === undefined || idx.dels?.[key]) return undefined;
        const id = store.id('r', name, key);
        const cached = cache.get(id);
        if (cached?.rev === rev) return cached.value;
        const doc = await store.be.get(id);
        if (!doc || doc.rev !== rev || doc.del) throw Error('棚の記録を 確かめられませんでした');
        const value = JSON.parse(doc.d);
        if (active()) cache.set(id, { rev, value });
        return value;
      };
      const ws = 'ws~' + sid, uriba = 'uriba~' + sid;
      const [wi, ui] = await Promise.all([index(ws), index(uriba)]);
      if (!active()) return null;
      const [storedMap, raw] = await Promise.all([
        record(ws, wi, 's:amMap'), record(uriba, ui, 'c:conf')
      ]);
      const map = storedMap === undefined ? initialMap(storeName) : storedMap;
      if (!active() || !inspectMap(map).valid) return null;
      const conf = configuration(raw);
      const keys = map.cells.filter(cell => isTarget(cell, conf)).map(cell => String(cell.id));
      const red = await Promise.all(keys.map(async key =>
        zoneStatus(date, taskRecord(await record(uriba, ui, 'z:' + key))).red));
      return active() ? red.filter(Boolean).length : null;
    });
  }

  function today() {
    const override = new URLSearchParams(location.search).get('today');
    if (/^\d{4}-\d{2}-\d{2}$/.test(override) && Number.isFinite(day(override)) &&
        offset(override, 0) === override) return override;
    const now = new Date();
    return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
      .map(n => String(n).padStart(2, '0')).join('-');
  }

  const weekStart = date => offset(date, -sinceTuesday(date));
  const nextWeek = date => offset(weekStart(date), 7);

  function taskStatus(today, entry) {
    if (!entry) return { done: false, red: true, note: '記録なし' };
    const start = weekStart(today);
    const done = entry.d >= start && entry.d <= today;
    return { done, red: !done, note: done ? '今週 済み' : entry.d < start ? '前の週' : '今週 まだ' };
  }

  function weeklyStatus(today, entry) {
    const elapsed = sinceTuesday(today);
    const done = !!entry && entry.d >= offset(today, -elapsed) && entry.d <= today;
    return { done, red: !done && elapsed > 0, note: done ? '' : 'まだ' };
  }

  function fixture(today) {
    const zones = {};
    const overdue = {
      sake: ['price', 8], chilled: ['kijun', 10], reizo: ['kijun', 14],
      beihan: ['sku', 12], wayo: ['seiso', 9], soup: ['kepin', null],
      kako: ['seiso', 11], snack: ['kigu', 8]
    };
    for (const group of groups) {
      for (const key of group.keys) {
        const t = Object.fromEntries(Object.keys(tasks).map((id, i) =>
          [id, { d: offset(today, -(i + 1)), by: defaults.owners[key] || group.by }]));
        if (overdue[key]) {
          const [id, age] = overdue[key];
          if (age === null) delete t[id];
          else t[id].d = offset(today, -age);
        }
        zones[key] = { t };
      }
    }
    zones.sokuseki.t = {
      price: { d: offset(today, -3), by: staff[0] },
      kepin: { d: offset(today, -2), by: staff[1] },
      kijun: { d: offset(today, -11), by: staff[1] },
      sku: { d: offset(today, -4), by: staff[0] },
      kigu: { d: offset(today, -5), by: staff[2] }
    };
    return { zones, tue: { t: { miroku: { d: offset(today, -sinceTuesday(today)), by: staff[1] } } } };
  }

  function zoneStatus(today, record) {
    const red = Object.keys(tasks).filter(id => taskStatus(today, record.t[id]).red);
    red.sort((a, b) => (record.t[a]?.d || '').localeCompare(record.t[b]?.d || ''));
    const first = red[0];
    return { red: red.length > 0, first, date: record.t[first]?.d || '' };
  }

  const viewWeeks = tab => ({ work: [-1, 0], assortment: [0, 1], cleaning: [0], settings: [] })[tab];

  function previousZoneStatus(today, record, ids = Object.keys(tasks)) {
    const end = weekStart(today);
    const start = offset(end, -7);
    const result = {};
    for (const id of ids) {
      const presses = record.presses?.[id];
      const history = Object.entries(presses || {});
      const entry = history.sort(([a], [b]) => b.localeCompare(a))
        .find(([stamp, item]) => !record.undone?.[stamp] && item.d >= start && item.d < end)?.[1];
      const legacy = presses ? record.prior?.[id] : record.t?.[id] || record.prior?.[id];
      result[id] = { entry, unknown: !entry && !!legacy && (!history.length || legacy.d >= start) };
    }
    const unknown = ids.some(id => result[id].unknown);
    const left = ids.filter(id => !result[id].entry && !result[id].unknown).length;
    return { unknown, red: !unknown && left > 0, left, tasks: result, date: '' };
  }

  const receiptKey = Symbol.for('v2.uriba.receipts');
  function receipt(store, name) {
    return store[receiptKey]?.get(store.id('i', name));
  }

  function open(store, name, visible, pauseHidden = false) {
    let indexes = store[receiptKey];
    if (!indexes) {
      indexes = new Map();
      store[receiptKey] = indexes;
      const backend = store.be;
      const watch = backend.watch.bind(backend);
      // 売場直しだけ、通知を受けたあとで保存先の版を確かめる。
      backend.watch = (id, receive, fail) => {
        const state = indexes.get(id);
        if (!state) return watch(id, receive, fail);
        let checking = false;
        let changed = false;
        let stopped = false;
        let retry;
        let earliest = 0;
        let latest;
        let forwarded;
        let unsubscribe;
        const isVisible = () => !document.hidden && (!state.visible || state.visible());
        const wake = () => {
          clearTimeout(retry);
          if (stopped || checking || !isVisible() || backend.online === false || navigator.onLine === false) return;
          const wait = earliest - performance.now();
          if (wait > 0) retry = setTimeout(wake, wait);
          else verify();
        };
        const forwardLatest = () => {
          // 空の通知だけでは、前の記録が無いとは決められない。
          if (!state.failed || state.denied || !isVisible() || !latest || latest === forwarded) return;
          const coll = store.colls[name];
          if (coll.synced && (latest.seq || 0) <= coll.idxSeq) return;
          forwarded = latest;
          receive(latest);
        };
        const listen = () => {
          unsubscribe = watch(id, idx => {
            latest = idx;
            changed = true;
            forwardLatest();
            wake();
          }, error => {
            unsubscribe = null;
            state.failed = true;
            state.confirmed = false;
            state.denied = error?.code === 'permission-denied';
            if (state.denied) fail(error);
            earliest = performance.now() + 30000;
            wake();
          });
        };
        async function verify() {
          checking = true;
          changed = false;
          const coll = store.colls[name];
          let timeout;
          let expired = false;
          try {
            await Promise.race([
              (async () => {
                const idx = await backend.get(id);
                if (stopped || expired) return;
                await coll._onIndex(idx);
                if (coll.idxSeq !== (idx?.seq || 0) ||
                    !Object.entries(idx?.recs || {}).every(([rec, rev]) => coll.recs[rec]?.rev >= rev)) {
                  throw Error('記録を 確かめられませんでした');
                }
                // Store.open にも初回の受信を知らせる。
                if (!stopped && !expired && !state.confirmed) receive(idx);
              })(),
              new Promise((_, reject) => {
                timeout = setTimeout(() => { expired = true; reject(Error('確認の時間切れ')); }, 6000);
              })
            ]);
            if (stopped) return;
            state.denied = false;
            state.failed = false;
            state.confirmed = true;
            state.at = Date.now();
            store.kv.set(state.key, state.at).catch(console.warn);
            earliest = 0;
            if (!unsubscribe && (!state.pauseHidden || isVisible())) listen();
          } catch (error) {
            if (stopped) return;
            state.failed = true;
            state.confirmed = false;
            state.denied = error?.code === 'permission-denied';
            if (state.denied) fail(error);
            else forwardLatest();
            const slow = error?.offline || /unavailable|resource-exhausted|quota|permission-denied/.test(error?.code || '');
            earliest = performance.now() + (slow ? 30000 : 1000);
          } finally {
            clearTimeout(timeout);
            checking = false;
            if (changed || state.failed) wake();
          }
        }
        const wakeVisible = () => {
          if (state.pauseHidden && !isVisible()) {
            unsubscribe?.();
            unsubscribe = null;
            clearTimeout(retry);
            return;
          }
          if (state.pauseHidden && !unsubscribe && !checking) {
            state.confirmed = false;
            state.failed = false;
            earliest = 0;
            changed = true;
            listen();
          }
          forwardLatest();
          if (changed || state.failed || !state.confirmed) wake();
        };
        document.addEventListener('visibilitychange', wakeVisible);
        window.addEventListener('uriba-visibilitychange', wakeVisible);
        window.addEventListener('online', wakeVisible);
        listen();
        wake();
        return () => {
          stopped = true;
          clearTimeout(retry);
          document.removeEventListener('visibilitychange', wakeVisible);
          window.removeEventListener('uriba-visibilitychange', wakeVisible);
          window.removeEventListener('online', wakeVisible);
          unsubscribe?.();
        };
      };
    }
    const id = store.id('i', name);
    if (indexes.has(id)) return indexes.get(id).ready;
    const key = 'uriba-receipt:' + name;
    const state = { at: 0, confirmed: false, denied: false, failed: false, key, visible, pauseHidden };
    indexes.set(id, state);
    state.ready = Promise.all([
      store.open(name, 'uriba'),
      store.kv.get(key).catch(() => 0)
    ]).then(([coll, at]) => {
      if (!state.at) state.at = at || Object.values(coll.recs).reduce((max, rec) => Math.max(max, rec.ct || 0), 0);
      return coll;
    });
    return state.ready;
  }

  function actorExpiry(choice, wall = Date.now(), elapsed = performance.now()) {
    const wallRemaining = choice?.until - wall;
    if (!(wallRemaining > 0 && wallRemaining <= 30 * 60000)) return 0;
    const savedDeadline = choice.elapsedUntil - performance.timeOrigin;
    return Number.isFinite(savedDeadline) ? Math.min(elapsed + wallRemaining, savedDeadline) : elapsed + wallRemaining;
  }

  function memory(date) {
    const cloud = new V2.MemoryCloud();
    const records = V2.SPECS.uriba.split(fixture(date));
    function device(name) {
      return new V2.Store({ backend: cloud.device(), space: 'URIBA', device: name,
        kv: new V2.MemKV(), snapshot: false });
    }
    const store = device('mock');
    // 試験用の初期状態。保存の操作をせず、2台が同じ版から始める。
    const revs = {};
    for (const [key, d] of Object.entries(records)) {
      revs[key] = 1;
      cloud.docs[store.id('r', 'uriba', key)] = { rev: 1, d, ct: 0 };
    }
    cloud.docs[store.id('i', 'uriba')] = { seq: 1, recs: revs, dels: {} };
    return { cloud, store, device };
  }

  function configuration(raw = {}, sample = false) {
    const oldDays = () => ({ ...defaults.days, ...raw.days });
    const shelves = raw.shelves || {};
    function shelf(key) {
      const group = groups.find(group => group.number === raw.placement?.[key]) ||
        groups.find(group => group.keys.includes(key));
      const legacyOwner = raw.owners?.[key] ?? (sample ? defaults.owners[key] : '');
      const legacyGroup = raw.assignees?.[group?.number] ?? (sample ? group?.by : '');
      const legacy = legacyOwner || legacyGroup || '';
      const setting = Object.hasOwn(shelves, key) ? shelves[key] : {};
      return { target: setting.target ?? defaultIds.has(key), owner: setting.owner ?? legacy,
        get days() { return { ...oldDays(), ...setting.days }; }, label: setting.label };
    }
    return { get days() { return oldDays(); }, shelf, shelves };
  }

  function isTarget(cell, conf) {
    return kindOf(cell) === 'cell' && conf.shelf(String(cell.id)).target;
  }

  function removedShelves(map, names, state, conf) {
    const current = new Set(map.cells.map(cell => String(cell.id)));
    const ids = new Set([...Object.keys(state.zones), ...Object.keys(conf.shelves),
      ...defaultIds]);
    return Array.from(ids).filter(key => !current.has(key) &&
      (state.zones[key] || Object.hasOwn(conf.shelves, key) || conf.shelf(key).owner)).map(key => {
      const record = state.zones[key];
      const last = Object.values(record?.t || {}).map(entry => entry.d).sort().pop() || '';
      const original = OMACHI_MAP.cells.concat(NIIMURA_MAP.cells).find(cell => String(cell.id) === key);
      return { key, name: (Object.hasOwn(names, key) && names[key]) || conf.shelf(key).label || record?.label ||
        (original ? cellName(original) : '名前の記録なし'), last };
    });
  }

  // 各押下は別のキー。取り消しの印も同じ記録の中で合わせる。
  const legacyStamp = (id, entry) => 'legacy:' + id + ':' + entry.d;
  function currentTask(record, id) {
    const presses = record.presses?.[id];
    const stamp = Object.keys(presses || {}).sort().reverse().find(key => !record.undone?.[key]);
    if (stamp) return { stamp, entry: presses[stamp] };
    const entry = presses ? record.prior?.[id] : record.t?.[id];
    return { entry: entry && !record.undone?.[legacyStamp(id, entry)] ? entry : undefined };
  }

  function taskRecord(record = { t: {} }) {
    const t = {};
    for (const id of Object.keys({ ...record.t, ...record.presses })) {
      const { entry } = currentTask(record, id);
      if (entry) t[id] = entry;
    }
    return { t };
  }

  const syncNotice = '同期できません。つながってから もう一度 押してください';
  const idleMs = 10 * 60 * 1000;
  const tabAvailable = (enabled, name) => enabled && /大町|新村/.test(name);
  // 清掃の場所の一覧は大町の物だけなので、清掃は大町だけ。
  const cleanAvailable = (enabled, name) => enabled && /大町/.test(name);

  function settingsAccess(now = () => Date.now()) {
    let until = 0;
    const active = () => now() < until;
    return {
      active,
      open() { until = now() + idleMs; },
      touch() { if (active()) until = now() + idleMs; },
      lock() { until = 0; }
    };
  }

  function session(coll, date, notify = () => {}, options = {}) {
    let selected = '';
    const undo = new Map();
    const access = options.access || settingsAccess();
    const raw = (key, state = coll.getState()) =>
      (key === 'w:tue' ? state.tue : state.zones[key.slice(2)]) || { t: {} };
    const get = (key, state) => ({ t: raw(key, state).t });
    const undoId = (key, id) => key + ':' + id;
    const currentDate = typeof date === 'function' ? date : () => date;
    function pending(key, id) {
      const ops = coll.store.outbox.filter(op => op.coll === coll.name && op.rec === key);
      const task = value => {
        const record = value ? JSON.parse(value) : {};
        const stamps = Object.keys(record.presses?.[id] || {}).sort();
        return [currentTask(record, id), stamps.map(stamp => [stamp, !!record.undone?.[stamp]])];
      };
      return ops.some(op => {
        const base = op.base?.chain ? ops.find(o => o.id === op.base.chain)?.next :
          op.base?.del ? null : op.base?.d;
        return stringify(task(base)) !== stringify(task(op.next));
      });
    }
    function denied() {
      const error = coll.store.status().error;
      if (!/permission-denied/.test(error)) return false;
      if (!error.startsWith('保存できません')) return !coll.synced;
      return coll.store.outbox.find(op => !op.base?.chain)?.coll === coll.name;
    }
    const conf = (state = coll.getState()) => configuration(state.conf, options.sample ?? (coll.name === 'uriba'));
    const ready = () => {
      const status = coll.store.status();
      const received = receipt(coll.store, coll.name);
      if (received?.denied) { notify('読みこめませんでした'); return false; }
      if (options.map && !options.map().ready) {
        notify(options.map().error ? '地図を 読めません' : syncNotice);
        return false;
      }
      if (!coll.synced || !status.online || navigator.onLine === false || (received && !received.confirmed && !received.failed)) { notify(syncNotice); return false; }
      if (denied() && coll.pending()) {
        notify('保存できませんでした。');
        if (coll.pending()) coll.store.flush();
        return false;
      }
      return true;
    };

    function put(key, record, id) {
      const { entry } = currentTask(record, id);
      if (entry) record.t[id] = entry;
      else delete record.t[id];
      return coll.setRecs({ [key]: stringify(record) });
    }

    const mapCell = key => (options.map ? options.map().map : OMACHI_MAP)?.cells.find(cell => String(cell.id) === key);
    const recordable = key => {
      if (key === 'w:tue') return true;
      const cell = mapCell(key.slice(2));
      return !!cell && isTarget(cell, conf());
    };

    function checkShelf(key, save, signal) {
      const map = options.map?.();
      if (!key || !map?.ready || !map.confirmShelf) return save();
      const result = map.confirmShelf(key.slice(2), signal);
      const apply = allowed => {
        if (allowed && !signal?.aborted && 'z:' + selected === key) return save();
        notify(syncNotice);
        return 0;
      };
      return typeof result === 'boolean' ? apply(result) : result.then(apply);
    }

    function taskStamp(key, id, reverting) {
      if (reverting) return undo.get(undoId(key, id))?.stamp;
      const previous = currentTask(raw(key), id).stamp;
      const time = Math.max(Date.now(), previous ? Number(previous.slice(0, 16)) + 1 : 0);
      return String(time).padStart(16, '0') + '-' + crypto.randomUUID();
    }

    // どちらも 直近の火曜から 次の火曜の前日まで。
    function inCurrentRound(key, entry) {
      const now = currentDate();
      return key === 'w:tue' ? weeklyStatus(now, entry).done : taskStatus(now, entry).done;
    }
    function checkboxState(key, id, state) {
      const record = raw(key, state);
      const { stamp, entry } = currentTask(record, id);
      const active = Object.keys(record.presses?.[id] || {}).filter(token => !record.undone?.[token]).sort();
      return {
        stamp: stamp || (entry && legacyStamp(id, entry)),
        version: stringify([stamp, entry, active])
      };
    }
    function toggleTask(key, id, expected, by, signal, stamp, reverting) {
      const save = () => {
        if (checkboxState(key, id).version !== expected) {
          notify('ほかの人が先に記録しました');
          return 0;
        }
        if (!reverting) return done(key, id, by, stamp);
        if (!by || !recordable(key) || pending(key, id) || !ready()) return 0;
        const record = raw(key);
        const { entry } = currentTask(record, id);
        if (entry && !inCurrentRound(key, entry)) {
          notify('前の週の記録は 外せません');
          return 0;
        }
        if (!entry || checkboxState(key, id).stamp !== stamp) {
          notify('ほかの人が先に記録しました');
          return 0;
        }
        const cancellation = { by, at: Date.now() };
        record.undone = { ...record.undone };
        record.undoDetails = { ...record.undoDetails };
        const cancel = token => {
          if (record.undone[token]) return;
          record.undone[token] = true;
          record.undoDetails[token] = cancellation;
        };
        for (const [token, item] of Object.entries(record.presses?.[id] || {})) {
          if (inCurrentRound(key, item)) cancel(token);
        }
        const prior = record.presses?.[id] ? record.prior?.[id] : entry;
        if (inCurrentRound(key, prior)) {
          cancel(legacyStamp(id, prior));
          if (!record.presses?.[id]) {
            (record.presses ||= {})[id] = {};
            (record.prior ||= {})[id] = prior;
          }
        }
        undo.delete(undoId(key, id));
        return put(key, record, id);
      };
      return key === 'w:tue' ? save() : checkShelf(key, save, signal);
    }

    function done(key, id, by, stamp) {
      if (!key || !recordable(key) || pending(key, id)) return 0;
      if (!by) { notify('押す人を 選んでください。'); return 0; }
      if (!ready()) return 0;
      const record = raw(key);
      stamp ||= taskStamp(key, id, false);
      if (key !== 'w:tue') record.label = cellName(mapCell(key.slice(2)));
      record.presses ||= {};
      if (!record.presses[id]) {
        record.prior ||= {};
        record.prior[id] = record.t[id] || null;
        record.presses[id] = {};
      }
      record.presses[id][stamp] = { d: currentDate(), by };
      undo.set(undoId(key, id), { stamp, elapsed: performance.now() });
      return put(key, record, id);
    }

    function revert(key, id, expected) {
      const token = undoId(key, id);
      const stamp = undo.get(token)?.stamp;
      if (!stamp || !recordable(key) || pending(key, id) || !ready()) return 0;
      const record = raw(key);
      if (expected && (stamp !== expected || currentTask(record, id).stamp !== expected)) {
        notify('ほかの人が先に記録しました');
        undo.delete(token);
        return 0;
      }
      if (!inCurrentRound(key, record.presses?.[id]?.[stamp])) return 0;
      undo.delete(token);
      if (!record.presses?.[id]?.[stamp] || record.undone?.[stamp]) return 0;
      if (currentTask(record, id).stamp !== stamp) notify('ほかの人が先に記録しました');
      record.undone = { ...record.undone, [stamp]: true };
      return put(key, record, id);
    }

    function changeSetting(field, key, value, staff, task) {
      if (!access.active() || !ready()) return 0;
      const state = coll.getState();
      const settings = conf(state);
      const cell = mapCell(key);
      if (!cell || kindOf(cell) !== 'cell') return 0;
      const shelf = settings.shelf(key);
      if (field === 'days') {
        if (!Object.hasOwn(tasks, task) || !Number.isInteger(value) || value < 1 || value > 60) {
          notify('日数は 1〜60 の整数を 入れてください。');
          return 0;
        }
        if (shelf.days[task] === value) return 0;
      } else if (field === 'owner') {
        if ((value && !staff.includes(value)) || shelf.owner === value) return 0;
      } else if (field === 'target') {
        if (typeof value !== 'boolean' || shelf.target === value) return 0;
      } else return 0;
      const record = state.conf || {};
      const previous = Object.hasOwn(settings.shelves, key) ? settings.shelves[key] : {};
      const patch = field === 'days' ? { days: { ...previous.days, [task]: value } } : { [field]: value };
      record.shelves = { ...record.shelves, [key]: { ...previous, ...patch, label: cellName(cell) } };
      return coll.setRecs({ 'c:conf': stringify(record) });
    }

    function writeCleaning(key, by, stamp, seen = []) {
      const date = cleanDay();
      if (!by || !ready() || pending(key, 'clean')) return 0;
      const state = coll.getState();
      const row = cleanToday(state, date).find(item => item.key === key);
      if (!row) return 0;
      const record = state.cleaning?.[key] || {};
      if (seen.length) {
        if (!row.stamp || !seen.includes(row.stamp)) return 0;
        record.undone = { ...record.undone };
        for (const token of seen) if (record.presses?.clean?.[token]) record.undone[token] = true;
      } else {
        if (row.entry || !stamp) return 0;
        record.presses = { clean: { ...record.presses?.clean,
          [stamp]: { d: date, by, at: Date.now(), device: coll.store.device } } };
      }
      return coll.setRecs({ [key]: stringify(record) });
    }

    function savePlace(place, original) {
      if (!access.active() || !ready()) return 0;
      const places = cleanPlaces(coll.getState());
      const old = places.find(row => row.id === place.id);
      if (place.id && !old) return 0;
      const baseline = old && (original || old);
      const patch = {};
      for (const field of cleanPlaceFields) {
        if (place[field] !== baseline?.[field]) patch[field] = place[field];
      }
      if ('name' in patch) {
        patch.name = patch.name.trim();
        if (!patch.name) return 0;
      }
      if (patch.type === '棚') return 0;
      if ('weekday' in patch && patch.weekday !== null &&
          (!Number.isInteger(patch.weekday) || patch.weekday < 0 || patch.weekday > 6)) return 0;
      if (patch.cell && !mapCell(patch.cell)) return 0;
      if (old) {
        const records = Object.fromEntries(Object.entries(patch).map(([field, value]) =>
          ['pf:' + old.id + ':' + field, stringify(value)]));
        return !Object.keys(records).length || coll.setRecs(records) ? old.id : 0;
      }
      if (!patch.name) return 0;
      const id = crypto.randomUUID();
      const number = Math.max(0, ...places.map(row => row.number)) + 1;
      return coll.setRecs({ ['p:' + id]: stringify({ ...patch, id, number }) }) ? id : 0;
    }

    function addCleanMapPlace(cell) {
      const target = mapCell(cell);
      if (!target || kindOf(target) === 'text' ||
          cleanPlaces(coll.getState()).some(place => place.active && place.cell === cell)) return 0;
      const name = (target.label || '').replace(/\n/g, ' ').trim() || '名前なしの区画';
      return savePlace({ id:'', name, type:'フィルター', cell, weekday:null, active:true });
    }

    const editedWeekdays = new Set();
    function syncCleanWeekdayMirrors() {
      if (!access.active() || coll.pending() || !editedWeekdays.size) return;
      const state = coll.getState();
      const records = {};
      for (const place of cleanPlaces(state)) {
        const mirror = cleanFieldKey(place.id, 'weekdayMirror');
        // 同時編集で外れた曜日を直す。旧版が直接書いた曜日はそのままにする。
        if (!editedWeekdays.has(place.id) || state.placeFields?.[mirror] !== place.weekday) continue;
        const days = cleanWeekdays(place);
        if (place.weekday === (days[0] ?? null) || days.includes(place.weekday)) continue;
        records[cleanFieldKey(place.id, 'weekday')] = records[mirror] = stringify(days[0] ?? null);
      }
      if (Object.keys(records).length && ready()) coll.setRecs(records);
    }

    function setCleanWeekday(id, day, enabled) {
      if (!access.active() || !ready() || !cleanWeekOrder.includes(day) || typeof enabled !== 'boolean') return 0;
      const state = coll.getState();
      const place = cleanPlaces(state).find(row => row.id === id);
      if (!place) return 0;
      const days = cleanWeekdays(place);
      if (days.includes(day) === enabled) return id;
      if (!editedWeekdays.size) {
        coll.onChange(() => queueMicrotask(syncCleanWeekdayMirrors));
      }
      editedWeekdays.add(id);
      const base = cleanFieldKey(id, 'weekdaysBase');
      if (!Object.hasOwn(state.placeFields || {}, base)) {
        // 旧版から引き継いだ曜日は、旧版に見せる曜日とは別に持つ。
        coll.setRecs({ [base]: stringify(place.weekday ?? null) });
      }
      const remaining = cleanWeekOrder.filter(value => value === day ? enabled : days.includes(value));
      const mirror = stringify(enabled ? day : remaining[0] ?? null);
      // 同じ値への押し直しにも別の値を持たせ、押した時刻で競合を解く。
      const press = (enabled ? '1:' : '0:') + crypto.randomUUID();
      coll.setRecs({
        [cleanFieldKey(id, 'weekdayPress-' + day)]: stringify(press),
        [cleanFieldKey(id, 'weekday-' + day)]: stringify(enabled),
        [cleanFieldKey(id, 'weekday')]: mirror,
        [cleanFieldKey(id, 'weekdayMirror')]: mirror
      });
      return id;
    }

    function addCleanType(value) {
      const type = value.trim();
      if (!access.active() || !ready() || !type || type === '棚' || Object.hasOwn(cleanKinds, type)) return 0;
      const types = { ...coll.getState().cleanTypes };
      if (Object.hasOwn(types, 'type:' + type)) return 0;
      types['type:' + type] = true;
      return coll.setRecs({ 'c:clean-types': stringify(types) });
    }

    return {
      coll, taskStamp, checkboxState, toggleTask, get date() { return currentDate(); }, get, access, changeSetting, conf, pending, denied,
      writeCleaning, savePlace, addCleanMapPlace, setCleanWeekday, addCleanType,
      get selected() { return selected; },
      select(key) {
        if (key !== selected) undo.clear();
        selected = key;
      },
      undoDelay: (key, id) => {
        const stamp = undo.get(undoId(key, id));
        return stamp ? Math.max(0, 1000 - (performance.now() - stamp.elapsed)) : 0;
      },
      canUndo: id => undo.has(undoId('z:' + selected, id)) && !pending('z:' + selected, id),
      done(id, by, signal, stamp) {
        const key = selected && 'z:' + selected;
        return checkShelf(key, () => done(key, id, by, stamp), signal);
      },
      revert(id, signal, stamp) {
        const key = 'z:' + selected;
        return checkShelf(key, () => revert(key, id, stamp), signal);
      },
      canUndoWeekly: id => undo.has(undoId('w:tue', id)) && !pending('w:tue', id),
      doneWeekly: (id, by, stamp) => done('w:tue', id, by, stamp),
      revertWeekly: (id, stamp) => revert('w:tue', id, stamp)
    };
  }

  window.Uriba = { initialMap, inspectMap, watchMap, kindOf, cellName, iconMarkup, isTarget, removedShelves, archivedNames, open, receipt, actorExpiry, tasks, weekly, staff, today, weekday, memory, weekStart, nextWeek, taskStatus, weeklyStatus, zoneStatus, previousZoneStatus, viewWeeks, offset, session, taskRecord, settingsAccess, tabAvailable, cleanAvailable, idleMs, syncNotice,
    cleanDay, cleanKinds, cleanPlaces, cleanWeekdays, cleanWeekOrder, cleanRecordKey, cleanToday, readCleaning, readShelfRed };
})();
