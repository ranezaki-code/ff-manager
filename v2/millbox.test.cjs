// FF③「ミルのデータを読み込む」1回押しの試験（2026-12-29）。データは全部作り物。ネットにはつながない。
// 自動（v2/millauto.test.cjs）を切った店で、ボタンの動きが今までどおりかを見る。
// 本物の Chrome で FF の画面を2店・3台ぶん開き、PC の道具（tools/mill-send.cjs）は作り物の Firestore REST で動かす。
//   node v2/millbox.test.cjs            SHOTS=<フォルダ> を付けると画面も撮る
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process');
const tool=require('../tools/mill-send.cjs');
const root=path.resolve(__dirname,'..'),tmp=path.join(os.tmpdir(),'ff-millbox-test'),profile=path.join(tmp,'chrome'),run0=path.join(tmp,'run-'+Date.now()),dir=path.join(run0,'data'),home=path.join(run0,'home');   // Chrome の場所は使い回す。作り物のファイルは1回ごとに数十KB
fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(profile,{recursive:true});
const harness=`<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><iframe id="fa"></iframe><iframe id="fb"></iframe><iframe id="fc"></iframe>
<style>iframe{width:970px;height:600px;border:0;display:block}iframe.full{position:fixed;inset:0;width:100vw;height:100vh;z-index:9;background:#fff}</style>
<script src="core.js"></script><script src="ffspec.js"></script><script>
const J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms));let cloud=new V2.MemoryCloud(),A,B,C;
const cust=()=>Array.from({length:7},()=>Array.from({length:24},(_,h)=>h>=6&&h<22?40:2));
function data(name){const slots={ah:6,slots:[6,10,14,17]},wk=ws=>({ji:{p1:{teika:60,nebiki:2,haiki:2}},cust:cust(),checks:{},skipped:{},orderChecks:{},soldOuts:{},leftovers:{},weekStart:ws}),cats={},on={};
  for(const c of ['ホットFF','常温FF','中華まん','まちかど厨房'])for(const n of ['','新商品']){cats[c+n]=slots;on[c+n]=true;}
  return {storeName:name,chainName:'',PM:[{id:'p1',name:'見本の商品',category:'ホットFF',cost:70,stdPrice:150,shopPrice:160,disc:15,minCount:1,tags:'',order:1,enabled:true,isNew:false,newDays:0,isInvest:false,timeStart:7,timeEnd:22}],catOn:on,catCfg:cats,
  ji:{p1:{teika:60,nebiki:2,haiki:2}},prevJi:{},cust:cust(),ext:Array.from({length:7},()=>({weather:'晴れ',temp:20,event:'',correction:0})),rules:[],checks:{},skipped:{},orderChecks:{},soldOuts:{},leftovers:{},budget:{millAuto:false,target:0,wasteTarget:0,newProductBudgets:{},investBudgets:{},newProductCounts:{},investCounts:{},investDays:{}},discHist:[],discountSchedule:{},施策:[],gaibu:{},booklets:{},bookletDisplayMonths:[],weekStart:'2026-12-29',weeks:{'2026.12.22':wk('2026-12-22'),'2026.12.29':wk('2026-12-29'),'2027.1.5':wk('2027-01-05')},activeWeek:'2026.12.29'};}
const stores=[{id:'t1',name:'試験の新村',createdAt:1},{id:'t2',name:'試験の大町',createdAt:1}];
async function mk(fid,name,cur,seed){const be=cloud.device(),store=new V2.Store({backend:be,space:'T',device:name,kv:new V2.MemKV(),snapshot:false}),f=document.getElementById(fid);
  await new Promise(r=>{f.onload=r;f.src='ff/index.html?embedded=1&mem=1&wait=1&t='+Math.random()});const win=f.contentWindow;win.alert=m=>{(win.alerts=win.alerts||[]).push(m)};win.confirm=()=>true;
  await win.__v2go(Object.assign({store,stores,current:cur},seed||{}));for(let i=0;i<200&&!win.__v2ready;i++)await sleep(30);win.showTab(2);return {be,store,win,f,ev:s=>win.eval(s)};}
async function setup(){A=await mk('fa','A','t1',{states:{t1:J(data('試験の新村')),t2:J(data('試験の大町'))},setup:{t1:true,t2:true}});await A.store.settle();B=await mk('fb','B','t1');C=await mk('fc','C','t2');return true;}
async function sync(){for(let i=0;i<3;i++){for(const d of [A,B,C])if(d.be.online)await d.store.settle(20000);await sleep(200);}await sleep(500);}
async function press(d){const b=d.win.document.querySelector('[data-mb-go]');b.click();const busy=d.win.document.querySelector('[data-mb-go]').disabled;for(let i=0;i<600&&d.ev('_mbBusy');i++)await sleep(50);return look(d,busy);}
function look(d,busy){const m=d.win.document.querySelector('[data-mb-msg]');return {busy,kind:m&&m.dataset.mbMsg,text:m&&m.textContent.replace(/\\s+/g,' ').trim(),code:(d.win.document.querySelector('[data-mb-code]')||{}).textContent};}
const g=d=>JSON.parse(d.ev('JSON.stringify(_gbCur())'));
// 本物の Firestore の部品と同じく、別の枠で作った物の並びや箱を断る保存先
function strict(){const docs={},snap=id=>({exists:!!docs[id],data:()=>JSON.parse(docs[id])});window.firebase={firestore:{FieldValue:{serverTimestamp:()=>1}}};
  return new V2.FirestoreBackend({collection:()=>({doc:id=>({id,get:async()=>snap(id)})}),runTransaction:async f=>{const w=[];await f({get:async r=>snap(r.id),set:(r,d)=>{if(Object.getPrototypeOf(d)!==Object.prototype)throw Error('Unsupported field value');w.push([r.id,J(d)])}});w.forEach(([k,v])=>docs[k]=v);}},'x');}
</script>`;
const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).slice(1);r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
  try{if(u==='v2/__mill.html')return r.end(harness);const f=path.resolve(root,u);if(!f.startsWith(root+path.sep))throw 0;r.end(fs.readFileSync(f));}catch(_){r.statusCode=404;r.end();}});
let browser,ws,sid,seq=0,ng=0,count=0;const pend=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(JSON.stringify(s?{id,method,params,sessionId:s}:{id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(x.slice(0,90)+' → '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const check=(name,ok,d)=>{count++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(ok?'':'　'+JSON.stringify(d)))};
async function shot(name,w,h,frame='fa'){if(!process.env.SHOTS)return;await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await ev(`document.getElementById('${frame}').className='full';document.getElementById('${frame}').contentWindow.scrollTo(0,0)`);await sleep(400);
  fs.writeFileSync(path.join(process.env.SHOTS,`${name}_${w}x${h}.png`),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));await ev(`document.getElementById('${frame}').className=''`);}

// 作り物のミル
const mill=(start,pct,x)=>({week:{start,end:start},createdAt:'2026-12-28',updatedAt:'2026-12-29',checked:['SECRET-KYAKUSU'],ffKeisan:{x:'SECRET-KYAKUSU'},
  days:Array.from({length:7},(_,i)=>{const date=new Date(Date.parse(start)+i*864e5).toISOString().slice(0,10);return {date,labels:{共通:[],新村:['新村の日'],大町:['大町の日']},weather:{新村:{sky:'晴',hi:5,lo:-5,pop:10},大町:{sky:'雪',hi:1,lo:-9,pop:80}}}}),
  items:[{date:start,store:'新村',short:'新村の行事',detail:'SECRET-KYAKUSU'},{date:start,store:'大町',short:'大町の行事'}],
  ff:[{date:start,store:'新村',cat:'ホットFF',from:0,to:24,pct,reason:'新村の理由'},{date:start,store:'大町',cat:'ホットFF',from:0,to:24,pct:-pct,reason:'大町の理由'}],
  sales:[{id:'s1',store:'新村',cat:'ホットFF',kind:'x',label:'新村のセール',names:[],from:start,to:start}],...x});
const put=(name,j,t)=>{const f=path.join(dir,name);fs.writeFileSync(f,typeof j==='string'?j:JSON.stringify(j));fs.utimesSync(f,new Date(t),new Date(t));};
// 作り物の Firestore REST（中身は画面側の MemoryCloud と同じ物）
let down=false,failAfter=Infinity,sent=[],signups=0,badRefresh=false,logs=[];
const res=(status,body)=>({ok:status<300,status,json:async()=>body});
async function fakeFetch(url,o={}){
  if(down)throw new TypeError('fetch failed');
  if(url.includes(':signUp')){signups++;return res(200,{idToken:'tok',refreshToken:'ref'});}
  if(url.includes('securetoken'))return badRefresh?res(400,{error:{status:'INVALID_ARGUMENT'}}):res(200,{id_token:'tok'});
  if(o.headers.authorization!=='Bearer tok')return res(403,{error:{status:'PERMISSION_DENIED'}});
  if(url.endsWith(':commit')){if(sent.length>=failAfter)throw new TypeError('途中で切れた');const w=JSON.parse(o.body).writes[0],id=w.update.name.split('/').pop(),d=w.update.fields.d.stringValue;sent.push({id,d});await ev(`cloud.docs[${JSON.stringify(id)}]={n:1,d:${JSON.stringify(d)}};1`);return res(200,{});}
  const d=await ev(`(cloud.docs[${JSON.stringify(decodeURIComponent(url.split('/').pop()))}]||{}).d||null`);return d===null?res(404,{}):res(200,{fields:{d:{stringValue:d}}});
}
const NOW=Date.parse('2026-12-29T11:00:00+09:00'),T1=NOW-3600e3,T2=NOW-1800e3;
const run=async(...a)=>{sent=[];logs=[];try{return await tool.main(a,{fetch:fakeFetch,home,now:NOW,log:s=>logs.push(s)});}catch(e){logs.push(e.message);return 'err';}};
const pct=x=>x.val[0]?.['ホットFF']?.[10]||0;

(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const t0=Date.now(),pf=path.join(profile,'DevToolsActivePort');
  browser=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--disable-renderer-backgrounding','--disable-background-timer-throttling','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore',windowsHide:true});
  for(let i=0;i<150&&!(fs.existsSync(pf)&&fs.statSync(pf).mtimeMs>=t0-1000);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/);ws=new WebSocket('ws://127.0.0.1:'+port+ep);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
  ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'},null);sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;await cmd('Page.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:970,height:1335,deviceScaleFactor:1,mobile:false});
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/v2/__mill.html`});for(let i=0;i<100&&!await ev(`typeof setup==='function'`).catch(()=>0);i++)await sleep(100);
  await ev('setup()');
  const press=d=>ev(`press(${d})`),g=d=>ev(`g(${d})`);

  // --- 最初の1回 ---
  await shot('0_押す前',970,1335);
  const [a0,b0,c0]=await ev('Promise.all([press(A),press(B),press(C)])');
  check('最初に押すと「つなぐ番号」が出る（押している間は二重に押せない）',a0.kind==='setup'&&a0.busy&&/^([0-9A-Z]{4}-){3}[0-9A-Z]{4}$/.test(a0.code),a0);
  check('3台・2店が同時に押しても、番号は同じ1つ',a0.code===b0.code&&b0.code===c0.code,[a0.code,b0.code,c0.code]);
  check('つながる前に、数は変わらない',await g('A')===null,await g('A'));
  await shot('1_最初の1回',970,1335);await shot('1_最初の1回',390,844);
  check('番号の違う PC は、つながらない',await run('connect','0000-0000-0000-0000',dir)==='err'&&!fs.existsSync(path.join(home,'config.json')),logs);
  check('本物の Firestore の部品の形でも、鍵と番号を書ける（別の枠の物を断る保存先）',await ev(`(async()=>{const k=A.win.__v2.store;A.win.__v2.store={space:'X',be:strict()};try{return (await press(A)).kind}finally{A.win.__v2.store=k}})()`)==='setup');

  signups=0;   // ここから先は、入り直しの数を数える（番号がちがう時の1回は控えに残さない）
  // --- つないで、1回押す ---
  put('外部要因_2026-12-29週.json',mill('2026-12-29',10),T1-864e5);put('外部要因_2026-12-29週_v2.json',mill('2026-12-29',20),T1);
  put('外部要因_2027-01-05週.json',mill('2027-01-05',40),T1);put('外部要因_2026-12-01週.json',mill('2026-12-01',50),T1);put('外部要因_深掘り_2026-12-29週_v9.json',mill('2026-12-29',90),T1);
  check('いちばん大きい版だけ・終わった週と深掘りは選ばない',tool.newest(dir,NOW).map(v=>v.week+'v'+v.n).join()==='2026-12-29v2,2027-01-05v1',tool.newest(dir,NOW).map(v=>v.week+v.n));
  check('PC がつながって送る（2週ぶん＋見た時刻）',await run('connect',a0.code.toLowerCase(),dir)===0&&sent.length===3,[logs,sent.length]);
  const all=await ev('J(cloud.docs)'),ids=sent.map(s=>s.id);
  check('受け箱の中身は暗号だけ（理由・行事・客数の字が無い）',!sent.some(s=>/理由|行事|セール|SECRET|KYAKUSU/.test(s.d))&&!/SECRET/.test(all)&&!JSON.stringify(tool.slim(mill('2026-12-29',1))).includes('SECRET'));
  check('受け箱の名前から、店の場所は分からない',ids.every(i=>/^[0-9a-f]{64}~/.test(i)),ids);
  check('PC の控えに、合言葉も開ける鍵も無い',Object.keys(JSON.parse(fs.readFileSync(path.join(home,'config.json')))).sort().join()==='code,dir,refresh,sent');
  const a1=await press('A'),ga=await g('A');
  check('1回押すだけで入る・何時の版かが出る',a1.kind==='ok'&&/^12\/29週・12\/29 10:00 の版を入れました。/.test(a1.text)&&pct(ga)===20&&ga.src.n===2&&ga.src.via==='box',[a1,ga.src,pct(ga)]);
  check('もう1店の分は混ざらない（新村）',ga.ev[0].includes('新村の行事')&&!JSON.stringify(ga).includes('大町')&&ga.wx[0].sky==='晴'&&ga.sales.length===1,ga.ev);
  await shot('2_入った',970,1335);await shot('2_入った',1407,898);await shot('2_入った',390,844);
  const c1=await press('C'),gc=await g('C');
  check('大町は大町の分だけ',c1.kind==='ok'&&pct(gc)===-20&&!JSON.stringify(gc).includes('新村')&&gc.sales.length===0,[c1,pct(gc)]);
  await ev('sync()');
  const b1=await press('B');
  check('2台目：もう入っている（同期で届いた版と同じ）',b1.kind==='same'&&/もう新しい物が入っています（12\/29週・12\/29 10:00 の版）/.test(b1.text)&&pct(await g('B'))===20,b1);

  // --- 手で直したマス・同じ日の新しい版 ---
  await ev(`A.ev('gbSel(0,10);gbStep(5)');A.ev('saleToggle(0)');sync()`);
  put('外部要因_2026-12-29週_v3.json',mill('2026-12-29',30),T2);
  check('同じ日（updatedAt が同じ）の新しい版だけを送る',await run()===0&&sent.length===2&&signups===1,[logs,sent.length,signups]);
  const a2=await press('A'),ga2=await g('A');
  check('新しい版が入る・手で直したマスは残る・セールの「使わない」も残る',a2.kind==='ok'&&/手で直した 1マス/.test(a2.text)&&pct(ga2)===25&&ga2.val[0]['ホットFF'][14]===30&&ga2.saleOff.s1===true,[a2,ga2.val,ga2.saleOff]);
  await ev('sync()');check('もう1台にも同じ数',pct(await g('B'))===25);
  await run();check('変わっていない時は、見た時刻だけ書く',sent.length===1&&/~pc$/.test(sent[0].id),sent.map(s=>s.id));
  put('外部要因_2026-12-29週_v3.json',mill('2026-12-29',35),NOW-600e3);await run();const a3=await press('A');
  check('同じ番号のまま直された時も、時刻が新しければ入る',a3.kind==='ok'&&(await g('A')).val[0]['ホットFF'][14]===35,a3);

  // --- 前に戻す ---
  await ev(`A.ev('S.gaibu[S.activeWeek]='+J(${JSON.stringify(ga)})+';saveS();renderGaibuTab()');1`);
  check('前に戻した後に押すと、新しい版がもう一度入る',(await press('A')).kind==='ok'&&(await g('A')).src.n===3);

  // --- ファイルから入れた後 ---
  const file=(n,p)=>ev(`(async()=>{A.win.gaibuReadFile(new A.win.File([${JSON.stringify(JSON.stringify(mill('2026-12-29',p)))}],'外部要因_2026-12-29週_v${n}.json'));await sleep(300);return g(A).src})()`);
  const f5=await file(5,45),a5=await press('A');
  check('控えの道（ファイル）で新しい v5 を入れた後は、受け箱の v3 で戻さない',f5.via==='file'&&f5.n===5&&a5.kind==='same'&&/v5/.test(a5.text)&&(await g('A')).val[0]['ホットFF'][14]===45,[f5,a5]);

  // --- 週ちがい・まだ・週が変わった ---
  await ev(`A.ev('S.weekStart="2027-01-12";S.activeWeek="2027.1.12";renderGaibuTab()');1`);
  const a6=await press('A');check('その週がまだ無い時は「まだ届いていません」＋PC が見た時刻',a6.kind==='wait'&&/1\/12週は、まだ届いていません。/.test(a6.text)&&/12\/29 11:00/.test(a6.text),a6);
  await shot('3_まだ',970,1335);await shot('3_まだ',390,844);
  const mv=await ev(`(async()=>{A.ev('S.weekStart="2027-01-05";S.activeWeek="2027.1.5";renderGaibuTab()');const t=A.be.get;A.be.get=async i=>{const d=await t.call(A.be,i);await sleep(300);return d};const p=press(A);await sleep(350);A.ev('S.weekStart="2026-12-22";S.activeWeek="2026.12.22";renderGaibuTab()');const m=await p;A.be.get=t;return {m,g:A.ev('JSON.stringify([S.gaibu["2026.12.22"],S.gaibu["2027.1.5"]])')}})()`);
  check('待っている間に週を変えたら、どの週にも入れない',!mv.m.kind&&!/理由/.test(mv.g),mv);
  await ev(`A.ev('S.weekStart="2027-01-05";S.activeWeek="2027.1.5";renderGaibuTab()');1`);
  check('次の週を開いて押せば、次の週の分が入る',(await press('A')).kind==='ok'&&pct(await g('A'))===40);
  await ev(`A.ev('S.weekStart="2026-12-29";S.activeWeek="2026.12.29";renderGaibuTab()');1`);

  // --- 切れた・壊れた ---
  put('外部要因_2026-12-29週_v6.json',mill('2026-12-29',60),NOW-300e3);put('外部要因_2027-01-05週_v2.json',mill('2027-01-05',61),NOW-300e3);
  failAfter=1;const cut=await run();failAfter=Infinity;const again=await run();
  check('PC が途中で切れたら、次の回に残りだけ送る',cut==='err'&&again===0&&sent.length===2&&/~w~2027-01-05$/.test(sent[0].id),[cut,again,sent.map(s=>s.id)]);
  const before=JSON.stringify(await g('A'));
  await ev('A.be.setOnline(false);1');const off=await press('A');await ev('A.be.setOnline(true);1');
  check('iPad がつながらない時は、数を変えずに知らせる',off.kind==='bad'&&/ネットにつながらず/.test(off.text)&&JSON.stringify(await g('A'))===before,off);
  await shot('4_つながらない',970,1335);
  const wid=await ev(`Object.keys(cloud.docs).find(k=>/~w~2026-12-29$/.test(k))`),nid=wid.replace('2026-12-29','2027-01-05');
  await ev(`window.keep=cloud.docs[${JSON.stringify(wid)}].d;cloud.docs[${JSON.stringify(wid)}].d=keep.slice(0,-40);1`);const br=await press('A');
  await ev(`cloud.docs[${JSON.stringify(wid)}].d=cloud.docs[${JSON.stringify(nid)}].d;1`);const sw=await press('A');
  check('壊れた中身・別の週の中身にすり替わった時は、数を変えずに知らせる',br.kind==='bad'&&sw.kind==='bad'&&/壊れて/.test(br.text)&&JSON.stringify(await g('A'))===before,[br,sw]);
  await ev(`cloud.docs[${JSON.stringify(wid)}].d=keep;1`);
  put('外部要因_2026-12-29週_v7.json','{"week":{"start":"2026-12-29"',NOW);
  check('書きかけの新しい版は送らず、× で終わる',await run()===1&&sent.length===1&&/v7：読めません/.test(logs.join()),logs);
  const a8=await press('A');check('その時、FF は前の版を入れて「v7 は届いていない」と出す',a8.kind==='ok'&&/v7 は PC で読めなかった/.test(a8.text)&&(await g('A')).src.n===6,a8);
  put('外部要因_2026-12-29週_v7.json',mill('2027-01-05',99),NOW);check('名前と中身の週がちがう版も送らない',await run()===1&&sent.length===1);
  down=true;check('PC がつながらない時は × で終わる',await run()==='err');down=false;
  badRefresh=true;check('入る印が古い時は、入り直して送る',await run()===1&&signups===2,signups);badRefresh=false;
  const pid=wid.replace(/~w~.*/,'~pub');await ev(`window.kp=cloud.docs[${JSON.stringify(pid)}].d;cloud.docs[${JSON.stringify(pid)}].d=kp.slice(0,-8)+'AAAAAAAA';1`);
  put('外部要因_2026-12-29週_v8.json',mill('2026-12-29',80),NOW);check('鍵がすり替えられたら、送らない',await run()==='err'&&sent.length===0&&/合いません/.test(logs.join()),logs);
  await ev(`cloud.docs[${JSON.stringify(pid)}].d=kp;1`);
  // 送る項目をしぼっても、入る中身は丸ごとのファイルと同じ。MILL_REAL=<ファイル> なら本物で比べる（出すのは同じかどうかだけ）
  const real=process.env.MILL_REAL?JSON.parse(fs.readFileSync(process.env.MILL_REAL,'utf8').replace(/^\uFEFF/,'')):mill('2026-12-29',33);
  for(const d of ['A','C'])check('しぼった中身と丸ごとで、入る物が同じ（'+d+(process.env.MILL_REAL?'・本物の版':'')+'）',await ev(`(()=>{const f=j=>{${d}.win.__j=J(j);return ${d}.ev('(()=>{delete S.gaibu[S.activeWeek];const r=gaibuImport(JSON.parse(__j),"file"),x={..._gbCur()};delete x.src;return JSON.stringify([r,x])})()')};const a=f(${JSON.stringify(real)}),b=f(${JSON.stringify(tool.slim(real))});return a===b&&JSON.parse(a)[0].ok&&JSON.parse(a)[0].n>0})()`));
  check('つなぎの無い画面（前のアプリ）では、今までのファイルの窓',await ev(`(()=>{const k=A.win.__v2;let n=0;A.win.showOpenFilePicker=undefined;A.win.document.getElementById('gaibu-file').click=()=>{n++};A.win.__v2=undefined;A.win.gaibuMill();A.win.__v2=k;return n})()`)===1);
  check('知らせの窓（alert）は1回も出ていない',!(await ev('[A,B,C].some(d=>d.win.alerts)')),await ev('[A,B,C].map(d=>d.win.alerts)'));
  const fit=[];for(const w of [390,820,970,1024,1407]){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:900,deviceScaleFactor:1,mobile:false});await ev(`fa.className='full'`);await press('A');fit.push(await ev(`(()=>{const D=A.win.document,r=s=>D.querySelector(s).getBoundingClientRect(),b=r('[data-mb-go]'),f=r('[data-gb-load] button');return b.height>=56&&f.height>=44&&b.right<=innerWidth&&r('[data-gb-load]').right<=innerWidth})()`));}
  check('5つの幅で、ボタンが画面に収まる（56・44px 以上）',fit.every(Boolean),fit);
}catch(e){ng++;console.error('×',e);}
finally{
  if(ws)await Promise.race([cmd('Browser.close',{},null).catch(()=>{}),sleep(3000)]);
  server.close();
  console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
}})();
