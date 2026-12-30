// 優先タスク（WS の「優先」の印と、「予測」の画面の欄）の試験（2026-12-30）。データは全部作り物。ネットにはつながない。
// 本物の Chrome で 入口（v2/index.html）を開き、本物の WS と「予測」を動かす。
//   node v2/yusen.test.cjs        SHOTS=<フォルダ> で画面も撮る　KURABERU=<前の版のフォルダ> で直す前の版を試す（× になるはず）
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process'),{webcrypto}=require('node:crypto');
const mill=require('../tools/mill-send.cjs'),root=path.resolve(process.env.KURABERU||path.join(__dirname,'..')),profile=fs.mkdtempSync(path.join(os.tmpdir(),'ff-yusen-'));
const NOW=Date.parse('2030-01-03T13:05:00+09:00'),WEEK='2030-01-01',add=(s,n)=>new Date(Date.parse(s)+n*864e5).toISOString().slice(0,10);
// 時間ごとの客数（作り物）：11〜12時と 15〜17時が多い
const H=[1,1,1,1,1,2,8,10,10,10,12,20,22,12,13,21,24,20,12,11,10,8,5,2];
const store=k=>({map:{w:1200,h:720,credit:'地図：作り物',lines:{river:'',sub:'',main:'M0 300L600 360L1200 200',hw:'',rail:''},labels:[['見本街道',250,320,'main']]},road:null,
  places:[{id:'self',name:'うちの店',km:0,far:false,x:600,y:360,px:null,py:null},{id:'eki',name:'見本駅',km:.3,far:false,x:950,y:430,px:null,py:null}],
  days:Array.from({length:7},(_,i)=>({date:add(WEEK,i),one:'見本の1日',k:H.reduce((a,b)=>a+b,0)+k,H:H.map(v=>[v,v]),sky:'くもり',by:Array.from({length:4},()=>({sky:'くもり',pop:20,rain:0,snow:0})),sun:[7,16.7],f:[{name:'見本神社の催し',dir:'up',kind:'行事',conf:2,r:[[10,16]]}],p:[{f:[],hr:'',ak:null}],dia:[]}))});
const win=(...a)=>({how:'time',times:a.map(x=>x[0]),win:Object.fromEntries(a)});
const W=(id,name,kind,o)=>({id,name,icon:'',kind,zone:'red',sub:'',sch:[0,0,0,0],items:[],...o});
const works=[
  W('stock_red','品出し（見本の棚）','品出し',{...win(['12:00','17:00']),en:'Stocking shelves'}),
  W('face_daily','前陳（見本の売場）','前陳',{...win(['13:00','18:00']),en:'Face-up'}),
  W('supply','補充（見本の消耗品）','補充',win(['12:30','20:00'])),
  W('n_mae','品出し（混む前に しめきり）','品出し',win(['13:00','14:30'])),
  W('n_ten','品出し（1つの時刻）','品出し',{how:'time',times:['13:00'],lead:0,grace:600}),
  W('n_ato','品出し（まだ始まらない）','品出し',win(['14:00','19:00'])),
  W('n_late','前陳（おくれ）','前陳',win(['10:00','12:00'])),
  W('n_nagai','品出し（150分かかる）','品出し',{...win(['12:00','19:00']),mhMin:150}),
  W('n_mei','補充と温度の記録','補充',win(['12:00','19:00'])),
  W('n_suji','補充（数字を入れる）','補充',{...win(['12:00','19:00']),vals:[{k:'a',label:'冷蔵',unit:'℃'}]}),
  W('n_kin','見本機の精算・用紙補充','補充',win(['12:00','19:00'])),
  W('n_na0','1便の品出し','補充',win(['12:00','19:00'])),
  W('n_na1','チルド便','補充',win(['12:00','19:00'])),
  W('n_na2','荷受け後の品出し','補充',win(['12:00','19:00'])),
  W('n_na3','入荷の品出し','補充',win(['12:00','19:00'])),
  W('n_na4','返品の補充','補充',win(['12:00','19:00'])),
  W('n_na5','見切り品の前陳','補充',win(['12:00','19:00'])),
  W('n_na6','値下げ品の前陳','補充',win(['12:00','19:00'])),
  W('n_na7','小銭の補充','補充',win(['12:00','19:00'])),
  W('n_na8','賞味チェックと前陳','補充',win(['12:00','19:00'])),
  W('n_na9','補充と温　度','補充',win(['12:00','19:00'])),
  W('n_chubo','前陳（厨房）','前陳',{...win(['12:00','19:00']),kc:1}),
  W('n_kengen','品出し（決まった人だけ）','品出し',{...win(['12:00','19:00']),wsPermission:{ranks:[],duties:[],members:['name:見本 い']}}),
  W('n_after','補充（あとの作業つき）','補充',{...win(['12:00','19:00']),after:{name:'見直し',min:60,grace:10}}),
  W('toilet','トイレ点検','点検',win(['12:00','19:00']))];
const STATE={staff:['見本 あ','見本 い','見本 う'],amUsed:true,amNx:{on:1,pre:{off:1}},amWorks:works,areaChecks:{},amRun:{}};

const CLOCK=`<script>{const D=Date,off=${NOW}-D.now();const n=()=>top.__fix?top.__fix:D.now()+off+(top.__shift||0);window.Date=class extends D{constructor(...a){a.length?super(...a):super(n())}static now(){return n()}};}</script>`;
const MEM=`<script>window.__cloud=new V2.MemoryCloud();localStorage.setItem('v2_pass','試験');localStorage.setItem('v2_store','t1');localStorage.setItem('global_stores',JSON.stringify([{id:'t1',name:'試験の新村店'}]));
V2.connect=async()=>{window.__be=__cloud.device();window.__gets=[];const g=__be.get;__be.get=function(id){__gets.push(id);return g.call(this,id)};return new V2.Store({backend:__be,space:'T',device:'x',kv:new V2.MemKV(),snapshot:false})};</script>`;
const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).slice(1);r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':u.endsWith('.css')?'text/css':'text/html; charset=utf-8');
  try{const f=path.resolve(root,u);if(!f.startsWith(root+path.sep))throw 0;let b=fs.readFileSync(f);
    if(u==='v2/index.html')b=b.toString('utf8').replace(/<script src="https:\/\/www\.gstatic[^>]*><\/script>/g,'').replace('<head>','<head>'+CLOCK).replace(/(<script id="core-script"[^>]*><\/script>)/,m=>m+MEM);
    else if(/^v2\/(ws|yosoku)\/index\.html$/.test(u))b=b.toString('utf8').replace('<head>','<head>'+CLOCK);
    r.end(b);}catch(_){r.statusCode=404;r.end();}});
let browser,ws,sid,seq=0,ng=0,count=0;const pend=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),J=JSON.stringify;
const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(J(s?{id,method,params,sessionId:s}:{id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(x.slice(0,120)+' → '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const wev=x=>ev(`frames.ws.contentWindow.eval(${J(x)})`);
const check=(name,ok,d)=>{count++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(ok?'':'　'+J(d)))};
const until=async(x,ms=8000)=>{for(let t=0;t<ms;t+=60){if(await ev(x).catch(()=>false))return true;await sleep(60);}return false;};
const size=async(w,h)=>{await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sleep(300);};
const shot=async(name,w,h)=>{if(!process.env.SHOTS)return;await size(w,h);await wev(`renderMapView();document.querySelectorAll('#am-snack').forEach(e=>e.classList.remove('show'));document.querySelector('.nxa-ys')?.closest('.nxa-it').scrollIntoView({block:'center'});1`);await sleep(350);fs.writeFileSync(path.join(process.env.SHOTS,`${name}_${w}x${h}.png`),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));};
const Y='frames.yosoku.contentWindow.document';
const marks=()=>wev(`renderMapView();JSON.stringify([...document.querySelectorAll('#nxa-col .nxa-it')].filter(e=>e.querySelector('.nxa-ys')).map(e=>e.dataset.w))`).then(JSON.parse);
// 列の中身（優先の印だけを外した物）
const retsu=()=>wev(`renderMapView();(()=>{const c=document.querySelector('#nxa-col').cloneNode(true);c.querySelectorAll('.nxa-ys').forEach(e=>e.remove());return c.innerHTML})()`);
const hitotsu=f=>ev(`V2APP.yosokuKyou=()=>(${f});1`);

(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  browser=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--disable-renderer-backgrounding','--disable-background-timer-throttling','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore',windowsHide:true});
  const pf=path.join(profile,'DevToolsActivePort');for(let i=0;i<150&&!fs.existsSync(pf);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/);ws=new WebSocket('ws://127.0.0.1:'+port+ep);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
  const errs=[];ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'},null);sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;await cmd('Page.enable');await cmd('Runtime.enable');await size(970,1335);
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/v2/index.html`});await until(`document.querySelectorAll('.hm-ic').length>0`);
  await ev(`(async()=>{const c=await store.open('ws~t1','ws');c.setRecs(V2.SPECS.ws.split(${J(STATE)},{},c),{why:'import'});await store.settle(5000);showSystem('ws');})()`);
  check('WS が開く',await until(`frames.ws&&frames.ws.contentWindow.__v2ready&&frames.ws.contentDocument.querySelectorAll('#nxa-col .nxa-it').length>5`,20000));
  await ev(`window.__fix=${NOW};1`);

  // --- 予測がまだ無い時 ---
  await sleep(6000);
  const nashi=await retsu(),jnashi=await wev('JSON.stringify(state)');
  check('予測が届いていない時は、印が1つも出ない',(await marks()).length===0);
  const kagi=await ev(`Object.keys(__cloud.docs).sort().join()`);
  await ev(`window.__fix=0;showSystem('home');showSystem('yosoku');1`);
  check('予測が届いていない時は、「予測」に優先タスクの欄が出ない',await until(`/まだ届いていません/.test(${Y}.body.textContent)`)&&!await ev(`!!${Y}.querySelector('#y-ys')`));

  // --- 予測を届ける（暗号の束。鍵は FF と同じ形） ---
  const kp=await webcrypto.subtle.generateKey({name:'RSA-OAEP',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['encrypt','decrypt']),b64=b=>Buffer.from(b).toString('base64');
  const pub=b64(await webcrypto.subtle.exportKey('spki',kp.publicKey)),priv=b64(await webcrypto.subtle.exportKey('pkcs8',kp.privateKey)),code=mill.codeOf(pub),box=mill.boxOf(code);
  const put=(id,d)=>ev(`__cloud.docs[${J(id)}]={n:1,d:${J(d)}};1`);
  await put('T~x~millbox',J({priv,pub}));await put(box+'~y~'+WEEK,await mill.seal({week:'y|'+WEEK,n:1,t:NOW,sha:'a',j:{week:WEEK,stores:{niimura:store(0),omachi:store(1)}}},pub,code));
  await put(box+'~m~'+WEEK,await mill.seal({week:'m|'+WEEK,n:1,t:NOW,sha:'b',j:{week:WEEK,moto:'a',stores:{}}},pub,code));
  await put(box+'~ypc',J({t:NOW,w:{[WEEK]:NOW},bad:{},m:{[WEEK]:NOW},badm:{}}));
  // 開き直した所から：WS だけを開く（店長の時でも、店長だけの束は読まない）
  await ev(`frames.yosoku.remove();delete frames.yosoku;__gets.length=0;_hmBossUntil=Date.now()+600e3;showSystem('ws');1`);
  check('WS を開いているだけで、裏で「予測」が受け取り、WS に渡る',await until(`!!V2APP.yosokuKyou()`,12000)&&await ev(`activeSys==='ws'&&!frames.yosoku.classList.contains('active')`));
  await sleep(500);const g1=(await ev('__gets')).filter(x=>/~y~|~ypc|~m~/.test(x)).map(x=>x.slice(64));
  check('箱を読むのは1回だけ・店長だけの束（売上と MH）は読まない',g1.join()===`~ypc,~y~${WEEK}`,g1);
  await ev(`_hmBossUntil=0;window.__fix=${NOW};1`);
  const m1=await marks();
  check('混む前に済ませると楽な物だけに、2つまで印が付く',m1.length===2&&m1.every(x=>['stock_red','face_daily','supply'].includes(x)),m1);
  const ji=await wev(`document.querySelector('.nxa-ys')?.textContent||''`);check('印の字は「優先・15時から混みそう」と小さい英語',ji==='優先15時から混みそう Suggested first',ji);
  const ari=await retsu();check('印のほかは、列の順番・時刻・番号・字が1字も変わらない',m1.length===2&&ari===nashi,[ari.length,nashi.length]);
  check('印を付けても、保存される中身は1字も変わらない',m1.length===2&&await wev('JSON.stringify(state)')===jnashi);
  check('印を付けても、保存先に物が増えない',await ev(`Object.keys(__cloud.docs).filter(k=>!/millbox|^[0-9a-f]{64}~/.test(k)).sort().join()`)===kagi);

  // --- 始める・終わる を押した時：印のある時とない時で、保存される中身を比べる ---
  const souji=async f=>{await ev(`V2APP.__moto=V2APP.__moto||V2APP.yosokuKyou;V2APP.yosokuKyou=${f};1`);
    return wev(`(()=>{const R=Math.random;let s=1;Math.random=()=>(s=s*16807%2147483647)/2147483647;const keep=JSON.stringify(state);try{const S=localStorage;renderMapView();_amNx.hold=0;amNxGo('stock_red',staffList()[0]);_amNx.hold=0;renderMapView();const naka=JSON.stringify(state);const k=Object.keys(amRunMap()).find(k=>amRunMap()[k].w==='stock_red');amRunDoEnd(k,Date.now()+60000);renderMapView();const ato=JSON.stringify(state);return JSON.stringify([naka,ato])}finally{Math.random=R;state=JSON.parse(keep);renderMapView();amCloseSheet();_amNx.sel='';_amNx.ck='';}})()`);};
  const naka1=await souji('()=>null'),naka2=await souji('V2APP.__moto'),[n1,a1]=JSON.parse(naka1);
  check('始める・終わるを押しても、保存される中身は印の無い時と同じ',naka1===naka2&&n1!==jnashi&&a1!==n1,[naka1.length,naka2.length]);

  // --- 選ばない物（印の候補から2つを外して、1つずつ見る） ---
  const hitori=(id,o={})=>wev(`(()=>{const k=state.amWorks;state.amWorks=k.filter(w=>w.id===${J(id)}).map(w=>({...w,...${J(o)}}));try{renderMapView();return document.querySelectorAll('#nxa-col .nxa-it[data-w=${id}]').length+'-'+document.querySelectorAll('#nxa-col .nxa-ys').length}finally{state.amWorks=k;}})()`);
  for(const id of ['stock_red','face_daily','supply'])check('選ぶ：'+works.find(w=>w.id===id).name,await hitori(id)==='1-1');
  // 列には出ていて印だけが無い事と、わけになる所を1つだけ直すと選ばれる事（＝そのわけで外れている）
  const naosu={n_mae:win(['13:00','15:30']),n_ten:{win:{'13:00':'19:00'}},n_ato:win(['13:00','19:00']),n_late:win(['10:00','19:00']),n_nagai:{mhMin:60},n_suji:{vals:[]},n_mei:{name:'補充と記録'},n_kin:{name:'見本機の用紙補充'},n_chubo:{kc:0},n_kengen:{wsPermission:null},n_after:{after:null},toilet:{kind:'補充'}};
  for(const w of works.filter(w=>naosu[w.id])){const a=await hitori(w.id),b=await hitori(w.id,naosu[w.id]);check('選ばない：'+w.name+'（'+w.kind+'）',a==='1-0'&&b==='1-1',[a,b]);}
  check('種類の名前を店で付け直しても選ぶ（元の種類で見る）',await wev(`(()=>{const k=state.amTags;state.amTags={'品出し':{n:'棚入れ'}};try{renderMapView();return document.querySelectorAll('.nxa-ys').length}finally{state.amTags=k}})()`)===2);
  check('だれかが取りかかったら、その作業の印は消え、次の物に移る',await wev(`(()=>{const k=JSON.stringify(state);state.amRun={r1:{w:'stock_red',by:'見本 あ',s:new Date(Date.now()-60000).toISOString()}};try{renderMapView();return [...document.querySelectorAll('#nxa-col .nxa-it')].filter(e=>e.querySelector('.nxa-ys')).map(e=>e.dataset.w).sort().join()}finally{state=JSON.parse(k)}})()`)==='face_daily,supply');

  // --- 混む時間の式 ---
  const komu=(a,h)=>wev(`typeof amYsCrowd==='function'?amYsCrowd(${J(a)},${h}):'無い'`);
  check('混む時間：13時からは15時、朝は11時、混んでいる最中と、もう混まない夜は無し',await komu(H,13)===15&&await komu(H,7)===11&&await komu(H,16)===null&&await komu(H,11)===null&&await komu(H,20)===null,[await komu(H,13),await komu(H,7),await komu(H,16),await komu(H,20)]);
  check('混む時間：1日じゅう同じ・全部0なら無し／1時間だけ多い日はその時間',await komu(Array(24).fill(5),9)===null&&await komu(Array(24).fill(0),9)===null&&await komu(H.map((_,h)=>h===12?40:20),9)===12);
  for(const [n,f] of [['きのうの物','{date:"2030-01-02",H:'+J(H)+'}'],['時間が足りない物','{date:"2030-01-03",H:[1,2]}'],['数でない物','{date:"2030-01-03",H:'+J(H.map(String))+'}'],['読む所でエラー','(()=>{throw Error("x")})()']]){await hitotsu(f);check('予測が'+n+'の時は、印を出さず 列も今までと同じ',(await marks()).length===0&&await retsu()===nashi);}
  await ev(`V2APP.yosokuKyou=V2APP.__moto;1`);

  // --- 「予測」の画面 ---
  await marks();await shot('1_WS',970,1335);await shot('1_WS',1407,898);await shot('1_WS',390,844);await size(970,1335);
  const mei=await wev(`renderMapView();JSON.stringify([...document.querySelectorAll('#nxa-col .nxa-it')].filter(e=>e.querySelector('.nxa-ys')).map(e=>amWork(e.dataset.w).name))`).then(JSON.parse);
  await ev(`window.__fix=0;showSystem('home');showSystem('yosoku');1`);
  check('「予測」に「優先タスク」の欄が出る',await until(`!!${Y}.querySelector('#y-ys:not([hidden]) li')`));
  const li=await ev(`[...${Y}.querySelectorAll('#y-ys li')].map(e=>e.firstChild.textContent)`);check('WS の印と同じ作業・同じ順',li.length===2&&li.join()===mei.join(),[li,mei]);
  const jt=await ev(`(${Y}.querySelector('#y-ys')||{}).textContent||''`);check('勧める言い方・理由・英語が出る',/優先タスク.*15時から混みそうです。先に済ませておくと、混んだ時に楽になります。/.test(jt)&&/Suggested first/.test(jt)&&!/してください|絶対|必ず/.test(jt.replace('ワークスケジュールで押してください','')),jt);
  check('この欄に、押す所は無い（記録できない）',await ev(`!!${Y}.querySelector('#y-ys')&&!${Y}.querySelector('#y-ys button,#y-ys a,#y-ys input,#y-ys [onclick]')`));
  const fit=[];for(const [w,h] of [[970,1335],[1407,898],[820,1180],[1024,768],[390,844]]){await size(w,h);fit.push(await ev(`(()=>{const d=${Y},W=frames.yosoku.contentWindow.innerWidth;return [W,d.documentElement.scrollWidth<=W&&d.querySelector('.day1').offsetWidth>W-75&&d.querySelector('#y-ys').offsetWidth>W-75,[...d.querySelectorAll('#y-ys *')].every(e=>e.scrollWidth<=e.clientWidth+1||getComputedStyle(e).display==='inline'),[...d.querySelectorAll('button')].every(b=>{const r=b.getBoundingClientRect();return r.height>=44&&r.width>=44})].join()})()`));}
  check('5つの大きさで、はみ出さない・押す所は44px 以上',fit.every(f=>/^\d+,true,true,true$/.test(f)),fit);
  await shot('2_予測',970,1335);await shot('2_予測',1407,898);await shot('2_予測',390,844);await size(970,1335);
  await ev(`${Y}.querySelector('[data-d="2030-01-04"]').click();1`);check('別の日を押すと、欄は消える',await ev(`${Y}.querySelector('#y-ys').hidden`));
  await ev(`${Y}.querySelector('[data-d="2030-01-03"]').click();1`);check('今日に戻すと、また出る',await ev(`!${Y}.querySelector('#y-ys').hidden`));
  await wev(`amLogAdd?.name;state.amRun={r1:{w:'stock_red',by:'見本 あ',s:new Date(Date.now()-60000).toISOString()}};1`);
  check('WS で取りかかると、10秒ほどで「予測」の欄からも外れる',await until(`!/品出し（見本の棚）/.test(${Y}.querySelector('#y-ys').textContent)&&${Y}.querySelectorAll('#y-ys li').length===2`,12000));
  await wev('state.amRun={};1');await ev(`window.__w=frames.ws;delete frames.ws;frames.yosoku.contentWindow.yosokuShow();1`);
  check('WS が開いていない時は、欄が出ないだけで、ほかは今までどおり',await ev(`${Y}.querySelector('#y-ys').hidden&&!!${Y}.querySelector('.map')&&!${Y}.body.classList.contains('ys-on')`));await ev('frames.ws=window.__w;1');

  // --- 速さ：WS の描き直しを、印のある時とない時で交互に測る ---
  await ev(`showSystem('ws');window.__fix=${NOW};1`);const T={a:[],b:[]};
  for(let i=0;i<30;i++)for(const [k,f] of [['a','()=>null'],['b','V2APP.__moto']]){await ev(`V2APP.yosokuKyou=${f};1`);T[k].push(await wev(`(()=>{const t=performance.now();renderMapView();return performance.now()-t})()`));}
  const md=a=>a.sort((x,y)=>x-y)[15];console.log('  WS の描き直し（中央値）：印なし '+md(T.a).toFixed(1)+'ms・印あり '+md(T.b).toFixed(1)+'ms');
  check('画面の中のエラーは0',!errs.length,errs);
}catch(e){ng++;console.error('×',e);}
finally{
  if(ws)await Promise.race([cmd('Browser.close',{},null).catch(()=>{}),sleep(3000)]);
  server.close();console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
}})();
