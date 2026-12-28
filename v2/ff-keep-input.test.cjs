// FF管理①実績入力：欄の字と保存の数が食いちがったまま残らない事の試験（2026-12-28。数と商品は作り物）。
// 本物の Chrome で、本物のキー操作と、通信の無い2台（V2.MemoryCloud）を使う。データは全部作り物。
//   node v2/ff-keep-input.test.cjs                いまのファイル
//   node v2/ff-keep-input.test.cjs --base e8eca6f 直す前の版で同じ道すじを流す（× が出るのが正しい）
//   node v2/ff-keep-input.test.cjs --core <dir>   案の core.js と ffspec.js を試す（【core】の行が ○ になるか）
// 【core】の行は、core.js と ffspec.js（mergeBase）の直しで ○ になる。--base で前の版を流す時だけ、合否に数えず「待ち」と出す。
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),arg=k=>{const i=process.argv.indexOf(k);return i>0?process.argv[i+1]:null};
const base=arg('--base'),coreAlt=arg('--core');
const profile=path.join(os.tmpdir(),'ff-keep-input-profile');fs.mkdirSync(profile,{recursive:true});   // 使い回す（ためない）
const harness=`<!DOCTYPE html><meta charset="utf-8"><body style="margin:0"><button id="out" style="height:30px">外側のタブ</button><div><iframe id="fa" style="width:1000px;height:620px;border:0"></iframe></div><iframe id="fb" style="width:1000px;height:300px;border:0"></iframe>
<script src="core.js"></script><script src="ffspec.js"></script><script>
const J=JSON.stringify,sleep=ms=>new Promise(r=>setTimeout(r,ms));let cloud,A,B;
const P=(id,name,x)=>Object.assign({id,name,category:'ホットFF',cost:69.56,stdPrice:148,shopPrice:160,disc:15,minCount:1,tags:'',order:+id.slice(1),enabled:true,isNew:false,newDays:0,isInvest:false,timeStart:7,timeEnd:22},x||{});
const cust=()=>Array.from({length:7},(_,d)=>Array.from({length:24},(_,h)=>h>=6&&h<22?30+d+h:2));
function data(ji){const wk=(ws,j)=>({ji:j,cust:cust(),checks:{},skipped:{},orderChecks:{},soldOuts:{},leftovers:{},weekStart:ws}),slots={ah:6,slots:[6,10,14,17]},
  weeks={'2026.12.15':wk('2026-12-15',{p2:{teika:13,nebiki:0,haiki:4}}),'2026.12.22':wk('2026-12-22',ji)};
  return {storeName:'試験の店',chainName:'',PM:[P('p1','商品1',{enabled:false}),P('p2','商品2'),P('p3','商品3')],catOn:{'ホットFF':true,'常温FF':true},catCfg:{'ホットFF':slots,'ホットFF新商品':slots,'常温FF':slots,'常温FF新商品':slots,'中華まん':slots,'中華まん新商品':slots,'まちかど厨房':slots,'まちかど厨房新商品':slots},
  ji:JSON.parse(J(ji)),prevJi:{},cust:cust(),ext:Array.from({length:7},()=>({weather:'晴れ',temp:20,event:'',correction:0})),rules:[],checks:{},skipped:{},orderChecks:{},soldOuts:{},leftovers:{},budget:{target:0,wasteTarget:0,newProductBudgets:{},investBudgets:{},newProductCounts:{},investCounts:{},investDays:{}},discHist:[],discountSchedule:{},施策:[],gaibu:{},booklets:{},bookletDisplayMonths:[],weekStart:'2026-12-22',weeks,activeWeek:'2026.12.22'};}
const slow=(be,ms)=>{const g=be.get.bind(be),t=be.txn.bind(be);be.get=async id=>{await sleep(ms());return g(id)};be.txn=async(i,f)=>{await sleep(ms());const r=await t(i,f);await sleep(ms());return r};};
async function setup(ji,ms){sessionStorage.clear();cloud=new V2.MemoryCloud();const mk=async(fid,name,seed)=>{const be=cloud.device();if(ms)slow(be,ms);const store=new V2.Store({backend:be,space:'T',device:name,kv:new V2.MemKV(),snapshot:false}),f=document.getElementById(fid);
  await new Promise(r=>{f.onload=r;f.src='ff/index.html?embedded=1&mem=1&wait=1&t='+Date.now()});const win=f.contentWindow;win.alert=()=>{};win.confirm=()=>true;await win.__v2go(Object.assign({store,stores:[{id:'t1',name:'試験の店',createdAt:1}],current:'t1'},seed||{}));for(let i=0;i<200&&!win.__v2ready;i++)await sleep(30);win.showTab(0);return {be,store,win,f,ev:s=>win.eval(s)};};
  A=await mk('fa','A',{states:{t1:J(data(ji))},setup:{t1:true}});B=await mk('fb','B');await sync();return true;}
async function sync(){for(let i=0;i<4;i++){for(const d of [A,B])if(d.be.online)await d.store.settle(20000);await sleep(200);}await sleep(400);}
const ji=(d,p)=>{const x=d.ev('S.ji['+J(p)+']')||{};return [x.teika||0,x.nebiki||0,x.haiki||0].join('/')};
const box=(d,p)=>['teika','nebiki','haiki'].map(k=>{const e=d.win.document.getElementById('ji-input-'+p+'-'+k);return e?e.value:'?'}).join('/');
const pos=(p,k)=>{const e=A.win.document.getElementById(k?'ji-input-'+p+'-'+k:p);e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),o=A.f.getBoundingClientRect();return {x:o.x+r.x+r.width/2,y:o.y+r.y+r.height/2}};
const both=p=>({A:ji(A,p),Abox:box(A,p),B:ji(B,p),Bbox:box(B,p)});
const redraw=()=>{const no=e=>e.stopImmediatePropagation();for(const n of ['change','blur','focusout'])A.win.addEventListener(n,no,true);A.win.document.getElementById('jisseki-table').innerHTML='';for(const n of ['change','blur','focusout'])A.win.removeEventListener(n,no,true);A.ev('renderJissekiTable()')};   // 欄ごと作り直す。Safari の形＝消える欄から change も focusout も出ない（Chrome は出るので、その場で保存される）
const toast=()=>{const e=A.win.document.getElementById('ff-toast');return e?e.textContent:''};
</script>`;
// 本物の入口 v2/index.html を、作り物の保存先・作り物の2店で開くための足し書き（本物の保存先にはつながらない）
let entry=false;const ENTRY=";V2.connect=async()=>new V2.Store({backend:new V2.MemoryCloud().device(),space:'T',device:'x',kv:new V2.MemKV(),snapshot:false});try{localStorage.setItem('v2_pass','TSUKURIMONO');localStorage.setItem('global_stores','[{\"id\":\"t1\",\"name\":\"店1\"},{\"id\":\"t2\",\"name\":\"店2\"}]');}catch(e){}";
const DATA=/const P=[\s\S]*?activeWeek:'2026\.12\.22'\};\}/.exec(harness)[0];
const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).slice(1);r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Cache-Control','no-store');r.setHeader('Content-Type',u.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');
  try{if(u==='v2/__keep.html')return r.end(harness);if(entry&&u==='v2/core.js')return r.end((base?cp.execFileSync('git',['show',base+':'+u],{cwd:root,maxBuffer:1e8,encoding:'utf8'}):fs.readFileSync(path.join(root,u),'utf8'))+ENTRY);if(coreAlt&&/^v2\/(core|ffspec)\.js$/.test(u))return r.end(fs.readFileSync(path.join(coreAlt,path.basename(u))));if(base)return r.end(cp.execFileSync('git',['show',base+':'+u],{cwd:root,maxBuffer:1e8,stdio:['ignore','pipe','ignore']}));const f=path.resolve(root,u);if(!f.startsWith(root+path.sep))throw 0;r.end(fs.readFileSync(f));}catch(_){r.statusCode=404;r.end();}});
let browser,ws,sid,seq=0;const pend=new Map(),sleep=ms=>new Promise(r=>setTimeout(r,ms)),rows=[];
const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(JSON.stringify(s?{id,method,params,sessionId:s}:{id,method,params}))});
const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(x.slice(0,90)+' → '+(r.exceptionDetails.exception?.description||r.exceptionDetails.text));return r.result.value};
const click=async(p,k)=>{const o=typeof p==='object'?p:await ev(`pos(${JSON.stringify(p)},${JSON.stringify(k||'')})`);for(const type of ['mousePressed','mouseReleased'])await cmd('Input.dispatchMouseEvent',{type,x:o.x,y:o.y,button:'left',clickCount:1});await sleep(60)};
const type=async s=>{for(const c of s){await cmd('Input.dispatchKeyEvent',{type:'keyDown',text:c,key:c});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:c});}await sleep(30)};
const enter=async()=>{await cmd('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'Enter',windowsVirtualKeyCode:13});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',windowsVirtualKeyCode:13});await sleep(120)};
const blur=()=>click('jisseki-summary');
function check(name,ok,detail){const wait=/^【core】/.test(name)&&!!base;rows.push({name,ok:!!ok,wait});console.log((ok?'○ ':wait?'待ち ':'× ')+name+'　'+JSON.stringify(detail))}
const typedBox=id=>ev(`(()=>{const e=A.win.document.getElementById(${JSON.stringify(id)});e.value=e.value})()`);   // 一度打った事のある欄と同じ状態（HTML の value を変えても字が変わらない）
const Z='{p2:{teika:0,nebiki:0,haiki:0}}',T13='{p2:{teika:13,nebiki:0,haiki:0}}';
(async()=>{try{
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const t0=Date.now(),pf=path.join(profile,'DevToolsActivePort');
  browser=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1','--window-size=1100,1000','about:blank'],{stdio:'ignore'});
  for(let i=0;i<150&&!(fs.existsSync(pf)&&fs.statSync(pf).mtimeMs>=t0-50);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/);ws=new WebSocket('ws://127.0.0.1:'+port+ep);await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b});
  ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result)}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'});sid=(await cmd('Target.attachToTarget',{targetId,flatten:true})).sessionId;
  await cmd('Emulation.setDeviceMetricsOverride',{width:1100,height:1000,deviceScaleFactor:1,mobile:false});await cmd('Page.enable');
  const fresh=async(ji,ms)=>{await cmd('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/v2/__keep.html?'+(++seq)});await sleep(150);for(let i=0;i<100;i++){try{if(await ev('typeof setup==="function"&&document.readyState==="complete"'))break}catch(_){}await sleep(100)}await ev(`setup(${ji},${ms||'null'})`)};
  const st=p=>ev(`both(${JSON.stringify(p||'p2')})`),eq=(r,v,b)=>r.A===v&&r.Abox===v&&(b===false||r.B===v&&r.Bbox===v);
  let r;

  await fresh('{}');await click('p2','teika');await type('13');await enter();await enter();await type('21');await blur();await ev('sync()');r=await st();
  check('1台だけで 13→Enter→Enter→21：13/0/21 が残る',eq(r,'13/0/21'),r);

  await fresh('{}','()=>300+Math.random()*900');await click('p2','teika');await type('13');await enter();await sleep(400);await enter();await type('21');await blur();await ev('sync()');r=await st();
  check('1台・遅い通信で 13 の送り中に 21 を入れる：13/0/21 が残る',eq(r,'13/0/21'),r);

  await fresh(Z);await ev('A.be.setOnline(false);B.be.setOnline(false)');await click('p2','teika');await type('13');await enter();await sleep(30);await ev('B.win.setJi("p2","haiki",21);A.be.setOnline(true);B.be.setOnline(true);sync()');await blur();r=await st();
  check('2台が別の欄（行は前からある）：両方残る',eq(r,'13/0/21'),r);

  // 行がまだ無い商品（新しい週の最初の入力）
  await fresh('{}');await ev('A.be.setOnline(false);B.be.setOnline(false)');await click('p2','teika');await type('13');await enter();await sleep(30);await ev('B.win.setJi("p2","haiki",21);A.be.setOnline(true)');await ev('A.store.settle()');await ev('B.be.setOnline(true);sync()');await blur();r=await st();
  check('【core】2台が別の欄（行が両方とも初めて）：両方残る',eq(r,'13/0/21'),r);

  await fresh('{}');await ev('A.be.setOnline(false);B.be.setOnline(false)');await click('p2','teika');await type('13');await blur();await click('p2','teika');await ev('B.win.setJi("p2","haiki",21);A.be.setOnline(true)');await ev('A.store.settle()');await ev('B.be.setOnline(true);sync()');await blur();r=await st();
  check('上と同じで、13 の欄をもう一度押していた時：欄の字と保存が同じ',r.A===r.Abox,{...r,作成数:await ev('A.win.document.getElementById("ji-made-p2").textContent'),注:await ev('A.win.document.getElementById("ji-note-p2").textContent')});

  await fresh(T13);await typedBox('ji-input-p2-teika');await click('p2','teika');await ev('B.win.setJi("p2","teika",0);B.win.setJi("p2","haiki",21);sync()');await blur();r=await st();const tt=await ev('toast()');
  check('13 の欄を押している間に、ほかの端末が 0 と 21 にした：欄を離れたら欄も同じ',eq(r,'0/0/21'),r);
  check('　その時に、数が変わった知らせが出る',/13/.test(tt),tt);

  await fresh(T13);await typedBox('ji-input-p2-teika');await click('p2','teika');await click({x:30,y:15});await ev('B.win.setJi("p2","teika",0);B.win.setJi("p2","haiki",21);sync()');r=await st();
  check('欄を押したまま外側のタブを押した後に、ほかの端末が変えた：欄も同じ',eq(r,'0/0/21'),{...r,active:await ev('A.win.document.activeElement.id')});

  await fresh('{}');await click('p2','teika');await type('13');await ev('B.ev("S.PM[0].enabled=true;saveS()");sync()');const mid=await st();await blur();await ev('sync()');r=await st();
  check('13 を打っている途中に、上に商品が増えた：13 が保存される',eq(r,'13/0/0'),{途中:mid,離れた後:r});

  await fresh('{}');await click('p2','teika');await type('13');await ev('B.win.setJi("p2","haiki",21);sync()');await blur();await ev('sync()');r=await st();
  check('13 を打っている途中に、ほかの端末の廃棄 21 が届いた：両方残る',eq(r,'13/0/21'),r);

  // iPad では、ボタンを押しても入力欄が選ばれたまま（Safari の動き）。切りかえを直接よんで同じ形にする
  await fresh('{}');await ev('A.win.switchWeek("2026.12.15")');await typedBox('ji-input-p2-teika');await click('p2','teika');await ev('A.win.switchWeek("2026.12.22")');const r1=await st();await blur();r=await st();
  check('前の週の 13 の欄を押したまま週を切りかえた：今の週の欄は 0',eq(r1,'0/0/0')&&eq(r,'0/0/0'),{切りかえた直後:r1,離れた後:r});
  await click('p2','haiki');await type('21');await blur();await ev('sync()');r=await st();
  check('　続けて廃棄 21 を入れた（写真と同じ形が1台だけでできる道）：欄の字と保存が同じ',eq(r,'0/0/21'),{...r,作成数:await ev('A.win.document.getElementById("ji-made-p2").textContent'),注:await ev('A.win.document.getElementById("ji-note-p2").textContent')});
  await click('p2','teika');await type('13');await blur();await ev('sync()');r=await st();
  check('　そこで 13 をもう一度打った：保存される',eq(r,'13/0/21'),r);
  await click('p2','teika');await type('12');await blur();await click('p2','teika');await type('13');await blur();await ev('sync()');r=await st();
  check('　いったん 12 を打って離れ、13 を打った：保存される',eq(r,'13/0/21'),r);
  await fresh('{}');await click('p2','nebiki');await type('7');await ev('A.win.switchWeek("2026.12.15")');await blur();await ev('sync()');r=await ev('({w22:A.ev("S.weeks[\'2026.12.22\'].ji.p2"),w15:A.ev("S.weeks[\'2026.12.15\'].ji.p2"),box:box(A,"p2")})');
  check('打っている途中で週を切りかえた：打った週に入り、別の週に入らない',r.w22&&r.w22.nebiki===7&&r.w15.nebiki===0&&r.box==='13/0/4',r);

  await fresh(T13);await click('p2','teika');await type('-');await blur();r=await st();
  check('数字でない字（-）だけ打って離れた：13 が黙って 0 にならない',eq(r,'13/0/0',false),r);

  // 日本語の変換：先に空のまま change が出て、後から字が決まる順（iPad で本当に出る順かは未確認）
  await fresh('{}');await ev(`(()=>{const e=A.win.document.getElementById('ji-input-p2-teika');e.focus();e.value='';e.dispatchEvent(new A.win.Event('change',{bubbles:true}));e.blur();e.value='13';e.dispatchEvent(new A.win.CompositionEvent('compositionend',{data:'13',bubbles:true}));})()`);await sleep(80);r=await st();
  check('変換の決定が、欄を離れた後に来た：欄の字と保存が同じ',r.A==='13/0/0'&&r.Abox==='13/0/0',r);

  // 受け取ってから描き直すまで（80ミリ秒）に、同じ商品の別の欄を保存した
  await fresh('{}');await ev(`B.win.setJi('p2','teika',13);(async()=>{for(let i=0;i<4000;i++){if((A.win.__v2.colls.t1.view()['w:2026-12-22']||'').includes('"teika":13'))break;await new Promise(r=>setTimeout(r,1))}A.win.setJi('p2','haiki',21)})()`);await ev('sync()');r=await st();
  check('ほかの端末の 13 が届いて描き直す前に 21 を入れた：両方残る',eq(r,'13/0/21'),r);
  await fresh('{}');await ev(`B.ev("(()=>{const w=S.weeks[S.activeWeek];w.invest={p2:{0:{10:5}}};saveS()})()");(async()=>{for(let i=0;i<4000;i++){if((A.win.__v2.colls.t1.view()['w:2026-12-22']||'').includes('"invest"'))break;await new Promise(r=>setTimeout(r,1))}A.ev("(()=>{const w=S.weeks[S.activeWeek];w.invest={p3:{1:{14:2}}};saveS()})()")})()`);await ev('sync()');r=await ev('A.ev("S.weeks[S.activeWeek].invest")');
  check('同じ間に、今週の投資の別のマスを入れた：両方残る',r.p2&&r.p2[0][10]===5&&r.p3&&r.p3[1][14]===2,r);

  // 作成数から入れる形
  await fresh('{}');await ev('A.win.setJiEntryMode("make")');await click('p2','haiki');await type('21');await blur();await ev('A.win.setJi("p2","teika",0);A.win.setJi("p2","haiki",21)');await click('p2','teika');await type('13');await blur();r=await ev('({A:ji(A,"p2"),box:box(A,"p2"),note:A.win.document.getElementById("ji-note-p2").textContent})');
  check('作成数から入れる形で、廃棄 21 より小さい 13：保存せず、打った字と注が残る（前と同じ）',r.A==='0/0/21'&&/^13\//.test(r.box)&&r.note&&!/廃棄だけ/.test(r.note),r);

  // ほかの画面の欄
  await fresh('{}');await typedBox('cust-0-8');await ev('A.win.document.getElementById("cust-0-8").focus()');await ev('B.ev("S.cust[0][8]=99;saveS()");sync()');await ev('A.win.document.getElementById("cust-0-8").blur()');r=await ev('({s:A.ev("S.cust[0][8]"),box:A.win.document.getElementById("cust-0-8").value})');
  check('客数の欄を押している間に、ほかの端末が変えた：離れたら同じ',r.s===99&&r.box==='99',r);
  await fresh('{}');
  r=await ev(`(async()=>{A.win.showTab(1);const q=()=>[...A.win.document.querySelectorAll('input')].find(e=>/setProdField\\('p2','cost'/.test(e.getAttribute('onchange')||''));if(!q())A.ev("_expandedCards.add('p2');renderProductTab()");q().value=q().value;q().focus();B.ev("S.PM.find(p=>p.id==='p2').cost=80;saveS()");await sync();q().blur();return {s:A.ev("S.PM.find(p=>p.id==='p2').cost"),box:q().value}})()`);
  check('商品の原価の欄を押している間に、ほかの端末が変えた：離れたら同じ',r.s===80&&r.box==='80',r);

  // 画面を作り直した後に、下書きから戻した字
  await fresh(Z);await click('p2','teika');await type('13');await ev('redraw()');await sleep(200);const d1=await st();await blur();await ev('sync()');r=await st();
  check('打っている途中に欄ごと作り直された：13 が戻り、離れたら保存される',d1.Abox==='13/0/0'&&eq(r,'13/0/0'),{途中:d1,離れた後:r});
  await fresh(Z);await click('p2','teika');await type('13');await ev('redraw()');await sleep(200);await ev('B.win.setJi("p2","teika",15);sync()');await blur();const tb=await ev('toast()');await ev('sync()');r=await st();
  check('戻した 13 の後に、ほかの端末が 15 を入れた：15 が残り、知らせが出る',eq(r,'15/0/0')&&/15/.test(tb)&&/13/.test(tb),{...r,tb});
  await sleep(4000);check('　知らせは5秒より長く出ている',await ev('A.win.document.getElementById("ff-toast")?.style.opacity==="1"'),{});
  await fresh(Z);await click('p2','teika');await type('13');await ev('B.win.setJi("p2","teika",15);sync()');await ev('redraw()');await sleep(200);const tc=await ev('toast()');const c1=await st();await blur();await ev('sync()');r=await st();
  check('打っている途中に 15 が届き、欄ごと作り直された：13 で上書きせず、知らせが出る',eq(c1,'15/0/0')&&eq(r,'15/0/0')&&/15/.test(tc)&&/13/.test(tc),{途中:c1,離れた後:r,tc});
  await fresh(Z);await click('p2','teika');await type('13');await ev('redraw()');await sleep(200);await ev('B.win.setJi("p2","teika",15);sync()');await type('8');await blur();await ev('sync()');r=await st();
  check('　戻した後に、その人がさらに打った時：打った数が残る',r.A===r.Abox&&/8/.test(r.A)&&r.B===r.A,r);

  const arrow=async k=>{await cmd('Input.dispatchKeyEvent',{type:'rawKeyDown',key:k,code:k,windowsVirtualKeyCode:k==='ArrowDown'?40:38});await cmd('Input.dispatchKeyEvent',{type:'keyUp',key:k,code:k,windowsVirtualKeyCode:k==='ArrowDown'?40:38});await sleep(60)};
  await fresh('{}');await click('p3','teika');await type('13');await arrow('ArrowDown');await blur();const u1=await st('p3');await click('p2','teika');await type('13');await arrow('ArrowUp');await blur();r=await st('p2');
  check('いちばん下の行の↓・いちばん上の行の↑：13 のまま',u1.A==='13/0/0'&&r.A==='13/0/0',{下:u1,上:r});

  // 本物の入口（v2/index.html）の店のメニューで店を切りかえる。ipad＝親のボタンを押しても、中の欄が選ばれたまま
  entry=true;const F='frames.ff.contentWindow',Q=JSON.stringify;
  const ready=async()=>{for(let i=0;i<200;i++){try{if(await ev(`!!(frames.ff&&${F}.__v2ready)`))break}catch(_){}await sleep(50)}await sleep(250)};
  const open=async ipad=>{await cmd('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/v2/index.html?sys=ff&'+(++seq)});await sleep(1500);
    await ev(`(async()=>{sessionStorage.clear();const J=JSON.stringify;${DATA};saveStores([{id:'t1',name:'店1',createdAt:1},{id:'t2',name:'店2',createdAt:2}]);
      for(const [id,ji,tg] of [['t1',{},100],['t2',{p2:{teika:4,nebiki:0,haiki:0}},200]]){const c=await store.open('ff~'+id,SYSTEMS.ff.spec),d=data(ji);d.budget.target=tg;const r=V2.SPECS.ff.split(d,{},c);r['s:__setup']='"1"';c.setRecs(r,{why:'import'})}
      await store.settle(20000);setCurrent('t1');showSystem('ff');${ipad?"document.addEventListener('mousedown',e=>e.preventDefault(),true)":''}})()`);await ready()};
  const saved=()=>ev(`(()=>{const g=id=>{const v=store.colls['ff~'+id].getState(),w=v.weeks['2026.12.22'],w0=v.weeks['2026.12.15'];return {実績:(w.ji.p2||{}).teika||0,客数:w.cust[0][8],原価:v.PM.find(p=>p.id==='p2').cost,予算:v.budget.target,前の週:(w0.ji.p2||{}).teika}};return {店1:g('t1'),店2:g('t2')}})()`);
  const spot=x=>ev(`(()=>{${x};const r=e.getBoundingClientRect(),o=e.ownerDocument===document?{x:0,y:0}:frames.ff.getBoundingClientRect();return {x:o.x+r.x+r.width/2,y:o.y+r.y+r.height/2}})()`);
  const inFF=sel=>`const e=${F}.document.querySelector(${Q(sel)});e.scrollIntoView({block:'center'})`;
  const go=async id=>{await click(await spot("const e=document.querySelector('#store-name')"));await click(await spot(`const e=document.querySelector('.store-item[data-id="${id}"]')`));await sleep(150);await click(await spot("const e=[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()==='切り替える'&&b.offsetParent).pop()"));await sleep(200);await ready()};
  const box1=sel=>ev(`${F}.document.querySelector(${Q(sel)})?.value`);
  const KINDS=[['実績',0,'#ji-input-p2-teika',13],['客数',0,'#cust-0-8',77],['原価',1,"input[onchange*=\"setProdField('p2','cost'\"]",88],['予算',4,null,777]];
  for(const ipad of [false,true])for(const [nm,tab,sel0,val] of KINDS){
    await open(ipad);await ev(`${F}.showTab(${tab})`);if(tab===1)await ev(`${F}.eval("_expandedCards.add('p2');renderProductTab()")`);await sleep(150);
    const sel=sel0||'input[onchange='+Q(await ev(`[...${F}.document.querySelectorAll('.tab-panel.active input')].find(e=>/arget/.test(e.getAttribute('onchange')||'')).getAttribute('onchange')`))+']';
    const before=await saved();await click(await spot(inFF(sel)));await ev(`${F}.document.querySelector(${Q(sel)}).select()`);await type(String(val));await go('t2');
    const b2=await box1(sel);await ev(`${F}.document.activeElement.blur()`);await sleep(150);const a=await saved();await go('t1');const b1=await box1(sel);
    check(`入口で店を切りかえた（${ipad?'iPad の形':'PC の形'}・${nm} ${val} を打ちかけ）：店1に入り、店2は変わらない`,a.店1[nm]===val&&Q(a.店2)===Q(before.店2)&&Number(b2)===before.店2[nm]&&Number(b1)===val,{店1:a.店1[nm],店2:a.店2[nm],店2の欄:b2,戻った店1の欄:b1});
  }
  // もし店が消える時の保存が動かなくても（下書きだけが残っても）、店2には戻さず、店1に戻った時だけ戻す
  await open(true);await click(await spot(inFF('#ji-input-p2-teika')));await type('13');await ev(`${F}.eval("_ffStale=()=>true")`).catch(()=>{});await go('t2');const n2=await box1('#ji-input-p2-teika');await ev(`${F}.document.activeElement.blur()`);const na=await saved();await go('t1');const n1=await box1('#ji-input-p2-teika');await ev(`${F}.document.activeElement.blur()`);await sleep(150);const nb=await saved();
  check('　切りかえの時の保存が動かなかった時も：店2に入らず、店1に戻ると 13 が戻って保存できる',n2==='4'&&na.店2.実績===4&&n1==='13'&&nb.店1.実績===13&&nb.店2.実績===4,{店2の欄:n2,店1の欄:n1,後:nb});
  // 店を切りかえた時に保存した後で、ほかの端末が「打つ前と同じ数」に直した：前の字で上書きせず、商品名つきで知らせる
  for(const ipad of [false,true]){await open(ipad);await click(await spot(inFF('#ji-input-p2-teika')));await type('13');await go('t2');const s1=await saved();await ev(`(async()=>{const c=store.colls['ff~t1'],d=JSON.parse(JSON.stringify(c.getState()));d.weeks['2026.12.22'].ji.p2={teika:0,nebiki:0,haiki:0};if(d.activeWeek==='2026.12.22'&&d.ji)d.ji.p2={teika:0,nebiki:0,haiki:0};c.setState(d);await store.settle(20000)})()`);const s2=await saved();await go('t1');const tx=await ev(`${F}.document.getElementById('ff-toast')?.textContent||''`),bx=await box1('#ji-input-p2-teika'),nm=await ev(`${F}.eval("S.PM.find(p=>p.id==='p2').name")`);await ev(`${F}.document.activeElement.blur()`);await sleep(150);const s3=await saved();
    check(`切りかえで保存した後、ほかの端末が打つ前の数に直した（${ipad?'iPad の形':'PC の形'}）：直した数が残る${ipad?'・商品名つきで知らせる':'（欄を離れた時に保存ずみなので知らせは無い）'}`,s1.店1.実績===13&&s2.店1.実績===0&&s3.店1.実績===0&&bx==='0'&&(ipad?tx.startsWith(nm+'：')&&tx.includes('13'):tx===''),{保存:s1.店1.実績,直した:s2.店1.実績,最後:s3.店1.実績,欄:bx,知らせ:tx});}
  await open(true);await click(await spot(inFF('#ji-input-p2-teika')));await type('13');await ev(`${F}.location.reload()`);await sleep(400);await ready();await ev(`${F}.document.activeElement.blur()`);r=await saved();
  const left=await ev(`Object.keys(JSON.parse(${F}.sessionStorage.getItem('__draft::'+${F}.location.pathname)||'{}')).length`);
  check('　読み込み直した後に、使い終わった下書きが残らない',left===0,left);
  check('打っている途中で読み込み直された：13 が保存され、欄も 13',r.店1.実績===13&&await box1('#ji-input-p2-teika')==='13'&&r.店1.前の週===13&&r.店2.実績===4,r);
  entry=false;

  // でたらめな順の操作（遅い通信・2台・行は前からある）
  let bad=0,first=null;for(let n=0;n<4;n++){await fresh('{p2:{teika:0,nebiki:0,haiki:0},p3:{teika:0,nebiki:0,haiki:0}}','()=>Math.random()*500');
    const q=await ev(`(async()=>{const want={},K={A:[['p2','teika'],['p3','haiki']],B:[['p2','haiki'],['p3','teika']]};for(let i=0;i<30;i++){for(const [n,d] of [['A',A],['B',B]])if(Math.random()<.6){const [p,k]=K[n][Math.random()*2|0],v=1+(Math.random()*90|0);const e=d.win.document.getElementById('ji-input-'+p+'-'+k);e.focus();e.value=v;e.dispatchEvent(new d.win.Event('input',{bubbles:true}));if(Math.random()<.5)await sleep(Math.random()*200);e.dispatchEvent(new d.win.Event('change',{bubbles:true}));if(Math.random()<.5)e.blur();want[p+k]=v}await sleep(Math.random()*150)}for(const d of [A,B])d.win.document.activeElement.blur();await sync();await sync();const g=(p,k)=>want[p+k]||0;return {want:['p2','p3'].map(p=>g(p,'teika')+'/0/'+g(p,'haiki')),got:['p2','p3'].map(both)}})()`);
    if(q.got.some((g,i)=>[g.A,g.Abox,g.B,g.Bbox].some(v=>v!==q.want[i]))){bad++;first=first||q}}
  check('2台・遅い通信のでたらめな順 4回×30手：最後に入れた数が両方に残り、欄も同じ',!bad,{bad,first});

  const ng=rows.filter(x=>!x.ok&&!x.wait).length;console.log(`合計 ${rows.length}・× ${ng}・待ち（core） ${rows.filter(x=>!x.ok&&x.wait).length}`);process.exitCode=ng?1:0;
}catch(e){console.error(e);process.exitCode=2}finally{try{if(ws)await Promise.race([cmd('Browser.close',{},null),sleep(3000)])}catch(_){}await sleep(500);if(browser&&browser.exitCode===null)browser.kill();server.close();process.exit()}})();
