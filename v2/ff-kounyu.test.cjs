// FF「追加作成」の計算に、時間帯別購入率を1時間ごとに使う（2027-01-02）の試験。店・人・数は全部作り物。?mem=1・外の通信は止める。
//   node v2/ff-kounyu.test.cjs            FF=ff で ff/index.html を見る。SHOTS=<フォルダ> で画面も撮る
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),dir=process.env.FF||'v2/ff',shots=process.env.SHOTS,sleep=ms=>new Promise(r=>setTimeout(r,ms));
// 前の版（夜の率を知らない端末）の役：夜の率が入る前の v2/ff/index.html
const MAE=cp.execFileSync('git',['show','c043e89:v2/ff/index.html'],{cwd:root,maxBuffer:1<<26}).toString();
let n=0,ng=0;const check=(name,ok,d)=>{n++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(d===undefined?'':'　'+JSON.stringify(d)));};
(async()=>{
  const server=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]),p=path.resolve(root,'.'+u);
    if(u==='/two.html'||u==='/v2/ffmae/index.html'){r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Content-Type','text/html; charset=utf-8');return r.end(u==='/two.html'?'<!doctype html><script src="/v2/core.js"></script><script src="/v2/ffspec.js"></script><body></body>':MAE);}if(!p.startsWith(root+path.sep)){r.statusCode=403;return r.end();}
    r.setHeader('Content-Security-Policy',"default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self'");r.setHeader('Content-Type',p.endsWith('.js')?'text/javascript':'text/html; charset=utf-8');fs.readFile(p,(e,b)=>{r.statusCode=e?404:200;r.end(e?'':b);});});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const prof=fs.mkdtempSync(path.join(os.tmpdir(),'ff-kounyu-')),pf=path.join(prof,'DevToolsActivePort');
  const br=cp.spawn('C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port=0','--user-data-dir='+prof,'--no-first-run','--hide-scrollbars','--disable-background-networking','--disable-component-update','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1','about:blank'],{stdio:'ignore'});
  for(let i=0;i<150&&!fs.existsSync(pf);i++)await sleep(100);await sleep(300);
  const [port,ep]=fs.readFileSync(pf,'utf8').trim().split(/\r?\n/),ws=new WebSocket('ws://127.0.0.1:'+port+ep),pend=new Map(),errs=[];let seq=0,sid;await new Promise((a,b)=>{ws.onopen=a;ws.onerror=b;});
  const cmd=(method,params={},s=sid)=>new Promise((res,rej)=>{const id=++seq;pend.set(id,{res,rej});ws.send(JSON.stringify({id,method,params,...(s&&{sessionId:s})}));});
  ws.onmessage=e=>{const m=JSON.parse(e.data),p=pend.get(m.id);if(m.method==='Runtime.exceptionThrown')errs.push((m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text).slice(0,300));if(m.method==='Page.javascriptDialogOpening')cmd('Page.handleJavaScriptDialog',{accept:true});if(p){pend.delete(m.id);m.error?p.rej(Error(m.error.message)):p.res(m.result);}};
  const {targetId}=await cmd('Target.createTarget',{url:'about:blank'},null);sid=(await cmd('Target.attachToTarget',{targetId,flatten:true},null)).sessionId;await cmd('Page.enable');await cmd('Runtime.enable');
  const size=(w,h)=>cmd('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});await size(970,1335);
  const ev=async x=>{const r=await cmd('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true});if(r.exceptionDetails)throw Error((r.exceptionDetails.exception?.description||r.exceptionDetails.text).slice(0,600));return r.result.value;};
  const J=async x=>JSON.parse(await ev(`JSON.stringify((()=>{${x}})())`));
  const shot=async f=>{if(!shots)return;const r=await cmd('Page.captureScreenshot',{format:'png'});fs.writeFileSync(path.join(shots,f+'.png'),Buffer.from(r.data,'base64'));};
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/${dir}/index.html?mem=1`});await sleep(3500);

  const SETUP=`(()=>{const H=[8,6,4,3,3,5,14,24,26,24,25,34,42,30,26,28,34,38,36,28,24,20,16,12];S.cust=Array.from({length:7},(_,d)=>H.map(v=>v+d));
    const P=(id,name,category,cost,shop,order)=>({id,name,category,cost,stdPrice:shop,shopPrice:shop,disc:20,minCount:1,tags:'',order,enabled:true,isNew:false,newDays:0,isInvest:false,timeStart:0,timeEnd:24});
    S.PM=[P('m1','見本の肉まん','中華まん',80,170,1),P('h1','見本のチキン','ホットFF',110,248,2),P('j1','見本の常温','常温FF',60,130,3),P('k1','見本の厨房','まちかど厨房',200,480,4)];
    S.ji={};[['m1',60],['h1',90],['j1',30],['k1',40]].forEach(([i,t])=>S.ji[i]={teika:t,nebiki:3,haiki:2});S.soldOuts={};S.weeks={};S.activeWeek='2026.12.29';S.weekStart='2026-12-29';
    document.getElementById('setup-screen').style.display='none';document.getElementById('app').style.display='flex';S.storeName='作り物の店';
    window.CS=['ホットFF','常温FF','中華まん','まちかど厨房'];
    window.RATE=(f,days)=>{S.hourRate={};if(f)CS.forEach(c=>{(days||['2026-12-29','2026-12-30']).forEach(d=>PUT(c,d,h=>f(h,c)));});clearAllocCache();};
    // 作る時間は 24個の並び、ほかは別の入れ物（時→率）
    window.PUT=(c,d,f)=>{const a=Array(24).fill(null),x={};for(let h=0;h<24;h++){const v=f(h);if(v==null)continue;if(COV(c,h))a[h]=v;else x[h]=v;}if(a.some(v=>v!=null))(S.hourRate[c]=S.hourRate[c]||{})[d]=a;const k=_hrXKey(c);if(Object.keys(x).length)(S.hourRate[k]=S.hourRate[k]||{})[d]=x;};
    window.COV=(c,h)=>_catCoverHours(c).includes(h);
    window.NUM=()=>{clearAllocCache();return JSON.stringify(S.PM.map(p=>[0,1,2,3,4,5,6].map(d=>S.catCfg[p.category].slots.map(h=>getProdCntDetail(p.id,d,h)))));};
    window.ALL=()=>{const o={};for(const p of S.PM)for(const d of[0,4,6])for(const h of S.catCfg[p.category].slots)for(const now of[7.5,9,12,14.5,18.4,21,23])for(const r of[0,1,2]){const x=calcSoldOutSuggestion(p.id,d,h,now,40,undefined,r);o[[p.id,d,h,now,r].join('|')]=x.error?{e:x.error}:{y:x.suggest,n1:x.n1,n2:x.n2,n1w:x.n1w,n2w:x.n2w,m0:x.m0,pm:x.postMean,pred:x.predMean,lw:x.lossWait,t:x.reason.text};}return o;};return 1})()`;await ev(SETUP);

  // ① 入れていない・② 全部同じ率・夜だけ
  const a=await J(`const o={};RATE(null);o.w0=_soHourW('中華まん',10);const x=ALL();o.cnt0=NUM();RATE(h=>3.3);o.w1=_soHourW('中華まん',10);const y=ALL();o.cnt1=NUM();RATE((h,c)=>COV(c,h)?null:2);o.w2=_soHourW('中華まん',10);const z=ALL();o.cnt2=NUM();
    o.n=Object.keys(x).length;o.same=Object.keys(x).filter(k=>JSON.stringify(x[k])!==JSON.stringify(z[k])).length;o.near=Object.keys(x).filter(k=>x[k].y!==y[k].y||x[k].t!==y[k].t||Math.abs((x[k].pred||0)-(y[k].pred||0))>1e-6).length;return o;`);
  check('購入率なし・全部同じ率・夜だけ（比べる元が無い）は、重みを使わない',a.w0===null&&a.w1===null&&a.w2===null);
  check('夜だけ入れても、追加の答えと最初に作る数は1けたも変わらない',a.same===0&&a.cnt0===a.cnt2,a.n+'通り');
  check('全部同じ率なら、追加の数と文が同じ',a.near===0);

  // ③ 夜だけ半分
  const b=await J(`RATE((h,c)=>COV(c,h)?3:null);const c0=NUM(),x=calcSoldOutSuggestion('m1',4,10,18.4,40);RATE((h,c)=>COV(c,h)?3:1.5);const c1=NUM(),y=calcSoldOutSuggestion('m1',4,10,18.4,40);
    return{c:c0===c1,coef:_hrCoefText('中華まん'),x:[x.suggest,x.n2,x.n2w,x.predMean,x.m0,x.n1],y:[y.suggest,y.n2,y.n2w,y.predMean,y.m0,y.n1],t:y.reason.text,pm:y.postMean};`);
  check('夜だけ半分：22時などの客がちょうど半分の人数になる',Math.abs(b.y[2]-b.x[2]/2)<1e-6&&b.y[1]===b.x[1]&&b.y[4]===b.x[4]&&b.y[0]<b.x[0],[b.x,b.y].map(v=>v.map(q=>+q.toFixed(2))));
  check('夜の率を足しても、最初に作る数・係数は同じ',b.c);
  {const m=/客数は約(\d+)人（時間帯別購入率で直すと約(\d+)人ぶん）.*?(\d+)人に1個.*?約([\d.]+)個/.exec(b.t);check('文：本当の人数と「◯人ぶん」が並び、◯人ぶん÷◯人に1個＝売れそうな数',!!m&&Math.abs(m[2]/m[3]-m[4])<0.15&&+m[1]===Math.round(b.y[1]),b.t.slice(0,90));}

  // ④ 昼の山・途中の回。重みの平均は 1（二重に掛けない）
  const c=await J(`RATE(h=>h>=11&&h<14?6:2);const W=_soHourW('ホットFF',10),r=getCatSlotRange('ホットFF',10);let s=0,w=0;for(let h=r[0];h<r[1];h++){const q=_hourCustWeek(h);s+=q;w+=q*W[h];}
    const x=ALL();const c1=NUM();RATE(null);const y=ALL();return{k:w/s,mid:Object.keys(x).filter(k=>/^(h1.*\\|(6|10|14)|m1\\|.\\|6)\\|/.test(k)&&x[k].y!==y[k].y).length,W:W.slice(10,14)};`);
  check('昼の山だけ高い：途中の回の追加も変わる',c.mid>0,c.mid+'件');
  check('作成時間帯の中の重みの平均は 1（係数と二重に掛けない）',Math.abs(c.k-1)<1e-9,c.k);

  // 直近8日：夜だけの日を9日足しても、昼の平均が押し出されない
  const d=await J(`RATE((h,c)=>COV(c,h)?1+h%5:null);const k0=getSlotCoef('中華まん',10),c0=NUM();for(let i=10;i<19;i++)PUT('中華まん','2027-01-'+i,h=>COV('中華まん',h)?null:1);clearAllocCache();return[k0===getSlotCoef('中華まん',10),c0===NUM(),_soHourW('中華まん',10)[22]<1,_hrCoefText('中華まん').includes('直近2日')];`);
  check('夜だけの日を9日足しても、係数・最初に作る数は同じで、夜には効く',d.every(Boolean),d);

  // 作成時刻を変えた週・新商品カテゴリ（昼の係数に混ざらない）
  const h1=await J(`const keep=JSON.stringify(S.catCfg);S.catCfg['中華まん'].hist=[{to:'2026-12-31 11:30',slots:[6,14,20],ah:8}];S.catCfg['中華まん新商品'].slots=[12,20];S.PM.push({...S.PM[0],id:'n1',name:'見本の新まん',category:'中華まん新商品',isNew:true});S.ji.n1={teika:30,nebiki:0,haiki:0};
    const full=()=>{clearAllocCache();clearFfEraMemo();return JSON.stringify(S.PM.map(p=>[0,1,2,3,4,5,6].map(d=>_slotsD(p.category,d).map(h=>getProdCnt(p.id,d,h)+'/'+getSlotCoef(p.category,h)))));};RATE((h,c)=>COV(c,h)?1+h%5:null);const a=full();RATE((h,c)=>COV(c,h)?1+h%5:9);const b=full();S.PM.pop();delete S.ji.n1;S.catCfg=JSON.parse(keep);clearAllocCache();clearFfEraMemo();return a===b;`);
  check('作成時刻を変えた週・新商品カテゴリでも、夜の率を足して最初に作る数と係数が同じ',h1);

  // 率 0%・とびとび・変な数でも止まらない
  const e=await J(`const bad=[];const F={'夜0':h=>h<18?2:0,'朝0':h=>h<12?0:2,'全部0':()=>0,'とびとび':h=>h%3?null:h,'1時間だけ':h=>h===12?4:null,'大きい差':h=>h===12?100:.01};for(const f in F){RATE(F[f]);const o=ALL();for(const k in o)if(/NaN|Infinity|undefined|\\{\\d|so2\\.|null人/.test(JSON.stringify(o[k]))||(!o[k].e&&!(o[k].y>=0)))bad.push(f+k+JSON.stringify(o[k]));}return bad.slice(0,3);`);
  check('率 0%・とびとび・1時間だけでも、例外と NaN が無い',e.length===0,e);

  // 記録と、直近4週の記録
  const f=await J(`RATE(h=>h>=11&&h<14?6:2);window._soNowOverride=13.5;S.soldOuts={};openSoldOutModal('m1',4,10);pickSoldOutLead(40);const line=(document.getElementById('soldOutRateLine')||{}).textContent,ui=document.getElementById('soldOutPhase2').textContent;acceptSoldOut();
    const r=S.soldOuts['4_10_m1'][0],W=_soHourW('中華まん',10);const old={...r};delete old.n1w;delete old.n2w;
    const k=_soPastN1(old,{cust:S.cust},4,10,W,1),raw=_soPastN1(old,{cust:S.cust},4,10,null,1),v1=_soPastN1({n1:50},{},4,10,W,0.8);
    RATE(null);S.soldOuts={};openSoldOutModal('m1',4,10);pickSoldOutLead(40);const line2=!!document.getElementById('soldOutRateLine');acceptSoldOut();const r0=S.soldOuts['4_10_m1'][0];S.soldOuts={};return{line,ui:/購入率で直すと/.test(ui),r,k,raw,v1,line2,r0:Object.keys(r0)};`);
  check('記録：n1 は本当の人数のまま、直した数は n1w・n2w に足す。率が無い時は足さない',f.r.n1w>f.r.n1&&f.r.n2w>0&&!f.r0.includes('n1w')&&!f.r0.includes('n2w'),[f.r.n1,f.r.n1w]);
  check('計算の中身に1行（率が無い時は出ない）',/直近2日/.test(f.line)&&f.ui&&!f.line2,f.line);
  check('古い記録：時刻から直した人数が、新しい記録の n1w と同じになる。率が無い時はそのまま',Math.abs(f.k-f.r.n1w)<0.3&&f.raw===f.r.n1&&f.v1===40,[+f.k.toFixed(2),f.v1]);
  const g=await J(`const mk=w=>{S.weeks={'2026.12.22':{weekStart:'2026-12-22',cust:S.cust,ji:S.ji,soldOuts:{'4_10_m1':[w]}}};clearAllocCache();return calcSoldOutSuggestion('m1',4,10,18.4,40).past[0].N};const b={v:2,noticedAt:13.5,readyAt:14.2,made:5,added:0,n1:95};RATE(h=>h>=11&&h<14?6:2);const o=[mk({...b,n1w:150}),mk(b)];RATE(null);o.push(mk({...b,n1w:150}));S.weeks={};return o;`);
  check('直近4週：n1w があれば使い、率が無い時は今までの n1 を使う',g[0]===150&&g[1]>95&&g[2]===95,g);

  // 目安：本体と別の糸が同じ・時間
  const t=JSON.parse(await ev(`(async()=>{const recs=(p,d,h)=>{S.weeks={};const so={};[0,1,2].forEach(i=>so[i+'_'+h+'_'+p]=[{v:2,noticedAt:h+3,readyAt:h+3.5,lead:30,made:4,added:1,n1:80}]);S.weeks['2026.12.22']={weekStart:'2026-12-22',cust:S.cust,ji:S.ji,soldOuts:so}};
    S.ji.m1.teika=160;S.ji.h1.teika=200;const o={n:0,same:0,w:0,ms:{}};for(const[name,f]of[['なし',null],['あり',h=>h>=11&&h<14?6:h>=18?1:2]]){let ms=0;for(const[p,h]of[['m1',10],['m1',6],['h1',10],['h1',17]]){recs(p,0,h);RATE(f);for(const d of[0,2,4,6]){const I=_soRpInputs(p,d,h);if(!I)continue;if(I.w)o.w++;_soRpCache=new Map();const t0=performance.now(),a=soReorderPoint(p,d,h);ms+=performance.now()-t0;_soRpCache=new Map();const b=await new Promise(r=>soRpWhenReady(p,d,h,r));o.n++;if(JSON.stringify(a)===JSON.stringify(b))o.same++;}}o.ms[name]=Math.round(ms);}o.worker=_soRpW.ok;S.weeks={};return JSON.stringify(o)})()`));
  check('目安：本体と別の糸の答えが全部同じ',t.n>=16&&t.same===t.n&&t.w>0&&t.worker===true,t);

  // 入力欄（本物の入力）
  const u=await J(`RATE(null);S.ji.m1.teika=60;_hrCat='中華まん';_hrDate='2027-01-02';showTab(0);switchJisubTab('input');renderHourRate();const q=[...document.querySelectorAll('#hour-rate-area input[id^=hr-]')],ext=[...document.querySelectorAll('.hr-ext .hr-h')].map(e=>parseInt(e.textContent));
    const c0=NUM(),last=q[q.length-ext.length],set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};set(last,'1.2');const warn=document.getElementById('hr-add').textContent,c1=NUM();set(q[0],'2.4');const ok=document.getElementById('hr-add').textContent,sv=S.hourRate['中華まん']['2027-01-02'],sx=S.hourRate['中華まん|追加']['2027-01-02'];return{ext,n:q.length,warn,ok,same:c0===c1,sv:[sx[18],sv[6],sv[18]],hole:sv.length===24&&!JSON.stringify(Array.from(sv,v=>v===undefined)).includes('true')&&JSON.stringify(sx)==='{"18":1.2}',cov:_catCoverHours('中華まん')};`);
  check('入力欄：作る時間の外も入れられる（中華まんは18時〜翌5時）',u.ext.join()==='18,19,20,21,22,23,0,1,2,3,4,5'&&u.n===24&&u.sv.join()==='1.2,2.4,'&&u.hole,u.ext);
  check('夜だけの時は「上の段も入れて」、昼も入れたら使う',/上の段/.test(u.warn)&&/直近1日/.test(u.ok)&&u.same,u.ok);

  // 打ちまちがい：0〜100 の外と数でない物は受け取らない・大きい数は黄色
  const k=await J(`RATE(null);_hrCat='中華まん';_hrDate='2027-01-02';renderHourRate();const q=i=>document.querySelector('#hour-rate-area input[data-hr="'+i+'"]'),set=(i,v)=>{q(i).value=v;q(i).dispatchEvent(new Event('change',{bubbles:true}))},toast=()=>(document.getElementById('ff-toast')||{}).textContent;
    const o={bad:[],ok:[]};for(const i of[9,45])for(const[v0,list]of[['',['250','-3','100.1','abc','2.5.1']],['2.5',['250','-3','100.1','abc','2.5.1','1e3']]]){set(i,v0);const h0=JSON.stringify(S.hourRate);for(const v of list){const e=document.getElementById('ff-toast');if(e)e.textContent='';set(i,v);o.bad.push(q(i).value===v0&&JSON.stringify(S.hourRate)===h0&&/0〜100/.test(toast()));}}
    for(const[v,x]of[['0',0],['100',100],['２．５',2.5],['2.5%',2.5],['.5',.5],['2..5',2.5],['3.',3],[' 4 ',4]]){set(9,v);o.ok.push(S.hourRate['中華まん']['2027-01-02'][9]===x);}set(9,'');o.clr=S.hourRate['中華まん']===undefined&&S.hourRate['中華まん|追加']['2027-01-02'][21]===2.5;
    const big=()=>[...document.querySelectorAll('#hour-rate-area .hr-big')].map(e=>+e.dataset.hr).join(),warn=()=>[0,1].map(k=>document.getElementById('hr-warn-'+k)).map(e=>e.style.display==='none'?'':e.textContent);
    RATE(null);renderHourRate();set(6,'2');set(7,'2');set(8,'10');o.b5=big();set(8,'10.1');o.b6=big();o.w6=warn();o.v=S.hourRate['中華まん']['2027-01-02'][8];set(8,'1.1');o.b7=big();o.w7=warn().join('');set(44,'12');o.b8=big();o.w8=warn();
    o.lang=['en','ne'].map(l=>{LANG=l;renderHourRate();const t=warn()[1];set(44,'500');const b=toast();LANG='ja';return[t,b]});
    S.hourRate['中華まん']['2027-01-02'][9]=250;const h1=JSON.stringify(S.hourRate);renderHourRate();o.keep=q(9).value==='250'&&JSON.stringify(S.hourRate)===h1&&big();
    _hrDate='2027-01-03';renderHourRate();set(45,'2');o.first=big();RATE(h=>2);_hrDate='2027-01-03';renderHourRate();set(45,'12');o.first2=big();return o;`);
  check('0〜100 の外・数でない物は受け取らず、元の値に戻して知らせる（昼と夜・空とあり）',k.bad.length===22&&k.bad.every(Boolean),k.bad.map((x,i)=>x?0:i+1).filter(Boolean));
  check('0・100・全角・%つき・「.5」は受け取る。空にすると、その時間だけ消える',k.ok.every(Boolean)&&k.clr,k.ok);
  check('ほかの時間の平均のちょうど5倍は何も出ず、超えると黄色と1行（値は受け取る）。直すと消える',k.b5===''&&k.b6==='8'&&k.v===10.1&&/8時/.test(k.w6[0])&&k.w6[1]===''&&k.b7===''&&k.w7==='',k.w6);
  check('夜の欄にも同じ・その日の最初の1つは、保存済みの日の平均と比べる',k.b8==='44'&&/20時/.test(k.w8[1])&&k.first===''&&k.first2==='45',k.w8);
  check('英語・ネパール語でも出る',k.lang.every(x=>x[0].length>10&&x[1].length>10&&!/hr\.|\{0\}/.test(x.join()))&&k.lang[0][0]!==k.lang[1][0],k.lang);
  check('前から入っている大きい値は変えない（黄色だけ）',k.keep==='9,44'||k.keep==='9',k.keep);

  // 控え・復元・週の切りかえ・日の削除
  const z=await J(`RATE((h,c)=>COV(c,h)?2:1);S.weeks={'2026.12.22':{weekStart:'2026-12-22',cust:S.cust,ji:S.ji}};const h0=JSON.stringify(S.hourRate);saveS();const key='ffv6_store_'+currentStoreId,raw=localStorage.getItem(key);const o={save:JSON.stringify(JSON.parse(raw).hourRate)===h0};
    window.confirm=()=>true;_hrCat='中華まん';_hrDate='2026-12-29';renderHourRate();hrDeleteDate('2026-12-29');o.del=!S.hourRate['中華まん']['2026-12-29']&&!S.hourRate['中華まん|追加']['2026-12-29']&&!!S.hourRate['中華まん|追加']['2026-12-30'];hrDeleteDate('2026-12-30');o.del2=!S.hourRate['中華まん']&&!S.hourRate['中華まん|追加']&&!!S.hourRate['ホットFF|追加'];
    const r2=JSON.parse(localStorage.getItem(key)).hourRate;o.del3=!('中華まん|追加' in r2)||!Object.keys(r2['中華まん|追加']).length;localStorage.setItem(key,raw);loadS();o.back=JSON.stringify(S.hourRate)===h0;
    return o;`);
  check('控え（保存の文字）に昼と夜の率が入り、戻すと同じ。日の削除は両方から消す',Object.values(z).every(Boolean),z);

  // 2台の同時・前の版の端末（作り物の保存先）
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/two.html`});await sleep(800);
  await ev(`(()=>{window.sl=ms=>new Promise(r=>setTimeout(r,ms));
    window.boot=async(ver,be,seed)=>{const f=document.createElement('iframe');f.style.cssText='width:970px;height:900px';f.src='/v2/'+ver+'/index.html?mem=1&wait=1';document.body.appendChild(f);for(let i=0;i<200&&!(f.contentWindow&&f.contentWindow.__v2go);i++)await sl(50);const w=f.contentWindow;w.confirm=()=>true;w.alert=()=>{};
      const store=new V2.Store({backend:be,space:'T',device:ver+Math.random(),kv:new V2.MemKV(),snapshot:false});await w.__v2go({store,stores:[{id:'s',name:'作り物'},{id:'s2',name:'作り物2'}],current:'s',states:seed?{s:seed,s2:seed}:null,setup:seed?{s:true,s2:true}:null});await store.settle(20000);w.__st=store;w.__be=be;
      w.eval("window.NUM=()=>{clearAllocCache();return JSON.stringify(S.PM.map(p=>[0,1,2,3,4,5,6].map(d=>S.catCfg[p.category].slots.map(h=>[getProdCntDetail(p.id,d,h),getSlotCoef(p.category,h)]))))}");return w};
    window.HR=w=>JSON.parse(w.eval('JSON.stringify(S.hourRate||{})'));
    window.ED=(w,i,v,d='2026-12-29')=>w.eval("_hrCat='中華まん';_hrDate='"+d+"';setHourRate("+i+",'"+v+"')");
    window.pair=async(va,vb,f,pre)=>{const c=new V2.MemoryCloud(),A=await boot(va,c.device(),SEED),B=await boot(vb,c.device());await sl(200);const set=async()=>{await sl(400);await A.__st.settle(20000);await B.__st.settle(20000);await sl(400)};
      if(pre){pre(A);await set();}const n0=B.eval('NUM()');A.__be.setOnline(false);B.__be.setOnline(false);await f(A,B);A.__be.setOnline(true);await sl(300);B.__be.setOnline(true);await set();const o={A:HR(A),B:HR(B),n0,nA:A.eval('NUM()'),nB:B.eval('NUM()')};document.querySelectorAll('iframe').forEach(x=>x.remove());return o};
    const H=[8,6,4,3,3,5,14,24,26,24,25,34,42,30,26,28,34,38,36,28,24,20,16,12];window.SEED=JSON.stringify({storeName:'作り物',PM:[{id:'m1',name:'見本の肉まん',category:'中華まん',cost:80,stdPrice:170,shopPrice:170,disc:20,minCount:1,tags:'',order:1,enabled:true,timeStart:0,timeEnd:24}],cust:Array.from({length:7},()=>H),ji:{m1:{teika:160,nebiki:3,haiki:2}},weeks:{'2026.12.29':{weekStart:'2026-12-29',cust:Array.from({length:7},()=>H),ji:{m1:{teika:160,nebiki:3,haiki:2}}},'2026.12.22':{weekStart:'2026-12-22',cust:Array.from({length:7},()=>H),ji:{m1:{teika:90,nebiki:3,haiki:2}}}},activeWeek:'2026.12.29',weekStart:'2026-12-29',hourRate:{'中華まん':{'2026-12-29':Array.from({length:24},(_,h)=>h>=6&&h<18?2+h%3:null)}}});return 1})()`);
  const P=async(a,b,f,pre)=>JSON.parse(await ev(`pair('${a}','${b}',${f},${pre||'null'}).then(JSON.stringify)`)),X='中華まん|追加',D='2026-12-29',same=o=>JSON.stringify(o.A)===JSON.stringify(o.B);
  const p1=await P('ff','ff',"async(A,B)=>{ED(A,42,1.2);ED(A,43,1.1);await sl(30);ED(B,44,0.8);ED(B,27,0.3)}");
  check('新×新：別の夜の時間を同時に入れると、両方残る（初めての日）',same(p1)&&JSON.stringify(p1.A[X][D])==='{"3":0.3,"18":1.2,"19":1.1,"20":0.8}',p1.A[X]);
  const p2=await P('ff','ff',"async(A,B)=>{ED(A,42,1.5);ED(A,43,'');await sl(30);ED(B,44,0.8);ED(B,10,7)}","A=>{ED(A,42,1.2);ED(A,43,1.1)}");
  check('新×新：もうある日でも、直し・消し・足し・昼の直しが全部残る',same(p2)&&JSON.stringify(p2.A[X][D])==='{"18":1.5,"20":0.8}'&&p2.A['中華まん'][D][10]===7&&p2.A['中華まん'][D].length===24,p2.A[X]);
  for(const[a,b]of[['ff','ffmae'],['ffmae','ff']]){const o=await P(a,b,a==='ff'?"async(A,B)=>{ED(A,42,1.2);await sl(30);ED(B,10,9)}":"async(A,B)=>{ED(A,10,9);await sl(30);ED(B,42,1.2)}");
    check((a==='ff'?'新が先・前の版が後':'前の版が先・新が後')+'：昼と夜が両方残り、昼の行は24個のまま',same(o)&&JSON.stringify(o.A[X][D])==='{"18":1.2}'&&o.A['中華まん'][D][10]===9&&o.A['中華まん'][D].length===24&&o.nA===o.nB,o.A[X]);}
  const p5=await P('ff','ffmae',"async(A,B)=>{for(let i=1;i<=12;i++)ED(A,46,1,'2027-01-'+String(i).padStart(2,'0'))}");
  check('夜だけの日を12日足しても、前の版の端末の係数・最初に作る数は変わらない（新も同じ）',p5.nB===p5.n0&&p5.nA===p5.n0&&Object.keys(p5.B[X]).length===12);
  const p6=await P('ff','ffmae',"async(A,B)=>{B.eval(\"S.ji.m1.teika=99;saveS();S.PM[0].name='直した名前';saveS()\")}","A=>{for(let i=42;i<48;i++)ED(A,i,1);ED(A,24,.2)}");
  check('前の版の端末がほかの物を保存しても、夜の率はそのまま往復する',same(p6)&&JSON.stringify(p6.A[X][D])==='{"0":0.2,"18":1,"19":1,"20":1,"21":1,"22":1,"23":1}');
  // 古い中身を持ったまま保存する時（画面の中の合成）も1時間ずつ・週と店の切りかえ
  const p7=JSON.parse(await ev(`(async()=>{const c=new V2.MemoryCloud(),w=await boot('ff',c.device(),SEED);const o=JSON.parse(w.eval(${JSON.stringify(`(()=>{_hrCat='中華まん';_hrDate='2026-12-29';setHourRate(42,'1.2');const key='ffv6_store_'+currentStoreId,x=JSON.parse(localStorage.getItem(key));x.hourRate['中華まん|追加']['2026-12-29']['20']=0.8;localStorage.setItem(key,JSON.stringify(x));setHourRate(43,'1.1');const m=JSON.stringify(S.hourRate['中華まん|追加']['2026-12-29']),h0=JSON.stringify(S.hourRate);
    const n0=NUM();switchWeek('2026.12.22');const wk=[S.activeWeek,JSON.stringify(S.hourRate)===h0];switchWeek('2026.12.29');const wk2=[S.activeWeek,JSON.stringify(S.hourRate)===h0,NUM()===n0];
    const go=i=>{localStorage.setItem('current_store_id',i);switchStore(i)};go('s2');const s2=JSON.stringify(Object.keys(S.hourRate));setHourRate(44,'0.5');go('s');return JSON.stringify({m,wk,wk2,s2,s1:JSON.stringify(S.hourRate)===h0})})()`)}));document.querySelectorAll('iframe').forEach(x=>x.remove());return JSON.stringify(o)})()`));
  check('開いたままの端末が後から保存しても、ほかの端末の夜の率が残る',p7.m==='{"18":1.2,"19":1.1,"20":0.8}',p7.m);
  check('週の切りかえで変わらない・店の切りかえで店ごとに分かれる',p7.wk.join()==='2026.12.22,true'&&p7.wk2.join()==='2026.12.29,true,true'&&p7.s2==='["中華まん"]'&&p7.s1,p7);
  const p8=JSON.parse(await ev(`(async()=>{const c=new V2.MemoryCloud(),A=await boot('ff',c.device(),SEED),B=await boot('ff',c.device());A.eval("showApp();showTab(0);switchJisubTab('input');_hrCat='中華まん';_hrDate='2026-12-29';renderHourRate()");ED(A,44,50);await A.__st.settle(9000);await sl(800);ED(B,45,0.7);await B.__st.settle(9000);await sl(1500);const q=i=>A.document.querySelector('#hour-rate-area input[data-hr="'+i+'"]');const o={v:q(45).value,y:q(44).classList.contains('hr-big'),n:A.document.querySelectorAll('.hr-big').length,t:A.document.getElementById('hr-warn-1').textContent,s:A.document.getElementById('hr-warn-1').style.display};document.querySelectorAll('iframe').forEach(x=>x.remove());return JSON.stringify(o)})()`));
  check('ほかの端末の入力が届いて画面が直っても、その数が出て、黄色と1行は残る',p8.v==='0.7'&&p8.y&&p8.n===1&&/20時/.test(p8.t)&&p8.s==='',p8);
  check('2台の試しで例外が無い',errs.length===0,errs.slice(0,2));
  await cmd('Page.navigate',{url:`http://127.0.0.1:${server.address().port}/${dir}/index.html?mem=1`});await sleep(3500);await ev(SETUP);

  // 3つの言葉・はみ出し・画面
  const lang=await J(`RATE((h,c)=>h>=11&&h<14?6:h>=18?1:2);const o={};for(const l of['ja','en','ne']){LANG=l;const ts=[];for(const[now,r]of[[18.4,0],[14.5,1],[12.2,1],[22.5,0]]){window._soNowOverride=now;openSoldOutModal('m1',4,10,r?{remain:true}:{});if(r)pickSoldOutRemain(r);pickSoldOutLead(40);ts.push(document.getElementById('soldOutPhase2').textContent);}o[l]=ts;closeSoldOutModal();}LANG='ja';return o;`);
  const cw={ja:'購入率で直すと',en:'hourly purchase rates',ne:'खरिद दर'};
  check('3つの言葉：{0} や言葉の鍵が残らない・直した人数が出る',Object.keys(lang).every(l=>lang[l].every(x=>!/\{\d+\}|so2\.|NaN|undefined/.test(x)&&x.includes(cw[l]))),Object.values(lang).map(x=>x[0].slice(0,20)));
  for(const[w,h]of[[970,1335],[820,1180],[1407,898],[390,844]]){
    await size(w,h);
    const o=await J(`_hrCat='中華まん';const row=h=>COV('中華まん',h)?[2,2.5,3,2.2,2,5,6,4,2,2,3,3][h-6]:h>=18?[1.6,1.5,1.3,1.1,1,.8][h-18]:null;S.hourRate={};PUT('中華まん','2026-12-29',row);_hrDate='2026-12-29';showTab(0);switchJisubTab('input');renderHourRate();const el=document.getElementById('hour-rate-area');el.scrollIntoView({block:'center'});const bad=[...el.querySelectorAll('*')].filter(x=>x.offsetParent&&(x.getBoundingClientRect().right>innerWidth+1||x.scrollWidth>x.clientWidth+2&&getComputedStyle(x).overflow==='hidden')).length;return{bad,h:el.offsetHeight};`);
    await sleep(300);await shot(`nyuryoku_${w}x${h}`);
    const big=await J(`const q=i=>document.querySelector('#hour-rate-area input[data-hr="'+i+'"]');const set=(i,v)=>{q(i).value=v;q(i).dispatchEvent(new Event('change',{bubbles:true}))};set(44,'13');const el=document.getElementById('hour-rate-area'),w1=document.getElementById('hr-warn-1');el.scrollIntoView({block:'center'});return{t:w1.textContent,c:[...el.querySelectorAll('.hr-big')].map(e=>e.dataset.hr).join(),over:w1.getBoundingClientRect().right<=innerWidth&&w1.scrollWidth<=w1.clientWidth+1};`);
    await sleep(300);await shot(`kiiro_${w}x${h}`);check(`画面 ${w}x${h}：20時に13（1.3 の点の打ち忘れ）で、その欄だけ黄色と1行`,big.c==='44'&&/^⚠ 20時：/.test(big.t)&&big.over,big.t);
    const m=await J(`window._soNowOverride=18.4;S.soldOuts={};openSoldOutModal('m1',4,10);pickSoldOutLead(40);const d=document.querySelector('#soldOutPhase2 details');d.open=true;const b=document.querySelector('#soldOutModal>div'),r=b.getBoundingClientRect();return{r:r.right<=innerWidth,w:b.scrollWidth<=b.clientWidth+1,top:r.top>=0||innerHeight<r.height};`);
    await sleep(200);await shot(`mado_${w}x${h}`);await ev('closeSoldOutModal()');
    check(`画面 ${w}x${h}：はみ出しなし`,o.h>100&&o.bad===0&&m.r&&m.w&&m.top,[o,m]);
  }
  check('画面の例外が無い',errs.length===0,errs.slice(0,2));
  console.log(n+'件・× '+ng);ws.close();server.close();br.kill();setTimeout(()=>process.exit(ng?1:0),300);
})().catch(e=>{console.log(e.stack);process.exit(1);});
