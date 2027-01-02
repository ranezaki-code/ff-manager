// FF「追加作成」の計算に、時間帯別購入率を1時間ごとに使う（2027-01-02）の試験。店・人・数は全部作り物。?mem=1・外の通信は止める。
//   node v2/ff-kounyu.test.cjs            FF=ff で ff/index.html を見る。SHOTS=<フォルダ> で画面も撮る
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http'),cp=require('node:child_process');
const root=path.resolve(__dirname,'..'),dir=process.env.FF||'v2/ff',shots=process.env.SHOTS,sleep=ms=>new Promise(r=>setTimeout(r,ms));
let n=0,ng=0;const check=(name,ok,d)=>{n++;if(!ok)ng++;console.log((ok?'○ ':'× ')+name+(d===undefined?'':'　'+JSON.stringify(d)));};
(async()=>{
  const server=http.createServer((q,r)=>{const p=path.resolve(root,'.'+decodeURIComponent(q.url.split('?')[0]));if(!p.startsWith(root+path.sep)){r.statusCode=403;return r.end();}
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

  await ev(`(()=>{const H=[8,6,4,3,3,5,14,24,26,24,25,34,42,30,26,28,34,38,36,28,24,20,16,12];S.cust=Array.from({length:7},(_,d)=>H.map(v=>v+d));
    const P=(id,name,category,cost,shop,order)=>({id,name,category,cost,stdPrice:shop,shopPrice:shop,disc:20,minCount:1,tags:'',order,enabled:true,isNew:false,newDays:0,isInvest:false,timeStart:0,timeEnd:24});
    S.PM=[P('m1','見本の肉まん','中華まん',80,170,1),P('h1','見本のチキン','ホットFF',110,248,2),P('j1','見本の常温','常温FF',60,130,3),P('k1','見本の厨房','まちかど厨房',200,480,4)];
    S.ji={};[['m1',60],['h1',90],['j1',30],['k1',40]].forEach(([i,t])=>S.ji[i]={teika:t,nebiki:3,haiki:2});S.soldOuts={};S.weeks={};S.activeWeek='2026.12.29';S.weekStart='2026-12-29';
    document.getElementById('setup-screen').style.display='none';document.getElementById('app').style.display='flex';S.storeName='作り物の店';
    window.CS=['ホットFF','常温FF','中華まん','まちかど厨房'];
    window.RATE=(f,days)=>{S.hourRate={};if(f)CS.forEach(c=>{S.hourRate[c]={};(days||['2026-12-29','2026-12-30']).forEach(d=>S.hourRate[c][d]=ROW(c,h=>f(h,c)));});clearAllocCache();};
    window.ROW=(c,f)=>{const a=Array(48).fill(null);for(let h=0;h<24;h++)a[COV(c,h)?h:h+24]=f(h);return a};   // 作る時間は 0〜23、ほかは 24〜47
    window.COV=(c,h)=>_catCoverHours(c).includes(h);
    window.NUM=()=>{clearAllocCache();return JSON.stringify(S.PM.map(p=>[0,1,2,3,4,5,6].map(d=>S.catCfg[p.category].slots.map(h=>getProdCntDetail(p.id,d,h)))));};
    window.ALL=()=>{const o={};for(const p of S.PM)for(const d of[0,4,6])for(const h of S.catCfg[p.category].slots)for(const now of[7.5,9,12,14.5,18.4,21,23])for(const r of[0,1,2]){const x=calcSoldOutSuggestion(p.id,d,h,now,40,undefined,r);o[[p.id,d,h,now,r].join('|')]=x.error?{e:x.error}:{y:x.suggest,n1:x.n1,n2:x.n2,n1w:x.n1w,n2w:x.n2w,m0:x.m0,pm:x.postMean,pred:x.predMean,lw:x.lossWait,t:x.reason.text};}return o;};return 1})()`);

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
  const d=await J(`RATE((h,c)=>COV(c,h)?1+h%5:null);const k0=getSlotCoef('中華まん',10),c0=NUM();for(let i=10;i<19;i++)S.hourRate['中華まん']['2027-01-'+i]=ROW('中華まん',h=>COV('中華まん',h)?null:1);clearAllocCache();return[k0===getSlotCoef('中華まん',10),c0===NUM(),_soHourW('中華まん',10)[22]<1,_hrCoefText('中華まん').includes('直近2日')];`);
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
    const c0=NUM(),last=q[q.length-ext.length],set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change',{bubbles:true}))};set(last,'1.2');const warn=document.getElementById('hr-add').textContent,c1=NUM();set(q[0],'2.4');const ok=document.getElementById('hr-add').textContent,sv=S.hourRate['中華まん']['2027-01-02'];return{ext,n:q.length,warn,ok,same:c0===c1,sv:[sv[42],sv[6],sv[18]],hole:sv.length<=48&&!JSON.stringify(Array.from(sv,v=>v===undefined)).includes('true'),cov:_catCoverHours('中華まん')};`);
  check('入力欄：作る時間の外も入れられる（中華まんは18時〜翌5時）',u.ext.join()==='18,19,20,21,22,23,0,1,2,3,4,5'&&u.n===24&&u.sv.join()==='1.2,2.4,'&&u.hole,u.ext);
  check('夜だけの時は「上の段も入れて」、昼も入れたら使う',/上の段/.test(u.warn)&&/直近1日/.test(u.ok)&&u.same,u.ok);

  // 3つの言葉・はみ出し・画面
  const lang=await J(`RATE((h,c)=>h>=11&&h<14?6:h>=18?1:2);const o={};for(const l of['ja','en','ne']){LANG=l;const ts=[];for(const[now,r]of[[18.4,0],[14.5,1],[12.2,1],[22.5,0]]){window._soNowOverride=now;openSoldOutModal('m1',4,10,r?{remain:true}:{});if(r)pickSoldOutRemain(r);pickSoldOutLead(40);ts.push(document.getElementById('soldOutPhase2').textContent);}o[l]=ts;closeSoldOutModal();}LANG='ja';return o;`);
  const cw={ja:'購入率で直すと',en:'hourly purchase rates',ne:'खरिद दर'};
  check('3つの言葉：{0} や言葉の鍵が残らない・直した人数が出る',Object.keys(lang).every(l=>lang[l].every(x=>!/\{\d+\}|so2\.|NaN|undefined/.test(x)&&x.includes(cw[l]))),Object.values(lang).map(x=>x[0].slice(0,20)));
  for(const[w,h]of[[970,1335],[820,1180],[1407,898],[390,844]]){
    await size(w,h);
    const o=await J(`_hrCat='中華まん';const row=h=>COV('中華まん',h)?[2,2.5,3,2.2,2,5,6,4,2,2,3,3][h-6]:h>=18?[1.6,1.5,1.3,1.1,1,.8][h-18]:null;S.hourRate={'中華まん':{'2026-12-29':ROW('中華まん',row)}};_hrDate='2026-12-29';showTab(0);switchJisubTab('input');renderHourRate();const el=document.getElementById('hour-rate-area');el.scrollIntoView({block:'center'});const bad=[...el.querySelectorAll('*')].filter(x=>x.offsetParent&&(x.getBoundingClientRect().right>innerWidth+1||x.scrollWidth>x.clientWidth+2&&getComputedStyle(x).overflow==='hidden')).length;return{bad,h:el.offsetHeight};`);
    await sleep(300);await shot(`nyuryoku_${w}x${h}`);
    const m=await J(`window._soNowOverride=18.4;S.soldOuts={};openSoldOutModal('m1',4,10);pickSoldOutLead(40);const d=document.querySelector('#soldOutPhase2 details');d.open=true;const b=document.querySelector('#soldOutModal>div'),r=b.getBoundingClientRect();return{r:r.right<=innerWidth,w:b.scrollWidth<=b.clientWidth+1,top:r.top>=0||innerHeight<r.height};`);
    await sleep(200);await shot(`mado_${w}x${h}`);await ev('closeSoldOutModal()');
    check(`画面 ${w}x${h}：はみ出しなし`,o.h>100&&o.bad===0&&m.r&&m.w&&m.top,[o,m]);
  }
  check('画面の例外が無い',errs.length===0,errs.slice(0,2));
  console.log(n+'件・× '+ng);ws.close();server.close();br.kill();setTimeout(()=>process.exit(ng?1:0),300);
})().catch(e=>{console.log(e.stack);process.exit(1);});
