// 作業の予約（WS 5.98）の試験（2027-01-02）。データは全部作り物。ネットにはつながない。
// 本物の Chrome で、本物の WS を2台（枠2つ・同じ作り物の保存先）開き、画面の押す所を押して確かめる。
//   node --no-opt --no-maglev v2/ws598.test.cjs        SHOTS=<フォルダ> で画面も撮る
//   前の版（4abc806）は git から取り出して、一覧が同じ事・まざっても壊れない事を見る
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process');
const root=path.join(__dirname,'..'),OLD='4abc806',profile=fs.mkdtempSync(path.join(os.tmpdir(),'ff-yoyaku-')),J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms));
const NOW=Date.parse('2030-01-03T13:05:00+09:00'),T=s=>Date.parse('2030-01-'+s+':00+09:00'),MIN=60000,A='見本 あ',B='見本 い',C='見本 う',D='見本 え';
const win=(...a)=>({how:'time',times:a.map(x=>x[0]),win:Object.fromEntries(a)});
const W=(id,name,kind,o)=>({id,name,icon:'',kind,zone:'red',sub:'',sch:[0,0,0,0],items:[],...o});
const works=[
  W('hot','揚げ物の棚（見本）','補充',{...win(['12:00','14:30']),en:'Hot case',ne:'तातो केस'}),
  W('stock','品出し（見本の棚）','品出し',{...win(['12:00','17:00']),en:'Stocking'}),
  W('face','前陳（見本の売場）','前陳',{...win(['13:00','18:00']),en:'Face-up'}),
  W('supply','補充（見本の消耗品）','補充',win(['12:30','20:00'])),
  W('late','前陳（おくれ）','前陳',win(['10:00','12:00'])),
  W('temp','温度の記録（見本）','点検',{...win(['10:00','12:00'],['15:00','16:00'],['22:00','23:00']),en:'Temperature'}),
  W('toilet','トイレ点検（見本）','点検',win(['10:00','11:00'],['16:00','17:00'])),
  W('ten','荷受け（1つの時刻）','品出し',{how:'time',times:['14:00'],lead:10,grace:30}),
  W('band','時間帯の点検','点検',{sch:[1,1,1,1]}),
  W('any','精算（どれか1回）','点検',{...win(['12:00','14:00'],['18:00','20:00']),wsAny:1}),
  W('week','週1の清掃','点検',{place:'off',rep:{k:'w',d:4}}),
  W('month','月1の清掃','点検',{place:'off',rep:{k:'m',d:3}}),
  W('kc','厨房の仕込み','補充',{...win(['12:00','15:00']),kc:1}),
  W('ken','発注（決まった人だけ）','点検',{...win(['12:00','19:00']),wsPermission:{ranks:[],duties:[],members:['name:'+B]}}),
  W('ato','揚げ油（あとの作業つき）','補充',{...win(['11:00','12:00']),after:{name:'油の見直し',min:60,grace:120}})];
const rec=t=>[{at:new Date(t).toISOString(),by:A}];
const mk=(o={})=>({staff:[A,B,C,D],amUsed:true,amNx:{on:1,pre:{off:1},noHere:1},amMap:{w:400,h:300,cells:[{id:'c1',label:'見本の棚',x:20,y:20,w:150,h:110,works:['stock']},{id:'c2',label:'見本の売場',x:200,y:150,w:170,h:120,works:['face']}]},
  amWorks:works,amRun:{},areaChecks:{temp:rec(T('03T10:30')),toilet:rec(T('03T10:20')),ato:rec(T('03T11:30')),band:rec(T('03T11:00'))},'amLog_2030-01-03':{z1:{w:'ato',at:new Date(T('03T11:30')).toISOString(),by:A}},...o});

const CLOCK=`<script>{const D=Date;window.Date=class extends D{constructor(...a){a.length?super(...a):super(top.__now+(window.__off||0))}static now(){return top.__now+(window.__off||0)}};}</script>`;
const HOST=`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;overflow:hidden}iframe{position:absolute;inset:0;width:100%;height:100%;border:0;visibility:hidden}iframe.on{visibility:visible}</style><script>window.__now=${NOW}</script><script src="/v2/core.js"></script><script src="/v2/wsspec.js"></script><script>
window.hajime=async(st,old)=>{document.querySelectorAll('iframe').forEach(f=>f.remove());window.__now=${NOW};const cloud=window.cloud=new V2.MemoryCloud();window.be={};window.st={};
  const s0=new V2.Store({backend:cloud.device(),space:'T',device:'seed',kv:new V2.MemKV(),snapshot:false}),c0=await s0.open('ws~t1','ws');c0.setRecs(V2.SPECS.ws.split(st,{},c0),{why:'import'});await s0.settle(5000);
  for(const n of ['a','b']){const f=document.createElement('iframe');f.id=n;f.className=n==='a'?'on':'';f.src=(n==='b'&&old?'/old':'')+'/v2/ws/index.html?mem=1&wait=1';document.body.append(f);await new Promise(r=>f.onload=r);
    be[n]=cloud.device();window.st[n]=new V2.Store({backend:be[n],space:'T',device:n,kv:new V2.MemKV(),snapshot:false});await f.contentWindow.__v2go({stores:[{id:'t1',name:'試験の店'}],current:'t1',store:window.st[n]});
    f.contentWindow.eval("amDevId=()=>'"+n+"';try{setView('map')}catch(e){console.error(e)}");}};
window.sorou=async()=>{await Promise.all([st.a.settle(4000),st.b.settle(4000)]);await new Promise(r=>setTimeout(r,300));await Promise.all([st.a.settle(4000),st.b.settle(4000)]);};</script>`;
const git=p=>cp.execFileSync('git',['show',OLD+':'+p],{cwd:root,maxBuffer:3e7});
const server=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]).slice(1);r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:");r.sendDate=false;r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
  try{if(u==='host')return r.end(HOST);const old=u.startsWith('old/');if(old)u=u.slice(4);if(!/^[\w./-]+$/.test(u)||u.includes('..'))throw 0;let b=old?git(u):fs.readFileSync(path.join(root,u));if(/ws\/index\.html$/.test(u))b=b.toString('utf8').replace('<head>','<head>'+CLOCK);r.end(b);}catch(_){r.statusCode=404;r.end();}});
let ws,sid,seq=0,ng=0,count=0;const pend=new Map();
const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(J(s?{id,method,params,sessionId:s}:{id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(x.slice(0,160)+' → '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const on=(d,x)=>ev(`document.getElementById('${d}').contentWindow.eval(${J(x)})`);
const check=(name,ok,d)=>{count++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(ok?'':'　'+J(d)))};
const size=async(w,h)=>{await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await sleep(250);};
const shot=async n=>{if(process.env.SHOTS)fs.writeFileSync(path.join(process.env.SHOTS,n+'.png'),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));};
const free='_amfHold=0;_amNx.hold=0;';
// 押す：隠れていない・その場所のいちばん上にある物だけを押せる
let mado=0;   // 窓の中を押した後の0.5秒は、下の一覧を受けない（前からある守り）ので待つ
const tap=async(d,sel,txt='')=>{if(!sel.startsWith('#am-sheet'))await sleep(Math.max(0,mado+560-Date.now()));else mado=Date.now();return tap0(d,sel,txt);};
const tap0=(d,sel,txt)=>on(d,`(()=>{${free}const e=[...document.querySelectorAll(${J(sel)})].find(e=>e.textContent.includes(${J(txt)})&&e.getBoundingClientRect().width>0);if(!e)return '無い';if(e.disabled)return '押せない';e.scrollIntoView({block:'center'});e.click();return 'ok'})()`);
const row=(d,id)=>tap(d,`#nxa-col .nxa-it[data-w="${id}"]`);
const tags=d=>on(d,`renderMapView();[...document.querySelectorAll('#nxa-col .nxa-it')].filter(e=>e.querySelector('.yyk-tag')).map(e=>e.dataset.w+':'+e.querySelector('.yyk-tag').firstChild.textContent.replace('予約 ','')).join()`);
const list=d=>on(d,`renderMapView();[...document.querySelectorAll('.yyk-t')].map(e=>e.textContent).join()`);
const text=(d,sel)=>on(d,`(document.querySelector(${J(sel)})||{}).textContent||''`);
const rows=d=>on(d,`renderMapView();document.querySelector('#nx-wrap').innerHTML.replace(/ data-hold="[^"]*"/g,'')`);
// 予約する（画面の押す所だけで）
const yoyaku=async(d,id,name)=>{const a=[await row(d,id)];a.push(await tap(d,'#am-sheet.show .yyk-btn,#nxa-col .nxa-open .yyk-btn'));if(name)a.push(await tap(d,'#am-sheet.show .nx-pk',name));return a.join();};
const now=async t=>{await ev(`window.__now=${t};1`);};
const start=(o,old=false)=>ev(`hajime(${J(mk(o))},${old})`);

(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--disable-renderer-backgrounding','--disable-background-timer-throttling','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore',windowsHide:true});
  const pf=path.join(profile,'DevToolsActivePort');for(let i=0;i<150&&!fs.existsSync(pf);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/);ws=new WebSocket('ws://127.0.0.1:'+port+ep);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
  const errs=[];ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'},null);sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;await cmd('Page.enable');await cmd('Runtime.enable');await size(970,1335);
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/host`});await sleep(500);

  // --- 予約を使わない店：前の版と同じ ---
  await start({},true);
  for(const [w,h] of [[970,1335],[390,844],[1407,898]]){await size(w,h);const [x,y]=[await rows('a'),await rows('b')];check(`予約が0件の時、一覧は前の版と1字も変わらない（${w}x${h}）`,x===y&&x.length>5000,[x.length,y.length]);}
  check('開いて見ただけでは、何も書かない',await on('a','!("amYoyaku" in state)')&&await ev('st.a.pendingCount?st.a.pendingCount()===0:true'));
  await on('a',`state.amRun={r1:{w:'hot',s:new Date(Date.now()-5*60000).toISOString(),by:'${A}',d:'a'}};amSave();1`);await ev('sorou()');
  {const [x,y]=[await rows('a'),await rows('b')];let i=0;while(x[i]===y[i]&&i<x.length)i++;check('取りかかり中がある時も、前の版と1字も変わらない',x===y&&/nx547-run/.test(x),[x.slice(i-60,i+80),y.slice(i-60,i+80)]);}
  await size(970,1335);

  // --- 押し方 ---
  await start();
  check('「いま」の作業：押した窓に「始める」と「予約する」がある',await row('a','stock')==='ok'&&await on('a',`document.querySelectorAll('#am-sheet.show .nx-pk').length===4&&!!document.querySelector('#am-sheet.show .yyk-btn')&&/だれが やりますか/.test(document.querySelector('#am-sheet').textContent)`));
  await shot('1_予約を押す窓_970x1335');
  check('「予約する」→ 名前 で予約できる',await tap('a','#am-sheet.show .yyk-btn')==='ok'&&await tap('a','#am-sheet.show .nx-pk',A)==='ok'&&await tags('a')==='stock:'+A,await tags('a'));
  check('作業は始まらない・記録も増えない',await on('a',`Object.keys(state.amRun).length===0&&Object.keys(state['amLog_2030-01-03']).length===1&&!Object.keys(state.amHere||{}).length`));
  check('知らせの「取り消す」で、すぐ外せる',await on('a',`amSnackAct();Object.keys(state.amYoyaku).length`)===0&&await tags('a')==='');
  await yoyaku('a','stock',A);
  check('「このあと」の作業：窓は「予約する」だけ（名前・始める は出ない）',await row('a','temp')==='ok'&&await on('a',`(()=>{const o=document.querySelector('.nxa-open');return !!o.querySelector('.yyk-btn')&&!o.querySelector('.nx-start,.nxa-who')&&/から 始められます/.test(o.textContent)})()`));
  await on('a',`amNxShut();1`);
  check('「このあと」の作業を予約できる（15:00 の回）',await yoyaku('a','temp',A)==='ok,ok,ok'&&/temp/.test(await tags('a')),await tags('a'));
  check('おくれの作業は予約できない',await row('a','late')==='ok'&&await on('a',`!document.querySelector('#am-sheet.show .yyk-btn')&&document.querySelectorAll('#am-sheet.show .nx-pk').length===4`));await on('a','amCloseSheet();1');
  // 2つ取っている人
  await on('a',`amNxGo('hot','${A}');amNxGo('face','${A}');1`);
  check('2つ取っている人は、始める方では押せない',await row('a','supply')==='ok'&&await tap('a','#am-sheet.show .nx-pk',A)==='押せない');
  check('予約では押せる（3つ目の予約）',await tap('a','#am-sheet.show .yyk-btn')==='ok'&&await tap('a','#am-sheet.show .nx-pk',A)==='ok'&&(await tags('a')).split(',').length===3,await tags('a'));
  await on('a',`document.querySelector('#am-snack').classList.remove('show');document.querySelector('#nxa-col').scrollTop=0;1`);await shot('2_1人3件の一覧_970x1335');
  check('自分の先の作業が、始まる時刻の順で、時刻と作業名で並ぶ',(await list('a')).replace(/\s/g,'')==='12:00品出し（見本の棚）,12:30補充（見本の消耗品）,15:00温度の記録（見本）',await list('a'));
  check('4つ目は予約できない（3つまで）',await row('a','band')==='ok'&&await tap('a','.yyk-btn')==='ok'&&await tap('a','#am-sheet.show .nx-pk',A)==='押せない'&&await tap('a','#am-sheet.show .nx-pk',B)==='ok');
  check('窓が古いまま押しても4つ目は入らない',await on('a',`yykPut('toilet','${A}');yykLive(Date.now()).filter(v=>v.by==='${A}').length`)===3);
  check('権限の無い人は予約できない（名前が押せない・窓を通らなくても入らない）',await row('a','ken')==='ok'&&await tap('a','.yyk-btn')==='ok'&&await tap('a','#am-sheet.show .nx-pk',C)==='押せない'&&await on('a',`amCloseSheet();yykPut('ken','${C}');!yykOf('ken',Date.now())`));
  check('権限のある人は予約できる',await yoyaku('a','ken',B)==='ok,ok,ok'&&/ken:見本 い/.test(await tags('a')));

  // --- 終わった後の「次は」 ---
  await now(NOW+10*MIN);
  await on('a',`${free}amNxEnd(Object.keys(state.amRun).find(k=>state.amRun[k].w==='hot'));1`);
  check('1つ終わると、いま始められる予約を1つだけ「次は ◯◯（予約）」と出す',await on('a',`document.querySelectorAll('.yyk-next').length`)===1&&/^.*次は 品出し（見本の棚）（予約）/.test(await text('a','.yyk-next')),await text('a','.yyk-next'));
  await on('a',`document.querySelector('#am-snack').classList.remove('show');document.querySelector('#nxa-col').scrollTop=0;1`);await shot('3_終わった後の次は_970x1335');
  check('ほかの端末には出ない',(await ev('sorou()'),await text('b','.yyk-next'))==='');
  check('「始める」で始まり、予約は外れる',await tap('a','.yyk-s')==='ok'&&await on('a',`Object.values(state.amRun).some(r=>r.w==='stock'&&r.by==='${A}')`)&&!/stock/.test(await tags('a')));
  check('2つ取っている間は「次は」を出さない',await on('a',`renderMapView();!document.querySelector('.yyk-next')`));
  await on('a',`${free}amNxEnd(Object.keys(state.amRun).find(k=>state.amRun[k].w==='stock'));1`);
  check('次の予約（12:30〜）に変わる',/次は 補充/.test(await text('a','.yyk-next')));
  check('「終わった」を取り消すと、「次は」も消える。もう一度 終わると出る',await on('a',`amSnackAct();renderMapView();!document.querySelector('.yyk-next')`)&&await on('a',`${free}amNxEnd(Object.keys(state.amRun).find(k=>state.amRun[k].w==='stock'));!!document.querySelector('.yyk-next')`));
  check('×で閉じられる',await tap('a','.yyk-x')==='ok'&&await on('a',`!document.querySelector('.yyk-next')`));await on('a','_amNx.yykOff="";1');
  await now(NOW+15*MIN);check('5分たつと消える',await on('a',`renderMapView();!document.querySelector('.yyk-next')`));
  check('記録は「終わった」の2件だけ。予約の事は記録・点数に入らない',await on('a',`(()=>{const L=Object.values(state['amLog_2030-01-03']).filter(r=>r.w!=='ato'&&!r.miss);return L.length===2&&!/予約|yoyaku/i.test(JSON.stringify(L))&&!L.some(r=>r.wsPoints)})()`));

  // --- ほかの人が始める・2台 ---
  await start();await yoyaku('a','stock',A);await yoyaku('a','temp',A);await ev('sorou()');
  check('2台目にも同じ予約が出る',await tags('b')===await tags('a')&&/stock/.test(await tags('b')),[await tags('a'),await tags('b')]);
  check('予約が付いた作業の窓に「◯◯さんが予約しています」と出る',await row('b','stock')==='ok'&&/見本 あさんが予約しています/.test(await text('b','#am-sheet .yyk-has')));
  check('ほかの人も始められる（止めない）・知らせは1回',await tap('b','#am-sheet.show .nx-pk',B)==='ok'&&/見本 あさんの予約は 外れました/.test(await text('b','#am-snack'))&&await on('b',`Object.values(state.amRun)[0].by`)===B);
  await ev('sorou()');check('始めたら、2台とも予約が外れる',!/stock/.test(await tags('a'))&&!/stock/.test(await tags('b')));
  check('押しまちがいで「取り消す」と、予約は元に戻る（2台とも）',await on('b',`amSnackAct();1`)===1&&(await ev('sorou()'),/stock:見本 あ/.test(await tags('a'))&&/stock:見本 あ/.test(await tags('b'))));
  check('一覧の札 → 「予約を外す」（2台とも外れる）',await tap('b','.yyk-t','品出し')==='ok'&&await tap('b','#am-sheet.show .yyk-off')==='ok'&&(await ev('sorou()'),!/stock/.test(await tags('a'))));
  check('「元に戻す」で戻る',await on('b',`amSnackAct();1`)===1&&(await ev('sorou()'),/stock/.test(await tags('a'))));
  check('まだ始められない予約の札では「始める」は押せない',await tap('a','.yyk-t','温度')==='ok'&&await tap('a','#am-sheet.show .yyk-go')==='押せない'&&/から始められます/.test(await text('a','.yyk-go')));await on('a','amCloseSheet();1');
  check('窓を開いている間に、ほかの端末が先に予約したら、2つ目は入らない',await row('b','face')==='ok'&&await tap('b','#am-sheet.show .yyk-btn')==='ok'&&await yoyaku('a','face',C)==='ok,ok,ok'&&(await ev('sorou()'),await tap('b','#am-sheet.show .nx-pk',B)==='ok')&&/もう予約しています/.test(await text('b','#am-snack'))&&/face:見本 う/.test(await tags('b')));

  // --- 電波なし ---
  await start();await ev(`be.b.setOnline(false);1`);
  await yoyaku('b','face',B);await now(NOW+2*MIN);await yoyaku('a','face',A);await yoyaku('a','stock',A);await yoyaku('b','supply',B);await ev('st.a.settle(3000)');
  check('電波が無い間は、それぞれの端末に自分の予約が出る',/face:見本 あ/.test(await tags('a'))&&/face:見本 い/.test(await tags('b')));
  await ev(`be.b.setOnline(true);1`);await sleep(600);await ev('sorou()');
  const t2=[await tags('a'),await tags('b')];check('電波が戻ると、2台が同じ。同じ回は早く押した方が残り、ほかの予約も両方残る',t2[0]===t2[1]&&/face:見本 い/.test(t2[0])&&/stock:見本 あ/.test(t2[0])&&/supply:見本 い/.test(t2[0]),t2);
  await start();await Promise.all([on('a',`yykPut('face','${A}');1`),on('b',`yykPut('face','${B}');1`)]);await ev('sorou()');
  const t3=[await tags('a'),await tags('b')];check('同じ時刻に同時に押しても、2台で同じ1人に決まる',t3[0]===t3[1]&&t3[0].split(',').length===1&&/face/.test(t3[0]),t3);

  // --- 自動で外れる ---
  await start();await on('a',`['hot','temp','any','ato#af@'+new Date(${T('03T11:30')}).toISOString()].forEach((id,i)=>yykPut(id,i<3?'${A}':'${B}'));1`);
  check('あとの作業も予約できる',/#af@/.test(await tags('a')),await tags('a'));
  const s0=await on('a','JSON.stringify(state)');
  await now(T('03T14:29'));check('しめきりの1分前までは残る',/hot/.test(await tags('a')));
  await now(T('03T14:30'));check('しめきりを過ぎたら外れて、だれでもに戻る（おくれの行に札が無い）',!/hot/.test(await tags('a'))&&!/hot/.test(await tags('b')));
  check('外れても何も書かない（データは1字も変わらない）',await on('a','JSON.stringify(state)')===s0);
  await now(T('03T14:31'));check('おくれの行に出て、だれでも始められる（札は無い）',!/hot/.test(await tags('a'))&&await on('a',`!!document.querySelector('.nxa-it.late[data-w=hot]')`)&&await row('a','hot')==='ok'&&await tap('a','#am-sheet.show .nx-pk',C)!=='押せない');await on('a',`amSnackAct();1`);
  check('「どれか1回でよい」作業も、その回の予約として残る',/any/.test(await tags('a')));
  await now(T('03T18:01'));check('「どれか1回」で次の回が始まったら外れる',!/any/.test(await tags('a')));
  await now(T('03T15:30'));await on('a',`state.areaChecks.temp.push({at:new Date().toISOString(),by:'${B}'});amSave();1`);
  check('だれかが終わった記録を入れると外れる。次の回（22:00）には付かない',!/temp/.test(await tags('a'))&&await on('a',`!!document.querySelector('.nxa-it[data-w=temp]')`));
  await start();await now(T('03T23:30'));await on('a',`state.amWorks=state.amWorks.concat([{id:'yoru',name:'夜の点検',kind:'点検',zone:'red',sch:[0,0,0,0],items:[],how:'time',times:['23:00'],win:{'23:00':'05:00'}}]);amSave();yykPut('yoru','${A}');1`);
  check('夜の作業を予約できる（日をまたいでも残る）',/yoru/.test(await tags('a'))&&(await now(T('04T02:59')),/yoru/.test(await tags('a'))));
  await now(T('04T03:00'));check('朝3時で外れる（2台とも）',(await ev('sorou()'),await tags('a')===''&&await tags('b')===''));
  await now(T('06T13:00'));await yoyaku('a','stock',A);check('時計が先の端末で予約しても、いちばん新しい予約は消さない',await on('a','Object.keys(state.amYoyaku).length')===2);await yoyaku('a','week',A);check('2日より前の印は、その次に予約した時に片付く',await on('a','Object.keys(state.amYoyaku).length')===2);

  // --- くり返し・時間帯・厨房・1つの時刻 ---
  await start();
  for(const [id,n] of [['week','週1'],['month','月1'],['band','時間帯の回数'],['ten','1つの時刻（まだ押せない）'],['kc','厨房']]){const r=await on('a',`yykPut('${id}','${D}');const v=yykOf('${id}',Date.now());v?v.by:document.querySelector('#am-snack').textContent`);check(n+'の作業も予約できる',r===D,r);await on('a','state.amYoyaku={};1');}
  await on('a',`yykPut('kc','${A}');yykPut('stock','${B}');amKcToggle(true);1`);check('厨房の画面では、厨房の予約だけ出る',await tags('a')==='kc:'+A&&/^12:00\s*厨房の仕込み$/.test(await list('a')),[await tags('a'),await list('a')]);await on('a','amKcToggle(false);1');
  // --- 週の設定 ---
  await start({wsWeeks:{'2030-01-01':{set:{face:{name:'前陳（今週の名前）'}}}}});await sleep(1500);await on('a',`yykPut('face','${A}');1`);
  check('週の設定がある店でも予約でき、今週の名前で出る',/face/.test(await tags('a'))&&/今週の名前/.test(await list('a')),await list('a'));
  await on('a',`state.amWorks.find(w=>w.id==='face').off=1;state.amWorks=state.amWorks.filter(w=>w.id!=='face');1`);check('作業が登録から無くなると、予約も出ない（エラーにならない）',await list('a')==='');
  // --- 今いる人が1人 ---
  await start({amNx:{on:1,pre:{off:1}},amHere:{h1:{n:B,at:new Date(NOW-10*MIN).toISOString(),d:'a'}}});
  check('今いる人が1人でも、予約はだれかを聞く（先の時間の人の分も入れるため）',await row('a','stock')==='ok'&&await tap('a','.yyk-btn')==='ok'&&await tags('a')===''&&await on('a',`/だれが 予約しますか/.test(document.querySelector('#am-sheet').textContent)`)&&await tap('a','#am-sheet .nx-pk',A)==='ok'&&await tags('a')==='stock:'+A,await tags('a'));
  check('始める窓：「予約する」は名前の下',await on('a',`amNxStartAsk('face');(()=>{const s=document.querySelector('#am-sheet'),p=s.querySelector('.nx-pks'),b=s.querySelector('.yyk-btn');return !!b&&b.getBoundingClientRect().top>=p.getBoundingClientRect().bottom})()`));

  // --- 前の版とのまざり（b＝4abc806） ---
  await start({},true);await yoyaku('a','stock',A);await yoyaku('a','temp',A);await ev('sorou()');
  const keep=await on('a','JSON.stringify(state.amYoyaku)');
  check('前の版の端末：予約は画面に出ないだけで、エラーなく動く',await on('b',`renderMapView();!!document.querySelector('.nxa-it[data-w=stock]')&&!document.querySelector('.yyk-tag')`));
  await on('b',`${free}amNxGo('face','${B}');1`);await ev('sorou()');
  check('前の版が保存しても、予約は消えない',await on('a','JSON.stringify(state.amYoyaku)')===keep&&/stock/.test(await tags('a')));
  await on('b',`${free}amNxGo('stock','${B}');1`);await ev('sorou()');check('前の版で始めても、新しい版では予約が外れる',!/stock/.test(await tags('a')));
  await now(NOW+5*MIN);await on('b',`${free}amNxEnd(Object.keys(state.amRun).find(k=>state.amRun[k].w==='stock'));1`);await ev('sorou()');
  check('前の版で終わった記録は、2台で同じ・1件だけ',await on('a',`Object.values(state['amLog_2030-01-03']).filter(r=>r.w==='stock').length`)===1&&await on('a',`JSON.stringify([state.areaChecks,state['amLog_2030-01-03'],state.amRun])`)===await on('b',`JSON.stringify([state.areaChecks,state['amLog_2030-01-03'],state.amRun])`));
  // 予約の有る無しで、始める・終わるの記録が変わらない
  const kiroku=async y=>{await start();await on('a','amSave(true);1');if(y)await on('a',`yykPut('stock','${A}');yykPut('temp','${A}');1`);return on('a',`(()=>{const R=Math.random;let s=1;Math.random=()=>(s=s*16807%2147483647)/2147483647;amNxGo('stock','${A}');top.__now+=600000;amNxEnd(Object.keys(state.amRun)[0]);Math.random=R;const o=JSON.parse(JSON.stringify(state));delete o.amYoyaku;delete o._modifiedAt;return JSON.stringify(o)})()`);};
  {const [x,y]=[await kiroku(false),await kiroku(true)];check('始める・終わるの記録は、予約の有る無しで1字も変わらない',x===y&&/"w":"stock"/.test(x),[x.length,y.length]);}

  // --- 見た目：5つの大きさ × 0件・1人3件・4人8件 ---
  const KEN={0:[],3:[['stock',A],['supply',A],['temp',A]],8:[['stock',A],['supply',A],['temp',A],['face',B],['ken',B],['band',C],['toilet',C],['any',D]]};
  for(const n of [0,3,8]){await start({amNx:{on:1,pre:{off:1}}});await on('a',`${J(KEN[n])}.forEach(([w,p])=>yykPut(w,p));amNxGo('hot','${A}');document.querySelector('#am-snack').classList.remove('show');1`);
    for(const [w,h] of [[390,844],[820,1180],[970,1335],[1143,787],[1407,898]]){await size(w,h);
      const f=await on('a',`(()=>{renderMapView();const c=document.querySelector('#nxa-col');c.scrollTop=0;const W=c.getBoundingClientRect(),y=document.querySelector('.yyk-list'),el=[...document.querySelectorAll('.yyk-list *,.yyk-tag')];
        const yoko=document.documentElement.scrollWidth<=innerWidth,sw=c.scrollWidth-c.clientWidth,hami=el.filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.right>W.right+1||r.left<W.left-1)}).length,chi=[...document.querySelectorAll('.yyk-list button')].filter(b=>b.getBoundingClientRect().height<44).length,
        kire=el.filter(e=>getComputedStyle(e).display!=='inline'&&e.scrollWidth>e.clientWidth+1).length;
        const sumi=[...document.querySelectorAll('.yyk-t span')].filter(e=>{const g=document.createRange();g.selectNodeContents(e);const L=[...g.getClientRects()];return L.length>1&&L[L.length-1].width<32}).length;
        const Y=[...document.querySelectorAll('.yyk-list,.yyk-tag')],taka=y?Math.round(y.offsetHeight):0;Y.forEach(e=>e.style.display='none');const nashi=c.scrollWidth-c.clientWidth;Y.forEach(e=>e.style.display='');return {yoko,sw:sw-nashi,hami,chi,kire,sumi,taka,retsu:c.clientHeight}})()`);
      check(`${w}x${h}・予約${n}件：はみ出し・字の切れ・1〜2字だけの行が無い、押す所は44px以上、予約の高さは列の半分まで`,f.yoko&&f.sw<=0&&!f.hami&&!f.chi&&!f.kire&&!f.sumi&&f.taka<=f.retsu/2&&(n>0)===(f.taka>0),f);
      await shot(`e_${n}件_${w}x${h}`);}
    await size(970,1335);}
  await size(390,844);check('せまい画面で2人からは、1人1件。「ほか◯件」で開く',await on('a',`renderMapView();document.querySelectorAll('.yyk-t').length`)===4&&await tap('a','.yyk-m')==='ok'&&await on('a',`document.querySelectorAll('.yyk-t').length`)===6);
  for(const [w,h] of [[390,844],[820,1180],[970,1335],[1143,787],[1407,898]]){await size(w,h);
    for(const [m,x] of [['始める窓',`amNxStartAsk('stock')`],['名前の窓',`yykAsk('week')`],['札の窓',`yykOpen(document.querySelector('.yyk-t').dataset.k)`],['このあとの窓',`amCloseSheet();_amNx.sel='';amNxSel('temp')`]]){await on('a',`amCloseSheet();renderMapView();${free}${x};1`);await sleep(60);
      const f=await on('a',`(()=>{const R=document.querySelector('#am-sheet.show .am-modal')||document.querySelector('.nxa-open');if(!R)return '無い';const r=R.getBoundingClientRect(),b=[...R.querySelectorAll('.yyk-btn,.yyk-off,.yyk-go,.yyk-has,.yyk-who,.yyk-when')];return b.length>0&&r.left>=-1&&r.right<=innerWidth+1&&b.every(e=>{const q=e.getBoundingClientRect();return q.left>=r.left-1&&q.right<=r.right+1&&e.scrollWidth<=e.clientWidth+1&&(e.tagName!=='BUTTON'||q.height>=44)})&&(()=>{const q=b[0].getBoundingClientRect();return q.top>=0&&q.bottom<=innerHeight})()})()`);
      check(`${m}（${w}x${h}）：予約の所が見えて、はみ出さない`,f===true,f);await shot(`m_${m}_${w}x${h}`);}
    await on('a','_amNx.sel="";amCloseSheet();1');}
  // CSS の名前
  const src=fs.readFileSync(path.join(root,'ws/index.html'),'utf8'),old=git('ws/index.html').toString('utf8');
  check('前の版に「yyk」で始まる名前は無い・足した名前は全部「yyk」で始まる',!/yyk/i.test(old)&&[...new Set((src.match(/class="[^"$]*"/g)||[]).flatMap(s=>s.slice(7,-1).split(/\s+/)))].filter(c=>c&&!old.includes(c)&&!c.startsWith('yyk')).length===0);
  check('ws と v2/ws の中身（本体）が同じ',(()=>{const g=s=>s.replace(/\r\n/g,'\n').slice(s.replace(/\r\n/g,'\n').indexOf("'use strict';\n"),-20000);const v=fs.readFileSync(path.join(root,'v2/ws/index.html'),'utf8'),f=s=>{const a=s.indexOf('/* ===== 5.98 作業の予約'),b=s.indexOf('/* 5.97 優先タスク（れんさん');return s.slice(a,b).replace(/\r/g,'')};return f(src)===f(v)&&f(src).length>5000})());
  check('画面の中のエラーは0',!errs.length,errs.slice(0,3));
}catch(e){ng++;console.error('×',e);}
finally{
  if(ws)await Promise.race([cmd('Browser.close',{},null).catch(()=>{}),sleep(3000)]);
  server.close();console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
}})();
