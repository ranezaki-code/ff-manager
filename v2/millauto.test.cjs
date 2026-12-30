// FF③ ミルのデータの自動の反映：本物の Chrome で、2店・3台・受け箱・電波なし・壊れたデータ・入力の途中・元に戻す（2026-12-29）。データは全部作り物。ネットにはつながない。
//   node v2/millauto.test.cjs            SHOTS=<フォルダ> を付けると画面も撮る
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process'),tool=require('../tools/mill-send.cjs');
const root=path.resolve(__dirname,'..'),tmp=path.join(os.tmpdir(),'ff-millauto-test'),profile=path.join(tmp,'chrome'),run0=path.join(tmp,'run-'+Date.now()),dir=path.join(run0,'data'),home=path.join(run0,'home');
fs.mkdirSync(dir,{recursive:true});fs.mkdirSync(profile,{recursive:true});
const harness=`<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><iframe id="fa"></iframe><iframe id="fb"></iframe><iframe id="fc"></iframe>
<style>iframe{width:970px;height:600px;border:0;display:block}iframe.full{position:fixed;inset:0;width:100vw;height:100vh;z-index:9;background:#fff}</style>
<script src="core.js"></script><script src="ffspec.js"></script><script>
const J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms));let cloud=new V2.MemoryCloud(),A,B,C,DAY='2026-12-30',HOUR=11;
const cust=()=>Array.from({length:7},()=>Array.from({length:24},(_,h)=>h>=6&&h<22?40:2));
function data(name){const slots={ah:6,slots:[6,10,14,17]},wk=ws=>({ji:{p1:{teika:60,nebiki:2,haiki:2},p2:{teika:90,nebiki:0,haiki:4},p3:{teika:40,nebiki:1,haiki:3}},cust:cust(),checks:{},skipped:{},orderChecks:{},soldOuts:{},leftovers:{},weekStart:ws}),cats={},on={},P=(id,name,c,o)=>({id,name,category:c,cost:70,stdPrice:150,shopPrice:160,disc:15,minCount:1,tags:'',order:o,enabled:true,isNew:false,newDays:0,isInvest:false,timeStart:7,timeEnd:22});
  for(const c of ['ホットFF','常温FF','中華まん','まちかど厨房'])for(const n of ['','新商品']){cats[c+n]=slots;on[c+n]=true;}
  return {storeName:name,chainName:'',PM:[P('p1','見本のからあげ','ホットFF',1),P('p2','見本のコロッケ','ホットFF',2),P('p3','見本の肉まん','中華まん',3)],catOn:on,catCfg:cats,
  ji:wk('').ji,prevJi:{},cust:cust(),ext:Array.from({length:7},()=>({weather:'晴れ',temp:20,event:'',correction:0})),rules:[],checks:{'0_6_p1':true},skipped:{},orderChecks:{},soldOuts:{},leftovers:{},budget:{target:0,wasteTarget:0,newProductBudgets:{},investBudgets:{},newProductCounts:{},investCounts:{},investDays:{}},discHist:[],discountSchedule:{},施策:[],gaibu:{},booklets:{},bookletDisplayMonths:[],weekStart:'2026-12-29',weeks:{'2026.12.15':wk('2026-12-15'),'2026.12.22':wk('2026-12-22'),'2026.12.29':wk('2026-12-29'),'2027.1.5':wk('2027-01-05')},activeWeek:'2026.12.29'};}
const stores=[{id:'t1',name:'試験の新村',createdAt:1},{id:'t2',name:'試験の大町',createdAt:1}];
async function mk(fid,name,cur,seed){const be=cloud.device(),store=new V2.Store({backend:be,space:'T',device:name,kv:new V2.MemKV(),snapshot:false}),f=document.getElementById(fid);
  await new Promise(r=>{f.onload=r;f.src='ff/index.html?embedded=1&mem=1&wait=1&t='+Math.random()});const win=f.contentWindow;win.alert=m=>{(win.alerts=win.alerts||[]).push(m)};win.confirm=()=>true;win._dateTodayOverride=DAY;win._soNowOverride=HOUR;
  await win.__v2go(Object.assign({store,stores,current:cur},seed||{}));for(let i=0;i<200&&!win.__v2ready;i++)await sleep(30);win.showTab(2);return {be,store,win,f,ev:s=>win.eval(s)};}
async function setup(){A=await mk('fa','A','t1',{states:{t1:J(data('試験の新村')),t2:J(data('試験の大町'))},setup:{t1:true,t2:true}});await A.store.settle();B=await mk('fb','B','t1');C=await mk('fc','C','t2');await sync();return true;}
async function sync(){for(let i=0;i<3;i++){for(const d of [A,B,C])if(d.be.online)await d.store.settle(20000);await sleep(150);}await sleep(300);}
async function look(d){const m=await d.win.gbAutoCheck();return m&&m.kind}
async function press(d){d.win.showTab(2);d.win.document.querySelector('[data-mb-go]').click();for(let i=0;i<600&&d.ev('_mbBusy');i++)await sleep(50);const m=d.win.document.querySelector('[data-mb-msg]');return {kind:m&&m.dataset.mbMsg,text:m&&m.textContent.trim(),code:(d.win.document.querySelector('[data-mb-code]')||{}).textContent};}
const g=d=>JSON.parse(d.ev('JSON.stringify(_gbCur())')),stat=d=>{d.win.showTab(2);const e=d.win.document.querySelector('[data-gb-stat]');return e.dataset.gbStat+'／'+e.textContent.trim()};
const nums=d=>JSON.parse(d.ev('JSON.stringify(Object.fromEntries(S.PM.flatMap(p=>[0,1,2,3,4,5,6].flatMap(d=>[6,10,14,17].map(h=>[d+"_"+h+"_"+p.id,getProdCnt(p.id,d,h)])))))'));
const time=(day,h)=>{for(const d of [A,B,C]){d.win._dateTodayOverride=DAY=day;d.win._soNowOverride=HOUR=h;}};
const writes=()=>Object.keys(cloud.docs).filter(k=>/^T~h~ff~t1~g:2026-12-29~/.test(k.replace(/%3A/gi,':').replace(/%7E/gi,'~'))).length;
const slow=(d,ms)=>{const b=d.be,g=Object.getPrototypeOf(b).get,t=Object.getPrototypeOf(b).txn;if(!ms){delete b.get;delete b.txn;return}b.get=async i=>{await sleep(Math.random()*ms);return g.call(b,i)};b.txn=async(i,f)=>{await sleep(Math.random()*ms);return t.call(b,i,f)}};
// 本物の Firestore の部品と同じく、別の枠で作った物の並びや箱を断る保存先
function strict(docs){const snap=id=>({exists:!!docs[id],data:()=>JSON.parse(J(docs[id]))}),bad=d=>d&&typeof d==='object'&&![Object.prototype,Array.prototype].includes(Object.getPrototypeOf(d))||d&&typeof d==='object'&&Object.values(d).some(bad);window.firebase={firestore:{FieldValue:{serverTimestamp:()=>1}}};
  return new V2.FirestoreBackend({collection:()=>({doc:id=>({id,get:async()=>snap(id)})}),runTransaction:async f=>{const w=[];await f({get:async r=>snap(r.id),set:(r,d)=>{if(bad(d))throw Error('Unsupported field value');w.push([r.id,d])}});w.forEach(([k,v])=>docs[k]=v);}},'x');}
</script>`;
let useOld=false;const old=()=>cp.execFileSync('git',['show','26d8c69:v2/ff/index.html'],{cwd:root,maxBuffer:1e8});   // 前の版の FF（手の印を知らない端末）
const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).slice(1);r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
  try{if(u==='v2/__auto.html')return r.end(harness);if(useOld&&u==='v2/ff/index.html')return r.end(old());const f=path.resolve(root,u);if(!f.startsWith(root+path.sep))throw 0;r.end(fs.readFileSync(f));}catch(_){r.statusCode=404;r.end();}});
let browser,ws,sid,seq=0,ng=0,count=0;const pend=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),errs=[];
const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(JSON.stringify(s?{id,method,params,sessionId:s}:{id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error(x.slice(0,120)+' → '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const check=(name,ok,d)=>{count++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(ok?'':'　'+(JSON.stringify(d)||'').slice(0,1500)))};
const SIZES=[[1143,787],[985,1290],[1407,898],[390,844]];
async function shot(name,before,sizes=SIZES){if(!process.env.SHOTS)return;for(const [w,h] of sizes){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await ev(`document.getElementById('fa').className='full';A.win.scrollTo(0,0);${before||''};1`);await sleep(350);fs.writeFileSync(path.join(process.env.SHOTS,`${name}_${w}x${h}.png`),Buffer.from((await cmd('Page.captureScreenshot',{format:'png'})).data,'base64'));}await ev(`document.getElementById('fa').className=''`);}
// 作り物のミル（1日ずつ・時間ごとに％を変えられる）
const add=(d,n)=>new Date(Date.parse(d)+n*864e5).toISOString().slice(0,10);
const mill=(start,pct,x)=>({week:{start,end:start},updatedAt:'2026-12-29',days:Array.from({length:7},(_,i)=>({date:add(start,i),labels:{共通:[],新村:['新村の日'],大町:['大町の日']},weather:{新村:{sky:'晴',hi:5,lo:-5,pop:10},大町:{sky:'雪',hi:1,lo:-9,pop:80}}})),items:[],
  ff:Array.from({length:7},(_,i)=>[{date:add(start,i),store:'新村',cat:'ホットFF',from:0,to:24,pct,reason:'新村の理由<img src=x onerror=alert(1)>'+pct},{date:add(start,i),store:'大町',cat:'ホットFF',from:0,to:24,pct:-pct,reason:'大町の理由'}]).flat(),sales:[],...x});
const put=(v,j,t)=>{const f=path.join(dir,`外部要因_${j.week.start}週${v>1?'_v'+v:''}.json`);fs.writeFileSync(f,JSON.stringify(j));fs.utimesSync(f,new Date(t),new Date(t));};
const res=(status,body)=>({ok:status<300,status,json:async()=>body}),NOW=Date.parse('2026-12-30T11:00:00+09:00');let sent=[];
async function fakeFetch(url,o={}){
  if(url.includes(':signUp'))return res(200,{idToken:'tok',refreshToken:'ref'});if(url.includes('securetoken'))return res(200,{id_token:'tok'});
  if(url.endsWith(':commit')){const w=JSON.parse(o.body).writes[0],id=w.update.name.split('/').pop(),d=w.update.fields.d.stringValue;sent.push(id);await ev(`cloud.docs[${JSON.stringify(id)}]={n:1,d:${JSON.stringify(d)}};1`);return res(200,{});}
  const d=await ev(`(cloud.docs[${JSON.stringify(decodeURIComponent(url.split('/').pop()))}]||{}).d||null`);return d===null?res(404,{}):res(200,{fields:{d:{stringValue:d}}});
}
const send=async(...a)=>{sent=[];const logs=[];try{return await tool.main(a,{fetch:fakeFetch,home,now:NOW,log:s=>logs.push(s)});}catch(e){return e.message}};
let V=1;const next=async(pct,x)=>{V++;const j=mill('2026-12-29',pct,x);j.ff.forEach(f=>{f.reason+='・第'+V+'版'});put(V,j,NOW-864e5+V*60e3);const r=await send();if(r!==0)throw Error('送れない '+r);return V};   // 新しい版を受け箱へ
const J=JSON.stringify,diffKeys=(a,b)=>Object.keys(a).filter(k=>a[k]!==b[k]);

(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const t0=Date.now(),pf=path.join(profile,'DevToolsActivePort');
  browser=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--disable-renderer-backgrounding','--disable-background-timer-throttling','--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore',windowsHide:true});
  for(let i=0;i<150&&!(fs.existsSync(pf)&&fs.statSync(pf).mtimeMs>=t0-1000);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/);ws=new WebSocket('ws://127.0.0.1:'+port+ep);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
  ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(m.method==='Runtime.exceptionThrown')errs.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'},null);sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;await cmd('Page.enable');await cmd('Runtime.enable');await cmd('Emulation.setDeviceMetricsOverride',{width:985,height:1290,deviceScaleFactor:1,mobile:false});
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/v2/__auto.html`});for(let i=0;i<100&&!await ev(`typeof setup==='function'`).catch(()=>0);i++)await sleep(100);
  await ev('setup()');const g=d=>ev(`g(${d})`),nums=d=>ev(`nums(${d})`),look=d=>ev(`look(${d})`),sync=()=>ev('sync()'),pc=(x,d,h,c='ホットFF')=>((x&&x.val[d]||{})[c]||{})[h]||0;

  // --- つなぐ前 ---
  const d0=await ev('J(cloud.docs)'),n0=await nums('A');
  check('PC とつないでいない店：見るだけで、何も書かない・数も変わらない',await look('A')==='off'&&await ev('J(cloud.docs)')===d0&&await g('A')===null&&/^off/.test(await ev('stat(A)')),await ev('stat(A)'));
  const code=(await ev('press(A)')).code;put(1,mill('2026-12-29',10),NOW-864e5);if(await send('connect',code.toLowerCase(),dir)!==0)throw Error('つなげない');

  // --- 自動で入る・2台同時・始まった時間 ---
  await next(40);const w0=await ev('writes()'),k2=await ev('Promise.all([look(A),look(B),look(C)])');await sync();
  const ga=await g('A'),gb=await g('B'),na=await nums('A');
  check('2台が同時に見ても、入れるのは1台・書くのは1回・2台とも同じ版',await ev('writes()')===w0+1&&k2.filter(x=>x==='same').length>=2&&J(ga)===J(gb)&&ga.src.n===2&&ga.src.via==='auto'&&Object.keys(ga.log).length===1,[k2,w0,await ev('writes()'),ga.src]);
  const moved=diffKeys(n0,na),open=k=>{const [d,h]=k.split('_').map(Number);return d>1||(d===1&&h>11)};
  check('変わるのは、まだ始まっていない日と時間だけ（きのう・今日の6時と10時は、％も数もそのまま）',moved.length>5&&moved.every(open)&&!pc(ga,0,17)&&!pc(ga,1,10)&&pc(ga,1,14)===40&&pc(ga,6,6)===40,moved);
  check('もう1店には、その店の分だけ入る',pc(await g('C'),2,10)===-40&&!J(await g('C')).includes('新村'),await g('C'));
  check('2台の作る数が全部同じ',J(na)===J(await nums('B')));
  // --- 画面に出る ---
  await ev(`A.win.showTab(3);1`);const band=await ev(`A.win.document.querySelector('[data-gb-band]').textContent.replace(/\\s+/g,' ')`);
  const mn=ga.log[Object.keys(ga.log)[0]],lg=JSON.parse(mn);
  check('④の上に「入りました・何か所変わったか」が1行出る',band.includes('ミルの新しいデータが入りました')&&band.includes(`${moved.length}か所`),band);
  await shot('1_作成表の上の知らせ','A.win.showTab(3)');
  await ev('A.win.gbAutoOpen();1');const rows=await ev(`[...A.win.document.querySelectorAll('[data-gb-row]')].map(e=>e.textContent.replace(/\\s+/g,' '))`),kk=moved.find(k=>k.endsWith('p1'));
  check('押すと、日・時間・種類・商品の「前の数→新しい数」・理由・入った時刻が見える',rows.length===new Set(moved.map(k=>k.split('_').slice(0,2).join())).size&&rows.some(r=>/\d+\/\d+（.）/.test(r)&&/ホットFF/.test(r)&&r.includes(`見本のからあげ ${n0[kk]}→${na[kk]}`)&&/新村の理由/.test(r)&&/0% → \+40%/.test(r)),rows);
  check('理由の字に命令が入っていても、字として出るだけ',await ev(`!A.win.document.querySelector('#gbAutoModal img')&&A.win.document.getElementById('gbAutoModal').textContent.includes('<img')`));
  await shot('2_変わった所');
  check('窓が開いている間は、新しい版を入れない',(await next(60),await look('A'))==='retry'&&(await g('A')).src.n===2);await ev('A.win.gbAutoClose();1');
  await shot('3_調整のタブ','A.win.showTab(2)');

  // --- 入力の途中 ---
  await ev(`(()=>{A.win.showTab(0);const e=A.win.document.getElementById('ji-input-p1-teika');e.focus();e.value='7';e.dispatchEvent(new A.win.Event('input',{bubbles:true}));window.keepEl=e})()`);
  const ty=[await look('A'),await ev(`A.win.document.getElementById('ji-input-p1-teika')===keepEl&&keepEl.value==='7'&&A.win.document.activeElement===keepEl`)];
  check('数字を打っている途中は、入れない・欄も字も選ばれたまま',ty[0]==='retry'&&ty[1]&&(await g('A')).src.n===2,ty);
  await ev(`(()=>{keepEl.blur();A.win.document.getElementById('ji-input-p2-teika').focus()})()`);const ac=await ev('A.win.document.activeElement.id'),ty2=[await look('A'),await ev(`A.win.document.activeElement.id+A.win.document.getElementById('ji-input-p1-teika').value+A.ev('S.ji.p1.teika')`)];
  check('打ち終わると入る・打った数は残る・選んでいる欄は外れない',ty2[0]==='same'&&(await g('A')).src.n===3&&ty2[1]===ac+'77',[ac,...ty2]);await sync();
  await ev(`A.win.document.activeElement.blur();A.win.document.dispatchEvent(new A.win.Event('pointerdown'));1`);await next(50);check('画面を触った直後（3秒）は待つ',await look('A')==='retry');await sleep(3100);check('　3秒たてば入る',await look('A')==='same'&&(await g('A')).src.n===4);await sync();

  // --- 手で直した物・2台のすれちがい ---
  await ev(`A.win.showTab(2);A.ev("_gbCat='ホットFF';gbSel(3,10);gbStep(5);gbSel(4,10);for(let i=0;i<10;i++)gbStep(-5)");1`);await sync();
  await ev('B.be.setOnline(false);B.win.showTab(2);B.ev("_gbCat=\'ホットFF\';gbSel(5,14);gbStep(-15)");1');   // B は電波の無い所で手で直す
  const idle=()=>ev('A.store.settle(20000)');await next(0,{ff:[]});await look('A');await idle();await sleep(200);await next(30);await look('A');const bo=await look('B');
  check('電波が無い端末は、前のまま使い、③の1行で静かに知らせる',bo==='offline'&&(await g('B')).src.n===4&&/ネットにつながらない/.test(await ev('stat(B)')),await ev('stat(B)'));
  await shot('4_電波が無い',`A.ev("_gbStat={kind:'offline',here:_mbHere(),at:Date.now()}");A.win.showTab(2)`,[[985,1290],[390,844]]);
  await sleep(50);await ev('B.be.setOnline(true);1');await sync();await sync();let xa=await g('A'),xb=await g('B');
  check('手で直した数・手で0にしたマスは、ミルの行が消えてまた来ても残る（2台とも）',[xa,xb].every(x=>pc(x,3,10)===55&&pc(x,4,10)===0&&pc(x,2,10)===30),[pc(xa,3,10),pc(xa,4,10),pc(xa,2,10)]);
  check('電波の無い端末で手で直した数も、つながった後に2台とも残る・版は戻らない',[xa,xb].every(x=>pc(x,5,14)===35&&x.src.n===6)&&J(await nums('A'))===J(await nums('B')),[pc(xa,5,14),pc(xb,5,14),xa.src.n,xb.src.n]);
  check('　その後に見ても、行ったり来たりしない（書く回数が増えない）',await (async()=>{const w=await ev('writes()');for(let i=0;i<3;i++){await ev('Promise.all([look(A),look(B)])');await sync();}return await ev('writes()')-w<=1})());

  // --- 古い版・壊れたデータ ---
  const wid=await ev(`Object.keys(cloud.docs).find(k=>/^[0-9a-f]{64}~w~2026-12-29$/.test(k))`),W=J(wid);await ev(`window.d6=cloud.docs[${W}].d;1`);await next(80);await ev(`window.d7=cloud.docs[${W}].d;1`);await look('B');await sync();
  await ev(`cloud.docs[${W}].d=d6;1`);const bef=J(await g('A'));check('受け箱に古い版が残っていても、新しい版を上書きしない',await look('A')==='same'&&J(await g('A'))===bef);
  await ev(`cloud.docs[${W}].d=d7.slice(0,-60);1`);check('壊れたデータの時は、何も変えずに静かに知らせる',await look('A')==='bad'&&J(await g('A'))===bef&&/壊れていて/.test(await ev('stat(A)')),await ev('stat(A)'));
  await ev(`cloud.docs[${W}].d=d7;1`);check('　直れば、また「いちばん新しい」に戻る',await look('A')==='same'&&/^same/.test(await ev('stat(A)')));

  // --- 元に戻す ---
  await ev(`(()=>{A.ev("S.gaibu[S.activeWeek].undo;1")})()`);const b8=await g('A'),nb=await nums('A');await next(-30);await look('A');await sync();const n8=await nums('A');
  await ev(`A.win.showTab(2);A.win.document.querySelector('[data-gb-undo]').click();1`);await sync();const u=await g('A'),core=x=>J([x.sug,x.val,x.why,x.src]);
  check('「元に戻す」を1回押すと、入る前に戻る（2台とも・確認の窓なし）',core(u)===core(b8)&&J(await nums('A'))===J(nb)&&J(n8)!==J(nb)&&J(await nums('B'))===J(nb)&&core(await g('B'))===core(b8),[u.src,b8.src]);
  check('戻した版は、どちらの端末も自動で入れ直さない',J(await ev('Promise.all([look(A),look(B)])'))===J(['held','held'])&&(await g('B')).src.n===7);
  await shot('5_元に戻した後','A.win.showTab(2)',[[985,1290],[390,844]]);
  await next(70);await look('B');await sync();check('次の新しい版が来たら、また自動で入る',(await g('A')).src.n===9&&pc(await g('A'),2,10)===70&&!(await g('A')).hold);
  await sleep(1500);await ev(`(async()=>{const c=A.store.colls['ff~t1'];await c.restoreBefore('g:2026-12-29',c.recs['g:2026-12-29'].rev)})()`);await sync();const n7=(await g('B')).src.n;await ev(`B.ev("gbSel(6,17);gbStep(5)");1`);await sync();
  check('履歴で前に戻した時も、自動では入れ直さない・ボタンを押せば入る',await look('B')==='held'&&n7===7&&(await g('B')).src.n===7&&(await ev('press(A)')).kind==='ok'&&(await g('A')).src.n===9);await sync();

  // --- 0時をまたぐ・項目の無い古い形 ---
  await ev(`time('2026-12-31',0.2)`);const nm=await nums('A');await next(20);await look('A');await sync();const nm2=await nums('A'),mv=diffKeys(nm,nm2);
  check('0時を過ぎたら、きのうの分は全部そのまま・きょうの6時からは変わる',mv.length>0&&mv.every(k=>+k[0]>=2)&&pc(await g('A'),1,17)!==20&&pc(await g('A'),2,6)===20,mv);
  await next(0,{days:[],items:undefined,ff:[],sales:undefined});check('項目の足りない古い形でも止まらない（ミルの行は消え、手で直した分だけ残る）',await look('A')==='same'&&(await g('A')).src.n===11&&pc(await g('A'),2,10)===0&&pc(await g('A'),3,10)===55);await sync();

  // --- 入／切 ---
  await ev(`A.win.showTab(2);A.win.document.querySelector('[data-gb-auto="0"]').click();1`);await sync();await next(45);
  check('切にすると、その店の全部の端末で自動が止まる（もう1店は入のまま）',await ev('B.win.gbAutoOn()')===false&&await ev('C.win.gbAutoOn()')===true&&await look('A')==null&&await look('B')==null&&(await g('A')).src.n===11,[await ev('B.win.gbAutoOn()')]);
  check('切の時は、今までどおりボタンで入る',(await ev('press(B)')).kind==='ok'&&(await g('B')).src.n===12&&pc(await g('B'),2,10)===45&&(await g('B')).src.via==='box');await sync();await next(25);
  await ev(`A.win.showTab(2);A.win.document.querySelector('[data-gb-auto="1"]').click();1`);for(let i=0;i<40&&(await g('A')).src.n!==13;i++)await sleep(100);check('入に戻すと、すぐに新しい版が入る',(await g('A')).src.n===13);await sync();

  // --- 週を切りかえる ---
  put(1,mill('2027-01-05',15),NOW);await send();await ev(`A.win.switchWeek('2027.1.5');1`);for(let i=0;i<60&&!await g('A');i++)await sleep(100);await sync();const g5=await g('A');
  check('次の週を開くと、その週の分がすぐ入る（全部の日）',g5&&g5.src.week==='2027-01-05'&&pc(g5,0,6)===15,g5&&g5.src);await ev(`A.win.switchWeek('2026.12.29');1`);await sync();

  // --- 10分ごと・隠れている間 ---
  await ev(`window.reads=d=>{let n=0;const b=d.be,g=b.get;b.get=i=>{if(/millbox$/.test(i))n++;return g.call(b,i)};return ()=>n};window.rA=reads(A);Object.defineProperty(A.win.document,'visibilityState',{configurable:true,get:()=>window.vis||'visible'});A.ev('_GB_EVERY=1000;_gbNext=0');1`);
  await next(33);await sleep(6500);check('開いている間は、押さなくても時間が来たら見て入れる',await ev('rA()')>0&&(await g('A')).src.n===14,[await ev('rA()'),(await g('A')).src.n]);await sync();
  await ev(`window.vis='hidden';1`);await sleep(300);const r1=await ev('rA()');await next(34);await sleep(6500);check('画面が隠れている間は見ない',await ev('rA()')===r1&&(await g('A')).src.n===14);
  await ev(`A.ev('_GB_EVERY=600000;_gbSeenAt=0;_gbNext=Date.now()+600000');window.vis='visible';A.win.document.dispatchEvent(new A.win.Event('visibilitychange'));1`);await sleep(1500);check('画面に戻った時に見る',(await g('A')).src.n===15,(await g('A')).src);await sync();
  await ev(`document.getElementById('fa').style.display='none';A.ev('_GB_EVERY=1000;_gbNext=0');1`);const r2=await ev('rA()');await sleep(6000);const r3=await ev('rA()');await ev(`document.getElementById('fa').style.display='';A.ev('_gbNext=0');1`);await sleep(6000);
  check('入口でほかの画面を見ている間も見ない・戻れば見る',r3===r2&&await ev('rA()')>r3,[r2,r3,await ev('rA()')]);await ev(`A.ev('_GB_EVERY=600000');1`);
  await ev(`delete A.be.get;1`);

  // --- 遅れて届いた物・本物の保存先の形 ---
  await next(36);await ev(`window.rel=null;A.be.get=function(i){return new Promise(r=>{(window.q=window.q||[]).push(()=>r(Object.getPrototypeOf(A.be).get.call(A.be,i)))})};window.slowP=look(A);1`);
  await sleep(25600);const late=await ev('slowP');await ev('q.forEach(f=>f());delete A.be.get;1');await sleep(800);check('25秒で受け取れない時は前のまま・後から遅れて届いても入れない',late==='offline'&&(await g('A')).src.n===15,late);
  await look('A');await sync();check('　次に見た時に入る',(await g('A')).src.n===16);
  check('本物の Firestore の部品の形でも、確かめの印を書ける',await ev(`(async()=>{const docs=JSON.parse(J(cloud.docs)),be=strict(docs),n=Object.keys(docs).length;Object.keys(docs).filter(k=>/millauto/.test(k)).forEach(k=>delete docs[k]);A.win.__be=be;const r=await A.ev("_gbClaim({be:window.__be},{n:99,t:1,sha:'z'},false)");return !!(r&&r.done)&&Object.keys(docs).some(k=>/millauto~t1/.test(k)&&/"n":99/.test(docs[k].d))})()`));

  // --- 遅い通信・でたらめな順 ---
  await ev('slow(A,400);slow(B,400);1');let bad=[];const pcts={15:34,16:36};   // 15＝最初に「元に戻す」が来た時に戻る版
  for(let round=0;round<4;round++){const want={};
    for(let i=0;i<14;i++){const x=Math.random(),d=Math.random()<.5?'A':'B';
      if(x<.3){const p=[10,20,30,40,55,-20,-35][Math.random()*7|0];pcts[await next(p)]=p;}
      else if(x<.65)await ev(`${d}.ev('void gbAutoCheck()');1`);
      else if(x<.85){const c=d==='A'?[3,14]:[5,17],v=await ev(`(()=>{${d}.win.showTab(2);${d}.ev("_gbCat='ホットFF';gbSel(${c});gbStep(${Math.random()<.5?5:-5})");const x=o=>((o[${c[0]}]||{})['ホットFF']||{})[${c[1]}]||0,w=g(${d});return x(w.val)===x(w.sug)?null:x(w.val)})()`);if(v===null)delete want[c];else want[c]=v;}   // ミルと同じ数に戻したマスは「手で直した」ではない
      else if(x<.93)await ev(`${d}.win.gbAutoUndo();1`);else await ev(`${d}.be.setOnline(false);1`),await sleep(200),await ev(`${d}.be.setOnline(true);1`);
      await sleep(Math.random()*350);}
    await sync();for(let i=0;i<6;i++){await ev('Promise.all([look(A),look(B)])');await sync();}
    const a=await g('A'),b=await g('B'),w=await ev('writes()');await ev('Promise.all([look(A),look(B)])');await sync();
    const n=a.src?a.src.n:0,held=a.hold&&a.hold.n,mixed=[2,3,4,5,6].flatMap(d=>[6,10,14,17].filter(h=>((a.sug[d]||{})['ホットFF']||{})[h]!==(pcts[n]||undefined)).map(h=>[d,h]));
    if(J(a)!==J(b)||J(await nums('A'))!==J(await nums('B'))||(n!==V&&held!==V)||mixed.length||Object.entries(want).some(([c,v])=>pc(a,...c.split(','))!==v)||await ev('writes()')!==w)bad.push({round,n,V,held,mixed,want,got:Object.keys(want).map(c=>pc(a,...c.split(','))),same:J(a)===J(b),pct:pcts[n]});}
  check('2台・遅い通信・でたらめな順（新しい版・見る・手で直す・元に戻す・電波が切れる）4回：最後は2台同じ・版が混ざらない・手の数が残る・書き続けない',!bad.length,bad);
  await ev('slow(A,0);slow(B,0);1');

  // --- 手で続けて直している間に、もう1台で自動の反映・元に戻すが動く（順番を決めて、毎回同じに起こす。2026-12-30） ---
  await ev(`window.tap=(d,c,x)=>{d.win.showTab(2);d.ev("_gbCat='ホットFF';gbSel("+c+");gbStep("+x+")");const o=(g(d).val[c[0]]||{})['ホットFF']||{};return o[c[1]]||0};
    window.back=d=>{d.win.showTab(2);d.win.gbAutoUndo()};window.cut=(d,on)=>d.be.setOnline(on);window.fin=async()=>{cut(A,true);cut(B,true);for(let i=0;i<3;i++)await sync();return [g(A),g(B)].map(x=>((x.val[tc[0]]||{})['ホットFF']||{})[tc[1]]||0)};1`);
  const lap=[];for(const [name,cell,run] of [
    ['続けて2回直す間に、もう1台が「元に戻す」',[4,14],`cut(B,false);tap(A,tc,5);await A.store.settle();await sleep(20);back(B);cut(A,false);await sleep(20);window.tv=tap(A,tc,5);cut(B,true);await B.store.settle();cut(B,false);await sleep(300);cut(A,true);await A.store.settle();`],
    ['直した後に、2台とも「元に戻す」',[6,14],`cut(B,false);window.tv=tap(A,tc,5);back(A);await A.store.settle();await sleep(20);back(B);`],
    ['続けて2回直す間に、もう1台がミルの新しい版を入れる',[6,10],`cut(A,false);tap(A,tc,5);await sleep(20);await look(B);await B.store.settle();cut(A,true);await A.store.settle();cut(A,false);window.tv=tap(A,tc,5);await sleep(400);await B.store.settle();await sleep(400);await B.store.settle();`]]){
    await next(25);await look('A');await sync();await next(40);await look('A');await sync();if(name.includes('新しい版'))await next(-20);
    await ev(`(async()=>{window.tc=${J(cell)};${run}return 1})()`);const want=await ev('tv'),got=await ev('fin()');if(got.some(x=>x!==want)||J(await g('A'))!==J(await g('B')))lap.push([name,{want,got}]);}
  check('手で続けて直している間に、もう1台で「元に戻す」や新しい版が入っても、人が最後に入れた値が2台とも残る（3つの順番）',!lap.length,lap);
  await next(35);await look('A');await sync();await next(-15);await look('A');await sync();   // 下の「作成表の知らせ」は、作る数が変わった版の後で見る（でたらめな順の最後が「数は同じ」だと、知らせは出ない）

  // --- 画面の大きさ ---
  const fit=[];for(const [w,h] of [...SIZES,[320,700]]){await cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await ev(`fa.className='full';A.win.showTab(2);1`);await sleep(100);
    fit.push(await ev(`(()=>{const D=A.win.document,ok=s=>[...D.querySelectorAll(s)].every(e=>{const r=e.getBoundingClientRect();return r.height>=44&&r.left>=0&&r.right<=innerWidth});const a=D.querySelectorAll('[data-gb-autobox] button').length>=2&&ok('[data-gb-autobox] button');A.win.gbAutoOpen();const m=ok('#gbAutoModal button')&&(b=>b.top>=0&&b.bottom<=innerHeight)(D.querySelector('#gbAutoModal>div').getBoundingClientRect());A.win.gbAutoClose();return a&&m&&D.documentElement.scrollWidth<=innerWidth+1})()`));}
  check('5つの幅で、ボタンが 44px 以上・画面からはみ出さない・窓が画面に収まる',fit.every(Boolean),fit);
  for(const l of ['en','ne']){await ev(`A.ev("LANG='${l}';applyI18nStatic()");A.win.showTab(3);1`);check(`作成表の知らせと窓が ${l} でも出る（日本語の字が残らない）`,await ev(`(()=>{A.win.gbAutoOpen();const D=A.win.document,b=D.querySelector('[data-gb-band]'),x=(b?b.textContent:'')+[...D.querySelectorAll('#gbAutoModal button')].map(e=>e.textContent).join('');A.win.gbAutoClose();return x.length>10&&!/[ぁ-んァ-ヶ]/.test(x)?'':x})()`)==='',await ev(`[A.win.document.querySelector('#gb-band').textContent,A.ev('LANG'),A.ev('currentTab')].join('|')`));if(l==='ne')await shot('6_ネパール語',`A.win.showTab(3)`,[[985,1290]]);}
  await ev(`A.ev("LANG='ja';applyI18nStatic()");1`);
  // --- 端末の時計のずれ（2026-12-30） ---
  await ev(`time('2026-12-31',11);fa.className='';1`);await next(22);await look('A');await sync();const s0=(await g('A')).src.n;await next(48);const cl0=await ev('J(Object.entries(cloud.docs).filter(([k])=>/millauto/.test(k)))'),wc=await ev('writes()');
  await ev(`A.win.eval('window.__dn=Date.now;Date.now=()=>__dn()-864e5');1`);const ck=await look('A'),t3=await ev('stat(A)');await ev('A.win.showTab(3);1');const t4=await ev(`(A.win.document.querySelector('[data-gb-band="clock"]')||{}).textContent||''`);
  check('日付が1日おくれた端末は、自動で入れない・店のデータも「入れている途中」の印も書かない・③と④で知らせる',ck==='clock'&&(await g('A')).src.n===s0&&await ev('writes()')===wc&&await ev('J(Object.entries(cloud.docs).filter(([k])=>/millauto/.test(k)))')===cl0&&/時計が合っていません/.test(t3)&&/時計が合っていません/.test(t4),[ck,t3,t4]);
  await shot('7_時計がずれた端末','A.win.showTab(3)');await shot('7b_時計がずれた端末の調整','A.win.showTab(2)',[[985,1290],[390,844]]);await ev(`A.win.eval('Date.now=()=>__dn()+18e5');1`);const ck2=await look('A');await ev(`A.win.eval('Date.now=()=>__dn()-12e4');1`);const ck3=await look('A');await ev(`A.win.eval('Date.now=__dn');1`);await sync();
  check('　30分進んだ端末も入れない・2分のずれなら入る・④の知らせは消える',ck2==='clock'&&ck3==='same'&&(await g('A')).src.n===s0+1&&await ev(`A.win.showTab(3),!A.win.document.querySelector('[data-gb-band="clock"]')`),[ck2,ck3,(await g('A')).src.n,s0]);
  // --- 元に戻す：入った後に始まった時間は戻せない。数とわけを出す ---
  const h0=await nums('A');await next(-45);await look('A');await sync();const h1=await nums('A');await ev(`time('2026-12-31',15);1`);await ev('A.win.gbAutoUndo();1');await sync();const h2=await nums('A'),dh=diffKeys(h0,h2);await ev('A.win.gbAutoOpen();1');const nbt=await ev(`(A.win.document.querySelector('[data-gb-nblist]')||{}).textContent||''`);await ev('A.win.gbAutoClose();1');
  check('入った後に始まった14時は、数を変えない・まだの日は入る前と同じ・戻せなかった数とわけが、③と④と窓に出る',dh.length>0&&dh.every(k=>/^2_/.test(k)&&h2[k]===h1[k])&&dh.some(k=>/^2_14_/.test(k))&&nbt.includes(`戻せなかった商品 ${dh.length}か所`)&&/もう始まった時間/.test(nbt)&&dh.every(k=>nbt.includes(`入る前 ${h0[k]} → いま ${h2[k]}`))&&(await ev('stat(A),A.win.document.querySelector("[data-gb-nb]").textContent')).includes(dh.length+'か所')&&(await ev('A.win.showTab(3),A.win.document.querySelector("[data-gb-band]").textContent')).includes('戻せなかった商品'),[dh.map(k=>[k,h0[k],h1[k],h2[k]]),nbt]);
  await shot('8_戻せなかった所の窓','A.win.showTab(3);A.win.gbAutoOpen()');await ev('A.win.gbAutoClose();1');await shot('8b_戻せなかった所の知らせ','A.win.showTab(3)');await shot('8c_戻せなかった所の調整','A.win.showTab(2)',[[985,1290],[390,844]]);
  // --- 前の版の端末が混ざった時 ---
  useOld=true;await ev(`(async()=>{B=await mk('fb','B','t1');await sync();return 1})()`);useOld=false;const hand=(D,d,h,x)=>ev(`(()=>{${D}.win.showTab(2);${D}.ev("_gbCat='ホットFF';gbSel(${d},${h});gbStep(${x})");1})()`),pv=async(d,h)=>[pc(await g('A'),d,h),pc(await g('B'),d,h)];
  await hand('A',5,14,5);await sync();const v5=(await pv(5,14))[1];await hand('B',5,14,20);await hand('B',4,17,-15);await sync();const m1=[await pv(5,14),await pv(4,17)];await ev(`A.ev('saveS()');1`);await sync();await next(18);await look('A');await sync();const m2=[await pv(5,14),await pv(4,17)],wm=await ev('writes()');for(let i=0;i<3;i++){await look('A');await sync();}
  check('新しい版で直した事のあるマスを、前の版の端末で直し直すと、その値が残る（ほかの保存・次の版の後も）・書き続けない',m1[0].every(x=>x===v5+20)&&J(m1)===J(m2)&&J(await g('A'))===J(await g('B'))&&await ev('writes()')===wm,[v5,m1,m2]);
  useOld=true;await ev(`(async()=>{A=await mk('fa','A','t1');await sync();return 1})()`);useOld=false;await hand('A',5,14,-10);await sync();const back=pc(await g('A'),5,14);await ev(`(async()=>{A=await mk('fa','A','t1');await sync();return 1})()`);await sync();
  check('前の版に戻している間に直した値が、また新しい版にした後も残る',back===v5+10&&(await pv(5,14)).every(x=>x===back),[back,await pv(5,14)]);
  check('知らせの窓（alert）は1回も出ていない・画面の中の失敗も無い',!(await ev('[A,B,C].some(d=>d.win.alerts)'))&&!errs.length,errs);
}catch(e){ng++;console.error('×',e);}
finally{
  if(ws)await Promise.race([cmd('Browser.close',{},null).catch(()=>{}),sleep(3000)]);server.close();console.log(`${count-ng}/${count} ○`);process.exit(ng?1:0);
}})();
